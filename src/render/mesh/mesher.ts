// Builds block geometry for a voxel grid, following how the game client renders each block kind.
// Pure TS (no three.js) so it can run in a worker and be tested.
import { box, FULL, NO_ROT, type Bounds, type UvRot, STAIRS } from '../../blocks/shape';
import { SIDE_DX as DX, SIDE_DY as DY, SIDE_DZ as DZ } from '../../schematic/sides';
import { BLOCKS, TUBE_CONNECT, type BlockDef, type Side } from '../../blocks/pool';
import { faceBottom, faceNegX, faceNegZ, facePosX, facePosZ, faceTop, SHADE } from './faces';
import { GeoBuilder, type GeoArrays } from './geometry';
import { drawTransportPipe, setOpaqueTest } from './transport';
import { type Voxels } from '../../schematic/voxels';
import { teNumber, teString } from '../../schematic/tile-entities';
import { blockExtras, type Extra } from '../extras/collect';
import {
  drawCactus,
  drawCylinder,
  drawPyramid,
  drawSphere,
  drawCocoa,
  drawCrops,
  drawPane,
  drawFire,
  drawLadder,
  drawLily,
  drawStem,
  drawVine,
} from './special';
import { drawCross } from './plants';
import { drawWedge } from './wedge';
import { stairBoxes } from './stairs';
import { HOOK_WALLS, drawRail, drawTripwire, drawTripwireHook } from './mechanisms';
import { METAL, isOpaque, type Ctx, drawCube, drawBoxes, drawBounded } from './draw';
import { drawFluid } from './fluid';
import { drawWire } from './wires';
import { drawTorch, drawLever, drawRepeater, drawPiston } from './switches';
import { drawLamp } from './lamp';

export interface ModelInstance {
  model: string;
  x: number;
  y: number;
  z: number;
  /** Metadata that picks the model rotation (0 — none). */
  rotation: number;
  /** Shift from the block centre in blocks (large chests). */
  dx?: number;
  dz?: number;
  /** A turn in degrees instead of the one `rotation` gives, and a size factor (mobs made as models). */
  angle?: number;
  scale?: number;
}

export interface MeshOutput {
  solid: GeoArrays;
  cutout: GeoArrays;
  translucent: GeoArrays;
  /** Blocks outside the pool: cubes textured from the stub atlas (slot = id). */
  unknown: GeoArrays;
  models: ModelInstance[];
  /** What the tile entity records add (items, text, mobs…): built into geometry by extras/build.ts. */
  extras: Extra[];
}

/** Region [x0,x1)×[y0,y1)×[z0,z1) to mesh. */
export interface Region {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

const WITCH_LEVELS = ['empty', 'min', 'middle', 'full'].map((n) => `halloween/cauldron_${n}`);

/** Blocks a pane joins: panes, glass, stairs and any solid block. */
const paneJoins = (id: number): boolean =>
  id === 102 || id === 101 || id === 253 || id === 20 || STAIRS.has(id) || isOpaque(id);

/** The block a grown stem bends towards (a pumpkin). */
const STEM_FRUIT = 86;

setOpaqueTest(isOpaque);

export function meshRegion(v: Voxels, r: Region): MeshOutput {
  const solid = new GeoBuilder(0.25 / 512);
  const cutout = new GeoBuilder(0.25 / 512);
  const translucent = new GeoBuilder(0.25 / 512);
  const unknown = new GeoBuilder(0.25 / 512);
  const models: ModelInstance[] = [];
  const extras: Extra[] = [];
  const ctx: Ctx = { v, solid, cutout, translucent };

  for (let y = r.y0; y < r.y1; y++)
    for (let z = r.z0; z < r.z1; z++)
      for (let x = r.x0; x < r.x1; x++) {
        const id = v.id(x, y, z);
        if (id === 0) continue;
        const d = BLOCKS.get(id);
        if (!d) {
          drawUnknown(unknown, v, x, y, z, id);
          continue;
        }
        const meta = v.meta(x, y, z);
        // A head is nothing but what its record says; without one it is still drawn.
        const record = v.te?.(x, y, z) ?? (id === 187 ? {} : undefined);
        if (record) extras.push(...blockExtras(x, y, z, id, meta, record));
        const g = d.pass === 'solid' ? solid : d.pass === 'cutout' ? cutout : translucent;
        switch (d.render) {
          case 'cube':
          case 'fieldCube':
            drawCube(ctx, g, d, x, y, z, meta);
            break;
          case 'model': {
            if (d.place) {
              const placed = d.place(v, x, y, z, meta);
              if (placed)
                for (const pl of Array.isArray(placed) ? placed : [placed])
                  models.push({
                    model: pl.model,
                    x,
                    y,
                    z,
                    rotation: pl.rotation ?? (d.rotateModel ? meta : 0),
                    dx: pl.dx,
                    dz: pl.dz,
                  });
              else if (d.boxes) drawBoxes(ctx, g, d, x, y, z, meta);
              break;
            }
            const m = d.model?.(meta);
            if (m) models.push({ model: m, x, y, z, rotation: d.rotateModel ? meta : 0 });
            else if (d.boxes) drawBoxes(ctx, g, d, x, y, z, meta);
            else drawCube(ctx, g, d, x, y, z, meta);
            break;
          }
          case 'fluid':
            drawFluid(ctx, g, d, x, y, z, meta);
            break;
          case 'redstoneWire':
            drawWire(ctx, g, d, x, y, z, meta, false);
            break;
          case 'electricWire':
            drawWire(ctx, g, d, x, y, z, meta, true);
            break;
          case 'torch':
            drawTorch(g, d, x, y, z, meta);
            break;
          case 'lever':
            drawLever(ctx, g, d, x, y, z, meta);
            break;
          case 'repeater':
            drawRepeater(g, d, x, y, z, meta);
            break;
          case 'piston':
            drawPiston(ctx, g, d, x, y, z, meta);
            break;
          case 'superconductor':
            drawSuperconductor(ctx, g, d, x, y, z, meta);
            break;
          case 'lamp':
            drawLamp(ctx, g, d, x, y, z, meta);
            break;
          case 'none':
            break;
          case 'bounded':
            if (d.bounds) drawBounded(ctx, g, d, x, y, z, meta, d.bounds(meta));
            break;
          case 'pane':
            drawPane(g, v, x, y, z, d.tex(0, meta), (d.edge ?? 148) + meta, paneJoins, (nx, ny, nz) => {
              const n = v.id(nx, ny, nz);
              return n !== d.id && !isOpaque(n);
            });
            break;
          case 'cocoa':
            drawCocoa(g, v, x, y, z, d.tex(0, meta));
            break;
          case 'ladder':
            drawLadder(g, v, x, y, z, d.tex(0, meta));
            break;
          case 'vine':
            drawVine(g, v, x, y, z, d.tex(0, meta), isOpaque(v.id(x, y + 1, z)));
            break;
          case 'crops':
            drawCrops(g, x, y, z, d.tex(0, meta));
            break;
          case 'lily':
            drawLily(g, x, y, z, d.tex(0, meta));
            break;
          case 'stem':
            drawStem(g, v, x, y, z, meta, d.tex(0, meta), d.fruit ?? STEM_FRUIT);
            break;
          case 'cactus':
            drawCactus(
              g,
              x,
              y,
              z,
              (s) => d.tex(s as Side, meta),
              (s) => !isOpaque(v.id(x + DX[s], y + DY[s], z + DZ[s])),
              d.bounds?.(meta),
            );
            break;
          case 'fire':
            drawFire(g, v, x, y, z, d.tex(0, meta), isOpaque);
            break;
          case 'boxes':
            drawBoxes(ctx, g, d, x, y, z, meta);
            break;
          case 'wedge':
            drawWedge(g, x, y, z, (s) => d.tex(s as Side, meta), meta);
            break;
          case 'cross':
            drawCross(g, x, y, z, d.tex(0, meta), d.tint?.(1, meta));
            break;
          case 'stairs':
            for (const b of stairBoxes(v, x, y, z, meta)) drawBounded(ctx, g, d, x, y, z, meta, b);
            break;
          case 'rail':
            // Powered and detector rails keep the shape in the low 3 bits.
            drawRail(g, x, y, z, d.id === 66 ? meta : meta & 7, d.tex(0, meta));
            break;
          case 'tripwire':
            drawTripwire(g, v, x, y, z, meta);
            break;
          case 'tripwireHook':
            drawTripwireHook(
              g,
              v,
              x,
              y,
              z,
              meta,
              d.tex(0, meta),
              (id, m, side) => (HOOK_WALLS.has(id) ? (BLOCKS.get(id)?.tex(side as Side, m) ?? null) : null),
              isOpaque(v.id(x, y - 1, z)),
            );
            break;
          case 'transport':
            drawTransportPipe(g, v, x, y, z);
            break;
          case 'cauldron': {
            const te = v.te?.(x, y, z);
            const level = Math.min(Math.max(teNumber(te, 'level') ?? 0, 0), 3);
            if (d.model?.(meta)) {
              // The witch cauldron: a model per level; joined to a brewing stand it is a part of the stand's model.
              if (!teNumber(te, 'joined')) models.push({ model: WITCH_LEVELS[level], x, y, z, rotation: 0 });
              break;
            }
            drawCauldron(ctx, g, d, x, y, z, meta);
            // The client draws the water texture whatever the liquid is.
            if (level > 0 && teString(te, 'liquid') !== undefined) {
              g.color(1, 1, 1);
              faceTop(g, x, y - 1 + (6 + level * 3) / 16, z, FULL, 205, 0);
            }
            break;
          }
          case 'barrier': {
            // Thin along X unless there is a barrier on the X axis (then thin along Z), all faces drawn.
            const alongX = v.id(x - 1, y, z) === id || v.id(x + 1, y, z) === id;
            const b = alongX ? box(0, 0, 0.375, 1, 1, 0.625) : box(0.375, 0, 0, 0.625, 1, 1);
            drawBounded(ctx, g, d, x, y, z, meta, b, NO_ROT, true);
            break;
          }
          case 'sphere': {
            const slot = d.tex(0, meta);
            if (meta === 0) drawSphere(g, x, y, z, slot);
            else if (meta === 2) drawPyramid(g, x, y, z, slot);
            else if (meta === 1) {
              const caps =
                (v.id(x, y + 1, z) !== id && !isOpaque(v.id(x, y + 1, z)) ? 1 : 0) |
                (v.id(x, y - 1, z) !== id && !isOpaque(v.id(x, y - 1, z)) ? 2 : 0);
              drawCylinder(g, x, y, z, 0.5, 0.5, slot, caps);
            } else if (meta === 3) {
              // A cone of stacked blocks: the radius falls from 0.5 at the bottom of the column to 0 at its top.
              let below = 0;
              while (v.id(x, y - below, z) === id && v.meta(x, y - below, z) === 3) below++;
              let above = 0;
              while (v.id(x, y + above, z) === id && v.meta(x, y + above, z) === 3) above++;
              const step = 0.5 / (below + above - 1);
              const caps =
                (v.id(x, y + 1, z) !== id && !isOpaque(v.id(x, y + 1, z)) ? 1 : 0) |
                (v.id(x, y - 1, z) !== id && !isOpaque(v.id(x, y - 1, z)) ? 2 : 0);
              drawCylinder(g, x, y, z, step * above, step * (above - 1), slot, caps);
            }
            break;
          }
          case 'tube':
            drawTube(ctx, g, d, x, y, z, meta);
            break;
        }
      }
  return {
    solid: solid.build(),
    cutout: cutout.build(),
    translucent: translucent.build(),
    unknown: unknown.build(),
    models,
    extras,
  };
}

// ── Unknown blocks ───────────────────────────────────────────────────────────

function drawUnknown(g: GeoBuilder, v: Voxels, x: number, y: number, z: number, id: number): void {
  // Stub atlas: 16×16 tiles of 32 px; tile index = id. UVs are 0..1 over that atlas.
  const u0 = (id % 16) / 16;
  const v0 = Math.floor(id / 16) / 16;
  const u1 = u0 + 1 / 16;
  const v1 = v0 + 1 / 16;
  const shade = [0.5, 1, 0.8, 0.8, 0.6, 0.6];
  for (let s = 0; s < 6; s++) {
    if (isOpaque(v.id(x + DX[s], y + DY[s], z + DZ[s]))) continue;
    g.color(shade[s], shade[s], shade[s]);
    const X0 = x,
      X1 = x + 1,
      Y0 = y,
      Y1 = y + 1,
      Z0 = z,
      Z1 = z + 1;
    switch (s) {
      case 0:
        g.vertex(X0, Y0, Z1, u0, v1);
        g.vertex(X0, Y0, Z0, u0, v0);
        g.vertex(X1, Y0, Z0, u1, v0);
        g.vertex(X1, Y0, Z1, u1, v1);
        break;
      case 1:
        g.vertex(X1, Y1, Z1, u1, v1);
        g.vertex(X1, Y1, Z0, u1, v0);
        g.vertex(X0, Y1, Z0, u0, v0);
        g.vertex(X0, Y1, Z1, u0, v1);
        break;
      case 2:
        g.vertex(X0, Y1, Z0, u1, v0);
        g.vertex(X1, Y1, Z0, u0, v0);
        g.vertex(X1, Y0, Z0, u0, v1);
        g.vertex(X0, Y0, Z0, u1, v1);
        break;
      case 3:
        g.vertex(X0, Y1, Z1, u0, v0);
        g.vertex(X0, Y0, Z1, u0, v1);
        g.vertex(X1, Y0, Z1, u1, v1);
        g.vertex(X1, Y1, Z1, u1, v0);
        break;
      case 4:
        g.vertex(X0, Y1, Z1, u1, v0);
        g.vertex(X0, Y1, Z0, u0, v0);
        g.vertex(X0, Y0, Z0, u0, v1);
        g.vertex(X0, Y0, Z1, u1, v1);
        break;
      case 5:
        g.vertex(X1, Y0, Z1, u0, v1);
        g.vertex(X1, Y0, Z0, u1, v1);
        g.vertex(X1, Y1, Z0, u1, v0);
        g.vertex(X1, Y1, Z1, u0, v0);
        break;
    }
  }
}

// ── Superconductor: core + connectors ────────────────────────────────────────

function drawSuperconductor(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const v = c.v;
  const p = 0.0625;
  const inset = p * (meta === 0 ? 5 : 6);
  const a = p * 7 - p / 2;
  const b = 1 - a;
  const mid = p * 8;
  const connects = (nx: number, ny: number, nz: number) => {
    const id = v.id(nx, ny, nz);
    if (id === 0) return false;
    if (meta >= 1 && meta <= 3) return METAL.has(id);
    return id === d.id || (isOpaque(id) && BLOCKS.get(id)?.render === 'cube') || !BLOCKS.has(id);
  };
  const boxes: Bounds[] = [box(inset, inset, inset, 1 - inset, 1 - inset, 1 - inset)];
  if (connects(x, y - 1, z)) boxes.push(box(a, 0, a, b, mid, b));
  if (connects(x, y + 1, z)) boxes.push(box(a, mid, a, b, 1, b));
  if (connects(x + 1, y, z)) boxes.push(box(mid, a, a, 1, b, b));
  if (connects(x - 1, y, z)) boxes.push(box(0, a, a, mid, b, b));
  if (connects(x, y, z + 1)) boxes.push(box(a, a, mid, b, b, 1));
  if (connects(x, y, z - 1)) boxes.push(box(a, a, 0, b, b, mid));
  for (const bx of boxes) drawBounded(c, g, d, x, y, z, meta, bx, NO_ROT, true);
}

// ── Cauldron (211), as the client draws the vanilla cauldron ─────────────────

function drawCauldron(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  drawCube(c, g, d, x, y, z, meta);
  const wall = 154;
  const floor = 139;
  const t = 0.125;
  g.color(SHADE[5], SHADE[5], SHADE[5]);
  facePosX(g, x - 1 + t, y, z, FULL, wall, 0);
  g.color(SHADE[4], SHADE[4], SHADE[4]);
  faceNegX(g, x + 1 - t, y, z, FULL, wall, 0);
  g.color(SHADE[3], SHADE[3], SHADE[3]);
  facePosZ(g, x, y, z - 1 + t, FULL, wall, 0);
  g.color(SHADE[2], SHADE[2], SHADE[2]);
  faceNegZ(g, x, y, z + 1 - t, FULL, wall, 0);
  g.color(SHADE[1], SHADE[1], SHADE[1]);
  faceTop(g, x, y - 1 + 0.25, z, FULL, floor, 0);
  g.color(SHADE[0], SHADE[0], SHADE[0]);
  faceBottom(g, x, y + 1 - 0.75, z, FULL, floor, 0);
}

// ── Tube (172) ───────────────────────────────────────────────────────────────

function drawTube(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const v = c.v;
  const con = (nx: number, ny: number, nz: number) => TUBE_CONNECT.has(v.id(nx, ny, nz));
  const down = con(x, y - 1, z);
  const up = con(x, y + 1, z);
  const px = con(x + 1, y, z);
  const nx = con(x - 1, y, z);
  const pz = con(x, y, z + 1);
  const nz = con(x, y, z - 1);
  const r0 = 0.1875,
    r1 = 0.8125,
    p0 = 0.25,
    p1 = 0.75;
  const draw = (b: Bounds, rot: UvRot = NO_ROT) => drawBounded(c, g, d, x, y, z, meta, b, rot, true);
  // UV rotation exactly as the client sets it for open pipe ends (only one face per axis).
  const rotX: UvRot = [0, 0, 1, 0, 0, 0]; // pipe along X
  const rotZ: UvRot = [0, 0, 0, 0, 0, 1]; // pipe along Z
  if (px && nx) {
    draw(box(0, p0, p0, 1, p1, p1));
    draw(box(0, r0, r0, 0.1, r1, r1));
    draw(box(0.9, r0, r0, 1, r1, r1));
  } else if (pz && nz) {
    draw(box(p0, p0, 0, p1, p1, 1));
    draw(box(r0, r0, 0, r1, r1, 0.1));
    draw(box(r0, r0, 0.9, r1, r1, 1));
  } else if (down && up) {
    draw(box(p0, 0, p0, p1, 1, p1));
    draw(box(r0, 0, r0, r1, 0.1, r1));
    draw(box(r0, 0.9, r0, r1, 1, r1));
  } else {
    let n = 0;
    if (px) {
      draw(box(p0, p0, p0, 1, p1, p1), rotX);
      draw(box(0.9, r0, r0, 1, r1, r1), rotX);
      n++;
    }
    if (nx) {
      draw(box(0, p0, p0, p1, p1, p1), rotX);
      draw(box(0, r0, r0, 0.1, r1, r1), rotX);
      n++;
    }
    if (n >= 2) return;
    if (pz) {
      draw(box(p0, p0, p0, p1, p1, 1), rotZ);
      draw(box(r0, r0, 0.9, r1, r1, 1), rotZ);
      n++;
    }
    if (n >= 2) return;
    if (nz) {
      draw(box(p0, p0, 0, p1, p1, p1), rotZ);
      draw(box(r0, r0, 0, r1, r1, 0.1), rotZ);
      n++;
    }
    if (n >= 2) return;
    if (down) {
      draw(box(p0, 0, p0, p1, p1, p1));
      draw(box(r0, 0, r0, r1, 0.1, r1));
      n++;
    }
    if (n >= 2) return;
    if (up) {
      draw(box(p0, p0, p0, p1, 1, p1));
      draw(box(r0, 0.9, r0, r1, 1, r1));
      n++;
    }
    if (n === 0) draw(box(p0, p0, p0, p1, p1, p1));
  }
}
