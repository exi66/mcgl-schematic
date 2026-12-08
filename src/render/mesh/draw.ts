// What the shapes of the mesher share: the context, the tests of neighbours, cubes and boxes.
import { box, FULL, NO_ROT, type Bounds, type UvRot } from '../../blocks/shape';
import { SIDE_DX as DX, SIDE_DY as DY, SIDE_DZ as DZ } from '../../schematic/sides';
import { BLOCKS, type BlockDef, type Side } from '../../blocks/pool';
import { drawBox } from './faces';
import { GeoBuilder } from './geometry';
import { type Voxels } from '../../schematic/voxels';

export const A = 512;

/** Glass-like blocks: faces between two blocks of the same id are not drawn. */
export const CULL_SAME = new Set([18, 20, 79, 95, 120, 135, 154, 210, 219, 229, 248]);

/** Non-solid materials (fluids treat them as empty when computing surface heights). */
export const NON_SOLID = new Set([0, 55, 69, 75, 76, 93, 94, 138, 170]);

/** Metal material: the superconductor with meta 1..3 connects only to these. */
export const METAL = new Set([42, 131, 158, 159, 161, 172, 178, 179]);

export function isOpaque(id: number): boolean {
  if (id === 0) return false;
  const d = BLOCKS.get(id);
  return d ? d.opaque : true; // unknown blocks are drawn as full cubes
}

export function fluidOf(id: number): string | undefined {
  return BLOCKS.get(id)?.fluid;
}

export interface Ctx {
  v: Voxels;
  solid: GeoBuilder;
  cutout: GeoBuilder;
  translucent: GeoBuilder;
}

/** Default shouldSideBeRendered: inset faces always, otherwise only next to a non-opaque block. */
export function sideVisible(v: Voxels, x: number, y: number, z: number, s: number, b: Bounds, selfId: number): boolean {
  if (s === 0 && b.y0 > 0) return true;
  if (s === 1 && b.y1 < 1) return true;
  if (s === 2 && b.z0 > 0) return true;
  if (s === 3 && b.z1 < 1) return true;
  if (s === 4 && b.x0 > 0) return true;
  if (s === 5 && b.x1 < 1) return true;
  const n = v.id(x + DX[s], y + DY[s], z + DZ[s]);
  if (CULL_SAME.has(selfId) && n === selfId) return false;
  return !isOpaque(n);
}

export function drawCube(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  drawBox(
    g,
    x,
    y,
    z,
    FULL,
    (s) => d.tex(s as Side, meta),
    (s) => sideVisible(c.v, x, y, z, s, FULL, d.id),
    d.uvRot?.(meta),
    (s) => d.tint?.(s, meta),
  );
  if (d.overlay) {
    // A tinted texture a hair above the faces (the fringe of a grass block).
    const e = 0.001;
    for (let s = 0; s < 6; s++) {
      const o = d.overlay(s, meta);
      if (!o || !sideVisible(c.v, x, y, z, s, FULL, d.id)) continue;
      drawBox(
        g,
        x,
        y,
        z,
        box(-e, -e, -e, 1 + e, 1 + e, 1 + e),
        () => o.tex,
        (side) => side === s,
        NO_ROT,
        o.tint,
      );
    }
  }
}

/** The boxes of a `boxes` block, each with its own textures when it has them. */
export function drawBoxes(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  for (const b of d.boxes?.(c.v, x, y, z, meta) ?? [])
    drawBox(
      g,
      x,
      y,
      z,
      b,
      b.tex ?? ((s) => d.tex(s as Side, meta)),
      b.all ? () => true : (s) => sideVisible(c.v, x, y, z, s, b, d.id),
      b.rot ?? d.uvRot?.(meta),
      (s) => d.tint?.(s, meta),
    );
}

export function drawBounded(
  c: Ctx,
  g: GeoBuilder,
  d: BlockDef,
  x: number,
  y: number,
  z: number,
  meta: number,
  b: Bounds,
  rot: UvRot = NO_ROT,
  all = false,
): void {
  drawBox(
    g,
    x,
    y,
    z,
    b,
    (s) => d.tex(s as Side, meta),
    all ? () => true : (s) => sideVisible(c.v, x, y, z, s, b, d.id),
    rot,
    (s) => d.tint?.(s, meta),
  );
}
