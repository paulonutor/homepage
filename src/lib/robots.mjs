// @ts-check
import { htmlToHast } from "satteri";

export const noIndex = "noindex";

/** @param {string} html */
export function isNoIndexPage(html) {
  const document = htmlToHast(html);
  if (document.type !== "root") return false;
  const htmlElement = document.children.find(
    (node) => node.type === "element" && node.tagName === "html",
  );
  if (htmlElement?.type !== "element") return false;
  const head = htmlElement.children.find(
    (node) => node.type === "element" && node.tagName === "head",
  );
  if (head?.type !== "element") return false;
  return head.children.some(
    (node) =>
      node.type === "element" &&
      node.tagName === "meta" &&
      String(node.properties.name).toLowerCase() === "robots" &&
      String(node.properties.content)
        .toLowerCase()
        .split(/[,\s]+/)
        .includes(noIndex),
  );
}
