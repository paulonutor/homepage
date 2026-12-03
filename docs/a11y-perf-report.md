# M6 accessibility and performance audit

December 4, 2026, on branch `m6-audit-main` from `main` at `e2d7d07`. This
re-run covers the shipped Extend heroes: fill, row slip, liquid press and
view transition on every page hero, with no Pause/Play control, unlimited
effects and a shared SVG dot mask. It replaces the December 2 report, which
predates the heroes. Its fixes never reached `main`. Three of them still
applied and are ported here.

**The performance budgets below are PROPOSED and not approved.** WCAG 2.2.2
stays open by owner decision. Both are listed in
[DECISIONS.md](../DECISIONS.md#m6-re-run-open-decisions-2026-12-04).

## Method

Playwright 1.65.1 drove headless Chromium on a Mac14,3 against
`astro preview`. Lighthouse is not installed, and the audit adds no
dependencies, so lab metrics come from Chromium performance entries over
CDP. The scripts are in [`scripts/`](../scripts/):

| Script               | What it does                                                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `audit-a11y.mjs`     | Runs axe (WCAG 2.0–2.2 A/AA tags) on every built route in light and dark at 375 and 1440 px. Also checks page overflow, target sizes and semantics, and does a 320 and 640 px reflow run (400% and 200% of 1280 px) with a text-spacing override. |
| `audit-keyboard.mjs` | Tabs through every route at 375 px light, 1440 px dark and 375 px forced colors. Records order, outline, outline contrast, obscured or off-screen stops and hero stops, then checks the skip link and focus after view-transition navigation.     |
| `audit-render.mjs`   | Checks rendered link and dot-rail contrast, hero title panels at 320–1440 px with and without text spacing, and the reduced-motion, Save-Data, 2G and forced-colors behaviour.                                                                    |
| `contrast.mjs`       | Computes token contrast ratios (`--used` for the interface pairs).                                                                                                                                                                                |
| `build-sizes.mjs`    | Computes raw, gzip -9 and Brotli 11 bytes per route for HTML, CSS and JS, including dynamic imports.                                                                                                                                              |
| `measure-pages.mjs`  | Measures page loads in fresh contexts with the cache disabled, 150 ms latency, 1.6/0.75 Mbps and 4× CPU. It reports LCP, CLS, blocking time, long animation frames, a theme-switch interaction, fill timing, transfer, heap and canvases.         |
| `measure-hero.mjs`   | At 4× CPU, times every animation-frame callback through the fill, an idle second, a 1 s mouse press-and-drag with recovery, and a slip it waits for in real time.                                                                                 |

Both builds were audited. The default build has Home, Writing, Projects
and 404, because all content is still draft. The review build
(`INCLUDE_DRAFTS=1`) has 31 routes plus 404.

## Accessibility results

| Check                      | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Axe                        | 0 violations in 128 review scans (32 routes × 2 themes × 2 widths) and 16 default-build scans, both before and after the fixes. The 530 review-build “needs review” items are all `color-contrast`. Most are links whose dot-rail gradient hides the background from axe. The rest are SVG diagram labels in five articles. The rendered checks below settle the links. The SVG labels use page ink, at 17.29 in light and 15.83 in dark.                       |
| Keyboard                   | Every route: the order is skip link, brand, theme switch, navigation, content and footer. Tabbing leaves the document and returns with no trap. No hero element is ever a tab stop. All 31 routes: the skip link is visible on focus and moves focus to `main`. Pages without links in `main` continue to the footer.                                                                                                                                           |
| Focus appearance           | Every stop has a 3 px solid outline, offset 3 px. Outline contrast against the adjacent background is at least 6.58 in light and 7.30 in dark. No stop was obscured or left partly off screen after focus. This meets 2.4.7 and 2.4.11, and the 2.4.13 (AAA) thickness and contrast as well.                                                                                                                                                                    |
| View-transition navigation | After keyboard navigation Home → Writing → Projects → Home, focus is on `body`. The first Tab reaches the skip link, as on a normal load, and no transition state remains after 400 ms.                                                                                                                                                                                                                                                                         |
| Contrast                   | Ink/page 17.29 and 15.83. Muted/page 7.38 and 6.96. Link text/page at least 6.58, from 52 rendered links. Hero title panel (`#ecece8` on `#181d1a`) 14.42 in both themes, and titles below the band use page ink. The dot-rail underline renders at full link colour at the dot centres at DPR 1 and 2 (6.58 and 7.30). Inline links differ from body text by 2.17–2.63 only, so they rely on the dot rail as the non-colour cue (1.4.1). All 52 links have it. |
| Target size (2.5.8)        | 0 failures. Header, navigation and theme targets are at least 44 px. Inline links pass as inline. 23 px tall links pass only through the spacing exception, with no other target within a 24 px circle: Home's “All writing”, “All projects” and “About this site”, and About's “Writing” and “RSS”. So do the 17 px project links on Record shelf and Waveform trimmer.                                                                                        |
| Reflow and zoom            | No horizontal page scroll on any route at 320 × 256 (400%) or 640 × 450 (200%). Tables and code scroll inside their own regions. Real browser zoom for the hero grid is covered by `tests/hero-zoom.spec.ts` (33–500%).                                                                                                                                                                                                                                         |
| Text spacing (1.4.12)      | With 1.5 line height, 2em paragraph spacing, 0.12em letter spacing and 0.16em word spacing at 320 and 640 px: no overflow and no clipped text on any route. Hero titles on Home, a long article and About, at 320–1440 px: no clipping, and they never overlap the content below (gap at least 24 px). Panel titles stay inside the band.                                                                                                                       |
| Motion preferences         | Reduced motion, Save-Data, 2G and forced colors on Home and About: no animation frames, no fill, no effect canvas, no press handler, no view-transition opt-in, and the still is shown. By default Home runs the meter at 60 frames per second. Other heroes schedule no frames when idle.                                                                                                                                                                      |
| Forced colors              | The dot art is hidden. The title renders in `CanvasText` on `Canvas`. Every stop keeps a visible outline.                                                                                                                                                                                                                                                                                                                                                       |
| Semantics                  | Every route has `lang="en"`, a title “… · Paul”, one banner, one `main`, one footer, a labelled “Main” navigation, one H1 and no skipped heading levels. Hero art and band are `aria-hidden` (decorative), and the adjacent H1 names the page. Effect and meter canvases are `aria-hidden` and not focusable.                                                                                                                                                   |

### Defects fixed

| Severity | Finding                                                                                                                                                                                                                                                                                                                                                 | Fix                                                                                                                                                                                                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Moderate | Layout shift on font swap. The measure used `66ch`, so it widened when Inter replaced Arial. Share Tech's fallback metrics also wrapped the project metadata row differently. CLS was 0.0996 on Level meter at 375 px, 0.0946 on Record shelf at 1440 px and up to 0.009 on articles at 1440 px. The same issue was found on December 2 but not merged. | The measure is `calc(66 * 0.630859375em)`, Inter's zero advance, so the width is identical once Inter loads. The Share Tech fallback `size-adjust` and overrides are adjusted. CLS is now at most 0.0026 on project details and 0 on the two articles that shifted most. A regression test holds the fonts and compares layout. |
| Moderate | Highlighted code blocks were keyboard stops (`tabindex="0"`) with no role or name, while tables already expose named regions.                                                                                                                                                                                                                           | A Shiki transformer adds `role="region"` and `aria-label="Code example"`. The writing test now finds the region by name.                                                                                                                                                                                                        |
| Low      | The navigation and entry lists used `list-style: none`, which drops the list role in WebKit. The prose lists already use the empty-marker workaround.                                                                                                                                                                                                   | Both use `list-style-type: ""`. VoiceOver output is unverified.                                                                                                                                                                                                                                                                 |

### WCAG 2.2.2 Pause, Stop, Hide (open risk, unchanged)

The owner chose unlimited effects with no control on 2026-12-03, so this
audit changes nothing. Analysis:

- **Fill** ends within 0.5 s, and the press runs only while the reader holds
  it. Neither is in scope.
- **Row slips** are 140 ms events every 8–20 s for as long as the hero is
  visible. Together they are moving content that starts automatically,
  runs alongside other content and lasts more than 5 s, so they are in
  scope.
- **Home's meter** moves continuously. This is the clearest failure of a
  strict reading.
- WCAG exempts only motion that is essential. The motion here is
  decorative and not essential. The reduced-motion and Save-Data
  preferences stop everything, but they are not a mechanism on the page,
  and readers who have not set them get no way to stop the motion.
  Scrolling the hero off screen is not a pause mechanism either.
- Flashing (2.3.1) is low risk: a slip shifts one 4 px row by one cell,
  with no large or high-contrast flashes.
- Options in increasing order of intrusion:
  1. Stop the meter and slips after 5 s, then leave the still.
  2. Add one site-wide, persisted “Reduce motion” toggle next to the theme
     switch.
  3. Restore a per-hero pause control.

  The first or second would satisfy 2.2.2 with the least visual change.

### Recommendations (not done, outside this fix scope)

- Record shelf's Markdown figure uses two `<img>` elements, one per theme.
  The hidden one still downloads, about 3.8 KB extra, and its URLs are not
  versioned. A theme-aware CSS still, as on the heroes, avoids both. This
  is a content change in a draft entry.
- `.lead` and `.entry p` still use `60ch`. Writing at 1440 px showed CLS of
  0.0005 from that. The same em-based measure would remove it, but the
  gain is small.
- DESIGN.md still describes a 44 px playback-button row, which the 2026-12-03
  decision removed.
- Manual checks still owed: VoiceOver and NVDA output, real Safari and
  Firefox, Windows high contrast, and physical iOS and Android devices.
  Playwright Firefox still fails to launch its profile on this Mac.

## Performance results

### Build output per route (review build)

Sizes are in KiB, as raw / gzip / Brotli. Every route shares one 18.0 KiB
stylesheet (4.3 KiB Brotli). Hero pages add 1.8 KiB of inline CSS. Hero
pages load a 1.9 KiB loader and the 10.4 KiB `extend-motion` chunk
(12.0 / 5.6 / 5.0 KiB together). Inline JS is the head gate, title fit and
theme script: 5.9 KiB, or 9.1 KiB on Home with the meter.

| Route          | Pages | HTML                          | Inline JS |
| -------------- | ----: | ----------------------------- | --------: |
| Home           |     1 | 16.8 / 5.8 / 4.9              |       9.1 |
| Writing        |     1 | 16.1 / 5.4 / 4.4              |       5.9 |
| Article        |    20 | 12.8–25.7 / 4.7–9.0 / 3.8–7.3 |       5.9 |
| Projects       |     1 | 13.3 / 4.2 / 3.5              |       5.9 |
| Project detail |     5 | 11.0–16.0 / 3.9–5.5 / 3.1–4.5 |       5.9 |
| About          |     1 | 16.3 / 5.6 / 4.5              |       5.9 |
| Work           |     1 | 14.2 / 5.0 / 4.1              |       5.9 |
| 404            |     1 | 3.4 / 1.3 / 1.0               |       1.5 |

The default build's Home, Writing and Projects HTML is 10.5–14.0 KiB raw
(3.0–4.3 KiB Brotli), because their lists are empty.

**Fonts:** three Latin WOFF2 files total 85,592 bytes: Inter 48,256,
Space Grotesk 22,288 and Share Tech 15,048. Every measured route fetched
all three, about 80% of the page transfer. All use `font-display: swap`
with metric-matched local fallbacks. Space Grotesk, the H1 face, has one
matching anonymous-CORS preload. Inter arrived around 930 ms on the
throttled profile, after LCP. Since the fix above, the swap causes no
measurable shift on project details or articles.

**Images:** 614 PNG dot grids (2.8 MB on disk). A route requests
1.4–14.9 KB: 1.4 KB on Home, 3.0–10.6 KB on project details, and 8.3 KB
(375 px) or 14.9 KB (1440 px) on About. They are 8-bit pixel grids drawn
with `pixelated` scaling, so a format change would gain little.

### Page loads (4× CPU, 1.6 Mbps, 150 ms)

These are medians of five cold runs per route on the default build, plus
one cold run per route on the review build.

| Sample                      | FCP / LCP median | LCP range  | CLS peak | Blocking proxy | Long animation frames | Theme-switch interaction | Transfer         |
| --------------------------- | ---------------- | ---------- | -------- | -------------- | --------------------- | ------------------------ | ---------------- |
| Default, 375 px light       | 488–520 ms       | 476–524 ms | 0        | 0 ms           | 1                     | 40–48 ms                 | 93,370–106,138 B |
| Default, 1440 px dark       | 492–512 ms       | 484–520 ms | 0.00045  | 0 ms           | 1                     | 40–48 ms                 | 93,370–106,138 B |
| Review, 375 px, all routes  | –                | 476–556 ms | 0.0026   | 0 ms           | 1                     | 40–48 ms                 | 93,401–115,478 B |
| Review, 1440 px, all routes | –                | 476–560 ms | 0.0022   | 0 ms           | 1                     | 40–48 ms                 | 93,401–119,826 B |

The review rows were measured after the font fix. Before it, the peak was 0.0996.
LCP is the hero title on Home and the lead or first paragraph elsewhere,
so it never waits for the art. On hero pages, FCP shows the unlit grid.
The fill starts at about 870–1010 ms and ends at 1230–1490 ms on this
profile, and the still is complete then. Each load had one long animation
frame (over 50 ms) during start-up. The interaction figure is the
longest Event Timing entry for a theme-switch click, an INP proxy.
Transfer includes Astro preview's compression of the HTML.
After load, the JS heap was 1.2–2.1 MB.

### Hero effects (4× CPU, no network throttle)

Two runs per row. The callback is the summed `requestAnimationFrame` work
per frame.

| Route and width  | Fill duration | Fill p95 | Idle p95 (meter) | Press p95 / max | Slip p95 | Frame interval p95 | Frames > 33 ms | Press recovery |
| ---------------- | ------------: | -------: | ---------------: | --------------: | -------: | -----------------: | -------------: | -------------: |
| Home, 375 px     |    365–367 ms |   0.2 ms |           0.7 ms |    0.9 / 2.3 ms |   0.9 ms |            16.8 ms |              0 |          2.1 s |
| Home, 1920 px    |        476 ms |   0.2 ms |           1.6 ms |    2.2 / 3.3 ms |   1.9 ms |            16.8 ms |              0 |          2.2 s |
| Writing, 375 px  |    365–366 ms |   0.1 ms |   no frames idle |    0.3 / 1.2 ms |   0.3 ms |            16.8 ms |              0 |          2.1 s |
| Writing, 1920 px |    478–481 ms |   0.5 ms |   no frames idle |    0.5 / 2.2 ms |   0.1 ms |            16.8 ms |              0 |          2.2 s |
| About, 375 px    |    355–361 ms |   0.2 ms |   no frames idle |    0.2 / 2.3 ms |   0.2 ms |            16.8 ms |              0 |          2.1 s |
| About, 1920 px   |    479–483 ms |   0.3 ms |   no frames idle |    0.4 / 1.5 ms |   0.9 ms |            16.8 ms |              0 |          2.2 s |

Each slip ran 135–149 ms over nine frames. Home keeps one meter canvas:
81 × 27 cells at 375 px and 240 × 80 at 1440–1920 px, 8.7 KB and 76.8 KB
of backing store. The effect canvas is created on demand and removed after
recovery, so no other route keeps a canvas. After the fill, a press and a
slip, the JS heap was 3.3–4.6 MB. GPU and compositor time is not included.

### Caching hints for static hosting

Astro preview sends `Cache-Control: no-cache` with an ETag. These are
recommendations for Phase 7, not applied here.

- **`/_astro/*`**: content-hashed file names, so `public, max-age=31536000, immutable`.
- **HTML, XML and `/fonts/*`**: revalidate. Fonts have stable names and
  could become immutable once they are fingerprinted.
- **`/hero/*.css`**: hashed names, so immutable. No page references these
  six generated files any more, now that every hero uses Extend. Dropping
  them is a possible cleanup.
- **`/hero/*.png`**: templates reference them with a `?v=` content hash,
  but Record shelf's Markdown figure does not. Keep revalidation until
  every reference is versioned and the host's query-string cache key is
  confirmed.
- Vercel compresses text responses with Brotli. The Brotli figures above
  approximate what readers will receive.

## Proposed budgets (PROPOSED, not approved)

The budgets apply per route on the throttled lab profile above. Each
leaves about 25–50% headroom over the largest measured value.

| Budget                                      | Measured max                             | Proposed limit                                   |
| ------------------------------------------- | ---------------------------------------- | ------------------------------------------------ |
| Total transfer, cold load                   | 119.8 KB (About, 1440 px)                | 150 KB                                           |
| HTML, Brotli                                | 7.3 KiB (longest article)                | 12 KiB                                           |
| CSS, decoded (file + inline)                | 19.8 KiB                                 | 25 KiB                                           |
| JS, decoded (modules + inline), Home        | 21.1 KiB                                 | 28 KiB                                           |
| JS, decoded, other hero pages               | 17.9 KiB                                 | 24 KiB                                           |
| JS, compressed (Brotli), any route          | 7.9 KiB (Home)                           | 12 KiB                                           |
| Fonts                                       | 85.6 KB, 3 files, 1 preload              | 90 KB, at most 1 preload                         |
| Images per route                            | 14.9 KB                                  | 30 KB                                            |
| LCP, median of 5                            | 520 ms median; 564 ms highest single run | 1.0 s                                            |
| CLS, peak                                   | 0.0026                                   | 0.01                                             |
| Blocking proxy (tasks over 50 ms after FCP) | 0 ms                                     | 50 ms                                            |
| Theme-switch interaction (INP proxy)        | 48 ms                                    | 100 ms                                           |
| Hero frame callback p95, 4× CPU, 1920 px    | 2.2 ms (Home press)                      | 4 ms; no frame over 33 ms in fill, slip or press |
| Fill end after fill start, 4× CPU           | 483 ms                                   | 600 ms                                           |

The December 2 proposal capped JS at 8 KiB. The shipped hero runtime is
about 18–21 KiB decoded, so that cap no longer fits. Whether to raise it,
as here, or to shrink the runtime is the owner's call.

## Not verified

These remain unverified:

- Screen-reader output (VoiceOver, NVDA).
- Real Safari, Firefox and Windows high contrast.
- Physical iOS and Android devices, including scroll lock and
  pull-to-refresh.
- Hosted Vercel headers and compression.
- Field data.
- Lighthouse scores, since Lighthouse is unavailable without adding a
  dependency.
- Real 200% and 400% browser zoom on content pages. Zoom was emulated by
  viewport width. Real zoom is tested for the hero grid only.
- GPU and compositor cost of the masked layers.
