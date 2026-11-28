import { defineConfig } from "astro/config";

export default defineConfig({
  // Replace this placeholder with the production origin before publishing.
  site: "https://example.com",
  output: "static",
  trailingSlash: "always",
  integrations: [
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
