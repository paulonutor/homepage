# Dot hero artwork

The meter, turntable (`record`), waveform ribbons, cassette and kite use the
Phase 5 approved light and dark compositions. The paired local masters
`lab-assets/hero-{name}-{light,dark}.png` are 2172 × 724. They were prepared as
original images for the prototype. The samples use the full 3:1 frame.

The 120 × 40 and 48 × 16 stills are byte-for-byte copies from
[`prototypes/assets/hero/`](../../prototypes/assets/hero/). The other grids
area-downsample the same masters with FFmpeg 9.0.1, matching the prototype
preparation method. The fixed-size range runs from 3 × 1 through 159 × 53 in
steps of three columns and one row. Each file is already sized to one pixel
per dot.

With the local masters and FFmpeg available, run:

```sh
node lab/prep/prep-site-heroes.mjs
```

The [hero collection](../../src/content/heroes/stills.json) maps the named
stills to their accessible text. Astro validates the PNG dimensions when it
loads the collection. The development comparison generates fixed-grid
stylesheets from them. Builds use the checked-in PNGs alone.

## About portrait

The C6 cool-sage portrait uses the same AI-generated scene in both themes.
The owner's reference photo was used locally as a likeness reference for
generation. The photo and full-size masters are kept outside the published
assets. The checked-in files are copies of the prepared C6 grids from
`explore-portrait`, with a wide composition up to 192 × 64 and a closer mobile
crop up to 129 × 43. Confirm artwork provenance and permission for public use
before publishing.

The Extend hero uses the 120 × 40 dark meter, the 129 × 43 mobile portrait
and the 192 × 64 wide portrait. CSS scales these stills into the central art
area and applies a 4 px dot mask. The four 1 px-wide PNGs reproduce the left
and right edge columns of the two portrait stills so the wall can continue
to the ends of the band. The width cap applies to each source asset.
