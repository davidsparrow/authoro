# Authoro

**The record behind the work.** Authoro keeps a record of who made what, and who says so. Find out more at [authoro.net](https://authoro.net).

## Authoro Works Tracker

A free, offline record of your work, starting with songs: the versions, the people, the splits, the files and the paperwork. One HTML file, no account, and nothing is sent anywhere.

<p align="center">
  <img src="assets/demo/works-tracker-demo.gif" width="800" alt="The Works Tracker in use: answering a few questions, adding a song with a co-writer and a voice memo, then opening its split sheet. Made-up names.">
</p>

<p align="center">
  <a href="https://github.com/davidsparrow/authoro/releases/latest/download/authoro-works-tracker.html"><strong>⬇ Download the Works Tracker</strong></a>
  &nbsp;·&nbsp;
  <a href="https://authoro.net/app/">Open it in your browser</a>
  &nbsp;·&nbsp;
  <a href="https://authoro.net/works-tracker/">How it works</a>
</p>

Open the downloaded file in Chrome, Edge, Firefox or Safari. Your records stay in that browser's storage on your computer, so make a backup from the tracker now and then. Each release lists the file's SHA-256 checksum, and the [changelog](./apps/tracker/CHANGELOG.md) says what changed.

## What's here

- **Authoro Works Tracker** (the Song Tracker until 0.5.0): a free, offline record of your work, on your own machine. Songs come first, for songwriters, producers, performers and the people who represent them, with their versions, splits, media and paperwork; other kinds of work follow.
- **`@authoro/core`**: the open protocol library behind Authoro records: identifiers, document fingerprints, evidence vocabulary, Proof Envelope schemas and verification. Runs in browsers and Node.
- **[authoro.net](https://authoro.net)**: the website.

## Repository layout

| Path                                         | What                                                                                                                        |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [`packages/core`](./packages/core)           | `@authoro/core`: IDs, `authoro-text/1` fingerprints, evidence vocabulary, Proof Envelope and attestation schemas.           |
| [`packages/splitmark`](./packages/splitmark) | The one drawing of the SplitMark, used by the tracker and the site.                                                         |
| [`apps/tracker`](./apps/tracker)             | Authoro Works Tracker. Builds to one self-contained HTML file.                                                              |
| [`apps/site`](./apps/site)                   | The authoro.net website, a static site deployed to GitHub Pages.                                                            |
| [`scripts`](./scripts)                       | The build, its size, link, wording and site checks, and the demo and link-preview recorders.                                |
| [`assets/brand`](./assets/brand)             | The Authoro seal and letter mark. These are trademarks, not covered by the code licence: see [TRADEMARKS](./TRADEMARKS.md). |

## Building

Requirements: Node 22 and pnpm 10.

```bash
pnpm install
pnpm test     # unit tests
pnpm build    # tracker, site, size, link and wording checks
pnpm check:site   # opens every page in Chromium (after pnpm build)
```

Releases: bump the version in `apps/tracker/package.json` (the tracker reads it from there), add a section to `apps/tracker/CHANGELOG.md`, then push a tag `tracker-vX.Y.Z`. The release workflow builds and publishes the file and its checksum.

## Licence

All code here is [Apache-2.0](./LICENSE). The Authoro name, seal and mark are trademarks: see [TRADEMARKS.md](./TRADEMARKS.md). Security reports: see [SECURITY.md](./SECURITY.md).
