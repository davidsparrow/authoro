#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Renders the Works Tracker's app icons (apps/tracker/hosted/*.png) with
// Playwright, from the green seal on the tracker's own background. Safari
// shows them when someone adds the web version to their Home Screen or Dock.
// The seal stays inside the middle 80%, so a launcher may crop the square
// to a circle or a rounded shape without cutting it.
//
// Usage: node scripts/render-icons.mjs

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const seal = readFileSync(join(root, "assets/brand/authoro-seal-green.svg"), "utf8");
const out = join(root, "apps/tracker/hosted");
const SIZES = [
  ["apple-touch-icon.png", 180],
  ["icon-192.png", 192],
  ["icon-512.png", 512],
];

const browser = await chromium.launch();
for (const [name, size] of SIZES) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html>
<html><head><meta charset="utf-8"><style>
html, body { margin: 0; width: ${size}px; height: ${size}px; }
body { background: #0a0c0b; display: grid; place-items: center; }
svg { width: 62%; height: 62%; }
</style></head><body>${seal}</body></html>`);
  await page.screenshot({ path: join(out, name), type: "png" });
  await page.close();
  console.log(`render-icons: wrote apps/tracker/hosted/${name}`);
}
await browser.close();
