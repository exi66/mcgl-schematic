// Block pool: id/meta → name, render kind and textures. The single source of truth for blocks.
// Names shown to the user come from the game's item info (iteminfo.ts) when it has them.
// Texture numbers are slots of public/assets/terrain.png (see src/render/atlas.ts), taken from the game client.

import { hasOwnItem, itemInfo } from './iteminfo';
import { box, FULL, NO_ROT, type Bounds, type UvRot } from '../render/faces';
import { BIRCH_TINT, FOLIAGE_TINT, GRASS_TINT, rgb, SPRUCE_TINT, type Rgb } from '../render/biome';
import { gateBoxes } from '../render/special';
import { STAIRS } from '../render/stairs';
import type { Voxels } from '../render/mesher';

/** Sides as in the game: 0 bottom (−Y), 1 top (+Y), 2 −Z, 3 +Z, 4 −X, 5 +X. */
export type Side = 0 | 1 | 2 | 3 | 4 | 5;

export type RenderKind =
  | 'cube' // full block, textures per side/meta
  | 'fluid'
  | 'redstoneWire' // 55
  | 'electricWire' // 170
  | 'torch' // 75/76
  | 'lever' // 69
  | 'repeater' // 93/94
  | 'piston' // 29/33
  | 'superconductor' // 158: core + connectors to neighbours
  | 'lamp' // 138: light strip on the face given by meta
  | 'tube' // 172
  | 'fieldCube' // 229: translucent cube, no faces between neighbours
  | 'model' // XML model from public/assets/models
  | 'cauldron' // 211: vanilla cauldron (meta 1 — witch cauldron model)
  | 'transport' // 212 pipe, 209 node: frame + glass by connections (src/render/transport.ts)
  | 'wedge' // 233: a diagonal half-block (src/render/wedge.ts)
  | 'pane' // 102: a thin pane joined to its neighbours
  | 'cocoa' // 197
  | 'ladder' // 116 (src/render/special.ts)
  | 'vine' // 106
  | 'crops' // 59
  | 'lily' // 204
  | 'stem' // 104
  | 'cactus' // 81
  | 'sphere' // 149: sphere, cylinder, pyramid, cone (src/render/special.ts)
  | 'fire' // 51
  | 'boxes' // several boxes by the metadata and the neighbours: `boxes`
  | 'cross' // 38, 140: a plant of two crossed planes (src/render/plants.ts)
  | 'stairs' // 53: up to three boxes by the neighbouring stairs (src/render/stairs.ts)
  | 'bounded' // a box that depends on the meta (plates, button, trapdoors, panels): `bounds`
  | 'rail' // 27, 28, 66 (src/render/mechanisms.ts)
  | 'tripwireHook' // 198
  | 'tripwire' // 199
  | 'barrier' // 135: portal-like plate, 4 px thick, along the row of barriers
  | 'none'; // drawn by another block (piston head 34 is drawn by the piston base)

export type Pass = 'solid' | 'cutout' | 'translucent';

export type Group = 'base' | 'bak' | 'producer' | 'machines' | 'factory' | 'fluids';

export interface BlockDef {
  id: number;
  key: string; // name in the server code
  name: string; // Russian name
  group: Group;
  render: RenderKind;
  /** Texture slot for a side and metadata. */
  tex: (side: Side, meta: number) => number;
  /** Fully opaque full cube: hides neighbour faces (isOpaqueCube in the game). */
  opaque: boolean;
  pass: Pass;
  /** Fluid family for fluids. */
  fluid?: FluidKind;
  /** Meta-specific name override. */
  metaName?: (meta: number) => string | undefined;
  /** Model name per meta (render === 'model'); undefined → draw as cube. */
  model?: (meta: number) => string | undefined;
  /** The boxes of a `boxes` block by metadata and neighbours (a box may carry its own textures). */
  boxes?: (v: Voxels, x: number, y: number, z: number, meta: number) => BoxPart[];
  /** Biome colour of a side (grass, leaves): the face texture is multiplied by it. */
  tint?: (side: number, meta: number) => Rgb | undefined;
  /** A second, tinted texture over a side (the green fringe of a grass block). */
  overlay?: (side: number, meta: number) => { tex: number; tint: Rgb } | undefined;
  /** UV rotation per side by metadata (logs, quartz pillars: the texture turns with the block). */
  uvRot?: (meta: number) => UvRot;
  /** Box of a `bounded` block by metadata. */
  bounds?: (meta: number) => Bounds;
  /** Every model the block can show (for loading), when `model` alone does not list them. */
  models?: readonly string[];
  /**
   * Model picked by the neighbours (double chests): the model and a shift in blocks, or null when another block of
   * the pair draws it. Replaces `model` when present.
   */
  place?: (v: Voxels, x: number, y: number, z: number, meta: number) => ModelPlace | null;
  /** Rotate the model by metadata like the client (2 → 180°, 4 → −90°, 5 → 90°). */
  rotateModel?: boolean;
  /** First slot of the edge texture of a `pane` (plus the meta). */
  edge?: number;
  /** The block a `stem` bends towards when grown (the pumpkin when absent). */
  fruit?: number;
  /** Colour for the legend / unknown fallback. */
  color: string;
}

/** One box of a `boxes` block; `tex` replaces the block's textures for this box. */
export type BoxPart = Bounds & { tex?: (side: number) => number; all?: boolean; rot?: UvRot };

export interface ModelPlace {
  model: string;
  /** Metadata that picks the rotation, when it is not the block's own meta (doors). */
  rotation?: number;
  /** Shift of the model from the block centre, in blocks (a double chest sits between its two blocks). */
  dx?: number;
  dz?: number;
}

export type FluidKind = 'water' | 'lava' | 'plasma' | 'oil';

const all = (t: number) => () => t;
const topBottom = (top: number, bottom: number, side: number) => (s: Side) => (s === 1 ? top : s === 0 ? bottom : side);

/**
 * Colour per meta that the client multiplies a block's texture by (the colour multiplier of the block class; the
 * integers are copied from it as they are).
 */
const palette = (hex: number[]): ((meta: number) => Rgb | undefined) => {
  const colors = hex.map(rgb);
  return (m) => colors[m];
};
// Brick 45: the texture is grey-white, the colour comes from the meta.
const BRICK_TINT = palette([
  16777215, 16777215, 16711680, 65280, 7357477, 255, 9189820, 3968688, 8421504, 4210752, 14388148, 8639516, 15197994,
  9419252, 11560152, 15113780, 11579568,
]);
// Toned glass 154.
const TONED_TINT = palette([
  6184542, 7357477, 16711680, 15113780, 15197994, 65280, 8639516, 9419252, 3968688, 255, 9189820, 11560152, 14388148,
  12698049, 15395562, 15395562,
]);
// Energy field 229 (past the table the client takes the first colour).
const FIELD_TINT = palette([
  65535, 7357477, 16711680, 15113780, 15197994, 65280, 8639516, 9419252, 3968688, 255, 9189820, 11560152, 14388148,
  12698049,
]);
// Double slab 121 and slab 122 of colour.
const COLOR_SLAB_TINT = palette([
  2236962, 16711680, 65280, 7357477, 255, 9189820, 3968688, 8421504, 4210752, 14388148, 8639516, 15197994, 9419252,
  11560152, 15113780, 16777215,
]);
// Coloured leaves 219 (all 16 metas) and 210 (the low 3 bits).
const LEAVES_TINT = palette([
  2293538, 8639516, 15197994, 15113780, 7357477, 3355443, 7829367, 11184810, 16777215, 9419252, 3968688, 4474111,
  9189820, 13450103, 16729156, 16752568,
]);
const LEAVES_LIVE_TINT = palette([7829367, 9419252, 9189820, 16729156, 16752568, 16777215, 15197994, 0]);

/** Sandstone 24 (the texture slots of one column: 944 top, 960+meta sides, 976 bottom). */
function sandstoneTex(s: number, m: number): number {
  if (m === 3 || m === 4 || m === 5) return 960 + m;
  if (s !== 1 && (s !== 0 || (m !== 1 && m !== 2)) && m !== 6) return s === 0 ? 976 : 960 + m;
  return 944;
}

/** Planks 5: oak 784 and the other kinds in three rows. */
function planksTex(m: number): number {
  if (m >= 1 && m <= 4) return 784 + m;
  if (m >= 5 && m <= 9) return 784 + 16 + m - 5;
  if (m >= 10 && m <= 14) return 784 + 32 + m - 10;
  return 784;
}

/** Stone slabs 44, 43 (double) and 99 (upper): the material by meta, taken from the blocks it is made of. */
function slabTex(s: number, m: number): number {
  switch (m) {
    case 0:
      return s > 1 ? 5 : 6;
    case 1:
      return s === 1 ? 944 : s === 0 ? 976 : 960;
    case 2:
      return 784;
    case 3:
      return 16;
    case 4:
      return 7;
    case 5:
      return 1008;
    case 6:
      return 277;
    case 7:
    case 8:
    case 9:
    case 10:
      return planksTex(m - 6);
    case 11:
      return 435;
    case 12:
      return 6;
    case 13:
      return 215;
    case 14:
      return sandstoneTex(s, 3);
    default:
      return 7;
  }
}

const defs: BlockDef[] = [];
function def(d: Omit<BlockDef, 'opaque' | 'pass'> & Partial<Pick<BlockDef, 'opaque' | 'pass'>>): void {
  defs.push({ opaque: d.render === 'cube', pass: 'solid', ...d });
}

// ── 4.1 Base and light ────────────────────────────────────────────────────────
def({ id: 4, key: 'cobblestone', name: 'Булыжник', group: 'base', render: 'cube', tex: all(16), color: '#7a7a7a' });
def({
  id: 138,
  key: 'lamp',
  name: 'Лампочка',
  group: 'base',
  render: 'lamp',
  tex: all(264),
  pass: 'cutout',
  color: '#f4e9a8',
});
def({ id: 89, key: 'glowStone', name: 'Светокамень', group: 'base', render: 'cube', tex: all(105), color: '#d9b25c' });
def({
  id: 20,
  key: 'glass',
  name: 'Стекло',
  group: 'base',
  render: 'cube',
  tex: (_s, m) => (m > 0 ? 912 + m : 912),
  opaque: false,
  pass: 'cutout',
  color: '#cfe8ef',
});

// ── 4.2 BAK ───────────────────────────────────────────────────────────────────
def({
  id: 42,
  key: 'blockSteel',
  name: 'Железный блок (ЖБ)',
  group: 'bak',
  render: 'cube',
  tex: (_s, m) => 832 + m,
  color: '#d8d8d8',
});
def({
  id: 158,
  key: 'superconductor',
  name: 'Сверхпроводник',
  group: 'bak',
  render: 'superconductor',
  tex: (_s, m) => (m >= 1 && m <= 3 ? 768 + m - 1 : 144),
  opaque: false,
  color: '#5b8bd6',
});
def({
  id: 79,
  key: 'ice',
  name: 'Лёд',
  group: 'bak',
  render: 'cube',
  tex: all(67),
  opaque: false,
  pass: 'translucent',
  color: '#9cc3f5',
});
def({
  id: 160,
  key: 'terminal',
  name: 'Терминал',
  group: 'bak',
  render: 'cube',
  tex: topBottom(313, 314, 314),
  color: '#4a6a7a',
});
def({
  id: 159,
  key: 'particlespray',
  name: 'Источник частиц',
  group: 'bak',
  render: 'model',
  tex: (s, m) => (m === 0 && (s === 0 || s === 1) ? 310 : 311),
  opaque: false,
  // Model by meta, as the client picks it (the tile entity type follows the meta). The meta is the type,
  // not a direction, so these models are not rotated.
  model: (m) => PARTICLESPRAY_MODELS[m],
  color: '#7c5fb0',
});
def({ id: 132, key: 'nuclearStone', name: 'Уран', group: 'bak', render: 'cube', tex: all(282), color: '#53c043' });
def({ id: 161, key: 'plutoniy', name: 'Плутоний', group: 'bak', render: 'cube', tex: all(500), color: '#3a3a3a' });
def({
  id: 226,
  key: 'generator',
  name: 'Генератор',
  group: 'bak',
  render: 'cube',
  tex: topBottom(299, 300, 300),
  color: '#8a6d3b',
});
def({
  id: 55,
  key: 'redstoneWire',
  name: 'Провод (редстоун)',
  group: 'bak',
  render: 'redstoneWire',
  tex: all(164),
  opaque: false,
  pass: 'cutout',
  color: '#b01010',
});
def({
  id: 137,
  key: 'gate',
  name: 'Шлюз',
  group: 'bak',
  render: 'cube',
  tex: (s, m) => (s === 0 || s === 1 ? 283 : m > 0 ? 263 : 262),
  color: '#6b8f4e',
});
def({
  id: 230,
  key: 'detector',
  name: 'Детектор',
  group: 'bak',
  render: 'cube',
  tex: (s, m) => (s === (m & 7) ? 316 : 315),
  color: '#59606b',
});
def({
  id: 33,
  key: 'pistonBase',
  name: 'Поршень',
  group: 'bak',
  render: 'piston',
  tex: pistonTex(107),
  opaque: false,
  color: '#a08455',
});
def({
  id: 29,
  key: 'pistonStickyBase',
  name: 'Липкий поршень',
  group: 'bak',
  render: 'piston',
  tex: pistonTex(106),
  opaque: false,
  color: '#8aa055',
});
def({
  id: 34,
  key: 'pistonExtension',
  name: 'Голова поршня',
  group: 'bak',
  render: 'none',
  tex: all(107),
  opaque: false,
  color: '#a08455',
});
def({
  id: 69,
  key: 'lever',
  name: 'Рычаг',
  group: 'bak',
  render: 'lever',
  tex: all(96),
  opaque: false,
  pass: 'cutout',
  color: '#6b5a3a',
});
def({
  id: 93,
  key: 'redstoneRepeater',
  name: 'Повторитель',
  group: 'bak',
  render: 'repeater',
  tex: repeaterTex(false),
  opaque: false,
  pass: 'cutout',
  color: '#9c9c9c',
});
def({
  id: 94,
  key: 'redstoneRepeater',
  name: 'Повторитель (включён)',
  group: 'bak',
  render: 'repeater',
  tex: repeaterTex(true),
  opaque: false,
  pass: 'cutout',
  color: '#c9a0a0',
});
def({
  id: 75,
  key: 'torchRedstone',
  name: 'Красный факел (выкл.)',
  group: 'bak',
  render: 'torch',
  tex: all(115),
  opaque: false,
  pass: 'cutout',
  color: '#6e2a2a',
});
def({
  id: 76,
  key: 'torchRedstone',
  name: 'Красный факел',
  group: 'bak',
  render: 'torch',
  tex: all(99),
  opaque: false,
  pass: 'cutout',
  color: '#e03030',
});

// ── 4.3 Uranium synthesizer and its structures ───────────────────────────────
def({
  id: 131,
  key: 'nuclearProducer',
  name: 'Синтезатор',
  group: 'producer',
  render: 'cube',
  tex: all(281),
  color: '#3f7f4f',
});
def({ id: 49, key: 'obsidian', name: 'Обсидиан', group: 'producer', render: 'cube', tex: all(37), color: '#1d1530' });
def({
  id: 177,
  key: 'redBlock',
  name: 'Блок редстоуна',
  group: 'producer',
  render: 'cube',
  tex: all(464),
  opaque: false,
  color: '#b31b1b',
});
def({
  id: 100,
  key: 'number',
  name: 'Цифра',
  group: 'producer',
  render: 'cube',
  tex: (_s, m) => (m === 15 ? 368 : 368 + (m < 10 ? m : m + 6)),
  color: '#e8e8e8',
});
def({
  id: 178,
  key: 'stealBlock',
  name: 'Стальной блок',
  group: 'producer',
  render: 'cube',
  tex: (_s, m) => (m === 1 ? 498 : m === 2 ? 58 : 497),
  color: '#8d99a6',
});
def({
  id: 179,
  key: 'nickelBlock',
  name: 'Никелевый блок',
  group: 'producer',
  render: 'cube',
  tex: (s, m) => (m === 1 ? 467 - 16 : m > 1 ? 928 + m : s === 0 ? 467 - 15 : s === 1 ? 468 : 467),
  color: '#b7b48f',
});
def({
  id: 129,
  key: 'counter',
  name: 'Счётчик',
  group: 'producer',
  render: 'cube',
  tex: (_s, m) => (m === 0 ? 368 : 368 + (m < 10 ? m : 0)),
  opaque: false,
  color: '#dcdcdc',
});
def({
  id: 231,
  key: 'efGenerator',
  name: 'Генератор энергополя',
  group: 'producer',
  render: 'cube',
  tex: topBottom(309, 310, 310),
  color: '#4d6fa8',
});
def({
  id: 135,
  key: 'barrier',
  name: 'Барьер',
  group: 'producer',
  render: 'barrier',
  tex: all(14),
  opaque: false,
  pass: 'translucent',
  color: '#7fb6ff',
});
def({
  id: 248,
  key: 'efBridge',
  name: 'Энергомост',
  group: 'producer',
  render: 'cube',
  tex: all(501),
  opaque: false,
  pass: 'translucent',
  color: '#86e0ff',
});
def({
  id: 229,
  key: 'energyField',
  name: 'Энергополе',
  group: 'producer',
  render: 'fieldCube',
  tex: all(496),
  tint: (_s, m) => FIELD_TINT(m) ?? FIELD_TINT(0),
  opaque: false,
  pass: 'translucent',
  color: '#6ad1ff',
});

// ── 4.4 Machines ──────────────────────────────────────────────────────────────
def({
  id: 170,
  key: 'electricWire',
  name: 'Электропровод',
  group: 'machines',
  render: 'electricWire',
  tex: all(164),
  opaque: false,
  pass: 'cutout',
  color: '#2a5bd7',
});
def({
  id: 171,
  key: 'pump',
  name: 'Насос',
  group: 'machines',
  render: 'model',
  tex: (s) => (s === 0 || s === 1 ? 433 : 449),
  opaque: false,
  model: () => 'pump',
  color: '#5a6d7a',
});
def({
  id: 172,
  key: 'tubeWire',
  name: 'Труба',
  group: 'machines',
  render: 'tube',
  tex: all(448),
  opaque: false,
  color: '#7d8c99',
});
def({
  id: 173,
  key: 'tank',
  name: 'Бак',
  group: 'machines',
  render: 'model',
  tex: (s) => (s === 0 || s === 1 ? 438 : 454),
  opaque: false,
  model: () => 'tank',
  color: '#6f8796',
});
def({
  id: 243,
  key: 'compressor',
  name: 'Компрессор',
  group: 'machines',
  render: 'cube',
  tex: topBottom(322, 321, 321),
  color: '#7a7f86',
});
def({
  id: 154,
  key: 'tonedGlass',
  name: 'Тонированное стекло',
  group: 'machines',
  render: 'cube',
  tex: all(276),
  tint: (_s, m) => TONED_TINT(m),
  opaque: false,
  pass: 'translucent',
  color: '#4c5a66',
});

// ── Factory ───────────────────────────────────────────────────────────────────
def({
  id: 61,
  key: 'stoneOvenIdle',
  name: 'Печь',
  group: 'factory',
  render: 'cube',
  tex: furnaceTex(false),
  color: '#6b6b6b',
});
def({
  id: 62,
  key: 'stoneOvenActive',
  name: 'Работающая печь',
  group: 'factory',
  render: 'cube',
  tex: furnaceTex(true),
  color: '#8a6b4b',
});
// Cauldron (item 380 places block 211): the vanilla cauldron shape — outer cube, inner walls and a floor.
// Meta 1 (witch cauldron) is a model; the client picks it by the fill level kept in the tile entity (empty, min,
// middle, full), which a schematic lacks, so the empty one is drawn.
def({
  id: 211,
  key: 'cauldron',
  name: 'Котёл',
  group: 'factory',
  render: 'cauldron',
  tex: (s) => (s === 1 ? 138 : s === 0 ? 155 : 154),
  opaque: false,
  pass: 'cutout',
  model: (m) => (m === 1 ? 'halloween/cauldron_empty' : undefined),
  color: '#3a3a3a',
});

// ── Mechanisms: the "Механизмы" tab of the item list ─────────────────────────
// Plain blocks: textures per side as the client gives them (note block 74, jukebox 74/75 top, ...).
def({
  id: 25,
  key: 'musicBlock',
  name: 'Музыкальный блок',
  group: 'machines',
  render: 'cube',
  tex: all(74),
  color: '#8a6a3a',
});
def({
  id: 84,
  key: 'jukebox',
  name: 'Проигрыватель',
  group: 'machines',
  render: 'cube',
  tex: (s) => (s === 1 ? 75 : 74),
  color: '#7a5a34',
});
// Builder block: a texture per side, no meta (bottom, top, −Z, +Z, −X, +X).
def({
  id: 115,
  key: 'builder',
  name: 'Блок строитель',
  group: 'machines',
  render: 'cube',
  tex: (s) => [236, 235, 231, 233, 232, 234][s],
  color: '#9a9aa5',
});
def({
  id: 133,
  key: 'lcdPixel',
  name: 'LCD пиксель',
  group: 'machines',
  render: 'cube',
  tex: all(624),
  color: '#d8d8d8',
});
def({
  id: 167,
  key: 'market',
  name: 'Ларёк',
  group: 'machines',
  render: 'cube',
  tex: (s) => (s === 1 ? 402 : 401),
  color: '#a8794a',
});
// Collector: the front is on the side picked by meta & 3 (2 → −Z, 0 → +Z, 1 → −X, 3 → +X).
def({
  id: 180,
  key: 'collector',
  name: 'Блок сборщик',
  group: 'machines',
  render: 'cube',
  tex: (s, m) => {
    if (s === 1) return 469;
    const f = m & 3;
    return (s === 2 && f === 2) || (s === 3 && f === 0) || (s === 4 && f === 1) || (s === 5 && f === 3) ? 470 : 453;
  },
  color: '#6f7480',
});
def({
  id: 192,
  key: 'box',
  name: 'Ящик',
  group: 'machines',
  render: 'cube',
  tex: all(274),
  opaque: false,
  color: '#a8794a',
});
def({
  id: 202,
  key: 'streetlight',
  name: 'Уличный фонарь',
  group: 'machines',
  render: 'cube',
  tex: all(296),
  opaque: false,
  pass: 'cutout',
  color: '#e8e0a8',
});
def({
  id: 244,
  key: 'redstoneLight',
  name: 'Светокаменная лампа',
  group: 'machines',
  render: 'cube',
  tex: all(211),
  color: '#8a6a4a',
});
def({
  id: 246,
  key: 'projection',
  name: 'Проектор',
  group: 'machines',
  render: 'cube',
  tex: (s) => (s === 1 ? 329 : 328),
  color: '#6f7480',
});
def({
  id: 247,
  key: 'radiator',
  name: 'Излучатель',
  group: 'machines',
  render: 'cube',
  tex: (s) => (s === 1 ? 362 : 363),
  color: '#7a8a9a',
});

// Stone slab 44: the lower half of a block; the material (and its texture) comes from the meta.
def({
  id: 44,
  key: 'stoneSlab',
  name: 'Каменный полублок',
  group: 'base',
  render: 'bounded',
  tex: slabTex,
  opaque: false,
  bounds: () => box(0, 0, 0, 1, 0.5, 1),
  color: '#9a9a9a',
});
// Wooden stairs 53 (planks); meta & 3 direction, & 4 upside down, & 8 a post.
def({
  id: 53,
  key: 'woodStairs',
  name: 'Деревянные ступеньки',
  group: 'base',
  render: 'stairs',
  tex: all(784), // the planks of block 5 (its meta 0)
  opaque: false,
  color: '#9a7a4a',
});

// Rose 38: a plant (render type 1), one texture for both metas.
def({
  id: 38,
  key: 'rose',
  name: 'Роза',
  group: 'base',
  render: 'cross',
  tex: all(12),
  opaque: false,
  pass: 'cutout',
  color: '#c03a3a',
});
// Large bush 140: two blocks tall — meta & 1 = 0 the lower half, 1 the upper one (the texture 16 slots up); meta >> 1
// picks the kind (0 bush, 1 peony, 2 dwarf palm).
def({
  id: 140,
  key: 'largeBush',
  name: 'Большой куст',
  group: 'base',
  render: 'cross',
  tex: (_s, m) => {
    const base = [348, 380, 381][m >> 1] ?? 348;
    return m & 1 ? base - 16 : base;
  },
  opaque: false,
  pass: 'cutout',
  color: '#4a8a3a',
});

// Render types without a block in the pool yet are shown by one example each (see BLOCKS.md, column "Тип").

// Stone half-block 233 (render type 102): a diagonal wedge by meta 0–15.
def({
  id: 233,
  key: 'halfBlock',
  name: 'Каменный полублок',
  group: 'base',
  render: 'wedge',
  tex: (s, m) => ((s === 1 && m >= 8 && m <= 11) || (s === 0 && m >= 12) ? 481 : 1),
  opaque: false,
  pass: 'cutout', // some faces are wound for either side
  color: '#8a8a8a',
});

/** UV rotation: `turned` sides rotate by `r` quarter turns. */
const turn = (turned: number[], r = 1): UvRot => {
  const rot: UvRot = [0, 0, 0, 0, 0, 0];
  for (const s of turned) rot[s] = r;
  return rot;
};

// Log 17 (oak; meta & 3 wood kind, meta >> 2: 0 upright, 1 along X, 2 along Z): the end texture on the cut faces.
const LOG_BARK = [20, 116, 117, 153];
const LOG_END = [21, 184, 185, 189];
def({
  id: 17,
  key: 'log',
  name: 'Дубовый ствол',
  group: 'base',
  render: 'cube',
  tex: (s, m) => {
    const kind = m & 3;
    const axis = m >> 2;
    const end = s < 2 ? axis === 0 : s < 4 ? axis === 1 : axis === 2;
    return end ? LOG_END[kind] : LOG_BARK[kind];
  },
  uvRot: (m) => {
    const axis = m >> 2;
    return axis === 1 ? [3, 0, 0, 0, 1, 1] : axis === 2 ? [1, 1, 1, 1, 0, 0] : NO_ROT;
  },
  color: '#6a5030',
});
// Quartz block 217 (meta 0 block, 1 chiseled, 2 pillar up, 3 pillar along X, 4 along Z).
def({
  id: 217,
  key: 'quartz',
  name: 'Кварц',
  group: 'base',
  render: 'cube',
  tex: (s, m) => {
    switch (m) {
      case 1:
        return 215 + (s < 2 ? 2 : 1);
      case 2:
        return 215 + (s < 2 ? 4 : 3);
      case 3:
        return 215 + (s !== 4 && s !== 5 ? 3 : 4);
      case 4:
        return 215 + (s !== 2 && s !== 3 ? 3 : 4);
      default:
        return 215;
    }
  },
  uvRot: (m) => (m === 3 ? turn([0, 1, 2, 3]) : m === 4 ? turn([4, 5]) : NO_ROT),
  color: '#e8e4dc',
});
// Snow layer 78: the height grows with meta (1/16 plus up to 15/16 over the 8 levels).
def({
  id: 78,
  key: 'snow',
  name: 'Снег',
  group: 'base',
  render: 'bounded',
  tex: all(66),
  opaque: false,
  bounds: (m) => box(0, 0, 0, 1, 0.0625 + 0.0625 * ((m * 15) / 16), 1),
  color: '#f0f4f8',
});
// Slime block 166: a small core inside a translucent shell.
def({
  id: 166,
  key: 'slimeBlock',
  name: 'Блок слизи',
  group: 'base',
  render: 'boxes',
  tex: all(608),
  opaque: false,
  pass: 'translucent',
  boxes: () => [{ ...box(0.25, 0.25, 0.25, 0.75, 0.75, 0.75), all: true }, FULL],
  color: '#6aba5a',
});
// Tile 113 (render type 131): meta 0 a 1/4 slab, 1 and 2 a lattice on the floor / the ceiling.
def({
  id: 113,
  key: 'tile',
  name: 'Плитка',
  group: 'base',
  render: 'boxes',
  tex: (s, m) => (m === 0 ? (s <= 1 ? 361 : 360) : 598),
  opaque: false,
  boxes: (_v, _x, _y, _z, m) => {
    if (m === 0) return [box(0, 0, 0, 1, 0.25, 1)];
    const y0 = m === 2 ? 0.875 : 0;
    const y1 = m === 2 ? 0.999 : 0.125;
    const p = 0.0625;
    return [
      box(3 * p, y0, 0, 5 * p, y1, 1),
      box(11 * p, y0, 0, 13 * p, y1, 1),
      box(0, y0, 3 * p, 1, y1 + (m === 2 ? -0.001 : 0.001), 5 * p),
      box(0, y0, 11 * p, 1, y1 + (m === 2 ? -0.001 : 0.001), 13 * p),
    ];
  },
  color: '#8a8a90',
});
// Niobium crystal 241 (render type 106): one to four crystals by meta & 3 (3 the smallest, 0 the full cluster).
def({
  id: 241,
  key: 'niobium',
  name: 'Кристалл ниобиума',
  group: 'base',
  render: 'boxes',
  tex: all(341),
  opaque: false,
  boxes: (_v, _x, _y, _z, m) => {
    const k = m & 3;
    const out: Bounds[] = [];
    if (k === 3) out.push(box(0.4, 0, 0.4, 0.6, 0.4, 0.6));
    if (k < 3) out.push(box(0.5, 0, 0.5, 0.8, 0.8, 0.8));
    if (k < 2) out.push(box(0.2, 0, 0.35, 0.5, 0.6, 0.65));
    if (k < 1) out.push(box(0.6, 0, 0.2, 0.9, 0.4, 0.5));
    return out;
  },
  color: '#6a6a9a',
});
// End portal frame 213: a 13/16 base, with an eye on top (meta & 4); the texture of the bottom turns with meta & 3.
def({
  id: 213,
  key: 'endPortalFrame',
  name: 'Портал в край',
  group: 'base',
  render: 'boxes',
  tex: (s) => (s === 1 ? 158 : s === 0 ? 175 : 159),
  opaque: false,
  boxes: (_v, _x, _y, _z, m) => {
    const parts: BoxPart[] = [box(0, 0, 0, 1, 0.8125, 1)];
    if (m & 4) parts.push({ ...box(0.25, 0.8125, 0.25, 0.75, 1, 0.75), tex: () => 174 });
    return parts;
  },
  uvRot: (m) => {
    const q = m & 3;
    return turn([0], q === 0 ? 3 : q === 3 ? 1 : q === 1 ? 2 : 0);
  },
  color: '#5a7a6a',
});
// Stone wall 185 (render type 116): a post with arms towards walls, gates, stairs and solid blocks; a straight run
// with air above is a thin wall. Only the cobblestone texture (meta 0) is ported.
const wallJoins = (id: number) => id === 185 || id === 107 || STAIRS.has(id) || (BLOCKS.get(id)?.opaque ?? false);
def({
  id: 185,
  key: 'cobbleWall',
  name: 'Каменный забор',
  group: 'base',
  render: 'boxes',
  tex: all(16),
  opaque: false,
  boxes: (v, x, y, z) => {
    const n = wallJoins(v.id(x, y, z - 1));
    const s = wallJoins(v.id(x, y, z + 1));
    const w = wallJoins(v.id(x - 1, y, z));
    const e = wallJoins(v.id(x + 1, y, z));
    const airAbove = v.id(x, y + 1, z) === 0;
    const alongZ = n && s && !w && !e;
    const alongX = !n && !s && w && e;
    if ((alongZ || alongX) && airAbove)
      return [alongZ ? box(0.3125, 0, 0, 0.6875, 0.8125, 1) : box(0, 0, 0.3125, 1, 0.8125, 0.6875)];
    const parts: Bounds[] = [box(0.25, 0, 0.25, 0.75, 1, 0.75)];
    if (w) parts.push(box(0, 0, 0.3125, 0.5, 0.8125, 0.6875));
    if (e) parts.push(box(0.5, 0, 0.3125, 1, 0.8125, 0.6875));
    if (n) parts.push(box(0.3125, 0, 0, 0.6875, 0.8125, 0.5));
    if (s) parts.push(box(0.3125, 0, 0.5, 0.6875, 0.8125, 1));
    return parts;
  },
  color: '#7a7a7a',
});

// Blocks tinted by the biome (see src/render/biome.ts).
// Grass block 2: the top is tinted, the sides carry the grey fringe texture 38 over the painted one.
def({
  id: 2,
  key: 'grass',
  name: 'Земля с травой',
  group: 'base',
  render: 'cube',
  tex: (s) => (s === 1 ? 0 : s === 0 ? 2 : 3),
  tint: (s) => (s === 1 ? GRASS_TINT : undefined),
  overlay: (s) => (s > 1 ? { tex: 38, tint: GRASS_TINT } : undefined),
  color: '#6a9a4a',
});
// Leaves 18: oak (meta 0), spruce (1), birch (2), tropical (3).
def({
  id: 18,
  key: 'leaves',
  name: 'Древесная листва',
  group: 'base',
  render: 'cube',
  tex: (_s, m) => ((m & 3) === 1 ? 132 : (m & 3) === 3 ? 196 : 52),
  tint: (_s, m) => ((m & 1) === 1 ? SPRUCE_TINT : (m & 2) === 2 ? BIRCH_TINT : FOLIAGE_TINT),
  opaque: false,
  pass: 'cutout',
  color: '#3a7a2a',
});
// Tall grass 31 (grass tint) and a fern (meta 2).
def({
  id: 31,
  key: 'tallGrass',
  name: 'Высокая трава',
  group: 'base',
  render: 'cross',
  tex: (_s, m) => (m === 2 ? 56 : 39),
  tint: () => GRASS_TINT,
  opaque: false,
  pass: 'cutout',
  color: '#5a9a3a',
});

// Plants and thin shapes, each drawn by its own client routine (src/render/special.ts).
const plant = {
  group: 'base',
  opaque: false,
  pass: 'cutout',
} as const;
def({ ...plant, id: 116, key: 'liana', name: 'Джамп лиана', render: 'ladder', tex: all(389), color: '#4a8a3a' });
def({ ...plant, id: 106, key: 'vine', name: 'Лоза', render: 'vine', tex: all(143), color: '#4a8a3a' });
def({ ...plant, id: 59, key: 'crops', name: 'Пшеница', render: 'crops', tex: (_s, m) => 88 + m, color: '#b8a040' });
def({ ...plant, id: 204, key: 'waterlily', name: 'Лилия', render: 'lily', tex: all(76), color: '#208030' });
def({ ...plant, id: 104, key: 'pumpkinStem', name: 'Семена тыквы', render: 'stem', tex: all(111), color: '#60a030' });
def({
  ...plant,
  id: 81,
  key: 'cactus',
  name: 'Кактус',
  render: 'cactus',
  tex: (s) => (s === 1 ? 69 : s === 0 ? 71 : 70),
  color: '#2a7a2a',
});
def({ ...plant, id: 51, key: 'fire', name: 'Огонь', render: 'fire', tex: all(31), color: '#e87a20' });
// Glass pane 102: the pane (glass texture) with the edge texture on its ends.
def({
  id: 102,
  key: 'thinGlass',
  name: 'Стеклянная панель',
  group: 'base',
  render: 'pane',
  tex: all(912),
  opaque: false,
  pass: 'cutout',
  color: '#a8c8d8',
});
// Cocoa 197: a pod on a trunk side (meta & 3), bigger with age (meta >> 2).
def({ ...plant, id: 197, key: 'cocoa', name: 'Какао-бобы', render: 'cocoa', tex: all(168), color: '#8a5a2a' });
// Dragon egg 215 (render type 27): eight stacked boxes making an egg.
const EGG = [
  [2, 1],
  [3, 1],
  [4, 1],
  [5, 2],
  [6, 3],
  [7, 5],
  [6, 2],
  [3, 1],
];
def({
  id: 215,
  key: 'dragonEgg',
  name: 'Яйцо дракона',
  group: 'base',
  render: 'boxes',
  tex: all(167),
  opaque: false,
  boxes: () => {
    let used = 0;
    return EGG.map(([w, h]) => {
      const half = w / 16;
      const top = 1 - used / 16;
      used += h;
      return box(0.5 - half, 1 - used / 16, 0.5 - half, 0.5 + half, top, 0.5 + half);
    });
  },
  color: '#201030',
});
// Palm leaves 146 (render type 120): a 0.2-thick layer that hangs lower with meta 0–4, or (meta & 8, bamboo) a full block;
// the texture turns towards a palm trunk (id 145) within eight blocks or a fence next to the bamboo.
const palmTrunkRun = (v: Voxels, x: number, y: number, z: number, dx: number, dz: number): boolean => {
  for (let i = 0; i < 8; i++) {
    const id = v.id(x + i * dx, y, z + i * dz);
    if (id === 145) return true;
    if (id !== 146) return false;
  }
  return false;
};
def({
  id: 146,
  key: 'palmLeaves',
  name: 'Листва пальм',
  group: 'base',
  render: 'boxes',
  tex: (_s, m) => ((m & 8) > 0 ? 404 : 259),
  opaque: false,
  pass: 'cutout',
  boxes: (v, x, y, z, m) => {
    const rot: UvRot = [0, 0, 0, 0, 0, 0];
    const caseA = () => {
      rot[1] = 1;
      rot[0] = 2;
      rot[3] = 1;
      rot[2] = 2;
    };
    const caseB = () => {
      rot[0] = 1;
      rot[1] = 2;
      rot[3] = 2;
      rot[2] = 1;
    };
    const caseC = () => {
      rot[0] = 3;
      rot[1] = 3;
      rot[5] = 2;
      rot[4] = 1;
    };
    if (m & 8) {
      if (v.id(x - 1, y, z) === 85) caseA();
      else if (v.id(x + 1, y, z) === 85) caseB();
      else if (v.id(x, y, z - 1) === 85) caseC();
      else {
        rot[5] = 1;
        rot[4] = 2;
      }
    }
    if (palmTrunkRun(v, x, y, z, 1, 0)) caseA();
    else if (palmTrunkRun(v, x, y, z, -1, 0)) caseB();
    else if (palmTrunkRun(v, x, y, z, 0, 1)) caseC();
    const h = 0.2 * m;
    const b = m & 8 ? FULL : box(0, 1 - h - 0.2, 0, 1, 1 - h, 1);
    return [{ ...b, all: true, rot }];
  },
  color: '#3a8a3a',
});
// Fence gate 107: the posts and, closed, the bars.
def({
  id: 107,
  key: 'fenceGate',
  name: 'Калитка',
  group: 'base',
  render: 'boxes',
  tex: all(784),
  opaque: false,
  boxes: (_v, _x, _y, _z, m) => gateBoxes(m),
  color: '#9a7a4a',
});

// Pressure plates 70 (stone) and 72 (wood): 1/16 high, 1/32 when pressed (meta 1).
const plateBounds = (m: number): Bounds => box(0.0625, 0, 0.0625, 0.9375, m === 1 ? 0.03125 : 0.0625, 0.9375);
def({
  id: 70,
  key: 'stonePlate',
  name: 'Каменная нажимная плита',
  group: 'machines',
  render: 'bounded',
  tex: all(1),
  opaque: false,
  pass: 'cutout',
  bounds: plateBounds,
  color: '#8a8a8a',
});
def({
  id: 72,
  key: 'woodPlate',
  name: 'Деревянная нажимная плита',
  group: 'machines',
  render: 'bounded',
  tex: all(784),
  opaque: false,
  pass: 'cutout',
  bounds: plateBounds,
  color: '#8a6a3a',
});
// Button 77 (stone): on a wall by meta & 7 (1 −X side, 2 +X, 3 −Z, 4 +Z, 6 ceiling); pressed (8) is flatter.
def({
  id: 77,
  key: 'button',
  name: 'Кнопка',
  group: 'machines',
  render: 'bounded',
  tex: all(1),
  opaque: false,
  pass: 'cutout',
  bounds: (m) => {
    const d = m & 8 ? 0.0625 : 0.125;
    switch (m & 7) {
      case 1:
        return box(0, 0.375, 0.3125, d, 0.625, 0.6875);
      case 2:
        return box(1 - d, 0.375, 0.3125, 1, 0.625, 0.6875);
      case 3:
        return box(0.3125, 0.375, 0, 0.6875, 0.625, d);
      case 4:
        return box(0.3125, 0.375, 1 - d, 0.6875, 0.625, 1);
      case 6:
        return box(0.3125, 1 - d, 0.3125, 0.6875, 1, 0.6875);
      default:
        return box(0.3125, 0.375, 0.375, 0.6875, 0.625, 0.625);
    }
  },
  color: '#8a8a8a',
});
// Daylight detector 193: a 6/16 slab, the top has its own texture.
def({
  id: 193,
  key: 'daylightDetector',
  name: 'Детектор света',
  group: 'machines',
  render: 'bounded',
  tex: (s) => (s === 1 ? 471 : 487),
  opaque: false,
  pass: 'cutout',
  bounds: () => box(0, 0, 0, 1, 0.375, 1),
  color: '#8a7a5a',
});
// Code lock 251: a panel on a wall by meta & 3 (0 −X, 1 +X, 2 −Z, 3 +Z); the open one (4) has the next texture.
def({
  id: 251,
  key: 'codePanel',
  name: 'Кодовый замок',
  group: 'machines',
  render: 'bounded',
  tex: (_s, m) => 342 + (m & 4 ? 1 : 0),
  opaque: false,
  pass: 'cutout',
  bounds: (m) => {
    switch (m & 3) {
      case 0:
        return box(0, 0.0625, 0.1875, 0.0625, 0.9375, 0.8125);
      case 1:
        return box(0.9375, 0.0625, 0.1875, 1, 0.9375, 0.8125);
      case 2:
        return box(0.1875, 0.0625, 0, 0.8125, 0.9375, 0.0625);
      default:
        return box(0.1875, 0.0625, 0.9375, 0.8125, 0.9375, 1);
    }
  },
  color: '#6a6f78',
});
// Trapdoors 96 (wood) and 114 (iron): a 3/16 slab at the bottom (meta & 8 — at the top); open (& 4) — a wall on the
// side by meta & 3 (0 +Z, 1 −Z, 2 +X, 3 −X).
const trapdoorBounds = (m: number): Bounds => {
  let b = box(0, 0, 0, 1, 0.1875, 1);
  if (m & 8) b = box(0, 0.8125, 0, 1, 1, 1);
  if (m & 4) {
    b = [
      box(0, 0, 0.8125, 1, 1, 1),
      box(0, 0, 0, 1, 1, 0.1875),
      box(0.8125, 0, 0, 1, 1, 1),
      box(0, 0, 0, 0.1875, 1, 1),
    ][m & 3];
  }
  return b;
};
def({
  id: 96,
  key: 'trapdoor',
  name: 'Люк',
  group: 'machines',
  render: 'bounded',
  tex: all(84),
  opaque: false,
  pass: 'cutout',
  bounds: trapdoorBounds,
  color: '#8a6a3a',
});
def({
  id: 114,
  key: 'hatch',
  name: 'Железный люк',
  group: 'machines',
  render: 'bounded',
  tex: all(391),
  opaque: false,
  pass: 'cutout',
  bounds: trapdoorBounds,
  color: '#9aa0a8',
});

// Rails: 66 plain (curves are metas 6–9, a lower texture), 27 powered (off — the texture above), 28 detector.
// The shape is the meta (the low 3 bits for 27 and 28), the client does not look at the neighbours.
def({
  id: 66,
  key: 'rail',
  name: 'Рельсы',
  group: 'machines',
  render: 'rail',
  tex: (_s, m) => (m >= 6 ? 112 : 128),
  opaque: false,
  pass: 'cutout',
  color: '#8a7a6a',
});
def({
  id: 27,
  key: 'goldenRail',
  name: 'Ускоряющие рельсы',
  group: 'machines',
  render: 'rail',
  tex: (_s, m) => (m & 8 ? 179 : 163),
  opaque: false,
  pass: 'cutout',
  color: '#c9a63c',
});
def({
  id: 28,
  key: 'detectorRail',
  name: 'Детекторные рельсы',
  group: 'machines',
  render: 'rail',
  tex: all(195),
  opaque: false,
  pass: 'cutout',
  color: '#a85a5a',
});
// Tripwire: the hook 198 (meta & 3 — the wall it is on, 4 attached, 8 triggered) and the thread 199 (2 suspended,
// 4 attached).
def({
  id: 198,
  key: 'tripWireSource',
  name: 'Крюк растяжки',
  group: 'machines',
  render: 'tripwireHook',
  tex: all(172),
  opaque: false,
  pass: 'cutout',
  color: '#8a8a8a',
});
def({
  id: 199,
  key: 'tripWire',
  name: 'Нить растяжки',
  group: 'machines',
  render: 'tripwire',
  tex: all(173),
  opaque: false,
  pass: 'cutout',
  color: '#d8d8d8',
});

// Doors 64 (wood), 71 (iron), 155 (glass): the client draws a model from the lower half (meta & 8 — the upper half,
// drawn with it). Closed: the model turned by (meta − 1) & 3; open (meta & 4): the mirrored model turned by meta & 3.
// The wooden door has variants (door_wood2…7) kept in the tile entity; the plain one is drawn.
const DOOR_TURN = [2, 5, 0, 4];
const doorPlace = (name: string) => (_v: Voxels, _x: number, _y: number, _z: number, meta: number) => {
  if (meta & 8) return null;
  const open = (meta & 4) !== 0;
  return { model: open ? `${name}@mirror` : name, rotation: DOOR_TURN[open ? meta & 3 : (meta - 1) & 3] };
};
for (const [id, key, name, model, texture, color] of [
  [64, 'doorWood', 'Деревянная дверь', 'door_wood', 4, '#8a6a3a'],
  [71, 'doorIron', 'Железная дверь', 'door_steel', 497, '#b9bfc7'],
  [155, 'doorGlass', 'Стеклянная дверь', 'door_glass', 912, '#a8c8d8'],
] as const) {
  def({
    id,
    key,
    name,
    group: 'machines',
    render: 'model',
    tex: all(texture),
    opaque: false,
    model: () => model,
    models: [model, `${model}@mirror`],
    place: doorPlace(model),
    color,
  });
}

// Chest 54 and cupboard 221 (the client draws a model; a pair of blocks makes one large model, drawn by the
// block that has no partner on the −X/−Z side (chest) or below (cupboard)).
def({
  id: 54,
  key: 'chest',
  name: 'Сундук',
  group: 'base',
  render: 'model',
  tex: all(4),
  opaque: false,
  model: () => 'chest',
  models: ['chest', 'largechest'],
  rotateModel: true,
  place: (v, x, y, z) => {
    if (v.id(x - 1, y, z) === 54 || v.id(x, y, z - 1) === 54) return null;
    if (v.id(x + 1, y, z) === 54) return { model: 'largechest', dx: 0.5 };
    if (v.id(x, y, z + 1) === 54) return { model: 'largechest', dz: 0.5 };
    return { model: 'chest' };
  },
  color: '#8a6a3a',
});
def({
  id: 221,
  key: 'cupboard',
  name: 'Шкаф',
  group: 'base',
  render: 'model',
  tex: all(4),
  opaque: false,
  model: () => 'cupboard',
  models: ['cupboard', 'largecupboard'],
  rotateModel: true,
  place: (v, x, y, z) => {
    if (v.id(x, y - 1, z) === 221) return null;
    return { model: v.id(x, y + 1, z) === 221 ? 'largecupboard' : 'cupboard' };
  },
  color: '#7a5a34',
});

// Workbench 58 and dispenser 23 (vanilla blocks with the game's textures; the dispenser's front is on the meta side).
def({
  id: 58,
  key: 'workbench',
  name: 'Верстак',
  group: 'base',
  render: 'cube',
  tex: (s) => (s === 1 ? 43 : s === 0 ? 4 : s === 2 || s === 4 ? 60 : 59),
  color: '#8a6a3a',
});
def({
  id: 23,
  key: 'dispenser',
  name: 'Раздатчик',
  group: 'machines',
  render: 'cube',
  tex: (s, m) => (s === 0 || s === 1 ? 62 : s === m ? 46 : 45),
  color: '#7a7a7a',
});

// Safe 227 and brewing stand 194: models, facing by meta like the chest (2, 3, 4, 5). The brewing stand has a second
// model for the Halloween state (kept in the tile entity), the plain one is drawn.
def({
  id: 227,
  key: 'safe',
  name: 'Сейф',
  group: 'base',
  render: 'model',
  tex: (s, m) => (s === m ? 326 : 327),
  opaque: false,
  model: () => 'safe',
  rotateModel: true,
  color: '#6b6f76',
});
def({
  id: 194,
  key: 'alchemy',
  name: 'Варочная стойка',
  group: 'machines',
  render: 'model',
  tex: all(4),
  opaque: false,
  model: () => 'alchemy',
  rotateModel: true,
  color: '#7a5a34',
});

// Transport system: pipes 212 (meta = colour: 0 black, 1 red, 4 green, 2 closed, 3 coupling) and nodes 209.
const PIPE_TEX: Record<number, number> = { 0: 872, 1: 874, 2: 727, 3: 875, 4: 878 };
def({
  id: 212,
  key: 'transportTube',
  name: 'Транспортная труба',
  group: 'factory',
  render: 'transport',
  tex: (_s, m) => PIPE_TEX[m] ?? 872,
  opaque: false,
  pass: 'cutout',
  color: '#4a4f57',
});
def({
  id: 209,
  key: 'transportNode',
  name: 'Транспортный узел',
  group: 'factory',
  render: 'transport',
  tex: () => 870,
  opaque: false,
  pass: 'cutout',
  color: '#5d6570',
});

// ── 4.5 Fluids (flowing / still) and interaction products ────────────────────
const fluidTex = (base: number) => (s: Side) => (s === 0 || s === 1 ? base : base + 1);
for (const [flowing, still, kind, name, base, color] of [
  [8, 9, 'water', 'Вода', 12 * 16 + 13, '#3b62d6'],
  [10, 11, 'lava', 'Лава', 14 * 16 + 13, '#e35d12'],
  [97, 98, 'plasma', 'Плазма', 16 * 16 + 13, '#9a5cf0'],
  [143, 144, 'oil', 'Нефть', 18 * 16 + 13, '#2b2420'],
] as const) {
  // Plasma and oil have the names swapped in the server code (*Still = flowing); ids decide.
  for (const [id, state] of [
    [flowing, 'текущая'],
    [still, 'стоячая'],
  ] as const) {
    def({
      id,
      key: kind,
      name: `${name} (${state})`,
      group: 'fluids',
      render: 'fluid',
      fluid: kind,
      tex: fluidTex(base),
      opaque: false,
      pass: kind === 'lava' ? 'solid' : 'translucent',
      color,
    });
  }
}
def({ id: 157, key: 'magma', name: 'Магма', group: 'fluids', render: 'cube', tex: all(298), color: '#7a2a10' });

const PARTICLESPRAY_MODELS: Record<number, string> = {
  1: 'nuclearcontainer',
  2: 'crusher',
  3: 'powertransmitter',
  4: 'factory/node-1', // контейнер для сырья ур.1
  5: 'factory/factory-1', // фабрика ур.1
  6: 'factory/node-2',
  7: 'factory/factory-2',
  8: 'factory/node-3',
  9: 'factory/factory-3',
  10: 'drawtable', // проектировочный стол
  11: 'drawtable',
  12: 'concrete_mixer/v2', // бетономешалка
  13: 'barrel/barrel1_squad', // бочки: дуб, сосна, берёза, свитения, пальма
  14: 'barrel/barrel2_squad',
  15: 'barrel/barrel3_squad',
  16: 'barrel/barrel4_squad',
  17: 'barrel/barrel5_squad',
  18: 'barrel/metal', // металлическая бочка
};

/**
 * Furnace 61 (62 — burning). Meta 0..7: ordinary furnace, front = meta (0 → +Z); meta ≥ 8: electric furnace,
 * front = meta & 7. Without the tile entity the furnace is drawn idle (62 — lit).
 */
function furnaceTex(lit: boolean) {
  return (s: Side, m: number) => {
    if (m >> 3 > 0) {
      if (s === 0 || s === 1) return 98;
      const f = m & 7;
      if (f > 0) return s === f ? (lit ? 97 : 81) : 82;
      return s === 3 ? (lit ? 97 : 81) : 82;
    }
    if (s === 0 || s === 1) return 62;
    if (m > 0) return s === m ? (lit ? 61 : 44) : 45;
    return s === 3 ? (lit ? 61 : 44) : 45;
  };
}

function pistonTex(front: number) {
  // side == facing → front, opposite → back (109), other → side (108). Facing = meta & 7.
  return (s: Side, m: number) => {
    const facing = m & 7;
    if (facing > 5) return front;
    if (s === facing) return (m & 8) !== 0 ? 110 : front;
    return s === [1, 0, 3, 2, 5, 4][facing] ? 109 : 108;
  };
}

function repeaterTex(on: boolean) {
  return (s: Side) => (s === 0 ? (on ? 99 : 115) : s === 1 ? (on ? 147 : 131) : 5);
}

// ── Cube blocks of the client ─────────────────────────────────────────────────
// Every block below is a block class of the client with the standard cube drawing (render type 0), or a box of it
// (slabs, carpet, farmland, cake). The textures per side and meta are taken from the class's texture function;
// where a block carries a colour multiplier (brick, coloured slabs and leaves) it is `tint`.
const cubeBase = { group: 'base', render: 'cube' } as const;
const plain = (id: number, key: string, name: string, texture: number, color: string) =>
  def({ ...cubeBase, id, key, name, tex: all(texture), color });

def({
  ...cubeBase,
  id: 1,
  key: 'stone',
  name: 'Камень',
  // Meta 1–8 are the other kinds of stone (a row of slots after 592).
  tex: (_s, m) => (m >= 1 && m <= 8 ? 591 + m : 1),
  color: '#7f7f7f',
});
plain(3, 'dirt', 'Земля', 2, '#7a5a3a');
def({ ...cubeBase, id: 5, key: 'wood', name: 'Дубовые доски', tex: (_s, m) => planksTex(m), color: '#a98a52' });
plain(7, 'bedrock', 'Коренная порода', 17, '#303030');
plain(12, 'sand', 'Песок', 18, '#d9cf9a');
plain(13, 'gravel', 'Гравий', 19, '#8a8580');
plain(14, 'oreGold', 'Золотая руда', 32, '#8f8a6a');
// Iron ore 15: metas 1 and 2 are the ores next to it in the atlas, 3 a slot of its own.
def({
  ...cubeBase,
  id: 15,
  key: 'oreIron',
  name: 'Железная руда',
  tex: (_s, m) => (m === 1 || m === 2 ? 40 + m : m === 3 ? 675 : 33),
  color: '#8a7f78',
});
plain(16, 'oreCoal', 'Угольная руда', 34, '#5a5a5a');
plain(19, 'sponge', 'Губка', 48, '#c9c24a');
plain(21, 'oreLapis', 'Лазуритовая руда', 160, '#4a5a8a');
plain(22, 'blockLapis', 'Лазуритовый блок', 144, '#2a4a9a');
def({ ...cubeBase, id: 24, key: 'sandStone', name: 'Песчаник', tex: sandstoneTex, color: '#d8cc8f' });
// Wool 35: sixteen colours, one slot each (the texture holds the colour, there is no multiplier).
def({ ...cubeBase, id: 35, key: 'cloth', name: 'Белая шерсть', tex: (_s, m) => 624 + m, color: '#e8e8e8' });
plain(41, 'blockGold', 'Золотой блок', 23, '#e8c84a');
// Double slab 43: the same materials as the slab 44.
def({ ...cubeBase, id: 43, key: 'stoneSlabDouble', name: 'Двойная ступенька', tex: slabTex, color: '#9a9a9a' });
// Brick 45: the texture is grey, so the colour of the block is the multiplier by meta.
def({
  ...cubeBase,
  id: 45,
  key: 'brick',
  name: 'Красный кирпич',
  tex: (_s, m) => (m === 0 ? 7 : 277),
  tint: (_s, m) => BRICK_TINT(m),
  color: '#9a4a3a',
});
// TNT 46: the end of the fuse on the top, the bottom of the charge below.
def({
  ...cubeBase,
  id: 46,
  key: 'tnt',
  name: 'Динамит',
  tex: (s) => (s === 0 ? 10 : s === 1 ? 9 : 8),
  color: '#c04a3a',
});
def({ ...cubeBase, id: 47, key: 'bookshelf', name: 'Книжный шкаф', tex: (s) => (s <= 1 ? 784 : 35), color: '#8a6a3a' });
plain(48, 'stoneMoss', 'Замшелый булыжник', 36, '#5a7a5a');
// Spawner 52: a cage with transparent gaps.
def({
  ...cubeBase,
  id: 52,
  key: 'mobSpawner',
  name: 'Спавнер мобов',
  tex: all(65),
  opaque: false,
  pass: 'cutout',
  color: '#2a3a4a',
});
plain(56, 'oreDiamond', 'Алмазная руда', 50, '#6a8a9a');
plain(57, 'blockDiamond', 'Алмазный блок', 24, '#5ad8d0');
// Farmland 60: 15/16 high; meta > 0 — wet soil.
def({
  id: 60,
  key: 'farmland',
  name: 'Грядка',
  group: 'base',
  render: 'bounded',
  tex: (s, m) => (s === 1 ? (m > 0 ? 86 : 87) : 2),
  opaque: false,
  bounds: () => box(0, 0, 0, 1, 0.9375, 1),
  color: '#5a3a22',
});
plain(73, 'oreRedstone', 'Руда редстоуна', 51, '#8a4a4a');
plain(74, 'oreRedstoneLit', 'Руда редстоуна (светящаяся)', 51, '#c04a4a');
def({
  ...cubeBase,
  id: 80,
  key: 'blockSnow',
  name: 'Снежный блок',
  tex: (_s, m) => (m === 1 ? 432 : m === 2 ? 433 : 66),
  color: '#f0f4f8',
});
plain(82, 'clay', 'Глиняный блок', 72, '#9aa0b0');
// Pumpkin 86 and jack-o'-lantern 91: the face is on the side the meta points to (the client's table: 2 → −Z, 3 → +X,
// 0 → +Z, 1 → −X); the jack-o'-lantern has the next slot for the lit face.
const pumpkinTex = (lit: boolean) => (s: number, m: number) => {
  if (s <= 1) return 102;
  const face = (m === 2 && s === 2) || (m === 3 && s === 5) || (m === 0 && s === 3) || (m === 1 && s === 4);
  return face ? 119 + (lit ? 1 : 0) : 118;
};
def({ ...cubeBase, id: 86, key: 'pumpkin', name: 'Тыква', tex: pumpkinTex(false), color: '#d8841a' });
def({ ...cubeBase, id: 91, key: 'litpumpkin', name: 'Светильник Джека', tex: pumpkinTex(true), color: '#e8a02a' });
plain(87, 'hellrock', 'Адский камень', 103, '#6a3a3a');
plain(88, 'hellsand', 'Песок душ', 104, '#5a4a3a');
// Cake 92: eaten slices (meta) cut the west side away.
def({
  id: 92,
  key: 'cake',
  name: 'Торт',
  group: 'base',
  render: 'bounded',
  tex: (s, m) => (s === 1 ? 121 : s === 0 ? 124 : m > 0 && s === 4 ? 123 : 122),
  opaque: false,
  bounds: (m) => box((1 + 2 * m) / 16, 0, 0.0625, 0.9375, 0.5, 0.9375),
  color: '#e8d8c8',
});
// Coloured glass 95: sixteen slots, one per colour; drawn in the translucent pass like the toned glass.
def({
  ...cubeBase,
  id: 95,
  key: 'glassColored',
  name: 'Белое матовое стекло',
  tex: (_s, m) => 688 + m,
  opaque: false,
  pass: 'translucent',
  color: '#cfe8ef',
});
// Upper slab 99: the top half, the materials of the slab 44.
def({
  id: 99,
  key: 'upStep',
  name: 'Верхний полублок',
  group: 'base',
  render: 'bounded',
  tex: slabTex,
  opaque: false,
  bounds: () => box(0, 0.5, 0, 1, 1, 1),
  color: '#9a9a9a',
});
def({ ...cubeBase, id: 103, key: 'melon', name: 'Арбуз', tex: (s) => (s <= 1 ? 137 : 136), color: '#6a9a3a' });
// Tiles 110 (a cube), 111 (3/4) and 112 (1/2): meta 0 has a different top and bottom.
def({
  ...cubeBase,
  id: 110,
  key: 'tileFull',
  name: 'Плитка',
  tex: (s, m) => (m === 0 && s <= 1 ? 361 : 360),
  color: '#8a8a90',
});
const tileHigh = (id: number, h: number) =>
  def({
    id,
    key: 'tileHigh',
    name: 'Плитка',
    group: 'base',
    render: 'bounded',
    tex: (s) => (s <= 1 ? 361 : 360),
    opaque: false,
    bounds: () => box(0, 0, 0, 1, h, 1),
    color: '#8a8a90',
  });
tileHigh(111, 0.75);
tileHigh(112, 0.5);
// Mushroom blocks 117 (brown) and 119 (red): the cap on the faces the meta marks (1–9 a 3×3 grid of the cap, 10 the
// stem on the sides), pores everywhere else.
const mushroomTex = (v: number) => (s: number, m: number) => {
  const cap = 126 - v;
  if (m === 10 && s > 1) return 141;
  if (m >= 1 && m <= 9 && s === 1) return cap;
  if (m >= 1 && m <= 3 && s === 2) return cap;
  if (m >= 7 && m <= 9 && s === 3) return cap;
  if ((m === 1 || m === 4 || m === 7) && s === 4) return cap;
  if ((m === 3 || m === 6 || m === 9) && s === 5) return cap;
  return 142;
};
def({ ...cubeBase, id: 117, key: 'mushroomBrown', name: 'Часть гриба', tex: mushroomTex(0), color: '#8a6a4a' });
def({ ...cubeBase, id: 119, key: 'mushroomRed', name: 'Часть гриба', tex: mushroomTex(1), color: '#b04040' });
def({
  ...cubeBase,
  id: 118,
  key: 'stonebricksmooth',
  name: 'Каменный кирпич',
  tex: (_s, m) => (m >= 1 && m <= 7 ? 1008 + m : 1008),
  color: '#7a7a7a',
});
// Reinforced glass 120: a lattice; meta 1 is the texture two slots on.
def({
  ...cubeBase,
  id: 120,
  key: 'grid',
  name: 'Армированное стекло',
  tex: (_s, m) => (m === 1 ? 346 : 344),
  opaque: false,
  pass: 'cutout',
  color: '#a8b0b8',
});
// Coloured double slab 121 and slab 122: the colour by meta multiplies a grey texture.
def({
  ...cubeBase,
  id: 121,
  key: 'limeStairDouble',
  name: 'Черная двойная ступенька',
  tex: (s) => (s <= 1 ? 466 : 465),
  tint: (_s, m) => COLOR_SLAB_TINT(m),
  color: '#3a3a3a',
});
def({
  id: 122,
  key: 'limeStairSingle',
  name: 'Черный полублок',
  group: 'base',
  render: 'bounded',
  tex: (s) => (s <= 1 ? 466 : 465),
  tint: (_s, m) => COLOR_SLAB_TINT(m),
  opaque: false,
  bounds: () => box(0, 0, 0, 1, 0.5, 1),
  color: '#3a3a3a',
});
plain(124, 'blockIron1', 'Ажурный камень', 356, '#8a8a8a');
def({
  ...cubeBase,
  id: 125,
  key: 'marble',
  name: 'Мрамор',
  tex: (_s, m) => (m === 1 ? 435 : m === 2 ? 436 : 357),
  color: '#d8d8d8',
});
plain(130, 'nucleartnt', 'Ядерный ТНТ', 345, '#6a8a4a');
// Impulse 136: the same digits as the counter 129.
def({
  ...cubeBase,
  id: 136,
  key: 'counter',
  name: 'Импульс',
  tex: (_s, m) => (m === 0 ? 368 : 368 + (m < 10 ? m : 0)),
  opaque: false,
  color: '#dcdcdc',
});
// Coconut 147: a small box that hangs under a palm leaf (the box moves up when leaves are above).
def({
  id: 147,
  key: 'coconut',
  name: 'Кокос',
  group: 'base',
  render: 'boxes',
  tex: all(260),
  opaque: false,
  boxes: (v, x, y, z) => [
    {
      ...(v.id(x, y + 1, z) === 146 ? box(0.3, 0.6, 0.3, 0.7, 1, 0.7) : box(0.3, 0, 0.3, 0.7, 0.4, 0.7)),
      all: true,
    },
  ],
  color: '#6a4a2a',
});
// Scaffold 148: meta 0 a frame; meta 1 is a restricted zone. In the game it is invisible for a plain player (slot 4,
// transparent); the client shows it with slot 138 in its debug mode, and so does the viewer, so that such a zone can be
// seen in a schematic.
def({
  ...cubeBase,
  id: 148,
  key: 'scaffold',
  name: 'Строительные леса',
  tex: (s, m) => (m === 1 ? 138 : s <= 1 ? 273 : 272),
  opaque: false,
  pass: 'cutout',
  color: '#a88a52',
});
// Silverfish block 150: looks like the stone it hides in.
def({
  ...cubeBase,
  id: 150,
  key: 'silverfish',
  name: 'Блок чешуйницы',
  tex: (_s, m) => (m === 1 ? 16 : m === 2 ? 1008 : 1),
  color: '#7f7f7f',
});
plain(151, 'nickel', 'Никелевая руда', 279, '#a8a890');
plain(153, 'basalt', 'Базальт', 278, '#4a4a4f');
plain(169, 'plumbumBlock', 'Свинцовая плита', 437, '#6a6a78');
// Atmosphere block 174: never drawn (it only holds gas).
def({
  ...cubeBase,
  id: 174,
  key: 'atmosphere',
  name: 'Блок атмосферы',
  render: 'none',
  tex: all(0),
  opaque: false,
  color: '#88aacc',
});
// Statue pedestal 176: a thin plate; the material of its top comes from the meta in steps of four.
def({
  id: 176,
  key: 'statue',
  name: 'Постамент статуи',
  group: 'base',
  render: 'bounded',
  tex: (_s, m) => (m >= 12 ? 624 : m >= 8 ? 499 : m >= 4 ? 784 : 1),
  opaque: false,
  bounds: () => box(0.0625, 0, 0.0625, 0.9375, 0.125, 0.9375),
  color: '#8a8a8a',
});
// Concrete powder 181 and concrete 182: sixteen colours, one slot each.
def({ ...cubeBase, id: 181, key: 'concretePowder', name: 'Белый цемент', tex: (_s, m) => 736 + m, color: '#d8d8d8' });
def({ ...cubeBase, id: 182, key: 'concrete', name: 'Белый бетон', tex: (_s, m) => 720 + m, color: '#e0e0e0' });
// Carpet 191: a plate 1/16 high, colour by meta.
def({
  id: 191,
  key: 'woolCarpet',
  name: 'Белый ковёр',
  group: 'base',
  render: 'bounded',
  tex: (_s, m) => 624 + m,
  opaque: false,
  bounds: () => box(0, 0, 0, 1, 0.0625, 1),
  color: '#e8e8e8',
});
def({ ...cubeBase, id: 195, key: 'blockEmerald', name: 'Блок изумруда', tex: (_s, m) => 560 + m, color: '#3ac86a' });
plain(196, 'oreEmerald', 'Изумрудная руда', 171, '#5a8a6a');
def({
  ...cubeBase,
  id: 200,
  key: 'mycel',
  name: 'Мицелий',
  tex: (s) => (s === 1 ? 78 : s === 0 ? 2 : 77),
  color: '#7a6a8a',
});
plain(201, 'blockCoal', 'Угольный блок', 293, '#2a2a2a');
def({
  ...cubeBase,
  id: 203,
  key: 'streetlightActive',
  name: 'Уличный фонарь активный',
  tex: all(297),
  opaque: false,
  pass: 'cutout',
  color: '#f8f0b8',
});
plain(205, 'netherBrick', 'Адский кирпич', 224, '#4a2a2a');
// Leaves of colour: 210 takes the colour from the low 3 bits, 219 from all 16 metas; the texture is the oak leaves.
def({
  ...cubeBase,
  id: 210,
  key: 'leavesColorLive',
  name: 'Древесная листва',
  tex: all(52),
  tint: (_s, m) => LEAVES_LIVE_TINT(m & 7),
  opaque: false,
  pass: 'cutout',
  color: '#6a8a5a',
});
def({
  ...cubeBase,
  id: 219,
  key: 'leavesColor',
  name: 'Древесная листва',
  tex: all(52),
  tint: (_s, m) => LEAVES_TINT(m),
  opaque: false,
  pass: 'cutout',
  color: '#6a8a5a',
});
plain(214, 'whiteStone', 'Камень Края', 175, '#d8d8a8');
plain(216, 'netherquartz', 'Руда кварца', 200, '#8a5a5a');
// Obsidian slabs 223 (lower) and 250 (upper).
const obsidianSlab = (id: number, upper: boolean) =>
  def({
    id,
    key: upper ? 'stairUpperObsidian' : 'stairObsidian',
    name: upper ? 'Верхний обсидиановый полублок' : 'Обсидиановый полублок',
    group: 'base',
    render: 'bounded',
    tex: all(37),
    opaque: false,
    bounds: () => (upper ? box(0, 0.5, 0, 1, 1, 1) : box(0, 0, 0, 1, 0.5, 1)),
    color: '#1d1530',
  });
obsidianSlab(223, false);
obsidianSlab(250, true);
def({ ...cubeBase, id: 225, key: 'chalkstone', name: 'Известняк', tex: (_s, m) => 896 + m, color: '#d8d4c8' });
plain(228, 'orePlumbum', 'Руда свинца', 280, '#6a7080');
plain(232, 'wall', 'Фундамент', 392, '#7a7a82');
// Straw 239: metas 4–12 have a slot each.
def({
  ...cubeBase,
  id: 239,
  key: 'straw',
  name: 'Солома',
  tex: (_s, m) => (m >= 4 && m <= 12 ? 844 + m : 294),
  color: '#d8c04a',
});
// Creeper head 242: the kind is meta >> 2 (the textures sit at 320, 400, 403 and 405), the turn is meta & 3. Kinds 0, 1
// and 3 have a face on one side; kind 2 a table of its own per turn.
const CREEPER_TURNS = [
  [0, 0, 0, 16, 15, 17],
  [0, 0, 15, 17, 16, 0],
  [0, 0, 16, 0, 17, 15],
  [0, 0, 17, 15, 0, 16],
];
def({
  ...cubeBase,
  id: 242,
  key: 'creeper',
  name: 'Голова крипера',
  tex: (s, m) => {
    const kind = m >> 2;
    const turn = m & 3;
    const base = kind === 1 ? 400 : kind === 2 ? 403 : kind === 3 ? 405 : 320;
    if (kind === 2) return base + CREEPER_TURNS[turn][s];
    if (s <= 1) return base;
    const front =
      (turn === 0 && s === 3) || (turn === 1 && s === 4) || (turn === 2 && s === 2) || (turn === 3 && s === 5);
    return base + (front ? 17 : 16);
  },
  color: '#4a8a4a',
});
// Lit light lamp 245: the next slot after the unlit 244.
def({
  ...cubeBase,
  id: 245,
  key: 'redstoneLightLit',
  name: 'Активная светокаменная лампа',
  tex: all(212),
  color: '#e8c87a',
});
def({
  ...cubeBase,
  id: 252,
  key: 'forge',
  name: 'Наковальня',
  tex: (s) => (s <= 1 ? 407 : 423),
  color: '#4a4a52',
});
// Foam 254: a cube without a collision; the texture has gaps.
def({
  ...cubeBase,
  id: 254,
  key: 'foam',
  name: 'Пена',
  tex: all(330),
  opaque: false,
  pass: 'cutout',
  color: '#e8f0f0',
});

// ── Stairs of the client (the same class as the wooden stairs 53) ─────────────
// The texture is the one of the block they are made of, at a fixed meta of it.
const stairs = (id: number, key: string, name: string, texture: number, color: string, pass: Pass = 'solid') =>
  def({ id, key, name, group: 'base', render: 'stairs', tex: all(texture), opaque: false, pass, color });
stairs(67, 'stairsStone', 'Булыжниковые ступеньки', 16, '#7a7a7a');
stairs(108, 'stairsBrick', 'Краснокирпичные ступеньки', 7, '#9a4a3a');
stairs(109, 'stairsStoneBrickSmooth', 'Каменнокирпичные ступеньки', 1008, '#7a7a7a');
stairs(162, 'stairsWoodPine', 'Сосновые ступеньки', 785, '#7a5a3a');
stairs(163, 'stairsWoodBrich', 'Березовые ступеньки', 786, '#d8cc9a');
stairs(164, 'stairsWoodJungle', 'Свитениевые ступеньки', 787, '#a8784a');
stairs(165, 'stairsWoodPalm', 'Пальмовые ступеньки', 788, '#b8944a');
stairs(168, 'marbleStairs', 'Мраморные ступеньки', 435, '#d8d8d8');
stairs(207, 'stairsNetherBrick', 'Адские ступеньки', 224, '#4a2a2a');
stairs(218, 'stairsQuartz', 'Кварцевые ступеньки', 215, '#e8e4dc');
stairs(222, 'stairsObsidian', 'Обсидиановые ступеньки', 37, '#1d1530');
stairs(249, 'stairsWoodChalk', 'Силикатные ступеньки', 277, '#d8d4c8');
stairs(255, 'stairsGlass', 'Стеклянные ступеньки', 912, '#cfe8ef', 'cutout');

// ── Diagonal half-blocks (the same class as 233) ──────────────────────────────
// Faces that the wedge cuts at a slant take the block's own slot (480 + the distance from 233 + 1); the rest — the
// texture of the block it is made of.
const rampTex = (id: number, model: (s: number) => number) => (s: Side, m: number) => {
  const own = 481 + id - 233;
  if (s === 1 && m >= 8 && m <= 11) return own;
  if (s === 0 && m >= 12) return own;
  if ((s === 1 && m < 4) || (s === 0 && m >= 4 && m < 8)) return model(2);
  return model(s);
};
const ramp = (id: number, key: string, name: string, model: (s: number) => number, color: string, pass: Pass) =>
  def({
    id,
    key,
    name,
    group: 'base',
    render: 'wedge',
    tex: rampTex(id, model),
    opaque: false,
    pass,
    color,
  });
ramp(234, 'halfBlockWood', 'Деревянный полублок', () => 784, '#a98a52', 'cutout');
ramp(235, 'halfBlockBrick', 'Кирпичный полублок', () => 7, '#9a4a3a', 'cutout');
ramp(236, 'halfBlockGlass', 'Стеклянный полублок', () => 912, '#cfe8ef', 'cutout');
ramp(237, 'halfBlockStoneBrick', 'Камнекирпичный полублок', () => 1008, '#7a7a7a', 'cutout');
ramp(238, 'halfBlockSandStone', 'Песчаный полублок', (s) => sandstoneTex(s, 0), '#d8cc8f', 'cutout');

// ── Plants (render type 1, the same drawing as the rose 38) ───────────────────
const cross = (id: number, key: string, name: string, tex: (s: Side, m: number) => number, color: string) =>
  def({ id, key, name, group: 'base', render: 'cross', tex, opaque: false, pass: 'cutout', color });
// Sapling 6: the kind is meta & 15.
const SAPLING = new Map([
  [1, 63],
  [2, 79],
  [3, 338],
  [4, 404],
  [8, 515],
  [9, 517],
  [10, 518],
  [11, 513],
  [12, 512],
  [13, 514],
  [14, 516],
]);
cross(6, 'sapling', 'Саженец дуба', (_s, m) => SAPLING.get(m & 15) ?? 15, '#4a8a3a');
cross(30, 'web', 'Паутина', () => 11, '#e8e8e8');
cross(32, 'deadbush', 'Мертвый куст', () => 55, '#7a5a3a');
// Flower 37 (meta picks the flower).
const FLOWER = new Map([
  [1, 406],
  [2, 382],
  [3, 383],
  [4, 366],
  [5, 367],
]);
cross(37, 'flower', 'Одуванчик', (_s, m) => FLOWER.get(m) ?? 13, '#e8d820');
cross(39, 'mushroomBrownPlant', 'Коричневый гриб', () => 29, '#8a6a4a');
cross(40, 'mushroomRedPlant', 'Мухомор', () => 28, '#c03030');
cross(83, 'reeds', 'Тростник', () => 73, '#8ac860');
def({
  id: 123,
  key: 'smallTree',
  name: 'Куст',
  group: 'base',
  render: 'cross',
  tex: () => 355,
  tint: () => GRASS_TINT,
  opaque: false,
  pass: 'cutout',
  color: '#4a8a3a',
});
cross(152, 'mushroomBlue', 'Синий гриб', () => 261, '#3a5ac8');
cross(156, 'tropicLiana', 'Тропическая лиана', () => 290, '#4a8a3a');
// Tomato bush 220: 1 ripe, 2–5 other stages with a row of slots, 6–8 slots of their own.
cross(
  220,
  'tomatoVine',
  'Куст помидора',
  (_s, m) => (m === 1 ? 292 : m >= 2 && m <= 5 ? 303 + m : m >= 6 && m <= 8 ? 346 + m : 291),
  '#c83a3a',
);
cross(224, 'coralAlive', 'Коралл', () => 294, '#e86a8a');

// ── Panes (the same class as 102) ─────────────────────────────────────────────
// Iron bars 101: the face and the edge both come from rows of slots (meta 1 — the next row of the face).
def({
  id: 101,
  key: 'fenceIron',
  name: 'Железная решетка',
  group: 'base',
  render: 'pane',
  tex: (_s, m) => 85 + m * 16,
  edge: 85,
  opaque: false,
  pass: 'cutout',
  color: '#8a8a90',
});
// Coloured glass pane 253: sixteen colours; the face and the edge each have a row of slots.
def({
  id: 253,
  key: 'thinGlassColored',
  name: 'Белая стеклянная панель',
  group: 'base',
  render: 'pane',
  tex: (_s, m) => 688 + m,
  edge: 704,
  opaque: false,
  pass: 'cutout',
  color: '#cfe8ef',
});

// Melon stem 105: the same drawing as the pumpkin stem 104, bends towards a melon.
def({
  id: 105,
  key: 'melonStem',
  name: 'Арбузная лоза',
  group: 'base',
  render: 'stem',
  tex: all(111),
  fruit: 103,
  opaque: false,
  pass: 'cutout',
  color: '#60a030',
});

// ── Torch, logs, pot, nether wart, fences, decor models ───────────────────────
def({
  id: 50,
  key: 'torch',
  name: 'Факел',
  group: 'base',
  render: 'torch',
  tex: all(80),
  opaque: false,
  pass: 'cutout',
  color: '#e8b84a',
});

// Logs of the same class as the oak log 17 (render type 114): a bark and an end slot per wood kind (meta & 3).
const logLike = (id: number, key: string, name: string, bark: number[], end: number[], color: string) =>
  def({
    id,
    key,
    name,
    group: 'base',
    render: 'cube',
    tex: (s, m) => {
      const kind = m & 3;
      const axis = m >> 2;
      const cut = s < 2 ? axis === 0 : s < 4 ? axis === 1 : axis === 2;
      return cut ? end[kind] : bark[kind];
    },
    uvRot: (m) => {
      const axis = m >> 2;
      return axis === 1 ? [3, 0, 0, 0, 1, 1] : axis === 2 ? [1, 1, 1, 1, 0, 0] : NO_ROT;
    },
    color,
  });
// Bamboo 139 has one kind: the client's table gives the other three kinds slot 0 (an empty tile), they are drawn as the
// first one here.
logLike(139, 'bamboo', 'Связка бамбука', [265, 265, 265, 265], [266, 266, 266, 266], '#8aa84a');
logLike(145, 'palm', 'Пальмовый ствол', [258, 532, 533, 534], [190, 548, 549, 550], '#8a6a3a');
logLike(186, 'log2', 'Ствол сакуры', [528, 529, 530, 531], [544, 545, 546, 547], '#8a5a5a');

// Pot 141 (render type 13, like the cactus): the sides are pulled in by 1/16; its own top and bottom slots.
def({
  id: 141,
  key: 'pot',
  name: 'Горшок',
  group: 'base',
  render: 'cactus',
  tex: (s) => (s === 1 ? 268 : s === 0 ? 284 : 267),
  bounds: () => box(0.0625, 0, 0.0625, 0.9375, 1, 0.9375),
  opaque: false,
  pass: 'cutout',
  color: '#a85a3a',
});
// Nether wart 208 (render type 6, like the wheat): three stages.
def({
  ...plant,
  id: 208,
  key: 'netherStalk',
  name: 'Адский нарост',
  render: 'crops',
  tex: (_s, m) => (m >= 3 ? 228 : m > 0 ? 227 : 226),
  color: '#a02a3a',
});

// Fences 85 and 206 (render type 11): a post, and bars towards the neighbours that a fence joins (the same fence,
// a fence gate, stairs and solid blocks other than pumpkins). Meta 1 is a bare pole (a bamboo stem, with a palm leaf
// layer over it when palm leaves are next to it); 6–11 are chains, models.
const fenceJoins = (self: number) => (id: number) =>
  id === self ||
  id === 107 ||
  id === 240 ||
  STAIRS.has(id) ||
  (id !== 86 && id !== 91 && id !== 103 && (BLOCKS.get(id)?.opaque ?? false));
const fenceBoxes = (self: number) => {
  const joins = fenceJoins(self);
  return (v: Voxels, x: number, y: number, z: number, m: number): BoxPart[] => {
    const out: BoxPart[] = [box(0.375, 0, 0.375, 0.625, 1, 0.625)];
    if (m === 1) {
      const leaves =
        v.id(x - 1, y, z) === 146 ||
        v.id(x + 1, y, z) === 146 ||
        v.id(x, y, z + 1) === 146 ||
        v.id(x, y, z - 1) === 146;
      if (leaves) out.push({ ...box(0, 0, 0, 1, 1.01, 1), tex: () => 404, all: true });
      return out;
    }
    const w = joins(v.id(x - 1, y, z));
    const e = joins(v.id(x + 1, y, z));
    const n = joins(v.id(x, y, z - 1));
    const s = joins(v.id(x, y, z + 1));
    const alongX = w || e || (!n && !s);
    const alongZ = n || s;
    const x0 = w ? 0 : 0.4375;
    const x1 = e ? 1 : 0.5625;
    const z0 = n ? 0 : 0.4375;
    const z1 = s ? 1 : 0.5625;
    for (const [y0, y1] of [
      [0.75, 0.9375],
      [0.375, 0.5625],
    ]) {
      if (alongX) out.push(box(x0, y0, 0.4375, x1, y1, 0.5625));
      if (alongZ) out.push(box(0.4375, y0, z0, 0.5625, y1, z1));
    }
    return out;
  };
};
const fenceTex = (base: number) => (s: Side, m: number) => {
  if (m === 1) return 450;
  if (m >= 2 && m <= 5) return planksTex(m - 1);
  if (m >= 6 && m <= 8) return 341;
  if (m >= 9 && m <= 11) return s === 0 ? 452 : s === 1 ? 468 : 467;
  return base;
};
const CHAINS: Record<number, ModelPlace> = {
  6: { model: 'halloween/chain' },
  9: { model: 'halloween/chain_rusty' },
  7: { model: 'halloween/chain_horizontal', rotation: 4 },
  8: { model: 'halloween/chain_horizontal' },
  10: { model: 'halloween/chain_horizontal_rusty', rotation: 4 },
  11: { model: 'halloween/chain_horizontal_rusty' },
};
def({
  id: 85,
  key: 'fence',
  name: 'Забор из дуба',
  group: 'base',
  render: 'model',
  tex: fenceTex(784),
  opaque: false,
  boxes: fenceBoxes(85),
  model: (m) => CHAINS[m]?.model,
  place: (_v, _x, _y, _z, m) => CHAINS[m] ?? null,
  models: Object.values(CHAINS).map((c) => c.model),
  color: '#a98a52',
});
def({
  id: 206,
  key: 'netherFence',
  name: 'Адский забор',
  group: 'base',
  render: 'boxes',
  tex: fenceTex(224),
  opaque: false,
  boxes: fenceBoxes(206),
  color: '#4a2a2a',
});

// ── Models picked by the client's model table (render type 122) ───────────────
// Exchange 142: a cube of terrain slots (grey sides 256, a red circle on the top and bottom 257). Meta 1 (the
// interplanetary exchange) is not in the game: nothing is drawn.
def({
  id: 142,
  key: 'forex',
  name: 'Биржа',
  group: 'machines',
  render: 'boxes',
  tex: (s) => (s <= 1 ? 257 : 256),
  boxes: (_v, _x, _y, _z, m) => (m === 1 ? [] : [FULL]),
  color: '#5a6d7a',
});
def({
  id: 188,
  key: 'flowerpot',
  name: 'Цветочный горшок',
  group: 'base',
  render: 'model',
  tex: all(4),
  opaque: false,
  model: () => 'halloween/head_pot',
  color: '#a85a3a',
});
// Decor 189: the model by meta (the size and the cloth of the table are in the tile entity; the plain table is drawn).
const DECOR = ['table/size-1', 'table/chair', 'table/coffee_table', 'cookies', 'halloween/head_potion'];
def({
  id: 189,
  key: 'decorate',
  name: 'Деревянный стол',
  group: 'base',
  render: 'model',
  tex: all(785),
  opaque: false,
  model: (m) => DECOR[m] ?? DECOR[0],
  models: [...DECOR, 'table/size-2', 'table/size-4', 'table/tablecloth-1', 'table/tablecloth-2', 'table/tablecloth-3'],
  color: '#a98a52',
});

// ── Portal, stone beams, active LCD pixel ─────────────────────────────────────
// Portal 90: the same plate as the barrier 135 (4 px thick, along the row of portal blocks).
def({
  id: 90,
  key: 'portal',
  name: 'Портал',
  group: 'base',
  render: 'barrier',
  tex: all(14),
  opaque: false,
  pass: 'translucent',
  color: '#7a3ad8',
});
// Stone beam 126 (straight; meta & 3: 0 along Z, 1 along X, 2 upright): a 6/16 square bar, all faces drawn, the
// round cut faces (slot 1) at the ends.
const beamTex = (s: number, m: number) => {
  const k = m & 3;
  return (k === 0 && (s === 2 || s === 3)) || (k === 1 && (s === 4 || s === 5)) || (k === 2 && s <= 1) ? 1 : 6;
};
def({
  id: 126,
  key: 'VTube',
  name: 'Каменная балка прямая',
  group: 'base',
  render: 'boxes',
  tex: beamTex,
  opaque: false,
  boxes: (_v, _x, _y, _z, m) => [
    {
      ...((m & 3) === 0
        ? box(0.3125, 0.3125, 0, 0.6875, 0.6875, 1)
        : (m & 3) === 1
          ? box(0, 0.3125, 0.3125, 1, 0.6875, 0.6875)
          : box(0.3125, 0, 0.3125, 0.6875, 1, 0.6875)),
      all: true,
    },
  ],
  color: '#7a7a7a',
});
// Stone beam joint 127 (render type 32: every box of its collision shape is drawn). Meta & 3 = 0 is a straight bar
// along X; otherwise a core with an arm towards each neighbour that is a solid block, a beam, or a tile of the right
// side (113 meta 1 above, meta 2 below).
def({
  id: 127,
  key: 'HTube',
  name: 'Каменная балка вертикальная',
  group: 'base',
  render: 'boxes',
  tex: (s, m) => ((m & 3) === 1 ? 6 : (m & 3) === 0 && s === 4 ? 1 : s === 5 ? 1 : 6),
  opaque: false,
  boxes: (v, x, y, z, m) => {
    if ((m & 3) === 0) return [{ ...box(0, 0.3125, 0.3125, 1, 0.6875, 0.6875), all: true }];
    const joins = (dx: number, dy: number, dz: number) => {
      const id = v.id(x + dx, y + dy, z + dz);
      if (id === 127 || id === 126 || (BLOCKS.get(id)?.opaque ?? false)) return true;
      const nm = v.meta(x + dx, y + dy, z + dz);
      return id === 113 && ((nm === 1 && dy === 1) || (nm === 2 && dy === -1));
    };
    const a = 0.3125;
    const b = 0.6875;
    const c = 0.28125;
    const parts: Bounds[] = [box(0.25, 0.25, 0.25, 0.75, 0.75, 0.75)];
    if (joins(0, -1, 0)) parts.push(box(a, 0, a, b, c, b));
    if (joins(0, 1, 0)) parts.push(box(a, c, a, b, 1, b));
    if (joins(1, 0, 0)) parts.push(box(c, a, a, 1, b, b));
    if (joins(-1, 0, 0)) parts.push(box(0, a, a, c, b, b));
    if (joins(0, 0, 1)) parts.push(box(a, a, c, b, b, 1));
    if (joins(0, 0, -1)) parts.push(box(a, a, 0, b, b, c));
    return parts.map((p) => ({ ...p, all: true }));
  },
  color: '#7a7a7a',
});
// LCD pixel, active 134 (render type 30: a plain cube drawn without face shading): the colour is a slot per meta.
def({
  ...cubeBase,
  id: 134,
  key: 'lcdPixelActive',
  name: 'LCD пиксель (активный)',
  tex: (_s, m) => (m < 16 ? 624 + m : 624),
  color: '#e8e8e8',
});

// Sphere 149 (render type 31): meta 0 a sphere, 1 a cylinder, 2 a pyramid, 3 a cone of stacked blocks. One texture slot.
def({
  id: 149,
  key: 'sphere',
  name: 'Сфера',
  group: 'base',
  render: 'sphere',
  tex: all(1),
  opaque: false,
  color: '#8a8a8a',
});

// Signs 63 (standing, meta = the turn in sixteenths) and 68 (on a wall, meta 2–5 the side): the client draws them with
// its sign model (a board 24×12×2 px and, standing, a stick) at 2/3 of the size; the text is in the tile entity.
def({
  id: 63,
  key: 'signStanding',
  name: 'Блок таблички',
  group: 'base',
  render: 'model',
  tex: all(4),
  opaque: false,
  model: () => 'sign',
  place: (_v, _x, _y, _z, m) => ({ model: 'sign', rotation: 100 + (m & 15) }),
  color: '#a98a52',
});
def({
  id: 68,
  key: 'signWall',
  name: 'Блок таблички',
  group: 'base',
  render: 'model',
  tex: all(4),
  opaque: false,
  model: () => 'sign_wall',
  place: (_v, _x, _y, _z, m) => ({ model: 'sign_wall', rotation: m }),
  color: '#a98a52',
});

export const BLOCKS: ReadonlyMap<number, BlockDef> = new Map(defs.map((d) => [d.id, d]));

export const GROUP_NAMES: Record<Group, string> = {
  base: 'Основа и свет',
  bak: 'БАК',
  producer: 'Синтезатор и структуры',
  machines: 'Машины',
  factory: 'Завод',
  fluids: 'Жидкости',
};

export function blockDef(id: number): BlockDef | undefined {
  return BLOCKS.get(id);
}

/** Name as in the game (item info), or the pool name. */
export function blockName(id: number, meta: number): string {
  const d = BLOCKS.get(id);
  const own = d?.metaName?.(meta);
  if (own) return own;
  const info = itemInfo(id, meta);
  if (info) return info[0];
  return d ? d.name : `Блок ${id}`;
}

/** Game description from item info. */
export function blockDescription(id: number, meta: number): string | undefined {
  return itemInfo(id, meta)?.[1] || undefined;
}

/** Torch-like blocks that a redstone wire connects to (in addition to wires and repeaters). */
export const REDSTONE_PROVIDERS = new Set([55, 69, 75, 76, 129, 177, 230]);
/** Blocks that an electric wire connects to. */
export const ELECTRIC_CONNECT = new Set([170, 171]);
/** Blocks a tube connects to. */
export const TUBE_CONNECT = new Set([172, 171, 173]);

/**
 * Block variant as the game lists items: "id:meta" when that meta is an item of its own (42:6 titanium,
 * 159:2 crusher), otherwise "id:0" (fluid levels, rotations, signal strength stay one entry).
 */
export function variantMeta(id: number, meta: number): number {
  return hasOwnItem(id, meta) ? meta : 0;
}

export function variantKey(id: number, meta: number): string {
  return `${id}:${variantMeta(id, meta)}`;
}

/** Game name of a variant for lists (item name; for unknown items — the pool name). */
export function variantName(id: number, meta: number): string {
  const vm = variantMeta(id, meta);
  return itemInfo(id, vm)?.[0] ?? blockName(id, vm);
}

/** All model names used by the pool (loaded by the viewer). */
export const MODEL_NAMES: readonly string[] = [
  ...new Set(
    [...BLOCKS.values()].flatMap((d) =>
      d.model
        ? [...(d.models ?? []), ...Array.from({ length: 32 }, (_, m) => d.model!(m)).filter((x): x is string => !!x)]
        : [],
    ),
  ),
];
