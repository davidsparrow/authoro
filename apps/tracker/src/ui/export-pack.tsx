// SPDX-License-Identifier: Apache-2.0
/**
 * The export pack for one song: a zip to send to collaborators.
 *
 *   split-sheet.html   the printable split sheet
 *   stamps.svg         the stamp sheet, with the seal and "Prepared with Authoro"
 *   authoro-draft.json fingerprints and author-supplied statements (see cloud-draft.ts)
 *   files/             the song's materials and documents
 *   README.txt
 */

import { render } from "preact";
import { strToU8, zipSync, type Zippable } from "fflate";
import { buildCloudDraft } from "../cloud-draft";
import { personName, type TrackerStore } from "../db/store";
import { stampAspects, stampView } from "../model/aspects";
import { safeFileName } from "../model/backup";
import type { Song } from "../model/schema";
import { stampSheetSvg, escapeXml } from "../stamps/render";
import { StoreContext } from "./app-state";
import { downloadBytes, formatDate } from "./download";
import { SplitSheetDocument } from "./SplitSheet";
import { VERSION_LABELS } from "./shared";
import css from "./styles.css?inline";

/** "Paper Lanterns" → "paper-lanterns": the same download name in every browser. */
export function slug(title: string): string {
  return (
    safeFileName(title)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "song"
  );
}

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

export async function exportPack(store: TrackerStore, song: Song): Promise<void> {
  const date = new Date().toISOString();
  const preparedBy = store.data.profile?.displayName ?? "Unknown";
  const contributors = store.contributorsOf(song.id);
  const attributes = store.attributesOf(song.id);
  const documents = store.documentsOf(song.id);
  const draft = buildCloudDraft({
    song,
    preparedBy,
    people: new Map(store.data.people.map((person) => [person.id, person])),
    contributors,
    attributes,
    documents,
    media: new Map(store.data.media.map((media) => [media.id, media])),
  });
  const stamps = stampAspects(song).map((aspect) => stampView(song, aspect, contributors));
  const zippable: Zippable = {
    "split-sheet.html": strToU8(splitSheetHtml(store, song, date)),
    "stamps.svg": strToU8(
      stampSheetSvg({
        title: song.title,
        subtitle: [song.artist, VERSION_LABELS[song.versionKind], formatDate(date)]
          .filter(Boolean)
          .join(" · "),
        preparedBy,
        date: formatDate(date),
        stamps,
      }),
    ),
    "authoro-draft.json": strToU8(JSON.stringify(draft, null, 2)),
    "README.txt": strToU8(
      [
        `"${song.title}": export pack`,
        `Prepared with Authoro Song Tracker by ${preparedBy} on ${formatDate(date)}.`,
        song.representation
          ? `Prepared for ${personName(store.person(song.representation.clientId))}; not confirmed by them.`
          : "",
        "",
        "  split-sheet.html    open in a browser to read or print",
        "  stamps.svg          the declarations for each aspect of the song",
        "  authoro-draft.json  SHA-256 fingerprints and the statements above, for registering later",
        "  files/              the files attached to this song",
        "",
        "Everything here is author supplied. Not a registration, not a contract, not legal advice.",
        "",
      ].join("\n"),
    ),
  };
  const used = new Set<string>();
  for (const mediaId of [...attributes.map((a) => a.mediaId), ...documents.map((d) => d.mediaId)]) {
    const media = store.media(mediaId);
    if (!media) continue;
    const blob = await store.blob(media.id);
    if (!blob) continue;
    let name = `files/${safeFileName(media.name)}`;
    if (used.has(name)) name = `files/${media.id}-${safeFileName(media.name)}`;
    used.add(name);
    zippable[name] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  downloadBytes(zipSync(zippable), `${slug(song.title)}-pack.zip`, "application/zip");
}
