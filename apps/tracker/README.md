# Authoro Works Tracker

A free, offline record of your work, starting with songs: versions, people and shares, media, and the paperwork from the companies you work with. One HTML file. Your data stays in your browser; nothing is sent anywhere.

```bash
pnpm --filter @authoro/tracker dev     # development server
pnpm --filter @authoro/tracker build   # dist/authoro-works-tracker.html
pnpm --filter @authoro/tracker test    # unit tests
pnpm --filter @authoro/tracker e2e     # Chromium, Firefox and WebKit, file:// and http
```

The end-to-end tests need the browsers once: `pnpm --filter @authoro/tracker exec playwright install chromium firefox webkit`.

## How it's built

| Path                     | What                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `src/model/`             | The `authoro-tracker/3` schema, share maths, lenses, the SplitMark, history chain, backups. |
| `src/db/`                | IndexedDB storage. Every change and its history entry are written in one transaction.       |
| `src/splitmark-sheet.ts` | The SplitMark sheet in an Authoro Kit.                                                      |
| `src/db/import-song.ts`  | Turns a checked song file into the records a new song needs.                                |
| `src/cloud-draft.ts`     | What the registry would need to prepare (never finalize) a registration of a song.          |
| `src/ui/`                | The Preact interface.                                                                       |

- **Single file.** Vite and `vite-plugin-singlefile` inline the script, styles, fonts (a Latin subset of Newsreader, and the website's Lato) and the seal. A Content Security Policy allows only that one script, by hash, and `connect-src 'none'`.
- **Storage.** IndexedDB (still named `authoro-song-tracker`, from before the rename, so no one's records are left behind), with file bytes stored as `ArrayBuffer` (WebKit refuses `Blob`s). Files up to 100 MB get a SHA-256 fingerprint from `@authoro/core`; larger files are stored but marked "not fingerprinted".
- **Backups.** `authoro-backup-YYYY-MM-DD.zip`: `manifest.json` (every file's SHA-256), `data.json`, `media/` and `README.txt`. Import re-checks every hash, the schema, the references and the history chain before it asks to replace anything.
- **Song files.** `name.authoro-song.zip` (`authoro-song-file/2`; version 1 still opens): `manifest.json`, `song.json` and `files/`. One song described without ids or history, written by another tool such as `skills/authoro/scripts/song_file.py`. The tracker checks it like a backup, shows what it says, and adds it as a new song; it never replaces anything. The format is described in `skills/authoro/references/song-file.md`.
- **SplitMark.** `packages/splitmark` draws it, and `src/model/splitmark.ts` says what a song's record puts in it. The level for each part comes from core's `AI_LEVELS` and is always the artist's own pick. Answers from before model 3 stay in `aspects`, unread by the mark and shown word for word (`src/model/earlier-answers.ts`). The store clears a tick whenever the shares or people it was about change.
- **Wording.** Declarations use core's `AI_LEVELS` and `CREATION_METHODS` words and are always "Author supplied". `scripts/check-wording.mjs` fails the build on verdict words.
