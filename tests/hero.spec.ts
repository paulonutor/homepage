import { expect, test, type Page } from "@playwright/test";

for (const width of [320, 375, 575, 576, 768, 1024, 1440]) {
  test(`hero and title snap to the grid at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    if (width >= 576) {
      await expect(page.locator(".hero__title")).toHaveAttribute(
        "style",
        /width: /,
      );
    }
    const geometry = await page.locator(".hero-wrap").evaluate((hero) => {
      const box = hero.querySelector(".dots-box")!.getBoundingClientRect();
      const title = hero.querySelector(".hero__title")!;
      const rect = title.getBoundingClientRect();
      const style = getComputedStyle(title);
      const still = hero.querySelector(".dot-picture__still")!;
      const stillStyle = getComputedStyle(still);
      return {
        width: box.width,
        height: box.height,
        availableWidth: hero.getBoundingClientRect().width,
        left: rect.left - box.left,
        top: rect.top - box.top,
        bottom: box.bottom - rect.bottom,
        titleWidth: rect.width,
        titleHeight: rect.height,
        padding: [
          style.paddingTop,
          style.paddingRight,
          style.paddingBottom,
          style.paddingLeft,
        ],
        mask: stillStyle.maskSize,
        still: stillStyle.backgroundImage,
        gridRow: style.gridRowStart,
        panelAboveArtwork:
          document.elementFromPoint(rect.left + 3, rect.top + 3) === title,
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      };
    });
    const cell = 8;
    expect(geometry.width).toBe(
      Math.floor(geometry.availableWidth / (3 * cell)) * 3 * cell,
    );
    expect(geometry.height).toBe(geometry.width / 3);
    expect(geometry.mask.split(" ").every((size) => size === `${cell}px`)).toBe(
      true,
    );
    expect(geometry.still).toContain(
      `-${geometry.width / cell}x${geometry.height / cell}.png`,
    );
    expect(geometry.overflow).toBe(0);
    if (width < 576) {
      expect(geometry.gridRow).toBe("auto");
      expect(geometry.top).toBeGreaterThan(geometry.height);
    } else {
      expect(geometry.gridRow).toBe("1");
      expect(geometry.panelAboveArtwork).toBe(true);
      expect(geometry.left).toBe(2 * cell);
      expect(geometry.bottom).toBe(2 * cell);
      expect(geometry.top).toBeGreaterThanOrEqual(2 * cell);
      expect(geometry.padding).toEqual(Array(4).fill(`${cell}px`));
      expect(geometry.titleWidth % cell).toBe(0);
      expect(geometry.titleHeight % cell).toBe(0);
      expect(geometry.titleWidth).toBeLessThanOrEqual(56 * cell);
    }
  });
}

test("the title refits across the breakpoint when the dots keep their width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 575, height: 900 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const heading = page.locator(".hero__title");
  const dots = page.locator(".dots-box");
  const initialWidth = (await dots.boundingBox())!.width;
  await expect(heading).not.toHaveAttribute("style", /width: /);
  await page.setViewportSize({ width: 576, height: 900 });
  await expect(heading).toHaveAttribute("style", /width: /);
  expect((await dots.boundingBox())!.width).toBe(initialWidth);
});

test("the hero comparison is excluded from the production build", async ({
  page,
}) => {
  const response = await page.goto("/dev/hero-compare/");
  expect(response?.status()).toBe(404);
});

async function canvasFrame(page: Page) {
  return page
    .locator(".dots-box canvas")
    .evaluate((element: HTMLCanvasElement) => element.toDataURL());
}

test("playback, pause, theme repaint and live reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  await page.goto("/");
  const playback = page.getByRole("button", {
    name: /^(Pause|Play) animation$/,
  });
  const title = page.getByRole("heading", { level: 1 });
  const canvas = page.locator(".dots-box canvas");

  await expect(playback).toHaveAccessibleName("Pause animation");
  expect(await playback.getAttribute("aria-pressed")).toBeNull();
  const first = await canvasFrame(page);
  await expect.poll(() => canvasFrame(page)).not.toBe(first);

  await playback.click();
  await expect(playback).toHaveAccessibleName("Play animation");
  const pausedFrame = await canvasFrame(page);
  await page.waitForTimeout(180);
  expect(await canvasFrame(page)).toBe(pausedFrame);

  await page.getByRole("button", { name: "Switch to dark" }).click();
  await expect.poll(() => canvasFrame(page)).not.toBe(pausedFrame);
  await expect(playback).toHaveAccessibleName("Play animation");
  await playback.focus();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(canvas).toHaveCount(0);
  await expect(playback).toBeHidden();
  await expect(title).toBeFocused();
  await expect(page.locator('.dots-box [data-theme-img="dark"]')).toBeVisible();

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(playback).toHaveAccessibleName("Play animation");
  const restoredFrame = await canvasFrame(page);
  await playback.click();
  await expect(playback).toHaveAccessibleName("Pause animation");
  await expect.poll(() => canvasFrame(page)).not.toBe(restoredFrame);
});

test("reduced motion on first load leaves the still and reserves the control row", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const controls = page.locator(".hero__controls");
  await expect(page.locator(".dots-box canvas")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Pause animation" }),
  ).toBeHidden();
  await expect(controls).toHaveCSS("height", "44px");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(
    page.getByRole("button", { name: "Pause animation" }),
  ).toBeVisible();
  await expect(controls).toHaveCSS("height", "44px");
});

for (const { saveData, effectiveType } of [
  { saveData: true, effectiveType: "4g" },
  { saveData: false, effectiveType: "2g" },
]) {
  test(`the still survives a connection preference of ${saveData ? "Save-Data" : effectiveType}`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ saveData, effectiveType }) => {
        Object.defineProperty(navigator, "connection", {
          value: Object.assign(new EventTarget(), { saveData, effectiveType }),
        });
      },
      { saveData, effectiveType },
    );
    await page.goto("/");
    await expect(page.locator(".dots-box canvas")).toHaveCount(0);
    await expect(
      page.locator('.dots-box [data-theme-img="light"]'),
    ).toBeVisible();
    await page.evaluate(() => {
      const connection = Object.getOwnPropertyDescriptor(
        navigator,
        "connection",
      )?.value;
      Object.assign(connection, { saveData: false, effectiveType: "4g" });
      connection.dispatchEvent(new Event("change"));
    });
    await expect(
      page.getByRole("button", { name: "Pause animation" }),
    ).toBeVisible();
  });
}

test("offscreen and hidden-document playback suspend and resume", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Pause animation" }),
  ).toBeVisible();
  const dots = page.locator(".dots-box");
  await page.getByRole("contentinfo").scrollIntoViewIfNeeded();
  await expect(dots).not.toBeInViewport();
  await page.waitForTimeout(100);
  const offscreen = await canvasFrame(page);
  await page.waitForTimeout(180);
  expect(await canvasFrame(page)).toBe(offscreen);
  await dots.scrollIntoViewIfNeeded();
  await expect.poll(() => canvasFrame(page)).not.toBe(offscreen);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await canvasFrame(page);
  await page.waitForTimeout(180);
  expect(await canvasFrame(page)).toBe(hidden);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: false,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => canvasFrame(page)).not.toBe(hidden);
});

test("an oversized title moves below the grid without covering earlier content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 576, height: 900 });
  await page.route("/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({
      response,
      body: html.replace(
        /(<h1 class="hero__title">)[^<]+/,
        "$1A much longer title for an especially lengthy piece of writing that will not fit inside the artwork.",
      ),
    });
  });
  await page.goto("/");
  const heading = page.locator(".hero__title");
  await expect(heading).toHaveAttribute("data-below-grid", "");
  const dots = await page.locator(".dots-box").boundingBox();
  const title = await heading.boundingBox();
  expect(title!.y).toBeGreaterThan(dots!.y + dots!.height);
});

test("a fixed hero only fetches the still for the active theme and grid", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  const requests: string[] = [];
  page.on("request", (request) => {
    const file = new URL(request.url()).pathname;
    // The review Home also has a compact meter still in a project card.
    if (
      file.startsWith("/hero/meter-") &&
      file.endsWith(".png") &&
      !file.endsWith("-48x16.png")
    )
      requests.push(file);
  });
  const light = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/hero/meter-light-39x13.png",
  );
  await page.goto("/");
  const stylesheet = page.locator('head link[href^="/hero/meter."]');
  await expect(stylesheet).toHaveAttribute("href", /meter\.[a-f0-9]{12}\.css$/);
  const css = await page.request.get((await stylesheet.getAttribute("href"))!);
  expect(await css.text()).not.toContain("fixed-6");
  expect((await light).ok()).toBe(true);
  expect(new URL((await light).url()).searchParams.get("v")).toMatch(
    /^[a-f0-9]{12}$/,
  );
  expect(requests).toEqual(["/hero/meter-light-39x13.png"]);

  const dark = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/hero/meter-dark-39x13.png",
  );
  await page.getByRole("button", { name: "Switch to dark" }).click();
  expect((await dark).ok()).toBe(true);
  expect(requests).toEqual([
    "/hero/meter-light-39x13.png",
    "/hero/meter-dark-39x13.png",
  ]);
});

for (const width of [375, 768, 1440]) {
  test(`Home cold-load CLS at ${width}px with delayed fonts`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/*.woff2", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 650));
      await route.continue();
    });
    await page.addInitScript(() => {
      const result = { cls: 0, start: 0, last: 0, total: 0 };
      Object.assign(window, { homepageLayoutShift: result });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          hadRecentInput: boolean;
          value: number;
        })[]) {
          if (entry.hadRecentInput) continue;
          if (
            entry.startTime - result.last > 1000 ||
            entry.startTime - result.start > 5000
          ) {
            result.start = entry.startTime;
            result.total = 0;
          }
          result.total += entry.value;
          result.last = entry.startTime;
          result.cls = Math.max(result.cls, result.total);
        }
      }).observe({ type: "layout-shift", buffered: true });
    });

    await page.goto("/");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    const { cls } = await page.evaluate(
      () =>
        (window as unknown as { homepageLayoutShift: { cls: number } })
          .homepageLayoutShift,
    );
    await testInfo.attach("CLS", {
      body: String(cls),
      contentType: "text/plain",
    });
    expect(cls).toBeLessThan(0.01);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`the first ${colorScheme} meter frame fades in over the still`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        const canvas =
          document.querySelector<HTMLCanvasElement>(".dots-box canvas");
        if (!canvas) return;
        observer.disconnect();
        const still = document.querySelector<HTMLElement>(
          ".dots-box [data-theme-img]",
        )!;
        const visibleStill = still.parentElement!.querySelector<HTMLElement>(
          `[data-theme-img="${matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"}"]`,
        )!;
        Object.assign(window, {
          firstMeterFrame: {
            canvas: canvas.toDataURL(),
            canvasOpacity: Number(getComputedStyle(canvas).opacity),
            still: getComputedStyle(visibleStill).backgroundImage.slice(5, -2),
            stillOpacity: Number(
              getComputedStyle(visibleStill.parentElement!).opacity,
            ),
          },
        });
      });
      observer.observe(document, { childList: true, subtree: true });
    });

    await page.goto("/");
    const canvas = page.locator(".dots-box canvas");
    await expect(canvas).toHaveCount(1);
    const comparison = await page.evaluate(async () => {
      const frame = (
        window as unknown as {
          firstMeterFrame: {
            canvas: string;
            canvasOpacity: number;
            still: string;
            stillOpacity: number;
          };
        }
      ).firstMeterFrame;
      const load = async (url: string) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const sample = document.createElement("canvas");
        sample.width = image.width;
        sample.height = image.height;
        const context = sample.getContext("2d")!;
        context.drawImage(image, 0, 0);
        return {
          width: image.width,
          height: image.height,
          data: context.getImageData(0, 0, image.width, image.height).data,
        };
      };
      const [still, painted] = await Promise.all([
        load(frame.still),
        load(frame.canvas),
      ]);
      let difference = 0;
      for (let row = 0; row < still.height; row++) {
        for (let column = 0; column < still.width; column++) {
          const x = Math.floor(((column + 0.5) * painted.width) / still.width);
          const y = Math.floor(((row + 0.5) * painted.height) / still.height);
          for (let channel = 0; channel < 3; channel++) {
            difference += Math.abs(
              still.data[4 * (row * still.width + column) + channel] -
                painted.data[4 * (y * painted.width + x) + channel],
            );
          }
        }
      }
      return {
        canvasOpacity: frame.canvasOpacity,
        stillOpacity: frame.stillOpacity,
        meanChannelDifference: difference / (3 * still.width * still.height),
      };
    });
    await testInfo.attach("First frame comparison", {
      body: JSON.stringify(comparison),
      contentType: "application/json",
    });
    expect(comparison.canvasOpacity).toBe(0);
    expect(comparison.stillOpacity).toBe(1);
    await expect(canvas).toHaveCSS("opacity", "1");
  });
}
