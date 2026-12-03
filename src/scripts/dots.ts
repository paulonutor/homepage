// Sample the source once per cell into a canvas of one pixel per cell. The
// hero's CSS mask draws the dots, so the meter matches the still and the
// outer band at every zoom level and device pixel ratio.
// Returns the cell samples, or false when the grid is too small.
export function createDotRenderer(canvas: HTMLCanvasElement) {
  const output = canvas.getContext("2d", { willReadFrequently: true });
  if (!output) throw new Error("Canvas 2D is unavailable");

  return (source: HTMLCanvasElement, columns: number) => {
    const rows = columns / 3;
    if (columns < 3) return false;

    if (canvas.width !== columns) canvas.width = columns;
    if (canvas.height !== rows) canvas.height = rows;
    output.imageSmoothingQuality = "high";
    output.drawImage(source, 0, 0, columns, rows);
    return output.getImageData(0, 0, columns, rows).data;
  };
}
