// SPDX-License-Identifier: Apache-2.0
//
// The web version at authoro.net/app/ is the released Works Tracker file with a
// few lines added to its head: a web app manifest and icons, so Safari can add
// it to a Home Screen or Dock as an app with its own name and icon. There it
// keeps its records apart from Safari's. The policy gains only what those lines
// need: images and the manifest from the same address. The downloaded file is
// left as it is, since it has no manifest or icons beside it.

import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** The files in apps/tracker/hosted that the web version serves beside its page. */
export const HOSTED_FILES = ["manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];

const HEAD = [
  '<link rel="manifest" href="manifest.webmanifest" />',
  '<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png" />',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png" />',
  '<meta name="apple-mobile-web-app-title" content="Works Tracker" />',
];

function replaceOnce(text, find, replacement, what) {
  const count = text.split(find).length - 1;
  if (count !== 1) throw new Error(`host-tracker: expected one ${what}, found ${count}`);
  return text.replace(find, () => replacement);
}

/**
 * The released tracker page, ready to serve as the web version. Only the part
 * before the first script changes: the inlined script has titles of its own,
 * for the pages it writes.
 */
export function hostTracker(html) {
  const scriptAt = html.indexOf("<script");
  const head = scriptAt === -1 ? html : html.slice(0, scriptAt);
  const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]*)" \/>/.exec(head);
  if (!policy) throw new Error("host-tracker: the tracker has no Content-Security-Policy");
  const widened = `${replaceOnce(policy[1], "img-src data: blob:", "img-src 'self' data: blob:", "img-src")}; manifest-src 'self'`;
  const withPolicy = replaceOnce(head, policy[1], widened, "policy");
  const withHead = replaceOnce(withPolicy, "</title>", `</title>\n    ${HEAD.join("\n    ")}`, "</title>");
  return withHead + html.slice(head.length);
}

/** Copies the manifest and icons into the folder that serves the web version. */
export function copyHostedFiles(from, to) {
  mkdirSync(to, { recursive: true });
  const present = new Set(readdirSync(from));
  for (const name of HOSTED_FILES) {
    if (!present.has(name)) throw new Error(`host-tracker: ${name} is missing from ${from}`);
    copyFileSync(join(from, name), join(to, name));
  }
}
