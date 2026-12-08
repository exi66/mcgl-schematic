// A tile entity record turned or mirrored with its block: the sides it names, the pipe's connections and marks, a
// head's yaw (SCHEMATIC.md).

import { COMPOUND_TAGS, type NbtCompound } from '../schematic/nbt';
import type { Transform } from './meta';
import { SIDE_NAMES } from '../schematic/sides';

const SIDES: readonly string[] = SIDE_NAMES;

/** Where a side goes (side numbers: 2 north, 3 south, 4 west, 5 east). */
function sideMap(t: Transform): number[] {
  if ('turn' in t) {
    let map = [0, 1, 2, 3, 4, 5];
    // A quarter turn clockwise seen from above: north → east → south → west.
    const quarter = [0, 1, 5, 4, 2, 3];
    for (let i = 0; i < ((t.turn % 4) + 4) % 4; i++) map = map.map((s) => quarter[s]);
    return map;
  }
  return t.mirror === 'x' ? [0, 1, 2, 3, 5, 4] : [0, 1, 3, 2, 4, 5];
}

function yawAfter(yaw: number, t: Transform): number {
  const out = 'turn' in t ? yaw + 90 * t.turn : t.mirror === 'x' ? -yaw : 180 - yaw;
  return ((out % 360) + 360) % 360;
}

export function transformRecord(te: NbtCompound, t: Transform): NbtCompound {
  const map = sideMap(t);
  const out: NbtCompound = { ...te };
  const tags = COMPOUND_TAGS.get(te);
  if (tags) COMPOUND_TAGS.set(out, tags);
  for (const key of ['facing', 'other']) {
    const side = SIDES.indexOf(String(te[key]));
    if (side >= 0) out[key] = SIDES[map[side]];
  }
  if (typeof te.connections === 'number') {
    const bits = te.connections;
    out.connections = map.reduce((acc, to, from) => acc | (((bits >> from) & 1) << to), 0);
  }
  if (te.sideColors instanceof Int8Array) {
    const marks = new Int8Array(te.sideColors.length);
    te.sideColors.forEach((v, from) => (marks[map[from] ?? from] = v));
    out.sideColors = marks;
  }
  if (typeof te.yaw === 'number') out.yaw = yawAfter(te.yaw, t);
  return out;
}
