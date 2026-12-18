// SPDX-License-Identifier: Apache-2.0
/**
 * The printable split sheet: a working copy for the people on a song to read,
 * check and sign. Neutral wording of our own. A sheet whose shown share
 * columns don't each total 100.00 prints stamped "Incomplete".
 */

import { personName, type TrackerStore } from "../db/store";
import { stampAspects } from "../model/aspects";
import { sectionsFor } from "../model/lenses";
import type { Song } from "../model/schema";
import { columnStatus, formatShare, SHARE_COLUMNS, type ShareColumn } from "../model/shares";
import { href, useStore } from "./app-state";
import { StampRow } from "./components";
import { formatDate } from "./download";
import { PreparedBy, VERSION_LABELS } from "./shared";

const SAMPLE_ANSWERS = { no: "No", yes: "Yes", unsure: "Not sure" } as const;

export function sheetColumns(song: Song): ShareColumn[] {
  const sections = sectionsFor(song);
  return (["compositionShare", "masterShare"] as ShareColumn[]).filter((column) =>
    column === "compositionShare" ? sections.compositionShares : sections.masterShares,
  );
}

export function sheetIsComplete(store: TrackerStore, song: Song): boolean {
  const contributors = store.contributorsOf(song.id);
  return sheetColumns(song).every(
    (column) => columnStatus(contributors.map((contributor) => contributor[column])).complete,
  );
}

/** The sheet itself, without app chrome. Also rendered into the Authoro Kit. */
export function SplitSheetDocument({ song, date }: { song: Song; date: string }) {
  const { store, data } = useStore();
  const contributors = store.contributorsOf(song.id);
  const columns = sheetColumns(song);
  const complete = sheetIsComplete(store, song);
  const peopleIds = [...new Set(contributors.map((contributor) => contributor.personId))];
  const people = peopleIds.map((id) => store.person(id)).filter((person) => person !== undefined);
  const suppliedBy = data.profile?.displayName ?? "the person who made this sheet";

  return (
    <article class="sheet" data-testid="split-sheet" data-complete={complete ? "true" : "false"}>
      {!complete && (
        <div class="incomplete" data-testid="incomplete">
          INCOMPLETE
        </div>
      )}
      <h1>Split sheet: working copy</h1>
      <div class="meta">
        <div>
          <span>Song</span>
          {song.title}
        </div>
        <div>
          <span>Version</span>
          {VERSION_LABELS[song.versionKind]}
          {song.versionNote ? ` (${song.versionNote})` : ""}
        </div>
        <div>
          <span>Date</span>
          {formatDate(date)}
        </div>
        <div>
          <span>Artist</span>
          {song.artist || "—"}
        </div>
        <div>
          <span>ISRC</span>
          {song.performer?.isrc || "—"}
        </div>
      </div>
      <PreparedBy song={song} />

      <h2>Shares</h2>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Role</th>
            {columns.map((column) => (
              <th class="num" key={column}>
                {SHARE_COLUMNS[column]} %
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {contributors.map((contributor) => (
            <tr key={contributor.id}>
              <td>{personName(store.person(contributor.personId))}</td>
              <td>{contributor.role}</td>
              {columns.map((column) => (
                <td class="num" key={column}>
                  {contributor[column] == null ? "—" : formatShare(contributor[column])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>Total</td>
            {columns.map((column) => {
              const status = columnStatus(contributors.map((contributor) => contributor[column]));
              return (
                <td class="num" key={column}>
                  {formatShare(status.total)}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>

      <h2>The people</h2>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Contact</th>
            <th>Society</th>
            <th>IPI</th>
            <th>Publisher</th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <tr key={person.id}>
              <td>
                {person.legalName}
                {person.stageName && person.stageName !== person.legalName ? ` (${person.stageName})` : ""}
              </td>
              <td>{[person.email, person.phone].filter(Boolean).join(", ") || "—"}</td>
              <td>{[person.society, person.neighbouringSociety].filter(Boolean).join(", ") || "—"}</td>
              <td>{person.ipi || "—"}</td>
              <td>{person.publisher || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {song.samples && (
        <>
          <h2>Samples and interpolations</h2>
          <p>
            Answer given: {SAMPLE_ANSWERS[song.samples.answer]}
            {song.samples.note ? `. ${song.samples.note}` : ""}
          </p>
        </>
      )}

      {stampAspects(song).length > 0 && (
        <>
          <h2>Declarations</h2>
          <StampRow song={song} aspects={stampAspects(song)} contributors={contributors} size={56} />
        </>
      )}

      <h2>Signatures</h2>
      <p>The people named here say these shares reflect their understanding.</p>
      <div class="signatures">
        {people.map((person) => (
          <div class="signature" key={person.id}>
            <strong>{person.legalName}</strong>
            <div />
            <span>Signature</span>
            <div />
            <span>Date</span>
          </div>
        ))}
      </div>

      <p class="sheet-footer">
        Prepared with Authoro Works Tracker. Information supplied by {suppliedBy}. Not a registration, not a
        contract, not legal advice.
      </p>
    </article>
  );
}

export function SplitSheetPage({ songId }: { songId: string }) {
  const { store } = useStore();
  const song = store.song(songId);
  if (!song) return <p>Song not found.</p>;
  return (
    <div>
      <div class="row no-print" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
        <a href={href("song", song.id)}>← Back to {song.title}</a>
        <button type="button" class="primary" onClick={() => window.print()}>
          Print
        </button>
      </div>
      {!sheetIsComplete(store, song) && (
        <p class="notice warn no-print">
          The shares don't total 100.00 in every column yet, so this sheet prints stamped Incomplete.{" "}
          <a href={href("song", song.id, "people")}>Fix the shares</a>
        </p>
      )}
      <SplitSheetDocument song={song} date={new Date().toISOString()} />
    </div>
  );
}
