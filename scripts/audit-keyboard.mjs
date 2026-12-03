import { readdirSync } from "node:fs";
import { chromium } from "@playwright/test";

// M6 keyboard walkthrough over every built route. Serve `dist` first, then
// run `node scripts/audit-keyboard.mjs ORIGIN > keyboard.json`.
const [origin, ...selected] = process.argv.slice(2);
if (!origin) {
  throw new Error("Usage: node scripts/audit-keyboard.mjs ORIGIN [ROUTE ...]");
}
const routes = selected.length
  ? selected
  : readdirSync("dist", { recursive: true, encoding: "utf8" })
      .filter((file) => file === "index.html" || file.endsWith("/index.html"))
      .map((file) => "/" + file.replace(/index\.html$/, ""))
      .sort()
      .concat("/missing-page/");

// Runs in the page: the focused element, its focus indicator and whether
// anything covers it.
function describeFocus() {
  const element = document.activeElement;
  if (!element || element === document.body) return null;
  const parse = (color) => {
    const values = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
    return { rgb: values.slice(0, 3), alpha: values[3] ?? 1 };
  };
  const luminance = ([r, g, b]) => {
    const linear = (value) => {
      const srgb = value / 255;
      return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  };
  const contrast = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  // The outline is drawn outside the box, so compare it with the parent's
  // painted background.
  let backdrop = element.parentElement;
  let background = parse("rgb(0,0,0,0)");
  while (backdrop) {
    background = parse(getComputedStyle(backdrop).backgroundColor);
    if (background.alpha > 0) break;
    backdrop = backdrop.parentElement;
  }
  if (!backdrop) {
    background = parse(
      getComputedStyle(document.documentElement).backgroundColor,
    );
  }
  const style = getComputedStyle(element);
  const after = getComputedStyle(element, "::after");
  const outline =
    style.outlineStyle !== "none"
      ? style
      : after.outlineStyle !== "none"
        ? after
        : style;
  const rect = element.getBoundingClientRect();
  const x = Math.min(Math.max(rect.left + rect.width / 2, 0), innerWidth - 1);
  const y = Math.min(Math.max(rect.top + rect.height / 2, 0), innerHeight - 1);
  const hit = document.elementFromPoint(x, y);
  return {
    target:
      element.tagName.toLowerCase() +
      (element.id ? `#${element.id}` : "") +
      ` "${(element.getAttribute("aria-label") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`,
    outlineStyle: outline.outlineStyle,
    outlineWidth: parseFloat(outline.outlineWidth),
    outlineContrast:
      Math.round(
        contrast(parse(outline.outlineColor).rgb, background.rgb) * 100,
      ) / 100,
    inViewport:
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= innerHeight &&
      rect.right <= innerWidth,
    unobscured:
      !!hit &&
      (element === hit || element.contains(hit) || hit.contains(element)),
    inHeroArt: !!element.closest(".dots-box, .hero__band"),
  };
}

async function walk(page, limit = 120) {
  const stops = [];
  let bodyCount = 0;
  for (let index = 0; index < limit; index += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(describeFocus);
    if (!stop) {
      bodyCount += 1;
      if (bodyCount > 1) break;
      stops.push({ target: "(browser chrome)" });
      continue;
    }
    if (
      stops.length &&
      stops.some((s) => s.target === stop.target) &&
      bodyCount
    )
      break;
    stops.push(stop);
  }
  return { stops, leftDocument: bodyCount > 0 };
}

const browser = await chromium.launch();
const report = { origin, routes: [], navigation: null };
try {
  for (const path of routes) {
    const result = { path };
    for (const [label, width, options] of [
      ["light-375", 375, { colorScheme: "light" }],
      ["dark-1440", 1440, { colorScheme: "dark" }],
      ["forced-375", 375, { forcedColors: "active" }],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height: 800 },
        ...options,
      });
      const page = await context.newPage();
      await page.goto(new URL(path, origin).href);
      await page.evaluate(() => document.fonts.ready);
      const walkResult = await walk(page);
      const stops = walkResult.stops.filter((stop) => stop.outlineStyle);
      result[label] = {
        count: stops.length,
        order: stops.map(({ target }) => target),
        leftDocument: walkResult.leftDocument,
        weakOutline: stops.filter(
          (stop) =>
            stop.outlineStyle === "none" ||
            stop.outlineWidth < 2 ||
            (label !== "forced-375" && stop.outlineContrast < 3),
        ),
        minOutlineContrast: Math.min(...stops.map((s) => s.outlineContrast)),
        obscured: stops.filter((stop) => !stop.unobscured),
        offscreen: stops.filter((stop) => !stop.inViewport),
        inHeroArt: stops.filter((stop) => stop.inHeroArt),
      };
      if (label === "light-375") {
        await page.goto(new URL(path, origin).href);
        await page.keyboard.press("Tab");
        const skip = await page.evaluate(describeFocus);
        await page.keyboard.press("Enter");
        const afterSkip = await page.evaluate(() => document.activeElement?.id);
        await page.keyboard.press("Tab");
        const next = await page.evaluate(
          () => !!document.activeElement?.closest("main"),
        );
        result.skipLink = { skip, afterSkip, nextInMain: next };
        result.forcedHero = null;
      }
      if (label === "forced-375") {
        result.forcedHero = await page.evaluate(() => {
          const box = document.querySelector(".hero-wrap .dots-box");
          const title = document.querySelector(".hero__title");
          return (
            title && {
              artDisplay: box ? getComputedStyle(box).display : null,
              titleVisible: title.getBoundingClientRect().height > 0,
              titleColor: getComputedStyle(title).color,
              titleBackground: getComputedStyle(title).backgroundColor,
            }
          );
        });
      }
      await context.close();
    }
    report.routes.push(result);
    console.error(
      `${path}: ${result["light-375"].count} stops, weak ${result["light-375"].weakOutline.length + result["dark-1440"].weakOutline.length + result["forced-375"].weakOutline.length}, hero ${result["light-375"].inHeroArt.length}`,
    );
  }

  // Focus after a cross-document view-transition navigation.
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.goto(new URL("/", origin).href);
  await page.waitForTimeout(800);
  const navigation = [];
  for (const name of ["Writing", "Projects", "Home"]) {
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name, exact: true })
      .focus();
    await Promise.all([page.waitForURL(/./), page.keyboard.press("Enter")]);
    await page.waitForLoadState("load");
    await page.waitForTimeout(400);
    const before = await page.evaluate(() => ({
      url: location.pathname,
      active: document.activeElement?.tagName,
      transition: document.documentElement.dataset.extendTransition ?? null,
    }));
    await page.keyboard.press("Tab");
    const first = await page.evaluate(describeFocus);
    navigation.push({ ...before, firstTab: first?.target });
  }
  report.navigation = navigation;
  await context.close();
} finally {
  await browser.close();
}
console.log(JSON.stringify(report, null, 2));
