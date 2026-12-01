// The state and the actions of the editor: the tool, the block in hand, the selection, the clipboard, the paste that
// follows the cursor, the history. No UI here: the viewport, the panel and the hotkeys call it, and subscribe to it
// (useSyncExternalStore) to redraw. Every change of the schematic goes through the history as one step.
import { boxOf, clampBox, wholeBox, type Box } from '../schematic/box';
import { blockIndex, type Schematic } from '../schematic/schematic';
import {
  copyBox,
  fillChanges,
  mirrorClip,
  pasteChanges,
  placeChanges,
  transformRegionChanges,
  turnClip,
  type Change,
  type Clip,
} from './clip';
import { EditHistory } from './history';

/**
 * `move`: drag the selected region to move it (grab anywhere else and the mouse works as in the viewer: turn, move the
 * camera, a click shows the block); the others change the schematic.
 */
export type Tool = 'move' | 'select' | 'place' | 'erase' | 'pipette';

export interface Brush {
  id: number;
  meta: number;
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
    return !!s && this.commit(placeChanges(s, x, y, z, this.brush.id, this.brush.meta));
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
    if (s.blocks[i] !== 0) this.brush = { id: s.blocks[i], meta: s.data[i] };
    this.tool = 'place';
    this.notify();
  }

  /** Puts every block of `src` (a schematic of the same size) on the schematic as one step of the history. */
  putBlocks(src: Pick<Schematic, 'blocks' | 'data'>): boolean {
    const s = this.schematic;
    if (!s || src.blocks.length !== s.blocks.length) return false;
    const changes: Change[] = [];
    for (let i = 0; i < src.blocks.length; i++) {
      if (src.blocks[i] === s.blocks[i] && src.data[i] === s.data[i]) continue;
      changes.push({ i, id: src.blocks[i], meta: src.data[i], oldId: s.blocks[i], oldMeta: s.data[i] });
    }
    return this.commit(changes);
  }

  // ── Selection ───────────────────────────────────────────────────────────────

  setSelection(box: Box | null): void {
    const s = this.schematic;
    this.selection = box && s ? clampBox(s, box) : null;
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
    return !!s && !!this.selection && this.commit(fillChanges(s, this.selection, this.brush.id, this.brush.meta));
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

  /** `quarter` quarter turns clockwise seen from above. */
  turnSelection(quarter: number): boolean {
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
    const clip = s && b ? copyBox(s, b) : null;
    if (!s || !b || !clip || (dx === 0 && dy === 0 && dz === 0)) return false;
    const final = new Map<number, { id: number; meta: number }>();
    for (let y = b.y0; y <= b.y1; y++)
      for (let z = b.z0; z <= b.z1; z++)
        for (let x = b.x0; x <= b.x1; x++) final.set(blockIndex(s, x, y, z), { id: 0, meta: 0 });
    for (let y = 0; y < clip.height; y++)
      for (let z = 0; z < clip.length; z++)
        for (let x = 0; x < clip.width; x++) {
          const px = b.x0 + dx + x;
          const py = b.y0 + dy + y;
          const pz = b.z0 + dz + z;
          if (px < 0 || py < 0 || pz < 0 || px >= s.width || py >= s.height || pz >= s.length) continue;
          const k = (y * clip.length + z) * clip.width + x;
          if (this.skipAir && clip.blocks[k] === 0) continue;
          final.set(blockIndex(s, px, py, pz), { id: clip.blocks[k], meta: clip.data[k] });
        }
    const changes: Change[] = [];
    for (const [i, v] of final) {
      if (s.blocks[i] !== v.id || s.data[i] !== v.meta)
        changes.push({ i, id: v.id, meta: v.meta, oldId: s.blocks[i], oldMeta: s.data[i] });
    }
    this.selection = { x0: b.x0 + dx, y0: b.y0 + dy, z0: b.z0 + dz, x1: b.x1 + dx, y1: b.y1 + dy, z1: b.z1 + dz };
    if (!this.commit(changes)) this.notify();
    return true;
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
