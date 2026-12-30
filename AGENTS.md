# Authoro: notes for contributors and coding agents

This repository holds the open parts of Authoro: the protocol library `@authoro/core`, the free offline Authoro Works Tracker (the Song Tracker until 0.5.0), and the authoro.net website. The hosted registry is a separate service and is not in this repository.

## Product rules the code must respect

- **Evidence, not verdicts.** Never write copy or code that says a work is "human-written", "AI-generated", "original", "certified" or "verified", and never compute a trust score. Describe concrete claims and who made them. Use the vocabulary in `packages/core/src/evidence.ts`. `scripts/check-wording.mjs` fails the build on banned wording.
- **Attribute every claim.** Anything the person using a tool supplies is labelled "Author supplied". A third-party claim is "Reported by X", and only the registry shows those. Never present an unverified submission as a fact.
- **AI wording is a declaration.** Say what a named person declared ("Declared by Sam: AI-assisted"), using the labels in `CREATION_METHODS` and `AI_LEVELS`. Never infer or estimate AI use, and never show it as a percentage or add it into one figure. One drawing may show an amount: a SplitMark strip is part filled to the level the artist picked from a fixed list (none, very little, little, moderate, heavy, very heavy, all), never a measurement. On the website, a platform's own term or a title that contains "AI" may be quoted inside `<q>` or an element marked `data-quoted`; the wording check exempts quotations from the AI rule only, so verdict words are still caught inside them.
- **Humans finalize.** Tools may prepare a registration, but only the authenticated author can complete it, on the registry.
- **Nothing is silently rewritten.** History logs are append-only. Corrections are new entries.
- **Proof without surveillance.** Fingerprint files on the person's own device. The Works Tracker and the website make no network requests to Authoro or anyone else: no analytics, no cookies, no fonts or scripts from other hosts.
- **Public lookup stays free.** Resolving a public record and checking a document against it are never paywalled.

## Codebase

- pnpm monorepo. Node 22, pnpm 10. Everything is Apache-2.0. The Authoro name, seal and mark are trademarks (see `TRADEMARKS.md`).
- `packages/core` must stay framework-free and isomorphic: Web Crypto, no Node APIs. Changes to `authoro-text/1` canonicalization or any `authoro-*` schema need a new version identifier, never an edit to the old one.
- `packages/splitmark` is the one drawing of the SplitMark, used by the tracker and the site. Change it there, never in a copy, and look at every size in light and dark afterwards.
- `apps/tracker` is the Works Tracker: Preact + TypeScript, built by Vite into one self-contained HTML file. No workers, no network, no external assets. Data stays in the browser's IndexedDB; backups are `.zip` files the person keeps.
- `apps/site` is the static website (Astro 6, no client framework). Fonts are self-hosted, and Astro writes a content security policy into each page. Shared links and names live in `apps/site/src/site.ts`.
- `scripts/build-all.mjs` builds the tracker, copies it into the site at `/app/` with the manifest and icons from `apps/tracker/hosted` (`scripts/host-tracker.mjs` adds them to the page's head and policy; the downloaded file never gets them), builds the site, then runs the size, link and wording checks. `pnpm check:site` then opens every page in Chromium and fails on console errors, policy violations or outside requests.
- The demo video, its poster and the README GIF come from `pnpm demo` (`scripts/record-demo.mjs`, needs ffmpeg and gifsicle); the link-preview image comes from `pnpm og`, and the tracker's app icons from `pnpm icons`. Rerun them when the tracker's look changes, and commit the results.
- Tracker releases come from tags `tracker-vX.Y.Z` (`.github/workflows/release.yml`), which must match `apps/tracker/package.json` and have a section in `apps/tracker/CHANGELOG.md`. The site and README link to `releases/latest`, so release anything else here with `--latest=false`.
- Add `SPDX-License-Identifier: Apache-2.0` to the top of new source files.
- Checks before pushing: `pnpm format:check && pnpm typecheck && pnpm test && pnpm build && pnpm check:site`.
