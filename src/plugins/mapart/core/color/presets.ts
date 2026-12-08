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
 * Colours (keys of the palette) that have a plain block but are still off in the default preset: patterned, decorative
 * and awkward to get blocks. The comment names the block of the colour.
 */
export const DEFAULT_OFF: ReadonlySet<string> = new Set([
  // Planks with patterns and straw.
  '262625', // cobweb
  '3b3b3b', // smooth black
  '3d3d3d', // witch
  '494948', // black
  '996843', // skull
  '6e5333', // ghost
  '896939', // vampire
  'bca772', // bat
  'b5a36f', // pumpkin
  '50441f', // straw
  // Mob heads.
  '453d34', // spider
  '989898', // skeleton
  '3e6531', // zombie
  '54a34c', // creeper
  // Metal sheets and industrial blocks.
  '513628', // rusty iron
  '614632', // rusty plates
  '62432f', // support profile
  '5e4332', // checker plate "lentil"
  '5f4737', // checker plate "grain"
  '4b372b', // ventilation grate
  'ffc69b', // hazard stripes (42:5)
  '969306', // hazard stripes (42:4)
  // Machines and lamps.
  '414141', // anvil
  '7e7d7c', // sluice
  '6e452a', // workbench
  '7b4e33', // glowstone lamp
  'c29866', // active glowstone lamp
  'e1e1e1', // LCD pixel
  '7a7572', // digit
  // Natural blocks.
  '52423e', // magma
  '6d6266', // mycelium
  '4f3b2e', // soul sand
  '7d7d7d', // cracked stone brick
  '8a8e82', // mossy stone brick
  '8d9b8d', // mossy cobblestone
  '7e8620', // melon
]);

/**
 * The block built for a colour in the default preset: a plain one. Anything dangerous, expensive, burning, falling or
 * out of reach is left out, and so are the colours of `DEFAULT_OFF`. A colour without such a block is off until the user
 * switches it on (it is then built of its best block, see `anyBlock`).
 */
export function defaultBlock(c: PaletteColor): PaletteBlock | undefined {
  if (DEFAULT_OFF.has(c.key)) return undefined;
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
