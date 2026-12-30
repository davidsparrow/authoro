// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import type { Source } from "@authoro/core";
import { buildCloudDraft } from "../src/cloud-draft";
import type { Attribute, Song } from "../src/model/schema";
import { AT, sampleData } from "./fixtures";

describe("cloud draft", () => {
  it("prepares hashes and author-supplied statements, and never finalizes", async () => {
    const data = await sampleData();
    const song = data.songs[0]!;
    const draft = buildCloudDraft({
      song,
      preparedBy: "Sam Rivera",
      people: new Map(data.people.map((person) => [person.id, person])),
      contributors: data.contributors,
      attributes: [],
      documents: [],
      media: new Map(),
    });
    expect(draft.finalized).toBe(false);
    expect(draft.fingerprints).toEqual([
      {
        label: "Lyrics",
        mediaType: "text/plain",
        contentHash: song.lyrics!.contentHash,
        textHash: song.lyrics!.textHash,
      },
    ]);
    expect(draft.statements.length).toBeGreaterThan(0);
    for (const statement of draft.statements) {
      expect(statement.evidenceClass).toBe("self");
      expect(statement.label).toBe("Author supplied");
    }
    expect(
      draft.statements.some(
        (statement) => statement.text === "Lyrics: AI involvement declared as very little by Sam Rivera",
      ),
    ).toBe(true);
    expect(draft.contributors).toEqual([
      { name: "Sam Rivera", role: "Songwriter", compositionShare: "50.00", masterShare: null },
      { name: "Jo Okafor", role: "Co-writer", compositionShare: "50.00", masterShare: null },
    ]);
  });

  it("keeps an answer from before levels in its own words, until a level replaces it", async () => {
    const data = await sampleData();
    const said = { answer: "ai-assisted" as const, declaredBy: "P-SAM", declaredAt: AT };
    const statements = (extra: Partial<Song>) =>
      buildCloudDraft({
        song: { ...data.songs[0]!, levels: {}, ...extra },
        preparedBy: "Sam Rivera",
        people: new Map(data.people.map((person) => [person.id, person])),
        contributors: data.contributors,
        attributes: [],
        documents: [],
        media: new Map(),
      }).statements.map((statement) => statement.text);
    const old = "Music: AI-assisted (declared by Sam Rivera, before levels)";
    expect(statements({ aspects: { music: said } })).toContain(old);
    const now = statements({
      aspects: { music: said },
      levels: { melody: { level: "little", declaredBy: "P-SAM", declaredAt: AT } },
      agreed: { compositionShare: { declaredBy: "P-SAM", declaredAt: AT }, masterShare: null },
    });
    expect(now).not.toContain(old);
    expect(now).toContain("Melody: AI involvement declared as little by Sam Rivera");
    expect(now).toContain("Song shares: Sam Rivera says everyone who needs to agree has agreed");
  });

  it("carries fingerprints, never the lyrics themselves", async () => {
    const data = await sampleData();
    const draft = buildCloudDraft({
      song: data.songs[0]!,
      preparedBy: "Sam Rivera",
      people: new Map(data.people.map((person) => [person.id, person])),
      contributors: data.contributors,
      attributes: [],
      documents: [],
      media: new Map(),
    });
    expect(JSON.stringify(draft)).not.toContain("Paper lanterns on the river");
  });

  it("carries sources with their links, but never storage", async () => {
    const data = await sampleData();
    const songSources: Source[] = [
      { action: "published", tool: "Bandcamp", url: "https://sam.bandcamp.com/track/paper-lanterns" },
      { action: "stored", tool: "Dropbox", url: "https://www.dropbox.com/s/private-folder" },
    ];
    const memo: Attribute = {
      id: "A-1",
      songId: "S-1",
      label: "Voice memo",
      type: "audio",
      text: "",
      mediaId: null,
      sources: [{ action: "mastered", tool: "LANDR", date: "2026-11-12" }],
      createdAt: AT,
      updatedAt: AT,
    };
    const draft = buildCloudDraft({
      song: { ...data.songs[0]!, sources: songSources },
      preparedBy: "Sam Rivera",
      people: new Map(data.people.map((person) => [person.id, person])),
      contributors: data.contributors,
      attributes: [memo],
      documents: [],
      media: new Map(),
    });
    expect(draft.sources).toEqual([
      {
        about: "The song",
        label: "Author supplied",
        text: "Published on Bandcamp",
        url: "https://sam.bandcamp.com/track/paper-lanterns",
        date: null,
      },
      {
        about: "Voice memo",
        label: "Author supplied",
        text: "Mastered with LANDR",
        url: null,
        date: "2026-11-12",
      },
    ]);
    expect(JSON.stringify(draft)).not.toMatch(/dropbox|Stored at/i);
  });
});
