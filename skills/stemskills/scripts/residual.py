#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Write what a clean-up tool took out of a stem, and measure it.

  residual.py BEFORE.wav AFTER.wav --out REMOVED.wav [--json report.json]

BEFORE is the stem as it was, AFTER is the cleaned stem. The script lines the two
up in time, matches their level, subtracts, and writes the difference. Listen to
that file: hiss and ringing should be there, the performance should not.

Read the numbers with care. A tool that changes phase or adds latency that drifts
leaves a loud difference even when it removed little, so "removed_level_db" near
0 with a clean-sounding AFTER usually means the subtraction is not meaningful for
that tool; say so instead of reporting it as damage.

Needs numpy and soundfile.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _audio import best_lag, corr, db, envelope, load, mono, onset_strength, pick_onsets, rms, shift, stft_mag  # noqa: E402

BANDS = [("below 250 Hz", 0, 250), ("250 Hz to 2 kHz", 250, 2000), ("2 to 6 kHz", 2000, 6000), ("6 to 12 kHz", 6000, 12000), ("above 12 kHz", 12000, 1e9)]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("before")
    parser.add_argument("after")
    parser.add_argument("--out", required=True, help="Where to write the removed signal")
    parser.add_argument("--json", help="Also write the report here")
    args = parser.parse_args()

    before, rate = load(args.before)
    after, after_rate = load(args.after)
    if rate != after_rate:
        print(f"Sample rates differ ({rate} and {after_rate}). Export the cleaned stem at {rate} Hz and run again.", file=sys.stderr)
        return 1
    if before.shape[1] != after.shape[1]:
        print("Channel counts differ. Export the cleaned stem with the same channels and run again.", file=sys.stderr)
        return 1
    length = max(len(before), len(after))
    before = np.pad(before, ((0, length - len(before)), (0, 0)))
    after = np.pad(after, ((0, length - len(after)), (0, 0)))

    lag = best_lag(mono(before), mono(after), int(0.5 * rate))
    after = np.column_stack([shift(after[:, ch], lag) for ch in range(after.shape[1])])
    flat_before, flat_after = before.ravel(), after.ravel()
    gain = float((flat_before * flat_after).sum() / max((flat_after * flat_after).sum(), 1e-12))
    removed = before - gain * after
    sf.write(args.out, removed, rate, subtype="PCM_24")

    before_m, after_m, removed_m = mono(before), mono(after) * gain, mono(removed)
    n_fft, hop = 2048, 512
    freqs = np.fft.rfftfreq(n_fft, 1 / rate)
    before_mag, after_mag = stft_mag(before_m, n_fft, hop), stft_mag(after_m, n_fft, hop)
    bands = {}
    for name, low, high in BANDS:
        pick = (freqs >= low) & (freqs < high)
        if pick.any():
            bands[name] = round(db(np.sqrt((after_mag[:, pick] ** 2).mean())) - db(np.sqrt((before_mag[:, pick] ** 2).mean())), 1)

    before_env, removed_env = envelope(before_m, hop), envelope(removed_m, hop)
    onsets = pick_onsets(onset_strength(before_mag), rate, hop)
    attack_change = []
    for time in onsets:
        start = int(time * rate)
        a, b = before_m[start : start + int(0.03 * rate)], after_m[start : start + int(0.03 * rate)]
        if len(a) and rms(a) > 1e-4:
            attack_change.append(db(rms(b)) - db(rms(a)))
    loud = before_env > np.percentile(before_env, 75)
    quiet = before_env < np.percentile(before_env, 25)

    def side_ratio(data: np.ndarray) -> float | None:
        if data.shape[1] < 2:
            return None
        return rms((data[:, 0] - data[:, 1]) / 2) / max(rms((data[:, 0] + data[:, 1]) / 2), 1e-9)

    report = {
        "before": args.before,
        "after": args.after,
        "removed": args.out,
        "alignment": {"after_delay_samples": -lag, "gain_applied_db": round(db(abs(gain)), 2)},
        "removed_level_db": round(db(rms(removed_m)) - db(rms(before_m)), 1),
        "removed_follows_the_music": round(corr(np.log1p(50 * before_env), np.log1p(50 * removed_env)), 3),
        "removed_level_in_loud_parts_db": round(db(rms(removed_env[loud])) - db(rms(before_env[loud])), 1),
        "removed_level_in_quiet_parts_db": round(db(rms(removed_env[quiet])) - db(rms(before_env[quiet])), 1),
        "band_change_db": bands,
        "attack_change_db": round(float(np.median(attack_change)), 1) if attack_change else None,
        "stereo_width": {"before": side_ratio(before), "after": side_ratio(after)},
        "crest_factor_db": {
            "before": round(db(np.abs(before_m).max()) - db(rms(before_m)), 1),
            "after": round(db(np.abs(after_m).max()) - db(rms(after_m)), 1),
        },
    }
    flags = []
    if report["removed_level_db"] > -12:
        flags.append("The removed signal is loud. Either the tool is taking music with the noise, or it changes phase and the subtraction is not meaningful. Listen to the removed file to tell which.")
    if report["attack_change_db"] is not None and report["attack_change_db"] < -1.5:
        flags.append("Note attacks got quieter. Check drums, picks and consonants.")
    follows = report["removed_follows_the_music"]
    if follows > 0.5:
        flags.append("The removed signal rises and falls with the performance, so some of the music is probably in it.")
    if follows > 0.3 and (bands.get("6 to 12 kHz", 0) < -4 or bands.get("above 12 kHz", 0) < -8):
        flags.append("A lot of top end is gone. Check cymbals, breath and string detail.")
    width = report["stereo_width"]
    if width["before"] and width["after"] is not None and width["after"] < 0.8 * width["before"]:
        flags.append("The stereo image narrowed.")
    report["check_by_ear"] = flags
    if args.json:
        Path(args.json).write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
