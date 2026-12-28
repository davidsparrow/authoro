// SPDX-License-Identifier: Apache-2.0
/**
 * "Where your data lives": what the browser stores, how much space it uses,
 * whether the browser promised to keep it, backup, import and wipe.
 */

import { useEffect, useState } from "preact/hooks";
import { requestPersistence } from "../db/store";
import { backupFileName } from "../model/backup";
import { backupState, type BackupState } from "../model/backup-state";
import { verifyChain, type ChainCheck } from "../model/history";
import { href, navigate, useAction, useStore } from "./app-state";
import { Confirm, TextField } from "./components";
import { downloadBytes, formatBytes, formatMoment } from "./download";
import { besideTracker, browserFamily, thisSafariApp } from "./browser";
import { ImportBackup } from "./ImportBackup";
import { pickBackupFile, shareBackup, thisBackupRoute, writeBackupFile } from "./save-backup";

export const HOSTED_URL = "https://authoro.net/app/";

function where(): "file" | "hosted" | "other" {
  if (window.location.protocol === "file:") return "file";
  if (window.location.hostname === "authoro.net" || window.location.hostname === "www.authoro.net")
    return "hosted";
  return "other";
}

/** The web version in a Safari tab, where Safari's own rules can delete the records. */
function inSafariTab(): boolean {
  return where() !== "file" && browserFamily(navigator.userAgent) === "safari" && thisSafariApp() === null;
}

const HINT_KEY = "authoro-tracker:safari-app-hint";

function hintHidden(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) === "hidden";
  } catch {
    return false;
  }
}

/**
 * Above the song list, for someone using the web version in a Safari tab: the
 * two ways Safari deletes the records, and that an app added from Safari keeps
 * its own. Hidden for good once they close it.
 */
export function SafariTabHint() {
  const [shown, setShown] = useState(() => inSafariTab() && !hintHidden());
  if (!shown) return null;
  return (
    <div
      class="notice small"
      style={{ textAlign: "left", marginBottom: "1.5rem" }}
      data-testid="safari-app-hint"
    >
      <p>
        <strong>Safari can delete these records</strong> when you clear your history, and once you've used
        Safari for 7 days without opening the tracker. Added to your Home Screen or Dock, the tracker keeps
        its records apart from Safari's.
      </p>
      <div class="row">
        <a class="button small" href={href("data")}>
          How to add it
        </a>
        <button
          type="button"
          class="small"
          onClick={() => {
            try {
              localStorage.setItem(HINT_KEY, "hidden");
            } catch {
              // Storage refused: the note comes back next time, which is harmless.
            }
            setShown(false);
          }}
        >
          Hide this note
        </button>
      </div>
    </div>
  );
}

type Prepared = { bytes: Uint8Array; fileName: string; createdAt: string };

/**
 * Backs up everything to wherever the person chooses (see save-backup.ts). On
 * an iPhone or iPad the backup is made first and a second tap opens the share
 * sheet, because the sheet only opens in answer to a tap. A backup counts once
 * it's saved: closing the Save dialog or the share sheet leaves the date alone.
 */
export function BackupButton({
  label,
  primary = false,
  describedBy,
  showError = false,
}: {
  label: string;
  primary?: boolean;
  /** The id of the note that says when the last backup was. */
  describedBy?: string;
  showError?: boolean;
}) {
  const { store, data } = useStore();
  const action = useAction();
  const [ready, setReady] = useState<Prepared | null>(null);

  const start = () =>
    void action.run(async () => {
      const route = thisBackupRoute();
      if (route === "picker") {
        const handle = await pickBackupFile(backupFileName());
        if (!handle) return;
        const backup = await store.prepareBackup();
        await writeBackupFile(handle, backup.bytes);
        await store.recordBackup(backup.createdAt);
      } else if (route === "share") {
        setReady(await store.prepareBackup());
      } else {
        const backup = await store.prepareBackup();
        downloadBytes(backup.bytes, backup.fileName, "application/zip");
        await store.recordBackup(backup.createdAt);
      }
    });

  const save = (backup: Prepared) =>
    void action.run(async () => {
      if ((await shareBackup(backup.bytes, backup.fileName)) === "cancelled") return;
      await store.recordBackup(backup.createdAt);
      setReady(null);
    });

  return (
    <>
      <button
        type="button"
        class={primary ? "primary" : undefined}
        aria-describedby={describedBy}
        disabled={action.busy || !data.profile}
        onClick={start}
      >
        {action.busy && !ready ? "Preparing…" : label}
      </button>
      {showError && action.error && <p class="error-text">{action.error}</p>}
      <Confirm
        open={ready !== null}
        title="Your backup is ready"
        confirmLabel="Save it…"
        confirmDisabled={action.busy}
        onConfirm={() => ready && save(ready)}
        onCancel={() => setReady(null)}
      >
        {ready && (
          <>
            <p data-testid="backup-ready">
              {ready.fileName}, {formatBytes(ready.bytes.length)}.
            </p>
            <p class="muted">
              Choose <strong>Save to Files</strong> to pick a folder, such as one in iCloud Drive, or AirDrop
              it to another device.
            </p>
          </>
        )}
      </Confirm>
    </>
  );
}

/** Where this browser puts a backup, and how to choose the folder where it can't ask. */
function WhereBackupsGo() {
  const route = thisBackupRoute();
  const family = browserFamily(navigator.userAgent);
  return (
    <p class="muted small" data-testid="where-backups-go">
      {route === "picker" ? (
        "You choose the folder each time. The Save dialog opens where you saved the last one."
      ) : route === "share" ? (
        <>
          Choose <strong>Save to Files</strong> to pick a folder, such as one in iCloud Drive.
        </>
      ) : family === "safari" ? (
        <>
          Safari puts it in your Downloads folder. To choose a folder each time, set Safari's Settings &gt;
          General &gt; <strong>File download location</strong> to Ask for each download.
        </>
      ) : family === "firefox" ? (
        <>
          Firefox puts it in your Downloads folder. To choose a folder each time, turn on{" "}
          <strong>Always ask you where to save files</strong> in Firefox's settings, under Downloads.
        </>
      ) : (
        "Your browser puts it in your Downloads folder."
      )}
    </p>
  );
}

/** What the header's badge and the Your data page say about the last backup. */
export function backupLabel({ at, kind }: BackupState): string {
  if (!at) return "No backup yet";
  const last = `Last Backup: ${formatMoment(at)}`;
  return kind === "changed" ? `${last}. Changes since then aren't in it.` : last;
}

/** In a Safari tab on the web: how to make the tracker an app with records of its own. */
function AddFromSafari() {
  return (
    <p data-testid="add-from-safari">
      <strong>To keep them apart from Safari,</strong> add the tracker as an app: on an iPhone or iPad, tap
      Share, then <strong>Add to Home Screen</strong>; on a Mac with macOS Sonoma or later, choose File &gt;{" "}
      <strong>Add to Dock</strong>. The app keeps its own records, apart from Safari's, and Apple exempts Home
      Screen apps from the 7-day rule. It starts empty: back up here, then import the backup in the app.
    </p>
  );
}

/** In an app added from Safari: what does, and doesn't, delete its records. */
function WhatDeletesTheApp({ app }: { app: "home-screen" | "dock" }) {
  return (
    <p data-testid="what-deletes-it">
      {app === "dock" ? (
        <>
          This app keeps its own records, apart from Safari's, so clearing Safari's history doesn't delete
          them. Clearing this app's website data (in its Settings, under Privacy) does, and removing the app
          can too.
        </>
      ) : (
        <>
          This app keeps its own records, apart from Safari's, and Apple exempts Home Screen apps from the
          rule that deletes a website's data after 7 days of using Safari without opening it. Removing the app
          from your Home Screen can delete them.
        </>
      )}
    </p>
  );
}

/** What deletes the data in this browser, said plainly. */
function WhatDeletesIt({ file }: { file: boolean }) {
  const family = browserFamily(navigator.userAgent);
  return (
    <p data-testid="what-deletes-it">
      {family === "safari" ? (
        <>
          In Safari, <strong>Clear History</strong> deletes them, and so does Remove All Website Data.
          {file
            ? ""
            : " Safari also deletes a website's data once you've used Safari for 7 days without opening it, so open the tracker at least once a week."}
        </>
      ) : (
        <>
          Clearing{" "}
          <strong>{family === "firefox" ? "Cookies and site data" : "Cookies and other site data"}</strong> in
          the browser's settings deletes them. Clearing only your history or cached files doesn't.
        </>
      )}{" "}
      A private or incognito window keeps nothing once it's closed.
    </p>
  );
}

/**
 * The welcome screen's short list. The details for each browser are in
 * StorageNote, on the Your data page. A Safari tab also gets the 7-day rule
 * here, because it deletes records without anyone clearing anything.
 */
export function WelcomeNote() {
  return (
    <div class="notice small welcome-note" data-testid="welcome-note">
      <p>
        <strong>IMPORTANT STUFF:</strong>
      </p>
      <ul>
        <li>
          <strong>KISS.</strong> No login required.
        </li>
        <li>
          <strong>KISS.</strong> Nothing is uploaded.
        </li>
        <li>
          <strong>THIS.</strong> Do not use Incognito Mode, it does not save anything.
        </li>
        <li>
          <strong>MISS.</strong> Clearing Browser Cookies deletes everything, so use the Backup Now button
          often. Backups are easily restored.
        </li>
        <li>
          <strong>DISSED.</strong> The current Works Tracker is focused on music. All artists will soon be
          able to use it.
        </li>
        <li>
          <strong>BLISS.</strong> Authoro-Cloud will become available for over-achievers.
        </li>
        <li>
          <strong>INSIST.</strong> We do not share any data. Our{" "}
          <a href="https://authoro.net/terms/" {...besideTracker()}>
            Terms
          </a>{" "}
          are here.
        </li>
      </ul>
      {inSafariTab() && (
        <>
          <p data-testid="seven-days">
            <strong>Using Safari?</strong> It also deletes a website's data once you've used Safari for 7 days
            without opening it.
          </p>
          <AddFromSafari />
        </>
      )}
    </div>
  );
}

/** A short explanation of where this copy keeps its data, and what deletes it. */
export function StorageNote() {
  const place = where();
  const app = thisSafariApp();
  const firefox = browserFamily(navigator.userAgent) === "firefox";
  return (
    <div class="notice small" style={{ textAlign: "left" }} data-testid="storage-note">
      <p>
        {app ? (
          <>
            <strong>Your records stay in this app,</strong> on this device. Nothing is uploaded.
          </>
        ) : place === "file" ? (
          <>
            <strong>You opened the downloaded file.</strong> Your records are kept by this browser on this
            computer, not inside the file
            {firefox ? ", and they're tied to where the file is saved, so moving it loses them" : ""}.
          </>
        ) : (
          <>
            <strong>Your records stay in this browser,</strong> on this device, at this address. Nothing is
            uploaded.
          </>
        )}
      </p>
      {app ? <WhatDeletesTheApp app={app} /> : <WhatDeletesIt file={place === "file"} />}
      {inSafariTab() && <AddFromSafari />}
      <p>
        So press <strong>Backup Now</strong> often (at the top of the page, once you're set up). Each backup
        downloads one .zip of everything to your computer, and importing it brings everything back.
        {place === "file" ? (
          <>
            {" "}
            The web version at <a href={HOSTED_URL}>{HOSTED_URL}</a> keeps its own separate records; a backup
            is how you move between them.
          </>
        ) : (
          ""
        )}
      </p>
    </div>
  );
}

export function DataPanel() {
  const { store, data } = useStore();
  const action = useAction();
  const [estimate, setEstimate] = useState<{ usage?: number; quota?: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [chain, setChain] = useState<ChainCheck | null>(null);
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeText, setWipeText] = useState("");
  const [name, setName] = useState(data.profile?.displayName ?? "");

  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then(setEstimate)
      .catch(() => setEstimate(null));
    void navigator.storage
      ?.persisted?.()
      .then(setPersisted)
      .catch(() => setPersisted(null));
  }, [data.history.length]);
  useEffect(() => {
    void verifyChain(data.history).then(setChain);
  }, [data.history.length]);

  const backup = backupState(data);

  return (
    <div class="narrow">
      <h1>Where your data lives</h1>
      <StorageNote />

      <div class="card">
        <h2>This browser</h2>
        <dl class="details">
          <dt>Address</dt>
          <dd class="mono">
            {window.location.protocol === "file:"
              ? "Downloaded file"
              : window.location.origin + window.location.pathname}
          </dd>
          <dt>Space used</dt>
          <dd>
            {estimate?.usage !== undefined ? formatBytes(estimate.usage) : "Unknown"}
            {estimate?.quota ? ` of about ${formatBytes(estimate.quota)} available` : ""}
          </dd>
          <dt>Kept by the browser</dt>
          <dd>
            {persisted === true
              ? "Yes: the browser agreed not to clear this data on its own. Clearing it yourself still deletes it."
              : persisted === false
                ? "Not promised: the browser may clear it if the device runs low on space."
                : "Unknown"}
          </dd>
          <dt>Records</dt>
          <dd>
            {data.songs.length} songs, {data.people.length} people, {data.media.length} files
          </dd>
          <dt>History</dt>
          <dd data-testid="chain-status">
            {chain === null
              ? "Checking…"
              : chain.ok
                ? `Intact: ${chain.count} entries, each linked to the one before`
                : `Broken at entry ${chain.seq}: ${chain.reason}`}
          </dd>
        </dl>
        {persisted === false && (
          <p style={{ marginTop: "0.75rem" }}>
            <button type="button" onClick={() => void requestPersistence().then(setPersisted)}>
              Ask the browser to keep it
            </button>
          </p>
        )}
      </div>

      <div class="card">
        <h2>Backup</h2>
        <p class={backup.kind === "current" ? "muted" : "notice warn"} data-testid="backup-label">
          {backupLabel(backup)}
        </p>
        <p class="muted small">
          A backup is one .zip file with everything here, including your files and a fingerprint of each. Keep
          it somewhere safe, like a cloud drive or a USB stick. Importing it brings everything back, checked
          against those fingerprints.
        </p>
        <WhereBackupsGo />
        <div class="row">
          <BackupButton label="Backup Now" primary showError />
          <ImportBackup label="Import a backup" />
        </div>
      </div>

      {data.profile && (
        <div class="card">
          <h2>Your name on records</h2>
          <form
            class="row"
            style={{ alignItems: "flex-end" }}
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim()) void action.run(() => store.updateProfile({ displayName: name.trim() }));
            }}
          >
            <div style={{ flex: 1 }}>
              <TextField label="Name" name="profileName" value={name} onInput={setName} maxLength={120} />
            </div>
            <button type="submit">Save</button>
          </form>
        </div>
      )}

      <div class="card">
        <h2>Delete everything on this device</h2>
        <p class="muted small">
          Removes every song, person, file and history entry this tracker stored in this browser. Backups you
          saved aren't affected.
        </p>
        <button type="button" class="danger" onClick={() => setWipeOpen(true)}>
          Delete everything
        </button>
      </div>

      <Confirm
        open={wipeOpen}
        title="Delete everything?"
        confirmLabel="Delete everything"
        danger
        confirmDisabled={wipeText.trim().toLowerCase() !== "delete"}
        onCancel={() => {
          setWipeOpen(false);
          setWipeText("");
        }}
        onConfirm={() => {
          setWipeOpen(false);
          setWipeText("");
          void action.run(async () => {
            await store.wipe();
            navigate();
          });
        }}
      >
        <p>
          This can't be undone. Type <strong>delete</strong> to confirm.
        </p>
        <TextField label="Confirm" name="wipeConfirm" value={wipeText} onInput={setWipeText} />
      </Confirm>
    </div>
  );
}
