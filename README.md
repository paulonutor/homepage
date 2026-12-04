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
- `npx playwright install chromium webkit` installs the browsers for
  first-time testing. `npm test` builds the draft review site, runs Chromium,
  WebKit touch checks and axe against Astro preview, and verifies publishing
  in isolated production builds. Run it serially (`npm test -- --workers=1`)
  when timing-sensitive hero tests compete for CPU.
- `npm run test:headers` runs the same suite against `dist/` served with the
  [Vercel headers](#deployment), and prints any CSP violation reports.
  `npm run serve:dist` serves a build that way for manual checks.
- `npm run csp:check` and `npm run csp:update` keep the CSP script hashes in
  step with the build (see [Deployment](#deployment)).
- `npm run cv:pdf` prints a built `/cv/` page to `dist/cv.pdf`. It is opt-in;
  see the [CV PDF proposal](docs/cv-pdf.md).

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
  route yet. The [CV PDF proposal](docs/cv-pdf.md) awaits approval.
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

Canonicals, social URLs, RSS and the sitemap share one origin, which
[`src/lib/site-url.mjs`](src/lib/site-url.mjs) resolves in this order:

1. `SITE_URL`, an HTTP(S) origin without a path, when it is set.
2. On Vercel (`VERCEL=1`), `https://` plus `VERCEL_PROJECT_PRODUCTION_URL`,
   the project's stable production domain. Vercel sets it to the custom
   domain once one is assigned, else to the project's `vercel.app` domain.
   Production and preview builds both use it.
3. The placeholder `https://example.com` (local builds and tests).

A Vercel production build fails when it would use the placeholder, with a
message naming both fixes: set `SITE_URL`, or turn on “Automatically expose
System Environment Variables” in the Vercel project settings.

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pushes to
`main`, on every pull request and on demand, on a macOS runner. It uses
the Node version in
`.nvmrc` and `npm ci`, then runs the format check, Astro check, a
production-like build (`NODE_ENV=production` with `SITE_URL` set), the CSP
hash check, and the serial Playwright and axe suite in Chromium and WebKit.
Playwright browsers are cached by Playwright version. When a run fails, the
HTML report and test results are uploaded as the `playwright-report`
artifact for 14 days.

The runner is macOS because the font-swap and layout-shift tests depend on
the local Arial and Courier New faces that `fonts.css` uses as metric-matched
fallbacks. Linux has neither, so those tests fail there (also on `main`).
macOS runners are free for public repositories and cost more minutes for
private ones.

The production build uses the repository variable `SITE_URL` and falls back
to `https://example.org`. Set the variable once the public origin exists.
Actions are pinned to commit SHAs; the comments name the release tags.

## Deployment

The site is static, so any static host can serve `dist/`. The prepared
target is Vercel with its Git integration; nothing is connected yet.
[`vercel.json`](vercel.json) selects the Astro preset, `npm run build` and
`dist/`, keeps trailing-slash URLs, and sets these headers:

- A Content-Security-Policy with `script-src 'self'` plus the SHA-256 hash of
  each inline script (theme, title fit, hero head gate and Home's meter, in
  both the production and review variants). Styles allow `'unsafe-inline'`
  for the hero's style attributes, images allow `data:` for the dot mask,
  and framing, plugins, `<base>` and forms are blocked.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy:
strict-origin-when-cross-origin`, a Permissions-Policy that turns off
  camera, microphone, geolocation, payment, USB and Topics, and
  `X-Frame-Options: DENY`.
- `Cache-Control`: one year and `immutable` for the hashed `/_astro/`
  files, 30 days for `/fonts/` (rename a font file when replacing it),
  and revalidation for HTML, feeds, sitemaps and hero PNGs.

When an inline script changes, `npm run csp:check` fails in CI and
`tests/csp.spec.ts` reports the blocked script. Run `npm run csp:update`,
which builds both variants and rewrites the hashes, and commit
`vercel.json`.

### Preview and production

| Setting     | Production (`VERCEL_ENV=production`)                    | Preview (`VERCEL_ENV=preview`)                                     |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------------------ |
| Drafts      | Never, even with `INCLUDE_DRAFTS=1`                     | Only when `INCLUDE_DRAFTS=1` is set for Preview                    |
| Origin      | `SITE_URL`, else the production domain; fails otherwise | `SITE_URL`, else the production domain, else `https://example.com` |
| Draft pages | Not built                                               | `noindex`, left out of the sitemap                                 |
| Headers     | `vercel.json`                                           | `vercel.json`                                                      |

No environment variable is needed while Vercel exposes its system
variables, which is the default for new projects. Set `SITE_URL` only to
override the domain Vercel reports, for example to choose between the apex
and `www` domain; set it for Production and Preview alike.

Previews deliberately use the production domain rather than `VERCEL_URL`
or `VERCEL_BRANCH_URL`. Only draft pages carry a `noindex` tag; published
pages on a preview rely on the `X-Robots-Tag: noindex` header Vercel
normally sends there, which the site does not control. A preview canonical
that names the production page keeps a reachable preview from competing
with it. The cost is that a preview's canonical, `og:url`, RSS and sitemap
links (and a future share image URL) lead to production, so a changed share
image shows only after it reaches production. Navigation inside a preview
uses relative links and stays on the preview.

Preview URLs are reachable by anyone with the link unless Vercel Deployment
Protection is on, so turn it on before enabling drafts on previews. Confirm
the `X-Robots-Tag: noindex` header on the first preview.

Before the first production deployment, work through the
[pre-publication checklist](PROGRESS.md#pre-publication-checklist) and the
[public repository audit](docs/public-repo-audit.md).
