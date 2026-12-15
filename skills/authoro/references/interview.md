# The interview

Ask in the person's own terms and translate into fields afterwards. Skip what you already know, and never ask for something twice. Field names refer to `song-file.md`.

## Every song

| Ask                                                                        | Field                               |
| -------------------------------------------------------------------------- | ----------------------------------- |
| What is the song called? Who is it released or performed as?               | `title`, `artist`                   |
| What was your part: did you write it, produce it, perform on it?           | `lenses`                            |
| Who else worked on it, and what did each of them do?                       | `people`: `name`, `role`, `aspects` |
| Have you agreed shares? For the composition, the recording, or both?       | `compositionShare`, `masterShare`   |
| Which tools, studios or platforms did it pass through, and when?           | `sources`                           |
| What files show how it came together?                                      | `materials`                         |
| What paperwork exists from companies: licences, registrations, statements? | `documents`                         |

Mark the person you are talking to with `"you": true` in `people`, using their legal name as they want it on records. Ask for collaborators' legal names too; a stage name goes in `stageName`.

`aspects` says which of five parts of the song each person worked on: `lyrics`, `music` (melody and chords), `vocals`, `production` (instruments and production), `mix` (mix and master).

## If they wrote it (`songwriter`)

| Ask                                                  | Field                                                      |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| Did you write the words, the music, or both?         | `songwriter.wrote`: `words`, `music`, `both`               |
| Did you write it with anyone?                        | `songwriter.withCowriters`                                 |
| Do you have a publisher, or do you publish yourself? | `songwriter.publisherMode`: `publisher`, `self`, `unknown` |
| Can I have the lyrics as they stand?                 | `lyrics`                                                   |
| Does it use any samples of other recordings?         | `samples.answer`: `no`, `yes`, `unsure`; `samples.note`    |

## If they produced it (`producer`)

| Ask                                                                                                 | Field                                  |
| --------------------------------------------------------------------------------------------------- | -------------------------------------- |
| What did you do: the beat, the arrangement, recording, mix, master?                                 | `producer.contributions`               |
| Did you also write any of the music?                                                                | `producer.wroteMusic`                  |
| What is your deal: a share of the master, points, a flat fee, work for hire, or nothing agreed yet? | `producer.deal`, `producer.dealDetail` |
| Was the beat licensed, and on what terms?                                                           | `producer.beatLicence`                 |
| Any samples?                                                                                        | `samples`                              |

## If they performed it (`performer`)

| Ask                                              | Field                                                     |
| ------------------------------------------------ | --------------------------------------------------------- |
| Solo, or as a band? What is the band called?     | `performer.setup`, `performer.bandName`                   |
| Who owns the recording?                          | `performer.recordingOwner`                                |
| Is it released? When, and through whom?          | `performer.released`, `releaseDate`, `labelOrDistributor` |
| Do you have its ISRC, and a UPC for the release? | `performer.isrc`, `performer.upc`                         |

## Declarations

For each part of the song the person was responsible for, ask the tracker's question exactly:

- Was AI used for the lyrics?
- Was AI used for the music (melody and chords)?
- Was AI used for the vocals?
- Was AI used for the instruments and production?
- Was AI used for the mix and master?

Offer these four answers and record the matching key under `declarations`:

| They choose        | Key                     | Recorded as                    |
| ------------------ | ----------------------- | ------------------------------ |
| No                 | `manual`                | Fully manually composed        |
| It assisted        | `ai-assisted`           | AI-assisted                    |
| It generated parts | `ai-generated-sections` | Contains AI-generated sections |
| Rather not say yet | `not-stated`            | Not stated                     |

Rules for this part:

- Ask about the parts they did. Which parts those are depends on their answers above: a lyricist is asked about lyrics, a producer who made the beat about instruments and production, a singer about vocals.
- Record the answer they give, even when the files in front of you suggest another. If something looks inconsistent, you may say what you noticed once, plainly, and then record their answer.
- If they hesitate, "Rather not say yet" is a complete answer. They can change it in the tracker later.
- Which tool was used, and for what, goes in `sources` ("Made with Suno", with a date and a note) and is separate from the declaration.

## Sources

Each is one statement: an action, a tool or company, and optionally a link, a date and a note. Actions: `made`, `recorded`, `edited`, `mixed`, `mastered`, `licensed`, `distributed`, `registered`, `published`, `stored`, `other`. They read as "Mastered with LANDR", "Registered with BMI", "Stored at Dropbox".

A song has sources, and so can each material and document. Links must be full `https://` addresses. A `stored` source stays private to the person in anything the tracker exports.
