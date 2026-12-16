// SPDX-License-Identifier: Apache-2.0
import type { VersionKind } from "./schema";

/** What each kind of version is called on screen and in a kit. */
export const VERSION_LABELS: Record<VersionKind, string> = {
  first: "First version",
  demo: "Demo",
  remix: "Remix",
  "radio-edit": "Radio edit",
  live: "Live",
  translation: "Translation",
  other: "Other version",
};
