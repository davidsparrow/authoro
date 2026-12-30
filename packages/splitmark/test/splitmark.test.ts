// SPDX-License-Identifier: Apache-2.0
import { AI_LEVELS, type AiLevel } from "@authoro/core";
import { describe, expect, it } from "vitest";
import {
  blockWidths,
  describeSplitMark,
  drawingFor,
  PART_IDS,
  splitMarkContent,
  splitMarkSvg,
  stripTop,
  type Drawing,
  type SplitMark,
} from "../src";

const LEVELS = Object.keys(AI_LEVELS) as AiLevel[];
const DRAWINGS: Drawing[] = ["words", "icons", "initials", "strips"];
const blank: SplitMark = { parts: {}, song: null, recording: null };
const full: SplitMark = {
  parts: { lyrics: "none", melody: "very-little", vocals: "all", instruments: "heavy", pro: "little" },
  song: { shares: [0.6, 0.4], agreed: true },
  recording: { shares: [0.5, 0.3, 0.2], agreed: false },
};
const count = (svg: string, pattern: RegExp) => (svg.match(pattern) ?? []).length;
const DOTTED = /stroke-dasharray/g;
const TICK = /id="m-t\d"/g;

describe("the drawing", () => {
  it("has its own version for each size", () => {
    expect([200, 150, 149, 64, 63, 36, 35, 16].map(drawingFor)).toEqual([
      "words",
      "words",
      "icons",
      "icons",
      "initials",
      "initials",
      "strips",
      "strips",
    ]);
  });

  for (const drawing of DRAWINGS) {
    it(`dots all seven strips when nothing is stated (${drawing})`, () => {
      const svg = splitMarkContent(blank, { id: "m", drawing });
      expect(count(svg, DOTTED)).toBe(7);
      expect(svg).not.toContain("<clipPath");
      expect(count(svg, TICK)).toBe(0);
    });

    it(`draws every level differently (${drawing})`, () => {
      const drawn = LEVELS.map((level) =>
        splitMarkContent({ ...blank, parts: { lyrics: level } }, { id: "m", drawing }),
      );
      expect(new Set(drawn).size).toBe(LEVELS.length);
    });

    it(`keeps seven strips inside the square (${drawing})`, () => {
      const tops = Array.from({ length: 7 }, (_, index) => stripTop(index, drawing));
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      expect(tops[6]).toBeLessThan(220);
    });
  }

  it("ticks only a strip the artist ticked, and never one without shares", () => {
    expect(count(splitMarkContent(full, { id: "m" }), TICK)).toBe(1);
    const empty = { ...blank, song: { shares: [], agreed: true } };
    expect(count(splitMarkContent(empty, { id: "m" }), TICK)).toBe(0);
    expect(count(splitMarkContent(empty, { id: "m" }), DOTTED)).toBe(7);
  });

  it("gives a person with a share of zero no block", () => {
    const withZero = { ...blank, song: { shares: [0.5, 0.5, 0], agreed: false } };
    const without = { ...blank, song: { shares: [0.5, 0.5], agreed: false } };
    expect(splitMarkContent(withZero, { id: "m" })).toBe(splitMarkContent(without, { id: "m" }));
  });

  it("keeps the smallest shares visible", () => {
    const widths = blockWidths([0.97, 0.01, 0.01, 0.01], 89, 2.5);
    expect(widths.reduce((sum, width) => sum + width, 0)).toBeCloseTo(89);
    for (const width of widths) expect(width).toBeGreaterThanOrEqual(3.99);
    const crowd = blockWidths(
      Array.from({ length: 60 }, () => 1 / 60),
      89,
      0.6,
    );
    expect(crowd.reduce((sum, width) => sum + width, 0)).toBeCloseTo(89);
  });

  it("never draws a negative width", () => {
    for (const drawing of DRAWINGS) {
      const crowd = { ...blank, song: { shares: Array.from({ length: 80 }, () => 1 / 80), agreed: true } };
      expect(splitMarkContent(crowd, { id: "m", drawing })).not.toMatch(/width="-|NaN/);
    }
  });
});

describe("a picture", () => {
  it("needs no font, page colour or other file", () => {
    for (const theme of ["light", "dark"] as const) {
      const svg = splitMarkSvg(full, { id: "m", theme, size: 1024, drawing: "words" });
      expect(svg).not.toMatch(/<text|currentColor|href|url\((?!#m-)/);
    }
  });

  it("can be clear, without its plate", () => {
    expect(splitMarkSvg(full, { id: "m", theme: "light" })).toContain('fill-opacity=".93"');
    expect(splitMarkSvg(full, { id: "m", theme: "light", plate: false })).not.toContain("fill-opacity");
  });

  it("escapes its title", () => {
    const svg = splitMarkSvg(full, { id: "m", theme: "light", title: "<script>&" });
    expect(svg).toContain("<title>&#60;script&#62;&#38;</title>");
  });
});

describe("the words", () => {
  it("say each part's level in core's words, and who agreed", () => {
    expect(describeSplitMark(full)).toBe(
      "Lyrics: AI involvement declared as none. Melody: AI involvement declared as very little. " +
        "Vocals: AI involvement declared as all. Instruments: AI involvement declared as heavy. " +
        "Production, mix and master: AI involvement declared as little. " +
        "Song: shared by 2 people, and the artist says everyone who needs to agree has agreed. " +
        "Recording: shared by 3 people, and the artist hasn't said everyone agreed.",
    );
  });

  it("never give a percentage or a combined figure", () => {
    for (const level of LEVELS) {
      const parts = Object.fromEntries(PART_IDS.map((part) => [part, level]));
      expect(describeSplitMark({ ...blank, parts })).not.toMatch(/%|percent|\d/);
    }
  });
});
