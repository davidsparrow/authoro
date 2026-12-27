#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Fails the build when a page in the built site links to a file or an anchor
// on the site that isn't there. Outside links are left alone, so the check
// works offline.
//
// Usage: node scripts/check-links.mjs [site-dist-folder]

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = process.argv[2] ?? join(root, "apps/site/dist");

/** The tracker is a single file with its own hash routes; it isn't a site page. */
const SKIP = new Set(["app/index.html"]);

function* pages(folder) {
  for (const entry of readdirSync(folder)) {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) yield* pages(path);
    else if (path.endsWith(".html")) yield path;
  }
}

/** The file a site path is served from, or null. */
function fileFor(path) {
  const clean = decodeURIComponent(path);
  const candidates = clean.endsWith("/")
    ? [join(dist, clean, "index.html")]
    : [join(dist, clean), join(dist, clean, "index.html")];
  return candidates.find((candidate) => existsSync(candidate) && statSync(candidate).isFile()) ?? null;
}

function idsIn(html) {
  return new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
}

if (!existsSync(dist)) {
  console.error(`check-links: ${relative(root, dist)} doesn't exist. Build the site first.`);
  process.exit(1);
}

const problems = [];
let checked = 0;
for (const page of pages(dist)) {
  const name = relative(dist, page);
  if (SKIP.has(name)) continue;
  const html = readFileSync(page, "utf8");
  const here = `/${name.replace(/index\.html$/, "")}`;
  for (const match of html.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)) {
    const link = match[1].replaceAll("&amp;", "&");
    if (/^[a-z][a-z0-9+.-]*:/i.test(link) || link.startsWith("//")) continue;
    checked += 1;
    const [pathAndQuery, fragment] = link.split("#", 2);
    const path = (pathAndQuery ?? "").split("?")[0] || here;
    if (!path.startsWith("/")) {
      problems.push(`${name}: "${link}" is relative; use a path from the site root`);
      continue;
    }
    const target = fileFor(path);
    if (!target) {
      problems.push(`${name}: "${link}" points at nothing`);
      continue;
    }
    // In the tracker a fragment like "#/new" is one of its own routes, not an anchor.
    const route = relative(dist, target) === "app/index.html" && fragment?.startsWith("/");
    if (
      fragment &&
      !route &&
      target.endsWith(".html") &&
      !idsIn(readFileSync(target, "utf8")).has(fragment)
    ) {
      problems.push(`${name}: "${link}" points at a missing anchor`);
    }
  }
}

if (problems.length > 0) {
  console.error(`check-links: ${problems.length} broken link(s):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`check-links: ${checked} internal link(s) fine.`);
