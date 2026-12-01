// A box of cells (both corners inclusive) and what is done with it. Used by the editor, the viewer and the plugins.
import type { Schematic } from './schematic';

export interface Box {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

type Size = Pick<Schematic, 'width' | 'height' | 'length'>;

/** A box from two corner cells in any order. */
export function boxOf(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): Box {
  return {
    x0: Math.min(a.x, b.x),
    y0: Math.min(a.y, b.y),
    z0: Math.min(a.z, b.z),
    x1: Math.max(a.x, b.x),
    y1: Math.max(a.y, b.y),
    z1: Math.max(a.z, b.z),
  };
}

/** Every cell of a schematic. */
export const wholeBox = (s: Size): Box => ({
  x0: 0,
  y0: 0,
  z0: 0,
  x1: s.width - 1,
  y1: s.height - 1,
  z1: s.length - 1,
});

/** The box cut to the schematic; null when nothing of it is inside. */
export function clampBox(s: Size, b: Box): Box | null {
  const c = {
    x0: Math.max(0, b.x0),
    y0: Math.max(0, b.y0),
    z0: Math.max(0, b.z0),
    x1: Math.min(s.width - 1, b.x1),
    y1: Math.min(s.height - 1, b.y1),
    z1: Math.min(s.length - 1, b.z1),
  };
  return c.x0 > c.x1 || c.y0 > c.y1 || c.z0 > c.z1 ? null : c;
}

/** The size of a box in cells. */
export const boxSize = (b: Box) => ({ w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1, l: b.z1 - b.z0 + 1 });

/** Whether a cell is in the box. */
export const boxHas = (b: Box, x: number, y: number, z: number): boolean =>
  x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && z >= b.z0 && z <= b.z1;
