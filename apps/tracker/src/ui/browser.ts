// SPDX-License-Identifier: Apache-2.0

/**
 * Which family of browser this is, so the storage note can name the setting
 * that deletes the tracker's data there. Every browser on iOS uses WebKit, but
 * Chrome and Firefox there keep their own names for the setting, so they
 * follow their family.
 */
export function browserFamily(userAgent: string): "safari" | "firefox" | "chromium" {
  if (/Firefox|FxiOS/.test(userAgent)) return "firefox";
  if (/Safari/.test(userAgent) && !/Chrome|Chromium|CriOS|Edg|OPR/.test(userAgent)) return "safari";
  return "chromium";
}

/** Whether the page runs in its own window, as an installed app, rather than in a browser tab. */
export function runsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia?.("(display-mode: standalone)").matches === true;
}

/**
 * For links to the website. From a downloaded file or an installed app it opens
 * beside the tracker: going there in its place would leave no way back.
 */
export function besideTracker(): { target?: "_blank"; rel?: "noopener" } {
  return window.location.protocol === "file:" || runsStandalone()
    ? { target: "_blank", rel: "noopener" }
    : {};
}

/**
 * Where an app added from Safari runs: "home-screen" on an iPhone or iPad,
 * "dock" on a Mac, or null in a browser tab or another browser's app. An app
 * added from Safari keeps its own records, apart from Safari's. Home Screen
 * apps leave "Safari" out of their user agent, so this looks for Apple's WebKit
 * without another browser's name. Only iOS sets navigator.standalone.
 */
export function safariApp(
  userAgent: string,
  standalone: { ios: boolean; window: boolean },
): "home-screen" | "dock" | null {
  if (!/AppleWebKit/.test(userAgent) || /Chrome|Chromium|CriOS|FxiOS|Firefox|Edg|OPR/.test(userAgent))
    return null;
  if (standalone.ios) return "home-screen";
  if (standalone.window && /Macintosh/.test(userAgent)) return "dock";
  return null;
}

/** safariApp for this page. */
export function thisSafariApp(): "home-screen" | "dock" | null {
  if (typeof window === "undefined") return null;
  return safariApp(navigator.userAgent, {
    ios: (navigator as Navigator & { standalone?: boolean }).standalone === true,
    window: runsStandalone(),
  });
}
