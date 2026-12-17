// SPDX-License-Identifier: Apache-2.0
/**
 * Where a backup goes. The person chooses, wherever the browser lets a page ask:
 *
 * - "picker": Chrome and Edge open a Save dialog, so the person picks the
 *   folder and the name. It opens at the folder they chose last time.
 * - "share": an iPhone or iPad opens the share sheet, where Save to Files
 *   picks a folder (iCloud Drive or one on the device), or AirDrop sends it on.
 * - "download": elsewhere the browser saves it where its own download setting
 *   says, usually the Downloads folder.
 *
 * Nothing leaves the device unless the person sends it somewhere themselves.
 */

import { downloadBytes } from "./download";

export type BackupRoute = "picker" | "share" | "download";

interface SaveFilePickerOptions {
  suggestedName: string;
  id: string;
  startIn: "documents";
  types: { description: string; accept: Record<string, string[]> }[];
}

type PickerWindow = Window & {
  showSaveFilePicker?: (options: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;
};

/** An iPhone or iPad. An iPad says "Macintosh" like a Mac, but has a touch screen. */
export function appleTouch(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function backupRoute(can: { picker: boolean; share: boolean; appleTouch: boolean }): BackupRoute {
  if (can.picker) return "picker";
  if (can.appleTouch && can.share) return "share";
  return "download";
}

export function thisBackupRoute(): BackupRoute {
  return backupRoute({
    picker: typeof (window as PickerWindow).showSaveFilePicker === "function",
    share: typeof navigator.share === "function" && typeof navigator.canShare === "function",
    appleTouch: appleTouch(navigator.userAgent, navigator.maxTouchPoints ?? 0),
  });
}

function cancelled(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Asks where to save, before the backup is made: a browser shows its Save
 * dialog only straight after a click, and a big backup takes a while to make.
 * Null if the person closes the dialog.
 */
export async function pickBackupFile(suggestedName: string): Promise<FileSystemFileHandle | null> {
  const show = (window as PickerWindow).showSaveFilePicker;
  if (!show) throw new Error("This browser can't ask where to save");
  try {
    return await show({
      suggestedName,
      id: "authoro-backups",
      startIn: "documents",
      types: [{ description: "Authoro backup", accept: { "application/zip": [".zip"] } }],
    });
  } catch (error) {
    if (cancelled(error)) return null;
    throw error;
  }
}

export async function writeBackupFile(handle: FileSystemFileHandle, bytes: Uint8Array): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(bytes as BlobPart);
  await writable.close();
}

/**
 * Opens the share sheet with the backup. Call it straight from a tap: the
 * sheet only opens in answer to one. Falls back to a download where the sheet
 * won't take the file.
 */
export async function shareBackup(bytes: Uint8Array, fileName: string): Promise<"saved" | "cancelled"> {
  const file = new File([bytes as BlobPart], fileName, { type: "application/zip" });
  if (!navigator.canShare?.({ files: [file] })) {
    downloadBytes(bytes, fileName, "application/zip");
    return "saved";
  }
  try {
    await navigator.share({ files: [file] });
    return "saved";
  } catch (error) {
    if (cancelled(error)) return "cancelled";
    throw error;
  }
}
