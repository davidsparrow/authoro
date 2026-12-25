// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { readFileDate } from "../src/model/file-dates";

const NOW = Date.UTC(2026, 11, 25, 12);
/** Seconds since 1904-01-01 UTC. */
const macSeconds = (iso: string) => Date.parse(iso) / 1000 + 2_082_844_800;

function box(type: string, ...parts: Uint8Array[]): Uint8Array {
  const length = 8 + parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  const view = new DataView(out.buffer);
  view.setUint32(0, length);
  out.set(new TextEncoder().encode(type), 4);
  let at = 8;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function mvhd(seconds: number, version: 0 | 1 = 0): Uint8Array {
  const body = new Uint8Array(version === 1 ? 112 : 100);
  const view = new DataView(body.buffer);
  view.setUint8(0, version);
  if (version === 1) {
    view.setUint32(4, Math.floor(seconds / 2 ** 32));
    view.setUint32(8, seconds % 2 ** 32);
  } else {
    view.setUint32(4, seconds);
  }
  return box("mvhd", body);
}

const ftyp = () => box("ftyp", new TextEncoder().encode("M4A \0\0\0\0M4A mp42isom"));
const mdat = (bytes: number) => box("mdat", new Uint8Array(bytes).fill(7));
const blob = (...parts: Uint8Array[]) => new Blob(parts.map((part) => part.slice().buffer));

function wav(bext?: { date: string; size?: number }): Uint8Array {
  const chunks: Uint8Array[] = [];
  const fmt = new Uint8Array(24);
  const fmtView = new DataView(fmt.buffer);
  fmt.set(new TextEncoder().encode("fmt "), 0);
  fmtView.setUint32(4, 16, true);
  fmtView.setUint16(8, 1, true);
  fmtView.setUint16(10, 1, true);
  fmtView.setUint32(12, 8000, true);
  fmtView.setUint32(16, 8000, true);
  fmtView.setUint16(20, 1, true);
  fmtView.setUint16(22, 8, true);
  chunks.push(fmt);
  if (bext) {
    const size = bext.size ?? 602;
    const chunk = new Uint8Array(8 + size + (size % 2));
    const view = new DataView(chunk.buffer);
    chunk.set(new TextEncoder().encode("bext"), 0);
    view.setUint32(4, size, true);
    chunk.set(new TextEncoder().encode("A demo, first take"), 8);
    if (size >= 330) chunk.set(new TextEncoder().encode(bext.date), 8 + 320);
    chunks.push(chunk);
  }
  const data = new Uint8Array(8 + 400).fill(128);
  data.set(new TextEncoder().encode("data"), 0);
  new DataView(data.buffer).setUint32(4, 400, true);
  chunks.push(data);
  const body = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(12 + body);
  out.set(new TextEncoder().encode("RIFF"), 0);
  new DataView(out.buffer).setUint32(4, 4 + body, true);
  out.set(new TextEncoder().encode("WAVE"), 8);
  let at = 12;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

describe("readFileDate: MP4, M4A and MOV", () => {
  it("reads the movie header's creation date", async () => {
    const file = blob(ftyp(), box("moov", mvhd(macSeconds("2023-07-18T09:30:00Z"))), mdat(64));
    expect(await readFileDate(file, NOW)).toEqual({ date: "2023-07-18", from: "movie-header" });
  });

  it("finds the movie header after a large media box, reading only slices", async () => {
    const big = mdat(3_000_000);
    const file = blob(ftyp(), big, box("moov", box("trak"), mvhd(macSeconds("2021-02-03T23:59:00Z"))));
    const sliced: number[] = [];
    const watched = new Proxy(file, {
      get(target, key) {
        if (key === "slice")
          return (start: number, end: number) => {
            sliced.push(end - start);
            return target.slice(start, end);
          };
        const value = Reflect.get(target, key) as unknown;
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
      },
    });
    expect(await readFileDate(watched, NOW)).toEqual({ date: "2021-02-03", from: "movie-header" });
    expect(Math.max(...sliced)).toBeLessThanOrEqual(16);
  });

  it("reads a version 1 header with 64-bit times", async () => {
    const file = blob(ftyp(), box("moov", mvhd(macSeconds("2019-11-05T00:00:00Z"), 1)));
    expect(await readFileDate(file, NOW)).toEqual({ date: "2019-11-05", from: "movie-header" });
  });

  it("follows a box with a 64-bit size", async () => {
    const large = new Uint8Array(16 + 32);
    const view = new DataView(large.buffer);
    view.setUint32(0, 1);
    large.set(new TextEncoder().encode("free"), 4);
    view.setUint32(8, 0);
    view.setUint32(12, large.length);
    const file = blob(ftyp(), large, box("moov", mvhd(macSeconds("2024-04-01T12:00:00Z"))));
    expect(await readFileDate(file, NOW)).toEqual({ date: "2024-04-01", from: "movie-header" });
  });

  it("ignores a zero, a date before 1980 and a date in the future", async () => {
    expect(await readFileDate(blob(ftyp(), box("moov", mvhd(0))), NOW)).toBeNull();
    expect(
      await readFileDate(blob(ftyp(), box("moov", mvhd(macSeconds("1970-01-01T00:00:00Z")))), NOW),
    ).toBeNull();
    expect(
      await readFileDate(blob(ftyp(), box("moov", mvhd(macSeconds("2027-03-01T00:00:00Z")))), NOW),
    ).toBeNull();
  });

  it("gives nothing for a file with no movie header, or a cut-off one", async () => {
    expect(await readFileDate(blob(ftyp(), mdat(64)), NOW)).toBeNull();
    const cut = box("moov", mvhd(macSeconds("2023-07-18T09:30:00Z"))).slice(0, 14);
    expect(await readFileDate(blob(ftyp(), cut), NOW)).toBeNull();
    // The e2e suite's stand-in video: an ftyp box followed by filler bytes.
    const filler = new Uint8Array(64).fill(1);
    expect(await readFileDate(blob(ftyp(), filler), NOW)).toBeNull();
  });
});

describe("readFileDate: broadcast WAV", () => {
  it("reads the bext origination date, whatever the separator", async () => {
    expect(await readFileDate(blob(wav({ date: "2022-09-14" })), NOW)).toEqual({
      date: "2022-09-14",
      from: "broadcast-wave",
    });
    expect((await readFileDate(blob(wav({ date: "2022:09:14" })), NOW))?.date).toBe("2022-09-14");
  });

  it("gives nothing for a plain WAV, an impossible date or a short bext chunk", async () => {
    expect(await readFileDate(blob(wav()), NOW)).toBeNull();
    expect(await readFileDate(blob(wav({ date: "2023-02-30" })), NOW)).toBeNull();
    expect(await readFileDate(blob(wav({ date: "          " })), NOW)).toBeNull();
    expect(await readFileDate(blob(wav({ date: "2022-09-14", size: 300 })), NOW)).toBeNull();
  });
});

describe("readFileDate: anything else", () => {
  it("gives nothing for other files", async () => {
    expect(await readFileDate(new Blob(["just some text, not audio at all"]), NOW)).toBeNull();
    expect(await readFileDate(new Blob([]), NOW)).toBeNull();
    const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
    expect(await readFileDate(blob(png), NOW)).toBeNull();
  });
});
