import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSchematic } from '../src/schematic/schematic';

describe('the БАК example', () => {
  it('has five colliders, one of them with a target of plutonium', async () => {
    const file = await parseSchematic(new Uint8Array(readFileSync('public/examples/bak.schematic')));
    const count = (id: number) => file.blocks.filter((b) => b === id).length;
    expect([count(160), count(159), count(132), count(161)]).toEqual([5, 5, 4, 1]);
  });
});
