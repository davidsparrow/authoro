#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Renders the site's link-preview image (apps/site/public/og.png, 1200×630)
// with Playwright, from the seal and the site's own fonts, and one for each
// field guide (apps/site/public/blog/<slug>/og.jpg) from its opening photo,
// title and dek in apps/site/src/data/blog.json.
//
// Usage: node scripts/render-og.mjs          (the site's image and every post's)
//        node scripts/render-og.mjs posts    (the posts' only)

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "apps/site");
const require = createRequire(join(site, "package.json"));
const font = (pkg, file) =>
  readFileSync(join(dirname(require.resolve(`${pkg}/package.json`)), "files", file)).toString("base64");
const seal = readFileSync(join(root, "assets/brand/authoro-seal-green.svg"), "utf8");
const lato = readFileSync(join(site, "src/fonts/lato/lato-semibold.woff2")).toString("base64");
const out = join(site, "public/og.png");

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
@font-face { font-family: Newsreader; font-weight: 500; src: url(data:font/woff2;base64,${font("@fontsource/newsreader", "newsreader-latin-500-normal.woff2")}) format("woff2"); }
@font-face { font-family: Newsreader; font-weight: 500; font-style: italic; src: url(data:font/woff2;base64,${font("@fontsource/newsreader", "newsreader-latin-500-italic.woff2")}) format("woff2"); }
@font-face { font-family: Lato; font-weight: 600; src: url(data:font/woff2;base64,${lato}) format("woff2"); }
html, body { margin: 0; width: 1200px; height: 630px; }
body {
  background: radial-gradient(ellipse 70% 90% at 18% 50%, #142415 0%, #0a0c0b 62%) #0a0c0b;
  color: #eef2ef; font-family: Newsreader, serif; position: relative; overflow: hidden;
}
.rings { position: absolute; left: 232px; top: 315px; }
.rings span { position: absolute; border: 1px solid rgba(214, 238, 220, 0.09); border-radius: 50%; translate: -50% -50%; }
.seal { position: absolute; left: 152px; top: 235px; width: 160px; height: 160px; filter: drop-shadow(0 0 30px rgba(57,181,74,.35)); }
.seal svg { width: 100%; height: 100%; }
.text { position: absolute; left: 420px; right: 80px; top: 50%; translate: 0 -50%; }
.brand { font-family: Lato, sans-serif; font-weight: 600; font-size: 22px; letter-spacing: .14em; text-transform: uppercase; color: #5fd16f; margin: 0 0 22px; }
h1 { font-weight: 500; font-size: 62px; line-height: 1.08; letter-spacing: -0.012em; margin: 0 0 22px; }
p { font-style: italic; font-size: 30px; line-height: 1.3; color: #a3aea8; margin: 0; }
</style></head><body>
<div class="rings">${[230, 360, 500, 650, 810].map((d) => `<span style="width:${d}px;height:${d}px"></span>`).join("")}</div>
<div class="seal">${seal}</div>
<div class="text">
  <div class="brand">Authoro</div>
  <h1>The master record of everything you make.</h1>
  <p>Every creation. Every version. Every licence, registration and statement.</p>
</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
if (process.argv[2] !== "posts") {
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, type: "png" });
  console.log(`render-og: wrote ${out.slice(root.length + 1)}`);
}

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const { posts } = JSON.parse(readFileSync(join(site, "src/data/blog.json"), "utf8"));
for (const post of posts) {
  const folder = join(site, "public/blog", post.slug);
  const photo = readFileSync(join(folder, post.hero)).toString("base64");
  await page.setContent(`<!doctype html>
<html><head><meta charset="utf-8"><style>
@font-face { font-family: Newsreader; font-weight: 500; src: url(data:font/woff2;base64,${font("@fontsource/newsreader", "newsreader-latin-500-normal.woff2")}) format("woff2"); }
@font-face { font-family: Newsreader; font-weight: 500; font-style: italic; src: url(data:font/woff2;base64,${font("@fontsource/newsreader", "newsreader-latin-500-italic.woff2")}) format("woff2"); }
@font-face { font-family: Lato; font-weight: 600; src: url(data:font/woff2;base64,${lato}) format("woff2"); }
html, body { margin: 0; width: 1200px; height: 630px; }
body { position: relative; overflow: hidden; background: #0a0c0b; color: #eef2ef; font-family: Newsreader, serif; }
img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: ${post.heroPosition}; }
.shade { position: absolute; inset: 0; background:
  linear-gradient(180deg, rgba(10,12,11,0) 30%, rgba(10,12,11,.88) 100%),
  linear-gradient(90deg, rgba(10,12,11,.8) 0%, rgba(10,12,11,.3) 55%, rgba(10,12,11,0) 80%); }
.text { position: absolute; left: 72px; right: 300px; bottom: 64px; }
.brand { font-family: Lato, sans-serif; font-weight: 600; font-size: 20px; letter-spacing: .16em; text-transform: uppercase; color: #5fd16f; margin: 0 0 14px; }
h1 { font-weight: 500; font-size: 104px; line-height: .9; letter-spacing: -0.035em; margin: 0 0 22px; }
p { font-style: italic; font-size: 31px; line-height: 1.3; margin: 0; max-width: 760px; }
</style></head><body>
<img src="data:image/webp;base64,${photo}" alt="">
<div class="shade"></div>
<div class="text">
  <div class="brand">Authoro · Field guide</div>
  <h1>${escape(post.title)}</h1>
  <p>${escape(post.dek)}</p>
</div>
</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const target = join(folder, "og.jpg");
  await page.screenshot({ path: target, type: "jpeg", quality: 82 });
  console.log(`render-og: wrote ${target.slice(root.length + 1)}`);
}
await browser.close();
