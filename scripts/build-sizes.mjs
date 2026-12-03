import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

// Raw, gzip and Brotli bytes per built route for HTML, inline and external
// CSS and JS (including dynamic imports) and the fonts the CSS can request.
// Images depend on the viewport and theme, so measure-pages.mjs reports them.
// Run after a build: `node scripts/build-sizes.mjs [dist]`.
const dist = process.argv[2] ?? "dist";
const read = (path) => readFileSync(join(dist, path));
const sizes = (buffer) => ({
  raw: buffer.length,
  gzip: gzipSync(buffer, { level: 9 }).length,
  brotli: brotliCompressSync(buffer, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  }).length,
});
const add = (total, part) => {
  for (const key of ["raw", "gzip", "brotli"]) total[key] += part[key];
  return total;
};
const zero = () => ({ raw: 0, gzip: 0, brotli: 0 });

// Static and dynamic imports inside an emitted module.
function moduleGraph(path, seen = new Set()) {
  if (seen.has(path) || !existsSync(join(dist, path))) return seen;
  seen.add(path);
  const source = read(path).toString();
  for (const [, specifier] of source.matchAll(
    /(?:import\(|from|import)\s*["'`]([^"'`]+\.js)["'`]/g,
  )) {
    moduleGraph(new URL(specifier, `http://x${path}`).pathname, seen);
  }
  return seen;
}

const pages = readdirSync(dist, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".html"))
  .sort();
const rows = [];
for (const file of pages) {
  const html = read(file);
  const text = html.toString();
  const inlineScripts = [
    ...text.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g),
  ].map(([, body]) => body);
  const inlineStyles = [
    ...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g),
  ].map(([, body]) => body);
  const styleAttributes = [...text.matchAll(/\sstyle="([^"]*)"/g)].map(
    ([, body]) => body,
  );
  const stylesheets = [
    ...text.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g),
  ].map(([, href]) => href);
  const modules = new Set();
  for (const [, src] of text.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)) {
    moduleGraph(src, modules);
  }
  for (const body of inlineScripts) {
    for (const [, specifier] of body.matchAll(/import\(["']([^"']+)["']\)/g)) {
      moduleGraph(specifier, modules);
    }
  }
  const css = zero();
  for (const href of stylesheets) add(css, sizes(read(href)));
  const cssInline = sizes(Buffer.from(inlineStyles.join("")));
  const js = zero();
  for (const path of modules) add(js, sizes(read(path)));
  const jsInline = sizes(Buffer.from(inlineScripts.join("")));
  const fonts = new Set(
    stylesheets.flatMap((href) =>
      [
        ...read(href)
          .toString()
          .matchAll(/url\(["']?(\/fonts\/[^"')]+)/g),
      ].map(([, url]) => url),
    ),
  );
  const preloads = [
    ...text.matchAll(/<link[^>]*rel="preload"[^>]*href="([^"]+)"/g),
  ].map(([, href]) => href);
  rows.push({
    page: "/" + file.replace(/index\.html$/, ""),
    html: sizes(html),
    inlineJs: jsInline.raw,
    inlineCss: cssInline.raw,
    styleAttributes: styleAttributes.join("").length,
    css: add(css, zero()),
    js: add(js, zero()),
    modules: [...modules],
    stylesheets,
    fonts: [...fonts].map((url) => ({ url, bytes: read(url).length })),
    preloads,
  });
}

const kib = (bytes) => (bytes / 1024).toFixed(1);
console.log(
  "| Page | HTML raw / gz / br | CSS files raw / gz / br | JS files raw / gz / br | Inline JS / CSS raw |",
);
console.log("| --- | ---: | ---: | ---: | ---: |");
for (const row of rows) {
  const triple = ({ raw, gzip, brotli }) =>
    `${kib(raw)} / ${kib(gzip)} / ${kib(brotli)}`;
  console.log(
    `| ${row.page} | ${triple(row.html)} | ${triple(row.css)} | ${triple(row.js)} | ${kib(row.inlineJs)} / ${kib(row.inlineCss)} |`,
  );
}
if (process.env.JSON) console.error(JSON.stringify(rows, null, 2));
