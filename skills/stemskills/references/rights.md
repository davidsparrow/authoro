# Authorship, rights and release

This file helps the person get their paperwork in order. It is not legal advice, and you are not in a position to say what a court or a copyright office would decide about a particular song. Say that once, plainly, and then be useful.

## How to speak about this

- **Record claims, not verdicts.** Write down what a named person says they did, and what a named tool or company reported. Do not label a work or a part of one as made by a person or by a machine on your own judgment.
- **Attribute everything.** What the person tells you is "Author supplied". What a company or tool reports is "Reported by" that company or tool.
- **No fractions.** Do not estimate how much of a work came from a generative tool, and do not express it as a percentage. Say which tool was used for which part.
- **You prepare, they file.** Draft, organise and remind. The person completes any registration or agreement themselves.

## Five things people mix up

| Word         | The question                                                   |
| ------------ | -------------------------------------------------------------- |
| Authorship   | Who created this expression?                                   |
| Ownership    | Who holds the rights now?                                      |
| Licence      | Who may use it, how, and on what terms?                        |
| Registration | What has been filed with an official body, and what came back? |
| Provenance   | What records show how the work came to be?                     |

Two more distinctions to keep separate throughout:

- The **composition** (melody, harmony, lyrics) and each **sound recording** of it are separate works with separate rights. Keep separate notes for each.
- A platform's terms giving commercial-use rights to its output is a licence matter. It does not settle who authored what.

## The baseline interview (before production)

Ask conversationally, skipping what you already know:

1. Who wrote the lyrics? The melody? The chords and arrangement? Did any of it exist before a generative tool was involved, and are there dated files that show it: voice memos, lyric drafts, demos?
2. Which generative tools were used, on what plan, and for which parts: lyrics, melody, arrangement, the vocal, the instrumental?
3. Did anyone else contribute? What are the agreed shares?
4. Has the song been released, registered or licensed anywhere already?
5. Are there agreements that bind it: a distributor, a publisher, a beat or sample licence?

Save the answers under `declarations` in `stemskills.json`, each with who said it and when. For how the work was made, use these labels, which are the ones Authoro's records use, and let the person choose:

- Fully manually composed
- AI-assisted
- Contains AI-generated sections
- Collaborative
- Imported from another system

Then gather the files the answers mention into `01-authorship/` and `06-rights/`, including a saved copy of each platform's terms as they stand today, and run `project.py hash`.

## What rebuilding does and does not change

Be straight with the person about this, because it is easy to hope for more.

- Transcribing a generated stem and re-rendering it through a different instrument produces a new recording. It does not make the person the author of notes, melody or arrangement that a generative tool produced.
- What the person contributes during the rebuild is theirs to describe: a newly sung vocal, parts they rewrote or played, the editing and mixing choices. Log those as they happen, in their words.
- In the United States, the Copyright Office's position is that protection needs human authorship, that material produced by a generative tool is not protected on its own, and that an application should disclose such material and leave it out of the claim. Its guidance changes; read the current pages at copyright.gov/ai with the person each time registration comes up. Other countries differ.

## Release checklist

Keep this under `checklist` in `stemskills.json`. Each item is one of: `missing`, `pending`, `documented`, `not-applicable`, `needs-review`. Finishing it is not legal clearance, and registration is not required for every work.

**Authorship records**

- First versions of lyrics and melody kept, with dates
- Any recordings of the person performing kept
- Declarations recorded: who did what, which tools for which parts
- Collaborators and shares written down and agreed

**Registration**

- Composition and sound recording treated as separate claims
- The route that fits has been looked at (for the US, the Copyright Office's current guidance)
- Disclosure of generated material considered for any application
- Copies of what was filed, the deposit, receipts and replies kept in `07-registrations/`

**Licences and distribution**

- Generative platform terms read and saved, with the plan the person was on
- Instrument, sample and SoundFont licences checked for commercial release
- Contributor agreements signed and kept
- The distributor's rules on generated content and on exclusivity read
- The exact master being released identified by its fingerprint in the manifest

**Preservation**

- Reference files kept unchanged
- Every pass and its settings logged
- Manifest current (`project.py check` reports no differences)
- Paperwork from other services filed
- A second copy somewhere else (see `archive.md`)

## Detector checks

Some distributors and curators run uploads through a detector, and people like to know in advance what one will say. SubmitHub offers one for songs.

- It is optional. Ask before uploading: the audio goes to a third party.
- There is no interface for you to submit through. The person uploads the file themselves and brings back the result.
- Record the result as the detector's statement, not as a fact about the song: log it with `--source "Reported by SubmitHub"`, save the result page or a screenshot in `08-release/`, and note which master file (by fingerprint) was tested and on what date.
- Explain what it is: the detector's estimate of how likely the audio is to have been generated. It is not a measure of how much of the work came from a tool, it can be wrong in both directions, and it says nothing about authorship or copyright.
- Do not adjust the music to change the result. The purpose of this skill is a better and better-documented production. If the person's aim is to make generated audio pass as something else, that is not something to help with; the honest route is the declarations above.
