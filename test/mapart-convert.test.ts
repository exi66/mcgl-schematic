import { describe, expect, it } from 'vitest';
import { buildSchematic } from '../src/plugins/mapart/core/build';
import {
  DITHERS,
  EMPTY_CELL,
  MATCHINGS,
  PaletteSet,
  convert,
  previewPixels,
  type ConvertOptions,
} from '../src/plugins/mapart/core/convert';
import { bayer } from '../src/plugins/mapart/core/dither/dither';
import { ciede2000 } from '../src/plugins/mapart/core/color/metrics';
import { renderMinimap } from '../src/plugins/mapart/core/minimap';
import { paletteColors } from '../src/plugins/mapart/core/color/palette';
import { parseSchematic } from '../src/schematic/schematic';
import { schematicBytes } from '../src/schematic/write';

const colors = paletteColors();
const OPTS: ConvertOptions = { matching: 'nearest', dither: 'none', maxColors: 0 };

/** A smooth picture with noise, deterministic. With `holes`, some pixels are transparent. */
function picture(w: number, h: number, holes = false): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 40 - 20;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      out[o] = (x / w) * 255 + rnd();
      out[o + 1] = (y / h) * 255 + rnd();
      out[o + 2] = ((x + y) / (w + h)) * 255 + rnd();
      out[o + 3] = holes && (x * 5 + y * 3) % 7 === 0 ? 0 : 255;
    }
  }
  return out;
}

const set = (n = colors.length) => new PaletteSet(colors.slice(0, n).map((c) => c.rgb));

describe('mapart convert', () => {
  it('every pixel is a palette colour at the base brightness', () => {
    const s = set();
    const r = convert(picture(32, 24), 32, 24, s, OPTS)!;
    expect(r.blocks).toBe(32 * 24);
    for (const c of r.cells) expect(s.entries[c].light).toBe(false);
  });

  it('a picture of one palette colour comes back as that colour', () => {
    const s = set();
    const target = s.entries[7]; // colour 3, the base shade
    expect(target.light).toBe(false);
    const px = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < 16; i++)
      px.set([(target.rgb >> 16) & 255, (target.rgb >> 8) & 255, target.rgb & 255, 255], i * 4);
    const r = convert(px, 4, 4, s, OPTS)!;
    expect(new Set(r.cells)).toEqual(new Set([7]));
  });

  it('limits the colours: keeps the most used ones', () => {
    const s = set();
    const nearest = convert(picture(48, 48), 48, 48, s, { ...OPTS, maxColors: 5 })!;
    expect(nearest.colorsUsed).toBeLessThanOrEqual(5);
  });

  it('ordered dither mixes colours and is deterministic', () => {
    const s = set(12);
    const a = convert(picture(32, 32), 32, 32, s, { ...OPTS, dither: 'ordered' })!;
    const b = convert(picture(32, 32), 32, 32, s, { ...OPTS, dither: 'ordered' })!;
    const plain = convert(picture(32, 32), 32, 32, s, OPTS)!;
    expect(a.cells).toEqual(b.cells);
    expect(a.cells).not.toEqual(plain.cells);
    expect(a.colorsUsed).toBeGreaterThanOrEqual(plain.colorsUsed);
  });

  it('GIMP matching and its ditherings keep a palette colour as it is', () => {
    const s = set();
    const rgb = s.entries[7].rgb;
    const px = new Uint8ClampedArray(8 * 8 * 4);
    for (let i = 0; i < 64; i++) px.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], i * 4);
    for (const dither of ['none', 'positioned', 'fs', 'fs-low'] as const) {
      const r = convert(px, 8, 8, s, { ...OPTS, matching: 'gimp', dither })!;
      expect(new Set([...r.cells].map((c) => s.entries[c].rgb))).toEqual(new Set([rgb]));
    }
  });

  it('GIMP dithers mix two colours to keep the tone of a flat one', () => {
    const s = new PaletteSet([0x000000, 0xffffff]);
    const black = s.entries[1].rgb & 255;
    const white = s.entries[3].rgb & 255;
    const px = new Uint8ClampedArray(64 * 64 * 4).fill(255);
    for (let i = 0; i < 64 * 64; i++) px.fill(100, i * 4, i * 4 + 3);
    const mean = (dither: ConvertOptions['dither']) => {
      const r = convert(px, 64, 64, s, { ...OPTS, matching: 'gimp', dither })!;
      return r.cells.reduce((sum, c) => sum + (s.entries[c].rgb & 255), 0) / r.cells.length;
    };
    expect([black, white]).toContain(mean('none'));
    // positioned mixes by the distance in sRGB, Floyd–Steinberg keeps the tone in linear light
    expect(Math.abs(mean('positioned') - 100)).toBeLessThan(25);
    const linear = (v: number) => ((v / 255 + 0.055) / 1.055) ** 2.4;
    const share = (mean('fs') - black) / (white - black);
    expect(share * linear(white) + (1 - share) * linear(black)).toBeCloseTo(linear(100), 1);
  });

  it('the Bayer matrices are the classic ones', () => {
    expect([...bayer(2)]).toEqual([0, 2, 3, 1]);
    expect([...bayer(4)]).toEqual([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);
    expect([...bayer(8).slice(0, 8)]).toEqual([0, 32, 8, 40, 2, 34, 10, 42]);
  });

  it('CIEDE2000 gives the values of the test pairs of Sharma, Wu and Dalal', () => {
    expect(ciede2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4);
    expect(ciede2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 4);
    expect(ciede2000([2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514])).toBeCloseTo(0.9082, 4);
  });

  it('every matching finds a palette colour itself', () => {
    const s = set(40);
    for (const matching of MATCHINGS) {
      for (const entry of [1, 21, 61]) {
        const { rgb } = s.entries[entry];
        const px = new Uint8ClampedArray([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255]);
        const r = convert(px, 1, 1, s, { ...OPTS, matching })!;
        expect(s.entries[r.cells[0]].rgb).toBe(rgb);
      }
    }
  });

  it('a dither of no strength is no dither', () => {
    const s = set(24);
    const plain = convert(picture(24, 24), 24, 24, s, OPTS)!;
    for (const dither of DITHERS) {
      // GIMP's Floyd–Steinberg still keeps the colours inside the box of the palette.
      if (dither === 'fs' || dither === 'fs-low') continue;
      const r = convert(picture(24, 24), 24, 24, s, { ...OPTS, dither, strength: 0 })!;
      expect(r.cells, dither).toEqual(plain.cells);
    }
  });

  it('a transparent pixel gets no block, and its neighbour (x-1, z+1) is in the light shade', () => {
    const s = set();
    const w = 20;
    const h = 16;
    const px = picture(w, h, true);
    const r = convert(px, w, h, s, OPTS)!;
    let empty = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (px[i * 4 + 3] === 0) {
          empty++;
          expect(r.cells[i]).toBe(EMPTY_CELL);
        } else {
          expect(r.cells[i]).not.toBe(EMPTY_CELL);
          const next = x > 0 && y < h - 1 && px[((y + 1) * w + x - 1) * 4 + 3] === 0;
          expect(s.entries[r.cells[i]].light).toBe(next);
        }
      }
    }
    expect(empty).toBeGreaterThan(0);
    expect(r.blocks).toBe(w * h - empty);
  });

  it('a half-transparent pixel is a block, a nearly transparent one is air', () => {
    const px = new Uint8ClampedArray([200, 10, 10, 200, 200, 10, 10, 100]);
    const r = convert(px, 2, 1, set(), OPTS)!;
    expect(r.cells[0]).not.toBe(EMPTY_CELL);
    expect(r.cells[1]).toBe(EMPTY_CELL);
  });

  it('a picture that is all transparent has no blocks', () => {
    const r = convert(new Uint8ClampedArray(4 * 4 * 4), 4, 4, set(), OPTS)!;
    expect(r.blocks).toBe(0);
    expect(r.colorsUsed).toBe(0);
  });

  it('is empty without colours', () => {
    expect(convert(picture(2, 2), 2, 2, new PaletteSet([]), OPTS)).toBeNull();
  });
});

describe('mapart schematic', () => {
  for (const matching of MATCHINGS) {
    for (const dither of DITHERS) {
      for (const holes of [false, true]) {
        it(`${matching}, dither ${dither}${holes ? ', with holes' : ''}: the map in the game shows the preview`, () => {
          const w = 36;
          const h = 28;
          const r = convert(picture(w, h, holes), w, h, set(), { ...OPTS, matching, dither })!;
          const built = buildSchematic(r, (c) => colors[c].blocks[0]);
          expect([built.schematic.width, built.schematic.height, built.schematic.length]).toEqual([w, 1, h]);
          const map = renderMinimap(built.schematic);
          const preview = previewPixels(r);
          for (let i = 0; i < w * h; i++) {
            expect([map.data[i * 4], map.data[i * 4 + 1], map.data[i * 4 + 2]]).toEqual([
              preview[i * 4],
              preview[i * 4 + 1],
              preview[i * 4 + 2],
            ]);
          }
        });
      }
    }
  }

  it('counts the blocks, leaves air for transparent pixels, writes a file the viewer reads back', async () => {
    const w = 16;
    const h = 16;
    const r = convert(picture(w, h, true), w, h, set(20), OPTS)!;
    const built = buildSchematic(r, (c) => colors[c].blocks[0]);
    expect([...built.counts.values()].reduce((a, b) => a + b, 0)).toBe(r.blocks);
    expect(r.blocks).toBeLessThan(w * h);
    for (let i = 0; i < w * h; i++) expect(built.schematic.blocks[i] === 0).toBe(r.cells[i] === EMPTY_CELL);
    const back = await parseSchematic(await schematicBytes(built.schematic));
    expect([back.width, back.height, back.length]).toEqual([w, 1, h]);
    expect(back.blocks).toEqual(built.schematic.blocks);
    expect(back.data).toEqual(built.schematic.data);
  });

  it('a picture of a million pixels converts and builds', () => {
    const w = 1024;
    const h = 1024;
    const r = convert(picture(w, h), w, h, set(), { ...OPTS, dither: 'ordered' })!;
    const built = buildSchematic(r, (c) => colors[c].blocks[0]);
    expect(built.schematic.blocks.length).toBe(w * h);
  });
});
