// SPDX-License-Identifier: Apache-2.0
/**
 * Downloads the Authoro Kit for one song: everything about it and its
 * versions in one zip (see ../kit.ts). This file gathers the records from the
 * store, renders each version's split sheet, and zips the result.
 */

import { escapeXml } from "@authoro/splitmark";
import { render } from "preact";
import { zipSync, type Zippable } from "fflate";
import type { TrackerStore } from "../db/store";
import { buildKit, type KitOptions } from "../kit";
import type { Song } from "../model/schema";
import { StoreContext } from "./app-state";
import { downloadBytes } from "./download";
import { SplitSheetDocument } from "./SplitSheet";
import css from "./styles.css?inline";

function splitSheetHtml(store: TrackerStore, song: Song, date: string): string {
  const host = document.createElement("div");
  render(
    <StoreContext.Provider value={store}>
      <SplitSheetDocument song={song} date={date} />
    </StoreContext.Provider>,
    host,
  );
  const body = host.innerHTML;
  render(null, host);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>Split sheet: ${escapeXml(song.title)}</title>
<style>${css}
body{background:#fff;color:#111}main{max-width:900px}</style></head>
<body><main>${body}</main></body></html>`;
}

export async function downloadKit(store: TrackerStore, song: Song, options: KitOptions): Promise<void> {
  const generatedAt = new Date().toISOString();
  const versions = store.versionsOf(song.id);
  const ids = new Set(versions.map((version) => version.id));
  const kit = await buildKit({
    generatedAt,
    preparedBy: store.data.profile?.displayName ?? "Unknown",
    versions,
    people: new Map(store.data.people.map((person) => [person.id, person])),
    contributors: store.data.contributors.filter((record) => ids.has(record.songId)),
    attributes: store.data.attributes.filter((record) => ids.has(record.songId)),
    documents: store.data.documents.filter((record) => record.songId !== null && ids.has(record.songId)),
    media: new Map(store.data.media.map((media) => [media.id, media])),
    history: store.historyOf(song.id),
    options,
    fileBytes: async (mediaId) => {
      const blob = await store.blob(mediaId);
      return blob ? new Uint8Array(await blob.arrayBuffer()) : undefined;
    },
    splitSheetHtml: (version) => splitSheetHtml(store, version, generatedAt),
  });
  const zippable: Zippable = {};
  for (const [path, bytes] of Object.entries(kit.files)) {
    // Media is already compressed, and storing it as is keeps big kits fast.
    zippable[path] = path.includes("/files/") ? [bytes, { level: 0 }] : bytes;
  }
  downloadBytes(zipSync(zippable), kit.fileName, "application/zip");
}
