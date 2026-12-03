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
    const log = {
      fill: [] as string[],
      press: [] as number[],
      down: 0,
      frames: 0,
      menus: [] as boolean[],
    };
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
      // Each effect run attaches the overlay frame once.
      new MutationObserver((records) => {
        for (const record of records)
          for (const node of record.addedNodes)
            if ((node as Element).classList?.contains("extend-frame"))
              log.frames++;
      }).observe(box, { childList: true });
      // Records whether the page let a context menu through.
      addEventListener("contextmenu", (event) =>
        log.menus.push(event.defaultPrevented),
      );
    });
  });
}

type EffectLog = {
  fill: string[];
  press: number[];
  down: number;
  frames: number;
  menus: boolean[];
};
const effectLog = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { effectLog: EffectLog }).effectLog,
  );

// The vertical center of the cells the press is currently painting.
function pressMiddle(page: Page) {
  return page
    .locator('.dots-box[data-frame="press"] .extend-frame')
    .evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, width, height);
      let sum = 0;
      let count = 0;
      for (let index = 0; index < width * height; index++) {
        if (!data[index * 4 + 3]) continue;
        sum += Math.floor(index / width);
        count++;
      }
      const rect = canvas.getBoundingClientRect();
      return rect.top + ((sum / count + 0.5) * rect.height) / height;
    });
}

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

// The painted area and the farthest painted cell from a contact point.
function pressFootprint(page: Page, x: number, y: number) {
  return page.locator('.dots-box[data-frame="press"] .extend-frame').evaluate(
    (canvas: HTMLCanvasElement, { x, y }) => {
      const { width, height } = canvas;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, width, height);
      const rect = canvas.getBoundingClientRect();
      const cell = rect.width / width;
      let cells = 0;
      let reach = 0;
      for (let index = 0; index < width * height; index++) {
        if (!data[index * 4 + 3]) continue;
        cells++;
        const cx = rect.left + ((index % width) + 0.5) * cell;
        const cy = rect.top + (Math.floor(index / width) + 0.5) * cell;
        reach = Math.max(reach, Math.hypot(cx - x, cy - y));
      }
      return { area: cells * cell * cell, reach };
    },
    { x, y },
  );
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
      expect(frame.mask).toBe("8192px 512px");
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
    await expect(page.locator(".hero-wrap button")).toHaveCount(0);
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

// The owner removed the Pause/Play control on 2026-12-03.
test("no page hero has a Pause or Play control", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of heroRoutes) {
    await page.goto(path);
    await expect(page.locator(".hero__band[data-press]")).toBeAttached();
    await expect(page.locator(".hero-wrap button")).toHaveCount(0);
    await expect(page.locator(".hero__controls")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /^(Pause|Play) animation$/ }),
    ).toHaveCount(0);
  }
});

test("slips keep coming beyond three per page view", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await observeEffects(page);
  const start = new Date("2026-01-01");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(+start + 1000));
  await page.goto("/writing/?fill=0&press=off");
  await expect(page.locator(".hero__band")).toBeAttached();
  // Each slip starts within 20 s of the last, so 120 s hold at least five.
  let frames = 0;
  for (let elapsed = 0; elapsed < 120000 && frames < 5; elapsed += 250) {
    await page.clock.runFor(250);
    if (elapsed % 2000 === 0) frames = (await effectLog(page)).frames;
  }
  expect((await effectLog(page)).frames).toBeGreaterThanOrEqual(5);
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
          // The rim leads the finger by less than three 50 px touch radii.
          const lead = (await pressCenter(page, true)) - x;
          expect(lead).toBeGreaterThan(0);
          expect(lead).toBeLessThan(150);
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

  // The owner asked on 2026-12-03 that an active press never scrolls the page.
  for (const path of ["/", "/about/"])
    test(`${device} touch on ${path}: an active press holds the page still in every direction`, async ({
      browser,
    }) => {
      const context = await browser.newContext(phone(device));
      try {
        const page = await context.newPage();
        await observeEffects(page);
        await page.goto(`${path}?fill=0&slip=off`);
        await expect(page.locator(".hero__band[data-press]")).toBeAttached();
        await page.evaluate(() => document.fonts.ready);
        const still = await stillCapture(page, path);
        const art = (await page.locator(".dots-box").boundingBox())!;
        const y = art.y + art.height / 2;
        const touch = touchscreen(context, page);
        const frame = page.locator('.dots-box[data-frame="press"]');
        const scrollY = () => page.evaluate(() => window.scrollY);
        let scrolls = 0;
        await page.exposeFunction("noteScroll", () => scrolls++);
        await page.evaluate(() =>
          addEventListener("scroll", () =>
            (window as unknown as { noteScroll(): void }).noteScroll(),
          ),
        );

        // Hold, then drag down and back up over the band and past its edges.
        await touch("touchStart", 150, y);
        await expect(frame).toBeAttached();
        let previous = await pressMiddle(page);
        for (let step = 1; step <= 8; step++)
          await touch("touchMove", 150 + step, y + step * 5);
        await expect
          .poll(() => pressMiddle(page))
          .toBeGreaterThan(previous + 4);
        expect(await scrollY()).toBe(0);
        previous = await pressMiddle(page);
        for (let step = 1; step <= 16; step++)
          await touch("touchMove", 158 - step, y + 40 - step * 5);
        await expect.poll(() => pressMiddle(page)).toBeLessThan(previous - 4);
        expect(await scrollY()).toBe(0);
        for (const dy of [120, 240, -200, 300])
          for (let step = 1; step <= 6; step++)
            await touch("touchMove", 150, y + (dy * step) / 6);
        await expect(frame).toBeAttached();
        await page.waitForTimeout(100);
        expect(await scrollY()).toBe(0);
        expect(scrolls).toBe(0);
        await touch("touchEnd");
        await expect(frame).toHaveCount(0);
        expect((await stillCapture(page, path)).equals(still)).toBe(true);

        // A press started by a horizontal drag holds the page still as well.
        await touch("touchStart", 200, y);
        await touch("touchMove", 212, y + 2);
        await expect(frame).toBeAttached();
        for (let step = 1; step <= 10; step++)
          await touch("touchMove", 212, y + 2 - step * 12);
        await page.waitForTimeout(100);
        expect(await scrollY()).toBe(0);
        await touch("touchEnd");
        await expect(frame).toHaveCount(0);
        expect(scrolls).toBe(0);

        // A finger that drifts a few pixels before the hold is still held,
        // and a cancelled touch recovers the still.
        await touch("touchStart", 150, y);
        for (let step = 1; step <= 6; step++)
          await touch("touchMove", 150, y - step);
        await expect(frame).toBeAttached();
        for (let step = 1; step <= 8; step++)
          await touch("touchMove", 150, y - 6 - step * 15);
        await page.waitForTimeout(100);
        expect(await scrollY()).toBe(0);
        await touch("touchCancel");
        await expect(frame).toHaveCount(0);
        expect((await stillCapture(page, path)).equals(still)).toBe(true);
        expect(scrolls).toBe(0);

        // After release, a quick vertical swipe over the band scrolls again.
        const presses = (await effectLog(page)).press.length;
        await touch("touchStart", 150, y + 30);
        for (let step = 1; step <= 6; step++)
          await touch("touchMove", 151, y + 30 - step * 12);
        await touch("touchEnd");
        await expect.poll(scrollY).toBeGreaterThan(0);
        expect((await effectLog(page)).press).toHaveLength(presses);
      } finally {
        await context.close();
      }
    });

  test(`${device}: the touch press reaches well past a fingertip`, async ({
    browser,
  }) => {
    const context = await browser.newContext(phone(device));
    try {
      const page = await context.newPage();
      await page.goto("/about/?fill=0&slip=off");
      await expect(page.locator(".hero__band[data-press]")).toBeAttached();
      const art = (await page.locator(".dots-box").boundingBox())!;
      const x = art.x + art.width * 0.15;
      const y = art.y + art.height / 2;
      const frame = page.locator('.dots-box[data-frame="press"]');

      // The mouse keeps the 25 px radius that touch used before.
      await page.mouse.move(x, y);
      await page.mouse.down();
      await expect(frame).toBeAttached();
      await page.waitForTimeout(700);
      const mouse = await pressFootprint(page, x, y);
      await page.mouse.up();
      await expect(frame).toHaveCount(0);

      const touch = touchscreen(context, page);
      await touch("touchStart", x, y);
      await expect(frame).toBeAttached();
      await page.waitForTimeout(700);
      const finger = await pressFootprint(page, x, y);
      await touch("touchEnd");
      await expect(frame).toHaveCount(0);

      // A 10 mm fingertip covers about a 30 px radius on these phones.
      expect(finger.area).toBeGreaterThan(3 * mouse.area);
      expect(finger.reach).toBeGreaterThan(1.5 * mouse.reach);
      expect(finger.reach).toBeGreaterThan(2 * 30);
    } finally {
      await context.close();
    }
  });

  test(`${device}: a long press on the art selects nothing and shows no menu`, async ({
    browser,
  }) => {
    const context = await browser.newContext(phone(device));
    try {
      const page = await context.newPage();
      await observeEffects(page);
      await page.goto("/about/?fill=0&slip=off");
      await expect(page.locator(".hero__band[data-press]")).toBeAttached();
      for (const selector of [".dots-box", ".hero__band"])
        await expect(page.locator(selector)).toHaveCSS(
          "-webkit-tap-highlight-color",
          "rgba(0, 0, 0, 0)",
        );
      const art = (await page.locator(".dots-box").boundingBox())!;
      const touch = touchscreen(context, page);
      await touch("touchStart", art.x + 100, art.y + art.height / 2);
      await page.waitForTimeout(900);
      await touch("touchEnd");
      await expect(page.locator('.dots-box[data-frame="press"]')).toHaveCount(
        0,
      );
      expect(await page.evaluate(() => getSelection()!.toString())).toBe("");
      const { menus } = await effectLog(page);
      expect(menus.every(Boolean)).toBe(true);
    } finally {
      await context.close();
    }
  });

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

    // The band cancels touch moves only while a press is active. WebKit has
    // no TouchEvent constructor, so a plain event stands in for the move.
    const touchMove = () =>
      page.evaluate(() => {
        const event = new Event("touchmove", {
          bubbles: true,
          cancelable: true,
        });
        document.querySelector(".hero__band")!.dispatchEvent(event);
        return event.defaultPrevented;
      });
    await pointer("pointerdown", 100, y);
    expect(await touchMove()).toBe(false);
    await expect(frame).toBeAttached();
    expect(await touchMove()).toBe(true);
    const log = await effectLog(page);
    expect(log.press[0] - log.down).toBeGreaterThanOrEqual(150);
    let previous = await pressCenter(page);
    for (const x of [160, 220, 280]) {
      await pointer("pointermove", x, y);
      await expect.poll(() => pressCenter(page)).toBeGreaterThan(previous);
      previous = await pressCenter(page);
    }
    // A vertical drag keeps the press and the page hold until release.
    await pointer("pointermove", 280, y + 40);
    await pointer("pointermove", 280, y - 120);
    expect(await touchMove()).toBe(true);
    await expect(frame).toBeAttached();
    await pointer("pointerup", 280, y - 120);
    expect(await touchMove()).toBe(false);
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

// Dispatches cancelable selection, drag and menu events at each element and
// reports which ones the page cancelled.
function cancelled(page: Page, selectors: string[]) {
  return page.evaluate((selectors) => {
    return selectors.map((selector) => {
      const target = document.querySelector(selector)!;
      return ["selectstart", "dragstart", "contextmenu"].map(
        (type) =>
          !target.dispatchEvent(
            new Event(type, { bubbles: true, cancelable: true }),
          ),
      );
    });
  }, selectors);
}

const selection = (page: Page) =>
  page.evaluate(() => {
    const current = getSelection()!;
    const title = document.querySelector(".hero__title")!;
    const box = document.querySelector(".dots-box")!;
    return {
      text: current.toString().trim(),
      inTitle:
        current.rangeCount > 0 &&
        title.contains(current.getRangeAt(0).commonAncestorContainer),
      touchesArt:
        current.rangeCount > 0 && current.getRangeAt(0).intersectsNode(box),
    };
  });

for (const path of ["/", "/about/"]) {
  test(`${path} art cannot be selected or dragged while the title can`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await observeEffects(page);
    await page.goto(`${path}?fill=0&slip=off`);
    await expect(page.locator(".hero__band[data-press]")).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    for (const selector of [
      ".dots-box",
      ".hero__band",
      ".dots-box .dot-picture",
    ])
      await expect(page.locator(selector)).toHaveCSS("user-select", "none");
    const title = page.locator(".hero__title");
    await expect(title).toHaveCSS("user-select", "text");
    const titleText = (await title.textContent())!.trim();

    // Selection, drag and menu events are cancelled in the art only.
    expect(
      await cancelled(page, [
        ".hero__band",
        ".hero__wing--left",
        ".dot-picture__still",
        ".dots-box",
      ]),
    ).toEqual(Array(4).fill([true, true, true]));
    expect(await cancelled(page, [".hero__title"])).toEqual([
      [false, false, false],
    ]);

    // The title selects by double and triple click and by script, and a
    // press on it never starts the effect.
    const heading = (await title.boundingBox())!;
    await page.mouse.dblclick(heading.x + 24, heading.y + heading.height / 2);
    const word = await selection(page);
    expect(word.text.length).toBeGreaterThan(0);
    expect(titleText).toContain(word.text);
    expect(word.inTitle).toBe(true);
    await page.mouse.click(heading.x + 24, heading.y + heading.height / 2, {
      clickCount: 3,
    });
    expect((await selection(page)).text).toBe(titleText);
    await title.evaluate((element) =>
      getSelection()!.selectAllChildren(element),
    );
    expect((await selection(page)).text).toBe(titleText);
    expect((await effectLog(page)).press).toEqual([]);

    // Double click, triple click and a drag that starts in the art select
    // nothing, even when the drag crosses the title.
    await page.evaluate(() => getSelection()!.removeAllRanges());
    const art = (await page.locator(".dots-box").boundingBox())!;
    const spot = { x: art.x + art.width - 120, y: art.y + 40 };
    await page.mouse.dblclick(spot.x, spot.y);
    expect((await selection(page)).text).toBe("");
    await page.mouse.click(spot.x, spot.y, { clickCount: 3 });
    expect((await selection(page)).text).toBe("");
    await page.mouse.move(spot.x, spot.y);
    await page.mouse.down();
    await page.mouse.move(heading.x + 24, heading.y + heading.height / 2, {
      steps: 12,
    });
    await page.mouse.up();
    // Overlay canvases and the meter cannot start a native drag.
    const draggable = await page
      .locator(".dots-box canvas")
      .evaluateAll((canvases) =>
        canvases.map((canvas) => (canvas as HTMLElement).draggable),
      );
    expect(draggable.length).toBeGreaterThan(0);
    expect(draggable).not.toContain(true);
    const dragged = await selection(page);
    expect(dragged.text).toBe("");
    expect(dragged.touchesArt).toBe(false);
    expect((await effectLog(page)).press.length).toBeGreaterThan(0);
    const menus = (await effectLog(page)).menus.length;
    await page.mouse.click(spot.x, spot.y, { button: "right" });
    expect((await effectLog(page)).menus.slice(menus)).toEqual([true]);
  });
}

test("WebKit keeps the art unselectable and the title selectable", async ({
  baseURL,
}) => {
  const browser = await webkit.launch();
  try {
    // Phone profile: styles and cancelled events. Desktop WebKit cannot
    // report -webkit-touch-callout, so the iOS callout stays unverified.
    const phoneContext = await browser.newContext({
      ...devices["iPhone 13"],
      baseURL,
    });
    const page = await phoneContext.newPage();
    await page.goto("/about/?fill=0&slip=off");
    await expect(page.locator(".hero__band[data-press]")).toBeAttached();
    const styles = (selector: string) =>
      page.locator(selector).evaluate((element) => {
        const style = getComputedStyle(element);
        return [
          style.getPropertyValue("-webkit-user-select"),
          style.getPropertyValue("-webkit-tap-highlight-color"),
        ];
      });
    for (const selector of [".dots-box", ".hero__band", ".dot-picture__still"])
      expect(await styles(selector)).toEqual(["none", "rgba(0, 0, 0, 0)"]);
    expect((await styles(".hero__title"))[0]).toBe("text");
    expect(
      await cancelled(page, [".hero__band", ".dot-picture__still"]),
    ).toEqual(Array(2).fill([true, true, true]));
    expect(await cancelled(page, [".hero__title"])).toEqual([
      [false, false, false],
    ]);
    const art = (await page.locator(".dots-box").boundingBox())!;
    await page.touchscreen.tap(art.x + 100, art.y + art.height / 2);
    expect((await selection(page)).text).toBe("");
    const titleText = (await page.locator(".hero__title").textContent())!;
    await page
      .locator(".hero__title")
      .evaluate((element) => getSelection()!.selectAllChildren(element));
    expect((await selection(page)).text).toBe(titleText.trim());
    await phoneContext.close();

    // Desktop WebKit: mouse gestures in the art select nothing.
    const desktop = await browser.newPage({
      baseURL,
      viewport: { width: 1440, height: 900 },
    });
    await desktop.goto("/about/?fill=0&slip=off");
    await expect(desktop.locator(".hero__band[data-press]")).toBeAttached();
    const box = (await desktop.locator(".dots-box").boundingBox())!;
    const heading = (await desktop.locator(".hero__title").boundingBox())!;
    const spot = { x: box.x + box.width - 120, y: box.y + 40 };
    await desktop.mouse.dblclick(spot.x, spot.y);
    await desktop.mouse.click(spot.x, spot.y, { clickCount: 3 });
    await desktop.mouse.move(spot.x, spot.y);
    await desktop.mouse.down();
    await desktop.mouse.move(heading.x + 24, heading.y + heading.height / 2, {
      steps: 12,
    });
    await desktop.mouse.up();
    expect((await selection(desktop)).text).toBe("");
    await desktop.mouse.dblclick(
      heading.x + 24,
      heading.y + heading.height / 2,
    );
    const word = await selection(desktop);
    expect(word.text.length).toBeGreaterThan(0);
    expect(word.inTitle).toBe(true);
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
