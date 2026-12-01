import { describe, expect, it } from 'vitest';
import { runTask } from '../src/plugins/sdk/tasks';
import { PathOverlay, pathAt } from '../src/plugins/sdk/overlay-kit';
import { SchematicBuilder } from '../src/plugins/sdk/builder';
import { cropSchematic } from '../src/schematic/crop';
import { blockIndex } from '../src/schematic/schematic';
import { schematicBytes } from '../src/schematic/write';
import { gunzip, readNbt } from '../src/schematic/nbt';

describe('SchematicBuilder', () => {
  it('keeps the higher rank, counts clashes and keeps the counts true', () => {
    const b = new SchematicBuilder(2, 1, 1);
    expect(b.put(0, 0, 0, 5, 0, 1)).toBe(true);
    expect(b.put(0, 0, 0, 6, 0, 1)).toBe(false); // a tie: the first stays
    expect(b.put(0, 0, 0, 7, 2, 3)).toBe(true); // a higher rank wins
    expect(b.put(1, 0, 0, 7, 2)).toBe(true);
    expect(b.conflicts).toBe(2);
    expect(Object.fromEntries(b.counts())).toEqual({ '7:2': 2 });
    expect(b.countsById().get(7)).toBe(2);
    expect(() => b.put(2, 0, 0, 1)).toThrow(RangeError);
  });
});

describe('runTask', () => {
  it('returns the value and reports progress', async () => {
    const seen: number[] = [];
    const t = runTask(async (c) => (c.progress(0.5), 'x'), { onProgress: (p) => seen.push(p) });
    expect(await t.result).toEqual({ ok: true, value: 'x' });
    expect(t.state).toBe('done');
    expect(seen).toEqual([0.5]);
  });

  it('turns a throw into one error shape', async () => {
    const r = await runTask(async () => {
      throw new Error('boom');
    }).result;
    expect(r).toMatchObject({ ok: false, state: 'failed', error: { message: 'boom', kind: 'failed' } });
  });

  it('is cancelled by cancel() and by an outer signal', async () => {
    const t = runTask(
      (c) => new Promise((_, reject) => c.signal.addEventListener('abort', () => reject(c.signal.reason))),
    );
    t.cancel();
    expect(await t.result).toEqual({ ok: false, state: 'cancelled', error: null });
    const outer = new AbortController();
    const u = runTask(() => new Promise(() => {}), { signal: outer.signal });
    outer.abort();
    expect((await u.result).ok).toBe(false);
    expect(u.state).toBe('cancelled');
  });

  it('times out', async () => {
    const t = runTask(() => new Promise(() => {}), { timeout: 10 });
    const r = await t.result;
    expect(r).toMatchObject({ ok: false, state: 'timeout', error: { kind: 'timeout' } });
  });
});

describe('cropping and bytes', () => {
  const s = new SchematicBuilder(3, 2, 2);
  s.put(1, 1, 1, 42, 3);
  s.put(0, 0, 0, 1);
  const schematic = s.build();

  it('crops a box (cut to the schematic) with the blocks where they were', () => {
    const c = cropSchematic(schematic, { x0: 1, y0: 1, z0: 1, x1: 9, y1: 9, z1: 9 })!;
    expect([c.width, c.height, c.length]).toEqual([2, 1, 1]);
    expect(c.blocks[blockIndex(c, 0, 0, 0)]).toBe(42);
    expect(c.data[0]).toBe(3);
    expect(cropSchematic(schematic, { x0: 5, y0: 0, z0: 0, x1: 6, y1: 0, z1: 0 })).toBeNull();
  });

  it('writes a gzip file that reads back', async () => {
    const bytes = await schematicBytes(cropSchematic(schematic, { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 })!);
    const { name, root } = readNbt(await gunzip(bytes));
    expect(name).toBe('Schematic');
    expect(root.Width).toBe(1);
  });
});

describe('PathOverlay', () => {
  const points = [
    { x: 0, y: 0, z: 0, t: 0 },
    { x: 4, y: 0, z: 0, t: 2 },
    { x: 4, y: 0, z: 6, t: 5 },
  ];

  it('finds the position at a time, clamped to the ends', () => {
    expect(pathAt(points, -1)).toMatchObject({ index: 0, x: 0 });
    expect(pathAt(points, 1)).toMatchObject({ index: 0, x: 2, z: 0 });
    expect(pathAt(points, 3.5)).toMatchObject({ index: 1, x: 4, z: 3 });
    expect(pathAt(points, 99)).toMatchObject({ index: 2, z: 6 });
  });

  it('draws the path up to the moment and moves the head', () => {
    const o = new PathOverlay(points);
    expect(o.duration).toBe(5);
    o.setTime(3.5);
    const line = o.object.children[0] as import('three').Line;
    expect(line.geometry.drawRange.count).toBe(3); // two points passed + the head
    expect(o.object.children[1].position.toArray()).toEqual([4.5, 0.5, 3.5]);
    o.dispose();
  });
});
