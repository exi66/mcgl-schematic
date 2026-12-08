// The blocks the editor can put: every item of the game's list whose block the viewer draws.
import { BLOCKS, blockName } from '../blocks/pool';
import { itemList } from '../blocks/iteminfo';

export interface PaletteEntry {
  id: number;
  meta: number;
  name: string;
}

let cache: PaletteEntry[] | undefined;

export function paletteEntries(): PaletteEntry[] {
  cache ??= itemList()
    .filter(([id, meta]) => id !== 0 && BLOCKS.has(id) && !(id === 159 && meta > 14))
    // Barrels: the game's items 159:13…18 are not the metas of the placed blocks.
    .map(([id, meta, name]) => ({ id, meta, name: id === 159 && meta >= 13 ? blockName(id, meta) : name }))
    .sort((a, b) => a.id - b.id || a.meta - b.meta);
  return cache;
}

/** The entries whose name, id or "id:meta" contains the query (case does not matter). */
export function searchPalette(query: string): PaletteEntry[] {
  const q = query.trim().toLowerCase();
  const all = paletteEntries();
  if (!q) return all;
  return all.filter((e) => e.name.toLowerCase().includes(q) || `${e.id}:${e.meta}`.startsWith(q) || String(e.id) === q);
}
