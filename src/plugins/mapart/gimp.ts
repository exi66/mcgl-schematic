import { DITHER_MATRIX } from './gimp-matrix';

// The GIMP "convert to indexed colours" with a custom palette, ported from its gimpimage-convert-indexed.c: how a
// colour is matched (`gimpLab`, `GimpNearest`), the two Floyd–Steinberg ditherings and the "positioned" one.

/** Weights of the L*, a* and b* distances (R_SCALE, G_SCALE, B_SCALE). */
const L_SCALE = 13;
const A_SCALE = 24;
const B_SCALE = 26;
/** The ranges of a* and b* that are stretched to 0…255 (LOWA, HIGHA, LOWB, HIGHB). */
const LOW_A = -86.181;
const LOW_B = -107.858;
const A_RATIO = 255 / (98.237 - LOW_A);
const B_RATIO = 255 / (94.48 - LOW_B);

const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const encode = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** sRGB byte → linear light, 16 bit. */
const LINEAR = Uint16Array.from({ length: 256 }, (_, v) => Math.round(decode(v / 255) * 65535));

let bytes: Uint8Array | null = null;
/** Linear light, 16 bit → sRGB byte, cut off as GIMP does when it passes the float to a byte argument. */
function linearToByte(): Uint8Array {
  bytes ??= Uint8Array.from({ length: 65536 }, (_, v) => Math.floor(encode(v / 65535) * 255 + 1e-4));
  return bytes;
}

const labF = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
const toByte = (v: number) => Math.min(255, Math.max(0, Math.round(v)));

/** CIE Lab (D50, as the colour library of GIMP computes it) packed into three bytes: L << 16 | a << 8 | b. */
export function gimpLab(r: number, g: number, b: number): number {
  const lr = decode(r / 255);
  const lg = decode(g / 255);
  const lb = decode(b / 255);
  const x = labF((0.43603516 * lr + 0.38511658 * lg + 0.14305115 * lb) / 0.96420288);
  const y = labF(0.2224884 * lr + 0.71690369 * lg + 0.06060791 * lb);
  const z = labF((0.01391602 * lr + 0.09706116 * lg + 0.71392822 * lb) / 0.8249054);
  const L = toByte((116 * y - 16) * 2.55);
  const A = toByte((500 * (x - y) - LOW_A) * A_RATIO);
  const B = toByte((200 * (y - z) - LOW_B) * B_RATIO);
  return (L << 16) | (A << 8) | B;
}

/** A colour looked up in a part of the palette. */
export interface Matcher {
  /** The palette entries that can be found, in ascending order. */
  readonly subset: readonly number[];
  /** The entry for a colour. */
  find(r: number, g: number, b: number): number;
}

/** The nearest entry by the weighted distance in `gimpLab`; of equally near ones the first. */
export class GimpNearest implements Matcher {
  private readonly labs: number[];
  private readonly byRgb = new Map<number, number>();

  constructor(
    entries: readonly { rgb: number }[],
    readonly subset: readonly number[],
  ) {
    this.labs = subset.map((i) => {
      const { rgb } = entries[i];
      return gimpLab(rgb >> 16, (rgb >> 8) & 255, rgb & 255);
    });
  }

  find(r: number, g: number, b: number): number {
    const key = (r << 16) | (g << 8) | b;
    let found = this.byRgb.get(key);
    if (found === undefined) {
      const lab = gimpLab(r, g, b);
      let best = Infinity;
      found = this.subset[0];
      for (let k = 0; k < this.labs.length; k++) {
        const c = this.labs[k];
        const d =
          (((lab >> 16) - (c >> 16)) * L_SCALE) ** 2 +
          ((((lab >> 8) & 255) - ((c >> 8) & 255)) * A_SCALE) ** 2 +
          (((lab & 255) - (c & 255)) * B_SCALE) ** 2;
        if (d < best) {
          best = d;
          found = this.subset[k];
        }
      }
      this.byRgb.set(key, found);
    }
    return found;
  }
}

export interface DitherInput {
  width: number;
  height: number;
  /** Three bytes per pixel. */
  rgb: Uint8ClampedArray;
  /** Non-zero: the pixel gets no colour. */
  empty: Uint8Array;
  entries: readonly { rgb: number }[];
  /** Where the colour of the pixel is looked up. */
  matcherAt(x: number, y: number): Matcher;
  /** Receives the entry of every pixel that is not empty. */
  cells: Uint16Array;
}

/**
 * Floyd–Steinberg in linear light, the rows alternately left to right and right to left. `lowBleed` is the "reduced
 * colour bleeding" variant: it limits the carried error much harder (error_limit_16).
 */
export function floydSteinberg(
  input: DitherInput,
  lowBleed: boolean,
  palette: readonly number[],
  /** 0…1: how much of the error is passed on; 1 is GIMP. */
  strength: number,
): void {
  const { width, height, rgb, empty, entries, matcherAt, cells } = input;
  const toSrgb = linearToByte();
  const linear = entries.map((e) => [LINEAR[e.rgb >> 16], LINEAR[(e.rgb >> 8) & 255], LINEAR[e.rgb & 255]]);
  // The error cannot push a colour out of the box of the palette colours.
  const low = [0, 1, 2].map((c) => Math.min(...palette.map((i) => linear[i][c])));
  const high = [0, 1, 2].map((c) => Math.max(...palette.map((i) => linear[i][c])));
  const limit = (v: number) => {
    if (!lowBleed) return Math.max(-192 * 256, Math.min(192 * 256, v));
    const knee = 24 * 256;
    const a = Math.abs(v);
    return Math.sign(v) * (a < knee ? a : a < 2 * knee ? ((a - knee) >> 1) + knee : 2 * knee);
  };
  // Errors of this row and of the next one: three channels per pixel, with a pixel of margin on both sides.
  let row = new Int32Array((width + 2) * 3);
  let next = new Int32Array((width + 2) * 3);
  const want = [0, 0, 0];

  for (let y = 0; y < height; y++) {
    const dir = y & 1 ? -1 : 1;
    let x = dir > 0 ? 0 : width - 1;
    next.fill(0, x * 3 + 3, x * 3 + 6);
    next.fill(0, (x + 1 - dir) * 3, (x + 1 - dir) * 3 + 3);
    for (let n = 0; n < width; n++, x += dir) {
      const i = y * width + x;
      const here = (x + 1) * 3;
      const ahead = here + dir * 3;
      const behind = here - dir * 3;
      // GIMP takes the carried error of a right-to-left row one pixel off; kept, for the same picture as there.
      const carried = dir > 0 ? here : behind;
      if (empty[i]) {
        next.fill(0, ahead, ahead + 3);
        continue;
      }
      for (let c = 0; c < 3; c++) {
        const v = LINEAR[rgb[i * 3 + c]] + limit(row[carried + c]);
        want[c] = Math.max(low[c], Math.min(high[c], v));
      }
      const found = matcherAt(x, y).find(toSrgb[want[0]], toSrgb[want[1]], toSrgb[want[2]]);
      cells[i] = found;
      for (let c = 0; c < 3; c++) {
        const e = Math.round((want[c] - linear[found][c]) * strength);
        row[carried + dir * 3 + c] += (7 * e) >> 4;
        next[behind + c] += (3 * e) >> 4;
        next[here + c] += (5 * e) >> 4;
        next[ahead + c] = e >> 4;
      }
    }
    [row, next] = [next, row];
  }
}

/**
 * "Positioned" dithering: every pixel has two candidates, the nearest colour and one found further along the line from
 * it through the colour of the pixel; the dither matrix chooses between them by how near each one is.
 */
export function positioned(
  input: DitherInput,
  /** 0…1: how often the farther candidate is taken; 1 is GIMP. */
  strength: number,
): void {
  const { width, height, rgb, empty, entries, matcherAt, cells } = input;
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const outside = (v: number) => v < 0 || v > 255;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (empty[i]) continue;
      const matcher = matcherAt(x, y);
      const { subset } = matcher;
      const r = rgb[i * 3];
      const g = rgb[i * 3 + 1];
      const b = rgb[i * 3 + 2];
      let first = matcher.find(r, g, b);
      const nearest = first;
      let second = first;
      if (subset.length > 2) {
        const c = entries[first].rgb;
        const re = r - (c >> 16);
        const ge = g - ((c >> 8) & 255);
        const be = b - (c & 255);
        let rv = r + re;
        let gv = g + ge;
        let bv = b + be;
        do {
          second = matcher.find(clamp(rv), clamp(gv), clamp(bv));
          rv += re;
          gv += ge;
          bv += be;
        } while (first === second && !(outside(rv) || outside(gv) || outside(bv)) && (re || ge || be));
      } else {
        second = subset[(subset.indexOf(first) + 1) % subset.length];
      }
      if (first > second) [first, second] = [second, first];

      const distance = (entry: number) => {
        const c = entries[entry].rgb;
        return Math.floor(
          Math.sqrt(30 * ((c >> 16) - r) ** 2 + 59 * (((c >> 8) & 255) - g) ** 2 + 11 * ((c & 255) - b) ** 2),
        );
      };
      const a = distance(first);
      const z = distance(second);
      const share = a || z ? Math.floor((255 * z) / (a + z)) : 255;
      const threshold = DITHER_MATRIX[(x & 31) * 32 + (y & 31)];
      const takeSecond = nearest === first ? threshold > 255 - (255 - share) * strength : threshold > share * strength;
      cells[i] = takeSecond ? second : first;
    }
  }
}
