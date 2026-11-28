import { defineCollection, reference } from "astro:content";
import { file, glob } from "astro/loaders";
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

const text = z.string().trim().min(1);
const publishable = z.object({
  title: text,
  description: text,
  hero: reference("heroes").optional(),
  draft: z.boolean().default(true),
});
const webURL = z.url({ protocol: /^https?$/ });
const sitePath = z.string().regex(/^\/(?!\/)[^\\\s]*$/);

function singletonLoader(collection: "about" | "work") {
  return glob({
    base: `src/content/${collection}`,
    pattern: `${collection}.md`,
    generateId: () => collection,
  });
}

function markdownLoader(collection: "writing" | "projects") {
  return glob({
    base: `src/content/${collection}`,
    pattern: "*.md",
    generateId: ({ entry }) => {
      const id = entry.replace(/\.md$/, "");
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
        throw new Error(`Invalid ${collection} slug: ${entry}`);
      }
      return id;
    },
  });
}

export const collections = {
  writing: defineCollection({
    loader: markdownLoader("writing"),
    schema: publishable.extend({
      publishedAt: z.iso.date(),
      updatedAt: z.iso.date().optional(),
      tags: z.array(text).default([]),
    }),
  }),
  projects: defineCollection({
    loader: markdownLoader("projects"),
    schema: publishable.extend({
      status: z.enum(["concept", "in-progress", "completed"]),
      order: z.number().int().nonnegative(),
      links: z.array(z.object({ label: text, url: webURL })).default([]),
      year: z.number().int().min(1000).max(9999).optional(),
      role: text.optional(),
      stack: z.array(text).default([]),
      cardHero: reference("heroes").optional(),
    }),
  }),
  about: defineCollection({
    loader: singletonLoader("about"),
    schema: publishable.extend({
      skills: z
        .array(z.object({ group: text, items: z.array(text).min(1) }))
        .default([]),
      timeline: z
        .array(
          z.object({
            period: text,
            role: text,
            place: text.optional(),
            note: text.optional(),
          }),
        )
        .default([]),
      now: text.optional(),
      elsewhere: z
        .array(z.object({ label: text, url: z.union([webURL, sitePath]) }))
        .default([]),
    }),
  }),
  work: defineCollection({
    loader: singletonLoader("work"),
    schema: publishable.extend({
      services: z
        .array(z.object({ title: text, description: text }))
        .default([]),
      process: text.optional(),
      availability: text.optional(),
      selectedProjects: z.array(reference("projects")).default([]),
      contact: z.email().optional(),
    }),
  }),
  heroes: defineCollection({
    loader: file("src/content/heroes/stills.json"),
    schema: hero,
  }),
};
