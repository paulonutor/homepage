import { createHash } from "node:crypto";

import { readFileSync } from "node:fs";
import { join } from "node:path";

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function checkGridPng(path: string, columns: number) {
  const rows = columns / 3;
  const png = readFileSync(join("public", path));
  if (
    png.length < 24 ||
    !png.subarray(0, 8).equals(pngSignature) ||
    png.toString("ascii", 12, 16) !== "IHDR" ||
    png.readUInt32BE(16) !== columns ||
    png.readUInt32BE(20) !== rows
  ) {
    throw new Error(`${path} must be a ${columns}×${rows} PNG`);
  }
}

const versions = new Map<string, string>();

export function versionedStill(path: string) {
  let version = versions.get(path);
  if (!version || import.meta.env.DEV) {
    version = fingerprint(readFileSync(join("public", path)));
    versions.set(path, version);
  }
  return `${path}?v=${version}`;
}

export function fingerprint(content: string | Buffer) {
  return createHash("sha256").update(content).digest("hex").slice(0, 12);
}
