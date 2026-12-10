// SPDX-License-Identifier: Apache-2.0
import { CREATION_METHODS } from "@authoro/core";
import { describe, expect, it } from "vitest";
import {
  aiQuestion,
  aspectsForLens,
  aspectsForSong,
  AUTHOR_SUPPLIED,
  DECLARATION_OPTIONS,
  SONG_ASPECTS,
  stampView,
  WORK_TYPE_ASPECTS,
} from "../src/model/aspects";
import { DECLARATION_ANSWERS } from "../src/model/schema";
import { SHAPES } from "../src/stamps/shapes";
import { stampContent } from "../src/stamps/render";
import { AT, song } from "./fixtures";

describe("declarations", () => {
  it("map each answer to exactly one fill", () => {
    expect(DECLARATION_OPTIONS.map((option) => option.answer)).toEqual([...DECLARATION_ANSWERS]);
    const fills = DECLARATION_OPTIONS.map((option) => option.fill);
    expect(new Set(fills).size).toBe(fills.length);
    expect(fills).toEqual(["solid", "half", "outline", "dashed"]);
  });

  it("use core's CREATION_METHODS wording", () => {
    for (const option of DECLARATION_OPTIONS) {
      if (option.answer === "not-stated") expect(option.label).toBe("Not stated");
      else expect(option.label).toBe(CREATION_METHODS[option.answer].label);
    }
  });

  it("ask one question per aspect", () => {
    expect(aiQuestion("lyrics")).toBe("Was AI used for the lyrics?");
  });
});

describe("stamp views", () => {
  const contributors = [
    { aspects: ["lyrics", "music"] as const },
    { aspects: ["lyrics"] as const },
    { aspects: ["lyrics"] as const },
  ].map((c) => ({ aspects: [...c.aspects] }));

  it("count one source, author supplied, for a declaration", () => {
    const view = stampView(
      song("S-1", { aspects: { lyrics: { answer: "ai-assisted", declaredBy: "P-SAM", declaredAt: AT } } }),
      "lyrics",
      contributors,
    );
    expect(view.sources).toBe(1);
    expect(view.sourceCaption).toBe(`1 source · ${AUTHOR_SUPPLIED}`);
    expect(AUTHOR_SUPPLIED).toBe("Author supplied");
    expect(view.fill).toBe("half");
  });

  it("count no sources when nothing is stated", () => {
    const view = stampView(song("S-1"), "music", contributors);
    expect(view.sources).toBe(0);
    expect(view.fill).toBe("dashed");
    expect(view.sourceCaption).toBe("Not stated");
  });

  it("carry the people in the caption", () => {
    expect(stampView(song("S-1"), "lyrics", contributors).caption).toBe("Lyrics · 3 writers");
    expect(stampView(song("S-1"), "music", contributors).caption).toBe("Music · 1 writer");
    expect(stampView(song("S-1"), "vocals", contributors).caption).toBe("Vocals");
  });
});

describe("aspects by lens", () => {
  it("let a songwriter declare only what they wrote", () => {
    const words = song("S-1", {
      songwriter: { wrote: "words", withCowriters: false, publisherMode: "self" },
    });
    expect(aspectsForLens("songwriter", words)).toEqual(["lyrics"]);
    const both = song("S-1", { songwriter: { wrote: "both", withCowriters: false, publisherMode: "self" } });
    expect(aspectsForLens("songwriter", both)).toEqual(["lyrics", "music"]);
  });

  it("give producers production, mix, and music only if they wrote", () => {
    const producer = song("S-1", {
      lenses: ["producer"],
      producer: {
        contributions: ["beat", "mix"],
        wroteMusic: false,
        deal: "points",
        dealDetail: "3",
        beatLicence: "",
      },
    });
    expect(aspectsForLens("producer", producer)).toEqual(["production", "mix"]);
    expect(
      aspectsForLens("producer", { ...producer, producer: { ...producer.producer!, wroteMusic: true } }),
    ).toEqual(["music", "production", "mix"]);
  });

  it("give performers vocals and instruments", () => {
    expect(aspectsForLens("performer", song("S-1", { lenses: ["performer"] }))).toEqual([
      "vocals",
      "production",
    ]);
  });

  it("never show a lens's aspects to another lens", () => {
    const songwriter = song("S-1", { lenses: ["songwriter"] });
    expect(aspectsForSong(songwriter)).not.toContain("vocals");
    expect(aspectsForSong(songwriter)).not.toContain("mix");
  });

  it("are keyed by work type with five slots", () => {
    expect(WORK_TYPE_ASPECTS.song).toHaveLength(5);
    expect(SONG_ASPECTS.map((aspect) => aspect.shape)).toEqual([
      "swirl",
      "pie",
      "octagon",
      "square",
      "honeycomb",
    ]);
  });
});

describe("stamp drawings", () => {
  const filledSegments = (svg: string, colour: string) =>
    (svg.match(new RegExp(`fill="${colour}"`, "g")) ?? []).length;

  for (const aspect of SONG_ASPECTS) {
    it(`draw the ${aspect.shape} distinctly in each state`, () => {
      const segments = SHAPES[aspect.shape].segments.length;
      const draw = (fill: "solid" | "half" | "outline" | "dashed") =>
        stampContent({
          shape: aspect.shape,
          colour: aspect.colour,
          fill,
          sources: fill === "dashed" ? 0 : 1,
          title: aspect.label,
        });
      expect(filledSegments(draw("solid"), aspect.colour)).toBe(segments);
      expect(filledSegments(draw("half"), aspect.colour)).toBe(SHAPES[aspect.shape].half.length);
      expect(SHAPES[aspect.shape].half.length).toBeGreaterThan(0);
      expect(SHAPES[aspect.shape].half.length).toBeLessThan(segments);
      expect(filledSegments(draw("outline"), aspect.colour)).toBe(0);
      expect(draw("outline")).not.toContain("stroke-dasharray");
      expect(filledSegments(draw("dashed"), aspect.colour)).toBe(0);
      expect(draw("dashed")).toContain("stroke-dasharray");
      expect(draw("solid")).toContain(">1</text>");
      expect(draw("dashed")).not.toContain("</text>");
    });
  }

  it("escape the title", () => {
    const svg = stampContent({ shape: "pie", colour: "#000", fill: "solid", sources: 1, title: "<script>" });
    expect(svg).not.toContain("<script>");
  });
});
