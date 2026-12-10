// SPDX-License-Identifier: Apache-2.0
/**
 * Aspects and declarations.
 *
 * A song has up to five aspects. For each one, the person using the tracker
 * may declare whether AI was used, in the words of core's CREATION_METHODS.
 * There are three declared steps plus "not stated". Nothing is estimated,
 * measured or shown as a fraction.
 *
 * Each aspect has a stamp. The number on a stamp is how many separate sources
 * back the declaration. In the free tracker that is always one: the person
 * who typed it in. Co-signers and outside companies can add sources in the
 * cloud registry.
 *
 * The aspect list is keyed by work type, so other kinds of work can relabel
 * the same five slots later.
 */

import { CREATION_METHODS, EVIDENCE_CLASSES } from "@authoro/core";
import type { AspectId, Contributor, DeclarationAnswer, LensId, Song } from "./schema";
import { wroteMusicAsProducer } from "./lenses";

export type StampShape = "swirl" | "pie" | "octagon" | "square" | "honeycomb";
export type StampFill = "solid" | "half" | "outline" | "dashed";

export interface AspectDefinition {
  id: AspectId;
  label: string;
  /** Lower-case form for questions: "Was AI used for the lyrics?" */
  inQuestion: string;
  shape: StampShape;
  colour: string;
  /** What to call the people who worked on this aspect, singular and plural. */
  noun: [string, string];
}

export const WORK_TYPE_ASPECTS: Record<"song", AspectDefinition[]> = {
  song: [
    {
      id: "lyrics",
      label: "Lyrics",
      inQuestion: "the lyrics",
      shape: "swirl",
      colour: "#e765e8",
      noun: ["writer", "writers"],
    },
    {
      id: "music",
      label: "Music",
      inQuestion: "the music (melody and chords)",
      shape: "pie",
      colour: "#f43a6b",
      noun: ["writer", "writers"],
    },
    {
      id: "vocals",
      label: "Vocals",
      inQuestion: "the vocals",
      shape: "octagon",
      colour: "#d660a5",
      noun: ["vocalist", "vocalists"],
    },
    {
      id: "production",
      label: "Instruments and production",
      inQuestion: "the instruments and production",
      shape: "square",
      colour: "#e57227",
      noun: ["contributor", "contributors"],
    },
    {
      id: "mix",
      label: "Mix and master",
      inQuestion: "the mix and master",
      shape: "honeycomb",
      colour: "#f2cf0b",
      noun: ["engineer", "engineers"],
    },
  ],
};

export const SONG_ASPECTS = WORK_TYPE_ASPECTS.song;

export function aspectDefinition(id: AspectId): AspectDefinition {
  const found = SONG_ASPECTS.find((aspect) => aspect.id === id);
  if (!found) throw new Error(`Unknown aspect ${id}`);
  return found;
}

export interface DeclarationOption {
  answer: DeclarationAnswer;
  /** The answer as offered in the interview. */
  choice: string;
  /** The declaration as recorded, in core's wording. */
  label: string;
  fill: StampFill;
  legend: string;
}

/** Answers to "Was AI used for …?", in the order offered. */
export const DECLARATION_OPTIONS: DeclarationOption[] = [
  {
    answer: "manual",
    choice: "No",
    label: CREATION_METHODS.manual.label,
    fill: "solid",
    legend: `Solid: declared "${CREATION_METHODS.manual.label}"`,
  },
  {
    answer: "ai-assisted",
    choice: "It assisted",
    label: CREATION_METHODS["ai-assisted"].label,
    fill: "half",
    legend: `Half filled: declared "${CREATION_METHODS["ai-assisted"].label}"`,
  },
  {
    answer: "ai-generated-sections",
    choice: "It generated parts",
    label: CREATION_METHODS["ai-generated-sections"].label,
    fill: "outline",
    legend: `Outline: declared "${CREATION_METHODS["ai-generated-sections"].label}"`,
  },
  {
    answer: "not-stated",
    choice: "Rather not say yet",
    label: "Not stated",
    fill: "dashed",
    legend: "Dashed: nothing declared yet",
  },
];

export function declarationOption(answer: DeclarationAnswer): DeclarationOption {
  return DECLARATION_OPTIONS.find((option) => option.answer === answer) ?? DECLARATION_OPTIONS[3]!;
}

export function aiQuestion(aspect: AspectId): string {
  return `Was AI used for ${aspectDefinition(aspect).inQuestion}?`;
}

type SongForAspects = Pick<Song, "lenses" | "songwriter" | "producer" | "performer">;

/** The aspects a lens asks about, given the answers so far. */
export function aspectsForLens(lens: LensId, song: SongForAspects): AspectId[] {
  switch (lens) {
    case "songwriter": {
      const wrote = song.songwriter?.wrote ?? "both";
      const owned: AspectId[] = [];
      if (wrote !== "music") owned.push("lyrics");
      if (wrote !== "words") owned.push("music");
      return owned;
    }
    case "producer": {
      const contributions = song.producer?.contributions ?? [];
      const owned: AspectId[] = [];
      if (song.producer?.wroteMusic) owned.push("music");
      if (contributions.some((item) => item === "beat" || item === "arrangement" || item === "recording")) {
        owned.push("production");
      }
      if (contributions.some((item) => item === "mix" || item === "master")) owned.push("mix");
      return owned;
    }
    case "performer":
      return ["vocals", "production"];
  }
}

/** Every aspect any of the song's lenses owns, in stamp order. */
export function aspectsForSong(song: SongForAspects): AspectId[] {
  const owned = new Set(song.lenses.flatMap((lens) => aspectsForLens(lens, song)));
  if (wroteMusicAsProducer(song)) owned.add("music");
  return SONG_ASPECTS.map((aspect) => aspect.id).filter((id) => owned.has(id));
}

/** The aspects shown as stamps: the ones the lenses own, plus any declared some other way. */
export function stampAspects(song: SongForAspects & Pick<Song, "aspects">): AspectId[] {
  const shown = new Set(aspectsForSong(song));
  for (const id of Object.keys(song.aspects) as AspectId[]) shown.add(id);
  return SONG_ASPECTS.map((aspect) => aspect.id).filter((id) => shown.has(id));
}

export interface StampView {
  aspect: AspectDefinition;
  answer: DeclarationAnswer;
  fill: StampFill;
  /** Separate sources behind the declaration. Always 1 in the free tracker, 0 when nothing is declared. */
  sources: number;
  /** "Lyrics · 3 writers" */
  caption: string;
  /** "1 source · Author supplied" */
  sourceCaption: string;
  declarationLabel: string;
}

export const AUTHOR_SUPPLIED = EVIDENCE_CLASSES.self.label;

export function peopleCaption(
  aspect: AspectDefinition,
  contributors: Pick<Contributor, "aspects">[],
): string {
  const count = contributors.filter((contributor) => contributor.aspects.includes(aspect.id)).length;
  if (count === 0) return aspect.label;
  return `${aspect.label} · ${count} ${count === 1 ? aspect.noun[0] : aspect.noun[1]}`;
}

export function stampView(
  song: Pick<Song, "aspects">,
  aspectId: AspectId,
  contributors: Pick<Contributor, "aspects">[],
): StampView {
  const aspect = aspectDefinition(aspectId);
  const answer = song.aspects[aspectId]?.answer ?? "not-stated";
  const option = declarationOption(answer);
  const sources = answer === "not-stated" ? 0 : 1;
  return {
    aspect,
    answer,
    fill: option.fill,
    sources,
    caption: peopleCaption(aspect, contributors),
    sourceCaption: sources === 0 ? "Not stated" : `1 source · ${AUTHOR_SUPPLIED}`,
    declarationLabel: option.label,
  };
}
