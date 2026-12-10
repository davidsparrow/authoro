// SPDX-License-Identifier: Apache-2.0
import { useState } from "preact/hooks";
import { BackupError, readBackup, type ReadBackup } from "../model/backup";
import { navigate, useStore } from "./app-state";
import { Confirm } from "./components";
import { formatDateTime } from "./download";

/** Pick a backup zip, check it, then replace this browser's data after a confirmation. */
export function ImportBackup({
  label = "Import a backup",
  primary = false,
}: {
  label?: string;
  primary?: boolean;
}) {
  const { store, data } = useStore();
  const [checked, setChecked] = useState<ReadBackup | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const hasData = data.profile !== null || data.songs.length > 0;

  return (
    <div>
      <label class={primary ? "button primary" : "button"} data-testid="import-label">
        {busy ? "Checking…" : label}
        <input
          type="file"
          accept=".zip,application/zip"
          class="sr-only"
          data-testid="import-input"
          onChange={async (event) => {
            const input = event.target as HTMLInputElement;
            const file = input.files?.[0];
            input.value = "";
            if (!file) return;
            setBusy(true);
            setProblems([]);
            try {
              setChecked(await readBackup(new Uint8Array(await file.arrayBuffer())));
            } catch (error) {
              setProblems(error instanceof BackupError ? error.problems : [String(error)]);
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {problems.length > 0 && (
        <div class="notice danger" style={{ marginTop: "0.75rem" }} role="alert">
          <strong>This backup can't be imported.</strong>
          <ul>
            {problems.slice(0, 8).map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
      <Confirm
        open={checked !== null}
        title="Replace with this backup?"
        confirmLabel={hasData ? "Replace my data" : "Import"}
        danger={hasData}
        onCancel={() => setChecked(null)}
        onConfirm={async () => {
          const backup = checked!;
          setChecked(null);
          setBusy(true);
          try {
            await store.replaceWith(backup);
            navigate();
          } finally {
            setBusy(false);
          }
        }}
      >
        {checked && (
          <>
            <p class="notice ok">
              Every file in this backup matches its fingerprint, and its history chain checks out.
            </p>
            <p>
              Made {formatDateTime(checked.manifest.createdAt)}
              {checked.snapshot.profile ? ` by ${checked.snapshot.profile.displayName}` : ""}:{" "}
              {checked.snapshot.songs.length} songs, {checked.snapshot.people.length} people,{" "}
              {checked.snapshot.media.length} files.
            </p>
            {hasData && (
              <p>
                <strong>Everything currently in this browser will be replaced.</strong> Make a backup first if
                you want to keep it.
              </p>
            )}
          </>
        )}
      </Confirm>
    </div>
  );
}
