// SPDX-License-Identifier: Apache-2.0
// Facts the pages share, so a link or a name changes in one place.

export const SITE_URL = "https://authoro.net";
export const REPO_URL = "https://github.com/davidsparrow/authoro";
export const TRACKER_SOURCE_URL = `${REPO_URL}/tree/main/apps/tracker`;
export const RELEASES_URL = `${REPO_URL}/releases`;
/** GitHub serves the newest release's file at this address, so the button never goes stale. */
export const TRACKER_DOWNLOAD_URL = `${REPO_URL}/releases/latest/download/authoro-song-tracker.html`;
export const TRACKER_APP_PATH = "/app/";
export const CONTACT_EMAIL = "hello@authoro.net";
export const SECURITY_URL = `${REPO_URL}/security/advisories/new`;

/** The splash's typing line, one entry per line. */
export const TYPING_LINES = [
  "The master record of everything you make.",
  "Every song. Every version.",
  "Every licence, registration and statement from the companies you work with.",
];

/**
 * Who runs the site, and what the Terms and Privacy drafts still leave open.
 * A value in square brackets is not decided yet: the pages show it in a
 * highlight so nobody mistakes a draft for the finished text.
 */
export const LEGAL = {
  name: "IndieEra",
  jurisdiction: "[Country or state whose law applies]",
  draftDate: "10 December 2026",
};
