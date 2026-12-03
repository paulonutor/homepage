import { readdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";

// M6 accessibility audit over every built route. Serve `dist` first, for
// example with `npm run preview -- --port 4330`, then run
// `node scripts/audit-a11y.mjs http://127.0.0.1:4330 > audit.json`.
// Optional trailing arguments limit the routes.
const [origin, ...selected] = process.argv.slice(2);
if (!origin) {
  throw new Error("Usage: node scripts/audit-a11y.mjs ORIGIN [ROUTE ...]");
}

const missing = "/missing-page/";
const routes = selected.length
  ? selected
  : readdirSync("dist", { recursive: true, encoding: "utf8" })
      .filter((file) => file === "index.html" || file.endsWith("/index.html"))
      .map((file) => "/" + file.replace(/index\.html$/, ""))
      .sort()
      .concat(missing);

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const themes = ["light", "dark"];
const widths = [375, 1440];
const textSpacing = `
  * {
    line-height: 1.5 !important;
    letter-spacing: 0.12em !important;
    word-spacing: 0.16em !important;
  }
  p { margin-block-end: 2em !important; }
`;

// Runs in the page: every keyboard or pointer target with its geometry.
function collectTargets() {
  const selector =
    'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
  const visible = (element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return (
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      rect.width > 0 &&
      rect.height > 0
    );
  };
  const targets = [...document.querySelectorAll(selector)].filter(visible);
  const rects = targets.map((element) => {
    // Use the line boxes, so a wrapped inline link is measured per line.
    const boxes = [...element.getClientRects()];
    const rect = element.getBoundingClientRect();
    return { element, rect, boxes };
  });
  const inline = (element) => {
    if (getComputedStyle(element).display !== "inline") return false;
    const block = element.closest("p, li, dd, td, figcaption, blockquote");
    if (!block) return false;
    const text = block.textContent.replace(/\s+/g, " ").trim();
    return text.length > element.textContent.trim().length + 2;
  };
  const distance = (x, y, rect) => {
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    return Math.hypot(dx, dy);
  };
  const results = [];
  for (const { element, rect } of rects) {
    const small = rect.width < 24 || rect.height < 24;
    let status = "size";
    if (small) {
      if (inline(element)) status = "inline";
      else {
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const clash = rects.some(
          (other) =>
            other.element !== element &&
            !other.element.contains(element) &&
            !element.contains(other.element) &&
            distance(x, y, other.rect) < 12,
        );
        status = clash ? "fail" : "spacing";
      }
    }
    results.push({
      target: element.outerHTML.slice(0, 80),
      width: Math.round(rect.width * 10) / 10,
      height: Math.round(rect.height * 10) / 10,
      status,
    });
  }
  return results;
}

// Runs in the page: semantics that do not depend on width or theme.
function collectSemantics() {
  const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")]
    .filter((heading) => !heading.closest("[aria-hidden='true']"))
    .map((heading) => Number(heading.tagName[1]));
  const skips = headings.filter(
    (level, index) => index > 0 && level > headings[index - 1] + 1,
  ).length;
  const hero = document.querySelector(".hero-wrap .dot-picture--hero");
  const band = document.querySelector(".hero__band");
  const focusableInHero = document.querySelectorAll(
    ".dots-box a, .dots-box button, .dots-box [tabindex], .hero__band [tabindex], .dots-box canvas[tabindex]",
  ).length;
  const canvases = [...document.querySelectorAll(".hero-wrap canvas")].map(
    (canvas) => ({
      hidden:
        canvas.getAttribute("aria-hidden") === "true" ||
        !!canvas.closest("[aria-hidden='true'], [role='img']"),
      tabIndex: canvas.tabIndex,
    }),
  );
  return {
    lang: document.documentElement.lang,
    title: document.title,
    h1: document.querySelectorAll("h1").length,
    firstHeading: headings[0] ?? null,
    headingSkips: skips,
    banner: document.querySelectorAll("body > header, [role=banner]").length,
    main: document.querySelectorAll("main").length,
    contentinfo: document.querySelectorAll("body > footer").length,
    nav: [...document.querySelectorAll("nav")].map((nav) =>
      nav.getAttribute("aria-label"),
    ),
    hero: hero && {
      role: hero.getAttribute("role"),
      label: hero.getAttribute("aria-label"),
      hidden: hero.getAttribute("aria-hidden"),
      bandHidden: band?.getAttribute("aria-hidden") ?? null,
      focusableInHero,
      canvases,
    },
  };
}

function overflow() {
  const root = document.documentElement;
  return root.scrollWidth - root.clientWidth;
}

// Text whose box clips its content after a text-spacing override.
function clipped() {
  const out = [];
  for (const element of document.querySelectorAll("body *")) {
    const style = getComputedStyle(element);
    if (!/(hidden|clip)/.test(style.overflowX + style.overflowY)) continue;
    if (element.closest(".visually-hidden, .skip-link, [aria-hidden='true']"))
      continue;
    if (!element.textContent.trim()) continue;
    if (
      element.scrollHeight > element.clientHeight + 1 ||
      element.scrollWidth > element.clientWidth + 1
    ) {
      out.push(element.outerHTML.slice(0, 80));
    }
  }
  return out;
}

const browser = await chromium.launch();
const report = { origin, routes: [] };
try {
  for (const path of routes) {
    const entry = { path, axe: [], incomplete: [], overflow: [], targets: [] };
    for (const colorScheme of themes) {
      for (const width of widths) {
        const context = await browser.newContext({
          colorScheme,
          viewport: { width, height: 900 },
        });
        const page = await context.newPage();
        const response = await page.goto(new URL(path, origin).href);
        entry.status = response.status();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(700);
        const audit = await new AxeBuilder({ page }).withTags(tags).analyze();
        for (const { id, nodes } of audit.violations) {
          entry.axe.push({
            colorScheme,
            width,
            id,
            targets: nodes.map(({ target }) => target.join(" ")),
          });
        }
        for (const { id, nodes } of audit.incomplete) {
          entry.incomplete.push({
            colorScheme,
            width,
            id,
            count: nodes.length,
          });
        }
        const scroll = await page.evaluate(overflow);
        if (scroll) entry.overflow.push({ colorScheme, width, scroll });
        if (colorScheme === "light") {
          const targets = await page.evaluate(collectTargets);
          entry.targets.push({
            width,
            failures: targets.filter(({ status }) => status === "fail"),
            spacing: targets.filter(({ status }) => status === "spacing"),
            inline: targets.filter(({ status }) => status === "inline").length,
            total: targets.length,
          });
        }
        if (colorScheme === "light" && width === 1440) {
          entry.semantics = await page.evaluate(collectSemantics);
        }
        await context.close();
      }
    }

    // 400% and 200% zoom of a 1280 px window, then text spacing.
    entry.reflow = [];
    for (const [zoom, width, height] of [
      [400, 320, 256],
      [200, 640, 450],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
      });
      const page = await context.newPage();
      await page.goto(new URL(path, origin).href);
      await page.evaluate(() => document.fonts.ready);
      const before = await page.evaluate(overflow);
      await page.addStyleTag({ content: textSpacing });
      await page.waitForTimeout(100);
      entry.reflow.push({
        zoom,
        width,
        overflow: before,
        spacingOverflow: await page.evaluate(overflow),
        spacingClipped: await page.evaluate(clipped),
      });
      await context.close();
    }
    report.routes.push(entry);
    console.error(
      `${path}: axe ${entry.axe.length}, overflow ${entry.overflow.length}, target failures ${entry.targets.reduce((n, t) => n + t.failures.length, 0)}`,
    );
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(report, null, 2));
