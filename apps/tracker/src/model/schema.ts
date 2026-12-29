// SPDX-License-Identifier: Apache-2.0
/**
 * The tracker's data model, `authoro-tracker/3`.
 *
 * Every record the tracker stores, and every record a backup brings in, passes
 * through these schemas. Imports are untrusted: lengths are capped, enums are
 * closed, hashes must be well-formed, and cross-references are checked by
 * `checkReferences`.
 *
 * 2 adds `sources` to songs, materials and documents: where each was made,
 * kept or sent, with a link back. A backup from 1 still reads, with no sources.
 * The version changed so that an older tracker refuses a newer backup instead
 * of quietly dropping its sources.
 *
 * 3 adds the SplitMark: a level for each part of a song, a tick for each kind
 * of share, and the parts each person worked on. What 1 and 2 held stays as it
 * was: `aspects` keeps the answers given before there were levels, and nothing
 * turns them into levels. The kinds of work, lineage, submissions, agreements
 * and Timeline once planned for 3 come in 4.
 */

import { aiLevelSchema, sourcesSchema } from "@authoro/core";
import { PART_IDS, type SplitMarkPart } from "@authoro/splitmark";
import { z } from "./zod";

export const TRACKER_SCHEMA = "authoro-tracker/3";
/** Every data model this tracker can read, oldest first. */
export const READABLE_SCHEMAS = ["authoro-tracker/1", "authoro-tracker/2", TRACKER_SCHEMA] as const;

const id = z.string().regex(/^[0-9A-Za-z_-]{1,64}$/, "Invalid id");
const text = (max: number) => z.string().max(max);
const optionalText = (max: number) => z.string().max(max).default("");
const timestamp = z.iso.datetime({ offset: true });
const hash = z.string().regex(/^sha256:[0-9a-f]{64}$/, "Invalid hash");
/** A calendar date, `YYYY-MM-DD`, or empty when unknown. */
const day = z.union([z.literal(""), z.iso.date()]).default("");
/** Shares are whole hundredths of a percent: 10000 is 100.00%. */
export const shareSchema = z.number().int().min(0).max(10000).nullable();

export const LENS_IDS = ["songwriter", "producer", "performer"] as const;
export const lensSchema = z.enum(LENS_IDS);
export type LensId = z.infer<typeof lensSchema>;

/** The five parts of a song on its SplitMark. */
export const partIdSchema = z.enum(PART_IDS as [SplitMarkPart, ...SplitMarkPart[]]);
export type PartId = z.infer<typeof partIdSchema>;

/** The level of AI someone picked for one part. A part with no entry is not declared. */
export const levelDeclarationSchema = z.object({
  level: aiLevelSchema,
  /** The person who made the declaration: the tracker's user. */
  declaredBy: id,
  declaredAt: timestamp,
});
export type LevelDeclaration = z.infer<typeof levelDeclarationSchema>;

/** "Everyone who needs to agree has agreed", as said by the tracker's user. */
export const agreementSchema = z.object({ declaredBy: id, declaredAt: timestamp });
export type Agreement = z.infer<typeof agreementSchema>;

export const NOTHING_AGREED = { compositionShare: null, masterShare: null };

/** The five parts as models 1 and 2 named them. Kept to read what was recorded then. */
export const ASPECT_IDS = ["lyrics", "music", "vocals", "production", "mix"] as const;
export const aspectIdSchema = z.enum(ASPECT_IDS);
export type AspectId = z.infer<typeof aspectIdSchema>;

/** An answer from before SplitMark. Keys match core's CREATION_METHODS. */
export const DECLARATION_ANSWERS = ["manual", "ai-assisted", "ai-generated-sections", "not-stated"] as const;
export const declarationAnswerSchema = z.enum(DECLARATION_ANSWERS);
export type DeclarationAnswer = z.infer<typeof declarationAnswerSchema>;

export const declarationSchema = z.object({
  answer: declarationAnswerSchema,
  /** The person who made the declaration: the tracker's user. */
  declaredBy: id,
  declaredAt: timestamp,
});
export type Declaration = z.infer<typeof declarationSchema>;

export const CAPACITIES = ["manager", "publisher", "label", "other"] as const;
export const capacitySchema = z.enum(CAPACITIES);
export type Capacity = z.infer<typeof capacitySchema>;

export const profileSchema = z.object({
  id: z.literal("profile"),
  /** The name shown on records and printouts. */
  displayName: text(120).min(1),
  mode: z.enum(["self", "representative"]),
  /** What the user does most; the default lens for a new song. */
  lens: lensSchema,
  /** The user's own entry in the people directory. */
  selfPersonId: id,
  representative: z
    .object({ capacity: capacitySchema, company: optionalText(160) })
    .nullable()
    .default(null),
  /** For representatives: the people they collect for. */
  clientIds: z.array(id).max(500).default([]),
  lastBackupAt: timestamp.nullable().default(null),
  persistRequested: z.boolean().default(false),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Profile = z.infer<typeof profileSchema>;

export const personSchema = z.object({
  id,
  legalName: text(160).min(1),
  stageName: optionalText(160),
  email: optionalText(200),
  phone: optionalText(60),
  society: optionalText(120),
  ipi: optionalText(20),
  publisher: optionalText(160),
  neighbouringSociety: optionalText(120),
  notes: optionalText(2000),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Person = z.infer<typeof personSchema>;

export const VERSION_KINDS = [
  "first",
  "demo",
  "remix",
  "radio-edit",
  "live",
  "translation",
  "other",
] as const;
export const versionKindSchema = z.enum(VERSION_KINDS);
export type VersionKind = z.infer<typeof versionKindSchema>;

export const PRODUCER_CONTRIBUTIONS = ["beat", "arrangement", "recording", "mix", "master"] as const;
export const DEALS = ["share", "points", "flat-fee", "work-for-hire", "not-agreed"] as const;

export const songwriterDetailsSchema = z.object({
  wrote: z.enum(["words", "music", "both"]),
  withCowriters: z.boolean(),
  publisherMode: z.enum(["publisher", "self", "unknown"]).default("unknown"),
});
export type SongwriterDetails = z.infer<typeof songwriterDetailsSchema>;

export const producerDetailsSchema = z.object({
  contributions: z.array(z.enum(PRODUCER_CONTRIBUTIONS)).max(PRODUCER_CONTRIBUTIONS.length),
  wroteMusic: z.boolean(),
  deal: z.enum(DEALS),
  dealDetail: optionalText(200),
  beatLicence: optionalText(500),
});
export type ProducerDetails = z.infer<typeof producerDetailsSchema>;

export const performerDetailsSchema = z.object({
  setup: z.enum(["solo", "band"]),
  bandName: optionalText(160),
  recordingOwner: optionalText(200),
  released: z.boolean(),
  releaseDate: day,
  labelOrDistributor: optionalText(200),
  isrc: optionalText(15),
  upc: optionalText(14),
});
export type PerformerDetails = z.infer<typeof performerDetailsSchema>;

export const representationSchema = z.object({
  /** The representative's own person record. Never a contributor. */
  preparedById: id,
  clientId: id,
  capacity: capacitySchema,
  company: optionalText(160),
});
export type Representation = z.infer<typeof representationSchema>;

export const lyricsSchema = z.object({
  text: text(50_000),
  contentHash: hash,
  textHash: hash,
});

export const songSchema = z.object({
  id,
  title: text(200).min(1),
  artist: optionalText(200),
  /** Null for a first version; otherwise the id of the first version this one derives from. */
  firstVersionId: id.nullable(),
  versionKind: versionKindSchema,
  versionNote: optionalText(200),
  /** Whose part this record describes: the user, or the client a representative collects for. */
  subjectPersonId: id,
  representation: representationSchema.nullable().default(null),
  lenses: z.array(lensSchema).min(1).max(LENS_IDS.length),
  songwriter: songwriterDetailsSchema.nullable().default(null),
  producer: producerDetailsSchema.nullable().default(null),
  performer: performerDetailsSchema.nullable().default(null),
  samples: z
    .object({ answer: z.enum(["no", "yes", "unsure"]), note: optionalText(1000) })
    .nullable()
    .default(null),
  lyrics: lyricsSchema.nullable().default(null),
  /** The SplitMark's five strips. */
  levels: z.partialRecord(partIdSchema, levelDeclarationSchema).default({}),
  /** The ticks on the SplitMark's two rights strips. A change to the shares or the people clears them. */
  agreed: z
    .object({
      compositionShare: agreementSchema.nullable().default(null),
      masterShare: agreementSchema.nullable().default(null),
    })
    .default(NOTHING_AGREED),
  /** Whether a saved picture of the mark shows the shares. Off until the person turns it on. */
  showShares: z.boolean().default(false),
  /** Answers given before SplitMark, word for word. Read only: see earlier-answers.ts. */
  aspects: z.partialRecord(aspectIdSchema, declarationSchema).default({}),
  /** Where the song lives: the tools and platforms it passed through, with links back. */
  sources: sourcesSchema.default([]),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Song = z.infer<typeof songSchema>;

export const contributorSchema = z.object({
  id,
  songId: id,
  personId: id,
  role: optionalText(80),
  /** The parts of the song this person worked on, or null if nobody has picked them since SplitMark. */
  parts: z.array(partIdSchema).max(PART_IDS.length).nullable().default(null),
  /** What they worked on in the words used before SplitMark. Kept, and shown until parts are picked. */
  aspects: z.array(aspectIdSchema).max(ASPECT_IDS.length).default([]),
  compositionShare: shareSchema.default(null),
  masterShare: shareSchema.default(null),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Contributor = z.infer<typeof contributorSchema>;

export const ATTRIBUTE_TYPES = ["text", "audio", "image", "video", "file"] as const;
export const attributeSchema = z.object({
  id,
  songId: id,
  label: text(80).min(1),
  type: z.enum(ATTRIBUTE_TYPES),
  text: optionalText(50_000),
  mediaId: id.nullable().default(null),
  sources: sourcesSchema.default([]),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type Attribute = z.infer<typeof attributeSchema>;
export type AttributeType = Attribute["type"];

export const mediaSchema = z.object({
  id,
  name: text(255).min(1),
  mediaType: text(160),
  byteLength: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  /** Null when the file was too large to fingerprint in the browser. */
  contentHash: hash.nullable(),
  textHash: hash.nullable().default(null),
  addedAt: timestamp,
});
export type Media = z.infer<typeof mediaSchema>;

export const DOCUMENT_KINDS = ["society", "distributor", "publisher", "label", "other"] as const;
export const documentSchema = z.object({
  id,
  /** The song the paperwork is about, or null for paperwork about the user in general. */
  songId: id.nullable(),
  company: text(160).min(1),
  kind: z.enum(DOCUMENT_KINDS),
  reference: optionalText(120),
  date: day,
  mediaId: id.nullable().default(null),
  note: optionalText(2000),
  sources: sourcesSchema.default([]),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export type OutsideDocument = z.infer<typeof documentSchema>;

export const STORES = ["people", "songs", "contributors", "attributes", "media", "documents"] as const;
export type StoreName = (typeof STORES)[number] | "profile";

export const historyEntrySchema = z.object({
  seq: z.number().int().min(1),
  at: timestamp,
  action: z.enum(["setup", "create", "update", "delete", "import"]),
  store: z.enum(["profile", ...STORES, "backup"]),
  recordId: text(64),
  summary: text(300),
  /** Canonical-JSON hash of the record after the change; null for a deletion. */
  recordHash: hash.nullable(),
  prev: hash.nullable(),
  hash,
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

const MAX_RECORDS = 20_000;

export const snapshotSchema = z.object({
  schema: z.enum(READABLE_SCHEMAS),
  exportedAt: timestamp,
  profile: profileSchema.nullable(),
  people: z.array(personSchema).max(MAX_RECORDS),
  songs: z.array(songSchema).max(MAX_RECORDS),
  contributors: z.array(contributorSchema).max(MAX_RECORDS * 5),
  attributes: z.array(attributeSchema).max(MAX_RECORDS * 5),
  media: z.array(mediaSchema).max(MAX_RECORDS * 5),
  documents: z.array(documentSchema).max(MAX_RECORDS * 5),
  history: z.array(historyEntrySchema).max(1_000_000),
});
export type Snapshot = z.infer<typeof snapshotSchema>;

/** Everything except the media bytes. */
export type TrackerData = Omit<Snapshot, "schema" | "exportedAt">;

export function emptyData(): TrackerData {
  return {
    profile: null,
    people: [],
    songs: [],
    contributors: [],
    attributes: [],
    media: [],
    documents: [],
    history: [],
  };
}

/** Returns a list of problems with ids that point nowhere or appear twice. Empty means consistent. */
export function checkReferences(data: TrackerData): string[] {
  const problems: string[] = [];
  const ids = (records: { id: string }[], store: string) => {
    const set = new Set<string>();
    for (const record of records) {
      if (set.has(record.id)) problems.push(`${store}: id ${record.id} appears twice`);
      set.add(record.id);
    }
    return set;
  };
  const people = ids(data.people, "people");
  const songs = ids(data.songs, "songs");
  const media = ids(data.media, "media");
  ids(data.contributors, "contributors");
  ids(data.attributes, "attributes");
  ids(data.documents, "documents");
  const need = (set: Set<string>, value: string | null | undefined, where: string) => {
    if (value != null && !set.has(value)) problems.push(`${where} points to a missing record (${value})`);
  };

  if (data.profile) {
    need(people, data.profile.selfPersonId, "profile.selfPersonId");
    data.profile.clientIds.forEach((client) => need(people, client, "profile.clientIds"));
  }
  for (const song of data.songs) {
    need(people, song.subjectPersonId, `song ${song.id}`);
    need(songs, song.firstVersionId, `song ${song.id} firstVersionId`);
    if (song.firstVersionId === song.id) problems.push(`song ${song.id} is its own first version`);
    if ((song.firstVersionId === null) !== (song.versionKind === "first")) {
      problems.push(`song ${song.id}: only a first version may have the kind "first"`);
    }
    if (song.representation) {
      need(people, song.representation.preparedById, `song ${song.id} representation`);
      need(people, song.representation.clientId, `song ${song.id} representation`);
    }
    for (const declaration of Object.values(song.aspects)) {
      need(people, declaration?.declaredBy, `song ${song.id} declaration`);
    }
    for (const level of Object.values(song.levels)) {
      need(people, level?.declaredBy, `song ${song.id} level`);
    }
    for (const agreement of Object.values(song.agreed)) {
      need(people, agreement?.declaredBy, `song ${song.id} agreement`);
    }
  }
  for (const contributor of data.contributors) {
    need(songs, contributor.songId, `contributor ${contributor.id}`);
    need(people, contributor.personId, `contributor ${contributor.id}`);
  }
  for (const attribute of data.attributes) {
    need(songs, attribute.songId, `attribute ${attribute.id}`);
    need(media, attribute.mediaId, `attribute ${attribute.id}`);
  }
  for (const document of data.documents) {
    need(songs, document.songId, `document ${document.id}`);
    need(media, document.mediaId, `document ${document.id}`);
  }
  return problems;
}
