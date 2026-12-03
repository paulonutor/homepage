import AxeBuilder from "@axe-core/playwright";
import {
  devices,
  expect,
  test,
  webkit,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { access, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { withBuildFixture } from "./build-fixture";

// Every page with a hero shares one frame, style and set of effects.
const heroRoutes = [
  "/",
  "/about/",
  "/writing/",
  "/writing/the-architecture-review-with-one-box/",
  "/projects/",
  "/projects/record-shelf/",
  "/work/",
];
const heroHeights = { 375: 108, 768: 232, 1440: 320, 1920: 320 };
const axeTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// Strip the descriptor's browser choice so Chromium can emulate both phones.
function phone(name: "iPhone 13" | "Pixel 7") {
  const { defaultBrowserType: _, ...descriptor } = devices[name];
  return descriptor;
}

// Records press activation and fill states as the page reports them.
async function observeEffects(context: BrowserContext | Page) {
  await context.addInitScript(() => {
    const log = { fill: [] as string[], press: [] as number[], down: 0 };
    Object.assign(window, { effectLog: log });
    // The init script runs before the root element exists.
    new MutationObserver(() => {
      const state = document.documentElement?.dataset.extendFill;
      if (state && log.fill.at(-1) !== state) log.fill.push(state);
    }).observe(document, {
      subtree: true,
      attributeFilter: ["data-extend-fill"],
    });
    addEventListener("DOMContentLoaded", () => {
      const box = document.querySelector<HTMLElement>(".dots-box");
      if (!box) return;
      box.addEventListener(
        "pointerdown",
        (event) => (log.down = event.timeStamp),
        { capture: true },
      );
      new MutationObserver(() => {
        if (box.dataset.frame === "press") log.press.push(performance.now());
      }).observe(box, { attributeFilter: ["data-frame"] });
    });
  });
}

type EffectLog = { fill: string[]; press: number[]; down: number };
const effectLog = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { effectLog: EffectLog }).effectLog,
  );

// The horizontal center of the cells the press is currently painting, or
// with `edge`, the right edge of the contact's rim.
function pressCenter(page: Page, edge = false) {
  return page
    .locator('.dots-box[data-frame="press"] .extend-frame')
    .evaluate((canvas: HTMLCanvasElement, edge) => {
      const { width, height } = canvas;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, width, height);
      let sum = 0;
      let count = 0;
      let right = 0;
      for (let index = 0; index < width * height; index++) {
        if (!data[index * 4 + 3]) continue;
        sum += index % width;
        right = Math.max(right, index % width);
        count++;
      }
      const rect = canvas.getBoundingClientRect();
      const cell = edge ? right + 1 : sum / count + 0.5;
      return rect.left + (cell * rect.width) / width;
    }, edge);
}

// Wing pixels stay comparable while Home's meter animates.
async function wingCapture(page: Page) {
  const wing = page.locator(".hero__wing--left");
  return wing.screenshot({ animations: "disabled" });
}

async function stillCapture(page: Page, path: string) {
  return path === "/"
    ? wingCapture(page)
    : page.locator(".hero__band").screenshot();
}

for (const [width, height] of Object.entries(heroHeights)) {
  test(`every page hero has one ${height}px band and the same effects at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: Number(width), height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const frames = [];
    for (const path of heroRoutes) {
      await page.goto(path);
      frames.push(
        await page.locator(".hero-wrap").evaluate((hero) => {
          const art = hero.querySelector(".dots-box")!.getBoundingClientRect();
          const band = hero
            .querySelector(".hero__band")!
            .getBoundingClientRect();
          return {
            art: [art.left, art.width, art.height].join(" "),
            band: [band.left, band.width, band.height].join(" "),
            mask: getComputedStyle(hero.querySelector(".dot-picture__still")!)
              .maskSize,
            motion: hero.getAttribute("data-extend-motion"),
          };
        }),
      );
    }
    for (const frame of frames) {
      expect(frame).toEqual(frames[0]);
      expect(frame.art.split(" ")[2]).toBe(String(height));
      expect(frame.band).toBe(`0 ${width} ${height}`);
      expect(frame.mask).toBe("4px 4px");
      expect(frame.motion).toBe("review");
    }
  });
}

test("the default build ships the effects without review flags or dev routes", async ({
  page,
}) => {
  await withBuildFixture("hero-ship", async ({ output, build }) => {
    await build();
    for (const path of ["index.html", "writing/index.html"]) {
      const html = await readFile(join(output, path), "utf8");
      expect(html).toContain('data-extend-motion="enabled"');
      expect(html).toContain(
        'const heroConfig = {"review":false,"fill":true,"transition":true}',
      );
    }
    const assets = await readdir(join(output, "_astro"));
    expect(assets.some((file) => /^extend-motion\..+\.js$/.test(file))).toBe(
      true,
    );
    await expect(access(join(output, "dev"))).rejects.toThrow();

    await observeEffects(page);
    await page.route("https://fixture.test/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      await route.fulfill({
        path: join(output, path, path.endsWith("/") ? "index.html" : ""),
      });
    });
    // Review flags have no effect in production.
    await page.goto("https://fixture.test/?fx=0&fill=0&slip=off&press=off");
    await expect(page.locator(".hero__band[data-press]")).toBeAttached();
    expect((await effectLog(page)).fill).toEqual(["pending", "running"]);
    await expect(page.locator(".dots-box > canvas")).toBeAttached();
    await expect(
      page.getByRole("button", { name: "Pause animation" }),
    ).toBeVisible();
  });
});

test("Home's live meter takes the slip and the mouse press, then recovers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await observeEffects(page);
  await page.goto("/?fill=0&slip=off");
  const meter = page.locator(".dots-box > canvas:not(.extend-frame)");
  const band = page.locator(".hero__band[data-press]");
  await expect(meter).toBeAttached();
  await expect(band).toBeAttached();
  await expect(meter).toHaveCSS("pointer-events", "none");
  const wings = await wingCapture(page);
  const art = (await page.locator(".dots-box").boundingBox())!;
  const y = art.y + art.height / 2;

  // Hover leaves the still alone; a press starts at once on the meter.
  await page.mouse.move(art.x + 200, y);
  await page.waitForTimeout(100);
  expect((await effectLog(page)).press).toEqual([]);
  await page.mouse.down();
  const frame = page.locator('.dots-box[data-frame="press"] .extend-frame');
  await expect(frame).toBeAttached();
  const log = await effectLog(page);
  expect(log.press[0] - log.down).toBeLessThan(50);
  await expect(frame).toHaveCSS("z-index", "1");
  const meterFrame = () =>
    meter.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const before = await meterFrame();
  await expect.poll(meterFrame).not.toBe(before);

  // The press mixes into the meter's current colors, not the prepared still.
  const left = await pressCenter(page);
  await page.mouse.move(art.x + 420, y, { steps: 12 });
  await expect.poll(() => pressCenter(page)).toBeGreaterThan(left + 100);
  await page.mouse.move(art.x - 160, y, { steps: 20 });
  await expect.poll(() => pressCenter(page)).toBeLessThan(art.x);
  await page.mouse.up();
  await expect(frame).toHaveCount(0);
  await expect(meter).toBeAttached();
  expect((await wingCapture(page)).equals(wings)).toBe(true);
});

for (const path of ["/", "/writing/"]) {
  test(`${path} slips one row at a time across the full band`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const start = new Date("2026-01-01");
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(+start + 1000));
    await page.goto(`${path}?fill=0&press=off`);
    await expect(
      page.getByRole("button", { name: "Pause animation" }),
    ).toBeVisible();
    const frame = page.locator('.dots-box[data-frame="slip"] .extend-frame');
    for (let elapsed = 0; elapsed < 21000 && !(await frame.count());) {
      await page.clock.runFor(100);
      elapsed += 100;
    }
    await expect(frame).toBeAttached();
    const rows = await frame.evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, width, height);
      const touched = new Set<number>();
      for (let index = 0; index < width * height; index++)
        if (data[index * 4 + 3]) touched.add(Math.floor(index / width));
      return touched.size;
    });
    expect(rows).toBe(1);
    await page.clock.runFor(200);
    await expect(frame).toHaveCount(0);
  });
}

test("the playback control is a 24 px or larger keyboard control on every page hero", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of heroRoutes) {
    await page.goto(`${path}?fill=0`);
    const pause = page.getByRole("button", { name: "Pause animation" });
    await expect(pause).toBeVisible();
    const box = (await pause.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
    await pause.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: "Play animation" }),
    ).toBeFocused();
    await expect(page.locator(".hero__band[data-press]")).toHaveCount(0);
    await page.keyboard.press("Space");
    await expect(pause).toBeFocused();
    await expect(page.locator(".hero__band[data-press]")).toBeAttached();
  }
});

for (const width of [375, 1440]) {
  test(`every enhanced page hero passes axe at ${width}px in both themes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "no-preference" });
      for (const path of heroRoutes) {
        await page.goto(path);
        await expect(page.locator(".hero__band[data-press]")).toBeAttached();
        const results = await new AxeBuilder({ page })
          .withTags(axeTags)
          .analyze();
        expect(results.violations).toEqual([]);
      }
    }
  });
}

// Chromium sends these through its input pipeline, so touch-action applies.
function touchscreen(context: BrowserContext, page: Page) {
  const session = context.newCDPSession(page);
  return async (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    x = 0,
    y = 0,
  ) =>
    (await session).send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchStart" || type === "touchMove" ? [{ x, y }] : [],
    });
}

for (const device of ["iPhone 13", "Pixel 7"] as const) {
  for (const path of ["/", "/about/"]) {
    test(`${device} touch on ${path}: hold and drag press, release recovers, swipe scrolls`, async ({
      browser,
    }) => {
      const context = await browser.newContext(phone(device));
      try {
        const page = await context.newPage();
        await observeEffects(page);
        await page.goto(`${path}?fill=0&slip=off`);
        const band = page.locator(".hero__band[data-press]");
        await expect(band).toBeAttached();
        await expect(band).toHaveCSS("touch-action", "pan-y pinch-zoom");
        await page.evaluate(() => document.fonts.ready);
        const still = await stillCapture(page, path);
        const art = (await page.locator(".dots-box").boundingBox())!;
        const y = art.y + art.height / 2;
        const touch = touchscreen(context, page);
        const frame = page.locator('.dots-box[data-frame="press"]');

        // A still finger starts the press after the 150 ms hold.
        await touch("touchStart", 120, y);
        await expect(frame).toBeAttached();
        const held = await effectLog(page);
        expect(held.press[0] - held.down).toBeGreaterThanOrEqual(150);
        expect(held.press[0] - held.down).toBeLessThan(400);

        // The trough follows a held finger across the band.
        let previous = await pressCenter(page);
        for (const x of [180, 240, 300]) {
          for (let step = 1; step <= 5; step++)
            await touch("touchMove", x - 60 + step * 12, y + step);
          await expect
            .poll(() => pressCenter(page))
            .toBeGreaterThan(previous + 20);
          previous = await pressCenter(page);
          // The rim leads the finger by less than three contact radii.
          const lead = (await pressCenter(page, true)) - x;
          expect(lead).toBeGreaterThan(0);
          expect(lead).toBeLessThan(75);
        }
        await touch("touchEnd");
        await expect(frame).toHaveCount(0);
        expect((await stillCapture(page, path)).equals(still)).toBe(true);

        // A horizontal drag starts it at once.
        const before = (await effectLog(page)).press.length;
        await touch("touchStart", 200, y);
        await touch("touchMove", 212, y + 2);
        await expect
          .poll(async () => (await effectLog(page)).press.length)
          .toBeGreaterThan(before);
        const dragged = await effectLog(page);
        expect(dragged.press.at(-1)! - dragged.down).toBeLessThan(150);
        await touch("touchEnd");
        await expect(frame).toHaveCount(0);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        expect((await stillCapture(page, path)).equals(still)).toBe(true);

        // Finally, a vertical swipe scrolls the page and never starts the press.
        const presses = (await effectLog(page)).press.length;
        await touch("touchStart", 150, y + 30);
        for (let step = 1; step <= 6; step++)
          await touch("touchMove", 151, y + 30 - step * 12);
        await touch("touchEnd");
        await expect
          .poll(() => page.evaluate(() => scrollY))
          .toBeGreaterThan(0);
        expect((await effectLog(page)).press).toHaveLength(presses);
      } finally {
        await context.close();
      }
    });
  }

  test(`${device} runs the fill and a row slip on About`, async ({
    browser,
  }) => {
    const context = await browser.newContext(phone(device));
    try {
      const page = await context.newPage();
      await observeEffects(page);
      await page.goto("/about/?press=off");
      await expect(page.locator(".hero__band[data-press]")).toHaveCount(0);
      await expect
        .poll(async () => (await effectLog(page)).fill)
        .toEqual(["pending", "running"]);
      await expect(page.locator("html")).not.toHaveAttribute(
        "data-extend-fill",
        /.+/,
      );
      await expect(page.locator(".extend-frame")).toHaveCount(0);

      await page.clock.install();
      await page.reload();
      await page.clock.runFor(1000);
      const slip = page.locator('.dots-box[data-frame="slip"]');
      for (let elapsed = 0; elapsed < 21000 && !(await slip.count());) {
        await page.clock.runFor(100);
        elapsed += 100;
      }
      await expect(slip).toBeAttached();
      await page.clock.runFor(200);
      await expect(slip).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}

test("WebKit on an iPhone profile fills, slips, presses and recovers", async ({
  baseURL,
}) => {
  const browser = await webkit.launch();
  try {
    const context = await browser.newContext({
      ...devices["iPhone 13"],
      baseURL,
    });
    const page = await context.newPage();
    await observeEffects(page);
    await page.goto("/about/?slip=off");
    await expect(page.locator(".hero__band[data-press]")).toBeAttached();
    expect((await effectLog(page)).fill).toEqual(["pending", "running"]);
    await expect(page.locator(".extend-frame")).toHaveCount(0);
    const band = page.locator(".hero__band");
    await expect(band).toHaveCSS("touch-action", "pan-y pinch-zoom");
    await page.evaluate(() => document.fonts.ready);
    const still = await band.screenshot();

    // Playwright's WebKit cannot drag a real touch, so this drives the
    // runtime with touch pointer events and leaves gestures to the browser.
    const art = (await page.locator(".dots-box").boundingBox())!;
    const pointer = (type: string, x: number, y: number) =>
      page.evaluate(
        ({ type, x, y }) =>
          document.querySelector(".hero__band")!.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 7,
              pointerType: "touch",
              isPrimary: true,
              button: type === "pointermove" ? -1 : 0,
              buttons: type === "pointerup" ? 0 : 1,
              clientX: x,
              clientY: y,
              bubbles: true,
            }),
          ),
        { type, x, y },
      );
    const y = art.y + art.height / 2;
    const frame = page.locator('.dots-box[data-frame="press"]');
    await pointer("pointerdown", 100, y);
    await pointer("pointermove", 101, y + 12);
    await page.waitForTimeout(250);
    await expect(frame).toHaveCount(0);
    await pointer("pointerup", 101, y + 12);

    await pointer("pointerdown", 100, y);
    await expect(frame).toBeAttached();
    const log = await effectLog(page);
    expect(log.press[0] - log.down).toBeGreaterThanOrEqual(150);
    let previous = await pressCenter(page);
    for (const x of [160, 220, 280]) {
      await pointer("pointermove", x, y);
      await expect.poll(() => pressCenter(page)).toBeGreaterThan(previous);
      previous = await pressCenter(page);
    }
    await pointer("pointerup", 280, y);
    await expect(frame).toHaveCount(0);
    expect((await band.screenshot()).equals(still)).toBe(true);

    await page.clock.install();
    await page.goto("/about/?fill=0&press=off");
    await page.clock.runFor(1000);
    const slip = page.locator('.dots-box[data-frame="slip"]');
    for (let elapsed = 0; elapsed < 21000 && !(await slip.count());) {
      await page.clock.runFor(100);
      elapsed += 100;
    }
    await expect(slip).toBeAttached();
    await page.clock.runFor(200);
    await expect(slip).toHaveCount(0);
    await context.close();
  } finally {
    await browser.close();
  }
});

test("the hero transition also runs between Writing and Projects", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    addEventListener("pagereveal", (event) => {
      if (event.viewTransition)
        document.documentElement.dataset.observedTransition = "";
    });
  });
  await page.goto("/writing/?fill=0");
  await page.locator('header a[href="/projects/"]').first().click();
  await expect(page).toHaveURL(/\/projects\/$/);
  await expect(page.locator("html")).toHaveAttribute(
    "data-observed-transition",
    "",
  );
});
