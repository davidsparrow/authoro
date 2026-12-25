#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Builds everything in order: the Works Tracker, then the site with the tracker
// copied in at /app/ (with its manifest and icons, see host-tracker.mjs) and the
// skills zipped into /downloads/ (see zip-skill.mjs), then the size, link and
// wording checks. The site's dist folder is what GitHub Pages serves.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { copyHostedFiles, hostTracker } from "./host-tracker.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (command, args) => execFileSync(command, args, { cwd: root, stdio: "inherit" });

const trackerHtml = join(root, "apps/tracker/dist/authoro-works-tracker.html");

if (existsSync(join(root, "apps/tracker/package.json"))) {
  run("pnpm", ["--filter", "@authoro/tracker", "build"]);
  run("node", ["scripts/check-size.mjs", trackerHtml]);
  const appDir = join(root, "apps/site/public/app");
  copyHostedFiles(join(root, "apps/tracker/hosted"), appDir);
  writeFileSync(join(appDir, "index.html"), hostTracker(readFileSync(trackerHtml, "utf8")));
}

// The skills the site offers as downloads, rebuilt every time so each matches the repository.
for (const skill of ["stemskills"]) run("node", ["scripts/zip-skill.mjs", skill]);

run("pnpm", ["--filter", "@authoro/site", "build"]);
run("node", ["scripts/check-links.mjs"]);
run("node", ["scripts/check-wording.mjs"]);
