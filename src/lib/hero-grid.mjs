export const fixedCells = { "fixed-8": 8, "fixed-6": 6 };
export const defaultHeroCell = "fixed-8";
export const maxGridWidth = 960;
export const gridColumns = Array.from(
  {
    length: Math.floor(
      maxGridWidth / (3 * Math.min(...Object.values(fixedCells))),
    ),
  },
  (_, index) => (index + 1) * 3,
);

/** @param {string} id @param {"light" | "dark"} theme @param {number} columns */
export function fixedStill(id, theme, columns) {
  return `/hero/${id}-${theme}-${columns}x${columns / 3}.png`;
}
