import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  { path: "/", current: "Home" },
  { path: "/writing/", current: "Writing" },
  { path: "/projects/", current: "Projects" },
  { path: "/about/", current: "About" },
  { path: "/work/", current: "Work" },
  { path: "/missing-page/", current: undefined },
];

const backgrounds = { light: "rgb(245, 245, 242)", dark: "rgb(18, 18, 17)" };

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const { path, current } of routes) {
      test(`${path} landmarks, navigation and axe`, async ({ page }) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(current ? 200 : 404);
        await expect(page.getByRole("main")).toBeVisible();
        const nav = page.getByRole("navigation", { name: "Main" });
        await expect(nav.getByRole("link")).toHaveCount(5);
        if (current) {
          await expect(nav.locator('[aria-current="page"]')).toHaveText(
            current,
          );
        } else {
          await expect(nav.locator("[aria-current]")).toHaveCount(0);
          await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            "Page not found",
          );
        }
        await expect(page.locator("body")).toHaveCSS(
          "background-color",
          backgrounds[colorScheme],
        );
        await expect(
          page.getByRole("button", { name: /^Switch to (light|dark)$/ }),
        ).toHaveText(
          colorScheme === "dark" ? "Switch to light" : "Switch to dark",
        );
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(violations).toEqual([]);
      });
    }

    for (const width of [375, 1440]) {
      test(`keyboard navigation at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/");
        await page.keyboard.press("Tab");
        const skipLink = page.getByRole("link", { name: "Skip to content" });
        await expect(skipLink).toBeFocused();
        await expect(skipLink).toBeInViewport({ ratio: 1 });
        await expect(skipLink).toHaveCSS("outline-style", "solid");

        await page.keyboard.press("Tab");
        await expect(
          page.getByRole("banner").getByRole("link", { name: "Paul" }),
        ).toBeFocused();
        await page.keyboard.press("Tab");
        const theme = page.getByRole("button", {
          name: /^Switch to (light|dark)$/,
        });
        await expect(theme).toBeFocused();
        await expect(theme).toHaveCSS("outline-width", "3px");

        await page.keyboard.press("Tab");
        const home = page
          .getByRole("navigation")
          .getByRole("link", { name: "Home" });
        await expect(home).toBeFocused();
        await expect(home).toHaveCSS("outline-width", "3px");

        await skipLink.focus();
        await page.keyboard.press("Enter");
        await expect(page.getByRole("main")).toBeFocused();
      });
    }

    for (const width of [320, 375]) {
      test(`routes reflow at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        for (const { path } of routes) {
          await page.goto(path);
          await page.evaluate(() => document.fonts.ready);
          const overflow = await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          );
          expect(overflow, path).toBe(0);
        }
        for (const control of await page
          .locator(".site-header :is(a, button), .site-footer a[href]")
          .all()) {
          const box = await control.boundingBox();
          expect(box?.width).toBeGreaterThanOrEqual(44);
          expect(box?.height).toBeGreaterThanOrEqual(44);
        }
      });
    }
  });
}

test("theme follows live OS changes until the override and persists between pages", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const root = page.locator("html");
  const button = page.getByRole("button", { name: /^Switch to (light|dark)$/ });
  const body = page.locator("body");
  await expect(root).not.toHaveAttribute("data-theme");
  await expect(body).toHaveCSS("background-color", backgrounds.light);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(button).toHaveText("Switch to light");
  await expect(body).toHaveCSS("background-color", backgrounds.dark);
  await expect(root).not.toHaveAttribute("data-theme");

  await button.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(root).toHaveCSS("color-scheme", "light only");
  await expect(body).toHaveCSS("background-color", backgrounds.light);
  await expect(
    page.locator('meta[name="theme-color"][media="all"]'),
  ).toHaveAttribute("content", "#F5F5F2");
  await page.reload();
  await expect(button).toHaveText("Switch to dark");
  await expect(root).toHaveAttribute("data-theme", "light");

  await page.emulateMedia({ colorScheme: "light" });
  await button.click();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Writing" })
    .click();
  await expect(page).toHaveURL("/writing/");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(body).toHaveCSS("background-color", backgrounds.dark);
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute(
    "content",
    "dark",
  );
  await expect(
    page.locator('meta[name="theme-color"][media="all"]'),
  ).toHaveAttribute("content", "#121211");
});

test("the toggle still switches the current page with storage blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage blocked", "SecurityError");
      },
    });
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const button = page.getByRole("button", { name: /^Switch to (light|dark)$/ });
  await button.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(button).toHaveText("Switch to light");
});

test("the hero picture selectors follow the OS and explicit choices", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const light = page.locator('.dots-box [data-theme-img="light"]');
  const dark = page.locator('.dots-box [data-theme-img="dark"]');
  await expect(light).toHaveCSS("display", "none");
  await expect(dark).toHaveCSS("display", "block");

  const button = page.getByRole("button", { name: /^Switch to (light|dark)$/ });
  await button.click();
  await expect(light).toHaveCSS("display", "block");
  await expect(dark).toHaveCSS("display", "none");

  await page.emulateMedia({ colorScheme: "light" });
  await button.click();
  await expect(light).toHaveCSS("display", "none");
  await expect(dark).toHaveCSS("display", "block");
});

test.describe("with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false, colorScheme: "dark" });

  test("the OS palette and navigation still work", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      backgrounds.dark,
    );
    await expect(page.locator("[data-theme-toggle]")).toBeHidden();
    const still = page.locator('.dots-box [data-theme-img="dark"]');
    await expect(still).toBeVisible();
    await expect(still).toHaveCSS(
      "background-image",
      /meter-dark-\d+x\d+\.png/,
    );
    await expect(
      page.locator('.dots-box [data-theme-img="light"]'),
    ).toBeHidden();
    await expect(page.locator(".dots-box canvas")).toHaveCount(0);
    await page
      .getByRole("navigation")
      .getByRole("link", { name: "Projects" })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Projects",
    );
  });
});
