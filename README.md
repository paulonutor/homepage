# Paul’s personal site

A static Astro site for writing, projects, About and Work. M1 contains the shared
shell and placeholder pages.

## Local development

Use Node 24 and npm 11.

```sh
nvm use
npm ci
npm run dev
```

- `npm run check` checks Astro and TypeScript.
- `npm run format` applies Prettier. `npm run format:check` checks formatting.
- `npm run build` generates `dist/`. `npm run preview` serves that build locally.
- `npx playwright install chromium` installs the browser for first-time testing.
  `npm test` builds the site and runs Chromium and axe against Astro preview.

## Project structure

- [`src/pages/`](src/pages/) contains the routes.
- [`src/layouts/`](src/layouts/) and [`src/components/`](src/components/) contain the shared shell.
- [`src/styles/`](src/styles/) contains the [design tokens and styles](DESIGN.md).
- [`public/fonts/`](public/fonts/) contains the font files and [license notices](public/fonts/LICENSES.md).
- [`prototypes/`](prototypes/) contains the approved Phase 5 reference.

To return to OS-only themes, remove both `ThemeToggle` uses and imports from
`SiteLayout.astro` and `Header.astro`, then delete the component. The OS palette,
theme-color metadata and hero picture defaults live in the shared styles and layout.
