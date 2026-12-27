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
// columns, and filters by category. On every page the header stays at the top
// as the page scrolls, with the name centred on the seal, nothing is wider
// than a 320px phone, and text is set only in Newsreader and Lato (code in the
// system's monospace). Login shows its note, Lato loads, and the Authoro-Cloud
// request form writes its email (to the one address it may open) and nothing else.
// The Works Tracker's manifest and icons load under its own policy, and its page
// leads with the web version on a phone.
//
// Usage: node scripts/check-site.mjs   (after pnpm build)

import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// The early-access form hands its request to the visitor's email app, which
// Chromium reports as a request. That one address is the only exception.
const CONTACT_MAILTO = "mailto:hello@authoro.net?";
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
  ".webmanifest": "application/manifest+json",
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
// Old addresses, which Astro writes as a page that refreshes to the new one.
const redirects = [];
(function walk(folder) {
  for (const entry of readdirSync(folder)) {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) walk(path);
    else if (entry === "index.html" && !path.includes("/app/")) {
      const route = `/${relative(dist, dirname(path))}/`.replace("//", "/");
      const target = /http-equiv="refresh" content="0;url=([^"]+)"/.exec(readFileSync(path, "utf8"))?.[1];
      if (target) redirects.push([route, target]);
      else pages.push(route);
    }
  }
})(dist);

const problems = [];
const browser = await chromium.launch();

async function visit(path, { reducedMotion = "no-preference", viewport, touch = false, check } = {}) {
  const context = await browser.newContext({
    reducedMotion,
    ...(viewport ? { viewport } : {}),
    ...(touch ? { hasTouch: true, isMobile: true } : {}),
  });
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
    if (!url.startsWith(origin) && !url.startsWith("data:") && !url.startsWith(CONTACT_MAILTO))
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

// The header stays at the top after a scroll, and the name's letters sit
// centred on the seal, in the header and the footer.
async function headerProblems(page) {
  await page.evaluate(() => document.fonts.ready);
  const found = [];
  const offsets = await page.evaluate(() =>
    [".site-header .brand", ".site-footer .brand"].map((selector) => {
      const brand = document.querySelector(selector);
      const name = brand.querySelector(".brand-name");
      const seal = brand.querySelector("svg").getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(name);
      const box = range.getBoundingClientRect();
      const style = getComputedStyle(name);
      const context = document.createElement("canvas").getContext("2d");
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const metrics = context.measureText(name.textContent);
      const ink =
        box.top +
        metrics.fontBoundingBoxAscent +
        (metrics.actualBoundingBoxDescent - metrics.actualBoundingBoxAscent) / 2;
      return [selector, ink - (seal.top + seal.height / 2)];
    }),
  );
  for (const [selector, offset] of offsets)
    if (Math.abs(offset) > 1.5)
      found.push(`"Authoro" is ${offset.toFixed(1)}px off the seal's middle in ${selector}`);
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(400);
  const top = await page
    .locator("[data-site-header]")
    .evaluate((header) => header.getBoundingClientRect().top);
  if (Math.abs(top) > 0.5) found.push(`the header scrolls away (top ${Math.round(top)}px)`);
  return found;
}

// Two typefaces: Newsreader for headings and Lato for everything else. Only
// code is set in the system's monospace font, which downloads nothing.
async function typefaceProblems(page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    const allowed = new Set(["Newsreader", "Lato"]);
    const found = new Set();
    for (const font of document.fonts) {
      const family = font.family.replace(/["']/g, "");
      if (!allowed.has(family)) found.add(`declares the typeface ${family}`);
    }
    for (const element of document.querySelectorAll("body *")) {
      const text = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
      );
      if (!text) continue;
      const first = getComputedStyle(element).fontFamily.split(",")[0].trim().replace(/["']/g, "");
      if (!allowed.has(first) && first !== "ui-monospace")
        found.add(`sets <${element.localName}> in ${first}`);
    }
    return [...found];
  });
}

for (const path of pages) {
  await visit(path, {
    check: async (page) => {
      for (const problem of await typefaceProblems(page)) problems.push(`${path}: ${problem}`);
      for (const problem of await headerProblems(page)) problems.push(`${path}: ${problem}`);
    },
  });
  await visit(path, {
    viewport: { width: 320, height: 640 },
    check: async (page) => {
      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      if (width > 320) problems.push(`${path} at 320px: the page is ${width}px wide`);
      for (const problem of await headerProblems(page)) problems.push(`${path} at 320px: ${problem}`);
    },
  });
}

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
// The header keeps Add Work, GitHub, Login and the menu button in one row, all
// the same height, and the menu slides in with every page link and closes again.
for (const viewport of [
  { width: 1440, height: 900 },
  { width: 360, height: 740 },
]) {
  await visit("/paperwork/", {
    viewport,
    check: async (page) => {
      const where = `the header at ${viewport.width}px`;
      const add = page.locator("[data-add-work]");
      if ((await add.getAttribute("href")) !== "/app/#/new")
        problems.push(`${where}: Add Work doesn't open a new song`);
      const controls = page.locator("[data-site-header] .ends > *:visible");
      const heights = await controls.evaluateAll((elements) =>
        elements.map((element) =>
          Math.round((element.querySelector("a") ?? element).getBoundingClientRect().height),
        ),
      );
      if (new Set(heights).size !== 1)
        problems.push(`${where}: its buttons differ in height (${heights.join(", ")})`);
      const right = await page.evaluate(() => {
        const bar = document.querySelector("[data-site-header] .bar").getBoundingClientRect();
        return [...document.querySelectorAll("[data-site-header] .bar *")].every(
          (element) => element.getBoundingClientRect().right <= bar.right + 0.5,
        );
      });
      if (!right) problems.push(`${where}: something spills off the right edge`);
      await page.locator("[data-menu-button]").click();
      const menu = page.locator("[data-menu]");
      await menu.waitFor({ state: "visible", timeout: 2_000 }).catch(() => {});
      const links = await menu
        .locator("a:visible")
        .evaluateAll((elements) => elements.map((a) => a.getAttribute("href")));
      for (const href of ["/works-tracker/", "/resources/", "/paperwork/", "/blog/", "/cloud/", "/contact/"])
        if (!links.includes(href)) problems.push(`${where}: the menu has no link to ${href}`);
      if ((await menu.locator('a[aria-current="page"]').getAttribute("href")) !== "/paperwork/")
        problems.push(`${where}: the menu doesn't mark the current page`);
      await page.keyboard.press("Escape");
      await menu
        .waitFor({ state: "hidden", timeout: 2_000 })
        .catch(() => problems.push(`${where}: Escape doesn't close the menu`));
    },
  });
}

// Login shows its note and opens the early-access form. The form writes the
// request into an email for the visitor's email app, and a copy to paste.
await visit("/resources/", {
  check: async (page) => {
    const login = page.locator("[data-login]");
    await login.hover();
    await page
      .getByRole("tooltip", { name: "Early Access Request" })
      .waitFor({ timeout: 2_000 })
      .catch(() => problems.push("Login doesn't show its Early Access Request note"));
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((font) => font.family.includes("Lato") && font.status === "loaded")
        .length;
    });
    if (fonts < 2) problems.push(`/resources/: ${fonts} of Lato's 2 weights loaded`);
    await login.getByRole("link").click();
    await page.waitForURL(/\/cloud\/#early-access$/);
    await page.getByLabel("Name").fill("Sam Example");
    await page.getByLabel("Email").fill("sam@example.com");
    await page.getByLabel("Your role").selectOption("Songwriter");
    await page.getByRole("button", { name: "Send request" }).click();
    await page.locator("[data-early-access-sent]").waitFor({ timeout: 5_000 });
    const href = await page.locator("[data-mail-link]").getAttribute("href");
    const body = new URL(href).searchParams.get("body") ?? "";
    if (
      !href.startsWith(CONTACT_MAILTO) ||
      !/Name: Sam Example\r\nEmail: sam@example\.com\r\nRole: Songwriter/.test(body)
    )
      problems.push(`/cloud/: the request email is wrong: ${href}`);
  },
});
// The Works Tracker page's first screen holds only the name, a line about it and
// the two ways in: the web version is the orange button on every device, with
// the download beside it. The demo and the Home Screen note wait below.
async function trackerPageProblems(page, touch) {
  const found = [];
  const splash = page.locator(".splash-screen");
  const main = splash.locator(".actions .button.main").filter({ visible: true });
  const want = touch ? "Open the Works Tracker" : "Open in your browser";
  if ((await main.count()) !== 1) found.push(`${(await main.count()) || "no"} visible main buttons`);
  else {
    const [text, href] = [(await main.innerText()).trim(), await main.getAttribute("href")];
    if (text !== want || href !== "/app/") found.push(`the main button is "${text}" (${href})`);
  }
  const download = splash
    .locator('.actions .button[href*="releases/latest/download"]')
    .filter({ visible: true });
  if ((await download.count()) !== 1) found.push("the download button is missing");
  if ((await splash.locator("video, [data-home-screen-note]").count()) > 0)
    found.push("the first screen holds more than the buttons");
  if ((await page.locator("[data-home-screen-note]").isVisible()) !== touch)
    found.push(`the Home Screen note is ${touch ? "hidden" : "showing"}`);
  await splash.locator("[data-learn-more]").click();
  await page.waitForURL(/#learn-more$/);
  await page
    .waitForFunction(
      () => {
        const top = document.querySelector("#learn-more")?.getBoundingClientRect().top ?? 9999;
        return top >= 0 && top < innerHeight / 2;
      },
      null,
      { timeout: 3_000 },
    )
    .catch(() => found.push("Learn more doesn't scroll to the demo"));
  return found.map((problem) => `/works-tracker/ on a ${touch ? "phone" : "computer"}: ${problem}`);
}
for (const touch of [false, true]) {
  await visit("/works-tracker/", {
    touch,
    ...(touch ? { viewport: { width: 390, height: 844 } } : {}),
    check: async (page) => problems.push(...(await trackerPageProblems(page, touch))),
  });
}

// Old addresses lead on to their page. The tracker's page moved from
// /song-tracker/ when it became the Works Tracker, and links to it are out there.
if (!redirects.some(([from, to]) => from === "/song-tracker/" && to === "/works-tracker/"))
  problems.push("/song-tracker/ no longer leads to /works-tracker/");
for (const [from, to] of redirects) {
  if (!pages.includes(to)) problems.push(`${from}: leads to ${to}, which isn't a page`);
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(origin + from);
  await page.waitForURL(origin + to, { timeout: 5_000 }).catch(() => {
    problems.push(`${from}: doesn't lead to ${to} (it ended at ${page.url()})`);
  });
  await context.close();
}

// The Works Tracker, built into the site at /app/, under its own stricter policy.
// Its manifest and icons, which Safari uses to add it to a Home Screen or Dock,
// load under that policy and are where the manifest says.
await visit("/app/", {
  check: async (page) => {
    await page.getByTestId("storage-note").waitFor({ timeout: 10_000 });
    const cdp = await page.context().newCDPSession(page);
    const manifest = await cdp.send("Page.getAppManifest");
    if (!manifest.url.endsWith("/app/manifest.webmanifest") || manifest.errors.length > 0 || !manifest.data) {
      problems.push(`/app/: the manifest didn't load: ${manifest.url} ${JSON.stringify(manifest.errors)}`);
      return;
    }
    const icons = JSON.parse(manifest.data).icons.map((icon) => icon.src);
    for (const src of [...icons, "apple-touch-icon.png"]) {
      const response = await page.request.get(new URL(src, manifest.url).href);
      if (!response.ok()) problems.push(`/app/: ${response.status()} for the icon ${src}`);
    }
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
  `check-site: ${pages.length} page(s), ${redirects.length} old address(es) and the Works Tracker load cleanly, with no outside requests.`,
);
