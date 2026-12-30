# The interview

Ask in the person's own terms and translate into fields afterwards. Skip what you already know, and never ask for something twice. Field names refer to `song-file.md`.

## Every song

| Ask                                                                        | Field                             |
| -------------------------------------------------------------------------- | --------------------------------- |
| What is the song called? Who is it released or performed as?               | `title`, `artist`                 |
| What was your part: did you write it, produce it, perform on it?           | `lenses`                          |
| Who else worked on it, and what did each of them do?                       | `people`: `name`, `role`, `parts` |
| Have you agreed shares? For the composition, the recording, or both?       | `compositionShare`, `masterShare` |
| Which tools, studios or platforms did it pass through, and when?           | `sources`                         |
| What files show how it came together?                                      | `materials`                       |
| What paperwork exists from companies: licences, registrations, statements? | `documents`                       |

Mark the person you are talking to with `"you": true` in `people`, using their legal name as they want it on records. Ask for collaborators' legal names too; a stage name goes in `stageName`.

`parts` says which of five parts of the song each person worked on: `lyrics`, `melody` (melody and chords), `vocals`, `instruments`, `pro` (production, mix and master).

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

These fill in the song's SplitMark, a small picture with a strip for each part. For each part of the song the person was responsible for, ask the tracker's question exactly:

- How much AI was used for the lyrics?
- How much AI was used for the melody and chords?
- How much AI was used for the vocals?
- How much AI was used for the instruments?
- How much AI was used for the production, mix and master?

Offer these levels and record the matching key under `levels`:

| They choose        | Key           |
| ------------------ | ------------- |
| None               | `none`        |
| Very little        | `very-little` |
| Little             | `little`      |
| Moderate           | `moderate`    |
| Heavy              | `heavy`       |
| Very heavy         | `very-heavy`  |
| All                | `all`         |
| Rather not say yet | Leave it out  |

Rules for this part:

- The person picks the level. Never suggest one, work one out from the files, or turn a percentage they mention into one: read them the list and ask which is closest.
- Never add the levels up or describe the whole song with one of them.
- Ask about the parts they did. Which parts those are depends on their answers above: a lyricist is asked about lyrics, a producer who made the beat about the instruments and the production, a singer about vocals.
- Record the answer they give, even when the files in front of you suggest another. If something looks inconsistent, you may say what you noticed once, plainly, and then record their answer.
- If they hesitate, "Rather not say yet" is a complete answer. They can change it in the tracker later.
- Which tool was used, and for what, goes in `sources` ("Made with Suno", with a date and a note) and is separate from the declaration.

## Sources

Each is one statement: an action, a tool or company, and optionally a link, a date and a note. Actions: `made`, `recorded`, `edited`, `mixed`, `mastered`, `licensed`, `distributed`, `registered`, `published`, `stored`, `other`. They read as "Mastered with LANDR", "Registered with BMI", "Stored at Dropbox".

A song has sources, and so can each material and document. Links must be full `https://` addresses. A `stored` source stays private to the person in anything the tracker exports.
