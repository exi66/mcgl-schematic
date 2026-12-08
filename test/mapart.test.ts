import { describe, expect, it } from 'vitest';
import { blockColor, brightnessLevels } from '../src/plugins/mapart/core/color/colors';
import { renderMinimap } from '../src/plugins/mapart/core/minimap';
import type { Schematic } from '../src/schematic/schematic';

/** A schematic from layers: `layers[y]` is a list of rows (z), each a list of block ids (x). */
function make(layers: number[][][]): Schematic {
  const height = layers.length;
  const length = layers[0].length;
  const width = layers[0][0].length;
  const blocks = new Uint8Array(width * height * length);
  layers.forEach((rows, y) =>
    rows.forEach((row, z) => row.forEach((id, x) => (blocks[(y * length + z) * width + x] = id))),
  );
  return { width, height, length, blocks, data: new Uint8Array(blocks.length), tileEntities: [], warnings: [] };
}

const STONE = 1;
const WATER = 9;
const PLANT = 31;
const pixel = (s: Schematic, x: number, z: number) => {
  const img = renderMinimap(s);
  const o = (z * img.width + x) * 4;
  return (img.data[o] << 16) | (img.data[o + 1] << 8) | img.data[o + 2];
};

describe('mapart colours', () => {
  it('knows the client table', () => {
    expect(blockColor(STONE, 0)).toEqual({ rgb: 0x797979, opacity: 1 });
    expect(blockColor(WATER, 0).opacity).toBeCloseTo(0.535);
    expect(blockColor(PLANT, 0).opacity).toBe(0);
    expect(blockColor(0, 0).opacity).toBe(0);
    // metadata: granite is not stone
    expect(blockColor(STONE, 1).rgb).not.toBe(blockColor(STONE, 0).rgb);
    // grass has the default tint, no biome
    expect(blockColor(2, 0).rgb).toBe(0x7cbd6b);
  });

  it('brightness levels: the chroma stays, 15 is the colour itself, brighter up the scale', () => {
    const levels = brightnessLevels(0x797979);
    for (const shift of [16, 8, 0]) expect(Math.abs(((levels[15] >> shift) & 255) - 0x79)).toBeLessThanOrEqual(1);
    for (let n = 1; n < 16; n++) expect(levels[n] & 255).toBeGreaterThanOrEqual(levels[n - 1] & 255);
  });
});

describe('minimap', () => {
  it('a flat column uses level 12', () => {
    const s = make([[[STONE]]]);
    expect(pixel(s, 0, 0)).toBe(brightnessLevels(blockColor(STONE, 0).rgb)[12]);
  });

  it('the slope toward (x-1, z+1): a lower neighbour lights up, a higher one darkens', () => {
    const level = (n: number) => brightnessLevels(blockColor(STONE, 0).rgb)[n];
    // heights[z][x]: a column of stone of that height
    const towers = (heights: number[][]) =>
      make(
        Array.from({ length: Math.max(...heights.flat()) }, (_, y) =>
          heights.map((row) => row.map((h) => (y < h ? STONE : 0))),
        ),
      );
    const lower = towers([
      [1, 3],
      [1, 1],
    ]);
    expect(pixel(lower, 1, 0)).toBe(level(14)); // (0,1) is lower than (1,0)
    expect(pixel(lower, 0, 1)).toBe(level(12)); // (-1,2) is outside: no slope
    const higher = towers([
      [1, 1],
      [3, 1],
    ]);
    expect(pixel(higher, 1, 0)).toBe(level(7)); // (0,1) is higher than (1,0)
  });

  it('plants are not on the map, empty columns are black', () => {
    const s = make([[[STONE, 0]], [[STONE, 0]], [[PLANT, 0]]]);
    expect(pixel(s, 0, 0)).toBe(brightnessLevels(blockColor(STONE, 0).rgb)[12]);
    expect(pixel(s, 1, 0)).toBe(0);
  });

  it('water over stone: the layers blend, the first colour is taken whole', () => {
    const s = make([[[STONE]], [[STONE]], [[WATER]]]);
    const water = brightnessLevels(blockColor(WATER, 0).rgb)[12];
    const stone = brightnessLevels(blockColor(STONE, 0).rgb)[12];
    const rest = 1 - blockColor(WATER, 0).opacity;
    const ch = (c: number, shift: number) => (c >> shift) & 255;
    const expected = [16, 8, 0].map((sh) => Math.min(255, Math.trunc(ch(water, sh) + rest * ch(stone, sh))));
    expect(pixel(s, 0, 0)).toBe((expected[0] << 16) | (expected[1] << 8) | expected[2]);
  });
});
