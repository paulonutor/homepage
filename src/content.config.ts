import { defineCollection } from "astro:content";
import { file } from "astro/loaders";
import { z } from "astro/zod";
import { checkGridPng } from "./lib/hero-assets";

const pngPath = /^\/hero\/[a-z0-9-]+\.png$/;

function still(columns: number) {
  return z
    .string()
    .regex(pngPath)
    .superRefine((path, ctx) => {
      if (!pngPath.test(path)) return;
      try {
        checkGridPng(path, columns);
      } catch (error) {
        ctx.addIssue({ code: "custom", message: String(error) });
      }
    });
}

const stills = z.object({ wide: still(120), compact: still(48) });
const hero = z
  .object({ light: stills, dark: stills })
  .and(
    z.discriminatedUnion("decorative", [
      z.object({ decorative: z.literal(true), alt: z.literal("") }),
      z.object({ decorative: z.literal(false), alt: z.string().trim().min(1) }),
    ]),
  );

export const collections = {
  heroes: defineCollection({
    loader: file("src/content/heroes/stills.json"),
    schema: hero,
  }),
};
