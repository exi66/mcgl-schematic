// Fluids: corner heights, flow direction and faces, as the client draws them.
import { FULL } from '../../blocks/shape';
import { SIDE_DX as DX, SIDE_DY as DY, SIDE_DZ as DZ } from '../../schematic/sides';
import { type BlockDef, type Side } from '../../blocks/pool';
import { tileX, tileY } from '../atlas';
import { faceBottom } from './faces';
import { GeoBuilder } from './geometry';
import { type Voxels } from '../../schematic/voxels';
import { A, NON_SOLID, isOpaque, fluidOf, type Ctx } from './draw';

// ── Fluids ───────────────────────────────────────────────────────────────────

/** Surface height at a block corner (x, z are the corner's +X/+Z block), as the client averages it. */
export function fluidCornerHeight(v: Voxels, x: number, y: number, z: number, kind: string): number {
  let count = 0;
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const bx = x - (i & 1);
    const bz = z - ((i >> 1) & 1);
    if (fluidOf(v.id(bx, y + 1, bz)) === kind) return 1;
    const id = v.id(bx, y, bz);
    if (fluidOf(id) === kind) {
      const m = v.meta(bx, y, bz);
      if (m >= 8 || m === 0) {
        sum += fluidPercent(m) * 10;
        count += 10;
      }
      sum += fluidPercent(m);
      count++;
    } else if (NON_SOLID.has(id) || fluidOf(id) !== undefined) {
      sum += 1;
      count++;
    }
  }
  return 1 - sum / count;
}

/** Share of the block above the surface: (level + 1) / 9, level ≥ 8 counts as 0. */
export function fluidPercent(meta: number): number {
  return ((meta >= 8 ? 0 : meta) + 1) / 9;
}

export function effectiveDecay(v: Voxels, x: number, y: number, z: number, kind: string): number {
  if (fluidOf(v.id(x, y, z)) !== kind) return -1;
  const m = v.meta(x, y, z);
  return m >= 8 ? 0 : m;
}

/** Horizontal flow vector from level differences with the 4 neighbours. */
export function flowVector(v: Voxels, x: number, y: number, z: number, kind: string): [number, number] {
  let fx = 0;
  let fz = 0;
  const own = effectiveDecay(v, x, y, z, kind);
  for (let l = 0; l < 4; l++) {
    let nx = x;
    let nz = z;
    if (l === 0) nx--;
    if (l === 1) nz--;
    if (l === 2) nx++;
    if (l === 3) nz++;
    let n = effectiveDecay(v, nx, y, nz, kind);
    if (n < 0) {
      const nid = v.id(nx, y, nz);
      if (NON_SOLID.has(nid)) {
        n = effectiveDecay(v, nx, y - 1, nz, kind);
        if (n >= 0) {
          const k = n - (own - 8);
          fx += (nx - x) * k;
          fz += (nz - z) * k;
        }
      }
    } else {
      const k = n - own;
      fx += (nx - x) * k;
      fz += (nz - z) * k;
    }
  }
  const len = Math.hypot(fx, fz);
  return len < 1e-4 ? [0, 0] : [fx / len, fz / len];
}

export function fluidSideVisible(v: Voxels, x: number, y: number, z: number, s: number, kind: string): boolean {
  const n = v.id(x + DX[s], y + DY[s], z + DZ[s]);
  if (fluidOf(n) === kind) return false;
  if (n === 79) return false;
  if (s === 1) return true;
  return !isOpaque(n);
}

export function drawFluid(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const v = c.v;
  const kind = d.fluid!;
  const top = fluidSideVisible(v, x, y, z, 1, kind);
  const bottom = fluidSideVisible(v, x, y, z, 0, kind);
  const sides = [2, 3, 4, 5].map((s) => fluidSideVisible(v, x, y, z, s, kind));
  if (!top && !bottom && !sides.some(Boolean)) return;

  const h00 = fluidCornerHeight(v, x, y, z, kind);
  const h01 = fluidCornerHeight(v, x, y, z + 1, kind);
  const h11 = fluidCornerHeight(v, x + 1, y, z + 1, kind);
  const h10 = fluidCornerHeight(v, x + 1, y, z, kind);

  if (top) {
    // As the client: still texture centred in its tile; flowing — centred in the 2×2 flowing area and rotated
    // along the flow. The client halves the V offsets (an artefact of its 512-px atlas), kept as is.
    const [fx, fz] = flowVector(v, x, y, z, kind);
    const flowing = fx !== 0 || fz !== 0;
    const tex = d.tex(flowing ? 2 : 1, meta);
    const angle = flowing ? Math.atan2(fz, fx) - Math.PI / 2 : 0;
    const half = flowing ? 16 : 8;
    const cu = (tileX(tex) + half) / A;
    const cv = (tileY(tex) + half) / A;
    const s = (Math.sin(angle) * 8) / A;
    const co = (Math.cos(angle) * 8) / A;
    const s2 = s / 2;
    const co2 = co / 2;
    g.color(1, 1, 1);
    g.vertex(x, y + h00, z, cu - co - s, cv - co2 + s2);
    g.vertex(x, y + h01, z + 1, cu - co + s, cv + co2 + s2);
    g.vertex(x + 1, y + h11, z + 1, cu + co + s, cv + co2 - s2);
    g.vertex(x + 1, y + h10, z, cu + co - s, cv - co2 - s2);
  }
  if (bottom) {
    g.color(0.5, 0.5, 0.5);
    faceBottom(g, x, y, z, FULL, d.tex(0, meta), 0);
  }
  for (let i = 0; i < 4; i++) {
    if (!sides[i]) continue;
    const tex = d.tex((i + 2) as Side, meta);
    const U = tileX(tex);
    const V = tileY(tex);
    let ha: number, hb: number, xa: number, xb: number, za: number, zb: number;
    if (i === 0) {
      ha = h00;
      hb = h10;
      xa = x;
      xb = x + 1;
      za = z;
      zb = z;
    } else if (i === 1) {
      ha = h11;
      hb = h01;
      xa = x + 1;
      xb = x;
      za = z + 1;
      zb = z + 1;
    } else if (i === 2) {
      ha = h01;
      hb = h00;
      xa = x;
      xb = x;
      za = z + 1;
      zb = z;
    } else {
      ha = h10;
      hb = h11;
      xa = x + 1;
      xb = x + 1;
      za = z;
      zb = z + 1;
    }
    const u0 = U / A;
    const u1 = (U + 16 - 0.01) / A;
    const va = (V + (1 - ha) * 16) / A;
    const vb = (V + (1 - hb) * 16) / A;
    const v1 = (V + 16 - 0.01) / A;
    const sh = i < 2 ? 0.8 : 0.6;
    g.color(sh, sh, sh);
    g.vertex(xa, y + ha, za, u0, va);
    g.vertex(xb, y + hb, zb, u1, vb);
    g.vertex(xb, y, zb, u1, v1);
    g.vertex(xa, y, za, u0, v1);
  }
}
