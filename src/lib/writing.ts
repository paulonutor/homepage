import { getCollection } from "astro:content";

type Audience = "site" | "published";

export async function getWriting(audience: Audience = "site") {
  const showDrafts =
    audience === "site" &&
    (import.meta.env.DEV || process.env.INCLUDE_DRAFTS === "1");

  const entries = await getCollection(
    "writing",
    ({ data }) => !data.draft || showDrafts,
  );
  return entries.sort(
    (a, b) =>
      b.data.publishedAt.localeCompare(a.data.publishedAt) ||
      a.id.localeCompare(b.id),
  );
}

export function writingURL(id: string) {
  return `/writing/${id}/`;
}

export function readingMinutes(markdown: string) {
  const prose = markdown
    .replace(/^```[^\n]*\n[\s\S]*?^```[^\S\n]*$/gm, "")
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/<[^>]*>/g, "");
  const words = prose.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return Math.max(1, Math.ceil((words?.length ?? 0) / 220));
}
