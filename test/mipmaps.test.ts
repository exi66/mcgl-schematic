import { describe, expect, it } from 'vitest';
import { halve } from '../src/render/mipmaps';

const pixels = (width: number, data: number[]) => ({ width, data: new Uint8ClampedArray(data) });

describe('atlas mip levels', () => {
  it('a texel is the mean of four, the colour only of their opaque part', () => {
    const from = pixels(2, [200, 100, 0, 255, 100, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
    const to = pixels(1, [0, 0, 0, 0]);
    halve(from, to, 0, 0, 2, 0, 0);
    expect([...to.data]).toEqual([150, 50, 0, 128]);
  });

  it('writes the halved square at the asked place and leaves the rest', () => {
    const from = pixels(
      4,
      Array.from({ length: 64 }, () => 80),
    );
    const to = pixels(
      2,
      Array.from({ length: 16 }, () => 0),
    );
    halve(from, to, 2, 2, 2, 1, 1);
    expect([...to.data]).toEqual([...Array.from({ length: 12 }, () => 0), 80, 80, 80, 80]);
  });
});
