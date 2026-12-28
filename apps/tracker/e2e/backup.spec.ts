// SPDX-License-Identifier: Apache-2.0
// A backup goes where the person chooses: a Save dialog where the browser has
// one, the share sheet (Save to Files) on an iPhone or iPad, and the browser's
// own download folder elsewhere. Closing the dialog or the sheet doesn't count
// as a backup.
import { expect, test } from "@playwright/test";
import { LAST_BACKUP, openTracker, setUp } from "./helpers";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";

test("where the browser has a Save dialog, the person picks the folder", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName !== "chromium", "Only Chromium has a Save dialog a page can open");
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await page.locator("a.brand-app").click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your data" }).click();
  await expect(page.getByTestId("where-backups-go")).toContainText("You choose the folder each time");

  // Closing the dialog makes no backup.
  await page.evaluate(() => ((window as unknown as { __cancelSave: boolean }).__cancelSave = true));
  await page.getByRole("banner").getByRole("button", { name: "Backup Now" }).click();
  await expect(page.getByRole("banner").getByRole("button", { name: "Backup Now" })).toBeEnabled();
  await expect(page.getByTestId("backup-status")).toHaveText("No backup yet");

  await page.evaluate(() => ((window as unknown as { __cancelSave: boolean }).__cancelSave = false));
  const download = page.waitForEvent("download");
  await page.getByRole("banner").getByRole("button", { name: "Backup Now" }).click();
  expect((await download).suggestedFilename()).toMatch(/^authoro-backup-\d{4}-\d{2}-\d{2}\.zip$/);
  const options = await page.evaluate(() => (window as unknown as { __saveOptions: unknown }).__saveOptions);
  expect(options).toMatchObject({
    id: "authoro-backups",
    suggestedName: expect.stringMatching(/^authoro-backup-/),
    types: [{ accept: { "application/zip": [".zip"] } }],
  });
  await expect(page.getByTestId("backup-status")).toHaveText(LAST_BACKUP);
  expect(outside).toEqual([]);
});

test("on an iPhone, the backup opens the share sheet, for Save to Files", async ({
  browser,
  browserName,
}, testInfo) => {
  const { target } = testInfo.project.metadata as { target: "file" | "http" };
  test.skip(browserName !== "webkit" || target !== "http", "An iPhone runs WebKit, from the web");
  const context = await browser.newContext({ userAgent: IPHONE });
  // Stands in for the share sheet: keeps what it was given, and is closed
  // without saving while window.__cancelShare is set.
  await context.addInitScript(() => {
    const page = window as unknown as { __shared: { name: string; size: number }[]; __cancelShare: boolean };
    page.__shared = [];
    navigator.canShare = () => true;
    navigator.share = async (data?: ShareData) => {
      if (page.__cancelShare) throw new DOMException("The person closed the sheet", "AbortError");
      for (const file of data?.files ?? []) page.__shared.push({ name: file.name, size: file.size });
    };
  });
  const page = await context.newPage();
  const outside = await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await page.locator("a.brand-app").click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your data" }).click();
  await expect(page.getByTestId("where-backups-go")).toContainText("Save to Files");

  await page.getByRole("banner").getByRole("button", { name: "Backup Now" }).click();
  const dialog = page.getByRole("dialog", { name: "Your backup is ready" });
  await expect(dialog.getByTestId("backup-ready")).toContainText(/authoro-backup-\d{4}-\d{2}-\d{2}\.zip/);

  // Closing the share sheet leaves the backup ready to save, and uncounted.
  await page.evaluate(() => ((window as unknown as { __cancelShare: boolean }).__cancelShare = true));
  await dialog.getByRole("button", { name: "Save it…" }).click();
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId("backup-status")).toHaveText("No backup yet");

  await page.evaluate(() => ((window as unknown as { __cancelShare: boolean }).__cancelShare = false));
  await dialog.getByRole("button", { name: "Save it…" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("backup-status")).toHaveText(LAST_BACKUP);
  const shared = await page.evaluate(
    () => (window as unknown as { __shared: { name: string; size: number }[] }).__shared,
  );
  expect(shared).toHaveLength(1);
  expect(shared[0]!.name).toMatch(/^authoro-backup-\d{4}-\d{2}-\d{2}\.zip$/);
  expect(shared[0]!.size).toBeGreaterThan(0);
  expect(outside).toEqual([]);
  await context.close();
});

test("elsewhere, the page says where the browser puts it", async ({ page, browserName }, testInfo) => {
  test.skip(browserName === "chromium", "Chromium has a Save dialog");
  await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await page.locator("a.brand-app").click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your data" }).click();
  await expect(page.getByTestId("where-backups-go")).toContainText(
    browserName === "firefox" ? "Always ask you where to save files" : "File download location",
  );
});
