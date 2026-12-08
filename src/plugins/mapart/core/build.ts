import type { Schematic } from '../../../schematic/schematic';
import { SchematicBuilder } from '../../sdk';
import { EMPTY_CELL, type ConvertResult } from './convert';
import type { PaletteBlock } from './color/palette';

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
  const b = new SchematicBuilder(width, 1, height);
  for (let i = 0; i < r.cells.length; i++) {
    if (r.cells[i] === EMPTY_CELL) continue; // transparent: air
    const block = blockOf(r.entries[r.cells[i]].color);
    b.put(i % width, 0, Math.floor(i / width), block.id, block.meta);
  }
  return { schematic: b.build(), counts: b.counts() };
}
