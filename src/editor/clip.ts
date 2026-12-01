// A piece of a schematic (the clipboard) and the operations on regions: copy, paste, fill, replace, turn, mirror.
// Everything here is pure: operations return a list of changes (`Change`), the history applies them.
import { blockIndex, type Schematic } from '../schematic/schematic';
import { transformMeta } from './meta';

/** A box of cells, both corners inclusive. */
export interface Box {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

/** Blocks of a copied region, indexed like a schematic: (y * length + z) * width + x. */
export interface Clip {
  width: number;
  height: number;
  length: number;
  blocks: Uint8Array;
  data: Uint8Array;
}

/** One cell changed: the block index and both states (to apply and to undo). */
export interface Change {
  i: number;
  id: number;
  meta: number;
  oldId: number;
  oldMeta: number;
}

/** A box from two corner cells in any order. */
export function boxOf(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): Box {
  return {
    x0: Math.min(a.x, b.x),
    y0: Math.min(a.y, b.y),
    z0: Math.min(a.z, b.z),
    x1: Math.max(a.x, b.x),
    y1: Math.max(a.y, b.y),
    z1: Math.max(a.z, b.z),
  };
}

export const wholeBox = (s: Pick<Schematic, 'width' | 'height' | 'length'>): Box => ({
  x0: 0,
  y0: 0,
  z0: 0,
  x1: s.width - 1,
  y1: s.height - 1,
  z1: s.length - 1,
});

/** The box cut to the schematic; null when nothing of it is inside. */
export function clampBox(s: Pick<Schematic, 'width' | 'height' | 'length'>, b: Box): Box | null {
  const c = {
    x0: Math.max(0, b.x0),
    y0: Math.max(0, b.y0),
    z0: Math.max(0, b.z0),
    x1: Math.min(s.width - 1, b.x1),
    y1: Math.min(s.height - 1, b.y1),
    z1: Math.min(s.length - 1, b.z1),
  };
  return c.x0 > c.x1 || c.y0 > c.y1 || c.z0 > c.z1 ? null : c;
}

export const boxSize = (b: Box) => ({ w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1, l: b.z1 - b.z0 + 1 });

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
      }
  return clip;
}

/** The change that sets a cell, or null when it already holds that block. */
function setCell(s: Schematic, i: number, id: number, meta: number): Change | null {
  const oldId = s.blocks[i];
  const oldMeta = s.data[i];
  return oldId === id && oldMeta === meta ? null : { i, id, meta, oldId, oldMeta };
}

export function placeChanges(s: Schematic, x: number, y: number, z: number, id: number, meta: number): Change[] {
  if (x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return [];
  const c = setCell(s, blockIndex(s, x, y, z), id, meta);
  return c ? [c] : [];
}

export function fillChanges(s: Schematic, box: Box, id: number, meta: number): Change[] {
  const b = clampBox(s, box);
  if (!b) return [];
  const out: Change[] = [];
  for (let y = b.y0; y <= b.y1; y++)
    for (let z = b.z0; z <= b.z1; z++)
      for (let x = b.x0; x <= b.x1; x++) {
        const c = setCell(s, blockIndex(s, x, y, z), id, meta);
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
        const c = setCell(s, blockIndex(s, px, py, pz), clip.blocks[k], clip.data[k]);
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
          next.data[to] = transformMeta(cur.blocks[from], cur.data[from], { turn: 1 });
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
        next.data[to] = transformMeta(clip.blocks[from], clip.data[from], { mirror: axis });
      }
  return next;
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
  const final = new Map<number, { id: number; meta: number }>();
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
        final.set(blockIndex(s, px, py, pz), { id: moved.blocks[k], meta: moved.data[k] });
      }
  const changes: Change[] = [];
  for (const [i, v] of final) {
    const c = setCell(s, i, v.id, v.meta);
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
