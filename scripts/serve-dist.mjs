// Serves a built site the way the Vercel configuration describes it, so the
// security and cache headers can be tested locally:
//
//   node scripts/serve-dist.mjs [--dir dist] [--host 127.0.0.1] [--port 4392]
//
// It applies every matching header rule from vercel.json, redirects
// extensionless paths to a trailing slash (`trailingSlash: true`) and serves
// 404.html for missing files. Each rule's `source` is read as a regular
// expression, which covers the patterns vercel.json uses today. The CSP gains
// a local `report-uri`, and each violation report is printed to stderr with a
// `CSP violation` prefix and listed at GET /__csp-reports.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    dir: { type: "string", default: "dist" },
    host: { type: "string", default: "127.0.0.1" },
    port: { type: "string", default: "4392" },
  },
});
const root = resolve(values.dir);
const config = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
);
const rules = config.headers.map(({ source, headers }) => ({
  pattern: new RegExp(`^${source}$`),
  headers,
}));
const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".xsl": "application/xml",
};
const reports = [];

function headersFor(pathname) {
  const result = {};
  for (const rule of rules) {
    if (!rule.pattern.test(pathname)) continue;
    for (const { key, value } of rule.headers) result[key] = value;
  }
  const csp = result["Content-Security-Policy"];
  if (csp)
    result["Content-Security-Policy"] = `${csp}; report-uri /__csp-reports`;
  return result;
}

function fileFor(pathname) {
  const path = normalize(join(root, decodeURIComponent(pathname)));
  if (!path.startsWith(root)) return undefined;
  const file = pathname.endsWith("/") ? join(path, "index.html") : path;
  return existsSync(file) && statSync(file).isFile() ? file : undefined;
}

const server = createServer((request, response) => {
  const { pathname, search } = new URL(request.url, "http://localhost");
  if (pathname === "/__csp-reports") {
    if (request.method === "POST") {
      let body = "";
      request.on("data", (chunk) => (body += chunk));
      request.on("end", () => {
        reports.push(JSON.stringify(body));
        console.error(`CSP violation: ${body}`);
        response.writeHead(204).end();
      });
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(`[${reports.join(",")}]`);
    return;
  }

  if (config.trailingSlash && !pathname.endsWith("/") && !extname(pathname)) {
    response.writeHead(308, { Location: `${pathname}/${search}` }).end();
    return;
  }

  const file = fileFor(pathname);
  const status = file ? 200 : 404;
  const body = file ?? join(root, "404.html");
  response.writeHead(status, {
    ...headersFor(pathname),
    "Content-Type": types[extname(body)] ?? "application/octet-stream",
  });
  if (request.method === "HEAD") response.end();
  else createReadStream(body).pipe(response);
});

server.listen(Number(values.port), values.host, () => {
  const { port } = server.address();
  console.log(`Serving ${root} at http://${values.host}:${port}/`);
});
