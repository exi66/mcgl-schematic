import { box, FULL, type Bounds, type UvRot, gateBoxes, STAIRS } from '../shape';
import { BIRCH_TINT, FOLIAGE_TINT, GRASS_TINT, SPRUCE_TINT } from '../biome';
import type { Voxels } from '../../schematic/voxels';
import { all, def, BLOCKS } from '../define';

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

// Blocks tinted by the biome (see src/blocks/biome.ts).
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

// Plants and thin shapes, each drawn by its own client routine (src/render/mesh/special.ts).
export const plant = {
  group: 'base',
  opaque: false,
  pass: 'cutout',
} as const;
def({
  ...plant,
  id: 116,
  facing: 'sides',
  key: 'liana',
  name: 'Джамп лиана',
  render: 'ladder',
  tex: all(389),
  color: '#4a8a3a',
});
def({ ...plant, id: 106, facing: 'vine', key: 'vine', name: 'Лоза', render: 'vine', tex: all(143), color: '#4a8a3a' });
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
def({
  ...plant,
  id: 197,
  facing: 'fromSouth',
  key: 'cocoa',
  name: 'Какао-бобы',
  render: 'cocoa',
  tex: all(168),
  color: '#8a5a2a',
});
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
  facing: 'fromSouth',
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
  facing: 'button',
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
  facing: 'codeLock',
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
  facing: 'trapdoor',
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
  facing: 'trapdoor',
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
