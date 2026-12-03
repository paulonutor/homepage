import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Runs the suite against the built site served with the vercel.json headers
// (CSP, security and cache headers) instead of Astro preview.
const port = process.env.HEADERS_PORT ?? "4392";
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  ...base,
  use: { ...base.use, baseURL },
  webServer: {
    command: `node scripts/serve-dist.mjs --port ${port}`,
    url: baseURL,
    stderr: "pipe",
  },
});
