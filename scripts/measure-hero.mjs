import { chromium } from "@playwright/test";

// Hero effect frame timing in Chromium at 4x CPU slowdown. Serve `dist`
// first, then run `node scripts/measure-hero.mjs ORIGIN [ROUTE ...]`.
// WIDTHS (default "375,1920") and RUNS (default 2) adjust the sample.
// Every animation-frame callback is timed, and frame intervals come from
// the callback timestamps. Slips arrive at random every 8-20 s, so each run
// waits for one in real time.
const [origin, ...selected] = process.argv.slice(2);
if (!origin) {
  throw new Error("Usage: node scripts/measure-hero.mjs ORIGIN [ROUTE ...]");
}
const paths = selected.length ? selected : ["/", "/writing/"];
const widths = (process.env.WIDTHS ?? "375,1920").split(",").map(Number);
const runs = Number(process.env.RUNS ?? 2);
const rate = Number(process.env.CPU ?? 4);

function instrument() {
  const log = (window.heroFrames = []);
  const request = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    request((time) => {
      const start = performance.now();
      try {
        callback(time);
      } finally {
        log.push([time, performance.now() - start]);
      }
    });
  window.heroMarks = {};
  new MutationObserver((records) => {
    for (const record of records) {
      const frame = record.target.dataset?.frame;
      if (frame && !window.heroMarks[`${frame}Start`])
        window.heroMarks[`${frame}Start`] = performance.now();
      if (
        !frame &&
        record.oldValue &&
        !window.heroMarks[`${record.oldValue}End`]
      )
        window.heroMarks[`${record.oldValue}End`] = performance.now();
    }
  }).observe(document, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["data-frame"],
  });
}

// Summarise frames that started between two page times.
function summarise([from, to]) {
  const frames = window.heroFrames.filter(
    ([time]) => time >= from && time <= to,
  );
  const percentile = (values, p) => {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    return +sorted[
      Math.min(sorted.length - 1, Math.floor(p * sorted.length))
    ].toFixed(2);
  };
  const intervals = frames
    .slice(1)
    .map(([time], index) => time - frames[index][0])
    .filter((interval) => interval > 0);
  // rAF callbacks of one frame share a timestamp; sum them per frame.
  const perFrame = new Map();
  for (const [time, duration] of frames)
    perFrame.set(time, (perFrame.get(time) ?? 0) + duration);
  const costs = [...perFrame.values()];
  return {
    frames: perFrame.size,
    callbackP95: percentile(costs, 0.95),
    callbackMax: percentile(costs, 1),
    intervalP95: percentile(intervals, 0.95),
    intervalMax: percentile(intervals, 1),
    over33ms: intervals.filter((interval) => interval > 33.4).length,
  };
}

const browser = await chromium.launch();
try {
  for (const path of paths) {
    for (const width of widths) {
      for (let run = 1; run <= runs; run += 1) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
        });
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate });
        await page.addInitScript(instrument);
        await page.goto(new URL(path, origin).href);
        await page.waitForFunction(
          () => document.documentElement.dataset.extendFill === undefined,
          null,
          { timeout: 10_000 },
        );
        const fill = await page.evaluate(() => {
          const { fillStart, fillEnd } = window.heroMarks;
          return { fillStart, fillEnd };
        });
        const fillSummary =
          fill.fillStart && fill.fillEnd
            ? await page.evaluate(summarise, [fill.fillStart, fill.fillEnd])
            : null;
        await page.waitForTimeout(500);

        // Idle baseline: one second with no slip or press.
        const idleFrom = await page.evaluate(() => performance.now());
        await page.waitForTimeout(1000);
        const idle = await page.evaluate(summarise, [
          idleFrom,
          idleFrom + 1000,
        ]);

        // Mouse press: hold, drag 240 px over a second, release, recover.
        const band = page.locator(".hero__band");
        const box = await band.boundingBox();
        const x = Math.max(40, box.x + box.width / 2 - 120);
        const y = box.y + box.height / 2;
        const pressFrom = await page.evaluate(() => performance.now());
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (let step = 1; step <= 20; step += 1) {
          await page.mouse.move(x + step * 12, y);
          await page.waitForTimeout(50);
        }
        await page.mouse.up();
        const pressRelease = await page.evaluate(() => performance.now());
        await page.waitForFunction(
          () => !document.querySelector(".dots-box[data-frame]"),
          null,
          { timeout: 8000 },
        );
        const pressTo = await page.evaluate(() => performance.now());
        const press = {
          ...(await page.evaluate(summarise, [pressFrom, pressTo])),
          recoveryMs: Math.round(pressTo - pressRelease),
        };

        // Slip: wait for the next one in real time.
        const slipStart = await page
          .waitForFunction(
            () => window.heroMarks.slipStart && window.heroMarks.slipEnd,
            null,
            { timeout: 25_000, polling: 100 },
          )
          .then(() =>
            page.evaluate(() => [
              window.heroMarks.slipStart,
              window.heroMarks.slipEnd,
            ]),
          )
          .catch(() => null);
        const slip = slipStart && {
          durationMs: Math.round(slipStart[1] - slipStart[0]),
          ...(await page.evaluate(summarise, slipStart)),
        };

        const heap = await cdp.send("Runtime.getHeapUsage");
        const canvases = await page.evaluate(() =>
          [...document.querySelectorAll("canvas")].map(
            (canvas) => `${canvas.width}x${canvas.height}`,
          ),
        );
        console.log(
          JSON.stringify({
            path,
            width,
            run,
            cpu: rate,
            fill: fillSummary && {
              startMs: Math.round(fill.fillStart),
              endMs: Math.round(fill.fillEnd),
              ...fillSummary,
            },
            idle,
            press,
            slip,
            heapBytes: heap.usedSize,
            canvases,
          }),
        );
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
