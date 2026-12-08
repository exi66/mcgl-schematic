import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBak, HEIGHT, LAYER } from '../src/plugins/lhc/core/convert';
import { LhcError, parseScheme, schemeCode, schemeDataUrl, type LhcScheme } from '../src/plugins/lhc/core/scheme';
import { blockIndex } from '../src/schematic/schematic';

// The sample is a piece (16 × 14 cells) of a scheme of the editor, in the form the site gives it.
const sample = readFileSync(new URL('./fixtures/lhc-sample.json', import.meta.url), 'utf-8');

const scheme = (...cells: [x: number, y: number, ...ids: number[]][]): LhcScheme => ({
  name: null,
  widgets: 0,
  cells: cells.flatMap(([x, y, ...ids]) => ids.map((id) => ({ x, y, id }))),
});

describe('reading a scheme', () => {
  it('reads the answer of the site: the name, the cells, the labels', () => {
    const s = parseScheme(sample);
    expect(s.name).toBe('Телепортационный v1 (фрагмент)');
    expect(s.cells).toHaveLength(160);
    expect(s.widgets).toBe(0);
  });

  it('reads the scheme string alone, a bare list of cells (version 0) and counts the labels', () => {
    const inner = JSON.stringify({ version: 1, scheme: [{ x: 1, y: 2, id: 0 }], widgets: [{ type: 'label' }] });
    expect(parseScheme(inner)).toMatchObject({ name: null, cells: [{ x: 1, y: 2, id: 0 }], widgets: 1 });
    expect(parseScheme('[{"x":0,"y":0,"id":3}]').cells).toHaveLength(1);
  });

  it('drops the entries that are not cells and strips markup from the name', () => {
    const text = JSON.stringify({ name: '<b>БАК</b>', scheme: '[{"x":0,"y":0,"id":1},{"x":"a"},5]' });
    const s = parseScheme(text);
    expect(s.name).toBe('БАК');
    expect(s.cells).toHaveLength(1);
  });

  it('refuses what is not a scheme', () => {
    expect(() => parseScheme('not json')).toThrow(LhcError);
    expect(() => parseScheme('{"result":false,"info":"Схема не найдена"}')).toThrow('Схема не найдена');
    expect(() => parseScheme('{"result":true}')).toThrow(LhcError);
  });

  it('finds the code in a link of the site, in the data link, or takes it bare', () => {
    expect(schemeCode('https://mc.sinair.net/scheme/RCV2u5QbbD')).toBe('RCV2u5QbbD');
    expect(schemeCode('https://mc.sinair.net/scheme.php?type=get&link=RCV2u5QbbD')).toBe('RCV2u5QbbD');
    expect(schemeCode('  RCV2u5QbbD ')).toBe('RCV2u5QbbD');
    expect(schemeCode('https://example.com/scheme/RCV2u5QbbD')).toBeNull();
    expect(schemeCode('')).toBeNull();
    expect(schemeDataUrl('RCV2u5QbbD')).toBe('https://mc.sinair.net/scheme.php?type=get&link=RCV2u5QbbD');
  });
});

describe('building the schematic', () => {
  /** The blocks of the column at a cell of the plan, from the bottom (y = 0) up. */
  const column = (b: ReturnType<typeof buildBak>, px: number, py: number, minX: number, minY: number) =>
    Array.from({ length: HEIGHT }, (_, y) => {
      const s = b.schematic;
      return s.blocks[blockIndex(s, px - minX, y, py - minY)];
    });

  it('puts the layer in the middle and the plan as it is (x → x, y → z)', () => {
    const b = buildBak(scheme([5, 7, 0], [6, 7, 0], [5, 9, 4]));
    expect([b.schematic.width, b.schematic.height, b.schematic.length]).toEqual([2, HEIGHT, 3]);
    expect(b.schematic.blocks[blockIndex(b.schematic, 0, LAYER, 0)]).toBe(42);
    expect(b.schematic.blocks[blockIndex(b.schematic, 1, LAYER, 0)]).toBe(42);
    expect(b.schematic.blocks[blockIndex(b.schematic, 0, LAYER, 2)]).toBe(160);
    expect(b.schematic.blocks[blockIndex(b.schematic, 1, LAYER, 2)]).toBe(0);
  });

  it('turns the stacks of the editor into the columns of a pipe', () => {
    const b = buildBak(scheme([0, 0, 0, 1, 2], [1, 0, 1], [2, 0, 1, 2], [3, 0, 2]));
    expect(column(b, 0, 0, 0, 0)).toEqual([79, 158, 42, 158, 79]); // the axis
    expect(column(b, 1, 0, 0, 0)).toEqual([0, 158, 158, 158, 0]); // a side
    expect(column(b, 2, 0, 0, 0)).toEqual([79, 158, 158, 158, 79]); // a side with a cap
    expect(column(b, 3, 0, 0, 0)).toEqual([0, 79, 79, 79, 0]); // the outside
  });

  it('puts a lamp over a generator, cobblestone under uranium and wire, and each other block in the layer', () => {
    const b = buildBak(scheme([0, 0, 5], [1, 0, 3], [2, 0, 7], [3, 0, 6], [4, 0, 4]));
    expect(column(b, 0, 0, 0, 0)).toEqual([0, 0, 226, 138, 0]);
    expect(b.schematic.data[blockIndex(b.schematic, 0, LAYER + 1, 0)]).toBe(1); // the lower lamp: it stands on the generator
    expect(column(b, 1, 0, 0, 0)).toEqual([0, 4, 132, 0, 0]);
    expect(column(b, 2, 0, 0, 0)).toEqual([0, 4, 55, 0, 0]);
    expect(column(b, 3, 0, 0, 0)[LAYER]).toBe(159);
    expect(column(b, 4, 0, 0, 0)[LAYER]).toBe(160);
  });

  it('leaves out the editor blocks that are not the collider, and says so', () => {
    const s: LhcScheme = { ...scheme([0, 0, 0], [1, 0, 8], [2, 0, 9], [3, 0, 10], [4, 0, 99]), widgets: 2 };
    const b = buildBak(s);
    expect(b.stats.skipped).toBe(4);
    expect(b.schematic.width).toBe(1); // the skipped cells do not widen the plan
    expect(() => buildBak(scheme([0, 0, 8]))).toThrow(LhcError);
  });

  it('lets the layer and the pipe win when two blocks want one cell, and counts it', () => {
    // A generator wants a lamp at +1, and its own cell is a pipe side: the conductor stays.
    const b = buildBak(scheme([0, 0, 5, 1]));
    expect(column(b, 0, 0, 0, 0)).toEqual([0, 158, 226, 158, 0]);
    expect(b.stats.conflicts).toBe(1);
    expect(b.stats.counts.get('138:1')).toBeUndefined();
  });

  it('builds a real piece of a scheme without conflicts, and the counts match the blocks', () => {
    const s = parseScheme(sample);
    const b = buildBak(s);
    expect(b.stats.conflicts).toBe(0);
    expect(b.stats.skipped).toBe(0);
    let total = 0;
    for (const v of b.schematic.blocks) if (v !== 0) total++;
    expect([...b.stats.counts.values()].reduce((a, n) => a + n, 0)).toBe(total);
    // Every iron cell of the plan is iron in the layer; every terminal, spray and uranium is where the plan puts it.
    for (const [id, game] of [
      [0, 42],
      [4, 160],
      [6, 159],
      [3, 132],
      [5, 226],
      [7, 55],
    ] as const) {
      const planCells = new Set(s.cells.filter((c) => c.id === id).map((c) => `${c.x},${c.y}`));
      const minX = Math.min(...s.cells.map((c) => c.x));
      const minY = Math.min(...s.cells.map((c) => c.y));
      let layerCells = 0;
      for (let z = 0; z < b.schematic.length; z++)
        for (let x = 0; x < b.schematic.width; x++)
          if (b.schematic.blocks[blockIndex(b.schematic, x, LAYER, z)] === game) layerCells++;
      expect(layerCells, `id ${id}`).toBe(planCells.size);
      for (const key of planCells) {
        const [px, py] = key.split(',').map(Number);
        expect(b.schematic.blocks[blockIndex(b.schematic, px - minX, LAYER, py - minY)]).toBe(game);
      }
    }
  });
});
