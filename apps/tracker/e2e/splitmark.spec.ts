// SPDX-License-Identifier: Apache-2.0
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { AI_LEVELS, type AiLevel } from "@authoro/core";
import { stripSample } from "@authoro/splitmark";
import { expectLevels, openTracker, setUp, songwriterSong } from "./helpers";

const LEVELS = [...(Object.keys(AI_LEVELS) as AiLevel[]), undefined];

const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Song sections" }).getByRole("link", { name, exact: true }).click();

test("levels: pick one, change it, take it back", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  const card = page.getByTestId("splitmark-card");
  const mark = card.getByTestId("splitmark").first();

  await page.locator('select[name="level-pro"]').selectOption("heavy");
  await expectLevels(page, { pro: "heavy" });
  await expect(mark).toHaveAttribute(
    "aria-label",
    /Production, mix and master: AI involvement declared as heavy/,
  );
  await expect(page.getByTestId("part-pro")).toContainText("Declared by Sam Rivera");
  await page.locator('select[name="level-pro"]').selectOption("not-declared");
  await expectLevels(page, { pro: "not-declared" });
  await expect(mark).toHaveAttribute("aria-label", /Production, mix and master: not declared/);
  // No percentage anywhere on the card.
  expect(await card.innerText()).not.toMatch(/\d\s*%/);

  await tab(page, "History");
  await expect(page.getByTestId("history")).toContainText("AI involvement declared as heavy");
  expect(outside).toEqual([]);
});

test("ticks: only at exactly 100.00, and cleared by a change to the shares", async ({ page }, testInfo) => {
  await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  const song = page.locator('input[name="agreed-song"]');
  const recording = page.locator('input[name="agreed-recording"]');
  await expect(song).toBeEnabled();
  await expect(recording).toBeDisabled();
  await expect(page.getByTestId("rights-recording")).toContainText("once the shares total 100.00");
  await song.check();
  await expect(page.getByTestId("rights-song")).toContainText("Ticked by Sam Rivera");

  await tab(page, "People and shares");
  await page.getByRole("button", { name: "Add master shares" }).click();
  await page.getByLabel("Master share for Sam Rivera").fill("70");
  await page.getByLabel("Master share for Jo Okafor").fill("30");
  await page.getByRole("button", { name: "Save shares" }).click();
  await expect(page.getByTestId("total-masterShare")).toHaveText("Totals 100.00");
  await tab(page, "Overview");
  await expect(song).toBeChecked();
  await expect(recording).toBeEnabled();
  await expect(recording).not.toBeChecked();

  await tab(page, "People and shares");
  await page.getByLabel("Composition share for Sam Rivera").fill("60");
  await page.getByLabel("Composition share for Jo Okafor").fill("40");
  await page.getByRole("button", { name: "Save shares" }).click();
  await tab(page, "History");
  await expect(page.getByTestId("history")).toContainText('Cleared "everyone agreed" for the song');
  await tab(page, "Overview");
  await expect(song).not.toBeChecked();
});

test("a backup from before SplitMark opens with its answers beside the strips", async ({
  page,
}, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await page
    .getByTestId("import-input")
    .first()
    .setInputFiles({
      name: "authoro-backup.zip",
      mimeType: "application/zip",
      buffer: await readFile(new URL("../test/fixtures/model-2.authoro-backup.zip", import.meta.url)),
    });
  await page.getByRole("dialog").getByRole("button", { name: "Import" }).click();
  await page.getByTestId("song-card").first().click();

  const parts = ["lyrics", "melody", "vocals", "instruments", "pro"];
  await expectLevels(page, Object.fromEntries(parts.map((part) => [part, "not-declared"])));
  await expect(page.getByTestId("pick-levels")).toBeVisible();
  await expect(page.getByTestId("part-lyrics")).toContainText(
    "“Fully manually composed”. Declared by Sam Rivera",
  );
  for (const part of ["instruments", "pro"])
    await expect(page.getByTestId(`part-${part}`).getByTestId("earlier-production")).toContainText(
      "“Contains AI-generated sections”",
    );
  await expect(page.locator('select[name="level-pro"] option:checked')).toHaveText("Pick a level");

  // Picking a level leaves the old answer where it is, here and after reopening.
  await page.locator('select[name="level-lyrics"]').selectOption("very-little");
  await expectLevels(page, { lyrics: "very-little" });
  await page.reload();
  await expectLevels(page, { lyrics: "very-little", melody: "not-declared" });
  await expect(page.getByTestId("part-lyrics").getByTestId("earlier-lyrics")).toBeVisible();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your data" }).click();
  await expect(page.getByTestId("chain-status")).toContainText("Intact");
  expect(outside).toEqual([]);
});

test("saves the mark as a picture, with shares only when they're turned on", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  await page.getByText("Save it as a picture").click();
  await expect(page.getByTestId("store-cover-note")).toContainText("Keep it off the cover");
  const preview = page.getByTestId("picture-preview");
  await expect(preview).toContainText("Song: no shares shown");

  const save = async (name: string) => {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    const file = await download;
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
  };
  const svg = await save("Save as SVG");
  expect(svg.name).toMatch(/^paper-lanterns-splitmark-light-\d{4}-\d{2}-\d{2}\.svg$/);
  expect(svg.bytes.toString()).toContain("Author supplied by Sam Rivera");
  expect(svg.bytes.toString()).not.toContain("shared by");

  await page.locator('input[name="showShares"]').check();
  await expect(preview).not.toContainText("Song: no shares shown");
  await page.locator('input[name="pictureTheme"][value="dark"]').check();
  await page.locator('input[name="pictureBackground"][value="clear"]').check();
  const png = await save("Save as PNG");
  expect(png.name).toMatch(/^paper-lanterns-splitmark-dark-clear-\d{4}-\d{2}-\d{2}\.png$/);
  expect(png.bytes.subarray(1, 4).toString()).toBe("PNG");
  expect([png.bytes.readUInt32BE(16), png.bytes.readUInt32BE(20)]).toEqual([1200, 1200]);
  // Something is drawn on it, and a corner is see-through.
  const [drawn, corner] = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1200;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, 1200, 1200);
    let count = 0;
    for (let index = 3; index < data.length; index += 4) if (data[index]! > 200) count += 1;
    return [count, data[3]!];
  }, png.bytes.toString("base64"));
  expect(drawn).toBeGreaterThan(50_000);
  expect(corner).toBe(0);
  expect(outside).toEqual([]);
});

// The levels must stay apart in greyscale and print, where nothing but the lines tells them apart.
test("the seven levels and a dotted strip are distinguishable in greyscale", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("chromium-http"), "One engine is enough for a pixel check.");
  await page.setContent("<!doctype html><body></body>");
  const strips = LEVELS.map(
    (level, index) =>
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 22" width="800" height="88">${stripSample(level, `s${index}`)}</svg>`,
  );
  // How dark each strip is, and how far each pair is apart pixel by pixel, on a 0 to 255 scale.
  const { dark, apart } = await page.evaluate(async (sources) => {
    const grey = async (svg: string) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 88;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, 800, 88);
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, 800, 88);
      const out: number[] = [];
      for (let index = 0; index < data.length; index += 4)
        out.push(0.299 * data[index]! + 0.587 * data[index + 1]! + 0.114 * data[index + 2]!);
      return out;
    };
    const images = await Promise.all(sources.map(grey));
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    return {
      dark: images.map((image) => 255 - mean(image)),
      apart: images.flatMap((a, i) =>
        images.slice(i + 1).map((b) => mean(a.map((value, index) => Math.abs(value - b[index]!)))),
      ),
    };
  }, strips);
  for (const difference of apart) expect(difference).toBeGreaterThan(8);
  // More AI is more line and less solid strip, so each level is lighter than the one before.
  for (let index = 1; index < Object.keys(AI_LEVELS).length; index += 1)
    expect(dark[index]!).toBeLessThan(dark[index - 1]!);
});
