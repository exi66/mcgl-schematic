import { describe, expect, it } from 'vitest';
import { blockTier, paletteColors } from '../src/plugins/mapart/core/color/palette';
import { DEFAULT_OFF, anyBlock, applyPreset, defaultBlock } from '../src/plugins/mapart/core/color/presets';

describe('mapart palette', () => {
  const colors = paletteColors();
  const blocks = colors.flatMap((c) => c.blocks);
  const of = (id: number, meta?: number) =>
    blocks.filter((b) => b.id === id && (meta === undefined || b.meta === meta));

  it('has colours, each with named blocks, no duplicate colour', () => {
    expect(colors.length).toBeGreaterThan(50);
    expect(new Set(colors.map((c) => c.rgb)).size).toBe(colors.length);
    for (const c of colors) expect(c.blocks.length).toBeGreaterThan(0);
  });

  it('orders the blocks of a colour from the best: plain, burning, expensive, dangerous, falling, out of reach', () => {
    for (const c of colors) {
      const tiers = c.blocks.map(blockTier);
      expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
    }
    expect(blockTier({ ...of(4)[0] })).toBe(0);
    expect(blockTier(of(35)[0])).toBe(1); // wool burns
    expect(blockTier(of(57)[0])).toBe(2); // diamond block is expensive
    expect(blockTier(of(46)[0])).toBe(3); // TNT
    expect(blockTier(of(12)[0])).toBe(4); // sand
    expect(blockTier(of(73)[0])).toBe(5); // redstone ore
  });

  it('marks blocks that burn, fall, explode, cost much and cannot be had', () => {
    for (const b of of(35)) expect(b.burning).toBe(true); // wool
    for (const b of of(1, 0)) expect(b.burning).toBe(false); // stone
    for (const id of [12, 13, 132]) for (const b of of(id)) expect(b.falling).toBe(true); // sand, gravel, uranium
    for (const id of [46, 130, 132]) for (const b of of(id)) expect(b.dangerous).toBe(true); // TNT, nuclear TNT, uranium
    for (const id of [73, 74, 16, 196]) for (const b of of(id)) expect(b.unavailable).toBe(true); // ores out of reach
    expect(of(14)[0].unavailable).toBe(false); // gold ore can be had
  });

  it('blocks of metals, gems, ores, nickel, meteorite, steel and the like are expensive; plain ones are not', () => {
    for (const id of [41, 57, 22, 195, 14, 15, 21, 56, 151, 225, 228, 178, 169, 131, 161, 214, 7, 231]) {
      expect(of(id).length).toBeGreaterThan(0);
      for (const b of of(id)) expect(b.expensive).toBe(true);
    }
    expect(of(42, 0)[0].expensive).toBe(true); // iron block
    expect(of(42, 6)[0].expensive).toBe(true); // titanium
    expect(of(45, 1)[0].expensive).toBe(true); // silicate brick
    expect(of(45, 0)[0].expensive).toBe(false); // red brick
    // meteorite, nickel and limestone are listed by id, not found by name
    for (const [id, meta] of [
      [1, 7],
      [1, 8],
      [118, 6],
      [118, 7],
      [179, 0],
      [179, 1],
    ]) {
      expect(of(id, meta)[0].expensive).toBe(true);
    }
    for (const [id, meta] of [
      [1, 0],
      [118, 0],
      [179, 2],
      [179, 8],
    ])
      expect(of(id, meta)[0].expensive).toBe(false);
    for (const id of [4, 5, 35, 182]) expect(of(id)[0].expensive).toBe(false); // cobblestone, planks, wool, concrete
  });

  it('the default leaves out everything dangerous, expensive, burning, falling or out of reach', () => {
    let on = 0;
    let off = 0;
    for (const c of colors) {
      const b = defaultBlock(c);
      if (b) {
        on++;
        expect([b.dangerous, b.expensive, b.burning, b.falling, b.unavailable]).toEqual([
          false,
          false,
          false,
          false,
          false,
        ]);
      } else if (!DEFAULT_OFF.has(c.key)) {
        off++;
        // no plain block of the colour: every one has a mark
        for (const x of c.blocks)
          expect(x.dangerous || x.expensive || x.burning || x.falling || x.unavailable).toBe(true);
      }
    }
    expect(on).toBeGreaterThan(50);
    expect(off).toBeGreaterThan(0);
  });

  it('every colour switched off by hand is a colour of the palette', () => {
    const keys = new Set(colors.map((c) => c.key));
    for (const key of DEFAULT_OFF) expect(keys).toContain(key);
  });

  it('a colour that is off by default is built of its best block when it is switched on', () => {
    const c = colors.find((x) => !defaultBlock(x) && x.blocks.some((b) => !b.unavailable))!;
    expect(c).toBeDefined();
    const best = anyBlock(c);
    expect(best.unavailable).toBe(false);
    expect(best).toBe(c.blocks.find((b) => !b.unavailable));
  });

  it('presets: "any" is every colour that can be had, a block preset is only that block', () => {
    const any = applyPreset('any', colors);
    for (const c of colors) expect(any.colors[c.key]).toBe(c.blocks.some((b) => !b.unavailable));
    const steps = applyPreset('steps', colors);
    expect(Object.values(steps.colors).filter(Boolean).length).toBe(16);
    for (const key of Object.keys(steps.blocks)) expect(steps.blocks[key].startsWith('121:')).toBe(true);
    expect(applyPreset('default', colors)).toEqual({ colors: {}, blocks: {} });
  });
});
