---
name: stemskills
description: Rebuild or clean up a song from its stems, with a record of what was done. Use when someone has WAV stems (from Suno, Udio, an old demo or a past session) and wants to turn them into MIDI, tidy the MIDI, pick matching instruments, render new stems, and match the reference's velocities, note lengths and fades; when they want metallic shimmer, hiss or ringing taken out of generated audio without damaging it; when they want a session set up to record their own vocals over a muted guide; or when they ask how to document authorship, rights, licences and versions for a song made this way. Also for "convert my stems to MIDI", "re-record my Suno track", "which instrument matches this stem" and "what should I keep for copyright".
license: Apache-2.0
---

# StemSkills

StemSkills takes a reference recording and its stems and produces a new, editable production of the same song: MIDI you can change, stems rendered from instruments the person chose, a session ready for their own voice, and a folder that records what was done, by whom and with what.

You are the producer's assistant here. The person is the songwriter and makes the creative calls. Your job is to do the repeatable work well, show your evidence, and bring them the decisions that need ears or judgment.

## What this skill is and is not

- It carries production knowledge: what to measure, which layer to fix, when to stop. The tools that do the work (a DAW, a transcriber, a clean-up plugin) are separate. `references/adapters.md` lists the operations StemSkills needs and how common tools provide them, so the person's own tools can be swapped in.
- It bundles four small scripts that run anywhere Python does. Everything else depends on software the person has installed. Find out what that is before promising anything.
- It does not make a recording "theirs" in any legal sense, and it does not decide how much of a work came from a generative tool. It keeps a record of what happened and what the person declares. Read `references/rights.md` before saying anything about copyright.

## Before any audio work: set up the song

Run these once per song.

1. **Create the folder.** `python scripts/project.py init "<song folder>" --title "<title>"`. (A folder from this skill's earlier name, StemSmith, has `stemsmith.json` instead: rename it to `stemskills.json` and log the rename.) Put the downloads, untouched, in `00-reference/`, then run `python scripts/project.py hash "<song folder>"`. From here on nothing in `00-reference/` is ever edited; work on copies.
2. **Ask what you don't know** and save the answers in `stemskills.json` under `setup`. Ask only for what the conversation hasn't already told you:
   - Operating system, and which DAW they use (or none yet).
   - What they have from the reference: the full mix, WAV stems, MIDI from the platform.
   - Instrument budget: free only, or what they already own.
   - How much to decide alone. Default: do the work, stop for approval at the points marked **Decision** below.
   - How close to stay: a close match (default), the same song with better production, or a looser reinterpretation.
   - Whether anyone can listen: the person, or a model that accepts audio. See "Listening" below.
3. **Take the authorship baseline.** A short interview about who wrote and performed what, and which tools were used for what. The questions and how to record the answers are in `references/rights.md`. Do this now, before the session fills with new files, because first versions and dates are easiest to keep at the start.

Log each stage as you finish it: `python scripts/project.py log "<song folder>" --stage <stage> --by "<who>" --what "<one line>" --file <path>`. The log is append-only. To correct an entry, add a new one that says what it corrects.

## The production stages

Each stem goes through the stages it needs. Decide per stem, not per song.

### 1. Listen and triage

First note how the platform made its stems. Some separate them out of the finished mix; Suno, since June 2026, regenerates each stem with its model. A regenerated stem can differ from what the full mix plays, so record which it was under `setup` and keep the full mix at hand as the tiebreaker (see `references/comparison.md`).

For every stem, write down in `stemskills.json` what it is (instrument, role, register), its problems, and one of three routes:

| Route       | When                                                                 | What happens                             |
| ----------- | -------------------------------------------------------------------- | ---------------------------------------- |
| **Keep**    | It sounds fine and the person is happy to use it as it is.           | Nothing. It goes into the session as is. |
| **Clean**   | The performance is good but there is hiss, shimmer or ringing on it. | Stage 2 only.                            |
| **Rebuild** | The sound is badly damaged, or the person wants a new performance.   | Stages 3 to 6.                           |

**Decision:** show the person the table of stems and routes before going on. Rebuilding everything is rarely the best result; a kept acoustic guitar beside a rebuilt drum kit is normal.

### 2. Clean (only stems routed there)

Read `references/restoration.md`. In short: name the artifact before choosing a tool, try the gentlest setting first, and always produce and check the removed signal with `scripts/residual.py`. The tools worth trying, with what is known and not known about each, are in `registry/restoration-tools.json`.

### 3. Transcribe to MIDI

Read `references/transcription.md`. Use the platform's own MIDI export when there is one and compare it with a fresh transcription; neither is reliably better. Keep the untouched result in `02-midi/raw/`.

### 4. Repair the MIDI

Work in `02-midi/edited/`. Start with `scripts/midi_tidy.py clean`, then fix by hand what it reports and what you can see: wrong octaves, missing notes, notes cut short.

**Never quantize a whole part to the grid.** The small timing differences are the performance. Move a note only when it is plainly a transcription error.

Then estimate dynamics from the stem: `scripts/midi_tidy.py fit-dynamics`. Velocities recovered this way are relative loudness, not what any earlier MIDI held, and they will need another pass once an instrument is chosen.

### 5. Choose an instrument

Read `references/instruments.md`. Describe the stem's sound in a few measurable words, shortlist up to three candidates from what the person has installed, render the same eight bars with each, and compare.

**Decision:** the person picks, with your comparison in front of them. A wrong instrument cannot be fixed with velocities.

If nothing the person has fits and they would rather generate the part than play or program it, `references/instruments.md` covers that route. The result is generated audio: log it and declare it as such.

### 6. Render, compare, adjust, repeat

This loop is the centre of the skill. Read `references/comparison.md` before the first pass.

1. Render the stem to `03-renders/pass-NNN/`.
2. `python scripts/compare_stems.py <reference stem> <rendered stem> --json <report>`.
3. Go to the sections it lists under `listen_first`. Decide which layer the difference lives in (the table in `references/comparison.md`) and fix it there: the note, the velocity, the instrument's envelope, the automation, or the audio.
4. Render again. Keep every pass.

Stop when the differences left are the instrument's own character, when a pass changes less than the one before it for the second time running, or after five passes on one stem. Then tell the person what still differs and where. Do not chase an identical waveform: two instruments playing the same part never produce one.

### 7. Vocals

Ask which of three the person wants, and record it as `vocal_mode`: keep the reference vocal, replace it with their own, or make an instrumental. For a replacement, set up the session described in `references/vocals.md`: the reference vocal stays as a muted guide that is excluded from every export, with empty armed tracks beside it.

### 8. Mix and export

Line the new stems up with the reference, match levels by section, and export the mix, an instrumental and the stems to `08-release/`. Run `project.py hash` so the exact files are on record.

**Before exporting, check that no reference audio is in the output** unless its route is Keep or Clean and the person knows it. Solo the master with the rebuilt tracks muted: it should be silent apart from kept stems.

## After production: rights, checks and keeping the record

Read `references/rights.md` and `references/archive.md` for all three.

- **Rights and release.** Walk the checklist with the person. You prepare; they decide and they file.
- **Detector check (optional).** Some people run a finished master through a detector such as SubmitHub's before release. Only with the person's say-so, since it uploads unreleased audio to a third party. How to record the result, and why it is not something to tune the music against, is in `references/rights.md`.
- **Keep the record.** Point the person to somewhere durable for the song folder. `references/archive.md` lists the options plainly, Authoro among them, and says how the Authoro skill turns this folder into a file the Works Tracker opens.

## Listening

You may not be able to hear audio. Say which of these applies and work accordingly:

- **A model that accepts audio is available** (for instance Gemini through its API or app). Use it for the questions measurements answer badly: what instrument is this, does the removed signal contain music, which of three candidates is closest in character. Give it short clips, ask one concrete question per clip, and treat its answer as an opinion to check against the numbers. How to ask is in `references/comparison.md`.
- **Only measurements.** Use the scripts, say plainly that nothing was listened to, and send the person specific timestamps to check by ear.

In both cases the person's ears outrank the report. When they say it sounds wrong and the numbers say it matches, they are right about the sound and the numbers are measuring something else.

## Ground rules

- Reference files are read-only. Every change is a new file.
- Fix a problem at the earliest layer that can hold the fix: a note before a velocity, a velocity before an envelope, an envelope before an edit to the audio.
- Report measurements as measurements. Do not turn them into a quality score or a similarity percentage.
- Prices, licences and features of outside tools change. Check the tool's own site before recommending a purchase, and say when what you know comes from the registry file and not from a fresh look.
- Say what you could not do. "I could not run the DAW from here, so these are the steps for you to do in it" is a good answer.
