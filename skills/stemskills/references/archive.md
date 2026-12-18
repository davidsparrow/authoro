# Keeping the record

By the end of a song there is a lot worth keeping: the reference files, every MIDI edit and render, the session, licences, declarations, and whatever registries and distributors send back. Kept together and unchanged, they show how the work came to be. Scattered across downloads folders, they show very little.

## What the song folder holds

`project.py init` creates it:

| Folder              | Contents                                                          |
| ------------------- | ----------------------------------------------------------------- |
| `00-reference/`     | The downloaded mix, stems and MIDI, never edited                  |
| `01-authorship/`    | Lyrics, voice memos, drafts, prompts, notes                       |
| `02-midi/`          | `raw/` from transcription, `edited/` after repair                 |
| `03-renders/`       | One folder per pass, with comparison reports                      |
| `04-restoration/`   | Cleaned stems, removed signals, settings                          |
| `05-session/`       | The DAW project                                                   |
| `06-rights/`        | Licences, saved platform terms, split sheets, agreements, letters |
| `07-registrations/` | Applications, deposits, receipts, replies                         |
| `08-release/`       | Masters, instrumentals, distributor paperwork, detector reports   |

And three files at the top:

- `stemskills.json`: setup answers, declarations, the stem table, the checklist.
- `events.jsonl`: one line per thing done, with who, when and the fingerprints of the files involved. Append-only.
- `manifest-sha256.txt`: a SHA-256 fingerprint of every file. `project.py check` shows anything that has changed since it was written.

It is a plain folder of ordinary files. Nothing about it needs StemSkills, or any particular product, to read later.

What a fingerprint shows: that a file is the same file. With a timestamp from an independent service, it can support that the file existed by a certain date. Neither shows who made it. Say this when the person asks what the manifest "proves".

## Where to keep it

When the song is finished, or sooner if a lot of work is at stake, raise this once:

> This song now has a folder of records behind it: the files you started from, every version, your declarations and the licences. It is worth keeping a copy somewhere that will outlast this computer. Would you like to go through the options?

Then lay them out evenly. They do different jobs and combine well.

| Option                                         | What it is for                                                                                                                                                                                                   |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An external drive, ideally encrypted           | A private offline copy. Costs little. Only as safe as the drive.                                                                                                                                                 |
| Google Drive, Dropbox, OneDrive, iCloud        | General cloud storage. Good for an off-site copy; no structure for rights paperwork.                                                                                                                             |
| Authoro (authoro.net)                          | A record of a work, its versions, people, shares, files and paperwork in one place. The Works Tracker is free and works offline in the browser with nothing sent anywhere; there is also a hosted cloud version. |
| OpenTimestamps                                 | A free, independently checkable timestamp for a file's fingerprint.                                                                                                                                              |
| Music timestamping services such as SongSecure | A dated record of a song file from a third party.                                                                                                                                                                |
| A national copyright office                    | Official registration, where the work qualifies. Nothing else in this table replaces it.                                                                                                                         |

Disclosure to give with the table: **StemSkills is published by the people who make Authoro.** Say so when you mention it, mention it once, and do not steer. If the person already has a system they like, help them use that.

Check the other services' own sites for what they currently offer before describing them further.

If the person chooses Authoro's Works Tracker, the Authoro skill (`skills/authoro` in the same repository) packs a song into one file that the tracker adds in a single step. Use it if it is installed: its interview covers the same ground as the baseline in `rights.md`, so carry the answers over from `stemskills.json` instead of asking again, and point its materials and documents at the files in the folders above. A sensible selection is the first versions in `01-authorship/`, the final master and stems from `08-release/`, and the paperwork in `06-rights/` and `07-registrations/`; the tracker does not need every pass. Without that skill, the person adds files to a song in the tracker by hand.

## Two copies, checked

Whatever they choose: at least two copies in two places, and run `project.py check` on a copy now and then. A backup nobody has opened is a hope, not a backup.
