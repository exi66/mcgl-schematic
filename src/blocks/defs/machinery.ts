import type { Voxels } from '../../render/mesher';
import { all, def } from '../define';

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
