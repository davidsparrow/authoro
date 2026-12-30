// SPDX-License-Identifier: Apache-2.0
// Fictional people and songs for tests.
import { fingerprintPastedText } from "@authoro/core";
import { emptyData, type Contributor, type Person, type Song, type TrackerData } from "../src/model/schema";

export const AT = "2026-12-01T10:00:00.000Z";

export function person(id: string, legalName: string, extra: Partial<Person> = {}): Person {
  return {
    id,
    legalName,
    stageName: "",
    email: "",
    phone: "",
    society: "",
    ipi: "",
    publisher: "",
    neighbouringSociety: "",
    notes: "",
    createdAt: AT,
    updatedAt: AT,
    ...extra,
  };
}

export function song(id: string, extra: Partial<Song> = {}): Song {
  return {
    id,
    title: "Paper Lanterns",
    artist: "The Fictional Band",
    firstVersionId: null,
    versionKind: "first",
    versionNote: "",
    subjectPersonId: "P-SAM",
    representation: null,
    lenses: ["songwriter"],
    songwriter: { wrote: "both", withCowriters: true, publisherMode: "self" },
    producer: null,
    performer: null,
    samples: { answer: "no", note: "" },
    lyrics: null,
    levels: {},
    agreed: { compositionShare: null, masterShare: null },
    showShares: false,
    aspects: {},
    sources: [],
    createdAt: AT,
    updatedAt: AT,
    ...extra,
  };
}

export function contributor(
  id: string,
  songId: string,
  personId: string,
  extra: Partial<Contributor> = {},
): Contributor {
  return {
    id,
    songId,
    personId,
    role: "Songwriter",
    parts: ["lyrics", "melody"],
    aspects: [],
    compositionShare: null,
    masterShare: null,
    createdAt: AT,
    updatedAt: AT,
    ...extra,
  };
}

export async function sampleData(): Promise<TrackerData> {
  const lyrics = await fingerprintPastedText("Paper lanterns on the river\nCarry every word we never said");
  return {
    ...emptyData(),
    profile: {
      id: "profile",
      displayName: "Sam Rivera",
      mode: "self",
      lens: "songwriter",
      selfPersonId: "P-SAM",
      representative: null,
      clientIds: [],
      lastBackupAt: null,
      persistRequested: true,
      createdAt: AT,
      updatedAt: AT,
    },
    people: [
      person("P-SAM", "Sam Rivera", { society: "PRS", ipi: "00123456789" }),
      person("P-JO", "Jo Okafor"),
    ],
    songs: [
      song("S-1", {
        lyrics: {
          text: "Paper lanterns on the river\nCarry every word we never said",
          contentHash: lyrics.contentHash,
          textHash: lyrics.textHash!,
        },
        levels: { lyrics: { level: "very-little", declaredBy: "P-SAM", declaredAt: AT } },
      }),
    ],
    contributors: [
      contributor("C-1", "S-1", "P-SAM", { compositionShare: 5000 }),
      contributor("C-2", "S-1", "P-JO", { role: "Co-writer", compositionShare: 5000 }),
    ],
  };
}
