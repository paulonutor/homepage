import { chromium } from "@playwright/test";

// Rendered checks the axe scan cannot settle: link and dot-rail contrast,
// the hero title panel at several widths with and without a text-spacing
// override, and the motion preferences. Serve a review build
// (INCLUDE_DRAFTS=1) first, then run
// `node scripts/audit-render.mjs ORIGIN > render.json`.
const origin = process.argv[2];
if (!origin) throw new Error("Usage: node scripts/audit-render.mjs ORIGIN");
const b = await chromium.launch();
const out = {};
function lum([r, g, bb]) {
  const f = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bb);
}
const cr = (a, c) => {
  const [x, y] = [lum(a), lum(c)].sort((m, n) => n - m);
  return +((x + 0.05) / (y + 0.05)).toFixed(2);
};
// 1. Rendered link colours and 1.4.1 cue
out.links = [];
for (const scheme of ["light", "dark"])
  for (const path of [
    "/",
    "/writing/the-twenty-seventh-partner/",
    "/about/",
    "/projects/record-shelf/",
    "/work/",
  ]) {
    const p = await (
      await b.newContext({
        colorScheme: scheme,
        viewport: { width: 1440, height: 900 },
      })
    ).newPage();
    await p.goto(origin + path);
    const rows = await p.evaluate(() => {
      const parse = (c) => c.match(/[\d.]+/g).map(Number);
      const bg = (el) => {
        for (let e = el; e; e = e.parentElement) {
          const c = parse(getComputedStyle(e).backgroundColor);
          if ((c[3] ?? 1) > 0) return c.slice(0, 3);
        }
        return parse(
          getComputedStyle(document.documentElement).backgroundColor,
        ).slice(0, 3);
      };
      return [...document.querySelectorAll("main a[href], footer a[href]")].map(
        (a) => {
          const s = getComputedStyle(a);
          const parent = a.parentElement;
          return {
            t: a.textContent.trim().slice(0, 30),
            color: parse(s.color).slice(0, 3),
            bg: bg(a.parentElement),
            parentColor: parse(getComputedStyle(parent).color).slice(0, 3),
            rail: s.backgroundImage !== "none",
            underline: s.textDecorationLine,
            display: s.display,
            inline:
              s.display === "inline" &&
              parent.textContent.trim().length >
                a.textContent.trim().length + 2,
          };
        },
      );
    });
    for (const r of rows)
      out.links.push({
        scheme,
        path,
        t: r.t,
        text: cr(r.color, r.bg),
        vsSurround: cr(r.color, r.parentColor),
        rail: r.rail,
        underline: r.underline,
        inline: r.inline,
      });
    await p.context().close();
  }
// 2. dot rail rendered contrast
out.rail = [];
for (const scheme of ["light", "dark"])
  for (const dpr of [1, 2]) {
    const ctx = await b.newContext({
      colorScheme: scheme,
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: dpr,
    });
    const p = await ctx.newPage();
    await p.goto(origin + "/about/");
    await p.evaluate(() => document.fonts.ready);
    const link = p.locator("main p a, main li a").first();
    await link.scrollIntoViewIfNeeded();
    const box = await link.boundingBox();
    const shot = await p.screenshot({
      clip: {
        x: box.x,
        y: box.y + box.height - 4,
        width: Math.min(box.width, 60),
        height: 4,
      },
    });
    const res = await p.evaluate(
      async ([data]) => {
        const img = new Image();
        img.src = "data:image/png;base64," + data;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        const px = [];
        for (let i = 0; i < d.length; i += 4)
          px.push([d[i], d[i + 1], d[i + 2]]);
        return px;
      },
      [shot.toString("base64")],
    );
    const bgc = scheme === "light" ? [0xf5, 0xf5, 0xf2] : [0x12, 0x12, 0x11];
    const cs = res.map((px) => cr(px, bgc)).sort((a, c) => c - a);
    out.rail.push({
      scheme,
      dpr,
      max: cs[0],
      p90: cs[Math.floor(cs.length * 0.1)],
      linkText: await link.textContent(),
    });
    await ctx.close();
  }
// 3. hero title panel
out.titles = [];
for (const path of [
  "/",
  "/writing/rename-the-column-while-the-shop-is-open/",
  "/about/",
])
  for (const width of [320, 375, 640, 768, 1440])
    for (const spacing of [false, true]) {
      const ctx = await b.newContext({ viewport: { width, height: 900 } });
      const p = await ctx.newPage();
      await p.goto(origin + path);
      await p.evaluate(() => document.fonts.ready);
      if (spacing) {
        await p.addStyleTag({
          content:
            "*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-block-end:2em!important}",
        });
        await p.waitForTimeout(150);
      }
      const r = await p.evaluate(() => {
        const t = document.querySelector(".hero__title");
        const d = document.querySelector(".hero-wrap .dots-box");
        const tr = t.getBoundingClientRect(),
          dr = d.getBoundingClientRect();
        const s = getComputedStyle(t);
        let next = document.querySelector(".hero-wrap").nextElementSibling;
        while (
          next &&
          (["SCRIPT", "STYLE"].includes(next.tagName) ||
            !next.getBoundingClientRect().height)
        )
          next = next.nextElementSibling;
        const nr = next?.getBoundingClientRect();
        return {
          below: t.hasAttribute("data-below-grid"),
          color: s.color,
          bg: s.backgroundColor,
          insideBand: tr.bottom <= dr.bottom + 0.5 && tr.top >= dr.top - 0.5,
          overlapsNext: nr ? tr.bottom > nr.top + 0.5 : false,
          clipped: t.scrollWidth > t.clientWidth + 1,
          lines: Math.round(tr.height / parseFloat(s.lineHeight)),
        };
      });
      const parse = (c) =>
        c
          .match(/[\d.]+/g)
          .map(Number)
          .slice(0, 3);
      const bg =
        r.bg.includes("0, 0, 0, 0") || r.bg === "rgba(0, 0, 0, 0)"
          ? [0xf5, 0xf5, 0xf2]
          : parse(r.bg);
      out.titles.push({
        path,
        width,
        spacing,
        below: r.below,
        insideBand: r.insideBand,
        overlapsNext: r.overlapsNext,
        clipped: r.clipped,
        lines: r.lines,
        contrast: cr(parse(r.color), bg),
      });
      await ctx.close();
    }
// 4. reduced motion / save-data
out.motion = [];
for (const [label, opts, init] of [
  ["default", {}, null],
  ["reduce", { reducedMotion: "reduce" }, null],
  [
    "save-data",
    {},
    () => {
      Object.defineProperty(navigator, "connection", {
        value: {
          saveData: true,
          effectiveType: "4g",
          addEventListener() {},
          removeEventListener() {},
        },
      });
    },
  ],
  [
    "2g",
    {},
    () => {
      Object.defineProperty(navigator, "connection", {
        value: {
          saveData: false,
          effectiveType: "2g",
          addEventListener() {},
          removeEventListener() {},
        },
      });
    },
  ],
  ["forced", { forcedColors: "active" }, null],
])
  for (const path of ["/", "/about/"]) {
    const ctx = await b.newContext({
      viewport: { width: 1440, height: 900 },
      ...opts,
    });
    if (init) await ctx.addInitScript(init);
    await ctx.addInitScript(() => {
      window.__raf = 0;
      const r = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        r((t) => {
          window.__raf++;
          cb(t);
        });
    });
    const p = await ctx.newPage();
    await p.goto(origin + path);
    await p.waitForTimeout(1500);
    const r0 = await p.evaluate(() => window.__raf);
    await p.waitForTimeout(1000);
    const r = await p.evaluate(() => ({
      raf: window.__raf,
      fill: document.documentElement.dataset.extendFill ?? null,
      canvases: document.querySelectorAll("canvas").length,
      vt: [...document.head.querySelectorAll("style")].some((s) =>
        s.textContent.includes("@view-transition"),
      ),
      still:
        getComputedStyle(document.querySelector(".dot-picture__still"))
          .backgroundImage !== "none",
      press: !!document.querySelector(".hero__band[data-press]"),
    }));
    out.motion.push({
      label,
      path,
      rafPerSec: r.raf - r0,
      ...r,
      raf: undefined,
    });
    await ctx.close();
  }
await b.close();
console.log(JSON.stringify(out, null, 1));
