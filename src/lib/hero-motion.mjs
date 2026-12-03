import { reviewMode } from "./review-mode.mjs";

// The owner approved the fill, row slip, liquid press and hero transition for
// production on 2026-12-03. Review builds add the comparison query flags.
export const heroMotion = { ship: true, fill: true, transition: true };

export function heroMotionConfig(dev) {
  const review = reviewMode(dev);
  return heroMotion.ship || review
    ? { review, fill: heroMotion.fill, transition: heroMotion.transition }
    : false;
}
