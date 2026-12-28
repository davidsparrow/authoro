// SPDX-License-Identifier: Apache-2.0
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TrackerStore } from "../src/db/store";
import { readBackup } from "../src/model/backup";
import { backupState } from "../src/model/backup-state";
import { formatMoment } from "../src/ui/download";

let store: TrackerStore;

/** Each step happens a minute after the one before. */
const later = () => vi.setSystemTime(Date.now() + 60_000);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-09-25T21:21:00Z") });
  store = await TrackerStore.open(`test-${Math.random()}`);
  await store.setup({ displayName: "Sam Rivera", mode: "self", lens: "songwriter" });
  later();
});

afterEach(() => {
  store.close();
  vi.useRealTimers();
});

describe("backupState", () => {
  it("has no backup to begin with", () => {
    expect(backupState(store.data)).toEqual({ at: null, kind: "none" });
  });

  it("is current after a backup, however old, until something changes", async () => {
    const { createdAt } = await store.prepareBackup();
    later();
    await store.recordBackup(createdAt);
    vi.setSystemTime(Date.now() + 90 * 86_400_000);
    expect(backupState(store.data)).toEqual({ at: createdAt, kind: "current" });

    await store.savePerson(store.newPerson("Jo Okafor"));
    expect(backupState(store.data)).toEqual({ at: createdAt, kind: "changed" });

    later();
    await store.exportBackup();
    expect(backupState(store.data).kind).toBe("current");
  });

  it("counts a change made while the backup was being saved", async () => {
    const { createdAt } = await store.prepareBackup();
    later();
    await store.savePerson(store.newPerson("Jo Okafor"));
    later();
    await store.recordBackup(createdAt);
    expect(backupState(store.data)).toEqual({ at: createdAt, kind: "changed" });
  });

  it("takes a restored backup as the last one", async () => {
    const { bytes, createdAt } = await store.prepareBackup();
    later();
    await store.replaceWith(await readBackup(bytes));
    expect(backupState(store.data)).toEqual({ at: createdAt, kind: "current" });
    later();
    await store.savePerson(store.newPerson("Jo Okafor"));
    expect(backupState(store.data)).toEqual({ at: createdAt, kind: "changed" });
  });
});

describe("formatMoment", () => {
  const zone = process.env.TZ;
  afterEach(() => {
    process.env.TZ = zone;
  });

  it("writes a moment out in full, in local time", () => {
    process.env.TZ = "America/Los_Angeles";
    expect(formatMoment("2026-09-26T04:21:00.000Z")).toBe("Fri September 25, 2026 9:21pm");
    expect(formatMoment("2026-09-25T07:05:00.000Z")).toBe("Fri September 25, 2026 12:05am");
    expect(formatMoment("not a date")).toBe("not a date");
  });
});
