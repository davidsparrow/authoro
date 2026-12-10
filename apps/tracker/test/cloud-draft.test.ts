// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { buildCloudDraft } from "../src/cloud-draft";
import { sampleData } from "./fixtures";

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
        (statement) => statement.text === "Lyrics: Fully manually composed (declared by Sam Rivera)",
      ),
    ).toBe(true);
    expect(draft.contributors).toEqual([
      { name: "Sam Rivera", role: "Songwriter", compositionShare: "50.00", masterShare: null },
      { name: "Jo Okafor", role: "Co-writer", compositionShare: "50.00", masterShare: null },
    ]);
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
});
