// Undo and redo: every edit is a list of changed cells that is applied, and later reverted or applied again, as one
// step. Steps are kept as typed arrays (9 bytes a cell) and the oldest are dropped when they take too much.
import type { Schematic } from '../schematic/schematic';
import type { Box } from '../schematic/box';
import { changesBox } from './clip';
import { type Change } from './change';
import type { NbtCompound } from '../schematic/nbt';
import { setTileEntity } from '../schematic/tile-entities';

interface Step {
  index: Int32Array;
  id: Uint8Array;
  meta: Uint8Array;
  oldId: Uint8Array;
  oldMeta: Uint8Array;
  /** [after, before] of the cells (by position in the step) that have tile entity records. */
  records?: Map<number, [NbtCompound | undefined, NbtCompound | undefined]>;
}

function toStep(changes: readonly Change[]): Step {
  const n = changes.length;
  const s: Step = {
    index: new Int32Array(n),
    id: new Uint8Array(n),
    meta: new Uint8Array(n),
    oldId: new Uint8Array(n),
    oldMeta: new Uint8Array(n),
  };
  changes.forEach((c, k) => {
    s.index[k] = c.i;
    s.id[k] = c.id;
    s.meta[k] = c.meta;
    s.oldId[k] = c.oldId;
    s.oldMeta[k] = c.oldMeta;
    if (c.record || c.oldRecord) (s.records ??= new Map()).set(k, [c.record, c.oldRecord]);
  });
  return s;
}

function stepChanges(step: Step, reverse: boolean): Change[] {
  const out: Change[] = [];
  for (let k = 0; k < step.index.length; k++) {
    const change: Change = reverse
      ? { i: step.index[k], id: step.oldId[k], meta: step.oldMeta[k], oldId: step.id[k], oldMeta: step.meta[k] }
      : { i: step.index[k], id: step.id[k], meta: step.meta[k], oldId: step.oldId[k], oldMeta: step.oldMeta[k] };
    const records = step.records?.get(k);
    if (records) {
      const [after, before] = records;
      change.record = reverse ? before : after;
      change.oldRecord = reverse ? after : before;
    }
    out.push(change);
  }
  return out;
}

function write(s: Schematic, changes: readonly Change[]): void {
  for (const c of changes) {
    s.blocks[c.i] = c.id;
    s.data[c.i] = c.meta;
    if (c.record || c.oldRecord) setTileEntity(s, c.i, c.record);
  }
}

export class EditHistory {
  private undoSteps: Step[] = [];
  private redoSteps: Step[] = [];
  private cells = 0;

  constructor(
    private readonly maxCells = 20_000_000,
    private readonly maxSteps = 500,
  ) {}

  get canUndo(): boolean {
    return this.undoSteps.length > 0;
  }

  get canRedo(): boolean {
    return this.redoSteps.length > 0;
  }

  clear(): void {
    this.undoSteps = [];
    this.redoSteps = [];
    this.cells = 0;
  }

  /** Applies the changes as one step; returns the box they touch (null — nothing changed, no step is made). */
  commit(s: Schematic, changes: readonly Change[]): Box | null {
    if (changes.length === 0) return null;
    write(s, changes);
    this.undoSteps.push(toStep(changes));
    this.cells += changes.length;
    this.redoSteps = [];
    while (this.undoSteps.length > this.maxSteps || (this.cells > this.maxCells && this.undoSteps.length > 1)) {
      this.cells -= this.undoSteps.shift()!.index.length;
    }
    return changesBox(s, changes);
  }

  undo(s: Schematic): Box | null {
    const step = this.undoSteps.pop();
    if (!step) return null;
    const changes = stepChanges(step, true);
    write(s, changes);
    this.cells -= step.index.length;
    this.redoSteps.push(step);
    return changesBox(s, changes);
  }

  redo(s: Schematic): Box | null {
    const step = this.redoSteps.pop();
    if (!step) return null;
    const changes = stepChanges(step, false);
    write(s, changes);
    this.cells += step.index.length;
    this.undoSteps.push(step);
    return changesBox(s, changes);
  }
}
