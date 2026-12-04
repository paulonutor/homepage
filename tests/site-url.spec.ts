import { expect, test } from "@playwright/test";
import {
  assertPublicSite,
  placeholderOrigin,
  resolveSiteUrl,
} from "../src/lib/site-url.mjs";

const production = "example-site.vercel.app";
const vercel = (VERCEL_ENV: string) => ({
  VERCEL: "1",
  VERCEL_ENV,
  VERCEL_PROJECT_PRODUCTION_URL: production,
  VERCEL_URL: "example-site-abc123-team.vercel.app",
  VERCEL_BRANCH_URL: "example-site-git-feature-team.vercel.app",
});

test("an explicit SITE_URL wins over the Vercel variables", () => {
  expect(
    resolveSiteUrl({
      ...vercel("production"),
      SITE_URL: "https://homepage.test",
    }).href,
  ).toBe("https://homepage.test/");
});

test("Vercel production uses the project's production domain", () => {
  const site = resolveSiteUrl(vercel("production"));
  expect(site.href).toBe(`https://${production}/`);
  expect(() => assertPublicSite(site, vercel("production"))).not.toThrow();
});

for (const environment of ["preview", "development"]) {
  test(`Vercel ${environment} builds also point at the production domain`, () => {
    expect(resolveSiteUrl(vercel(environment)).href).toBe(
      `https://${production}/`,
    );
  });
}

test("a Vercel preview without system variables keeps the placeholder", () => {
  const env = { VERCEL: "1", VERCEL_ENV: "preview" };
  const site = resolveSiteUrl(env);
  expect(site.href).toBe(`${placeholderOrigin}/`);
  expect(() => assertPublicSite(site, env)).not.toThrow();
});

test("outside Vercel the placeholder stays the default", () => {
  expect(resolveSiteUrl({}).href).toBe(`${placeholderOrigin}/`);
  expect(resolveSiteUrl({ CI: "true", NODE_ENV: "production" }).href).toBe(
    `${placeholderOrigin}/`,
  );
  // The system variable alone does not count without VERCEL=1.
  expect(
    resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: production }).href,
  ).toBe(`${placeholderOrigin}/`);
});

for (const value of [
  "homepage.test",
  "ftp://homepage.test",
  "https://homepage.test/blog/",
  "https://homepage.test/?ref=1",
]) {
  test(`SITE_URL rejects ${value}`, () => {
    expect(() => resolveSiteUrl({ SITE_URL: value })).toThrow(
      "SITE_URL must be an HTTP or HTTPS origin without a path.",
    );
  });
}

for (const value of [
  `https://${production}`,
  `${production}/`,
  `${production}/blog`,
  `${production}?ref=1`,
  `user@${production}`,
  "not a host",
]) {
  test(`VERCEL_PROJECT_PRODUCTION_URL rejects ${value}`, () => {
    expect(() =>
      resolveSiteUrl({
        ...vercel("production"),
        VERCEL_PROJECT_PRODUCTION_URL: value,
      }),
    ).toThrow("VERCEL_PROJECT_PRODUCTION_URL must be a host name");
  });
}

for (const [label, env] of [
  ["without any origin", { VERCEL: "1", VERCEL_ENV: "production" }],
  [
    "with the placeholder as SITE_URL",
    { VERCEL_ENV: "production", SITE_URL: placeholderOrigin },
  ],
] as const) {
  test(`Vercel production fails ${label}`, () => {
    const site = resolveSiteUrl(env);
    expect(() => assertPublicSite(site, env)).toThrow(
      /Set SITE_URL to it, or turn on "Automatically expose System Environment Variables"/,
    );
  });
}
