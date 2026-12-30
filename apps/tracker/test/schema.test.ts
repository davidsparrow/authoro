// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { checkReferences, snapshotSchema, songSchema, TRACKER_SCHEMA } from "../src/model/schema";
import { AT, contributor, sampleData, song } from "./fixtures";

const snapshot = async () => ({ schema: TRACKER_SCHEMA, exportedAt: AT, ...(await sampleData()) });

describe("snapshot schema", () => {
  it("accepts a well-formed snapshot", async () => {
    expect(snapshotSchema.safeParse(await snapshot()).success).toBe(true);
  });

  it("rejects a schema version it doesn't know", async () => {
    expect(snapshotSchema.safeParse({ ...(await snapshot()), schema: "authoro-tracker/4" }).success).toBe(
      false,
    );
  });

  it("reads a version 1 snapshot, which kept no sources", async () => {
    const old = { ...(await snapshot()), schema: "authoro-tracker/1" };
    old.songs = old.songs.map(({ sources: _sources, ...song }) => song as typeof song & { sources: [] });
    const parsed = snapshotSchema.parse(old);
    expect(parsed.songs[0]!.sources).toEqual([]);
  });

  it("checks sources with core's rules", () => {
    const base = song("S-1");
    expect(songSchema.safeParse({ ...base, sources: [{ action: "mastered", tool: "LANDR" }] }).success).toBe(
      true,
    );
    expect(
      songSchema.safeParse({ ...base, sources: [{ action: "made", tool: "X", url: "javascript:alert(1)" }] })
        .success,
    ).toBe(false);
  });

  it("rejects malformed hashes, unknown values and oversized text", () => {
    const base = song("S-1");
    expect(
      songSchema.safeParse({ ...base, lyrics: { text: "x", contentHash: "md5:abc", textHash: "sha256:00" } })
        .success,
    ).toBe(false);
    expect(songSchema.safeParse({ ...base, versionKind: "bootleg" }).success).toBe(false);
    expect(songSchema.safeParse({ ...base, title: "x".repeat(201) }).success).toBe(false);
    expect(songSchema.safeParse({ ...base, title: "" }).success).toBe(false);
    expect(songSchema.safeParse({ ...base, id: "../../etc" }).success).toBe(false);
  });

  it("rejects shares that aren't whole hundredths between 0 and 100", async () => {
    const data = await snapshot();
    for (const bad of [10_001, -1, 33.5]) {
      const contributors = [{ ...data.contributors[0]!, compositionShare: bad }];
      expect(snapshotSchema.safeParse({ ...data, contributors }).success).toBe(false);
    }
  });

  it("rejects declaration answers outside core's vocabulary", () => {
    const aspects = { lyrics: { answer: "human", declaredBy: "P-SAM", declaredAt: AT } };
    expect(songSchema.safeParse({ ...song("S-1"), aspects }).success).toBe(false);
  });

  it("rejects levels that aren't one of the seven, and parts that aren't strips", () => {
    const said = (level: unknown) => ({ level, declaredBy: "P-SAM", declaredAt: AT });
    const ok = (levels: unknown) => songSchema.safeParse({ ...song("S-1"), levels }).success;
    expect(ok({ pro: said("very-heavy") })).toBe(true);
    for (const level of ["some", "manual", 40, "40%", null]) expect(ok({ lyrics: said(level) })).toBe(false);
    expect(ok({ production: said("little") })).toBe(false);
  });
});

describe("checkReferences", () => {
  it("passes consistent data", async () => {
    expect(checkReferences(await sampleData())).toEqual([]);
  });

  it("finds ids that point nowhere", async () => {
    const data = await sampleData();
    data.contributors.push(contributor("C-9", "S-404", "P-SAM"));
    data.songs.push(song("S-2", { firstVersionId: "S-404", versionKind: "remix" }));
    const problems = checkReferences(data);
    expect(problems.some((problem) => problem.includes("C-9"))).toBe(true);
    expect(problems.some((problem) => problem.includes("S-2 firstVersionId"))).toBe(true);
  });

  it("finds levels and ticks from nobody on record", async () => {
    const data = await sampleData();
    data.songs[0]!.levels.melody = { level: "little", declaredBy: "P-GONE", declaredAt: AT };
    data.songs[0]!.agreed = {
      compositionShare: { declaredBy: "P-LOST", declaredAt: AT },
      masterShare: null,
    };
    const problems = checkReferences(data).join("\n");
    expect(problems).toContain("P-GONE");
    expect(problems).toContain("P-LOST");
  });

  it("finds duplicate ids", async () => {
    const data = await sampleData();
    data.people.push({ ...data.people[0]! });
    expect(checkReferences(data).some((problem) => problem.includes("appears twice"))).toBe(true);
  });

  it("keeps the first-version rule", async () => {
    const data = await sampleData();
    data.songs.push(song("S-2", { firstVersionId: null, versionKind: "remix" }));
    data.songs.push(song("S-3", { firstVersionId: "S-1", versionKind: "first" }));
    const problems = checkReferences(data);
    expect(problems.filter((problem) => problem.includes("only a first version"))).toHaveLength(2);
  });
});
