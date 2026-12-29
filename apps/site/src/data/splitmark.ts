// SPDX-License-Identifier: Apache-2.0
// The sample SplitMark on the website, and the key that explains it. The
// drawing itself is packages/splitmark, which the Works Tracker uses too.
import { stripTop, type SplitMark } from "@authoro/splitmark";

/** A made-up song that shows every pattern the mark has. */
export const SAMPLE_SONG: SplitMark = {
  parts: { lyrics: "none", melody: "very-little", instruments: "heavy", pro: "little" },
  song: { shares: [0.6, 0.4], agreed: true },
  recording: { shares: [0.5, 0.3, 0.2], agreed: false },
};

export interface Callout {
  key: string;
  /** Green for the five parts, orange for the song, red for the recording, ink for the seal. */
  tone: "part" | "song" | "recording" | "seal";
  name: string;
  text: string;
  side: "left" | "right";
  /** Where the arrow leaves the underline, on the key's 1200 by 650 stage. CSS places the words at the same point. */
  from: [number, number];
  /** Where the arrow's tip lands, in the mark's own 240 units. */
  to: [number, number];
  /** The part of the mark shown beside the words on a phone: x, width and strip. The seal shows itself. */
  crop?: [number, number, number];
}

const middle = (index: number) => stripTop(index) + 9.5;

export const CALLOUTS: Callout[] = [
  {
    key: "lyrics",
    tone: "part",
    name: "Lyrics.",
    text: "A solid strip: the artist declares no AI.",
    side: "left",
    from: [268, 84],
    to: [20, middle(0)],
    crop: [20, 200, 0],
  },
  {
    key: "melody",
    tone: "part",
    name: "Melody.",
    text: "Fine lines are AI. A sliver means very little.",
    side: "right",
    from: [932, 84],
    to: [219, middle(1)],
    crop: [20, 200, 1],
  },
  {
    key: "vocals",
    tone: "part",
    name: "Vocals.",
    text: "A dotted outline: nothing declared yet.",
    side: "left",
    from: [218, 222],
    to: [20, middle(2)],
    crop: [20, 200, 2],
  },
  {
    key: "instruments",
    tone: "part",
    name: "Instruments.",
    text: "More lines, more AI. This one says heavy.",
    side: "right",
    from: [982, 222],
    to: [219, middle(3)],
    crop: [20, 200, 3],
  },
  {
    key: "production",
    tone: "part",
    name: "Production.",
    text: "Mixing and mastering are in this strip too.",
    side: "left",
    from: [204, 378],
    to: [20, middle(4)],
    crop: [20, 200, 4],
  },
  {
    key: "seal",
    tone: "seal",
    name: "The Authoro seal.",
    text: "Always the same, whatever the strips say.",
    side: "right",
    from: [996, 350],
    to: [204, 160.5],
  },
  {
    key: "song",
    tone: "song",
    name: "Song.",
    text: "One block a person, sized by share.",
    side: "left",
    from: [218, 516],
    to: [20, middle(5)],
    crop: [20, 156, 5],
  },
  {
    key: "song-agreed",
    tone: "song",
    name: "Ticked.",
    text: "The artist says everyone on the song agreed.",
    side: "right",
    from: [982, 494],
    to: [219, middle(5)],
    crop: [174, 46, 5],
  },
  {
    key: "recording",
    tone: "recording",
    name: "Recording.",
    text: "Its own people, with their own shares.",
    side: "left",
    from: [268, 640],
    to: [20, middle(6)],
    crop: [20, 156, 6],
  },
  {
    key: "recording-agreed",
    tone: "recording",
    name: "Not ticked.",
    text: "The artist hasn't said everyone agreed.",
    side: "right",
    from: [932, 628],
    to: [219, middle(6)],
    crop: [174, 46, 6],
  },
];

/** What a screen reader hears for the sample. */
export const SAMPLE_LABEL =
  "A sample SplitMark: a rounded square holding seven strips. Five are for the parts of a song, and two show who shares the song and the recording.";
