import { GimpNearest, type Matcher } from '../dither/gimp';
import { rgbToOklab } from './oklab';

// "The nearest colour" by different distances. nearest: Oklab; gimp: CIE Lab, as GIMP does it (gimp.ts); rgb: plain
// distance in sRGB; redmean: sRGB with the weights of the channels depending on the red; ciede2000: the CIE ΔE 2000.

export const MATCHINGS = ['nearest', 'gimp', 'rgb', 'redmean', 'ciede2000'] as const;
export type Matching = (typeof MATCHINGS)[number];

type Point = readonly [number, number, number];

const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const labF = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);

/** CIE Lab of an sRGB colour (D65). */
function cieLab(r: number, g: number, b: number): Point {
  const lr = decode(r / 255);
  const lg = decode(g / 255);
  const lb = decode(b / 255);
  const x = labF((0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047);
  const y = labF(0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb);
  const z = labF((0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const RAD = Math.PI / 180;
const POW25 = 25 ** 7;

/** CIE ΔE 2000 between two CIE Lab colours (the formulas as Sharma, Wu and Dalal write them out). */
export function ciede2000(one: Point, two: Point): number {
  const [l1, a1, b1] = one;
  const [l2, a2, b2] = two;
  const chroma = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 0.5 * (1 - Math.sqrt(chroma ** 7 / (chroma ** 7 + POW25)));
  const x1 = (1 + g) * a1;
  const x2 = (1 + g) * a2;
  const c1 = Math.hypot(x1, b1);
  const c2 = Math.hypot(x2, b2);
  const hue = (b: number, a: number) => (a || b ? (Math.atan2(b, a) / RAD + 360) % 360 : 0);
  const h1 = hue(b1, x1);
  const h2 = hue(b2, x2);

  let dh = 0;
  let h = h1 + h2;
  if (c1 * c2 !== 0) {
    dh = h2 - h1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
    if (Math.abs(h1 - h2) > 180) h += h < 360 ? 360 : -360;
    h /= 2;
  }
  const dL = l2 - l1;
  const dC = c2 - c1;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh / 2) * RAD);

  const L = (l1 + l2) / 2;
  const C = (c1 + c2) / 2;
  const t =
    1 -
    0.17 * Math.cos((h - 30) * RAD) +
    0.24 * Math.cos(2 * h * RAD) +
    0.32 * Math.cos((3 * h + 6) * RAD) -
    0.2 * Math.cos((4 * h - 63) * RAD);
  const sl = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const sc = 1 + 0.045 * C;
  const sh = 1 + 0.015 * C * t;
  const rotation = -2 * Math.sqrt(C ** 7 / (C ** 7 + POW25)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * RAD);
  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rotation * (dC / sc) * (dH / sh));
}

const squared = (a: Point, b: Point) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const asIs = (r: number, g: number, b: number): Point => [r, g, b];

interface Metric {
  point(r: number, g: number, b: number): Point;
  distance(a: Point, b: Point): number;
  /** Bits per channel of the colours that share one answer: fewer where the distance is slow to count. */
  bits: number;
}

const METRICS: Record<Exclude<Matching, 'gimp'>, Metric> = {
  nearest: { point: rgbToOklab, distance: squared, bits: 6 },
  rgb: { point: asIs, distance: squared, bits: 8 },
  redmean: {
    point: asIs,
    distance: (a, b) => {
      const red = (a[0] + b[0]) / 2;
      return (
        (2 + red / 256) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (2 + (255 - red) / 256) * (a[2] - b[2]) ** 2
      );
    },
    bits: 8,
  },
  ciede2000: { point: cieLab, distance: ciede2000, bits: 6 },
};

/** Nearest entry of a part of the palette by one metric, memoised per colour cell. */
class Nearest implements Matcher {
  private readonly memo = new Map<number, number>();
  private readonly points: Point[];

  constructor(
    entries: readonly { rgb: number }[],
    readonly subset: readonly number[],
    private readonly metric: Metric,
  ) {
    this.points = subset.map((i) => {
      const { rgb } = entries[i];
      return metric.point(rgb >> 16, (rgb >> 8) & 255, rgb & 255);
    });
  }

  find(r: number, g: number, b: number): number {
    const shift = 8 - this.metric.bits;
    const cell = ((r >> shift) << 16) | ((g >> shift) << 8) | (b >> shift);
    let found = this.memo.get(cell);
    if (found === undefined) {
      // The middle of the cell.
      const half = (1 << shift) >> 1;
      const point = this.metric.point(
        ((r >> shift) << shift) + half,
        ((g >> shift) << shift) + half,
        ((b >> shift) << shift) + half,
      );
      let best = Infinity;
      found = this.subset[0];
      for (let k = 0; k < this.points.length; k++) {
        const d = this.metric.distance(point, this.points[k]);
        if (d < best) {
          best = d;
          found = this.subset[k];
        }
      }
      this.memo.set(cell, found);
    }
    return found;
  }
}

export function createMatcher(
  matching: Matching,
  entries: readonly { rgb: number }[],
  subset: readonly number[],
): Matcher {
  return matching === 'gimp' ? new GimpNearest(entries, subset) : new Nearest(entries, subset, METRICS[matching]);
}
