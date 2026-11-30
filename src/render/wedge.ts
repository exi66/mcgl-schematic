// Diagonal half-block (client render type 102): a wedge cut from the block by its metadata (0–15). The client's
// face routines move the corners of each face for this type; the six face functions below are those branches, one
// per side (0 bottom, 1 top, 2 −Z, 3 +Z, 4 −X, 5 +X), with the block's bounds fixed to the whole block.
import { tileX, tileY } from './atlas';
import type { GeoBuilder } from './geometry';
import { SHADE } from './faces';

function wedgeFace0(g: GeoBuilder, x: number, y: number, z: number, slot: number, meta: number): void {
  let var10 = tileX(slot);
  let var11 = tileY(slot);
  let var12 = (var10 + 0 * 16.0) / 512.0;
  let var14 = (var10 + 1 * 16.0 - 0.01) / 512.0;
  let var16 = (var11 + 0 * 16.0) / 512.0;
  let var18 = (var11 + 1 * 16.0 - 0.01) / 512.0;
  if (0 < 0.0 || 1 > 1.0) {
    var12 = (var10 + 0.0) / 512.0;
    var14 = (var10 + 15.99) / 512.0;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var16 = (var11 + 0.0) / 512.0;
    var18 = (var11 + 15.99) / 512.0;
  }

  let var20 = var14;
  let var22 = var12;
  let var24 = var16;
  let var26 = var18;
  if (false) {
    var12 = (var10 + 0 * 16.0) / 512.0;
    var16 = (var11 + 16 - 1 * 16.0) / 512.0;
    var14 = (var10 + 1 * 16.0) / 512.0;
    var18 = (var11 + 16 - 0 * 16.0) / 512.0;
    var24 = var16;
    var26 = var18;
    var20 = var12;
    var22 = var14;
    var16 = var18;
    var18 = var24;
  } else if (false) {
    var12 = (var10 + 16 - 1 * 16.0) / 512.0;
    var16 = (var11 + 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 0 * 16.0) / 512.0;
    var18 = (var11 + 1 * 16.0) / 512.0;
    var20 = var14;
    var22 = var12;
    var12 = var14;
    var14 = var22;
    var24 = var18;
    var26 = var16;
  } else if (false) {
    var12 = (var10 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var16 = (var11 + 16 - 0 * 16.0) / 512.0;
    var18 = (var11 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var20 = var14;
    var22 = var12;
    var24 = var16;
    var26 = var18;
  }

  let var28 = x + 0;
  let var30 = x + 1;
  let var32 = y + 0;
  let var34 = z + 0;
  let var36 = z + 1;
  let var38 = y + 1;
  let var45 = meta;
  if (var45 === 12) {
    g.vertex(var28, var32, var36, var22, var26);
    g.vertex(var28, var38, var34, var12, var16);
    g.vertex(var30, var38, var34, var20, var24);
    g.vertex(var30, var38, var36, var14, var18);
  } else if (var45 === 13) {
    g.vertex(var30, var38, var36, var20, var24);
    g.vertex(var28, var38, var36, var14, var18);
    g.vertex(var28, var32, var34, var22, var26);
    g.vertex(var30, var38, var34, var12, var16);
  } else if (var45 === 14) {
    g.vertex(var28, var38, var36, var20, var24);
    g.vertex(var28, var38, var34, var14, var18);
    g.vertex(var30, var32, var34, var22, var26);
    g.vertex(var30, var38, var36, var12, var16);
  } else if (var45 === 15) {
    g.vertex(var30, var32, var36, var22, var26);
    g.vertex(var28, var38, var36, var12, var16);
    g.vertex(var28, var38, var34, var20, var24);
    g.vertex(var30, var38, var34, var14, var18);
  } else if (var45 === 4) {
    g.vertex(var28, var32, var36, var20, var24);
    g.vertex(var28, var32 + 1, var34, var14, var18);
    g.vertex(var30, var32 + 1, var34, var22, var26);
    g.vertex(var30, var32, var36, var12, var16);
  } else if (var45 === 5) {
    g.vertex(var28, var32, var36, var12, var16);
    g.vertex(var28, var32, var34, var20, var24);
    g.vertex(var30, var32 + 1, var34, var14, var18);
    g.vertex(var30, var32 + 1, var36, var22, var26);
  } else if (var45 === 6) {
    g.vertex(var28, var32 + 1, var36, var22, var26);
    g.vertex(var28, var32, var34, var12, var16);
    g.vertex(var30, var32, var34, var20, var24);
    g.vertex(var30, var32 + 1, var36, var14, var18);
  } else {
    g.vertex(var28, var32 + (var45 !== 6 && var45 !== 7 ? 0 : 1), var36, var14, var18);
    g.vertex(var28, var32 + (var45 !== 4 && var45 !== 7 ? 0 : 1), var34, var22, var26);
    g.vertex(var30, var32 + (var45 !== 4 && var45 !== 5 ? 0 : 1), var34, var12, var16);
    g.vertex(var30, var32 + (var45 !== 6 && var45 !== 5 ? 0 : 1), var36, var20, var24);
  }
}

function wedgeFace1(g: GeoBuilder, x: number, y: number, z: number, slot: number, meta: number): void {
  let var10 = tileX(slot);
  let var11 = tileY(slot);
  let var12 = (var10 + 0 * 16.0) / 512.0;
  let var14 = (var10 + 1 * 16.0 - 0.01) / 512.0;
  let var16 = (var11 + 0 * 16.0) / 512.0;
  let var18 = (var11 + 1 * 16.0 - 0.01) / 512.0;
  if (0 < 0.0 || 1 > 1.0) {
    var12 = (var10 + 0.0) / 512.0;
    var14 = (var10 + 15.99) / 512.0;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var16 = (var11 + 0.0) / 512.0;
    var18 = (var11 + 15.99) / 512.0;
  }

  let var20 = var14;
  let var22 = var12;
  let var24 = var16;
  let var26 = var18;
  if (false) {
    var12 = (var10 + 0 * 16.0) / 512.0;
    var16 = (var11 + 16 - 1 * 16.0) / 512.0;
    var14 = (var10 + 1 * 16.0) / 512.0;
    var18 = (var11 + 16 - 0 * 16.0) / 512.0;
    var24 = var16;
    var26 = var18;
    var20 = var12;
    var22 = var14;
    var16 = var18;
    var18 = var24;
  } else if (false) {
    var12 = (var10 + 16 - 1 * 16.0) / 512.0;
    var16 = (var11 + 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 0 * 16.0) / 512.0;
    var18 = (var11 + 1 * 16.0) / 512.0;
    var20 = var14;
    var22 = var12;
    var12 = var14;
    var14 = var22;
    var24 = var18;
    var26 = var16;
  } else if (false) {
    var12 = (var10 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var16 = (var11 + 16 - 0 * 16.0) / 512.0;
    var18 = (var11 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var20 = var14;
    var22 = var12;
    var24 = var16;
    var26 = var18;
  }

  let var28 = x + 0;
  let var30 = x + 1;
  let var32 = y + 1;
  let var34 = z + 0;
  let var36 = z + 1;
  let var43 = meta;
  if (var43 === 8) {
    g.vertex(var28, var32, var36, var22, var26);
    g.vertex(var30, y, var36, var14, var18);
    g.vertex(var30, y, var34, var20, var24);
    g.vertex(var28, y, var34, var12, var16);
  } else if (var43 === 9) {
    g.vertex(var30, y, var36, var20, var24);
    g.vertex(var30, y, var34, var12, var16);
    g.vertex(var28, var32, var34, var22, var26);
    g.vertex(var28, y, var36, var14, var18);
  } else if (var43 === 10) {
    g.vertex(var28, y, var36, var20, var24);
    g.vertex(var30, y, var36, var12, var16);
    g.vertex(var30, var32, var34, var22, var26);
    g.vertex(var28, y, var34, var14, var18);
  } else if (var43 === 11) {
    g.vertex(var30, var32, var36, var22, var26);
    g.vertex(var30, y, var34, var14, var18);
    g.vertex(var28, y, var34, var20, var24);
    g.vertex(var28, y, var36, var12, var16);
  } else if (var43 === 1) {
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 2 ? 0.0 : -1), var36, var22, var26);
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 0 ? 0.0 : -1), var34, var14, var18);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 0 ? 0.0 : -1), var34, var20, var24);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 2 ? 0.0 : -1), var36, var12, var16);
  } else if (var43 === 3) {
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 2 ? 0.0 : -1), var36, var20, var24);
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 0 ? 0.0 : -1), var34, var12, var16);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 0 ? 0.0 : -1), var34, var22, var26);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 2 ? 0.0 : -1), var36, var14, var18);
  } else if (var43 === 2) {
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 2 ? 0.0 : -1), var36, var14, var18);
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 0 ? 0.0 : -1), var34, var20, var24);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 0 ? 0.0 : -1), var34, var12, var16);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 2 ? 0.0 : -1), var36, var22, var26);
  } else {
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 2 ? 0.0 : -1), var36, var12, var16);
    g.vertex(var30, var32 + ((var43 as number) !== 1 && (var43 as number) !== 0 ? 0.0 : -1), var34, var22, var26);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 0 ? 0.0 : -1), var34, var14, var18);
    g.vertex(var28, var32 + ((var43 as number) !== 3 && (var43 as number) !== 2 ? 0.0 : -1), var36, var20, var24);
  }
}

function wedgeFace2(g: GeoBuilder, x: number, y: number, z: number, slot: number, meta: number): void {
  let var10 = tileX(slot);
  let var11 = tileY(slot);
  let var12 = (var10 + (0 + 0) * 16.0) / 512.0;
  let var14 = (var10 + (1 + 0) * 16.0 - 0.01) / 512.0;
  let var16 = (var11 + 16 - 1 * 16.0) / 512.0;
  let var18 = (var11 + 16 - 0 * 16.0 - 0.01) / 512.0;
  if (false) {
    let var20 = var12;
    var12 = var14;
    var14 = var20;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var12 = (var10 + 0.0) / 512.0;
    var14 = (var10 + 15.99) / 512.0;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var16 = (var11 + 0.0) / 512.0;
    var18 = (var11 + 15.99) / 512.0;
  }

  let var43 = var14;
  let var22 = var12;
  let var24 = var16;
  let var26 = var18;
  if (false) {
    var12 = (var10 + 0 * 16.0) / 512.0;
    var16 = (var11 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 1 * 16.0) / 512.0;
    var18 = (var11 + 16 - 1 * 16.0) / 512.0;
    var24 = var16;
    var26 = var18;
    var43 = var12;
    var22 = var14;
    var16 = var18;
    var18 = var24;
  } else if (false) {
    var12 = (var10 + 16 - 1 * 16.0) / 512.0;
    var16 = (var11 + 1 * 16.0 - 0.01) / 512.0;
    var14 = (var10 + 16 - 0 * 16.0 - 0.01) / 512.0;
    var18 = (var11 + 0 * 16.0) / 512.0;
    var43 = var14;
    var22 = var12;
    var12 = var14;
    var14 = var22;
    var24 = var18;
    var26 = var16;
  } else if (false) {
    var12 = (var10 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var16 = (var11 + 1 * 16.0) / 512.0;
    var18 = (var11 + 0 * 16.0 - 0.01) / 512.0;
    var43 = var14;
    var22 = var12;
    var24 = var16;
    var26 = var18;
  }

  let var28 = x + 0;
  let var30 = x + 1;
  let var32 = y + 0;
  let var34 = y + 1;
  let var36 = z + 0;
  let var44 = meta;
  if ((var44 as number) !== 1 && (var44 as number) !== 9) {
    if ((var44 as number) !== 5 && (var44 as number) !== 13) {
      if ((var44 as number) !== 7 && (var44 as number) !== 14) {
        if ((var44 as number) !== 3 && (var44 as number) !== 10) {
          g.vertex(var28, var34, var36, var43, var24);
        } else {
          g.vertex(var30, var34, var36, var12, var16);
        }

        g.vertex(var30, var34, var36, var12, var16);
        g.vertex(var30, var32, var36, var22, var26);
        g.vertex(var28, var32, var36, var14, var18);
      } else {
        g.vertex(var28, var34, var36, var43, var24);
        g.vertex(var28, var34, var36, var43, var24);
        g.vertex(var30, var34, var36, var12, var16);
        g.vertex(var30, var32, var36, var22, var26);
      }
    } else {
      g.vertex(var28, var34, var36, var43, var24);
      g.vertex(var30, var34, var36, var12, var16);
      g.vertex(var30, var34, var36, var12, var16);
      g.vertex(var28, var32, var36, var14, var18);
    }
  } else {
    g.vertex(var28, var34, var36, var43, var24);
    g.vertex(var30, var32, var36, var22, var26);
    g.vertex(var28, var32, var36, var14, var18);
    g.vertex(var28, var34, var36, var43, var24);
  }
}

function wedgeFace3(g: GeoBuilder, x: number, y: number, z: number, slot: number, meta: number): void {
  let var10 = tileX(slot);
  let var11 = tileY(slot);
  let var12 = (var10 + 0 * 16.0) / 512.0;
  let var14 = (var10 + 1 * 16.0 - 0.01) / 512.0;
  let var16 = (var11 + 16 - 1 * 16.0) / 512.0;
  let var18 = (var11 + 16 - 0 * 16.0 - 0.01) / 512.0;
  if (false) {
    let var20 = var12;
    var12 = var14;
    var14 = var20;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var12 = (var10 + 0.0) / 512.0;
    var14 = (var10 + 15.99) / 512.0;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var16 = (var11 + 0.0) / 512.0;
    var18 = (var11 + 15.99) / 512.0;
  }

  let var43 = var14;
  let var22 = var12;
  let var24 = var16;
  let var26 = var18;
  if (false) {
    var12 = (var10 + 0 * 16.0) / 512.0;
    var18 = (var11 + 16 - 0 * 16.0 - 0.01) / 512.0;
    var14 = (var10 + 1 * 16.0 - 0.01) / 512.0;
    var16 = (var11 + 16 - 1 * 16.0) / 512.0;
    var24 = var16;
    var26 = var18;
    var43 = var12;
    var22 = var14;
    var16 = var18;
    var18 = var24;
  } else if (false) {
    var12 = (var10 + 16 - 1 * 16.0) / 512.0;
    var16 = (var11 + 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 0 * 16.0) / 512.0;
    var18 = (var11 + 1 * 16.0) / 512.0;
    var43 = var14;
    var22 = var12;
    var12 = var14;
    var14 = var22;
    var24 = var18;
    var26 = var16;
  } else if (false) {
    var12 = (var10 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var16 = (var11 + 1 * 16.0) / 512.0;
    var18 = (var11 + 0 * 16.0 - 0.01) / 512.0;
    var43 = var14;
    var22 = var12;
    var24 = var16;
    var26 = var18;
  }

  let var28 = x + 0;
  let var30 = x + 1;
  let var32 = y + 0;
  let var34 = y + 1;
  let var36 = z + 1;
  let var44 = meta;
  if ((var44 as number) !== 1 && (var44 as number) !== 8) {
    if ((var44 as number) !== 5 && (var44 as number) !== 12) {
      if ((var44 as number) !== 7 && (var44 as number) !== 15) {
        if ((var44 as number) !== 3 && (var44 as number) !== 11) {
          g.vertex(var28, var34, var36, var12, var16);
        } else {
          g.vertex(var28, var32, var36, var22, var26);
        }

        g.vertex(var28, var32, var36, var22, var26);
        g.vertex(var30, var32, var36, var14, var18);
        g.vertex(var30, var34, var36, var43, var24);
      } else {
        g.vertex(var28, var34, var36, var14, var16);
        g.vertex(var30, var32, var36, var22, var26);
        g.vertex(var30, var34, var36, var12, var16);
        g.vertex(var28, var34, var36, var14, var16);
      }
    } else {
      g.vertex(var28, var34, var36, var12, var16);
      g.vertex(var28, var32, var36, var22, var26);
      g.vertex(var30, var34, var36, var43, var24);
      g.vertex(var30, var34, var36, var43, var24);
    }
  } else {
    g.vertex(var28, var34, var36, var12, var16);
    g.vertex(var28, var34, var36, var12, var16);
    g.vertex(var28, var32, var36, var22, var26);
    g.vertex(var30, var32, var36, var14, var18);
  }
}

function wedgeFace4(g: GeoBuilder, x: number, y: number, z: number, slot: number, meta: number): void {
  let var10 = tileX(slot);
  let var11 = tileY(slot);
  let var12 = (var10 + 0 * 16.0) / 512.0;
  let var14 = (var10 + 1 * 16.0 - 0.01) / 512.0;
  let var16 = (var11 + 16 - 1 * 16.0) / 512.0;
  let var18 = (var11 + 16 - 0 * 16.0 - 0.01) / 512.0;
  if (false) {
    let var20 = var12;
    var12 = var14;
    var14 = var20;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var12 = (var10 + 0.0) / 512.0;
    var14 = (var10 + 15.99) / 512.0;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var16 = (var11 + 0.0) / 512.0;
    var18 = (var11 + 15.99) / 512.0;
  }

  let var43 = var14;
  let var22 = var12;
  let var24 = var16;
  let var26 = var18;
  if (false) {
    var12 = (var10 + 0 * 16.0) / 512.0;
    var16 = (var11 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var14 = (var10 + 1 * 16.0 - 0.01) / 512.0;
    var18 = (var11 + 16 - 0 * 16.0 - 0.01) / 512.0;
    var24 = var16;
    var26 = var18;
    var43 = var12;
    var22 = var14;
    var16 = var18;
    var18 = var24;
  } else if (false) {
    var12 = (var10 + 16 - 1 * 16.0) / 512.0;
    var16 = (var11 + 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 0 * 16.0) / 512.0;
    var18 = (var11 + 1 * 16.0) / 512.0;
    var43 = var14;
    var22 = var12;
    var12 = var14;
    var14 = var22;
    var24 = var18;
    var26 = var16;
  } else if (false) {
    var12 = (var10 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var16 = (var11 + 1 * 16.0) / 512.0;
    var18 = (var11 + 0 * 16.0 - 0.01) / 512.0;
    var43 = var14;
    var22 = var12;
    var24 = var16;
    var26 = var18;
  }

  let var28 = x + 0;
  let var30 = y + 0;
  let var32 = y + 1;
  let var34 = z + 0;
  let var36 = z + 1;
  let var44 = meta;
  if ((var44 as number) !== 0 && (var44 as number) !== 8) {
    if ((var44 as number) !== 4 && (var44 as number) !== 12) {
      if ((var44 as number) !== 6 && (var44 as number) !== 13) {
        if ((var44 as number) !== 2 && (var44 as number) !== 9) {
          g.vertex(var28, var32, var36, var43, var24);
        } else {
          g.vertex(var28, var32, var34, var12, var16);
        }

        g.vertex(var28, var32, var34, var12, var16);
        g.vertex(var28, var30, var34, var22, var26);
        g.vertex(var28, var30, var36, var14, var18);
      } else {
        g.vertex(var28, var32, var36, var43, var24);
        g.vertex(var28, var32, var36, var43, var24);
        g.vertex(var28, var32, var34, var12, var16);
        g.vertex(var28, var30, var34, var22, var26);
      }
    } else {
      g.vertex(var28, var32, var36, var43, var24);
      g.vertex(var28, var32, var34, var12, var16);
      g.vertex(var28, var32, var34, var12, var16);
      g.vertex(var28, var30, var36, var14, var18);
    }
  } else {
    g.vertex(var28, var32, var36, var12, var16);
    g.vertex(var28, var30, var34, var14, var18);
    g.vertex(var28, var30, var36, var22, var26);
    g.vertex(var28, var32, var36, var12, var16);
  }
}

function wedgeFace5(g: GeoBuilder, x: number, y: number, z: number, slot: number, meta: number): void {
  let var10 = tileX(slot);
  let var11 = tileY(slot);
  let var12 = (var10 + (0 + 0) * 16.0) / 512.0;
  let var14 = (var10 + (1 + 0) * 16.0 - 0.01) / 512.0;
  let var16 = (var11 + 16 - 1 * 16.0) / 512.0;
  let var18 = (var11 + 16 - 0 * 16.0 - 0.01) / 512.0;
  if (false) {
    let var20 = var12;
    var12 = var14;
    var14 = var20;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var12 = (var10 + 0.0) / 512.0;
    var14 = (var10 + 15.99) / 512.0;
  }

  if (0 < 0.0 || 1 > 1.0) {
    var16 = (var11 + 0.0) / 512.0;
    var18 = (var11 + 15.99) / 512.0;
  }

  let var43 = var14;
  let var22 = var12;
  let var24 = var16;
  let var26 = var18;
  if (false) {
    var12 = (var10 + 0 * 16.0) / 512.0;
    var16 = (var11 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 1 * 16.0) / 512.0;
    var18 = (var11 + 16 - 1 * 16.0) / 512.0;
    var24 = var16;
    var26 = var18;
    var43 = var12;
    var22 = var14;
    var16 = var18;
    var18 = var24;
  } else if (false) {
    var12 = (var10 + 16 - 1 * 16.0) / 512.0;
    var16 = (var11 + 1 * 16.0 - 0.01) / 512.0;
    var14 = (var10 + 16 - 0 * 16.0 - 0.01) / 512.0;
    var18 = (var11 + 0 * 16.0) / 512.0;
    var43 = var14;
    var22 = var12;
    var12 = var14;
    var14 = var22;
    var24 = var18;
    var26 = var16;
  } else if (false) {
    var12 = (var10 + 16 - 0 * 16.0) / 512.0;
    var14 = (var10 + 16 - 1 * 16.0 - 0.01) / 512.0;
    var16 = (var11 + 1 * 16.0) / 512.0;
    var18 = (var11 + 0 * 16.0 - 0.01) / 512.0;
    var43 = var14;
    var22 = var12;
    var24 = var16;
    var26 = var18;
  }

  let var28 = x + 1;
  let var30 = y + 0;
  let var32 = y + 1;
  let var34 = z + 0;
  let var36 = z + 1;

  let var44 = meta;
  if ((var44 as number) !== 2 && (var44 as number) !== 10) {
    if ((var44 as number) !== 6 && (var44 as number) !== 14) {
      if ((var44 as number) !== 4 && (var44 as number) !== 15) {
        g.vertex(var28, var30, var36, var22, var26);
        g.vertex(var28, var30, var34, var14, var18);
        if ((var44 as number) !== 0 && (var44 as number) !== 11) {
          g.vertex(var28, var32, var34, var43, var24);
        } else {
          g.vertex(var28, var30, var34, var14, var18);
        }

        g.vertex(var28, var32, var36, var12, var16);
      } else {
        g.vertex(var28, var32, var36, var12, var16);
        g.vertex(var28, var30, var36, var22, var26);
        g.vertex(var28, var32, var34, var43, var24);
        g.vertex(var28, var32, var34, var43, var24);
      }
    } else {
      g.vertex(var28, var32, var36, var12, var16);
      g.vertex(var28, var30, var34, var14, var18);
      g.vertex(var28, var32, var34, var43, var24);
      g.vertex(var28, var32, var36, var12, var16);
    }
  } else {
    g.vertex(var28, var30, var36, var22, var26);
    g.vertex(var28, var30, var36, var22, var26);
    g.vertex(var28, var30, var34, var14, var18);
    g.vertex(var28, var32, var34, var43, var24);
  }
}

/**
 * The block draws only the faces of the wedge that exist: the side faces on the cut-away side (the full squares the
 * routines above would still emit there) are skipped by metadata, the bottom and the top are always drawn.
 */
function faceShown(side: number, m: number): boolean {
  switch (side) {
    case 2:
      return m % 4 !== 0 && m !== 11 && m !== 15;
    case 3:
      return m % 4 !== 2 && m !== 9 && m !== 13;
    case 4:
      return m % 4 !== 3 && m !== 10 && m !== 14;
    case 5:
      return m % 4 !== 1 && m !== 8 && m !== 12;
    default:
      return true;
  }
}

const FACES = [wedgeFace0, wedgeFace1, wedgeFace2, wedgeFace3, wedgeFace4, wedgeFace5];

/** The wedge block at x, y, z with texture slot `slot(side)`; `meta` picks the orientation. */
export function drawWedge(
  g: GeoBuilder,
  x: number,
  y: number,
  z: number,
  slot: (side: number) => number,
  meta: number,
): void {
  for (let s = 0; s < 6; s++) {
    if (!faceShown(s, meta)) continue;
    g.color(SHADE[s], SHADE[s], SHADE[s]);
    FACES[s](g, x, y, z, slot(s), meta);
  }
}
