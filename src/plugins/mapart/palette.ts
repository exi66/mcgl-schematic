import { hasOwnItem, itemInfo } from '../../blocks/iteminfo';
import table from './colors.json';
import { toOklab } from './oklab';

// Blocks a map can be built of, grouped by their colour on the map: blocks with the same colour are
// interchangeable, the user picks one block per colour (and can switch a colour off).

/**
 * Ids of the blocks that can be used: full opaque cubes (they hide what is under them, so the map shows exactly their
 * colour) that are not containers. Taken from the game's block classes.
 */
const SOLID_IDS = [
  1, 2, 3, 4, 5, 7, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 35, 41, 42, 43, 45, 46, 47, 48, 49, 56, 57, 58, 73, 74,
  80, 82, 86, 87, 88, 91, 100, 103, 110, 117, 118, 119, 121, 124, 125, 130, 131, 132, 133, 134, 137, 139, 145, 150, 151,
  153, 157, 161, 169, 178, 179, 181, 182, 186, 195, 196, 200, 201, 205, 210, 214, 216, 217, 225, 228, 231, 232, 239,
  242, 244, 245, 252,
];
/** Blocks that fall without support (sand, gravel, powders): they need something under them. */
const FALLING_IDS = new Set([12, 13, 132, 181]);

/** "id" (every metadata) or "id:meta". */
type BlockSet = ReadonlySet<string>;
const inSet = (set: BlockSet, id: number, meta: number) => set.has(String(id)) || set.has(`${id}:${meta}`);

/**
 * Blocks that are expensive to get in survival. When a colour can be built of several blocks, an expensive one is
 * picked last; with no other block it is still built. Add blocks here.
 */
const EXPENSIVE: BlockSet = new Set<string>([
  ...Array.from({ length: 15 }, (_, i) => `45:${i + 1}`), // coloured silicate bricks (45:0 is the red brick)
  // Blocks of metals and gems.
  '41', // gold
  '57', // diamond
  '22', // lapis lazuli
  '195', // emerald, plain and patterned
  ...[0, 1, 2, 3, 6].map((meta) => `42:${meta}`), // iron, bronze, copper, tin, titanium (4 and 5 are hazard stripes)
  // Ores (the ones that can be had; see UNAVAILABLE).
  '14', // gold
  '15', // iron, copper, tin, meteorite
  '21', // lapis lazuli
  '56', // diamond
  '151', // nickel
  '228', // lead
  // Meteorite, nickel and limestone (the ores of these are above).
  '1:7', // meteorite stone
  '1:8', // smooth meteorite
  '118:6', // meteorite brick
  '118:7', // meteorite cobblestone
  '179:0', // technical nickel
  '179:1', // polished nickel
  '225', // limestone, all kinds
  // Industrial and rare blocks.
  '178', // steel, thermal insulation
  '169', // lead plate
  '131', // nuclear synthesizer
  '161', // plutonium
  '214', // end stone
  '7', // bedrock
  '231', // protective field: made by another block, and needs two layers
]);
/**
 * Blocks that are dangerous to build of (they explode): never picked by themselves, a colour that has only such
 * blocks is off until the user picks one.
 */
const DANGEROUS: BlockSet = new Set(['46', '130', '132']); // TNT, nuclear TNT, uranium

/** Blocks that cannot be had in survival: never picked, even when the colour has nothing else. */
const UNAVAILABLE: BlockSet = new Set(['73', '74', '16', '196']); // redstone ore, coal ore, emerald ore

/** Blocks that burn (the game's fire table): wool, planks, logs, leaves, TNT, bookshelves… A fire spoils a map of them. */
const BURNING_IDS = new Set([
  5, 17, 18, 31, 35, 46, 47, 53, 85, 106, 143, 144, 145, 146, 148, 162, 163, 164, 165, 166, 186, 201, 210, 219, 234,
]);

type Entry = readonly [number, number] | readonly [number, number, Record<string, readonly [number, number]>];
const COLORS = table as unknown as Record<string, Entry>;

export interface PaletteBlock {
  id: number;
  meta: number;
  name: string;
  /** Falls without support. */
  falling: boolean;
  /** Burns. */
  burning: boolean;
  /** Expensive to get in survival. */
  expensive: boolean;
  /** Explodes. */
  dangerous: boolean;
  /** Cannot be had in survival. */
  unavailable: boolean;
}

export interface PaletteColor {
  /** Stable key: the colour as hex. */
  key: string;
  /** 0xRRGGBB, the colour of the block on the map at the base brightness. */
  rgb: number;
  /** Blocks of this colour, the preferred first. */
  blocks: PaletteBlock[];
}

/**
 * How good a block is to build with, lower is better: 0 a plain block, 1 burns, 2 expensive, 3 dangerous, 4 falls
 * (needs support), 5 cannot be had. The blocks of a colour are ordered by it.
 */
export const blockTier = (b: PaletteBlock): number =>
  b.unavailable ? 5 : b.falling ? 4 : b.dangerous ? 3 : b.expensive ? 2 : b.burning ? 1 : 0;

export const blockKey = (b: Pick<PaletteBlock, 'id' | 'meta'>) => `${b.id}:${b.meta}`;

/** The colours a map can have, every colour with the blocks that show it. Greys first (dark to light), then by hue. */
export function paletteColors(): PaletteColor[] {
  const groups = new Map<number, PaletteBlock[]>();
  for (const id of SOLID_IDS) {
    const e = COLORS[id];
    if (!e) continue;
    const variants: [number, number, number][] = [[0, e[0], e[1]]];
    for (const [m, v] of Object.entries(e[2] ?? {})) variants.push([Number(m), v[0], v[1]]);
    for (const [meta, rgb, opacity] of variants) {
      if (opacity !== 1 || rgb === 0) continue;
      if (meta !== 0 && !hasOwnItem(id, meta)) continue;
      const name = itemInfo(id, meta)?.[0];
      if (!name) continue;
      const list = groups.get(rgb) ?? [];
      list.push({
        id,
        meta,
        name,
        falling: FALLING_IDS.has(id),
        burning: BURNING_IDS.has(id),
        expensive: inSet(EXPENSIVE, id, meta),
        dangerous: inSet(DANGEROUS, id, meta),
        unavailable: inSet(UNAVAILABLE, id, meta),
      });
      groups.set(rgb, list);
    }
  }
  const colors: PaletteColor[] = [];
  for (const [rgb, blocks] of groups) {
    // The best blocks first (see `blockTier`), then the lower ids (the common blocks).
    blocks.sort((a, b) => blockTier(a) - blockTier(b) || a.id - b.id || a.meta - b.meta);
    colors.push({ key: rgb.toString(16).padStart(6, '0'), rgb, blocks });
  }
  const order = (c: PaletteColor) => {
    const [l, a, b] = toOklab(c.rgb);
    const chroma = Math.hypot(a, b);
    return chroma < 0.03 ? [0, l] : [1, Math.atan2(b, a)];
  };
  return colors.sort((x, y) => {
    const [gx, vx] = order(x);
    const [gy, vy] = order(y);
    return gx - gy || vx - vy;
  });
}
