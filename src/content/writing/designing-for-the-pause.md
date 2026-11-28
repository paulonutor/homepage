---
title: Designing for the pause
description: A note on what an animated illustration should show before it moves and after it stops.
publishedAt: "2026-11-12"
updatedAt: "2026-11-18"
tags: [Design, Motion]
hero: waveform
draft: true
---

A looping illustration has to begin somewhere. The frame at that point may be a good poster, or it may be a half-drawn shape that makes sense only after a few seconds. The difference becomes obvious as soon as you look at the page with motion turned off.

Start by choosing a still you would be happy to print. For a level meter, that means giving the bars enough variation to show what they are without leaving so much empty space that the picture looks unfinished. Only then decide how the bars should move.

## Give the still its own job

The poster and the animation have different timing. The poster may sit next to a heading for as long as someone takes to read it. The moving image has a few seconds to change shape and settle. A frame that works for both is convenient, but a deliberate poster is worth keeping if the opening beat is too quiet.

<figure>
  <img src="/hero/waveform-light-120x40.png" width="120" height="40" alt="Broad blue and orange waveform ribbons crossing a pale field.">
  <figcaption>The waveform still at its original 120 by 40 sample resolution.</figcaption>
</figure>

### Check it at the smallest size

A narrow screen makes it easy to miss small changes in color. Two adjacent bars may merge and a thin line can disappear altogether. Check the picture at its intended mobile size before investing time in the loop.

- Keep the main shape readable when adjacent samples blend.
- Leave clear space around the heading and the playback button.
- Check the same frame in both palettes.

> A useful pause leaves a picture you would have been willing to show as a still.

## Keep the playback rules close to the picture

A pause belongs to the reader. A scroll or theme change should leave that choice intact. The page can still stop drawing while the illustration is offscreen and can redraw a paused frame in the new palette.

<div class="table-scroll" tabindex="0" role="region" aria-label="Playback behavior">

| Situation              | Illustration               | Playback control             |
| ---------------------- | -------------------------- | ---------------------------- |
| First load             | Show the prepared still    | Available when motion starts |
| Reader presses pause   | Freeze the current frame   | Stays available              |
| Reduced motion enabled | Restore the prepared still | Hidden while motion is off   |

</div>

### Resume at the same point

If the animation uses elapsed time, keep that time when the reader pauses or scrolls away. Reset the previous frame timestamp on return so the next tick does not count the gap as part of the animation.

```js
const advance = !paused && isVisible && !prefersReducedMotion;
const nextElapsed = advance
  ? elapsed + Math.min(frameDelta, maximumFrameDelta)
  : elapsed;
drawMeter(nextElapsed);
```

Try it in this order:

1. Pause the picture and scroll until it leaves the viewport.
2. Change the theme, then scroll back to the picture.
3. Resume and check that the bars continue from the same point.

A short fade between the still and the first moving frames helps when the two images have different compositions. Keep it short enough that it feels like a change of state. If the page works without the moving part, the loop can be as small as it needs to be.
