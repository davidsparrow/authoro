// SPDX-License-Identifier: Apache-2.0
// The website's two typefaces, inlined into the single file by the build: a
// Latin subset of Newsreader for headings, and Lato for everything else. The
// Lato files are the website's own, whole: see apps/site/src/fonts/lato/OFL.txt.
import newsreader500 from "@fontsource/newsreader/files/newsreader-latin-500-normal.woff2";
import lato400 from "../../../site/src/fonts/lato/lato-normal.woff2";
import lato600 from "../../../site/src/fonts/lato/lato-semibold.woff2";

const FACES: [string, string, string][] = [
  ["Newsreader", newsreader500, "500"],
  ["Lato", lato400, "400"],
  ["Lato", lato600, "600"],
];

export function loadFonts(): void {
  if (typeof FontFace === "undefined") return;
  for (const [family, url, weight] of FACES) {
    const face = new FontFace(family, `url(${url}) format("woff2")`, { weight, display: "swap" });
    document.fonts.add(face);
    face.load().catch(() => undefined);
  }
}
