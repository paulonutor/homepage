# Paul’s personal site

A static Astro site for writing, projects, About and Work. Home, Writing
and Projects are implemented. About and Work still use placeholder templates.

## Local development

Use Node 24 and npm 11.

```sh
nvm use
npm ci
npm run dev
```

- Open `/dev/hero-compare/` in the dev server to compare hero dot sizes.
- `npm run check` checks Astro and TypeScript.
- `npm run format` applies Prettier. `npm run format:check` checks formatting.
- `npm run build` generates `dist/`. `npm run preview` serves that build locally.
- `npx playwright install chromium` installs the browser for first-time testing.
  `npm test` builds the draft review site, runs Chromium and axe against Astro
  preview, and verifies publishing in isolated production builds.

## Project structure

- [`src/pages/`](src/pages/) contains the routes.
- [`src/layouts/`](src/layouts/) and [`src/components/`](src/components/) contain the shared shell.
- [`src/styles/`](src/styles/) contains the [design tokens and styles](DESIGN.md).
- [`public/hero/`](public/hero/) contains the [prepared artwork and provenance](public/hero/README.md).
- [`public/fonts/`](public/fonts/) contains the font files and [license notices](public/fonts/LICENSES.md).
- [`prototypes/`](prototypes/) contains the approved Phase 5 reference.

To return to OS-only themes, remove the `ThemeToggle` import and component call
from `Header.astro`. The shared layout and styles supply the OS palette and
matching hero stills.

## Writing

Put Markdown in [`src/content/writing/`](src/content/writing/). The filename
becomes the lowercase, hyphenated URL slug. Keep it stable after publication.
Set `title`, `description` and `publishedAt` in frontmatter. Dates use quoted
`YYYY-MM-DD` values. Add `updatedAt`, `tags` or a `hero` ID when needed.

For a wide Markdown table, follow the example in
[Designing for the pause](src/content/writing/designing-for-the-pause.md).
A named, focusable wrapper lets readers scroll the table with the keyboard.

## Projects

Put Markdown in [`src/content/projects/`](src/content/projects/). The filename
becomes the stable, lowercase, hyphenated URL slug. Set `title`, a short
`description`, `status` (`concept`, `in-progress` or `completed`) and a
nonnegative integer `order`. The index and Home sort by `order`, then by
slug. Home shows the first three entries.

Add a four-digit `year`, `role`, `stack` list or `links` list as needed.
Each link has a `label` and an HTTP or HTTPS `url`. The detail uses the record
player unless you set `hero` to another hero ID. Set `cardHero` to choose
different artwork for the cards. See [Record shelf](src/content/projects/record-shelf.md)
for a full example and replace its placeholder URLs before publishing.

## Publishing

Articles and projects default to drafts. Set `draft: false` to publish.
`npm run dev` shows drafts. To review them in a static build, run:

```sh
INCLUDE_DRAFTS=1 npm run build
npm run preview
```

A normal `npm run build` omits draft routes and list entries. RSS publishes
summaries of public articles only. Draft detail pages in review builds carry
`noindex` and are excluded from the sitemap. Use a normal build for deployment.
Replace the placeholder `site` URL in [`astro.config.mjs`](astro.config.mjs)
before publishing. Canonicals, social URLs, RSS and the sitemap use that origin.
