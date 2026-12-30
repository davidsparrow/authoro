#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Records the Works Tracker demo with made-up people and songs: the interview,
// a song with a voice memo, then the split sheet. Chromium's screencast gives
// sharp frames at twice the pixel density; ffmpeg and gifsicle turn them into
//
//   apps/site/public/media/tracker-demo.mp4   the site's video (1280×800)
//   apps/site/public/media/tracker-demo.jpg   its poster
//   assets/demo/works-tracker-demo.gif         the README's GIF (800 px wide)
//
// Needs the built tracker (pnpm --filter @authoro/tracker build), Chromium for
// Playwright (pnpm exec playwright install chromium), ffmpeg and gifsicle.
//
// Usage: node scripts/record-demo.mjs

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const trackerFile = join(root, "apps/tracker/dist/authoro-works-tracker.html");
const work = join(root, "scripts/.demo");
const framesDir = join(work, "frames");
const mediaDir = join(root, "apps/site/public/media");
const gifDir = join(root, "assets/demo");
const mp4Out = join(mediaDir, "tracker-demo.mp4");
const posterOut = join(mediaDir, "tracker-demo.jpg");
const gifOut = join(gifDir, "works-tracker-demo.gif");

/** The browser window, captured at twice the pixel density, then scaled to OUT_WIDTH. */
const WIDTH = 960;
const HEIGHT = 600;
const OUT_WIDTH = 1280;
/** The recording plays this much faster than it was performed. */
const SPEED = 1.9;
const GIF_WIDTH = 800;
const GIF_FPS = 12;
const GIF_LIMIT = 5 * 1024 * 1024;

if (!existsSync(trackerFile)) {
  console.error("record-demo: build the tracker first: pnpm --filter @authoro/tracker build");
  process.exit(1);
}

rmSync(work, { recursive: true, force: true });
mkdirSync(framesDir, { recursive: true });
mkdirSync(mediaDir, { recursive: true });
mkdirSync(gifDir, { recursive: true });

/** Two seconds of a soft chord, so the voice memo is a real audio file. */
function voiceMemo() {
  const rate = 22050;
  const samples = rate * 2;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  for (let i = 0; i < samples; i += 1) {
    const t = i / rate;
    const envelope = Math.min(1, t * 8) * Math.min(1, (2 - t) * 4);
    const value = [220, 277.18, 329.63].reduce((sum, f) => sum + Math.sin(2 * Math.PI * f * t), 0) / 3;
    buffer.writeInt16LE(Math.round(value * envelope * 9000), 44 + i * 2);
  }
  return buffer;
}

/** A visible pointer, since screen captures don't include the real one. */
function installCursor() {
  const add = () => {
    if (document.getElementById("demo-cursor")) return;
    const cursor = document.createElement("div");
    cursor.id = "demo-cursor";
    cursor.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 3l14 8.5-6.2 1.3L9.6 19z" fill="#fff" stroke="#0a0c0b" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    Object.assign(cursor.style, {
      position: "fixed",
      left: "0",
      top: "0",
      zIndex: "2147483647",
      pointerEvents: "none",
      transform: "translate(480px, 320px)",
      transition: "scale 0.12s",
      filter: "drop-shadow(0 2px 3px rgba(0,0,0,.5))",
    });
    document.body.append(cursor);
    addEventListener("mousemove", (e) => {
      cursor.style.transform = `translate(${e.clientX - 5}px, ${e.clientY - 3}px)`;
    });
    addEventListener("mousedown", () => (cursor.style.scale = "0.82"));
    addEventListener("mouseup", () => (cursor.style.scale = "1"));
  };
  if (document.body) add();
  else addEventListener("DOMContentLoaded", add);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: 2,
  colorScheme: "dark",
  reducedMotion: "no-preference",
});
await context.addInitScript(installCursor);
const page = await context.newPage();
page.setDefaultTimeout(10_000);

const pause = (ms) => page.waitForTimeout(ms);

async function pointAt(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error(`record-demo: nothing to point at for ${locator}`);
  await page.mouse.move(box.x + Math.min(box.width / 2, 60), box.y + box.height / 2, { steps: 14 });
  await pause(90);
}

async function click(locator) {
  await pointAt(locator);
  await page.mouse.down();
  await pause(70);
  await page.mouse.up();
  await pause(260);
}

async function type(locator, text) {
  await click(locator);
  await locator.pressSequentially(text, { delay: 55 });
  await pause(250);
}

const choice = (name, value) =>
  page.locator("label", { has: page.locator(`input[name="${name}"][value="${value}"]`) });
const nextStep = () => click(page.getByRole("button", { name: "Next", exact: true }));
const heading = async (text) => {
  await page.locator("h1.question", { hasText: text }).waitFor();
  await pause(450);
};

await page.goto(pathToFileURL(trackerFile).href);
await page.getByRole("heading", { name: "Authoro Works Tracker" }).waitFor();
await page.evaluate(() => document.fonts.ready);

// Record from here on.
const cdp = await context.newCDPSession(page);
const frames = [];
let frameIndex = 0;
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  const file = join(framesDir, `${String(frameIndex++).padStart(5, "0")}.jpg`);
  writeFileSync(file, Buffer.from(data, "base64"));
  frames.push({ file, at: metadata.timestamp });
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
});
await cdp.send("Page.startScreencast", {
  format: "jpeg",
  quality: 92,
  maxWidth: WIDTH * 2,
  maxHeight: HEIGHT * 2,
  everyNthFrame: 1,
});
const started = Date.now() / 1000;
await pause(900);

// Set up.
await click(page.getByTestId("start-fresh"));
await type(page.locator('input[name="displayName"]'), "Rae Calloway");
await click(choice("mode", "self"));
await click(choice("lens", "songwriter"));
await click(page.getByRole("button", { name: "Continue to your first song" }));

// The interview.
await heading("What was your part in this song?");
await click(choice("lens", "songwriter"));
await nextStep();
await type(page.locator('input[name="title"]'), "Paper Lanterns");
await nextStep();
await click(choice("wrote", "both"));
await nextStep();
await click(choice("withCowriters", "with"));
const picker = page.locator(".card").last();
await type(picker.getByPlaceholder("Legal or stage name").last(), "Jo Okafor");
await click(picker.getByRole("button", { name: "Add", exact: true }).last());
await nextStep();
await heading("How is the composition shared?");
await click(page.getByRole("button", { name: "Split equally" }));
await pause(700);
await nextStep();
await type(page.locator('input[name="society"]'), "PRS");
await type(page.locator('input[name="ipi"]'), "00123456789");
await nextStep();
await click(choice("publisherMode", "self"));
await nextStep();
await click(choice("samples", "no"));
await nextStep();
await heading("How were these parts made?");
await click(choice("level-lyrics", "none"));
await click(choice("level-melody", "very-little"));
await pause(400);
await nextStep();
await type(page.locator('textarea[name="lyrics"]'), "Paper lanterns on the river");
const memo = page.locator('input[name="voiceMemo"]');
await pointAt(page.locator("label", { has: memo }).first());
await memo.setInputFiles({ name: "first idea.wav", mimeType: "audio/wav", buffer: voiceMemo() });
await page.getByText("first idea.wav").waitFor();
await pause(700);
await click(page.getByRole("button", { name: "Save song" }));

// The song, then its split sheet.
await page.getByTestId("song-title").waitFor();
await page.mouse.move(WIDTH - 60, 120, { steps: 16 });
await pause(900);
// Down far enough to see the whole SplitMark.
await page.mouse.wheel(0, 170);
await pause(1400);
const cursorShown = (shown) =>
  page.evaluate(
    (on) => document.getElementById("demo-cursor")?.style.setProperty("opacity", on ? "1" : "0"),
    shown,
  );
await cursorShown(false);
await page.screenshot({ path: join(work, "poster.png"), scale: "device" });
await cursorShown(true);
await page.mouse.wheel(0, -170);
await pause(300);
await click(page.getByRole("link", { name: "Split sheet" }).first());
await page.getByTestId("split-sheet").waitFor();
await pause(1300);
await page.mouse.wheel(0, 520);
await pause(2200);

await cdp.send("Page.stopScreencast");
const ended = Date.now() / 1000;
await browser.close();

if (frames.length < 10) throw new Error(`record-demo: only ${frames.length} frames captured`);

// Each frame lasts until the next one; the last holds until the recording stopped.
const list = frames
  .map((frame, i) => {
    const until = frames[i + 1]?.at ?? ended;
    const duration = Math.max(until - frame.at, 1 / 120);
    return `file '${relative(work, frame.file)}'\nduration ${duration.toFixed(4)}`;
  })
  .join("\n");
writeFileSync(
  join(work, "frames.txt"),
  `ffconcat version 1.0\n${list}\nfile '${relative(work, frames.at(-1).file)}'\n`,
);

const ffmpeg = (args) =>
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd: work });

// prettier-ignore
ffmpeg([
  "-f", "concat", "-safe", "0", "-i", "frames.txt",
  "-vf", `setpts=PTS/${SPEED},fps=30,scale=${OUT_WIDTH}:-2:flags=lanczos,format=yuv420p`,
  "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-tune", "stillimage",
  "-movflags", "+faststart", "-an", mp4Out,
]);
ffmpeg(["-i", "poster.png", "-vf", `scale=${OUT_WIDTH}:-2:flags=lanczos`, "-q:v", "3", posterOut]);

// prettier-ignore
ffmpeg([
  "-i", mp4Out,
  "-vf", `fps=${GIF_FPS},scale=${GIF_WIDTH}:-1:flags=lanczos,palettegen=max_colors=128:stats_mode=diff`,
  "palette.png",
]);
// prettier-ignore
ffmpeg([
  "-i", mp4Out, "-i", "palette.png",
  "-lavfi", `fps=${GIF_FPS},scale=${GIF_WIDTH}:-1:flags=lanczos[v];[v][1:v]paletteuse=dither=none:diff_mode=rectangle`,
  "raw.gif",
]);
execFileSync("gifsicle", ["-O3", "--lossy=20", "-o", gifOut, join(work, "raw.gif")]);

const seconds = (ended - started) / SPEED;
const size = (path) => `${(statSync(path).size / 1024).toFixed(0)} KB`;
console.log(`record-demo: ${frames.length} frames, ${seconds.toFixed(1)} s after speeding up ${SPEED}x`);
console.log(`  ${relative(root, mp4Out)}  ${size(mp4Out)}`);
console.log(`  ${relative(root, posterOut)}  ${size(posterOut)}`);
console.log(`  ${relative(root, gifOut)}  ${size(gifOut)}`);
if (statSync(gifOut).size > GIF_LIMIT) {
  console.error("record-demo: the GIF is over 5 MB; shorten the demo or lower GIF_FPS");
  process.exit(1);
}
rmSync(work, { recursive: true, force: true });
