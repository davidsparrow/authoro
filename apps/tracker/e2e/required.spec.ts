// SPDX-License-Identifier: Apache-2.0
// Required fields say so: an amber outline and a "Required" tag until they're
// filled in, then both calm down. Optional fields carry neither.
import { expect, test } from "@playwright/test";
import { next, openTracker } from "./helpers";

test("required fields stand out until they're filled in", async ({ page }, testInfo) => {
  await openTracker(page, testInfo);
  await page.getByTestId("start-fresh").click();

  const name = page.locator("label.field", { has: page.locator('input[name="displayName"]') });
  await expect(name).toHaveClass(/required is-empty/);
  await expect(name.locator(".req")).toHaveText("Required");
  await expect(page.locator('input[name="displayName"]')).toHaveAttribute("required", "");
  const mode = page.locator("fieldset", { has: page.locator('input[name="mode"]') });
  await expect(mode).toHaveClass(/required is-empty/);

  await page.locator('input[name="displayName"]').fill("Sam Rivera");
  await expect(name).toHaveClass(/required is-filled/);
  await page.locator('input[name="mode"][value="self"]').check();
  await expect(mode).toHaveClass(/required is-filled/);
  await page.locator('input[name="lens"][value="songwriter"]').check();
  await page.getByRole("button", { name: "Continue to your first song" }).click();

  await page.locator('input[name="lens"][value="songwriter"]').check();
  await next(page);
  const title = page.locator("label.field", { has: page.locator('input[name="title"]') });
  const artist = page.locator("label.field", { has: page.locator('input[name="artist"]') });
  await expect(title).toHaveClass(/required is-empty/);
  await expect(artist).not.toHaveClass(/required/);
  await expect(artist.locator(".req")).toHaveCount(0);
  await page.locator('input[name="title"]').fill("Paper Lanterns");
  await expect(title).toHaveClass(/required is-filled/);
});
