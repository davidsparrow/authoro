# Choosing an instrument for a stem

"Electric guitar" is not enough to choose by. Describe the stem first, then shop.

## Profile the stem

Write this into the stem's entry in `stemskills.json`:

- **Family and type:** for instance electric guitar, single-coil, lightly overdriven.
- **Brightness:** low, medium or high. The `brightness_hz` figure from `compare_stems.py` puts a number on it.
- **Attack:** soft, medium or sharp.
- **Sustain and release:** how long notes ring and how they end.
- **Space:** dry, room or long reverb; mono or wide.
- **Playing style:** picked, strummed, bowed, staccato, legato, palm-muted.
- **Effects that are part of the sound:** distortion, chorus, tremolo, delay.

If a listener is available (the person, or a model that accepts audio), ask them for these words. Otherwise fill in what the measurements support and mark the rest as guesses.

## Shortlist and audition

1. List what the person has installed: instruments, sample libraries, SoundFonts. Keep the list in the song folder so the next song starts from it.
2. Pick up to three candidates that fit the profile. Respect the budget in `setup`; suggest something to buy only when nothing installed is close, and say what it costs after checking the maker's site.
3. Choose eight bars that show the part's range: a quiet passage and a loud one if possible.
4. Render those bars with each candidate, effects off, and run `compare_stems.py` for each.
5. Compare brightness, the band differences and the envelope match. Then set the numbers beside what a listener says. Numbers favour whatever is spectrally closest, which is not always what sounds right.
6. Present the candidates with their renders. The person chooses.

## After the choice

- Match the profile with the instrument's own controls first (articulation, attack, release), then with effects (amp, EQ, reverb) in that order.
- Redo `fit-dynamics` thinking only if the instrument responds to velocity very differently from what the estimate assumed; usually a velocity curve or a range change is enough.
- Record the instrument, preset, version and every non-default setting in the log. Someone must be able to rebuild this render from the record.
- Check the instrument's licence allows commercial release if that is the plan. Most do; some free and sampled ones do not. File the licence text in `06-rights/`.

## When no instrument fits: a generated part

Some people would rather generate a part than play or program it. ACE-Step 1.5, an open model that runs on the person's own computer, can do this with its base model's Lego task, which generates one instrument track in the context of existing audio.

Offer it only after the instruments the person owns have been tried, and be plain about what it is: it swaps one generated part for another. That can help the sound; it changes nothing about authorship. If they choose it:

- Log the model, version, task, prompt and settings, and keep the output untouched in `03-renders/` beside the reference it was made against.
- Route that stem as generated in `stemskills.json`, and make sure the declarations say that part of the recording is generated (`rights.md`).
- Check the model's licence and the person's distributor's rules on generated audio before release.
