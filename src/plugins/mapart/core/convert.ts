import { brightnessLevels } from './color/colors';
import { KERNELS, THRESHOLDS, diffuse } from './dither/dither';
import { floydSteinberg, positioned, type DitherInput, type Matcher } from './dither/gimp';
import { createMatcher, type Matching } from './color/metrics';
import { toOklab, type Lab } from './color/oklab';

// Picture → map: every pixel gets a colour of the palette, see `convert`. What "the nearest colour" is: metrics.ts;
// the ditherings: gimp.ts (GIMP's own) and dither.ts. There is also a limit on the number of colours.
//
// The map is flat: all blocks are at one height, so every block shows its colour at the base brightness. The only
// exception is a block next to a pixel without a block (see `convert`). A map with height differences, where the
// shade of a block depends on the height of its neighbour, is possible too: see README.md in this folder.

export { MATCHINGS, type Matching } from './color/metrics';

/** In the order of the menu: none, GIMP's (as in its dialog), error diffusion, patterns and noise. */
export const DITHER_GROUPS = {
  gimp: ['fs', 'fs-low', 'positioned'],
  diffusion: ['diffusion', 'atkinson', 'jjn', 'stucki', 'burkes', 'sierra'],
  pattern: ['bayer2', 'bayer4', 'ordered', 'blue', 'noise'],
} as const;
export const DITHERS = ['none', ...DITHER_GROUPS.gimp, ...DITHER_GROUPS.diffusion, ...DITHER_GROUPS.pattern] as const;
export type Dither = (typeof DITHERS)[number];

export interface ConvertOptions {
  matching: Matching;
  dither: Dither;
  /** How strong the dither is, 0…100 (100 when left out). */
  strength?: number;
  /** How many palette colours to use (0 — all). */
  maxColors: number;
}

/** The brightness levels of the client's minimap: a column as high as its neighbour, and one higher than it. */
export const SHADE_LEVEL = { base: 12, light: 14 } as const;

/** A colour of the map: a palette colour at one shade. */
export interface PaletteEntry {
  /** Index into the colours the set was made of. */
  color: number;
  /** The light shade (the block is higher than its neighbour); else the base one. */
  light: boolean;
  /** What it looks like on the map, 0xRRGGBB. */
  rgb: number;
  lab: Lab;
}

/** A pixel that gets no block: transparent in the picture (air in the schematic, black on the map). */
export const EMPTY_CELL = 0xffff;
/** Pixels with less opacity than this are air. */
const MIN_ALPHA = 128;

/**
 * The colours a map can be drawn with: entries 2c and 2c+1 are the light and the base shade of colour c. Built once,
 * reused while only the picture or the settings change.
 */
export class PaletteSet {
  readonly entries: PaletteEntry[] = [];
  private readonly finders = new Map<string, Matcher>();
  private spreadValue = -1;

  /** `colors`: 0xRRGGBB of every enabled palette colour. */
  constructor(readonly colors: readonly number[]) {
    colors.forEach((rgb, color) => {
      const levels = brightnessLevels(rgb);
      for (const light of [true, false]) {
        const shown = levels[light ? SHADE_LEVEL.light : SHADE_LEVEL.base];
        this.entries.push({ color, light, rgb: shown, lab: toOklab(shown) });
      }
    });
  }

  /** Nearest-entry lookup over the kept colours (null — all), in the light or in the base shade. */
  nearest(kept: ReadonlySet<number> | null, light: boolean, matching: Matching = 'nearest'): Matcher {
    const key = `${kept ? [...kept].sort((a, b) => a - b).join(',') : '*'}/${light}/${matching}`;
    let f = this.finders.get(key);
    if (!f) {
      const subset: number[] = [];
      this.entries.forEach((e, i) => {
        if ((!kept || kept.has(e.color)) && e.light === light) subset.push(i);
      });
      f = createMatcher(matching, this.entries, subset);
      this.finders.set(key, f);
      if (this.finders.size > 24) this.finders.delete(this.finders.keys().next().value!);
    }
    return f;
  }

  /** How far apart the colours are, for the strength of the dither (RGB, mean distance to the nearest other colour). */
  get spread(): number {
    if (this.spreadValue >= 0) return this.spreadValue;
    const shown = this.entries.filter((e) => !e.light);
    let sum = 0;
    for (let i = 0; i < shown.length; i++) {
      let best = Infinity;
      for (let j = 0; j < shown.length; j++) {
        if (i === j) continue;
        const a = shown[i].rgb;
        const b = shown[j].rgb;
        const d =
          ((a >> 16) - (b >> 16)) ** 2 + (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
        if (d < best) best = d;
      }
      sum += Math.sqrt(best);
    }
    this.spreadValue = shown.length > 1 ? Math.min(48, Math.max(6, (sum / shown.length) * 0.7)) : 0;
    return this.spreadValue;
  }
}

export interface ConvertResult {
  width: number;
  height: number;
  entries: readonly PaletteEntry[];
  /** Per pixel: the index of the entry in `entries`, or `EMPTY_CELL` for no block. */
  cells: Uint16Array;
  /** How many palette colours the picture uses. */
  colorsUsed: number;
  /** How many blocks the map has (the pixels that are not transparent). */
  blocks: number;
}

const clampByte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

/** The colours of the picture, and which pixels are transparent (they get no block). */
function readPixels(src: Uint8ClampedArray, n: number): { rgb: Uint8ClampedArray; empty: Uint8Array } {
  const rgb = new Uint8ClampedArray(n * 3);
  const empty = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    rgb[i * 3] = src[i * 4];
    rgb[i * 3 + 1] = src[i * 4 + 1];
    rgb[i * 3 + 2] = src[i * 4 + 2];
    if (src[i * 4 + 3] < MIN_ALPHA) empty[i] = 1;
  }
  return { rgb, empty };
}

/** The colours to keep when only `count` of them are used: the ones the picture needs most. */
function keepMostUsed(
  rgb: Uint8ClampedArray,
  empty: Uint8Array,
  n: number,
  set: PaletteSet,
  count: number,
  matching: Matching,
): Set<number> {
  const finder = set.nearest(null, false, matching);
  const weight = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    if (empty[i]) continue;
    const c = set.entries[finder.find(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2])].color;
    weight.set(c, (weight.get(c) ?? 0) + 1);
  }
  const top = [...weight].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, count);
  return new Set(top.map(([c]) => c));
}

/**
 * Turns RGBA pixels (row after row, x to the right, z down) into entries of the palette set. Returns null when the
 * set has no colours.
 *
 * A transparent pixel gets no block (`EMPTY_CELL`). On the map a column without a block counts as the lowest one, so
 * the pixel whose neighbour (x-1, z+1) is such a column is drawn in the light shade, as the game does it.
 */
export function convert(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  set: PaletteSet,
  opts: ConvertOptions,
): ConvertResult | null {
  if (set.entries.length === 0) return null;
  const n = width * height;
  const { rgb, empty } = readPixels(src, n);
  const cells = new Uint16Array(n).fill(EMPTY_CELL);
  /** The neighbour (x-1, z+1) has no block. */
  const emptyNeighbour = (x: number, y: number) => x > 0 && y < height - 1 && empty[(y + 1) * width + x - 1] === 1;

  let kept: Set<number> | null = null;
  if (opts.maxColors > 0 && opts.maxColors < set.colors.length) {
    kept = keepMostUsed(rgb, empty, n, set, opts.maxColors, opts.matching);
  }

  const base = set.nearest(kept, false, opts.matching);
  const light = set.nearest(kept, true, opts.matching);
  const matcherAt = (x: number, y: number) => (emptyNeighbour(x, y) ? light : base);
  const input: DitherInput = { width, height, rgb, empty, entries: set.entries, matcherAt, cells };
  const { dither } = opts;
  const strength = (opts.strength ?? 100) / 100;
  if (dither === 'positioned') positioned(input, strength);
  else if (dither === 'fs' || dither === 'fs-low') floydSteinberg(input, dither === 'fs-low', base.subset, strength);
  else if (dither !== 'none' && dither in KERNELS) diffuse(input, KERNELS[dither as keyof typeof KERNELS], strength);
  else {
    // A pattern shifts the colour before it is matched, as far as the palette colours are apart.
    const threshold = dither === 'none' ? null : THRESHOLDS[dither as keyof typeof THRESHOLDS];
    const spread = threshold ? set.spread * strength : 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (empty[i]) continue;
        const o = threshold ? threshold(x, y) * spread : 0;
        cells[i] = matcherAt(x, y).find(
          clampByte(rgb[i * 3] + o),
          clampByte(rgb[i * 3 + 1] + o),
          clampByte(rgb[i * 3 + 2] + o),
        );
      }
    }
  }

  const used = new Set<number>();
  let blocks = 0;
  for (let i = 0; i < n; i++) {
    if (cells[i] === EMPTY_CELL) continue;
    blocks++;
    used.add(set.entries[cells[i]].color);
  }
  return { width, height, entries: set.entries, cells, colorsUsed: used.size, blocks };
}

/** The picture as the map shows it: RGBA, one pixel per cell. */
export function previewPixels(r: ConvertResult): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(r.width * r.height * 4);
  for (let i = 0; i < r.cells.length; i++) {
    // No block: black, as on the map.
    const rgb = r.cells[i] === EMPTY_CELL ? 0 : r.entries[r.cells[i]].rgb;
    out[i * 4] = (rgb >> 16) & 255;
    out[i * 4 + 1] = (rgb >> 8) & 255;
    out[i * 4 + 2] = rgb & 255;
    out[i * 4 + 3] = 255;
  }
  return out;
}
