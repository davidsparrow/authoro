// SPDX-License-Identifier: Apache-2.0
/**
 * Backups: `authoro-backup-YYYY-MM-DD.zip`.
 *
 *   manifest.json   every other file's path, size and SHA-256
 *   data.json       all records (`authoro-tracker/3`; backups in 1 and 2 still read)
 *   media/          the attached files, as added
 *   README.txt      what this is, for whoever finds it
 *
 * Reading a backup treats it as untrusted: sizes are capped, paths are
 * checked, every file is hashed against the manifest, records are validated
 * against the schema, every fingerprinted file is hashed against its record,
 * and the history chain is re-verified. Nothing is written until all of that
 * passes; the caller asks the person before replacing their data.
 */

import { formatHash, sha256Hex } from "@authoro/core";
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { z } from "./zod";
import { version } from "../../package.json";
import { verifyChain } from "./history";
import {
  checkReferences,
  READABLE_SCHEMAS,
  snapshotSchema,
  TRACKER_SCHEMA,
  type Snapshot,
  type TrackerData,
} from "./schema";

export const APP_NAME = "Authoro Works Tracker";
/** From package.json, which the release workflow checks against the tag. */
export const APP_VERSION: string = version;

const MAX_FILES = 100_000;
/** Browsers can't hold much more than this in memory at once. */
const MAX_TOTAL_BYTES = 2 * 1024 * 1024 * 1024;

const manifestSchema = z.object({
  schema: z.enum(READABLE_SCHEMAS),
  kind: z.literal("backup"),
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
export type BackupManifest = z.infer<typeof manifestSchema>;

export class BackupError extends Error {
  constructor(public readonly problems: string[]) {
    super(problems.length === 1 ? problems[0] : `${problems.length} problems: ${problems.join("; ")}`);
    this.name = "BackupError";
  }
}

export function backupFileName(date: Date = new Date()): string {
  return `authoro-backup-${date.toISOString().slice(0, 10)}.zip`;
}

/** A file name safe inside a zip on every operating system. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 120);
  return cleaned || "file";
}

export function mediaPath(mediaId: string, name: string): string {
  return `media/${mediaId}-${safeFileName(name)}`;
}

async function hashBytes(bytes: Uint8Array): Promise<string> {
  return formatHash(await sha256Hex(bytes));
}

function readme(createdAt: string, data: TrackerData): string {
  return [
    `${APP_NAME} backup`,
    `Made ${createdAt} by ${data.profile?.displayName ?? "an unnamed profile"}.`,
    "",
    "This file holds everything the Works Tracker stored in one browser:",
    "  data.json      songs, versions, people, shares, declarations and history",
    "  media/         the files that were attached, unchanged",
    "  manifest.json  the size and SHA-256 fingerprint of every file here",
    "",
    "To restore it, open the Works Tracker and choose Import a backup.",
    "The tracker checks every fingerprint before it replaces anything.",
    "",
    "Everything in here was supplied by the person who made the backup.",
    "It is not a registration, not a contract and not legal advice.",
    "",
  ].join("\n");
}

/** Builds a backup zip from the records and the media bytes, keyed by media id. */
export async function buildBackup(
  data: TrackerData,
  blobs: ReadonlyMap<string, Uint8Array>,
  createdAt: string = new Date().toISOString(),
): Promise<Uint8Array> {
  const snapshot: Snapshot = { schema: TRACKER_SCHEMA, exportedAt: createdAt, ...data };
  const files: { path: string; bytes: Uint8Array; compress: boolean }[] = [
    { path: "data.json", bytes: strToU8(JSON.stringify(snapshot, null, 2)), compress: true },
    { path: "README.txt", bytes: strToU8(readme(createdAt, data)), compress: true },
  ];
  for (const media of data.media) {
    const bytes = blobs.get(media.id);
    if (!bytes) throw new BackupError([`The file "${media.name}" is missing from this browser's storage.`]);
    files.push({ path: mediaPath(media.id, media.name), bytes, compress: false });
  }

  const manifest: BackupManifest = {
    schema: TRACKER_SCHEMA,
    kind: "backup",
    createdAt,
    generator: `${APP_NAME} ${APP_VERSION}`,
    files: [],
  };
  for (const file of files) {
    manifest.files.push({
      path: file.path,
      bytes: file.bytes.byteLength,
      sha256: await hashBytes(file.bytes),
    });
  }

  const zippable: Zippable = {
    "manifest.json": [strToU8(JSON.stringify(manifest, null, 2)), { level: 6 }],
  };
  for (const file of files) zippable[file.path] = [file.bytes, { level: file.compress ? 6 : 0 }];
  return zipSync(zippable, { mtime: new Date(createdAt) });
}

function isSafePath(path: string): boolean {
  return !path.startsWith("/") && !path.includes("\\") && !path.split("/").some((part) => part === "..");
}

function issues(error: z.ZodError, prefix: string): string[] {
  return error.issues.slice(0, 10).map((issue) => `${prefix}${issue.path.join(".")}: ${issue.message}`);
}

export interface ReadBackup {
  snapshot: Snapshot;
  blobs: Map<string, Uint8Array>;
  manifest: BackupManifest;
}

/** Unpacks and checks a backup. Throws BackupError listing what's wrong. */
export async function readBackup(zipBytes: Uint8Array): Promise<ReadBackup> {
  let files: Record<string, Uint8Array>;
  try {
    let count = 0;
    let total = 0;
    files = unzipSync(zipBytes, {
      filter: (file) => {
        count += 1;
        total += file.originalSize;
        if (count > MAX_FILES || total > MAX_TOTAL_BYTES)
          throw new BackupError(["This backup is too large."]);
        return !file.name.endsWith("/");
      },
    });
  } catch (error) {
    if (error instanceof BackupError) throw error;
    throw new BackupError(["This isn't a zip file the tracker can read."]);
  }

  const manifestBytes = files["manifest.json"];
  if (!manifestBytes) throw new BackupError(["This zip has no manifest.json, so it isn't a tracker backup."]);
  let manifestJson: unknown;
  try {
    manifestJson = JSON.parse(strFromU8(manifestBytes));
  } catch {
    throw new BackupError(["manifest.json isn't valid JSON."]);
  }
  const format = (manifestJson as { schema?: unknown } | null)?.schema;
  if (
    typeof format === "string" &&
    format.startsWith("authoro-tracker/") &&
    !(READABLE_SCHEMAS as readonly string[]).includes(format)
  ) {
    throw new BackupError([
      "This backup was made by a newer Works Tracker. Download the latest tracker from authoro.net to open it.",
    ]);
  }
  const manifestResult = manifestSchema.safeParse(manifestJson);
  if (!manifestResult.success) throw new BackupError(issues(manifestResult.error, "manifest.json "));
  const manifest = manifestResult.data;

  const problems: string[] = [];
  const listed = new Map<string, Uint8Array>();
  for (const entry of manifest.files) {
    if (!isSafePath(entry.path)) {
      problems.push(`${entry.path}: unsafe path`);
      continue;
    }
    const bytes = files[entry.path];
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
  if (problems.length) throw new BackupError(problems);

  const dataBytes = listed.get("data.json");
  if (!dataBytes) throw new BackupError(["This backup has no data.json."]);
  let dataJson: unknown;
  try {
    dataJson = JSON.parse(strFromU8(dataBytes));
  } catch {
    throw new BackupError(["data.json isn't valid JSON."]);
  }
  const snapshotResult = snapshotSchema.safeParse(dataJson);
  if (!snapshotResult.success) throw new BackupError(issues(snapshotResult.error, "data.json "));
  const snapshot = snapshotResult.data;
  if (snapshot.schema !== manifest.schema) {
    throw new BackupError(["manifest.json and data.json disagree about which format this backup is in."]);
  }

  problems.push(...checkReferences(snapshot));

  const blobs = new Map<string, Uint8Array>();
  for (const media of snapshot.media) {
    const bytes = listed.get(mediaPath(media.id, media.name));
    if (!bytes) {
      problems.push(`The file "${media.name}" is missing from the backup`);
      continue;
    }
    if (bytes.byteLength !== media.byteLength) problems.push(`"${media.name}" has the wrong size`);
    if (media.contentHash && (await hashBytes(bytes)) !== media.contentHash) {
      problems.push(`"${media.name}" doesn't match its recorded fingerprint`);
    }
    blobs.set(media.id, bytes);
  }

  const chain = await verifyChain(snapshot.history);
  if (!chain.ok) problems.push(`History entry ${chain.seq} ${chain.reason}`);

  if (problems.length) throw new BackupError(problems);
  return { snapshot, blobs, manifest };
}
