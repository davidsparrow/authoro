// SPDX-License-Identifier: Apache-2.0
import { defineConfig, devices } from "@playwright/test";

const PORT = 4317;
const browsers = [
  ["chromium", devices["Desktop Chrome"]],
  ["firefox", devices["Desktop Firefox"]],
  ["webkit", devices["Desktop Safari"]],
] as const;

/**
 * Every test runs in three engines, against the downloaded file (file://) and
 * the hosted copy (http). Browser behaviour for downloaded files is the least
 * certain part of the tracker, so these runs decide what the site promises.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: { acceptDownloads: true, trace: "retain-on-failure" },
  webServer: {
    command: `node e2e/serve.mjs`,
    url: `http://127.0.0.1:${PORT}/authoro-works-tracker.html`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT) },
  },
  projects: browsers.flatMap(([name, device]) =>
    (["file", "http"] as const).map((target) => ({
      name: `${name}-${target}`,
      use: { ...device },
      metadata: { target, port: PORT },
    })),
  ),
});
