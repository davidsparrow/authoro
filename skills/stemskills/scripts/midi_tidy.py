#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Clean up a transcribed MIDI file without flattening the performance.

  midi_tidy.py clean IN.mid OUT.mid [--min-ms 40] [--ghost-velocity 20] [--drums]
  midi_tidy.py fit-dynamics IN.mid STEM.wav OUT.mid [--low 30] [--high 118]

clean         Drops very short, very quiet notes (transcription ghosts), merges a
              note re-triggered on the same pitch within a few milliseconds, and
              trims overlaps on the same pitch. It never moves a note onto a grid.
fit-dynamics  Sets each note's velocity from how strongly that pitch sounds in the
              stem just after the note starts. This is an estimate of relative
              dynamics, not the velocities of any earlier MIDI: the same velocity
              means different loudness on different instruments, so render and
              compare afterwards.

Both print a JSON summary of what changed. Tempo, pitch bends, pedal and other
events pass through untouched. Needs mido; fit-dynamics also needs numpy and
soundfile.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import mido

sys.path.insert(0, str(Path(__file__).resolve().parent))


def read_notes(midi: mido.MidiFile) -> tuple[list[dict], list[tuple[int, int, mido.Message]]]:
    """Return notes (absolute ticks) and every other event as (track, tick, message)."""
    notes, others = [], []
    for track_index, track in enumerate(midi.tracks):
        tick, open_notes = 0, {}
        for message in track:
            tick += message.time
            is_on = message.type == "note_on" and message.velocity > 0
            is_off = message.type == "note_off" or (message.type == "note_on" and message.velocity == 0)
            if is_on:
                open_notes.setdefault((message.channel, message.note), []).append((tick, message.velocity))
            elif is_off:
                stack = open_notes.get((message.channel, message.note))
                if stack:
                    start, velocity = stack.pop(0)
                    notes.append({"track": track_index, "channel": message.channel, "pitch": message.note, "start": start, "end": max(tick, start + 1), "velocity": velocity})
            else:
                others.append((track_index, tick, message))
    notes.sort(key=lambda note: (note["start"], note["pitch"]))
    return notes, others


def write_notes(midi: mido.MidiFile, notes: list[dict], others: list[tuple[int, int, mido.Message]], path: str) -> None:
    out = mido.MidiFile(type=midi.type, ticks_per_beat=midi.ticks_per_beat)
    for track_index in range(len(midi.tracks)):
        events = []
        for other_track, tick, message in others:
            if other_track == track_index and message.type != "end_of_track":
                events.append((tick, 1, message))
        for note in notes:
            if note["track"] == track_index:
                events.append((note["start"], 2, mido.Message("note_on", channel=note["channel"], note=note["pitch"], velocity=note["velocity"])))
                events.append((note["end"], 0, mido.Message("note_off", channel=note["channel"], note=note["pitch"], velocity=0)))
        events.sort(key=lambda event: (event[0], event[1]))
        track, last = mido.MidiTrack(), 0
        for tick, _, message in events:
            track.append(message.copy(time=tick - last))
            last = tick
        track.append(mido.MetaMessage("end_of_track", time=0))
        out.tracks.append(track)
    out.save(path)


def tempo_map(midi: mido.MidiFile) -> list[tuple[int, float, int]]:
    """(tick, seconds at that tick, tempo from there on), in order."""
    changes = sorted((tick, message.tempo) for _, tick, message in read_notes(midi)[1] if message.type == "set_tempo")
    points, seconds, last_tick, tempo = [(0, 0.0, 500000)], 0.0, 0, 500000
    for tick, new_tempo in changes:
        seconds += mido.tick2second(tick - last_tick, midi.ticks_per_beat, tempo)
        last_tick, tempo = tick, new_tempo
        if tick == 0:
            points[0] = (0, 0.0, tempo)
        else:
            points.append((tick, seconds, tempo))
    return points


def seconds_at(tick: int, points: list[tuple[int, float, int]], ticks_per_beat: int) -> float:
    base = max((point for point in points if point[0] <= tick), key=lambda point: point[0])
    return base[1] + mido.tick2second(tick - base[0], ticks_per_beat, base[2])


def cmd_clean(args: argparse.Namespace) -> int:
    midi = mido.MidiFile(args.input)
    notes, others = read_notes(midi)
    points = tempo_map(midi)

    def length_ms(note: dict) -> float:
        return 1000 * (seconds_at(note["end"], points, midi.ticks_per_beat) - seconds_at(note["start"], points, midi.ticks_per_beat))

    before = len(notes)
    ghosts = [] if args.drums else [n for n in notes if length_ms(n) < args.min_ms and n["velocity"] <= args.ghost_velocity]
    ghost_ids = {id(n) for n in ghosts}
    notes = [n for n in notes if id(n) not in ghost_ids]

    merged = trimmed = 0
    by_pitch: dict[tuple[int, int, int], list[dict]] = {}
    for note in notes:
        by_pitch.setdefault((note["track"], note["channel"], note["pitch"]), []).append(note)
    kept: list[dict] = []
    for group in by_pitch.values():
        group.sort(key=lambda note: note["start"])
        current = group[0]
        for note in group[1:]:
            gap_ms = 1000 * (seconds_at(note["start"], points, midi.ticks_per_beat) - seconds_at(current["start"], points, midi.ticks_per_beat))
            if gap_ms < args.retrigger_ms:
                current["end"] = max(current["end"], note["end"])
                current["velocity"] = max(current["velocity"], note["velocity"])
                merged += 1
                continue
            if note["start"] < current["end"]:
                current["end"] = note["start"]
                trimmed += 1
            kept.append(current)
            current = note
        kept.append(current)
    kept.sort(key=lambda note: (note["start"], note["pitch"]))
    write_notes(midi, kept, others, args.output)
    print(json.dumps({
        "notes_in": before,
        "notes_out": len(kept),
        "ghost_notes_dropped": len(ghosts),
        "retriggers_merged": merged,
        "overlaps_trimmed": trimmed,
        "dropped": [{"pitch": n["pitch"], "at_s": round(seconds_at(n["start"], points, midi.ticks_per_beat), 3), "ms": round(length_ms(n)), "velocity": n["velocity"]} for n in ghosts[:50]],
        "quantized": False,
    }, indent=2))
    return 0


def cmd_fit(args: argparse.Namespace) -> int:
    import numpy as np

    from _audio import load, mono, stft_mag

    midi = mido.MidiFile(args.input)
    notes, others = read_notes(midi)
    if not notes:
        print("No notes in the MIDI file.", file=sys.stderr)
        return 1
    points = tempo_map(midi)
    data, rate = load(args.stem)
    n_fft, hop = 4096, 512
    mag = stft_mag(mono(data), n_fft, hop)
    freqs = np.fft.rfftfreq(n_fft, 1 / rate)
    frames = int(max(1, round(0.08 * rate / hop)))
    drums = any(note["channel"] == 9 for note in notes) or args.drums

    strengths = []
    for note in notes:
        start = seconds_at(note["start"], points, midi.ticks_per_beat) + args.offset
        frame = min(max(int(start * rate / hop), 0), len(mag) - 1)
        chunk = mag[frame : frame + frames + 1]
        if drums:
            energy = float((chunk**2).sum(axis=1).max())
        else:
            fundamental = 440.0 * 2 ** ((note["pitch"] - 69) / 12)
            pick = np.zeros(len(freqs), dtype=bool)
            for harmonic in range(1, 6):
                centre = fundamental * harmonic
                if centre < rate / 2:
                    pick |= np.abs(freqs - centre) <= max(centre * 0.03, rate / n_fft)
            energy = float((chunk[:, pick] ** 2).sum(axis=1).max()) if pick.any() else 0.0
        strengths.append(10 * np.log10(energy + 1e-12))
    strengths = np.array(strengths)
    low, high = np.percentile(strengths, 5), np.percentile(strengths, 95)
    span = max(high - low, 1e-6)
    changes = []
    for note, strength in zip(notes, strengths):
        new = int(round(args.low + (args.high - args.low) * min(max((strength - low) / span, 0), 1)))
        new = min(max(new, 1), 127)
        changes.append(new - note["velocity"])
        note["velocity"] = new
    write_notes(midi, notes, others, args.output)
    velocities = [note["velocity"] for note in notes]
    print(json.dumps({
        "notes": len(notes),
        "treated_as_drums": bool(drums),
        "velocity_range": [min(velocities), max(velocities)],
        "median_velocity": int(np.median(velocities)),
        "median_change": int(np.median(np.abs(changes))),
        "stem_dynamic_span_db": round(float(span), 1),
        "note": "Relative dynamics estimated from the stem. Render and compare before trusting them.",
    }, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    clean = sub.add_parser("clean")
    clean.add_argument("input")
    clean.add_argument("output")
    clean.add_argument("--min-ms", type=float, default=40, help="Notes shorter than this are ghost candidates")
    clean.add_argument("--ghost-velocity", type=int, default=20, help="...and are dropped only at or below this velocity")
    clean.add_argument("--retrigger-ms", type=float, default=25, help="Same pitch starting again within this is one note")
    clean.add_argument("--drums", action="store_true", help="Keep short quiet notes: on drums they are ghost strokes that belong")
    clean.set_defaults(run=cmd_clean)
    fit = sub.add_parser("fit-dynamics")
    fit.add_argument("input")
    fit.add_argument("stem")
    fit.add_argument("output")
    fit.add_argument("--low", type=int, default=30)
    fit.add_argument("--high", type=int, default=118)
    fit.add_argument("--offset", type=float, default=0.0, help="Seconds to add to MIDI times to line up with the stem")
    fit.add_argument("--drums", action="store_true")
    fit.set_defaults(run=cmd_fit)
    args = parser.parse_args()
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
