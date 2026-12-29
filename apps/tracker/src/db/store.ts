// SPDX-License-Identifier: Apache-2.0
/**
 * The tracker's store: every read and write of the browser database.
 *
 * All records are held in memory (they are small; media bytes stay in
 * IndexedDB) and every write goes through one queue. A write validates its
 * records, computes their history entries, then stores the records and the
 * entries in one IndexedDB transaction, so a change is never saved without
 * its history entry or the other way round.
 *
 * The history store is only ever appended to. There is no method here that
 * edits or removes an entry; wiping the whole database is the only way to
 * clear it, and importing a backup replaces it with the backup's verified
 * chain.
 */

import {
  AI_LEVELS,
  fingerprintDocument,
  fingerprintPastedText,
  inferMediaType,
  type AiLevel,
  type Source,
} from "@authoro/core";
import { buildBackup, backupFileName, type ReadBackup } from "../model/backup";
import { BACKUP_SUMMARY, restoredSummary } from "../model/backup-state";
import { nextEntry, type HistoryFields } from "../model/history";
import { newId, now } from "../model/ids";
import { columnStatus, type ShareColumn } from "../model/shares";
import {
  attributeSchema,
  contributorSchema,
  documentSchema,
  emptyData,
  mediaSchema,
  NOTHING_AGREED,
  personSchema,
  profileSchema,
  songSchema,
  type Attribute,
  type AttributeType,
  type Capacity,
  type Contributor,
  type HistoryEntry,
  type LensId,
  type Media,
  type OutsideDocument,
  type PartId,
  type Person,
  type Profile,
  type Song,
  type TrackerData,
  type VersionKind,
} from "../model/schema";
import { PART_LABELS, RIGHTS } from "../model/splitmark";
import { ALL_STORES, openTrackerDb, type RecordStore, type TrackerDatabase } from "./db";

/** The records that carry sources: where each was made, kept or sent. */
export type SourceTarget = { store: "songs" | "attributes" | "documents"; id: string };

/**
 * Records saved before the tracker kept sources have none. Fill them in on
 * read, so the rest of the app can rely on the field; the stored record
 * gains it the next time it's saved.
 */
function withSources<T extends { sources: Source[] }>(record: T): T {
  return Array.isArray(record.sources) ? record : { ...record, sources: [] };
}

/**
 * Songs and people saved before SplitMark have no levels, ticks or parts. As
 * with sources, they're filled in on read. What was recorded then is untouched.
 */
function withSplitMark(song: Song): Song {
  return {
    ...song,
    levels: song.levels ?? {},
    agreed: song.agreed ?? NOTHING_AGREED,
    showShares: song.showShares ?? false,
  };
}
const withParts = (contributor: Contributor): Contributor => ({
  ...contributor,
  parts: contributor.parts ?? null,
});

/** Web Crypto hashes a whole file in memory, so larger files are stored but not fingerprinted. */
export const MAX_FINGERPRINT_BYTES = 100 * 1024 * 1024;

type RecordOf = {
  profile: Profile;
  people: Person;
  songs: Song;
  contributors: Contributor;
  attributes: Attribute;
  media: Media;
  documents: OutsideDocument;
};

const SCHEMAS = {
  profile: profileSchema,
  people: personSchema,
  songs: songSchema,
  contributors: contributorSchema,
  attributes: attributeSchema,
  media: mediaSchema,
  documents: documentSchema,
} as const;

type Change =
  | {
      kind: "put";
      store: RecordStore;
      record: RecordOf[RecordStore];
      action: HistoryFields["action"];
      summary: string;
    }
  | { kind: "delete"; store: RecordStore; id: string; summary: string };

export interface PreparedFile {
  media: Media;
  blob: Blob;
}

/** Fingerprints a file the person picked. Large files are kept but not fingerprinted. */
export async function prepareFile(file: File | Blob, name?: string): Promise<PreparedFile> {
  const fileName = name ?? ("name" in file && file.name ? file.name : "file");
  const mediaType = inferMediaType(fileName, file.type);
  let contentHash: string | null = null;
  let textHash: string | null = null;
  if (file.size <= MAX_FINGERPRINT_BYTES) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const fingerprint = await fingerprintDocument({ bytes, mediaType });
    contentHash = fingerprint.contentHash;
    textHash = fingerprint.textHash ?? null;
  }
  const media = mediaSchema.parse({
    id: newId("M"),
    name: fileName.slice(0, 255),
    mediaType: mediaType.slice(0, 160),
    byteLength: file.size,
    contentHash,
    textHash,
    addedAt: now(),
  });
  return { media, blob: file };
}

export async function lyricsRecord(text: string): Promise<Song["lyrics"]> {
  if (!text.trim()) return null;
  const fingerprint = await fingerprintPastedText(text);
  return { text, contentHash: fingerprint.contentHash, textHash: fingerprint.textHash! };
}

const BOTH: ShareColumn[] = ["compositionShare", "masterShare"];

let lastStamp = 0;

/**
 * Timestamps a millisecond apart, so records created together keep their
 * order. Each call starts after the previous call's last stamp, so records
 * created one after another, even within the same millisecond, keep theirs too.
 */
export function timestamps(count: number): string[] {
  const start = Math.max(Date.now(), lastStamp + 1);
  lastStamp = start + count - 1;
  return Array.from({ length: count }, (_, index) => new Date(start + index).toISOString());
}

// Ties on the timestamp fall back to the id, so the order never depends on
// the order records were read in: a restored backup lists things as before.
const byTime = (a: { at: string; id: string }, b: { at: string; id: string }) =>
  a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
const byCreated = <T extends { createdAt: string; id: string }>(a: T, b: T) =>
  byTime({ at: a.createdAt, id: a.id }, { at: b.createdAt, id: b.id });

function sortData(data: TrackerData): TrackerData {
  return {
    ...data,
    people: [...data.people].sort(byCreated),
    songs: [...data.songs].sort(byCreated),
    contributors: [...data.contributors].sort(byCreated),
    attributes: [...data.attributes].sort(byCreated),
    documents: [...data.documents].sort(byCreated),
    media: [...data.media].sort((a, b) => byTime({ at: a.addedAt, id: a.id }, { at: b.addedAt, id: b.id })),
    history: [...data.history].sort((a, b) => a.seq - b.seq),
  };
}

export function personName(person: Pick<Person, "legalName" | "stageName"> | undefined): string {
  if (!person) return "Unknown person";
  return person.stageName || person.legalName;
}

export interface SetupAnswers {
  displayName: string;
  mode: Profile["mode"];
  lens: LensId;
  capacity?: Capacity;
  company?: string;
}

export interface NewSongBundle {
  song: Song;
  contributors: Contributor[];
  people: Person[];
  attributes: { attribute: Attribute; file?: PreparedFile }[];
  documents: { document: OutsideDocument; file?: PreparedFile }[];
  profile?: Profile;
}

export class TrackerStore {
  data: TrackerData = emptyData();
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();

  private constructor(private readonly db: TrackerDatabase) {}

  static async open(name?: string): Promise<TrackerStore> {
    const store = new TrackerStore(await openTrackerDb(name));
    await store.reload();
    return store;
  }

  close(): void {
    this.db.close();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  async reload(): Promise<void> {
    const tx = this.db.transaction(
      ["profile", "people", "songs", "contributors", "attributes", "media", "documents", "history"],
      "readonly",
    );
    const [profiles, people, songs, contributors, attributes, media, documents, history] = await Promise.all([
      tx.objectStore("profile").getAll(),
      tx.objectStore("people").getAll(),
      tx.objectStore("songs").getAll(),
      tx.objectStore("contributors").getAll(),
      tx.objectStore("attributes").getAll(),
      tx.objectStore("media").getAll(),
      tx.objectStore("documents").getAll(),
      tx.objectStore("history").getAll(),
    ]);
    await tx.done;
    this.data = sortData({
      profile: profiles[0] ?? null,
      people,
      songs: songs.map((song) => withSplitMark(withSources(song))),
      contributors: contributors.map(withParts),
      attributes: attributes.map(withSources),
      media,
      documents: documents.map(withSources),
      history,
    });
    this.notify();
  }

  private run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task, task);
    this.queue = result.catch(() => undefined);
    return result;
  }

  /** Validates, hashes and stores a set of changes with their history entries, atomically. */
  private commit(
    changes: Change[],
    blobs: { put?: PreparedFile[]; remove?: string[] } = {},
  ): Promise<HistoryEntry[]> {
    return this.run(async () => {
      const validated = changes.map((change) =>
        change.kind === "put" ? { ...change, record: SCHEMAS[change.store].parse(change.record) } : change,
      );
      const entries: HistoryEntry[] = [];
      let previous = this.data.history.at(-1);
      for (const change of validated) {
        const fields: HistoryFields =
          change.kind === "put"
            ? {
                action: change.action,
                store: change.store,
                recordId: change.record.id,
                summary: change.summary,
              }
            : { action: "delete", store: change.store, recordId: change.id, summary: change.summary };
        previous = await nextEntry(previous, fields, change.kind === "put" ? change.record : null);
        entries.push(previous);
      }

      // Read file bytes before the transaction: awaiting anything else inside it would end it early.
      const blobRecords = await Promise.all(
        (blobs.put ?? []).map(async (file) => ({
          id: file.media.id,
          bytes: await file.blob.arrayBuffer(),
          type: file.media.mediaType,
        })),
      );

      const tx = this.db.transaction(ALL_STORES, "readwrite");
      try {
        for (const change of validated) {
          // idb's typed stores don't narrow on a union of store names.
          const store = tx.objectStore(change.store) as unknown as {
            put(value: unknown): Promise<unknown>;
            delete(key: string): Promise<unknown>;
          };
          if (change.kind === "put") await store.put(change.record);
          else await store.delete(change.id);
        }
        for (const record of blobRecords) await tx.objectStore("blobs").put(record);
        for (const id of blobs.remove ?? []) await tx.objectStore("blobs").delete(id);
        for (const entry of entries) await tx.objectStore("history").add(entry);
        await tx.done;
      } catch (error) {
        try {
          tx.abort();
        } catch {
          // Already finished or aborted.
        }
        await this.reload();
        throw error;
      }

      const next = { ...this.data };
      for (const change of validated) {
        if (change.store === "profile") {
          next.profile = change.kind === "put" ? (change.record as Profile) : null;
          continue;
        }
        const list = next[change.store] as { id: string }[];
        const id = change.kind === "put" ? change.record.id : change.id;
        const without = list.filter((record) => record.id !== id);
        (next[change.store] as { id: string }[]) =
          change.kind === "put" ? [...without, change.record] : without;
      }
      next.history = [...next.history, ...entries];
      this.data = sortData(next);
      this.notify();
      return entries;
    });
  }

  // ---- lookups -------------------------------------------------------------

  person(id: string | null | undefined): Person | undefined {
    return id ? this.data.people.find((person) => person.id === id) : undefined;
  }

  song(id: string): Song | undefined {
    return this.data.songs.find((song) => song.id === id);
  }

  media(id: string | null | undefined): Media | undefined {
    return id ? this.data.media.find((media) => media.id === id) : undefined;
  }

  contributorsOf(songId: string): Contributor[] {
    return this.data.contributors.filter((contributor) => contributor.songId === songId);
  }

  attributesOf(songId: string): Attribute[] {
    return this.data.attributes.filter((attribute) => attribute.songId === songId);
  }

  documentsOf(songId: string): OutsideDocument[] {
    return this.data.documents.filter((document) => document.songId === songId);
  }

  /** The first version and every version derived from it, oldest first. */
  versionsOf(songId: string): Song[] {
    const song = this.song(songId);
    if (!song) return [];
    const rootId = song.firstVersionId ?? song.id;
    // The first version leads; the rest follow in the order they were made.
    return this.data.songs
      .filter((candidate) => candidate.id === rootId || candidate.firstVersionId === rootId)
      .sort((a, b) => (a.id === rootId ? -1 : b.id === rootId ? 1 : 0));
  }

  /** History entries about a song family and everything attached to it. */
  historyOf(songId: string): HistoryEntry[] {
    const ids = new Set<string>();
    for (const version of this.versionsOf(songId)) {
      ids.add(version.id);
      this.contributorsOf(version.id).forEach((record) => ids.add(record.id));
      this.attributesOf(version.id).forEach((record) => {
        ids.add(record.id);
        if (record.mediaId) ids.add(record.mediaId);
      });
      this.documentsOf(version.id).forEach((record) => {
        ids.add(record.id);
        if (record.mediaId) ids.add(record.mediaId);
      });
    }
    const songIds = new Set(this.versionsOf(songId).map((version) => version.id));
    return this.data.history.filter(
      (entry) => ids.has(entry.recordId) || (entry.action === "delete" && songIds.has(entry.recordId)),
    );
  }

  async blob(mediaId: string): Promise<Blob | undefined> {
    const record = await this.db.get("blobs", mediaId);
    return record ? new Blob([record.bytes], { type: record.type }) : undefined;
  }

  // ---- profile and people -------------------------------------------------

  async setup(answers: SetupAnswers): Promise<void> {
    const at = now();
    const self: Person = personSchema.parse({
      id: newId("P"),
      legalName: answers.displayName,
      createdAt: at,
      updatedAt: at,
    });
    const profile: Profile = profileSchema.parse({
      id: "profile",
      displayName: answers.displayName,
      mode: answers.mode,
      lens: answers.lens,
      selfPersonId: self.id,
      representative:
        answers.mode === "representative"
          ? { capacity: answers.capacity ?? "manager", company: answers.company ?? "" }
          : null,
      createdAt: at,
      updatedAt: at,
    });
    await this.commit([
      {
        kind: "put",
        store: "people",
        record: self,
        action: "setup",
        summary: `Added ${answers.displayName}`,
      },
      { kind: "put", store: "profile", record: profile, action: "setup", summary: "Set up the tracker" },
    ]);
  }

  async updateProfile(patch: Partial<Profile>, summary = "Updated your details"): Promise<void> {
    const current = this.data.profile;
    if (!current) throw new Error("Set up the tracker first.");
    const record = { ...current, ...patch, id: "profile" as const, updatedAt: now() };
    await this.commit([{ kind: "put", store: "profile", record, action: "update", summary }]);
  }

  async savePerson(person: Person): Promise<Person> {
    const exists = this.person(person.id);
    const record = { ...person, updatedAt: now() };
    await this.commit([
      {
        kind: "put",
        store: "people",
        record,
        action: exists ? "update" : "create",
        summary: `${exists ? "Updated" : "Added"} ${personName(person)}`,
      },
    ]);
    return record;
  }

  newPerson(legalName: string, extra: Partial<Person> = {}, at = now()): Person {
    return personSchema.parse({ id: newId("P"), legalName, ...extra, createdAt: at, updatedAt: at });
  }

  /** Where a person is used; a person can only be removed when this is empty. */
  usesOf(personId: string): string[] {
    const uses: string[] = [];
    if (this.data.profile?.selfPersonId === personId) uses.push("you");
    if (this.data.profile?.clientIds.includes(personId)) uses.push("a client");
    for (const song of this.data.songs) {
      if (song.subjectPersonId === personId || song.representation?.clientId === personId)
        uses.push(song.title);
    }
    for (const contributor of this.data.contributors) {
      if (contributor.personId === personId) uses.push(this.song(contributor.songId)?.title ?? "a song");
    }
    return [...new Set(uses)];
  }

  async deletePerson(personId: string): Promise<void> {
    const uses = this.usesOf(personId);
    if (uses.length) throw new Error(`This person is still on: ${uses.join(", ")}.`);
    const person = this.person(personId);
    await this.commit([
      { kind: "delete", store: "people", id: personId, summary: `Removed ${personName(person)}` },
    ]);
  }

  // ---- songs --------------------------------------------------------------

  async createSong(bundle: NewSongBundle): Promise<Song> {
    const changes: Change[] = [];
    for (const person of bundle.people) {
      const exists = this.person(person.id);
      changes.push({
        kind: "put",
        store: "people",
        record: person,
        action: exists ? "update" : "create",
        summary: `${exists ? "Updated" : "Added"} ${personName(person)}`,
      });
    }
    const firstSave = this.data.songs.length === 0;
    const profile = bundle.profile ?? this.data.profile;
    if (profile && (bundle.profile || (firstSave && !profile.persistRequested))) {
      changes.push({
        kind: "put",
        store: "profile",
        record: { ...profile, persistRequested: true, updatedAt: now() },
        action: "update",
        summary: "Updated your details",
      });
    }
    changes.push({
      kind: "put",
      store: "songs",
      record: bundle.song,
      action: "create",
      summary:
        bundle.song.versionKind === "first"
          ? `Added "${bundle.song.title}"`
          : `Added a ${bundle.song.versionKind} version of "${bundle.song.title}"`,
    });
    for (const contributor of bundle.contributors) {
      changes.push({
        kind: "put",
        store: "contributors",
        record: contributor,
        action: "create",
        summary: `Added ${personName(this.person(contributor.personId) ?? bundle.people.find((p) => p.id === contributor.personId))} to "${bundle.song.title}"`,
      });
    }
    const files: PreparedFile[] = [];
    for (const { attribute, file } of bundle.attributes) {
      if (file) {
        files.push(file);
        changes.push({
          kind: "put",
          store: "media",
          record: file.media,
          action: "create",
          summary: `Attached ${file.media.name}`,
        });
      }
      changes.push({
        kind: "put",
        store: "attributes",
        record: attribute,
        action: "create",
        summary: `Added ${attribute.label}`,
      });
    }
    for (const { document, file } of bundle.documents) {
      if (file) {
        files.push(file);
        changes.push({
          kind: "put",
          store: "media",
          record: file.media,
          action: "create",
          summary: `Attached ${file.media.name}`,
        });
      }
      changes.push({
        kind: "put",
        store: "documents",
        record: document,
        action: "create",
        summary: `Added a document from ${document.company}`,
      });
    }
    await this.commit(changes, { put: files });
    if (firstSave) void requestPersistence();
    return this.song(bundle.song.id)!;
  }

  async updateSong(song: Song, summary?: string): Promise<void> {
    await this.commit([
      {
        kind: "put",
        store: "songs",
        record: { ...song, updatedAt: now() },
        action: "update",
        summary: summary ?? `Updated "${song.title}"`,
      },
    ]);
  }

  async deleteSong(songId: string): Promise<void> {
    const song = this.song(songId);
    if (!song) return;
    if (song.firstVersionId === null && this.data.songs.some((other) => other.firstVersionId === songId)) {
      throw new Error("This first version has other versions. Delete those first.");
    }
    const changes: Change[] = [];
    const mediaIds: string[] = [];
    for (const contributor of this.contributorsOf(songId)) {
      changes.push({
        kind: "delete",
        store: "contributors",
        id: contributor.id,
        summary: `Removed a contributor from "${song.title}"`,
      });
    }
    for (const attribute of this.attributesOf(songId)) {
      changes.push({
        kind: "delete",
        store: "attributes",
        id: attribute.id,
        summary: `Removed ${attribute.label}`,
      });
      if (attribute.mediaId) mediaIds.push(attribute.mediaId);
    }
    for (const document of this.documentsOf(songId)) {
      changes.push({
        kind: "delete",
        store: "documents",
        id: document.id,
        summary: `Removed a document from ${document.company}`,
      });
      if (document.mediaId) mediaIds.push(document.mediaId);
    }
    for (const mediaId of mediaIds) {
      changes.push({
        kind: "delete",
        store: "media",
        id: mediaId,
        summary: `Removed ${this.media(mediaId)?.name ?? "a file"}`,
      });
    }
    changes.push({ kind: "delete", store: "songs", id: songId, summary: `Deleted "${song.title}"` });
    await this.commit(changes, { remove: mediaIds });
  }

  /** A new version: a new song record tied to the first version, starting from this one's details. */
  async createVersion(sourceId: string, kind: Exclude<VersionKind, "first">, note: string): Promise<Song> {
    const source = this.song(sourceId);
    if (!source) throw new Error("That song no longer exists.");
    const contributors = this.contributorsOf(sourceId);
    const stamps = timestamps(contributors.length + 1);
    const song: Song = songSchema.parse({
      ...source,
      id: newId("S"),
      firstVersionId: source.firstVersionId ?? source.id,
      versionKind: kind,
      versionNote: note,
      // A version is a different recording, so nothing said about the first one carries over.
      levels: {},
      agreed: NOTHING_AGREED,
      showShares: false,
      aspects: {},
      lyrics: kind === "translation" ? null : source.lyrics,
      createdAt: stamps[0],
      updatedAt: stamps[0],
    });
    await this.createSong({
      song,
      people: [],
      attributes: [],
      documents: [],
      contributors: contributors.map((contributor, index) => ({
        ...contributor,
        id: newId("C"),
        songId: song.id,
        createdAt: stamps[index + 1]!,
        updatedAt: stamps[index + 1]!,
      })),
    });
    return song;
  }

  // ---- the SplitMark --------------------------------------------------------

  /** Records the level the person picked for one part, or null to leave it undeclared again. */
  async declareLevel(songId: string, part: PartId, level: AiLevel | null): Promise<void> {
    const song = this.song(songId);
    const declaredBy = this.data.profile?.selfPersonId;
    if (!song || !declaredBy || (song.levels[part]?.level ?? null) === level) return;
    const levels = { ...song.levels };
    if (level) levels[part] = { level, declaredBy, declaredAt: now() };
    else delete levels[part];
    await this.updateSong(
      { ...song, levels },
      `${PART_LABELS[part]} on "${song.title}": ${level ? AI_LEVELS[level].declaration : "set back to not declared"}`,
    );
  }

  /** Records, or takes back, that everyone who needs to agree has agreed on the shares. */
  async setAgreed(songId: string, column: ShareColumn, agreed: boolean): Promise<void> {
    const song = this.song(songId);
    const declaredBy = this.data.profile?.selfPersonId;
    if (!song || !declaredBy || (song.agreed[column] !== null) === agreed) return;
    if (agreed && !columnStatus(this.contributorsOf(songId).map((person) => person[column])).complete) {
      throw new Error("The shares must total exactly 100.00 first, with none left blank.");
    }
    const strip = RIGHTS[column].label.toLowerCase();
    await this.updateSong(
      { ...song, agreed: { ...song.agreed, [column]: agreed ? { declaredBy, declaredAt: now() } : null } },
      agreed
        ? `Said everyone has agreed on the ${strip} shares of "${song.title}"`
        : `Took back that everyone has agreed on the ${strip} shares of "${song.title}"`,
    );
  }

  /**
   * The change that clears a song's ticks, saved together with the change to
   * its shares or people. A tick is about exact people and exact shares, so it
   * never outlives them, and putting the old numbers back doesn't restore it.
   */
  private clearAgreed(songId: string, columns: ShareColumn[], why: string): Change[] {
    const song = this.song(songId);
    const ticked = columns.filter((column) => song?.agreed[column]);
    if (!song || ticked.length === 0) return [];
    const agreed = { ...song.agreed };
    for (const column of ticked) agreed[column] = null;
    const strips = ticked.map((column) => RIGHTS[column].label.toLowerCase()).join(" and ");
    return [
      {
        kind: "put",
        store: "songs",
        record: { ...song, agreed, updatedAt: now() },
        action: "update",
        summary: `Cleared "everyone agreed" for the ${strips} on "${song.title}": ${why}`,
      },
    ];
  }

  // ---- contributors and shares --------------------------------------------

  async saveContributor(contributor: Contributor, person?: Person): Promise<void> {
    const changes: Change[] = [];
    if (person) {
      const exists = this.person(person.id);
      changes.push({
        kind: "put",
        store: "people",
        record: person,
        action: exists ? "update" : "create",
        summary: `${exists ? "Updated" : "Added"} ${personName(person)}`,
      });
    }
    const exists = this.data.contributors.some((record) => record.id === contributor.id);
    const name = personName(person ?? this.person(contributor.personId));
    const title = this.song(contributor.songId)?.title ?? "a song";
    changes.push({
      kind: "put",
      store: "contributors",
      record: { ...contributor, updatedAt: now() },
      action: exists ? "update" : "create",
      summary: exists ? `Updated ${name} on "${title}"` : `Added ${name} to "${title}"`,
    });
    const before = this.data.contributors.find((record) => record.id === contributor.id);
    if (!before || before.personId !== contributor.personId) {
      changes.push(...this.clearAgreed(contributor.songId, BOTH, "the people changed"));
    } else {
      const changed = BOTH.filter((column) => before[column] !== contributor[column]);
      changes.push(...this.clearAgreed(contributor.songId, changed, "the shares changed"));
    }
    await this.commit(changes);
  }

  async deleteContributor(contributorId: string): Promise<void> {
    const contributor = this.data.contributors.find((record) => record.id === contributorId);
    if (!contributor) return;
    await this.commit([
      {
        kind: "delete",
        store: "contributors",
        id: contributorId,
        summary: `Removed ${personName(this.person(contributor.personId))} from "${this.song(contributor.songId)?.title ?? "a song"}"`,
      },
      ...this.clearAgreed(contributor.songId, BOTH, "the people changed"),
    ]);
  }

  /** Sets one share column for several contributors at once. */
  async setShares(
    songId: string,
    column: ShareColumn,
    shares: ReadonlyMap<string, number | null>,
  ): Promise<void> {
    const title = this.song(songId)?.title ?? "a song";
    const label = column === "compositionShare" ? "composition" : "master";
    const changes: Change[] = this.contributorsOf(songId)
      .filter(
        (contributor) => shares.has(contributor.id) && contributor[column] !== shares.get(contributor.id),
      )
      .map((contributor) => ({
        kind: "put",
        store: "contributors",
        record: { ...contributor, [column]: shares.get(contributor.id) ?? null, updatedAt: now() },
        action: "update",
        summary: `Changed ${personName(this.person(contributor.personId))}'s ${label} share on "${title}"`,
      }));
    if (changes.length) {
      await this.commit([...changes, ...this.clearAgreed(songId, [column], "the shares changed")]);
    }
  }

  // ---- materials and documents ----------------------------------------------

  async addAttribute(input: {
    songId: string;
    label: string;
    type: AttributeType;
    text?: string;
    file?: PreparedFile;
  }): Promise<void> {
    const at = now();
    const attribute = attributeSchema.parse({
      id: newId("A"),
      songId: input.songId,
      label: input.label,
      type: input.type,
      text: input.text ?? "",
      mediaId: input.file?.media.id ?? null,
      createdAt: at,
      updatedAt: at,
    });
    const changes: Change[] = [];
    if (input.file) {
      changes.push({
        kind: "put",
        store: "media",
        record: input.file.media,
        action: "create",
        summary: `Attached ${input.file.media.name}`,
      });
    }
    changes.push({
      kind: "put",
      store: "attributes",
      record: attribute,
      action: "create",
      summary: `Added ${attribute.label}`,
    });
    await this.commit(changes, { put: input.file ? [input.file] : [] });
  }

  async updateAttributeText(attributeId: string, label: string, text: string): Promise<void> {
    const attribute = this.data.attributes.find((record) => record.id === attributeId);
    if (!attribute) return;
    await this.commit([
      {
        kind: "put",
        store: "attributes",
        record: { ...attribute, label, text, updatedAt: now() },
        action: "update",
        summary: `Updated ${label}`,
      },
    ]);
  }

  async deleteAttribute(attributeId: string): Promise<void> {
    const attribute = this.data.attributes.find((record) => record.id === attributeId);
    if (!attribute) return;
    const changes: Change[] = [
      { kind: "delete", store: "attributes", id: attributeId, summary: `Removed ${attribute.label}` },
    ];
    if (attribute.mediaId) {
      changes.push({
        kind: "delete",
        store: "media",
        id: attribute.mediaId,
        summary: `Removed ${this.media(attribute.mediaId)?.name ?? "a file"}`,
      });
    }
    await this.commit(changes, { remove: attribute.mediaId ? [attribute.mediaId] : [] });
  }

  async saveDocument(document: OutsideDocument, file?: PreparedFile): Promise<void> {
    const existing = this.data.documents.find((record) => record.id === document.id);
    const changes: Change[] = [];
    const remove: string[] = [];
    if (file) {
      changes.push({
        kind: "put",
        store: "media",
        record: file.media,
        action: "create",
        summary: `Attached ${file.media.name}`,
      });
      if (existing?.mediaId) {
        remove.push(existing.mediaId);
        changes.push({
          kind: "delete",
          store: "media",
          id: existing.mediaId,
          summary: `Replaced ${this.media(existing.mediaId)?.name ?? "a file"}`,
        });
      }
    }
    changes.push({
      kind: "put",
      store: "documents",
      record: { ...document, mediaId: file?.media.id ?? document.mediaId, updatedAt: now() },
      action: existing ? "update" : "create",
      summary: `${existing ? "Updated" : "Added"} a document from ${document.company}`,
    });
    await this.commit(changes, { put: file ? [file] : [], remove });
  }

  async deleteDocument(documentId: string): Promise<void> {
    const document = this.data.documents.find((record) => record.id === documentId);
    if (!document) return;
    const changes: Change[] = [
      {
        kind: "delete",
        store: "documents",
        id: documentId,
        summary: `Removed a document from ${document.company}`,
      },
    ];
    if (document.mediaId) {
      changes.push({
        kind: "delete",
        store: "media",
        id: document.mediaId,
        summary: `Removed ${this.media(document.mediaId)?.name ?? "a file"}`,
      });
    }
    await this.commit(changes, { remove: document.mediaId ? [document.mediaId] : [] });
  }

  /** Replaces the sources on a song, a material or a document. */
  async setSources(target: SourceTarget, sources: Source[], summary: string): Promise<void> {
    const list: { id: string; sources: Source[] }[] = this.data[target.store];
    const record = list.find((item) => item.id === target.id);
    if (!record) return;
    await this.commit([
      {
        kind: "put",
        store: target.store,
        record: { ...record, sources, updatedAt: now() } as RecordOf[typeof target.store],
        action: "update",
        summary,
      },
    ]);
  }

  // ---- backup, import and wipe --------------------------------------------------

  async exportBackup(): Promise<{ bytes: Uint8Array; fileName: string }> {
    const backup = await this.prepareBackup();
    await this.recordBackup(backup.createdAt);
    return backup;
  }

  /** Makes a backup without noting it: it counts once the person has saved it (recordBackup). */
  async prepareBackup(): Promise<{ bytes: Uint8Array; fileName: string; createdAt: string }> {
    const blobs = new Map<string, Uint8Array>();
    for (const media of this.data.media) {
      const blob = await this.blob(media.id);
      if (blob) blobs.set(media.id, new Uint8Array(await blob.arrayBuffer()));
    }
    const createdAt = now();
    const bytes = await buildBackup(this.data, blobs, createdAt);
    return { bytes, fileName: backupFileName(new Date(createdAt)), createdAt };
  }

  /** Notes a saved backup: the date the header shows, and an entry in the history. */
  async recordBackup(createdAt: string): Promise<void> {
    if (this.data.profile) await this.updateProfile({ lastBackupAt: createdAt }, BACKUP_SUMMARY);
  }

  /** Replaces everything in this browser with a checked backup. */
  async replaceWith(backup: ReadBackup): Promise<void> {
    await this.run(async () => {
      const { snapshot, blobs } = backup;
      const tx = this.db.transaction(ALL_STORES, "readwrite");
      for (const name of ALL_STORES) await tx.objectStore(name).clear();
      if (snapshot.profile) await tx.objectStore("profile").put(snapshot.profile);
      for (const record of snapshot.people) await tx.objectStore("people").put(record);
      for (const record of snapshot.songs) await tx.objectStore("songs").put(record);
      for (const record of snapshot.contributors) await tx.objectStore("contributors").put(record);
      for (const record of snapshot.attributes) await tx.objectStore("attributes").put(record);
      for (const record of snapshot.media) await tx.objectStore("media").put(record);
      for (const record of snapshot.documents) await tx.objectStore("documents").put(record);
      for (const record of snapshot.history) await tx.objectStore("history").add(record);
      for (const [id, bytes] of blobs) {
        const media = snapshot.media.find((record) => record.id === id);
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        await tx.objectStore("blobs").put({ id, bytes: copy.buffer, type: media?.mediaType ?? "" });
      }
      await tx.done;
    });
    await this.reload();
    const last = this.data.history.at(-1);
    const entry = await nextEntry(
      last,
      {
        action: "import",
        store: "backup",
        recordId: "backup",
        summary: restoredSummary(backup.manifest.createdAt),
      },
      backup.manifest,
    );
    await this.run(async () => {
      await this.db.add("history", entry);
      this.data = { ...this.data, history: [...this.data.history, entry] };
      this.notify();
    });
  }

  /** Deletes everything this tracker stored in this browser. */
  async wipe(): Promise<void> {
    await this.run(async () => {
      const tx = this.db.transaction(ALL_STORES, "readwrite");
      for (const name of ALL_STORES) await tx.objectStore(name).clear();
      await tx.done;
      this.data = emptyData();
      this.notify();
    });
  }
}

export async function requestPersistence(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
