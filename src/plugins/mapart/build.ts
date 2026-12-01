import type { Schematic } from '../../schematic/schematic';
import { EMPTY_CELL, type ConvertResult } from './convert';
import type { PaletteBlock } from './palette';

// The schematic of a converted picture: a flat layer of one block per pixel, x = 0…width-1, z = 0…height-1.
// A transparent pixel stays air.

export interface BuiltMap {
  schematic: Schematic;
  /** How many blocks of each kind the schematic has, "id:meta" → count. */
  counts: Map<string, number>;
}

/** `blockOf(color)`: the block that shows the palette colour (an index into the colours of the set). */
export function buildSchematic(r: ConvertResult, blockOf: (color: number) => PaletteBlock): BuiltMap {
  const { width, height } = r;
  const blocks = new Uint8Array(width * height);
  const data = new Uint8Array(blocks.length);
  const counts = new Map<string, number>();
  for (let i = 0; i < blocks.length; i++) {
    if (r.cells[i] === EMPTY_CELL) continue; // transparent: air
    const b = blockOf(r.entries[r.cells[i]].color);
    blocks[i] = b.id;
    data[i] = b.meta;
    const key = `${b.id}:${b.meta}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return { schematic: { width, height: 1, length: height, blocks, data, tileEntities: [], warnings: [] }, counts };
}
