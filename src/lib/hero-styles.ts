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

export function heroStylesheet(hero: CollectionEntry<"heroes">) {
  const css = heroStyles(hero, defaultHeroCell);
  return { filename: `${hero.id}.${fingerprint(css)}`, css };
}
