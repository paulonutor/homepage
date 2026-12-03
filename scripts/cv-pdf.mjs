// Prints the built CV page to a tagged PDF with Playwright's Chromium.
// Opt-in only; no build or deployment runs it. See docs/cv-pdf.md.
//
//   npm run build && npm run cv:pdf
//   node scripts/cv-pdf.mjs [--dir dist] [--path /cv/] [--out dist/cv.pdf]
//
// The page is served from the built output with the vercel.json headers.
// The script refuses to write a PDF when the page text or links contain an
// email address, a phone number, or a mailto: or tel: link.
import { spawn } from "node:child_process";
import { statSync } from "node:fs";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

const { values } = parseArgs({
  options: {
    dir: { type: "string", default: "dist" },
    path: { type: "string", default: "/cv/" },
    out: { type: "string", default: "dist/cv.pdf" },
  },
});

// The same patterns as tests/content-privacy.spec.ts.
const email = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/u;
const phone =
  /(^|[^\p{L}\p{N}])(\+?\p{Nd}([ ()./-]*\p{Nd}){8,})([^\p{L}\p{N}]|$)/u;

function startServer() {
  const server = spawn(
    process.execPath,
    [
      new URL("serve-dist.mjs", import.meta.url).pathname,
      "--dir",
      values.dir,
      "--port",
      "0",
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.once("exit", (code) =>
      reject(new Error(`Server exited (${code}).`)),
    );
    server.stdout.setEncoding("utf8");
    server.stdout.on("data", (chunk) => {
      const url = chunk.match(/http:\/\/\S+\//)?.[0];
      if (url) resolve({ server, url });
    });
  });
}

const { server, url } = await startServer();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const response = await page.goto(new URL(values.path, url).href);
  if (!response?.ok()) {
    throw new Error(
      `${values.path} returned ${response?.status()}. Build the site with the CV page first.`,
    );
  }
  await page.evaluate(() => document.fonts.ready);

  // Point internal links at the public origin the build was made for (the
  // canonical URL carries SITE_URL), not at this temporary local server.
  await page.evaluate(() => {
    const canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) return;
    const { origin } = new URL(canonical.href);
    for (const link of document.querySelectorAll("a[href]")) {
      const url = new URL(link.href);
      if (url.origin === location.origin) {
        link.href = `${origin}${url.pathname}${url.search}${url.hash}`;
      }
    }
  });

  const { text, links } = await page.evaluate(() => ({
    text: document.body.innerText,
    links: [...document.querySelectorAll("a[href]")].map((a) =>
      a.getAttribute("href"),
    ),
  }));
  const problems = [
    email.test(text) && "an email address in the text",
    phone.test(text) && "a phone number in the text",
    links.some((href) => /^(mailto|tel|sms):/i.test(href)) &&
      "a mailto:, tel: or sms: link",
    links.some((href) => email.test(href)) && "an email address in a link",
  ].filter(Boolean);
  if (problems.length) {
    throw new Error(`Refusing to write the PDF: found ${problems.join(", ")}.`);
  }

  await page.pdf({
    path: values.out,
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
    outline: true,
  });
  const { size } = statSync(values.out);
  console.log(`Wrote ${values.out} (${size.toLocaleString("en")} bytes).`);
} finally {
  await browser.close();
  server.kill();
}
