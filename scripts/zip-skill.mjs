#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Zips an agent skill from skills/<name> into the site's downloads, so the
// download on authoro.net always matches the repository. The zip's top folder
// is the skill's own name, because the install line the site gives is
// `unzip <name>.zip -d ~/.claude/skills/`. File modes are kept, so the
// skill's scripts stay executable.
//
// Usage: node scripts/zip-skill.mjs <name>   (writes apps/site/public/downloads/<name>.zip)

import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const name = process.argv[2];
if (!name || !/^[a-z0-9-]+$/.test(name)) {
  console.error("Usage: node scripts/zip-skill.mjs <skill-name>");
  process.exit(1);
}
const folder = join(root, "skills", name);
const out = join(root, "apps/site/public/downloads", `${name}.zip`);

/** The time of the last commit, so a rebuild of the same commit makes the same zip. */
function commitTime() {
  try {
    return new Date(
      execFileSync("git", ["log", "-1", "--format=%cI"], { cwd: root, encoding: "utf8" }).trim(),
    );
  } catch {
    return new Date();
  }
}

function* files(path) {
  for (const entry of readdirSync(path).sort()) {
    if (entry === ".DS_Store" || entry === "__pycache__" || entry.endsWith(".pyc")) continue;
    const full = join(path, entry);
    if (statSync(full).isDirectory()) yield* files(full);
    else yield full;
  }
}

const mtime = commitTime();
const entries = {};
for (const file of files(folder)) {
  const inZip = [name, ...relative(folder, file).split(sep)].join("/");
  const mode = statSync(file).mode & 0o777;
  // Unix file attributes: a regular file with its permission bits, made by a Unix system (os 3).
  entries[inZip] = [readFileSync(file), { mtime, os: 3, attrs: ((0o100000 | mode) << 16) >>> 0 }];
}

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, zipSync(entries, { level: 9 }));
console.log(`zip-skill: wrote ${relative(root, out)} (${Object.keys(entries).length} files)`);
