# Authoro

**The record behind the work.** Authoro keeps a record of who made what, and who says so. This repository holds its open parts:

- **Authoro Song Tracker**: a free, offline app for songwriters, producers, performers and the people who represent them. It keeps your songs, versions, splits, media and paperwork on your own machine. _First release coming soon._
- **`@authoro/core`**: the open protocol library behind Authoro records: identifiers, document fingerprints, evidence vocabulary, Proof Envelope schemas and verification. Runs in browsers and Node.
- **[authoro.net](https://authoro.net)**: the website.

## Repository layout

| Path                               | What                                                                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [`packages/core`](./packages/core) | `@authoro/core`: IDs, `authoro-text/1` fingerprints, evidence vocabulary, Proof Envelope and attestation schemas.           |
| [`apps/tracker`](./apps/tracker)   | Authoro Song Tracker. Builds to one self-contained HTML file.                                                               |
| [`apps/site`](./apps/site)         | The authoro.net website, a static site deployed to GitHub Pages.                                                            |
| [`scripts`](./scripts)             | Build, size and wording checks, and the demo recorder.                                                                      |
| [`assets/brand`](./assets/brand)   | The Authoro seal and letter mark. These are trademarks, not covered by the code licence: see [TRADEMARKS](./TRADEMARKS.md). |

## Building

Requirements: Node 22 and pnpm 10.

```bash
pnpm install
pnpm test     # unit tests
pnpm build    # tracker, site, size and wording checks
```

## Licence

All code here is [Apache-2.0](./LICENSE). The Authoro name, seal and mark are trademarks: see [TRADEMARKS.md](./TRADEMARKS.md). Security reports: see [SECURITY.md](./SECURITY.md).
