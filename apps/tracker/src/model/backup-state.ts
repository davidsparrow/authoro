// SPDX-License-Identifier: Apache-2.0
/**
 * Whether the last backup still holds everything, read from the history: every
 * change adds an entry there, so an entry newer than the backup means there's
 * something the backup doesn't have.
 */

import type { HistoryEntry, TrackerData } from "./schema";

/** The history entry a saved backup adds. Not a change, so it never counts as one. */
export const BACKUP_SUMMARY = "Made a backup";

/** The history entry a restore adds, naming the moment the backup was made. */
export function restoredSummary(madeAt: string): string {
  return `Restored a backup made ${madeAt}`;
}

const RESTORED = /^Restored a backup made (\S+)$/;

export interface BackupState {
  /** When the newest backup was made, or null if there hasn't been one. */
  at: string | null;
  /** "current" when nothing has changed since that backup. */
  kind: "none" | "changed" | "current";
}

function restoredFrom(entry: HistoryEntry): string | null {
  if (entry.action !== "import" || entry.store !== "backup") return null;
  const madeAt = RESTORED.exec(entry.summary)?.[1];
  return madeAt && !Number.isNaN(Date.parse(madeAt)) ? madeAt : null;
}

export function backupState(data: Pick<TrackerData, "profile" | "history">): BackupState {
  const lastBackupAt = data.profile?.lastBackupAt ?? null;
  const last = lastBackupAt === null ? null : Date.parse(lastBackupAt);
  let changed = false;
  for (let index = data.history.length - 1; index >= 0; index -= 1) {
    const entry = data.history[index]!;
    if (last !== null && Date.parse(entry.at) <= last) break;
    // A restore puts back what one backup held, so that backup is the newest
    // one: the profile inside it still has the date of the backup before.
    const madeAt = restoredFrom(entry);
    if (madeAt) return { at: madeAt, kind: changed ? "changed" : "current" };
    const isBackup = entry.store === "profile" && entry.summary === BACKUP_SUMMARY;
    if (!isBackup) changed = true;
  }
  if (lastBackupAt === null) return { at: null, kind: "none" };
  return { at: lastBackupAt, kind: changed ? "changed" : "current" };
}
