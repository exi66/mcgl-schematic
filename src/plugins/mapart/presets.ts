import { blockKey, type PaletteBlock, type PaletteColor } from './palette';

// Presets of the block palette: which colours are on and which block is built for each.

export type PresetId = 'default' | 'steps' | 'concrete' | 'any';

/** `blockId`: only the blocks with this id (every colour that has one is on, built of it). */
export const PRESETS: readonly { id: PresetId; blockId?: number }[] = [
  { id: 'default' },
  { id: 'steps', blockId: 121 }, // coloured double steps
  { id: 'concrete', blockId: 182 }, // coloured concrete
  { id: 'any' },
];

/**
 * The block built for a colour in the default preset: a plain one. Anything dangerous, expensive, burning, falling or
 * out of reach is left out, and a colour that has no plain block is off until the user switches it on (it is then
 * built of its best block, see `anyBlock`).
 */
export function defaultBlock(c: PaletteColor): PaletteBlock | undefined {
  return c.blocks.find((b) => !b.dangerous && !b.expensive && !b.burning && !b.falling && !b.unavailable);
}

/** Any block that can be had, the best first; the colour's first block when none can. */
export function anyBlock(c: PaletteColor): PaletteBlock {
  return c.blocks.find((b) => !b.unavailable) ?? c.blocks[0];
}

/** The colours switched on or off and the blocks picked, for the settings. */
export function applyPreset(
  id: PresetId,
  colors: readonly PaletteColor[],
): { colors: Record<string, boolean>; blocks: Record<string, string> } {
  const preset = PRESETS.find((p) => p.id === id);
  if (preset?.blockId !== undefined) {
    const on: Record<string, boolean> = {};
    const blocks: Record<string, string> = {};
    for (const c of colors) {
      const block = c.blocks.find((b) => b.id === preset.blockId);
      on[c.key] = block !== undefined;
      if (block) blocks[c.key] = blockKey(block);
    }
    return { colors: on, blocks };
  }
  // Any block that can be had: colours that only have blocks out of reach stay off.
  if (id === 'any') {
    return { colors: Object.fromEntries(colors.map((c) => [c.key, c.blocks.some((b) => !b.unavailable)])), blocks: {} };
  }
  return { colors: {}, blocks: {} };
}
