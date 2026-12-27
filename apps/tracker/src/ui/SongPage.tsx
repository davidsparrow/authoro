// SPDX-License-Identifier: Apache-2.0
import { abbreviateHash } from "@authoro/core";
import { useState } from "preact/hooks";
import { lyricsRecord, personName, type PreparedFile } from "../db/store";
import {
  aiQuestion,
  declarationOption,
  DECLARATION_OPTIONS,
  SONG_ASPECTS,
  stampAspects,
  stampView,
} from "../model/aspects";
import { newId, now } from "../model/ids";
import {
  LENSES,
  missingLenses,
  SECTION_IDS,
  SECTION_LABELS,
  sectionsFor,
  type SectionId,
} from "../model/lenses";
import {
  ASPECT_IDS,
  ATTRIBUTE_TYPES,
  DEALS,
  DOCUMENT_KINDS,
  PRODUCER_CONTRIBUTIONS,
  VERSION_KINDS,
  type AspectId,
  type AttributeType,
  type Contributor,
  type DeclarationAnswer,
  type LensId,
  type OutsideDocument,
  type Song,
  type VersionKind,
} from "../model/schema";
import {
  columnStatus,
  describeColumn,
  formatShare,
  parseShare,
  SHARE_COLUMNS,
  splitEqually,
  type ShareColumn,
} from "../model/shares";
import { downloadKit } from "./authoro-kit";
import { DEFAULT_KIT_OPTIONS, type KitOptions } from "../kit";
import { PreparedBy, VERSION_LABELS } from "./shared";
import { SourceList } from "./Sources";
import { href, navigate, useAction, useResettable, useStore } from "./app-state";
import {
  Checks,
  Choices,
  Confirm,
  FilePicker,
  Fingerprint,
  MediaPreview,
  PersonPicker,
  SelectField,
  StampRow,
  Supplied,
  TextArea,
  TextField,
} from "./components";
import { formatDate, formatDateTime } from "./download";

const DOCUMENT_KIND_LABELS: Record<(typeof DOCUMENT_KINDS)[number], string> = {
  society: "Society",
  distributor: "Distributor",
  publisher: "Publisher",
  label: "Label",
  other: "Other",
};

const ASPECT_LABELS = Object.fromEntries(SONG_ASPECTS.map((aspect) => [aspect.id, aspect.label])) as Record<
  AspectId,
  string
>;

function ErrorText({ error }: { error: string | null }) {
  return error ? <p class="error-text">{error}</p> : null;
}

export function SongPage({ songId, section }: { songId: string; section?: string }) {
  const { store, data } = useStore();
  const song = store.song(songId);
  if (!song) {
    return (
      <div class="narrow">
        <h1>Song not found</h1>
        <p>
          <a href={href()}>Back to your songs</a>
        </p>
      </div>
    );
  }
  const sections = sectionsFor(song);
  const tabs = SECTION_IDS.filter((id) => sections.visible.has(id));
  const current: SectionId = (tabs as string[]).includes(section ?? "") ? (section as SectionId) : "overview";
  const contributors = store.contributorsOf(song.id);
  const aspects = stampAspects(song);
  const root = song.firstVersionId ? store.song(song.firstVersionId) : null;

  return (
    <div>
      <p class="small">
        <a href={href()}>← Songs</a>
      </p>
      <div class="section-head">
        <div>
          <h1 data-testid="song-title">{song.title}</h1>
          <div class="row small">
            {song.artist && <span class="muted">{song.artist}</span>}
            <span class="chip accent">{VERSION_LABELS[song.versionKind]}</span>
            {root && (
              <span class="muted">
                of <a href={href("song", root.id)}>{root.title}</a>
              </span>
            )}
            {song.lenses.map((lens) => (
              <span class="chip" key={lens}>
                {LENSES[lens].short}
              </span>
            ))}
          </div>
        </div>
        <div class="row no-print">
          <a class="button" href={href("song", song.id, "sheet")}>
            Split sheet
          </a>
        </div>
      </div>
      <PreparedBy song={song} />
      <div class="card">
        <StampRow song={song} aspects={aspects} contributors={contributors} />
        {aspects.length === 0 && (
          <p class="muted">No aspects yet. Add a part to this song to see its stamps.</p>
        )}
      </div>

      <nav class="tabs" aria-label="Song sections">
        {tabs.map((tab) => (
          <a key={tab} href={href("song", song.id, tab)} aria-current={tab === current ? "true" : undefined}>
            {SECTION_LABELS[tab]}
          </a>
        ))}
      </nav>

      {current === "overview" && <Overview song={song} />}
      {current === "people" && <PeopleShares song={song} />}
      {current === "composition" && <Composition song={song} />}
      {current === "recording" && <Recording song={song} />}
      {current === "production" && <Production song={song} />}
      {current === "samples" && <Samples song={song} />}
      {current === "society" && <Society song={song} scope={sections.society} />}
      {current === "release" && <Release song={song} />}
      {current === "materials" && <Materials song={song} />}
      {current === "documents" && <Documents song={song} />}
      {current === "links" && <Links song={song} />}
      {current === "versions" && <Versions song={song} />}
      {current === "history" && <History song={song} total={data.history.length} />}
    </div>
  );
}

function Overview({ song }: { song: Song }) {
  const { store, data } = useStore();
  const action = useAction();
  const [title, setTitle] = useState(song.title);
  const [artist, setArtist] = useState(song.artist);
  const [note, setNote] = useState(song.versionNote);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [kitExtras, setKitExtras] = useState<(keyof KitOptions)[]>(
    (Object.keys(DEFAULT_KIT_OPTIONS) as (keyof KitOptions)[]).filter((key) => DEFAULT_KIT_OPTIONS[key]),
  );
  const contributors = store.contributorsOf(song.id);
  const declarer = personName(store.person(data.profile?.selfPersonId));

  const declare = (aspect: AspectId, answer: DeclarationAnswer) =>
    action.run(() =>
      store.updateSong(
        {
          ...song,
          aspects: {
            ...song.aspects,
            [aspect]: { answer, declaredBy: data.profile!.selfPersonId, declaredAt: now() },
          },
        },
        `Declared for ${ASPECT_LABELS[aspect]} on "${song.title}": ${declarationOption(answer).label}`,
      ),
    );

  const addLens = (lens: LensId) =>
    action.run(() =>
      store.updateSong(
        {
          ...song,
          lenses: [...song.lenses, lens],
          songwriter:
            lens === "songwriter"
              ? { wrote: "both", withCowriters: false, publisherMode: "unknown" }
              : song.songwriter,
          producer:
            lens === "producer"
              ? { contributions: [], wroteMusic: false, deal: "not-agreed", dealDetail: "", beatLicence: "" }
              : song.producer,
          performer:
            lens === "performer"
              ? {
                  setup: "solo",
                  bandName: "",
                  recordingOwner: "",
                  released: false,
                  releaseDate: "",
                  labelOrDistributor: "",
                  isrc: "",
                  upc: "",
                }
              : song.performer,
        },
        `${LENSES[lens].also} ("${song.title}")`,
      ),
    );

  return (
    <div>
      <div class="card">
        <h2>What was declared</h2>
        <p class="muted small">
          Each answer is a declaration by {declarer}, labelled <Supplied />. The number on a stamp is how many
          separate sources back it: here, always one.
        </p>
        {stampAspects(song).map((aspect) => {
          const view = stampView(song, aspect, contributors);
          const declaration = song.aspects[aspect];
          return (
            <div key={aspect} class="media-item" data-testid={`declaration-${aspect}`}>
              <div class="row" style={{ justifyContent: "space-between" }}>
                <strong>{view.caption}</strong>
                <span class="small muted">{view.sourceCaption}</span>
              </div>
              <div class="small">
                {declaration && declaration.answer !== "not-stated"
                  ? `Declared by ${personName(store.person(declaration.declaredBy))} on ${formatDate(declaration.declaredAt)}: ${view.declarationLabel}`
                  : "Not stated"}
              </div>
              <Choices
                legend={aiQuestion(aspect)}
                name={`declare-${aspect}`}
                inline
                value={declaration?.answer ?? null}
                onChange={(answer) => void declare(aspect, answer)}
                options={DECLARATION_OPTIONS.map((option) => ({
                  value: option.answer,
                  label: option.choice,
                }))}
              />
            </div>
          );
        })}
        <ErrorText error={action.error} />
      </div>

      <div class="card">
        <h2>Details</h2>
        <form
          class="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void action.run(() =>
              store.updateSong({
                ...song,
                title: title.trim() || song.title,
                artist: artist.trim(),
                versionNote: note.trim(),
              }),
            );
          }}
        >
          <div class="grid-2">
            <TextField label="Title" name="title" value={title} onInput={setTitle} />
            <TextField label="Artist" name="artist" value={artist} onInput={setArtist} />
          </div>
          {song.versionKind !== "first" && (
            <TextField label="About this version" name="versionNote" value={note} onInput={setNote} />
          )}
          <div>
            <button type="submit" disabled={action.busy}>
              Save details
            </button>
          </div>
        </form>
      </div>

      {missingLenses(song).length > 0 && (
        <div class="card">
          <h2>Another part in this song?</h2>
          <p class="muted small">Add it on purpose, so the details for each part stay separate.</p>
          <div class="row">
            {missingLenses(song).map((lens) => (
              <button key={lens} type="button" onClick={() => void addLens(lens)}>
                {LENSES[lens].also}
              </button>
            ))}
          </div>
        </div>
      )}

      <div class="card">
        <h2>Share and keep</h2>
        <div class="row">
          <a class="button" href={href("song", song.id, "sheet")}>
            Printable split sheet
          </a>
          <button
            type="button"
            disabled={action.busy}
            onClick={() =>
              void action.run(() =>
                downloadKit(store, song, {
                  notes: kitExtras.includes("notes"),
                  storage: kitExtras.includes("storage"),
                }),
              )
            }
          >
            Download the Authoro Kit
          </button>
          <button type="button" class="danger" onClick={() => setConfirmDelete(true)}>
            Delete this song
          </button>
        </div>
        <p class="small muted" style={{ marginTop: "0.75rem" }}>
          The Authoro Kit is one zip with everything about this song and its versions: a summary you can
          print, the split sheets and stamp sheets, the files and paperwork, the history, and a fingerprint of
          every file. Send it to a lawyer, a manager or a collaborator. Everything in it is marked Author
          supplied. <a href={href("cloud")}>Register a song on Authoro</a>
        </p>
        <Checks
          legend="Also put in the kit"
          name="kitExtras"
          inline
          values={kitExtras}
          options={[
            { value: "notes", label: "My notes on people, paperwork and links" },
            { value: "storage", label: 'Where the files are stored ("Stored at" links)' },
          ]}
          onChange={setKitExtras}
        />
      </div>

      <Confirm
        open={confirmDelete}
        title={`Delete "${song.title}"?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          void action.run(async () => {
            await store.deleteSong(song.id);
            navigate();
          });
        }}
      >
        <p>
          This removes the song, its people and shares, materials and documents from this browser. The history
          keeps a line saying it was deleted.
        </p>
      </Confirm>
    </div>
  );
}

function PeopleShares({ song }: { song: Song }) {
  const { store, data } = useStore();
  const action = useAction();
  const sections = sectionsFor(song);
  const contributors = store.contributorsOf(song.id);
  const columns = (["compositionShare", "masterShare"] as ShareColumn[]).filter((column) =>
    column === "compositionShare" ? sections.compositionShares : sections.masterShares,
  );
  const initialShares = () =>
    Object.fromEntries(
      contributors.flatMap((contributor) =>
        columns.map((column) => [`${contributor.id}:${column}`, formatShare(contributor[column])]),
      ),
    );
  const signature = contributors.map((c) => `${c.id}:${c.compositionShare}:${c.masterShare}`).join();
  const [shares, setShares] = useResettable<Record<string, string>>(initialShares, signature);
  const [editing, setEditing] = useState<string | null>(null);
  const [role, setRole] = useState("");
  const [newRole, setNewRole] = useState("");
  const [aspects, setAspects] = useState<AspectId[]>([]);

  const parsed = (contributor: Contributor, column: ShareColumn) =>
    parseShare(shares[`${contributor.id}:${column}`] ?? "");
  const invalid = contributors.some((contributor) =>
    columns.some((column) => parsed(contributor, column) === undefined),
  );
  const excluded = song.representation ? [song.representation.preparedById] : [];

  return (
    <div class="card">
      <div class="section-head">
        <h2>People and shares</h2>
      </div>
      {columns.length > 0 && (
        <p class="muted small">
          Composition and master shares are separate. Each column must total exactly 100.00. Zero is allowed.
          A job title never sets a share.
        </p>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (invalid) return;
          void action.run(async () => {
            for (const column of columns) {
              await store.setShares(
                song.id,
                column,
                new Map(
                  contributors.map((contributor) => [contributor.id, parsed(contributor, column) ?? null]),
                ),
              );
            }
          });
        }}
      >
        <table data-testid="shares-table">
          <thead>
            <tr>
              <th>Person</th>
              <th>Role</th>
              <th>Worked on</th>
              {columns.map((column) => (
                <th key={column} class="num">
                  {SHARE_COLUMNS[column]} %
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {contributors.map((contributor) => (
              <tr key={contributor.id}>
                <td>
                  <a href={href("people", contributor.personId)}>
                    {personName(store.person(contributor.personId))}
                  </a>
                </td>
                <td>
                  {editing === contributor.id ? (
                    <input
                      type="text"
                      value={role}
                      maxLength={80}
                      aria-label="Role"
                      onInput={(event) => setRole((event.target as HTMLInputElement).value)}
                    />
                  ) : (
                    contributor.role
                  )}
                </td>
                <td class="small">
                  {editing === contributor.id ? (
                    <Checks
                      name={`aspects-${contributor.id}`}
                      values={aspects}
                      onChange={setAspects}
                      options={ASPECT_IDS.map((value) => ({ value, label: ASPECT_LABELS[value] }))}
                    />
                  ) : (
                    contributor.aspects.map((aspect) => ASPECT_LABELS[aspect]).join(", ")
                  )}
                </td>
                {columns.map((column) => (
                  <td key={column} class="num">
                    <input
                      class="share"
                      inputMode="decimal"
                      aria-label={`${SHARE_COLUMNS[column]} share for ${personName(store.person(contributor.personId))}`}
                      aria-invalid={parsed(contributor, column) === undefined}
                      value={shares[`${contributor.id}:${column}`] ?? ""}
                      placeholder="—"
                      onInput={(event) =>
                        setShares({
                          ...shares,
                          [`${contributor.id}:${column}`]: (event.target as HTMLInputElement).value,
                        })
                      }
                    />
                  </td>
                ))}
                <td class="num">
                  {editing === contributor.id ? (
                    <div class="row">
                      <button
                        type="button"
                        class="small"
                        onClick={() =>
                          void action.run(async () => {
                            await store.saveContributor({ ...contributor, role: role.trim(), aspects });
                            setEditing(null);
                          })
                        }
                      >
                        Done
                      </button>
                      <button
                        type="button"
                        class="small danger"
                        onClick={() => void action.run(() => store.deleteContributor(contributor.id))}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      class="small"
                      onClick={() => {
                        setEditing(contributor.id);
                        setRole(contributor.role);
                        setAspects(contributor.aspects);
                      }}
                    >
                      Edit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          {columns.length > 0 && contributors.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={3}>Totals</td>
                {columns.map((column) => {
                  const status = columnStatus(
                    contributors.map((contributor) => parsed(contributor, column) ?? null),
                  );
                  return (
                    <td key={column} class="num" data-testid={`total-${column}`}>
                      <span class={status.complete ? "chip accent" : "chip"}>{describeColumn(status)}</span>
                    </td>
                  );
                })}
                <td />
              </tr>
            </tfoot>
          )}
        </table>
        {columns.length > 0 && contributors.length > 0 && (
          <div class="row" style={{ marginTop: "0.75rem" }}>
            {columns.map((column) => (
              <button
                key={column}
                type="button"
                class="small"
                onClick={() => {
                  const split = splitEqually(contributors.length);
                  const next = { ...shares };
                  contributors.forEach(
                    (contributor, index) => (next[`${contributor.id}:${column}`] = formatShare(split[index])),
                  );
                  setShares(next);
                }}
              >
                Split {SHARE_COLUMNS[column].toLowerCase()} equally
              </button>
            ))}
            <span class="spacer" style={{ flex: 1 }} />
            <button type="submit" class="primary" disabled={invalid || action.busy}>
              Save shares
            </button>
          </div>
        )}
        {invalid && <p class="error-text">Use a number from 0 to 100 with at most two decimals.</p>}
      </form>
      <hr />
      <h3>Add someone</h3>
      <div class="stack">
        <TextField
          label="Their role"
          name="newRole"
          value={newRole}
          onInput={setNewRole}
          placeholder="e.g. Co-writer, Drummer, Mix engineer"
        />
        <PersonPicker
          label="Person"
          people={data.people}
          exclude={[...excluded, ...contributors.map((contributor) => contributor.personId)]}
          onPick={(choice) =>
            void action.run(async () => {
              const at = now();
              const person = "newName" in choice ? store.newPerson(choice.newName) : undefined;
              await store.saveContributor(
                {
                  id: newId("C"),
                  songId: song.id,
                  personId: person?.id ?? ("personId" in choice ? choice.personId : ""),
                  role: newRole.trim(),
                  aspects: [],
                  compositionShare: null,
                  masterShare: null,
                  createdAt: at,
                  updatedAt: at,
                },
                person,
              );
              setNewRole("");
            })
          }
        />
      </div>
      <ErrorText error={action.error} />
    </div>
  );
}

/** Edits one lens's details with a local copy and a Save button. */
function useSongEdit<T>(song: Song, pick: (song: Song) => T) {
  const { store } = useStore();
  const action = useAction();
  const [value, setValue] = useResettable<T>(() => pick(song), song.updatedAt);
  const save = (apply: (song: Song, value: T) => Song, summary?: string) =>
    action.run(() => store.updateSong(apply(song, value), summary));
  return { value, setValue, save, action };
}

function Composition({ song }: { song: Song }) {
  const details = song.songwriter ?? {
    wrote: "both" as const,
    withCowriters: false,
    publisherMode: "unknown" as const,
  };
  const edit = useSongEdit(song, () => details);
  const { store } = useStore();
  const [lyrics, setLyrics] = useResettable(() => song.lyrics?.text ?? "", song.lyrics?.contentHash);
  const lyricsAction = useAction();
  return (
    <div>
      {song.lenses.includes("songwriter") ? (
        <div class="card">
          <h2>Songwriting</h2>
          <div class="stack">
            <Choices
              legend="What was written"
              name="wrote"
              inline
              value={edit.value.wrote}
              onChange={(wrote) => edit.setValue({ ...edit.value, wrote })}
              options={[
                { value: "words", label: "The words" },
                { value: "music", label: "The music" },
                { value: "both", label: "Both" },
              ]}
            />
            <Choices
              legend="Publishing"
              name="publisherMode"
              inline
              value={edit.value.publisherMode}
              onChange={(publisherMode) => edit.setValue({ ...edit.value, publisherMode })}
              options={[
                { value: "publisher", label: "Has a publisher" },
                { value: "self", label: "Self-published" },
                { value: "unknown", label: "Not sure" },
              ]}
            />
            <div>
              <button
                type="button"
                onClick={() => void edit.save((current, songwriter) => ({ ...current, songwriter }))}
              >
                Save
              </button>
            </div>
            <ErrorText error={edit.action.error} />
          </div>
        </div>
      ) : (
        <div class="card">
          <h2>Composition</h2>
          <p>Music written as part of the production. Composition shares are on the People and shares tab.</p>
        </div>
      )}
      <div class="card">
        <h2>Lyrics</h2>
        <form
          class="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void lyricsAction.run(async () =>
              store.updateSong(
                { ...song, lyrics: await lyricsRecord(lyrics) },
                `Updated the lyrics of "${song.title}"`,
              ),
            );
          }}
        >
          <TextArea label="Lyrics" name="lyrics" rows={12} value={lyrics} onInput={setLyrics} />
          {song.lyrics && (
            <p class="hash" title={song.lyrics.textHash}>
              Text fingerprint {abbreviateHash(song.lyrics.textHash, 10, 6)}
            </p>
          )}
          <div>
            <button type="submit" disabled={lyricsAction.busy}>
              Save lyrics
            </button>
          </div>
          <ErrorText error={lyricsAction.error} />
        </form>
      </div>
    </div>
  );
}

const EMPTY_PERFORMER: NonNullable<Song["performer"]> = {
  setup: "solo",
  bandName: "",
  recordingOwner: "",
  released: false,
  releaseDate: "",
  labelOrDistributor: "",
  isrc: "",
  upc: "",
};

const EMPTY_PRODUCER: NonNullable<Song["producer"]> = {
  contributions: [],
  wroteMusic: false,
  deal: "not-agreed",
  dealDetail: "",
  beatLicence: "",
};

function Recording({ song }: { song: Song }) {
  const edit = useSongEdit(song, (current) => current.performer ?? EMPTY_PERFORMER);
  const p = edit.value;
  const set = (patch: Partial<typeof p>) => edit.setValue({ ...p, ...patch });
  return (
    <div class="card">
      <h2>Recording</h2>
      <div class="stack">
        {song.lenses.includes("performer") && (
          <Choices
            legend="Solo or band"
            name="setup"
            inline
            value={p.setup}
            onChange={(setup) => set({ setup })}
            options={[
              { value: "solo", label: "Solo" },
              { value: "band", label: "Band" },
            ]}
          />
        )}
        {p.setup === "band" && (
          <TextField
            label="Band name"
            name="bandName"
            value={p.bandName}
            onInput={(bandName) => set({ bandName })}
          />
        )}
        <TextField
          label="Who owns the recording"
          name="recordingOwner"
          value={p.recordingOwner}
          onInput={(recordingOwner) => set({ recordingOwner })}
        />
        {song.producer && (
          <p class="small muted">
            Production: {song.producer.contributions.join(", ") || "not set"}. Master shares are on the People
            and shares tab.
          </p>
        )}
        <div>
          <button
            type="button"
            onClick={() => void edit.save((current, performer) => ({ ...current, performer }))}
          >
            Save
          </button>
        </div>
        <ErrorText error={edit.action.error} />
      </div>
    </div>
  );
}

function Production({ song }: { song: Song }) {
  const edit = useSongEdit(song, (current) => current.producer ?? EMPTY_PRODUCER);
  const p = edit.value;
  const set = (patch: Partial<typeof p>) => edit.setValue({ ...p, ...patch });
  return (
    <div class="card">
      <h2>Production</h2>
      <div class="stack">
        <Checks
          legend="Contributed"
          name="contributions"
          inline
          values={p.contributions}
          onChange={(contributions) => set({ contributions })}
          options={PRODUCER_CONTRIBUTIONS.map((value) => ({
            value,
            label: value[0]!.toUpperCase() + value.slice(1),
          }))}
        />
        <Choices
          legend="Wrote any of the music"
          name="wroteMusic"
          inline
          value={p.wroteMusic ? "yes" : "no"}
          onChange={(choice) => set({ wroteMusic: choice === "yes" })}
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
        />
        <SelectField
          label="Deal on the recording"
          name="deal"
          value={p.deal}
          onChange={(deal) => set({ deal })}
          options={DEALS.map(
            (deal) =>
              [
                deal,
                {
                  share: "Share of the master",
                  points: "Points",
                  "flat-fee": "Flat fee",
                  "work-for-hire": "Work for hire",
                  "not-agreed": "Not agreed yet",
                }[deal],
              ] as const,
          )}
        />
        <TextField
          label="Deal details"
          name="dealDetail"
          value={p.dealDetail}
          onInput={(dealDetail) => set({ dealDetail })}
        />
        <TextArea
          label="Beat licence"
          name="beatLicence"
          rows={3}
          maxLength={500}
          value={p.beatLicence}
          onInput={(beatLicence) => set({ beatLicence })}
        />
        <p class="small muted">Stems and bounces live under Materials.</p>
        <div>
          <button
            type="button"
            onClick={() => void edit.save((current, producer) => ({ ...current, producer }))}
          >
            Save
          </button>
        </div>
        <ErrorText error={edit.action.error} />
      </div>
    </div>
  );
}

function Samples({ song }: { song: Song }) {
  const edit = useSongEdit(song, (current) => current.samples ?? { answer: "unsure" as const, note: "" });
  return (
    <div class="card">
      <h2>Samples</h2>
      <p class="muted small">Recorded as given. The split sheet prints this answer.</p>
      <div class="stack">
        <Choices
          legend="Samples, interpolations, loops or packs"
          name="samples"
          inline
          value={song.samples ? edit.value.answer : null}
          onChange={(answer) => edit.setValue({ ...edit.value, answer })}
          options={[
            { value: "no", label: "No" },
            { value: "yes", label: "Yes" },
            { value: "unsure", label: "Not sure" },
          ]}
        />
        <TextArea
          label="Details"
          name="samplesNote"
          rows={3}
          maxLength={1000}
          value={edit.value.note}
          onInput={(note) => edit.setValue({ ...edit.value, note })}
        />
        <div>
          <button
            type="button"
            onClick={() => void edit.save((current, samples) => ({ ...current, samples }))}
          >
            Save
          </button>
        </div>
        <ErrorText error={edit.action.error} />
      </div>
    </div>
  );
}

function Society({ song, scope }: { song: Song; scope: "full" | "neighbouring" | null }) {
  const { store } = useStore();
  const people = [...new Set(store.contributorsOf(song.id).map((contributor) => contributor.personId))].map(
    (id) => store.person(id)!,
  );
  return (
    <div class="card">
      <h2>{scope === "neighbouring" ? "Neighbouring rights" : "Society and publisher"}</h2>
      <p class="muted small">
        These details belong to each person, so they're filled in for every song. Edit them in People.
      </p>
      <table>
        <thead>
          <tr>
            <th>Person</th>
            {scope === "full" && (
              <>
                <th>Society</th>
                <th>IPI</th>
                <th>Publisher</th>
              </>
            )}
            <th>Neighbouring-rights society</th>
          </tr>
        </thead>
        <tbody>
          {people.filter(Boolean).map((person) => (
            <tr key={person.id}>
              <td>
                <a href={href("people", person.id)}>{personName(person)}</a>
              </td>
              {scope === "full" && (
                <>
                  <td>{person.society || "—"}</td>
                  <td>{person.ipi || "—"}</td>
                  <td>{person.publisher || "—"}</td>
                </>
              )}
              <td>{person.neighbouringSociety || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Release({ song }: { song: Song }) {
  const edit = useSongEdit(song, (current) => current.performer ?? EMPTY_PERFORMER);
  const p = edit.value;
  const set = (patch: Partial<typeof p>) => edit.setValue({ ...p, ...patch });
  return (
    <div class="card">
      <h2>Release and distributor</h2>
      <div class="stack">
        <Choices
          legend="Released"
          name="released"
          inline
          value={p.released ? "yes" : "no"}
          onChange={(choice) => set({ released: choice === "yes" })}
          options={[
            { value: "yes", label: "Released" },
            { value: "no", label: "Not yet" },
          ]}
        />
        <div class="grid-2">
          <TextField
            label="Release date"
            type="date"
            name="releaseDate"
            value={p.releaseDate}
            onInput={(releaseDate) => set({ releaseDate })}
          />
          <TextField
            label="Label or distributor"
            name="labelOrDistributor"
            value={p.labelOrDistributor}
            onInput={(labelOrDistributor) => set({ labelOrDistributor })}
          />
          <TextField
            label="ISRC"
            name="isrc"
            maxLength={15}
            value={p.isrc}
            onInput={(isrc) => set({ isrc })}
          />
          <TextField label="UPC" name="upc" maxLength={14} value={p.upc} onInput={(upc) => set({ upc })} />
        </div>
        <div>
          <button
            type="button"
            onClick={() => void edit.save((current, performer) => ({ ...current, performer }))}
          >
            Save
          </button>
        </div>
        <ErrorText error={edit.action.error} />
      </div>
    </div>
  );
}

const ATTRIBUTE_TYPE_LABELS: Record<AttributeType, string> = {
  text: "Text",
  audio: "Audio",
  image: "Image",
  video: "Video",
  file: "Other file",
};
const ACCEPT: Record<AttributeType, string | undefined> = {
  text: undefined,
  audio: "audio/*",
  image: "image/*",
  video: "video/*",
  file: undefined,
};

/** A short list of what's worth keeping for each song, folded away until opened. */
function KeepGuide() {
  return (
    <details class="guide" data-testid="keep-guide">
      <summary>What to keep for each song</summary>
      <ul>
        <li>
          The first recordings, as files. Screenshot their dates on the device, then copy them without
          re-exporting.
        </li>
        <li>Lyric drafts and notes, with their dates.</li>
        <li>If you used a generator: your plan and its receipts, and the date of each download.</li>
        <li>The downloads as they came, and the stems you used.</li>
        <li>Your session file at each milestone, not only the last.</li>
        <li>Registrations: the number, the date, and whether each covers the song, the recording or both.</li>
        <li>
          Where each version was published, and what listeners could do there: stream, download or remix.
        </li>
        <li>Agreements and split sheets, signed.</li>
      </ul>
      <p class="small muted">
        Every file you add here is fingerprinted on this device. Registrations and agreements go under Outside
        documents, and where a version was published under Links.
      </p>
    </details>
  );
}

/** Questions worth answering before an agreement is signed, folded away until opened. */
function SignGuide() {
  return (
    <details class="guide" data-testid="sign-guide">
      <summary>Before you sign</summary>
      <p class="small muted">
        For a distributor, a sync agency, a publisher or an administrator. Get the answers in writing.
      </p>
      <ol>
        <li>Is it exclusive? For which uses, which territories and how long?</li>
        <li>Does it cover the song, the recording, or both? Does it take publishing administration?</li>
        <li>Do you keep ownership, or does it take your masters or your copyright?</li>
        <li>What's the fee or commission, and does it continue after you leave?</li>
        <li>Does it accept music made with a generator? What must you declare, and how?</li>
        <li>What do you promise about ownership, and who pays if a claim comes in?</li>
        <li>
          Who registers the recording with Content ID or similar systems, and how are false matches handled?
        </li>
        <li>How do you leave, and what happens to releases and placements already out?</li>
        <li>Which records does it need from you?</li>
        <li>Has everyone on the song agreed, in writing?</li>
      </ol>
      <p class="small muted">
        Keep the answers with the agreement. This isn't legal advice: for a large deal, ask a lawyer.
      </p>
    </details>
  );
}

function Materials({ song }: { song: Song }) {
  const { store } = useStore();
  const action = useAction();
  const [label, setLabel] = useState("");
  const [type, setType] = useState<AttributeType>("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<PreparedFile | null>(null);
  const attributes = store.attributesOf(song.id);
  const ready = label.trim() !== "" && (type === "text" ? text.trim() !== "" : file !== null);
  return (
    <div class="card">
      <h2>Materials</h2>
      <p class="muted small">
        Anything else you want to keep with this song: notes, voice memos, artwork, video. Files stay in this
        browser.
      </p>
      <KeepGuide />
      {attributes.length === 0 && <p class="muted">Nothing here yet.</p>}
      {attributes.map((attribute) => {
        const media = store.media(attribute.mediaId);
        return (
          <div class="media-item" key={attribute.id} data-testid="material">
            <div class="row" style={{ justifyContent: "space-between" }}>
              <strong>{attribute.label}</strong>
              <div class="row">
                <span class="chip">{ATTRIBUTE_TYPE_LABELS[attribute.type]}</span>
                <button
                  type="button"
                  class="small danger"
                  onClick={() => void action.run(() => store.deleteAttribute(attribute.id))}
                >
                  Remove
                </button>
              </div>
            </div>
            {attribute.type === "text" && <p style={{ whiteSpace: "pre-wrap" }}>{attribute.text}</p>}
            {media && <MediaPreview media={media} />}
            <SourceList
              compact
              target={{ store: "attributes", id: attribute.id }}
              sources={attribute.sources}
              about={attribute.label}
              media={media}
            />
          </div>
        );
      })}
      <hr />
      <h3>Add something</h3>
      <form
        class="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!ready) return;
          void action.run(async () => {
            await store.addAttribute({
              songId: song.id,
              label: label.trim(),
              type,
              text: type === "text" ? text : "",
              file: type === "text" ? undefined : file!,
            });
            setLabel("");
            setText("");
            setFile(null);
          });
        }}
      >
        <div class="grid-2">
          <TextField
            label="Label"
            name="attributeLabel"
            required
            value={label}
            onInput={setLabel}
            placeholder="e.g. Chord chart, Cover art"
            maxLength={80}
          />
          <SelectField
            label="Type"
            name="attributeType"
            value={type}
            onChange={(next) => {
              setType(next);
              setFile(null);
            }}
            options={ATTRIBUTE_TYPES.map((value) => [value, ATTRIBUTE_TYPE_LABELS[value]] as const)}
          />
        </div>
        {type === "text" ? (
          <TextArea label="Text" name="attributeText" rows={4} value={text} onInput={setText} required />
        ) : (
          <>
            <FilePicker label="File" name="attributeFile" accept={ACCEPT[type]} onPicked={setFile} />
            {file && (
              <p class="small">
                {file.media.name} <Fingerprint media={file.media} />
              </p>
            )}
          </>
        )}
        <div>
          <button type="submit" class="primary" disabled={!ready || action.busy}>
            Add
          </button>
        </div>
        <ErrorText error={action.error} />
      </form>
    </div>
  );
}

function Documents({ song }: { song: Song }) {
  const { store } = useStore();
  const action = useAction();
  const blank = () => ({
    company: "",
    kind: "society" as OutsideDocument["kind"],
    reference: "",
    date: "",
    note: "",
  });
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState<PreparedFile | null>(null);
  const documents = store.documentsOf(song.id);
  return (
    <div class="card">
      <h2>Outside documents</h2>
      <p class="muted small">
        Paperwork from the companies you work with: society registrations, distributor confirmations,
        publishing and label agreements. Each one is labelled <Supplied />: the tracker keeps your copy, it
        doesn't confirm it with the company.
      </p>
      <SignGuide />
      {documents.length === 0 && <p class="muted">No documents yet.</p>}
      {documents.map((document) => {
        const media = store.media(document.mediaId);
        return (
          <div class="media-item" key={document.id} data-testid="document">
            <div class="row" style={{ justifyContent: "space-between" }}>
              <strong>
                {document.company} · {DOCUMENT_KIND_LABELS[document.kind]}
              </strong>
              <div class="row">
                <Supplied />
                <button
                  type="button"
                  class="small danger"
                  onClick={() => void action.run(() => store.deleteDocument(document.id))}
                >
                  Remove
                </button>
              </div>
            </div>
            <div class="small muted">
              {[
                document.reference && `Reference ${document.reference}`,
                document.date && formatDate(document.date),
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {document.note && <p class="small">{document.note}</p>}
            {media && <MediaPreview media={media} />}
            <SourceList
              compact
              target={{ store: "documents", id: document.id }}
              sources={document.sources}
              about={`the ${document.company} document`}
            />
          </div>
        );
      })}
      <hr />
      <h3>Add a document</h3>
      <form
        class="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.company.trim()) return;
          void action.run(async () => {
            const at = now();
            await store.saveDocument(
              {
                id: newId("D"),
                songId: song.id,
                company: form.company.trim(),
                kind: form.kind,
                reference: form.reference.trim(),
                date: form.date,
                mediaId: null,
                note: form.note.trim(),
                sources: [],
                createdAt: at,
                updatedAt: at,
              },
              file ?? undefined,
            );
            setForm(blank());
            setFile(null);
          });
        }}
      >
        <div class="grid-2">
          <TextField
            label="Company"
            name="company"
            required
            value={form.company}
            onInput={(company) => setForm({ ...form, company })}
            maxLength={160}
          />
          <SelectField
            label="Kind"
            name="kind"
            value={form.kind}
            onChange={(kind) => setForm({ ...form, kind })}
            options={DOCUMENT_KINDS.map((kind) => [kind, DOCUMENT_KIND_LABELS[kind]] as const)}
          />
          <TextField
            label="Their reference"
            name="reference"
            value={form.reference}
            onInput={(reference) => setForm({ ...form, reference })}
            maxLength={120}
          />
          <TextField
            label="Date"
            type="date"
            name="date"
            value={form.date}
            onInput={(date) => setForm({ ...form, date })}
          />
        </div>
        <FilePicker label="File" name="documentFile" onPicked={setFile} />
        {file && (
          <p class="small">
            {file.media.name} <Fingerprint media={file.media} />
          </p>
        )}
        <TextArea
          label="Note"
          name="documentNote"
          rows={3}
          maxLength={2000}
          value={form.note}
          onInput={(note) => setForm({ ...form, note })}
        />
        <div>
          <button type="submit" class="primary" disabled={!form.company.trim() || action.busy}>
            Add document
          </button>
        </div>
        <ErrorText error={action.error} />
      </form>
    </div>
  );
}

function Links({ song }: { song: Song }) {
  return (
    <div class="card">
      <div class="row" style={{ justifyContent: "space-between" }}>
        <h2>Links</h2>
        <Supplied />
      </div>
      <p class="muted small">
        Where this song lives outside the tracker: the tools it was made, mixed and mastered with, where it's
        stored, and where it's out in the world, each with a link back. The tracker keeps your words and the
        link; it never opens or checks them. Files and documents have their own, under each one.
      </p>
      {song.sources.length === 0 && <p class="muted">No links yet.</p>}
      <SourceList target={{ store: "songs", id: song.id }} sources={song.sources} about={`"${song.title}"`} />
    </div>
  );
}

function Versions({ song }: { song: Song }) {
  const { store } = useStore();
  const action = useAction();
  const [kind, setKind] = useState<Exclude<VersionKind, "first">>("demo");
  const [note, setNote] = useState("");
  const versions = store.versionsOf(song.id);
  return (
    <div class="card">
      <h2>Versions</h2>
      <p class="muted small">
        Each version is its own record, tied to the first version. A new version starts with this one's
        details and people; declarations start as not stated.
      </p>
      <ul class="history" data-testid="versions">
        {versions.map((version) => (
          <li key={version.id} class="row" style={{ justifyContent: "space-between" }}>
            <span>
              {version.id === song.id ? (
                <strong>{version.title}</strong>
              ) : (
                <a href={href("song", version.id)}>{version.title}</a>
              )}{" "}
              <span class="chip">{VERSION_LABELS[version.versionKind]}</span>{" "}
              {version.versionNote && <span class="muted small">{version.versionNote}</span>}
            </span>
            <span class="small muted">{formatDate(version.createdAt)}</span>
          </li>
        ))}
      </ul>
      <hr />
      <h3>Create a version</h3>
      <form
        class="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void action.run(async () => {
            const created = await store.createVersion(song.id, kind, note.trim());
            setNote("");
            navigate("song", created.id);
          });
        }}
      >
        <div class="grid-2">
          <SelectField
            label="Kind"
            name="versionKind"
            value={kind}
            onChange={setKind}
            options={VERSION_KINDS.filter(
              (value): value is Exclude<VersionKind, "first"> => value !== "first",
            ).map((value) => [value, VERSION_LABELS[value]] as const)}
          />
          <TextField
            label="About this version"
            name="versionNote"
            value={note}
            onInput={setNote}
            placeholder="e.g. Acoustic, Spanish lyrics"
          />
        </div>
        <div>
          <button type="submit" class="primary" disabled={action.busy}>
            Create version
          </button>
        </div>
        <ErrorText error={action.error} />
      </form>
    </div>
  );
}

function History({ song, total }: { song: Song; total: number }) {
  const { store } = useStore();
  const entries = store.historyOf(song.id);
  return (
    <div class="card">
      <h2>History</h2>
      <p class="muted small">
        Every change is added to a hash-chained log that can't be edited. This song has {entries.length} of
        the {total} entries. Check the whole chain under <a href={href("data")}>Your data</a>.
      </p>
      <ol class="history" data-testid="history">
        {[...entries].reverse().map((entry) => (
          <li key={entry.seq}>
            <div class="row" style={{ justifyContent: "space-between" }}>
              <span>{entry.summary}</span>
              <span class="small muted">{formatDateTime(entry.at)}</span>
            </div>
            <span class="hash">
              #{entry.seq} · {abbreviateHash(entry.hash, 8, 4)}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
