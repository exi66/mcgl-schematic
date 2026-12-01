// Metadata of blocks that face somewhere, when a region is turned or mirrored. Only the blocks whose direction
// encoding is known from the renderer are listed (stairs, wall-mounted blocks, furnaces and chests, pistons, torches,
// levers, logs, standing signs); every other meta stays as it is.

/** A horizontal direction as a step: (dx, dz). North is −Z, east is +X, south is +Z, west is −X. */
type Dir = readonly [number, number];

const N: Dir = [0, -1];
const S: Dir = [0, 1];
const W: Dir = [-1, 0];
const E: Dir = [1, 0];

/** How a meta value names a direction: the bits it lives in, and the direction of each value. */
interface Facing {
  mask: number;
  dirs: ReadonlyMap<number, Dir>;
}

const facing = (mask: number, entries: [number, Dir][]): Facing => ({ mask, dirs: new Map(entries) });

/** 2 north, 3 south, 4 west, 5 east: chests, furnaces, dispensers, ladders, wall signs, pistons, detectors... */
const SIDES = facing(7, [
  [2, N],
  [3, S],
  [4, W],
  [5, E],
]);
/** Stairs: the side the steps rise to (meta & 3). */
const STAIRS_FACING = facing(3, [
  [0, E],
  [1, W],
  [2, S],
  [3, N],
]);
/** Torches, levers and buttons on a wall: the wall they are fixed to (1 −X, 2 +X, 3 −Z, 4 +Z). */
const WALL = facing(7, [
  [1, W],
  [2, E],
  [3, N],
  [4, S],
]);
/** The collector: the side of its front (meta & 3). */
const COLLECTOR = facing(3, [
  [0, S],
  [1, W],
  [2, N],
  [3, E],
]);

const FACINGS = new Map<number, Facing>();
for (const id of [23, 29, 33, 54, 61, 62, 65, 68, 116, 194, 221, 227, 230]) FACINGS.set(id, SIDES);
for (const id of [53, 67, 108, 109, 162, 163, 164, 165, 168, 207, 218, 222, 249, 255]) FACINGS.set(id, STAIRS_FACING);
for (const id of [50, 69, 75, 76, 77]) FACINGS.set(id, WALL);
FACINGS.set(180, COLLECTOR);
/** Logs: the axis (meta >> 2) is 0 upright, 1 along X, 2 along Z. */
const LOGS = new Set([17, 139, 145, 186]);
const STANDING_SIGN = 63;

export type Transform = { turn: number } | { mirror: 'x' | 'z' };

const turnDir = ([dx, dz]: Dir, quarter: number): Dir => {
  let d: Dir = [dx, dz];
  for (let i = 0; i < ((quarter % 4) + 4) % 4; i++) d = [-d[1], d[0]];
  return d;
};

const mirrorDir = ([dx, dz]: Dir, axis: 'x' | 'z'): Dir => (axis === 'x' ? [-dx, dz] : [dx, -dz]);

/** The meta of a block after the transformation (a quarter turn clockwise seen from above, or a mirror). */
export function transformMeta(id: number, meta: number, t: Transform): number {
  if (id === STANDING_SIGN) {
    // 0 faces south, a quarter turn is 4.
    if ('turn' in t) return (meta + 4 * t.turn) & 15;
    return t.mirror === 'x' ? -meta & 15 : (8 - meta) & 15;
  }
  if (LOGS.has(id)) {
    const axis = meta >> 2;
    if ('turn' in t && t.turn % 2 !== 0 && (axis === 1 || axis === 2)) return (meta & 3) | ((3 - axis) << 2);
    return meta;
  }
  const f = FACINGS.get(id);
  if (!f) return meta;
  const dir = f.dirs.get(meta & f.mask);
  if (!dir) return meta;
  const next = 'turn' in t ? turnDir(dir, t.turn) : mirrorDir(dir, t.mirror);
  for (const [value, d] of f.dirs) if (d[0] === next[0] && d[1] === next[1]) return (meta & ~f.mask) | value;
  return meta;
}
