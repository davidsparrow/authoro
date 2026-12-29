// SPDX-License-Identifier: Apache-2.0
/**
 * Answers given before SplitMark.
 *
 * Until model 3 a song had five aspects, and the person answered "Was AI used
 * for …?" for each with one of four answers. Those answers don't say how much,
 * so they can't be turned into levels: the artist picks a level instead. The
 * old answers stay in `song.aspects` exactly as they were given, and are shown
 * beside the strips they cover. Nothing in the tracker writes to them.
 *
 * The parts don't line up one to one. "Instruments and production" was one
 * aspect; production now belongs with mixing and mastering. So that answer
 * covers part of two strips, and is shown beside both.
 */

import { CREATION_METHODS } from "@authoro/core";
import type { AspectId, Contributor, DeclarationAnswer, PartId, Song } from "./schema";
import { PART_LABELS } from "./splitmark";

export const EARLIER_ASPECTS: Record<AspectId, { label: string; covers: PartId[] }> = {
  lyrics: { label: "Lyrics", covers: ["lyrics"] },
  music: { label: "Music", covers: ["melody"] },
  vocals: { label: "Vocals", covers: ["vocals"] },
  production: { label: "Instruments and production", covers: ["instruments", "pro"] },
  mix: { label: "Mix and master", covers: ["pro"] },
};

/** An old answer in the words it was recorded in. */
export function earlierAnswerLabel(answer: DeclarationAnswer): string {
  return answer === "not-stated" ? "Not stated" : CREATION_METHODS[answer].label;
}

export interface EarlierAnswer {
  aspect: AspectId;
  /** What the part was called when the answer was given. */
  part: string;
  covers: PartId[];
  /** The declaration, in core's words. */
  label: string;
  declaredBy: string;
  declaredAt: string;
  /** Every strip it covers has a level now, so the level is what the artist says today. */
  replaced: boolean;
}

/** The old answers that declared something, in the old order. "Not stated" declared nothing. */
export function earlierAnswers(song: Pick<Song, "aspects" | "levels">): EarlierAnswer[] {
  return (Object.keys(EARLIER_ASPECTS) as AspectId[]).flatMap((aspect) => {
    const declaration = song.aspects[aspect];
    if (!declaration || declaration.answer === "not-stated") return [];
    const { label, covers } = EARLIER_ASPECTS[aspect];
    return {
      aspect,
      part: label,
      covers,
      label: earlierAnswerLabel(declaration.answer),
      declaredBy: declaration.declaredBy,
      declaredAt: declaration.declaredAt,
      replaced: covers.every((part) => song.levels[part] !== undefined),
    };
  });
}

/**
 * The parts someone worked on. People recorded before SplitMark keep the old
 * names until someone picks parts for them.
 */
export function workedOn(contributor: Pick<Contributor, "parts" | "aspects">): string {
  const labels = contributor.parts
    ? contributor.parts.map((part) => PART_LABELS[part])
    : contributor.aspects.map((aspect) => EARLIER_ASPECTS[aspect].label);
  return labels.join(", ");
}
