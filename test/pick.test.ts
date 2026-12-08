import { describe, expect, it } from 'vitest';
import { floorCell, rayAtHeight, rayHitsBox, upperPart } from '../src/render/pick';
import { quadCentres, sortQuads, viewChanged } from '../src/render/translucent';
import { computeVisibility } from '../src/render/visibility';

describe('ray helpers', () => {
  const box = { x0: 2, y0: 0, z0: 2, x1: 3, y1: 1, z1: 3 };

  it('tells whether a ray passes through a box of cells', () => {
    expect(rayHitsBox([0, 10, 3], [0.1, -1, 0], box)).toBe(false); // passes beside it (x ≤ 1 where it is as low as the box)
    expect(rayHitsBox([2.5, 10, 2.5], [0, -1, 0], box)).toBe(true);
    expect(rayHitsBox([9, 10, 9], [0, -1, 0], box)).toBe(false);
    expect(rayHitsBox([2.5, -5, 2.5], [0, 1, 0], box)).toBe(true);
    expect(rayHitsBox([2.5, 10, 2.5], [0, 1, 0], box)).toBe(false); // the box is behind the ray
  });

  it('finds where a ray crosses a horizontal plane', () => {
    expect(rayAtHeight([1, 4, 1], [1, -1, 0], 0)).toEqual({ x: 5, z: 1 });
    expect(rayAtHeight([1, 4, 1], [1, 0, 0], 0)).toBeNull(); // parallel
    expect(rayAtHeight([1, 4, 1], [1, 1, 0], 0)).toBeNull(); // behind
  });

  it('finds the floor cell, and nothing outside the schematic', () => {
    const s = { width: 4, height: 2, length: 4 };
    expect(floorCell([1.5, 3, 2.5], [0, -1, 0], s)).toEqual({ x: 1, y: 0, z: 2 });
    expect(floorCell([7.5, 3, 2.5], [0, -1, 0], s)).toBeNull();
    expect(floorCell([1.5, 3, 2.5], [0, 1, 0], s)).toBeNull();
  });
});

describe('visibility', () => {
  const s = {
    width: 2,
    height: 2,
    length: 1,
    blocks: Uint8Array.from([1, 2, 3, 0]),
    data: new Uint8Array(4),
    tileEntities: [],
    warnings: [],
  };
  const view = (slice: object, hidden: string[] = [], highlight: string | null = null) => ({
    slice: { enabled: false, axis: 'y' as const, value: 0, isolate: false, ...slice },
    hidden: new Set(hidden),
    highlight,
  });

  it('shows every block without a slice, hides what is cut off, ghosts the rest when isolating', () => {
    expect([...computeVisibility(s, view({})).vis]).toEqual([1, 1, 1, 0]);
    expect([...computeVisibility(s, view({ enabled: true, value: 0 })).vis]).toEqual([1, 1, 0, 0]);
    const iso = computeVisibility(s, view({ enabled: true, value: 1, isolate: true }));
    expect([...iso.vis]).toEqual([2, 2, 1, 0]);
    expect(iso.hasGhost).toBe(true);
  });

  it('skips hidden kinds and ghosts what is not highlighted', () => {
    expect([...computeVisibility(s, view({}, ['2:0'])).vis]).toEqual([1, 0, 1, 0]);
    expect([...computeVisibility(s, view({}, [], '3:0')).vis]).toEqual([2, 2, 1, 0]);
  });
});

describe('tall blocks', () => {
  it('takes the air above the power transmitter as its upper part', () => {
    // A column: the transmitter (159:3), air, air; next to it stone (id 1) with air above.
    const s = { width: 2, length: 1, blocks: new Uint8Array([159, 1, 0, 0, 0, 0]), data: new Uint8Array(6) };
    s.data[0] = 3;
    expect([upperPart(s, 0, 1, 0), upperPart(s, 0, 2, 0), upperPart(s, 1, 1, 0), upperPart(s, 0, 0, 0)]).toEqual([
      true,
      false,
      false,
      false,
    ]);
    // A block put in that cell is itself.
    s.blocks[2] = 4;
    expect(upperPart(s, 0, 1, 0)).toBe(false);
  });
});

describe('translucent faces', () => {
  it('are drawn from far to near', () => {
    // Three unit quads facing Z at z = 1, 5 and 3.
    const quad = (z: number) => [0, 0, z, 1, 0, z, 1, 1, z, 0, 1, z];
    const centres = quadCentres(new Float32Array([...quad(1), ...quad(5), ...quad(3)]));
    const indices = new Uint32Array(18);
    sortQuads(centres, [0, 0, 10], [0, 0, -1], indices);
    // Looking towards −Z from z = 10: z = 1 is the farthest.
    expect([indices[0] / 4, indices[6] / 4, indices[12] / 4]).toEqual([0, 2, 1]);
    sortQuads(centres, [0, 0, -10], [0, 0, 1], indices);
    expect([indices[0] / 4, indices[6] / 4, indices[12] / 4]).toEqual([1, 2, 0]);
    expect(Array.from(indices.slice(0, 6))).toEqual([4, 5, 6, 4, 6, 7]);
  });

  it('are sorted again only when the view changes noticeably', () => {
    expect(viewChanged([0, 0, 0], [0, 0, 1], [0.2, 0, 0], [0, 0, 1])).toBe(false);
    expect(viewChanged([1, 0, 0], [0, 0, 1], [0, 0, 0], [0, 0, 1])).toBe(true);
    expect(viewChanged([0, 0, 0], [1, 0, 0], [0, 0, 0], [0, 0, 1])).toBe(true);
  });
});
