// SPDX-License-Identifier: Apache-2.0
// The tracker's own AI wording must pass the build's wording check.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AI_LEVELS, CREATION_METHODS, EVIDENCE_CLASSES, type AiLevel } from "@authoro/core";
import { describe, expect, it } from "vitest";
import { findProblems } from "../../../scripts/check-wording.mjs";
import { describeSplitMark, PART_IDS } from "@authoro/splitmark";
import { LEVEL_CHOICES, levelQuestion } from "../src/model/splitmark";

const allowlist: { aiPhrases: string[] } = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../scripts/wording-allowlist.json"), "utf8"),
);
const allowed = [
  ...Object.values(AI_LEVELS).map((level) => level.declaration),
  ...Object.values(CREATION_METHODS).flatMap((method) => [method.label, method.description]),
  ...Object.values(EVIDENCE_CLASSES).flatMap((evidence) => [evidence.label, evidence.description]),
  ...allowlist.aiPhrases,
].filter((phrase) => /\bAI\b/.test(phrase));

describe("wording", () => {
  it("allows every AI question and declaration the tracker shows", () => {
    const shown = [
      ...PART_IDS.map(levelQuestion),
      ...LEVEL_CHOICES.map((choice) => choice.label),
      ...(Object.keys(AI_LEVELS) as AiLevel[]).flatMap((level) => [
        AI_LEVELS[level].declaration,
        describeSplitMark({ parts: { lyrics: level }, song: null, recording: null }),
      ]),
    ];
    for (const text of shown) expect(findProblems(text, allowed), text).toEqual([]);
  });

  it("catches verdicts", () => {
    expect(findProblems("A certified original, human-written song", allowed)).toHaveLength(3);
    expect(findProblems("Detected as AI", allowed)).toHaveLength(1);
  });
});

describe("wording in quotations", () => {
  it("lets a <q> quote a platform's AI wording", () => {
    expect(findProblems("Spotify labels some tracks <q>fully AI</q>.", allowed)).toEqual([]);
    expect(findProblems('Its form asks <q class="term">Was AI used?</q>', allowed)).toEqual([]);
  });

  it("lets an element marked data-quoted carry a term or a title", () => {
    expect(
      findProblems("<span data-quoted>AI music</span> is the phrase people search for.", allowed),
    ).toEqual([]);
    expect(findProblems('<a data-quoted href="https://example.com/ai">LALAL.AI</a>', allowed)).toEqual([]);
    expect(
      findProblems('<meta name="description" content="Stems from AI music" data-quoted="">', allowed),
    ).toEqual([]);
  });

  it("covers nested elements of the same name, and stops at the matching end tag", () => {
    expect(findProblems("<span data-quoted><span>made with</span> AI</span>", allowed)).toEqual([]);
    expect(findProblems("<span data-quoted><span>a</span> b</span> AI", allowed)).toHaveLength(1);
  });

  it("still catches AI wording outside the quotation", () => {
    expect(findProblems("<q>fully AI</q>, so it is AI music", allowed)).toHaveLength(1);
    expect(findProblems('<p data-quote="x">AI</p>', allowed)).toHaveLength(1);
  });

  it("still catches verdict words inside a quotation", () => {
    expect(findProblems("<q>certified human-written AI music</q>", allowed)).toHaveLength(2);
    expect(findProblems("<span data-quoted>verified original</span>", allowed)).toHaveLength(2);
  });

  it("exempts only the start tag of a quotation that is never closed", () => {
    expect(findProblems("<q>fully AI", allowed)).toHaveLength(1);
  });
});
