// Which way a block faces, whether that is its meta (meta.ts) or its tile entity (SCHEMATIC.md): both together when
// a region is turned or mirrored, and one block (in hand or in the schematic) going through the ways it can face.
import { nodeDirection } from '../render/mesh/transport';
import { COMPOUND_TAGS, TAG, type NbtCompound } from '../schematic/nbt';
import { voxelsFrom } from '../schematic/voxels';
import { blockIndex, type Schematic } from '../schematic/schematic';
import { teNumber, teSide, teString, tileEntityAt } from '../schematic/tile-entities';
import { setCell, type Change } from './change';
import { ALL_AROUND, AROUND, facingOf, transformMeta, type Transform } from './meta';
import { transformRecord } from './record';
import { BLOCKS } from '../blocks/pool';
import type { RecordFacing } from '../blocks/types';
import { SIDE_NAMES } from '../schematic/sides';

const SIDES: readonly string[] = SIDE_NAMES;

const recordFacing = (id: number, meta: number): RecordFacing | undefined => BLOCKS.get(id)?.recordFacing?.(meta);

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
  const rf = recordFacing(id, meta);
  if (rf?.yaw) {
    if (teNumber(record, 'yaw') === undefined) full = withValue(record, rf.kind, 'yaw', 0);
  } else if (rf && !rf.fromNeighbours && teSide(record, 'facing') === undefined)
    full = withValue(record, rf.kind, 'facing', SIDES[rf.side!]);
  if (!full) return { meta: next };
  const moved = transformRecord(full, t);
  // A record made only to be turned is not kept when the turn changed nothing.
  const same = full !== record && moved.facing === full.facing && moved.yaw === full.yaw;
  return { meta: next, record: same ? record && transformRecord(record, t) : moved };
}

/** What a pipette keeps of a record: the way the block faces, not what it holds. */
export function orientationRecord(id: number, meta: number, te: NbtCompound | undefined): NbtCompound | undefined {
  const rf = recordFacing(id, meta);
  if (!rf) return undefined;
  if (rf.yaw) return yawOf(te) !== 0 ? withValue(undefined, rf.kind, 'yaw', yawOf(te)) : undefined;
  const side = teSide(te, 'facing');
  return side === undefined ? undefined : withValue(undefined, rf.kind, 'facing', SIDES[side]);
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
  if (rf?.yaw) {
    const yaw = (((yawOf(record) + 90 * step) % 360) + 360) % 360;
    return { meta, record: withValue(record, rf.kind, 'yaw', yaw) };
  }
  if (rf) {
    const sides = rf.upDown ? ALL_AROUND : AROUND;
    const to = stepIn(sides, sides.indexOf(teSide(record, 'facing') ?? side ?? rf.side!), step);
    return { meta, record: withValue(record, rf.kind, 'facing', SIDES[to]) };
  }
  const c = facingOf(id)?.ways?.(meta);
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

/** The changes that turn the block at a cell; the other half of a door, a chest or a cupboard goes with it. */
export function turnBlockChanges(s: Schematic, x: number, y: number, z: number, step: number): Change[] {
  if (x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return [];
  const i = blockIndex(s, x, y, z);
  const id = s.blocks[i];
  if (id === 0) return [];
  const meta = s.data[i];
  const record = tileEntityAt(s, i);
  const side = recordFacing(id, meta)?.fromNeighbours
    ? nodeDirection(
        voxelsFrom(s, (at) => tileEntityAt(s, at)),
        x,
        y,
        z,
      )
    : undefined;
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
  const def = BLOCKS.get(id);
  if (def?.facing === 'door') other(0, meta & 8 ? -1 : 1, 0, (old) => transformMeta(id, old, { turn: step }));
  if (def?.joins === 'sideways')
    for (const [dx, dz] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      other(dx, 0, dz, () => next.meta);
  if (def?.joins === 'upright') for (const dy of [-1, 1]) other(0, dy, 0, () => next.meta);
  return changes;
}
