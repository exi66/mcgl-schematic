// Tile entity records of a schematic (format: TILE-ENTITIES.md).
//
// A record belongs to the block that stood in its cell when it was read or put there: a record whose cell holds another
// block or meta now is ignored. The editor moves records along with their blocks (setTileEntity); whatever else changes
// blocks in place needs to know nothing about them.

import { COMPOUND_TAGS, TAG, type NbtCompound } from './nbt';

interface Cells {
  width: number;
  height: number;
  length: number;
  blocks: Uint8Array;
  data: Uint8Array;
  tileEntities: NbtCompound[];
}

/** id and meta of the cell a record was made for. */
const PLACED = new WeakMap<NbtCompound, number>();
/** Cell index → record, per list of records. */
const INDEX = new WeakMap<NbtCompound[], Map<number, NbtCompound>>();

function cellOf(s: Cells, te: NbtCompound): number {
  const { x, y, z } = te;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') return -1;
  if (x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return -1;
  return (y * s.length + z) * s.width + x;
}

const block = (s: Cells, i: number): number => (s.blocks[i] << 8) | s.data[i];

/** Remembers which block each record belongs to. Call once, before the blocks can change. */
export function bindTileEntities(s: Cells): void {
  for (const te of s.tileEntities) {
    const i = cellOf(s, te);
    if (i >= 0) PLACED.set(te, block(s, i));
  }
}

function indexOf(s: Cells): Map<number, NbtCompound> {
  let map = INDEX.get(s.tileEntities);
  if (!map) {
    map = new Map();
    for (const te of s.tileEntities) {
      const i = cellOf(s, te);
      if (i >= 0) map.set(i, te);
    }
    INDEX.set(s.tileEntities, map);
  }
  return map;
}

const stillThere = (s: Cells, te: NbtCompound, i: number): boolean => (PLACED.get(te) ?? block(s, i)) === block(s, i);

/** The record of a cell index, if the cell still holds the block it was made for. */
export function tileEntityAt(s: Cells, i: number): NbtCompound | undefined {
  if (s.tileEntities.length === 0) return undefined;
  const te = indexOf(s).get(i);
  return te && stillThere(s, te, i) ? te : undefined;
}

/** The records that still belong to their blocks (what a saved file gets). */
export function liveTileEntities(s: Cells): NbtCompound[] {
  return s.tileEntities.filter((te) => {
    const i = cellOf(s, te);
    return i >= 0 && stillThere(s, te, i);
  });
}

/** The record as it would be in another cell: a copy with those coordinates and the same tags. */
export function movedRecord(te: NbtCompound, x: number, y: number, z: number): NbtCompound {
  const moved = { ...te, x, y, z };
  COMPOUND_TAGS.set(moved, { ...COMPOUND_TAGS.get(te), x: TAG.Int, y: TAG.Int, z: TAG.Int });
  return moved;
}

/** Puts a record into a cell (for the block there now), or takes the cell's record away. */
export function setTileEntity(s: Cells, i: number, te: NbtCompound | undefined): void {
  if (!te && s.tileEntities.length === 0) return;
  const map = indexOf(s);
  const old = map.get(i);
  if (old) s.tileEntities.splice(s.tileEntities.indexOf(old), 1);
  map.delete(i);
  if (!te) return;
  const x = i % s.width,
    z = Math.floor(i / s.width) % s.length,
    y = Math.floor(i / (s.width * s.length));
  const own = te.x === x && te.y === y && te.z === z ? te : movedRecord(te, x, y, z);
  s.tileEntities.push(own);
  map.set(i, own);
  PLACED.set(own, block(s, i));
}

export const teString = (te: NbtCompound | undefined, key: string): string | undefined => {
  const v = te?.[key];
  return typeof v === 'string' ? v : undefined;
};

export const teNumber = (te: NbtCompound | undefined, key: string): number | undefined => {
  const v = te?.[key];
  return typeof v === 'number' ? v : undefined;
};

/** Side names of the records, in the order of the side numbers (0 down … 5 east). */
const SIDES = ['down', 'up', 'north', 'south', 'west', 'east'];

/** The side number of a record's side name. */
export function teSide(te: NbtCompound | undefined, key: string): number | undefined {
  const i = SIDES.indexOf(teString(te, key) ?? '');
  return i < 0 ? undefined : i;
}

/**
 * The model rotation of a record's `facing`: the same numbers as block metas that turn a model (2 north, 3 south,
 * 4 west, 5 east).
 */
export function teFacing(te: NbtCompound | undefined): number | undefined {
  const s = teSide(te, 'facing');
  return s === undefined || s < 2 ? undefined : s;
}
