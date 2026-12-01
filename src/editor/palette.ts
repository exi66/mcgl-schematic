// The blocks the editor can put: every item of the game's list whose block the viewer draws.
import { BLOCKS } from '../blocks/pool';
import { itemList } from '../blocks/iteminfo';

export interface PaletteEntry {
  id: number;
  meta: number;
  name: string;
}

let cache: PaletteEntry[] | undefined;

export function paletteEntries(): PaletteEntry[] {
  cache ??= itemList()
    .filter(([id]) => id !== 0 && BLOCKS.has(id))
    .map(([id, meta, name]) => ({ id, meta, name }))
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
