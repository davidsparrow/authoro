// SPDX-License-Identifier: Apache-2.0
import { personName } from "../db/store";
import { CAPACITY_LABELS } from "../model/lenses";
import type { Song, VersionKind } from "../model/schema";
import { useStore } from "./app-state";

export const VERSION_LABELS: Record<VersionKind, string> = {
  first: "First version",
  demo: "Demo",
  remix: "Remix",
  "radio-edit": "Radio edit",
  live: "Live",
  translation: "Translation",
  other: "Other version",
};

/** "Prepared by X for Y. Author supplied; not confirmed by Y." */
export function PreparedBy({ song }: { song: Song }) {
  const { store } = useStore();
  if (!song.representation) return null;
  const by = personName(store.person(song.representation.preparedById));
  const forName = personName(store.person(song.representation.clientId));
  const capacity = CAPACITY_LABELS[song.representation.capacity];
  const company = song.representation.company ? `, ${song.representation.company}` : "";
  return (
    <p class="prepared notice warn small" data-testid="prepared-by">
      Prepared by {by} ({capacity}
      {company}) for {forName}. Author supplied; not confirmed by {forName}.
    </p>
  );
}
