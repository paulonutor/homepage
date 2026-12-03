import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withBuildFixture } from "./build-fixture";

const article = "/writing/designing-for-the-pause/";
const diagramArticles = [
  "is-this-a-queue-or-a-to-do-list",
  "the-cancel-button-and-the-loading-dock",
  "the-receipt-in-the-drawer",
  "the-twenty-seventh-partner",
  "your-video-is-still-processing",
];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test("writing index and formatting article pass axe", async ({ page }) => {
      await page.goto("/writing/");
      await expect(page.locator(".entries li")).toHaveCount(20);
      const top = page.locator(".entries li").first();
      await expect(top.locator("time")).toHaveAttribute(
        "datetime",
        "2026-11-12",
      );
      await expect(top.getByRole("link")).toHaveAttribute("href", article);
      expect(
        (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
      ).toEqual([]);

      await top.getByRole("link").click();
      await expect(page).toHaveURL(article);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Designing for the pause",
      );
      await expect(page.locator(".meta")).toContainText("Updated 2026-11-18");
      await expect(page.locator(".meta")).toContainText(/\d+ min read/);
      await expect(page.locator(".meta")).toContainText("Design, Motion");
      await expect(page.locator("nav [aria-current]")).toHaveCount(0);
      await expect(page.locator("nav .is-current-section")).toHaveText(
        "Writing",
      );
      await expect(page).toHaveTitle("Designing for the pause · Paul");
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://example.com${article}`,
      );
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute(
        "content",
        "article",
      );
      await expect(
        page.locator('meta[name="twitter:description"]'),
      ).toHaveAttribute("content", /animated illustration/);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex",
      );
      expect(
        (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
      ).toEqual([]);
    });

    test("draft diagrams have text alternatives and fit at 320px", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 900 });
      for (const slug of diagramArticles) {
        await page.goto(`/writing/${slug}/`);
        const diagram = page.locator(".prose svg");
        await expect(diagram).toHaveRole("img");
        await expect(diagram).toHaveAccessibleName(/\S/);
        await expect(diagram).toHaveAccessibleDescription(/\S/);
        await expect(diagram.locator("..").locator("figcaption")).toBeVisible();
        const geometry = await diagram.evaluate((svg: SVGSVGElement) => {
          const { width, height } = svg.viewBox.baseVal;
          const { left, right } = svg.getBoundingClientRect();
          const labelsFit = [...svg.querySelectorAll("text")].every((label) => {
            const { x, y, width: w, height: h } = label.getBBox();
            return x >= 0 && x + w <= width && y >= 0 && y + h <= height;
          });
          return { left, right, labelsFit };
        });
        expect(geometry.left).toBeGreaterThanOrEqual(0);
        expect(geometry.right).toBeLessThanOrEqual(320);
        expect(geometry.labelsFit).toBe(true);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(320);
      }
    });
  });
}

for (const width of [320, 375, 768, 1440]) {
  test(`writing hero grid and article measure at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    // Check the still rather than a frame of the initial fill.
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of ["/writing/", article]) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const geometry = await page.locator(".hero-wrap").evaluate((hero) => {
        const box = hero.querySelector(".dots-box")!.getBoundingClientRect();
        const headline = hero
          .querySelector(".hero__title")!
          .getBoundingClientRect();
        const still = hero.querySelector(".dot-picture__still")!;
        return {
          available: hero.getBoundingClientRect().width,
          width: box.width,
          height: box.height,
          panelWidth: headline.width,
          panelLeft: headline.left - box.left,
          panelBottom: box.bottom - headline.bottom,
          panelTop: headline.top - box.top,
          background: getComputedStyle(still).backgroundImage,
        };
      });
      expect(geometry.width).toBe(Math.floor(geometry.available / 12) * 12);
      expect(geometry.height).toBe(geometry.width / 3);
      expect(geometry.background).toContain("waveform-dark-120x40.png");
      if (width >= 576) {
        expect(geometry.panelWidth % 4).toBe(0);
        expect(geometry.panelLeft).toBe(16);
        expect(geometry.panelBottom).toBe(16);
        expect(geometry.panelTop).toBeGreaterThanOrEqual(16);
      } else {
        expect(geometry.panelTop).toBeGreaterThan(geometry.height);
      }
    }

    const measure = await page.locator(".detail-column").evaluate((column) => {
      const prose = column.querySelector(".prose")!.getBoundingClientRect();
      const meta = column.querySelector(".meta")!.getBoundingClientRect();
      const available = column.parentElement!.clientWidth;
      const probe = document.createElement("div");
      probe.style.width = "66ch";
      column.append(probe);
      const expected = Math.min(available, probe.getBoundingClientRect().width);
      probe.remove();
      return {
        expected,
        width: prose.width,
        left: prose.left,
        metaLeft: meta.left,
        center: (prose.left + prose.right) / 2,
        viewportCenter: document.documentElement.clientWidth / 2,
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      };
    });
    expect(measure.width).toBeCloseTo(
      width < 576 ? width - 40 : measure.expected,
      1,
    );
    expect(measure.left).toBe(measure.metaLeft);
    expect(measure.center).toBeCloseTo(measure.viewportCenter, 1);
    expect(measure.overflow).toBe(0);
  });
}

test("writing lead and excerpts keep their width when fonts swap at 1440px", async ({
  page,
}) => {
  let loadFonts!: () => void;
  const fontsHeld = new Promise<void>((resolve) => {
    loadFonts = resolve;
  });
  await page.route(/\.woff2$/, async (route) => {
    await fontsHeld;
    await route.continue();
  });
  const widths = () =>
    page.evaluate(() =>
      [...document.querySelectorAll(".lead, .entry p")].map(
        (element) => element.getBoundingClientRect().width,
      ),
    );
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/writing/", { waitUntil: "domcontentloaded" });
    const fallback = await widths();
    expect(fallback.length).toBeGreaterThan(1);
    loadFonts();
    await page.evaluate(() => document.fonts.ready);
    expect(await widths()).toEqual(fallback);
  } finally {
    loadFonts();
  }
});

test("code and table scroll independently at 320px and retain keyboard access", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(article);
  const tableRegion = page.getByRole("region", { name: "Table", exact: true });
  await expect(tableRegion.getByRole("table")).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page })
        .withRules(["scrollable-region-focusable"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await expect(tableRegion.getByRole("table")).toBeVisible();
  for (const scrollbox of [
    tableRegion,
    page.getByRole("region", { name: "Code example" }),
  ]) {
    await expect(scrollbox).toHaveAttribute("tabindex", "0");
    expect(
      await scrollbox.evaluate(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    ).toBeGreaterThan(0);
    await scrollbox.focus();
    await expect(scrollbox).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(() => scrollbox.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("review build links the newest three on Home and omits drafts from valid RSS and sitemap XML", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const recent = page.locator(
    'section[aria-labelledby="recent-writing"] .entries a',
  );
  await expect(recent).toHaveCount(3);
  expect(
    await recent.evaluateAll((links) =>
      links.map((link) => link.getAttribute("href")),
    ),
  ).toEqual([
    article,
    "/writing/a-picture-made-of-missing-dots/",
    "/writing/your-video-is-still-processing/",
  ]);
  await expect(
    page.locator('head link[type="application/rss+xml"]'),
  ).toHaveAttribute("href", "/rss.xml");
  await expect(page.getByRole("link", { name: "RSS" })).toHaveAttribute(
    "href",
    "/rss.xml",
  );
  const rss = await request.get("/rss.xml");
  const sitemap = await request.get("/sitemap-0.xml");
  expect(rss.ok()).toBe(true);
  expect(sitemap.ok()).toBe(true);
  const parsed = await page.evaluate(
    ({ rss, sitemap }) => {
      const parser = new DOMParser();
      const feed = parser.parseFromString(rss, "application/xml");
      const map = parser.parseFromString(sitemap, "application/xml");
      return {
        errors:
          feed.querySelector("parsererror")?.textContent ??
          map.querySelector("parsererror")?.textContent,
        channel: feed.querySelector("rss channel title")?.textContent,
        entries: feed.querySelectorAll("item").length,
        urls: Array.from(
          map.querySelectorAll("loc"),
          (node) => node.textContent,
        ),
      };
    },
    { rss: await rss.text(), sitemap: await sitemap.text() },
  );
  expect(parsed.errors).toBeUndefined();
  expect(parsed.channel).toBe("Writing · Paul");
  expect(parsed.entries).toBe(0);
  expect(parsed.urls.filter((url) => url?.includes("/writing/"))).toEqual([
    "https://example.com/writing/",
  ]);
  expect(parsed.urls.some((url) => url?.includes("/dev/"))).toBe(false);
});

test("production validates the writing schema and publishes only public content", async () => {
  await withBuildFixture("writing", async ({ project, output, build }) => {
    const writing = join(project, "src/content/writing");
    const fixture = join(writing, "published-test-article.md");
    const entry = (date: string) => `---
title: Published test article
description: A public test summary.
hero: waveform
publishedAt: "${date}"
updatedAt: "2026-03-04"
draft: false
---

This sentence belongs only to the article body.

~~~
${"fenced ".repeat(220)}
~~~

    ${"indented ".repeat(220)}

<table><caption>Test <strong>schedule</strong></caption><tr><td>March</td></tr></table>
`;
    await writeFile(fixture, entry("2026-02-30"));
    let schemaError = "";
    try {
      await build();
    } catch (error) {
      const { stdout, stderr } = error as { stdout: string; stderr: string };
      schemaError = stdout + stderr;
    }
    expect(schemaError).toMatch(/publishedAt[\s\S]*Invalid ISO date/);

    await writeFile(fixture, entry("2026-02-28"));
    await build();
    const [routes, rss, sitemap, home, detail] = await Promise.all([
      readdir(join(output, "writing")),
      readFile(join(output, "rss.xml"), "utf8"),
      readFile(join(output, "sitemap-0.xml"), "utf8"),
      readFile(join(output, "index.html"), "utf8"),
      readFile(
        join(output, "writing/published-test-article/index.html"),
        "utf8",
      ),
    ]);
    expect(routes.sort()).toEqual(["index.html", "published-test-article"]);
    expect(rss).toContain("<description>A public test summary.</description>");
    expect(rss).toContain("<pubDate>Sat, 28 Feb 2026 00:00:00 GMT</pubDate>");
    expect(rss).toContain("<dcterms:modified>2026-03-04</dcterms:modified>");
    expect(rss).toContain(
      "<lastBuildDate>Wed, 04 Mar 2026 00:00:00 GMT</lastBuildDate>",
    );
    expect(rss).toContain(
      "https://example.com/writing/published-test-article/",
    );
    expect(rss).not.toContain("only to the article body");
    expect(sitemap).toContain(
      "https://example.com/writing/published-test-article/",
    );
    expect(home).toContain('href="/writing/published-test-article/"');
    expect(detail).not.toContain('<meta name="robots" content="noindex">');
    expect(detail).toContain("1 min read");
    expect(detail).toContain('aria-label="Test schedule"');
    for (const name of await readdir(writing)) {
      const slug = name.slice(0, -3);
      if (name === "published-test-article.md") continue;
      expect(rss).not.toContain(`/writing/${slug}/`);
      expect(sitemap).not.toContain(`/writing/${slug}/`);
      expect(home).not.toContain(`/writing/${slug}/`);
    }
    await expect(readdir(join(output, "dev"))).rejects.toMatchObject({
      code: "ENOENT",
    });
  });
});
