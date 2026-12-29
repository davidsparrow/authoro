// SPDX-License-Identifier: Apache-2.0
// The interview's progress is a strip of coffee drawings: planted on the first
// question, sipped on the last, lit in order in between.
import { expect, test, type Page } from "@playwright/test";
import { choose, next, openTracker, question, setUp } from "./helpers";

async function current(page: Page): Promise<string> {
  const now = page.getByTestId("coffee").locator("li.now");
  await expect(now).toHaveCount(1);
  return (await now.getAttribute("data-phase")) ?? "";
}

test("the coffee strip lights up from planting to the first sip", async ({ page }, testInfo) => {
  await openTracker(page, testInfo);
  await page.getByTestId("start-fresh").click();
  const strip = page.getByTestId("coffee");
  // Set-up shows the strip with nothing lit yet.
  await expect(strip.locator("li")).toHaveCount(8);
  await expect(strip.locator("li.now, li.done")).toHaveCount(0);
  await page.goBack();

  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await question(page, "What was your part in this song?");

  await expect(strip.locator("li")).toHaveCount(8);
  await expect(strip.locator("li.done")).toHaveCount(0);
  const seen = [await current(page)];

  const answers: (() => Promise<void>)[] = [
    () => choose(page, "lens", "songwriter"),
    () => page.locator('input[name="title"]').fill("Paper Lanterns"),
    () => choose(page, "wrote", "both"),
    () => choose(page, "withCowriters", "alone"),
    async () => {},
    () => choose(page, "publisherMode", "self"),
    () => choose(page, "samples", "no"),
    async () => {
      await choose(page, "level-lyrics", "none");
      await choose(page, "level-melody", "none");
    },
  ];
  for (const answer of answers) {
    await answer();
    await next(page);
    seen.push(await current(page));
  }

  await expect(page.getByRole("button", { name: "Save song" })).toBeVisible();
  const order = ["Plant", "Harvest", "Dry", "Ship", "Roast", "Grind", "Pour", "Sip"];
  expect(seen[0]).toBe("Plant");
  expect(seen.at(-1)).toBe("Sip");
  const positions = seen.map((phase) => order.indexOf(phase));
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
  await expect(strip.locator("li.done")).toHaveCount(7);
});
