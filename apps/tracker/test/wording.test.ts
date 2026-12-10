// SPDX-License-Identifier: Apache-2.0
// The tracker's own AI wording must pass the build's wording check.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CREATION_METHODS, EVIDENCE_CLASSES } from "@authoro/core";
import { describe, expect, it } from "vitest";
import { findProblems } from "../../../scripts/check-wording.mjs";
import { aiQuestion, DECLARATION_OPTIONS, SONG_ASPECTS } from "../src/model/aspects";

const allowlist: { aiPhrases: string[] } = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../scripts/wording-allowlist.json"), "utf8"),
);
const allowed = [
  ...Object.values(CREATION_METHODS).flatMap((method) => [method.label, method.description]),
  ...Object.values(EVIDENCE_CLASSES).flatMap((evidence) => [evidence.label, evidence.description]),
  ...allowlist.aiPhrases,
].filter((phrase) => /\bAI\b/.test(phrase));

describe("wording", () => {
  it("allows every AI question and declaration the tracker shows", () => {
    const shown = [
      ...SONG_ASPECTS.map((aspect) => aiQuestion(aspect.id)),
      ...DECLARATION_OPTIONS.flatMap((option) => [option.label, option.legend, option.choice]),
    ];
    for (const text of shown) expect(findProblems(text, allowed), text).toEqual([]);
  });

  it("catches verdicts", () => {
    expect(findProblems("A certified original, human-written song", allowed)).toHaveLength(3);
    expect(findProblems("Detected as AI", allowed)).toHaveLength(1);
  });
});
