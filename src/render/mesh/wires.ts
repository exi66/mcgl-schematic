// Redstone and electric wires.
import { ELECTRIC_CONNECT, REDSTONE_PROVIDERS, type BlockDef } from '../../blocks/pool';
import { tileX, tileY } from '../atlas';
import { GeoBuilder } from './geometry';
import { type Voxels } from '../../schematic/voxels';
import { A, isOpaque, type Ctx } from './draw';

// ── Wires ────────────────────────────────────────────────────────────────────

/** isNormalCube: wires climb onto such blocks and are blocked by them from above. */
export function normalCube(v: Voxels, x: number, y: number, z: number): boolean {
  return isOpaque(v.id(x, y, z));
}

export function redstoneConnects(v: Voxels, x: number, y: number, z: number, dir: number): boolean {
  const id = v.id(x, y, z);
  if (id === 0) return false;
  if (REDSTONE_PROVIDERS.has(id)) return true;
  if (id === 93 || id === 94) {
    // A repeater connects on one side only, as in the game; dir −1 (climbing) never matches.
    return dir === [2, 3, 0, 1][v.meta(x, y, z) & 3];
  }
  return false;
}

export function electricConnects(v: Voxels, x: number, y: number, z: number): boolean {
  return ELECTRIC_CONNECT.has(v.id(x, y, z));
}

export function drawWire(
  c: Ctx,
  g: GeoBuilder,
  d: BlockDef,
  x: number,
  y: number,
  z: number,
  meta: number,
  electric: boolean,
): void {
  const v = c.v;
  const self = d.id;
  const conn = (cx: number, cy: number, cz: number, dir: number) =>
    electric ? electricConnects(v, cx, cy, cz) : redstoneConnects(v, cx, cy, cz, dir) || v.id(cx, cy, cz) === self;

  const p = meta / 15;
  let rr = p * 0.6 + 0.4;
  if (meta === 0) rr = electric ? 0.1 : 0.3;
  const gg = Math.max(0, p * p * 0.7 - 0.5);
  const bb = Math.max(0, p * p * 0.6 - 0.7);
  const tint: [number, number, number] = electric ? [bb, gg, rr] : [rr, gg, bb];

  const tex = d.tex(1, meta);
  const U = tileX(tex);
  const V = tileY(tex);
  let u15 = U / A,
    u17 = (U + 15.99) / A,
    v19 = V / A,
    v21 = (V + 15.99) / A;

  let w = conn(x - 1, y, z, 1) || (!normalCube(v, x - 1, y, z) && conn(x - 1, y - 1, z, -1));
  let e = conn(x + 1, y, z, 3) || (!normalCube(v, x + 1, y, z) && conn(x + 1, y - 1, z, -1));
  let n = conn(x, y, z - 1, 2) || (!normalCube(v, x, y, z - 1) && conn(x, y - 1, z - 1, -1));
  let s = conn(x, y, z + 1, 0) || (!normalCube(v, x, y, z + 1) && conn(x, y - 1, z + 1, -1));
  if (!normalCube(v, x, y + 1, z)) {
    if (normalCube(v, x - 1, y, z) && conn(x - 1, y + 1, z, -1)) w = true;
    if (normalCube(v, x + 1, y, z) && conn(x + 1, y + 1, z, -1)) e = true;
    if (normalCube(v, x, y, z - 1) && conn(x, y + 1, z - 1, -1)) n = true;
    if (normalCube(v, x, y, z + 1) && conn(x, y + 1, z + 1, -1)) s = true;
  }

  let x0 = x,
    x1 = x + 1,
    z0 = z,
    z1 = z + 1;
  let shape = 0;
  if ((w || e) && !n && !s) shape = 1;
  if ((n || s) && !e && !w) shape = 2;
  if (shape !== 0) {
    u15 = (U + 16) / A;
    u17 = (U + 16 + 15.99) / A;
  }
  const off = 0.03125; // overlay tile is one row below
  const yy = y + 0.015625;
  const quad = (o: number) => {
    if (shape === 2) {
      g.vertex(x1, yy, z1, u17, v21 + o);
      g.vertex(x1, yy, z0, u15, v21 + o);
      g.vertex(x0, yy, z0, u15, v19 + o);
      g.vertex(x0, yy, z1, u17, v19 + o);
    } else {
      g.vertex(x1, yy, z1, u17, v21 + o);
      g.vertex(x1, yy, z0, u17, v19 + o);
      g.vertex(x0, yy, z0, u15, v19 + o);
      g.vertex(x0, yy, z1, u15, v21 + o);
    }
  };
  if (shape === 0 && (w || e || n || s)) {
    if (!w) {
      x0 += 0.3125;
      u15 += 0.009765625;
    }
    if (!e) {
      x1 -= 0.3125;
      u17 -= 0.009765625;
    }
    if (!n) {
      z0 += 0.3125;
      v19 += 0.009765625;
    }
    if (!s) {
      z1 -= 0.3125;
      v21 -= 0.009765625;
    }
  }
  g.color(...tint);
  quad(0);
  g.color(1, 1, 1);
  quad(off);

  // Wire climbing up the side of a block.
  if (!normalCube(v, x, y + 1, z)) {
    const lu0 = (U + 16) / A,
      lu1 = (U + 16 + 15.99) / A,
      lv0 = V / A,
      lv1 = (V + 15.99) / A;
    const top = y + 1 + 0.021875;
    const wall = (pts: [number, number, number, number, number][]) => {
      for (const o of [0, off]) {
        if (o === 0) g.color(...tint);
        else g.color(1, 1, 1);
        for (const [px, py, pz, pu, pv] of pts) g.vertex(px, py, pz, pu, pv + o);
      }
    };
    const climb = (cx: number, cz: number) => normalCube(v, cx, y, cz) && v.id(cx, y + 1, cz) === self;
    if (climb(x - 1, z)) {
      const X = x + 0.015625;
      wall([
        [X, top, z + 1, lu1, lv0],
        [X, y, z + 1, lu0, lv0],
        [X, y, z, lu0, lv1],
        [X, top, z, lu1, lv1],
      ]);
    }
    if (climb(x + 1, z)) {
      const X = x + 1 - 0.015625;
      wall([
        [X, y, z + 1, lu0, lv1],
        [X, top, z + 1, lu1, lv1],
        [X, top, z, lu1, lv0],
        [X, y, z, lu0, lv0],
      ]);
    }
    if (climb(x, z - 1)) {
      const Z = z + 0.015625;
      wall([
        [x + 1, y, Z, lu0, lv1],
        [x + 1, top, Z, lu1, lv1],
        [x, top, Z, lu1, lv0],
        [x, y, Z, lu0, lv0],
      ]);
    }
    if (climb(x, z + 1)) {
      const Z = z + 1 - 0.015625;
      wall([
        [x + 1, top, Z, lu1, lv0],
        [x + 1, y, Z, lu0, lv0],
        [x, y, Z, lu0, lv1],
        [x, top, Z, lu1, lv1],
      ]);
    }
  }
}
