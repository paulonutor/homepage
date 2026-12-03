export interface Point {
  x: number;
  y: number;
}

const stepTime = 1 / 30;
const visible = 0.009;

export function createPortraitPressure(
  width: number,
  height: number,
  cellSize: number,
) {
  const diffusion = 0.135 * (4 / cellSize) ** 2;
  // Each contact sets its own radius, so touch can reach past the fingertip.
  let radius = 1;
  const thickness = new Float32Array(width * height);
  const velocity = new Float32Array(thickness.length);
  const next = new Float32Array(thickness.length);
  // Fixed variations in the film bend the rim without flickering between frames.
  const grainX = Float32Array.from({ length: width }, (_, x) => {
    const px = x * cellSize;
    return 0.12 * Math.sin(px / 10) + 0.08 * Math.cos(px / 24);
  });
  const grainY = Float32Array.from({ length: height }, (_, y) => {
    const px = y * cellSize;
    return 0.15 * Math.sin(px / 12) + 0.07 * Math.cos(px / 6);
  });

  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  let contact: Point | undefined;
  let startTime = 0;
  let previousTime = 0;
  let lag = 0;
  let flowX = 0;
  let flowY = 0;

  function clear() {
    thickness.fill(0);
    velocity.fill(0);
    left = width;
    right = -1;
    top = height;
    bottom = -1;
    contact = undefined;
    lag = 0;
    flowX = 0;
    flowY = 0;
  }

  function displace(from: Point, to: Point, size: number, strength: number) {
    const reach = 1.85 * size;
    const minX = Math.max(0, Math.ceil(Math.min(from.x, to.x) - reach));
    const maxX = Math.min(
      width - 1,
      Math.floor(Math.max(from.x, to.x) + reach),
    );
    const minY = Math.max(0, Math.ceil(Math.min(from.y, to.y) - reach));
    const maxY = Math.min(
      height - 1,
      Math.floor(Math.max(from.y, to.y) + reach),
    );
    const vx = to.x - from.x;
    const vy = to.y - from.y;
    const lengthSquared = vx * vx + vy * vy;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        // The finger sweeps a continuous trough between input samples.
        const along = lengthSquared
          ? Math.max(
              0,
              Math.min(
                1,
                ((x - from.x) * vx + (y - from.y) * vy) / lengthSquared,
              ),
            )
          : 0;
        const dx = (x - from.x - along * vx) / size;
        const dy = (y - from.y - along * vy) / size;
        const bend = dx + dy * 0.27;
        const r2 =
          (bend * bend * 0.83 + dy * dy * 1.26) * (1 + grainX[x] + grainY[y]);
        if (r2 >= 1.84) continue;

        const core = Math.max(0, 1 - r2 / 0.65);
        const ridge = Math.max(0, 1 - Math.abs(r2 - 0.88) / 0.48);
        const fringe = Math.max(0, 1 - Math.abs(r2 - 1.44) / 0.4);
        const leading = dx * flowX + dy * flowY;
        const bank = 0.62 + grainY[y] + grainX[x] + 0.85 * leading;
        const target =
          -core * (1.45 - 0.45 * r2) + ridge ** 2 * bank - 0.12 * fringe ** 2;
        const i = y * width + x;
        thickness[i] += (target - thickness[i]) * strength;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }

  function step(time: number) {
    if (contact) {
      const hold = Math.min(1, Math.max(0, (time - startTime) / 0.55));
      const size = radius * (0.75 + 0.25 * hold);
      // Drag shifts the sustained pressure toward the advancing edge.
      const head = {
        x: contact.x + flowX * size * 0.42,
        y: contact.y + flowY * size * 0.42,
      };
      displace(head, head, size, 0.2);
    }
    if (right < left) return;

    const minX = Math.max(0, left - 1);
    const maxX = Math.min(width - 1, right + 1);
    const minY = Math.max(0, top - 1);
    const maxY = Math.min(height - 1, bottom + 1);
    left = width;
    right = -1;
    top = height;
    bottom = -1;

    const fromWest = flowX > 0;
    const fromNorth = flowY > 0;
    const advectionX = 0.15 * Math.abs(flowX);
    const advectionY = 0.15 * Math.abs(flowY);
    flowX *= 0.8;
    flowY *= 0.8;
    let peak = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = y * width + x;
        const h = thickness[i];
        const west = x ? thickness[i - 1] : h;
        const east = x < width - 1 ? thickness[i + 1] : h;
        const north = y ? thickness[i - width] : h;
        const south = y < height - 1 ? thickness[i + width] : h;
        const momentum = (velocity[i] - h * 0.0085) * 0.88;
        const drift =
          advectionX * ((fromWest ? west : east) - h) +
          advectionY * ((fromNorth ? north : south) - h);
        const displaced =
          h +
          momentum +
          diffusion * (west + east + north + south - 4 * h) +
          drift;
        // Near a zero crossing the film can still have enough momentum to rebound.
        const magnitude = Math.max(
          Math.abs(displaced),
          14 * Math.abs(momentum),
        );
        if (magnitude < 0.001) {
          velocity[i] = 0;
          next[i] = 0;
          continue;
        }
        next[i] = displaced;
        velocity[i] = momentum;
        peak = Math.max(peak, magnitude);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    if (!contact && peak < visible) {
      clear();
      return;
    }
    for (let y = minY; y <= maxY; y++) {
      const start = y * width + minX;
      const end = y * width + maxX;
      for (let i = start; i <= end; i++) thickness[i] = next[i];
    }
  }

  function isActive() {
    return contact !== undefined || right >= left;
  }

  return {
    get active() {
      return isActive();
    },
    clear,
    press(point: Point, time: number, radiusPx: number) {
      radius = radiusPx / cellSize;
      if (!isActive()) {
        previousTime = time;
        lag = 0;
      }
      contact = point;
      startTime = time;
      displace(point, point, radius * 0.75, 0.22);
    },
    move(point: Point) {
      if (!contact) return;
      const dx = point.x - contact.x;
      const dy = point.y - contact.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 0.15) return;
      const flow = Math.min(1, distance / 2);
      flowX = (dx / distance) * flow;
      flowY = (dy / distance) * flow;
      const distanceInRadii = distance / radius;
      displace(
        contact,
        point,
        radius * 0.66,
        Math.min(0.55, distanceInRadii * 0.42),
      );
      contact = point;
    },
    release() {
      contact = undefined;
    },
    advance(time: number) {
      if (!isActive()) return false;
      // Only catch up a few ticks after a slow frame. Offscreen time is already suspended.
      lag = Math.min(stepTime * 3, lag + Math.max(0, time - previousTime));
      previousTime = time;
      while (lag + 1e-8 >= stepTime && isActive()) {
        lag -= stepTime;
        step(time - lag);
      }
      return isActive();
    },
    paint(
      mix: (
        index: number,
        red: number,
        green: number,
        blue: number,
        amount: number,
      ) => void,
    ) {
      for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
          const i = y * width + x;
          const h = thickness[i];
          if (h <= -visible) {
            mix(i * 4, 24, 29, 26, Math.min(1, -h) * 0.34);
          } else if (h >= visible) {
            // A muted sage rim stays visible over the extended wall.
            mix(i * 4, 184, 192, 166, Math.min(1, h) * 0.38);
          }
        }
      }
    },
  };
}

export type PortraitPressure = ReturnType<typeof createPortraitPressure>;
