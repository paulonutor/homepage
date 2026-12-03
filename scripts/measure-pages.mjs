import { readdirSync } from "node:fs";
import { chromium } from "@playwright/test";

// Lab page-load measurements in Chromium. Serve `dist` first, then run
// `WIDTH=375 THEME=light TRIALS=3 node scripts/measure-pages.mjs ORIGIN [ROUTE ...]`.
// Each trial is a fresh context with the cache disabled, 150 ms latency,
// 1.6 Mbps down, 0.75 Mbps up and 4x CPU slowdown. One JSON line per trial.
const [origin, ...selected] = process.argv.slice(2);
if (!origin) {
  throw new Error(
    "Usage: node scripts/measure-pages.mjs PREVIEW_ORIGIN [ROUTE ...]",
  );
}

const width = Number(process.env.WIDTH ?? 375);
const trials = Number(process.env.TRIALS ?? 1);
const colorScheme = process.env.THEME ?? "light";
const throttle = process.env.THROTTLE !== "0";
const paths = selected.length
  ? selected
  : readdirSync("dist", { recursive: true, encoding: "utf8" })
      .filter((file) => file === "index.html" || file.endsWith("/index.html"))
      .map((file) => "/" + file.replace(/index\.html$/, ""))
      .sort()
      .concat("/missing-page/");

function observe() {
  const metrics = (window.pageMetrics = {
    lcp: null,
    lcpElement: null,
    shifts: [],
    tasks: [],
    frames: [],
    events: [],
    fillStart: null,
    fillEnd: null,
  });
  for (const [type, update, options] of [
    [
      "largest-contentful-paint",
      (entry) => {
        metrics.lcp = entry.startTime;
        metrics.lcpElement =
          entry.element?.className || entry.element?.tagName || entry.url;
      },
    ],
    [
      "layout-shift",
      (entry) => {
        if (!entry.hadRecentInput)
          metrics.shifts.push([entry.startTime, entry.value]);
      },
    ],
    [
      "longtask",
      (entry) => metrics.tasks.push([entry.startTime, entry.duration]),
    ],
    [
      "long-animation-frame",
      (entry) => metrics.frames.push([entry.startTime, entry.duration]),
    ],
    [
      "event",
      (entry) =>
        metrics.events.push([entry.name, entry.duration, entry.interactionId]),
      { durationThreshold: 16 },
    ],
  ]) {
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) update(entry);
      }).observe({ type, buffered: true, ...options });
    } catch {
      // Entry type unsupported.
    }
  }
  // Fill phases are recorded on the root element by the hero runtime.
  new MutationObserver(() => {
    const state = document.documentElement.dataset.extendFill;
    if (state === "running" && metrics.fillStart === null)
      metrics.fillStart = performance.now();
    if (
      state === undefined &&
      metrics.fillStart !== null &&
      metrics.fillEnd === null
    )
      metrics.fillEnd = performance.now();
  }).observe(document, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-extend-fill"],
  });
}

const browser = await chromium.launch();
try {
  for (const path of paths) {
    for (let trial = 1; trial <= trials; trial++) {
      const context = await browser.newContext({
        colorScheme,
        viewport: { width, height: 900 },
      });
      try {
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
        if (throttle) {
          await cdp.send("Network.emulateNetworkConditions", {
            offline: false,
            latency: 150,
            downloadThroughput: 200_000,
            uploadThroughput: 93_750,
          });
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        }
        await page.addInitScript(observe);
        const response = await page.goto(new URL(path, origin).href);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1500);

        const heap = await cdp.send("Runtime.getHeapUsage");

        const measurements = await page.evaluate(() => {
          const metrics = window.pageMetrics;
          let cls = 0;
          let sessionStart = 0;
          let previous = -Infinity;
          let score = 0;
          for (const [time, value] of metrics.shifts) {
            if (time - previous >= 1000 || time - sessionStart >= 5000) {
              score = 0;
              sessionStart = time;
            }
            score += value;
            previous = time;
            cls = Math.max(cls, score);
          }
          const fcp = performance.getEntriesByName("first-contentful-paint")[0]
            ?.startTime;
          const blocking =
            fcp === undefined
              ? null
              : metrics.tasks.reduce(
                  (total, [start, duration]) =>
                    total +
                    Math.max(0, duration - Math.max(0, fcp - start) - 50),
                  0,
                );
          const resources = performance
            .getEntriesByType("resource")
            .map((entry) => ({
              url: new URL(entry.name).pathname,
              transfer: entry.transferSize,
              bytes: entry.decodedBodySize,
              end: Math.round(entry.responseEnd),
            }));
          const html = performance.getEntriesByType("navigation")[0];
          const inline = (selector) =>
            [...document.querySelectorAll(selector)].reduce(
              (total, element) =>
                total + new TextEncoder().encode(element.textContent).length,
              0,
            );
          const sum = (pattern, key = "bytes") =>
            resources
              .filter(({ url }) => pattern.test(url))
              .reduce((total, entry) => total + entry[key], 0);
          const canvases = [...document.querySelectorAll("canvas")];
          return {
            fcp: fcp === undefined ? null : Math.round(fcp),
            lcp: metrics.lcp === null ? null : Math.round(metrics.lcp),
            lcpElement: metrics.lcpElement,
            cls: +cls.toFixed(5),
            blocking: Math.round(blocking ?? 0),
            longTasks: metrics.tasks.length,
            longFrames: metrics.frames.length,
            fillStart: metrics.fillStart && Math.round(metrics.fillStart),
            fillEnd: metrics.fillEnd && Math.round(metrics.fillEnd),
            transfer:
              html.transferSize +
              resources.reduce((total, entry) => total + entry.transfer, 0),
            html: html.decodedBodySize,
            js: sum(/\.js$/) + inline("script:not([src])"),
            css: sum(/\.css$/) + inline("style"),
            font: sum(/\.woff2$/),
            fonts: resources
              .filter(({ url }) => url.endsWith(".woff2"))
              .map(({ url, end }) => `${url.split("/").pop()}@${end}`),
            image: sum(/\.(png|svg|webp|avif|jpe?g)$/),
            images: resources
              .filter(({ url }) => /\.(png|webp|avif|jpe?g)$/.test(url))
              .map(({ url, bytes }) => `${url.split("/").pop()}:${bytes}`),
            canvases: canvases.length,
            canvasBytes: canvases.reduce(
              (total, canvas) => total + canvas.width * canvas.height * 4,
              0,
            ),
          };
        });
        // One interaction after load: the theme switch, as an INP proxy.
        const toggle = page.locator("[data-theme-toggle]");
        if (await toggle.isVisible()) {
          await toggle.click();
          await page.waitForTimeout(300);
        }
        measurements.interaction = await page.evaluate(() => {
          const durations = window.pageMetrics.events
            .filter(([, , id]) => id)
            .map(([, duration]) => duration);
          return durations.length ? Math.max(...durations) : 0;
        });
        console.log(
          JSON.stringify({
            path,
            width,
            colorScheme,
            trial,
            status: response.status(),
            heap: heap.usedSize,
            ...measurements,
          }),
        );
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
