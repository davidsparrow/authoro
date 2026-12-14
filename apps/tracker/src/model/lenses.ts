// SPDX-License-Identifier: Apache-2.0
/**
 * Creator lenses. A lens decides which questions the interview asks and which
 * sections a song record shows, so a songwriter never wades through release
 * codes and a performer never sees composition splits they didn't ask for.
 *
 * A song can carry more than one lens, but only when the person adds the
 * second one on purpose ("I also wrote this"), so the two sets of details
 * never blur. Representatives follow their client's lenses, plus the business
 * sections they handle.
 */

import type { Capacity, LensId, Song } from "./schema";

export const LENSES: Record<LensId, { label: string; short: string; also: string; part: string }> = {
  songwriter: {
    label: "Songwriter, lyricist or composer",
    short: "Songwriter",
    also: "I also wrote this",
    part: "Wrote words or music",
  },
  producer: {
    label: "Producer or beatmaker",
    short: "Producer",
    also: "I also produced this",
    part: "Produced, recorded, mixed or made the beat",
  },
  performer: {
    label: "Performing artist or band",
    short: "Performer",
    also: "I also performed this",
    part: "Sang or played on the recording",
  },
};

export const REPRESENTATIVE_LABEL = "Manager, publisher or label";

export const CAPACITY_LABELS: Record<Capacity, string> = {
  manager: "Manager",
  publisher: "Publisher",
  label: "Label",
  other: "Other representative",
};

export const SECTION_IDS = [
  "overview",
  "people",
  "composition",
  "recording",
  "production",
  "samples",
  "society",
  "release",
  "materials",
  "documents",
  "links",
  "versions",
  "history",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const SECTION_LABELS: Record<SectionId, string> = {
  overview: "Overview",
  people: "People and shares",
  composition: "Lyrics and composition",
  recording: "Recording",
  production: "Production",
  samples: "Samples",
  society: "Society and publisher",
  release: "Release and distributor",
  materials: "Materials",
  documents: "Outside documents",
  links: "Links",
  versions: "Versions",
  history: "History",
};

export type SocietyScope = "full" | "neighbouring" | null;

export interface Sections {
  visible: Set<SectionId>;
  /** Which society details apply: songwriting and publishing, or neighbouring rights only. */
  society: SocietyScope;
  /** Which share columns the record shows. */
  compositionShares: boolean;
  masterShares: boolean;
}

type SongForSections = Pick<Song, "lenses" | "producer" | "representation">;

export function wroteMusicAsProducer(song: Pick<Song, "lenses" | "producer">): boolean {
  return song.lenses.includes("producer") && song.producer?.wroteMusic === true;
}

/** The sections a song record shows, from its lenses. Everyone sees the shared sections. */
export function sectionsFor(song: SongForSections): Sections {
  const lenses = new Set(song.lenses);
  const writes = lenses.has("songwriter") || wroteMusicAsProducer(song);
  const represented = song.representation !== null;
  const visible = new Set<SectionId>([
    "overview",
    "people",
    "materials",
    "documents",
    "links",
    "versions",
    "history",
  ]);

  if (writes) visible.add("composition");
  if (lenses.has("producer") || lenses.has("performer")) visible.add("recording");
  if (lenses.has("producer")) visible.add("production");
  if (lenses.has("songwriter") || lenses.has("producer") || represented) visible.add("samples");
  if (lenses.has("performer") || represented) visible.add("release");

  let society: SocietyScope = null;
  if (writes || represented) society = "full";
  else if (lenses.has("performer")) society = "neighbouring";
  if (society) visible.add("society");

  return {
    visible,
    society,
    compositionShares: visible.has("composition"),
    masterShares: visible.has("recording"),
  };
}

/** Lenses a song doesn't carry yet, offered as "I also wrote this" and so on. */
export function missingLenses(song: Pick<Song, "lenses">): LensId[] {
  return (Object.keys(LENSES) as LensId[]).filter((lens) => !song.lenses.includes(lens));
}
