# Paul’s personal site

A static Astro site for writing, projects, About and Work.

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

## Hero effects

Every page hero ships with the random fill, row slip, liquid press and
hero-to-hero transition. Review builds (`INCLUDE_DRAFTS=1 npm run build`
and `npm run preview`) also accept query flags that isolate each effect.
See the [hero effects notes](docs/portrait-motion-review.md) for the
flags, touch behavior, timings and local captures.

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

The 20 review drafts include fictional teaching pieces, a note on the site's
dot-matrix hero and the [formatting fixture](src/content/writing/designing-for-the-pause.md).
Follow the [writing style guide](docs/writing-style.md) when editing them. Draft
dates and tags exercise the archive layout. Keep the review entries marked `draft: true`.

Write tables in Markdown. The build adds a focusable scroll region named
“Table” by default. For a custom name, use an HTML table with a
`<caption>`. The build uses the caption text as the region name.

Publishing takes effect at build time. An article marked `draft: false`
appears immediately, even if `publishedAt` is in the future.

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

## About and Work

Edit [About](src/content/about/about.md) and [Work](src/content/work/work.md)
in place. Each file supplies one page. Set `title` and `description` in
frontmatter and write the introduction in the Markdown body.

- About's optional `cv` reference points to
  [the CV data](src/content/cv/profile.json). About uses its skills summaries,
  languages, roles and education. Keep the roles newest first. Dates use
  `YYYY-MM`, with `null` for a current role's end date. Add a `now` note
  and `elsewhere` links with a `label` and `url`. There is no public CV
  route or PDF yet.
- Work accepts `services` with a `title` and `description`, plus `process`,
  `fit` (`good` and `poor`), `firstConversation` and `availability`.
  Add a `contact` link with a `label` and `url` when there is an approved
  destination. Until then, the contact section displays a placeholder.
  List project slugs in `selectedProjects` in display order. Work shows
  published project cards only, including in review builds.

Links in `elsewhere` and `contact` accept local site paths or HTTP and HTTPS
URLs. Keep email addresses and phone numbers out of content and documentation.

Set `hero` to an ID from [the hero manifest](src/content/heroes/stills.json)
to use its light and dark artwork. About defaults to `kite` and Work
defaults to `cassette`. Empty optional sections are omitted.

## Publishing

Articles, projects, About and Work default to drafts. Set `draft: false`
once real content is ready to publish. `npm run dev` shows drafts. To
review them in a static build, run:

```sh
INCLUDE_DRAFTS=1 npm run build
npm run preview
```

A normal `npm run build` omits draft routes and list entries. About and Work
appear in navigation when their routes exist. Home's About teaser and the
footer's Contact link follow the same rule. Contact opens the contact
section on Work.

The build ignores `INCLUDE_DRAFTS` when `VERCEL_ENV=production`. Outside
Vercel it also ignores the flag when `CI=true` (or `CI=1`) and
`NODE_ENV=production`. A CI job that needs a local review build for browser
tests can use `npm test`, which sets `NODE_ENV=test` for that build.

RSS publishes summaries of public articles only. An item's publication date
stays fixed, and `dcterms:modified` carries `updatedAt` when supplied. The feed's
`lastBuildDate` uses the latest public publication or update date, or the build
time when the feed is empty. Draft review pages carry `noindex` and stay out of
the sitemap.

Set `SITE_URL` to the public HTTP(S) origin in the deployment environment.
Canonicals, social URLs, RSS and the sitemap share that origin. Local builds
default to `https://example.com`. A Vercel production build fails while the
placeholder is configured.
