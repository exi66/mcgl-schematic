// Stairs (client render type 10): up to three boxes — the base half, the step, and a second step part when the step
// turns a corner. meta & 3 — direction, meta & 4 — upside down, meta & 8 — a one-quarter post (inner corner).
// Which parts exist depends on the neighbouring stairs (the client's box methods of the stairs block class).
import { box, type Bounds } from './faces';
import type { Voxels } from './mesher';

/** Ids of the stairs blocks (every block of the stairs class; a neighbour counts as stairs only if it is one). */
export const STAIRS = new Set([53, 67, 108, 109, 162, 163, 164, 165, 168, 207, 218, 222, 249, 255]);

export function stairBoxes(v: Voxels, x: number, y: number, z: number, meta: number): Bounds[] {
  const stairAt = (dx: number, dy: number, dz: number) => STAIRS.has(v.id(x + dx, y + dy, z + dz));
  const metaAt = (dx: number, dy: number, dz: number) => v.meta(x + dx, y + dy, z + dz);
  /** The neighbour is stairs with exactly this block's meta. */
  const same = (dx: number, dy: number, dz: number) => stairAt(dx, dy, dz) && metaAt(dx, dy, dz) === meta;
  /** The neighbour is stairs turned the same way up (flip bit equal). */
  const sameFlip = (dx: number, dy: number, dz: number) =>
    stairAt(dx, dy, dz) && (metaAt(dx, dy, dz) & 4) === (meta & 4);

  const dir = meta & 3;
  const post = (meta & 8) !== 0;
  const flip = (meta & 4) !== 0;

  // Base half.
  let base: Bounds;
  if (post) {
    base =
      dir === 1 || dir === 3 ? box(0, 0, 0, 1, 1, 0.5) : dir === 2 ? box(0, 0, 0, 0.5, 1, 1) : box(0.5, 0, 0, 1, 1, 1);
  } else {
    base = flip ? box(0, 0.5, 0, 1, 1, 1) : box(0, 0, 0, 1, 0.5, 1);
  }
  const out = [base];

  // Step.
  let y0 = flip ? 0 : 0.5;
  let y1 = flip ? 0.5 : 1;
  let x0 = 0;
  let x1 = 1;
  let z0 = 0;
  let z1 = 0.5;
  let more = true; // the step may have a second part
  if (!post) {
    if (dir === 0) {
      x0 = 0.5;
      z1 = 1;
      if (sameFlip(1, 0, 0)) {
        const nd = metaAt(1, 0, 0) & 3;
        if (nd === 3 && !same(0, 0, 1)) {
          z1 = 0.5;
          more = false;
        } else if (nd === 2 && !same(0, 0, -1)) {
          z0 = 0.5;
          more = false;
        }
      }
    } else if (dir === 1) {
      x1 = 0.5;
      z1 = 1;
      if (sameFlip(-1, 0, 0)) {
        const nd = metaAt(-1, 0, 0) & 3;
        if (nd === 3 && !same(0, 0, 1)) {
          z1 = 0.5;
          more = false;
        } else if (nd === 2 && !same(0, 0, -1)) {
          z0 = 0.5;
          more = false;
        }
      }
    } else if (dir === 2) {
      z0 = 0.5;
      z1 = 1;
      if (sameFlip(0, 0, 1)) {
        const nd = metaAt(0, 0, 1) & 3;
        if (nd === 1 && !same(1, 0, 0)) {
          x1 = 0.5;
          more = false;
        } else if (nd === 0 && !same(-1, 0, 0)) {
          x0 = 0.5;
          more = false;
        }
      }
    } else if (sameFlip(0, 0, -1)) {
      const nd = metaAt(0, 0, -1) & 3;
      if (nd === 1 && !same(1, 0, 0)) {
        x1 = 0.5;
        more = false;
      } else if (nd === 0 && !same(-1, 0, 0)) {
        x0 = 0.5;
        more = false;
      }
    }
  } else {
    more = false;
    y0 = 0;
    y1 = 1;
    x0 = 0;
    x1 = 0.5;
    z0 = 0;
    z1 = 0.5;
    if (dir === 2 || dir === 3) {
      x0 += 0.5;
      x1 += 0.5;
    }
    z0 += 0.5;
    z1 += 0.5;
  }
  out.push(box(x0, y0, z0, x1, y1, z1));
  if (!more) return out;

  // Second step part (the corner piece), for a plain stair only.
  y0 = flip ? 0 : 0.5;
  y1 = flip ? 0.5 : 1;
  x0 = 0;
  x1 = 0.5;
  z0 = 0.5;
  z1 = 1;
  let found = false;
  /** Stairs above (not flipped) or below (flipped) that is a post: its direction picks the corner. */
  const post1 = (dy: number) => stairAt(0, dy, 0) && (metaAt(0, dy, 0) & 8) !== 0;
  const vert = flip ? -1 : 1;
  if (dir === 0) {
    if (post1(vert)) {
      const nd = metaAt(0, vert, 0) & 3;
      if (nd === 3) [z0, z1, found] = [0, 0.5, true];
      else if (nd === 0) [z0, z1, found] = [0.5, 1, true];
    }
    if (!found && sameFlip(-1, 0, 0) && (metaAt(-1, 0, 0) & 8) === 0) {
      const nd = metaAt(-1, 0, 0) & 3;
      if (nd === 3 && !same(0, 0, -1)) [z0, z1, found] = [0, 0.5, true];
      else if (nd === 2 && !same(0, 0, 1)) [z0, z1, found] = [0.5, 1, true];
    }
  } else if (dir === 1) {
    if (post1(vert)) {
      x0 = 0.5;
      x1 = 1;
      const nd = metaAt(0, vert, 0) & 3;
      if (nd === 1) [z0, z1, found] = [0, 0.5, true];
      else if (nd === 2) [z0, z1, found] = [0.5, 1, true];
    }
    if (!found && sameFlip(1, 0, 0) && (metaAt(1, 0, 0) & 8) === 0) {
      x0 = 0.5;
      x1 = 1;
      const nd = metaAt(1, 0, 0) & 3;
      if (nd === 3 && !same(0, 0, -1)) [z0, z1, found] = [0, 0.5, true];
      else if (nd === 2 && !same(0, 0, 1)) [z0, z1, found] = [0.5, 1, true];
    }
  } else if (dir === 2) {
    if (post1(vert)) {
      const nd = metaAt(0, vert, 0) & 3;
      if (nd === 2) [z0, z1, found] = [0, 0.5, true];
      else if (nd === 0) [x0, x1, z0, z1, found] = [0.5, 1, 0, 0.5, true];
    }
    if (!found && sameFlip(0, 0, -1) && (metaAt(0, 0, -1) & 8) === 0) {
      z0 = 0;
      z1 = 0.5;
      const nd = metaAt(0, 0, -1) & 3;
      if (nd === 1 && !same(-1, 0, 0)) found = true;
      else if (nd === 0 && !same(1, 0, 0)) [x0, x1, found] = [0.5, 1, true];
    }
  } else {
    if (post1(vert)) {
      const nd = metaAt(0, vert, 0) & 3;
      if (nd === 1) found = true;
      else if (nd === 3) [x0, x1, found] = [0.5, 1, true];
    }
    if (!found && sameFlip(0, 0, 1) && (metaAt(0, 0, 1) & 8) === 0) {
      const nd = metaAt(0, 0, 1) & 3;
      if (nd === 1 && !same(-1, 0, 0)) found = true;
      else if (nd === 0 && !same(1, 0, 0)) [x0, x1, found] = [0.5, 1, true];
    }
  }
  if (found) out.push(box(x0, y0, z0, x1, y1, z1));
  return out;
}
