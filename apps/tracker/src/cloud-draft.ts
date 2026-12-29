// SPDX-License-Identifier: Apache-2.0
/**
 * Cloud draft: the hashes and author-supplied statements the Authoro registry
 * would need to prepare a registration of one song.
 *
 * A draft prepares; it never finalizes. It carries no attestation, and the
 * registry only registers a work when its signed-in author completes the
 * attestation there. Every statement is labelled "Author supplied", because
 * that is what it is. Only fingerprints leave the tracker: no lyrics, no
 * audio, no documents. Sources travel with their links, except storage: a
 * "Stored at" link can open the folder for anyone who has it, so it stays
 * with its owner.
 *
 * 2 adds `sources`.
 */

import { PART_IDS } from "@authoro/splitmark";
import { AI_LEVELS, describeSource, EVIDENCE_CLASSES, publicSources, type Source } from "@authoro/core";
import { earlierAnswers } from "./model/earlier-answers";
import { LENSES } from "./model/lenses";
import type { Attribute, Contributor, Media, OutsideDocument, Person, Song } from "./model/schema";
import { formatShare } from "./model/shares";
import { AUTHOR_SUPPLIED, PART_LABELS, RIGHTS, RIGHTS_COLUMNS } from "./model/splitmark";

export const CLOUD_DRAFT_SCHEMA = "authoro-tracker-draft/2";

export interface CloudDraft {
  schema: typeof CLOUD_DRAFT_SCHEMA;
  /** Always false: only the author, signed in to the registry, can finalize. */
  finalized: false;
  work: { title: string; artist: string; workType: "audio"; version: string; firstVersionId: string | null };
  preparedBy: string;
  fingerprints: { label: string; mediaType: string; contentHash: string; textHash: string | null }[];
  statements: { evidenceClass: "self"; label: typeof AUTHOR_SUPPLIED; text: string }[];
  contributors: { name: string; role: string; compositionShare: string | null; masterShare: string | null }[];
  /** Where the song and its files were made, kept or sent, in the author's words. Never storage. */
  sources: {
    about: string;
    label: typeof AUTHOR_SUPPLIED;
    text: string;
    url: string | null;
    date: string | null;
  }[];
}

export interface DraftInput {
  song: Song;
  preparedBy: string;
  people: ReadonlyMap<string, Person>;
  contributors: Contributor[];
  attributes: Attribute[];
  documents: OutsideDocument[];
  media: ReadonlyMap<string, Media>;
}

function personName(people: ReadonlyMap<string, Person>, id: string): string {
  const person = people.get(id);
  return person ? person.stageName || person.legalName : "Unknown person";
}

export function buildCloudDraft(input: DraftInput): CloudDraft {
  const { song, people, media } = input;
  const statement = (text: string) => ({
    evidenceClass: "self" as const,
    label: EVIDENCE_CLASSES.self.label,
    text,
  });

  const fingerprints: CloudDraft["fingerprints"] = [];
  if (song.lyrics) {
    fingerprints.push({
      label: "Lyrics",
      mediaType: "text/plain",
      contentHash: song.lyrics.contentHash,
      textHash: song.lyrics.textHash,
    });
  }
  const fileLabels: [string, string | null][] = [
    ...input.attributes.map((attribute): [string, string | null] => [attribute.label, attribute.mediaId]),
    ...input.documents.map((document): [string, string | null] => [
      `${document.company} (${document.kind})`,
      document.mediaId,
    ]),
  ];
  for (const [label, mediaId] of fileLabels) {
    const file = mediaId ? media.get(mediaId) : undefined;
    if (file?.contentHash) {
      fingerprints.push({
        label,
        mediaType: file.mediaType,
        contentHash: file.contentHash,
        textHash: file.textHash,
      });
    }
  }

  const statements: CloudDraft["statements"] = [];
  const subject = personName(people, song.subjectPersonId);
  statements.push(
    statement(`${subject}'s part: ${song.lenses.map((lens) => LENSES[lens].short).join(", ")}`),
  );
  for (const part of PART_IDS) {
    const declared = song.levels[part];
    if (!declared) continue;
    statements.push(
      statement(
        `${PART_LABELS[part]}: ${AI_LEVELS[declared.level].declaration} by ${personName(people, declared.declaredBy)}`,
      ),
    );
  }
  // An answer from before SplitMark stands until every part it covers has a level.
  for (const earlier of earlierAnswers(song)) {
    if (earlier.replaced) continue;
    statements.push(
      statement(
        `${earlier.part}: ${earlier.label} (declared by ${personName(people, earlier.declaredBy)}, before levels)`,
      ),
    );
  }
  for (const column of RIGHTS_COLUMNS) {
    const agreement = song.agreed[column];
    if (!agreement) continue;
    statements.push(
      statement(
        `${RIGHTS[column].label} shares: ${personName(people, agreement.declaredBy)} says everyone who needs to agree has agreed`,
      ),
    );
  }
  if (song.samples) {
    const answers = {
      no: "No samples or interpolations",
      yes: "Uses samples or interpolations",
      unsure: "Not sure about samples",
    };
    statements.push(
      statement(answers[song.samples.answer] + (song.samples.note ? `: ${song.samples.note}` : "")),
    );
  }
  if (song.representation) {
    statements.push(
      statement(
        `Prepared by ${personName(people, song.representation.preparedById)} for ${personName(people, song.representation.clientId)}; not confirmed by ${personName(people, song.representation.clientId)}`,
      ),
    );
  }

  const sources: CloudDraft["sources"] = [];
  const addSources = (about: string, list: readonly Source[]) => {
    for (const source of publicSources(list)) {
      sources.push({
        about,
        label: EVIDENCE_CLASSES.self.label,
        text: describeSource(source),
        url: source.url ?? null,
        date: source.date ?? null,
      });
    }
  };
  addSources("The song", song.sources);
  for (const attribute of input.attributes) addSources(attribute.label, attribute.sources);
  for (const document of input.documents)
    addSources(`${document.company} (${document.kind})`, document.sources);

  return {
    schema: CLOUD_DRAFT_SCHEMA,
    finalized: false,
    work: {
      title: song.title,
      artist: song.artist,
      workType: "audio",
      version: song.versionKind === "first" ? "first version" : song.versionKind,
      firstVersionId: song.firstVersionId,
    },
    preparedBy: input.preparedBy,
    fingerprints,
    statements,
    contributors: input.contributors.map((contributor) => ({
      name: personName(people, contributor.personId),
      role: contributor.role,
      compositionShare:
        contributor.compositionShare == null ? null : formatShare(contributor.compositionShare),
      masterShare: contributor.masterShare == null ? null : formatShare(contributor.masterShare),
    })),
    sources,
  };
}
