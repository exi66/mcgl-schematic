// Colours the client takes from the biome (grass, leaves, vines). A schematic has no biome data, so blocks use the
// colour the client shows for them in the inventory: its colour map sampled at temperature 0.5 and humidity 1.
export type Rgb = [number, number, number];

/** 0xRRGGBB as the client keeps colours → 0..1 channels. */
export const rgb = (hex: number): Rgb => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

/** Grass, tall grass and the top of a grass block. */
export const GRASS_TINT: Rgb = rgb(0x7cbd6b);
/** Leaves and vines. */
export const FOLIAGE_TINT: Rgb = rgb(0x5bab46);
/** Spruce and birch leaves have fixed colours. */
export const SPRUCE_TINT: Rgb = rgb(0x619961);
export const BIRCH_TINT: Rgb = rgb(0x80a755);
