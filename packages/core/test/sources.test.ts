import { describe, expect, it } from "vitest";
import {
  describeSource,
  isOwnerOnly,
  MAX_SOURCES,
  publicSources,
  SOURCE_ACTION_IDS,
  sourceSchema,
  sourcesSchema,
  type Source,
} from "../src/sources";

describe("sourceSchema", () => {
  it("accepts a tool on its own, and with a link, a date and a note", () => {
    expect(sourceSchema.parse({ action: "made", tool: "Logic Pro" })).toEqual({
      action: "made",
      tool: "Logic Pro",
    });
    const full = {
      action: "mastered",
      tool: "LANDR",
      url: "https://app.landr.com/projects/123",
      date: "2026-11-12",
      note: "Second master, louder",
    };
    expect(sourceSchema.parse(full)).toEqual(full);
  });

  it("trims what it keeps", () => {
    expect(
      sourceSchema.parse({ action: "stored", tool: "  Dropbox ", url: " https://dropbox.com/x " }),
    ).toEqual({
      action: "stored",
      tool: "Dropbox",
      url: "https://dropbox.com/x",
    });
  });

  it("needs a name, and keeps names and notes short and free of hidden characters", () => {
    expect(sourceSchema.safeParse({ action: "made", tool: "" }).success).toBe(false);
    expect(sourceSchema.safeParse({ action: "made", tool: "   " }).success).toBe(false);
    expect(sourceSchema.safeParse({ action: "made", tool: "x".repeat(81) }).success).toBe(false);
    expect(
      sourceSchema.safeParse({ action: "made", tool: `Suno${String.fromCodePoint(0x202e)}` }).success,
    ).toBe(false);
    expect(sourceSchema.safeParse({ action: "made", tool: "Suno", note: "x".repeat(301) }).success).toBe(
      false,
    );
  });

  it("takes links only by the documentation-link rule", () => {
    for (const url of [
      "http://example.com/a",
      "https://localhost/a",
      "javascript:alert(1)",
      "https://a b.com",
    ]) {
      expect(sourceSchema.safeParse({ action: "published", tool: "Site", url }).success, url).toBe(false);
    }
  });

  it("rejects unknown actions and dates that aren't calendar dates", () => {
    expect(sourceSchema.safeParse({ action: "approved", tool: "X" }).success).toBe(false);
    expect(sourceSchema.safeParse({ action: "made", tool: "X", date: "12/11/2026" }).success).toBe(false);
    expect(sourceSchema.safeParse({ action: "made", tool: "X", date: "2026-02-30" }).success).toBe(false);
  });

  it(`holds at most ${MAX_SOURCES} sources`, () => {
    const one: Source = { action: "made", tool: "X" };
    expect(sourcesSchema.safeParse(Array.from({ length: MAX_SOURCES }, () => one)).success).toBe(true);
    expect(sourcesSchema.safeParse(Array.from({ length: MAX_SOURCES + 1 }, () => one)).success).toBe(false);
  });
});

describe("describing and sharing sources", () => {
  it("reads as a phrase", () => {
    expect(describeSource({ action: "mastered", tool: "LANDR" })).toBe("Mastered with LANDR");
    expect(describeSource({ action: "licensed", tool: "BeatStars" })).toBe("Licensed from BeatStars");
    expect(describeSource({ action: "stored", tool: "Dropbox" })).toBe("Stored at Dropbox");
  });

  it("keeps storage, and only storage, to the owner", () => {
    expect(SOURCE_ACTION_IDS.filter((action) => isOwnerOnly({ action }))).toEqual(["stored"]);
    const sources: Source[] = [
      { action: "made", tool: "Suno" },
      { action: "stored", tool: "Google Drive", url: "https://drive.google.com/x" },
      { action: "registered", tool: "BMI" },
    ];
    expect(publicSources(sources).map((source) => source.tool)).toEqual(["Suno", "BMI"]);
  });
});
