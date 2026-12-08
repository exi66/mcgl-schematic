import { box, FULL, NO_ROT, type Bounds, type UvRot } from '../shape';
import type { BoxPart } from '../types';
import { all, slabTex, def } from '../define';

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
  facing: 'fromSouth',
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
  facing: 'fromSouth',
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
  facing: 'stairs',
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
  facing: 'wedge',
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
export const turn = (turned: number[], r = 1): UvRot => {
  const rot: UvRot = [0, 0, 0, 0, 0, 0];
  for (const s of turned) rot[s] = r;
  return rot;
};

// Log 17 (oak; meta & 3 wood kind, meta >> 2: 0 upright, 1 along X, 2 along Z): the end texture on the cut faces.
const LOG_BARK = [20, 116, 117, 153];
const LOG_END = [21, 184, 185, 189];
def({
  id: 17,
  facing: 'log',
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
  facing: 'quartz',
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
  facing: 'fromSouth',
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
