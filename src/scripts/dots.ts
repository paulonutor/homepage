// Sample the source once per cell and paint those same samples as circles.
// Returns the cell samples, or false when the grid is too small.
export function createDotRenderer(canvas: HTMLCanvasElement) {
  const output = canvas.getContext("2d");
  const sample = document.createElement("canvas");
  const sampler = sample.getContext("2d", { willReadFrequently: true });
  if (!output || !sampler) throw new Error("Canvas 2D is unavailable");

  return (source: HTMLCanvasElement, width: number, columns: number) => {
    const rows = columns / 3;
    const height = width / 3;
    if (columns < 3 || width <= 0) return false;

    const cell = width / columns;
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    if (sample.width !== columns) sample.width = columns;
    if (sample.height !== rows) sample.height = rows;

    sampler.imageSmoothingQuality = "high";
    sampler.drawImage(source, 0, 0, columns, rows);
    const { data } = sampler.getImageData(0, 0, columns, rows);
    output.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    output.clearRect(0, 0, width, height);

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const offset = (row * columns + column) * 4;
        output.fillStyle = `rgb(${data[offset]} ${data[offset + 1]} ${data[offset + 2]})`;
        output.beginPath();
        output.arc(
          (column + 0.5) * cell,
          (row + 0.5) * cell,
          cell * 0.45,
          0,
          Math.PI * 2,
        );
        output.fill();
      }
    }
    return data;
  };
}
