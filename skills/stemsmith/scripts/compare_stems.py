#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Measure how a rendered stem differs from the reference stem, section by section.

  compare_stems.py REFERENCE.wav RENDER.wav [--window 8] [--json report.json]

It reports timing offset, level, loudness shape, note-onset agreement, brightness
and stereo width for the whole file and for each window, then lists the windows
that differ most so you know where to work next.

These numbers say where two performances differ. They do not say which one sounds
better, and two different instruments never produce the same waveform: use them to
find places to listen to, not as a score to push to zero.

Needs numpy and soundfile.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _audio import best_lag, corr, db, envelope, load, mono, onset_strength, pick_onsets, resample, rms, shift, stft_mag  # noqa: E402

RATE = 22050
HOP = 256
BANDS = [("low", 20, 250), ("low-mid", 250, 1000), ("mid", 1000, 4000), ("high", 4000, 11025)]


def width(data: np.ndarray) -> float | None:
    """Side level over mid level; None for mono files."""
    if data.shape[1] < 2:
        return None
    mid, side = (data[:, 0] + data[:, 1]) / 2, (data[:, 0] - data[:, 1]) / 2
    return round(rms(side) / max(rms(mid), 1e-9), 3)


def match_onsets(ref: np.ndarray, new: np.ndarray, tolerance: float = 0.05) -> dict:
    used, offsets = set(), []
    for time in ref:
        if not len(new):
            break
        nearest = int(np.argmin(np.abs(new - time)))
        if nearest not in used and abs(new[nearest] - time) <= tolerance:
            used.add(nearest)
            offsets.append(new[nearest] - time)
    return {
        "reference_onsets": int(len(ref)),
        "render_onsets": int(len(new)),
        "matched": len(offsets),
        "missing_in_render": int(len(ref) - len(offsets)),
        "extra_in_render": int(len(new) - len(offsets)),
        "median_offset_ms": round(float(np.median(offsets)) * 1000, 1) if offsets else None,
        "spread_ms": round(float(np.std(offsets)) * 1000, 1) if offsets else None,
    }


def measure(ref: np.ndarray, new: np.ndarray) -> dict:
    ref_mag, new_mag = stft_mag(ref, hop=HOP), stft_mag(new, hop=HOP)
    freqs = np.fft.rfftfreq(2048, 1 / RATE)
    ref_env, new_env = envelope(ref, HOP), envelope(new, HOP)
    bands = {}
    for name, low, high in BANDS:
        pick = (freqs >= low) & (freqs < high)
        bands[name] = round(db(np.sqrt((new_mag[:, pick] ** 2).mean())) - db(np.sqrt((ref_mag[:, pick] ** 2).mean())), 1)

    def centroid(mag: np.ndarray) -> float:
        total = mag.sum()
        return float((mag.sum(axis=0) * freqs).sum() / total) if total > 0 else 0.0

    silent = rms(ref) < 1e-4 and rms(new) < 1e-4
    return {
        "silent": silent,
        "level_difference_db": round(db(rms(new)) - db(rms(ref)), 1),
        "envelope_match": round(corr(np.log1p(50 * ref_env), np.log1p(50 * new_env)), 3),
        "onsets": match_onsets(pick_onsets(onset_strength(ref_mag), RATE, HOP), pick_onsets(onset_strength(new_mag), RATE, HOP)),
        "brightness_hz": {"reference": round(centroid(ref_mag)), "render": round(centroid(new_mag))},
        "band_difference_db": bands,
    }


def concern(section: dict) -> float:
    """Bigger means more worth listening to. Only used to order the list."""
    if section["silent"]:
        return 0.0
    onsets = section["onsets"]
    total = max(onsets["reference_onsets"], 1)
    return round(
        (1 - max(section["envelope_match"], 0)) * 2
        + (onsets["missing_in_render"] + onsets["extra_in_render"]) / total
        + abs(section["level_difference_db"]) / 6
        + (onsets["spread_ms"] or 0) / 40,
        2,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("reference")
    parser.add_argument("render")
    parser.add_argument("--window", type=float, default=8.0, help="Section length in seconds")
    parser.add_argument("--json", help="Also write the full report here")
    args = parser.parse_args()

    ref_data, ref_rate = load(args.reference)
    new_data, new_rate = load(args.render)
    ref, new = resample(mono(ref_data), ref_rate, RATE), resample(mono(new_data), new_rate, RATE)
    length = max(len(ref), len(new))
    ref, new = np.pad(ref, (0, length - len(ref))), np.pad(new, (0, length - len(new)))

    ref_flux, new_flux = onset_strength(stft_mag(ref, hop=HOP)), onset_strength(stft_mag(new, hop=HOP))
    lag_frames = best_lag(ref_flux, new_flux, int(1.0 * RATE / HOP))
    lag = lag_frames * HOP
    new = shift(new, lag)

    report = {
        "reference": args.reference,
        "render": args.render,
        "duration_s": {"reference": round(len(ref_data) / ref_rate, 2), "render": round(len(new_data) / new_rate, 2)},
        "render_offset_ms": round(-lag / RATE * 1000),
        "stereo_width": {"reference": width(ref_data), "render": width(new_data)},
        "whole": measure(ref, new),
        "sections": [],
    }
    step = int(args.window * RATE)
    for start in range(0, length, step):
        end = min(start + step, length)
        if end - start < RATE:
            break
        section = {"start_s": round(start / RATE, 1), "end_s": round(end / RATE, 1), **measure(ref[start:end], new[start:end])}
        section["concern"] = concern(section)
        report["sections"].append(section)
    report["listen_first"] = [
        {"start_s": s["start_s"], "end_s": s["end_s"], "concern": s["concern"]}
        for s in sorted(report["sections"], key=lambda s: -s["concern"])[:5]
        if s["concern"] > 0
    ]
    if args.json:
        Path(args.json).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    summary = {key: report[key] for key in ("duration_s", "render_offset_ms", "stereo_width", "whole", "listen_first")}
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
