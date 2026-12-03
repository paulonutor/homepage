import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { withBuildFixture } from "./build-fixture";

for (const width of [375, 1440, 1920, 2560]) {
  test(`one random fill covers the Extend grid and returns to the still at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    // Stall the bitmap to inspect the actual pre-enhancement paint.
    let continueImage!: () => void;
    const permitted = new Promise<void>((resolve) => (continueImage = resolve));
    await page.route("**/c6-cool-sage-shared-*.png?*", async (route) => {
      await permitted;
      await route.continue();
    });
    try {
      await page.goto("/about/?slip=off&press=off", {
        waitUntil: "domcontentloaded",
      });
      const root = page.locator("html");
      const art = page.locator(".dot-picture--hero .dot-picture__still");
      const band = page.locator(".hero__band");
      await expect(root).toHaveAttribute("data-extend-fill", "pending");
      await expect(art).toHaveCSS("background-image", "none");
      await expect(band.locator(".hero__wing--left")).toHaveCSS(
        "background-image",
        "none",
      );
      await expect(art).toHaveCSS("background-color", "rgb(48, 59, 53)");
      continueImage();
      const frame = page.locator(".extend-frame");
      await expect(frame).toBeAttached();
      const aligned = await frame.evaluate((canvas: HTMLCanvasElement) => {
        const rect = canvas.getBoundingClientRect();
        const band = canvas.parentElement!.querySelector(".hero__band")!;
        const left = band.firstElementChild!.getBoundingClientRect();
        const right = band
          .querySelector(".hero__wing--right")!
          .getBoundingClientRect();
        return (
          rect.left === left.left &&
          rect.right === right.right &&
          rect.width === canvas.width * 4 &&
          rect.height === canvas.height * 4
        );
      });
      expect(aligned).toBe(true);
      await expect(frame).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      const restored = await band.screenshot();
      await page.goto("/about/?fx=0");
      await page.evaluate(() => document.fonts.ready);
      expect((await band.screenshot()).equals(restored)).toBe(true);
    } finally {
      continueImage();
    }
  });
}

test("missing motion script restores the still via the head timeout", async ({
  page,
}) => {
  await page.route("**/_astro/extend-motion*.js", (route) => route.abort());
  await page.goto("/about/");
  await expect(page.locator("html")).toHaveAttribute(
    "data-extend-fill",
    "pending",
  );
  const still = page.locator(".dot-picture--hero .dot-picture__still");
  await expect(still).not.toHaveCSS("background-image", "none");
  await expect(page.locator(".extend-frame")).toHaveCount(0);
});

test("Home hands the shared control back to the meter after its fill", async ({
  page,
}) => {
  await page.goto("/");
  const frame = page.locator(".extend-frame");
  await expect(frame).toBeAttached();
  const pause = page.getByRole("button", { name: "Pause animation" });
  await pause.evaluate((button: HTMLButtonElement) => button.click());
  const initial = await frame.evaluate((canvas: HTMLCanvasElement) =>
    canvas.toDataURL(),
  );
  await page.waitForTimeout(500);
  expect(
    await frame.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()),
  ).toBe(initial);
  await page.getByRole("button", { name: "Play animation" }).click();
  await expect(frame).toHaveCount(0);
  await expect(page.locator(".dots-box > canvas")).toBeAttached();
  await expect(pause).toBeVisible();
});

test("full-band mouse press responds on both sides of the art seam and recovers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/about/?fill=0&slip=off");
  const band = page.locator(".hero__band[data-press]");
  await expect(band).toBeAttached();
  const y = (await band.boundingBox())!.y + 90;
  const still = await band.screenshot();
  const canvas = page.locator('.dots-box[data-frame="press"] canvas');
  await page.mouse.move(350, y);
  await expect(canvas).toHaveCount(0);
  await page.mouse.down();
  await expect(canvas).toBeAttached();
  const before = await canvas.evaluate((el: HTMLCanvasElement) =>
    el.toDataURL(),
  );
  await page.mouse.move(645, y + 20, { steps: 12 });
  await expect
    .poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL()))
    .not.toBe(before);
  await page.mouse.up();
  await expect(canvas).toHaveCount(0);
  expect((await band.screenshot()).equals(still)).toBe(true);
});

test("touch hold and horizontal drag activate, while a vertical swipe scrolls", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 375, height: 720 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("/about/?fill=0&slip=off");
    const band = page.locator(".hero__band[data-press]");
    await expect(band).toHaveCSS("touch-action", "pan-y pinch-zoom");
    const y = (await band.boundingBox())!.y;
    const cdp = await context.newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
      x = 0,
      y = 0,
    ) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchStart" || type === "touchMove" ? [{ x, y }] : [],
      });
    const frame = page.locator('[data-frame="press"]');
    await touch("touchStart", 120, y + 55);
    await expect(frame).toBeAttached();
    await touch("touchCancel");
    await expect(frame).toHaveCount(0);
    await touch("touchStart", 180, y + 65);
    await touch("touchMove", 225, y + 65);
    await expect(frame).toBeAttached();
    await touch("touchEnd");
    await expect(frame).toHaveCount(0);
    await touch("touchStart", 155, y + 80);
    await touch("touchMove", 155, y + 25);
    await touch("touchEnd");
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await expect(frame).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("offscreen and Save-Data suspend effects, and live reduced motion restores the still", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: Object.assign(new EventTarget(), {
        saveData: true,
        effectiveType: "4g",
      }),
    });
  });
  await page.goto("/about/");
  const active = page.locator(".hero__band[data-press]");
  await expect(active).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-extend-fill",
    /.+/,
  );
  await page.evaluate(() => {
    const connection = Object.getOwnPropertyDescriptor(
      navigator,
      "connection",
    )!.value;
    connection.saveData = false;
    connection.dispatchEvent(new Event("change"));
  });
  await expect(active).toBeAttached();
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  await expect(active).toHaveCount(0);
  await page.locator(".hero__band").scrollIntoViewIfNeeded();
  await expect(active).toBeAttached();
  const y = (await active.boundingBox())!.y + 24;
  await page.mouse.move(62, y);
  await page.mouse.down();
  await expect(page.locator(".extend-frame")).toBeAttached();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".extend-frame")).toHaveCount(0);
  await expect(active).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Pause animation" }),
  ).toHaveCount(0);
  await page.mouse.up();
});

test("native transition runs in both directions without naming the entire page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.addInitScript(() => {
    addEventListener("pagereveal", (event) => {
      if (event.viewTransition)
        document.documentElement.dataset.observedTransition = "";
    });
  });
  await page.goto("/");
  const root = page.locator("html");
  for (const [link, route] of [
    ["/about/", "/about/"],
    ["/", "/"],
  ]) {
    await expect(root).not.toHaveAttribute("data-extend-fill", /.+/);
    const nav = page.locator(`header a[href="${link}"]`).first();
    await nav.click();
    await expect(page).toHaveURL(new RegExp(`${route}$`));
    await expect(root).toHaveAttribute("data-observed-transition", "");
    await expect(root).toHaveCSS("view-transition-name", "none");
    await expect(root).not.toHaveAttribute("data-extend-transition", "");
  }
});

for (const width of [375, 1920]) {
  test(`the enabled review control passes axe at ${width}px in both themes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "no-preference" });
      await page.goto("/about/?fill=0");
      await expect(
        page.getByRole("button", { name: "Pause animation" }),
      ).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations).toEqual([]);
    }
  });
}

test("default build excludes review styles, head gate and runtime", async () => {
  await withBuildFixture("extend-motion", async ({ output, build }) => {
    await build();
    const html = await readFile(join(output, "index.html"), "utf8");
    expect(html).not.toMatch(/data-extend-motion|extendFill|ExtendMotion/);
    const assets = await readdir(join(output, "_astro"));
    expect(
      assets.filter((file) => /^ExtendMotion|^extend-motion/.test(file)),
    ).toEqual([]);
  });
});

test("slips select different rows and the art comparison keeps wing dots untouched", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  const start = new Date("2026-01-01");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(+start + 1000));
  await page.goto("/about/?fill=0&slip=art");
  await expect(page.locator(".hero__band[data-press]")).toBeAttached();
  const grid = page.locator(".extend-frame");
  let previousRow = -1;
  for (let event = 0; event < 2; event++) {
    for (
      let elapsed = 0;
      elapsed < 21000 && !(await grid.count());
      elapsed += 100
    ) {
      await page.clock.runFor(100);
    }
    await expect(grid).toBeAttached();
    const rows = await grid.evaluate((canvas: HTMLCanvasElement) => {
      const { width, height } = canvas;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, width, height);
      const left =
        canvas
          .parentElement!.querySelector(".hero__wing--left")!
          .getBoundingClientRect().width / 4;
      const right =
        width -
        canvas
          .parentElement!.querySelector(".hero__wing--right")!
          .getBoundingClientRect().width /
          4;
      const touched: number[] = [];
      let wings = 0;
      for (let y = 0; y < height; y++) {
        let changed = false;
        for (let x = 0; x < width; x++) {
          if (!data[(y * width + x) * 4 + 3]) continue;
          changed = true;
          if (x < left || x >= right) wings++;
        }
        if (changed) touched.push(y);
      }
      return { touched, wings };
    });
    expect(rows.touched).toHaveLength(1);
    expect(rows.touched[0]).not.toBe(previousRow);
    expect(rows.wings).toBe(0);
    previousRow = rows.touched[0];
    await page.clock.runFor(200);
    await expect(grid).toHaveCount(0);
  }
});
