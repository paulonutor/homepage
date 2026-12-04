import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { withBuildFixture } from "./build-fixture";

test("a production Vercel build requires a public origin", async () => {
  await withBuildFixture("vercel-origin", async ({ build }) => {
    await expect(
      build({ VERCEL: "1", VERCEL_ENV: "production" }),
    ).rejects.toMatchObject({
      stderr: expect.stringMatching(
        /Set SITE_URL to it, or turn on "Automatically expose System Environment Variables"/,
      ),
    });
  });
});

// Previews point at the production domain too, so a reachable preview never
// offers itself as a competing canonical.
for (const environment of ["production", "preview"]) {
  test(`a Vercel ${environment} build takes its origin from the production domain`, async () => {
    await withBuildFixture(
      "vercel-system-origin",
      async ({ output, build }) => {
        await build({
          VERCEL: "1",
          VERCEL_ENV: environment,
          VERCEL_PROJECT_PRODUCTION_URL: "example-site.vercel.app",
          VERCEL_URL: "example-site-abc123-team.vercel.app",
          VERCEL_BRANCH_URL: "example-site-git-feature-team.vercel.app",
        });

        const [home, rss, sitemap] = await Promise.all([
          readFile(join(output, "index.html"), "utf8"),
          readFile(join(output, "rss.xml"), "utf8"),
          readFile(join(output, "sitemap-0.xml"), "utf8"),
        ]);
        expect(home).toContain(
          '<link rel="canonical" href="https://example-site.vercel.app/">',
        );
        expect(home).toContain(
          '<meta property="og:url" content="https://example-site.vercel.app/">',
        );
        expect(rss).toContain("<link>https://example-site.vercel.app/</link>");
        expect(sitemap).toContain(
          "<loc>https://example-site.vercel.app/writing/</loc>",
        );
        for (const file of [home, rss, sitemap]) {
          expect(file).not.toMatch(/example\.com|abc123|git-feature/);
        }
      },
    );
  });
}

for (const [target, env] of [
  ["Vercel production", { VERCEL_ENV: "production" }],
  ["production CI", { CI: "true", NODE_ENV: "production" }],
] as const) {
  test(`${target} ignores the draft review flag`, async () => {
    await withBuildFixture("draft-guard", async ({ output, build }) => {
      await build({
        ...env,
        INCLUDE_DRAFTS: "1",
        SITE_URL: "https://homepage.test",
      });

      const [routes, writing, projects, home, rss, sitemap] = await Promise.all(
        [
          readdir(output),
          readdir(join(output, "writing")),
          readdir(join(output, "projects")),
          readFile(join(output, "index.html"), "utf8"),
          readFile(join(output, "rss.xml"), "utf8"),
          readFile(join(output, "sitemap-0.xml"), "utf8"),
        ],
      );
      expect(routes).not.toEqual(expect.arrayContaining(["about"]));
      expect(routes).not.toEqual(expect.arrayContaining(["work"]));
      expect(writing).toEqual(["index.html"]);
      expect(projects).toEqual(["index.html"]);
      expect(home).not.toContain("Designing for the pause");
      expect(home).not.toContain("Record shelf");
      expect(home).toContain(
        '<link rel="canonical" href="https://homepage.test/">',
      );
      expect(rss).toContain("<link>https://homepage.test/</link>");
      expect(rss).toContain("<lastBuildDate>");
      expect(rss).not.toContain("<item>");
      expect(sitemap).toContain("<loc>https://homepage.test/writing/</loc>");
      expect(sitemap).not.toMatch(
        /\/(?:about|work|designing-for-the-pause|record-shelf)\/<\/loc>/,
      );
    });
  });
}
