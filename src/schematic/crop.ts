import { boxSize, clampBox, type Box } from './box';
import { blockIndex, type Schematic } from './schematic';

/** The part of a schematic inside the box (cut to the schematic) as a schematic of its own; null when nothing is inside. */
export function cropSchematic(s: Schematic, box: Box): Schematic | null {
  const b = clampBox(s, box);
  if (!b) return null;
  const { w, h, l } = boxSize(b);
  const blocks = new Uint8Array(w * h * l);
  const data = new Uint8Array(blocks.length);
  let to = 0;
  for (let y = b.y0; y <= b.y1; y++)
    for (let z = b.z0; z <= b.z1; z++) {
      const from = blockIndex(s, b.x0, y, z);
      blocks.set(s.blocks.subarray(from, from + w), to);
      data.set(s.data.subarray(from, from + w), to);
      to += w;
    }
  return { width: w, height: h, length: l, blocks, data, tileEntities: [], warnings: s.warnings };
}
