// A piece of a schematic (the clipboard) and the operations on regions: copy, paste, fill, replace, turn, mirror.
// Everything here is pure: operations return a list of changes (`Change`), the history applies them.
import { boxSize, clampBox, type Box } from '../schematic/box';
import { blockIndex, type Schematic } from '../schematic/schematic';
import type { NbtCompound } from '../schematic/nbt';
import { tileEntityAt } from '../schematic/tile-entities';
import { transformBlock } from './orient';

/** Blocks of a copied region, indexed like a schematic: (y * length + z) * width + x. */
export interface Clip {
  width: number;
  height: number;
  length: number;
  blocks: Uint8Array;
  data: Uint8Array;
  /** Tile entity records by cell index. */
  records?: Map<number, NbtCompound>;
}

/** One cell changed: the block index and both states (to apply and to undo). */
export interface Change {
  i: number;
  id: number;
  meta: number;
  oldId: number;
  oldMeta: number;
  /** The tile entity records after and before, when the cell has any. */
  record?: NbtCompound;
  oldRecord?: NbtCompound;
}

const clipIndex = (c: Pick<Clip, 'width' | 'length'>, x: number, y: number, z: number) =>
  (y * c.length + z) * c.width + x;

export function copyBox(s: Schematic, box: Box): Clip | null {
  const b = clampBox(s, box);
  if (!b) return null;
  const { w, h, l } = boxSize(b);
  const clip: Clip = {
    width: w,
    height: h,
    length: l,
    blocks: new Uint8Array(w * h * l),
    data: new Uint8Array(w * h * l),
  };
  for (let y = 0; y < h; y++)
    for (let z = 0; z < l; z++)
      for (let x = 0; x < w; x++) {
        const from = blockIndex(s, b.x0 + x, b.y0 + y, b.z0 + z);
        const to = clipIndex(clip, x, y, z);
        clip.blocks[to] = s.blocks[from];
        clip.data[to] = s.data[from];
        const record = tileEntityAt(s, from);
        if (record) (clip.records ??= new Map()).set(to, record);
      }
  return clip;
}

/**
 * The change that sets a cell, or null when it already holds that. With `keep` the same block keeps its record when none
 * is given (placing and filling); otherwise the cell ends with exactly `record` (pasting, moving, turning).
 */
export function setCell(
  s: Schematic,
  i: number,
  id: number,
  meta: number,
  record?: NbtCompound,
  keep = false,
): Change | null {
  const oldId = s.blocks[i];
  const oldMeta = s.data[i];
  const oldRecord = tileEntityAt(s, i);
  if (oldId === id && oldMeta === meta && (record === oldRecord || (keep && !record))) return null;
  const change: Change = { i, id, meta, oldId, oldMeta };
  if (record) change.record = record;
  if (oldRecord) change.oldRecord = oldRecord;
  return change;
}

export function placeChanges(
  s: Schematic,
  x: number,
  y: number,
  z: number,
  id: number,
  meta: number,
  record?: NbtCompound,
): Change[] {
  if (x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return [];
  const c = setCell(s, blockIndex(s, x, y, z), id, meta, record, true);
  return c ? [c] : [];
}

export function fillChanges(s: Schematic, box: Box, id: number, meta: number, record?: NbtCompound): Change[] {
  const b = clampBox(s, box);
  if (!b) return [];
  const out: Change[] = [];
  for (let y = b.y0; y <= b.y1; y++)
    for (let z = b.z0; z <= b.z1; z++)
      for (let x = b.x0; x <= b.x1; x++) {
        const c = setCell(s, blockIndex(s, x, y, z), id, meta, record, true);
        if (c) out.push(c);
      }
  return out;
}

/**
 * The changes that put a clip with its corner at (x0, y0, z0); cells outside the schematic are dropped. With
 * `skipAir` the air of the clip leaves what is there.
 */
export function pasteChanges(s: Schematic, clip: Clip, x0: number, y0: number, z0: number, skipAir = false): Change[] {
  const out: Change[] = [];
  for (let y = 0; y < clip.height; y++)
    for (let z = 0; z < clip.length; z++)
      for (let x = 0; x < clip.width; x++) {
        const px = x0 + x;
        const py = y0 + y;
        const pz = z0 + z;
        if (px < 0 || py < 0 || pz < 0 || px >= s.width || py >= s.height || pz >= s.length) continue;
        const k = clipIndex(clip, x, y, z);
        if (skipAir && clip.blocks[k] === 0) continue;
        const c = setCell(s, blockIndex(s, px, py, pz), clip.blocks[k], clip.data[k], clip.records?.get(k));
        if (c) out.push(c);
      }
  return out;
}

/** The clip turned by `quarter` quarter turns clockwise seen from above (north up); metas follow. */
export function turnClip(clip: Clip, quarter: number): Clip {
  const q = ((quarter % 4) + 4) % 4;
  let cur = clip;
  for (let n = 0; n < q; n++) {
    const next: Clip = {
      width: cur.length,
      height: cur.height,
      length: cur.width,
      blocks: new Uint8Array(cur.blocks.length),
      data: new Uint8Array(cur.data.length),
    };
    for (let y = 0; y < cur.height; y++)
      for (let z = 0; z < cur.length; z++)
        for (let x = 0; x < cur.width; x++) {
          const from = clipIndex(cur, x, y, z);
          // (x, z) → (length − 1 − z, x)
          const to = clipIndex(next, cur.length - 1 - z, y, x);
          next.blocks[to] = cur.blocks[from];
          const moved = transformBlock(cur.blocks[from], cur.data[from], cur.records?.get(from), { turn: 1 });
          next.data[to] = moved.meta;
          if (moved.record) (next.records ??= new Map()).set(to, moved.record);
        }
    cur = next;
  }
  return cur;
}

/** The clip mirrored across the plane perpendicular to X (`x`) or Z (`z`). */
export function mirrorClip(clip: Clip, axis: 'x' | 'z'): Clip {
  const next: Clip = {
    width: clip.width,
    height: clip.height,
    length: clip.length,
    blocks: new Uint8Array(clip.blocks.length),
    data: new Uint8Array(clip.data.length),
  };
  for (let y = 0; y < clip.height; y++)
    for (let z = 0; z < clip.length; z++)
      for (let x = 0; x < clip.width; x++) {
        const from = clipIndex(clip, x, y, z);
        const to = clipIndex(next, axis === 'x' ? clip.width - 1 - x : x, y, axis === 'z' ? clip.length - 1 - z : z);
        next.blocks[to] = clip.blocks[from];
        const moved = transformBlock(clip.blocks[from], clip.data[from], clip.records?.get(from), { mirror: axis });
        next.data[to] = moved.meta;
        if (moved.record) (next.records ??= new Map()).set(to, moved.record);
      }
  return next;
}

/**
 * Moves the content of a box (already cut to the schematic) by (dx, dy, dz) cells: the cells it leaves become air, the
 * cells it comes to take its blocks with their records. With `skipAir` its air leaves what is there.
 */
export function moveChanges(s: Schematic, b: Box, dx: number, dy: number, dz: number, skipAir: boolean): Change[] {
  const clip = copyBox(s, b);
  if (!clip) return [];
  const final = new Map<number, { id: number; meta: number; record?: NbtCompound }>();
  for (let y = b.y0; y <= b.y1; y++)
    for (let z = b.z0; z <= b.z1; z++)
      for (let x = b.x0; x <= b.x1; x++) final.set(blockIndex(s, x, y, z), { id: 0, meta: 0 });
  for (let y = 0; y < clip.height; y++)
    for (let z = 0; z < clip.length; z++)
      for (let x = 0; x < clip.width; x++) {
        const px = b.x0 + dx + x;
        const py = b.y0 + dy + y;
        const pz = b.z0 + dz + z;
        if (px < 0 || py < 0 || pz < 0 || px >= s.width || py >= s.height || pz >= s.length) continue;
        const k = clipIndex(clip, x, y, z);
        if (skipAir && clip.blocks[k] === 0) continue;
        final.set(blockIndex(s, px, py, pz), { id: clip.blocks[k], meta: clip.data[k], record: clip.records?.get(k) });
      }
  const changes: Change[] = [];
  for (const [i, v] of final) {
    const c = setCell(s, i, v.id, v.meta, v.record);
    if (c) changes.push(c);
  }
  return changes;
}

/**
 * Changes a region in place: it is cleared, and the transformed copy is put with its corner where the region's corner
 * was (cut to the schematic). Returns the changes and the box the copy now fills.
 */
export function transformRegionChanges(
  s: Schematic,
  box: Box,
  transform: (clip: Clip) => Clip,
): { changes: Change[]; box: Box } | null {
  const b = clampBox(s, box);
  const clip = b && copyBox(s, b);
  if (!b || !clip) return null;
  const moved = transform(clip);
  const final = new Map<number, { id: number; meta: number; record?: NbtCompound }>();
  for (let y = b.y0; y <= b.y1; y++)
    for (let z = b.z0; z <= b.z1; z++)
      for (let x = b.x0; x <= b.x1; x++) final.set(blockIndex(s, x, y, z), { id: 0, meta: 0 });
  for (let y = 0; y < moved.height; y++)
    for (let z = 0; z < moved.length; z++)
      for (let x = 0; x < moved.width; x++) {
        const px = b.x0 + x;
        const py = b.y0 + y;
        const pz = b.z0 + z;
        if (px >= s.width || py >= s.height || pz >= s.length) continue;
        const k = clipIndex(moved, x, y, z);
        final.set(blockIndex(s, px, py, pz), {
          id: moved.blocks[k],
          meta: moved.data[k],
          record: moved.records?.get(k),
        });
      }
  const changes: Change[] = [];
  for (const [i, v] of final) {
    const c = setCell(s, i, v.id, v.meta, v.record);
    if (c) changes.push(c);
  }
  return {
    changes,
    box: {
      x0: b.x0,
      y0: b.y0,
      z0: b.z0,
      x1: Math.min(s.width - 1, b.x0 + moved.width - 1),
      y1: Math.min(s.height - 1, b.y0 + moved.height - 1),
      z1: Math.min(s.length - 1, b.z0 + moved.length - 1),
    },
  };
}

/** The box that holds every changed cell (null when there are none). */
export function changesBox(s: Pick<Schematic, 'width' | 'length'>, changes: readonly Change[]): Box | null {
  if (changes.length === 0) return null;
  const W = s.width;
  const L = s.length;
  const b: Box = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
  for (const { i } of changes) {
    const x = i % W;
    const z = Math.floor(i / W) % L;
    const y = Math.floor(i / (W * L));
    if (x < b.x0) b.x0 = x;
    if (x > b.x1) b.x1 = x;
    if (y < b.y0) b.y0 = y;
    if (y > b.y1) b.y1 = y;
    if (z < b.z0) b.z0 = z;
    if (z > b.z1) b.z1 = z;
  }
  return b;
}
