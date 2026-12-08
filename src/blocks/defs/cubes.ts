import { box } from '../shape';
import {
  all,
  BRICK_TINT,
  COLOR_SLAB_TINT,
  LEAVES_TINT,
  LEAVES_LIVE_TINT,
  sandstoneTex,
  planksTex,
  slabTex,
  def,
} from '../define';

// ── Cube blocks of the client ─────────────────────────────────────────────────
// Every block below is a block class of the client with the standard cube drawing (render type 0), or a box of it
// (slabs, carpet, farmland, cake). The textures per side and meta are taken from the class's texture function;
// where a block carries a colour multiplier (brick, coloured slabs and leaves) it is `tint`.
export const cubeBase = { group: 'base', render: 'cube' } as const;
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
def({
  ...cubeBase,
  id: 86,
  facing: 'fromSouth',
  key: 'pumpkin',
  name: 'Тыква',
  tex: pumpkinTex(false),
  color: '#d8841a',
});
def({
  ...cubeBase,
  id: 91,
  facing: 'fromSouth',
  key: 'litpumpkin',
  name: 'Светильник Джека',
  tex: pumpkinTex(true),
  color: '#e8a02a',
});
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
def({
  ...cubeBase,
  id: 117,
  facing: 'mushroom',
  key: 'mushroomBrown',
  name: 'Часть гриба',
  tex: mushroomTex(0),
  color: '#8a6a4a',
});
def({
  ...cubeBase,
  id: 119,
  facing: 'mushroom',
  key: 'mushroomRed',
  name: 'Часть гриба',
  tex: mushroomTex(1),
  color: '#b04040',
});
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
  facing: 'fromSouth',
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
  facing: 'fromSouth',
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
