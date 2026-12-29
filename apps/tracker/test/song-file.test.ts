// SPDX-License-Identifier: Apache-2.0
import "fake-indexeddb/auto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { songFileBundle, summarize } from "../src/db/import-song";
import { TrackerStore } from "../src/db/store";
import { verifyChain } from "../src/model/history";
import {
  buildSongFile,
  readSongFile,
  SONG_FILE_SCHEMA,
  SongFileError,
  songFileName,
  type SongFileInput,
} from "../src/model/song-file";

/** Written by the skill's script before SplitMark: a version 1 song file. */
const fromSkill = new Uint8Array(
  readFileSync(resolve(import.meta.dirname, "fixtures/paper-lanterns.authoro-song.zip")),
);

const memo = strToU8("fictional voice memo");
const description: SongFileInput = {
  schema: SONG_FILE_SCHEMA,
  title: "Glass Harbour",
  lenses: ["songwriter"],
  lyrics: "Glass harbour, hold the light",
  levels: { lyrics: "none" },
  people: [
    { name: "Sam Rivera", you: true, compositionShare: 66.67 },
    { name: "Jo Okafor", role: "Co-writer", parts: ["melody"], compositionShare: 33.33 },
  ],
  materials: [
    { label: "Voice memo", file: "files/memo.wav" },
    { label: "Notes", text: "Written on the ferry." },
  ],
};

async function problemsOf(bytes: Uint8Array): Promise<string[]> {
  try {
    await readSongFile(bytes);
  } catch (error) {
    if (error instanceof SongFileError) return error.problems;
    throw error;
  }
  return [];
}

async function tampered(change: (files: Record<string, Uint8Array>) => void): Promise<Uint8Array> {
  const files = unzipSync(await buildSongFile(description, new Map([["files/memo.wav", memo]]), "test"));
  change(files);
  return zipSync(files);
}

describe("song files", () => {
  it("reads a file it built", async () => {
    const read = await readSongFile(
      await buildSongFile(description, new Map([["files/memo.wav", memo]]), "test"),
    );
    expect(read.song.title).toBe("Glass Harbour");
    expect(read.song.people[1]).toMatchObject({ name: "Jo Okafor", you: false, compositionShare: 33.33 });
    expect([...read.files.keys()]).toEqual(["files/memo.wav"]);
    expect(read.manifest.generator).toBe("test");
  });

  it("reads the file the skill's script writes today", async () => {
    const folder = mkdtempSync(join(tmpdir(), "authoro-song-"));
    try {
      const script = resolve(import.meta.dirname, "../../../skills/authoro/scripts/song_file.py");
      const song = JSON.parse(execFileSync("python3", [script, "example"], { encoding: "utf8" }));
      for (const entry of [...song.materials, ...song.documents]) {
        if (!entry.file) continue;
        entry.file = basename(entry.file);
        writeFileSync(join(folder, entry.file), `fictional ${entry.file}`);
      }
      writeFileSync(join(folder, "song.json"), JSON.stringify(song));
      const out = join(folder, "paper-lanterns.authoro-song.zip");
      execFileSync("python3", [script, "build", join(folder, "song.json"), "--out", out]);
      const read = await readSongFile(new Uint8Array(readFileSync(out)));
      expect(read.manifest.schema).toBe(SONG_FILE_SCHEMA);
      expect(read.song.levels).toEqual({ lyrics: "none", melody: "very-little" });
      expect(read.song.people[0]).toMatchObject({ name: "Sam Rivera", parts: ["lyrics", "melody"] });
      expect(read.files.size).toBe(2);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("still reads a version 1 file, with its answers as they were given", async () => {
    const read = await readSongFile(fromSkill);
    expect(read.song.title).toBe("Paper Lanterns");
    expect(read.song.declarations).toEqual({ lyrics: "manual", music: "ai-assisted" });
    expect(read.song.levels).toEqual({});
    expect(read.song.sources[0]).toMatchObject({ action: "made", tool: "Suno" });
    expect(read.files.size).toBe(2);
  });

  it("names a file after its song", () => {
    expect(songFileName("Glass Harbour")).toBe("glass-harbour.authoro-song.zip");
  });

  it("refuses a file whose bytes changed", async () => {
    const bytes = await tampered((files) => {
      files["files/memo.wav"] = strToU8("a different voice memo!");
    });
    expect(await problemsOf(bytes)).toEqual(["files/memo.wav doesn't match its fingerprint in the manifest"]);
  });

  it("refuses a description that changed", async () => {
    const bytes = await tampered((files) => {
      files["song.json"] = strToU8(strFromU8(files["song.json"]!).replace("Glass Harbour", "Glass Harbor"));
    });
    expect(await problemsOf(bytes)).toEqual(["song.json doesn't match its fingerprint in the manifest"]);
  });

  it("refuses a file the song mentions but the zip lacks", async () => {
    const files = unzipSync(await buildSongFile(description, new Map([["files/memo.wav", memo]]), "test"));
    const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
    manifest.files = manifest.files.filter((entry: { path: string }) => entry.path !== "files/memo.wav");
    files["manifest.json"] = strToU8(JSON.stringify(manifest));
    expect(await problemsOf(zipSync(files))).toEqual([
      "files/memo.wav is mentioned by the song but missing from the file",
    ]);
  });

  it("refuses paths outside files/", async () => {
    await expect(
      buildSongFile(
        { ...description, materials: [{ label: "Memo", file: "../memo.wav" }] },
        new Map(),
        "test",
      ),
    ).rejects.toThrow();
    await expect(
      buildSongFile(
        { ...description, materials: [{ label: "Memo", file: "files/../../memo.wav" }] },
        new Map([["files/../../memo.wav", memo]]),
        "test",
      ).then(readSongFile),
    ).rejects.toThrow(/unsafe path/);
  });

  it("refuses unknown answers, two people marked as you, and repeated names", async () => {
    const build = (song: unknown) =>
      zipSync({
        "song.json": strToU8(JSON.stringify(song)),
      });
    const withManifest = async (song: unknown) => {
      const files = unzipSync(await buildSongFile({ ...description, materials: [] }, new Map(), "test"));
      const songBytes = unzipSync(build(song))["song.json"]!;
      const { formatHash, sha256Hex } = await import("@authoro/core");
      const manifest = JSON.parse(strFromU8(files["manifest.json"]!));
      manifest.files = [
        { path: "song.json", bytes: songBytes.byteLength, sha256: formatHash(await sha256Hex(songBytes)) },
      ];
      return zipSync({ "manifest.json": strToU8(JSON.stringify(manifest)), "song.json": songBytes });
    };
    const base = { ...description, materials: [] };
    expect((await problemsOf(await withManifest({ ...base, levels: { lyrics: "mostly" } })))[0]).toMatch(
      /^song\.json levels\.lyrics/,
    );
    // A version 2 file can't carry version 1 answers: they would be lost without a word.
    expect(await problemsOf(await withManifest({ ...base, declarations: { lyrics: "manual" } }))).not.toEqual(
      [],
    );
    expect(
      await problemsOf(
        await withManifest({
          ...base,
          people: [
            { name: "Sam Rivera", you: true },
            { name: "Jo Okafor", you: true },
          ],
        }),
      ),
    ).toEqual(['song.json people: only one person can be marked "you"']);
    expect(
      await problemsOf(
        await withManifest({ ...base, people: [{ name: "Jo Okafor" }, { name: "jo okafor" }] }),
      ),
    ).toEqual(["song.json people: the same name appears twice"]);
  });

  it("tells a backup and a newer song file apart from a bad file", async () => {
    const backup = zipSync({
      "manifest.json": strToU8(JSON.stringify({ schema: "authoro-tracker/3", kind: "backup" })),
    });
    expect((await problemsOf(backup))[0]).toMatch(/tracker backup/);
    const newer = zipSync({
      "manifest.json": strToU8(JSON.stringify({ schema: "authoro-song-file/3", kind: "song" })),
    });
    expect((await problemsOf(newer))[0]).toMatch(/newer Works Tracker/);
    expect(await problemsOf(strToU8("not a zip"))).toEqual(["This isn't a zip file the tracker can read."]);
  });
});

describe("adding a song file", () => {
  let store: TrackerStore;

  beforeEach(async () => {
    store = await TrackerStore.open(`test-${Math.random()}`);
    await store.setup({ displayName: "Sam Rivera", mode: "self", lens: "songwriter" });
  });
  afterEach(() => store.close());

  const add = async (bytes: Uint8Array) => {
    const read = await readSongFile(bytes);
    return store.createSong(await songFileBundle(read, store.data.people, store.data.profile!));
  };

  it("saves the song, people, shares, declarations, files and links", async () => {
    const self = store.data.profile!.selfPersonId;
    const read = await readSongFile(fromSkill);
    expect(summarize(read, store.data.people, store.data.profile!)).toMatchObject({
      known: [],
      added: ["Jo Okafor"],
      files: 2,
    });
    const song = await add(fromSkill);

    expect(song).toMatchObject({
      title: "Paper Lanterns",
      subjectPersonId: self,
      lenses: ["songwriter"],
      versionKind: "first",
      songwriter: { wrote: "both", withCowriters: true, publisherMode: "self" },
    });
    expect(song.lyrics?.text).toContain("Paper lanterns");
    expect(song.aspects.lyrics).toMatchObject({ answer: "manual", declaredBy: self });
    expect(song.aspects.music).toMatchObject({ answer: "ai-assisted", declaredBy: self });
    expect(song.levels).toEqual({});
    expect(store.contributorsOf(song.id)[1]).toMatchObject({ parts: null, aspects: ["music"] });
    expect(song.sources).toEqual([
      { action: "made", tool: "Suno", date: "2026-11-02", note: "Arrangement demo" },
    ]);

    const contributors = store.contributorsOf(song.id);
    expect(
      contributors.map((c) => [store.person(c.personId)?.legalName, c.role, c.compositionShare]),
    ).toEqual([
      ["Sam Rivera", "Songwriter", 5000],
      ["Jo Okafor", "Co-writer", 5000],
    ]);
    expect(store.data.people).toHaveLength(2);

    const materials = store.attributesOf(song.id);
    expect(materials.map((m) => [m.label, m.type])).toEqual([
      ["Voice memo", "audio"],
      ["Notes", "text"],
    ]);
    const memoMedia = store.media(materials[0]!.mediaId)!;
    expect(memoMedia.name).toBe("001-first-idea.m4a");
    expect(memoMedia.contentHash).toBe(
      read.manifest.files.find((f) => f.path.endsWith("first-idea.m4a"))!.sha256,
    );
    expect(new Uint8Array(await (await store.blob(memoMedia.id))!.arrayBuffer())).toEqual(
      read.files.get("files/001-first-idea.m4a"),
    );
    expect(materials[0]!.sources).toEqual([{ action: "recorded", tool: "Voice Memos", date: "2026-10-30" }]);

    const documents = store.documentsOf(song.id);
    expect(documents).toHaveLength(1);
    expect(documents[0]).toMatchObject({ company: "Suno", kind: "other" });
    expect(store.media(documents[0]!.mediaId)?.name).toBe("002-suno-terms.pdf");

    expect(await verifyChain(store.data.history)).toMatchObject({ ok: true });
  });

  it("records levels and parts from a version 2 file, and ticks nothing", async () => {
    const song = await add(await buildSongFile(description, new Map([["files/memo.wav", memo]]), "test"));
    expect(song.levels).toMatchObject({
      lyrics: { level: "none", declaredBy: store.data.profile!.selfPersonId },
    });
    expect(song.aspects).toEqual({});
    expect(song.agreed).toEqual({ compositionShare: null, masterShare: null });
    expect(store.contributorsOf(song.id)[1]).toMatchObject({ parts: ["melody"], aspects: [] });
  });

  it("matches people already in the directory and never replaces a song", async () => {
    const first = await add(fromSkill);
    const second = await add(fromSkill);
    expect(second.id).not.toBe(first.id);
    expect(store.data.songs).toHaveLength(2);
    expect(store.data.people).toHaveLength(2);
    expect(summarize(await readSongFile(fromSkill), store.data.people, store.data.profile!)).toMatchObject({
      known: ["Jo Okafor"],
      added: [],
    });
  });

  it("adds the person themselves when the file lists nobody", async () => {
    const song = await add(
      await buildSongFile(
        { schema: SONG_FILE_SCHEMA, title: "Solo", lenses: ["performer"] },
        new Map(),
        "test",
      ),
    );
    const contributors = store.contributorsOf(song.id);
    expect(contributors).toHaveLength(1);
    expect(contributors[0]).toMatchObject({ personId: store.data.profile!.selfPersonId, role: "Artist" });
    expect(song.performer).toMatchObject({ setup: "solo", released: false });
  });

  it("is refused for a representative's tracker", async () => {
    const other = await TrackerStore.open(`test-${Math.random()}`);
    await other.setup({
      displayName: "Mo Agent",
      mode: "representative",
      lens: "songwriter",
      capacity: "manager",
    });
    const read = await readSongFile(fromSkill);
    await expect(songFileBundle(read, other.data.people, other.data.profile!)).rejects.toThrow(
      /your own songs/,
    );
    other.close();
  });
});
