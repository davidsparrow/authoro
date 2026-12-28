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

/** The splash heading, and the line under it. */
export const SPLASH_TITLE = "The master record of everything you make.";
export const SPLASH_SUBTITLE = "The home for all your Art Provenance.";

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
