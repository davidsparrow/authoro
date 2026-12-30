// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { formatHash, sha256Hex } from "@authoro/core";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  backupFileName,
  BackupError,
  buildBackup,
  mediaPath,
  readBackup,
  safeFileName,
} from "../src/model/backup";
import { nextEntry, verifyChain } from "../src/model/history";
import type { TrackerData } from "../src/model/schema";
import { AT, sampleData } from "./fixtures";

const memo = strToU8("RIFF....WAVEfmt fictional voice memo bytes");

async function dataWithMedia(): Promise<{
  data: TrackerData;
  blobs: Map<string, Uint8Array<ArrayBufferLike>>;
}> {
  const data = await sampleData();
  data.media.push({
    id: "M-1",
    name: "voice memo.wav",
    mediaType: "audio/wav",
    byteLength: memo.byteLength,
    contentHash: formatHash(await sha256Hex(memo)),
    textHash: null,
    addedAt: AT,
  });
  data.attributes.push({
    id: "A-1",
    songId: "S-1",
    label: "Voice memo",
    type: "audio",
    text: "",
    mediaId: "M-1",
    sources: [{ action: "recorded", tool: "Voice Memos", date: "2026-11-30" }],
    createdAt: AT,
    updatedAt: AT,
  });
  let previous;
  for (const [index, record] of [data.people[0], data.songs[0]].entries()) {
    previous = await nextEntry(
      previous,
      { action: "create", store: index ? "songs" : "people", recordId: record!.id, summary: "Added" },
      record,
    );
    data.history.push(previous);
  }
  return { data, blobs: new Map<string, Uint8Array<ArrayBufferLike>>([["M-1", memo]]) };
}

/** Rewrites one file in a backup zip, optionally fixing up the manifest so only deeper checks can catch it. */
function rezip(zip: Uint8Array, path: string, bytes: Uint8Array, manifest?: (json: any) => void): Uint8Array {
  const files = unzipSync(zip);
  files[path] = new Uint8Array(bytes);
  if (manifest) {
    const json = JSON.parse(strFromU8(files["manifest.json"]!));
    manifest(json);
    files["manifest.json"] = strToU8(JSON.stringify(json));
  }
  return zipSync(files);
}

async function fixManifest(json: any, path: string, bytes: Uint8Array) {
  const entry = json.files.find((file: { path: string }) => file.path === path);
  entry.bytes = bytes.byteLength;
  entry.sha256 = formatHash(await sha256Hex(bytes));
}

describe("backups", () => {
  it("are named by date", () => {
    expect(backupFileName(new Date("2026-12-10T12:00:00Z"))).toBe("authoro-backup-2026-12-10.zip");
  });

  it("contain a manifest, the data, the media and a readme", async () => {
    const { data, blobs } = await dataWithMedia();
    const files = unzipSync(await buildBackup(data, blobs, AT));
    expect(Object.keys(files).sort()).toEqual(
      ["README.txt", "data.json", "manifest.json", mediaPath("M-1", "voice memo.wav")].sort(),
    );
    const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
    expect(manifest.schema).toBe("authoro-tracker/3");
    for (const entry of manifest.files) {
      expect(entry.sha256).toBe(formatHash(await sha256Hex(files[entry.path]!)));
    }
  });

  it("round-trip exactly, with every hash re-checked", async () => {
    const { data, blobs } = await dataWithMedia();
    const read = await readBackup(await buildBackup(data, blobs, AT));
    const { schema, exportedAt, ...restored } = read.snapshot;
    expect(schema).toBe("authoro-tracker/3");
    expect(exportedAt).toBe(AT);
    expect(restored).toEqual(data);
    expect([...read.blobs.entries()]).toEqual([...blobs.entries()]);
  });

  it("read a backup from tracker 1, which kept no sources", async () => {
    const { data, blobs } = await dataWithMedia();
    const files = unzipSync(await buildBackup(data, blobs, AT));
    const json = JSON.parse(strFromU8(files["data.json"]!));
    json.schema = "authoro-tracker/1";
    for (const list of [json.songs, json.attributes, json.documents]) {
      for (const record of list) delete record.sources;
    }
    const bytes = strToU8(JSON.stringify(json));
    files["data.json"] = bytes;
    const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
    manifest.schema = "authoro-tracker/1";
    await fixManifest(manifest, "data.json", bytes);
    files["manifest.json"] = strToU8(JSON.stringify(manifest));
    const read = await readBackup(zipSync(files));
    expect(read.snapshot.songs[0]!.sources).toEqual([]);
    expect(read.snapshot.attributes[0]!.sources).toEqual([]);
  });

  // Made by the tracker as it was before SplitMark, from its own code.
  it("read a backup from tracker 2, keeping every old answer and guessing no levels", async () => {
    const read = await readBackup(
      new Uint8Array(readFileSync(join(import.meta.dirname, "fixtures/model-2.authoro-backup.zip"))),
    );
    const { songs, contributors, history } = read.snapshot;
    const first = songs.find((record) => record.versionKind === "first")!;
    expect(Object.fromEntries(Object.entries(first.aspects).map(([id, said]) => [id, said!.answer]))).toEqual(
      {
        lyrics: "manual",
        music: "ai-assisted",
        vocals: "not-stated",
        production: "ai-generated-sections",
        mix: "manual",
      },
    );
    expect(first.aspects.lyrics!.declaredAt).toBe("2026-12-03T10:00:00.000Z");
    for (const record of songs) {
      expect(record.levels).toEqual({});
      expect(record.agreed).toEqual({ compositionShare: null, masterShare: null });
      expect(record.showShares).toBe(false);
    }
    const sam = contributors.find((record) => record.id === "C-sam")!;
    expect(sam.parts).toBeNull();
    expect(sam.aspects).toEqual(["lyrics", "music", "production"]);
    expect(await verifyChain(history)).toMatchObject({ ok: true });
    expect(read.blobs.size).toBe(1);

    // And it goes round again as version 3 with the old answers still there.
    const { schema: _schema, exportedAt: _exportedAt, ...data } = read.snapshot;
    const again = await readBackup(await buildBackup(data, read.blobs, AT));
    expect(again.snapshot.songs).toEqual(songs);
    expect(again.snapshot.contributors).toEqual(contributors);
  });

  it("refuse a backup from a newer tracker, saying so", async () => {
    const { data, blobs } = await dataWithMedia();
    const files = unzipSync(await buildBackup(data, blobs, AT));
    const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
    manifest.schema = "authoro-tracker/4";
    files["manifest.json"] = strToU8(JSON.stringify(manifest));
    await expect(readBackup(zipSync(files))).rejects.toThrow(/newer Works Tracker/);
  });

  it("refuse a backup whose manifest and data disagree about the format", async () => {
    const { data, blobs } = await dataWithMedia();
    const files = unzipSync(await buildBackup(data, blobs, AT));
    const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
    manifest.schema = "authoro-tracker/1";
    files["manifest.json"] = strToU8(JSON.stringify(manifest));
    await expect(readBackup(zipSync(files))).rejects.toThrow(/disagree/);
  });

  it("reject a file that doesn't match the manifest", async () => {
    const { data, blobs } = await dataWithMedia();
    const zip = rezip(
      await buildBackup(data, blobs, AT),
      mediaPath("M-1", "voice memo.wav"),
      strToU8("swapped"),
    );
    await expect(readBackup(zip)).rejects.toThrow(/doesn't match its fingerprint in the manifest/);
  });

  it("reject media that doesn't match its record, even with a doctored manifest", async () => {
    const { data, blobs } = await dataWithMedia();
    const path = mediaPath("M-1", "voice memo.wav");
    const swapped = strToU8("RIFF....WAVEfmt another recording entirely!");
    const backup = await buildBackup(data, blobs, AT);
    const files = unzipSync(backup);
    files[path] = swapped;
    const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
    await fixManifest(manifest, path, swapped);
    files["manifest.json"] = strToU8(JSON.stringify(manifest));
    await expect(readBackup(zipSync(files))).rejects.toThrow(/recorded fingerprint|wrong size/);
  });

  it("reject data that fails the schema", async () => {
    const { data, blobs } = await dataWithMedia();
    const json = JSON.parse(strFromU8(unzipSync(await buildBackup(data, blobs, AT))["data.json"]!));
    json.songs[0].title = "";
    const bytes = strToU8(JSON.stringify(json));
    const backup = await buildBackup(data, blobs, AT);
    const files = unzipSync(backup);
    files["data.json"] = bytes;
    const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
    await fixManifest(manifest, "data.json", bytes);
    files["manifest.json"] = strToU8(JSON.stringify(manifest));
    await expect(readBackup(zipSync(files))).rejects.toBeInstanceOf(BackupError);
  });

  it("reject a broken history chain", async () => {
    const { data, blobs } = await dataWithMedia();
    data.history[0] = { ...data.history[0]!, summary: "Rewritten history" };
    await expect(readBackup(await buildBackup(data, blobs, AT))).rejects.toThrow(/History entry 1/);
  });

  it("reject things that aren't backups", async () => {
    await expect(readBackup(strToU8("not a zip"))).rejects.toThrow(/zip file/);
    await expect(readBackup(zipSync({ "hello.txt": strToU8("hi") }))).rejects.toThrow(/manifest/);
  });

  it("reject unsafe paths in the manifest", async () => {
    const { data, blobs } = await dataWithMedia();
    const zip = rezip(
      await buildBackup(data, blobs, AT),
      "data.json",
      unzipSync(await buildBackup(data, blobs, AT))["data.json"]!,
      (json) => {
        json.files.push({ path: "../escape.txt", bytes: 0, sha256: `sha256:${"0".repeat(64)}` });
      },
    );
    await expect(readBackup(zip)).rejects.toThrow(/unsafe path/);
  });

  it("make safe file names", () => {
    expect(safeFileName("../../etc/passwd")).toBe("_.._etc_passwd");
    expect(safeFileName('a<b>c:"d|e?f*g')).toBe("a_b_c_d_e_f_g");
    expect(safeFileName("")).toBe("file");
  });
});
