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
