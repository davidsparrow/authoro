#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Opens every page of the built site in Chromium and fails on a console
// error, a content-security-policy violation, a missing file, or any request
// to another server. Also checks that the splash's moving line runs and pauses
// on a whole line, and that a visitor who prefers reduced motion gets it still.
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

async function visit(path, { reducedMotion = "no-preference", check } = {}) {
  const context = await browser.newContext({ reducedMotion });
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
    // The moving line runs, moves past its first ending, and pauses on a whole ending.
    await page.locator("[data-tagline].is-running").waitFor({ timeout: 10_000 });
    const live = page.locator("[data-tagline-live]");
    const first = await live.innerText();
    await page.waitForFunction(
      (text) => document.querySelector("[data-tagline-live]")?.textContent !== text,
      first,
      { timeout: 10_000 },
    );
    await page.locator("[data-tagline-pause]").click();
    if ((await page.locator("[data-tagline-pause]").getAttribute("aria-pressed")) !== "true")
      problems.push("/: the pause button doesn't pause");
    const paused = await live.innerText();
    await page.waitForTimeout(600);
    if (!/^A place to .+\.$/.test(paused) || (await live.innerText()) !== paused)
      problems.push(`/: pausing doesn't hold a whole line (${JSON.stringify(paused)})`);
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
    await page.waitForTimeout(3000);
    if (
      (await page.locator("[data-tagline-live]").innerText()) !== text ||
      (await page.locator(".caret").count())
    )
      problems.push("/: reduced motion still types");
    if (await page.locator("[data-tagline-pause]").isVisible())
      problems.push("/: reduced motion shows a pause button for a line that doesn't move");
  },
});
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
