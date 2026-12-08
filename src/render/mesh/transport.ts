// Transport pipe (212) and node (209), ported from the game client's renderer (RenderBlocks, render type 130).
// The client keeps the pipe's connections, direction and colours in its tile entity (SCHEMATIC.md 4.17); a
// schematic without the record has them derived from neighbours with the client's own rule (see pipeConnections).
// The geometry code below is a line-by-line port
// of the client method; `R` stands in for its RenderBlocks state (current bounds, UV rotation, texture).

/* eslint-disable */
import { type Bounds, type UvRot } from '../../blocks/shape';
import type { Voxels } from '../../schematic/voxels';
import type { NbtCompound } from '../../schematic/nbt';
import { SIDE_DX as DX, SIDE_DY as DY, SIDE_DZ as DZ } from '../../schematic/sides';
import { faceBottom, faceNegX, faceNegZ, facePosX, facePosZ, faceTop, SHADE } from './faces';
import type { GeoBuilder } from './geometry';
import { rgb, type Rgb } from '../../blocks/biome';
import { teNumber, teSide } from '../../schematic/tile-entities';

export const TRANSPORT_PIPE = 212;
export const TRANSPORT_NODE = 209;

/** Steel block texture: the pipe frame rods. */
const STEEL = 497;

/** The dye colours (the marks of nodes 1 and 4). */
const DYES: Rgb[] = [
  1908001, 11546150, 6192150, 8606770, 3949738, 8991416, 1481884, 10329495, 4673362, 15961002, 8439583, 16701501,
  3847130, 13061821, 16351261, 16383998,
].map(rgb);

/** Opposite side. */
const OPP = [1, 0, 3, 2, 5, 4];
/** Blocks with an inventory: a node of type 0/2 attaches to them (the client's "container" check). */
const CONTAINERS = new Set([54, 61, 62, 159, 221, 226]);

const isTube = (id: number) => id === TRANSPORT_PIPE || id === TRANSPORT_NODE;

/**
 * Side a node points to. The client keeps it in the tile entity (set on placing, then adjusted by the node's
 * type); without the record it is derived with the client's own search over the neighbours, starting
 * from the default direction −X:
 * 0, 2 — the first container around (−X, +X, down, up, −Z, +Z);
 * 4 — the last side with a pipe whose opposite side also has one (a straight pass-through);
 * 5, 10 — the last air side whose opposite side has a pipe;
 * 9 — towards the paired node (both nodes of a pair share the positive side of that axis);
 * other types keep the default.
 */
export function nodeDirection(v: Voxels, x: number, y: number, z: number): number {
  const stored = teSide(v.te?.(x, y, z), 'facing');
  if (stored !== undefined) return stored;
  const meta = v.meta(x, y, z);
  const nid = (s: number) => v.id(x + DX[s], y + DY[s], z + DZ[s]);
  const tube = (s: number) => isTube(nid(s));
  switch (meta) {
    case 0:
    case 2:
      for (let i = 0; i < 6; i++) {
        const s = (4 + i) % 6;
        if (CONTAINERS.has(nid(s))) return s;
      }
      return 4;
    case 4:
    case 9: {
      if (meta === 9) {
        for (let s = 0; s < 6; s++) {
          if (nid(s) === TRANSPORT_NODE && v.meta(x + DX[s], y + DY[s], z + DZ[s]) === 9) return s | 1;
        }
      }
      let dir = -1;
      for (let s = 0; s < 6; s++) if (tube(s) && (dir < 0 || tube(OPP[s]))) dir = s;
      return dir < 0 ? 4 : dir;
    }
    case 5:
    case 10: {
      let dir = -1;
      for (let s = 0; s < 6; s++) if (nid(s) === 0 && (dir < 0 || tube(OPP[s]))) dir = s;
      return dir < 0 ? 4 : dir;
    }
    default:
      return 4;
  }
}

/**
 * Connection bits as the client computes them: bit = side (0 down, 1 up, 2 −Z, 3 +Z, 4 −X, 5 +X).
 * A pipe connects to another pipe or a node; pipes connect if their colours (meta) match or one is a coupling (3).
 * Nodes keep their colour in the tile entity, which a schematic lacks, so a node connects to any pipe.
 * Node types restrict this: 4 and (as a neighbour) 9 pass only along their axis, 5 does not connect on its
 * direction side, 0/2 also connect on that side to a container.
 */
export function pipeConnections(v: Voxels, x: number, y: number, z: number): number {
  const stored = teNumber(v.te?.(x, y, z), 'connections');
  if (stored !== undefined) return stored & 63;
  const self = v.id(x, y, z);
  const isNode = self === TRANSPORT_NODE;
  const color = self === TRANSPORT_PIPE ? v.meta(x, y, z) : -1;
  const nodeMeta = isNode ? v.meta(x, y, z) : -1;
  const dir = isNode ? nodeDirection(v, x, y, z) : -1;
  let bits = 0;
  for (let s = 0; s < 6; s++) {
    const nx = x + DX[s],
      ny = y + DY[s],
      nz = z + DZ[s];
    const n = v.id(nx, ny, nz);
    if (isNode) {
      if (nodeMeta === 4 && s !== dir && s !== OPP[dir]) continue;
      if (nodeMeta === 5 && s === dir) continue;
      if ((nodeMeta === 0 || nodeMeta === 2) && s === dir && CONTAINERS.has(n)) {
        bits |= 1 << s;
        continue;
      }
    }
    if (!isTube(n)) continue;
    if (n === TRANSPORT_NODE) {
      const m = v.meta(nx, ny, nz);
      if (m === 4 || m === 9) {
        const nd = nodeDirection(v, nx, ny, nz);
        if (s !== nd && s !== OPP[nd]) continue;
      }
    }
    const other = n === TRANSPORT_PIPE ? v.meta(nx, ny, nz) : -1;
    const ok = color < 0 || other < 0 || color === other || color === 3 || other === 3;
    if (ok) bits |= 1 << s;
  }
  return bits;
}

const FACES = [faceBottom, faceTop, faceNegZ, facePosZ, faceNegX, facePosX] as const;

/** The RenderBlocks state the ported code works with. */
class PipeRenderer {
  b: Bounds = { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 };
  rot: UvRot = [0, 0, 0, 0, 0, 0];
  tex = STEEL;
  /** Texture per side overriding `tex` (the client's world-aware block texture of a node). */
  texSide: number[] | null = null;
  /** Colour the next faces are multiplied by (a dye mark). */
  tint: Rgb | undefined;
  constructor(
    private readonly g: GeoBuilder,
    private readonly v: Voxels,
    private readonly x: number,
    private readonly y: number,
    private readonly z: number,
  ) {}

  bounds(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    this.b = { x0, y0, z0, x1, y1, z1 };
  }

  /** A single face of the current bounds at a (possibly shifted) block position. */
  face(side: number, x: number, y: number, z: number, tex: number): void {
    const sh = SHADE[side];
    const [r, g, b] = this.tint ?? [1, 1, 1];
    this.g.color(sh * r, sh * g, sh * b);
    FACES[side](this.g, x, y, z, this.b, tex, this.rot[side]);
  }

  /** renderStandardBlock with the current bounds and texture (inset faces always drawn). */
  standard(): void {
    const b = this.b;
    const opaque = (s: number) => {
      const id = this.v.id(this.x + DX[s], this.y + DY[s], this.z + DZ[s]);
      return id !== 0 && id !== TRANSPORT_PIPE && id !== TRANSPORT_NODE && opaqueIds(id);
    };
    const inset = [b.y0 > 0, b.y1 < 1, b.z0 > 0, b.z1 < 1, b.x0 > 0, b.x1 < 1];
    for (let s = 0; s < 6; s++) {
      if (!inset[s] && opaque(s)) continue;
      this.face(s, this.x, this.y, this.z, this.texSide ? this.texSide[s] : this.tex);
    }
  }

  /** One of the four frame rods along an axis (client: BlockTransportTube.setRodBounds), steel texture. */
  rod(i: number, dir: number, to: number, from: number): void {
    const p = 1 / 16;
    const a0 = 3 * p,
      a1 = 4 * p,
      b0 = 12 * p,
      b1 = 13 * p;
    const lo = from * p,
      hi = to * p;
    const axis = dir <= 1 ? 1 : dir <= 3 ? 2 : 0;
    const c = [
      [a0, a1, a0, a1],
      [a0, a1, b0, b1],
      [b0, b1, a0, a1],
      [b0, b1, b0, b1],
    ][i];
    if (axis === 0) this.bounds(lo, c[0], c[2], hi, c[1], c[3]);
    else if (axis === 1) this.bounds(c[0], lo, c[2], c[1], hi, c[3]);
    else this.bounds(c[0], c[2], lo, c[1], c[3], hi);
    this.tex = STEEL;
  }
}

let opaqueIds: (id: number) => boolean = () => true;
/** Set by the mesher: which neighbour blocks are opaque cubes. */
export function setOpaqueTest(f: (id: number) => boolean): void {
  opaqueIds = f;
}

/**
 * The node-specific part of render type 130 (client: the `transportNode` branch before the frame rods).
 * `dir` is the node's direction (see nodeDirection), `bits` its connections. `sideColors` (node 1) and `markColor`
 * (node 4, there while the node is powered) come from the tile entity.
 */
function drawNodeBody(
  R: PipeRenderer,
  x: number,
  y: number,
  z: number,
  bits: number,
  meta: number,
  dir: number,
  te: NbtCompound | undefined,
): void {
  const p = 1 / 16;
  /** Face of side s pulled `o` into the block (the client passes block position ∓ o with the side's own bound). */
  const inset = (s: number, o: number, tex: number) => R.face(s, x - DX[s] * o, y - DY[s] * o, z - DZ[s] * o, tex);
  const axis = (s: number) => s >> 1;
  if (meta === 1) {
    R.bounds(0, 0, 0, 1, 1, 1);
    // A filtering node has a mark colour per side and shows its panels on the direction side too.
    const marks = te?.sideColors instanceof Int8Array ? te.sideColors : null;
    for (let s = 0; s < 6; s++) {
      if (s === dir && !marks) continue;
      const mark = marks?.[s] ?? 0;
      R.tint = mark > 0 ? DYES[mark] : undefined;
      inset(s, 0.1875, mark > 0 ? 869 : 864 + ((bits >> s) & 1 ? 2 : 4));
    }
    R.tint = undefined;
  } else if (meta === 3 || meta === 5) {
    R.bounds(0, 0, 0, 1, 1, 1);
    inset(dir, 0.1875, 866);
  } else if (meta === 4) {
    R.bounds(p, p, p, 15 * p, 15 * p, 15 * p);
    const mark = teNumber(te, 'markColor');
    R.tint = mark === undefined ? undefined : DYES[mark];
    for (let s = 0; s < 6; s++) if (axis(s) !== axis(dir)) inset(s, 0.126, 869);
    R.tint = undefined;
  } else if (meta === 6) {
    R.bounds(p, p, p, 15 * p, 15 * p, 15 * p);
    for (let s = 0; s < 6; s++) if (s !== OPP[dir]) inset(s, 0.126, 870);
  } else if (meta >= 7 && meta <= 10) {
    let o = 0.1875;
    let tex = 870 + (meta - 7) * 2 + 1;
    if (meta === 10) tex--;
    else if (meta === 9) {
      tex += 2;
      o = 0.125;
    }
    R.bounds(o, o, o, 1 - o, 1 - o, 1 - o);
    for (let s = 0; s < 6; s++) {
      if (((bits >> s) & 1) === 0 || meta === 9) R.face(s, x, y, z, meta === 9 && s === dir ? tex - 10 : tex);
    }
  } else if (meta === 0 || meta === 2) {
    // A 3-px plate on the direction side plus a thinner stem through it; the client's per-side texture of a node:
    // the two faces along the direction 865, the four others 867.
    const plate: [number, number, number, number, number, number][] = [
      [p, 0, p, 15 * p, 3 * p, 15 * p],
      [p, 13 * p, p, 15 * p, 1, 15 * p],
      [p, p, 0, 15 * p, 15 * p, 3 * p],
      [p, p, 13 * p, 15 * p, 15 * p, 1],
      [0, p, p, 3 * p, 15 * p, 15 * p],
      [13 * p, p, p, 1, 15 * p, 15 * p],
    ];
    R.texSide = [0, 1, 2, 3, 4, 5].map((s) => (s === dir || s === OPP[dir] ? 865 : 867));
    R.bounds(...plate[dir]);
    R.standard();
    const b = R.b;
    // The stem keeps the plate's extent along the direction axis and is 0.25..0.75 across it.
    if (dir <= 1) R.bounds(0.25, b.y0, 0.25, 0.75, b.y1, 0.75);
    else if (dir <= 3) R.bounds(0.25, 0.25, b.z0, 0.75, 0.75, b.z1);
    else R.bounds(b.x0, 0.25, 0.25, b.x1, 0.75, 0.75);
    R.standard();
    R.texSide = null;
  }
}

/** Draws a transport pipe at x, y, z. */
export function drawTransportPipe(g: GeoBuilder, v: Voxels, x: number, y: number, z: number): void {
  const R = new PipeRenderer(g, v, x, y, z);
  const var2 = x,
    var3 = y,
    var4 = z;
  const var5 = pipeConnections(v, x, y, z);
  const isNode = v.id(x, y, z) === TRANSPORT_NODE;
  const te = v.te?.(x, y, z);
  // Pipe colour = meta; a node keeps it in its tile entity — black (0) without the record.
  const color = isNode ? (teNumber(te, 'pipe') ?? 0) : v.meta(x, y, z);
  if (isNode) drawNodeBody(R, x, y, z, var5, v.meta(x, y, z), nodeDirection(v, x, y, z), te);
  const var7 = (var5 & 32) > 0;
  const var8 = (var5 & 16) > 0;
  const var9 = (var5 & 8) > 0;
  const var10 = (var5 & 4) > 0;
  const var11 = (var5 & 2) > 0;
  const var12 = (var5 & 1) > 0;
  let var26 = false;
  if (var9 && var10) {
    for (let var32 = 0; var32 < 4; ++var32) {
      R.rod(var32, 2, 16.0, 0.0);
      R.standard();
    }
  }

  if (var7 && var8) {
    for (let var33 = 0; var33 < 4; ++var33) {
      R.rod(var33, 4, 16.0, 0.0);
      R.standard();
    }
  }

  if (var11 && var12) {
    for (let var34 = 0; var34 < 4; ++var34) {
      R.rod(var34, 0, 16.0, 0.0);
      R.standard();
    }
  }

  let var35 =
    ((var5 & 3) > 0 && (var5 & 12) > 0) ||
    ((var5 & 3) > 0 && (var5 & 48) > 0) ||
    ((var5 & 12) > 0 && (var5 & 48) > 0) ||
    var5 == 0;
  if (!var26) {
    for (let var41 = 0; var41 < 4; ++var41) {
      if (
        var35 ||
        var5 == 2 ||
        var5 == 1 ||
        (var41 == 0 && (var5 == 32 || var5 == 8)) ||
        (var41 == 1 && (var5 == 32 || var5 == 4)) ||
        (var41 == 2 && (var5 == 16 || var5 == 8)) ||
        (var41 == 3 && (var5 == 16 || var5 == 4))
      ) {
        R.rod(var41, 1, !var11 ? 12.0 : 16.0, !var12 ? 4.0 : 0.0);
        R.standard();
      }

      if (
        var35 ||
        var5 == 16 ||
        var5 == 32 ||
        (var41 == 0 && (var5 == 2 || var5 == 8)) ||
        (var41 == 1 && (var5 == 2 || var5 == 4)) ||
        (var41 == 2 && (var5 == 1 || var5 == 8)) ||
        (var41 == 3 && (var5 == 1 || var5 == 4))
      ) {
        R.rod(var41, 4, !var7 ? 12.0 : 16.0, !var8 ? 4.0 : 0.0);
        R.standard();
      }

      if (
        var35 ||
        var5 == 4 ||
        var5 == 8 ||
        (var41 == 0 && (var5 == 2 || var5 == 32)) ||
        (var41 == 2 && (var5 == 2 || var5 == 16)) ||
        (var41 == 1 && (var5 == 1 || var5 == 32)) ||
        (var41 == 3 && (var5 == 1 || var5 == 16))
      ) {
        R.rod(var41, 2, !var9 ? 12.0 : 16.0, !var10 ? 4.0 : 0.0);
        R.standard();
      }
    }
  }

  let var42 = 0.25;

  for (let var54 = 0; var54 < 6; var54++) {
    let var56 = 872;
    let var57 = color;
    if (var57 == 1) {
      var56 += 2;
    } else if (var57 == 2) {
      var56 = 727;
    } else if (var57 == 3) {
      var56 += 3;
    } else if (var57 == 4) {
      var56 += 6;
    }

    let var22 = false;
    let var23 = false;
    let var24 = false;
    let var25 = false;
    switch (var54) {
      case 5:
        if (!var35 && var5 != 16) {
          if (!var7 && var12 && var11) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.rot[5] = 2;
            R.face(5, var2 + var42, var3, var4 + var42, var56);
            var24 = var10;
            var25 = var9;
          } else if (!var7 && var10 && var9) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 1.0);
            R.face(5, var2 + var42, var3 + var42, var4, var56);
            var22 = var11;
            var23 = var12;
          } else if (var5 == 1 || var5 == 2 || var5 == 4 || var5 == 8) {
            if (var12) {
              R.bounds(0.0, 3.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(5, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.rot[5] = 2;
              R.face(5, var2 + var42, var3, var4 + var42, var56);
            } else if (var11) {
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 3.0 * var42, 2.0 * var42);
              R.face(5, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[5] = 2;
              R.face(5, var2 + var42, var3, var4 + var42, var56);
            } else if (var10) {
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 1.0 * var42);
              R.face(5, var2 + var42, var3 - var42, var4 + 2.0 * var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(5, var2 + var42, var3 + var42, var4, var56);
            } else if (var9) {
              R.bounds(0.0, 2.0 * var42, var42, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(5, var2 + var42, var3 - var42, var4, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(5, var2 + var42, var3 + var42, var4 + 2.0 * var42, var56);
            }
          }
        } else {
          if (!var7) {
            R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.face(5, var2 + var42, var3 - var42, var4 + var42, var56);
          }

          var22 = var11;
          var23 = var12;
          var24 = var10;
          var25 = var9;
        }

        R.rot[5] = 0;
        if (var22) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42 - (var42 + 0.0625), 2.0 * var42);
          R.face(5, var2 + var42, var3 + var42 + 0.0625, var4 + var42, var56);
        }

        if (var23) {
          R.bounds(0.0, 2.0 * var42 + var42 + 0.0625, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(5, var2 + var42, var3 - (3.0 * var42 + 0.0625), var4 + var42, var56);
        }

        if (var24) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42 - (var42 + 0.0625));
          R.face(5, var2 + var42, var3 - var42, var4 + var42 - var42, var56);
        }

        if (var25) {
          R.bounds(0.0, 2.0 * var42, var42 + 0.0625, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(5, var2 + var42, var3 - var42, var4 + 2.0 * var42, var56);
        }
        break;
      case 4:
        if (!var35 && var5 != 32) {
          if (!var8 && var12 && var11) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.rot[4] = 1;
            R.face(4, var2 + var42, var3, var4 + var42, var56);
            var24 = var10;
            var25 = var9;
          } else if (!var8 && var10 && var9) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 1.0);
            R.face(4, var2 + var42, var3 + var42, var4, var56);
            var22 = var11;
            var23 = var12;
          } else if (var5 == 1 || var5 == 2 || var5 == 4 || var5 == 8) {
            if (var12) {
              R.bounds(0.0, 3.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(4, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.rot[4] = 1;
              R.face(4, var2 + var42, var3, var4 + var42, var56);
            } else if (var11) {
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 3.0 * var42, 2.0 * var42);
              R.face(4, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[4] = 1;
              R.face(4, var2 + var42, var3, var4 + var42, var56);
            } else if (var10) {
              R.bounds(0.0, 2.0 * var42, var42, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(4, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(4, var2 + var42, var3 + var42, var4, var56);
            } else if (var9) {
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 1.0 * var42);
              R.face(4, var2 + var42, var3 - var42, var4 + 1.0 * var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(4, var2 + var42, var3 + var42, var4 + 2.0 * var42, var56);
            }
          }
        } else {
          if (!var8) {
            R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.face(4, var2 + var42, var3 - var42, var4 + var42, var56);
          }

          var22 = var11;
          var23 = var12;
          var24 = var10;
          var25 = var9;
        }

        R.rot[4] = 0;
        if (var22) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42 - (var42 + 0.0625), 2.0 * var42);
          R.face(4, var2 + var42, var3 + var42 + 0.0625, var4 + var42, var56);
        }

        if (var23) {
          R.bounds(0.0, 2.0 * var42 + var42 + 0.0625, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(4, var2 + var42, var3 - (3.0 * var42 + 0.0625), var4 + var42, var56);
        }

        if (var24) {
          R.bounds(0.0, 2.0 * var42, var42 + 0.0625, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(4, var2 + var42, var3 - var42, var4 + var42 - (2.0 * var42 + 0.0625), var56);
        }

        if (var25) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 1.0 * var42 - 0.0625);
          R.face(4, var2 + var42, var3 - var42, var4 + 3.0 * var42 + 0.0625, var56);
        }
        break;
      case 3:
        if (!var35 && var5 != 4) {
          if (!var9 && var12 && var11) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.rot[3] = 1;
            R.face(3, var2 + var42, var3, var4 + var42, var56);
            var24 = var8;
            var25 = var7;
          } else if (!var9 && var8 && var7) {
            R.bounds(0.0, 0.0, 0.0, 1.0, 2.0 * var42, 2.0 * var42);
            R.face(3, var2, var3 + var42, var4 + var42, var56);
            var22 = var11;
            var23 = var12;
          } else if (var5 == 1 || var5 == 2 || var5 == 16 || var5 == 32) {
            if (var12) {
              R.bounds(0.0, 3.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(3, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[3] = 1;
              R.face(3, var2 + var42, var3 - 2.0 * var42, var4 + var42, var56);
            } else if (var11) {
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 3.0 * var42, 2.0 * var42);
              R.face(3, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[3] = 1;
              R.face(3, var2 + var42, var3, var4 + var42, var56);
            } else if (var8) {
              R.bounds(var42, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(3, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(3, var2, var3 + var42, var4 + var42, var56);
            } else if (var7) {
              R.bounds(0.0, 2.0 * var42, 0.0, var42, 1.0, 2.0 * var42);
              R.face(3, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(3, var2 + 2.0 * var42, var3 + var42, var4 + var42, var56);
            }
          }
        } else {
          if (!var9) {
            R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.face(3, var2 + var42, var3 - var42, var4 + var42, var56);
          }

          var22 = var11;
          var23 = var12;
          var24 = var8;
          var25 = var7;
        }

        R.rot[3] = 0;
        if (var22) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42 - (var42 + 0.0625), 2.0 * var42);
          R.face(3, var2 + var42, var3 + var42 + 0.0625, var4 + var42, var56);
        }

        if (var23) {
          R.bounds(0.0, 2.0 * var42 + var42 + 0.0625, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(3, var2 + var42, var3 - (3.0 * var42 + 0.0625), var4 + var42, var56);
        }

        if (var24) {
          R.bounds(var42 + 0.0625, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(3, var2 - (var42 + 0.0625), var3 - var42, var4 + var42, var56);
        }

        if (var25) {
          R.bounds(0.0, 2.0 * var42, 0.0, var42 - 0.0625, 4.0 * var42, 2.0 * var42);
          R.face(3, var2 + 3.0 * var42 + 0.0625, var3 - var42, var4 + var42, var56);
        }
        break;
      case 2:
        if (!var35 && var5 != 8) {
          if (!var10 && var12 && var11) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.rot[2] = 2;
            R.face(2, var2 + var42, var3, var4 + var42, var56);
            var24 = var8;
            var25 = var7;
          } else if (!var10 && var8 && var7) {
            R.bounds(0.0, 0.0, 0.0, 1.0, 2.0 * var42, 2.0 * var42);
            R.face(2, var2, var3 + var42, var4 + var42, var56);
            var22 = var11;
            var23 = var12;
          } else if (var5 == 1 || var5 == 2 || var5 == 16 || var5 == 32) {
            if (var12) {
              R.bounds(0.0, 3.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(2, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[2] = 2;
              R.face(2, var2 + var42, var3 - 2.0 * var42, var4 + var42, var56);
            } else if (var11) {
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 3.0 * var42, 2.0 * var42);
              R.face(2, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[2] = 2;
              R.face(2, var2 + var42, var3, var4 + var42, var56);
            } else if (var8) {
              R.bounds(0.0, 2.0 * var42, 0.0, var42, 1.0, 2.0 * var42);
              R.face(2, var2 + 2.0 * var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(2, var2, var3 + var42, var4 + var42, var56);
            } else if (var7) {
              R.bounds(var42, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(2, var2, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42);
              R.face(2, var2 + 2.0 * var42, var3 + var42, var4 + var42, var56);
            }
          }
        } else {
          if (!var10) {
            R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.face(2, var2 + var42, var3 - var42, var4 + var42, var56);
          }

          var22 = var11;
          var23 = var12;
          var24 = var8;
          var25 = var7;
        }

        R.rot[2] = 0;
        if (var22) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42 - (var42 + 0.0625), 2.0 * var42);
          R.face(2, var2 + var42, var3 + var42 + 0.0625, var4 + var42, var56);
        }

        if (var23) {
          R.bounds(0.0, 2.0 * var42 + var42 + 0.0625, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(2, var2 + var42, var3 - (3.0 * var42 + 0.0625), var4 + var42, var56);
        }

        if (var24) {
          R.bounds(0.0, 2.0 * var42, 0.0, var42 - 0.0625, 4.0 * var42, 2.0 * var42);
          R.face(2, var2, var3 - var42, var4 + var42, var56);
        }

        if (var25) {
          R.bounds(var42 + 0.0625, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(2, var2 + 2.0 * var42, var3 - var42, var4 + var42, var56);
        }
        break;
      case 1:
        if (!var35 && var5 != 1) {
          if (!var11 && var10 && var9) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 1.0);
            R.rot[1] = 1;
            R.face(1, var2 + var42, var3 + var42, var4, var56);
            var24 = var8;
            var25 = var7;
          } else if (!var11 && var8 && var7) {
            R.bounds(0.0, 0.0, 2.0 * var42, 1.0, 2.0 * var42, 1.0);
            R.face(1, var2, var3 + var42, var4 - var42, var56);
            var22 = var11;
            var23 = var12;
          } else if (var5 == 4 || var5 == 8 || var5 == 16 || var5 == 32) {
            if (var10) {
              R.bounds(0.0, 0.0, var42, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(1, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[1] = 1;
              R.face(1, var2 + var42, var3 - var42, var4, var56);
            } else if (var9) {
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, var42, var42);
              R.face(1, var2 + var42, var3 + 2.0 * var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[1] = 1;
              R.face(1, var2 + var42, var3 - var42, var4 + 2.0 * var42, var56);
            } else if (var8) {
              R.bounds(var42, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(1, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42, 1.0);
              R.face(1, var2, var3 + var42, var4 - var42, var56);
            } else if (var7) {
              R.bounds(0.0, 2.0 * var42, 0.0, var42, 1.0, 2.0 * var42);
              R.face(1, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42, 1.0);
              R.face(1, var2 + 2.0 * var42, var3 + var42, var4 - var42, var56);
            }
          }
        } else {
          if (!var11) {
            R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.face(1, var2 + var42, var3 - var42, var4 + var42, var56);
          }

          var22 = var9;
          var23 = var10;
          var24 = var8;
          var25 = var7;
        }

        R.rot[1] = 0;
        if (var22) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, var42 - 0.0625);
          R.face(1, var2 + var42, var3 - var42, var4 + 3.0 * var42 + 0.0625, var56);
        }

        if (var23) {
          R.bounds(0.0, 2.0 * var42, var42 + 0.0625, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(1, var2 + var42, var3 - var42, var4 - (var42 + 0.0625), var56);
        }

        if (var24) {
          R.bounds(var42 + 0.0625, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(1, var2 - var42 - 0.0625, var3 - var42, var4 + var42, var56);
        }

        if (var25) {
          R.bounds(0.0, 2.0 * var42, 0.0, var42 - 0.0625, 4.0 * var42, 2.0 * var42);
          R.face(1, var2 + 3.0 * var42 + 0.0625, var3 - var42, var4 + var42, var56);
        }
        break;
      case 0:
        if (!var35 && var5 != 2) {
          if (!var12 && var10 && var9) {
            R.bounds(0.0, 0.0, 0.0, 2.0 * var42, 2.0 * var42, 1.0);
            R.rot[0] = 2;
            R.face(0, var2 + var42, var3 + var42, var4, var56);
            var24 = var8;
            var25 = var7;
          } else if (!var12 && var8 && var7) {
            R.bounds(0.0, 0.0, 2.0 * var42, 1.0, 2.0 * var42, 1.0);
            R.face(0, var2, var3 + var42, var4 - var42, var56);
            var22 = var11;
            var23 = var12;
          } else if (var5 == 4 || var5 == 8 || var5 == 16 || var5 == 32) {
            if (var10) {
              R.bounds(0.0, 0.0, var42, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(0, var2 + var42, var3 + var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[0] = 2;
              R.face(0, var2 + var42, var3 - var42, var4, var56);
            } else if (var9) {
              R.bounds(0.0, 0.0, 0.0, 2.0 * var42, var42, var42);
              R.face(0, var2 + var42, var3 + var42, var4 + var42, var56);
              R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
              R.rot[0] = 2;
              R.face(0, var2 + var42, var3 - var42, var4 + 2.0 * var42, var56);
            } else if (var8) {
              R.bounds(var42, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
              R.face(0, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42, 1.0);
              R.face(0, var2, var3 + var42, var4 - var42, var56);
            } else if (var7) {
              R.bounds(0.0, 2.0 * var42, 0.0, var42, 1.0, 2.0 * var42);
              R.face(0, var2 + var42, var3 - var42, var4 + var42, var56);
              R.bounds(0.0, 0.0, 2.0 * var42, 2.0 * var42, 2.0 * var42, 1.0);
              R.face(0, var2 + 2.0 * var42, var3 + var42, var4 - var42, var56);
            }
          }
        } else {
          if (!var12) {
            R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 1.0, 2.0 * var42);
            R.face(0, var2 + var42, var3 - var42, var4 + var42, var56);
          }

          var22 = var9;
          var23 = var10;
          var24 = var8;
          var25 = var7;
        }

        R.rot[0] = 0;
        if (var22) {
          R.bounds(0.0, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, var42 - 0.0625);
          R.face(0, var2 + var42, var3 - var42, var4 + 3.0 * var42 + 0.0625, var56);
        }

        if (var23) {
          R.bounds(0.0, 2.0 * var42, var42 + 0.0625, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(0, var2 + var42, var3 - var42, var4 - (var42 + 0.0625), var56);
        }

        if (var24) {
          R.bounds(var42 + 0.0625, 2.0 * var42, 0.0, 2.0 * var42, 4.0 * var42, 2.0 * var42);
          R.face(0, var2 - var42 - 0.0625, var3 - var42, var4 + var42, var56);
        }

        if (var25) {
          R.bounds(0.0, 2.0 * var42, 0.0, var42 - 0.0625, 4.0 * var42, 2.0 * var42);
          R.face(0, var2 + 3.0 * var42 + 0.0625, var3 - var42, var4 + var42, var56);
        }
    }
  }
}
