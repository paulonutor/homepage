import { createDotRenderer } from "./dots";

interface NetworkInformation extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

const frameInterval = 1000 / 30;
const fadeDuration = 400;
const sourceWidth = 480;
const sourceHeight = 160;

function paintMeter(
  context: CanvasRenderingContext2D,
  seconds: number,
  palette: string[],
) {
  const [background, band, low, mid, high] = palette;
  context.fillStyle = background;
  context.fillRect(0, 0, sourceWidth, sourceHeight);
  context.fillStyle = band;
  context.fillRect(0, 72, sourceWidth, 88);
  for (let bar = 0; bar < 30; bar++) {
    const level =
      4 +
      bar * 0.12 +
      1.6 * Math.sin(seconds * 2.4 + bar * 1.24) +
      1.2 * Math.sin(seconds * 3.1 - bar * 2.52);
    const segments = Math.max(2, Math.min(10, Math.round(level)));
    for (let segment = 0; segment < segments; segment++) {
      context.fillStyle = segment < 4 ? low : segment < 7 ? mid : high;
      context.fillRect(bar * 16, 144 - segment * 14, 12, 10);
    }
  }
}

function enhanceMeter(hero: HTMLElement) {
  const box = hero.querySelector<HTMLElement>(".dots-box");
  const picture = box?.querySelector<HTMLElement>(".dot-picture");
  const still = picture?.querySelector(".dot-picture__still");
  const title = hero.querySelector<HTMLElement>(".hero__title");
  const button = hero.querySelector<HTMLButtonElement>("[data-hero-playback]");
  if (
    !box ||
    !picture ||
    !still ||
    !title ||
    !button ||
    !("IntersectionObserver" in window)
  )
    return;

  const source = document.createElement("canvas");
  source.width = sourceWidth;
  source.height = sourceHeight;
  const context = source.getContext("2d");
  if (!context) return;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = (
    navigator as Navigator & { connection?: NetworkInformation }
  ).connection;
  const listeners = new AbortController();
  const { signal } = listeners;
  const paletteProbe = document.createElement("span");
  paletteProbe.hidden = true;
  hero.append(paletteProbe);
  const palette = [
    "matrix-off",
    "meter-band",
    "meter-low",
    "meter-mid",
    "meter-high",
  ].map((token) => {
    paletteProbe.style.color = `var(--${token})`;
    return getComputedStyle(paletteProbe).color;
  });
  paletteProbe.remove();

  let renderDots: ReturnType<typeof createDotRenderer>;
  let intersection: IntersectionObserver | undefined;
  let resize: ResizeObserver | undefined;
  let request = 0;
  let onScreen = false;
  // The Extend runtime may have paused the shared control during the fill.
  let paused = button.classList.contains("btn--chip");
  let lastFrame: number | undefined;
  let elapsed = 0;
  let width = 0;
  let columns = 120;
  const staticOnly = () =>
    motion.matches ||
    connection?.saveData ||
    ["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
  const canPaint = () => onScreen && !document.hidden && !staticOnly();

  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    lastFrame = undefined;
  }

  function restoreStill() {
    stop();
    if (!canvas.isConnected) return;

    const moveFocus = document.activeElement === button;
    canvas.remove();
    box?.dispatchEvent(new CustomEvent("meterframe", { detail: null }));
    picture?.style.removeProperty("opacity");
    if (button) button.hidden = true;
    if (moveFocus && title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }

  function disableEnhancement() {
    listeners.abort();
    intersection?.disconnect();
    resize?.disconnect();
    restoreStill();
  }

  function paint() {
    try {
      if (!context || !box || !picture || !button) return;
      paintMeter(context, elapsed / 1000, palette);
      const cells = renderDots(source, width, columns);
      if (!cells) return;
      // The Extend overlay mixes its slip and press into the live colors.
      box.dispatchEvent(new CustomEvent("meterframe", { detail: cells }));

      // The prepared artwork differs from the procedural meter at t=0.
      const opacity = Math.min(1, elapsed / fadeDuration);
      canvas.style.opacity = String(opacity);
      picture.style.opacity = opacity === 1 ? "0" : "1";
      if (!canvas.isConnected) {
        box.append(canvas);
        button.hidden = false;
      }
    } catch {
      disableEnhancement();
    }
  }

  function frame(now: number) {
    request = 0;
    if (paused || signal.aborted || !canPaint()) return;

    const delta = lastFrame === undefined ? frameInterval : now - lastFrame;
    if (delta >= frameInterval) {
      if (lastFrame !== undefined) elapsed += delta - (delta % frameInterval);
      lastFrame = now - (delta % frameInterval);
      paint();
    }
    if (!signal.aborted) request = requestAnimationFrame(frame);
  }

  function syncPlayback() {
    if (signal.aborted) return;
    if (staticOnly()) {
      restoreStill();
    } else if (!canPaint()) {
      stop();
    } else if (paused) {
      stop();
      paint();
    } else if (!request) {
      request = requestAnimationFrame(frame);
    }
  }

  function updateSize() {
    if (!box || !still) return;
    width = box.getBoundingClientRect().width;
    const maskSize = getComputedStyle(still).maskSize;
    const cell = parseFloat(maskSize);
    columns =
      cell > 0 && maskSize.endsWith("px")
        ? Math.round(width / cell / 3) * 3
        : 120;
    syncPlayback();
  }

  try {
    renderDots = createDotRenderer(canvas);
    updateSize();
    intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      syncPlayback();
    });
    intersection.observe(box);
    if (typeof ResizeObserver === "function") {
      resize = new ResizeObserver(updateSize);
      resize.observe(box);
    } else {
      window.addEventListener("resize", updateSize, { signal });
    }

    canvas.addEventListener("contextlost", disableEnhancement, { signal });
    source.addEventListener("contextlost", disableEnhancement, { signal });
    button.addEventListener(
      "click",
      () => {
        paused = !paused;
        button.textContent = paused ? "Play animation" : "Pause animation";
        button.classList.toggle("btn--chip", paused);
        syncPlayback();
      },
      { signal },
    );
    document.addEventListener("visibilitychange", syncPlayback, { signal });
    motion.addEventListener("change", syncPlayback, { signal });
    connection?.addEventListener("change", syncPlayback, { signal });
  } catch {
    disableEnhancement();
  }
}

function enhanceHeroes() {
  for (const hero of document.querySelectorAll<HTMLElement>(
    '[data-hero-anim="meter"]',
  )) {
    const root = document.documentElement;
    if (
      import.meta.env.EXTEND_MOTION &&
      root.hasAttribute("data-extend-fill")
    ) {
      const observer = new MutationObserver(() => {
        if (root.hasAttribute("data-extend-fill")) return;
        observer.disconnect();
        enhanceMeter(hero);
      });
      observer.observe(root, { attributeFilter: ["data-extend-fill"] });
    } else enhanceMeter(hero);
  }
}

if (document.readyState === "complete") enhanceHeroes();
else window.addEventListener("load", enhanceHeroes, { once: true });
