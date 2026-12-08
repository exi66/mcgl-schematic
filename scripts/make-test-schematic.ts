// pnpm make:test-schematic — regenerates the test schematics: all pool blocks, and blocks with tile entity records.
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './game-data';
import { nbt, writeNbt } from '../src/schematic/nbt-write';
import { TAG } from '../src/schematic/nbt';
import { buildTestScene } from './test-scene';
import { buildTileEntityScene, type TeScene } from './te-scene';

function write(name: string, s: Omit<TeScene, 'tileEntities'> & Partial<TeScene>): void {
  const bytes = writeNbt('Schematic', {
    Width: nbt.short(s.width),
    Height: nbt.short(s.height),
    Length: nbt.short(s.length),
    Materials: nbt.string('Alpha'),
    Blocks: nbt.byteArray(s.blocks),
    Data: nbt.byteArray(s.data),
    Entities: nbt.list(TAG.Compound, []),
    TileEntities: nbt.list(TAG.Compound, s.tileEntities ?? []),
  });
  const gz = gzipSync(bytes);
  for (const dir of ['test/fixtures', 'public/examples']) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/${name}.schematic`, gz);
  }
  console.log(`${name}.schematic: ${s.width}×${s.height}×${s.length}, ${gz.length} bytes`);
}

write('all-blocks', buildTestScene());
write('tile-entities', buildTileEntityScene());
