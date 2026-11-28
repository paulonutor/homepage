for (const hero of document.querySelectorAll<HTMLElement>(".hero-wrap")) {
  const title = hero.querySelector<HTMLElement>(".hero__title");
  const box = hero.querySelector<HTMLElement>(".dots-box");
  if (!title || !box) continue;

  const heading = title;
  const dots = box;
  let request = 0;

  function fit() {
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
    const cap = heading.getBoundingClientRect().width;
    const fittedWidth = Math.ceil((textWidth + 2 * cell) / cell) * cell;
    heading.style.width = `${Math.min(cap, fittedWidth)}px`;

    // Long titles or larger user fonts may need the full-width heading.
    if (
      heading.getBoundingClientRect().height + 4 * cell >
      dots.getBoundingClientRect().height + 0.5
    ) {
      heading.style.removeProperty("width");
      heading.dataset.belowGrid = "";
    }
  }

  function schedule() {
    cancelAnimationFrame(request);
    request = requestAnimationFrame(fit);
  }

  if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(dots);
  window.addEventListener("resize", schedule);
  void document.fonts.ready.then(schedule);
  schedule();
}
