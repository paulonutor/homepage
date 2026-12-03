# Phase 6 architecture proposal

Phase 5 approved seven templates, the two palettes, the title panel and theme-specific artwork. This draft proposes how to carry them into Astro. Architecture approval opens M1. Each milestone has its own review gate.

## Structure

```text
src/
  pages/             index, writing/{index,[slug]}, projects/{index,[slug]},
                     about, work, 404 (.astro), rss.xml.ts, cv.astro (later)
  layouts/           SiteLayout.astro, DetailLayout.astro
  components/        Header, Footer, DotHero, DotPicture, EntryList, ProjectCard
  content.config.ts  build-time collection definitions
  content/           writing/, projects/, about/, work/, heroes/, cv/ (later)
  styles/            tokens.css, base.css, layout.css, components.css, pages.css
  scripts/           hero.ts, title.ts, dots.ts
public/
  hero/              prepared grid PNGs
  fonts/             approved WOFF2 files
  og/                share images
```

Use semantic Astro templates and static output. Port the five prototype CSS files in their current order, sharing tokens for palette, type, spacing, width and reading measure. Keep the 60rem shell and 66ch reading measure. SiteLayout owns landmarks, skip link and metadata. DetailLayout shares the approved article/project reading layout. Header marks the exact page with `aria-current="page"` and styles the active section separately.

## Build-time content

Use Astro's `glob()` loader for local Markdown entries and a `file()` loader for the hero manifest. Define schemas in `src/content.config.ts` with `z` from `astro/zod` and `reference` from `astro:content`. Use inferred collection types in components and prerender detail paths with `getStaticPaths()`. [Astro content collections](https://docs.astro.build/en/guides/content-collections/)

Illustrative schema definitions. Each public detail entry ID is a stable lowercase, hyphenated route slug.

```ts
const text = z.string().trim().min(1)
const pngPath = z.string().regex(/^\/hero\/[a-z0-9-]+\.png$/)
const stills = z.object({ wide: pngPath, compact: pngPath })
const hero = z.object({ light: stills, dark: stills })
  .and(z.discriminatedUnion('decorative', [
    z.object({ decorative: z.literal(true), alt: z.literal('') }),
    z.object({ decorative: z.literal(false), alt: text }),
  ]))

const page = z.object({
  title: text,
  description: text,
  hero: reference('heroes').optional(),
})
const publishable = page.extend({ draft: z.boolean().default(true) })
const article = publishable.extend({
  publishedAt: z.iso.date(),
  updatedAt: z.iso.date().optional(),
  tags: z.array(text).default([]),
})
const project = publishable.extend({
  status: z.enum(['concept', 'in-progress', 'completed']),
  order: z.number().int().nonnegative(),
  links: z.array(z.object({ label: text, url: z.url({ protocol: /^https?$/ }) })).default([]),
})
```

Each hero reference resolves four named stills. Build checks require exactly 120×40 for `wide` and 48×16 for `compact`, and the development comparison verifies the extra fixed-grid variants it uses. Add optional share-image metadata when editorial images exist. Sort articles newest first and projects by explicit order, with ID as a stable tie-breaker. One publishing filter excludes drafts from public routes, related links, RSS and sitemap.

About and Work are singleton Markdown collections using the shared page schema. Work can reference selected projects and falls back to an empty selection. Keep prose in Markdown and render contact information only once supplied. Reserve a future typed CV entry with public profile, roles, education and skills. Confirm its fields and privacy scope before wiring About or exposing `/cv`. The printable route and PDF generation are roadmap work with their own approval.

## Hero asset pipeline

Commit prepared PNGs. `lab/prep/prep-site-heroes.mjs` copies the approved prototype stills and area-downsamples both theme originals to the additional fixed grids. Document the ffmpeg version, source provenance, crop and output dimensions for each approved image. Source originals in git-ignored `lab-assets/` are a regeneration input. A clean checkout can build with the prepared files alone. This keeps CI and Vercel independent of an ffmpeg install, a Sharp conversion step and private source media.

Use one shared `DotPicture` for hero and card sizes. It renders a light layer and a dark layer, with CSS selecting the palette from the theme override or OS setting. Dynamic heroes use the 120×40 source and cards use 48×16. For fixed heroes, CSS container queries select a still for the snapped width. Each step is three columns wide and one row high. This preserves the full 3:1 composition and puts one source pixel under each mask tile. The 8 px and 6 px strategies use the same prepared files. The home page uses 8 px provisionally pending review of the dev-only comparison. CSS without mask support still shows square pixels.

Canvas and the title fitter use the same column count and actual box width. Preserve the two-dot panel border, one-cell padding and 56-cell cap, clamped to available space. Review intermediate widths before settling the breakpoint and dot size. Check both sides of the switch for a visible density jump, registration drift and overlap with the motion control. Known visual review items are soft details on the compact grid, the record scene's secondary shapes and the dark kite clouds.

## Fonts

Self-host Space Grotesk 500/600, Inter 400/500/600 and Share Tech regular. Verify redistribution and subsetting terms against the exact upstream files, retain required notices and record the source revision. Use WOFF2 Latin subsets with punctuation and names covered. Compare a variable subset against static weights by transfer size. Use `font-display: swap` and measured fallback overrides with `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` as needed. Start with at most one measured critical face preload, matching the actual WOFF2 URL and CORS mode. Test heading wraps and layout shift with fonts blocked and on a throttled first load. License and byte counts remain unverified.

## Client behavior and publishing

- Render the hero still, native HTML title and all navigation on the first response. Ship `title.ts` only where it improves panel fitting. Refit after box and font changes, keeping CSS wrapping usable before and without script.
- Load `hero.ts` on Home for the meter. Use the themed palette, initialize Canvas after the still, and reveal the native Pause/Play button only after enhancement succeeds. Pause offscreen, in a hidden document and on explicit user pause. Respect reduced-motion and Save-Data when exposed. Re-evaluate live changes where supported, preserve explicit pause and move focus to the heading if a focused control is removed. Restore the still on setup or render failure. Canvas stays hidden from assistive tech. Meaningful images retain their accessible alternative in enhanced mode.
- Use a single configured production origin for absolute canonicals, Open Graph URLs and the sitemap. Give each published page its own title and description. Use a dedicated share image at social dimensions where available. Build a static RSS feed from published writing and link it in the document head. Keep preview indexing disabled through host configuration or preview-specific metadata. Build a useful `404.html` with navigation and test the actual HTTP 404 on the host. [Astro RSS](https://docs.astro.build/en/recipes/rss/) · [Astro sitemap](https://docs.astro.build/en/guides/integrations-guide/sitemap/)

## Tooling and dependencies

npm with a committed lockfile and `npm ci`. The npm registry's stable Astro tag was **7.4.13** on 2026-11-28. Its manifest requires Node ≥22.23.4 and npm ≥9.6.5. At M1, confirm a supported Node LTS line on both CI and Vercel and pin the same runtime locally and in CI. Start with Node 24 LTS subject to that check. [Astro registry manifest](https://registry.npmjs.org/astro/latest)

| Dependency | Purpose and approval |
| --- | --- |
| `astro`, `typescript` | Static framework and strict TS via `astro/tsconfigs/strict`. |
| `@astrojs/check` | **Approval required.** `astro check` diagnostics for templates and scripts. |
| `prettier`, `prettier-plugin-astro` | **Approval required.** One format check across Astro, CSS, Markdown and TS. Use Astro/TS diagnostics for initial code checks. Add ESLint only for a concrete rule gap. This avoids a second lint configuration and gives Astro templates a dedicated formatter. |
| `@astrojs/rss`, `@astrojs/sitemap` | **Approval required.** Official static publishing helpers. |
| `@playwright/test`, `@axe-core/playwright` | **Approval required.** Interaction, visual snapshots and automated accessibility checks against the built site. |
| ffmpeg | **Approval required for the regeneration workflow.** Existing local asset tool. No site build dependency. |

GitHub Actions should run the format check, Astro check, production build and Playwright checks against `dist/` on pull requests. Store visual diffs on failures and approve reference snapshots after each template review. Plan Vercel previews and production for Phase 7 through the Git integration. Use Astro static output with `dist/` as the deployable artifact. Check that another static file host can serve the same assets and routes. Verify Vercel settings and Node compatibility when connecting the project. [Astro TypeScript](https://docs.astro.build/en/guides/typescript/) · [Astro on Vercel](https://docs.astro.build/en/guides/deploy/vercel/)

## Milestones and acceptance

Before each milestone, confirm scope and obtain approval for unresolved visual decisions. For consequential choices, show two or three real desktop and mobile options. After implementation, show the rendered result, checks and deviations. Request explicit approval before marking the milestone complete or starting the next one.

| Milestone | Objective and acceptance checks | Approval gate |
| --- | --- | --- |
| M1 | Astro skeleton, approved tokens, fonts, shell and navigation. Strict check and production build pass. Header/footer, focus, skip link and reflow checked at 375px and 1440px in both themes. | Approve shell and token transfer. |
| M2 | Home and reusable hero. Inspect 320px, 375px, 1440px and intermediate breakpoint widths. Verify image/mask alignment, long titles, both themes, no JS, Pause/Play, live reduced motion, Save-Data where available and offscreen/hidden pause. | Approve grid sizing and homepage parity. |
| M3 | Writing index and article. Validate schemas, draft exclusion, stable detail links, long-form measure, dates, RSS and metadata. Compare both templates on mobile and desktop. | Approve writing templates and feed scope. |
| M4 | Project index, cards and detail. Check ordering, missing optional fields, keyboard links, responsive card stills and stable detail routes. | Approve project templates. |
| M5 | About and Work. Check singleton content, optional contact and published project references. Inspect both templates on mobile and desktop. | Approve page content and any separate CV scope. |
| M6 | Accessibility and performance pass across all templates. Run Playwright and axe, manually check keyboard, screen reader, focus, contrast, zoom/reflow and touch, and spot-check Firefox/WebKit. Measure LCP, CLS and transfer sizes under repeatable conditions, then approve budgets. Check sitemap, OG, missing routes, preview indexing and portable output. | Approve Phase 6 completion. Phase 7, milestone merges and production deployment require separate approval. |

## Decisions for the user

| Decision | Recommendation |
| --- | --- |
| Theme default and override | Follow OS color scheme, with light as the fallback. Defer a manual toggle until requested. |
| Hero density and artwork | Choose among fixed 8 px, fixed 6 px and dynamic 120 columns after reviewing M2. Use current art for internal previews and clear provenance or replace it before publication. |
| Tooling | Approve the listed packages and local ffmpeg workflow. Confirm the exact runtime and package compatibility in M1. |
| Public identity and content | Confirm the production origin, site title, Work label and contact destination. Keep placeholder biography and project entries out of public output. |
| CV and PDF | Review the public fields and prioritize printable HTML first. Approve PDF generation separately once real CV content is ready. |
| Feed and previews | Start with a summaries-only RSS feed, exclude drafts and use non-indexed previews. |

Astro docs and the registry were consulted. Package installation, runtime compatibility, font and artwork rights, current browser behavior and deployment remain unverified in this proposal.
