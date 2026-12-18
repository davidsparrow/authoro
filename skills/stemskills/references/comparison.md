# Comparing a render with the reference

## Reading `compare_stems.py`

| Field                      | What it tells you                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `render_offset_ms`         | The render is this much late (positive) or early overall. Fix this first; everything else assumes alignment. Accurate to about 12 ms. |
| `level_difference_db`      | Overall loudness gap. Match within a decibel or so before judging anything else.                                                      |
| `envelope_match`           | How similarly loudness rises and falls, from 0 to 1. Low values mean dynamics or note lengths are off.                                |
| `onsets.missing_in_render` | Attacks in the reference with nothing near them in the render: missing notes, or notes far too quiet.                                 |
| `onsets.extra_in_render`   | Attacks only in the render: ghost notes left in the MIDI, or an instrument with a noisier attack.                                     |
| `onsets.spread_ms`         | How much note timing wanders relative to the reference. Under about 15 ms is normally inaudible.                                      |
| `brightness_hz`            | Where the weight of the spectrum sits. A big gap is an instrument or EQ matter, not a MIDI one.                                       |
| `band_difference_db`       | Render minus reference in four bands. Points at EQ, or at missing hiss that you do not want back.                                     |
| `stereo_width`             | Side level over mid level. Match the placement, not the number.                                                                       |
| `listen_first`             | The sections that differ most. Start there.                                                                                           |

Onset counts are unreliable on sustained parts (pads, bowed strings, legato vocals) and on very noisy stems. For those, trust `envelope_match` and ears.

## Which reference

Compare a render with the stem it replaces. If the platform regenerated its stems instead of separating them from the mix (Suno has done so since June 2026), a stem can play something slightly different from the full mix: a note, a fill, a length. When the report sends you to a passage where the stem and the mix disagree, listen to the mix. It is the version the person heard and chose, so follow it, and note the choice in the log.

## Which layer holds the fix

Fix at the earliest layer that can hold it. Editing rendered audio is the last resort, because the edit is lost on the next render.

| What you find                                         | Fix it in                                                  |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| A note starts late or early                           | MIDI: the note's start                                     |
| A note ends too soon or holds too long                | MIDI: the note's length, or pedal                          |
| A hit is too weak or too strong                       | MIDI: velocity                                             |
| Everything is too even                                | MIDI: velocity range; then the instrument's velocity curve |
| Attacks are too sharp or too soft across the part     | Instrument: articulation, attack, sample layer             |
| Notes die away too fast or ring too long              | Instrument: release, sustain                               |
| A line should swell or fade within held notes         | Automation: expression or volume                           |
| A whole section lacks or has too much energy          | Automation: section level                                  |
| The tone is too bright, dull, thin or thick           | Instrument choice first, then EQ                           |
| The space is wrong                                    | Reverb and stereo placement                                |
| The stem ends abruptly, or needs the reference's fade | Audio: a fade on the rendered file                         |

The fades and holds the person hears in the reference fall in the last five rows. Note them once as automation or as a list of audio fades in the log, so they can be applied again to every later render instead of being redone by ear each time.

## One pass

1. Fix overall offset and level.
2. Take the top section from `listen_first`. Find the largest difference in it and its row in the table above.
3. Make that one kind of change across the section, not note by note for every difference at once. Mixed changes cannot be judged.
4. Render, compare, and check the section improved without another getting worse.
5. Log what was changed and the before and after figures.

## Asking a listener

A model that accepts audio, or the person, can answer what the numbers cannot. Keep each request small:

- Send two clips of the same bars, 10 to 20 seconds, labelled A (reference) and B (render), at matched loudness.
- Ask one concrete question: "Which has the sharper pick attack?", "Is B's sustain shorter than A's?", "Name the instrument in A and how it is played."
- Ask for what differs and where in the clip, not for a rating.
- Ask the same question twice with A and B swapped. If the answer flips, discard it.

Whether a general model shares anything with a music-generation model from the same company is not something this skill can know, and it would not matter here: what counts is whether its answers hold up. Before relying on one for a song, test it on a pair where you already know the answer, such as a stem against the same stem made 3 dB quieter, or with the top end rolled off. If it misses those, use it only for coarse questions like instrument family.

Sending audio to a hosted model uploads it to that provider. Ask the person first when the song is unreleased.
