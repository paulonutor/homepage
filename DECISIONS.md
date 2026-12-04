# Decisions

## Phase 1 – Homepage wireframe direction

- **Approved (direction):** Wireframe B (top bar, editorial, writing + projects in two columns), with a more prominent dot-matrix hero and the title placed inside the hero or below it (as in A).
- **Approved:** title sits inside the hero as a knocked-out panel with dots visible on all sides (`wireframes/b2-hero.html`).
- Not yet approved: palette, tokens, typography. Phase 2 has not started.

## Phase 2 – Page composition (user feedback, 2026-11-27)

- **Writing index:** W-2 (list with excerpts, dot strip) plus an optional sidebar for categories/tags/topics.
- **Article:** A-2 (knocked-out title hero, meta info in a side rail), with a narrower, more centered content area than the wireframe.
- **Projects:** project index P-I-1 (equal cards); project detail leaning P-D-3 (full-width dot hero, centered reading column). Principle: projects are articles with extra information, so keep layouts consistent with the article page.
- **About:** B-2 without a portrait photo; the dot-matrix hero image serves as the portrait. Wireframe on hold until the page contents are agreed.
- Open: exact content width, optional-sidebar behavior on mobile, About contents. Phase 3 not started.

## Scope additions (2026-11-27)

- **Pages:** About (personal intro, skills, compact timeline, link to CV) and a separate Work page for freelancing (services, how I work, selected projects, contact). Navigation: Home, Writing, Projects, About, Work (label to be confirmed).
- **Automatic CV (future, approved as roadmap only):** CV data in a typed content collection feeding About, a `/cv` print-styled page and a generated `cv.pdf`. Build approach for the PDF (CI vs. local, Playwright) is undecided and needs approval.
- **Colors:** discussion required before any build starts; palette is not decided (see Phase 3).

## Phase 2 corrections (2026-11-27)

- **Writing index:** no sidebar. Topics, if used, appear as an optional inline filter row above the list (`W-2-topics`); plain W-2 is the default.
- **Article:** metadata is NOT a sidebar. It sits in a strip between the hero and the text; body stays a single centered column.

- **Writing index (final for Phase 2):** plain list, no sidebar and no topic filter for now; topics can be added later.

## Phase 2 approved (2026-11-27)

- All Phase 2 page compositions approved as final in `wireframes/phase2/rev/`: writing index (plain list), article (meta strip, centered column), project index (equal cards), project detail (consistent with article), About, Work. Content is placeholder.

## Phase 3 – Color direction (2026-11-27)

- **Approved direction:** "2D" (Teenage Engineering–inspired, restrained). UI colors: page `#F5F5F2`, text `#111111`, muted text `#505050`, link `#1D4FBF`, unlit dot `#DCDCD6`, chip `#FFD21F` (fill only, dark text).
- **Dot colors:** not restricted; the full signal palette is allowed in static artwork. Animation, waveforms and ambient dot work use a separate muted set. Exact hex values are proposals pending final approval (`wireframes/phase3/2d-palette.png`).
- Dots are decorative; dot colors never carry meaning alone and are never used for text or links. Contrast numbers are self-computed, not tool-verified.

- **Dark theme (proposal, 2026-11-27, not yet approved):** page `#121211`, text `#F2F2EE`, muted text `#A9A9A3`, link `#8DA9FF`, unlit dot `#2B2B29`, chip `#FFD21F`; brighter signal dots and a re-tuned muted set (`wireframes/phase3/2d-dark.png`). Light stays the default; dark follows `prefers-color-scheme` unless decided otherwise.

- **Dark theme re-tune (proposal, supersedes the dark values above, not yet approved):** text `#ECECE8`, muted text `#9E9E98`, link `#7F9FF5`, chip `#F0C94A`; calmer signal dots (orange `#EB6B45`, red `#E5545C`, pink `#DB5E9C`, yellow `#E8C23A`, green `#3DB88C`, cyan `#4AB4DA`, blue `#7894EE`, violet `#9D86E6`); cleaner muted set (coral `#C98A78`, rose `#C48AA4`, sand `#BCAA78`, sage `#7DB095`, sky `#7DABC6`, slate `#8496CB`, lilac `#A092D1`, stone `#96968F`). See `wireframes/phase3/2d-dark-retune.png`.

- **Palette status (2026-11-27):** user said the re-tuned dark palette "looks better"; light 2D accepted earlier. Treated as direction accepted. Final hex tokens are still approved only as part of the Phase 3 token approval.

## Phase 3 – Typography (2026-11-27)

- **Approved:** T2. Space Grotesk (headings), Inter (body), Share Tech (nav, labels, dates, metadata). Fonts to be self-hosted; licenses to be verified before build.

- **Small-screen hero (2026-11-27):** below about 36rem the title is NOT inside the dots. The dot field is shown on its own and the title sits below it, with no knockout panel. At wider widths the title stays in the knocked-out panel at the bottom-left. Applies to all page heroes.

## Phase 3 approved (2026-11-27)

- Design system approved: palette 2D (light default, tuned dark variant, free signal dot palette, muted set for animation), type T2, tokens (0.25rem unit, 1.25 scale on 0.25rem line-height multiples, 1rem dot cell, 60rem page, 66ch measure, fluid gutter, content-driven breakpoints) and the small-screen hero rule. Final token values live in `wireframes/phase3/system-*.png` and the decisions above; `DESIGN.md` to be written when implementation starts.

## Phase 4 – Dot-matrix lab findings (2026-11-27, pending final approval)

- **Photo/video look:** "round pixels in true colour" (every cell a round dot in the sampled colour, reduced resolution) is the preferred mode. Halftone, display and palette modes are kept as options for graphic heroes.
- **Asset suitability (user feedback):** tower, kite and waves work well; not all assets do. Good candidates have clear colour areas, a simple composition and a clear silhouette. Busy, dark or low-contrast footage does not translate.
- **Renderers (proposal, not yet approved):** inline SVG for small hero grids (up to about 48×22), Canvas for photos, video and dense grids, pre-rendered SVG/image for static artwork and no-JS fallback. All decorative, hidden from assistive tech, honour reduced motion, pause off-screen and when hidden, with a native pause button.
- **Measurement limits:** headless Chrome on one Apple M2 only; SVG layout/paint cost for large grids was not measured; no phone or Safari/Firefox testing.

- **Asset preparation (user feedback, 2026-11-27):** source photos and videos may need tuning before dot rendering (crop to the hero aspect, levels/contrast, saturation, colour grade, trim/loop, downscale to the dot grid). Treat this as a defined pipeline step; whether it runs at build time or by hand is undecided.

## Phase 4 – user choices (2026-11-27)

- **Dot size:** 8 px cell for photo/video heroes (about 120 columns at the 60rem page width). Note: this is separate from the 1rem (16 px) cell used for the plain dot-field/knockout alignment; how the two relate is to be settled in Phase 5.
- **Hero shape:** one 3:1 hero everywhere. Cropping assets to 3:1 is acceptable. Tower and waves need a different crop or replacement assets, since they do not read at 3:1.
- **Rendering model:** the image is sampled down to the dot grid and redrawn as dots; it is not a mask over a full-resolution image.

- **No-JS / low-resource fallback (proposal, 2026-11-27, not yet approved):** the default markup is a tiny pre-rendered image at the dot-grid resolution (e.g. 120×40, a few KB), shown with `aspect-ratio: 3/1`, `image-rendering: pixelated` and a CSS radial-gradient mask sized to one cell, so it scales to any width with the ratio intact and needs no JavaScript. JS upgrades it to Canvas only when useful (not with reduced motion, Save-Data or low-power hints, or when off-screen/hidden). Browsers without mask support show crisp square pixels. Demo: `lab/static-fallback.html`.

## Phase 4 approved (2026-11-28)

- User approved the no-JS/low-resource fallback approach and closing Phase 4 (lab results, 8 px photo dots, one 3:1 hero everywhere). 3:1 re-crops done (`lab/prepared/hero/`, screenshot `lab/screenshots/hero-3x1.png`): kite, fire and sax read well; portrait and cat acceptable; tower, waves, street and confetti are weak at 3:1. Phase 4 closed; Phase 5 next.

## Phase 4 reopened: synthetic content (2026-11-28)

- Evaluated flat illustration, geometric motion, bold type, a hi-fi record/level-meter scene, waveforms, gradients and a line-weight stress test, drawn on a 480×160 canvas and rendered through the same round-pixel pipeline (`lab/synthetic.html`, screenshot `lab/screenshots/synthetic.png`).
- **Finding (own assessment, headless screenshots only):** synthetic content works better than photos. Flat shapes, bold type, thick lines, gradients and moving circles stay clean. Rule of thumb: features should be at least one dot cell wide (4 px in the 480-px source); 1–2 px lines fade out. Low-contrast dark-on-dark details (the record's grooves) get lost.
- AI-generated photographic imagery would behave like photos (same suitability rules). I cannot generate images here; the user can supply some to test.
- Not yet verified: real-time animation smoothness on devices (only still frames captured), reduced-motion and pause behaviour on this page.

- **AI-generated heroes (2026-11-28):** Codex generated six flat illustrations at 2172×724 (3:1) from `lab/ai-image-prompts.md` (files in git-ignored `lab-assets/ai-*.png`; scaled copies and 120×40 fallbacks in `lab/prepared/hero/`). Rendered as 8 px round pixels (`lab/hero-ai.html`, `lab/screenshots/hero-ai.png`) they read clearly: record player, level meter, speaker, cassette and waveform ribbons are all identifiable; the landscape is the weakest. Assessment from headless screenshots only. Image-generation provenance and licensing of generated assets should be confirmed before production use.

## Phase 4 closed incl. synthetic and AI images; Phase 5 started (2026-11-28)

- User approved closing Phase 4 and starting Phase 5 with placeholder heroes: home = level meter (animated enhancement over a still), writing = waveform ribbons, projects = record player, About = kite, Work = cassette. Prototypes in `prototypes/`.

## Phase 5 cross-review (2026-11-28)

- Codex reviewed `prototypes/` once (headless Chrome + reading). Fixed: pause control moved below the dots (no overlap with the title panel), decorative dot images get `alt=""`, `aria-current="page"` only on the displayed page (section highlight via `.is-current-section`), 44 px nav targets and padded footer links, placeholder `#` links replaced by text or real targets, meter colours moved to tokens (`--meter-low/mid/high`). hero.js fixes (stable button name, live reduced-motion handling) delegated to Codex.
- Open for the build: self-host the fonts (small cold-load shift measured), per-column-count stills so dot and image grids match, dark-theme hero assets (light-background illustrations are luminance-inverted in dark mode as an interim), subject placement in generated art (centred subjects collide with the bottom-left title panel).
- Not tested: screen readers, physical touch, Safari/Firefox, hidden-tab and Save-Data behaviour, device animation performance.

## Phase 5 feedback round 1 (2026-11-28)

- User: the dark version looks really good; still undecided between light and dark, so hero assets must work in both themes (no theme decision yet).
- **Title panel (implemented in `prototypes/css/components.css`, awaiting approval):** at least 2 dot rows/columns visible on every side (panel sits 2 cells from the left and bottom edge); padding = 1 cell so text aligns with the dots; width fixed at 56 cells (28 rem, text wraps at 54 cells, about 22 characters per line), narrower on small screens; line height 3 rem (6 cells), so height is always whole cells. Hero width/height are rounded down to whole cells so the dot grid ends exactly at the edges. Titles are expected to fit 2 lines (about 40 characters); 3 lines would leave under 2 dots above the panel on narrow tablets.
- Measured in headless Chrome at 576–1440 px: panel offset left 2 cells, bottom 2 cells, size whole cells.
- Trade-off: short titles leave an empty strip inside the fixed-width panel.

- **Dynamic title panel width (2026-11-28, implemented, awaiting approval):** `prototypes/js/title.js` shrinks the panel to the longest line of the title, rounded up to whole dot cells and capped at the CSS max (56 cells); re-runs on resize and font load. Without JS the panel keeps the fixed max width. Measured in headless Chrome: a short title gives 14×8 cells, a long one 56×20, offsets stay 2 cells.

## Phase 5 feedback round 2: theme-specific heroes (2026-11-28, proposal, awaiting approval)

- Codex produced light and dark variants of all five heroes (meter, waveform ribbons, record player, flat kite, cassette), selected via `prefers-color-scheme` in `<picture>`; the CSS inversion was removed. Subjects sit in the right ~55% so they clear the title panel by at least 49 px at 768 and 1440 px (Codex measurement).
- Own assessment from screenshots: both themes read, but subjects are now small (about a quarter of the width), the left of each hero is an empty dot field, and the dark meter reads as a stepped pyramid rather than an equaliser. Weak details per Codex: tonearm at mobile size, yellow meter segments in light mode.

- **Hero art second pass (2026-11-28, proposal, awaiting approval):** full-bleed compositions in light and dark: 30-bar segmented equaliser, edge-to-edge waveform ribbons, turntable scene, kite over hills with a long tail, cassette over a stripe band. Codex checked in Chrome at 1440/768 that panels clear the subjects; identifiable at 120×40 and 48×16 (meter gaps and cassette hubs soften at 48×16). Own assessment from screenshots: much fuller than pass 1; the record-player scene's secondary shapes (orange/blue blobs between speaker and turntable) read as unclear, and dark kite clouds are muddy grey blobs.

## Phase 5 approved (2026-11-28)

- User approved the Phase 5 prototypes: seven pages, light and dark, grid-snapped title panel (2-dot border, 1-cell padding, JS-fitted width capped at 56 cells), theme-specific full-bleed hero art. Known weak spots carried forward: record-player scene secondary shapes, dark kite clouds, soft detail at 48×16. Light/dark default theme still undecided (dark follows `prefers-color-scheme`).
- Phase 6 (Astro implementation) next: architecture proposal first, no scaffolding before approval.

## Phase 6 architecture approved with changes (2026-11-28)

- **Architecture and dependency list approved** (`ARCHITECTURE.md`: astro, typescript, @astrojs/check, prettier + prettier-plugin-astro, @astrojs/rss, @astrojs/sitemap, @playwright/test + @axe-core/playwright; ffmpeg local-only).
- **Theme (changed):** for now a manual light/dark toggle (follows the OS setting until the user chooses; choice persisted). Later the user wants to go back to OS setting only, so the toggle must be easy to remove. Hero art must switch with the toggle (not only with `prefers-color-scheme`).
- **Hero dot size (open):** the user wants to see the dynamic (1/120 of width) variant but leans to a fixed 6 px or 8 px cell. M2 builds a comparison of dynamic, fixed 8 px and fixed 6 px; default fixed 8 px until the user decides.
- **Process:** user authorised running milestones M1–M5 autonomously (questions only when blocked), stopping after M5. Work happens on branch `phase-6`; no merge to `main`, no push, no deployment. Orchestration: Codex implements, Claude agents review/verify, coordinator integrates. Each milestone still gets checks, screenshots and a cross-review, recorded in PROGRESS.md.

## Phase 6 M1 implementation (2026-11-28)

- Node 24 and npm 11 are pinned by major. The lockfile resolves Astro 7.4.13
  and TypeScript 6.0.3. Astro Check 0.9.12 declares support through TypeScript 6.
  GitHub Actions can read `.nvmrc`, and Vercel supports the Node 24 engine range.
  [GitHub Actions](https://github.com/actions/setup-node/blob/main/docs/advanced-usage.md#node-version-file)
  · [Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- Theme tokens use `light-dark()` with the approved colors. The OS supplies the
  initial color scheme unless the inline script restores a saved choice. The
  single toggle component also updates the browser theme metadata and overrides
  the OS-based hero picture selectors. When M2 passes palette colors to Canvas,
  resolve them through a computed color property in the active scheme.
- Use one variable Latin WOFF2 each for Space Grotesk and Inter and a regular
  face for Share Tech. Preload Space Grotesk, which renders the brand and first
  heading. Arial and Courier New are the measured local fallbacks.
  See the [font source revisions, byte counts and notices](public/fonts/LICENSES.md).
- Keep the Phase 5 shell width and type scale. For the new toggle, group it with
  the brand and place the navigation on its own row on narrow screens. Reduce
  mobile nav gaps so the five labels fit with 44 px targets. The footer shows an
  RSS placeholder until the feed exists.
- Use trailing-slash page URLs and a placeholder origin and contact address.
  The 404 page is excluded from indexing and has no canonical.

## Icon library approved: IBM Carbon (2026-11-28)

- **Library:** IBM Carbon icons (`@carbon/icons`, per-icon SVG, 32 px glyphs). Chosen after comparing Lucide, Tabler, Phosphor, Material Symbols Sharp, Teenyicons and Pixelarticons for an industrial look.
- **Use:** only where an icon is functionally needed (for example theme toggle, external link, pause). No decorative icons, per `PROJECT_BRIEF.md`. Functional icons are fine wherever they help; the current text-only theme toggle simply has none. Inline the SVG with `currentColor`, `aria-hidden="true"` and no icon font or component package. Add the dependency when the first icon is used.
- **Tooltip required:** every icon that is used needs a tooltip. An icon-only control also needs an accessible name (`aria-label`). The tooltip must show on hover and keyboard focus, be dismissible with Escape and stay visible while hovered (WCAG 1.4.13), and not be the only source of the accessible name. Touch targets stay at least 44 px.
- **Dot-matrix icons:** a few custom dot-matrix icons remain an option for signature elements. Not approved; needs a separate decision.

## Phase 6 M2 hero grid review (2026-11-28)

M2 uses **fixed 8 px provisionally**. The final size is open. The
[development comparison](src/dev/hero-compare.astro) and
[screenshots](docs/screenshots/) show the same approved meter still in both themes.

| Viewport | Dynamic cell (120 columns) | Fixed 8 px columns | Fixed 6 px columns |
| -------- | -------------------------- | ------------------ | ------------------ |
| 320 px   | 2.33 px                    | 33                 | 45                 |
| 375 px   | 2.79 px                    | 39                 | 54                 |
| 768 px   | 5.87 px                    | 87                 | 117                |
| 1024 px  | 7.47 px                    | 111                | 147                |
| 1440 px  | 7.47 px                    | 111                | 147                |

The 8 px dots stay distinct on phones and leave room for the two-line title
panel at 768 px. The small grids soften the still's meter segments, especially
in light mode. The 6 px grid gives that still finer detail but wraps the
heading to three lines at 768 px and desktop widths. Dynamic preserves the
most detail on phones. Its dots read as a fine texture there, and the heading
moves below the image at the 576 px breakpoint because the panel is too
narrow. Keep 8 px as the default if the dot rhythm and shorter heading
take priority.

Fixed grids use area-downsampled stills selected by container width. Rounding
down to a group of three columns makes the artwork, mask and canvas share a
whole-cell 3:1 frame. This can leave up to 23 CSS px at the right edge for
8 px cells. At 375 px the fixed 8 px box is 312 px wide within a 335 px
container. The prepared PNG set adds about 1.1 MiB for five images in both
themes. Chromium fetched one meter PNG for a fresh home load and requested the
other theme only when switched.

Cards use the approved 48 × 16 still in each theme. The image and mask scale
together. Draft titles have no detail links until their routes exist.

## Phase 6 M1 and M2 review fixes (2026-11-28)

- The playback toggle keeps the name “Pause animation.” Pressed means paused.
  The procedural art differs from the still, so the first canvas frame starts
  transparent and the transition takes 400 ms of playback.
- Pages load a content-hashed stylesheet for the configured hero size in the
  head. The still URLs carry hashes of the PNG bytes. Fixed 6 px and dynamic
  layouts remain available in the development comparison.
- Fit and snap the panel during parsing, then refit after font and size changes.
  The theme control reserves the same width for either label and lives in the
  header as a single removable component.

## Phase 6 M3 writing (2026-11-28)

- Markdown filenames supply stable article routes. Entries are drafts by
  default. Development and opt-in review builds include them in the index,
  detail routes and Home list. The feed and sitemap omit drafts in every build.
- Use the shared detail layout for the hero, metadata and centered prose.
  Estimate reading time at build time using 220 words per minute.
- Canonicals, social URLs, RSS and the sitemap share the configured origin.
  The origin is still a placeholder. Share images remain open.

## Phase 6 M4 projects (2026-11-28)

- Home and Projects use the same ordered collection and card component.
  Projects share the Writing draft filter. Draft details carry `noindex`
  and stay out of the sitemap in review builds.
- Keep the record player on the Projects index and sample detail pages.
  `cardHero` lets a project use different artwork on its card and falls
  back to the detail hero.
- Extend the article metadata strip with project status and optional year,
  role, stack and links. The title link covers the card and supplies its
  single keyboard stop.

## Phase 6 M5 About and Work (2026-11-28)

- About and Work each read one Markdown entry. The introduction lives in
  the body and optional structured fields live in frontmatter. Both use
  the wide variant of the shared detail layout.
- Prerender each singleton from a rest-parameter route that emits only the
  index path when the entry is visible. Navigation, the Home teaser and
  footer Contact follow that visibility. Draft review pages carry
  `noindex` and stay out of the sitemap.
- Keep the Work navigation label. Show selected project references in the
  authored order and omit drafts in every build. Contact links to the Work
  section. It displays an email only when supplied. About displays the CV
  roadmap as plain text pending a separate CV decision.

## Phase 6 M3–M5 review fixes (2026-11-28)

- The Astro hero uses a native action button labelled “Pause animation” while
  playing and “Play animation” while paused. This supersedes Phase 5's
  stable-name decision. The name tells the reader what pressing the button
  will do, following the WAI-ARIA pattern for starting and stopping automatic
  motion. [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/)
- Production Vercel builds require a public `SITE_URL` and ignore
  `INCLUDE_DRAFTS`. Production CI builds outside Vercel also ignore it. A
  future `publishedAt` is display metadata and takes effect immediately when
  an article is marked as published and the site is rebuilt.
- Markdown builds add named, keyboard-focusable table scroll regions. Astro's
  existing Sätteri packages are declared directly for Markdown processing and
  sitemap filtering. The sitemap reads the same robots directive the
  layout emits.
- All current entries are drafts. A production build has empty Writing and
  Projects indexes and an RSS feed with no items. See the deployment checklist
  in [PROGRESS.md](PROGRESS.md#before-production-deployment).

## Layout exploration round (2026-11-29, exploration only, nothing decided)

- User asked to explore alternative layouts, e.g. a full-width dot hero. Coordinator proposed: (1) full-bleed hero, (2) dot margins, (3) dot strip header collapsing on scroll, (4) dot bands as dividers, (5) dot-matrix lettering for titles. User agreed to build 1, 3 and 4 as separate options plus a combination. Prototypes live in `prototypes/alt/` on branch `explore-layouts` (from `phase-6`); the Astro build and Phase 5 decisions are unchanged until the user chooses.

## Layout exploration decision (2026-11-29)

- **Decision:** keep the approved contained hero on every page (Option 2). The full-bleed idea is parked as a possible future change; nothing from `prototypes/alt/` goes into the Astro build now.
- **Parked ideas for later:** (1) full-bleed hero with the art capped at 96rem and unlit dots fading to the viewport edges; (2) procedural JS-generated meter scene (`prototypes/alt/js/scene-meter.js`, 8px cell, seeded, 3 width tiers with tiny no-JS stills, 515–1,177 bytes; measured 0.03 ms/draw at 3440 px, 0.08 ms at 4x CPU slowdown, headless Chrome only); (3) dot bands as section dividers (alt C); (4) collapsing dot-strip header (alt B, not recommended: tight mobile header); (5) dot margins and dot-matrix lettering (not built).
- **Where it lives:** branch `explore-layouts` (`prototypes/alt/`, README with notes and screenshots; tag `a3-before-refinement` marks the earlier A3). Known weak spots: desktop bars read as two groups around the title panel; approved Phase 5 meter still has the stronger composition.

## Content round: CV-based pages and 20 dummy articles (2026-11-29)

- **Public repo rule:** the repository is public. The owner's phone number and email are confidential and must never appear in the repo; a test scans tracked content and docs for contact details. Employer names, roles and dates from the CV are cleared by the owner for publication (COPRA and the employer names appear in About; the owner should confirm they may name them).
- **Writing style guide** saved in `docs/writing-style.md` (owner-written); all content follows it, including "no invented personal experiences": dummy articles use fictional scenarios only.
- **About and Work drafts** written from the CV (not copied): typed `cv` collection (`src/content/cv/profile.json`, no phone/email) feeds About; Work (freelancing) content is a proposal (six services, process, fit, first conversation, availability TBD). No `/cv` page or PDF yet. Open: contact mechanism (confidential email), GitHub/LinkedIn links, rates/availability, optional dot-rendered portrait for the About hero, freelance offering approval.
- **20 draft articles** (about 17.8k words) with 10 tags (Architecture 14, Reliability 11, APIs/Data/Operations/Teams/Web 4 each, Design 3, Motion 2, Media 1), dates 2024-12 to 2026-11. All drafts, so excluded from production. `docs/writing-index-options.md`: at 20 articles the index is about 4.45 screens tall at 375 px (4,004 px) and 3.18 at 1440; recommendation: keep the plain list for now, try year jump links at about 25–35 articles, curated topic links at about 35–50, pagination at about 60+. A sidebar would reopen the earlier no-sidebar decision. Not decided; user to choose.

## Phase 6 Home and About hero treatment (2026-12-03)

- The owner approved E · Extend from `explore-dark-matrix-d4d` (`885d7ef`).
  Home and About use an always-dark, full-width band with 4 px cells in
  both themes. Home extends the muted off-dots and confines the meter bars
  to the art. About extends the still's lit sage wall directly to both
  sides. The art and outer dots share one grid with straight top and
  bottom edges. A strip shorter than a cell at the viewport edge uses the
  same substrate as the band. The title panel retains its position,
  snaps to whole cells, and sits below the band on small screens.
- E supersedes the contained D1, muted-band D2, blended D3, dithered D4
  variants and F · Muted for these two pages. No edge fade or dithering
  ships with Extend.

## Typography decision (2026-12-02)

- **Fonts unchanged:** Space Grotesk headings, Inter body, Share Tech labels.
- **Links:** coloured blue (`--link`) with a **dot rail** underline made of real dots. Hover darkens the blue (`--link-hover`) and the dots grow and chase sideways like an LED marquee. Reduced motion stops the chase. Header, nav and buttons opt out of the rail. Cards animate the title link when the card is hovered.
- **Unordered lists:** 3×3 dot-matrix **plus** marker in five ink dots (no unlit corner dots, no blue). Ordered lists use muted Share Tech numerals, like labels. `list-style-type: ""` keeps list semantics in WebKit.
- **Quote:** tinted block (`--surface-deep`, near-black in dark), 4 px **ink** left rule (not the accent), Space Grotesk text so it differs from a note in light mode. Same padding as notes and code.
- **Note and careful blocks:** `.note` and `.note--warn`, tinted surface, square corners, no side rule, Share Tech label. Defined in CSS only; no Markdown syntax produces them yet.
- **Buttons and inputs:** buttons are filled (grey with a darker bottom edge, `.btn--primary` solid blue); inputs are a recessed field (white or near-black) with a full border. They no longer share the outline look.
- **Only accent kept:** the dotted `hr` rule. Blue headings marks, tinted tags and blue quote rule were not chosen.
- **Rejected:** serif body, yellow accent, plain underline and wash links, square/dash/chevron markers.
- **Open:** Shiki sets its own inline background on code blocks, so they do not use `--surface-deep` yet; `.note` has no authoring route yet.
- Comparison page: `prototypes/typography/index.html`.

## Hero effects ship (2026-12-03)

- **Approved:** the random pixel fill, row address slip and liquid finger
  press ship in production on desktop and mobile touch screens.
- **Approved:** the native hero-to-hero view transition stays, with no added
  navigation delay.
- **Approved:** all page heroes share the same size, style and effects.

## Hero touch polish (2026-12-03)

- **Approved:** no hero has a Pause/Play control. This supersedes the
  playback button decisions of Phase 5 and Phase 6 (M1–M5). Reduced
  motion, Save-Data, 2G, forced colors, offscreen heroes and hidden tabs
  still show or keep the still.
- **Approved:** the press covers a larger area on touch than with a mouse,
  so the deformation shows around and beyond the fingertip.
- **Approved:** the hero art cannot be selected, dragged or long-pressed
  for a menu on desktop or touch screens. The hero title stays selectable
  and copyable.
- **Open:** WCAG 2.2.2 (Pause, Stop, Hide). Without the control, Home's
  procedural meter moves for as long as the hero is visible, with no way to
  stop it other than a reduced-motion or data-saving preference. See the
  [hero effects notes](docs/portrait-motion-review.md#wcag-222-pause-stop-hide).

## Unlimited hero effects (2026-12-03)

- **Approved:** the hero effects never stop after a set time. Row slips
  keep coming at random 8–20 second intervals for as long as the hero is
  visible, and Home's meter keeps running. This removes the three-slip
  limit from the hero touch polish. There is still no pause control.
  Reduced motion, Save-Data, 2G and forced colors still stop everything,
  and offscreen heroes and hidden tabs still suspend the effects.
- **Open:** WCAG 2.2.2 (Pause, Stop, Hide) stays open. The owner chose
  unlimited running effects without a pause control for now and will
  revisit 2.2.2 later.

## Hero scroll lock (2026-12-03)

- **Approved:** while a touch press on the hero is active, the page does
  not scroll vertically, however the finger moves, until release. A quick
  vertical swipe before the press starts still scrolls the page.
- **Approved:** the content below the hero stays 52 px higher on wide
  screens after the playback control row was removed. No spacing change.

## Hero zoom fix (2026-12-03, bug fix)

- No design change. Browser zoom scales the hero uniformly: the 4 px cell,
  the art, the wings and the canvases stay on one grid with no seam.
- The dot mask is one SVG pattern tile of 2048 × 128 cells sized from
  `--matrix-cell`, not a repeated 4 px gradient. Chromium stores a repeated
  tile size in 1/64 px steps, so separate 4 px tiles drifted apart under
  fractional zoom. Home's meter paints one canvas pixel per cell under the
  same mask, so it no longer depends on the device pixel ratio. Dots are
  circles of 0.45 cells, as the meter already drew them. Screens with a
  device pixel ratio of 1 therefore show slightly smaller dots than the
  previous gradient. See the
  [hero effects notes](docs/portrait-motion-review.md#browser-zoom).

## M6 re-run: open decisions (2026-12-04)

Nothing here is approved. See the [audit report](docs/a11y-perf-report.md).

- **Open:** performance budgets. The report proposes per-route limits from
  the 2026-12-04 measurements: 150 KB cold transfer, 28 KiB decoded JS on
  Home and 24 KiB on other hero pages, 90 KB fonts with one preload, LCP
  1.0 s and CLS 0.01 on the throttled lab profile, and hero frame limits.
  The December 2 proposal's 8 KiB JS cap no longer fits the shipped hero
  runtime. The owner must choose between raising it and shrinking the
  runtime.
- **Open:** WCAG 2.2.2 (Pause, Stop, Hide) policy. Unlimited effects with
  no control remain as the owner chose on 2026-12-03. The report lists the
  options: stop the meter and slips after 5 s, add a site-wide motion
  toggle, or restore a pause control.

## Phase 7 preparation: open decisions (2026-12-04)

Nothing here is approved. The `phase-7-prep` branch prepares CI, Vercel
headers and a CV PDF script up to the deployment gate. See the
[pre-publication checklist](PROGRESS.md#pre-publication-checklist).

- **Open:** GitHub repository, its visibility and the remote. No remote
  exists and nothing has been pushed.
- **Open:** history cleanup before the first push. `main` carries 41 MB of
  images above the 200 × 70 px rule, and every commit records the owner's
  personal email. The [audit](docs/public-repo-audit.md) proposes one
  reviewed `git filter-repo` step; no history has been rewritten.
- **Open:** Vercel project and production domain. The site origin follows
  the production domain (see the next entry).
- **Open:** whether previews show drafts, and Deployment Protection.
- **Open:** contact mechanism and share image.
- **Open:** the headers in `vercel.json` (hash-based CSP, 30-day font
  cache, no HSTS of our own).
- **Open:** CV PDF approach. The [proposal](docs/cv-pdf.md) recommends a
  reviewed, committed PDF printed by Playwright, with a CI artifact as a
  check. The `/cv` page is not built.
- **Open:** artwork provenance, the About portrait likeness review, stock
  media licences in `lab/`, and a licence for the repository.
- **Open:** CI runs on a macOS runner because the font tests need Arial
  and Courier New. Fixing the fallback faces for Linux and Android
  (for example with the metric-compatible Liberation fonts) would allow an
  Ubuntu runner.
- **Open, unchanged:** the M6 performance budgets and the WCAG 2.2.2
  policy (see the M6 entry above).

## Site origin from Vercel (2026-12-04, owner request)

- The owner asked for Vercel to supply the site URL, because a manual
  `SITE_URL` is awkward for branch previews and its absence failed the
  production build.
- The origin resolves from `SITE_URL` when set (validated as an HTTP(S)
  origin without a path), else on Vercel from
  `https://${VERCEL_PROJECT_PRODUCTION_URL}`, else the `example.com`
  placeholder. A Vercel production build that ends up with the placeholder
  fails and names both fixes. CI outside Vercel is unchanged.
- Previews use the production domain too, not `VERCEL_URL` or
  `VERCEL_BRANCH_URL`. Published pages carry no `noindex` of their own, so
  a preview canonical pointing at production is the safe default; the
  accepted cost is that a preview's absolute URLs (RSS, sitemap, `og:url`,
  share image) lead to production.
