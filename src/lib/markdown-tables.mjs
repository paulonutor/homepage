// @ts-check
import { defineHastPlugin } from "satteri";

export const wrapTables = defineHastPlugin({
  name: "table-scroll-regions",
  element: {
    filter: ["table"],
    visit(table, ctx) {
      const parent = ctx.parent(table);
      if (
        parent.type === "element" &&
        Array.isArray(parent.properties.className) &&
        parent.properties.className.includes("table-scroll")
      ) {
        return;
      }
      const caption = table.children.find(
        (node) => node.type === "element" && node.tagName === "caption",
      );
      const label = caption && ctx.textContent(caption).trim();
      ctx.wrapNode(table, {
        type: "element",
        tagName: "div",
        properties: {
          className: ["table-scroll"],
          tabIndex: 0,
          role: "region",
          ariaLabel: label || "Table",
        },
        children: [],
      });
    },
  },
});
