import { describe, expect, it } from 'vitest';
import {
  copyBox,
  fillChanges,
  mirrorClip,
  pasteChanges,
  placeChanges,
  transformRegionChanges,
  turnClip,
  type Clip,
} from '../src/editor/clip';
import { boxOf } from '../src/schematic/box';
import { EditorController } from '../src/editor/controller';
import { editorKey } from '../src/editor/keys';
import { boxGesture, grabGesture } from '../src/editor/gestures';
import { EditHistory } from '../src/editor/history';
import { transformMeta, type Transform } from '../src/editor/meta';
import { BLOCKS } from '../src/blocks/pool';
import type { ModelPlace } from '../src/blocks/types';
import type { Bounds } from '../src/render/faces';
import { gateBoxes } from '../src/render/special';
import { blankLike, blockIndex, type Schematic } from '../src/schematic/schematic';

function schematic(width: number, height: number, length: number): Schematic {
  const n = width * height * length;
  return {
    width,
    height,
    length,
    blocks: new Uint8Array(n),
    data: new Uint8Array(n),
    tileEntities: [],
    warnings: [],
  };
}

const at = (s: Schematic, x: number, y: number, z: number) => {
  const i = blockIndex(s, x, y, z);
  return [s.blocks[i], s.data[i]];
};

describe('history', () => {
  it('applies, undoes and redoes a step as a whole', () => {
    const s = schematic(4, 4, 4);
    const h = new EditHistory();
    const box = h.commit(s, fillChanges(s, boxOf({ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }), 4, 0));
    expect(box).toEqual({ x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 });
    expect(s.blocks.filter((b) => b === 4).length).toBe(8);
    expect(h.canUndo).toBe(true);
    h.undo(s);
    expect(s.blocks.every((b) => b === 0)).toBe(true);
    expect(h.canRedo).toBe(true);
    h.redo(s);
    expect(s.blocks.filter((b) => b === 4).length).toBe(8);
  });

  it('a new edit drops the redo steps, and a no-op makes no step', () => {
    const s = schematic(3, 3, 3);
    const h = new EditHistory();
    h.commit(s, placeChanges(s, 0, 0, 0, 1, 0));
    h.undo(s);
    expect(h.commit(s, placeChanges(s, 1, 0, 0, 2, 0))).not.toBeNull();
    expect(h.canRedo).toBe(false);
    expect(h.commit(s, placeChanges(s, 1, 0, 0, 2, 0))).toBeNull();
    h.undo(s);
    expect(h.canUndo).toBe(false);
  });

  it('keeps the metadata of a block it restores', () => {
    const s = schematic(2, 2, 2);
    const h = new EditHistory();
    h.commit(s, placeChanges(s, 0, 0, 0, 53, 6));
    h.commit(s, placeChanges(s, 0, 0, 0, 4, 0));
    h.undo(s);
    expect(at(s, 0, 0, 0)).toEqual([53, 6]);
  });

  it('drops the oldest steps over the limit', () => {
    const s = schematic(8, 1, 1);
    const h = new EditHistory(1e6, 3);
    for (let x = 0; x < 5; x++) h.commit(s, placeChanges(s, x, 0, 0, 1, 0));
    for (let n = 0; n < 5; n++) h.undo(s);
    expect([...s.blocks].filter((b) => b === 1).length).toBe(2);
  });
});

describe('regions', () => {
  it('ignores cells outside the schematic', () => {
    const s = schematic(3, 3, 3);
    expect(placeChanges(s, 3, 0, 0, 1, 0)).toEqual([]);
    expect(fillChanges(s, boxOf({ x: 2, y: 2, z: 2 }, { x: 9, y: 9, z: 9 }), 1, 0).length).toBe(1);
  });

  it('copies and pastes with the corner where asked, and skips air on request', () => {
    const s = schematic(6, 2, 6);
    s.blocks[blockIndex(s, 0, 0, 0)] = 1;
    s.blocks[blockIndex(s, 1, 0, 0)] = 2;
    const clip = copyBox(s, boxOf({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 1 }))!;
    expect([clip.width, clip.height, clip.length]).toEqual([2, 1, 2]);
    s.blocks[blockIndex(s, 4, 0, 4)] = 9;
    const h = new EditHistory();
    h.commit(s, pasteChanges(s, clip, 3, 0, 3, true));
    expect(at(s, 3, 0, 3)[0]).toBe(1);
    expect(at(s, 4, 0, 3)[0]).toBe(2);
    expect(at(s, 4, 0, 4)[0]).toBe(9); // the air of the clip left it
    h.commit(s, pasteChanges(s, clip, 3, 0, 3, false));
    expect(at(s, 4, 0, 4)[0]).toBe(0);
  });

  it('cuts a paste that goes over the edge', () => {
    const s = schematic(3, 1, 3);
    const clip: Clip = { width: 2, height: 1, length: 1, blocks: new Uint8Array([5, 6]), data: new Uint8Array(2) };
    expect(pasteChanges(s, clip, 2, 0, 0).length).toBe(1);
    expect(pasteChanges(s, clip, -1, 0, 0).length).toBe(1);
  });
});

describe('turn and mirror', () => {
  const row = (): Clip => ({
    width: 3,
    height: 1,
    length: 2,
    blocks: new Uint8Array([1, 2, 3, 4, 5, 6]),
    data: new Uint8Array(6),
  });

  it('turns clockwise seen from above: the north row becomes the east column', () => {
    const t = turnClip(row(), 1);
    expect([t.width, t.length]).toEqual([2, 3]);
    // The row z=0 (1 2 3 along X) ends up on the east side (x = 1), running from north to south.
    expect([t.blocks[1], t.blocks[3], t.blocks[5]]).toEqual([1, 2, 3]);
    expect([t.blocks[0], t.blocks[2], t.blocks[4]]).toEqual([4, 5, 6]);
  });

  it('four turns give the original, two turns reverse it', () => {
    const c = row();
    expect(turnClip(c, 4)).toEqual(c);
    expect([...turnClip(c, 2).blocks]).toEqual([6, 5, 4, 3, 2, 1]);
  });

  it('mirrors along an axis', () => {
    expect([...mirrorClip(row(), 'x').blocks]).toEqual([3, 2, 1, 6, 5, 4]);
    expect([...mirrorClip(row(), 'z').blocks]).toEqual([4, 5, 6, 1, 2, 3]);
  });

  it('turns the facing metas of stairs, chests, torches and standing signs', () => {
    // Stairs rise to the east (0); a clockwise quarter turn makes them rise to the south (2).
    expect(transformMeta(53, 0, { turn: 1 })).toBe(2);
    expect(transformMeta(53, 4 | 2, { turn: 1 })).toBe(4 | 1); // upside down stays, south → west
    expect(transformMeta(54, 2, { turn: 1 })).toBe(5); // north → east
    expect(transformMeta(54, 5, { turn: 1 })).toBe(3);
    expect(transformMeta(76, 1, { turn: 2 })).toBe(2); // fixed to −X → fixed to +X
    expect(transformMeta(63, 0, { turn: 1 })).toBe(4);
    expect(transformMeta(63, 4, { mirror: 'x' })).toBe(12);
    expect(transformMeta(4, 3, { turn: 1 })).toBe(3); // blocks without a direction keep the meta
    for (const id of [53, 54, 76, 63, 17]) {
      for (let m = 0; m < 16; m++) {
        let v = m;
        for (let k = 0; k < 4; k++) v = transformMeta(id, v, { turn: 1 });
        // A chest with another meta is drawn facing south: turned it gets the meta that says so.
        expect(v, `${id}:${m}`).toBe(id === 54 && ![2, 3, 4, 5].includes(m & 7) ? (m & ~7) | 3 : m);
      }
    }
  });

  it('turns gates and trapdoors as their shapes turn', () => {
    // The boxes of a shape turned a quarter clockwise or mirrored, as a sorted list.
    const moved = (boxes: Bounds[], t: Transform) =>
      boxes
        .map((b) => {
          if ('turn' in t) return [1 - b.z1, b.y0, b.x0, 1 - b.z0, b.y1, b.x1];
          return t.mirror === 'x'
            ? [1 - b.x1, b.y0, b.z0, 1 - b.x0, b.y1, b.z1]
            : [b.x0, b.y0, 1 - b.z1, b.x1, b.y1, 1 - b.z0];
        })
        .map(String)
        .sort();
    const shape = (boxes: Bounds[]) => boxes.map((b) => String([b.x0, b.y0, b.z0, b.x1, b.y1, b.z1])).sort();
    const shapes: [number, (m: number) => Bounds[], number[]][] = [
      [107, gateBoxes, [0, 1, 2, 3, 4, 5, 6, 7]],
      [96, (m) => [BLOCKS.get(96)!.bounds!(m)], [0, 4, 5, 6, 7, 8, 12]],
    ];
    for (const [id, boxes, metas] of shapes)
      for (const m of metas)
        for (const t of [{ turn: 1 }, { mirror: 'x' }, { mirror: 'z' }] as Transform[])
          expect(shape(boxes(transformMeta(id, m, t))), `${id}:${m} ${JSON.stringify(t)}`).toEqual(moved(boxes(m), t));
  });

  it('turns and mirrors doors, statues, market stalls and repeaters', () => {
    // The side a door's leaf is turned to, by the rotation of its model (2 north, 0 south, 4 west, 5 east).
    const leaf = (m: number) => {
      const placed = BLOCKS.get(64)!.place!({ id: () => 0, meta: () => 0 }, 0, 0, 0, m) as ModelPlace;
      return ({ 2: 'N', 0: 'S', 4: 'W', 5: 'E' } as Record<number, string>)[placed.rotation!];
    };
    const turned: Record<string, string> = { N: 'E', E: 'S', S: 'W', W: 'N' };
    const mirrored: Record<string, string> = { N: 'N', S: 'S', E: 'W', W: 'E' };
    for (let m = 0; m < 8; m++) {
      expect(leaf(transformMeta(64, m, { turn: 1 })), `turn ${m}`).toBe(turned[leaf(m)]);
      expect(leaf(transformMeta(64, m, { mirror: 'x' })), `mirror ${m}`).toBe(mirrored[leaf(m)]);
      expect(transformMeta(64, m, { turn: 1 }) & 12).toBe(m & 12);
    }
    // The upper half turns with the lower one.
    expect(transformMeta(71, 8 | 1, { turn: 1 })).toBe(8 | 2);
    // A statue and a market stall look south at 0; the kind of the pedestal stays.
    expect(transformMeta(176, 12, { turn: 1 })).toBe(13);
    expect(transformMeta(176, 1, { mirror: 'x' })).toBe(3);
    expect(transformMeta(167, 0, { turn: 2 })).toBe(2);
    // A repeater's delay stays.
    expect(transformMeta(93, 8 | 0, { turn: 1 })).toBe(8 | 1);
    for (const id of [64, 71, 155, 93, 94, 96, 114, 107, 167, 176])
      for (let m = 0; m < 16; m++) {
        let v = m;
        for (let k = 0; k < 4; k++) v = transformMeta(id, v, { turn: 1 });
        expect(v, `${id}:${m}`).toBe(m);
        for (const mirror of ['x', 'z'] as const)
          expect(transformMeta(id, transformMeta(id, m, { mirror }), { mirror }), `${id}:${m} ${mirror}`).toBe(m);
      }
  });

  it('swaps the axis of a log on an odd turn only', () => {
    expect(transformMeta(17, 4 | 1, { turn: 1 })).toBe(8 | 1);
    expect(transformMeta(17, 4, { turn: 2 })).toBe(4);
    expect(transformMeta(17, 0, { turn: 1 })).toBe(0);
  });

  it('turns a region in place and reports the new box', () => {
    const s = schematic(6, 1, 6);
    for (let x = 0; x < 3; x++) s.blocks[blockIndex(s, x, 0, 0)] = x + 1;
    const r = transformRegionChanges(s, boxOf({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }), (c) => turnClip(c, 1))!;
    expect(r.box).toEqual({ x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 2 });
    new EditHistory().commit(s, r.changes);
    expect([at(s, 0, 0, 0)[0], at(s, 0, 0, 1)[0], at(s, 0, 0, 2)[0]]).toEqual([1, 2, 3]);
    expect(at(s, 1, 0, 0)[0]).toBe(0);
  });
});

describe('a schematic made by a plugin', () => {
  it('is an empty schematic with the blocks put on it as one edit: unsaved, and undoable', () => {
    const made = schematic(4, 2, 4);
    made.blocks[blockIndex(made, 1, 0, 1)] = 5;
    made.data[blockIndex(made, 1, 0, 1)] = 3;
    const blank = blankLike(made);
    expect([...blank.blocks].every((b) => b === 0)).toBe(true);
    const ed = new EditorController();
    ed.attach(blank);
    expect(ed.putBlocks(made)).toBe(true);
    expect(at(blank, 1, 0, 1)).toEqual([5, 3]);
    expect(ed.history.canUndo).toBe(true);
    ed.undo();
    expect([...blank.blocks].every((b) => b === 0)).toBe(true);
    // An empty result is no edit: nothing to save.
    const empty = new EditorController();
    empty.attach(blankLike(schematic(2, 2, 2)));
    expect(empty.putBlocks(schematic(2, 2, 2))).toBe(false);
    expect(empty.history.canUndo).toBe(false);
  });
});

describe('moving the selection', () => {
  const setup = () => {
    const s = schematic(8, 1, 4);
    s.blocks[blockIndex(s, 0, 0, 0)] = 1;
    s.blocks[blockIndex(s, 2, 0, 0)] = 2; // a gap at x = 1
    s.blocks[blockIndex(s, 5, 0, 0)] = 9;
    const ed = new EditorController();
    ed.attach(s);
    ed.setSelection(boxOf({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }));
    return { s, ed };
  };

  it('carries the blocks and the selection, leaves air behind, and undoes as one step', () => {
    const { s, ed } = setup();
    expect(ed.moveSelection(0, 0, 2)).toBe(true);
    expect([at(s, 0, 0, 2)[0], at(s, 2, 0, 2)[0], at(s, 0, 0, 0)[0], at(s, 2, 0, 0)[0]]).toEqual([1, 2, 0, 0]);
    expect(ed.selection).toEqual({ x0: 0, y0: 0, z0: 2, x1: 2, y1: 0, z1: 2 });
    ed.undo();
    expect([at(s, 0, 0, 0)[0], at(s, 2, 0, 0)[0], at(s, 0, 0, 2)[0]]).toEqual([1, 2, 0]);
  });

  it('lets the air of the region leave what it lands on, unless asked to', () => {
    const { s, ed } = setup();
    ed.moveSelection(3, 0, 0); // the region 3..5: its gap (x = 4) lands on nothing, x = 5 is stone 9
    expect(at(s, 3, 0, 0)[0]).toBe(1);
    expect(at(s, 5, 0, 0)[0]).toBe(2); // the block 2 came over the 9
    const second = setup();
    second.ed.setSkipAir(false);
    second.ed.setSelection(boxOf({ x: 1, y: 0, z: 0 }, { x: 5, y: 0, z: 0 })); // blocks 2 and 9 with gaps between
    second.ed.moveSelection(0, 0, 1);
    expect(at(second.s, 5, 0, 1)[0]).toBe(9);
  });

  it('ignores a move by nothing', () => {
    const { ed } = setup();
    expect(ed.moveSelection(0, 0, 0)).toBe(false);
    expect(ed.history.canUndo).toBe(false);
  });
});

describe('editor keys', () => {
  const key = (code: string, mods: { ctrlKey?: boolean; shiftKey?: boolean } = {}) => ({
    code,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...mods,
  });

  it('switch tools, select all, undo, and ignore the rest', () => {
    const ed = new EditorController();
    ed.attach(schematic(3, 3, 3));
    expect(editorKey(ed, key('KeyB'))).toBe(true);
    expect(ed.tool).toBe('place');
    expect(editorKey(ed, key('KeyA', { ctrlKey: true }))).toBe(true);
    expect(ed.selection).toEqual({ x0: 0, y0: 0, z0: 0, x1: 2, y1: 2, z1: 2 });
    expect(editorKey(ed, key('Escape'))).toBe(true);
    expect(ed.selection).toBeNull();
    expect(editorKey(ed, key('KeyJ'))).toBe(false);
  });
});

describe('gestures', () => {
  const fake = (cells: Record<string, { x: number; y: number; z: number }>, plane = { x: 0, z: 0 }) => ({
    pickCell: (x: number, y: number) => cells[`${x},${y}`] ?? null,
    pickPlaneAt: () => plane,
    rayHitsBox: () => true,
    setMeasure: () => {},
    setPasteGhost: () => {},
  });

  it('a box gesture finishes with the box between the corners, or null on nothing', () => {
    const v = fake({ '1,1': { x: 4, y: 0, z: 2 } });
    let got: unknown = 'none';
    const g = boxGesture(v, { x: 1, y: 0, z: 1 }, { finish: (b) => (got = b) });
    g.move(1, 1);
    g.up(true);
    expect(got).toEqual({ x0: 1, y0: 0, z0: 1, x1: 4, y1: 0, z1: 2 });
    boxGesture(v, null, { finish: (b) => (got = b) }).up(false);
    expect(got).toBeNull();
  });

  it('a grab gesture moves the selected region by the dragged cells, inside the schematic', () => {
    const s = schematic(10, 1, 10);
    s.blocks[blockIndex(s, 1, 0, 1)] = 7;
    const ed = new EditorController();
    ed.attach(s);
    ed.setSelection(boxOf({ x: 1, y: 0, z: 1 }, { x: 1, y: 0, z: 1 }));
    let plane = { x: 1.5, z: 1.5 };
    const v = { ...fake({}), pickPlaneAt: () => plane };
    const g = grabGesture(v, ed, s, 0, 0)!;
    plane = { x: 4.5, z: 1.5 };
    g.move(0, 0);
    g.up(true);
    expect(at(s, 1, 0, 1)[0]).toBe(0);
    expect(at(s, 4, 0, 1)[0]).toBe(7);
  });
});
