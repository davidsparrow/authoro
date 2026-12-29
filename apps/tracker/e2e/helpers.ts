// SPDX-License-Identifier: Apache-2.0
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, type TestInfo } from "@playwright/test";

/** The badge's note once everything is backed up, e.g. `Last Backup: Fri September 25, 2026 9:21pm`. */
export const LAST_BACKUP =
  /^Last Backup: (Sun|Mon|Tue|Wed|Thu|Fri|Sat) [A-Z][a-z]+ \d{1,2}, \d{4} \d{1,2}:\d{2}[ap]m$/;

export function trackerUrl(testInfo: TestInfo): string {
  const { target, port } = testInfo.project.metadata as { target: "file" | "http"; port: number };
  return target === "file"
    ? pathToFileURL(resolve(import.meta.dirname, "../dist/authoro-works-tracker.html")).href
    : `http://127.0.0.1:${port}/authoro-works-tracker.html`;
}

type SaveStandIn = {
  showSaveFilePicker?: (options: { suggestedName: string }) => Promise<unknown>;
  __saveOptions?: unknown;
  __cancelSave?: boolean;
};

/**
 * Playwright can't click through a browser's Save dialog, so where the browser
 * has one (Chromium), a stand-in answers for the person: it keeps what the
 * tracker asked for in window.__saveOptions and hands the file over as a
 * download, which the tests already catch. With window.__cancelSave set, it
 * closes the dialog instead.
 */
function standInForSaveDialog(): void {
  const page = window as unknown as SaveStandIn;
  if (typeof page.showSaveFilePicker !== "function") return;
  page.showSaveFilePicker = async (options) => {
    page.__saveOptions = options;
    if (page.__cancelSave) throw new DOMException("The person closed the dialog", "AbortError");
    const parts: BlobPart[] = [];
    return {
      createWritable: async () => ({
        write: async (data: BlobPart) => void parts.push(data),
        close: async () => {
          const link = document.createElement("a");
          link.href = URL.createObjectURL(new Blob(parts, { type: "application/zip" }));
          link.download = options.suggestedName;
          document.body.append(link);
          link.click();
          link.remove();
        },
      }),
    };
  };
}

/** Opens the tracker and records any request that leaves the page. The tracker must make none. */
export async function openTracker(page: Page, testInfo: TestInfo): Promise<string[]> {
  const outside: string[] = [];
  const url = trackerUrl(testInfo);
  await page.addInitScript(standInForSaveDialog);
  page.on("request", (request) => {
    const target = request.url();
    if (target.startsWith("data:") || target.startsWith("blob:") || target.split("#")[0] === url) return;
    outside.push(target);
  });
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Authoro Works Tracker" })).toBeVisible();
  return outside;
}

export async function setUp(
  page: Page,
  answers: {
    name: string;
    mode: "self" | "representative";
    lens?: string;
    capacity?: string;
    company?: string;
  },
): Promise<void> {
  await page.getByTestId("start-fresh").click();
  await page.locator('input[name="displayName"]').fill(answers.name);
  await page.locator(`input[name="mode"][value="${answers.mode}"]`).check();
  if (answers.mode === "self") await page.locator(`input[name="lens"][value="${answers.lens}"]`).check();
  else {
    await page.locator(`input[name="capacity"][value="${answers.capacity}"]`).check();
    if (answers.company) await page.locator('input[name="company"]').fill(answers.company);
  }
  await page.getByRole("button", { name: "Continue to your first song" }).click();
}

/** Checks the level each part of the song has on its Overview. */
export async function expectLevels(page: Page, levels: Record<string, string>): Promise<void> {
  for (const [part, level] of Object.entries(levels))
    await expect(page.getByTestId(`part-${part}`)).toHaveAttribute("data-level", level);
}

export async function next(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

export async function choose(page: Page, name: string, value: string): Promise<void> {
  await page.locator(`input[name="${name}"][value="${value}"]`).check();
}

export async function question(page: Page, text: string | RegExp): Promise<void> {
  await expect(page.locator("h1.question")).toHaveText(text);
}

export async function addPerson(page: Page, name: string): Promise<void> {
  const picker = page.locator(".card").last();
  const select = picker.locator("select").last();
  if ((await select.count()) > 0 && (await select.isVisible())) await select.selectOption("");
  await picker.getByPlaceholder("Legal or stage name").last().fill(name);
  await picker.getByRole("button", { name: "Add", exact: true }).last().click();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
}

/** A tiny valid WAV file: half a second of silence. */
export function wav(): Buffer {
  const samples = 4000;
  const buffer = Buffer.alloc(44 + samples, 128);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(8000, 24);
  buffer.writeUInt32LE(8000, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples, 40);
  return buffer;
}

/**
 * Not playable audio, but an M4A's boxes as a phone writes them: a movie
 * header whose creation time is `iso`, in seconds since 1904.
 */
export function m4a(iso: string): Buffer {
  const box = (type: string, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(8 + body.length, 0);
    head.write(type, 4);
    return Buffer.concat([head, body]);
  };
  const mvhd = Buffer.alloc(100);
  mvhd.writeUInt32BE(Date.parse(iso) / 1000 + 2_082_844_800, 4);
  return Buffer.concat([
    box("ftyp", Buffer.from("M4A \0\0\0\0M4A mp42isom", "latin1")),
    box("mdat", Buffer.alloc(256, 7)),
    box("moov", box("mvhd", mvhd)),
  ]);
}

/** A 1×1 PNG. */
export function png(): Buffer {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
}

/** Not a playable video, but typed as one: enough to check the tracker stores and shows it. */
export function mp4(): Buffer {
  return Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypmp42"), Buffer.alloc(64, 1)]);
}

export async function songwriterSong(page: Page, title = "Paper Lanterns"): Promise<void> {
  await question(page, "What was your part in this song?");
  await choose(page, "lens", "songwriter");
  await next(page);
  await page.locator('input[name="title"]').fill(title);
  await next(page);
  await choose(page, "wrote", "both");
  await next(page);
  await choose(page, "withCowriters", "with");
  await addPerson(page, "Jo Okafor");
  await next(page);
  await question(page, "How is the composition shared?");
  await page.getByRole("button", { name: "Split equally" }).click();
  await expect(page.getByText("Totals 100.00")).toBeVisible();
  await next(page);
  await page.locator('input[name="society"]').fill("PRS");
  await page.locator('input[name="ipi"]').fill("00123456789");
  await next(page);
  await choose(page, "publisherMode", "self");
  await next(page);
  await choose(page, "samples", "no");
  await next(page);
  await question(page, "How were these parts made?");
  await choose(page, "level-lyrics", "none");
  await choose(page, "level-melody", "very-little");
  await next(page);
  await page
    .locator('textarea[name="lyrics"]')
    .fill("Paper lanterns on the river\nCarry every word we never said");
  await page
    .locator('input[name="voiceMemo"]')
    .setInputFiles({ name: "first idea.wav", mimeType: "audio/wav", buffer: wav() });
  await expect(page.getByText("first idea.wav")).toBeVisible();
  await page.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByTestId("song-title")).toHaveText(title);
}
