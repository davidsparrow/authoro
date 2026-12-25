// SPDX-License-Identifier: Apache-2.0
/**
 * The recording date a file carries inside it, for a person to confirm:
 *
 * - MP4, M4A and MOV: the creation time in the movie header (`moov` > `mvhd`),
 *   seconds since 1 January 1904, meant to be UTC (some devices write local
 *   time, so the day can be one out).
 * - Broadcast WAV: the OriginationDate in the `bext` chunk, ten characters,
 *   year, month and day, with any separator (EBU Tech 3285).
 *
 * It reads small slices with `Blob.slice`, never the whole file, so a long
 * recording costs a few kilobytes. It returns a calendar date and never
 * a guess: a zero, a date before 1980 or one in the future is ignored.
 * The tracker only offers the date; the person decides whether to note it.
 */

export interface FileDate {
  /** A calendar date, `YYYY-MM-DD`. */
  date: string;
  /** Where in the file it was found. */
  from: "movie-header" | "broadcast-wave";
}

/** Seconds between 1904-01-01 and 1970-01-01. */
const MAC_EPOCH_OFFSET = 2_082_844_800;
const EARLIEST = Date.UTC(1980, 0, 1);
/** Boxes or chunks looked at, per level, before giving up. */
const MAX_STEPS = 256;
const DAY = 86_400_000;

async function read(blob: Blob, start: number, length: number): Promise<DataView> {
  const end = Math.min(blob.size, start + length);
  if (start < 0 || start >= end) return new DataView(new ArrayBuffer(0));
  return new DataView(await blob.slice(start, end).arrayBuffer());
}

function fourCC(view: DataView, at: number): string {
  if (view.byteLength < at + 4) return "";
  return String.fromCharCode(
    view.getUint8(at),
    view.getUint8(at + 1),
    view.getUint8(at + 2),
    view.getUint8(at + 3),
  );
}

function calendarDate(ms: number, now: number): string | null {
  if (!Number.isFinite(ms) || ms < EARLIEST || ms > now + DAY) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

interface Box {
  type: string;
  /** Where the box's contents start. */
  body: number;
  /** Where the next box starts. */
  end: number;
}

/** The boxes between `start` and `limit`, read one header at a time. */
async function* boxes(blob: Blob, start: number, limit: number): AsyncGenerator<Box> {
  let at = start;
  for (let step = 0; step < MAX_STEPS && at + 8 <= limit; step += 1) {
    const head = await read(blob, at, 16);
    if (head.byteLength < 8) return;
    const size32 = head.getUint32(0);
    const type = fourCC(head, 4);
    let header = 8;
    let size = size32;
    if (size32 === 1) {
      if (head.byteLength < 16) return;
      size = head.getUint32(8) * 2 ** 32 + head.getUint32(12);
      header = 16;
    } else if (size32 === 0) {
      size = limit - at;
    }
    if (size < header || !/^[\x20-\x7e©]{4}$/.test(type)) return;
    const end = at + size;
    yield { type, body: at + header, end: Math.min(end, limit) };
    if (end > limit) return;
    at = end;
  }
}

async function movieHeaderDate(blob: Blob, now: number): Promise<string | null> {
  for await (const box of boxes(blob, 0, blob.size)) {
    if (box.type !== "moov") continue;
    for await (const child of boxes(blob, box.body, box.end)) {
      if (child.type !== "mvhd") continue;
      const view = await read(blob, child.body, 12);
      if (view.byteLength < 8) return null;
      const version = view.getUint8(0);
      let seconds: number;
      if (version === 1) {
        if (view.byteLength < 12) return null;
        seconds = view.getUint32(4) * 2 ** 32 + view.getUint32(8);
      } else {
        seconds = view.getUint32(4);
      }
      if (seconds === 0) return null;
      return calendarDate((seconds - MAC_EPOCH_OFFSET) * 1000, now);
    }
    return null;
  }
  return null;
}

/** OriginationDate sits after Description (256), Originator (32) and OriginatorReference (32). */
const BEXT_DATE_OFFSET = 320;

async function broadcastWaveDate(blob: Blob, now: number): Promise<string | null> {
  const head = await read(blob, 0, 12);
  const riff = fourCC(head, 0);
  if (!["RIFF", "RF64", "BW64"].includes(riff) || fourCC(head, 8) !== "WAVE") return null;
  let at = 12;
  for (let step = 0; step < MAX_STEPS && at + 8 <= blob.size; step += 1) {
    const chunk = await read(blob, at, 8);
    if (chunk.byteLength < 8) return null;
    const id = fourCC(chunk, 0);
    const size = chunk.getUint32(4, true);
    if (id === "bext") {
      if (size < BEXT_DATE_OFFSET + 10) return null;
      const view = await read(blob, at + 8 + BEXT_DATE_OFFSET, 10);
      const text = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
      const match = /^(\d{4})\D(\d{2})\D(\d{2})$/.exec(text);
      if (!match) return null;
      const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
      const ms = Date.UTC(year, month - 1, day);
      const date = new Date(ms);
      // Reject 2023-02-30 and the like, which Date would roll over.
      if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
      return calendarDate(ms, now);
    }
    // An RF64 data chunk's real size lives elsewhere; nothing after it is worth the trouble.
    if (size === 0xffffffff) return null;
    at += 8 + size + (size % 2);
  }
  return null;
}

/** The recording date inside an MP4, M4A, MOV or broadcast WAV file, or null. */
export async function readFileDate(blob: Blob, now = Date.now()): Promise<FileDate | null> {
  try {
    const head = await read(blob, 0, 12);
    if (head.byteLength < 12) return null;
    if (["RIFF", "RF64", "BW64"].includes(fourCC(head, 0))) {
      const date = await broadcastWaveDate(blob, now);
      return date ? { date, from: "broadcast-wave" } : null;
    }
    if (["ftyp", "moov", "mdat", "free", "wide", "skip"].includes(fourCC(head, 4))) {
      const date = await movieHeaderDate(blob, now);
      return date ? { date, from: "movie-header" } : null;
    }
    return null;
  } catch {
    return null;
  }
}
