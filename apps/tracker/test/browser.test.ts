// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { browserFamily, safariApp } from "../src/ui/browser";

const AGENTS = {
  chrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  firefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
  safari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  iphoneFirefox:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15",
  // A Home Screen app leaves out "Version/" and "Safari/".
  iphoneHomeScreen:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
};

describe("browserFamily", () => {
  it("names Safari only for Safari itself", () => {
    expect(browserFamily(AGENTS.safari)).toBe("safari");
    expect(browserFamily(AGENTS.iphoneSafari)).toBe("safari");
  });

  it("keeps Chrome, Edge and Chrome on iPhone with Chromium's wording", () => {
    expect(browserFamily(AGENTS.chrome)).toBe("chromium");
    expect(browserFamily(AGENTS.edge)).toBe("chromium");
    expect(browserFamily(AGENTS.iphoneChrome)).toBe("chromium");
  });

  it("recognises Firefox on the desktop and on iPhone", () => {
    expect(browserFamily(AGENTS.firefox)).toBe("firefox");
    expect(browserFamily(AGENTS.iphoneFirefox)).toBe("firefox");
  });

  it("falls back to Chromium's wording for anything unknown", () => {
    expect(browserFamily("")).toBe("chromium");
  });
});

describe("safariApp", () => {
  const tab = { ios: false, window: false };

  it("finds a Home Screen app, which leaves Safari out of its user agent", () => {
    expect(safariApp(AGENTS.iphoneHomeScreen, { ios: true, window: true })).toBe("home-screen");
  });

  it("finds an app added to the Dock on a Mac", () => {
    expect(safariApp(AGENTS.safari, { ios: false, window: true })).toBe("dock");
  });

  it("is null in a Safari tab", () => {
    expect(safariApp(AGENTS.safari, tab)).toBeNull();
    expect(safariApp(AGENTS.iphoneSafari, tab)).toBeNull();
  });

  it("is null for other browsers' installed apps, which share the browser's records", () => {
    expect(safariApp(AGENTS.chrome, { ios: false, window: true })).toBeNull();
    expect(safariApp(AGENTS.edge, { ios: false, window: true })).toBeNull();
    expect(safariApp(AGENTS.firefox, { ios: false, window: true })).toBeNull();
  });
});
