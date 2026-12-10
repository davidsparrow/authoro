// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { entryHash, nextEntry, verifyChain } from "../src/model/history";
import type { HistoryEntry } from "../src/model/schema";

async function chain(length: number): Promise<HistoryEntry[]> {
  const entries: HistoryEntry[] = [];
  for (let index = 0; index < length; index += 1) {
    entries.push(
      await nextEntry(
        entries.at(-1),
        { action: "create", store: "songs", recordId: `S-${index}`, summary: `Added song ${index}` },
        { id: `S-${index}`, title: `Song ${index}` },
        `2026-12-01T10:00:0${index}.000Z`,
      ),
    );
  }
  return entries;
}

describe("history chain", () => {
  it("links each entry to the one before", async () => {
    const entries = await chain(4);
    expect(entries[0]!.prev).toBeNull();
    for (let index = 1; index < entries.length; index += 1)
      expect(entries[index]!.prev).toBe(entries[index - 1]!.hash);
    expect(await verifyChain(entries)).toEqual({ ok: true, count: 4 });
  });

  it("hashes every field except the hash itself", async () => {
    const [entry] = await chain(1);
    const { hash, ...rest } = entry!;
    expect(await entryHash(rest)).toBe(hash);
  });

  it("detects an edited entry", async () => {
    const entries = await chain(4);
    entries[1] = { ...entries[1]!, summary: "Added a different song" };
    expect(await verifyChain(entries)).toMatchObject({ ok: false, seq: 2 });
  });

  it("detects an edited entry even when its hash is recomputed", async () => {
    const entries = await chain(4);
    const edited = { ...entries[1]!, summary: "Rewritten" };
    const { hash: _hash, ...rest } = edited;
    entries[1] = { ...edited, hash: await entryHash(rest) };
    expect(await verifyChain(entries)).toMatchObject({ ok: false, seq: 3 });
  });

  it("detects a removed or reordered entry", async () => {
    const entries = await chain(4);
    expect((await verifyChain([entries[0]!, entries[2]!, entries[3]!])).ok).toBe(false);
    expect((await verifyChain([entries[1]!, entries[0]!, entries[2]!])).ok).toBe(false);
  });

  it("records a null hash for a deletion", async () => {
    const entry = await nextEntry(
      undefined,
      { action: "delete", store: "songs", recordId: "S-1", summary: "Deleted" },
      null,
    );
    expect(entry.recordHash).toBeNull();
  });
});
