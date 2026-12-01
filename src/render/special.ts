// Special block shapes, ported from the client's block renderer: each function emits the quads the client does
// (vertex order, UVs and offsets as they are), so the numbered variables keep the client's numbering. `slot` is the
// block's texture slot. Positions are in blocks; `x, y, z` is the block's corner.
import { tileX, tileY } from './atlas';
import { FOLIAGE_TINT } from './biome';
import type { GeoBuilder } from './geometry';
import { box, drawBox, FULL, type Bounds } from './faces';
import type { Voxels } from './mesher';

/** Stand-in for the biome colour the client reads for grass and leaves (no biome data in a schematic). */
const FOLIAGE = FOLIAGE_TINT;
/** Jump vine (render type 8): a flat quad against the wall named by meta (2 −Z … 5 +X). */

export function drawLadder(g: GeoBuilder, v: Voxels, x: number, y: number, z: number, slot: number): void {
  let var7 = 1.0;
  g.color(var7, var7, var7);
  var7 = tileX(slot);
  let var8 = tileY(slot);
  let var9 = var7 / 512.0;
  let var11 = (var7 + 15.99) / 512.0;
  let var13 = var8 / 512.0;
  let var15 = (var8 + 15.99) / 512.0;
  let var17 = v.meta(x, y, z);
  let var18 = 0.0;
  let var20 = 0.05;
  if (var17 === 5) {
    g.vertex(x + var20, y + 1 + var18, z + 1 + var18, var9, var13);
    g.vertex(x + var20, y + 0 - var18, z + 1 + var18, var9, var15);
    g.vertex(x + var20, y + 0 - var18, z + 0 - var18, var11, var15);
    g.vertex(x + var20, y + 1 + var18, z + 0 - var18, var11, var13);
  }

  if (var17 === 4) {
    g.vertex(x + 1 - var20, y + 0 - var18, z + 1 + var18, var11, var15);
    g.vertex(x + 1 - var20, y + 1 + var18, z + 1 + var18, var11, var13);
    g.vertex(x + 1 - var20, y + 1 + var18, z + 0 - var18, var9, var13);
    g.vertex(x + 1 - var20, y + 0 - var18, z + 0 - var18, var9, var15);
  }

  if (var17 === 3) {
    g.vertex(x + 1 + var18, y + 0 - var18, z + var20, var11, var15);
    g.vertex(x + 1 + var18, y + 1 + var18, z + var20, var11, var13);
    g.vertex(x + 0 - var18, y + 1 + var18, z + var20, var9, var13);
    g.vertex(x + 0 - var18, y + 0 - var18, z + var20, var9, var15);
  }

  if (var17 === 2) {
    g.vertex(x + 1 + var18, y + 1 + var18, z + 1 - var20, var9, var13);
    g.vertex(x + 1 + var18, y + 0 - var18, z + 1 - var20, var9, var15);
    g.vertex(x + 0 - var18, y + 0 - var18, z + 1 - var20, var11, var15);
    g.vertex(x + 0 - var18, y + 1 + var18, z + 1 - var20, var11, var13);
  }
}

/** Vine (render type 20): a quad on each wall named by meta bits (1 +Z, 2 −X, 4 −Z, 8 +X) and one under a solid block above. */

export function drawVine(
  g: GeoBuilder,
  v: Voxels,
  x: number,
  y: number,
  z: number,
  slot: number,
  solidAbove: boolean,
): void {
  let var6 = slot;

  let var7 = 1.0;
  g.color(var7 * FOLIAGE[0], var7 * FOLIAGE[1], var7 * FOLIAGE[2]);
  let var8 = 0;
  let var9 = 0;
  let var10 = 0;
  var8 = tileX(var6);
  var9 = tileY(var6);
  var10 = var8 / 512.0;
  let var12 = (var8 + 15.99) / 512.0;
  let var14 = var9 / 512.0;
  let var16 = (var9 + 15.99) / 512.0;
  let var18 = 0.05;
  let var20 = v.meta(x, y, z);
  if ((var20 & 2) !== 0) {
    g.vertex(x + var18, y + 1, z + 1, var10, var14);
    g.vertex(x + var18, y + 0, z + 1, var10, var16);
    g.vertex(x + var18, y + 0, z + 0, var12, var16);
    g.vertex(x + var18, y + 1, z + 0, var12, var14);
    g.vertex(x + var18, y + 1, z + 0, var12, var14);
    g.vertex(x + var18, y + 0, z + 0, var12, var16);
    g.vertex(x + var18, y + 0, z + 1, var10, var16);
    g.vertex(x + var18, y + 1, z + 1, var10, var14);
  }

  if ((var20 & 8) !== 0) {
    g.vertex(x + 1 - var18, y + 0, z + 1, var12, var16);
    g.vertex(x + 1 - var18, y + 1, z + 1, var12, var14);
    g.vertex(x + 1 - var18, y + 1, z + 0, var10, var14);
    g.vertex(x + 1 - var18, y + 0, z + 0, var10, var16);
    g.vertex(x + 1 - var18, y + 0, z + 0, var10, var16);
    g.vertex(x + 1 - var18, y + 1, z + 0, var10, var14);
    g.vertex(x + 1 - var18, y + 1, z + 1, var12, var14);
    g.vertex(x + 1 - var18, y + 0, z + 1, var12, var16);
  }

  if ((var20 & 4) !== 0) {
    g.vertex(x + 1, y + 0, z + var18, var12, var16);
    g.vertex(x + 1, y + 1, z + var18, var12, var14);
    g.vertex(x + 0, y + 1, z + var18, var10, var14);
    g.vertex(x + 0, y + 0, z + var18, var10, var16);
    g.vertex(x + 0, y + 0, z + var18, var10, var16);
    g.vertex(x + 0, y + 1, z + var18, var10, var14);
    g.vertex(x + 1, y + 1, z + var18, var12, var14);
    g.vertex(x + 1, y + 0, z + var18, var12, var16);
  }

  if ((var20 & 1) !== 0) {
    g.vertex(x + 1, y + 1, z + 1 - var18, var10, var14);
    g.vertex(x + 1, y + 0, z + 1 - var18, var10, var16);
    g.vertex(x + 0, y + 0, z + 1 - var18, var12, var16);
    g.vertex(x + 0, y + 1, z + 1 - var18, var12, var14);
    g.vertex(x + 0, y + 1, z + 1 - var18, var12, var14);
    g.vertex(x + 0, y + 0, z + 1 - var18, var12, var16);
    g.vertex(x + 1, y + 0, z + 1 - var18, var10, var16);
    g.vertex(x + 1, y + 1, z + 1 - var18, var10, var14);
  }

  if (solidAbove) {
    g.vertex(x + 1, y + 1 - var18, z + 0, var10, var14);
    g.vertex(x + 1, y + 1 - var18, z + 1, var10, var16);
    g.vertex(x + 0, y + 1 - var18, z + 1, var12, var16);
    g.vertex(x + 0, y + 1 - var18, z + 0, var12, var14);
  }
}

/** Crops (render type 6): four planes in a # shape, sunk 1/16 into the ground. */

export function drawCrops(g: GeoBuilder, x: number, y: number, z: number, slot: number): void {
  g.color(1, 1, 1);
  y -= 0.0625;
  let var10 = slot;

  let var11 = tileX(var10);
  let var12 = tileY(var10);
  let var13 = var11 / 512.0;
  let var15 = (var11 + 15.99) / 512.0;
  let var17 = var12 / 512.0;
  let var19 = (var12 + 15.99) / 512.0;
  let var21 = x + 0.5 - 0.25;
  let var23 = x + 0.5 + 0.25;
  let var25 = z + 0.5 - 0.5;
  let var27 = z + 0.5 + 0.5;
  g.vertex(var21, y + 1.0, var25, var13, var17);
  g.vertex(var21, y + 0.0, var25, var13, var19);
  g.vertex(var21, y + 0.0, var27, var15, var19);
  g.vertex(var21, y + 1.0, var27, var15, var17);
  g.vertex(var21, y + 1.0, var27, var13, var17);
  g.vertex(var21, y + 0.0, var27, var13, var19);
  g.vertex(var21, y + 0.0, var25, var15, var19);
  g.vertex(var21, y + 1.0, var25, var15, var17);
  g.vertex(var23, y + 1.0, var27, var13, var17);
  g.vertex(var23, y + 0.0, var27, var13, var19);
  g.vertex(var23, y + 0.0, var25, var15, var19);
  g.vertex(var23, y + 1.0, var25, var15, var17);
  g.vertex(var23, y + 1.0, var25, var13, var17);
  g.vertex(var23, y + 0.0, var25, var13, var19);
  g.vertex(var23, y + 0.0, var27, var15, var19);
  g.vertex(var23, y + 1.0, var27, var15, var17);
  var21 = x + 0.5 - 0.5;
  var23 = x + 0.5 + 0.5;
  var25 = z + 0.5 - 0.25;
  var27 = z + 0.5 + 0.25;
  g.vertex(var21, y + 1.0, var25, var13, var17);
  g.vertex(var21, y + 0.0, var25, var13, var19);
  g.vertex(var23, y + 0.0, var25, var15, var19);
  g.vertex(var23, y + 1.0, var25, var15, var17);
  g.vertex(var23, y + 1.0, var25, var13, var17);
  g.vertex(var23, y + 0.0, var25, var13, var19);
  g.vertex(var21, y + 0.0, var25, var15, var19);
  g.vertex(var21, y + 1.0, var25, var15, var17);
  g.vertex(var23, y + 1.0, var27, var13, var17);
  g.vertex(var23, y + 0.0, var27, var13, var19);
  g.vertex(var21, y + 0.0, var27, var15, var19);
  g.vertex(var21, y + 1.0, var27, var15, var17);
  g.vertex(var21, y + 1.0, var27, var13, var17);
  g.vertex(var21, y + 0.0, var27, var13, var19);
  g.vertex(var23, y + 0.0, var27, var15, var19);
  g.vertex(var23, y + 1.0, var27, var15, var17);
}

/** Stem (render type 19): a growing part (height by meta) or, bent towards a pumpkin, a horizontal part. */

export function drawStemUpright(g: GeoBuilder, x: number, y: number, z: number, slot: number, height: number): void {
  let var12 = slot;

  let var13 = tileX(var12);
  let var14 = tileY(var12);
  let var15 = var13 / 512.0;
  let var17 = (var13 + 15.99) / 512.0;
  let var19 = var14 / 512.0;
  let var21 = (var14 + 15.99 * height) / 512.0;
  let var23 = x + 0.5 - 0.45;
  let var25 = x + 0.5 + 0.45;
  let var27 = z + 0.5 - 0.45;
  let var29 = z + 0.5 + 0.45;
  g.vertex(var23, y + height, var27, var15, var19);
  g.vertex(var23, y + 0.0, var27, var15, var21);
  g.vertex(var25, y + 0.0, var29, var17, var21);
  g.vertex(var25, y + height, var29, var17, var19);
  g.vertex(var25, y + height, var29, var15, var19);
  g.vertex(var25, y + 0.0, var29, var15, var21);
  g.vertex(var23, y + 0.0, var27, var17, var21);
  g.vertex(var23, y + height, var27, var17, var19);
  g.vertex(var23, y + height, var29, var15, var19);
  g.vertex(var23, y + 0.0, var29, var15, var21);
  g.vertex(var25, y + 0.0, var27, var17, var21);
  g.vertex(var25, y + height, var27, var17, var19);
  g.vertex(var25, y + height, var27, var15, var19);
  g.vertex(var25, y + 0.0, var27, var15, var21);
  g.vertex(var23, y + 0.0, var29, var17, var21);
  g.vertex(var23, y + height, var29, var17, var19);
}

export function drawStemBent(
  g: GeoBuilder,
  x: number,
  y: number,
  z: number,
  slot: number,
  dir: number,
  height: number,
): void {
  let var13 = slot + 16;

  let var14 = tileX(var13);
  let var15 = tileY(var13);
  let var16 = var14 / 512.0;
  let var18 = (var14 + 15.99) / 512.0;
  let var20 = var15 / 512.0;
  let var22 = (var15 + 15.99 * height) / 512.0;
  let var24 = x + 0.5 - 0.5;
  let var26 = x + 0.5 + 0.5;
  let var28 = z + 0.5 - 0.5;
  let var30 = z + 0.5 + 0.5;
  let var32 = x + 0.5;
  let var34 = z + 0.5;
  if (((dir + 1) / 2) % 2 === 1) {
    let var36 = var18;
    var18 = var16;
    var16 = var36;
  }

  if (dir < 2) {
    g.vertex(var24, y + height, var34, var16, var20);
    g.vertex(var24, y + 0.0, var34, var16, var22);
    g.vertex(var26, y + 0.0, var34, var18, var22);
    g.vertex(var26, y + height, var34, var18, var20);
    g.vertex(var26, y + height, var34, var18, var20);
    g.vertex(var26, y + 0.0, var34, var18, var22);
    g.vertex(var24, y + 0.0, var34, var16, var22);
    g.vertex(var24, y + height, var34, var16, var20);
  } else {
    g.vertex(var32, y + height, var30, var16, var20);
    g.vertex(var32, y + 0.0, var30, var16, var22);
    g.vertex(var32, y + 0.0, var28, var18, var22);
    g.vertex(var32, y + height, var28, var18, var20);
    g.vertex(var32, y + height, var28, var18, var20);
    g.vertex(var32, y + 0.0, var28, var18, var22);
    g.vertex(var32, y + 0.0, var30, var16, var22);
    g.vertex(var32, y + height, var30, var16, var20);
  }
}

/** Fire (render type 3): crossed planes on the floor, or leaning flames on the sides of burnable neighbours. */

export function drawFire(
  g: GeoBuilder,
  v: Voxels,
  x: number,
  y: number,
  z: number,
  slot: number,
  opaque: (id: number) => boolean,
): void {
  g.color(1.0, 1.0, 1.0);
  let var7 = tileX(slot);
  let var8 = tileY(slot);
  let var9 = var7 / 512.0;
  let var11 = (var7 + 15.99) / 512.0;
  let var13 = var8 / 512.0;
  let var15 = (var8 + 15.99) / 512.0;
  let var17 = 1.4;
  // The client lets a fire with no support go out; in a schematic it stays, and with nothing to cling to (no floor and no
  // burning neighbour) it is drawn standing, as on the ground.
  const clings = [
    [-1, 0, 0],
    [1, 0, 0],
    [0, 0, -1],
    [0, 0, 1],
    [0, 1, 0],
  ].some(([dx, dy, dz]) => burns(v.id(x + dx, y + dy, z + dz)));
  if (!opaque(v.id(x, y - 1, z)) && !burns(v.id(x, y - 1, z)) && clings) {
    let var55 = 0.2;
    let var19 = 0.0625;
    if (((x + y + z) & 1) === 1) {
      var9 = var7 / 512.0;
      var11 = (var7 + 15.99) / 512.0;
      var13 = (var8 + 16) / 512.0;
      var15 = (var8 + 15.99 + 16.0) / 512.0;
    }

    if (((Math.trunc(x / 2) + Math.trunc(y / 2) + Math.trunc(z / 2)) & 1) === 1) {
      let var57 = var11;
      var11 = var9;
      var9 = var57;
    }

    if (burns(v.id(x - 1, y, z))) {
      g.vertex(x + var55, y + var17 + var19, z + 1, var11, var13);
      g.vertex(x + 0, y + 0 + var19, z + 1, var11, var15);
      g.vertex(x + 0, y + 0 + var19, z + 0, var9, var15);
      g.vertex(x + var55, y + var17 + var19, z + 0, var9, var13);
      g.vertex(x + var55, y + var17 + var19, z + 0, var9, var13);
      g.vertex(x + 0, y + 0 + var19, z + 0, var9, var15);
      g.vertex(x + 0, y + 0 + var19, z + 1, var11, var15);
      g.vertex(x + var55, y + var17 + var19, z + 1, var11, var13);
    }

    if (burns(v.id(x + 1, y, z))) {
      g.vertex(x + 1 - var55, y + var17 + var19, z + 0, var9, var13);
      g.vertex(x + 1 - 0, y + 0 + var19, z + 0, var9, var15);
      g.vertex(x + 1 - 0, y + 0 + var19, z + 1, var11, var15);
      g.vertex(x + 1 - var55, y + var17 + var19, z + 1, var11, var13);
      g.vertex(x + 1 - var55, y + var17 + var19, z + 1, var11, var13);
      g.vertex(x + 1 - 0, y + 0 + var19, z + 1, var11, var15);
      g.vertex(x + 1 - 0, y + 0 + var19, z + 0, var9, var15);
      g.vertex(x + 1 - var55, y + var17 + var19, z + 0, var9, var13);
    }

    if (burns(v.id(x, y, z - 1))) {
      g.vertex(x + 0, y + var17 + var19, z + var55, var11, var13);
      g.vertex(x + 0, y + 0 + var19, z + 0, var11, var15);
      g.vertex(x + 1, y + 0 + var19, z + 0, var9, var15);
      g.vertex(x + 1, y + var17 + var19, z + var55, var9, var13);
      g.vertex(x + 1, y + var17 + var19, z + var55, var9, var13);
      g.vertex(x + 1, y + 0 + var19, z + 0, var9, var15);
      g.vertex(x + 0, y + 0 + var19, z + 0, var11, var15);
      g.vertex(x + 0, y + var17 + var19, z + var55, var11, var13);
    }

    if (burns(v.id(x, y, z + 1))) {
      g.vertex(x + 1, y + var17 + var19, z + 1 - var55, var9, var13);
      g.vertex(x + 1, y + 0 + var19, z + 1 - 0, var9, var15);
      g.vertex(x + 0, y + 0 + var19, z + 1 - 0, var11, var15);
      g.vertex(x + 0, y + var17 + var19, z + 1 - var55, var11, var13);
      g.vertex(x + 0, y + var17 + var19, z + 1 - var55, var11, var13);
      g.vertex(x + 0, y + 0 + var19, z + 1 - 0, var11, var15);
      g.vertex(x + 1, y + 0 + var19, z + 1 - 0, var9, var15);
      g.vertex(x + 1, y + var17 + var19, z + 1 - var55, var9, var13);
    }

    if (burns(v.id(x, y + 1, z))) {
      let var58 = x + 0.5 + 0.5;
      let var60 = x + 0.5 - 0.5;
      let var62 = z + 0.5 + 0.5;
      let var64 = z + 0.5 - 0.5;
      let var66 = x + 0.5 - 0.5;
      let var68 = x + 0.5 + 0.5;
      let var70 = z + 0.5 - 0.5;
      let var34 = z + 0.5 + 0.5;
      let var36 = var7 / 512.0;
      let var38 = (var7 + 15.99) / 512.0;
      let var40 = var8 / 512.0;
      let var42 = (var8 + 15.99) / 512.0;
      ++y;
      let var44 = -0.2;
      if (((x + y + z) & 1) === 0) {
        g.vertex(var66, y + var44, z + 0, var38, var40);
        g.vertex(var58, y + 0, z + 0, var38, var42);
        g.vertex(var58, y + 0, z + 1, var36, var42);
        g.vertex(var66, y + var44, z + 1, var36, var40);
        var36 = var7 / 512.0;
        var38 = (var7 + 15.99) / 512.0;
        var40 = (var8 + 16) / 512.0;
        var42 = (var8 + 15.99 + 16.0) / 512.0;
        g.vertex(var68, y + var44, z + 1, var38, var40);
        g.vertex(var60, y + 0, z + 1, var38, var42);
        g.vertex(var60, y + 0, z + 0, var36, var42);
        g.vertex(var68, y + var44, z + 0, var36, var40);
      } else {
        g.vertex(x + 0, y + var44, var34, var38, var40);
        g.vertex(x + 0, y + 0, var64, var38, var42);
        g.vertex(x + 1, y + 0, var64, var36, var42);
        g.vertex(x + 1, y + var44, var34, var36, var40);
        var36 = var7 / 512.0;
        var38 = (var7 + 15.99) / 512.0;
        var40 = (var8 + 16) / 512.0;
        var42 = (var8 + 15.99 + 16.0) / 512.0;
        g.vertex(x + 1, y + var44, var70, var38, var40);
        g.vertex(x + 1, y + 0, var62, var38, var42);
        g.vertex(x + 0, y + 0, var62, var36, var42);
        g.vertex(x + 0, y + var44, var70, var36, var40);
      }
    }
  } else {
    let var18 = x + 0.5 + 0.2;
    let var20 = x + 0.5 - 0.2;
    let var22 = z + 0.5 + 0.2;
    let var24 = z + 0.5 - 0.2;
    let var26 = x + 0.5 - 0.3;
    let var28 = x + 0.5 + 0.3;
    let var30 = z + 0.5 - 0.3;
    let var32 = z + 0.5 + 0.3;
    g.vertex(var26, y + var17, z + 1, var11, var13);
    g.vertex(var18, y + 0, z + 1, var11, var15);
    g.vertex(var18, y + 0, z + 0, var9, var15);
    g.vertex(var26, y + var17, z + 0, var9, var13);
    g.vertex(var28, y + var17, z + 0, var11, var13);
    g.vertex(var20, y + 0, z + 0, var11, var15);
    g.vertex(var20, y + 0, z + 1, var9, var15);
    g.vertex(var28, y + var17, z + 1, var9, var13);
    var9 = var7 / 512.0;
    var11 = (var7 + 15.99) / 512.0;
    var13 = (var8 + 16) / 512.0;
    var15 = (var8 + 15.99 + 16.0) / 512.0;
    g.vertex(x + 1, y + var17, var32, var11, var13);
    g.vertex(x + 1, y + 0, var24, var11, var15);
    g.vertex(x + 0, y + 0, var24, var9, var15);
    g.vertex(x + 0, y + var17, var32, var9, var13);
    g.vertex(x + 0, y + var17, var30, var11, var13);
    g.vertex(x + 0, y + 0, var22, var11, var15);
    g.vertex(x + 1, y + 0, var22, var9, var15);
    g.vertex(x + 1, y + var17, var30, var9, var13);
    var18 = x + 0.5 - 0.5;
    var20 = x + 0.5 + 0.5;
    var22 = z + 0.5 - 0.5;
    var24 = z + 0.5 + 0.5;
    var26 = x + 0.5 - 0.4;
    var28 = x + 0.5 + 0.4;
    var30 = z + 0.5 - 0.4;
    var32 = z + 0.5 + 0.4;
    g.vertex(var26, y + var17, z + 0, var9, var13);
    g.vertex(var18, y + 0, z + 0, var9, var15);
    g.vertex(var18, y + 0, z + 1, var11, var15);
    g.vertex(var26, y + var17, z + 1, var11, var13);
    g.vertex(var28, y + var17, z + 1, var9, var13);
    g.vertex(var20, y + 0, z + 1, var9, var15);
    g.vertex(var20, y + 0, z + 0, var11, var15);
    g.vertex(var28, y + var17, z + 0, var11, var13);
    var9 = var7 / 512.0;
    var11 = (var7 + 15.99) / 512.0;
    var13 = var8 / 512.0;
    var15 = (var8 + 15.99) / 512.0;
    g.vertex(x + 0, y + var17, var32, var9, var13);
    g.vertex(x + 0, y + 0, var24, var9, var15);
    g.vertex(x + 1, y + 0, var24, var11, var15);
    g.vertex(x + 1, y + var17, var32, var11, var13);
    g.vertex(x + 1, y + var17, var30, var9, var13);
    g.vertex(x + 1, y + 0, var22, var9, var15);
    g.vertex(x + 0, y + 0, var22, var11, var15);
    g.vertex(x + 0, y + var17, var30, var11, var13);
  }
}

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

/** Glass pane / grating (render type 18): a thin pane joined to neighbours, edges drawn on the end caps. */

export function drawPane(
  g: GeoBuilder,
  v: Voxels,
  x: number,
  y: number,
  z: number,
  slot: number,
  edgeSlot: number,
  joins: (id: number) => boolean,
  open: (x: number, y: number, z: number) => boolean,
): void {
  let var7 = 1.0;
  g.color(var7, var7, var7);
  let var68 = slot;
  let var70 = edgeSlot;

  let var73 = tileX(var68);
  let var15 = tileY(var68);
  let var16 = var73 / 512.0;
  let var18 = (var73 + 7.99) / 512.0;
  let var20 = (var73 + 15.99) / 512.0;
  let var22 = var15 / 512.0;
  let var24 = (var15 + 15.99) / 512.0;
  let var26 = tileX(var70);
  let var27 = tileY(var70);
  let var28 = (var26 + 7) / 512.0;
  let var30 = (var26 + 8.99) / 512.0;
  let var32 = var27 / 512.0;
  let var34 = (var27 + 8) / 512.0;
  let var36 = (var27 + 15.99) / 512.0;
  let var38 = x;
  let var40 = x + 0.5;
  let var42 = x + 1;
  let var44 = z;
  let var46 = z + 0.5;
  let var48 = z + 1;
  let var50 = x + 0.5 - 0.0625;
  let var52 = x + 0.5 + 0.0625;
  let var54 = z + 0.5 - 0.0625;
  let var56 = z + 0.5 + 0.0625;
  let var58 = joins(v.id(x, y, z - 1));
  let var59 = joins(v.id(x, y, z + 1));
  let var60 = joins(v.id(x - 1, y, z));
  let var61 = joins(v.id(x + 1, y, z));
  let var62 = open(x, y + 1, z);
  let var63 = open(x, y - 1, z);
  let var64 = 0.001;
  let var66 = 1.0e-4;
  if ((!var60 || !var61) && (var60 || var61 || var58 || var59)) {
    if (var60 && !var61) {
      g.vertex(var38, y + 1, var46, var16, var22);
      g.vertex(var38, y + 0, var46, var16, var24);
      g.vertex(var40, y + 0, var46, var18, var24);
      g.vertex(var40, y + 1, var46, var18, var22);
      g.vertex(var40, y + 1, var46 - var64, var16, var22);
      g.vertex(var40, y + 0, var46 - var64, var16, var24);
      g.vertex(var38, y + 0, var46 - var64, var18, var24);
      g.vertex(var38, y + 1, var46 - var64, var18, var22);
      if (!var59 && !var58) {
        g.vertex(var40, y + 1, var56, var28, var32);
        g.vertex(var40, y + 0, var56, var28, var36);
        g.vertex(var40, y + 0, var54, var30, var36);
        g.vertex(var40, y + 1, var54, var30, var32);
        g.vertex(var40 - var64, y + 1, var54, var28, var32);
        g.vertex(var40 - var64, y + 0, var54, var28, var36);
        g.vertex(var40 - var64, y + 0, var56, var30, var36);
        g.vertex(var40 - var64, y + 1, var56, var30, var32);
      }

      if (var62 || (y < 255 && v.id(x - 1, y + 1, z) === 0)) {
        g.vertex(var38, y + 1 + var64, var56, var30, var34);
        g.vertex(var40, y + 1 + var64, var56, var30, var36);
        g.vertex(var40, y + 1 + var64, var54, var28, var36);
        g.vertex(var38, y + 1 + var64, var54, var28, var34);
        g.vertex(var40, y + 1 + var66, var56, var30, var34);
        g.vertex(var38, y + 1 + var66, var56, var30, var36);
        g.vertex(var38, y + 1 + var66, var54, var28, var36);
        g.vertex(var40, y + 1 + var66, var54, var28, var34);
      }

      if (var63 || (y > 1 && v.id(x - 1, y - 1, z) === 0)) {
        g.vertex(var38, y - var64, var56, var30, var34);
        g.vertex(var40, y - var64, var56, var30, var36);
        g.vertex(var40, y - var64, var54, var28, var36);
        g.vertex(var38, y - var64, var54, var28, var34);
        g.vertex(var40, y - var66, var56, var30, var34);
        g.vertex(var38, y - var66, var56, var30, var36);
        g.vertex(var38, y - var66, var54, var28, var36);
        g.vertex(var40, y - var66, var54, var28, var34);
      }
    } else if (!var60 && var61) {
      g.vertex(var40, y + 1, var46, var18, var22);
      g.vertex(var40, y + 0, var46, var18, var24);
      g.vertex(var42, y + 0, var46, var20, var24);
      g.vertex(var42, y + 1, var46, var20, var22);
      g.vertex(var42, y + 1, var46 - var64, var18, var22);
      g.vertex(var42, y + 0, var46 - var64, var18, var24);
      g.vertex(var40, y + 0, var46 - var64, var20, var24);
      g.vertex(var40, y + 1, var46 - var64, var20, var22);
      if (!var59 && !var58) {
        g.vertex(var40, y + 1, var56, var28, var32);
        g.vertex(var40, y + 0, var56, var28, var36);
        g.vertex(var40, y + 0, var54, var30, var36);
        g.vertex(var40, y + 1, var54, var30, var32);
        g.vertex(var40 - var64, y + 1, var54, var28, var32);
        g.vertex(var40 - var64, y + 0, var54, var28, var36);
        g.vertex(var40 - var64, y + 0, var56, var30, var36);
        g.vertex(var40 - var64, y + 1, var56, var30, var32);
      }

      if (var62 || (y < 255 && v.id(x + 1, y + 1, z) === 0)) {
        g.vertex(var40, y + 1 + var64, var56, var30, var32);
        g.vertex(var42, y + 1 + var64, var56, var30, var34);
        g.vertex(var42, y + 1 + var64, var54, var28, var34);
        g.vertex(var40, y + 1 + var64, var54, var28, var32);
        g.vertex(var42, y + 1 + var66, var56, var30, var32);
        g.vertex(var40, y + 1 + var66, var56, var30, var34);
        g.vertex(var40, y + 1 + var66, var54, var28, var34);
        g.vertex(var42, y + 1 + var66, var54, var28, var32);
      }

      if (var63 || (y > 1 && v.id(x + 1, y - 1, z) === 0)) {
        g.vertex(var40, y - var64, var56, var30, var32);
        g.vertex(var42, y - var64, var56, var30, var34);
        g.vertex(var42, y - var64, var54, var28, var34);
        g.vertex(var40, y - var64, var54, var28, var32);
        g.vertex(var42, y - var66, var56, var30, var32);
        g.vertex(var40, y - var66, var56, var30, var34);
        g.vertex(var40, y - var66, var54, var28, var34);
        g.vertex(var42, y - var66, var54, var28, var32);
      }
    }
  } else {
    g.vertex(var38, y + 1, var46, var16, var22);
    g.vertex(var38, y + 0, var46, var16, var24);
    g.vertex(var42, y + 0, var46, var20, var24);
    g.vertex(var42, y + 1, var46, var20, var22);
    g.vertex(var42, y + 1, var46 - var64, var16, var22);
    g.vertex(var42, y + 0, var46 - var64, var16, var24);
    g.vertex(var38, y + 0, var46 - var64, var20, var24);
    g.vertex(var38, y + 1, var46 - var64, var20, var22);
    if (var62) {
      g.vertex(var38, y + 1 + var64, var56, var30, var36);
      g.vertex(var42, y + 1 + var64, var56, var30, var32);
      g.vertex(var42, y + 1 + var64, var54, var28, var32);
      g.vertex(var38, y + 1 + var64, var54, var28, var36);
      g.vertex(var42, y + 1 + var66, var56, var30, var36);
      g.vertex(var38, y + 1 + var66, var56, var30, var32);
      g.vertex(var38, y + 1 + var66, var54, var28, var32);
      g.vertex(var42, y + 1 + var66, var54, var28, var36);
    } else {
      if (y < 255 && v.id(x - 1, y + 1, z) === 0) {
        g.vertex(var38, y + 1 + var64, var56, var30, var34);
        g.vertex(var40, y + 1 + var64, var56, var30, var36);
        g.vertex(var40, y + 1 + var64, var54, var28, var36);
        g.vertex(var38, y + 1 + var64, var54, var28, var34);
        g.vertex(var40, y + 1 + var66, var56, var30, var34);
        g.vertex(var38, y + 1 + var66, var56, var30, var36);
        g.vertex(var38, y + 1 + var66, var54, var28, var36);
        g.vertex(var40, y + 1 + var66, var54, var28, var34);
      }

      if (y < 255 && v.id(x + 1, y + 1, z) === 0) {
        g.vertex(var40, y + 1 + var64, var56, var30, var32);
        g.vertex(var42, y + 1 + var64, var56, var30, var34);
        g.vertex(var42, y + 1 + var64, var54, var28, var34);
        g.vertex(var40, y + 1 + var64, var54, var28, var32);
        g.vertex(var42, y + 1 + var66, var56, var30, var32);
        g.vertex(var40, y + 1 + var66, var56, var30, var34);
        g.vertex(var40, y + 1 + var66, var54, var28, var34);
        g.vertex(var42, y + 1 + var66, var54, var28, var32);
      }
    }

    if (var63) {
      g.vertex(var38, y - var64, var56, var30, var36);
      g.vertex(var42, y - var64, var56, var30, var32);
      g.vertex(var42, y - var64, var54, var28, var32);
      g.vertex(var38, y - var64, var54, var28, var36);
      g.vertex(var42, y - var66, var56, var30, var36);
      g.vertex(var38, y - var66, var56, var30, var32);
      g.vertex(var38, y - var66, var54, var28, var32);
      g.vertex(var42, y - var66, var54, var28, var36);
    } else {
      if (y > 1 && v.id(x - 1, y - 1, z) === 0) {
        g.vertex(var38, y - var64, var56, var30, var34);
        g.vertex(var40, y - var64, var56, var30, var36);
        g.vertex(var40, y - var64, var54, var28, var36);
        g.vertex(var38, y - var64, var54, var28, var34);
        g.vertex(var40, y - var66, var56, var30, var34);
        g.vertex(var38, y - var66, var56, var30, var36);
        g.vertex(var38, y - var66, var54, var28, var36);
        g.vertex(var40, y - var66, var54, var28, var34);
      }

      if (y > 1 && v.id(x + 1, y - 1, z) === 0) {
        g.vertex(var40, y - var64, var56, var30, var32);
        g.vertex(var42, y - var64, var56, var30, var34);
        g.vertex(var42, y - var64, var54, var28, var34);
        g.vertex(var40, y - var64, var54, var28, var32);
        g.vertex(var42, y - var66, var56, var30, var32);
        g.vertex(var40, y - var66, var56, var30, var34);
        g.vertex(var40, y - var66, var54, var28, var34);
        g.vertex(var42, y - var66, var54, var28, var32);
      }
    }
  }

  if ((!var58 || !var59) && (var60 || var61 || var58 || var59)) {
    if (var58 && !var59) {
      g.vertex(var40, y + 1, var46, var16, var22);
      g.vertex(var40, y + 0, var46, var16, var24);
      g.vertex(var40, y + 0, var44, var18, var24);
      g.vertex(var40, y + 1, var44, var18, var22);
      g.vertex(var40 - var64, y + 1, var44, var16, var22);
      g.vertex(var40 - var64, y + 0, var44, var16, var24);
      g.vertex(var40 - var64, y + 0, var46, var18, var24);
      g.vertex(var40 - var64, y + 1, var46, var18, var22);
      if (!var61 && !var60) {
        g.vertex(var50, y + 1, var46, var28, var32);
        g.vertex(var50, y + 0, var46, var28, var36);
        g.vertex(var52, y + 0, var46, var30, var36);
        g.vertex(var52, y + 1, var46, var30, var32);
        g.vertex(var52, y + 1, var46 - 0.01, var28, var32);
        g.vertex(var52, y + 0, var46 - 0.01, var28, var36);
        g.vertex(var50, y + 0, var46 - 0.01, var30, var36);
        g.vertex(var50, y + 1, var46 - 0.01, var30, var32);
      }

      if (var62 || (y < 255 && v.id(x, y + 1, z - 1) === 0)) {
        g.vertex(var50, y + 1 + var64, var44, var30, var32);
        g.vertex(var50, y + 1 + var64, var46, var30, var34);
        g.vertex(var52, y + 1 + var64, var46, var28, var34);
        g.vertex(var52, y + 1 + var64, var44, var28, var32);
        g.vertex(var50, y + 1 + var66, var46, var30, var32);
        g.vertex(var50, y + 1 + var66, var44, var30, var34);
        g.vertex(var52, y + 1 + var66, var44, var28, var34);
        g.vertex(var52, y + 1 + var66, var46, var28, var32);
      }

      if (var63 || (y > 1 && v.id(x, y - 1, z - 1) === 0)) {
        g.vertex(var50, y - var64, var44, var30, var32);
        g.vertex(var50, y - var64, var46, var30, var34);
        g.vertex(var52, y - var64, var46, var28, var34);
        g.vertex(var52, y - var64, var44, var28, var32);
        g.vertex(var50, y - var66, var46, var30, var32);
        g.vertex(var50, y - var66, var44, var30, var34);
        g.vertex(var52, y - var66, var44, var28, var34);
        g.vertex(var52, y - var66, var46, var28, var32);
      }
    } else if (!var58 && var59) {
      g.vertex(var40, y + 1, var48, var18, var22);
      g.vertex(var40, y + 0, var48, var18, var24);
      g.vertex(var40, y + 0, var46, var20, var24);
      g.vertex(var40, y + 1, var46, var20, var22);
      g.vertex(var40 - var64, y + 1, var46, var18, var22);
      g.vertex(var40 - var64, y + 0, var46, var18, var24);
      g.vertex(var40 - var64, y + 0, var48, var20, var24);
      g.vertex(var40 - var64, y + 1, var48, var20, var22);
      if (!var61 && !var60) {
        g.vertex(var50, y + 1, var46, var28, var32);
        g.vertex(var50, y + 0, var46, var28, var36);
        g.vertex(var52, y + 0, var46, var30, var36);
        g.vertex(var52, y + 1, var46, var30, var32);
        g.vertex(var52, y + 1, var46 - var64, var28, var32);
        g.vertex(var52, y + 0, var46 - var64, var28, var36);
        g.vertex(var50, y + 0, var46 - var64, var30, var36);
        g.vertex(var50, y + 1, var46 - var64, var30, var32);
      }

      if (var62 || (y < 255 && v.id(x, y + 1, z + 1) === 0)) {
        g.vertex(var50, y + 1 + var64, var46, var28, var34);
        g.vertex(var50, y + 1 + var64, var48, var28, var36);
        g.vertex(var52, y + 1 + var64, var48, var30, var36);
        g.vertex(var52, y + 1 + var64, var46, var30, var34);
        g.vertex(var50, y + 1 + var66, var48, var28, var34);
        g.vertex(var50, y + 1 + var66, var46, var28, var36);
        g.vertex(var52, y + 1 + var66, var46, var30, var36);
        g.vertex(var52, y + 1 + var66, var48, var30, var34);
      }

      if (var63 || (y > 1 && v.id(x, y - 1, z + 1) === 0)) {
        g.vertex(var50, y - var64, var46, var28, var34);
        g.vertex(var50, y - var64, var48, var28, var36);
        g.vertex(var52, y - var64, var48, var30, var36);
        g.vertex(var52, y - var64, var46, var30, var34);
        g.vertex(var50, y - var66, var48, var28, var34);
        g.vertex(var50, y - var66, var46, var28, var36);
        g.vertex(var52, y - var66, var46, var30, var36);
        g.vertex(var52, y - var66, var48, var30, var34);
      }
    }
  } else {
    g.vertex(var40, y + 1, var48, var16, var22);
    g.vertex(var40, y + 0, var48, var16, var24);
    g.vertex(var40, y + 0, var44, var20, var24);
    g.vertex(var40, y + 1, var44, var20, var22);
    g.vertex(var40 - var64, y + 1, var44, var16, var22);
    g.vertex(var40 - var64, y + 0, var44, var16, var24);
    g.vertex(var40 - var64, y + 0, var48, var20, var24);
    g.vertex(var40 - var64, y + 1, var48, var20, var22);
    if (var62) {
      g.vertex(var52, y + 1 + var64, var48, var30, var36);
      g.vertex(var52, y + 1 + var64, var44, var30, var32);
      g.vertex(var50, y + 1 + var64, var44, var28, var32);
      g.vertex(var50, y + 1 + var64, var48, var28, var36);
      g.vertex(var52, y + 1 + var66, var44, var30, var36);
      g.vertex(var52, y + 1 + var66, var48, var30, var32);
      g.vertex(var50, y + 1 + var66, var48, var28, var32);
      g.vertex(var50, y + 1 + var66, var44, var28, var36);
    } else {
      if (y < 255 && v.id(x, y + 1, z - 1) === 0) {
        g.vertex(var50, y + 1 + var64, var44, var30, var32);
        g.vertex(var50, y + 1 + var64, var46, var30, var34);
        g.vertex(var52, y + 1 + var64, var46, var28, var34);
        g.vertex(var52, y + 1 + var64, var44, var28, var32);
        g.vertex(var50, y + 1 + var66, var46, var30, var32);
        g.vertex(var50, y + 1 + var66, var44, var30, var34);
        g.vertex(var52, y + 1 + var66, var44, var28, var34);
        g.vertex(var52, y + 1 + var66, var46, var28, var32);
      }

      if (y < 255 && v.id(x, y + 1, z + 1) === 0) {
        g.vertex(var50, y + 1 + var64, var46, var28, var34);
        g.vertex(var50, y + 1 + var64, var48, var28, var36);
        g.vertex(var52, y + 1 + var64, var48, var30, var36);
        g.vertex(var52, y + 1 + var64, var46, var30, var34);
        g.vertex(var50, y + 1 + var66, var48, var28, var34);
        g.vertex(var50, y + 1 + var66, var46, var28, var36);
        g.vertex(var52, y + 1 + var66, var46, var30, var36);
        g.vertex(var52, y + 1 + var66, var48, var30, var34);
      }
    }

    if (var63) {
      g.vertex(var52, y - var64, var48, var30, var36);
      g.vertex(var52, y - var64, var44, var30, var32);
      g.vertex(var50, y - var64, var44, var28, var32);
      g.vertex(var50, y - var64, var48, var28, var36);
      g.vertex(var52, y - var66, var44, var30, var36);
      g.vertex(var52, y - var66, var48, var30, var32);
      g.vertex(var50, y - var66, var48, var28, var32);
      g.vertex(var50, y - var66, var44, var28, var36);
    } else {
      if (y > 1 && v.id(x, y - 1, z - 1) === 0) {
        g.vertex(var50, y - var64, var44, var30, var32);
        g.vertex(var50, y - var64, var46, var30, var34);
        g.vertex(var52, y - var64, var46, var28, var34);
        g.vertex(var52, y - var64, var44, var28, var32);
        g.vertex(var50, y - var66, var46, var30, var32);
        g.vertex(var50, y - var66, var44, var30, var34);
        g.vertex(var52, y - var66, var44, var28, var34);
        g.vertex(var52, y - var66, var46, var28, var32);
      }

      if (y > 1 && v.id(x, y - 1, z + 1) === 0) {
        g.vertex(var50, y - var64, var46, var28, var34);
        g.vertex(var50, y - var64, var48, var28, var36);
        g.vertex(var52, y - var64, var48, var30, var36);
        g.vertex(var52, y - var64, var46, var30, var34);
        g.vertex(var50, y - var66, var48, var28, var34);
        g.vertex(var50, y - var66, var46, var28, var36);
        g.vertex(var52, y - var66, var46, var30, var36);
        g.vertex(var52, y - var66, var48, var30, var34);
      }
    }
  }
}

/** Cocoa pod (render type 25): a box on the trunk side named by `meta & 3`, bigger with age (`meta >> 2`, 0–2). */

export function drawCocoa(g: GeoBuilder, v: Voxels, x: number, y: number, z: number, slot: number): void {
  g.color(1.0, 1.0, 1.0);
  let var6 = v.meta(x, y, z);
  let var7 = slot;
  let var8 = var6 & 3;
  let var9 = var6 >> 2;
  var7 = var7 + 2 - var9;
  let var10 = 4 + var9 * 2;
  let var11 = 5 + var9 * 2;
  let var12 = tileX(var7);
  let var13 = tileY(var7);
  let var14 = 15.0 - var10;
  let var16 = 15.0;
  let var18 = 4.0;
  let var20 = 4.0 + var11;
  let var22 = (var12 + var14) / 512.0;
  let var24 = (var12 + var16 - 0.01) / 512.0;
  let var26 = (var13 + var18) / 512.0;
  let var28 = (var13 + var20 - 0.01) / 512.0;
  let var30 = 0.0;
  let var32 = 0.0;
  switch (var8) {
    case 0:
      var30 = 8.0 - var10 / 2;
      var32 = 15.0 - var10;
      break;
    case 1:
      var30 = 1.0;
      var32 = 8.0 - var10 / 2;
      break;
    case 2:
      var30 = 8.0 - var10 / 2;
      var32 = 1.0;
      break;
    case 3:
      var30 = 15.0 - var10;
      var32 = 8.0 - var10 / 2;
  }

  let var34 = x + var30 / 16.0;
  let var36 = x + (var30 + var10) / 16.0;
  let var38 = y + (12.0 - var11) / 16.0;
  let var40 = y + 0.75;
  let var42 = z + var32 / 16.0;
  let var44 = z + (var32 + var10) / 16.0;
  g.vertex(var34, var38, var42, var22, var28);
  g.vertex(var34, var38, var44, var24, var28);
  g.vertex(var34, var40, var44, var24, var26);
  g.vertex(var34, var40, var42, var22, var26);
  g.vertex(var36, var38, var44, var22, var28);
  g.vertex(var36, var38, var42, var24, var28);
  g.vertex(var36, var40, var42, var24, var26);
  g.vertex(var36, var40, var44, var22, var26);
  g.vertex(var36, var38, var42, var22, var28);
  g.vertex(var34, var38, var42, var24, var28);
  g.vertex(var34, var40, var42, var24, var26);
  g.vertex(var36, var40, var42, var22, var26);
  g.vertex(var34, var38, var44, var22, var28);
  g.vertex(var36, var38, var44, var24, var28);
  g.vertex(var36, var40, var44, var24, var26);
  g.vertex(var34, var40, var44, var22, var26);
  let var46 = var10;
  if (var9 >= 2) {
    var46 = var10 - 1;
  }

  var22 = (var12 + 0) / 512.0;
  var24 = (var12 + var46 - 0.01) / 512.0;
  var26 = (var13 + 0) / 512.0;
  var28 = (var13 + var46 - 0.01) / 512.0;
  g.vertex(var34, var40, var44, var22, var28);
  g.vertex(var36, var40, var44, var24, var28);
  g.vertex(var36, var40, var42, var24, var26);
  g.vertex(var34, var40, var42, var22, var26);
  g.vertex(var34, var38, var42, var22, var26);
  g.vertex(var36, var38, var42, var24, var26);
  g.vertex(var36, var38, var44, var24, var28);
  g.vertex(var34, var38, var44, var22, var28);
  var22 = (var12 + 12) / 512.0;
  var24 = (var12 + 16 - 0.01) / 512.0;
  var26 = (var13 + 0) / 512.0;
  var28 = (var13 + 4 - 0.01) / 512.0;
  var30 = 8.0;
  var32 = 0.0;
  switch (var8) {
    case 0:
      var30 = 8.0;
      var32 = 12.0;
      let var66 = var22;
      var22 = var24;
      var24 = var66;
      break;
    case 1:
      var30 = 0.0;
      var32 = 8.0;
      break;
    case 2:
      var30 = 8.0;
      var32 = 0.0;
      break;
    case 3:
      var30 = 12.0;
      var32 = 8.0;
      let var47 = var22;
      var22 = var24;
      var24 = var47;
  }

  var34 = x + var30 / 16.0;
  var36 = x + (var30 + 4.0) / 16.0;
  var38 = y + 0.75;
  var40 = y + 1.0;
  var42 = z + var32 / 16.0;
  var44 = z + (var32 + 4.0) / 16.0;
  if (var8 !== 2 && var8 !== 0) {
    if (var8 === 1 || var8 === 3) {
      g.vertex(var36, var38, var42, var22, var28);
      g.vertex(var34, var38, var42, var24, var28);
      g.vertex(var34, var40, var42, var24, var26);
      g.vertex(var36, var40, var42, var22, var26);
      g.vertex(var34, var38, var42, var24, var28);
      g.vertex(var36, var38, var42, var22, var28);
      g.vertex(var36, var40, var42, var22, var26);
      g.vertex(var34, var40, var42, var24, var26);
    }
  } else {
    g.vertex(var34, var38, var42, var24, var28);
    g.vertex(var34, var38, var44, var22, var28);
    g.vertex(var34, var40, var44, var22, var26);
    g.vertex(var34, var40, var42, var24, var26);
    g.vertex(var34, var38, var44, var22, var28);
    g.vertex(var34, var38, var42, var24, var28);
    g.vertex(var34, var40, var42, var24, var26);
    g.vertex(var34, var40, var44, var22, var26);
  }
}

/** Lily pad (render type 23): a quad 1/64 over the water, turned by a hash of its position; tinted green. */
export function drawLily(g: GeoBuilder, x: number, y: number, z: number, slot: number): void {
  const var7 = tileX(slot);
  const var8 = tileY(slot);
  const var9 = 0.015625;
  const var10 = var7 / 512;
  const var12 = (var7 + 15.99) / 512;
  const var14 = var8 / 512;
  const var16 = (var8 + 15.99) / 512;
  let h = BigInt(Math.imul(x, 3129871)) ^ (BigInt(z) * 116129781n) ^ BigInt(y);
  h = BigInt.asIntN(64, h * h * 42317861n + h * 11n);
  const var20 = Number((h >> 16n) & 3n);
  const var21 = x + 0.5;
  const var22 = z + 0.5;
  const var23 = (var20 & 1) * 0.5 * (1 - (Math.trunc(var20 / 2) % 2) * 2);
  const var24 = ((var20 + 1) & 1) * 0.5 * (1 - (Math.trunc((var20 + 1) / 2) % 2) * 2);
  g.color(LILY_TINT[0], LILY_TINT[1], LILY_TINT[2]);
  g.vertex(var21 + var23 - var24, y + var9, var22 + var23 + var24, var10, var14);
  g.vertex(var21 + var23 + var24, y + var9, var22 - var23 + var24, var12, var14);
  g.vertex(var21 - var23 + var24, y + var9, var22 - var23 - var24, var12, var16);
  g.vertex(var21 - var23 - var24, y + var9, var22 + var23 - var24, var10, var16);
  g.color(LILY_TINT[0] / 2, LILY_TINT[1] / 2, LILY_TINT[2] / 2);
  g.vertex(var21 - var23 - var24, y + var9, var22 + var23 - var24, var10, var16);
  g.vertex(var21 - var23 + var24, y + var9, var22 - var23 - var24, var12, var16);
  g.vertex(var21 + var23 + var24, y + var9, var22 - var23 + var24, var12, var14);
  g.vertex(var21 + var23 - var24, y + var9, var22 + var23 - var24 + 0, var10, var14);
}

/** Stem (render type 19) as the client draws it: upright by meta, or, full-grown, bent towards a `fruit` neighbour. */
export function drawStem(
  g: GeoBuilder,
  v: Voxels,
  x: number,
  y: number,
  z: number,
  meta: number,
  slot: number,
  fruit: number,
): void {
  const t = stemTint(meta);
  g.color(t[0], t[1], t[2]);
  const bent =
    meta < 7
      ? -1
      : v.id(x - 1, y, z) === fruit
        ? 0
        : v.id(x + 1, y, z) === fruit
          ? 1
          : v.id(x, y, z - 1) === fruit
            ? 2
            : v.id(x, y, z + 1) === fruit
              ? 3
              : -1;
  const height = (meta * 2 + 2) / 16;
  if (bent < 0) drawStemUpright(g, x, y, z, slot, height);
  else {
    drawStemUpright(g, x, y, z, slot, 0.5);
    drawStemBent(g, x, y, z, slot, bent, height);
  }
}

/** Stem colour by growth: green at first, browner when ripe. */
export function stemTint(meta: number): [number, number, number] {
  return [(meta * 32) / 255, (255 - meta * 8) / 255, (meta * 4) / 255];
}

/** Tint of the lily pad. */
const LILY_TINT: [number, number, number] = [0x20 / 255, 0x80 / 255, 0x30 / 255];

/** Ids of the blocks that catch fire (the flammable table of the fire block). */
const FLAMMABLE = new Set([
  5, 85, 53, 162, 163, 164, 165, 17, 186, 145, 18, 219, 210, 146, 47, 46, 31, 106, 234, 201, 144, 143, 148, 166,
]);
const burns = (id: number): boolean => FLAMMABLE.has(id);

/**
 * Cactus (render type 13): the top and bottom are the faces of the block's bounds, the sides are those faces pulled
 * in by 1/16. The cactus has the whole block as bounds; the pot a block less 1/16 on every side.
 */
export function drawCactus(
  g: GeoBuilder,
  x: number,
  y: number,
  z: number,
  tex: (side: number) => number,
  visible: (side: number) => boolean,
  b: Bounds = FULL,
): void {
  drawBox(g, x, y, z, b, tex, (s) => s < 2 && visible(s));
  // Each side face keeps the extent of the bounds and moves inwards by 1/16.
  const p = 0.0625;
  const moved = [
    box(b.x0, b.y0, b.z0 + p, b.x1, b.y1, b.z1),
    box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1 - p),
    box(b.x0 + p, b.y0, b.z0, b.x1, b.y1, b.z1),
    box(b.x0, b.y0, b.z0, b.x1 - p, b.y1, b.z1),
  ];
  for (let s = 2; s < 6; s++) drawBox(g, x, y, z, moved[s - 2], tex, (side) => side === s && visible(s));
}

// ── Sphere block 149 (render type 31): a sphere, a cylinder, a pyramid, a cone of stacked cylinders ─────────────────
// Ports of the client's three solid-of-revolution routines. The client draws them with its own texture coordinates
// (a few texels of the tile, even from the neighbouring slot); they are kept as they are. Every face is emitted for
// both sides, as the client draws these without culling.

const SEGMENTS = 24;

function quadBoth(
  g: GeoBuilder,
  a: [number, number, number, number, number],
  b: [number, number, number, number, number],
  c: [number, number, number, number, number],
  d: [number, number, number, number, number],
): void {
  for (const p of [a, b, c, d]) g.vertex(...p);
  for (const p of [d, c, b, a]) g.vertex(...p);
}

/** A triangle fan around `centre`, as quads with the last corner repeated. */
function fanBoth(
  g: GeoBuilder,
  centre: [number, number, number, number, number],
  ring: [number, number, number, number, number][],
): void {
  for (let i = 0; i + 1 < ring.length; i++) quadBoth(g, centre, ring[i], ring[i + 1], ring[i + 1]);
}

/** A sphere of radius 0.5 in the middle of the block. */
export function drawSphere(g: GeoBuilder, x: number, y: number, z: number, slot: number): void {
  g.color(1, 1, 1);
  const n = SEGMENTS;
  const half = n / 2;
  const u0 = tileX(slot) / 512;
  const v0 = tileY(slot) / 512;
  const cx = x + 0.5;
  const cy = y + 0.5;
  const cz = z + 0.5;
  for (let i = 0; i < n; i++) {
    const lat0 = Math.PI * (-0.5 + i / n);
    const lat1 = Math.PI * (-0.5 + (i + 1) / n);
    const strip = (j: number): [[number, number, number, number, number], [number, number, number, number, number]] => {
      const a = (Math.PI * 2 * (j - 1)) / n;
      const k = j < half ? j : n - j;
      const u = k / n / 16 + u0;
      const v = i / n / 32 + v0;
      const r = 0.5;
      return [
        [cx + Math.cos(a) * r * Math.cos(lat0), cy + Math.sin(lat0) * r, cz + Math.sin(a) * r * Math.cos(lat0), u, v],
        [
          cx + Math.cos(a) * r * Math.cos(lat1),
          cy + Math.sin(lat1) * r,
          cz + Math.sin(a) * r * Math.cos(lat1),
          u,
          v + 1 / 32 / n,
        ],
      ];
    };
    for (let j = 0; j < n; j++) {
      const [t0, b0] = strip(j);
      const [t1, b1] = strip(j + 1);
      quadBoth(g, t0, b0, b1, t1);
    }
  }
}

/**
 * A cylinder (or a cone frustum) one block high with the given radii; `caps`: 1 draws the top, 2 the bottom. The
 * client takes the side strip from the slot before `slot` for x (and the zigzag of u between 3/64 and 4/64).
 */
export function drawCylinder(
  g: GeoBuilder,
  x: number,
  y: number,
  z: number,
  rBottom: number,
  rTop: number,
  slot: number,
  caps: number,
): void {
  g.color(1, 1, 1);
  const n = SEGMENTS;
  const cx = x + 0.5;
  const cy = y + 0.5;
  const cz = z + 0.5;
  const sx = tileX(slot - 1) / 512;
  const sy = tileY(slot) / 512;
  const cos = (j: number) => Math.cos((Math.PI * 2 * j) / n);
  const sin = (j: number) => Math.sin((Math.PI * 2 * j) / n);
  let u = 3 / 64;
  let du = 1 / 64 / 4;
  const cols: [[number, number, number, number, number], [number, number, number, number, number]][] = [];
  for (let j = 0; j <= n; j++) {
    cols.push([
      [cx + rBottom * cos(j), cy - 0.5, cz + rBottom * sin(j), u + sx, sy],
      [cx + rTop * cos(j), cy + 0.5, cz + rTop * sin(j), u + sx, 1 / 32 + sy],
    ]);
    u += du;
    if (u > 4 / 64 || u < 3 / 64) {
      u -= du;
      du = -du;
      u += du;
    }
  }
  for (let j = 0; j < n; j++) quadBoth(g, cols[j][0], cols[j][1], cols[j + 1][1], cols[j + 1][0]);
  const cu = tileX(slot) / 512;
  const capU = (1 / 32 + cu) / 32;
  if (caps & 1) {
    const ring: [number, number, number, number, number][] = [];
    for (let j = n; j >= 0; j--) ring.push([cx + rTop * cos(j), cy + 0.5, cz + rTop * sin(j), capU, 1 / 32 + sy]);
    fanBoth(g, [cx, cy + 0.5, cz, cu, sy], ring);
  }
  if (caps & 2) {
    const ring: [number, number, number, number, number][] = [];
    for (let j = 0; j <= n; j++) ring.push([cx + rBottom * cos(j), cy - 0.5, cz + rBottom * sin(j), capU, 1 / 32 + sy]);
    fanBoth(g, [cx, cy - 0.5, cz, cu, sy], ring);
  }
}

/** A square pyramid: the apex above the middle, the base on the bottom of the block (a full bottom face). */
export function drawPyramid(g: GeoBuilder, x: number, y: number, z: number, slot: number): void {
  g.color(1, 1, 1);
  const u0 = tileX(slot) / 512;
  const v0 = tileY(slot) / 512;
  const cx = x + 0.5;
  const cy = y + 0.5;
  const cz = z + 0.5;
  const apex: [number, number, number, number, number] = [cx, cy + 0.5, cz, 0.5 / 32 + u0, v0];
  const base: [number, number, number, number, number][] = [
    [cx - 0.5, cy - 0.5, cz + 0.5, u0, 1 / 32 + v0],
    [cx + 0.5, cy - 0.5, cz + 0.5, 1 / 32 + u0, 1 / 32 + v0],
    [cx + 0.5, cy - 0.5, cz - 0.5, u0, 1 / 32 + v0],
    [cx - 0.5, cy - 0.5, cz - 0.5, 1 / 32 + u0, 1 / 32 + v0],
  ];
  fanBoth(g, apex, [...base, base[0]]);
  // The bottom: the standard face.
  const U = tileX(slot);
  const V = tileY(slot);
  quadBoth(
    g,
    [x, y, z + 1, U / 512, (V + 15.99) / 512],
    [x, y, z, U / 512, V / 512],
    [x + 1, y, z, (U + 15.99) / 512, V / 512],
    [x + 1, y, z + 1, (U + 15.99) / 512, (V + 15.99) / 512],
  );
}
