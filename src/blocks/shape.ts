// The shapes block definitions are made of: boxes inside a cell and the few facts the editor and the renderer share.
// Nothing here draws.
import type { Box } from '../schematic/box';

/** A box in block coordinates (fractions of a block, 0…1): the same shape as the cell box of the editor. */
export type Bounds = Box;

export const FULL: Bounds = { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 };

export function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Bounds {
  return { x0, y0, z0, x1, y1, z1 };
}

/** UV rotation per side (0 bottom, 1 top, 2 −Z, 3 +Z, 4 −X, 5 +X), values 0..3. */
export type UvRot = [number, number, number, number, number, number];
export const NO_ROT: UvRot = [0, 0, 0, 0, 0, 0];

/** Ids of the stairs blocks (every block of the stairs class; a neighbour counts as stairs only if it is one). */
export const STAIRS = new Set([53, 67, 108, 109, 162, 163, 164, 165, 168, 207, 218, 222, 249, 255]);

/** Fence gate (render type 21): the posts and, closed, the bars; `meta & 3` faces it, `meta & 4` is open. */
export function gateBoxes(meta: number): Bounds[] {
  const out: Bounds[] = [];
  let var6 = meta;
  let var7 = (var6 & 4) !== 0;
  let var8 = var6 & 3;
  if (var8 !== 3 && var8 !== 1) {
    let var13 = 0.0;
    let var20 = 0.125;
    let var28 = 0.4375;
    let var35 = 0.5625;
    out.push(box(var13, 0.3125, var28, var20, 1.0, var35));
    var13 = 0.875;
    var20 = 1.0;
    out.push(box(var13, 0.3125, var28, var20, 1.0, var35));
  } else {
    let var9 = 0.4375;
    let var10 = 0.5625;
    let var11 = 0.0;
    let var12 = 0.125;
    out.push(box(var9, 0.3125, var11, var10, 1.0, var12));
    var11 = 0.875;
    var12 = 1.0;
    out.push(box(var9, 0.3125, var11, var10, 1.0, var12));
  }

  if (!var7) {
    if (var8 !== 3 && var8 !== 1) {
      let var16 = 0.375;
      let var23 = 0.5;
      let var33 = 0.4375;
      let var40 = 0.5625;
      out.push(box(var16, 0.375, var33, var23, 0.9375, var40));
      var16 = 0.5;
      var23 = 0.625;
      out.push(box(var16, 0.375, var33, var23, 0.9375, var40));
      var16 = 0.625;
      var23 = 0.875;
      out.push(box(var16, 0.375, var33, var23, 0.5625, var40));
      out.push(box(var16, 0.75, var33, var23, 0.9375, var40));
      var16 = 0.125;
      var23 = 0.375;
      out.push(box(var16, 0.375, var33, var23, 0.5625, var40));
      out.push(box(var16, 0.75, var33, var23, 0.9375, var40));
    } else {
      let var15 = 0.4375;
      let var22 = 0.5625;
      let var29 = 0.375;
      let var36 = 0.5;
      out.push(box(var15, 0.375, var29, var22, 0.9375, var36));
      var29 = 0.5;
      var36 = 0.625;
      out.push(box(var15, 0.375, var29, var22, 0.9375, var36));
      var29 = 0.625;
      var36 = 0.875;
      out.push(box(var15, 0.375, var29, var22, 0.5625, var36));
      out.push(box(var15, 0.75, var29, var22, 0.9375, var36));
      var29 = 0.125;
      var36 = 0.375;
      out.push(box(var15, 0.375, var29, var22, 0.5625, var36));
      out.push(box(var15, 0.75, var29, var22, 0.9375, var36));
    }
  } else if (var8 === 3) {
    out.push(box(0.8125, 0.375, 0.0, 0.9375, 0.9375, 0.125));
    out.push(box(0.8125, 0.375, 0.875, 0.9375, 0.9375, 1.0));
    out.push(box(0.5625, 0.375, 0.0, 0.8125, 0.5625, 0.125));
    out.push(box(0.5625, 0.375, 0.875, 0.8125, 0.5625, 1.0));
    out.push(box(0.5625, 0.75, 0.0, 0.8125, 0.9375, 0.125));
    out.push(box(0.5625, 0.75, 0.875, 0.8125, 0.9375, 1.0));
  } else if (var8 === 1) {
    out.push(box(0.0625, 0.375, 0.0, 0.1875, 0.9375, 0.125));
    out.push(box(0.0625, 0.375, 0.875, 0.1875, 0.9375, 1.0));
    out.push(box(0.1875, 0.375, 0.0, 0.4375, 0.5625, 0.125));
    out.push(box(0.1875, 0.375, 0.875, 0.4375, 0.5625, 1.0));
    out.push(box(0.1875, 0.75, 0.0, 0.4375, 0.9375, 0.125));
    out.push(box(0.1875, 0.75, 0.875, 0.4375, 0.9375, 1.0));
  } else if (var8 === 0) {
    out.push(box(0.0, 0.375, 0.8125, 0.125, 0.9375, 0.9375));
    out.push(box(0.875, 0.375, 0.8125, 1.0, 0.9375, 0.9375));
    out.push(box(0.0, 0.375, 0.5625, 0.125, 0.5625, 0.8125));
    out.push(box(0.875, 0.375, 0.5625, 1.0, 0.5625, 0.8125));
    out.push(box(0.0, 0.75, 0.5625, 0.125, 0.9375, 0.8125));
    out.push(box(0.875, 0.75, 0.5625, 1.0, 0.9375, 0.8125));
  } else if (var8 === 2) {
    out.push(box(0.0, 0.375, 0.0625, 0.125, 0.9375, 0.1875));
    out.push(box(0.875, 0.375, 0.0625, 1.0, 0.9375, 0.1875));
    out.push(box(0.0, 0.375, 0.1875, 0.125, 0.5625, 0.4375));
    out.push(box(0.875, 0.375, 0.1875, 1.0, 0.5625, 0.4375));
    out.push(box(0.0, 0.75, 0.1875, 0.125, 0.9375, 0.4375));
    out.push(box(0.875, 0.75, 0.1875, 1.0, 0.9375, 0.4375));
  }
  return out;
}
