interface NetworkInformation extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

export const motion = matchMedia("(prefers-reduced-motion: reduce)");
export const connection = (
  navigator as Navigator & { connection?: NetworkInformation }
).connection;

export function staticOnly() {
  return (
    motion.matches ||
    connection?.saveData ||
    ["slow-2g", "2g"].includes(connection?.effectiveType ?? "")
  );
}

export function inViewport(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.top < window.innerHeight &&
    rect.bottom > 0 &&
    rect.left < window.innerWidth &&
    rect.right > 0
  );
}
