import { TAG } from './nbt';
import { nbt, taggedCompound, writeNbt } from './nbt-write';
import type { Schematic } from './schematic';
import { liveTileEntities } from './tile-entities';

/** The MCEdit .schematic file (gzipped NBT) of a schematic. Entities are not written. */
export async function schematicBytes(s: Schematic): Promise<Uint8Array> {
  const bytes = writeNbt('Schematic', {
    Width: nbt.short(s.width),
    Height: nbt.short(s.height),
    Length: nbt.short(s.length),
    Materials: nbt.string('Alpha'),
    Blocks: nbt.byteArray(s.blocks),
    Data: nbt.byteArray(s.data),
    Entities: nbt.list(TAG.Compound, []),
    TileEntities: nbt.list(TAG.Compound, liveTileEntities(s).map(taggedCompound)),
  });
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
