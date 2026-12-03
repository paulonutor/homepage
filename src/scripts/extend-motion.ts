import { dotRandom } from "./dot-order";
import { loadExtendGrid } from "./extend-grid";
import { connection, inViewport, motion, staticOnly } from "./hero-preferences";
import { createPortraitPressure } from "./portrait-pressure";

const root = document.documentElement;
const forced = matchMedia("(forced-colors: active)");
const blocked = () => staticOnly() || forced.matches;
const options = new URLSearchParams(location.search);

function enhance(hero: HTMLElement) {
  const box = hero.querySelector<HTMLElement>(".dots-box");
  const band = box?.querySelector<HTMLElement>(".hero__band");
  const art = box?.querySelector<HTMLElement>(".dot-picture__still");
  const left = band?.querySelector<HTMLElement>(".hero__wing--left");
  const right = band?.querySelector<HTMLElement>(".hero__wing--right");
  const review = hero.dataset.extendMotion === "review";
  const portrait = hero.dataset.cell === "portrait";
  // Review builds can isolate one effect for comparison.
  const pressEnabled = !review || options.get("press") !== "off";
  const slipEnabled = !review || options.get("slip") !== "off";

  if (!box || !band || !art || !left || !right) return;
  if (!("IntersectionObserver" in window) || !("ResizeObserver" in window))
    return;
  const random = dotRandom(20261203);
  const artOnly = review && options.get("slip") === "art";
  let fill = root.dataset.extendFill === "pending";
  let fillStart: number | undefined;
  let onScreen = inViewport(box);
  let grid: Awaited<ReturnType<typeof loadExtendGrid>> | undefined;
  let canvasLoading = false;
  let pressure: ReturnType<typeof createPortraitPressure> | undefined;
  let slip: { row: number; start: number; shift: number } | undefined;
  let frame = 0;
  let wake = 0;
  let sleepingSince: number | undefined;
  let previous: number | undefined;
  let activeTime = 0;
  let size = "";
  let generation = 0;
  let failed = false;
  // Home's procedural meter publishes its current cell colors.
  let liveArt: Uint8ClampedArray | null = null;
  let appliedArt: Uint8ClampedArray | null = null;
  let contact:
    | {
        id: number;
        x: number;
        y: number;
        hold: number;
        waiting: boolean;
        touch: boolean;
      }
    | undefined;
  const wide = matchMedia("(min-width: 36rem)");
  const fillDuration = wide.matches ? 480 : 360;
  const slipDuration = 140;
  // A fingertip covers about 30 px, so touch doubles the mouse radius.
  const pressRadius = (touch: boolean) =>
    (wide.matches ? 31 : 25) * (touch ? 2 : 1);

  function removeFrame() {
    grid?.canvas.remove();
    delete box!.dataset.frame;
  }

  function endFill() {
    fill = false;
    fillStart = undefined;
    delete root.dataset.extendFill;
    grid?.finishFill();
  }

  function stopClock() {
    cancelAnimationFrame(frame);
    clearTimeout(wake);
    frame = wake = 0;
    if (sleepingSince !== undefined)
      activeTime += performance.now() - sleepingSince;
    sleepingSince = undefined;
    previous = undefined;
  }

  function clearContact(event?: PointerEvent) {
    if (!contact || (event && contact.id !== event.pointerId)) return;
    clearTimeout(contact.hold);
    contact = undefined;
    pressure?.release();
  }

  function restore() {
    stopClock();
    clearContact();
    pressure?.clear();
    endFill();
    removeFrame();
  }

  function fail() {
    failed = true;
    restore();
    sync();
  }

  function nextSlip(previousRow?: number) {
    const rows = grid!.rows;
    const candidate = Math.floor(
      random() * (rows - Number(previousRow !== undefined && rows > 1)),
    );
    return {
      start: activeTime + 8000 + random() * 12000,
      row:
        rows > 1 && previousRow !== undefined && candidate >= previousRow
          ? candidate + 1
          : candidate,
      shift: random() < 0.5 ? -1 : 1,
    };
  }

  function showFrame(phase: string) {
    if (!grid!.canvas.isConnected) box!.append(grid!.canvas);
    box!.dataset.frame = phase;
  }

  function tick(now: number) {
    frame = 0;
    if (!grid || !onScreen || document.hidden || blocked()) return sync();
    try {
      if (previous !== undefined) activeTime += now - previous;
      previous = now;
      if (fill) {
        if (fillStart === undefined && root.dataset.extendFill !== "pending")
          endFill();
        else {
          fillStart ??= activeTime;
          const progress = (activeTime - fillStart) / fillDuration;
          if (progress < 1) {
            grid.paintFill(progress);
            showFrame("fill");
            root.dataset.extendFill = "running";
            frame = requestAnimationFrame(tick);
            return;
          }
          endFill();
        }
        band!.toggleAttribute("data-press", Boolean(pressure));
      }

      if (slip && activeTime >= slip.start + slipDuration)
        slip = nextSlip(slip.row);
      const slipping = slip && activeTime >= slip.start ? slip : undefined;
      const pressing = pressure?.advance(activeTime / 1000)
        ? pressure
        : undefined;
      if (slipping || pressing) {
        if (liveArt !== appliedArt) grid.setArt((appliedArt = liveArt));
        grid.paintEffects(
          slipping && {
            row: slipping.row,
            shift: slipping.shift,
            blend:
              (wide.matches ? 0.48 : 0.55) *
              (1 - ((activeTime - slipping.start) / slipDuration) ** 2),
            artOnly,
          },
          pressing,
        );
        showFrame(pressing ? "press" : "slip");
        frame = requestAnimationFrame(tick);
      } else {
        removeFrame();
        if (slip) {
          const delay = slip.start - activeTime;
          sleepingSince = performance.now();
          wake = window.setTimeout(() => {
            wake = 0;
            sleepingSince = undefined;
            activeTime += delay;
            sync();
          }, delay);
        }
        previous = undefined;
      }
    } catch {
      fail();
    }
  }

  async function prepare() {
    if (
      grid ||
      canvasLoading ||
      failed ||
      blocked() ||
      (!fill && !pressEnabled && !slipEnabled)
    )
      return;
    canvasLoading = true;
    const version = generation;
    try {
      const prepared = await loadExtendGrid(
        box!,
        art!,
        left!,
        right!,
        portrait,
        fill,
      );
      if (version !== generation) return;
      grid = prepared;
      appliedArt = null;
      grid.canvas.addEventListener("contextlost", fail, { once: true });
      if (pressEnabled)
        pressure = createPortraitPressure(grid.columns, grid.rows, grid.cell);
      if (slipEnabled) slip = nextSlip();
    } catch {
      if (version === generation) fail();
    } finally {
      if (version === generation) {
        canvasLoading = false;
        sync();
      }
    }
  }

  function sync() {
    const unavailable = failed || blocked();
    if (unavailable) restore();
    const available = !unavailable && (fill || pressEnabled || slipEnabled);
    const running = available && onScreen && !document.hidden;
    if (!running) {
      stopClock();
      clearContact();
    }
    band!.toggleAttribute("data-press", Boolean(running && !fill && pressure));
    if (!running) return;
    if (!grid) void prepare();
    else if (!frame && !wake) frame = requestAnimationFrame(tick);
  }

  function point(clientX: number, clientY: number) {
    const rect = box!.getBoundingClientRect();
    const offset = parseFloat(
      grid!.canvas.style.getPropertyValue("--frame-left"),
    );
    return {
      x: (clientX - rect.left - offset) / grid!.cell - 0.5,
      y: (clientY - rect.top) / grid!.cell - 0.5,
    };
  }

  function activate(x: number, y: number) {
    if (!contact || !pressure || !band!.hasAttribute("data-press")) return;
    clearTimeout(contact.hold);
    contact.waiting = false;
    stopClock();
    pressure.press(point(x, y), activeTime / 1000, pressRadius(contact.touch));
    sync();
  }

  if (pressEnabled) {
    band.addEventListener(
      "pointerdown",
      (event) => {
        if (
          !band.hasAttribute("data-press") ||
          !event.isPrimary ||
          event.button !== 0 ||
          contact
        )
          return;
        const { pointerId: id, clientX: x, clientY: y } = event;
        const touch = event.pointerType === "touch";
        contact = { id, x, y, hold: 0, waiting: touch, touch };
        if (contact.waiting)
          contact.hold = window.setTimeout(() => activate(x, y), 150);
        else activate(x, y);
      },
      { passive: true },
    );
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerId !== contact?.id || !grid) return;
        if (event.pointerType === "mouse" && !(event.buttons & 1))
          return clearContact(event);
        if (contact.waiting) {
          const dx = Math.abs(event.clientX - contact.x);
          const dy = Math.abs(event.clientY - contact.y);
          if (dx >= 8 && dx > 1.25 * dy) activate(event.clientX, event.clientY);
          else if (dy >= 8) clearContact(event);
        } else pressure?.move(point(event.clientX, event.clientY));
      },
      { passive: true },
    );
    // touch-action cannot change mid-gesture, so an active press cancels the
    // touch moves that would scroll the page or pull to refresh. Browsers
    // decide at touch start whether moves can be cancelled, so the listener
    // stays on the band and acts only while a press is active.
    band.addEventListener(
      "touchmove",
      (event) => {
        if (contact?.touch && !contact.waiting && event.cancelable)
          event.preventDefault();
      },
      { passive: false },
    );
    window.addEventListener("pointerup", clearContact, { passive: true });
    window.addEventListener("pointercancel", clearContact, { passive: true });
    window.addEventListener("blur", () => clearContact());
  }

  function updateSize() {
    const next = `${band!.offsetWidth}:${band!.offsetHeight}:${box!.offsetWidth}:${left!.offsetWidth}:${wide.matches}`;
    if (size && next !== size) {
      generation++;
      restore();
      grid = pressure = slip = undefined;
      canvasLoading = false;
    }
    size = next;
    sync();
  }

  // The art is not text: keep selection, drag ghosts and the long-press
  // menu out of the press. The title sits outside the box and stays selectable.
  for (const type of ["selectstart", "dragstart", "contextmenu"])
    box.addEventListener(type, (event) => event.preventDefault());

  box.addEventListener("meterframe", (event) => {
    liveArt = (event as CustomEvent<Uint8ClampedArray | null>).detail;
  });
  if (fill || pressEnabled || slipEnabled) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    }).observe(box);
    const resize = new ResizeObserver(updateSize);
    resize.observe(box);
    resize.observe(band);
    wide.addEventListener("change", updateSize);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    forced.addEventListener("change", sync);
    connection?.addEventListener("change", sync);
    window.addEventListener("pagehide", restore);
    window.addEventListener("pageshow", sync);
    updateSize();
  }

  window.addEventListener("pageswap", (event) => {
    const { activation, viewTransition } = event;
    if (!viewTransition) return;
    const destination = activation?.entry.url
      ? new URL(activation.entry.url)
      : undefined;
    // Only pages with a hero opt in, so the incoming page decides the rest.
    if (
      activation?.navigationType !== "push" ||
      !destination ||
      destination.origin !== location.origin ||
      destination.pathname === location.pathname ||
      destination.hash ||
      document.hidden ||
      blocked() ||
      !inViewport(box) ||
      (review &&
        (destination.searchParams.get("fx") === "0" ||
          destination.searchParams.get("transition") === "0"))
    ) {
      viewTransition.skipTransition();
      return;
    }
    box.style.viewTransitionName = "outgoing-hero";
    void viewTransition.finished.finally(() =>
      box.style.removeProperty("view-transition-name"),
    );
  });
}

const hero = document.querySelector<HTMLElement>("[data-extend-motion]");
if (
  hero &&
  (hero.dataset.extendMotion !== "review" || options.get("fx") !== "0")
)
  enhance(hero);
