// SPDX-License-Identifier: Apache-2.0
import { personName } from "../db/store";
import { stampAspects } from "../model/aspects";
import { LENSES } from "../model/lenses";
import { href, useAction, useRoute, useStore } from "./app-state";
import { CloudInfo } from "./CloudInfo";
import { MiniStamps, Seal } from "./components";
import { backupLabel, backupNow, DataPanel } from "./DataPanel";
import { Interview } from "./Interview";
import { ImportSong } from "./ImportSong";
import { PeopleList, PersonPage } from "./People";
import { VERSION_LABELS } from "./shared";
import { SongPage } from "./SongPage";
import { SplitSheetPage } from "./SplitSheet";
import { Setup, Welcome } from "./Start";

function TopBar({ route }: { route: string[] }) {
  const { store, data } = useStore();
  const action = useAction();
  const backup = backupLabel(data.profile?.lastBackupAt ?? null);
  const current = route[0] ?? "";
  return (
    <header class="topbar">
      <a class="brand" href={href()}>
        <Seal />
        <span>Song Tracker</span>
      </a>
      {data.profile && (
        <nav aria-label="Main">
          <a href={href()} aria-current={current === "" || current === "song" ? "page" : undefined}>
            Songs
          </a>
          <a href={href("people")} aria-current={current === "people" ? "page" : undefined}>
            People
          </a>
          <a href={href("data")} aria-current={current === "data" ? "page" : undefined}>
            Your data
          </a>
        </nav>
      )}
      <span class="spacer" />
      {data.profile && (
        <>
          <a
            href={href("data")}
            class={backup.stale ? "backup-status stale" : "backup-status"}
            data-testid="backup-status"
          >
            {backup.text}
          </a>
          <button
            type="button"
            class="small"
            disabled={action.busy}
            onClick={() => void action.run(() => backupNow(store))}
          >
            {action.busy ? "Preparing…" : "Back up"}
          </button>
        </>
      )}
    </header>
  );
}

function SongList() {
  const { store, data } = useStore();
  const firstVersions = data.songs.filter((song) => song.firstVersionId === null).reverse();
  const representative = data.profile?.mode === "representative";
  return (
    <div>
      <div class="section-head">
        <h1>Songs</h1>
        <div class="row">
          <ImportSong />
          <a class="button primary" href={href("new")} data-testid="new-song">
            New song
          </a>
        </div>
      </div>
      {firstVersions.length === 0 ? (
        <div class="card">
          <h2>No songs yet</h2>
          <p class="muted">
            Add your first song. The tracker asks a few questions about your part in it, then keeps the record
            here.
          </p>
          <a class="button primary" href={href("new")}>
            Add a song
          </a>
        </div>
      ) : (
        <div class="song-list">
          {firstVersions.map((song) => {
            const versions = store.versionsOf(song.id);
            return (
              <a class="song-card" key={song.id} href={href("song", song.id)} data-testid="song-card">
                <div class="grow">
                  <div class="title">{song.title}</div>
                  <div class="row small muted">
                    {song.artist && <span>{song.artist}</span>}
                    {song.lenses.map((lens) => (
                      <span class="chip" key={lens}>
                        {LENSES[lens].short}
                      </span>
                    ))}
                    {representative && song.representation && (
                      <span>for {personName(store.person(song.representation.clientId))}</span>
                    )}
                    <span>
                      {versions.length > 1 ? `${versions.length} versions` : VERSION_LABELS[song.versionKind]}
                    </span>
                  </div>
                </div>
                <MiniStamps
                  song={song}
                  aspects={stampAspects(song)}
                  contributors={store.contributorsOf(song.id)}
                />
              </a>
            );
          })}
        </div>
      )}
      <p class="footer-note">
        Everything here stays in this browser and is labelled Author supplied.{" "}
        <a href={href("cloud")}>Register a song on Authoro</a>
      </p>
    </div>
  );
}

export function App() {
  const { data } = useStore();
  const route = useRoute();
  const [page, id, sub] = route;

  let content;
  if (!data.profile) {
    content = page === "setup" ? <Setup /> : <Welcome />;
  } else if (page === "new") {
    content = <Interview />;
  } else if (page === "song" && id && sub === "sheet") {
    content = <SplitSheetPage songId={id} />;
  } else if (page === "song" && id) {
    content = <SongPage songId={id} section={sub} />;
  } else if (page === "people" && id) {
    content = <PersonPage personId={id} />;
  } else if (page === "people") {
    content = <PeopleList />;
  } else if (page === "data") {
    content = <DataPanel />;
  } else if (page === "cloud") {
    content = <CloudInfo />;
  } else {
    content = <SongList />;
  }

  return (
    <>
      <TopBar route={route} />
      <main>{content}</main>
    </>
  );
}
