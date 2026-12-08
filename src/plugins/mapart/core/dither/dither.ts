import type { DitherInput } from './gimp';

// Ditherings that do not come from GIMP, in plain sRGB: error diffusion (the classic kernels, every row left to right)
// and patterns, which shift the colour of a pixel before it is matched. `strength` is 0…1.

/** [dx, dy, share] of the error that goes to a neighbour. */
type Kernel = readonly (readonly [number, number, number])[];

/** A kernel written as rows of weights: the pixel itself is in the middle of the first row. */
function kernel(divisor: number, ...rows: number[][]): Kernel {
  const middle = rows[0].length >> 1;
  return rows.flatMap((row, dy) =>
    row.flatMap((weight, x) => (weight ? [[x - middle, dy, weight / divisor] as const] : [])),
  );
}

export const KERNELS = {
  /** Floyd–Steinberg. */
  diffusion: kernel(16, [0, 0, 7], [3, 5, 1]),
  /** Bill Atkinson's: passes on only 6/8 of the error. */
  atkinson: kernel(8, [0, 0, 0, 1, 1], [0, 1, 1, 1, 0], [0, 0, 1, 0, 0]),
  /** Jarvis, Judice and Ninke. */
  jjn: kernel(48, [0, 0, 0, 7, 5], [3, 5, 7, 5, 3], [1, 3, 5, 3, 1]),
  stucki: kernel(42, [0, 0, 0, 8, 4], [2, 4, 8, 4, 2], [1, 2, 4, 2, 1]),
  burkes: kernel(32, [0, 0, 0, 8, 4], [2, 4, 8, 4, 2]),
  sierra: kernel(32, [0, 0, 0, 5, 3], [2, 4, 5, 4, 2], [0, 2, 3, 2, 0]),
} satisfies Record<string, Kernel>;

export function diffuse(input: DitherInput, weights: Kernel, strength: number): void {
  const { width, height, rgb, empty, entries, matcherAt, cells } = input;
  // The errors carried into this row and the two below it.
  const rows = [0, 1, 2].map(() => new Float32Array(width * 3));
  const want = [0, 0, 0];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (empty[i]) continue;
      for (let c = 0; c < 3; c++) want[c] = Math.max(0, Math.min(255, rgb[i * 3 + c] + rows[0][x * 3 + c]));
      const found = matcherAt(x, y).find(Math.round(want[0]), Math.round(want[1]), Math.round(want[2]));
      cells[i] = found;
      const shown = entries[found].rgb;
      for (let c = 0; c < 3; c++) {
        const e = (want[c] - ((shown >> (16 - c * 8)) & 255)) * strength;
        for (const [dx, dy, share] of weights) {
          const to = x + dx;
          if (to >= 0 && to < width) rows[dy][to * 3 + c] += e * share;
        }
      }
    }
    rows.push(rows.shift()!.fill(0));
  }
}

/** A tiled map of thresholds, values -0.5…0.5. */
export type Threshold = (x: number, y: number) => number;

/** The Bayer matrix of side 2, 4 or 8, row after row, values 0…side²-1. */
export function bayer(side: 2 | 4 | 8): Uint8Array {
  const bits = Math.log2(side);
  return Uint8Array.from({ length: side * side }, (_, i) => {
    const x = i % side;
    const y = (i / side) | 0;
    let v = 0;
    // The lowest bit of the position gives the highest bits of the value.
    for (let bit = 0; bit < bits; bit++) v = (v << 2) | ((((x ^ y) >> bit) & 1) << 1) | ((y >> bit) & 1);
    return v;
  });
}

function tiled(map: ArrayLike<number>, side: number): Threshold {
  return (x, y) => (map[(y % side) * side + (x % side)] + 0.5) / map.length - 0.5;
}

const BLUE_SIDE = 32;

/**
 * Blue noise: an order of the cells of a tile in which every next one is as far as possible from the ones before it
 * (the "void" step of the void-and-cluster method, without a starting pattern).
 */
function blueNoise(): Uint16Array {
  const size = BLUE_SIDE * BLUE_SIDE;
  const rank = new Uint16Array(size);
  // How crowded every cell is: a sum of gaussians of the taken cells, around the edges of the tile. The tiny start
  // values break the ties, always the same way.
  const crowd = Float64Array.from({ length: size }, (_, i) => hash(i, 1) * 1e-6);
  const taken = new Uint8Array(size);
  for (let n = 0; n < size; n++) {
    let at = -1;
    for (let i = 0; i < size; i++) if (!taken[i] && (at < 0 || crowd[i] < crowd[at])) at = i;
    taken[at] = 1;
    rank[at] = n;
    for (let i = 0; i < size; i++) {
      const dx = Math.abs((i % BLUE_SIDE) - (at % BLUE_SIDE));
      const dy = Math.abs(((i / BLUE_SIDE) | 0) - ((at / BLUE_SIDE) | 0));
      const d = Math.min(dx, BLUE_SIDE - dx) ** 2 + Math.min(dy, BLUE_SIDE - dy) ** 2;
      crowd[i] += Math.exp(-d / (2 * 1.5 ** 2));
    }
  }
  return rank;
}

/** A random-looking number 0…1 of a position, the same every time. */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 0x8da6b343) ^ Math.imul(y + 1, 0xd8163841);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 0xffffffff;
}

let blue: Threshold | null = null;

export const THRESHOLDS = {
  bayer2: tiled(bayer(2), 2),
  bayer4: tiled(bayer(4), 4),
  /** Bayer 8×8 (the name is the one in the saved settings). */
  ordered: tiled(bayer(8), 8),
  blue: ((x, y) => (blue ??= tiled(blueNoise(), BLUE_SIDE))(x, y)) as Threshold,
  noise: ((x, y) => hash(x, y) - 0.5) as Threshold,
} satisfies Record<string, Threshold>;
