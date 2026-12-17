// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { appleTouch, backupRoute } from "../src/ui/save-backup";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15";

describe("appleTouch", () => {
  it("finds an iPhone, and an iPad that says it's a Mac but has a touch screen", () => {
    expect(appleTouch(IPHONE, 5)).toBe(true);
    expect(appleTouch(MAC, 5)).toBe(true);
  });

  it("leaves a Mac alone", () => {
    expect(appleTouch(MAC, 0)).toBe(false);
  });
});

describe("backupRoute", () => {
  it("asks where to save wherever the browser has a Save dialog", () => {
    expect(backupRoute({ picker: true, share: true, appleTouch: false })).toBe("picker");
  });

  it("opens the share sheet on an iPhone or iPad, for Save to Files", () => {
    expect(backupRoute({ picker: false, share: true, appleTouch: true })).toBe("share");
  });

  it("downloads on a Mac in Safari, in Firefox, and where nothing else works", () => {
    expect(backupRoute({ picker: false, share: true, appleTouch: false })).toBe("download");
    expect(backupRoute({ picker: false, share: false, appleTouch: false })).toBe("download");
    expect(backupRoute({ picker: false, share: false, appleTouch: true })).toBe("download");
  });
});
