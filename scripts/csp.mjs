// Keeps the script hashes in vercel.json's Content-Security-Policy in step
// with the inline scripts Astro emits.
//
//   node scripts/csp.mjs check [dir...]  Fail if a built inline script in the
//                                        given output folders (default: dist)
//                                        is missing from the policy.
//   node scripts/csp.mjs update          Build the production and draft review
//                                        variants into temporary folders and
//                                        write their hashes into vercel.json.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { format } from "prettier";

const configPath = new URL("../vercel.json", import.meta.url);

function htmlFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
    .map((entry) => join(entry.parentPath, entry.name));
}

/** Returns each distinct inline script hash with one page that uses it. */
function inlineScriptHashes(dirs) {
  const hashes = new Map();
  for (const dir of dirs) {
    for (const file of htmlFiles(dir)) {
      const html = readFileSync(file, "utf8");
      for (const [, attributes, body] of html.matchAll(
        /<script\b([^>]*)>([\s\S]*?)<\/script>/g,
      )) {
        if (/\bsrc\s*=/.test(attributes) || !body) continue;
        const hash = `'sha256-${createHash("sha256").update(body).digest("base64")}'`;
        if (!hashes.has(hash)) hashes.set(hash, file);
      }
    }
  }
  return hashes;
}

function readPolicy() {
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  const header = config.headers
    .flatMap((rule) => rule.headers)
    .find(({ key }) => key === "Content-Security-Policy");
  if (!header) throw new Error("vercel.json has no Content-Security-Policy.");
  return { config, header };
}

function scriptSources(policy) {
  const directive = policy
    .split(";")
    .map((part) => part.trim().split(/\s+/))
    .find(([name]) => name === "script-src");
  if (!directive) throw new Error("The policy has no script-src directive.");
  return directive.slice(1);
}

function check(dirs) {
  const { header } = readPolicy();
  const allowed = new Set(scriptSources(header.value));
  const found = inlineScriptHashes(dirs);
  const missing = [...found].filter(([hash]) => !allowed.has(hash));
  for (const [hash, file] of missing) {
    console.error(`Missing from script-src: ${hash} (first seen in ${file})`);
  }
  if (missing.length) {
    console.error("Run `npm run csp:update` and commit vercel.json.");
    process.exit(1);
  }
  console.log(
    `${found.size} inline script hash(es) in ${dirs.join(", ")} are allowed.`,
  );
}

async function update() {
  const root = mkdtempSync(join(tmpdir(), "homepage-csp-"));
  const astro = new URL("../node_modules/astro/bin/astro.mjs", import.meta.url)
    .pathname;
  const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" };
  delete env.VERCEL_ENV;
  delete env.CI;
  const variants = [
    ["production", { NODE_ENV: "production", INCLUDE_DRAFTS: "" }],
    ["review", { NODE_ENV: "test", INCLUDE_DRAFTS: "1" }],
  ];
  try {
    const dirs = variants.map(([name, overrides]) => {
      const outDir = join(root, name);
      execFileSync(process.execPath, [astro, "build", "--outDir", outDir], {
        env: { ...env, ...overrides },
        stdio: ["ignore", "ignore", "inherit"],
      });
      return outDir;
    });
    const hashes = [...inlineScriptHashes(dirs).keys()].sort();
    const { config, header } = readPolicy();
    header.value = header.value
      .split(";")
      .map((part) => {
        const [name, ...sources] = part.trim().split(/\s+/);
        if (name !== "script-src") return part.trim();
        const kept = sources.filter((source) => !source.startsWith("'sha256-"));
        return [name, ...kept, ...hashes].join(" ");
      })
      .join("; ");
    const json = await format(JSON.stringify(config), { parser: "json" });
    writeFileSync(configPath, json);
    console.log(
      `vercel.json now allows ${hashes.length} inline script hash(es).`,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const [command, ...dirs] = process.argv.slice(2);
if (command === "check") check(dirs.length ? dirs : ["dist"]);
else if (command === "update") await update();
else {
  console.error("Usage: node scripts/csp.mjs check [dir...] | update");
  process.exit(2);
}
