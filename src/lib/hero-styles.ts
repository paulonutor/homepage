import type { CollectionEntry } from "astro:content";
import { checkGridPng, fingerprint, versionedStill } from "./hero-assets";
import {
  defaultHeroCell,
  fixedCells,
  fixedStill,
  gridColumns,
  maxGridWidth,
} from "./hero-grid.mjs";

type FixedMode = keyof typeof fixedCells;

export function heroStyles(hero: CollectionEntry<"heroes">, mode: FixedMode) {
  const { id, data } = hero;
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid hero ID: ${id}`);
  if ("shared" in data) return portraitStyles(id, data.shared.mobile);

  const cell = fixedCells[mode];
  const selector = `.dot-picture[data-hero-id="${id}"]`;
  const rules = gridColumns
    .filter((columns) => columns * cell <= maxGridWidth)
    .map((columns) => {
      const layers = (["light", "dark"] as const)
        .map((theme) => {
          const path =
            columns === 120
              ? data[theme].wide
              : columns === 48
                ? data[theme].compact
                : fixedStill(id, theme, columns);
          checkGridPng(path, columns);
          return `${selector} [data-theme-img="${theme}"]{background-image:url("${versionedStill(path)}")}`;
        })
        .join("");
      return `@container ${mode} (min-width:${columns * cell}px){${layers}}`;
    });

  const wrapper = `.hero-wrap[data-cell="${mode}"]`;
  return `${wrapper}{container-name:${mode}}
@supports (width: round(down, 100cqw, 24px)){
@container ${mode} (min-width:${3 * cell}px){
${wrapper} .hero__body{--cell:var(--fixed-cell)}
${wrapper} .dot-picture--hero{--tile-width:var(--fixed-cell);--tile-height:var(--fixed-cell)}
${wrapper} :is(.dots-box,.hero__controls){inline-size:round(down,100cqw,calc(3 * var(--fixed-cell)))}
}
${rules.join("\n")}
}`;
}

function portraitStyles(id: string, mobileStill: string) {
  const picture = `.dot-picture[data-hero-id="${id}"]`;
  const layer = `${picture} [data-theme-img="shared"]`;
  const grid = (cell: number, crop: "wide" | "mobile") => {
    const first = crop === "wide" ? 84 : 3;
    const last =
      crop === "wide" ? Math.floor(maxGridWidth / (3 * cell)) * 3 : 129;
    const rules = [];
    for (let columns = first; columns <= last; columns += 3) {
      const path = `/hero/${id}-shared-${crop}-${columns}x${columns / 3}.png`;
      checkGridPng(path, columns);
      const width = columns * cell;
      rules.push(`@container portrait (min-width:${width}px){
.hero-wrap[data-cell="portrait"] .hero__body{--cell:${cell}px;--portrait-grid-width:${width}px}
${picture}{--tile-width:${cell}px;--tile-height:${cell}px}
${layer}{background-image:url("${versionedStill(path)}")}
}`);
    }
    return rules.join("\n");
  };
  return `@media (width < 36rem){
${picture}{--tile-width:calc(100% / 81);--tile-height:calc(100% / 27)}
${layer}{background-image:url("${versionedStill(mobileStill)}")}
${grid(4, "mobile")}
}
@media (min-width:36rem){
@supports (width:round(down, 100cqw, 15px)){${grid(5, "wide")}}
@supports not (width:round(down, 100cqw, 15px)){${grid(6, "wide")}}
}`;
}

export function heroStylesheet(hero: CollectionEntry<"heroes">) {
  const css = heroStyles(hero, defaultHeroCell);
  return { filename: `${hero.id}.${fingerprint(css)}`, css };
}
