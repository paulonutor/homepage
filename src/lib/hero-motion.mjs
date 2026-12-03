import { reviewMode } from "./review-mode.mjs";

// Extend motion remains a review candidate until the owner enables shipping.
export const heroMotion = { ship: false, fill: true, transition: true };

export function heroMotionConfig(dev) {
  const review = reviewMode(dev);
  return heroMotion.ship || review
    ? { review, fill: heroMotion.fill, transition: heroMotion.transition }
    : false;
}
