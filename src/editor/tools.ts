import type { EditorController, Tool } from './controller';

// What each editor tool does with the mouse, in one place: what the cursor looks like, what is under it while it
// hovers, whether a drag makes the selection, and what a click does. The viewport asks the tool, it does not branch.

type Cell = { x: number; y: number; z: number };

/** What the viewport lets a tool ask of the scene. */
export interface ToolPicker {
  /** The cell a block would be put in (next to the face under the cursor). */
  pickPlace(x: number, y: number): Cell | null;
  /** The block under the cursor. */
  pick(x: number, y: number): Cell | null;
}

export interface ToolSpec {
  cursor: 'default' | 'crosshair' | 'cell';
  /** What the hover marks: the cell a block would go to, or the block under the cursor. */
  hover: 'place' | 'block';
  /** A drag makes the selection. */
  selects: boolean;
  /** Grabbing the selected region drags it (the move tool). */
  grabs?: boolean;
  /** A click (no drag) with the tool; nothing for a tool that has no click. */
  click?(ed: EditorController, picker: ToolPicker, x: number, y: number): void;
}

export const TOOLS: Record<Tool, ToolSpec> = {
  move: { cursor: 'default', hover: 'block', selects: false, grabs: true },
  select: { cursor: 'crosshair', hover: 'block', selects: true },
  place: {
    cursor: 'cell',
    hover: 'place',
    selects: false,
    click(ed, p, x, y) {
      const cell = p.pickPlace(x, y);
      if (cell) ed.place(cell.x, cell.y, cell.z);
    },
  },
  erase: {
    cursor: 'cell',
    hover: 'block',
    selects: false,
    click(ed, p, x, y) {
      const hit = p.pick(x, y);
      if (hit) ed.erase(hit.x, hit.y, hit.z);
    },
  },
  pipette: {
    cursor: 'cell',
    hover: 'block',
    selects: false,
    click(ed, p, x, y) {
      const hit = p.pick(x, y);
      if (hit) ed.pipette(hit.x, hit.y, hit.z);
    },
  },
};
