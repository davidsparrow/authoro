// SPDX-License-Identifier: Apache-2.0
/**
 * Song files: one song, prepared outside the tracker, to add to it.
 *
 *   manifest.json   every other file's path, size and SHA-256
 *   song.json       the song as `authoro-song-file/2`
 *   files/          the materials and paperwork it mentions, unchanged
 *
 * A song file is how another tool (an agent skill, a script) hands the tracker
 * a song without the person typing it in again. Unlike a backup it carries no
 * ids, no history and no declarer: it describes a song, and the person who
 * adds it becomes the one who supplied every statement in it. The tracker
 * shows what the file says and asks before saving anything.
 *
 * Reading one treats it as untrusted, the same way a backup is: sizes are
 * capped, paths are checked, every file is hashed against the manifest and the
 * description is validated against the schema below.
 *
 * 2 describes the SplitMark: `levels` for the parts of the song, and `parts`
 * for what each person worked on. 1 had `declarations` and `aspects` instead.
 * It still opens, and what it says is kept in its own words.
 */

import { aiLevelSchema, type AiLevel, formatHash, sha256Hex, sourcesSchema } from "@authoro/core";
import { PART_IDS } from "@authoro/splitmark";
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { safeFileName } from "./backup";
import {
  ASPECT_IDS,
  aspectIdSchema,
  declarationAnswerSchema,
  DOCUMENT_KINDS,
  lensSchema,
  LENS_IDS,
  partIdSchema,
  performerDetailsSchema,
  producerDetailsSchema,
  songwriterDetailsSchema,
  type AspectId,
  type DeclarationAnswer,
  type PartId,
} from "./schema";
import { z } from "./zod";

export const SONG_FILE_SCHEMA = "authoro-song-file/2";
/** Every song file this tracker can read, oldest first. */
export const READABLE_SONG_FILES = ["authoro-song-file/1", SONG_FILE_SCHEMA] as const;
export const SONG_FILE_SUFFIX = ".authoro-song.zip";

const MAX_FILES = 2_000;
const MAX_TOTAL_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_SONG_JSON_BYTES = 5 * 1024 * 1024;

const text = (max: number) => z.string().max(max);
const optionalText = (max: number) => z.string().max(max).default("");
const day = z.union([z.literal(""), z.iso.date()]).default("");
/** A path inside the song file, always under `files/`. */
const filePath = z
  .string()
  .min(1)
  .max(400)
  .regex(/^files\//, "Files live under files/");
/** A share as a percentage with at most two decimals: 50, 33.33. */
const sharePercent = z
  .number()
  .min(0)
  .max(100)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Use at most two decimals")
  .nullable()
  .default(null);

const personFields = {
  name: text(160).min(1),
  stageName: optionalText(160),
  /** True for the one person adding the song: they map to the tracker's own user. */
  you: z.boolean().default(false),
  role: optionalText(80),
  compositionShare: sharePercent,
  masterShare: sharePercent,
};

const songFileMaterialSchema = z
  .object({
    label: text(80).min(1),
    file: filePath.optional(),
    text: text(50_000).optional(),
    sources: sourcesSchema.default([]),
  })
  .refine((material) => (material.file === undefined) !== (material.text === undefined), {
    message: "A material has either a file or text",
  });

const songFileDocumentSchema = z.object({
  company: text(160).min(1),
  kind: z.enum(DOCUMENT_KINDS).default("other"),
  reference: optionalText(120),
  date: day,
  note: optionalText(2000),
  file: filePath.optional(),
  sources: sourcesSchema.default([]),
});

const songFields = {
  title: text(200).min(1),
  artist: optionalText(200),
  versionNote: optionalText(200),
  /** The parts the person adding the song played in it. */
  lenses: z.array(lensSchema).min(1).max(LENS_IDS.length),
  songwriter: songwriterDetailsSchema.optional(),
  producer: producerDetailsSchema.optional(),
  performer: performerDetailsSchema.optional(),
  lyrics: text(50_000).optional(),
  samples: z.object({ answer: z.enum(["no", "yes", "unsure"]), note: optionalText(1000) }).optional(),
  sources: sourcesSchema.default([]),
  materials: z.array(songFileMaterialSchema).max(500).default([]),
  documents: z.array(songFileDocumentSchema).max(500).default([]),
};

const songFileSchema1 = z.object({
  ...songFields,
  schema: z.literal("authoro-song-file/1"),
  /** Answers to the question the tracker asked before SplitMark, in its own answer keys. */
  declarations: z.partialRecord(aspectIdSchema, declarationAnswerSchema).default({}),
  people: z
    .array(z.object({ ...personFields, aspects: z.array(aspectIdSchema).max(ASPECT_IDS.length).default([]) }))
    .max(100)
    .default([]),
});

/** A field from version 1. Refused in 2, because skipping it would lose what it says without a word. */
const goneSince1 = (use: string) => z.undefined({ error: `Version 2 has ${use} instead` }).optional();

const songFileSchema2 = z.object({
  ...songFields,
  schema: z.literal(SONG_FILE_SCHEMA),
  /** The level the person picked for each part of the song, from core's AI_LEVELS. */
  levels: z.partialRecord(partIdSchema, aiLevelSchema).default({}),
  declarations: goneSince1("levels"),
  people: z
    .array(
      z.object({
        ...personFields,
        parts: z.array(partIdSchema).max(PART_IDS.length).default([]),
        aspects: goneSince1("parts"),
      }),
    )
    .max(100)
    .default([]),
});

/** Reads either version into one shape, with each version's own statements kept apart. */
export const songFileSchema = z
  .discriminatedUnion("schema", [songFileSchema1, songFileSchema2])
  .transform((file) =>
    file.schema === SONG_FILE_SCHEMA
      ? {
          ...file,
          declarations: {},
          people: file.people.map((person) => ({ ...person, aspects: [] })),
        }
      : { ...file, levels: {}, people: file.people.map((person) => ({ ...person, parts: null })) },
  )
  .transform((file): SongFile => file);

type Fields = z.infer<z.ZodObject<typeof songFields>>;
export type SongFilePerson = z.infer<z.ZodObject<typeof personFields>> & {
  parts: PartId[] | null;
  aspects: AspectId[];
};
export type SongFile = Fields & {
  schema: (typeof READABLE_SONG_FILES)[number];
  levels: Partial<Record<PartId, AiLevel>>;
  declarations: Partial<Record<AspectId, DeclarationAnswer>>;
  people: SongFilePerson[];
};
/** A song description as written, before defaults are filled in. */
export type SongFileInput = z.input<typeof songFileSchema1> | z.input<typeof songFileSchema2>;

const manifestSchema = z.object({
  schema: z.enum(READABLE_SONG_FILES),
  kind: z.literal("song"),
  createdAt: z.iso.datetime({ offset: true }),
  generator: z.string().max(100),
  files: z
    .array(
      z.object({
        path: z.string().min(1).max(400),
        bytes: z.number().int().min(0),
        sha256: z.string().regex(/^sha256:[0-9a-f]{64}$/),
      }),
    )
    .max(MAX_FILES),
});
export type SongFileManifest = z.infer<typeof manifestSchema>;

export class SongFileError extends Error {
  constructor(public readonly problems: string[]) {
    super(problems.length === 1 ? problems[0] : `${problems.length} problems: ${problems.join("; ")}`);
    this.name = "SongFileError";
  }
}

export interface ReadSongFile {
  song: SongFile;
  /** The bytes of every file the song mentions, keyed by its path in the song file. */
  files: Map<string, Uint8Array>;
  manifest: SongFileManifest;
}

export function songFileName(title: string): string {
  return `${safeFileName(title).replace(/\s+/g, "-").toLowerCase()}${SONG_FILE_SUFFIX}`;
}

async function hashBytes(bytes: Uint8Array): Promise<string> {
  return formatHash(await sha256Hex(bytes));
}

function isSafePath(path: string): boolean {
  return (
    !path.startsWith("/") &&
    !path.includes("\\") &&
    !path.includes("\u0000") &&
    !path.split("/").some((part) => part === ".." || part === "." || part === "")
  );
}

function issues(error: z.ZodError, prefix: string): string[] {
  return error.issues.slice(0, 10).map((issue) => `${prefix}${issue.path.join(".")}: ${issue.message}`);
}

/** The paths a song's materials and documents point to. */
export function mentionedPaths(song: Pick<SongFile, "materials" | "documents">): string[] {
  return [...song.materials, ...song.documents].flatMap((entry) => (entry.file ? [entry.file] : []));
}

/** Builds a song file from a description and the bytes of the files it mentions. */
export async function buildSongFile(
  song: SongFileInput,
  files: ReadonlyMap<string, Uint8Array>,
  generator: string,
  createdAt: string = new Date().toISOString(),
): Promise<Uint8Array> {
  const parsed = songFileSchema.parse(song);
  const entries: { path: string; bytes: Uint8Array; compress: boolean }[] = [
    { path: "song.json", bytes: strToU8(JSON.stringify(song, null, 2)), compress: true },
  ];
  for (const path of new Set(mentionedPaths(parsed))) {
    const bytes = files.get(path);
    if (!bytes) throw new SongFileError([`${path} is mentioned by the song but was not supplied.`]);
    entries.push({ path, bytes, compress: false });
  }
  const manifest: SongFileManifest = {
    schema: parsed.schema,
    kind: "song",
    createdAt,
    generator: generator.slice(0, 100),
    files: [],
  };
  for (const entry of entries) {
    manifest.files.push({
      path: entry.path,
      bytes: entry.bytes.byteLength,
      sha256: await hashBytes(entry.bytes),
    });
  }
  const zippable: Zippable = {
    "manifest.json": [strToU8(JSON.stringify(manifest, null, 2)), { level: 6 }],
  };
  for (const entry of entries) zippable[entry.path] = [entry.bytes, { level: entry.compress ? 6 : 0 }];
  return zipSync(zippable, { mtime: new Date(createdAt) });
}

/** Unpacks and checks a song file. Throws SongFileError listing what's wrong. */
export async function readSongFile(zipBytes: Uint8Array): Promise<ReadSongFile> {
  let unzipped: Record<string, Uint8Array>;
  try {
    let count = 0;
    let total = 0;
    unzipped = unzipSync(zipBytes, {
      filter: (file) => {
        count += 1;
        total += file.originalSize;
        if (count > MAX_FILES || total > MAX_TOTAL_BYTES)
          throw new SongFileError(["This song file is too large."]);
        return !file.name.endsWith("/");
      },
    });
  } catch (error) {
    if (error instanceof SongFileError) throw error;
    throw new SongFileError(["This isn't a zip file the tracker can read."]);
  }

  const manifestBytes = unzipped["manifest.json"];
  if (!manifestBytes) throw new SongFileError(["This zip has no manifest.json, so it isn't a song file."]);
  let manifestJson: unknown;
  try {
    manifestJson = JSON.parse(strFromU8(manifestBytes));
  } catch {
    throw new SongFileError(["manifest.json isn't valid JSON."]);
  }
  const described = manifestJson as { schema?: unknown; kind?: unknown } | null;
  if (described?.kind === "backup") {
    throw new SongFileError([
      "This is a tracker backup, not a song file. To restore it, use Import a backup on the Your data page.",
    ]);
  }
  if (
    typeof described?.schema === "string" &&
    described.schema.startsWith("authoro-song-file/") &&
    !(READABLE_SONG_FILES as readonly string[]).includes(described.schema)
  ) {
    throw new SongFileError([
      "This song file was made for a newer Works Tracker. Download the latest tracker from authoro.net to open it.",
    ]);
  }
  const manifestResult = manifestSchema.safeParse(manifestJson);
  if (!manifestResult.success) throw new SongFileError(issues(manifestResult.error, "manifest.json "));
  const manifest = manifestResult.data;

  const problems: string[] = [];
  const listed = new Map<string, Uint8Array>();
  for (const entry of manifest.files) {
    if (!isSafePath(entry.path)) {
      problems.push(`${entry.path}: unsafe path`);
      continue;
    }
    const bytes = unzipped[entry.path];
    if (!bytes) {
      problems.push(`${entry.path} is listed in the manifest but missing`);
      continue;
    }
    if (bytes.byteLength !== entry.bytes || (await hashBytes(bytes)) !== entry.sha256) {
      problems.push(`${entry.path} doesn't match its fingerprint in the manifest`);
      continue;
    }
    listed.set(entry.path, bytes);
  }
  if (problems.length) throw new SongFileError(problems);

  const songBytes = listed.get("song.json");
  if (!songBytes) throw new SongFileError(["This song file has no song.json."]);
  if (songBytes.byteLength > MAX_SONG_JSON_BYTES) throw new SongFileError(["song.json is too large."]);
  let songJson: unknown;
  try {
    songJson = JSON.parse(strFromU8(songBytes));
  } catch {
    throw new SongFileError(["song.json isn't valid JSON."]);
  }
  const songResult = songFileSchema.safeParse(songJson);
  if (!songResult.success) throw new SongFileError(issues(songResult.error, "song.json "));
  const song = songResult.data;
  if (song.schema !== manifest.schema) {
    throw new SongFileError(["manifest.json and song.json disagree about which format this song is in."]);
  }

  if (song.people.filter((person) => person.you).length > 1) {
    problems.push('song.json people: only one person can be marked "you"');
  }
  const names = song.people.map((person) => person.name.trim().toLowerCase());
  if (new Set(names).size !== names.length) problems.push("song.json people: the same name appears twice");

  const files = new Map<string, Uint8Array>();
  for (const path of mentionedPaths(song)) {
    if (!isSafePath(path)) {
      problems.push(`${path}: unsafe path`);
      continue;
    }
    const bytes = listed.get(path);
    if (!bytes) problems.push(`${path} is mentioned by the song but missing from the file`);
    else files.set(path, bytes);
  }

  if (problems.length) throw new SongFileError(problems);
  return { song, files, manifest };
}
