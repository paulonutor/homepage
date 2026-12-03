# Design system

The Phase 5 [prototypes](prototypes/) are the visual reference. The CSS is the
source of truth for token values and rules.

| Source                                        | Defines                                                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [`tokens.css`](src/styles/tokens.css)         | Light and dark palettes, meter colors, spacing, type sizes, line height, shell width, reading measure and gutters. |
| [`fonts.css`](src/styles/fonts.css)           | Self-hosted typefaces, weights and fallback metrics.                                                               |
| [`base.css`](src/styles/base.css)             | Default text and links, keyboard focus and the skip link.                                                          |
| [`layout.css`](src/styles/layout.css)         | Shell, header, footer and responsive grids.                                                                        |
| [`components.css`](src/styles/components.css) | Hero grid snapping, title panel, theme-specific pictures, buttons, prose, entries and cards.                       |
| [`pages.css`](src/styles/pages.css)           | Project, About and Work content styles.                                                                            |

The OS selects the default palette. [`ThemeToggle.astro`](src/components/ThemeToggle.astro)
can force either color scheme and switch the corresponding hero picture. The
header uses a text-only Share Tech button with a 44 px target and names the
action it will take.

## Dot heroes

Every page hero uses the Extend display. The band stays dark in both themes
and uses 4 px cells across the viewport. The stills, Home's meter and the
outer grid share one SVG dot mask, so browser zoom keeps a single grid. A
muted outer grid surrounds the art, and About repeats the portrait's sage wall
instead. The `--hero-*` tokens in
[`tokens.css`](src/styles/tokens.css) give every hero the same 3:1 art frame:
the page width, less the gutters on narrow screens, snapped to 12 px. The band
is 108 px tall at 375 px, 232 px at 768 px and 320 px from 1024 px. The
dev-only comparison still shows the earlier 8 px, 6 px and 120-column grids.
Cards use a 48 × 16 source and a matching fluid mask in each theme.

Every hero ships the random fill, row slip, liquid press and hero-to-hero
transition described in the [hero effects notes](docs/portrait-motion-review.md).
The effects have no time limit: row slips repeat at random 8–20 s intervals
and Home's meter keeps running while the hero is visible. No hero has a
Pause/Play control. Reduced motion, Save-Data, 2G and forced colors show
the still instead, and offscreen heroes and hidden tabs suspend the effects.
WCAG 2.2.2 (Pause, Stop, Hide) is an open owner decision; see
[DECISIONS.md](DECISIONS.md#unlimited-hero-effects-2026-12-03).

At 36rem and up, the title panel sits 16 px from the left and bottom
edges on the 4 px grid, with 8 px padding and a 28rem width cap.
CSS starts with an intrinsic width. An inline script snaps it before
first paint and gives unusually long headings a row below the dots. Below
36rem every title goes below the dots. The hero art cannot be selected or
dragged; the title stays selectable. On Home, the still stays visible as
the meter canvas fades in over 400 ms.

## Writing

Writing and article pages use the waveform hero. The index lists dates,
titles and excerpts, with dates stacked above titles on small screens.
Articles center the metadata and prose on the same 66ch measure. Narrow
screens use the available width inside the shared gutters. Code blocks and
wide tables scroll within that measure and are reachable by keyboard.

## Projects

The index and draft details use the record player hero. Cards on the index
and Home use compact project artwork, a linked title, a Share Tech status
and a short description. The grid fits three, two or one equal-width columns
as space allows. Each card has one tab stop, with a focus outline around the
whole card.

Project details share the article's 66ch column. The status, year, role and
stack wrap in the metadata strip. Project links wrap on their own row within
that strip. Missing optional fields leave no empty slots.

## About and Work

About uses the C6 cool-sage portrait in both themes, with a closer crop below
36rem. The desktop title panel keeps its physical spacing on the 4 px grid.
Skills and Timeline share a row, as do Now and Elsewhere. The pairs stack in
reading order on narrow screens. The timeline aligns dates against roles and
puts any notes beneath the role.

Work uses the cassette hero. Services and selected project cards use the
two-column grid and stack on narrow screens. The process and contact text
use the reading measure. The footer Contact link goes to the Work contact
section when Work is available.
