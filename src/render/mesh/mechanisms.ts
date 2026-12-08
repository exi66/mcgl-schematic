// Rails and tripwire, ported from the game client's renderer (render types 9, 28 and 29). Geometry is written as
// the client writes it: flat quads at fixed heights, both windings, UVs from the 16-px tile of the texture slot.

import { box } from '../../blocks/shape';
import { tileX, tileY } from '../atlas';
import { drawBox } from './faces';
import type { GeoBuilder } from './geometry';
import type { Voxels } from '../../schematic/voxels';

const A = 512;

/**
 * Tripwire threads are drawn pink: in the game the thread is a hair-thin line whose tile (173) is fully transparent
 * in the atlas, so a schematic shows nothing. The viewer draws it on an opaque white tile (snow, 66) with a pink
 * vertex tint and twice the width — a deliberate difference from the client.
 */
const THREAD_TINT: [number, number, number] = [1, 0.25, 0.7];
const THREAD_TILE = 66;
const THREAD_WIDTH = 0.0625;

export const TRIPWIRE_HOOK = 198;
export const TRIPWIRE = 199;

/** A quad drawn from both sides (the client emits the four corners twice, in opposite order). */
function quad2(g: GeoBuilder, p: [number, number, number, number, number][]): void {
  for (const [x, y, z, u, v] of p) g.vertex(x, y, z, u, v);
  for (let i = 3; i >= 0; i--) g.vertex(p[i][0], p[i][1], p[i][2], p[i][3], p[i][4]);
}

/**
 * Rail (client: render type 9). `meta` is the track shape: 0/1 straight, 2–5 ascending, 6–9 curves; powered and
 * detector rails keep the shape in the low 3 bits. `slot` is the texture (already picked for the state).
 */
export function drawRail(g: GeoBuilder, x: number, y: number, z: number, shape: number, slot: number): void {
  const U = tileX(slot);
  const V = tileY(slot);
  const u0 = U / A,
    u1 = (U + 15.99) / A,
    v0 = V / A,
    v1 = (V + 15.99) / A;
  let x19 = x + 1,
    x20 = x + 1,
    x21 = x,
    x22 = x;
  let z23 = z,
    z24 = z + 1,
    z25 = z + 1,
    z26 = z;
  let y27 = y + 0.0625,
    y28 = y + 0.0625,
    y29 = y + 0.0625,
    y30 = y + 0.0625;
  if (shape !== 1 && shape !== 2 && shape !== 3 && shape !== 7) {
    if (shape === 8) {
      x19 = x20 = x;
      x21 = x22 = x + 1;
      z23 = z26 = z + 1;
      z24 = z25 = z;
    } else if (shape === 9) {
      x19 = x22 = x;
      x20 = x21 = x + 1;
      z23 = z24 = z;
      z25 = z26 = z + 1;
    }
  } else {
    x19 = x22 = x + 1;
    x20 = x21 = x;
    z23 = z24 = z + 1;
    z25 = z26 = z;
  }
  if (shape === 2 || shape === 4) {
    y27++;
    y30++;
  } else if (shape === 3 || shape === 5) {
    y28++;
    y29++;
  }
  g.color(1, 1, 1);
  quad2(g, [
    [x19, y27, z23, u1, v0],
    [x20, y28, z24, u1, v1],
    [x21, y29, z25, u0, v1],
    [x22, y30, z26, u0, v0],
  ]);
}

/** Direction index → offset (0 +Z, 1 −X, 2 −Z, 3 +X), as the client numbers the horizontal directions. */
const DIR_X = [0, -1, 0, 1];
const DIR_Z = [1, 0, -1, 0];
const OPPOSITE_DIR = [2, 3, 0, 1];

/** Whether the tripwire at x, y, z continues towards `dir` (a hook facing it, or a wire in the same state). */
function wireConnects(v: Voxels, x: number, y: number, z: number, meta: number, dir: number): boolean {
  const nx = x + DIR_X[dir];
  const nz = z + DIR_Z[dir];
  const n = v.id(nx, y, nz);
  if (n === TRIPWIRE_HOOK) return (v.meta(nx, y, nz) & 3) === OPPOSITE_DIR[dir];
  if (n === TRIPWIRE) return ((meta & 2) === 2) === ((v.meta(nx, y, nz) & 2) === 2);
  return false;
}

/** Tripwire thread (client: render type 28): strips towards the connected neighbours (pink, see THREAD_TINT). */
export function drawTripwire(g: GeoBuilder, v: Voxels, x: number, y: number, z: number, meta: number): void {
  const suspended = (meta & 2) === 2;
  const U = tileX(THREAD_TILE);
  const V = tileY(THREAD_TILE);
  const u0 = U / A,
    u1 = (U + 16) / A;
  const v0 = (V + 2) / A;
  const v1 = (V + 4) / A;
  const h = y + (suspended ? 3.5 : 1.5) / 16;
  let w1 = wireConnects(v, x, y, z, meta, 1);
  let w3 = wireConnects(v, x, y, z, meta, 3);
  let w2 = wireConnects(v, x, y, z, meta, 2);
  let w0 = wireConnects(v, x, y, z, meta, 0);
  const t = THREAD_WIDTH;
  const a = 0.5 - t / 2;
  const b = a + t;
  if (!w2 && !w3 && !w0 && !w1) {
    w2 = true;
    w0 = true;
  }
  g.color(...THREAD_TINT);
  // Strips along Z (x between a and b): [za, zb].
  const alongZ = (za: number, zb: number) =>
    quad2(g, [
      [x + a, h, z + zb, u0, v0],
      [x + b, h, z + zb, u0, v1],
      [x + b, h, z + za, u1, v1],
      [x + a, h, z + za, u1, v0],
    ]);
  // Strips along X (z between a and b): [xa, xb].
  const alongX = (xa: number, xb: number) =>
    quad2(g, [
      [x + xa, h, z + b, u0, v1],
      [x + xb, h, z + b, u1, v1],
      [x + xb, h, z + a, u1, v0],
      [x + xa, h, z + a, u0, v0],
    ]);
  if (w2) alongZ(0, 0.25);
  if (w2 || (w0 && !w3 && !w1)) alongZ(0.25, 0.5);
  if (w0 || (w2 && !w3 && !w1)) alongZ(0.5, 0.75);
  if (w0) alongZ(0.75, 1);
  if (w1) alongX(0, 0.25);
  if (w1 || (w3 && !w2 && !w0)) alongX(0.25, 0.5);
  if (w3 || (w1 && !w2 && !w0)) alongX(0.5, 0.75);
  if (w3) alongX(0.75, 1);
}

type V3 = [number, number, number];

/** The client's Vec3.rotateAroundX / rotateAroundY. */
function rotX(p: V3, a: number): void {
  const c = Math.cos(a),
    s = Math.sin(a);
  const y = p[1] * c + p[2] * s;
  const z = p[2] * c - p[1] * s;
  p[1] = y;
  p[2] = z;
}
function rotY(p: V3, a: number): void {
  const c = Math.cos(a),
    s = Math.sin(a);
  const x = p[0] * c + p[2] * s;
  const z = p[2] * c - p[0] * s;
  p[0] = x;
  p[2] = z;
}

/** Blocks a tripwire hook may be fixed to with its plate textured from them (the client's list); others — planks. */
export const HOOK_WALLS = new Set([1, 3, 4, 5, 24, 35, 49, 118]);

/** Plate texture from the wall block: its slot for the side the plate looks at, or null for the planks. */
export type PlateTexture = (id: number, meta: number, side: number) => number | null;

/** Eight corners of a box standing on the origin: half-extents `hx`, `hz`, height `h`. */
function boxCorners(hx: number, h: number, hz: number): V3[] {
  return [
    [-hx, 0, -hz],
    [hx, 0, -hz],
    [hx, 0, hz],
    [-hx, 0, hz],
    [-hx, h, -hz],
    [hx, h, -hz],
    [hx, h, hz],
    [-hx, h, hz],
  ];
}

/** The corners of each of the six faces, as the client lists them. */
const FACE_CORNERS = [
  [0, 1, 2, 3],
  [7, 6, 5, 4],
  [1, 0, 4, 5],
  [2, 1, 5, 6],
  [3, 2, 6, 7],
  [0, 3, 7, 4],
];

/**
 * Tripwire hook (client: render type 29): a plate on the wall block, an arm, a ring on the plate, and the thread
 * from the ring when attached. Meta: bits 0–1 the wall it is fixed to (0 −Z, 1 +X, 2 +Z, 3 −X), 4 — attached,
 * 8 — triggered. `solidBelow` — the block under it is a full cube (the thread then runs lower).
 */
export function drawTripwireHook(
  g: GeoBuilder,
  v: Voxels,
  x: number,
  y: number,
  z: number,
  meta: number,
  slot: number,
  plate: PlateTexture,
  solidBelow: boolean,
): void {
  const facing = meta & 3;
  const attached = (meta & 4) === 4;
  const triggered = (meta & 8) === 8;

  // The wall block behind the plate and the side of it that the plate looks at.
  const [wx, wz, wside] = [
    [0, -1, 3],
    [1, 0, 4],
    [0, 1, 2],
    [-1, 0, 5],
  ][facing];
  const plateSlot = plate(v.id(x + wx, y, z + wz), v.meta(x + wx, y, z + wz), wside) ?? 4;

  const lo = 0.05,
    hi = 0.55,
    hw = 0.125;
  const bounds = [
    box(0.5 - hw, lo, 0, 0.5 + hw, hi, hw), // 0: wall at −Z
    box(1 - hw, lo, 0.5 - hw, 1, hi, 0.5 + hw), // 1: wall at +X
    box(0.5 - hw, lo, 1 - hw, 0.5 + hw, hi, 1), // 2: wall at +Z
    box(0, lo, 0.5 - hw, hw, hi, 0.5 + hw), // 3: wall at −X
  ][facing];
  drawBox(
    g,
    x,
    y,
    z,
    bounds,
    () => plateSlot,
    () => true,
  );

  const U = tileX(slot);
  const V = tileY(slot);
  const yaw = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][facing];

  const place = (c: V3[], fn: (p: V3) => void) => {
    for (const p of c) {
      fn(p);
      rotY(p, yaw);
      p[0] += x + 0.5;
      p[1] += y + 0.3125;
      p[2] += z + 0.5;
    }
  };
  /** The six faces; the first two use `cap` (u0, u1, v0, v1 in px), the rest `side`. */
  const emit = (c: V3[], cap: [number, number, number, number], side: [number, number, number, number]) => {
    for (let f = 0; f < 6; f++) {
      const [pu0, pu1, pv0, pv1] = f < 2 ? cap : side;
      const u0 = (U + pu0) / A,
        u1 = (U + pu1) / A,
        v0 = (V + pv0) / A,
        v1 = (V + pv1) / A;
      const [a, b, cc, d] = FACE_CORNERS[f].map((i) => c[i]);
      g.vertex(a[0], a[1], a[2], u0, v1);
      g.vertex(b[0], b[1], b[2], u1, v1);
      g.vertex(cc[0], cc[1], cc[2], u1, v0);
      g.vertex(d[0], d[1], d[2], u0, v0);
    }
  };
  g.color(1, 1, 1);

  // The arm.
  const arm = boxCorners(0.046875, 0.3125, 0.046875);
  place(arm, (p) => {
    p[2] += 0.0625;
    if (triggered) {
      rotX(p, Math.PI / 6);
      p[1] -= 0.4375;
    } else if (attached) {
      rotX(p, 0.08726647);
      p[1] -= 0.4375;
    } else {
      rotX(p, -0.69813174);
      p[1] -= 0.375;
    }
    rotX(p, Math.PI / 2);
  });
  emit(arm, [7, 9, 9, 11], [7, 9, 9, 16]);

  // The ring on the plate.
  const ring = boxCorners(0.09375, 0.03125, 0.09375);
  place(ring, (p) => {
    p[2] += 0.21875;
    if (triggered) {
      p[1] -= 0.09375;
      p[2] -= 0.1625;
      rotX(p, 0);
    } else if (attached) {
      p[1] += 0.015625;
      p[2] -= 0.171875;
      rotX(p, 0.17453294);
    } else {
      rotX(p, 0.87266463);
    }
  });
  emit(ring, [5, 11, 3, 9], [5, 11, 3, 5]);

  if (attached) {
    // The thread from the ring towards the next hook.
    const ringY = ring[0][1];
    const t = THREAD_WIDTH;
    const a = 0.5 - t / 2;
    const b = a + t;
    const tu = tileX(THREAD_TILE);
    const tv = tileY(THREAD_TILE);
    const u0 = tu / A,
      u1 = (tu + 16) / A;
    const v0 = (tv + 2) / A,
      v1 = (tv + 4) / A;
    const h = y + (solidBelow ? 1.5 : 3.5) / 16;
    g.color(...THREAD_TINT);
    if (facing === 2) {
      quad2(g, [
        [x + a, h, z + 0.25, u0, v0],
        [x + b, h, z + 0.25, u0, v1],
        [x + b, h, z, u1, v1],
        [x + a, h, z, u1, v0],
      ]);
      quad2(g, [
        [x + a, ringY, z + 0.5, u0, v0],
        [x + b, ringY, z + 0.5, u0, v1],
        [x + b, h, z + 0.25, u1, v1],
        [x + a, h, z + 0.25, u1, v0],
      ]);
    } else if (facing === 0) {
      quad2(g, [
        [x + a, h, z + 0.75, u0, v0],
        [x + b, h, z + 0.75, u0, v1],
        [x + b, ringY, z + 0.5, u1, v1],
        [x + a, ringY, z + 0.5, u1, v0],
      ]);
      quad2(g, [
        [x + a, h, z + 1, u0, v0],
        [x + b, h, z + 1, u0, v1],
        [x + b, h, z + 0.75, u1, v1],
        [x + a, h, z + 0.75, u1, v0],
      ]);
    } else if (facing === 1) {
      quad2(g, [
        [x, h, z + b, u0, v1],
        [x + 0.25, h, z + b, u1, v1],
        [x + 0.25, h, z + a, u1, v0],
        [x, h, z + a, u0, v0],
      ]);
      quad2(g, [
        [x + 0.25, h, z + b, u0, v1],
        [x + 0.5, ringY, z + b, u1, v1],
        [x + 0.5, ringY, z + a, u1, v0],
        [x + 0.25, h, z + a, u0, v0],
      ]);
    } else {
      quad2(g, [
        [x + 0.5, ringY, z + b, u0, v1],
        [x + 0.75, h, z + b, u1, v1],
        [x + 0.75, h, z + a, u1, v0],
        [x + 0.5, ringY, z + a, u0, v0],
      ]);
      quad2(g, [
        [x + 0.75, h, z + b, u0, v1],
        [x + 1, h, z + b, u1, v1],
        [x + 1, h, z + a, u1, v0],
        [x + 0.75, h, z + a, u0, v0],
      ]);
    }
  }
}
