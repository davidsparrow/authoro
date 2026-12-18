# Cleaning generated-audio artifacts

Stems from music generators often carry a metallic shimmer, hiss or ringing. Removing it without dulling the performance is hard, and the best tools for it are outside this skill. What StemSkills adds is the method: name the problem, try the least that works, check what was taken out, and stop early.

**Remove the artifact, keep the performance.** The aim is never the most removal. It is the point just before more removal starts to cost the music.

## 1. Name the artifact

Look at a spectrogram and listen to a solo passage and a gap between phrases.

| Artifact           | How to recognise it                                                     | What treats it                                    |
| ------------------ | ----------------------------------------------------------------------- | ------------------------------------------------- |
| Constant hiss      | Even noise across the top, still there between notes                    | Spectral noise reduction, learned from a gap      |
| Metallic shimmer   | Grainy, swirling high-frequency texture that moves with the performance | A tool made for generated-audio artifacts         |
| Fixed ringing      | Thin horizontal lines on the spectrogram: tones that never move         | Narrow notch filters at those frequencies         |
| Harsh sibilance    | Bursts on s, t and ch sounds                                            | A de-esser or dynamic EQ on that band             |
| Smeared transients | Drum hits and picks that have lost their front edge; a watery quality   | A codec-repair or transient tool; often a rebuild |

One stem can have several. Treat them one at a time, the steady ones (hiss, ringing) before the moving ones.

There is no single cut that fixes these. Never roll off everything above some frequency: the shimmer lives in the same range as cymbals, breath and string detail.

## 2. Know what must survive

| Part            | Protect                                               |
| --------------- | ----------------------------------------------------- |
| Acoustic guitar | Pick attack, string harmonics, finger noise           |
| Electric guitar | Intended distortion and its sustain                   |
| Drums           | Transients, cymbal decay                              |
| Vocals          | Breath, consonants, vibrato, the grain of the voice   |
| Piano           | Hammer attack, sympathetic resonance                  |
| Strings         | Bow texture, upper harmonics                          |
| Synths          | Intended modulation and stereo movement               |
| Bass            | Note attack, the upper harmonics that make it audible |

## 3. Audition strengths

1. Choose candidates from `registry/restoration-tools.json` that treat the named artifact and that the person has or can try free. Check the tool's own page for its current price, licence and trial before recommending it; the registry records when each entry was last looked at.
2. Process a copy of the stem at three strengths: gentle, moderate, strong. Keep each in `04-restoration/` with the settings in the file name or beside it.
3. For each: `python scripts/residual.py <stem> <cleaned> --out <removed.wav> --json <report.json>`.
4. Compare. The right strength is usually the gentlest one whose removed signal is plainly noise.

## 4. Check what was removed

This step is not optional when the tool allows it.

Listen to the removed signal, or have a listener do it. If you can make out a melody, words, drum hits or the shape of the playing, the setting is too strong or the tool is wrong for this stem.

What the report adds:

- `removed_follows_the_music` near 0: the removed signal is steady, like noise. Near 1: it rises and falls with the playing, so music is in it.
- `removed_level_in_quiet_parts_db` much higher than in loud parts: mostly noise floor was removed. Good.
- `attack_change_db` below about -1.5: attacks were softened.
- `band_change_db`: where energy went. A large drop up high is fine when only hiss lived there and a problem when cymbals did.
- `stereo_width`: narrowing means side information was thrown away.

Some tools change phase or timing slightly, which makes the removed signal loud even when little was taken. If the cleaned stem sounds right and the removed signal sounds like a thin copy of the whole stem, the subtraction is not meaningful for that tool: say so, and judge by comparing the stem and cleaned copy directly.

Also run the chosen tool and setting once on a clean, conventionally recorded part if the person has one. A good setting leaves it almost untouched.

## 5. Record it

For every cleaned stem, log: the stem's fingerprint, the tool and version, every setting, the cleaned file, the removed file, who approved it, and whether the tool only takes sound away or also generates new sound to fill gaps. That last point matters for the record: taking noise out and having a model synthesize replacement audio are different things, and the person's declarations should reflect which happened.

Cleaning changes how a recording sounds. It does not change how it was made, and the record should not suggest otherwise.

## Other rules

- Do not clean a freshly rendered instrument stem as a matter of routine. Only treat a problem you have identified.
- A stem that needs strong settings to be usable is a Rebuild, not a Clean. Go back to triage.
- Cloud services upload the audio. Ask first for unreleased songs.
