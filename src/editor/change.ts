// One changed cell of a schematic, the unit of an edit: what the history applies and undoes.
import type { Schematic } from '../schematic/schematic';
import type { NbtCompound } from '../schematic/nbt';
import { tileEntityAt } from '../schematic/tile-entities';

/** One cell changed: the block index and both states (to apply and to undo). */
export interface Change {
  i: number;
  id: number;
  meta: number;
  oldId: number;
  oldMeta: number;
  /** The tile entity records after and before, when the cell has any. */
  record?: NbtCompound;
  oldRecord?: NbtCompound;
}

/**
 * The change that sets a cell, or null when it already holds that. With `keep` the same block keeps its record when none
 * is given (placing and filling); otherwise the cell ends with exactly `record` (pasting, moving, turning).
 */
export function setCell(
  s: Schematic,
  i: number,
  id: number,
  meta: number,
  record?: NbtCompound,
  keep = false,
): Change | null {
  const oldId = s.blocks[i];
  const oldMeta = s.data[i];
  const oldRecord = tileEntityAt(s, i);
  if (oldId === id && oldMeta === meta && (record === oldRecord || (keep && !record))) return null;
  const change: Change = { i, id, meta, oldId, oldMeta };
  if (record) change.record = record;
  if (oldRecord) change.oldRecord = oldRecord;
  return change;
}
