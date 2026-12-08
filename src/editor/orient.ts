// Which way a block faces, whether that is its meta (meta.ts) or its tile entity (SCHEMATIC.md): both together when
// a region is turned or mirrored, and one block (in hand or in the schematic) going through the ways it can face.
import { nodeDirection } from '../render/transport';
import { COMPOUND_TAGS, TAG, type NbtCompound } from '../schematic/nbt';
import type { Voxels } from '../render/mesher';
import { STAIRS } from '../render/stairs';
import { blockIndex, type Schematic } from '../schematic/schematic';
import { teNumber, teSide, teString, tileEntityAt } from '../schematic/tile-entities';
import { setCell, type Change } from './clip';
import { DEFAULT_SOUTH, transformMeta, type Transform } from './meta';
import { transformRecord } from './record';

const SIDES = ['down', 'up', 'north', 'south', 'west', 'east'];
/** Side numbers clockwise seen from above, then up and down. */
const AROUND = [2, 5, 3, 4];
const ALL_AROUND = [...AROUND, 1, 0];

const HEAD = 187;
const NODE = 209;

/** A block whose direction is a `facing` of its tile entity: the record's kind and the side drawn without one. */
function recordFacing(id: number, meta: number): { kind: string; side: number; sides: number[] } | undefined {
  const flat = (kind: string, side = 3) => ({ kind, side, sides: AROUND });
  if (id === 159) return meta === 12 ? flat('ConcreteMixer') : meta === 13 || meta === 14 ? flat('Barrel') : undefined;
  if (id === 188) return meta === 1 ? flat('FlowerPot') : undefined;
  if (id === 189)
    return meta === 1 ? flat('Chair') : meta === 2 ? flat('CoffeeTable', 2) : meta === 3 ? flat('Jar') : undefined;
  // A node's direction is set by the player; the kinds 7, 8 and 10 look the same any way.
  if (id === NODE && meta <= 6) return { kind: 'TransportTube', side: 4, sides: ALL_AROUND };
  return undefined;
}

/** A part of a model shared by two cells cannot be turned by itself. */
const shared = (te: NbtCompound | undefined) =>
  teString(te, 'part') === 'main' ||
  teString(te, 'part') === 'second' ||
  !!teNumber(te, 'withCauldron') ||
  !!teNumber(te, 'joined');

/** A copy of a record (or a new one of the kind) with one value changed, the tags kept. */
function withValue(te: NbtCompound | undefined, kind: string, key: string, value: string | number): NbtCompound {
  const out: NbtCompound = { ...(te ?? { id: kind }), [key]: value };
  const tags = { ...(te && COMPOUND_TAGS.get(te)) };
  tags[key] = typeof value === 'string' ? TAG.String : TAG.Float;
  COMPOUND_TAGS.set(out, tags);
  return out;
}

const yawOf = (te: NbtCompound | undefined) => teNumber(te, 'yaw') ?? 0;

/** A block and its record after a turn or a mirror. */
export function transformBlock(
  id: number,
  meta: number,
  record: NbtCompound | undefined,
  t: Transform,
): { meta: number; record?: NbtCompound } {
  const next = transformMeta(id, meta, t);
  let full = record;
  // Without its record the block still faces somewhere: say where, so that it can be turned.
  const rf = id === NODE ? undefined : recordFacing(id, meta);
  if (rf && teSide(record, 'facing') === undefined) full = withValue(record, rf.kind, 'facing', SIDES[rf.side]);
  if (id === HEAD && teNumber(record, 'yaw') === undefined) full = withValue(record, 'Head', 'yaw', 0);
  if (!full) return { meta: next };
  const moved = transformRecord(full, t);
  // A record made only to be turned is not kept when the turn changed nothing.
  const same = full !== record && moved.facing === full.facing && moved.yaw === full.yaw;
  return { meta: next, record: same ? record && transformRecord(record, t) : moved };
}

/** What a pipette keeps of a record: the way the block faces, not what it holds. */
export function orientationRecord(id: number, meta: number, te: NbtCompound | undefined): NbtCompound | undefined {
  const rf = recordFacing(id, meta);
  const side = teSide(te, 'facing');
  if (rf && side !== undefined) return withValue(undefined, rf.kind, 'facing', SIDES[side]);
  if (id === HEAD && yawOf(te) !== 0) return withValue(undefined, 'Head', 'yaw', yawOf(te));
  return undefined;
}

/** The metas a block goes through when turned by itself, if those are more than the four quarter turns. */
function cycle(id: number, meta: number): { metas: number[]; state: number; drawn?: number } | undefined {
  const of = (metas: number[], state = 0, drawn?: number) => ({ metas, state, drawn });
  // Stairs: the four sides, the same upside down (4), then the corner posts (8) both ways up.
  if (STAIRS.has(id)) return of([0, 4, 8, 12].flatMap((way) => [0, 2, 1, 3].map((side) => side | way)));
  // Trapdoors: the four sides at the bottom of the cell, then at the top (8); open (4) stays as it is.
  if (id === 96 || id === 114)
    return of(
      [0, 8].flatMap((top) => [0, 3, 1, 2].map((side) => side | top)),
      meta & 4,
    );
  // Dispensers, pistons and detectors also face up and down.
  if (id === 23 || id === 29 || id === 33 || id === 34 || id === 230) return of(ALL_AROUND, meta & 8);
  if (DEFAULT_SOUTH.has(id) || id === 65 || id === 68 || id === 116)
    return of(AROUND, meta & ~7, DEFAULT_SOUTH.has(id) ? 3 : undefined);
  // Torches, levers and buttons: the four walls, then the floor or the ceiling.
  if (id === 50 || id === 75 || id === 76) return of([3, 2, 4, 1, 5], 0, 5);
  if (id === 69) return of([3, 2, 4, 1, 5, 6], meta & 8);
  if (id === 77) return of([3, 2, 4, 1, 6], meta & 8);
  if (id === 17 || id === 139 || id === 145 || id === 186) return of([0, 4, 8], meta & 3);
  if (id === 126) return of([0, 1, 2], meta & ~3);
  if (id === 217) return meta >= 2 && meta <= 4 ? of([2, 3, 4]) : undefined;
  if (id === 66) return of([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  if (id === 27 || id === 28) return of([0, 1, 2, 3, 4, 5], meta & 8);
  if (id === 138) return of([0, 1, 3, 4, 2, 5]);
  if (id >= 233 && id <= 238) return of(Array.from({ length: 16 }, (_, m) => m));
  return undefined;
}

const stepIn = <T>(list: readonly T[], from: number, step: number): T =>
  list[(((from + step) % list.length) + list.length) % list.length];

/**
 * The next way a block can face (`step` 1 clockwise, −1 back); null when it faces no way of its own. `side` is the
 * direction a block without a `facing` is drawn with, when it depends on the neighbours.
 */
export function nextOrientation(
  block: { id: number; meta: number; record?: NbtCompound },
  step: number,
  side?: number,
): { meta: number; record?: NbtCompound } | null {
  const { id, meta, record } = block;
  if (shared(record)) return null;
  const rf = recordFacing(id, meta);
  if (rf) {
    const from = teSide(record, 'facing') ?? side ?? rf.side;
    const to = stepIn(rf.sides, rf.sides.indexOf(from), step);
    return { meta, record: withValue(record, rf.kind, 'facing', SIDES[to]) };
  }
  if (id === HEAD) {
    const yaw = (((yawOf(record) + 90 * step) % 360) + 360) % 360;
    return { meta, record: withValue(record, 'Head', 'yaw', yaw) };
  }
  const c = cycle(id, meta);
  if (c) {
    let at = c.metas.indexOf(meta - c.state);
    if (at < 0 && c.drawn !== undefined) at = c.metas.indexOf(c.drawn);
    // A meta that is none of the ways starts from the first.
    const next = at < 0 ? c.metas[0] : stepIn(c.metas, at, step);
    return { meta: next | c.state, record };
  }
  const next = transformMeta(id, meta, { turn: step });
  return next === meta ? null : { meta: next, record };
}

/** The cells of a schematic as the renderer reads them, all of them. */
function allVoxels(s: Schematic): Voxels {
  const at = (x: number, y: number, z: number) =>
    x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length ? -1 : blockIndex(s, x, y, z);
  return {
    id: (x, y, z) => s.blocks[at(x, y, z)] ?? 0,
    meta: (x, y, z) => s.data[at(x, y, z)] ?? 0,
    te: (x, y, z) => tileEntityAt(s, at(x, y, z)),
  };
}

/** The changes that turn the block at a cell; the other half of a door, a chest or a cupboard goes with it. */
export function turnBlockChanges(s: Schematic, x: number, y: number, z: number, step: number): Change[] {
  if (x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return [];
  const i = blockIndex(s, x, y, z);
  const id = s.blocks[i];
  if (id === 0) return [];
  const meta = s.data[i];
  const record = tileEntityAt(s, i);
  const side = id === NODE ? nodeDirection(allVoxels(s), x, y, z) : undefined;
  const next = nextOrientation({ id, meta, record }, step, side);
  if (!next) return [];
  const changes: Change[] = [];
  const put = (at: number, m: number, te: NbtCompound | undefined) => {
    const c = setCell(s, at, id, m, te);
    if (c) changes.push(c);
  };
  put(i, next.meta, next.record);
  const other = (dx: number, dy: number, dz: number, m: (old: number) => number) => {
    const [ox, oy, oz] = [x + dx, y + dy, z + dz];
    if (ox < 0 || oy < 0 || oz < 0 || ox >= s.width || oy >= s.height || oz >= s.length) return;
    const at = blockIndex(s, ox, oy, oz);
    if (s.blocks[at] === id) put(at, m(s.data[at]), tileEntityAt(s, at));
  };
  if (id === 64 || id === 71 || id === 155)
    other(0, meta & 8 ? -1 : 1, 0, (old) => transformMeta(id, old, { turn: step }));
  if (id === 54)
    for (const [dx, dz] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      other(dx, 0, dz, () => next.meta);
  if (id === 221) for (const dy of [-1, 1]) other(0, dy, 0, () => next.meta);
  return changes;
}
