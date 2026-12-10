#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Fails the build when the built tracker or site uses wording the product
// rules forbid: verdicts about a work ("certified", "verified", "original",
// "human-written", a "trust score"), or any mention of AI other than a
// declaration in Authoro's own vocabulary.
//
// Allowed AI phrases come from two places: every string literal in
// packages/core/src/evidence.ts that mentions AI, and the phrases listed in
// scripts/wording-allowlist.json. A match is allowed only when it sits inside
// one of those phrases.
//
// Usage: node scripts/check-wording.mjs [file-or-folder ...]
// With no arguments it scans apps/tracker/dist and apps/site/dist.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const BANNED = [
  { pattern: /\bcertif(?:y|ied|ies|icate|icates|ication|ications)\b/gi, why: "a certification claim" },
  { pattern: /\bverified\b/gi, why: "a verification claim (say who checked what, or 'matches')" },
  { pattern: /\boriginal(?:s|ity|ly)?\b/gi, why: "an originality verdict (say 'first version')" },
  { pattern: /\bhuman[-\s]?(?:written|made|created|authored|generated)\b/gi, why: "a human-made verdict" },
  { pattern: /\btrust[-\s]?scores?\b/gi, why: "a score" },
];

const AI_WORD = /\bAI\b/g;
const SCANNED_EXTENSIONS = new Set([".html", ".htm", ".js", ".mjs", ".css", ".txt", ".xml", ".json", ".svg"]);

function coreAiPhrases() {
  const source = readFileSync(join(root, "packages/core/src/evidence.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  const literals = [...source.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => match[1]);
  return literals.filter((text) => /\bAI\b/.test(text));
}

function allowedAiPhrases() {
  const extra = JSON.parse(readFileSync(join(root, "scripts/wording-allowlist.json"), "utf8"));
  return [...new Set([...coreAiPhrases(), ...extra.aiPhrases])].sort((a, b) => b.length - a.length);
}

function* walk(path) {
  if (!existsSync(path)) return;
  if (statSync(path).isDirectory()) {
    for (const entry of readdirSync(path)) yield* walk(join(path, entry));
  } else if (SCANNED_EXTENSIONS.has(extname(path).toLowerCase())) {
    yield path;
  }
}

function lineAndColumn(text, index) {
  const before = text.slice(0, index);
  const line = before.split("\n").length;
  return { line, column: index - before.lastIndexOf("\n") };
}

function excerpt(text, index, length) {
  const start = Math.max(0, index - 40);
  const end = Math.min(text.length, index + length + 40);
  return text.slice(start, end).replace(/\s+/g, " ");
}

export function findProblems(text, aiPhrases) {
  const problems = [];
  for (const { pattern, why } of BANNED) {
    for (const match of text.matchAll(pattern)) {
      problems.push({ index: match.index, word: match[0], why, length: match[0].length });
    }
  }
  const covered = [];
  for (const phrase of aiPhrases) {
    let from = 0;
    for (;;) {
      const at = text.indexOf(phrase, from);
      if (at === -1) break;
      covered.push([at, at + phrase.length]);
      from = at + 1;
    }
  }
  for (const match of text.matchAll(AI_WORD)) {
    const inside = covered.some(([start, end]) => match.index >= start && match.index < end);
    if (!inside) {
      problems.push({
        index: match.index,
        word: match[0],
        why: "AI wording outside a declaration label",
        length: match[0].length,
      });
    }
  }
  return problems.sort((a, b) => a.index - b.index);
}

function main() {
  const targets = process.argv.slice(2);
  const paths = targets.length
    ? targets.map((target) => join(process.cwd(), target))
    : [join(root, "apps/tracker/dist"), join(root, "apps/site/dist")];
  const aiPhrases = allowedAiPhrases();
  let files = 0;
  let failures = 0;
  for (const path of paths) {
    for (const file of walk(path)) {
      files += 1;
      const text = readFileSync(file, "utf8");
      for (const problem of findProblems(text, aiPhrases)) {
        failures += 1;
        const { line, column } = lineAndColumn(text, problem.index);
        console.error(
          `${relative(root, file)}:${line}:${column}  "${problem.word}": ${problem.why}\n    …${excerpt(text, problem.index, problem.length)}…`,
        );
      }
    }
  }
  if (failures > 0) {
    console.error(`check-wording: ${failures} problem(s) in ${files} file(s).`);
    process.exit(1);
  }
  console.log(`check-wording: ${files} file(s) clean.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
