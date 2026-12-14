import { describe, expect, it } from "vitest";
import { documentationSchema } from "../src/documentation";
import { creationDisclosureSchema } from "../src/evidence";

describe("documentationSchema", () => {
  it("needs at least one link or source", () => {
    expect(documentationSchema.safeParse({}).success).toBe(false);
    expect(documentationSchema.safeParse({ links: [], sources: [] }).success).toBe(false);
    expect(documentationSchema.safeParse({ links: [{ url: "https://example.com/" }] }).success).toBe(true);
    expect(documentationSchema.safeParse({ sources: [{ action: "registered", tool: "BMI" }] }).success).toBe(
      true,
    );
  });

  it("still reads a 1.0 addition, which had links only", () => {
    expect(documentationSchema.parse({ links: [{ url: "https://example.com/" }] })).toEqual({
      links: [{ url: "https://example.com/" }],
      sources: [],
    });
  });

  it("refuses storage, which is owner-only, rather than dropping it", () => {
    const result = documentationSchema.safeParse({
      sources: [{ action: "stored", tool: "Dropbox", url: "https://www.dropbox.com/s/private" }],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/kept private/);
  });
});

describe("creationDisclosureSchema sources (1.2)", () => {
  it("takes public sources and defaults to none", () => {
    expect(creationDisclosureSchema.parse({ methods: ["manual"] }).sources).toEqual([]);
    expect(
      creationDisclosureSchema.parse({
        methods: ["manual"],
        sources: [{ action: "made", tool: "Logic Pro" }],
      }).sources,
    ).toEqual([{ action: "made", tool: "Logic Pro" }]);
  });

  it("refuses storage", () => {
    expect(
      creationDisclosureSchema.safeParse({
        methods: ["manual"],
        sources: [{ action: "stored", tool: "Dropbox" }],
      }).success,
    ).toBe(false);
  });
});
