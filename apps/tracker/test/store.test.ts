// SPDX-License-Identifier: Apache-2.0
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prepareFile, TrackerStore } from "../src/db/store";
import { readBackup } from "../src/model/backup";
import { verifyChain } from "../src/model/history";
import { newId } from "../src/model/ids";
import { songSchema, type Song, type TrackerData } from "../src/model/schema";

let store: TrackerStore;
let dbName: string;

beforeEach(async () => {
  dbName = `test-${Math.random()}`;
  store = await TrackerStore.open(dbName);
  await store.setup({ displayName: "Sam Rivera", mode: "self", lens: "songwriter" });
});

afterEach(() => store.close());

async function addSong(title = "Paper Lanterns") {
  const at = new Date().toISOString();
  const jo = store.newPerson("Jo Okafor");
  const memo = await prepareFile(
    new Blob([new TextEncoder().encode("fictional voice memo")], { type: "audio/wav" }),
    "memo.wav",
  );
  const song = songSchema.parse({
    id: newId("S"),
    title,
    firstVersionId: null,
    versionKind: "first",
    subjectPersonId: store.data.profile!.selfPersonId,
    lenses: ["songwriter"],
    songwriter: { wrote: "both", withCowriters: true, publisherMode: "self" },
    createdAt: at,
    updatedAt: at,
  });
  const contributor = (id: string, personId: string, share: number, offset: number) => ({
    id,
    songId: song.id,
    personId,
    role: "Songwriter",
    parts: ["lyrics" as const],
    aspects: [],
    compositionShare: share,
    masterShare: null,
    createdAt: new Date(Date.parse(at) + offset).toISOString(),
    updatedAt: at,
  });
  return store.createSong({
    song,
    people: [jo],
    contributors: [
      contributor(newId("C"), store.data.profile!.selfPersonId, 5000, 1),
      contributor(newId("C"), jo.id, 5000, 2),
    ],
    attributes: [
      {
        attribute: {
          id: newId("A"),
          songId: song.id,
          label: "Voice memo",
          type: "audio",
          text: "",
          mediaId: memo.media.id,
          sources: [],
          createdAt: at,
          updatedAt: at,
        },
        file: memo,
      },
    ],
    documents: [],
  });
}

const comparable = (data: TrackerData) => ({ ...data, history: data.history.map((entry) => entry.hash) });

describe("the store", () => {
  it("logs every change in an intact, append-only chain", async () => {
    const seen: string[][] = [];
    const record = () => seen.push(store.data.history.map((entry) => entry.hash));
    record();
    const song = await addSong();
    record();
    await store.setShares(
      song.id,
      "compositionShare",
      new Map(store.contributorsOf(song.id).map((c, i) => [c.id, i === 0 ? 6000 : 4000])),
    );
    record();
    await store.createVersion(song.id, "remix", "Club mix");
    record();
    for (let index = 1; index < seen.length; index += 1) {
      expect(seen[index]!.length).toBeGreaterThan(seen[index - 1]!.length);
      expect(seen[index]!.slice(0, seen[index - 1]!.length)).toEqual(seen[index - 1]);
    }
    expect((await verifyChain(store.data.history)).ok).toBe(true);
  });

  it("has no way to edit or remove a history entry", () => {
    const methods = Object.getOwnPropertyNames(TrackerStore.prototype);
    expect(methods.filter((name) => /history/i.test(name))).toEqual(["historyOf"]);
  });

  it("keeps the data after reopening", async () => {
    const song = await addSong();
    store.close();
    store = await TrackerStore.open(dbName);
    expect(store.song(song.id)?.title).toBe("Paper Lanterns");
    expect(store.contributorsOf(song.id)).toHaveLength(2);
    expect((await verifyChain(store.data.history)).ok).toBe(true);
  });

  it("lists files in the same order after reopening, even when added in the same instant", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
    try {
      for (let index = 0; index < 6; index++) await addSong(`Song ${index}`);
    } finally {
      vi.useRealTimers();
    }
    expect(new Set(store.data.media.map((media) => media.addedAt)).size).toBe(1);
    const order = store.data.media.map((media) => media.id);
    store.close();
    store = await TrackerStore.open(dbName);
    expect(store.data.media.map((media) => media.id)).toEqual(order);
  });

  it("ties versions to the first version and copies its people", async () => {
    const song = await addSong();
    const remix = await store.createVersion(song.id, "remix", "Club mix");
    expect(remix.firstVersionId).toBe(song.id);
    expect(remix.levels).toEqual({});
    expect(remix.aspects).toEqual({});
    expect(store.contributorsOf(remix.id)).toHaveLength(2);
    const live = await store.createVersion(remix.id, "live", "");
    expect(live.firstVersionId).toBe(song.id);
    expect(store.versionsOf(live.id).map((version) => version.id)).toEqual([song.id, remix.id, live.id]);
    await expect(store.deleteSong(song.id)).rejects.toThrow(/other versions/);
  });

  it("keeps versions made in the same millisecond in the order they were made", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T12:00:00.000Z"));
    try {
      const song = await addSong();
      const made = [song.id];
      for (const kind of ["demo", "remix", "radio-edit", "live"] as const)
        made.push((await store.createVersion(song.id, kind, "")).id);
      expect(store.versionsOf(song.id).map((version) => version.id)).toEqual(made);
    } finally {
      vi.useRealTimers();
    }
  });

  it("exports, wipes, imports and comes back identical", async () => {
    await addSong();
    await addSong("Second Song");
    const before = structuredClone(store.data);
    const blobsBefore = await Promise.all(
      store.data.media.map(async (media) => [
        media.id,
        new Uint8Array(await (await store.blob(media.id))!.arrayBuffer()),
      ]),
    );

    const { bytes, fileName } = await store.exportBackup();
    expect(fileName).toMatch(/^authoro-backup-\d{4}-\d{2}-\d{2}\.zip$/);
    const afterBackup = structuredClone(store.data);

    await store.wipe();
    expect(store.data.songs).toHaveLength(0);
    expect(store.data.history).toHaveLength(0);

    await store.replaceWith(await readBackup(bytes));
    const restored = store.data;
    // The backup holds everything up to the moment it was made...
    expect(comparable({ ...restored, history: restored.history.slice(0, before.history.length) })).toEqual(
      comparable(before),
    );
    expect(restored.profile).toEqual(before.profile);
    // ...then the "Made a backup" entry isn't in it, and the import adds its own entry.
    expect(afterBackup.history).toHaveLength(before.history.length + 1);
    expect(restored.history).toHaveLength(before.history.length + 1);
    expect(restored.history.at(-1)!.action).toBe("import");
    expect((await verifyChain(restored.history)).ok).toBe(true);
    const blobsAfter = await Promise.all(
      restored.media.map(async (media) => [
        media.id,
        new Uint8Array(await (await store.blob(media.id))!.arrayBuffer()),
      ]),
    );
    expect(blobsAfter).toEqual(blobsBefore);
  });

  it("counts a backup only once it's saved", async () => {
    await addSong();
    const historyBefore = store.data.history.length;
    const backup = await store.prepareBackup();
    expect(store.data.profile!.lastBackupAt ?? null).toBeNull();
    expect(store.data.history).toHaveLength(historyBefore);

    await store.recordBackup(backup.createdAt);
    expect(store.data.profile!.lastBackupAt).toBe(backup.createdAt);
    expect(store.data.history.at(-1)!.summary).toBe("Made a backup");
  });

  it("refuses to remove a person who is still on a song", async () => {
    const song = await addSong();
    const jo = store.contributorsOf(song.id)[1]!.personId;
    await expect(store.deletePerson(jo)).rejects.toThrow(/still on/);
  });

  it("deletes a song with its files, leaving a line in the history", async () => {
    const song = await addSong();
    const mediaId = store.attributesOf(song.id)[0]!.mediaId!;
    await store.deleteSong(song.id);
    expect(store.song(song.id)).toBeUndefined();
    expect(store.media(mediaId)).toBeUndefined();
    expect(await store.blob(mediaId)).toBeUndefined();
    expect(store.data.history.at(-1)!.summary).toBe('Deleted "Paper Lanterns"');
  });

  it("adds and removes sources, each with a line in the history, and keeps them after reopening", async () => {
    const song = await addSong();
    const memo = store.attributesOf(song.id)[0]!;
    const bandcamp = {
      action: "published",
      tool: "Bandcamp",
      url: "https://sam.bandcamp.com/track/x",
    } as const;
    await store.setSources({ store: "songs", id: song.id }, [bandcamp], 'Added "Published on Bandcamp"');
    await store.setSources(
      { store: "attributes", id: memo.id },
      [{ action: "stored", tool: "Dropbox" }],
      'Added "Stored at Dropbox" to Voice memo',
    );
    expect(store.data.history.at(-1)!.summary).toBe('Added "Stored at Dropbox" to Voice memo');
    store.close();
    store = await TrackerStore.open(dbName);
    expect(store.song(song.id)!.sources).toEqual([bandcamp]);
    expect(store.attributesOf(song.id)[0]!.sources).toEqual([{ action: "stored", tool: "Dropbox" }]);
    await store.setSources({ store: "songs", id: song.id }, [], 'Removed "Published on Bandcamp"');
    expect(store.song(song.id)!.sources).toEqual([]);
    expect((await verifyChain(store.data.history)).ok).toBe(true);
  });

  it("refuses a source that breaks the rules, without writing anything", async () => {
    const song = await addSong();
    const length = store.data.history.length;
    await expect(
      store.setSources(
        { store: "songs", id: song.id },
        [{ action: "published", tool: "Site", url: "http://example.com" }],
        "Added a link",
      ),
    ).rejects.toThrow();
    expect(store.data.history).toHaveLength(length);
    expect(store.song(song.id)!.sources).toEqual([]);
  });

  it("reads records saved before the tracker kept sources", async () => {
    const song = await addSong();
    store.close();
    const { openDB } = await import("idb");
    const raw = await openDB(dbName);
    const { sources: _sources, ...old } = (await raw.get("songs", song.id)) as Song;
    await raw.put("songs", old);
    raw.close();
    store = await TrackerStore.open(dbName);
    expect(store.song(song.id)!.sources).toEqual([]);
    await store.setSources(
      { store: "songs", id: song.id },
      [{ action: "made", tool: "GarageBand" }],
      "Added",
    );
    expect(store.song(song.id)!.sources).toHaveLength(1);
  });

  it("reads songs and people saved before SplitMark, and keeps what they say", async () => {
    const song = await addSong();
    const jo = store.contributorsOf(song.id)[1]!;
    const me = store.data.profile!.selfPersonId;
    const aspects = { music: { answer: "ai-assisted" as const, declaredBy: me, declaredAt: song.createdAt } };
    store.close();
    const { openDB } = await import("idb");
    const raw = await openDB(dbName);
    const { levels: _l, agreed: _a, showShares: _s, ...oldSong } = (await raw.get("songs", song.id)) as Song;
    await raw.put("songs", { ...oldSong, aspects });
    const { parts: _p, ...oldJo } = await raw.get("contributors", jo.id);
    await raw.put("contributors", { ...oldJo, aspects: ["music"] });
    raw.close();
    store = await TrackerStore.open(dbName);
    expect(store.song(song.id)).toMatchObject({ levels: {}, aspects, showShares: false });
    expect(store.contributorsOf(song.id)[1]).toMatchObject({ parts: null, aspects: ["music"] });
    await store.declareLevel(song.id, "melody", "little");
    store.close();
    store = await TrackerStore.open(dbName);
    expect(store.song(song.id)).toMatchObject({ aspects, levels: { melody: { level: "little" } } });
    expect((await verifyChain(store.data.history)).ok).toBe(true);
  });

  it("records a level, changes it and takes it back, each with a line in the history", async () => {
    const song = await addSong();
    const last = () => store.data.history.at(-1)!.summary;
    await store.declareLevel(song.id, "pro", "heavy");
    expect(store.song(song.id)!.levels.pro).toMatchObject({
      level: "heavy",
      declaredBy: store.data.profile!.selfPersonId,
    });
    expect(last()).toContain("AI involvement declared as heavy");
    const length = store.data.history.length;
    await store.declareLevel(song.id, "pro", "heavy");
    expect(store.data.history).toHaveLength(length);
    await store.declareLevel(song.id, "pro", null);
    expect(store.song(song.id)!.levels).toEqual({});
    expect(last()).toContain("set back to not declared");
  });

  describe("a tick that everyone has agreed", () => {
    const shares = (song: Song, column: "compositionShare" | "masterShare", values: (number | null)[]) =>
      store.setShares(
        song.id,
        column,
        new Map(store.contributorsOf(song.id).map((c, index) => [c.id, values[index]!])),
      );
    const ticks = (song: Song) => {
      const { compositionShare, masterShare } = store.song(song.id)!.agreed;
      return [compositionShare !== null, masterShare !== null];
    };
    const ticked = async () => {
      const song = await addSong();
      await shares(song, "masterShare", [7000, 3000]);
      await store.setAgreed(song.id, "compositionShare", true);
      await store.setAgreed(song.id, "masterShare", true);
      expect(ticks(song)).toEqual([true, true]);
      return song;
    };

    it("needs shares that total exactly 100.00, with none blank", async () => {
      const song = await addSong();
      await expect(store.setAgreed(song.id, "masterShare", true)).rejects.toThrow(/total exactly 100\.00/);
      await shares(song, "masterShare", [7000, 2999]);
      await expect(store.setAgreed(song.id, "masterShare", true)).rejects.toThrow();
      await shares(song, "masterShare", [10000, null]);
      await expect(store.setAgreed(song.id, "masterShare", true)).rejects.toThrow();
      expect(ticks(song)).toEqual([false, false]);
    });

    it("clears for the strip whose shares changed, says so, and doesn't come back", async () => {
      const song = await ticked();
      await shares(song, "compositionShare", [6000, 4000]);
      expect(ticks(song)).toEqual([false, true]);
      expect(store.data.history.at(-1)!.summary).toBe(
        'Cleared "everyone agreed" for the song on "Paper Lanterns": the shares changed',
      );
      await shares(song, "compositionShare", [5000, 5000]);
      expect(ticks(song)).toEqual([false, true]);
      expect((await verifyChain(store.data.history)).ok).toBe(true);
    });

    it("clears for both strips when someone is added, removed or swapped", async () => {
      const added = await ticked();
      const kim = store.newPerson("Kim Doe");
      const jo = store.contributorsOf(added.id)[1]!;
      await store.saveContributor(
        { ...jo, id: newId("C"), personId: kim.id, compositionShare: null, masterShare: null },
        kim,
      );
      expect(ticks(added)).toEqual([false, false]);

      const removed = await ticked();
      await store.deleteContributor(store.contributorsOf(removed.id)[1]!.id);
      expect(ticks(removed)).toEqual([false, false]);

      const swapped = await ticked();
      await store.saveContributor({ ...store.contributorsOf(swapped.id)[1]!, personId: kim.id });
      expect(ticks(swapped)).toEqual([false, false]);
    });

    it("stays through a new role, spelling or email, and shares saved unchanged", async () => {
      const song = await ticked();
      const jo = store.contributorsOf(song.id)[1]!;
      await store.saveContributor({ ...jo, role: "Lyricist", parts: ["lyrics"] });
      await store.savePerson({
        ...store.person(jo.personId)!,
        legalName: "Jo Okafour",
        email: "jo@example.com",
      });
      await shares(song, "compositionShare", [5000, 5000]);
      expect(ticks(song)).toEqual([true, true]);
    });

    it("isn't carried to a new version", async () => {
      const song = await ticked();
      const remix = await store.createVersion(song.id, "remix", "");
      expect(ticks(remix)).toEqual([false, false]);
      expect(ticks(song)).toEqual([true, true]);
    });
  });

  it("rejects records that fail the schema without writing anything", async () => {
    const song = await addSong();
    const length = store.data.history.length;
    await expect(store.updateSong({ ...song, title: "" })).rejects.toThrow();
    expect(store.data.history).toHaveLength(length);
    expect(store.song(song.id)!.title).toBe("Paper Lanterns");
  });
});
