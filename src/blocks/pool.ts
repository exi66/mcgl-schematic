// Block pool: id/meta → name, render kind and textures. The single source of truth for blocks.
// Names shown to the user come from the game's item info (iteminfo.ts) when it has them.
// Texture numbers are slots of public/assets/terrain.png (see src/render/atlas.ts), taken from the game client.

import { hasOwnItem, itemInfo } from './iteminfo';
import { box, FULL, NO_ROT, type Bounds, type UvRot } from '../render/faces';
import { BIRCH_TINT, FOLIAGE_TINT, GRASS_TINT, SPRUCE_TINT, type Rgb } from '../render/biome';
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

// Stone slab 44: the lower half of a block. Only meta 0 (stone) has its own textures so far.
def({
  id: 44,
  key: 'stoneSlab',
  name: 'Каменный полублок',
  group: 'base',
  render: 'bounded',
  tex: (s) => (s > 1 ? 5 : 6),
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
def({ ...plant, id: 81, key: 'cactus', name: 'Кактус', render: 'cactus', tex: all(70), color: '#2a7a2a' });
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
    const caseA = () => ((rot[1] = 1), (rot[0] = 2), (rot[3] = 1), (rot[2] = 2));
    const caseB = () => ((rot[0] = 1), (rot[1] = 2), (rot[3] = 2), (rot[2] = 1));
    const caseC = () => ((rot[0] = 3), (rot[1] = 3), (rot[5] = 2), (rot[4] = 1));
    if (m & 8) {
      if (v.id(x - 1, y, z) === 85) caseA();
      else if (v.id(x + 1, y, z) === 85) caseB();
      else if (v.id(x, y, z - 1) === 85) caseC();
      else ((rot[5] = 1), (rot[4] = 2));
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
