# Contributing

Thanks for helping. Issues and pull requests are welcome.

## Before you start

- Read [`AGENTS.md`](./AGENTS.md). Its product rules apply to every change, including copy: Authoro records who said what and never issues verdicts about a work.
- For anything larger than a small fix, open an issue first so we can agree on the approach.

## Setting up

Requirements: Node 22 and pnpm 10 (`corepack enable` gives you the right pnpm).

```bash
pnpm install
pnpm test        # unit tests
pnpm build       # tracker, site, size and wording checks
```

The tracker's development server is `pnpm --filter @authoro/tracker dev`, and the site's is `pnpm --filter @authoro/site dev`.

## Pull requests

- Run `pnpm format:check && pnpm typecheck && pnpm test && pnpm build` before pushing. CI runs the same.
- Keep each pull request to one change, and explain why in the description.
- New source files start with `SPDX-License-Identifier: Apache-2.0`.
- By contributing you agree that your contribution is licensed under Apache-2.0, as set out in section 5 of the [licence](./LICENSE).
