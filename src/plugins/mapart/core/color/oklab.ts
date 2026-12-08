// Oklab, the colour space the colours are compared in: the distance in it is close to the difference the eye sees.

export type Lab = [number, number, number];

const linear = new Float64Array(256);
for (let v = 0; v < 256; v++) {
  const n = v / 255;
  linear[v] = n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
}

/** Oklab of 0xRRGGBB. */
export function toOklab(rgb: number): Lab {
  return rgbToOklab((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255);
}

export function rgbToOklab(r8: number, g8: number, b8: number): Lab {
  const r = linear[r8];
  const g = linear[g8];
  const b = linear[b8];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
