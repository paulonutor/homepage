import { readFileSync } from "node:fs";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

let outputDirectory;
const publicSitemap = sitemap({
  filter(url) {
    const { pathname } = new URL(url);
    if (pathname.startsWith("/dev/")) return false;
    if (!/^\/(?:(?:writing|projects)\/[^/]+|about|work)\/$/.test(pathname)) {
      return true;
    }

    // Detail and singleton drafts are marked noindex in review builds.
    const html = readFileSync(
      new URL(`.${pathname}index.html`, outputDirectory),
      "utf8",
    );
    return !html.includes('<meta name="robots" content="noindex">');
  },
});
const writeSitemap = publicSitemap.hooks["astro:build:done"];

export default defineConfig({
  // Replace this placeholder with the production origin before publishing.
  site: "https://example.com",
  output: "static",
  trailingSlash: "always",
  integrations: [
    {
      ...publicSitemap,
      hooks: {
        ...publicSitemap.hooks,
        "astro:build:done": (result) => {
          outputDirectory = result.dir;
          return writeSitemap(result);
        },
      },
    },
    {
      name: "hero-comparison",
      hooks: {
        "astro:config:setup": ({ command, injectRoute }) => {
          if (command === "dev") {
            injectRoute({
              pattern: "/dev/hero-compare",
              prerender: false,
              entrypoint: new URL(
                "./src/dev/hero-compare.astro",
                import.meta.url,
              ),
            });
          }
        },
      },
    },
  ],
});
