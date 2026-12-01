import { describe, expect, it } from 'vitest';
import { floorCell, rayAtHeight, rayHitsBox } from '../src/render/pick';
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
