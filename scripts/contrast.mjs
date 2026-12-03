import { readFileSync } from "node:fs";

const tokens = readFileSync(
  new URL("../src/styles/tokens.css", import.meta.url),
  "utf8",
);
const colors = new Map(
  [
    ...tokens.matchAll(/--([\w-]+):\s*(#[\da-f]{6}|light-dark\([^)]+\));/gi),
  ].map(([, name, value]) => [name, value.match(/#[\da-f]{6}/gi)]),
);
for (const [, name, target] of tokens.matchAll(
  /--([\w-]+):\s*var\(--([\w-]+)\);/g,
)) {
  if (colors.has(target)) colors.set(name, colors.get(target));
}

function luminance(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((value) => {
      const srgb = parseInt(value, 16) / 255;
      return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(first, second, theme) {
  const toLuminance = (name) => {
    const values = colors.get(name);
    if (!values) throw new Error(`Missing color token --${name}`);
    return luminance(values[theme] ?? values[0]);
  };
  const a = toLuminance(first);
  const b = toLuminance(second);
  return ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2);
}

const names = [...colors.keys()];
const pairs = process.argv.includes("--used")
  ? [
      ["ink", "bg"],
      ["muted", "bg"],
      ["link", "bg"],
      ["ink", "unlit"],
      ["link", "unlit"],
      ["chip-ink", "chip"],
      ["focus", "bg"],
      ["focus", "unlit"],
      ["focus", "ink"],
      ["line", "bg"],
      ["meter-low", "meter-band"],
      ["meter-mid", "meter-band"],
      ["meter-high", "meter-band"],
    ]
  : names.flatMap((first, index) =>
      names.slice(index + 1).map((second) => [first, second]),
    );

console.log("| Token A | Token B | Light | Dark |");
console.log("| --- | --- | ---: | ---: |");
for (const [first, second] of pairs) {
  console.log(
    `| \`--${first}\` | \`--${second}\` | ${contrast(first, second, 0)} | ${contrast(first, second, 1)} |`,
  );
}
