# authoro.net

The Authoro website: a static Astro site, deployed to GitHub Pages from `main` by `.github/workflows/pages.yml`.

- `pnpm --filter @authoro/site dev` serves it locally. The Song Tracker at `/app/` only appears after a full `pnpm build` from the repository root, which builds the tracker and copies it into `public/app/`.
- Pages live in `src/pages`, shared links and names in `src/site.ts`. The site sets no cookies, runs no analytics and loads nothing from other hosts; keep it that way.
- `public/media/` holds the tracker demo (`pnpm demo`) and `public/og.png` the link-preview image (`pnpm og`).
- Terms and Privacy are drafts pending legal review. They name the operator, IndieEra; the governing law is still a placeholder in `src/site.ts`.
