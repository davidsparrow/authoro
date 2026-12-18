# Stems to MIDI

## What can and cannot be recovered

| Property     | From a stem                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------- |
| Pitch        | Usually good on single-line and clean parts. Octave errors and missed inner chord notes are common. |
| Onset        | Good. This is the most reliable thing a transcriber gives you.                                      |
| Length       | Approximate. Reverb and the next note both hide where a note ends.                                  |
| Velocity     | Not recoverable as such. You can estimate how loud each note is relative to the others.             |
| Pitch bends  | Sometimes, if the transcriber supports them. Check slides and vibrato by eye.                       |
| Articulation | Not directly. Infer it from length and attack: short and sharp, long and soft.                      |
| Pedal        | Not directly. Long overlapping notes on piano usually mean pedal.                                   |
| Tempo        | Estimate it from the full mix, not from one stem, and expect it to drift.                           |

Tell the person this before they expect a perfect file.

## Steps

1. **Check for platform MIDI.** Suno Studio can make MIDI from a stem (Get MIDI, which costs credits). If the platform exported MIDI for the stem, keep it in `02-midi/raw/` and transcribe the WAV as well. Render both through the same plain instrument and compare each against the stem with `compare_stems.py`. Use the one with fewer missing and extra onsets as the base and borrow from the other where it is better.
2. **Choose a transcriber by part.** Pitched instruments: a polyphonic transcriber such as Basic Pitch. Drums: a drum transcriber, or the DAW's own, mapped to kick, snare, hats and so on; a pitched transcriber on drums gives noise. In Logic Pro 13, split the drum stem into its kit pieces with Stem Splitter first, then run Drum Replacer on each piece to get trigger notes; Ableton's Convert Drums looks for kick, snare and hi-hat in one pass. Vocals: only if the person wants a guide melody.
3. **Try a cleaned copy too** when the stem is noisy. Shimmer and hiss produce ghost notes. Transcribe both the stem and a gently cleaned copy and keep whichever gives fewer errors. The cleaned copy is only a transcription aid here; it does not have to sound good.
4. **Find the tempo map.** If the song was made to a fixed tempo, find it and the offset of bar 1. If it drifts, keep the MIDI in real time and do not force it to a grid; a tempo map can come later if the person wants to edit in bars.
5. **Save the raw result untouched** in `02-midi/raw/` and log the tool, its version and its settings.

## Repair, in this order

1. `midi_tidy.py clean` to drop ghosts and merged re-triggers. Read its list of dropped notes; restore any that were real. Use `--drums` on drum parts, where short quiet notes are often real ghost strokes.
2. Wrong notes: octave errors first (compare the part's range with what the instrument can play), then notes outside the key that do not sound in the stem.
3. Missing notes: look where `compare_stems.py` reports onsets missing from the render.
4. Lengths: extend notes that stop while the stem still sounds; shorten ones that hold through a clear gap.
5. Dynamics: `midi_tidy.py fit-dynamics`, then by hand for accents it missed.
6. Bends, pedal and controllers last, since they depend on the instrument chosen.

Leave timing alone unless a note is clearly in the wrong place. A part that is "tightened" stops sounding like the performance it came from.
