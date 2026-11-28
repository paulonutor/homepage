import { execFile } from "node:child_process";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const article = "/writing/designing-for-the-pause/";
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const run = promisify(execFile);

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test("writing index and long article pass axe", async ({ page }) => {
      await page.goto("/writing/");
      await expect(page.locator(".entries li")).toHaveCount(5);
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
  });
}

for (const width of [320, 375, 768, 1440]) {
  test(`writing hero grid and article measure at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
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
      expect(geometry.width).toBe(Math.floor(geometry.available / 24) * 24);
      expect(geometry.height).toBe(geometry.width / 3);
      expect(geometry.background).toContain(
        `waveform-light-${geometry.width / 8}x${geometry.height / 8}.png`,
      );
      if (width >= 576) {
        expect(geometry.panelWidth % 8).toBe(0);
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

test("code and table scroll independently at 320px and retain keyboard access", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(article);
  const tableRegion = page.getByRole("region", { name: "Playback behavior" });
  await expect(tableRegion.getByRole("table")).toBeVisible();
  for (const scrollbox of [tableRegion, page.locator(".prose pre")]) {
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
  await expect(
    page.locator('section[aria-labelledby="recent-writing"] .entries a'),
  ).toHaveCount(3);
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
  expect(parsed.urls).toContain("https://example.com/writing/");
  expect(
    parsed.urls.some((url) => url?.includes("/dev/") || url?.includes(article)),
  ).toBe(false);
});

test("production validates the writing schema and publishes only public content", async () => {
  const root = await mkdtemp(join(tmpdir(), "homepage-writing-"));
  const project = join(root, "site");
  const output = join(root, "production");
  const writing = join(project, "src/content/writing");
  const fixture = join(writing, "published-test-article.md");
  const astro = resolve("node_modules/astro/bin/astro.mjs");
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" };
  delete (env as NodeJS.ProcessEnv).INCLUDE_DRAFTS;
  const build = () =>
    run(process.execPath, [astro, "build", "--outDir", output], {
      cwd: project,
      env,
    });
  try {
    await mkdir(project);
    await Promise.all([
      cp("src", join(project, "src"), { recursive: true }),
      cp("public", join(project, "public"), { recursive: true }),
      cp("astro.config.mjs", join(project, "astro.config.mjs")),
      cp("package.json", join(project, "package.json")),
      cp("tsconfig.json", join(project, "tsconfig.json")),
      symlink(
        resolve("node_modules"),
        join(project, "node_modules"),
        "junction",
      ),
    ]);

    const entry = (date: string) => `---
title: Published test article
description: A public test summary.
hero: waveform
publishedAt: "${date}"
draft: false
---

This sentence belongs only to the article body.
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
    expect(rss).toContain(
      "https://example.com/writing/published-test-article/",
    );
    expect(rss).not.toContain("only to the article body");
    expect(sitemap).toContain(
      "https://example.com/writing/published-test-article/",
    );
    expect(home).toContain('href="/writing/published-test-article/"');
    expect(detail).not.toContain('<meta name="robots" content="noindex">');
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
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
