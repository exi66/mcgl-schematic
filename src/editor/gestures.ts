import type { Schematic } from '../schematic/schematic';
import { boxOf, type Box } from '../schematic/box';
import { copyBox, type Clip } from './clip';
import type { EditorController } from './controller';

// Mouse gestures of the viewport that last from the press to the release: dragging a box (the selection or a
// measurement) and dragging the selected region. A gesture is made on the press and told about each move (the viewport
// limits them to one a frame) and the release; it keeps its own state.

type Cell = { x: number; y: number; z: number };

/** What a gesture asks of the scene. */
export interface GestureViewer {
  pickCell(x: number, y: number): Cell | null;
  pickPlaneAt(x: number, y: number, planeY: number): { x: number; z: number } | null;
  rayHitsBox(x: number, y: number, box: Box): boolean;
  setMeasure(a: Cell | null, b?: Cell | null): void;
  setPasteGhost(clip: Clip | null, at?: Cell): void;
}

export interface Gesture {
  move(clientX: number, clientY: number): void;
  /** The button is released; `moved` is whether the pointer went further than a click. */
  up(moved: boolean): void;
}

/**
 * Dragging a box from the cell `a` (null: the press was on nothing). `onBox` is told about every box on the way,
 * `finish` gets the last one (both corners, or null when nothing was pointed at).
 */
export function boxGesture(
  v: GestureViewer,
  a: Cell | null,
  h: { onBox?(a: Cell, b: Cell): void; finish(box: Box | null): void },
): Gesture {
  let b = a;
  if (a) {
    h.onBox?.(a, a);
    v.setMeasure(a, a);
  }
  return {
    move(x, y) {
      const hit = a && v.pickCell(x, y);
      if (!a || !hit) return;
      b = hit;
      h.onBox?.(a, hit);
      v.setMeasure(a, hit);
    },
    up() {
      h.finish(a ? boxOf(a, b ?? a) : null);
    },
  };
}

/**
 * Dragging the selected region over the horizontal plane through its middle: a ghost follows the cursor, the release
 * moves the region. Null when the press is not on the region (anywhere else the mouse is the viewer's).
 */
export function grabGesture(
  v: GestureViewer,
  ed: EditorController,
  schematic: Schematic,
  x: number,
  y: number,
): Gesture | null {
  const box = ed.selection;
  if (!box || !v.rayHitsBox(x, y, box)) return null;
  const planeY = (box.y0 + box.y1 + 1) / 2;
  const p = v.pickPlaneAt(x, y, planeY);
  const clip = copyBox(schematic, box);
  if (!p || !clip) return null;
  let dx = 0;
  let dz = 0;
  return {
    move(cx, cy) {
      const q = v.pickPlaneAt(cx, cy, planeY);
      if (!q) return;
      // The region stays inside the schematic.
      dx = Math.max(-box.x0, Math.min(schematic.width - 1 - box.x1, Math.floor(q.x) - Math.floor(p.x)));
      dz = Math.max(-box.z0, Math.min(schematic.length - 1 - box.z1, Math.floor(q.z) - Math.floor(p.z)));
      v.setPasteGhost(clip, { x: box.x0 + dx, y: box.y0, z: box.z0 + dz });
    },
    up() {
      v.setPasteGhost(null);
      if (dx !== 0 || dz !== 0) ed.moveSelection(dx, 0, dz);
    },
  };
}
