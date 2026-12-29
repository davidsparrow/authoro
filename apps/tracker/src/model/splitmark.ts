// SPDX-License-Identifier: Apache-2.0
/**
 * What a song's SplitMark says, taken from its record.
 *
 * Five strips hold the level of AI the artist picked for each part of the
 * song, from core's AI_LEVELS. Two hold the shares of the song and of the
 * recording. Everything is Author supplied: nothing here is estimated,
 * measured, added up or shown as a percentage. packages/splitmark draws it.
 */

import { AI_LEVELS, EVIDENCE_CLASSES, type AiLevel } from "@authoro/core";
import { PART_IDS, SPLITMARK_PARTS, type SplitMark, type SplitMarkShares } from "@authoro/splitmark";
import { sectionsFor, wroteMusicAsProducer } from "./lenses";
import type { Contributor, LensId, PartId, Song } from "./schema";
import { columnStatus, FULL, type ShareColumn } from "./shares";

export const AUTHOR_SUPPLIED = EVIDENCE_CLASSES.self.label;

export const PART_LABELS: Record<PartId, string> = SPLITMARK_PARTS;

/** Lower-case form for questions: "How much AI was used for the lyrics?" */
const IN_QUESTION: Record<PartId, string> = {
  lyrics: "the lyrics",
  melody: "the melody and chords",
  vocals: "the vocals",
  instruments: "the instruments",
  pro: "the production, mix and master",
};

export function levelQuestion(part: PartId): string {
  return `How much AI was used for ${IN_QUESTION[part]}?`;
}

export const NOT_DECLARED = "not-declared";
export type LevelChoice = AiLevel | typeof NOT_DECLARED;

/** The levels as offered, least first, with a way to leave a part undeclared. */
export const LEVEL_CHOICES: { value: LevelChoice; label: string }[] = [
  ...(Object.keys(AI_LEVELS) as AiLevel[]).map((level) => ({ value: level, label: AI_LEVELS[level].label })),
  { value: NOT_DECLARED, label: "Rather not say yet" },
];

/** The rights strips, and the share column each one draws. */
export const RIGHTS: Record<ShareColumn, { label: string; symbol: string; strip: "song" | "recording" }> = {
  compositionShare: { label: "Song", symbol: "©", strip: "song" },
  masterShare: { label: "Recording", symbol: "℗", strip: "recording" },
};
export const RIGHTS_COLUMNS = Object.keys(RIGHTS) as ShareColumn[];

type SongForParts = Pick<Song, "lenses" | "songwriter" | "producer" | "performer">;

/** The parts of a song someone in this role did, given the answers so far. The interview asks about these. */
export function partsForLens(lens: LensId, song: SongForParts): PartId[] {
  switch (lens) {
    case "songwriter": {
      const wrote = song.songwriter?.wrote ?? "both";
      return [
        ...(wrote !== "music" ? (["lyrics"] as const) : []),
        ...(wrote !== "words" ? (["melody"] as const) : []),
      ];
    }
    case "producer": {
      const did = new Set(song.producer?.contributions ?? []);
      return [
        ...(song.producer?.wroteMusic ? (["melody"] as const) : []),
        ...(did.has("beat") || did.has("arrangement") ? (["instruments"] as const) : []),
        ...(did.has("beat") || did.has("recording") || did.has("mix") || did.has("master")
          ? (["pro"] as const)
          : []),
      ];
    }
    case "performer":
      return ["vocals", "instruments"];
  }
}

/** Every part any of the song's roles did, in the order of the strips. */
export function partsForSong(song: SongForParts): PartId[] {
  const own = new Set(song.lenses.flatMap((lens) => partsForLens(lens, song)));
  if (wroteMusicAsProducer(song)) own.add("melody");
  return PART_IDS.filter((part) => own.has(part));
}

type SharesOf = Pick<Contributor, ShareColumn>;

/** A strip's shares, or null while anyone's is blank or they don't total exactly 100.00. */
function rights(song: Pick<Song, "agreed">, people: SharesOf[], column: ShareColumn): SplitMarkShares | null {
  const shares = people.map((person) => person[column]);
  if (!columnStatus(shares).complete) return null;
  return { shares: shares.map((share) => share! / FULL), agreed: song.agreed[column] !== null };
}

/** The whole mark, for the person's own screen and for the people on the song. */
export function markFor(song: Pick<Song, "levels" | "agreed">, people: SharesOf[]): SplitMark {
  return {
    parts: Object.fromEntries(
      PART_IDS.flatMap((part) => {
        const declared = song.levels[part];
        return declared ? [[part, declared.level]] : [];
      }),
    ),
    song: rights(song, people, "compositionShare"),
    recording: rights(song, people, "masterShare"),
  };
}

/** The mark for a picture anyone may see: shares only if the artist turned them on for this song. */
export function pictureMark(
  song: Pick<Song, "levels" | "agreed" | "showShares">,
  people: SharesOf[],
): SplitMark {
  const mark = markFor(song, people);
  return song.showShares ? mark : { ...mark, song: null, recording: null };
}

/** The share columns a record shows: the ones the person's part calls for, and any with a share in it. */
export function shareColumns(
  song: Pick<Song, "lenses" | "producer" | "representation">,
  people: SharesOf[],
): ShareColumn[] {
  const sections = sectionsFor(song);
  const called = { compositionShare: sections.compositionShares, masterShare: sections.masterShares };
  return RIGHTS_COLUMNS.filter(
    (column) => called[column] || people.some((person) => person[column] !== null),
  );
}
