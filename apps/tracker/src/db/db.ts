// SPDX-License-Identifier: Apache-2.0
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  Attribute,
  Contributor,
  HistoryEntry,
  Media,
  OutsideDocument,
  Person,
  Profile,
  Song,
} from "../model/schema";

/**
 * A file's bytes. Stored as an ArrayBuffer rather than a Blob because WebKit
 * (Safari) refuses to put Blob or File objects in IndexedDB.
 */
export interface BlobRecord {
  id: string;
  bytes: ArrayBuffer;
  type: string;
}

export interface TrackerDB extends DBSchema {
  profile: { key: string; value: Profile };
  people: { key: string; value: Person };
  songs: { key: string; value: Song };
  contributors: { key: string; value: Contributor; indexes: { songId: string } };
  attributes: { key: string; value: Attribute; indexes: { songId: string } };
  media: { key: string; value: Media };
  blobs: { key: string; value: BlobRecord };
  documents: { key: string; value: OutsideDocument };
  history: { key: number; value: HistoryEntry };
}

export type TrackerDatabase = IDBPDatabase<TrackerDB>;
export type RecordStore =
  "profile" | "people" | "songs" | "contributors" | "attributes" | "media" | "documents";
export const ALL_STORES = [
  "profile",
  "people",
  "songs",
  "contributors",
  "attributes",
  "media",
  "blobs",
  "documents",
  "history",
] as const;

// The tracker was the Song Tracker until 0.5.0. The database keeps that name:
// renaming it would leave every browser's records behind.
export const DB_NAME = "authoro-song-tracker";

export function openTrackerDb(name: string = DB_NAME): Promise<TrackerDatabase> {
  return openDB<TrackerDB>(name, 1, {
    upgrade(db) {
      db.createObjectStore("profile", { keyPath: "id" });
      db.createObjectStore("people", { keyPath: "id" });
      db.createObjectStore("songs", { keyPath: "id" });
      db.createObjectStore("contributors", { keyPath: "id" }).createIndex("songId", "songId");
      db.createObjectStore("attributes", { keyPath: "id" }).createIndex("songId", "songId");
      db.createObjectStore("media", { keyPath: "id" });
      db.createObjectStore("blobs", { keyPath: "id" });
      db.createObjectStore("documents", { keyPath: "id" });
      // Entries are only ever added, never put or deleted: `add` fails if a sequence number is taken.
      db.createObjectStore("history", { keyPath: "seq" });
    },
  });
}
