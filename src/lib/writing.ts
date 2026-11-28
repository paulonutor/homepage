import { markdownToMdast, type MdastNode } from "satteri";
import { getCollection } from "astro:content";
import { publishingFilter, type Audience } from "./publishing";

export async function getWriting(audience: Audience = "site") {
  const entries = await getCollection("writing", publishingFilter(audience));
  return entries.sort((a, b) => {
    if (a.data.publishedAt !== b.data.publishedAt)
      return a.data.publishedAt < b.data.publishedAt ? 1 : -1;
    return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
  });
}

export function writingURL(id: string) {
  return `/writing/${id}/`;
}

export function readingMinutes(markdown: string) {
  const tree = markdownToMdast(markdown, { features: { gfm: true } });
  const words = proseText(tree).match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
  return Math.max(1, Math.ceil((words?.length ?? 0) / 220));
}

function proseText(node: MdastNode): string {
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  if (node.type === "image" || node.type === "imageReference")
    return node.alt ?? "";
  if ("children" in node) return node.children.map(proseText).join(" ");
  return "";
}
