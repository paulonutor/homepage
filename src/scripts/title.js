// @ts-check

// Run as the hero is parsed so the fitted width is available for first paint.
(() => {
  const hero = document.currentScript?.previousElementSibling;
  const heading = hero?.querySelector(".hero__title");
  const dots = hero?.querySelector(".dots-box");
  if (
    !(heading instanceof HTMLElement) ||
    !(dots instanceof HTMLElement) ||
    !hero
  )
    return;

  const fit = () => {
    heading.style.removeProperty("width");
    delete heading.dataset.belowGrid;
    const cell = parseFloat(getComputedStyle(heading).paddingLeft);
    if (cell <= 0) return;

    const range = document.createRange();
    range.selectNodeContents(heading);
    const textWidth = Math.max(
      0,
      ...Array.from(range.getClientRects(), (rect) => rect.width),
    );
    const fittedWidth = Math.ceil((textWidth + 2 * cell) / cell) * cell;
    heading.style.width = `${fittedWidth}px`;

    // Long titles or larger user fonts may need the full-width heading.
    if (
      heading.getBoundingClientRect().height + 4 * cell >
      dots.getBoundingClientRect().height + 0.5
    ) {
      heading.style.removeProperty("width");
      heading.dataset.belowGrid = "";
    }
  };

  fit();
  if (typeof ResizeObserver === "function") {
    // The heading breakpoint can change while the snapped dots stay the same width.
    new ResizeObserver(fit).observe(hero);
  } else {
    window.addEventListener("resize", fit);
  }
  document.fonts.addEventListener("loadingdone", fit);
})();
