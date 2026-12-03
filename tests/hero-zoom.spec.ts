import { mkdir, writeFile } from "node:fs/promises";
import {
  chromium,
  expect,
  test,
  type BrowserContext,
  type CDPSession,
  type Page,
} from "@playwright/test";

// Browser zoom (Cmd +/-) gives the 4 px cell a fractional device size, such
// as 4.4 px at 110%. These checks drive real Chromium page zoom through a
// small extension, because neither an emulated device scale factor nor CSS
// `zoom` reproduces it: the first does not change the layout zoom, and the
// second also scales the geometry that scripts read. The device scale factor
// is emulated on top for high-density displays and display changes. Each
// check measures rendered pixels: the dot pitch in the wings and the art, the
// grid offset at both seams and, on Home, the meter's dot size against the
// wings.
test.describe.configure({ mode: "serial" });

const cssCell = 4;
let context: BrowserContext;
let page: Page;
let controller: Page;
let session: CDPSession;
let origin: string;

test.beforeAll(async ({}, testInfo) => {
  origin = testInfo.project.use.baseURL!;
  const extension = testInfo.outputPath("zoom-extension");
  await mkdir(extension, { recursive: true });
  await Promise.all([
    writeFile(
      `${extension}/manifest.json`,
      JSON.stringify({
        manifest_version: 3,
        name: "Page zoom",
        version: "1",
        permissions: ["tabs"],
        background: { service_worker: "worker.js" },
      }),
    ),
    writeFile(`${extension}/worker.js`, ""),
    writeFile(`${extension}/zoom.html`, '<script src="zoom.js"></script>'),
    writeFile(
      `${extension}/zoom.js`,
      `window.setZoom = async (origin, zoom) => {
        const tabs = await chrome.tabs.query({});
        const tab = tabs.find((tab) => tab.url?.startsWith(origin));
        await chrome.tabs.setZoom(tab.id, zoom);
      };`,
    ),
  ]);
  context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    viewport: null,
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
      "--window-size=1440,1000",
    ],
  });
  const worker =
    context.serviceWorkers()[0] ??
    (await context.waitForEvent("serviceworker"));
  page = context.pages()[0] ?? (await context.newPage());
  await page.goto(origin);
  controller = await context.newPage();
  await controller.goto(
    `chrome-extension://${new URL(worker.url()).host}/zoom.html`,
  );
  session = await context.newCDPSession(page);
});

test.afterAll(async () => {
  await context?.close();
});

async function setDisplay(width: number, scale: number) {
  await session.send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 1000,
    deviceScaleFactor: scale,
    mobile: false,
  });
}

async function setZoom(zoom: number) {
  await controller.evaluate(
    ([origin, zoom]) =>
      (
        window as unknown as {
          setZoom: (origin: string, zoom: number) => Promise<void>;
        }
      ).setZoom(origin, zoom),
    [origin, zoom] as const,
  );
}

async function open(path: string, reducedMotion: "reduce" | "no-preference") {
  await page.emulateMedia({ reducedMotion });
  await page.goto(new URL(path, origin).href);
  await page.evaluate(() => document.fonts.ready);
  if (path === "/")
    // Wait for the live meter to replace the still after the fill.
    await expect(meter()).toHaveCSS("opacity", "1");
}

const meter = () => page.locator(".dots-box > canvas:not(.extend-frame)");

// Let resize observers and the next frame settle after a zoom or display change.
async function settle(scale: number, zoom: number) {
  await expect
    .poll(() => page.evaluate(() => devicePixelRatio))
    .toBeCloseTo(scale * zoom, 4);
  // A large zoom can push the hero below the fold, which pauses the meter.
  await page.evaluate(() =>
    document.querySelector(".hero__band")!.scrollIntoView({ block: "start" }),
  );
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.waitForTimeout(100);
}

interface Band {
  geometry: Record<"box" | "left" | "right", DOMRectReadOnly>;
  profile: number[];
  // Device pixels in the screenshot.
  artLeft: number;
  artRight: number;
  wingLeft: number;
  wingRight: number;
  cell: number;
}

async function capture(): Promise<Band> {
  const geometry = await page.evaluate(() => {
    const rect = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect().toJSON();
    return {
      box: rect(".dots-box"),
      left: rect(".hero__wing--left"),
      right: rect(".hero__wing--right"),
      width: innerWidth,
    };
  });
  const { data } = await session.send("Page.captureScreenshot", {
    format: "png",
  });
  const { box, left, right } = geometry;
  // The meter leaves its top rows unlit, so the top tenth of the band holds
  // the same unlit dots across the art and both wings on Home.
  const strip = await page.evaluate(
    async ({ data, box, width }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const scale = image.width / width;
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const top = Math.round(box.top * scale) + 1;
      const rows = Math.max(4, Math.floor((box.height * scale) / 10));
      const { data: pixels } = context.getImageData(0, top, image.width, rows);
      const profile = Array.from({ length: image.width }, (_, x) => {
        let sum = 0;
        for (let y = 0; y < rows; y++) {
          const offset = (y * image.width + x) * 4;
          sum += pixels[offset] + pixels[offset + 1] + pixels[offset + 2];
        }
        return sum / rows;
      });
      return { profile, scale };
    },
    { data, box, width: geometry.width },
  );
  const { profile, scale } = strip;
  return {
    geometry: { box, left, right },
    profile,
    artLeft: Math.round(box.left * scale),
    artRight: Math.round(box.right * scale),
    wingLeft: Math.round(left.left * scale),
    wingRight: Math.round(right.right * scale),
    cell: cssCell * scale,
  };
}

// Position of the dot centers in [from, to) at the given period, relative to
// origin, from the phase of that frequency in the brightness profile.
function phase(
  profile: number[],
  from: number,
  to: number,
  period: number,
  origin: number,
) {
  let mean = 0;
  for (let x = from; x < to; x++) mean += profile[x];
  mean /= to - from;
  let real = 0;
  let imaginary = 0;
  for (let x = from; x < to; x++) {
    const angle = (2 * Math.PI * (x + 0.5 - origin)) / period;
    real += (profile[x] - mean) * Math.cos(angle);
    imaginary += (profile[x] - mean) * Math.sin(angle);
  }
  return {
    center: (Math.atan2(imaginary, real) / (2 * Math.PI)) * period,
    power: Math.hypot(real, imaginary) / (to - from),
  };
}

function wrap(value: number, period: number) {
  const rest = value - period * Math.round(value / period);
  return Math.abs(rest);
}

// The strongest period near the nominal cell, as CSS pixels per cell.
function pitch(band: Band, from: number, to: number) {
  let best = 0;
  let period = 0;
  for (let t = band.cell * 0.9; t < band.cell * 1.1; t += band.cell / 4000) {
    const { power } = phase(band.profile, from, to, t, (from + to) / 2);
    if (power > best) [best, period] = [power, t];
  }
  return (period / band.cell) * cssCell;
}

function measure(band: Band) {
  const { profile, cell } = band;
  const span = Math.round(8 * cell);
  const leftWing = band.artLeft - band.wingLeft >= span;
  const rightWing = band.wingRight - band.artRight >= span;
  // Grid offset between the wing just outside an edge and the art just
  // inside it, in device pixels. One continuous grid gives 0.
  const seam = (edge: number) =>
    wrap(
      phase(profile, edge - span, edge, cell, edge).center -
        phase(profile, edge, edge + span, cell, edge).center,
      cell,
    );
  const mean = (from: number, to: number) => {
    let sum = 0;
    for (let x = from; x < to; x++) sum += profile[x];
    return sum / (to - from);
  };
  const wide = (from: number, to: number) => to - from >= 4 * span;
  return {
    seams: [
      leftWing ? seam(band.artLeft) : 0,
      rightWing ? seam(band.artRight) : 0,
    ],
    art: pitch(band, band.artLeft + 2, band.artRight - 2),
    wings: [
      wide(band.wingLeft, band.artLeft)
        ? pitch(band, band.wingLeft + 2, band.artLeft - 2)
        : undefined,
      wide(band.artRight, band.wingRight)
        ? pitch(band, band.artRight + 2, band.wingRight - 2)
        : undefined,
    ],
    brightness: {
      art: mean(band.artLeft + span, band.artRight - span),
      wings: [
        leftWing ? mean(band.wingLeft, band.artLeft) : undefined,
        rightWing ? mean(band.artRight, band.wingRight) : undefined,
      ],
    },
  };
}

async function expectOneGrid(path: string, label: string) {
  const band = await capture();
  const { geometry } = band;
  // Both wings end at the art on a whole number of 4 px cells.
  for (const [wing, edge] of [
    [geometry.left, geometry.box.left],
    [geometry.right, geometry.box.right],
  ] as const) {
    const cells = wing.width / cssCell;
    expect
      .soft(Math.abs(cells - Math.round(cells)), `${label}: wing cells`)
      .toBeLessThan(0.01);
    expect
      .soft(
        Math.abs((wing === geometry.left ? wing.right : wing.left) - edge),
        `${label}: wing edge at the art`,
      )
      .toBeLessThan(0.02);
  }
  // Under 3 device pixels a dot no longer resolves into a measurable pitch.
  if (band.cell < 3) return;
  const result = measure(band);
  for (const seam of result.seams)
    expect.soft(seam, `${label}: seam offset in device px`).toBeLessThan(0.2);
  expect
    .soft(Math.abs(result.art - cssCell), `${label}: art pitch in CSS px`)
    .toBeLessThan(0.004);
  for (const wing of result.wings) {
    if (wing === undefined) continue;
    expect
      .soft(Math.abs(wing - result.art), `${label}: wing pitch against the art`)
      .toBeLessThan(0.025);
  }
  if (path !== "/") return;
  // Home's art and wings show the same unlit dots in the measured rows, so
  // equal brightness means equal dot size.
  for (const wing of result.brightness.wings) {
    if (wing === undefined) continue;
    expect
      .soft(
        Math.abs(wing / result.brightness.art - 1),
        `${label}: wing dot size against the meter`,
      )
      .toBeLessThan(0.012);
  }
}

// [device scale factor, zoom, window width in device-independent pixels].
// The zoom levels are Chromium's presets; 1441 px gives the art a half-pixel
// offset.
const zoomCases = [
  [1, 0.8, 1440],
  [1, 0.9, 1440],
  [1, 1, 1441],
  [1, 1.1, 1440],
  [1, 1.1, 1441],
  [1, 1.25, 1440],
  [1, 1.5, 1440],
  [1, 1.75, 1440],
  [1, 2, 1440],
  [1, 3, 1440],
  [1, 5, 1440],
  [1, 0.9, 2560],
  [1, 1.1, 2560],
  [2, 0.25, 1280],
  [2, 1 / 3, 1280],
  [2, 0.5, 1440],
  [2, 2 / 3, 1440],
  [2, 0.75, 1440],
  [2, 0.8, 1440],
  [2, 0.9, 1920],
  [2, 1.1, 1440],
  [2, 1.25, 1441],
  [2, 1.75, 1279],
  [2, 2.5, 1440],
  [2, 4, 1440],
] as const;

for (const path of ["/", "/about/"]) {
  test(`${path} keeps the wings and the art on one grid at every zoom level`, async () => {
    test.setTimeout(120_000);
    // Home measures the live meter, About the still.
    await setDisplay(1440, 1);
    await setZoom(1);
    await open(path, path === "/" ? "no-preference" : "reduce");
    for (const [scale, zoom, width] of zoomCases) {
      await setDisplay(width, scale);
      await setZoom(zoom);
      await settle(scale, zoom);
      if (path === "/") {
        // The meter holds one canvas pixel per cell.
        const columns = await page
          .locator(".dots-box")
          .evaluate((box) => Math.round(box.getBoundingClientRect().width / 4));
        await expect
          .soft(meter(), `${path} meter columns`)
          .toHaveJSProperty("width", columns, { timeout: 2000 });
      }
      await expectOneGrid(
        path,
        `${path} ${Math.round(zoom * 100)}% zoom, DPR ${scale}, ${width}px`,
      );
    }
  });
}

test("Home's meter needs no new bitmap when only the device pixel ratio changes", async () => {
  await setDisplay(1440, 1);
  await setZoom(1);
  await open("/", "no-preference");
  const bitmap = () =>
    meter().evaluate((canvas: HTMLCanvasElement) => [
      canvas.width,
      canvas.height,
    ]);
  const before = await bitmap();
  expect(before).toEqual([240, 80]);
  // Moving the window to a display with another density.
  for (const scale of [2, 1.5, 3, 1]) {
    await setDisplay(1440, scale);
    await settle(scale, 1);
    expect(await bitmap()).toEqual(before);
    await expectOneGrid("/", `Home at DPR ${scale}`);
  }
});

test("the effects rebuild their grid after a zoom change", async () => {
  await setDisplay(1440, 1);
  await setZoom(1);
  await open("/about/", "no-preference");
  const band = page.locator(".hero__band[data-press]");
  await expect(band).toHaveCount(1);
  await setZoom(1.1);
  await settle(1, 1.1);
  await expect(band).toHaveCount(1);
  const target = await page.locator(".dots-box").evaluate((box) => {
    const rect = box.getBoundingClientRect();
    const press = { x: 0, y: 0 };
    box.closest(".hero-wrap")!.addEventListener("pointerdown", (event) => {
      press.x = (event as PointerEvent).clientX;
      press.y = (event as PointerEvent).clientY;
    });
    (window as unknown as { press: typeof press }).press = press;
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
  // The press maps the pointer onto the new grid in CSS pixels.
  await page.mouse.move(target.x, target.y);
  await page.mouse.down();
  const press = await page.evaluate(
    () => (window as unknown as { press: { x: number; y: number } }).press,
  );
  expect(Math.abs(press.x - target.x)).toBeLessThan(1);
  expect(Math.abs(press.y - target.y)).toBeLessThan(1);
  const frame = page.locator(".dots-box > canvas.extend-frame");
  await expect(frame).toHaveCount(1);
  const grid = await frame.evaluate((canvas: HTMLCanvasElement) => {
    const rect = (element: Element) => element.getBoundingClientRect().toJSON();
    return {
      columns: canvas.width,
      rows: canvas.height,
      frame: rect(canvas),
      left: rect(document.querySelector(".hero__wing--left")!),
      right: rect(document.querySelector(".hero__wing--right")!),
    };
  });
  // The rebuilt frame covers both wings and the art cell for cell.
  expect(grid.columns).toBe(
    Math.round((grid.right.right - grid.left.left) / cssCell),
  );
  expect(grid.rows * cssCell).toBeCloseTo(grid.frame.height, 1);
  expect(grid.frame.left).toBeCloseTo(grid.left.left, 1);
  expect(grid.frame.width).toBeCloseTo(grid.columns * cssCell, 1);
  await expectOneGrid("/about/", "About press at 110%");
  await page.mouse.up();
  await expect(frame).toHaveCount(0);
  await setZoom(1);
});
