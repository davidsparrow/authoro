// SPDX-License-Identifier: Apache-2.0
// The header: Authoro's name leads to the website and the tracker's to the
// songs, the menu has the website's pages, and the badge on Backup Now is
// orange until everything is in a backup.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { LAST_BACKUP, openTracker, setUp } from "./helpers";

const { version } = JSON.parse(readFileSync(resolve(import.meta.dirname, "../package.json"), "utf8")) as {
  version: string;
};

test("the names and the menu lead where they say", async ({ page }, testInfo) => {
  const { target } = testInfo.project.metadata as { target: "file" | "http" };
  const outside = await openTracker(page, testInfo);
  const header = page.getByRole("banner");
  const home = header.getByRole("link", { name: "Authoro, home" });
  await expect(home).toHaveAttribute("href", "https://authoro.net/");
  // From a downloaded file the website opens beside the tracker, not in its place.
  if (target === "file") await expect(home).toHaveAttribute("target", "_blank");
  else await expect(home).not.toHaveAttribute("target");
  await expect(header.locator(".brand")).toHaveText(`Authoro• Works Tracker v${version}`);

  await header.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("navigation", { name: "Authoro" });
  await expect(menu.getByRole("link")).toHaveText([
    "Works Tracker",
    "Resources",
    "Paperwork",
    "Blog",
    "Authoro-Cloud",
    "Contact",
    "GitHub",
  ]);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  expect(outside).toEqual([]);
});

test("on a phone, the menu has the tracker's own pages and nothing spills", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const names = (await page.locator(".brand-app").boundingBox())!;
  const backup = (await page.locator(".backup > button").boundingBox())!;
  expect(names.x + names.width).toBeLessThanOrEqual(backup.x);
  expect(backup.height).toBeLessThan(40);
  await page.getByRole("banner").getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("navigation", { name: "Authoro" });
  await menu.getByRole("link", { name: "Your data" }).click();
  await expect(menu).toBeHidden();
  await expect(page.getByRole("heading", { name: "Where your data lives" })).toBeVisible();
});

test("the backup badge turns green, and orange again once something changes", async ({ page }, testInfo) => {
  await openTracker(page, testInfo);
  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  const badge = page.locator(".backup-badge");
  const note = page.getByTestId("backup-status");
  await expect(badge).toHaveAttribute("data-state", "none");
  await expect(note).toBeHidden();

  const button = page.getByRole("banner").getByRole("button", { name: "Backup Now" });
  await button.hover();
  await expect(note).toBeVisible();
  await expect(note).toHaveText("No backup yet");

  const download = page.waitForEvent("download");
  await button.click();
  await download;
  await expect(badge).toHaveAttribute("data-state", "current");
  await expect(note).toHaveText(LAST_BACKUP);

  await page.locator("a.brand-app").click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "People" }).click();
  await page.getByRole("textbox").first().fill("Jo Okafor");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(badge).toHaveAttribute("data-state", "changed");
  await expect(note).toContainText("Changes since then aren't in it.");
});
