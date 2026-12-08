// The rings of the terminals: how many items are in a terminal's slot. The game's exports do not keep them, so the
// user sets them; a schematic with tile entities gives the starting values.

import { blockIndex, type Schematic } from '../../../schematic/schematic';
import type { Cell } from './api';

export const TERMINAL_ID = 160;
export const SOURCE_ID = 159;
export const DEFAULT_RINGS = 1;
export const MAX_RINGS = 64;

export const cellKey = ({ x, y, z }: Cell): string => `${x},${y},${z}`;

const clamp = (n: number) => Math.max(0, Math.min(MAX_RINGS, Math.trunc(n)));

/** Rings stored in the schematic's terminal tile entities. */
export function tileRings(schematic: Schematic): Map<string, number> {
  const out = new Map<string, number>();
  for (const te of schematic.tileEntities) {
    const { id, x, y, z, Items } = te;
    if (id !== 'NuclearTerminal' || !Array.isArray(Items)) continue;
    if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') continue;
    const slot = (Items as unknown as { Slot?: unknown; Count?: unknown }[]).find((item) => item.Slot === 0);
    out.set(cellKey({ x, y, z }), clamp(typeof slot?.Count === 'number' ? slot.Count : 0));
  }
  return out;
}

/** What to send: the rings of the cells that are terminals, the user's values over the schematic's. */
export function terminalList(schematic: Schematic, own: ReadonlyMap<string, number>): (Cell & { rings: number })[] {
  const out: (Cell & { rings: number })[] = [];
  for (const [key, rings] of new Map([...tileRings(schematic), ...own])) {
    const [x, y, z] = key.split(',').map(Number);
    const inside = x >= 0 && y >= 0 && z >= 0 && x < schematic.width && y < schematic.height && z < schematic.length;
    if (!inside) continue;
    const i = blockIndex(schematic, x, y, z);
    if (schematic.blocks[i] === TERMINAL_ID && schematic.data[i] === 0) out.push({ x, y, z, rings });
  }
  return out;
}
