// SPDX-License-Identifier: Apache-2.0
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import {
  LAST_BACKUP,
  addPerson,
  choose,
  m4a,
  mp4,
  next,
  openTracker,
  png,
  question,
  setUp,
  songwriterSong,
  trackerUrl,
  wav,
} from "./helpers";

const PERFORMER_FIELDS = [
  'input[name="isrc"]',
  'input[name="upc"]',
  'input[name="neighbouringSociety"]',
  'input[name="releaseDate"]',
];

test("songwriter: interview to song page, never seeing performer fields", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);

  const lyrics = page.locator('.stamp[data-aspect="lyrics"]').first();
  await expect(lyrics).toHaveAttribute("data-fill", "solid");
  await expect(lyrics).toContainText("Lyrics · 2 writers");
  await expect(lyrics).toContainText("1 source · Author supplied");
  await expect(page.locator('.stamp[data-aspect="music"]').first()).toHaveAttribute("data-fill", "half");
  await expect(page.locator(".stamp")).toHaveCount(2);

  const tabs = page.getByRole("navigation", { name: "Song sections" });
  await expect(tabs.getByRole("link", { name: "Lyrics and composition" })).toBeVisible();
  for (const hidden of ["Recording", "Production", "Release and distributor"]) {
    await expect(tabs.getByRole("link", { name: hidden, exact: true })).toHaveCount(0);
  }
  for (const tab of [
    "Overview",
    "People and shares",
    "Lyrics and composition",
    "Samples",
    "Society and publisher",
    "Materials",
    "Outside documents",
    "Versions",
    "History",
  ]) {
    await tabs.getByRole("link", { name: tab, exact: true }).click();
    for (const field of PERFORMER_FIELDS) await expect(page.locator(field)).toHaveCount(0);
  }
  await tabs.getByRole("link", { name: "People and shares" }).click();
  await expect(page.getByTestId("total-compositionShare")).toHaveText("Totals 100.00");
  await expect(page.getByRole("columnheader", { name: "Master %" })).toHaveCount(0);
  expect(outside).toEqual([]);
});

test("producer: deal, licence, samples and stems", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Dee Lane", mode: "self", lens: "producer" });
  await next(page);
  await page.locator('input[name="title"]').fill("Glass Hours");
  await page.locator('input[name="artist"]').fill("Mira Sol");
  await next(page);
  await choose(page, "contributions", "beat");
  await choose(page, "contributions", "mix");
  await next(page);
  await choose(page, "wroteMusic", "yes");
  await next(page);
  await choose(page, "deal", "share");
  await page.locator('input[name="dealDetail"]').fill("25");
  await next(page);
  await page
    .locator('textarea[name="beatLicence"]')
    .fill("Exclusive licence from the beat's buyer, signed 2026-11-02");
  await next(page);
  await choose(page, "samples", "yes");
  await page.locator('textarea[name="samplesNote"]').fill("Drum loop from a royalty-free pack");
  await next(page);
  for (const aspect of ["music", "production", "mix"]) await choose(page, `ai-${aspect}`, "not-stated");
  await next(page);
  await page
    .locator('input[name="bounce"]')
    .setInputFiles({ name: "glass hours bounce.wav", mimeType: "audio/wav", buffer: wav() });
  await expect(page.getByText("glass hours bounce.wav")).toBeVisible();
  await page.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByTestId("song-title")).toHaveText("Glass Hours");

  const tabs = page.getByRole("navigation", { name: "Song sections" });
  await expect(tabs.getByRole("link", { name: "Production", exact: true })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "Lyrics and composition" })).toBeVisible();
  await expect(tabs.getByRole("link", { name: "Release and distributor" })).toHaveCount(0);
  await expect(page.locator('.stamp[data-fill="dashed"]')).toHaveCount(3);
  await tabs.getByRole("link", { name: "People and shares" }).click();
  await expect(page.getByTestId("total-masterShare")).toHaveText("Totals 25.00 · 75.00 unassigned");
  expect(outside).toEqual([]);
});

test("performer: band, guests, release and media of every type", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Alex Kim", mode: "self", lens: "performer" });
  await next(page);
  await page.locator('input[name="title"]').fill("Night Bus");
  await page.locator('input[name="artist"]').fill("The Late Shift");
  await next(page);
  await choose(page, "setup", "band");
  await page.locator('input[name="bandName"]').fill("The Late Shift");
  await addPerson(page, "Rae Moss");
  await next(page);
  await page.locator('input[name="recordingOwner"]').fill("The Late Shift");
  await next(page);
  await next(page);
  await choose(page, "released", "yes");
  await page.locator('input[name="releaseDate"]').fill("2026-11-20");
  await page.locator('input[name="labelOrDistributor"]').fill("Fictional Distribution");
  await page.locator('input[name="isrc"]').fill("GBXYZ2600001");
  await next(page);
  await page.locator('input[name="neighbouringSociety"]').fill("PPL");
  await next(page);
  await choose(page, "ai-vocals", "manual");
  await choose(page, "ai-production", "ai-generated-sections");
  await next(page);
  await page
    .locator('input[name="recording"]')
    .setInputFiles({ name: "night bus.wav", mimeType: "audio/wav", buffer: wav() });
  await page
    .locator('input[name="artwork"]')
    .setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: png() });
  await page
    .locator('input[name="video"]')
    .setInputFiles({ name: "live clip.mp4", mimeType: "video/mp4", buffer: mp4() });
  await expect(page.getByText("live clip.mp4")).toBeVisible();
  await page.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByTestId("song-title")).toHaveText("Night Bus");

  await expect(page.locator('.stamp[data-aspect="vocals"]')).toHaveAttribute("data-fill", "solid");
  await expect(page.locator('.stamp[data-aspect="production"]')).toHaveAttribute("data-fill", "outline");
  const tabs = page.getByRole("navigation", { name: "Song sections" });
  await expect(tabs.getByRole("link", { name: "Lyrics and composition" })).toHaveCount(0);
  await expect(tabs.getByRole("link", { name: "Neighbouring rights" })).toHaveCount(0);
  await tabs.getByRole("link", { name: "Materials" }).click();
  await expect(page.locator(".media-item audio")).toHaveCount(1);
  await expect(page.locator(".media-item img")).toHaveCount(1);
  await expect(page.locator(".media-item video")).toHaveCount(1);
  await expect(page.locator(".hash").first()).toContainText("sha256:");
  await tabs.getByRole("link", { name: "Release and distributor" }).click();
  await expect(page.locator('input[name="isrc"]')).toHaveValue("GBXYZ2600001");
  await tabs.getByRole("link", { name: "Society and publisher" }).click();
  await expect(page.getByRole("heading", { name: "Neighbouring rights" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "PPL" })).toBeVisible();
  expect(outside).toEqual([]);
});

test("representative: prepared for a client, never a contributor", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, {
    name: "Morgan Hale",
    mode: "representative",
    capacity: "manager",
    company: "Hale Management",
  });
  await question(page, "Who are you collecting for?");
  await page.locator('input[name="clientName"]').fill("Sam Rivera");
  await next(page);
  await question(page, "What was Sam Rivera's part in this song?");
  await choose(page, "lens", "songwriter");
  await next(page);
  await page.locator('input[name="title"]').fill("Harbour Lights");
  await next(page);
  await question(page, "What did Sam Rivera write?");
  await choose(page, "wrote", "words");
  await next(page);
  await choose(page, "withCowriters", "alone");
  await next(page);
  await question(page, "Sam Rivera's society and IPI");
  await page.locator('input[name="society"]').fill("ASCAP");
  await next(page);
  await choose(page, "publisherMode", "publisher");
  await page.locator('input[name="publisher"]').fill("Fictional Songs Ltd");
  await next(page);
  await choose(page, "samples", "unsure");
  await next(page);
  await question(page, "Was AI used for the lyrics?");
  await choose(page, "ai-lyrics", "manual");
  await next(page);
  await next(page);
  await question(page, "Anything in writing between you and Sam Rivera?");
  await page.locator('textarea[name="agreementNote"]').fill("Management agreement, 2025");
  await page.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByTestId("song-title")).toHaveText("Harbour Lights");

  await expect(page.getByTestId("prepared-by")).toHaveText(
    "Prepared by Morgan Hale (Manager, Hale Management) for Sam Rivera. Author supplied; not confirmed by Sam Rivera.",
  );
  const tabs = page.getByRole("navigation", { name: "Song sections" });
  await expect(tabs.getByRole("link", { name: "Release and distributor" })).toBeVisible();
  await tabs.getByRole("link", { name: "People and shares" }).click();
  await expect(page.getByTestId("shares-table")).toContainText("Sam Rivera");
  await expect(page.getByTestId("shares-table")).not.toContainText("Morgan Hale");
  await tabs.getByRole("link", { name: "Outside documents" }).click();
  await expect(page.getByTestId("document")).toContainText("Agreement between Morgan Hale and Sam Rivera.");
  await expect(page.getByTestId("document")).toContainText("Author supplied");

  await page.getByRole("link", { name: "Split sheet" }).first().click();
  await expect(page.getByTestId("split-sheet").getByTestId("prepared-by")).toBeVisible();
  await expect(page.getByTestId("split-sheet")).toHaveAttribute("data-complete", "true");
  expect(outside).toEqual([]);
});

test("versions and the printable split sheet", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);

  await page.getByRole("link", { name: "Split sheet" }).first().click();
  const sheet = page.getByTestId("split-sheet");
  await expect(sheet).toHaveAttribute("data-complete", "true");
  await expect(sheet.getByTestId("incomplete")).toHaveCount(0);
  await expect(sheet).toContainText("Split sheet: working copy");
  await expect(sheet).toContainText("The people named here say these shares reflect their understanding.");
  await expect(sheet).toContainText(
    "Prepared with Authoro Works Tracker. Information supplied by Sam Rivera. Not a registration, not a contract, not legal advice.",
  );
  await expect(sheet).toContainText("00123456789");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".topbar")).toBeHidden();
  await expect(sheet).toBeVisible();
  await page.emulateMedia({ media: "screen" });

  await page.getByRole("link", { name: /Back to Paper Lanterns/ }).click();
  const tabs = page.getByRole("navigation", { name: "Song sections" });
  await tabs.getByRole("link", { name: "People and shares" }).click();
  await page.getByLabel("Composition share for Jo Okafor").fill("30");
  await page.getByRole("button", { name: "Save shares" }).click();
  await expect(page.getByTestId("total-compositionShare")).toHaveText("Totals 80.00 · 20.00 unassigned");
  await page.getByRole("link", { name: "Split sheet" }).first().click();
  await expect(page.getByTestId("incomplete")).toBeVisible();

  await page.getByRole("link", { name: /Back to Paper Lanterns/ }).click();
  await tabs.getByRole("link", { name: "Versions" }).click();
  await page.locator('select[name="versionKind"]').selectOption("remix");
  await page.locator('input[name="versionNote"]').fill("Club mix");
  await page.getByRole("button", { name: "Create version" }).click();
  await expect(page.locator(".chip.accent")).toHaveText("Remix");
  await expect(page.getByText("of Paper Lanterns")).toBeVisible();
  await tabs.getByRole("link", { name: "Versions" }).click();
  await expect(page.getByTestId("versions").locator("li")).toHaveCount(2);
  expect(outside).toEqual([]);
});

test("links: where a song and its files came from, with a way back", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  const tabs = page.getByRole("navigation", { name: "Song sections" });

  await tabs.getByRole("link", { name: "Links" }).click();
  await expect(page.getByText("No links yet.")).toBeVisible();
  await page.getByRole("button", { name: "+ Add a link" }).click();
  await page.locator('select[name="sourceAction"]').selectOption("published");
  await page.locator('input[name="sourceTool"]').fill("Bandcamp");
  await page.locator('input[name="sourceUrl"]').fill("sam.bandcamp.com/track/paper-lanterns");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const link = page.getByTestId("source").filter({ hasText: "Published on Bandcamp" });
  await expect(link).toBeVisible();
  await expect(link.getByRole("link")).toHaveAttribute(
    "href",
    "https://sam.bandcamp.com/track/paper-lanterns",
  );
  await expect(link.getByRole("link")).toHaveText("sam.bandcamp.com ↗");

  // A link the registry couldn't take is refused here too, in words.
  await page.getByRole("button", { name: "+ Add a link" }).click();
  await page.locator('input[name="sourceTool"]').fill("My old site");
  await page.locator('input[name="sourceUrl"]').fill("http://example.com/song");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator(".source-form .error-text")).toContainText("https://");
  await page.locator('select[name="sourceAction"]').selectOption("stored");
  await expect(page.getByText("Storage links stay with you.")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("source")).toHaveCount(1);

  await tabs.getByRole("link", { name: "Materials" }).click();
  const material = page.getByTestId("material").first();
  await material.getByRole("button", { name: "+ Where it came from" }).click();
  await material.locator('select[name="sourceAction"]').selectOption("recorded");
  await material.locator('input[name="sourceTool"]').fill("Voice Memos");
  await material.locator('input[name="sourceDate"]').fill("2026-11-30");
  await material.getByRole("button", { name: "Add", exact: true }).click();
  await expect(material.getByTestId("source")).toContainText("Recorded with Voice Memos");
  await expect(material.getByText("Author supplied")).toBeVisible();

  await tabs.getByRole("link", { name: "History" }).click();
  await expect(page.getByTestId("history")).toContainText(
    'Added "Published on Bandcamp" to "Paper Lanterns"',
  );
  await expect(page.getByTestId("history")).toContainText('Added "Recorded with Voice Memos"');
  expect(outside).toEqual([]);
});

test("a recording's own date, offered and never added for you; the two guides", async ({
  page,
}, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  const tabs = page.getByRole("navigation", { name: "Song sections" });

  await tabs.getByRole("link", { name: "Materials" }).click();
  // The interview's voice memo is a plain WAV with no date inside: nothing is offered.
  await expect(page.getByTestId("material")).toHaveCount(1);
  await expect(page.getByTestId("file-date")).toHaveCount(0);
  const guide = page.getByTestId("keep-guide");
  await expect(guide.getByText("The first recordings, as files.", { exact: false })).toBeHidden();
  await guide.getByText("What to keep for each song").click();
  await expect(guide.getByText("The first recordings, as files.", { exact: false })).toBeVisible();

  await page.locator('input[name="attributeLabel"]').fill("First take");
  await page.locator('select[name="attributeType"]').selectOption("audio");
  await page
    .locator('input[name="attributeFile"]')
    .setInputFiles({ name: "first take.m4a", mimeType: "audio/mp4", buffer: m4a("2023-07-18T09:30:00Z") });
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const material = page.getByTestId("material").filter({ hasText: "First take" });
  const offer = material.getByTestId("file-date");
  await expect(offer).toContainText("as its recording date");
  await expect(offer).toContainText("2023");
  await expect(material.getByTestId("source")).toHaveCount(0);

  await offer.getByRole("button", { name: "Note this date" }).click();
  await expect(material.locator('select[name="sourceAction"]')).toHaveValue("recorded");
  await expect(material.locator('input[name="sourceDate"]')).toHaveValue("2023-07-18");
  await expect(material.locator('input[name="sourceNote"]')).toHaveValue("Date from the file's own details");
  await material.getByRole("button", { name: "Add", exact: true }).click();
  await expect(material.locator(".source-form .error-text")).toBeVisible();
  await material.getByLabel("Recorded on or with").fill("Phone recorder app");
  await material.getByRole("button", { name: "Add", exact: true }).click();
  await expect(material.getByTestId("source")).toContainText("Recorded with Phone recorder app");
  await expect(material.getByTestId("source")).toContainText("Date from the file's own details");
  await expect(material.getByText("Author supplied")).toBeVisible();
  await expect(offer).toHaveCount(0);

  await material.getByRole("button", { name: "+ Where it came from" }).click();
  await material.locator('select[name="sourceAction"]').selectOption("registered");
  await expect(material.getByText("They're separate works")).toBeVisible();
  await material.locator('select[name="sourceAction"]').selectOption("published");
  await expect(material.getByText("stream it, download it, or remix it")).toBeVisible();
  await material.getByRole("button", { name: "Cancel" }).click();

  await tabs.getByRole("link", { name: "Outside documents" }).click();
  const sign = page.getByTestId("sign-guide");
  await sign.getByText("Before you sign").click();
  await expect(sign.getByText("Is it exclusive?", { exact: false })).toBeVisible();
  expect(outside).toEqual([]);
});

test("backup, delete everything, import, and get it all back", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  await expect(page.getByTestId("backup-status")).toHaveText("No backup yet");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("banner").getByRole("button", { name: "Backup Now" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^authoro-backup-\d{4}-\d{2}-\d{2}\.zip$/);
  const backupPath = testInfo.outputPath("backup.zip");
  await download.saveAs(backupPath);
  await expect(page.getByTestId("backup-status")).toHaveText(LAST_BACKUP);

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your data" }).click();
  await expect(page.getByTestId("chain-status")).toContainText("Intact");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.locator('input[name="wipeConfirm"]').fill("delete");
  await page.getByRole("dialog").getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("heading", { name: "Authoro Works Tracker" })).toBeVisible();

  await page
    .getByTestId("import-input")
    .first()
    .setInputFiles({
      name: "backup.zip",
      mimeType: "application/zip",
      buffer: await readFile(backupPath),
    });
  await expect(page.getByRole("dialog")).toContainText("Every file in this backup matches its fingerprint");
  await page.getByRole("dialog").getByRole("button", { name: "Import" }).click();
  await expect(page.getByTestId("song-card")).toHaveText(/Paper Lanterns/);
  await page.getByTestId("song-card").click();
  await expect(page.locator('.stamp[data-aspect="lyrics"]').first()).toHaveAttribute("data-fill", "solid");
  await expect(page.locator('.stamp[data-aspect="music"]').first()).toHaveAttribute("data-fill", "half");
  const tabs = page.getByRole("navigation", { name: "Song sections" });
  await tabs.getByRole("link", { name: "People and shares" }).click();
  await expect(page.getByTestId("total-compositionShare")).toHaveText("Totals 100.00");
  await tabs.getByRole("link", { name: "Materials" }).click();
  await expect(page.locator(".media-item audio")).toHaveCount(1);
  await tabs.getByRole("link", { name: "History" }).click();
  await expect(page.getByTestId("history")).toContainText('Added "Paper Lanterns"');
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your data" }).click();
  await expect(page.getByTestId("chain-status")).toContainText("Intact");
  expect(outside).toEqual([]);
});

test("a tampered backup is refused", async ({ page }, testInfo) => {
  await openTracker(page, testInfo);
  await page
    .getByTestId("import-input")
    .first()
    .setInputFiles({
      name: "not-a-backup.zip",
      mimeType: "application/zip",
      buffer: Buffer.from("PK this is not really a zip"),
    });
  await expect(page.getByRole("alert")).toContainText("This backup can't be imported.");
});

test("the Authoro Kit holds a summary, every version's files and a fingerprint of each", async ({
  page,
}, testInfo) => {
  await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download the Authoro Kit" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("paper-lanterns-authoro-kit.zip");
  const { unzipSync, strFromU8 } = await import("fflate");
  const { createHash } = await import("node:crypto");
  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  const folder = "versions/1-first-version";
  expect(Object.keys(files).sort()).toEqual(
    [
      "README.txt",
      "fingerprints.txt",
      "index.html",
      "manifest.json",
      `${folder}/authoro-draft.json`,
      `${folder}/files/first idea.wav`,
      `${folder}/lyrics.txt`,
      `${folder}/split-sheet.html`,
      `${folder}/stamps.svg`,
    ].sort(),
  );
  // Every line of fingerprints.txt is the SHA-256 of the file it names.
  const lines = strFromU8(files["fingerprints.txt"]!).trim().split("\n");
  expect(lines).toHaveLength(Object.keys(files).length - 2);
  for (const line of lines) {
    const [hex, path] = line.split("  ");
    expect(createHash("sha256").update(files[path!]!).digest("hex"), path).toBe(hex);
  }
  const index = strFromU8(files["index.html"]!);
  expect(index).toContain("Author supplied");
  expect(index).toContain("Matches");
  expect(strFromU8(files[`${folder}/stamps.svg`]!)).toContain("PREPARED WITH AUTHORO");
  expect(strFromU8(files[`${folder}/split-sheet.html`]!)).toContain("Split sheet: working copy");
  expect(strFromU8(files[`${folder}/lyrics.txt`]!)).toContain("Paper lanterns on the river");
  const draft = JSON.parse(strFromU8(files[`${folder}/authoro-draft.json`]!));
  expect(draft.finalized).toBe(false);
  expect(JSON.stringify(draft)).not.toContain("Paper lanterns on the river");
  const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
  expect(manifest.schema).toBe("authoro-kit/1");
  expect(manifest.history.length).toBeGreaterThan(0);
});

test("a song file adds a song after showing what it says", async ({ page }, testInfo) => {
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songwriterSong(page);
  await page.goto(trackerUrl(testInfo) + "#/");
  const before = await page.getByTestId("song-card").count();

  const songFile = await readFile(
    new URL("../test/fixtures/paper-lanterns.authoro-song.zip", import.meta.url),
  );
  await page.getByTestId("import-song-input").setInputFiles({
    name: "paper-lanterns.authoro-song.zip",
    mimeType: "application/zip",
    buffer: songFile,
  });

  const summary = page.getByTestId("import-song-summary");
  await expect(summary).toContainText("Every file in this song file matches its fingerprint.");
  await expect(summary).toContainText("recorded as supplied by you, Sam Rivera");
  await expect(summary).toContainText("Jo Okafor: 50% composition");
  await expect(summary).toContainText("Lyrics: Fully manually composed");
  await expect(summary).toContainText("Music: AI-assisted");
  await expect(summary).toContainText("Made with Suno");
  await page.getByRole("button", { name: "Add this song" }).click();

  await expect(page.getByRole("heading", { name: "Paper Lanterns" })).toBeVisible();
  await expect(page.locator('.stamp[data-aspect="lyrics"]').first()).toHaveAttribute("data-fill", "solid");
  await expect(page.locator('.stamp[data-aspect="music"]').first()).toHaveAttribute("data-fill", "half");
  await page.goto(trackerUrl(testInfo) + "#/");
  await expect(page.getByTestId("song-card")).toHaveCount(before + 1);

  // A backup is not a song file, and says so.
  await page.getByTestId("import-song-input").setInputFiles({
    name: "not-a-song.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("not a zip"),
  });
  await expect(page.getByTestId("import-song-problems")).toContainText(
    "isn't a zip file the tracker can read",
  );
  expect(outside).toEqual([]);
});
