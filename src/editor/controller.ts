// The state and the actions of the editor: the tool, the block in hand, the selection, the clipboard, the paste that
// follows the cursor, the history. No UI here: the viewport, the panel and the hotkeys call it, and subscribe to it
// (useSyncExternalStore) to redraw. Every change of the schematic goes through the history as one step.
import { boxOf, clampBox, wholeBox, type Box } from '../schematic/box';
import { blockIndex, type Schematic } from '../schematic/schematic';
import type { NbtCompound } from '../schematic/nbt';
import { tileEntityAt } from '../schematic/tile-entities';
import {
  copyBox,
  fillChanges,
  mirrorClip,
  moveChanges,
  pasteChanges,
  placeChanges,
  transformRegionChanges,
  turnClip,
  type Clip,
} from './clip';
import { setCell, type Change } from './change';
import { EditHistory } from './history';
import { nextOrientation, orientationRecord, turnBlockChanges } from './orient';

/**
 * `move`: drag the selected region to move it (grab anywhere else and the mouse works as in the viewer: turn, move the
 * camera, a click shows the block); the others change the schematic.
 */
export type Tool = 'move' | 'select' | 'place' | 'erase' | 'pipette';

type Cell = { x: number; y: number; z: number };

export interface Brush {
  id: number;
  meta: number;
  /** For the blocks whose direction is in the tile entity: what says it. */
  record?: NbtCompound;
}

export class EditorController {
  schematic: Schematic | null = null;
  readonly history = new EditHistory();
  tool: Tool = 'move';
  brush: Brush = { id: 1, meta: 0 };
  selection: Box | null = null;
  clipboard: Clip | null = null;
  /** The clip that follows the cursor (turned and mirrored as the user asks); null — not pasting. */
  paste: Clip | null = null;
  /** The block whose card is open (the turn keys turn it); a new selection takes its place. */
  focus: Cell | null = null;
  /** A paste leaves what is there where the clip has air. */
  skipAir = true;
  private onEdit: (box: Box) => void = () => {};

  /** `fn` is called with the box of every change of the blocks (an edit, an undo, a redo). */
  setOnEdit(fn: (box: Box) => void): void {
    this.onEdit = fn;
  }

  private listeners = new Set<() => void>();
  private version = 0;

  // ── For React (useSyncExternalStore) ────────────────────────────────────────

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = (): number => this.version;

  private notify(): void {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  // ── Which schematic is edited ───────────────────────────────────────────────

  /** A new schematic is opened (or none): the history, the selection and the paste belong to the old one. */
  attach(s: Schematic | null): void {
    if (s === this.schematic) return;
    this.schematic = s;
    this.history.clear();
    this.selection = null;
    this.focus = null;
    this.paste = null;
    this.notify();
  }

  private commit(changes: readonly Change[]): boolean {
    const s = this.schematic;
    if (!s) return false;
    const box = this.history.commit(s, changes);
    if (box) this.onEdit(box);
    this.notify();
    return box !== null;
  }

  // ── Tool and block in hand ──────────────────────────────────────────────────

  setTool(tool: Tool): void {
    if (tool === this.tool) return;
    this.tool = tool;
    this.notify();
  }

  setBrush(brush: Brush): void {
    this.brush = brush;
    this.notify();
  }

  setSkipAir(v: boolean): void {
    this.skipAir = v;
    this.notify();
  }

  // ── One block ───────────────────────────────────────────────────────────────

  place(x: number, y: number, z: number): boolean {
    const s = this.schematic;
    return !!s && this.commit(placeChanges(s, x, y, z, this.brush.id, this.brush.meta, this.brush.record));
  }

  erase(x: number, y: number, z: number): boolean {
    const s = this.schematic;
    return !!s && this.commit(placeChanges(s, x, y, z, 0, 0));
  }

  /** The block at a cell goes into the hand; the tool becomes the block. */
  pipette(x: number, y: number, z: number): void {
    const s = this.schematic;
    if (!s || x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return;
    const i = blockIndex(s, x, y, z);
    if (s.blocks[i] !== 0) {
      // The way it faces comes with it; what it holds does not.
      const record = orientationRecord(s.blocks[i], s.data[i], tileEntityAt(s, i));
      this.brush = { id: s.blocks[i], meta: s.data[i], record };
    }
    this.tool = 'place';
    this.notify();
  }

  /** Puts every block of `src` (a schematic of the same size) on the schematic as one step of the history. */
  putBlocks(src: Pick<Schematic, 'blocks' | 'data'>): boolean {
    const s = this.schematic;
    if (!s || src.blocks.length !== s.blocks.length) return false;
    const changes: Change[] = [];
    for (let i = 0; i < src.blocks.length; i++) {
      const c = setCell(s, i, src.blocks[i], src.data[i], undefined, true);
      if (c) changes.push(c);
    }
    return this.commit(changes);
  }

  // ── Selection ───────────────────────────────────────────────────────────────

  setSelection(box: Box | null): void {
    const s = this.schematic;
    this.selection = box && s ? clampBox(s, box) : null;
    this.focus = null;
    this.notify();
  }

  selectCell(x: number, y: number, z: number): void {
    this.setSelection(boxOf({ x, y, z }, { x, y, z }));
  }

  selectAll(): void {
    if (this.schematic) this.setSelection(wholeBox(this.schematic));
  }

  // ── The selected region ─────────────────────────────────────────────────────

  fillSelection(): boolean {
    const s = this.schematic;
    return (
      !!s &&
      !!this.selection &&
      this.commit(fillChanges(s, this.selection, this.brush.id, this.brush.meta, this.brush.record))
    );
  }

  clearSelection(): boolean {
    const s = this.schematic;
    return !!s && !!this.selection && this.commit(fillChanges(s, this.selection, 0, 0));
  }

  copy(): boolean {
    const s = this.schematic;
    const clip = s && this.selection ? copyBox(s, this.selection) : null;
    if (!clip) return false;
    this.clipboard = clip;
    this.notify();
    return true;
  }

  cut(): boolean {
    return this.copy() && this.clearSelection();
  }

  private transformSelection(fn: (clip: Clip) => Clip): boolean {
    const s = this.schematic;
    const r = s && this.selection ? transformRegionChanges(s, this.selection, fn) : null;
    if (!r) return false;
    this.selection = r.box;
    if (!this.commit(r.changes)) this.notify();
    return true;
  }

  /**
   * `quarter` quarter turns clockwise seen from above. A selection of one block turns that block as `turnBlock` does,
   * through the ways it can face.
   */
  turnSelection(quarter: number): boolean {
    const b = this.selection;
    if (b && b.x0 === b.x1 && b.y0 === b.y1 && b.z0 === b.z1) return this.turnBlock(b.x0, b.y0, b.z0, quarter);
    return this.transformSelection((c) => turnClip(c, quarter));
  }

  mirrorSelection(axis: 'x' | 'z'): boolean {
    return this.transformSelection((c) => mirrorClip(c, axis));
  }

  /**
   * Moves the content of the selection by (dx, dy, dz) cells, the selection with it: the cells it leaves become air, the
   * cells it comes to take its blocks (its air leaves what is there when `skipAir`). One step of the history.
   */
  moveSelection(dx: number, dy: number, dz: number): boolean {
    const s = this.schematic;
    const b = s && this.selection ? clampBox(s, this.selection) : null;
    if (!s || !b || (dx === 0 && dy === 0 && dz === 0)) return false;
    const changes = moveChanges(s, b, dx, dy, dz, this.skipAir);
    this.selection = { x0: b.x0 + dx, y0: b.y0 + dy, z0: b.z0 + dz, x1: b.x1 + dx, y1: b.y1 + dy, z1: b.z1 + dz };
    if (!this.commit(changes)) this.notify();
    return true;
  }

  // ── Turning one block ───────────────────────────────────────────────────────

  setFocus(cell: Cell | null): void {
    if (cell === this.focus) return;
    this.focus = cell;
    this.notify();
  }

  canTurnBlock(x: number, y: number, z: number): boolean {
    const s = this.schematic;
    return !!s && turnBlockChanges(s, x, y, z, 1).length > 0;
  }

  /** The block at a cell takes its next way of facing (`step` 1 clockwise, −1 back). */
  turnBlock(x: number, y: number, z: number, step: number): boolean {
    const s = this.schematic;
    return !!s && this.commit(turnBlockChanges(s, x, y, z, step));
  }

  canTurnBrush(): boolean {
    return nextOrientation(this.brush, 1) !== null;
  }

  turnBrush(step: number): boolean {
    const next = nextOrientation(this.brush, step);
    if (!next) return false;
    this.brush = { id: this.brush.id, ...next };
    this.notify();
    return true;
  }

  private ghost: { brush: Brush; clip: Clip } | null = null;

  /** The block in hand as a clip of one cell (for the ghost under the cursor); the same object until it changes. */
  brushClip(): Clip {
    if (this.ghost?.brush !== this.brush) {
      const { id, meta, record } = this.brush;
      const clip: Clip = { width: 1, height: 1, length: 1, blocks: new Uint8Array([id]), data: new Uint8Array([meta]) };
      if (record) clip.records = new Map([[0, record]]);
      this.ghost = { brush: this.brush, clip };
    }
    return this.ghost.clip;
  }

  /** The turn keys: the paste, else the block in hand (its tool), else the block of the card, else the selection. */
  turn(step: number): void {
    if (this.paste) this.turnPaste(step);
    else if (this.tool === 'place') this.turnBrush(step);
    else if (this.focus) this.turnBlock(this.focus.x, this.focus.y, this.focus.z, step);
    else this.turnSelection(step);
  }

  // ── Paste ───────────────────────────────────────────────────────────────────

  /** The clipboard starts following the cursor. */
  startPaste(): boolean {
    if (!this.clipboard) return false;
    this.paste = this.clipboard;
    this.notify();
    return true;
  }

  cancelPaste(): boolean {
    if (!this.paste) return false;
    this.paste = null;
    this.notify();
    return true;
  }

  turnPaste(quarter: number): void {
    if (!this.paste) return;
    this.paste = turnClip(this.paste, quarter);
    this.notify();
  }

  mirrorPaste(axis: 'x' | 'z'): void {
    if (!this.paste) return;
    this.paste = mirrorClip(this.paste, axis);
    this.notify();
  }

  /** Puts the paste with its corner at the cell; the pasted region becomes the selection. */
  commitPaste(x: number, y: number, z: number): boolean {
    const s = this.schematic;
    const clip = this.paste;
    if (!s || !clip) return false;
    const done = this.commit(pasteChanges(s, clip, x, y, z, this.skipAir));
    this.selection = clampBox(s, {
      x0: x,
      y0: y,
      z0: z,
      x1: x + clip.width - 1,
      y1: y + clip.height - 1,
      z1: z + clip.length - 1,
    });
    this.paste = null;
    this.notify();
    return done;
  }

  // ── History ─────────────────────────────────────────────────────────────────

  undo(): boolean {
    const s = this.schematic;
    const box = s && this.history.undo(s);
    if (box) this.onEdit(box);
    this.notify();
    return !!box;
  }

  redo(): boolean {
    const s = this.schematic;
    const box = s && this.history.redo(s);
    if (box) this.onEdit(box);
    this.notify();
    return !!box;
  }
}
