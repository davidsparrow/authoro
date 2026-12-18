# Vocals

Ask which applies and save it as `vocal_mode` in `stemskills.json`.

| Mode           | When                                                                 | What you do                                                       |
| -------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `keep`         | The vocal is the person's own, or they are content to use it         | Route the vocal stem as Keep or Clean. Record where it came from. |
| `replace`      | The platform supplied a voice and the person will sing it themselves | Set up the session below.                                         |
| `instrumental` | No vocal wanted                                                      | Leave the vocal out of the session's outputs entirely.            |

Most songs need no change here. Do not suggest replacing a vocal the person is happy with.

## Session for a replacement vocal

| Track                                  | State                                      | Goes to the master? |
| -------------------------------------- | ------------------------------------------ | ------------------- |
| Reference mix                          | Muted                                      | No                  |
| Guide vocal (the reference vocal stem) | Muted by default, in headphones on request | No, never           |
| Lead vocal                             | Empty, armed to record                     | Yes                 |
| Doubles                                | Empty                                      | Yes                 |
| Harmonies                              | Empty                                      | Yes                 |
| Rebuilt and kept stems                 | Playing                                    | Yes                 |

- Route the reference mix and the guide vocal to an output that is not the master (a cue or headphone bus), so that unmuting them to sing along cannot put them in an export. A mute alone is not enough: mutes get switched off.
- Add what a singer needs: a click that follows the tempo map, a count-in, a headphone mix with a little reverb on their own voice that is not recorded.
- If the key or tempo suits the reference voice and not the person's, say so before they record. Transposing the rebuilt MIDI is cheap now and expensive later.
- Offer a guide melody: the vocal stem transcribed to MIDI and played quietly on a plain sound, as an alternative to hearing the reference voice.
- After recording, export once with the guide soloed on its own bus to confirm the master is silent there.

Record in the log who sang each take and when. That is the person's statement about their own performance; note it as theirs.
