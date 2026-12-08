import { describe, expect, it } from 'vitest';
import { EditorController } from '../src/editor/controller';
import { editorKey } from '../src/editor/keys';
import { transformMeta, type Transform } from '../src/editor/meta';
import { nextOrientation } from '../src/editor/orient';
import { GeoBuilder } from '../src/render/mesh/geometry';
import { drawRail } from '../src/render/mesh/mechanisms';
import { stairBoxes } from '../src/render/mesh/stairs';
import { drawWedge } from '../src/render/mesh/wedge';
import { blockIndex, parseSchematic, type Schematic } from '../src/schematic/schematic';
import { bindTileEntities, liveTileEntities, tileEntityAt } from '../src/schematic/tile-entities';
import { schematicBytes } from '../src/schematic/write';
import type { NbtCompound } from '../src/schematic/nbt';

/** A flat row of cells with the given blocks [id, meta] and records. */
function row(blocks: [number, number][], records: NbtCompound[] = [], width = 6, length = 1): Schematic {
  const s: Schematic = {
    width,
    height: 2,
    length,
    blocks: new Uint8Array(width * 2 * length),
    data: new Uint8Array(width * 2 * length),
    tileEntities: records,
    warnings: [],
  };
  blocks.forEach(([id, meta], i) => {
    s.blocks[i] = id;
    s.data[i] = meta;
  });
  bindTileEntities(s);
  return s;
}

const edit = (s: Schematic) => {
  const c = new EditorController();
  c.attach(s);
  return c;
};

const sign = (x: number, text: string): NbtCompound => ({ id: 'Sign', x, y: 0, z: 0, Text1: text });
const texts = (s: Schematic) => Array.from({ length: s.width }, (_, x) => tileEntityAt(s, x)?.Text1);

describe('records follow their blocks', () => {
  it('move with the selection and come back with undo', () => {
    const s = row([[63, 0]], [sign(0, 'a')]);
    const c = edit(s);
    c.selectCell(0, 0, 0);
    c.moveSelection(2, 0, 0);
    expect(texts(s)).toEqual([undefined, undefined, 'a', undefined, undefined, undefined]);
    expect(liveTileEntities(s)).toHaveLength(1);
    expect(s.tileEntities).toHaveLength(1);
    c.undo();
    expect(texts(s)[0]).toBe('a');
    expect(s.tileEntities).toHaveLength(1);
  });

  it('are not doubled when equal blocks are mirrored', () => {
    const s = row(
      [
        [63, 0],
        [63, 0],
      ],
      [sign(0, 'a')],
    );
    const c = edit(s);
    c.setSelection({ x0: 0, y0: 0, z0: 0, x1: 1, y1: 0, z1: 0 });
    c.mirrorSelection('x');
    expect(texts(s).slice(0, 2)).toEqual([undefined, 'a']);
    expect(s.tileEntities).toHaveLength(1);
  });

  it('are replaced by a paste of the same block without one, and kept by a fill', () => {
    const s = row(
      [
        [63, 0],
        [63, 0],
      ],
      [sign(0, 'a')],
    );
    const c = edit(s);
    c.setBrush({ id: 63, meta: 0 });
    c.selectCell(0, 0, 0);
    c.fillSelection();
    expect(texts(s)[0]).toBe('a');
    c.selectCell(1, 0, 0);
    c.copy();
    c.startPaste();
    c.commitPaste(0, 0, 0);
    expect(texts(s)[0]).toBeUndefined();
  });
});

describe('turning one block', () => {
  it('goes through the ways it can face and back', () => {
    const seen = (id: number, meta: number) => {
      const out = [meta];
      let block = { id, meta };
      for (let k = 0; k < 20; k++) {
        const next = nextOrientation(block, 1)!;
        if (out.includes(next.meta)) break;
        out.push(next.meta);
        block = { id, meta: next.meta };
      }
      return out;
    };
    expect(seen(54, 2)).toEqual([2, 5, 3, 4]);
    expect(seen(33, 2)).toEqual([2, 5, 3, 4, 1, 0]);
    expect(seen(17, 1)).toEqual([1, 5, 9]);
    expect(seen(53, 0)).toEqual([0, 2, 1, 3, 4, 6, 5, 7, 8, 10, 9, 11, 12, 14, 13, 15]);
    // An open trapdoor stays open.
    expect(seen(96, 4)).toEqual([4, 7, 5, 6, 12, 15, 13, 14]);
    expect(seen(66, 0)).toHaveLength(10);
    // From the palette's meta 0, drawn facing south, the next way is west.
    expect(nextOrientation({ id: 54, meta: 0 }, 1)!.meta).toBe(4);
    expect(nextOrientation({ id: 54, meta: 2 }, -1)!.meta).toBe(4);
    expect(nextOrientation({ id: 4, meta: 0 }, 1)).toBeNull();
  });

  it('is what the turn keys do to the block in hand, the block of the card and a selection of one', () => {
    const s = row([[17, 0]]);
    const c = edit(s);
    const turn = () => editorKey(c, { code: 'KeyE', ctrlKey: false, metaKey: false, shiftKey: true });
    c.setBrush({ id: 53, meta: 0 });
    c.setTool('place');
    turn();
    expect(c.brush.meta).toBe(2);
    expect(s.data[0]).toBe(0);
    c.setTool('move');
    c.setFocus({ x: 0, y: 0, z: 0 });
    turn();
    expect(s.data[0]).toBe(4);
    c.selectCell(0, 0, 0);
    turn();
    expect(s.data[0]).toBe(8);
  });

  it('turns both halves of a door', () => {
    const s = row([[64, 1]]);
    s.blocks[blockIndex(s, 0, 1, 0)] = 64;
    s.data[blockIndex(s, 0, 1, 0)] = 9;
    const c = edit(s);
    c.turnBlock(0, 1, 0, 1);
    expect([s.data[0], s.data[blockIndex(s, 0, 1, 0)]]).toEqual([2, 10]);
  });

  it('writes the direction of a barrel and a head into their records', async () => {
    const s = row([
      [159, 13],
      [187, 1],
    ]);
    const c = edit(s);
    c.turnBlock(0, 0, 0, 1);
    c.turnBlock(1, 0, 0, 1);
    const saved = await parseSchematic(await schematicBytes(s));
    expect(saved.tileEntities.map((t) => [t.id, t.x, t.facing, t.yaw])).toEqual([
      ['Barrel', 0, 'west', undefined],
      ['Head', 1, undefined, 90],
    ]);
    c.undo();
    c.undo();
    expect(s.tileEntities).toEqual([]);
  });

  it('keeps the direction in the hand: pipette, then place', () => {
    const s = row([[159, 13]]);
    const c = edit(s);
    c.turnBlock(0, 0, 0, 1);
    c.pipette(0, 0, 0);
    c.place(2, 0, 0);
    expect(tileEntityAt(s, 2)?.facing).toBe('west');
  });

  it('does not turn a half of a long table', () => {
    const s = row([[189, 2]], [{ id: 'CoffeeTable', x: 0, y: 0, z: 0, part: 'main', other: 'east' }]);
    expect(edit(s).canTurnBlock(0, 0, 0)).toBe(false);
  });

  it('turns a barrel without a record when its region is turned', () => {
    const s = row([[159, 14]]);
    const c = edit(s);
    c.setSelection({ x0: 0, y0: 0, z0: 0, x1: 1, y1: 0, z1: 0 });
    c.mirrorSelection('z');
    expect(tileEntityAt(s, 0)?.facing).toBe('north');
    // Mirrored along X it still faces south: no record is made for that.
    c.undo();
    c.mirrorSelection('x');
    expect(s.tileEntities).toEqual([]);
  });
});

describe('metas turn as the shapes do', () => {
  /** The faces of what `draw` makes for a meta, moved by `f` (positions only, in any order). */
  const shape = (draw: (g: GeoBuilder) => void, f: (x: number, z: number) => [number, number]) => {
    const g = new GeoBuilder();
    draw(g);
    const p = g.build().positions;
    const faces = new Set<string>();
    for (let q = 0; q < p.length; q += 12) {
      const points = new Set<string>();
      for (let k = 0; k < 4; k++) {
        const [x, z] = f(p[q + k * 3], p[q + k * 3 + 2]);
        points.add([x, p[q + k * 3 + 1], z].map((v) => Math.round(v * 1000)).join());
      }
      if (points.size > 2) faces.add([...points].sort().join(' '));
    }
    return [...faces].sort();
  };
  const moves: [Transform, (x: number, z: number) => [number, number]][] = [
    [{ turn: 1 }, (x, z) => [1 - z, x]],
    [{ mirror: 'x' }, (x, z) => [1 - x, z]],
    [{ mirror: 'z' }, (x, z) => [x, 1 - z]],
  ];
  const as = (x: number, z: number): [number, number] => [x, z];

  it('for stairs, upside down and corner posts too', () => {
    const alone = { id: () => 0, meta: () => 0 };
    /** Which of the eight half-size cubes of the cell the stairs fill, after `f`. */
    const filled = (meta: number, f: (x: number, z: number) => [number, number]) => {
      const out: string[] = [];
      for (const x of [0.25, 0.75])
        for (const y of [0.25, 0.75])
          for (const z of [0.25, 0.75]) {
            const inside = stairBoxes(alone, 0, 0, 0, meta).some(
              (b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1,
            );
            const [mx, mz] = f(x, z);
            if (inside) out.push(`${mx} ${y} ${mz}`);
          }
      return out.sort();
    };
    for (let m = 0; m < 16; m++)
      for (const [t, f] of moves)
        expect(filled(transformMeta(53, m, t), as), `${m} ${JSON.stringify(t)}`).toEqual(filled(m, f));
  });

  it('for diagonal half-blocks', () => {
    for (let m = 0; m < 16; m++)
      for (const [t, f] of moves)
        expect(shape((g) => drawWedge(g, 0, 0, 0, () => 1, transformMeta(233, m, t)), as)).toEqual(
          shape((g) => drawWedge(g, 0, 0, 0, () => 1, m), f),
        );
  });

  it('for rails', () => {
    for (let m = 0; m < 10; m++)
      for (const [t, f] of moves)
        expect(
          shape((g) => drawRail(g, 0, 0, 0, transformMeta(66, m, t), 128), as),
          `${m} ${JSON.stringify(t)}`,
        ).toEqual(shape((g) => drawRail(g, 0, 0, 0, m, 128), f));
  });

  it('for vines, mushroom caps, beams and powered rails', () => {
    expect(transformMeta(106, 1 | 2, { turn: 1 })).toBe(2 | 4);
    expect(transformMeta(106, 8, { mirror: 'x' })).toBe(2);
    expect(transformMeta(117, 1, { turn: 1 })).toBe(3);
    expect(transformMeta(117, 5, { turn: 1 })).toBe(5);
    expect(transformMeta(126, 0, { turn: 1 })).toBe(1);
    expect(transformMeta(27, 8 | 2, { turn: 1 })).toBe(8 | 5);
  });
});
