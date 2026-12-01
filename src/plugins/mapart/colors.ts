import table from './colors.json';

// Block colours of the client's minimap. For a block the client takes the average of four pixels along the diagonal
// of the top-face tile of terrain.png (or the block's own tint, e.g. grass at the default temperature and humidity —
// there are no biomes on the map) and an opacity: 0 for plants and the like (they are not on the map), 1 for solid
// blocks, in between for water, ice and glass. A few blocks (torches, glass, quartz…) have fixed colours.
// colors.json is that table for every block id: `[rgb, opacity, { meta: [rgb, opacity] }]`, the last part only
// for blocks whose colour depends on the metadata. It is taken as is: the atlas of the viewer is not used.

type Entry = readonly [number, number] | readonly [number, number, Record<string, readonly [number, number]>];
const COLORS = table as unknown as Record<string, Entry>;

export interface BlockColor {
  /** 0xRRGGBB. */
  rgb: number;
  /** 0 — not drawn on the map, 1 — hides everything below. */
  opacity: number;
}

const AIR: BlockColor = { rgb: 0, opacity: 0 };
const cache = new Map<number, BlockColor>();

/** Colour and opacity of a block. Blocks the client has no entry for (doors, air) are not drawn. */
export function blockColor(id: number, meta: number): BlockColor {
  const key = id * 256 + meta;
  let c = cache.get(key);
  if (!c) {
    const e = COLORS[id];
    const m = e?.[2]?.[meta];
    const v = m ?? e;
    c = v ? { rgb: v[0], opacity: v[1] } : AIR;
    cache.set(key, c);
  }
  return c;
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
const levelCache = new Map<number, Int32Array>();

/**
 * The colour at each of the 16 brightness levels (0 dark … 15 full): the luma of the colour is spread over 15 steps,
 * the chroma stays (YUV round trip, as the client does it). Packed as 0xRRGGBB.
 */
export function brightnessLevels(rgb: number): Int32Array {
  let levels = levelCache.get(rgb);
  if (levels) return levels;
  levels = new Int32Array(16);
  const r = (rgb >> 16) & 255;
  const g = (rgb >> 8) & 255;
  const b = rgb & 255;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const u = (b - luma) * 0.565;
  const v = (r - luma) * 0.713;
  const step = luma / 15;
  for (let n = 0; n < 16; n++) {
    const y = n * step;
    const rr = Math.trunc(clamp255(y + 1.403 * v));
    const gg = Math.trunc(clamp255(y - 0.344 * u - 0.714 * v));
    const bb = Math.trunc(clamp255(y + 1.77 * u));
    levels[n] = (rr << 16) | (gg << 8) | bb;
  }
  levelCache.set(rgb, levels);
  return levels;
}
