# Extend hero motion review

On the review build, Home and About start with a muted unlit grid. One random
fill covers the full band, including the sage extension on About. Home then
hands its Pause/Play control back to the existing meter. About keeps the
control for the row slip and liquid press.

| Effect       | Below 576 px                           | 576 px and wider                       |
| ------------ | -------------------------------------- | -------------------------------------- |
| Fill         | 360 ms, full band                      | 480 ms, full band through 2560 px      |
| Row slip     | 4 px row, 4 px offset, up to 55% blend | 4 px row, 4 px offset, up to 48% blend |
| Liquid press | 25 px contact radius                   | 31 px contact radius                   |

The fill shuffles the cell order once, advances a cursor through it, and
uploads one grid-resolution Canvas frame per refresh. Clearing a cell
reveals the underlying CSS-rendered art at that position, including the
approved portrait resampling. The final frame removes the overlay.
The Home wings already use the off-dot color, so visibly lit cells
appear only in the meter art.

The slip lasts 140 ms, separated by 8–20 seconds of visible playback. It
shifts one randomly chosen row, avoids repeating the previous row, and fades
back into alignment. The flat wings repeat their edge columns horizontally,
so a one-cell shift usually has no visible effect on them. At 1920 px, the
captured full-band and art-only frames matched pixel for pixel. Prefer the
full-band addressing model and keep the one-cell limit.

The press uses the previous liquid film's squeeze, diffusion, wake and
rebound, with the working area bounded by the contact and its wake. The
rim blends toward muted sage, and the trough blends toward the dark
substrate. Only affected cells receive a Canvas overlay. The effect carries
across the seam and is easier to see against the outer wall than over
faces and other detailed artwork. Retain the full-band input area. Mouse
contact starts immediately, and hover leaves the still alone. Touch starts
after a 150 ms hold or an 8 px horizontal drag with horizontal travel more
than 1.25 times vertical travel. Vertical pans and pinch zoom remain native.

The Home/About transition uses the browser's cross-document snapshots and
a 280 ms outgoing fade over the incoming random fill. It no longer encodes
a dissolve sprite at navigation time. The outgoing band includes the wings,
and the incoming title remains above it. The two bands have different
heights, so the extra rows appear at the outer edge of the overlap.
Unsupported browsers use normal navigation and the same incoming fill.

## Review controls

Open these routes in local development or an `INCLUDE_DRAFTS=1` build.

- `/about/` for the whole candidate or `/about/?slip=art` for art-only slip.
- `/about/?fill=0&slip=off` to isolate the press.
- `/?fx=all` to try slip and press on Home instead of the procedural meter.
- `?fx=0` to turn off the candidate or `?transition=0` to isolate navigation.
  On Home, `?fx=0` retains the existing meter.

The still stays available with JavaScript disabled, reduced motion, forced
colors, Save-Data or 2G. The initial unlit state times out after 1.2 seconds
if enhancement fails to start. Pause/Play, offscreen and hidden tabs suspend
active time. Reduced motion and Save-Data remove the active overlay.
`heroMotion.ship` remains false and the default build omits the candidate
styles, head gate and runtime.

The local frame gallery and raw timing data are in the Git-ignored
`lab-assets/hero-effects-extend/` directory. Open `compare.html` there and
select a frame to inspect the grid at full resolution. The gallery includes
375, 1440, 1920 and 2560 px fills, both slip scopes, press and drag at 375
and 1920 px, and the Home-to-About transition.

## Measurements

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
