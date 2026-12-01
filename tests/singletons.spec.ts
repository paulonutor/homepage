import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { withBuildFixture } from "./build-fixture";
import { checkInternalLinks } from "./internal-links";

const routes = [
  { id: "about", path: "/about/", title: "About", hero: "c6-cool-sage" },
  { id: "work", path: "/work/", title: "Work with me", hero: "cassette" },
];
const axeTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const { path, title, hero } of routes) {
      test(`${path} renders its draft content, snaps the hero and passes axe`, async ({
        page,
      }) => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
        await expect(
          page.locator('meta[name="description"]'),
        ).not.toHaveAttribute("content", "");
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
          "href",
          `https://example.com${path}`,
        );
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
          "content",
          "noindex",
        );
        const main = page.getByRole("main");
        if (path === "/about/") {
          for (const name of [
            "What I do",
            "Career timeline",
            "Languages",
            "Now",
            "Elsewhere",
          ]) {
            await expect(main.getByRole("heading", { name })).toBeVisible();
          }
          await expect(main.getByText("German (native)")).toBeVisible();
          await expect(main.getByText("English (advanced)")).toBeVisible();
          const timeline = main.getByRole("region", {
            name: "Career timeline",
          });
          const entries = timeline.getByRole("listitem");
          await expect(entries).toHaveCount(7);
          await expect(entries.first()).toContainText("Emma Sleep GmbH");
          await expect(entries.first()).toContainText("Sep 2023 to present");
          await expect(entries.first().locator("time")).toHaveAttribute(
            "datetime",
            "2023-09",
          );
          await expect(entries.last()).toContainText("vocational training");
          await expect(main.getByRole("link", { name: /CV/ })).toHaveCount(0);
        } else {
          for (const name of [
            "Proposed freelance services",
            "How I work",
            "A good fit",
            "A poor fit",
            "Selected projects",
            "A first conversation",
          ]) {
            await expect(main.getByRole("heading", { name })).toBeVisible();
          }
          await expect(main.locator(".service")).toHaveCount(6);
          await expect(main.locator(".card")).toHaveCount(0);
          await expect(main.getByText("TBD.", { exact: false })).toBeVisible();
          await expect(
            main.getByText(
              "TODO: Add a contact link once the contact method is decided.",
            ),
          ).toBeVisible();
          await expect(main.locator('a[href^="mailto:"]')).toHaveCount(0);
        }

        for (const width of [320, 375, 575, 576, 768, 1024, 1440]) {
          const about = path === "/about/";
          const compact = width < 576;
          const cell = about ? (compact ? 4 : 5) : 8;
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate(() => document.fonts.ready);
          const grid = page.locator(".hero-wrap");
          const geometry = await grid.evaluate((wrap) => {
            const box = wrap
              .querySelector(".dots-box")!
              .getBoundingClientRect();
            const title = wrap
              .querySelector(".hero__title")!
              .getBoundingClientRect();
            return {
              available: wrap.getBoundingClientRect().width,
              width: box.width,
              height: box.height,
              panelWidth: title.width,
              panelHeight: title.height,
              top: title.top - box.top,
              right: box.right - title.right,
              left: title.left - box.left,
              bottom: box.bottom - title.bottom,
              titleBelow: title.top > box.bottom,
              overflow:
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            };
          });
          expect(geometry.width).toBe(
            Math.floor(geometry.available / (3 * cell)) * 3 * cell,
          );
          expect(geometry.height).toBe(geometry.width / 3);
          expect(geometry.overflow).toBe(0);
          const still = grid.locator(
            `[data-theme-img="${about ? "shared" : colorScheme}"]`,
          );
          const prefix = about
            ? `${hero}-shared-${compact ? "mobile" : "wide"}`
            : `${hero}-${colorScheme}`;
          await expect(still).toHaveCSS("mask-size", `${cell}px ${cell}px`);
          await expect(still).toHaveCSS(
            "background-image",
            new RegExp(
              `${prefix}-${geometry.width / cell}x${geometry.height / cell}\\.png`,
            ),
          );
          if (about && width === 375) expect(geometry.width).toBe(324);
          if (about && width === 1440) expect(geometry.width).toBe(960);
          if (compact) {
            expect(geometry.titleBelow).toBe(true);
          } else {
            expect(geometry.panelWidth % cell).toBe(0);
            expect(geometry.panelHeight % cell).toBe(0);
            expect(geometry.left).toBe(about ? 15 : 16);
            expect(geometry.bottom).toBe(about ? 15 : 16);
            expect(geometry.top).toBeGreaterThanOrEqual(2 * cell);
            expect(geometry.right).toBeGreaterThanOrEqual(2 * cell);
          }
          const columns = await main
            .locator(".cols-2")
            .first()
            .evaluate(
              (grid) =>
                getComputedStyle(grid).gridTemplateColumns.split(" ").length,
            );
          expect(columns).toBe(width >= 768 ? 2 : 1);
        }

        expect(
          (await new AxeBuilder({ page }).withTags(axeTags).analyze())
            .violations,
        ).toEqual([]);
      });
    }
  });
}

test("About links follow reading order and footer Contact reaches Work", async ({
  page,
}) => {
  await page.goto("/about/");
  const main = page.getByRole("main");
  const footer = page.getByRole("contentinfo");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(main).toBeFocused();
  for (const link of [
    main.getByRole("link", { name: "Writing" }),
    main.getByRole("link", { name: "RSS" }),
    footer.getByRole("link", { name: "RSS" }),
    footer.getByRole("link", { name: "Contact" }),
  ]) {
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/work/#contact");
  await expect(
    page.getByRole("heading", { name: "Get in touch" }),
  ).toBeInViewport();
});

test("review output has no broken internal links and keeps singleton drafts out of the sitemap", async ({
  page,
  request,
}) => {
  await checkInternalLinks(page, "dist");
  const sitemap = await request.get("/sitemap-0.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).not.toMatch(/\/(about|work)\/<\/loc>/);
  expect((await request.get("/cv/")).status()).toBe(404);
});

test("normal production omits draft singleton routes and inbound links", async ({
  page,
}) => {
  await withBuildFixture("singleton-drafts", async ({ output, build }) => {
    await build();
    const paths = await readdir(output);
    expect(paths).not.toContain("about");
    expect(paths).not.toContain("work");
    expect(paths).not.toContain("cv");
    await checkInternalLinks(page, output);
    const home = await readFile(join(output, "index.html"), "utf8");
    expect(home).not.toContain('aria-labelledby="about"');
    const sitemap = await readFile(join(output, "sitemap-0.xml"), "utf8");
    expect(sitemap).not.toMatch(/\/(about|work)\/<\/loc>/);
  });
});

test("published singletons render cleanly with optional fields omitted", async ({
  page,
}) => {
  await withBuildFixture(
    "singleton-minimal",
    async ({ project, output, build }) => {
      await Promise.all(
        routes.map(({ id, title }) =>
          writeFile(
            join(project, `src/content/${id}/${id}.md`),
            `---\ntitle: ${title}\ndescription: Minimal published page.\ndraft: false\n---\n`,
          ),
        ),
      );
      await build();
      for (const { path, hero } of routes) {
        const html = await readFile(join(output, path, "index.html"), "utf8");
        await page.setContent(html);
        await expect(
          page.getByRole("main").getByRole("heading", { level: 2 }),
        ).toHaveText(path === "/about/" ? [] : ["Get in touch"]);
        await expect(page.locator(".hero-wrap [data-hero-id]")).toHaveAttribute(
          "data-hero-id",
          hero,
        );
        await expect(
          page.locator('.lead, [name="robots"], a[href^="mailto:"]'),
        ).toHaveCount(0);
      }
      await expect(
        page.getByText("Contact details will be added here."),
      ).toBeVisible();
      await checkInternalLinks(page, output);
      const sitemap = await readFile(join(output, "sitemap-0.xml"), "utf8");
      for (const { path } of routes)
        expect(sitemap).toContain(`<loc>https://example.com${path}</loc>`);
    },
  );
});

test("public Work cards follow the authored order and skip duplicates and drafts", async ({
  page,
}) => {
  await withBuildFixture(
    "work-selection",
    async ({ project, output, build }) => {
      const content = join(project, "src/content");
      const work = join(content, "work/work.md");
      await Promise.all([
        writeFile(
          work,
          (await readFile(work, "utf8"))
            .replace("draft: true", "draft: false")
            .replace(
              "selectedProjects: [record-shelf, waveform-trimmer]",
              "selectedProjects: [kite-notebook, record-shelf, level-meter, kite-notebook]\ncontact:\n  label: Project enquiry form\n  url: https://example.org/contact/",
            ),
        ),
        ...["level-meter", "kite-notebook"].map(async (slug) => {
          const file = join(content, `projects/${slug}.md`);
          await writeFile(
            file,
            (await readFile(file, "utf8")).replace(
              "draft: true",
              "draft: false",
            ),
          );
        }),
      ]);
      await build();
      await page.route("https://fixture.test/**", async (route) => {
        const path = new URL(route.request().url()).pathname;
        await route.fulfill({
          path: join(output, path, path.endsWith("/") ? "index.html" : ""),
        });
      });
      await page.goto("https://fixture.test/work/");
      const main = page.getByRole("main");
      const cards = main
        .getByRole("region", { name: "Selected projects" })
        .getByRole("link");
      await expect(cards).toHaveText(["Kite notebook", "Level meter"]);
      await expect(cards.first()).toHaveAttribute(
        "href",
        "/projects/kite-notebook/",
      );
      await expect(cards.last()).toHaveAttribute(
        "href",
        "/projects/level-meter/",
      );
      await expect(
        main.getByRole("link", { name: "Project enquiry form" }),
      ).toHaveAttribute("href", "https://example.org/contact/");
      await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
      await expect(
        page.getByRole("navigation").getByRole("link", { name: "About" }),
      ).toHaveCount(0);
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("link", { name: "Skip to content" }),
      ).toBeFocused();
      await page.keyboard.press("Enter");
      for (const link of [
        ...(await cards.all()),
        main.getByRole("link", { name: "Project enquiry form" }),
      ]) {
        await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
      }
      await checkInternalLinks(page, output);
    },
  );
});

test("About keeps the same decorative still when toggling the theme", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/about/");
  const portrait = page.locator(".hero-wrap .dot-picture");
  await expect(portrait).toHaveAttribute("aria-hidden", "true");
  const still = portrait.locator(".dot-picture__still");
  await expect(still).toHaveCount(1);
  await expect(still).toBeVisible();
  const background = await still.evaluate(
    (layer) => getComputedStyle(layer).backgroundImage,
  );
  expect(background).toContain("c6-cool-sage-shared-wide-");
  await page.getByRole("button", { name: "Switch to dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(still).toBeVisible();
  await expect(still).toHaveCSS("background-image", background);
  await expect(page.locator("[data-hero-playback]")).toHaveCount(0);
});

test.describe("About without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  for (const { width, cell, grid, crop } of [
    { width: 375, cell: 4, grid: "81x27", crop: "mobile" },
    { width: 1440, cell: 5, grid: "192x64", crop: "wide" },
  ]) {
    test(`loads the ${grid} still at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const asset = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
          `/hero/c6-cool-sage-shared-${crop}-${grid}.png`,
      );
      await page.goto("/about/");
      expect((await asset).ok()).toBe(true);
      await expect(
        page.getByRole("heading", { name: "About", exact: true }),
      ).toBeVisible();
      const still = page.locator('.dots-box [data-theme-img="shared"]');
      await expect(still).toBeVisible();
      await expect(still).toHaveCSS("mask-size", `${cell}px ${cell}px`);
      await expect(page.locator("[data-hero-playback]")).toHaveCount(0);
    });
  }
});
