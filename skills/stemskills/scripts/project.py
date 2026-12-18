#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Keep a StemSkills song folder: its layout, its record, its log and its file fingerprints.

Standard library only.

  project.py init  SONG_DIR --title "Song title"
  project.py log   SONG_DIR --stage 05-compare --by "Sam" --what "Raised bass velocities in chorus 2" [--file PATH ...]
  project.py hash  SONG_DIR      # rewrite manifest-sha256.txt and log what changed
  project.py check SONG_DIR      # compare files on disk with the manifest; exit 1 on any difference

The log (events.jsonl) is append-only: this script never edits or removes a line.
A correction is a new entry that says what it corrects.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import sys
from pathlib import Path

FOLDERS = {
    "00-reference": "The Suno mix, stems and MIDI exactly as downloaded. Never edited.",
    "01-authorship": "Lyrics, voice memos, drafts, prompts, notes: what you made and when.",
    "02-midi": "raw/ straight from transcription, edited/ after clean-up.",
    "03-renders": "One folder per pass (pass-001, pass-002 ...) of rendered stems and their comparison reports.",
    "04-restoration": "Cleaned stems, the removed signal for each, and the settings used.",
    "05-session": "The DAW project and anything it needs.",
    "06-rights": "Licences, platform terms as they stood, split sheets, agreements, letters.",
    "07-registrations": "Applications, deposit copies, receipts and replies from registries.",
    "08-release": "Masters, instrumentals, distributor paperwork, detector reports.",
}
RECORD = "stemskills.json"
LOG = "events.jsonl"
MANIFEST = "manifest-sha256.txt"
SKIP = {MANIFEST, LOG}


def now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def append_event(song: Path, event: dict) -> None:
    event = {"at": now(), **event}
    with (song / LOG).open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(event, ensure_ascii=False) + "\n")


def files_in(song: Path) -> dict[str, str]:
    found = {}
    for path in sorted(song.rglob("*")):
        if not path.is_file() or path.name.startswith("."):
            continue
        rel = path.relative_to(song).as_posix()
        if rel in SKIP:
            continue
        found[rel] = sha256(path)
    return found


def read_manifest(song: Path) -> dict[str, str]:
    path = song / MANIFEST
    if not path.exists():
        return {}
    entries = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            digest, rel = line.split("  ", 1)
            entries[rel] = digest
    return entries


def diff(old: dict[str, str], new: dict[str, str]) -> dict[str, list[str]]:
    return {
        "added": sorted(set(new) - set(old)),
        "removed": sorted(set(old) - set(new)),
        "changed": sorted(rel for rel in set(old) & set(new) if old[rel] != new[rel]),
    }


def cmd_init(args: argparse.Namespace) -> int:
    song = Path(args.song)
    if (song / RECORD).exists():
        print(f"{song / RECORD} already exists; nothing changed.", file=sys.stderr)
        return 1
    for name, purpose in FOLDERS.items():
        (song / name).mkdir(parents=True, exist_ok=True)
        (song / name / "README.txt").write_text(purpose + "\n", encoding="utf-8")
    for sub in ("raw", "edited"):
        (song / "02-midi" / sub).mkdir(exist_ok=True)
    record = {
        "schema": "stemskills-project/1",
        "title": args.title,
        "created": now(),
        "setup": {
            "os": None,
            "daw": None,
            "instrument_budget": None,
            "autonomy": "approve-key-decisions",
            "goal": "close-match",
            "genres": [],
            "listening": None,
        },
        "declarations": [],
        "stems": [],
        "vocal_mode": None,
        "checklist": {},
    }
    (song / RECORD).write_text(json.dumps(record, indent=2) + "\n", encoding="utf-8")
    append_event(song, {"stage": "00-setup", "by": "stemskills", "what": f"Created the folder for '{args.title}'"})
    print(f"Created {song}")
    return 0


def cmd_log(args: argparse.Namespace) -> int:
    song = Path(args.song)
    event = {"stage": args.stage, "by": args.by, "what": args.what}
    if args.source:
        event["source"] = args.source
    files = []
    for name in args.file or []:
        path = Path(name)
        if not path.is_file():
            print(f"No such file: {name}", file=sys.stderr)
            return 1
        try:
            shown = path.resolve().relative_to(song.resolve()).as_posix()
        except ValueError:
            shown = str(path)
        files.append({"path": shown, "sha256": sha256(path)})
    if files:
        event["files"] = files
    append_event(song, event)
    print(json.dumps(event, ensure_ascii=False))
    return 0


def cmd_hash(args: argparse.Namespace) -> int:
    song = Path(args.song)
    old, new = read_manifest(song), files_in(song)
    changes = diff(old, new)
    reference_touched = [rel for rel in changes["changed"] + changes["removed"] if rel.startswith("00-reference/")]
    (song / MANIFEST).write_text("".join(f"{digest}  {rel}\n" for rel, digest in new.items()), encoding="utf-8")
    append_event(song, {"stage": "manifest", "by": "stemskills", "what": "Rewrote the manifest", "changes": changes})
    print(json.dumps({"files": len(new), **{key: len(value) for key, value in changes.items()}}))
    if reference_touched:
        print("WARNING: files in 00-reference changed or went missing: " + ", ".join(reference_touched), file=sys.stderr)
        return 2
    return 0


def cmd_check(args: argparse.Namespace) -> int:
    song = Path(args.song)
    changes = diff(read_manifest(song), files_in(song))
    print(json.dumps(changes, indent=2))
    return 1 if any(changes.values()) else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    init = sub.add_parser("init")
    init.add_argument("song")
    init.add_argument("--title", required=True)
    init.set_defaults(run=cmd_init)
    log = sub.add_parser("log")
    log.add_argument("song")
    log.add_argument("--stage", required=True)
    log.add_argument("--by", required=True, help="The person or tool that did or said this")
    log.add_argument("--what", required=True)
    log.add_argument("--source", help='Where a claim comes from, e.g. "Author supplied" or "Reported by SubmitHub"')
    log.add_argument("--file", action="append")
    log.set_defaults(run=cmd_log)
    for name, run in (("hash", cmd_hash), ("check", cmd_check)):
        command = sub.add_parser(name)
        command.add_argument("song")
        command.set_defaults(run=run)
    args = parser.parse_args()
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
