# Hero effects

The owner approved the random fill, row slip, liquid press and hero
transition for production on 2026-12-03, on desktop and touch screens.
The default build ships them on every page hero: Home, About, Writing,
Projects, Work, articles and project details. All of these heroes use
the same always-dark band, 4 px cells and height.

## Shared hero frame

Tokens in [`tokens.css`](../src/styles/tokens.css) define one 3:1 art
frame for every hero. The frame spans the 60rem page, keeps the gutters
on narrow screens and snaps to 12 px, so its height is whole cells. The
hero resolves the tokens against the main element. The band extends the
art to both viewport edges.

| Viewport  | Art frame | Band height |
| --------- | --------- | ----------- |
| 375 px    | 324 px    | 108 px      |
| 768 px    | 696 px    | 232 px      |
| 1024 px + | 960 px    | 320 px      |

Home's art used to follow the text column and a 24 px step, giving
104 px at 375 px and 296 px at desktop widths. It now follows the
About geometry. The title panel stays 16 px from the art's left and
bottom edges on whole cells, and moves below the band under 36rem.

## Browser zoom

Browser zoom (Cmd + and Cmd −) gives the 4 px cell a fractional device
size, such as 4.4 px at 110% or 3.2 px at 80%. On 2026-12-03 the owner
reported wings whose dots did not scale like the art, and a 1 px gap
beside Home's meter.

The cause was the dot mask. Each wing and the still repeated its own
4 px radial-gradient tile. Chromium stores a repeated tile size in 1/64
device pixel steps, so at 110% every tile was 4.39 px instead of 4.4 px.
Each element drifted from its own left edge, and the grids no longer met
at the seams. Gradient tiles also resolve at pixel centers, so at 1×
density their dots covered 75% of a cell and the size changed with zoom.
Home's meter drew anti-aliased canvas circles with 64% coverage instead,
so its dots never matched the wings.

The wings, the still, Home's meter and the effect frame now share one
mask. It is a single SVG pattern tile of 2048 × 128 cells, sized from
`--matrix-cell`, with a circle of radius 0.45 cells per cell. The tile
covers any band, so the dot positions come from vector coordinates. The
meter canvas holds one pixel per cell and scales with
`image-rendering: pixelated`, like the effect frame, so neither depends
on the device pixel ratio. A display change needs no redraw. A zoom
changes the band in CSS pixels, so the existing resize observers rebuild
the effect grid and the meter's column count.

Real Chromium page zoom from 33% to 500% at 1× and 2× density measured
seam offsets of 0.11 device pixels or less after the fix, against up to
2.1 pixels before. At 25% and 2× density a cell is 2 device pixels, too
small to measure a pitch, so the test checks only the geometry there. Within one wing, Chromium can still compress the grid
by up to 0.6 device pixels when the wing starts at a fractional device
position. `tests/hero-zoom.spec.ts` drives real page zoom through a small
generated extension. Neither an emulated device scale factor nor CSS
`zoom` reproduces it.

## Effects

| Effect       | Below 576 px                           | 576 px and wider                       |
| ------------ | -------------------------------------- | -------------------------------------- |
| Fill         | 360 ms, full band                      | 480 ms, full band                      |
| Row slip     | 4 px row, 4 px offset, up to 55% blend | 4 px row, 4 px offset, up to 48% blend |
| Liquid press | 25 px mouse, 50 px touch radius        | 31 px mouse, 62 px touch radius        |

Every hero page starts with a muted unlit grid. One random fill covers
the full band, then reveals the still. The slip lasts 140 ms every
8–20 seconds of visible playback and shifts one random row by one cell.
Slips continue for as long as the hero is visible. The press squeezes the film under
the contact, leaves a wake and rebounds. Only affected cells receive the
Canvas overlay, and release recovers the still exactly.

A fingertip covers about 10 mm, which is roughly a 30 px radius on
current phones. Touch therefore uses twice the mouse radius, so the
trough and rim show around and beyond the finger. The mouse radius is
unchanged.

Home's procedural meter starts after the fill and keeps running under
the slip and press. Each meter frame publishes its cell colors, so the
overlay mixes into the live bars rather than the prepared still. If the
meter stops, the overlay returns to the still.

Mouse contact starts immediately, and hover leaves the still alone.
Touch starts after a 150 ms hold, or an 8 px horizontal drag with
horizontal travel more than 1.25 times vertical travel. The band uses
`touch-action: pan-y pinch-zoom` only while the press is available, so
a vertical swipe that moves before the hold scrolls the page and pinch
zoom stays native.

Once a touch press is active, the page does not scroll until the finger
lifts, and the press follows the finger in every direction. The owner
asked for this on 2026-12-03. `touch-action` cannot change during a
gesture, so the band has one non-passive `touchmove` listener that
cancels the move while a touch press is active and does nothing
otherwise. Browsers decide at touch start whether a gesture's moves can
be cancelled, so the listener stays attached rather than being added on
activation. Cancelled moves also keep pull-to-refresh and scroll
chaining from starting. The band is not a scroll container, so
`overscroll-behavior` would have no effect and is not used. Touch
pointers are captured by the band implicitly, so moves outside the band
still reach the press. A cancelled touch recovers the still like a
release.

Chromium does not let a page cancel the moves of a touch that lands while
the page is still coasting from a fling. If that touch holds and then
drags vertically, the page scrolls and the press releases as before.

The native cross-document transition runs between any two hero pages.
The outgoing hero fades out over 280 ms above the incoming fill, and
the incoming title stays on top. It adds no navigation delay. Browsers
without cross-document view transitions navigate normally.

The still remains the state without JavaScript, with reduced motion,
forced colors, Save-Data or 2G. The initial unlit state times out after
1.2 seconds if enhancement fails to start. Offscreen heroes and hidden
tabs suspend all effects. The owner removed the Pause/Play control on
2026-12-03, so no hero has a button.

The art is not text, and selection would collide with the press. On
desktop and touch screens the art, band and canvases use
`user-select: none`, `-webkit-touch-callout: none` and a transparent tap
highlight. The canvases are not draggable. The art cancels `selectstart`,
`dragstart` and `contextmenu`, so a right click or long press shows no
menu there. The title sits outside the art box. It keeps
`user-select: text`, can be selected and copied, and never starts the
press.

### WCAG 2.2.2 (Pause, Stop, Hide)

The fill is one-shot and ends within 0.5 seconds. A press runs only while
the reader touches the art. It settles about 2.3 seconds after a mouse
release and 2.8 seconds after a touch release. Each slip lasts 140 ms
and repeats every 8–20 seconds of visible time with no limit.

Home's procedural meter moves continuously while the hero is visible.
Without a control, the only ways to stop the meter and the slips are a
reduced-motion, Save-Data or 2G preference, or scrolling the hero off
screen. A strict reading of 2.2.2 would need a pause control or an end
within five seconds.

On 2026-12-03 the owner chose unlimited running effects with no pause
control for now. An earlier three-slip limit was removed, and no effect
settles on a timer. 2.2.2 remains open, and the owner will revisit it
later. Reduced motion still stops everything.

## Review controls

Local development and `INCLUDE_DRAFTS=1` builds accept these query
flags. Production ignores them.

- `?fx=0` turns the effects off. On Home the meter still runs.
- `?fill=0`, `?slip=off`, `?slip=art` and `?press=off` isolate one effect.
- `?transition=0` isolates navigation.

The only development route is `/dev/hero-compare`, which `astro dev`
injects. Builds contain no review panel.

## Verification (2026-12-03)

`tests/hero-effects-ship.spec.ts` covers the shared height on all
seven hero routes, the default build, Home's live meter, slip timing
and slips continuing past three, the absent playback control, art and title
selection, and axe on every enhanced hero.

Chromium touch tests use the iPhone 13 and Pixel 7 profiles and send
touches through DevTools input, which applies `touch-action`. On Home
and About they check that:

- A vertical swipe over the band scrolls the page and never starts the
  press.
- After a hold, a horizontal drag start or a few pixels of drift, vertical
  drags down, up and past the band leave `scrollY` at 0 with no scroll
  event, and the press follows the finger vertically.
- A cancelled touch recovers the still, and a swipe after release
  scrolls again.
- A still finger starts the press 150 ms or more after contact.
- A horizontal drag starts it in under 150 ms without scrolling.
- The trough follows the finger, with the rim less than 150 px ahead.
- Release restores the still pixel for pixel.
- A held touch paints more than three times the area of a held mouse
  press and reaches more than 60 px from the contact.
- A 900 ms long press on the art selects nothing, and any context menu
  event is cancelled.

The fill and a row slip also run on both profiles.

Headless WebKit with the iPhone 13 profile runs the fill, a slip and
the press, and recovers the still pixel for pixel. Playwright cannot
drag a real touch in WebKit, so that test drives the runtime with touch
pointer events. It also checks that the band cancels a `touchmove` only
while a press is active, including after vertical moves. It does not
verify Safari's scroll gesture handling, so whether iOS Safari honours
the cancelled moves is unverified, as is Android pull-to-refresh.
WebKit also confirms `-webkit-user-select: none` and the transparent tap
highlight on the art, and selection in the title. Desktop WebKit does not
support `-webkit-touch-callout`, so the iOS long-press callout and
loupe are unverified. Physical iOS and Android devices remain
unverified.

## Touch press measurements (2026-12-03)

Playwright 1.65.1 drove headless Chromium on a Mac14,3 with the iPhone 13
and Pixel 7 profiles and DevTools touch input. Each held press was read
750 ms after touch start on About's wall. Callback p95 covers three
hold, drag and release runs at 4× CPU throttle. Visible change counts CSS
pixels whose color moved by 12 or more levels. A 10 mm fingertip is
about a 30 px radius on both phones.

| About, held press    | Painted area | Reach  | Visible outside finger | Callback p95 | Recovery |
| -------------------- | ------------ | ------ | ---------------------- | ------------ | -------- |
| iPhone 13, 25 px     | 3,168 px²    | 45 px  | 98 px²                 | 0.1 ms       | 2.3 s    |
| iPhone 13, 50 px     | 12,032 px²   | 73 px  | 1,049 px²              | 0.2–0.3 ms   | 2.8 s    |
| Pixel 7, 25 px       | 3,280 px²    | 45 px  | 121 px²                | 0.1–0.2 ms   | 2.3 s    |
| Pixel 7, 50 px       | 12,416 px²   | 72 px  | 1,692 px²              | 0.2 ms       | 2.8 s    |
| 1920 px touch, 31 px | 5,024 px²    | 53 px  | –                      | 0.2 ms       | 2.3 s    |
| 1920 px touch, 62 px | 21,024 px²   | 119 px | –                      | 0.5–0.7 ms   | 2.8 s    |

The mouse at 1920 px is unchanged at 31 px, with a 0.3 ms p95. All
callback times stay below the earlier 0.8–1.1 ms press figures. On Home
the measured callbacks include the live meter, about 3 ms p95 with either
radius. A 2.5× touch radius reached about 100 px and nearly filled the
108 px band at 375 px, so the branch uses 2×. The press keeps its
position under the finger with no offset. The ignored gallery is
`lab-assets/hero-touch-polish/compare.html` in the main checkout.

Removing the control row moves the content below the hero 52 px up on
wide screens. The owner confirmed this spacing on 2026-12-03.

The meter's frame loop read the reduced-motion query on every frame.
Chromium then dropped the query's change event, so a running meter
ignored reduced motion switched on while it played. The old tests paused
the meter first and missed this. A frame that cannot paint now settles
the playback state itself.

## Production measurements

Playwright 1.65.1 drove headless Chromium at DPR 1 on a Mac14,3. Each
row is the median of five fresh contexts. Home and Writing came from a
default build served without compression. About is a draft, so its row
came from the review build. Reduced motion stands in for the build
without effects.

| Page and width   | LCP, reduced / effects | Fill start / end |
| ---------------- | ---------------------- | ---------------- |
| Home, 375 px     | 20 / 20 ms             | 22 / 388 ms      |
| Home, 1440 px    | 24 / 24 ms             | 23 / 505 ms      |
| Writing, 375 px  | 20 / 20 ms             | 21 / 389 ms      |
| Writing, 1440 px | 24 / 24 ms             | 22 / 505 ms      |
| About, 375 px    | 24 / 24 ms             | 38 / 406 ms      |
| About, 1440 px   | 28 / 28 ms             | 39 / 523 ms      |

There were no long tasks. Layout shift was zero, except for 0.0004 on
Writing at 1440 px with and without effects.

The effect runtime is two modules: a 1,894-byte loader and the
10,546-byte `extend-motion` chunk. Together they are 5.8 KB with gzip
and 5.2 KB with Brotli. Each hero page also inlines about 6 KB of head
gate, styles, title fitting and theme scripts. Home adds the meter
module, for 22.6 KB of script in total, or 8.7 KB with gzip. These are
measurements only. The M6 budgets are not yet approved.

The local gallery is in the Git-ignored
`lab-assets/hero-effects-ship/` directory. Its `compare.html` shows
Home and About at 375, 768, 1440 and 1920 px, along with fill, slip and
press strips. `measurements.json` holds the raw timings.

## Review measurements (`hero-effects-extend`)

Playwright 1.65.1 drove headless Chromium at DPR 1 on a Mac14,3. Each
fill and still-only baseline used five fresh browser contexts per width.
Timing includes the Canvas callback and its upload, but excludes GPU
compositing. Fill completion is measured from navigation start separately
from LCP because LCP can precede the fully revealed artwork.

| About width | Canvas grid | LCP without / with fill | Full art visible, median | Fill callback p95 / max |
| ----------- | ----------- | ----------------------- | ------------------------ | ----------------------- |
| 375 px      | 93 × 27     | 52 / 48 ms              | 402 ms                   | 0.1 / 0.3 ms            |
| 1440 px     | 360 × 80    | 48 / 44 ms              | 523 ms                   | 0.2 / 0.2 ms            |
| 1920 px     | 480 × 80    | 52 / 52 ms              | 528 ms                   | 0.2 / 0.3 ms            |
| 2560 px     | 640 × 80    | 48 / 56 ms              | 520 ms                   | 0.2 / 0.3 ms            |

The frame interval p95 was 16.7 ms at all four widths. The Canvas upload
p95 was 0.1 ms. At 4× CPU throttle, the 1920 px fill callback p95 was
0.7 ms, upload p95 was 0.4 ms, and the art finished at 600 ms median.
The sample showed zero layout shift and no tasks of 50 ms or longer.
The LCP comparison varies by up to 8 ms in either direction at this
sample size.

The grid backing store, source and output pixels, shuffle order and
pressure fields total about 69 KiB at 375 px, 789 KiB at 1440 px,
1.03 MiB at 1920 px and 1.37 MiB at 2560 px at peak. These are storage
estimates from array sizes and an RGBA Canvas backing store. Decoded
source images, browser surface copies and GPU memory are additional.

At 4× CPU throttle, three hold–drag–release runs per width gave press
callback p95 times of 0.8 ms at 375 px, 1.0 ms at 1920 px and 1.1 ms at
2560 px. The frame interval p95 was 16.7–16.8 ms with occasional 33 ms
intervals. The last active frame occurred 1.94–1.95 s after release at
375 px, 2.18–2.19 s at 1920 px and 2.21–2.26 s at 2560 px. The 1920 px
held contact changed about 2,800 pixels on the wing, with channel
changes of up to 44 levels darker and 4 levels brighter.

At 1920 px, two normal-speed slip samples each produced nine frames,
with a 0.5 ms maximum callback and no long tasks. Two 4× CPU-throttled
samples varied. One produced nine frames with a 2 ms maximum callback.
The other produced one frame with a 49 ms callback and recorded long
tasks. The slip scheduler drops elapsed frames, so a busy thread can make
the event easy to miss. Keep the 140 ms duration for review.

Nine navigations per setting at 1920 px gave median response start
times of 8.5 ms without the native transition and 7.5 ms with it. The
first contentful paint median was 32 ms without the transition and
40 ms with it. The wing's substrate stayed at RGB(24, 29, 26) in the
captured transition frames.

The 113-test serial Chromium suite covers grid alignment, exact still recovery, keyboard
controls, native touch-event emulation, preference changes, and
bidirectional native navigation. Axe reported zero violations in the
exercised review states, including the WCAG 2.2 AA rules in the scan.
Headless WebKit also showed aligned fill and pixel-identical still recovery
at 375 and 1920 px. Physical Safari/Android input and GPU timing remain unverified.
