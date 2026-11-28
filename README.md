# Paul’s personal site

A static Astro site for writing, projects, About and Work. Home has an animated
dot hero, with draft writing and project entries. Other pages are placeholders.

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
  `npm test` builds the site and runs Chromium and axe against Astro preview.

## Project structure

- [`src/pages/`](src/pages/) contains the routes.
- [`src/layouts/`](src/layouts/) and [`src/components/`](src/components/) contain the shared shell.
- [`src/styles/`](src/styles/) contains the [design tokens and styles](DESIGN.md).
- [`public/hero/`](public/hero/) contains the [prepared artwork and provenance](public/hero/README.md).
- [`public/fonts/`](public/fonts/) contains the font files and [license notices](public/fonts/LICENSES.md).
- [`prototypes/`](prototypes/) contains the approved Phase 5 reference.

To return to OS-only themes, remove both `ThemeToggle` uses and imports from
`SiteLayout.astro` and `Header.astro`, then delete the component. The OS palette,
theme-color metadata and hero still defaults live in the shared styles and layout.
