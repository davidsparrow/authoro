# authoro.net

The Authoro website: a static Astro site, deployed to GitHub Pages from `main` by `.github/workflows/pages.yml`.

- `pnpm --filter @authoro/site dev` serves it locally. The Works Tracker at `/app/` only appears after a full `pnpm build` from the repository root, which builds the tracker and copies it into `public/app/`.
- Pages live in `src/pages`, shared links and names in `src/site.ts`. The site sets no cookies, runs no analytics and loads nothing from other hosts; keep it that way.
- Two typefaces: Newsreader for headings and Lato for everything else (`--serif` and `--sans` in `src/styles/global.css`). `pnpm check:site` fails if a page sets text in any other, apart from code in the system's monospace.
- `public/media/` holds the tracker demo (`pnpm demo`) and `public/og.png` the link-preview image (`pnpm og`).
- Terms and Privacy name the operator, IndieEra, and California law. Those details and the "last updated" date live in `LEGAL` in `src/site.ts`: change the date whenever either page changes.
