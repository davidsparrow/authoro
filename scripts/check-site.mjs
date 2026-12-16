#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Opens every page of the built site in Chromium and fails on a console
// error, a content-security-policy violation, a missing file, or any request
// to another server. Also checks that the splash's moving line runs, stays
// centred as it types, stops on a whole line when the visitor turns on reduced
// motion, and that a visitor who already prefers reduced motion gets it still.
// The logo strip under it drifts with every logo loaded, and stays still for
// reduced motion. The Resources wall keeps its cards apart, uses one to five
// columns, and filters by category.
//
// Usage: node scripts/check-site.mjs   (after pnpm build)

import { createReadStream, existsSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "apps/site/dist");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain",
};

if (!existsSync(dist)) {
  console.error("check-site: build the site first: pnpm build");
  process.exit(1);
}

const server = createServer((request, response) => {
  let path = normalize(decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname));
  if (path.endsWith("/")) path += "index.html";
  const file = join(dist, path);
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404, { "content-type": TYPES[".html"] });
    createReadStream(join(dist, "404.html")).pipe(response);
    return;
  }
  response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://127.0.0.1:${server.address().port}`;

const pages = [];
(function walk(folder) {
  for (const entry of readdirSync(folder)) {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) walk(path);
    else if (entry === "index.html" && !path.includes("/app/")) {
      pages.push(`/${relative(dist, dirname(path))}/`.replace("//", "/"));
    }
  }
})(dist);

const problems = [];
const browser = await chromium.launch();

async function visit(path, { reducedMotion = "no-preference", viewport, check } = {}) {
  const context = await browser.newContext({ reducedMotion, ...(viewport ? { viewport } : {}) });
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`${path}: console error: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`${path}: script error: ${error.message}`));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${path}: ${response.status()} for ${response.url()}`);
  });
  page.on("request", (request) => {
    const url = request.url();
    if (!url.startsWith(origin) && !url.startsWith("data:"))
      problems.push(`${path}: outside request to ${url}`);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) =>
      console.error(`CSP blocked ${event.violatedDirective}: ${event.blockedURI || "inline"}`),
    );
  });
  await page.goto(origin + path, { waitUntil: "networkidle" });
  if (check) await check(page);
  await context.close();
}

for (const path of pages) await visit(path);

// Scroll the demo into view, so the video and its poster load too.
await visit("/", {
  check: async (page) => {
    // The moving line runs, moves past its first ending, and stays centred
    // while it types: half a line sits in the middle, not at the left edge.
    await page.locator("[data-tagline].is-running").waitFor({ timeout: 10_000 });
    const live = page.locator("[data-tagline-live]");
    const first = await live.innerText();
    await page.waitForFunction(
      (text) => document.querySelector("[data-tagline-live]")?.textContent !== text,
      first,
      { timeout: 10_000 },
    );
    const offCentre = await page.evaluate(() => {
      const line = document.querySelector("[data-tagline-live]");
      const range = document.createRange();
      range.selectNodeContents(line);
      const text = range.getBoundingClientRect();
      const box = line.parentElement.getBoundingClientRect();
      return Math.abs(text.left + text.width / 2 - (box.left + box.width / 2));
    });
    if (offCentre > 3) problems.push(`/: the moving line is ${Math.round(offCentre)}px off centre`);
    // The logo strip drifts left, and every logo in it loads.
    const stripX = () =>
      page
        .locator("[data-logo-track]")
        .evaluate((track) => new DOMMatrix(getComputedStyle(track).transform).m41);
    const startX = await stripX();
    await page.waitForTimeout(1200);
    if (!((await stripX()) < startX)) problems.push("/: the logo strip doesn't move");
    const unloaded = await page.evaluate(() =>
      [...document.querySelectorAll("[data-logo-track] img")]
        .filter((image) => !image.complete || image.naturalWidth === 0)
        .map((image) => image.getAttribute("src")),
    );
    if (unloaded.length > 0) problems.push(`/: logos that didn't load: ${unloaded.join(", ")}`);
    // Turning on reduced motion mid-line stops it on a whole ending, without a caret.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator("[data-tagline].is-still").waitFor({ timeout: 5_000 });
    const still = await live.innerText();
    await page.waitForTimeout(600);
    if (!/^A place to .+\.$/.test(still) || (await live.innerText()) !== still)
      problems.push(`/: reduced motion doesn't stop on a whole line (${JSON.stringify(still)})`);
    if (await page.locator(".caret").isVisible()) problems.push("/: the stopped line still shows a caret");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator("video").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2, null, {
      timeout: 10_000,
    });
  },
});
await visit("/", {
  reducedMotion: "reduce",
  check: async (page) => {
    const text = await page.locator("[data-tagline-live]").innerText();
    if (text !== "A place to record your authorship.") problems.push("/: reduced motion hides the line");
    const drift = await page
      .locator("[data-logo-track]")
      .evaluate((track) => getComputedStyle(track).animationName);
    if (drift !== "none") problems.push("/: reduced motion still moves the logo strip");
    await page.waitForTimeout(3000);
    if (
      (await page.locator("[data-tagline-live]").innerText()) !== text ||
      (await page.locator(".caret").count())
    )
      problems.push("/: reduced motion still types");
  },
});
// The Resources wall: cards never overlap or leave the wall, there are one to
// five columns, and a chip shows only its category and puts it in the address.
// On each card every price fits on one line, the name never runs under the
// category badge, and every icon file is there.
async function wallProblems(page) {
  return page.evaluate(() => {
    const wall = document.querySelector("[data-wall]").getBoundingClientRect();
    const cards = [...document.querySelectorAll("[data-wall] > .res:not([hidden])")];
    const boxes = cards.map((card) => card.getBoundingClientRect());
    const found = new Set();
    for (const card of cards) {
      const name = card.querySelector("h2").textContent.trim();
      for (const line of card.querySelectorAll(".prices li")) {
        const height = parseFloat(getComputedStyle(line).lineHeight);
        if (line.getBoundingClientRect().height > height * 1.5)
          found.add(`a price on ${name} takes two lines`);
      }
      const title = card.querySelector("h2").getBoundingClientRect();
      if (title.right > card.querySelector(".badge").getBoundingClientRect().left + 0.5)
        found.add(`${name} runs under its badge`);
    }
    for (const [index, box] of boxes.entries()) {
      if (box.left < wall.left - 0.5 || box.right > wall.right + 0.5)
        found.add("a card sticks out of the wall");
      for (const other of boxes.slice(index + 1)) {
        const across = Math.min(box.right, other.right) - Math.max(box.left, other.left);
        const down = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
        if (across > 0.5 && down > 0.5) found.add("cards overlap");
      }
    }
    const columns = new Set(boxes.map((box) => Math.round(box.left))).size;
    return { problems: [...found], columns };
  });
}
for (const [width, most] of [
  [2560, 5],
  [1280, 5],
  [390, 1],
]) {
  await visit("/resources/", {
    viewport: { width, height: 900 },
    check: async (page) => {
      await page.locator("[data-wall].is-masonry").waitFor({ timeout: 10_000 });
      const { problems: found, columns } = await wallProblems(page);
      for (const problem of found) problems.push(`/resources/ at ${width}px: ${problem}`);
      if (columns < 1 || columns > most) problems.push(`/resources/ at ${width}px: ${columns} columns`);
      if (width !== 1280) return;
      // The page's own policy blocks fetch, so ask for each icon from outside it.
      const sources = await page.evaluate(() => [
        ...new Set([...document.querySelectorAll("img.logo")].map((image) => image.src)),
      ]);
      const missing = [];
      for (const source of sources) if (!(await page.request.get(source)).ok()) missing.push(source);
      for (const source of missing) problems.push(`/resources/: no icon at ${source}`);
      await page.getByRole("button", { name: /^Feedback/ }).click();
      const shown = await page.evaluate(() =>
        [...document.querySelectorAll("[data-wall] [data-category]:not([hidden])")].map(
          (card) => card.dataset.category,
        ),
      );
      if (shown.length === 0 || shown.some((category) => category !== "feedback"))
        problems.push("/resources/: the Feedback chip doesn't filter");
      if (!page.url().endsWith("#feedback")) problems.push("/resources/: the filter isn't in the address");
      for (const problem of (await wallProblems(page)).problems)
        problems.push(`/resources/ filtered: ${problem}`);
    },
  });
}
// The Song Tracker, built into the site at /app/, under its own stricter policy.
await visit("/app/", {
  check: async (page) => {
    await page.getByTestId("storage-note").waitFor({ timeout: 10_000 });
  },
});
await visit("/no-such-page/", {
  check: async (page) => {
    if (!(await page.getByRole("heading", { name: "That page isn't here." }).isVisible())) {
      problems.push("/no-such-page/: the 404 page didn't show");
    }
  },
});

await browser.close();
server.close();

// The 404 visit reports its own missing page, in two ways; that one is expected.
const expected = [
  "/no-such-page/: 404 for",
  "/no-such-page/: console error: Failed to load resource: the server responded with a status of 404",
];
const unexpected = problems.filter((problem) => !expected.some((start) => problem.startsWith(start)));
if (unexpected.length > 0) {
  console.error(`check-site: ${unexpected.length} problem(s):\n  ${unexpected.join("\n  ")}`);
  process.exit(1);
}
console.log(
  `check-site: ${pages.length} page(s) and the Song Tracker load cleanly, with no outside requests.`,
);
