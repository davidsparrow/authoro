// SPDX-License-Identifier: Apache-2.0
// The web version is the released file plus a manifest and icons; the
// downloaded file gets none of them.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HOSTED_FILES, hostTracker } from "../../../scripts/host-tracker.mjs";

const hosted = join(import.meta.dirname, "../hosted");
const RELEASED = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-abc='; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'" />
    <title>Authoro Works Tracker</title>
    <script type="module">const page = "<title>Kit</title>";</script>
  </head>
  <body></body>
</html>`;

function pngSize(file: string): string {
  const bytes = readFileSync(join(hosted, file));
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`;
}

describe("the hosted tracker", () => {
  const page = hostTracker(RELEASED);
  const policy = /content="([^"]*)"/.exec(page.split("Content-Security-Policy")[1] ?? "")?.[1] ?? "";

  it("links the manifest and icons", () => {
    expect(page).toContain('<link rel="manifest" href="manifest.webmanifest" />');
    expect(page).toContain('<link rel="apple-touch-icon" href="apple-touch-icon.png" />');
  });

  it("allows only images and the manifest from its own address, and still sends nothing", () => {
    expect(policy).toContain("img-src 'self' data: blob:");
    expect(policy).toContain("manifest-src 'self'");
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain("script-src 'sha256-abc='");
    expect(policy.match(/'self'/g)).toHaveLength(2);
  });

  it("leaves the script alone, titles and all", () => {
    expect(page).toContain('<script type="module">const page = "<title>Kit</title>";</script>');
    expect(page.match(/rel="manifest"/g)).toHaveLength(1);
  });

  it("refuses a page without the policy it expects", () => {
    expect(() => hostTracker("<title>x</title>")).toThrow(/Content-Security-Policy/);
  });

  it("serves a manifest whose icons exist at the sizes it names", () => {
    const manifest = JSON.parse(readFileSync(join(hosted, "manifest.webmanifest"), "utf8")) as {
      display: string;
      start_url: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("./");
    for (const icon of manifest.icons) {
      expect(HOSTED_FILES).toContain(icon.src);
      expect(pngSize(icon.src)).toBe(icon.sizes);
    }
    expect(pngSize("apple-touch-icon.png")).toBe("180x180");
  });
});
