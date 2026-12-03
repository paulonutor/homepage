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
  if (!box || !picture || !still || !("IntersectionObserver" in window)) return;

  const source = document.createElement("canvas");
  source.width = sourceWidth;
  source.height = sourceHeight;
  const context = source.getContext("2d");
  if (!context) return;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.draggable = false;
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
  let lastFrame: number | undefined;
  let elapsed = 0;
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

    canvas.remove();
    box?.dispatchEvent(new CustomEvent("meterframe", { detail: null }));
    picture?.style.removeProperty("opacity");
  }

  function disableEnhancement() {
    listeners.abort();
    intersection?.disconnect();
    resize?.disconnect();
    restoreStill();
  }

  function paint() {
    try {
      if (!context || !box || !picture) return;
      paintMeter(context, elapsed / 1000, palette);
      const cells = renderDots(source, columns);
      if (!cells) return;
      // The Extend overlay mixes its slip and press into the live colors.
      box.dispatchEvent(new CustomEvent("meterframe", { detail: cells }));

      // The prepared artwork differs from the procedural meter at t=0.
      const opacity = Math.min(1, elapsed / fadeDuration);
      canvas.style.opacity = String(opacity);
      picture.style.opacity = opacity === 1 ? "0" : "1";
      if (!canvas.isConnected) box.append(canvas);
    } catch {
      disableEnhancement();
    }
  }

  function frame(now: number) {
    request = 0;
    if (signal.aborted) return;
    // Reading the media query each frame can swallow its change event, so a
    // frame that cannot paint settles the playback state itself.
    if (!canPaint()) return syncPlayback();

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
    } else if (!request) {
      request = requestAnimationFrame(frame);
    }
  }

  // Sizes are in CSS pixels, so a zoom or display change that keeps the box
  // size needs no new grid: the canvas holds one pixel per cell.
  function updateSize() {
    if (!box) return;
    const width = box.getBoundingClientRect().width;
    const cell = parseFloat(
      getComputedStyle(box).getPropertyValue("--matrix-cell"),
    );
    columns = cell > 0 ? Math.round(width / cell / 3) * 3 : 120;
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
