import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// Applies the vercel.json header rules to every response from Astro preview,
// so the hosted Content-Security-Policy is exercised in the normal suite.
const config = JSON.parse(readFileSync("vercel.json", "utf8")) as {
  headers: {
    source: string;
    headers: { key: string; value: string }[];
  }[];
};

function vercelHeaders(pathname: string) {
  const headers: Record<string, string> = {};
  for (const rule of config.headers) {
    if (!new RegExp(`^${rule.source}$`).test(pathname)) continue;
    for (const { key, value } of rule.headers) headers[key] = value;
  }
  return headers;
}

async function withVercelHeaders(page: Page) {
  await page.addInitScript(() => {
    const violations: string[] = [];
    const fillStates: string[] = [];
    Object.assign(window, { cspViolations: violations, fillStates });
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
    new MutationObserver(() => {
      fillStates.push(document.documentElement.dataset.extendFill ?? "");
    }).observe(document, {
      subtree: true,
      attributeFilter: ["data-extend-fill"],
    });
  });
  await page.route("**/*", async (route) => {
    const response = await route.fetch();
    const { pathname } = new URL(route.request().url());
    await route.fulfill({
      response,
      headers: { ...response.headers(), ...vercelHeaders(pathname) },
    });
  });
}

const violations = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { cspViolations: string[] }).cspViolations,
  );

// The inline head gate marks the fill pending, the motion module runs it and
// clears the attribute when it ends.
async function expectFillCompleted(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { fillStates: string[] }).fillStates,
      ),
    )
    .toEqual(expect.arrayContaining(["pending", "running", ""]));
}

test("vercel.json sets the security headers and cache rules", () => {
  const html = vercelHeaders("/writing/");
  expect(html["Content-Security-Policy"]).toMatch(/script-src 'self' 'sha256-/);
  expect(html["Content-Security-Policy"]).not.toMatch(
    /script-src[^;]*'unsafe-inline'/,
  );
  expect(html["X-Content-Type-Options"]).toBe("nosniff");
  expect(html["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  expect(html["Permissions-Policy"]).toContain("camera=()");
  expect(html["Cache-Control"]).toBe("public, max-age=0, must-revalidate");
  expect(vercelHeaders("/_astro/page.abc123.js")["Cache-Control"]).toBe(
    "public, max-age=31536000, immutable",
  );
  expect(vercelHeaders("/fonts/inter-latin.woff2")["Cache-Control"]).toMatch(
    /^public, max-age=\d+$/,
  );
});

for (const path of [
  "/",
  "/writing/",
  "/writing/designing-for-the-pause/",
  "/projects/",
  "/projects/record-shelf/",
  "/about/",
  "/work/",
  "/missing-page/",
]) {
  test(`${path} runs under the hosted CSP without violations`, async ({
    page,
  }) => {
    await withVercelHeaders(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto(path);
    expect(response?.headers()["content-security-policy"]).toContain(
      "script-src",
    );
    // The inline theme script reveals the toggle.
    await expect(page.locator("[data-theme-toggle]")).toBeVisible();
    if (path !== "/missing-page/") {
      // The inline title fit snaps the panel width at this size.
      await expect(page.locator(".hero__title")).toHaveAttribute(
        "style",
        /width: \d/,
      );
      await expectFillCompleted(page);
    }
    if (path === "/") {
      // The inline meter module draws Home's live canvas.
      await expect(
        page.locator(".dots-box > canvas:not(.extend-frame)"),
      ).toBeAttached();
    }
    expect(await violations(page)).toEqual([]);
  });
}

test("hero-to-hero navigation runs under the hosted CSP", async ({ page }) => {
  await withVercelHeaders(page);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", {
      name: "Writing",
    })
    .click();
  await expect(page).toHaveURL(/\/writing\/$/);
  await expect(page.locator(".hero__title")).toHaveText("Writing");
  expect(await violations(page)).toEqual([]);
});
