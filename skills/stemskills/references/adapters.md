# Tools and the operations StemSkills needs

StemSkills is written against operations, not products. Any tool that can perform an operation can fill it. Find out what the person has, map it to this table, and tell them which rows are empty.

| Operation        | What it must do                                                   | Common ways to do it                                                                                           |
| ---------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Separate         | A mix or a stem in, separate parts out (optional)                 | Ultimate Vocal Remover; Logic Pro's Stem Splitter; Ableton Live Suite's Stem Separation                        |
| Transcribe       | Stem in, MIDI out, with pitch bends if possible                   | Basic Pitch (pitched parts); a drum transcriber for drums; a DAW's own audio-to-MIDI; Melodyne (not essential) |
| Edit MIDI        | Read and write notes, velocities, controllers                     | `scripts/midi_tidy.py`; the mido or pretty_midi libraries; a DAW piano roll                                    |
| Host instruments | Load a virtual instrument and a preset                            | A DAW; DawDreamer; FluidSynth with a SoundFont                                                                 |
| Render           | MIDI and instrument in, WAV out, same length and rate as the stem | DAW render or bounce; DawDreamer; `fluidsynth -ni`                                                             |
| Measure          | Compare two audio files                                           | `scripts/compare_stems.py`, `scripts/residual.py`; librosa for anything more                                   |
| Clean            | Reduce a named artifact                                           | See `registry/restoration-tools.json`                                                                          |
| Build a session  | Tracks, routing, mutes, record-arming                             | A DAW, by script, by hand, or through an MCP server for that DAW                                               |
| Generate a part  | One instrument track to fit the song (optional; see below)        | ACE-Step 1.5's base model, run locally                                                                         |
| Listen           | Describe what a clip sounds like                                  | The person; a model that accepts audio                                                                         |

## Which DAW

If the person already works in a DAW, use it. Learning its controls is outside this skill: ask them, read its manual, or drive it through whatever scripting it offers.

If they have none, REAPER is a reasonable suggestion: it is built for multitrack music, has a long free evaluation, and can be scripted (ReaScript, in Lua or Python) for importing files, creating tracks, loading instruments and rendering stems. Blender can be scripted too, but its audio side is built for video soundtracks and it does not host instruments; it is the wrong tool for this job.

Prefer a script or a command line over clicking through a screen. A scripted step can be repeated exactly on the next pass and written into the log.

An assistant can also drive some DAWs through MCP servers: there are community-built ones for Ableton Live, REAPER and Logic Pro. None comes from the DAW's maker. Before connecting one, read what it can reach and whether it sends telemetry (the widely used Ableton server has it on by default). Logic Pro 13 has its own built-in assistant (beta, with an Apple Creator Studio subscription), which is not MCP.

## Notes on particular tools

- **Ultimate Vocal Remover:** free, open source (MIT for its own code; each model keeps its own licence), runs on the person's computer. Version 6, a rewrite, came out for Windows on 11 December 2026, with Mac to follow; 5.6 is still available. Version 6 runs BS-Roformer, Mel-Band Roformer, SCNet, Bandit, Apollo, MDX-Net, VR and Demucs models.
- **Logic Pro:** Stem Splitter works on the device and gives vocals, drums, bass, guitar, piano and other; Logic Pro 13 can also split drums into kick, snare, hi-hat, toms, cymbals and other (M1 or later). For MIDI: Create MIDI Track from Flex Pitch Data (single lines) and Drum Replacer (one recorded drum per track).
- **Ableton Live:** Convert Drums, Melody and Harmony to New MIDI Track. Stem Separation is in Live Suite from 12.3 and runs locally.
- **Melodyne 5:** MIDI export is in assistant, editor and studio, not essential (except inside Pro Tools, where every algorithm is available). Detecting chords needs editor or studio.
- **ACE-Step 1.5:** MIT, runs locally in under 4 GB of VRAM, on Apple silicon through MLX. Its base model's Lego task generates one instrument track in the context of existing audio; the faster tuned models leave it out. See `instruments.md` before offering it.

## A free starting set

Enough to run the whole loop without buying anything. None of it is required.

```bash
pip install numpy soundfile mido      # the bundled scripts
pip install basic-pitch               # transcription of pitched parts
```

- **Transcribe:** `basic-pitch <output folder> <stem.wav>` writes a MIDI file. It is meant for one instrument at a time, which is what a stem is. It supports Python 3.7 to 3.11, and only 3.10 on M1 Macs, so install it in a virtual environment with a matching Python.
- **Render without a DAW:** `fluidsynth -ni <soundfont.sf2> <part.mid> -F <out.wav> -r 44100`. A General MIDI SoundFont will not match a produced stem closely, but it is enough to check notes, timing and dynamics before spending time on sound.
- **Render with real instruments from Python:** DawDreamer loads VST instruments and renders offline. Check that the person's plugins load in it before relying on it.

Check each of these on the person's machine before building on it: install problems are common, particularly for transcription models on new Python versions. If a tool will not install, say so and fall back to the DAW's own feature or to doing that step by hand.

## What was and was not tried when this skill was written

The four bundled scripts were run on test audio and MIDI. The outside tools named here and in the registry were not installed or listened to as part of writing this skill; what is said about them comes from their makers' descriptions. Treat the first song as the test.
