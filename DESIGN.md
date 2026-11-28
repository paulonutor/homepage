# Design system

The Phase 5 [prototypes](prototypes/) are the visual reference. The CSS is the
source of truth for token values and rules.

| Source                                        | Defines                                                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [`tokens.css`](src/styles/tokens.css)         | Light and dark palettes, meter colors, spacing, type sizes, line height, shell width, reading measure, gutters and dot cell. |
| [`fonts.css`](src/styles/fonts.css)           | Self-hosted typefaces, weights and fallback metrics.                                                                         |
| [`base.css`](src/styles/base.css)             | Default text and links, keyboard focus and the skip link.                                                                    |
| [`layout.css`](src/styles/layout.css)         | Shell, header, footer and responsive grids.                                                                                  |
| [`components.css`](src/styles/components.css) | Hero grid snapping, title panel, theme-specific pictures, buttons, prose, entries and cards.                                 |
| [`pages.css`](src/styles/pages.css)           | Project, About and Work content styles.                                                                                      |

The OS selects the default palette. [`ThemeToggle.astro`](src/components/ThemeToggle.astro)
can force either color scheme and switch the corresponding hero picture. The
hero layout rules are present for M2.
