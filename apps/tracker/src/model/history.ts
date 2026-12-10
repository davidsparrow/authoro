// SPDX-License-Identifier: Apache-2.0
/**
 * The history log: an append-only, hash-chained record of every change.
 *
 * Each entry carries the canonical-JSON hash of the record after the change
 * and the hash of the entry before it, and its own hash covers both. Editing
 * or removing any entry breaks every hash after it, which `verifyChain`
 * reports. The tracker has no code path that edits or deletes an entry.
 */

import { hashCanonicalJson } from "@authoro/core";
import type { HistoryEntry } from "./schema";

export type HistoryFields = Pick<HistoryEntry, "action" | "store" | "recordId" | "summary">;

/** The hash of an entry: canonical JSON of every field except `hash` itself. */
export async function entryHash(entry: Omit<HistoryEntry, "hash">): Promise<string> {
  return hashCanonicalJson({
    seq: entry.seq,
    at: entry.at,
    action: entry.action,
    store: entry.store,
    recordId: entry.recordId,
    summary: entry.summary,
    recordHash: entry.recordHash,
    prev: entry.prev,
  });
}

export async function recordHash(record: unknown): Promise<string | null> {
  return record == null ? null : hashCanonicalJson(record);
}

/** Builds the entry that follows `previous` (or the first entry when there is none). */
export async function nextEntry(
  previous: HistoryEntry | undefined,
  fields: HistoryFields,
  record: unknown,
  at: string = new Date().toISOString(),
): Promise<HistoryEntry> {
  const base = {
    seq: (previous?.seq ?? 0) + 1,
    at,
    ...fields,
    summary: fields.summary.slice(0, 300),
    recordHash: await recordHash(record),
    prev: previous?.hash ?? null,
  };
  return { ...base, hash: await entryHash(base) };
}

export type ChainCheck =
  { ok: true; count: number } | { ok: false; count: number; seq: number; reason: string };

/** Re-computes every hash and link. Entries must be in sequence order, starting at 1. */
export async function verifyChain(entries: readonly HistoryEntry[]): Promise<ChainCheck> {
  let previous: HistoryEntry | undefined;
  for (const [index, entry] of entries.entries()) {
    const fail = (reason: string): ChainCheck => ({
      ok: false,
      count: entries.length,
      seq: entry.seq,
      reason,
    });
    if (entry.seq !== index + 1) return fail(`expected entry ${index + 1}, found ${entry.seq}`);
    if (entry.prev !== (previous?.hash ?? null)) return fail("does not link to the entry before it");
    const { hash, ...rest } = entry;
    if ((await entryHash(rest)) !== hash) return fail("its contents don't match its hash");
    previous = entry;
  }
  return { ok: true, count: entries.length };
}
