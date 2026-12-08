// Metadata of blocks that face somewhere, when they are turned or mirrored. The encodings are the renderer's (stairs,
// wall-mounted blocks, furnaces and chests, pistons, torches, levers, doors, gates, trapdoors, repeaters, pumpkins,
// statues, market stalls, logs, beams, rails, vines, diagonal half-blocks, signs); every other meta stays as it is.
// Blocks that keep their direction in the tile entity are in orient.ts.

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
/**
 * Quarter turns clockwise from the south (meta & 3): the collector's front, where an open gate swings, a statue's look,
 * the side of a market stall's board.
 */
const FROM_SOUTH = facing(3, [
  [0, S],
  [1, W],
  [2, N],
  [3, E],
]);
/** Repeaters (meta & 3): the side of the output. */
const REPEATER = facing(3, [
  [0, N],
  [1, E],
  [2, S],
  [3, W],
]);
/** Trapdoors (meta & 3): the side an open one stands at. */
const TRAPDOOR = facing(3, [
  [0, S],
  [1, N],
  [2, E],
  [3, W],
]);
/** Doors (meta & 3): the side a closed one faces; an open one (meta & 4) faces a quarter turn clockwise from it. */
const DOOR = facing(3, [
  [0, W],
  [1, N],
  [2, E],
  [3, S],
]);
const DOORS = new Set([64, 71, 155]);

const FACINGS = new Map<number, Facing>();
for (const id of [23, 29, 33, 34, 54, 61, 62, 65, 68, 116, 194, 221, 227, 230]) FACINGS.set(id, SIDES);
/** Where another meta (0, as the palette gives) is drawn facing south. */
export const DEFAULT_SOUTH: ReadonlySet<number> = new Set([54, 61, 62, 194, 221, 227]);
for (const id of [53, 67, 108, 109, 162, 163, 164, 165, 168, 207, 218, 222, 249, 255]) FACINGS.set(id, STAIRS_FACING);
for (const id of [50, 69, 75, 76, 77]) FACINGS.set(id, WALL);
for (const id of [86, 91, 107, 167, 176, 180, 197, 213, 242]) FACINGS.set(id, FROM_SOUTH);
/** Code locks (meta & 3): the wall they are on. */
FACINGS.set(
  251,
  facing(3, [
    [0, W],
    [1, E],
    [2, N],
    [3, S],
  ]),
);
/** Light strips on a wall: the face of the cell they are on (0 the top and 1 the bottom turn with the neighbours). */
FACINGS.set(
  138,
  facing(7, [
    [2, S],
    [3, N],
    [4, E],
    [5, W],
  ]),
);
for (const id of [93, 94, 198]) FACINGS.set(id, REPEATER);
for (const id of [96, 114]) FACINGS.set(id, TRAPDOOR);
for (const id of DOORS) FACINGS.set(id, DOOR);
/** Logs: the axis (meta >> 2) is 0 upright, 1 along X, 2 along Z. */
const LOGS = new Set([17, 139, 145, 186]);
const STANDING_SIGN = 63;
const VINE = 106;
/** Stone beam: meta & 3 is 0 along Z, 1 along X, 2 upright. */
const BEAM = 126;
/** Quartz: meta 3 is a pillar along X, 4 along Z. */
const QUARTZ = 217;
const MUSHROOMS = new Set([117, 119]);
const RAILS = new Set([27, 28, 66]);
/** Rail shapes by meta: the sides the track joins, `^` — the side it climbs to. */
const RAIL_SHAPES = ['NS', 'EW', '^E', '^W', '^N', '^S', 'SE', 'SW', 'NW', 'NE'];
const LETTERS: Record<string, Dir> = { N, E, S, W };
/** Diagonal half-blocks: four turns in every four metas; the mirrors are of the wedge's own shapes (wedge.ts). */
const isWedge = (id: number) => id >= 233 && id <= 238;
const WEDGE_MIRROR = {
  x: [0, 3, 2, 1, 4, 7, 6, 5, 11, 10, 9, 8, 15, 14, 13, 12],
  z: [2, 1, 0, 3, 6, 5, 4, 7, 9, 8, 11, 10, 13, 12, 15, 14],
};

export type Transform = { turn: number } | { mirror: 'x' | 'z' };

const turnDir = ([dx, dz]: Dir, quarter: number): Dir => {
  let d: Dir = [dx, dz];
  for (let i = 0; i < ((quarter % 4) + 4) % 4; i++) d = [-d[1], d[0]];
  return d;
};

const mirrorDir = ([dx, dz]: Dir, axis: 'x' | 'z'): Dir => (axis === 'x' ? [-dx, dz] : [dx, -dz]);

function transformDir(d: Dir, t: Transform): Dir {
  return 'turn' in t ? turnDir(d, t.turn) : mirrorDir(d, t.mirror);
}

const letterOf = (d: Dir) => Object.keys(LETTERS).find((k) => LETTERS[k][0] === d[0] && LETTERS[k][1] === d[1])!;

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
  if (RAILS.has(id)) {
    // Powered and detector rails keep their state in the bit 8.
    const state = id === 66 ? 0 : meta & 8;
    const shape = RAIL_SHAPES[meta - state];
    if (!shape) return meta;
    const climbs = shape.startsWith('^');
    const ends = [...shape.replace('^', '')].map((c) => letterOf(transformDir(LETTERS[c], t)));
    const next = RAIL_SHAPES.findIndex(
      (other) => other.startsWith('^') === climbs && ends.every((c) => other.includes(c)),
    );
    return next | state;
  }
  if (id === VINE) {
    // A bit per side it clings to: 1 south, 2 west, 4 north, 8 east.
    const bits = [S, W, N, E];
    return bits.reduce((out, d, k) => {
      if (!(meta & (1 << k))) return out;
      const to = transformDir(d, t);
      return out | (1 << bits.findIndex((b) => b[0] === to[0] && b[1] === to[1]));
    }, meta & ~15);
  }
  if (id === BEAM || id === QUARTZ) {
    if (!('turn' in t) || t.turn % 2 === 0) return meta;
    if (id === QUARTZ) return meta === 3 ? 4 : meta === 4 ? 3 : meta;
    return (meta & 3) < 2 ? meta ^ 1 : meta;
  }
  if (MUSHROOMS.has(id)) {
    // 1–9 are a 3 × 3 grid of the cap, north-west first.
    if (meta < 1 || meta > 9) return meta;
    const [dx, dz] = transformDir([((meta - 1) % 3) - 1, Math.floor((meta - 1) / 3) - 1], t);
    return (dz + 1) * 3 + dx + 2;
  }
  if (isWedge(id)) {
    if (meta > 15) return meta;
    if ('mirror' in t) return WEDGE_MIRROR[t.mirror][meta];
    return (meta & ~3) | ((meta + t.turn) & 3);
  }
  const f = FACINGS.get(id);
  if (!f) return meta;
  // A corner post of stairs (meta & 8) is turned like the stairs but mirrored its own way: the corner it leaves empty
  // is north-west, south-east, north-east or south-west for meta & 3 of 0…3.
  if (f === STAIRS_FACING && meta & 8 && 'mirror' in t) return meta ^ (t.mirror === 'x' ? 2 : 3);
  const dir = f.dirs.get(meta & f.mask) ?? (DEFAULT_SOUTH.has(id) ? S : undefined);
  if (!dir) return meta;
  let next: Dir;
  if ('turn' in t) next = turnDir(dir, t.turn);
  // A door has no other hinge: an open one is placed so that its leaf lands where the mirrored leaf would be.
  else if (DOORS.has(id) && meta & 4) next = turnDir(mirrorDir(turnDir(dir, 1), t.mirror), -1);
  else next = mirrorDir(dir, t.mirror);
  for (const [value, d] of f.dirs) if (d[0] === next[0] && d[1] === next[1]) return (meta & ~f.mask) | value;
  return meta;
}
