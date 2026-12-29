// SPDX-License-Identifier: Apache-2.0
/**
 * Turns a checked song file into the records the store saves.
 *
 * The person adding the file is the one who supplies everything in it: they
 * become the song's subject, and each declaration is recorded as theirs, dated
 * when they confirm. A version 1 file holds answers rather than levels: they
 * are kept as answers, and the person picks levels on the song's page. People named in the file are matched to the directory by
 * name, so adding a second song with the same co-writer doesn't duplicate them.
 */

import { inferMediaType } from "@authoro/core";
import { newId } from "../model/ids";
import {
  songSchema,
  type AspectId,
  type AttributeType,
  type Contributor,
  type LensId,
  type OutsideDocument,
  type PartId,
  type Person,
  type Profile,
  type Song,
} from "../model/schema";
import type { ReadSongFile, SongFile } from "../model/song-file";
import { partsForLens } from "../model/splitmark";
import { lyricsRecord, prepareFile, timestamps, type NewSongBundle, type PreparedFile } from "./store";

const DEFAULT_ROLE: Record<LensId, string> = {
  songwriter: "Songwriter",
  producer: "Producer",
  performer: "Artist",
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function typeOf(file: PreparedFile): AttributeType {
  const type = file.media.mediaType;
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  return "file";
}

const hundredths = (percent: number | null) => (percent === null ? null : Math.round(percent * 100));

export interface SongFileSummary {
  /** People named in the file who are already in the directory. */
  known: string[];
  /** People the tracker would add. */
  added: string[];
  files: number;
  bytes: number;
}

/** What adding this file would do, for the confirmation. */
export function summarize(read: ReadSongFile, people: readonly Person[], profile: Profile): SongFileSummary {
  const self = people.find((person) => person.id === profile.selfPersonId);
  const others = read.song.people.filter(
    (person) => !person.you && !(self && sameName(person.name, self.legalName)),
  );
  const known = others.filter((person) =>
    people.some((existing) => sameName(existing.legalName, person.name)),
  );
  return {
    known: known.map((person) => person.name),
    added: others.filter((person) => !known.includes(person)).map((person) => person.name),
    files: read.files.size,
    bytes: [...read.files.values()].reduce((sum, bytes) => sum + bytes.byteLength, 0),
  };
}

function details(song: SongFile) {
  const has = (lens: LensId) => song.lenses.includes(lens);
  return {
    songwriter: has("songwriter")
      ? (song.songwriter ?? {
          wrote: "both" as const,
          withCowriters: song.people.length > 1,
          publisherMode: "unknown" as const,
        })
      : null,
    producer: has("producer")
      ? (song.producer ?? {
          contributions: [],
          wroteMusic: false,
          deal: "not-agreed" as const,
          dealDetail: "",
          beatLicence: "",
        })
      : null,
    performer: has("performer")
      ? (song.performer ?? {
          setup: "solo" as const,
          bandName: "",
          recordingOwner: "",
          released: false,
          releaseDate: "",
          labelOrDistributor: "",
          isrc: "",
          upc: "",
        })
      : null,
  };
}

/** Builds the bundle `TrackerStore.createSong` saves. Nothing is written here. */
export async function songFileBundle(
  read: ReadSongFile,
  existingPeople: readonly Person[],
  profile: Profile,
): Promise<NewSongBundle> {
  if (profile.mode !== "self") {
    throw new Error("Adding a song from a file is for your own songs. Add a client's song with New song.");
  }
  const { song: file, files } = read;
  const selfId = profile.selfPersonId;
  const self = existingPeople.find((person) => person.id === selfId);
  const stamps = timestamps(3 + file.people.length * 2 + file.materials.length + file.documents.length);
  let next = 0;
  const at = () => stamps[next++]!;

  const songId = newId("S");
  const declaredAt = at();
  const aspects: Song["aspects"] = {};
  for (const [aspect, answer] of Object.entries(file.declarations)) {
    if (answer) aspects[aspect as AspectId] = { answer, declaredBy: selfId, declaredAt };
  }
  const levels: Song["levels"] = {};
  for (const [part, level] of Object.entries(file.levels)) {
    if (level) levels[part as PartId] = { level, declaredBy: selfId, declaredAt };
  }
  const lensDetails = details(file);
  const stamp = at();
  const song: Song = songSchema.parse({
    id: songId,
    title: file.title.trim(),
    artist: file.artist.trim(),
    firstVersionId: null,
    versionKind: "first",
    versionNote: file.versionNote.trim(),
    subjectPersonId: selfId,
    representation: null,
    lenses: file.lenses,
    ...lensDetails,
    samples: file.samples ?? null,
    lyrics: file.lyrics ? await lyricsRecord(file.lyrics) : null,
    levels,
    aspects,
    sources: file.sources,
    createdAt: stamp,
    updatedAt: stamp,
  });

  const people: Person[] = [];
  const contributors: Contributor[] = [];
  let selfListed = false;
  for (const entry of file.people) {
    const isSelf = entry.you || (self !== undefined && sameName(entry.name, self.legalName));
    let personId: string;
    if (isSelf) {
      if (selfListed) continue;
      selfListed = true;
      personId = selfId;
    } else {
      const existing = existingPeople.find((person) => sameName(person.legalName, entry.name));
      if (existing) {
        personId = existing.id;
      } else {
        const created = at();
        personId = newId("P");
        people.push({
          id: personId,
          legalName: entry.name.trim(),
          stageName: entry.stageName.trim(),
          email: "",
          phone: "",
          society: "",
          ipi: "",
          publisher: "",
          neighbouringSociety: "",
          notes: "",
          createdAt: created,
          updatedAt: created,
        });
      }
    }
    const created = at();
    contributors.push({
      id: newId("C"),
      songId,
      personId,
      role: entry.role.trim() || (isSelf ? DEFAULT_ROLE[file.lenses[0]!] : "Contributor"),
      parts: entry.parts,
      aspects: entry.aspects,
      compositionShare: hundredths(entry.compositionShare),
      masterShare: hundredths(entry.masterShare),
      createdAt: created,
      updatedAt: created,
    });
  }
  if (!selfListed) {
    const created = at();
    const owned = new Set(
      file.lenses.flatMap((lens) => partsForLens(lens, { lenses: file.lenses, ...lensDetails })),
    );
    contributors.unshift({
      id: newId("C"),
      songId,
      personId: selfId,
      role: DEFAULT_ROLE[file.lenses[0]!],
      parts: [...owned],
      aspects: [],
      compositionShare: null,
      masterShare: null,
      createdAt: created,
      updatedAt: created,
    });
  }

  const prepare = async (path: string) => {
    const bytes = files.get(path)!;
    const name = path.split("/").pop()!;
    // Copy into a fresh buffer: the unzipped bytes may be a view into the whole archive.
    return prepareFile(new Blob([bytes.slice()], { type: inferMediaType(name) }), name);
  };

  const attributes: NewSongBundle["attributes"] = [];
  for (const material of file.materials) {
    const prepared = material.file ? await prepare(material.file) : undefined;
    const created = at();
    attributes.push({
      attribute: {
        id: newId("A"),
        songId,
        label: material.label.trim(),
        type: prepared ? typeOf(prepared) : "text",
        text: material.text ?? "",
        mediaId: prepared?.media.id ?? null,
        sources: material.sources,
        createdAt: created,
        updatedAt: created,
      },
      file: prepared,
    });
  }

  const documents: NewSongBundle["documents"] = [];
  for (const entry of file.documents) {
    const prepared = entry.file ? await prepare(entry.file) : undefined;
    const created = at();
    const document: OutsideDocument = {
      id: newId("D"),
      songId,
      company: entry.company.trim(),
      kind: entry.kind,
      reference: entry.reference.trim(),
      date: entry.date,
      mediaId: prepared?.media.id ?? null,
      note: entry.note.trim(),
      sources: entry.sources,
      createdAt: created,
      updatedAt: created,
    };
    documents.push({ document, file: prepared });
  }

  return { song, contributors, people, attributes, documents };
}
