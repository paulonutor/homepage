import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withBuildFixture } from "./build-fixture";

const detail = "/projects/record-shelf/";
const minimal = "/projects/kite-notebook/";
const titles = [
  "Record shelf",
  "Level meter",
  "Waveform trimmer",
  "Tape labels",
  "Kite notebook",
];
const heroIds = ["record", "meter", "waveform", "cassette", "kite"];
const linkNames = ["Prototype", "Source", "Sample catalogue", "Design notes"];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test("projects index shows sorted cards and passes axe", async ({
      page,
    }) => {
      await page.goto("/projects/");
      const cards = page.locator(".cards > .card");
      const stills = cards.locator(`[data-theme-img="${colorScheme}"]`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Projects",
      );
      await expect(page.locator(".hero-wrap [data-hero-id]")).toHaveAttribute(
        "data-hero-id",
        "record",
      );
      await expect(cards.getByRole("heading", { level: 3 })).toHaveText(titles);
      await expect(cards.locator(".label")).toHaveText([
        "In progress",
        "Concept",
        "In progress",
        "Completed",
        "Concept",
      ]);
      for (const [index, id] of heroIds.entries()) {
        await expect(stills.nth(index)).toHaveAttribute(
          "src",
          new RegExp(`/${id}-${colorScheme}-48x16\\.png`),
        );
      }
      expect(
        (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
      ).toEqual([]);
    });

    test("project detail shows case study metadata and passes axe", async ({
      page,
    }) => {
      await page.goto(detail);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        titles[0],
      );
      const meta = page.locator(".detail-column .meta");
      await expect(meta.locator(":scope > span")).toHaveText([
        "In progress",
        "2026",
        "Design and development",
      ]);
      await expect(
        meta.getByRole("list", { name: "Stack" }).getByRole("listitem"),
      ).toHaveText(["Astro", "TypeScript", "CSS", "Markdown", "Playwright"]);
      await expect(
        meta.getByRole("list", { name: "Project links" }).getByRole("link"),
      ).toHaveText(linkNames);
      await expect(
        page.getByRole("article").locator("figure, table, pre"),
      ).toHaveCount(3);
      const figure = page.getByRole("img", { name: /waveform ribbons/ });
      await expect(figure).toHaveCount(1);
      await expect(figure).toHaveAttribute("data-theme-img", colorScheme);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex",
      );
      expect(
        (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
      ).toEqual([]);
    });
  });
}

for (const [width, columns] of [
  [320, 1],
  [375, 1],
  [768, 2],
  [1024, 3],
  [1440, 3],
]) {
  test(`project grid and detail hero reflow at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const overflow = () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );

    await page.goto("/projects/");
    const cards = page.locator(".cards > .card");
    await expect(cards).toHaveCount(titles.length);
    const boxes = await cards.evaluateAll((items) =>
      items.map((item) => {
        const { width, top } = item.getBoundingClientRect();
        return { width, top };
      }),
    );
    expect(boxes.filter((box) => box.top === boxes[0].top)).toHaveLength(
      columns,
    );
    for (const box of boxes) expect(box.width).toBeCloseTo(boxes[0].width, 1);
    expect(await overflow()).toBe(0);

    await page.goto(detail);
    await page.evaluate(() => document.fonts.ready);
    const geometry = await page.locator(".hero-wrap").evaluate((hero) => {
      const box = hero.querySelector(".dots-box")!.getBoundingClientRect();
      const panel = hero.querySelector(".hero__title")!.getBoundingClientRect();
      return {
        available: hero.getBoundingClientRect().width,
        width: box.width,
        height: box.height,
        panelWidth: panel.width,
        panelLeft: panel.left - box.left,
        panelBottom: box.bottom - panel.bottom,
        titleBelow: panel.top > box.bottom,
      };
    });
    expect(geometry.width).toBe(Math.floor(geometry.available / 12) * 12);
    expect(geometry.height).toBe(geometry.width / 3);
    await expect(
      page.locator('.hero-wrap [data-theme-img="shared"]'),
    ).toHaveCSS("background-image", /record-dark-120x40\.png/);
    if (width >= 576) {
      expect(geometry.panelWidth % 4).toBe(0);
      expect(geometry.panelLeft).toBe(16);
      expect(geometry.panelBottom).toBe(16);
    } else {
      expect(geometry.titleBelow).toBe(true);
    }
    expect(await overflow()).toBe(0);
  });
}

test("one keyboard stop per card, then project links in order", async ({
  page,
}) => {
  await page.goto("/projects/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  for (const name of titles) {
    await page.keyboard.press("Tab");
    const card = page.getByRole("link", { name, exact: true });
    await expect(card).toBeFocused();
    const outline = await card.evaluate((link) => {
      const style = getComputedStyle(link, "::after");
      return [style.outlineStyle, style.outlineWidth];
    });
    expect(outline).toEqual(["solid", "3px"]);
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(minimal);
  await expect(page.locator(".detail-column .meta")).toHaveText("Concept");
  await expect(page.getByRole("article")).toContainText("blank page");

  await page.goto("/projects/");
  await page
    .locator(".card")
    .first()
    .click({ position: { x: 10, y: 10 } });
  await expect(page).toHaveURL(detail);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  for (const name of linkNames) {
    await page.keyboard.press("Tab");
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toBeFocused();
    await expect(link).toHaveAttribute(
      "href",
      /^https:\/\/example\.org\/record-shelf\//,
    );
  }
});

for (const [path, width] of [
  ["/projects/level-meter/", 375],
  [detail, 1440],
] as const) {
  test(`${path} keeps its measure and metadata rows when fonts swap at ${width}px`, async ({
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
    const layout = () =>
      page.locator(".detail-column").evaluate((column) => ({
        measure: column.getBoundingClientRect().width,
        meta: column.querySelector(".meta")!.getBoundingClientRect().height,
        prose: column.querySelector(".prose")!.getBoundingClientRect().top,
      }));
    try {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const fallback = await layout();
      loadFonts();
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(
          () =>
            [...document.fonts].filter(({ status }) => status === "loaded")
              .length,
        ),
      ).toBeGreaterThan(1);
      expect(await layout()).toEqual(fallback);
    } finally {
      loadFonts();
    }
  });
}

test("review Home shows the first three projects and the sitemap omits draft details", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page
      .locator('section[aria-labelledby="projects"] .card')
      .getByRole("heading"),
  ).toHaveText(titles.slice(0, 3));
  const response = await request.get("/sitemap-0.xml");
  expect(response.ok()).toBe(true);
  const sitemap = await response.text();
  expect(sitemap).toContain("<loc>https://example.com/projects/</loc>");
  expect(sitemap).not.toMatch(/\/projects\/[^/]+\/<\/loc>/);
});

test("normal production build sorts published projects and excludes drafts", async () => {
  await withBuildFixture("projects", async ({ project, output, build }) => {
    const projects = join(project, "src/content/projects");
    const entries = [
      ["alpha", 60, false],
      ["beta", 50, false],
      ["gamma", 50, false],
      ["last", 70, false],
      ["implicit-draft", 0, undefined],
    ] as const;
    await Promise.all(
      entries.map(([id, order, draft]) =>
        writeFile(
          join(projects, `${id}.md`),
          `---
title: Project ${id}
description: A production build fixture.
status: concept
order: ${order}
${draft === undefined ? "" : `draft: ${draft}\n`}---

A fixture for project publishing.
`,
        ),
      ),
    );
    await build();
    const [routes, index, home, sitemap, publishedDetail] = await Promise.all([
      readdir(join(output, "projects")),
      readFile(join(output, "projects/index.html"), "utf8"),
      readFile(join(output, "index.html"), "utf8"),
      readFile(join(output, "sitemap-0.xml"), "utf8"),
      readFile(join(output, "projects/beta/index.html"), "utf8"),
    ]);
    const published = ["beta", "gamma", "alpha", "last"];
    const projectLinks = (html: string) =>
      Array.from(
        html.matchAll(/href="\/projects\/([^/"]+)\/"/g),
        ([, slug]) => slug,
      );
    expect(routes.sort()).toEqual([
      "alpha",
      "beta",
      "gamma",
      "index.html",
      "last",
    ]);
    expect(projectLinks(index)).toEqual(published);
    expect(projectLinks(home)).toEqual(published.slice(0, 3));
    const sitemapProjects = Array.from(
      sitemap.matchAll(
        /<loc>https:\/\/example\.com\/projects\/([^/]+)\/<\/loc>/g,
      ),
      ([, slug]) => slug,
    );
    expect(sitemapProjects.sort()).toEqual([...published].sort());
    expect(publishedDetail).not.toContain(
      '<meta name="robots" content="noindex">',
    );
    expect(publishedDetail).toContain('data-hero-id="record"');
  });
});
