// Metadata of blocks that face somewhere. A block says how its meta names the direction (`facing` of its definition,
// blocks/defs); here is what each of those ways does when the block is turned or mirrored, and, for one block turned by
// itself, the metas it goes through. Blocks that keep their direction in the tile entity are in orient.ts.
import { BLOCKS } from '../blocks/pool';
import type { Facing } from '../blocks/types';

/** A horizontal direction as a step: (dx, dz). North is −Z, east is +X, south is +Z, west is −X. */
type Dir = readonly [number, number];

const N: Dir = [0, -1];
const S: Dir = [0, 1];
const W: Dir = [-1, 0];
const E: Dir = [1, 0];

export type Transform = { turn: number } | { mirror: 'x' | 'z' };

/** The metas a block goes through when turned by itself: `state` is kept on top of each, `drawn` is the one an unlisted
 * meta looks like. */
export interface Ways {
  metas: number[];
  state: number;
  drawn?: number;
}

interface Way {
  transform(meta: number, t: Transform): number;
  /** Absent — the four quarter turns of `transform`. */
  ways?(meta: number): Ways | undefined;
}

const turnDir = ([dx, dz]: Dir, quarter: number): Dir => {
  let d: Dir = [dx, dz];
  for (let i = 0; i < ((quarter % 4) + 4) % 4; i++) d = [-d[1], d[0]];
  return d;
};

const mirrorDir = ([dx, dz]: Dir, axis: 'x' | 'z'): Dir => (axis === 'x' ? [-dx, dz] : [dx, -dz]);

const transformDir = (d: Dir, t: Transform): Dir => ('turn' in t ? turnDir(d, t.turn) : mirrorDir(d, t.mirror));

const same = (a: Dir) => (b: Dir) => a[0] === b[0] && a[1] === b[1];

/** The meta with the direction in the bits of `mask` changed from a value of `dirs` as `move` says. */
function named(
  mask: number,
  dirs: [number, Dir][],
  move: (d: Dir, t: Transform, meta: number) => Dir = transformDir,
  drawn?: Dir,
) {
  return (meta: number, t: Transform): number => {
    const dir = dirs.find(([value]) => value === (meta & mask))?.[1] ?? drawn;
    if (!dir) return meta;
    const to = same(move(dir, t, meta));
    const found = dirs.find(([, d]) => to(d));
    return found ? (meta & ~mask) | found[0] : meta;
  };
}

const ways = (metas: number[], state = 0, drawn?: number): Ways => ({ metas, state, drawn });

/** Side numbers clockwise seen from above; then up and down. */
export const AROUND = [2, 5, 3, 4];
export const ALL_AROUND = [...AROUND, 1, 0];

const SIDES: [number, Dir][] = [
  [2, N],
  [3, S],
  [4, W],
  [5, E],
];
/** Torches, levers and buttons on a wall: the wall they are fixed to. */
const WALL = named(7, [
  [1, W],
  [2, E],
  [3, N],
  [4, S],
]);
const FROM_SOUTH = named(3, [
  [0, S],
  [1, W],
  [2, N],
  [3, E],
]);
/** Stairs: the side the steps rise to. */
const STAIRS = named(3, [
  [0, E],
  [1, W],
  [2, S],
  [3, N],
]);
/** Doors: the side a closed one faces; an open one (meta & 4) faces a quarter turn clockwise from it. */
const DOOR = named(
  3,
  [
    [0, W],
    [1, N],
    [2, E],
    [3, S],
  ],
  // A door has no other hinge: an open one is placed so that its leaf lands where the mirrored leaf would be.
  (d, t, meta) => ('mirror' in t && meta & 4 ? turnDir(mirrorDir(turnDir(d, 1), t.mirror), -1) : transformDir(d, t)),
);

/** Rail shapes by meta: the sides the track joins, `^` — the side it climbs to. */
const RAIL_SHAPES = ['NS', 'EW', '^E', '^W', '^N', '^S', 'SE', 'SW', 'NW', 'NE'];
const LETTERS: Record<string, Dir> = { N, E, S, W };
const letterOf = (d: Dir) => Object.keys(LETTERS).find((k) => same(d)(LETTERS[k]))!;

/** A rail's shape; `state` — the bits that are not the shape. */
function rail(meta: number, t: Transform, state: number): number {
  const shape = RAIL_SHAPES[meta - state];
  if (!shape) return meta;
  const climbs = shape.startsWith('^');
  const ends = [...shape.replace('^', '')].map((c) => letterOf(transformDir(LETTERS[c], t)));
  const next = RAIL_SHAPES.findIndex(
    (other) => other.startsWith('^') === climbs && ends.every((c) => other.includes(c)),
  );
  return next | state;
}

/** Whether the turn swaps the X and Z axes. */
const swapsAxes = (t: Transform) => 'turn' in t && t.turn % 2 !== 0;

/** Diagonal half-blocks: four turns in every four metas; the mirrors are of the wedge's own shapes (wedge.ts). */
const WEDGE_MIRROR = {
  x: [0, 3, 2, 1, 4, 7, 6, 5, 11, 10, 9, 8, 15, 14, 13, 12],
  z: [2, 1, 0, 3, 6, 5, 4, 7, 9, 8, 11, 10, 13, 12, 15, 14],
};

export const FACINGS: Record<Facing, Way> = {
  sides: { transform: named(7, SIDES), ways: (m) => ways(AROUND, m & ~7) },
  sidesSouth: { transform: named(7, SIDES, transformDir, S), ways: (m) => ways(AROUND, m & ~7, 3) },
  // Dispensers, pistons and detectors also face up and down.
  sixSides: { transform: named(7, SIDES), ways: (m) => ways(ALL_AROUND, m & 8) },
  fromSouth: { transform: FROM_SOUTH },
  fromNorth: {
    transform: named(3, [
      [0, N],
      [1, E],
      [2, S],
      [3, W],
    ]),
  },
  // The four walls, then the floor or the ceiling.
  torch: { transform: WALL, ways: () => ways([3, 2, 4, 1, 5], 0, 5) },
  lever: { transform: WALL, ways: (m) => ways([3, 2, 4, 1, 5, 6], m & 8) },
  button: { transform: WALL, ways: (m) => ways([3, 2, 4, 1, 6], m & 8) },
  stairs: {
    // A corner post (meta & 8) is turned like the stairs but mirrored its own way: the corner it leaves empty is
    // north-west, south-east, north-east or south-west for meta & 3 of 0…3.
    transform: (m, t) => (m & 8 && 'mirror' in t ? m ^ (t.mirror === 'x' ? 2 : 3) : STAIRS(m, t)),
    // The four sides, the same upside down (4), then the corner posts (8) both ways up.
    ways: () => ways([0, 4, 8, 12].flatMap((way) => [0, 2, 1, 3].map((side) => side | way))),
  },
  trapdoor: {
    transform: named(3, [
      [0, S],
      [1, N],
      [2, E],
      [3, W],
    ]),
    // The four sides at the bottom of the cell, then at the top (8); open (4) stays as it is.
    ways: (m) =>
      ways(
        [0, 8].flatMap((top) => [0, 3, 1, 2].map((side) => side | top)),
        m & 4,
      ),
  },
  door: { transform: DOOR },
  codeLock: {
    transform: named(3, [
      [0, W],
      [1, E],
      [2, N],
      [3, S],
    ]),
  },
  // The face of the cell a light strip is on (0 the top and 1 the bottom turn with the neighbours).
  lamp: {
    transform: named(7, [
      [2, S],
      [3, N],
      [4, E],
      [5, W],
    ]),
    ways: () => ways([0, 1, 3, 4, 2, 5]),
  },
  // The axis (meta >> 2) is 0 upright, 1 along X, 2 along Z.
  log: {
    transform: (m, t) => (swapsAxes(t) && (m >> 2 === 1 || m >> 2 === 2) ? (m & 3) | ((3 - (m >> 2)) << 2) : m),
    ways: (m) => ways([0, 4, 8], m & 3),
  },
  // meta & 3 is 0 along Z, 1 along X, 2 upright.
  beam: {
    transform: (m, t) => (swapsAxes(t) && (m & 3) < 2 ? m ^ 1 : m),
    ways: (m) => ways([0, 1, 2], m & ~3),
  },
  // Meta 2 is a pillar upright, 3 along X, 4 along Z.
  quartz: {
    transform: (m, t) => (swapsAxes(t) ? (m === 3 ? 4 : m === 4 ? 3 : m) : m),
    ways: (m) => (m >= 2 && m <= 4 ? ways([2, 3, 4]) : undefined),
  },
  // Standing signs: 0 faces south, a quarter turn is 4.
  sign: {
    transform: (m, t) => ('turn' in t ? (m + 4 * t.turn) & 15 : t.mirror === 'x' ? -m & 15 : (8 - m) & 15),
  },
  // A bit per side the vine clings to: 1 south, 2 west, 4 north, 8 east.
  vine: {
    transform: (meta, t) => {
      const bits = [S, W, N, E];
      return bits.reduce(
        (out, d, k) => (meta & (1 << k) ? out | (1 << bits.findIndex(same(transformDir(d, t)))) : out),
        meta & ~15,
      );
    },
  },
  // 1–9 are a 3 × 3 grid of the cap, north-west first.
  mushroom: {
    transform: (m, t) => {
      if (m < 1 || m > 9) return m;
      const [dx, dz] = transformDir([((m - 1) % 3) - 1, Math.floor((m - 1) / 3) - 1], t);
      return (dz + 1) * 3 + dx + 2;
    },
  },
  rail: { transform: (m, t) => rail(m, t, 0), ways: () => ways([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) },
  // Powered and detector rails keep their state in the bit 8.
  stateRail: { transform: (m, t) => rail(m, t, m & 8), ways: (m) => ways([0, 1, 2, 3, 4, 5], m & 8) },
  wedge: {
    transform: (m, t) => (m > 15 ? m : 'mirror' in t ? WEDGE_MIRROR[t.mirror][m] : (m & ~3) | ((m + t.turn) & 3)),
    ways: () => ways(Array.from({ length: 16 }, (_, m) => m)),
  },
};

/** Blocks the viewer does not draw, so they have no definition, whose metas are turned all the same: the ladder. */
const UNDRAWN: Partial<Record<number, Facing>> = { 65: 'sides' };

/** How the block's meta names its direction; undefined — it faces no way by its meta. */
export const facingOf = (id: number): Way | undefined => {
  const facing = BLOCKS.get(id)?.facing ?? UNDRAWN[id];
  return facing && FACINGS[facing];
};

/** The meta of a block after the transformation (a quarter turn clockwise seen from above, or a mirror). */
export function transformMeta(id: number, meta: number, t: Transform): number {
  return facingOf(id)?.transform(meta, t) ?? meta;
}
