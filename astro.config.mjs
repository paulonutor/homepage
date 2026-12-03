import { readFileSync } from "node:fs";
import { satteri } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import { heroMotionConfig } from "./src/lib/hero-motion.mjs";
import { wrapTables } from "./src/lib/markdown-tables.mjs";
import { isNoIndexPage } from "./src/lib/robots.mjs";

const site = new URL(process.env.SITE_URL || "https://example.com");
if (
  !["http:", "https:"].includes(site.protocol) ||
  site.href !== `${site.origin}/`
) {
  throw new Error("SITE_URL must be an HTTP or HTTPS origin without a path.");
}

let outputDirectory;
const publicSitemap = sitemap({
  filter(url) {
    const { pathname } = new URL(url);
    if (pathname.startsWith("/dev/")) return false;
    return !isNoIndexPage(
      readFileSync(new URL(`.${pathname}index.html`, outputDirectory), "utf8"),
    );
  },
});
const writeSitemap = publicSitemap.hooks["astro:build:done"];

export default defineConfig({
  site: site.origin,
  output: "static",
  trailingSlash: "always",
  markdown: {
    processor: satteri({
      features: { rawHtml: true },
      hastPlugins: [wrapTables],
    }),
    shikiConfig: {
      transformers: [
        {
          pre(node) {
            node.properties.role = "region";
            node.properties["aria-label"] = "Code example";
          },
        },
      ],
    },
  },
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
      name: "site-environment",
      hooks: {
        "astro:config:setup": ({ command, injectRoute, updateConfig }) => {
          if (
            command === "build" &&
            process.env.VERCEL_ENV === "production" &&
            site.hostname === "example.com"
          ) {
            throw new Error(
              "Set SITE_URL to the public origin before building for Vercel production.",
            );
          }
          updateConfig({
            vite: {
              define: {
                "import.meta.env.EXTEND_MOTION": JSON.stringify(
                  Boolean(heroMotionConfig(command === "dev")),
                ),
              },
            },
          });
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
