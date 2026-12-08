// Helpers the block definitions are written with, and the table they are put in.
import { rgb, type Rgb } from '../render/biome';
import type { Side, BlockDef } from './types';

export const all = (t: number) => () => t;
export const topBottom = (top: number, bottom: number, side: number) => (s: Side) =>
  s === 1 ? top : s === 0 ? bottom : side;

/**
 * Colour per meta that the client multiplies a block's texture by (the colour multiplier of the block class; the
 * integers are copied from it as they are).
 */
export const palette = (hex: number[]): ((meta: number) => Rgb | undefined) => {
  const colors = hex.map(rgb);
  return (m) => colors[m];
};
// Brick 45: the texture is grey-white, the colour comes from the meta.
export const BRICK_TINT = palette([
  16777215, 16777215, 16711680, 65280, 7357477, 255, 9189820, 3968688, 8421504, 4210752, 14388148, 8639516, 15197994,
  9419252, 11560152, 15113780, 11579568,
]);
// Toned glass 154.
export const TONED_TINT = palette([
  6184542, 7357477, 16711680, 15113780, 15197994, 65280, 8639516, 9419252, 3968688, 255, 9189820, 11560152, 14388148,
  12698049, 15395562, 15395562,
]);
// Energy field 229 (past the table the client takes the first colour).
export const FIELD_TINT = palette([
  65535, 7357477, 16711680, 15113780, 15197994, 65280, 8639516, 9419252, 3968688, 255, 9189820, 11560152, 14388148,
  12698049,
]);
// Double slab 121 and slab 122 of colour.
export const COLOR_SLAB_TINT = palette([
  2236962, 16711680, 65280, 7357477, 255, 9189820, 3968688, 8421504, 4210752, 14388148, 8639516, 15197994, 9419252,
  11560152, 15113780, 16777215,
]);
// Coloured leaves 219 (all 16 metas) and 210 (the low 3 bits).
export const LEAVES_TINT = palette([
  2293538, 8639516, 15197994, 15113780, 7357477, 3355443, 7829367, 11184810, 16777215, 9419252, 3968688, 4474111,
  9189820, 13450103, 16729156, 16752568,
]);
export const LEAVES_LIVE_TINT = palette([7829367, 9419252, 9189820, 16729156, 16752568, 16777215, 15197994, 0]);

/** Sandstone 24 (the texture slots of one column: 944 top, 960+meta sides, 976 bottom). */
export function sandstoneTex(s: number, m: number): number {
  if (m === 3 || m === 4 || m === 5) return 960 + m;
  if (s !== 1 && (s !== 0 || (m !== 1 && m !== 2)) && m !== 6) return s === 0 ? 976 : 960 + m;
  return 944;
}

/** Planks 5: oak 784 and the other kinds in three rows. */
export function planksTex(m: number): number {
  if (m >= 1 && m <= 4) return 784 + m;
  if (m >= 5 && m <= 9) return 784 + 16 + m - 5;
  if (m >= 10 && m <= 14) return 784 + 32 + m - 10;
  return 784;
}

/** Stone slabs 44, 43 (double) and 99 (upper): the material by meta, taken from the blocks it is made of. */
export function slabTex(s: number, m: number): number {
  switch (m) {
    case 0:
      return s > 1 ? 5 : 6;
    case 1:
      return s === 1 ? 944 : s === 0 ? 976 : 960;
    case 2:
      return 784;
    case 3:
      return 16;
    case 4:
      return 7;
    case 5:
      return 1008;
    case 6:
      return 277;
    case 7:
    case 8:
    case 9:
    case 10:
      return planksTex(m - 6);
    case 11:
      return 435;
    case 12:
      return 6;
    case 13:
      return 215;
    case 14:
      return sandstoneTex(s, 3);
    default:
      return 7;
  }
}

export const PARTICLESPRAY_MODELS: Record<number, string> = {
  1: 'nuclearcontainer',
  2: 'crusher',
  3: 'powertransmitter',
  4: 'factory/node-1', // контейнер для сырья ур.1
  5: 'factory/factory-1', // фабрика ур.1
  6: 'factory/node-2',
  7: 'factory/factory-2',
  8: 'factory/node-3',
  9: 'factory/factory-3',
  10: 'drawtable', // проектировочный стол
  11: 'drawtable',
  12: 'concrete_mixer/v2', // бетономешалка
  // In the world a wooden barrel is 13 (the wood is in the tile entity) and a metal one is 14; 13…18 are the metas of
  // the items, and 15…18 are kept for schematics made with them.
  13: 'barrel/barrel1_squad',
  14: 'barrel/metal',
  15: 'barrel/barrel3_squad',
  16: 'barrel/barrel4_squad',
  17: 'barrel/barrel5_squad',
  18: 'barrel/metal',
};

/** Half a block towards a side (2…5): where a model shared by two cells stands. */
export function halfStep(side: number | undefined): { dx?: number; dz?: number } {
  if (side === 2) return { dz: -0.5 };
  if (side === 3) return { dz: 0.5 };
  if (side === 4) return { dx: -0.5 };
  if (side === 5) return { dx: 0.5 };
  return {};
}

/**
 * Furnace 61 (62 — burning). Meta 0..7: ordinary furnace, front = meta (0 → +Z); meta ≥ 8: electric furnace,
 * front = meta & 7. Without the tile entity the furnace is drawn idle (62 — lit).
 */
export function furnaceTex(lit: boolean) {
  return (s: Side, m: number) => {
    if (m >> 3 > 0) {
      if (s === 0 || s === 1) return 98;
      const f = m & 7;
      if (f > 0) return s === f ? (lit ? 97 : 81) : 82;
      return s === 3 ? (lit ? 97 : 81) : 82;
    }
    if (s === 0 || s === 1) return 62;
    if (m > 0) return s === m ? (lit ? 61 : 44) : 45;
    return s === 3 ? (lit ? 61 : 44) : 45;
  };
}

export function pistonTex(front: number) {
  // side == facing → front, opposite → back (109), other → side (108). Facing = meta & 7.
  return (s: Side, m: number) => {
    const facing = m & 7;
    if (facing > 5) return front;
    if (s === facing) return (m & 8) !== 0 ? 110 : front;
    return s === [1, 0, 3, 2, 5, 4][facing] ? 109 : 108;
  };
}

export function repeaterTex(on: boolean) {
  return (s: Side) => (s === 0 ? (on ? 99 : 115) : s === 1 ? (on ? 147 : 131) : 5);
}

const blocks = new Map<number, BlockDef>();
/** Every block of the pool by id, filled by `def()` while the files of `defs/` are loaded. */
export const BLOCKS: ReadonlyMap<number, BlockDef> = blocks;

/** Adds a block to the pool (a later one with the same id replaces the earlier). */
export function def(d: Omit<BlockDef, 'opaque' | 'pass'> & Partial<Pick<BlockDef, 'opaque' | 'pass'>>): void {
  blocks.set(d.id, { opaque: d.render === 'cube', pass: 'solid', ...d });
}
