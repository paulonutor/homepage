import { shuffledDots } from "./dot-order";
import type { PortraitPressure } from "./portrait-pressure";

function cssImage(value: string) {
  return value.trim().match(/^url\("(.*)"\)$/)?.[1];
}

async function decode(url: string | undefined) {
  if (!url) return;
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function loadExtendGrid(
  box: HTMLElement,
  art: HTMLElement,
  leftWing: HTMLElement,
  rightWing: HTMLElement,
  portrait: boolean,
  fill: boolean,
) {
  const left = leftWing.getBoundingClientRect();
  const right = rightWing.getBoundingClientRect();
  const boxRect = box.getBoundingClientRect();
  const cell = parseFloat(
    getComputedStyle(box).getPropertyValue("--matrix-cell"),
  );
  const columns = Math.round((right.right - left.left) / cell);
  const rows = Math.round(boxRect.height / cell);
  const artStart = Math.round(left.width / cell);
  const artEnd = Math.round(columns - right.width / cell);

  const style = getComputedStyle(art);
  const off = style.backgroundColor;
  if (!columns || !rows || !artEnd || artEnd <= artStart)
    throw new Error("Missing matrix geometry");
  // The head temporarily suppresses the art backgrounds. Read their selected
  // URLs from the same custom properties to predecode the incoming artwork.
  const [photo, leftWall, rightWall] = await Promise.all([
    decode(
      cssImage(
        style.getPropertyValue(portrait ? "--portrait-still" : "--wide-still"),
      ),
    ),
    decode(
      cssImage(getComputedStyle(leftWing).getPropertyValue("--wall-column")),
    ),
    decode(
      cssImage(getComputedStyle(rightWing).getPropertyValue("--wall-column")),
    ),
  ]);
  if (!photo) throw new Error("Missing matrix art");

  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  canvas.className = "extend-frame";
  canvas.setAttribute("aria-hidden", "true");
  canvas.draggable = false;
  canvas.style.setProperty("--frame-width", `${columns * cell}px`);
  canvas.style.setProperty("--frame-left", `${left.left - boxRect.left}px`);

  const context = canvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!context) throw new Error("Canvas 2D unavailable");
  context.fillStyle = off;
  context.fillRect(0, 0, columns, rows);
  const offPixel = new Uint32Array(
    context.getImageData(0, 0, 1, 1).data.buffer,
  )[0];
  context.imageSmoothingEnabled = false;
  context.globalCompositeOperation = "lighten";
  context.drawImage(photo, artStart, 0, artEnd - artStart, rows);
  if (leftWall && artStart) context.drawImage(leftWall, 0, 0, artStart, rows);
  if (rightWall && artEnd < columns)
    context.drawImage(rightWall, artEnd, 0, columns - artEnd, rows);
  const source = context.getImageData(0, 0, columns, rows);
  const frame = context.createImageData(columns, rows);
  const pixels = new Uint32Array(frame.data.buffer);
  let order = fill ? shuffledDots(pixels.length, 20261201) : undefined;
  let lit = 0;
  if (fill) pixels.fill(offPixel);

  function paintFill(progress: number) {
    if (!order) return;
    const target = Math.floor(order.length * progress);
    for (; lit < target; lit++) {
      const index = order[lit];
      pixels[index] = 0;
    }
    context!.putImageData(frame, 0, 0);
  }

  function paintEffects(
    slip:
      | { row: number; shift: number; blend: number; artOnly: boolean }
      | undefined,
    pressure: PortraitPressure | undefined,
  ) {
    pixels.fill(0);
    const out = frame.data;
    const data = source.data;
    function mix(
      index: number,
      red: number,
      green: number,
      blue: number,
      amount: number,
    ) {
      const base = out[index + 3] ? out : data;
      out[index] = base[index] + (red - base[index]) * amount;
      out[index + 1] = base[index + 1] + (green - base[index + 1]) * amount;
      out[index + 2] = base[index + 2] + (blue - base[index + 2]) * amount;
      out[index + 3] = 255;
    }
    if (slip) {
      const start = slip.artOnly ? artStart : 0;
      const end = slip.artOnly ? artEnd : columns;
      for (let x = start; x < end; x++) {
        const from = Math.max(start, Math.min(end - 1, x - slip.shift));
        const source = (slip.row * columns + from) * 4;
        const target = (slip.row * columns + x) * 4;
        if (
          data[source] === data[target] &&
          data[source + 1] === data[target + 1] &&
          data[source + 2] === data[target + 2]
        )
          continue;
        mix(
          target,
          data[source],
          data[source + 1],
          data[source + 2],
          slip.blend,
        );
      }
    }
    pressure?.paint(mix);
    context!.putImageData(frame, 0, 0);
  }

  const still = source.data.slice();

  // Replace the art cells with a live frame of the same grid, such as the
  // meter, or return to the prepared still.
  function setArt(art: Uint8ClampedArray | null) {
    const width = artEnd - artStart;
    if (!art || art.length !== width * rows * 4) {
      source.data.set(still);
      return;
    }
    for (let y = 0; y < rows; y++) {
      source.data.set(
        art.subarray(y * width * 4, (y + 1) * width * 4),
        (y * columns + artStart) * 4,
      );
    }
  }

  return {
    canvas,
    columns,
    rows,
    cell,
    paintFill,
    paintEffects,
    setArt,
    finishFill: () => {
      order = undefined;
    },
  };
}
