// SPDX-License-Identifier: Apache-2.0
// Facts the pages share, so a link or a name changes in one place.

export const SITE_URL = "https://authoro.net";
export const REPO_URL = "https://github.com/davidsparrow/authoro";
export const TRACKER_SOURCE_URL = `${REPO_URL}/tree/main/apps/tracker`;
export const RELEASES_URL = `${REPO_URL}/releases`;
/** GitHub serves the newest release's file at this address, so the button never goes stale. */
export const TRACKER_DOWNLOAD_URL = `${REPO_URL}/releases/latest/download/authoro-works-tracker.html`;
export const TRACKER_APP_PATH = "/app/";
export const CONTACT_EMAIL = "hello@authoro.net";
export const SECURITY_URL = `${REPO_URL}/security/advisories/new`;

/** The splash heading, one entry per line. */
export const SPLASH_TITLE = ["The master record of everything you make.", "Every creation. Every version."];

/**
 * The splash's moving line. The prefix stays put; each ending types, waits and
 * erases in turn, the kinds of work first and then the paperwork around them,
 * and the list repeats. The first ending is what shows without JavaScript or
 * with reduced motion. "Record" and "show", not "prove": a record shows who
 * said what, it doesn't prove it.
 */
export const TAGLINE_PREFIX = "A place to ";
export const TAGLINE_ENDINGS = [
  "record your authorship.",
  "store your digital works.",
  "hold your art.",
  "keep your music.",
  "save your poems.",
  "shelve your books.",
  "organize your copyright assets.",
  "file your MLC registrations.",
  "admire your versions.",
  "find your licence agreements.",
  "show you're the GOAT.",
];

/** The moving line as one sentence, for screen readers. */
export const TAGLINE_SPOKEN = `${TAGLINE_PREFIX}${TAGLINE_ENDINGS.map((ending) => ending.replace(/\.$/, ""))
  .map((ending, index, all) => (index === all.length - 1 ? `and ${ending}` : ending))
  .join(", ")}.`;

/**
 * Who runs the site and which law applies, as the Terms and Privacy pages
 * state them. Both pages promise that the date at the top changes when they
 * do, so change `updated` with any edit to either page.
 */
export const LEGAL = {
  name: "IndieEra",
  jurisdiction: "the State of California, United States",
  updated: "16 December 2026",
};
