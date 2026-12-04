# Progress

- **Site origin from Vercel (2026-12-04, owner request).** The
  `site-url-vercel` branch from `main` fixes the failing Vercel production
  build, which required a manual `SITE_URL`. The origin now comes from
  `SITE_URL`, else from Vercel's `VERCEL_PROJECT_PRODUCTION_URL` on
  production and preview builds, else the placeholder
  ([`site-url.mjs`](src/lib/site-url.mjs), [README](README.md#preview-and-production)).
  A Vercel production build without any origin still fails, now naming
  both fixes. Unit tests cover the resolution order and invalid values;
  fixture builds check canonical, `og:url`, RSS and sitemap URLs for
  production and preview. Not verified: a real Vercel build.
- **Phase 7 preparation (2026-12-04, not approved).** The `phase-7-prep`
  branch from `main` prepares deployment up to the approval gate. Nothing
  is pushed, connected or deployed, and no remote exists.
  - Cleanups: the six unused `/hero/*.css` files and their route are gone,
    `.lead` and Writing excerpts keep their width when fonts swap (new
    regression test), and DESIGN.md describes the shipped hero without a
    playback control. Left as is: Record shelf's Markdown figure still
    downloads both theme images (a raw-HTML content change in a draft), and
    about 590 hero PNGs in `public/hero/` serve only the dev comparison.
  - GitHub Actions CI ([`ci.yml`](.github/workflows/ci.yml)) on a macOS
    runner: format, Astro check, a production build with `SITE_URL`, the
    CSP hash check, and the serial Playwright and axe suite in Chromium and
    WebKit, with cached browsers and the report uploaded on failure.
  - Finding: the metric-matched fallback fonts use `local("Arial")` and
    `local("Courier New")`, which Linux lacks (Android likely too). In a
    Linux container, Home's delayed-font CLS was 0.021–0.044 and project
    metadata rows rewrapped on font swap. Seven font tests and one zoom test
    fail there on `main` as well, so CI runs on macOS. Adding the
    metric-compatible Liberation faces is a possible follow-up.
  - Vercel ([`vercel.json`](vercel.json)): hash-based CSP, `nosniff`,
    referrer and permissions policies, frame denial, immutable `/_astro/`
    caching and revalidated HTML. The suite passes with those headers, and
    a CSP test runs in every `npm test`. See [Deployment](README.md#deployment).
  - CV PDF: [proposal](docs/cv-pdf.md) and an opt-in `npm run cv:pdf`
    script. The `/cv` page itself does not exist yet.
  - [Public repository audit](docs/public-repo-audit.md): no phone numbers,
    secrets, local paths or dev domains; the owner's personal email is in
    commit metadata, and 41 MB of oversized images are in `main`.
  - Verified locally on macOS: format, Astro check, the default, draft and
    production-CI (`SITE_URL`) builds with the CSP check on each, and all
    159 serial Playwright tests, including 10 new CSP tests and a font-swap
    test. The same suite passes against `dist/` served with the
    `vercel.json` headers with no CSP reports, and the M6 axe audit finds 0
    violations on all routes of both builds under those headers.
  - Not verified: a real GitHub Actions run (the workflow steps were
    replayed in a local Linux container; the macOS runner is untested),
    hosted Vercel headers and compression, and PDF/UA.
    See the checklist below for what the owner still decides.

## Pre-publication checklist

Open owner items before the repository is public and production deploys.
None is approved. See [DECISIONS.md](DECISIONS.md#phase-7-preparation-open-decisions-2026-12-04).

- [ ] Create the GitHub repository and choose its visibility; then add the
      remote. Push only after the history cleanup below.
- [ ] History cleanup (separate reviewed step, before the first push):
      remove oversized screenshots, wireframe sheets and lab media, and map
      the personal commit email to a no-reply address. See the
      [audit](docs/public-repo-audit.md#proposed-separate-step-needs-owner-approval).
- [ ] Set the commit email for this repository to a GitHub no-reply address.
- [ ] Create the Vercel project and connect the repository; choose the
      production domain.
- [ ] Check that the first Vercel production build picked up the intended
      production domain (Vercel supplies it; set `SITE_URL` only to
      override it), and set the GitHub repository variable `SITE_URL` for
      the CI build.
- [ ] Decide whether previews show drafts (`INCLUDE_DRAFTS=1` for Preview)
      and turn on Vercel Deployment Protection if they do.
- [ ] Choose the contact mechanism. No email or phone number may be
      committed.
- [ ] Supply a share image, or confirm the summary cards without one.
- [ ] Approve or change the M6 performance budgets
      ([report](docs/a11y-perf-report.md#proposed-budgets-proposed-not-approved)).
- [ ] Decide the WCAG 2.2.2 (Pause, Stop, Hide) policy for the unlimited
      hero effects.
- [ ] Confirm the AI-generated artwork provenance and permission for public
      use ([hero notes](public/hero/README.md)).
- [ ] Review the About portrait's likeness and approve it for publication.
- [ ] Confirm the font licence review ([font licences](public/fonts/LICENSES.md)).
- [ ] Record the licence for the stock photos and clips in `lab/`, or
      remove them in the history cleanup.
- [ ] Choose a licence for the repository's code and content, or state
      that all rights are reserved.
- [ ] Decide whether `public/hero/README.md` should ship on the site and
      whether the unused hero PNG grids stay in `public/hero/`.
- [ ] Approve the CV PDF approach and the `/cv` page ([proposal](docs/cv-pdf.md)).
- [ ] Approve the headers in `vercel.json`, including the 30-day font cache.
- [ ] Decide whether to fix the Linux and Android fallback fonts, which
      would let CI move from macOS to Ubuntu.
- [ ] Keep `AGENTS.md` and `PROJECT_BRIEF.md` untracked (or ignore them).
- [ ] Review a Vercel preview: headers, compression, trailing-slash
      redirects, 404, `noindex` on previews, and the Lighthouse or field
      metrics not measured so far.

- **M6 re-run on `main` (2026-12-04, not approved).** The `m6-audit-main`
  branch from `main` audits the shipped Extend heroes. Axe found zero
  violations on every route of both builds in both themes at 375 and
  1440 px. Keyboard order, focus, skip link, zoom reflow, text spacing,
  target size and motion preferences pass. Three earlier M6 fixes that never
  reached `main` are ported: font-swap layout shift (project CLS 0.0996 down
  to 0.0026), unnamed code scroll regions, and list semantics in WebKit.
  Format, Astro check, both builds and the serial Playwright suite pass. See
  the [audit report](docs/a11y-perf-report.md). The proposed performance
  budgets and the WCAG 2.2.2 policy await the owner, and screen readers,
  real Safari and Firefox, and physical devices remain unverified. Not
  merged into `main`.

- **Hero zoom fix (2026-12-03, bug fix).** The `hero-zoom-fix` branch from
  `main` keeps the hero wings and art on one 4 px grid under browser zoom.
  The owner reported wing dots that did not scale like the art and a 1 px
  seam beside Home's meter. Every dot layer now uses one SVG dot mask, and
  Home's meter paints one canvas pixel per cell under it. Under real
  Chromium page zoom, seam offsets fell from up to 2.1 device pixels to
  0.11 or less. Home's wing and meter dots now match in size, where their
  brightness differed by up to 4% before. Format, Astro check, both builds
  and all 146 Playwright tests pass, including axe and four new zoom
  tests. Real Safari and Firefox zoom and integration into `main` are
  pending. The ignored capture sheet is
  `lab-assets/hero-zoom-fix/compare.html`.

- **Hero scroll lock (2026-12-03).** The `hero-scroll-lock` branch from
  `main` stops vertical page scrolling while a touch press is active. A
  non-passive `touchmove` listener on the band cancels moves only during
  an active press. Swipes before the press still scroll. Chromium touch
  tests on the iPhone 13 and Pixel 7 profiles pass. Real iOS Safari,
  Android pull-to-refresh and integration into `main` are pending. The
  owner confirmed the 52 px higher content below wide heroes.

- **Unlimited hero effects (2026-12-03).** The `hero-no-limit` branch from
  `main` removes the three-slip limit, so row slips continue at random
  intervals while the hero is visible. Home's meter already had no time
  limit. WCAG 2.2.2 stays open for the owner. Integration into `main` is
  pending.

- **Hero touch polish (2026-12-03).** The `hero-touch-polish` branch from
  `main` removes the Pause/Play control from every hero. It doubles the
  touch press radius to 50 px below 576 px and 62 px above, and keeps the
  mouse radius. The hero art can no longer be selected, dragged or opened
  in a context menu, and the title stays selectable. Row slips stop after
  three per page view. Home's continuously moving meter is an open WCAG
  2.2.2 point for the owner. See the
  [hero effects notes](docs/portrait-motion-review.md). Physical iOS and
  Android checks and integration into `main` are pending.

- **Hero effects ship (2026-12-03).** The `hero-effects-ship` branch turns
  on the random fill, row slip, liquid press and hero-to-hero transition in
  the default build. It applies them to every page hero: Home, About,
  Writing, Projects, Work, articles and project details. All heroes now
  share one tokenized frame. Bands are 108 px at 375 px, 232 px at 768 px
  and 320 px from 1024 px. Home gains the press and slip over its live
  meter. Format, Astro check, the build, the serial Playwright suite and
  axe pass. The tests include Chromium touch on iPhone 13 and Pixel 7
  profiles and headless WebKit. See the
  [hero effects notes](docs/portrait-motion-review.md). Physical devices,
  owner review of the converted Writing, Projects and Work heroes, M6 budget
  approval and integration into `main` are pending. The branch is based on
  `hero-effects-extend`, while `main` has since gained three typography
  commits.

- **Extend motion review (2026-12-03).** The `hero-effects-extend` branch adds
  a full-band random fill on Home and About, one-cell row slips and a liquid
  press across About, and a native Home/About transition. The candidate runs
  in review builds. The owner approved it for production, and
  `hero-effects-ship` ships it.

- **Phase 6 Home and About heroes (2026-12-03).** Implemented the approved
  E · Extend treatment on `hero-dark-extend` from `about-portrait`. The real
  page templates render the always-dark band in either theme. A CSS mask
  supplies the 4 px cells over the existing small stills, and About repeats
  the two outer portrait columns. The treatment ships with the page templates.
  About content remains a draft, with likeness, artwork provenance and
  public-use permission open for review. The branch is ready for local review
  before integration. The ignored capture sheet is
  `lab-assets/hero-dark-extend/compare.html`.

  Chromium measured 0 px seams at 375, 768, 1024, 1440, 1920 and 2560 px.
  At the three capture widths, the light-theme band matches the approved
  prototype pixel for pixel. Theme toggles leave the band identical and axe
  found zero violations in both themes at those widths. Chromium and WebKit
  verified the no-JavaScript display at 375 and 1440 px. Firefox automation
  could not launch its profile, and physical-device review is pending.

- **Phase 1 – Homepage wireframes:** approved (B2: top bar, prominent dot-matrix hero, bottom-left knocked-out title panel). Committed.
- **Phase 2 – Page composition:** alternatives reviewed (`wireframes/phase2/`). Direction chosen per template (see DECISIONS.md). Pending: About page contents discussion, revised wireframes (centered narrower layout, optional writing sidebar), then approval to advance.

## Roadmap additions

- Phase 2 (remaining): wireframes for About and Work, revised W-2 and A-2 (centered, narrower), then approval.
- Phase 3 (design system): includes the color discussion; palette must be approved before Phase 6.
- Phase 6 (Astro implementation) milestone: CV content collection and `/cv` print page.
- Phase 7 (deployment) milestone: automatic `cv.pdf` generation in CI/build, pending approval of the approach.

- **Phase 2 status (2026-11-27):** all templates wireframed in the centered 60rem layout (`wireframes/phase2/rev/`, screenshots in `screenshots-rev/`): writing index, article, project index, project detail, About, Work. Approved. Phase 3 (design system) in progress: palette, type, spacing specimens.

- **Phase 3 (2026-11-27):** first palette round (A paper/orange, B silver/blue, C fern) reviewed; user wants an old-tech hi-fi/industrial scheme (LEDs, dot-matrix, VFD, silver) with strong contrast. Second round: `wireframes/phase3/compare-colors.png` (VFD, amber LED, red LED, mono LCD). Awaiting choice.

- **Phase 3 (2026-11-27):** palette direction 2D (light and dark) and type T2 chosen. Token proposal (spacing, type scale, layout, dot cell 1rem) and viewport specimens in `wireframes/phase3/system-*.png`. Approved. Phase 4 (dot-matrix lab) next.

- **Phase 4 (2026-11-27):** dot-matrix lab built in `lab/` (photos, video, renderer comparison; screenshots in `lab/screenshots/`). Findings and a renderer recommendation are proposals awaiting user approval. Test media is in git-ignored `lab-assets/`; small derived copies are in `lab/assets/`.

- **Phase 4 (2026-11-27):** round true-colour pixel mode preferred; tower, kite and waves are the suitable test assets. Awaiting explicit approval to close Phase 4.

- **Phase 4 closed (2026-11-28):** approved. 3:1 hero set prepared with `lab/prep/prep-assets.sh`; no-JS fallback approach approved. Phase 5 (high-fidelity prototypes) not yet started; waiting for go-ahead and hero asset choice.

- **Phase 5 (2026-11-28):** high-fidelity prototypes built in `prototypes/` (7 pages, light and dark, 3 widths; screenshots in `prototypes/screenshots/`), cross-reviewed once by Codex, fixes applied. Awaiting user approval before Phase 6 (Astro).

- **Phase 5 approved (2026-11-28).** Phase 6 started with an architecture proposal (ARCHITECTURE.md draft by Codex, awaiting approval); no Astro scaffolding yet.
- **Phase 6 (2026-11-28):** ARCHITECTURE.md drafted by Codex (proposal, awaiting approval).

## Phase 6 M1 implemented (2026-11-28)

The Astro static shell, strict TypeScript, design tokens, local fonts, navigation
and persistent theme toggle are on `phase-6`. The six routes are placeholders
for the template milestones. The hero grid and title panel CSS are available for
M2, with no hero rendered in M1.

- Passed `npm ci`, `npm run check`, `npm run format:check`, `npm run build` and
  all 24 Playwright tests on Node 24.21.0 and npm 11.19.0. Installed Playwright's
  Chromium revision because it was missing. Tests exercised the HTTP 404,
  navigation, keyboard and skip-link behavior, theme persistence, no-JS and
  blocked-storage behavior, and reflow at 320 and 375 px. Axe found zero
  violations on the six routes in both themes using the WCAG A/AA tags.
- Blocked fonts and a 650 ms font-request delay kept the home heading's line
  count and the header's height at 375 and 1440 px in headless Chromium. The
  delayed run recorded layout shift below 0.0001 at 375 px and zero at 1440 px.
- Shell screenshots at 1440, 768 and 375 px in both themes are in
  [docs/screenshots](docs/screenshots/). Coordinator visual review is pending.
- Screen readers, Safari/Firefox, physical devices, CI and hosting remain
  unverified. Section highlighting on detail routes and real hero image
  switching await the template work. Production origin and contact address
  remain placeholders. M2 has not started.

## Phase 6 M2 implemented (2026-11-28)

Home has the reusable dot hero, progressive meter animation, recent writing,
project cards and About teaser. The header theme switch names its next action.
The interim grid is fixed 8 px. All three options are available at
`/dev/hero-compare/` via `npm run dev`, with the comparison route excluded
from the production build. The final dot size is open for review.

- `npm run check`, `npm run format:check`, `npm run build` and `npm test`
  passed. The 39 Chromium tests include axe on Home in both themes, grid
  measurements from 320 to 1440 px and either side of the 36rem breakpoint,
  no-JS still, playback, live theming and motion preferences, and offscreen
  pause. Save-Data, 2G and document visibility changes used browser API
  simulations.
- [Home and comparison screenshots](docs/screenshots/) cover both themes.
  Compared with the [light](prototypes/screenshots/index-light.png) and
  [dark](prototypes/screenshots/index-dark.png) prototype sheets, Home retains
  the meter and section layout. The title is fully inside the dot field above
  the breakpoint, and the narrower snapped mobile hero uses larger dots.
  The new theme and playback buttons are visible. Draft writing and project
  titles are plain text with links to the section indexes. Cards have a
  consistent 48-column mask, and the About teaser follows Projects.
- Safari, Firefox, screen readers, physical devices and on-device animation
  performance remain unverified. M3 is outside this milestone.

## Phase 6 review fixes and M3 implemented (2026-11-28)

- The hero and theme review fixes landed on `phase-6`. Chromium measured
  Home CLS of 0 at 375, 768 and 1440 px with a 650 ms delay on font requests.
  At 1440 px, the first raw canvas frame differed from the corresponding still
  by a mean of 4.24 RGB levels per channel in light and 2.81 in dark, sampled
  at dot centers on a 0–255 scale. The first displayed frame keeps the still
  fully visible. The canvas fades in over 400 ms. The dev comparison's
  dynamic, fixed 8 px and fixed 6 px grids were checked at 320, 375, 768 and
  1440 px in both themes.
- Writing now has a dated index, five draft articles and a shared detail
  layout. Passed `npm run check`, `npm run format:check`, `npm run build` and
  all 54 Playwright tests. Axe found zero violations on Writing and the long
  article in both themes. Tests checked the 66ch measure, keyboard scrolling
  for code and tables at 320 px, and XML parsing. An isolated production
  build rejected an invalid date and then included a published fixture while
  excluding the five drafts from public routes, Home, RSS and the sitemap.
- [Review screenshots](docs/screenshots/) show Writing and the long article
  in both themes at 1440, 768 and 375 px. Compared with the [Writing light
  prototype](prototypes/screenshots/writing-light.png) and the [article dark
  prototype](prototypes/screenshots/article-dark.png), the waveform, list
  rhythm, and centered prose carry over. The fixed 8 px crop-free grid is
  slightly narrower and the longer article title wraps to two lines. Metadata
  aligns to the prose and wraps on mobile. The article adds a figure, table
  and code sample to the prototype's short prose.
- Coordinator visual approval, Safari, Firefox, screen readers, physical
  devices and hosting remain unverified. M4 has not started.

## Phase 6 M4 implemented (2026-11-28)

- Projects has an equal-card index, five draft projects and shared-layout
  detail pages. Home shows the first three entries in the same order. The
  drafts stay out of normal production output and review sitemap entries.
- `npm run check`, `npm run format:check`, `npm run build` and all 66
  Playwright tests passed. Chromium checked three, two and one card columns
  and snapped detail heroes at 320, 375, 768, 1024 and 1440 px. Axe found
  zero violations on the index and long detail in both themes. Keyboard
  tests reached each card and its detail links in order. An isolated
  production build verified order, slug tie-breaking and draft exclusion
  from routes, Home, the index and the sitemap.
- [M4 screenshots](docs/screenshots/) cover both themes at 1440, 768 and
  375 px. The [index](prototypes/screenshots/projects-light.png) and
  [detail](prototypes/screenshots/project-dark.png) keep the record player,
  compact card art and centered prose from Phase 5. The fixed 8 px grid
  is slightly narrower and coarser on mobile. Five cards take more rows
  than the prototype's three. The long detail adds a table and code sample
  and gives project links a row of their own.
- Coordinator visual review, Safari, Firefox, screen readers and physical
  devices remain unverified. M5 is pending.

## Phase 6 M5 implemented (2026-11-28)

- About and Work render from draft Markdown singletons with the kite and
  cassette heroes. Production omits both drafts and links to them. Review
  builds include them with `noindex` and keep them out of the sitemap.
  Work shows published project references in the authored order and uses
  plain contact text until an email is supplied.
- Passed `npm run check`, `npm run format:check`, both production and
  `INCLUDE_DRAFTS=1` builds, and all 75 Playwright tests. Axe found zero
  violations on About and Work in either theme. Chromium checked hero
  snapping and reflow at 320, 375, 768 and 1440 px, and keyboard order
  through the About links and Work cards and contact. Isolated builds
  checked optional fields, draft exclusion and the sitemap. The link check
  covered built HTML, RSS and sitemap links in both builds. Sample project
  URLs use the reserved `example.org` domain to distinguish them from the
  configured site origin.
- The [M5 screenshots](docs/screenshots/) cover 1440, 768 and 375 px in both
  themes. The [About](prototypes/screenshots/about-light.png) and
  [Work](prototypes/screenshots/work-dark.png) prototypes carry over their
  hero artwork and two-column groups. The fixed 8 px grid is coarser on
  mobile. About uses plain CV text and live Writing and RSS links. Work
  omits the prototype's sample cards because the selected projects are
  drafts, and shows a contact placeholder in place of the sample email.
- Coordinator review and final content approval are pending. Safari,
  Firefox, screen readers and physical devices were outside this check.
  M6 is pending.

## Phase 6 M3–M5 review fixes (2026-11-28)

- Astro checks, formatting, the normal and draft-review builds, and all 78
  Chromium Playwright tests passed. Isolated builds exercised the production
  Vercel origin guard and draft filtering for both Vercel and production CI.
- The 320 px article table passed axe's focusable scroll region check and
  scrolled by keyboard without page overflow. Chromium and WebKit measured
  the footer divider flush with the content edges at 768 and 1440 px.
  Screen-reader output and hosted deployment remain unverified.

## Before production deployment

The current Writing and Projects entries and the About and Work pages are
all drafts. The production build has empty Writing and Projects indexes, an
RSS feed with no items, and no About or Work routes.

- Provide real article and project content and final About and Work copy.
  Mark each entry ready for public use with `draft: false`.
- Supply the public origin for `SITE_URL` and the public contact email.
- Confirm the Work navigation label.
- Pick the final grid size for the remaining heroes from fixed 8 px,
  fixed 6 px and dynamic.
- Confirm the font licence review. Exact Fontsource binaries, revisions and
  OFL notices are documented in [Font licenses](public/fonts/LICENSES.md).
- Confirm the AI artwork provenance and permission for public use, or supply
  replacement artwork. The [hero notes](public/hero/README.md) document the
  masters and derivatives.
- Confirm the default theme and whether the manual theme toggle ships.
- **Layout exploration (2026-11-29):** alternatives A–D plus capped procedural hero A3 built on branch `explore-layouts`; user chose to keep the contained hero. Ideas parked in DECISIONS.md. `phase-6` unchanged (M1–M5 awaiting review).
- **Content round (2026-11-29):** About/Work/CV data from the owner's CV and 20 dummy articles merged on `phase-6` (all draft). 81 Playwright tests, check, format and builds pass (Chromium). Index options in docs/writing-index-options.md awaiting a decision.
