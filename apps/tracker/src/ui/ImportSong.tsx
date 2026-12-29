// SPDX-License-Identifier: Apache-2.0
import { AI_LEVELS, describeSource, type AiLevel } from "@authoro/core";
import { useState } from "preact/hooks";
import { songFileBundle, summarize } from "../db/import-song";
import { EARLIER_ASPECTS, earlierAnswerLabel } from "../model/earlier-answers";
import { LENSES } from "../model/lenses";
import type { AspectId, DeclarationAnswer, PartId } from "../model/schema";
import { PART_LABELS } from "../model/splitmark";
import { readSongFile, SongFileError, type ReadSongFile } from "../model/song-file";
import { navigate, useStore } from "./app-state";
import { Confirm } from "./components";
import { formatBytes } from "./download";

/**
 * Pick a song file, check it, show what it says, and add the song once the
 * person agrees. Nothing already in the tracker is changed or replaced.
 */
export function ImportSong({ label = "Add from a file" }: { label?: string }) {
  const { store, data } = useStore();
  const [checked, setChecked] = useState<ReadSongFile | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const profile = data.profile;
  if (!profile || profile.mode !== "self") return null;

  const summary = checked ? summarize(checked, data.people, profile) : null;
  const levels = checked ? (Object.entries(checked.song.levels) as [PartId, AiLevel][]) : [];
  const answers = checked
    ? (Object.entries(checked.song.declarations) as [AspectId, DeclarationAnswer][])
    : [];
  const sameTitle = checked
    ? data.songs.some((song) => song.title.trim().toLowerCase() === checked.song.title.trim().toLowerCase())
    : false;

  return (
    <>
      <label class="button" data-testid="import-song-label">
        {busy ? "Checking…" : label}
        <input
          type="file"
          accept=".zip,application/zip"
          class="sr-only"
          data-testid="import-song-input"
          onChange={async (event) => {
            const input = event.target as HTMLInputElement;
            const file = input.files?.[0];
            input.value = "";
            if (!file) return;
            setBusy(true);
            setProblems([]);
            try {
              setChecked(await readSongFile(new Uint8Array(await file.arrayBuffer())));
            } catch (error) {
              setProblems(error instanceof SongFileError ? error.problems : [String(error)]);
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      <Confirm
        open={problems.length > 0}
        title="This song file can't be added"
        confirmLabel="Close"
        onCancel={() => setProblems([])}
        onConfirm={() => setProblems([])}
      >
        <ul role="alert" data-testid="import-song-problems">
          {problems.slice(0, 8).map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      </Confirm>
      <Confirm
        open={checked !== null}
        title={checked ? `Add "${checked.song.title}"?` : ""}
        confirmLabel="Add this song"
        onCancel={() => setChecked(null)}
        onConfirm={async () => {
          const read = checked!;
          setChecked(null);
          setBusy(true);
          try {
            const created = await store.createSong(await songFileBundle(read, store.data.people, profile));
            navigate("song", created.id);
          } catch (error) {
            setProblems([error instanceof Error ? error.message : String(error)]);
          } finally {
            setBusy(false);
          }
        }}
      >
        {checked && summary && (
          <div data-testid="import-song-summary">
            <p class="notice ok">Every file in this song file matches its fingerprint.</p>
            <p>
              Prepared by {checked.manifest.generator || "an unnamed tool"}. Read it through: once you add it,
              everything below is recorded as supplied by you, {profile.displayName}.
            </p>
            <dl class="details">
              <dt>Your part</dt>
              <dd>{checked.song.lenses.map((lens) => LENSES[lens].short).join(", ")}</dd>
              {checked.song.artist && (
                <>
                  <dt>Artist</dt>
                  <dd>{checked.song.artist}</dd>
                </>
              )}
              <dt>People</dt>
              <dd>
                {checked.song.people.length === 0
                  ? "Only you"
                  : checked.song.people
                      .map((person) => {
                        const shares = [
                          person.compositionShare !== null ? `${person.compositionShare}% composition` : "",
                          person.masterShare !== null ? `${person.masterShare}% master` : "",
                        ].filter(Boolean);
                        return `${person.name}${person.you ? " (you)" : ""}${shares.length ? `: ${shares.join(", ")}` : ""}`;
                      })
                      .join("; ")}
                {summary.added.length > 0 && (
                  <div class="muted small">New to your people list: {summary.added.join(", ")}.</div>
                )}
              </dd>
              {levels.length > 0 && (
                <>
                  <dt>You declare</dt>
                  <dd>
                    <ul>
                      {levels.map(([part, level]) => (
                        <li key={part}>
                          {PART_LABELS[part]}: {AI_LEVELS[level].declaration}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </>
              )}
              {answers.length > 0 && (
                <>
                  <dt>You declare</dt>
                  <dd>
                    <ul>
                      {answers.map(([aspect, answer]) => (
                        <li key={aspect}>
                          {EARLIER_ASPECTS[aspect].label}: {earlierAnswerLabel(answer)}
                        </li>
                      ))}
                    </ul>
                    <div class="muted small">
                      This file is from before the SplitMark, so its answers don't say how much. They're kept
                      as they are, and you can pick a level for each part on the song's page.
                    </div>
                  </dd>
                </>
              )}
              {checked.song.sources.length > 0 && (
                <>
                  <dt>Links</dt>
                  <dd>{checked.song.sources.map(describeSource).join("; ")}</dd>
                </>
              )}
              <dt>Lyrics</dt>
              <dd>{checked.song.lyrics ? "Included" : "None"}</dd>
              <dt>Materials</dt>
              <dd>
                {checked.song.materials.length === 0
                  ? "None"
                  : checked.song.materials.map((material) => material.label).join(", ")}
              </dd>
              <dt>Outside documents</dt>
              <dd>
                {checked.song.documents.length === 0
                  ? "None"
                  : checked.song.documents.map((document) => document.company).join(", ")}
              </dd>
              <dt>Files</dt>
              <dd>
                {summary.files} ({formatBytes(summary.bytes)})
              </dd>
            </dl>
            {sameTitle && (
              <p class="notice warn">
                You already have a song with this title. Adding this one makes a second record; it doesn't
                change the first.
              </p>
            )}
            <p class="muted small" style={{ marginTop: "0.75rem" }}>
              Nothing already in your tracker is changed. You can edit any of this on the song's page
              afterwards.
            </p>
          </div>
        )}
      </Confirm>
    </>
  );
}
