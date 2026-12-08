// Lamps (138).
import { box, type Bounds } from '../../blocks/shape';
import { type BlockDef } from '../../blocks/pool';
import { GeoBuilder } from './geometry';
import { type Voxels } from '../../schematic/voxels';
import { type Ctx, drawBounded } from './draw';

// ── Lamp (138): thin light strips that join with neighbouring lamps ─────────

export function drawLamp(c: Ctx, g: GeoBuilder, d: BlockDef, x: number, y: number, z: number, meta: number): void {
  const boxes = lampBoxes(c.v, x, y, z, meta, d.id);
  for (const b of boxes) drawBounded(c, g, d, x, y, z, meta, b);
}

export function lampBoxes(v: Voxels, x: number, y: number, z: number, m: number, self: number): Bounds[] {
  const lo = 0.001,
    hi = 0.999,
    t = 0.12;
  const c0 = 0.5 - t / 2,
    c1 = 0.5 + t / 2;
  const metaAt = (ax: number, ay: number, az: number) => v.meta(ax, ay, az);
  const same = (ax: number, ay: number, az: number, mm: number): boolean => {
    if (v.id(ax, ay, az) !== self) return false;
    const n = metaAt(ax, ay, az);
    if (mm <= 1 && mm !== n) return false;
    if (mm <= 1 && n > 1) return false;
    if (mm > 1 && n <= 1) return false;
    // The client also has a clause (3,2 && 4,5) that is always true; omitted.
    return (mm !== 2 || n !== 3) && (mm !== 5 || n !== 4);
  };
  const flat = (ax: number, ay: number, az: number, mm: number) =>
    (same(ax - 1, ay, az, mm) && mm !== 4 && mm !== 5) ||
    (same(ax + 1, ay, az, mm) && mm !== 4 && mm !== 5) ||
    (same(ax, ay, az - 1, mm) && mm !== 2 && mm !== 3) ||
    (same(ax, ay, az + 1, mm) && mm !== 2 && mm !== 3);
  const vert = (ax: number, ay: number, az: number, dirY: number, mm: number): boolean => {
    if (v.id(ax, ay, az) !== self) return false;
    const n = metaAt(ax, ay, az);
    if (mm > 1 && n <= 1 && flat(ax, ay, az, n)) return false;
    if (mm === 0 && dirY > 0 && n <= 1) return false;
    if (mm === 1 && dirY < 0 && n <= 1) return false;
    return mm <= 1 || n <= 1 || mm === n;
  };

  const out: Bounds[] = [];
  const up = vert(x, y + 1, z, -1, m);
  const down = vert(x, y - 1, z, 1, m);
  const wX = same(x - 1, y, z, m);
  const eX = same(x + 1, y, z, m);
  const sZ = same(x, y, z + 1, m);
  const nZ = same(x, y, z - 1, m);

  // Main strip (method A in the client): returns whether to add corner pieces.
  let main: Bounds | undefined;
  let corners = true;
  let below = 0;
  if (m === 0) {
    if (down && !wX && !eX) below = metaAt(x, y - 1, z);
    if (sZ && nZ) main = box(c0, hi - t, lo, c1, hi, hi);
    else if (wX && eX) main = box(lo, hi - t, c0, hi, hi, c1);
    else if (!sZ && !nZ)
      main = below !== 2 && below !== 3 ? box(lo, hi - t, c0, hi, hi, c1) : box(c0, hi - t, lo, c1, hi, hi);
    else if (eX) {
      corners = false;
      main = box(c0, hi - t, c0, hi, hi, c1);
    } else if (wX) {
      corners = false;
      main = box(lo, hi - t, c0, c1, hi, c1);
    } else main = box(c0, hi - t, lo, c1, hi, hi);
  } else if (m === 1) {
    if (up && !wX && !eX) below = metaAt(x, y + 1, z);
    if (sZ && nZ) main = box(c0, lo, lo, c1, t, hi);
    else if (wX && eX) main = box(lo, lo, c0, hi, t, c1);
    else if (!sZ && !nZ) main = below !== 2 && below !== 3 ? box(lo, lo, c0, hi, t, c1) : box(c0, lo, lo, c1, t, hi);
    else if (eX) {
      corners = false;
      main = box(c0, lo, c0, hi, t, c1);
    } else if (wX) {
      corners = false;
      main = box(lo, lo, c0, c1, t, c1);
    } else main = box(c0, lo, lo, c1, t, hi);
  } else if (m === 2 || m === 3) {
    const zz0 = m === 2 ? hi - t : lo;
    const zz1 = m === 2 ? hi : t;
    if (wX && eX) main = box(lo, c0, zz0, hi, c1, zz1);
    else if (down && up) main = box(c0, lo, zz0, c1, hi, zz1);
    else if (wX && (down || up)) {
      corners = false;
      main = box(lo, c0, zz0, c1, c1, zz1);
    } else if (eX && (down || up)) {
      corners = false;
      main = box(c0, c0, zz0, hi, c1, zz1);
    } else if (!wX && !eX) main = box(c0, lo, zz0, c1, hi, zz1);
    else main = box(lo, c0, zz0, hi, c1, zz1);
  } else if (m === 4 || m === 5) {
    const xx0 = m === 4 ? hi - t : lo;
    const xx1 = m === 4 ? hi : t;
    if (nZ && sZ) main = box(xx0, c0, lo, xx1, c1, hi);
    else if (down && up) main = box(xx0, lo, c0, xx1, hi, c1);
    else if (nZ && (down || up)) {
      corners = false;
      main = box(xx0, c0, lo, xx1, c1, c1);
    } else if (sZ && (down || up)) {
      corners = false;
      main = box(xx0, c0, c0, xx1, c1, hi);
    } else if (!nZ && !sZ) main = box(xx0, lo, c0, xx1, hi, c1);
    else main = box(xx0, c0, lo, xx1, c1, hi);
  }
  if (main) out.push(main);

  if (corners) {
    // Joints where a strip turns onto an adjacent face.
    let k = 0;
    if (m === 0 || m === 1) {
      const vy = m === 0 ? y - 1 : y + 1;
      const vOk = m === 0 ? down : up;
      const yLo = m === 0 ? lo : t;
      const yHi = m === 0 ? hi - t : hi;
      if (vOk && !wX && !eX) k = metaAt(x, vy, z);
      const pick = (kk: number) => {
        if (kk === 2 && !sZ) out.push(box(c0, yLo, hi - t, c1, yHi, hi));
        else if (kk === 3 && !nZ) out.push(box(c0, yLo, lo, c1, yHi, t));
        else return false;
        return true;
      };
      if ((nZ || sZ) && (!sZ || !nZ) && (!wX || !eX)) {
        if (vOk) pick(metaAt(x, vy, z));
      } else if (!pick(k) && vOk) {
        const kk = metaAt(x, vy, z);
        if (kk === 4 && !eX) out.push(box(hi - t, yLo, c0, hi, yHi, c1));
        else if (kk === 5 && !wX) out.push(box(lo, yLo, c0, t, yHi, c1));
      }
    } else if (m === 2 || m === 3) {
      const nz = m === 2 ? z - 1 : z + 1;
      const has = m === 2 ? nZ : sZ;
      if ((wX || eX) && has) {
        const kk = metaAt(x, y, nz);
        if (kk === 5) out.push(box(lo, c0, lo, t, c1, hi));
        else if (kk === 4) out.push(box(hi - t, c0, lo, hi, c1, hi));
      }
    } else if (m === 4 || m === 5) {
      const nx = m === 4 ? x - 1 : x + 1;
      const has = m === 4 ? wX : eX;
      if ((nZ || sZ) && has) {
        const kk = metaAt(nx, y, z);
        if (kk === 2) out.push(box(lo, c0, hi - t, hi, c1, hi));
        else if (kk === 3) out.push(box(lo, c0, lo, hi, c1, t));
      }
    }
  } else {
    // Stub towards the neighbouring lamp where the strip ends in an L-turn.
    const is = (ax: number, ay: number, az: number) => v.id(ax, ay, az) === self;
    let cap: Bounds | undefined;
    if (m === 0) {
      if (is(x, y, z + 1)) cap = box(c0, hi - t, c1, c1, hi, hi);
      else if (is(x, y, z - 1)) cap = box(c0, hi - t, lo, c1, hi, c1);
    } else if (m === 1) {
      if (is(x, y, z + 1)) cap = box(c0, lo, c1, c1, t, hi);
      else if (is(x, y, z - 1)) cap = box(c0, lo, lo, c1, t, c1);
    } else if (m === 2) {
      if (is(x, y + 1, z)) cap = box(c0, c1, hi - t, c1, hi, hi);
      else if (is(x, y - 1, z)) cap = box(c0, lo, hi - t, c1, c0, hi);
    } else if (m === 3) {
      if (is(x, y + 1, z)) cap = box(c0, c1, lo, c1, hi, t);
      else if (is(x, y - 1, z)) cap = box(c0, lo, lo, c1, c0, t);
    } else if (m === 4) {
      if (is(x, y + 1, z)) cap = box(hi - t, c1, c0, hi, hi, c1);
      else if (is(x, y - 1, z)) cap = box(hi - t, lo, c0, hi, c0, c1);
    } else if (m === 5) {
      if (is(x, y + 1, z)) cap = box(lo, c1, c0, t, hi, c1);
      else if (is(x, y - 1, z)) cap = box(lo, lo, c0, t, c0, c1);
    }
    if (cap) out.push(cap);
  }
  return out;
}
