import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection } from "astro:content";
import { checkGridPng } from "../../lib/hero-assets";
import {
  fixedCells,
  fixedStill,
  gridColumns,
  maxGridWidth,
} from "../../lib/hero-grid.mjs";

export const getStaticPaths = (async () =>
  (await getCollection("heroes")).map(({ id, data }) => {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid hero ID: ${id}`);

    const stills = gridColumns.map((columns) => {
      const variants = (["light", "dark"] as const).map((theme) => {
        if (columns === 120) return [theme, data[theme].wide];
        if (columns === 48) return [theme, data[theme].compact];
        const path = fixedStill(id, theme, columns);
        checkGridPng(path, columns);
        return [theme, path];
      });
      return { columns, variants };
    });

    const selector = `.dot-picture[data-hero-id="${id}"]`;
    const rules = Object.entries(fixedCells).flatMap(([mode, cell]) =>
      stills
        .filter(({ columns }) => columns * cell <= maxGridWidth)
        .map(({ columns, variants }) => {
          const layers = variants
            .map(
              ([theme, path]) =>
                `${selector} [data-theme-img="${theme}"]{background-image:url("${path}")}`,
            )
            .join("");
          return `@container ${mode} (min-width:${columns * cell}px){${layers}}`;
        }),
    );

    return {
      params: { id },
      props: {
        css: `${selector} [data-theme-img]{background-image:var(--wide-still)}\n@supports (width: round(down, 100cqw, 24px)){
${rules.join("\n")}
}`,
      },
    };
  })) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(props.css, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
