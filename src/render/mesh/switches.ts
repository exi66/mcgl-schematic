// Torches, levers, repeaters and pistons.
import { box, FULL, type Bounds, type UvRot } from '../../blocks/shape';
import { SIDE_DX as DX, SIDE_DY as DY, SIDE_DZ as DZ } from '../../schematic/sides';
import { type BlockDef, type Side } from '../../blocks/pool';
import { tileX, tileY } from '../atlas';
import { drawBox } from './faces';
import { GeoBuilder } from './geometry';
import { A, type Ctx, sideVisible, drawBounded } from './draw';

// ── Torch, lever, repeater ───────────────────────────────────────────────────

/** Torch geometry tilted by (dx, dz), as the client draws it. */
export function torchAt(g: GeoBuilder, tex: number, x: number, y: number, z: number, dx: number, dz: number): void {
  const U = tileX(tex);
  const V = tileY(tex);
  const u16 = U / A,
    u17 = (U + 15.99) / A,
    v18 = V / A,
    v19 = (V + 15.99) / A;
  const u20 = u16 + 7 / A,
    v22 = v18 + 6 / A;
  const u24 = u16 + 9 / A,
    v26 = v18 + 8 / A;
  x += 0.5;
  z += 0.5;
  const x28 = x - 0.5,
    x30 = x + 0.5,
    z32 = z - 0.5,
    z34 = z + 0.5;
  const w = 0.0625;
  const h = 0.625;
  g.color(1, 1, 1);
  // Top cap.
  g.vertex(x + dx * (1 - h) - w, y + h, z + dz * (1 - h) - w, u20, v22);
  g.vertex(x + dx * (1 - h) - w, y + h, z + dz * (1 - h) + w, u20, v26);
  g.vertex(x + dx * (1 - h) + w, y + h, z + dz * (1 - h) + w, u24, v26);
  g.vertex(x + dx * (1 - h) + w, y + h, z + dz * (1 - h) - w, u24, v22);
  // Four sides.
  g.vertex(x - w, y + 1, z32, u16, v18);
  g.vertex(x - w + dx, y, z32 + dz, u16, v19);
  g.vertex(x - w + dx, y, z34 + dz, u17, v19);
  g.vertex(x - w, y + 1, z34, u17, v18);
  g.vertex(x + w, y + 1, z34, u16, v18);
  g.vertex(x + dx + w, y, z34 + dz, u16, v19);
  g.vertex(x + dx + w, y, z32 + dz, u17, v19);
  g.vertex(x + w, y + 1, z32, u17, v18);
  g.vertex(x28, y + 1, z + w, u16, v18);
  g.vertex(x28 + dx, y, z + w + dz, u16, v19);
  g.vertex(x30 + dx, y, z + w + dz, u17, v19);
  g.vertex(x30, y + 1, z + w, u17, v18);
  g.vertex(x30, y + 1, z - w, u16, v18);
  g.vertex(x30 + dx, y, z - w + dz, u16, v19);
  g.vertex(x28 + dx, y, z - w + dz, u17, v19);
  g.vertex(x28, y + 1, z - w, u17, v18);
}

export function drawTorch(g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const tex = d.tex(0, meta);
  const t = 0.4;
  const o = 0.5 - t;
  const lift = 0.2;
  if (meta === 1) torchAt(g, tex, x - o, y + lift, z, -t, 0);
  else if (meta === 2) torchAt(g, tex, x + o, y + lift, z, t, 0);
  else if (meta === 3) torchAt(g, tex, x, y + lift, z - o, 0, -t);
  else if (meta === 4) torchAt(g, tex, x, y + lift, z + o, 0, t);
  else torchAt(g, tex, x, y, z, 0, 0);
}

export function rotX(p: number[], a: number): void {
  const c = Math.cos(a),
    s = Math.sin(a);
  const y = p[1] * c + p[2] * s;
  const z = p[2] * c - p[1] * s;
  p[1] = y;
  p[2] = z;
}

export function rotY(p: number[], a: number): void {
  const c = Math.cos(a),
    s = Math.sin(a);
  const x = p[0] * c + p[2] * s;
  const z = p[2] * c - p[0] * s;
  p[0] = x;
  p[2] = z;
}

export function drawLever(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const dir = meta & 7;
  const on = (meta & 8) !== 0;
  const a = 0.25,
    b = 0.1875,
    h = 0.1875;
  let base: Bounds | undefined;
  if (dir === 7) base = box(0.5 - b, 1 - h, 0.5 - a, 0.5 + b, 1, 0.5 + a);
  else if (dir === 5) base = box(0.5 - b, 0, 0.5 - a, 0.5 + b, h, 0.5 + a);
  else if (dir === 6) base = box(0.5 - a, 0, 0.5 - b, 0.5 + a, h, 0.5 + b);
  else if (dir === 4) base = box(0.5 - b, 0.5 - a, 1 - h, 0.5 + b, 0.5 + a, 1);
  else if (dir === 3) base = box(0.5 - b, 0.5 - a, 0, 0.5 + b, 0.5 + a, h);
  else if (dir === 2) base = box(1 - h, 0.5 - a, 0.5 - b, 1, 0.5 + a, 0.5 + b);
  else if (dir === 1) base = box(0, 0.5 - a, 0.5 - b, h, 0.5 + a, 0.5 + b);
  // The base uses the cobblestone texture.
  if (base)
    drawBox(
      g,
      x,
      y,
      z,
      base,
      () => 16,
      (s) => sideVisible(c.v, x, y, z, s, base!, d.id),
    );

  const tex = d.tex(0, meta);
  const U = tileX(tex);
  const V = tileY(tex);
  const w = 0.0625,
    hh = 0.625;
  const pts = [
    [-w, 0, -w],
    [w, 0, -w],
    [w, 0, w],
    [-w, 0, w],
    [-w, hh, -w],
    [w, hh, -w],
    [w, hh, w],
    [-w, hh, w],
  ];
  for (const p of pts) {
    if (on) {
      p[2] -= 0.0625;
      rotX(p, 0.6981317);
    } else {
      p[2] += 0.0625;
      rotX(p, -0.6981317);
    }
    if (dir === 6) rotY(p, Math.PI / 2);
    if (dir === 7) {
      rotX(p, Math.PI);
      p[0] += x + 0.5;
      p[1] += y + 1 - 0.125;
      p[2] += z + 0.5;
    } else if (dir < 5) {
      p[1] -= 0.375;
      rotX(p, Math.PI / 2);
      if (dir === 4) rotY(p, 0);
      if (dir === 3) rotY(p, Math.PI);
      if (dir === 2) rotY(p, Math.PI / 2);
      if (dir === 1) rotY(p, -Math.PI / 2);
      p[0] += x + 0.5;
      p[1] += y + 0.5;
      p[2] += z + 0.5;
    } else {
      p[0] += x + 0.5;
      p[1] += y + 0.125;
      p[2] += z + 0.5;
    }
  }
  const faces = [
    [0, 1, 2, 3],
    [7, 6, 5, 4],
    [1, 0, 4, 5],
    [2, 1, 5, 6],
    [3, 2, 6, 7],
    [0, 3, 7, 4],
  ];
  g.color(1, 1, 1);
  faces.forEach((f, i) => {
    const u0 = (U + 7) / A,
      u1 = (U + 9 - 0.01) / A;
    const v0 = (V + 6) / A;
    const v1 = (i === 0 ? V + 8 - 0.01 : V + 16 - 0.01) / A;
    const [p0, p1, p2, p3] = f.map((k) => pts[k]);
    g.vertex(p0[0], p0[1], p0[2], u0, v1);
    g.vertex(p1[0], p1[1], p1[2], u1, v1);
    g.vertex(p2[0], p2[1], p2[2], u1, v0);
    g.vertex(p3[0], p3[1], p3[2], u0, v0);
  });
}

export const REPEATER_DELAY = [-0.0625, 0.0625, 0.1875, 0.3125];

export function drawRepeater(g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const dir = meta & 3;
  const delay = (meta >> 2) & 3;
  const slab = box(0, 0, 0, 1, 0.125, 1);
  // Base slab without the top (the top is drawn rotated below).
  drawBox(
    g,
    x,
    y,
    z,
    slab,
    (s) => d.tex(s as Side, meta),
    (s) => s !== 1,
  );

  const dy = -0.1875;
  let t1x = 0,
    t1z = 0,
    t2x = 0,
    t2z = 0;
  if (dir === 0) {
    t2z = -0.3125;
    t1z = REPEATER_DELAY[delay];
  } else if (dir === 1) {
    t2x = 0.3125;
    t1x = -REPEATER_DELAY[delay];
  } else if (dir === 2) {
    t2z = 0.3125;
    t1z = -REPEATER_DELAY[delay];
  } else {
    t2x = -0.3125;
    t1x = REPEATER_DELAY[delay];
  }
  const torchTex = d.tex(0, meta);
  torchAt(g, torchTex, x + t1x, y + dy, z + t1z, 0, 0);
  torchAt(g, torchTex, x + t2x, y + dy, z + t2z, 0, 0);

  const tex = d.tex(1, meta);
  const U = tileX(tex);
  const V = tileY(tex);
  const u0 = U / A,
    u1 = (U + 15.99) / A,
    v0 = V / A,
    v1 = (V + 15.99) / A;
  let a1 = x + 1,
    a2 = x + 1,
    a3 = x,
    a4 = x;
  let b1 = z,
    b2 = z + 1,
    b3 = z + 1,
    b4 = z;
  if (dir === 2) {
    a1 = a2 = x;
    a3 = a4 = x + 1;
    b1 = b4 = z + 1;
    b2 = b3 = z;
  } else if (dir === 3) {
    a1 = a4 = x;
    a2 = a3 = x + 1;
    b1 = b2 = z;
    b3 = b4 = z + 1;
  } else if (dir === 1) {
    a1 = a4 = x + 1;
    a2 = a3 = x;
    b1 = b2 = z + 1;
    b3 = b4 = z;
  }
  const yy = y + 0.125;
  g.color(1, 1, 1);
  g.vertex(a4, yy, b4, u0, v0);
  g.vertex(a3, yy, b3, u0, v1);
  g.vertex(a2, yy, b2, u1, v1);
  g.vertex(a1, yy, b1, u1, v0);
}

// ── Piston ───────────────────────────────────────────────────────────────────

export function drawPiston(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const facing = meta & 7;
  const extended = (meta & 8) !== 0;
  // UV rotation per side: [bottom, top, −Z, +Z, −X, +X].
  const rot: UvRot = [0, 0, 0, 0, 0, 0];
  switch (facing) {
    case 0:
      rot[2] = rot[3] = rot[4] = rot[5] = 3;
      break;
    case 2:
      rot[5] = 1;
      rot[4] = 2;
      break;
    case 3:
      rot[5] = 2;
      rot[4] = 1;
      rot[1] = 3;
      rot[0] = 3;
      break;
    case 4:
      rot[2] = 1;
      rot[3] = 2;
      rot[1] = 2;
      rot[0] = 1;
      break;
    case 5:
      rot[2] = 2;
      rot[3] = 1;
      rot[1] = 1;
      rot[0] = 2;
      break;
  }
  let b = FULL;
  if (extended) {
    b =
      [
        box(0, 0.25, 0, 1, 1, 1),
        box(0, 0, 0, 1, 0.75, 1),
        box(0, 0, 0.25, 1, 1, 1),
        box(0, 0, 0, 1, 1, 0.75),
        box(0.25, 0, 0, 1, 1, 1),
        box(0, 0, 0, 0.75, 1, 1),
      ][facing] ?? FULL;
  }
  drawBounded(c, g, d, x, y, z, meta, b, rot);
  if (extended && facing <= 5) drawPistonHead(c, g, d, x + DX[facing], y + DY[facing], z + DZ[facing], meta, rot);
}

/** Head of an extended piston in the cell it faces: a 4-px plate and a rod back into the base. */
export function drawPistonHead(
  c: Ctx,
  g: GeoBuilder,
  d: BlockDef,
  x: number,
  y: number,
  z: number,
  meta: number,
  rot: UvRot,
): void {
  const n = c.v.id(x, y, z);
  if (n !== 0 && n !== 34) return;
  const facing = meta & 7;
  const front = d.id === 29 ? 106 : 107;
  const plateTex = (s: number) => (s === facing ? front : s === [1, 0, 3, 2, 5, 4][facing] ? front : 108);
  const q = 0.25;
  const plate = [
    box(0, 0, 0, 1, q, 1),
    box(0, 1 - q, 0, 1, 1, 1),
    box(0, 0, 0, 1, 1, q),
    box(0, 0, 1 - q, 1, 1, 1),
    box(0, 0, 0, q, 1, 1),
    box(1 - q, 0, 0, 1, 1, 1),
  ][facing];
  const a = 0.375,
    b = 0.625;
  // The rod runs from the plate back through this cell and a quarter into the base.
  const rod = [
    box(a, q, a, b, 1.25, b),
    box(a, -0.25, a, b, 1 - q, b),
    box(a, a, q, b, b, 1.25),
    box(a, a, -0.25, b, b, 1 - q),
    box(q, a, a, 1.25, b, b),
    box(-0.25, a, a, 1 - q, b, b),
  ][facing];
  drawBox(g, x, y, z, plate, plateTex, () => true, rot);
  drawBox(
    g,
    x,
    y,
    z,
    rod,
    () => 108,
    (s) => s !== facing && s !== [1, 0, 3, 2, 5, 4][facing],
    rot,
  );
}
