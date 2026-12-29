#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Write a song file the Authoro Works Tracker can add in one step.

  song_file.py build SONG.json --out "my-song.authoro-song.zip"
  song_file.py check SONG.json
  song_file.py example > SONG.json

SONG.json describes one song (see references/song-file.md). Materials and
documents may point to files on this computer, by a path relative to SONG.json
or an absolute one. `build` copies those files into the zip unchanged, writes a
SHA-256 fingerprint of each into manifest.json, and prints what it packed.

`check` reports problems without writing anything. The tracker checks the file
again when it is opened and is the final word on whether it is valid.

Standard library only. Nothing is sent anywhere.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path

SCHEMA = "authoro-song-file/2"
GENERATOR = "Authoro skill song_file.py 2"
LENSES = ("songwriter", "producer", "performer")
PARTS = ("lyrics", "melody", "vocals", "instruments", "pro")
LEVELS = ("none", "very-little", "little", "moderate", "heavy", "very-heavy", "all")
DOCUMENT_KINDS = ("society", "distributor", "publisher", "label", "other")
SOURCE_ACTIONS = ("made", "recorded", "edited", "mixed", "mastered", "licensed", "distributed", "registered", "published", "stored", "other")
MAX_FILE_BYTES = 2 * 1024**3

EXAMPLE = {
    "schema": SCHEMA,
    "title": "Paper Lanterns",
    "artist": "Sam Rivera",
    "lenses": ["songwriter"],
    "songwriter": {"wrote": "both", "withCowriters": True, "publisherMode": "self"},
    "lyrics": "Paper lanterns on the river\nCarry every word we never said",
    "levels": {"lyrics": "none", "melody": "very-little"},
    "samples": {"answer": "no", "note": ""},
    "sources": [{"action": "made", "tool": "Suno", "date": "2026-11-02", "note": "Arrangement demo"}],
    "people": [
        {"name": "Sam Rivera", "you": True, "role": "Songwriter", "parts": ["lyrics", "melody"], "compositionShare": 50},
        {"name": "Jo Okafor", "role": "Co-writer", "parts": ["melody"], "compositionShare": 50},
    ],
    "materials": [
        {"label": "Voice memo", "file": "01-authorship/first-idea.m4a", "sources": [{"action": "recorded", "tool": "Voice Memos", "date": "2026-10-30"}]},
        {"label": "Notes", "text": "Chorus melody came first, on guitar."},
    ],
    "documents": [
        {"company": "Suno", "kind": "other", "note": "Terms of service as saved on the day the demo was made.", "file": "06-rights/suno-terms.pdf"}
    ],
}


def sha256(path: Path) -> tuple[str, int]:
    digest, size = hashlib.sha256(), 0
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
            size += len(block)
    return "sha256:" + digest.hexdigest(), size


def safe_name(name: str) -> str:
    cleaned = re.sub(r'[\x00-\x1f\x7f<>:"/\\|?*]+', "_", unicodedata.normalize("NFKC", name)).lstrip(".").strip()[:120]
    return cleaned or "file"


def is_text(value, limit: int, required: bool = False) -> bool:
    return isinstance(value, str) and len(value) <= limit and (not required or bool(value.strip()))


def check_sources(sources, where: str, problems: list[str]) -> None:
    if not isinstance(sources, list) or len(sources) > 10:
        problems.append(f"{where}: sources must be a list of at most 10")
        return
    for index, source in enumerate(sources):
        at = f"{where} source {index + 1}"
        if not isinstance(source, dict):
            problems.append(f"{at}: must be an object")
            continue
        if source.get("action") not in SOURCE_ACTIONS:
            problems.append(f"{at}: action must be one of {', '.join(SOURCE_ACTIONS)}")
        if not is_text(source.get("tool"), 80, required=True):
            problems.append(f"{at}: name the tool, platform or company (at most 80 characters)")
        url = source.get("url")
        if url is not None and not (isinstance(url, str) and url.startswith("https://")):
            problems.append(f"{at}: url must be a full https:// address")
        date = source.get("date")
        if date is not None and not is_day(date):
            problems.append(f"{at}: date must look like 2026-12-13")
        if source.get("note") is not None and not is_text(source.get("note"), 300):
            problems.append(f"{at}: note can be at most 300 characters")


def is_day(value) -> bool:
    if not isinstance(value, str):
        return False
    try:
        dt.date.fromisoformat(value)
        return len(value) == 10
    except ValueError:
        return False


def check_share(value, where: str, problems: list[str]) -> None:
    if value is None:
        return
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= 100:
        problems.append(f"{where}: a share is a percentage from 0 to 100")
    elif abs(value * 100 - round(value * 100)) > 1e-6:
        problems.append(f"{where}: use at most two decimals")


def resolve(base: Path, value: str) -> Path:
    path = Path(value).expanduser()
    return path if path.is_absolute() else base / path


def check(song, base: Path) -> tuple[list[str], list[str]]:
    """Return (problems, notes). Problems stop a build; notes are things to tell the person."""
    problems: list[str] = []
    notes: list[str] = []
    if not isinstance(song, dict):
        return ["The description must be a JSON object."], notes
    if song.get("schema") != SCHEMA:
        problems.append(f'schema must be "{SCHEMA}"')
    if "declarations" in song:
        problems.append("declarations became levels in version 2. The old answers don't say how much AI was used, so ask the person to pick a level for each part")
    if not is_text(song.get("title"), 200, required=True):
        problems.append("title is required (at most 200 characters)")
    lenses = song.get("lenses")
    if not isinstance(lenses, list) or not lenses or any(lens not in LENSES for lens in lenses) or len(set(lenses)) != len(lenses):
        problems.append(f"lenses must list one or more of {', '.join(LENSES)}")
    if "lyrics" in song and not is_text(song["lyrics"], 50_000):
        problems.append("lyrics can be at most 50,000 characters")

    levels = song.get("levels", {})
    if not isinstance(levels, dict):
        problems.append("levels must be an object")
    else:
        for part, level in levels.items():
            if part not in PARTS:
                problems.append(f"levels: unknown part {part!r}; use {', '.join(PARTS)}")
            if level not in LEVELS:
                problems.append(f"levels.{part}: must be one of {', '.join(LEVELS)}, or leave the part out")
    check_sources(song.get("sources", []), "song", problems)

    people = song.get("people", [])
    if not isinstance(people, list):
        problems.append("people must be a list")
        people = []
    names = []
    for index, person in enumerate(people):
        at = f"people {index + 1}"
        if not isinstance(person, dict) or not is_text(person.get("name"), 160, required=True):
            problems.append(f"{at}: name is required")
            continue
        names.append(person["name"].strip().lower())
        if "aspects" in person:
            problems.append(f"{at}: aspects became parts in version 2; use {', '.join(PARTS)}")
        for part in person.get("parts", []):
            if part not in PARTS:
                problems.append(f"{at}: unknown part {part!r}")
        check_share(person.get("compositionShare"), f"{at} compositionShare", problems)
        check_share(person.get("masterShare"), f"{at} masterShare", problems)
    if len(set(names)) != len(names):
        problems.append("people: the same name appears twice")
    if sum(1 for person in people if isinstance(person, dict) and person.get("you") is True) > 1:
        problems.append('people: only one person can be marked "you"')
    for key, label in (("compositionShare", "Composition"), ("masterShare", "Master")):
        shares = [person.get(key) for person in people if isinstance(person, dict) and isinstance(person.get(key), (int, float))]
        if shares and abs(sum(shares) - 100) > 0.005:
            notes.append(f"{label} shares add up to {sum(shares):g}%, not 100%. The tracker will accept this and show the gap.")

    for kind, label_key in (("materials", "label"), ("documents", "company")):
        entries = song.get(kind, [])
        if not isinstance(entries, list):
            problems.append(f"{kind} must be a list")
            continue
        for index, entry in enumerate(entries):
            at = f"{kind} {index + 1}"
            if not isinstance(entry, dict) or not is_text(entry.get(label_key), 80 if kind == "materials" else 160, required=True):
                problems.append(f"{at}: {label_key} is required")
                continue
            if kind == "materials" and ("file" in entry) == ("text" in entry):
                problems.append(f"{at}: give either a file or text")
            if kind == "documents":
                if entry.get("kind", "other") not in DOCUMENT_KINDS:
                    problems.append(f"{at}: kind must be one of {', '.join(DOCUMENT_KINDS)}")
                if entry.get("date") not in (None, "") and not is_day(entry.get("date")):
                    problems.append(f"{at}: date must look like 2026-12-13")
            check_sources(entry.get("sources", []), at, problems)
            if "file" in entry:
                path = resolve(base, entry["file"]) if isinstance(entry["file"], str) else None
                if path is None or not path.is_file():
                    problems.append(f"{at}: no file at {entry['file']!r}")
                elif path.stat().st_size > MAX_FILE_BYTES:
                    problems.append(f"{at}: {path.name} is too large for a song file")
                elif path.stat().st_size > 100 * 1024**2:
                    notes.append(f"{path.name} is over 100 MB. The tracker stores files that size but marks them 'not fingerprinted'.")
    return problems, notes


def load(path: str):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        print(f"Could not read {path}: {error}", file=sys.stderr)
        sys.exit(1)


def report(problems: list[str], notes: list[str]) -> None:
    for note in notes:
        print("note: " + note, file=sys.stderr)
    for problem in problems:
        print("problem: " + problem, file=sys.stderr)


def cmd_check(args: argparse.Namespace) -> int:
    problems, notes = check(load(args.song), Path(args.song).resolve().parent)
    report(problems, notes)
    print(json.dumps({"ok": not problems, "problems": len(problems), "notes": len(notes)}))
    return 1 if problems else 0


def cmd_build(args: argparse.Namespace) -> int:
    song = load(args.song)
    base = Path(args.song).resolve().parent
    problems, notes = check(song, base)
    report(problems, notes)
    if problems:
        return 1
    packed: dict[Path, str] = {}
    for kind in ("materials", "documents"):
        for entry in song.get(kind, []):
            if "file" not in entry:
                continue
            source = resolve(base, entry["file"]).resolve()
            if source not in packed:
                packed[source] = f"files/{len(packed) + 1:03d}-{safe_name(source.name)}"
            entry["file"] = packed[source]
    song_bytes = (json.dumps(song, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    manifest = {
        "schema": SCHEMA,
        "kind": "song",
        "createdAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
        "generator": GENERATOR,
        "files": [{"path": "song.json", "bytes": len(song_bytes), "sha256": "sha256:" + hashlib.sha256(song_bytes).hexdigest()}],
    }
    for source, inside in packed.items():
        digest, size = sha256(source)
        manifest["files"].append({"path": inside, "bytes": size, "sha256": digest})
    out = Path(args.out)
    if not out.name.endswith(".authoro-song.zip"):
        out = out.with_name(out.name + ".authoro-song.zip")
    with zipfile.ZipFile(out, "w", allowZip64=True) as archive:
        archive.writestr("manifest.json", json.dumps(manifest, indent=2) + "\n", compress_type=zipfile.ZIP_DEFLATED)
        archive.writestr("song.json", song_bytes, compress_type=zipfile.ZIP_DEFLATED)
        for source, inside in packed.items():
            archive.write(source, inside, compress_type=zipfile.ZIP_STORED)
    print(json.dumps({"wrote": str(out), "title": song["title"], "files": len(packed), "bytes": out.stat().st_size}, ensure_ascii=False))
    return 0


def cmd_example(_: argparse.Namespace) -> int:
    print(json.dumps(EXAMPLE, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    build = sub.add_parser("build")
    build.add_argument("song")
    build.add_argument("--out", required=True)
    build.set_defaults(run=cmd_build)
    checker = sub.add_parser("check")
    checker.add_argument("song")
    checker.set_defaults(run=cmd_check)
    example = sub.add_parser("example")
    example.set_defaults(run=cmd_example)
    args = parser.parse_args()
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
