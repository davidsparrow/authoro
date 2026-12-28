// SPDX-License-Identifier: Apache-2.0
// Safari deletes a website's records when someone clears their history, and
// after 7 days of using Safari without opening it. An app added from Safari to
// a Home Screen or Dock keeps its own records, so the web version in a Safari
// tab says how to add it, and the app itself says what does delete its records.
import { expect, test, type Page } from "@playwright/test";
import { openTracker, setUp } from "./helpers";

async function songList(page: Page): Promise<void> {
  await page.locator("a.brand-app").click();
  await expect(page.getByRole("heading", { name: "Songs", exact: true })).toBeVisible();
}

test("in a Safari tab, the web version says how to keep records apart from Safari", async ({
  page,
  browserName,
}, testInfo) => {
  const { target } = testInfo.project.metadata as { target: "file" | "http" };
  const safariTab = browserName === "webkit" && target === "http";
  const outside = await openTracker(page, testInfo);
  await expect(page.getByTestId("add-from-safari")).toHaveCount(safariTab ? 1 : 0);
  await expect(page.getByTestId("seven-days")).toHaveCount(safariTab ? 1 : 0);
  await expect(page.getByTestId("welcome-note").getByRole("listitem")).toHaveCount(7);
  await expect(page.getByRole("link", { name: "Terms" })).toHaveAttribute(
    "href",
    "https://authoro.net/terms/",
  );

  await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
  await songList(page);
  const hint = page.getByTestId("safari-app-hint");
  await expect(hint).toHaveCount(safariTab ? 1 : 0);

  if (safariTab) {
    await hint.getByRole("link", { name: "How to add it" }).click();
    await expect(page.getByTestId("add-from-safari")).toContainText("Add to Home Screen");
    await expect(page.getByTestId("add-from-safari")).toContainText("Add to Dock");
    await songList(page);
    await hint.getByRole("button", { name: "Hide this note" }).click();
    await expect(hint).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Songs", exact: true })).toBeVisible();
    await expect(hint).toHaveCount(0);
  }
  expect(outside).toEqual([]);
});

const APPS = [
  {
    name: "Home Screen",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
    standalone: "ios",
    says: "Apple exempts Home Screen apps",
  },
  {
    name: "Dock",
    userAgent: undefined,
    standalone: "window",
    says: "clearing Safari's history doesn't delete them",
  },
] as const;

for (const app of APPS) {
  test(`an app added to the ${app.name} says what deletes its own records`, async ({
    browser,
    browserName,
  }, testInfo) => {
    const { target } = testInfo.project.metadata as { target: "file" | "http" };
    test.skip(
      browserName !== "webkit" || target !== "http",
      "An app added from Safari runs in WebKit, from the web",
    );
    const context = await browser.newContext(app.userAgent ? { userAgent: app.userAgent } : {});
    await context.addInitScript((standalone) => {
      if (standalone === "ios") Object.defineProperty(navigator, "standalone", { value: true });
      const matchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query: string) =>
        query === "(display-mode: standalone)"
          ? ({ ...matchMedia(query), matches: true, media: query } as MediaQueryList)
          : matchMedia(query);
    }, app.standalone);
    const page = await context.newPage();
    const outside = await openTracker(page, testInfo);

    await expect(page.getByTestId("add-from-safari")).toHaveCount(0);

    await setUp(page, { name: "Sam Rivera", mode: "self", lens: "songwriter" });
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Your data" }).click();
    await expect(page.getByTestId("storage-note")).toContainText("Your records stay in this app");
    await expect(page.getByTestId("what-deletes-it")).toContainText(app.says);
    await expect(page.getByTestId("add-from-safari")).toHaveCount(0);
    await songList(page);
    await expect(page.getByTestId("safari-app-hint")).toHaveCount(0);
    expect(outside).toEqual([]);
    await context.close();
  });
}
