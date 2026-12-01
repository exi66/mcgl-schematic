import type { Schematic } from '../schematic/schematic';
import { schematicBytes } from '../schematic/write';

/** The file name for a schematic: the name it came with, with the .schematic extension. */
export function schematicFileName(name: string): string {
  const base = name
    .replace(/\.schematic$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim();
  return `${base || 'schematic'}.schematic`;
}

/** Saves the schematic as a file (the browser's download). Tile entities are not written (the viewer ignores them). */
export async function downloadSchematic(schematic: Schematic, name: string): Promise<void> {
  const bytes = await schematicBytes(schematic);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = schematicFileName(name);
  a.click();
  URL.revokeObjectURL(url);
}
