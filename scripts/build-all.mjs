#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Builds everything in order: the Song Tracker, then the site with the tracker
// copied in at /app/, then the size, link and wording checks. The site's dist folder
// is what GitHub Pages serves.

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (command, args) => execFileSync(command, args, { cwd: root, stdio: "inherit" });

const trackerHtml = join(root, "apps/tracker/dist/authoro-song-tracker.html");

if (existsSync(join(root, "apps/tracker/package.json"))) {
  run("pnpm", ["--filter", "@authoro/tracker", "build"]);
  run("node", ["scripts/check-size.mjs", trackerHtml]);
  const appDir = join(root, "apps/site/public/app");
  mkdirSync(appDir, { recursive: true });
  copyFileSync(trackerHtml, join(appDir, "index.html"));
}

run("pnpm", ["--filter", "@authoro/site", "build"]);
run("node", ["scripts/check-links.mjs"]);
run("node", ["scripts/check-wording.mjs"]);
