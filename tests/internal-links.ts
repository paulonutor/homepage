import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { expect, type Page } from "@playwright/test";

function routePath(path: string) {
  return path.replace(/\/index\.html$/, "/");
}

export async function checkInternalLinks(page: Page, output: string) {
  const files = new Set(
    (await readdir(output, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map(
        (entry) => "/" + relative(output, join(entry.parentPath, entry.name)),
      ),
  );
  const markup = await Promise.all(
    [...files]
      .filter((file) => /\.(html|xml)$/.test(file))
      .map(async (file) => ({
        path: routePath(file),
        source: await readFile(join(output, file), "utf8"),
      })),
  );
  const documents = await page.evaluate((markup) => {
    const parser = new DOMParser();
    return markup.map(({ path, source }) => {
      const xml = path.endsWith(".xml");
      const doc = parser.parseFromString(
        source,
        xml ? "application/xml" : "text/html",
      );
      return {
        path,
        canonical: doc
          .querySelector('link[rel="canonical"]')
          ?.getAttribute("href"),
        hrefs: Array.from(
          doc.querySelectorAll(xml ? "link, loc" : "[href]"),
          (node) => node.getAttribute("href") ?? node.textContent!.trim(),
        ),
        ids: Array.from(doc.querySelectorAll("[id]"), (node) => node.id),
      };
    });
  }, markup);

  const byPath = new Map(documents.map((doc) => [doc.path, doc]));
  const home = byPath.get("/")?.canonical;
  if (!home) throw new Error("Home has no canonical URL");
  const { origin } = new URL(home);
  const broken = [];
  for (const { path, hrefs } of documents) {
    for (const href of hrefs) {
      const url = new URL(href, origin + path);
      if (url.origin !== origin) continue;
      const target = routePath(decodeURIComponent(url.pathname));
      const doc = byPath.get(target) ?? byPath.get(target + "/");
      const fragment = decodeURIComponent(url.hash.slice(1));
      if (
        !(doc || files.has(target)) ||
        (fragment && doc && !doc.ids.includes(fragment))
      ) {
        broken.push(`${path} → ${href}`);
      }
    }
  }
  expect(broken).toEqual([]);
}
