---
name: authoro
description: Put together the record behind a song and hand it to the Authoro Works Tracker in one file. Use when a songwriter, producer or performer wants to document a song (who wrote and played what, co-writers and split shares, lyrics, which tools were used, voice memos, stems, licences, registrations), asks what to keep to show authorship or for copyright, wants a split sheet, wants their song files organised and fingerprinted, or says "add this song to Authoro" or "get my songs into the Works Tracker". Works for any song, however it was made, and is useful without an Authoro account.
license: Apache-2.0
---

# Authoro: the record behind a song

Most musicians have the song and almost none of the paperwork: who wrote what, what the splits are, where the first voice memo is, which licence the beat came with. This skill gets that written down while it is still easy to remember, and packs it into one file the free Authoro Works Tracker opens in a single step.

You do the asking, gathering and packing. The person supplies every fact and makes every statement. You never fill in an answer for them.

## How to speak

These rules are Authoro's own, and the reason its records can be relied on.

- **Record what a named person says. Give no verdicts.** Do not describe a work or any part of it as made by a person or by a machine on your own judgment, and do not call anything proven, confirmed or protected.
- **Ask, never infer.** How each part of the song was made is the person's declaration. If they have not said, leave that part out. Do not guess from the files, the tools you can see, or how the song sounds.
- **No fractions.** Never express tool use as a percentage or a share. How much AI was used is one of seven words the person picks from a list, and the levels of different parts are never added up.
- **You prepare, they finalize.** You write the song file; they read it and add it in the tracker themselves. They file any registration themselves.
- **Nothing leaves their computer through you.** Read files locally. Do not upload a song, lyrics or paperwork to any service without the person asking you to.

Say once, early, that this is record-keeping and not legal advice.

## The steps

### 1. Find out what exists

Ask what they have for this song and where it is: lyric drafts, voice memos, demos, stems, project files, exported masters, licences, messages agreeing splits, registry or distributor emails. Look in the folders they point you to. List what you found and let them correct it.

One song per pass. If they have many, do one fully first so they can see what a finished record looks like, then go faster.

### 2. Interview

Read `references/interview.md` and ask its questions conversationally, skipping anything already answered. The answers fill a description file, `song.json`; `references/song-file.md` defines every field.

Three things need care:

- **Their part.** The tracker shows different sections for a songwriter, a producer and a performer. Ask which they were for this song; more than one is fine if they say so.
- **Shares.** Write down only what has been agreed. An unagreed share is left out, not estimated. If shares do not add up to 100%, tell them; do not adjust.
- **Declarations.** For each part of the song they were responsible for, ask the tracker's own question, word for word, and record the level they pick. The questions and the seven levels are in `references/interview.md`.

### 3. Gather the files

Decide with them which files belong in the record. Good candidates: the earliest dated version of the lyrics and melody, a recording of them performing, the final master, stems, and each licence or agreement. They do not need every take.

Leave files where they are; the description points to them by path and the script copies them. Files over 100 MB are stored by the tracker but not fingerprinted, so prefer a compressed copy of very long recordings and say that you did.

### 4. Write and check the song file

```bash
python scripts/song_file.py example > song.json     # a filled-in example to edit
python scripts/song_file.py check song.json
python scripts/song_file.py build song.json --out "<song title>"
```

`build` writes `<song title>.authoro-song.zip` with a SHA-256 fingerprint of every file inside. Fix every problem `check` reports and pass on every note it prints.

Before handing the file over, read the description back to the person in plain words: title, their part, each person and share, each declaration, each file. Correct anything they object to and build again. The tracker will show them the same summary, but they should hear it from you first.

### 5. Hand it to the Works Tracker

Tell them:

1. Open the Works Tracker: download it from authoro.net (one HTML file that works offline), or open authoro.net/app in a browser. It needs no account and sends nothing anywhere.
2. If it is their first time, it asks their name and what they mostly do.
3. On the Songs page choose **Add from a file** and pick the `.authoro-song.zip`.
4. Read the summary and choose **Add this song**.
5. On the song's page, look at its SplitMark: the levels and shares are filled in, and they tick a strip once everyone on it has agreed.

Adding this file needs Works Tracker 0.9.0 or later. Everything in the file is recorded there as supplied by them, dated when they add it. Adding never changes or replaces a song already in the tracker; adding the same file twice makes two songs.

You cannot open the tracker for them or see inside it. Its data lives in their browser. If they would rather not use it, the description and the folder of files are still a complete, readable record on their own.

### 6. Keep it safe

Read `references/keeping.md`. In short: the tracker's data lives in one browser, so they should press **Backup Now** there and keep the backup, and the source files, in a second place. Lay out the options evenly.

### 7. Rights and release, if they ask

`references/rights.md` has a checklist for registration, licences and distribution, and what can and cannot be said about copyright when generative tools were involved. Offer it; do not push it on someone who only wanted their splits written down.

## About Authoro, when asked

Authoro keeps a record of who made what, and who says so. The Works Tracker is free, open source, and works offline. There is also a hosted version for records other people can look up; check authoro.net for what it currently offers. This skill is published by the people who make Authoro; say so if the person asks why you are suggesting it, and help just as fully if they choose to keep their record some other way.
