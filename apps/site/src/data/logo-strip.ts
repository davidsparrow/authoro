// SPDX-License-Identifier: Apache-2.0
// The logos that drift along the bottom of the splash. Each file in
// public/logos/ is the company's own logo turned into one off-white shape on
// transparency, at twice the size given here. The logos are their owners'
// trademarks, not covered by this repository's licence (see TRADEMARKS.md),
// and none of these companies is affiliated with Authoro.

export interface StripLogo {
  /** The file is /logos/<id>.webp. */
  id: string;
  /** The company or product, as its alt text. */
  name: string;
  /** Display size in CSS pixels. */
  width: number;
  height: number;
}

export const STRIP_LOGOS: StripLogo[] = [
  { id: "ascap", name: "ASCAP", width: 97, height: 35 },
  { id: "groover", name: "Groover", width: 146, height: 23 },
  { id: "safe-creative", name: "Safe Creative", width: 100, height: 37 },
  { id: "distrokid", name: "DistroKid", width: 162, height: 21 },
  { id: "art-rights", name: "Art Rights", width: 69, height: 44 },
  { id: "the-mlc", name: "The MLC", width: 85, height: 32 },
  { id: "spotify", name: "Spotify", width: 106, height: 32 },
  { id: "flowsta", name: "Flowsta", width: 104, height: 33 },
  { id: "tunecore", name: "TuneCore", width: 140, height: 24 },
  { id: "atteste", name: "Attesté", width: 112, height: 30 },
  { id: "bmi", name: "BMI", width: 44, height: 40 },
  { id: "youtube", name: "YouTube", width: 123, height: 28 },
  { id: "legality", name: "Legality", width: 124, height: 27 },
  { id: "unitedmasters", name: "UnitedMasters", width: 108, height: 29 },
  { id: "li-ma", name: "LI-MA", width: 84, height: 40 },
  { id: "believe", name: "Believe", width: 123, height: 28 },
  { id: "artwork-archive", name: "Artwork Archive", width: 139, height: 25 },
  { id: "suno", name: "Suno", width: 112, height: 27 },
  { id: "authorship-registry", name: "Authorship Registry", width: 115, height: 33 },
  { id: "global-songwriters", name: "Global Songwriters Connection", width: 108, height: 39 },
  { id: "tagsmart", name: "Tagsmart", width: 164, height: 21 },
  { id: "yuify", name: "Wacom Yuify", width: 149, height: 23 },
  { id: "artattest", name: "ArtAttest by LutinX", width: 234, height: 21 },
  { id: "goclip", name: "CLIP", width: 57, height: 36 },
];
