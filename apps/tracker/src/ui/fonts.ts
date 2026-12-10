// SPDX-License-Identifier: Apache-2.0
// Latin subsets of Newsreader and Geist, inlined into the single file by the build.
import geist400 from "@fontsource/geist-sans/files/geist-sans-latin-400-normal.woff2";
import geist600 from "@fontsource/geist-sans/files/geist-sans-latin-600-normal.woff2";
import newsreader500 from "@fontsource/newsreader/files/newsreader-latin-500-normal.woff2";

const FACES: [string, string, string][] = [
  ["Newsreader", newsreader500, "500"],
  ["Geist", geist400, "400"],
  ["Geist", geist600, "600"],
];

export function loadFonts(): void {
  if (typeof FontFace === "undefined") return;
  for (const [family, url, weight] of FACES) {
    const face = new FontFace(family, `url(${url}) format("woff2")`, { weight, display: "swap" });
    document.fonts.add(face);
    face.load().catch(() => undefined);
  }
}
