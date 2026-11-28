import { getCollection } from "astro:content";
import { publishingFilter, type Audience } from "./publishing";

export async function getWriting(audience: Audience = "site") {
  const entries = await getCollection("writing", publishingFilter(audience));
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
