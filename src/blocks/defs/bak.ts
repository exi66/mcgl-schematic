import { FULL } from '../shape';
import { all, topBottom, PARTICLESPRAY_MODELS, halfStep, pistonTex, repeaterTex, def } from '../define';
import type { Voxels } from '../../schematic/voxels';
import { teFacing, teNumber, teSide, teString } from '../../schematic/tile-entities';
import type { ModelPlace } from '../types';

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
/** The mixer and the barrels turn by their records; the other devices by their meta, which is their type. */
const deviceFacing = (m: number) =>
  m === 12 ? { kind: 'ConcreteMixer', side: 3 } : m === 13 || m === 14 ? { kind: 'Barrel', side: 3 } : undefined;

// Devices 159 (SCHEMATIC.md 4.15). The meta is the type; the client still turns a model by it like any other
// (2, 4, 5), unless the tile entity gives a facing.
function devicePlace(v: Voxels, x: number, y: number, z: number, meta: number): ModelPlace | null {
  const te = v.te?.(x, y, z);
  const model = PARTICLESPRAY_MODELS[meta];
  if (!model || meta === 10) return null;
  if (meta === 11) return drawingTable(v, x, y, z);
  const rotation = teFacing(te) ?? (meta < 10 ? meta : 0);
  if (meta === 13) {
    const wood = Math.min(Math.max(teNumber(te, 'variant') ?? 0, 0), 4);
    return { model: `barrel/barrel${wood + 1}_squad`, rotation };
  }
  return { model, rotation };
}

/** A pair of drawing tables is one model, drawn by one of the two; without a record the pair is found by neighbours. */
function drawingTable(v: Voxels, x: number, y: number, z: number): ModelPlace | null {
  const te = v.te?.(x, y, z);
  const part = teString(te, 'part');
  if (part === 'second') return null;
  if (part === 'main') return { model: 'drawtable', rotation: teFacing(te), ...halfStep(teSide(te, 'other')) };
  const pair = (dx: number, dz: number) => v.id(x + dx, y, z + dz) === 159 && v.meta(x + dx, y, z + dz) === 11;
  if (pair(-1, 0) || pair(0, -1)) return null;
  if (pair(1, 0)) return { model: 'drawtable', rotation: 3, ...halfStep(5) };
  if (pair(0, 1)) return { model: 'drawtable', rotation: 4, ...halfStep(3) };
  return { model: 'drawtable' };
}

/** A single drawing table (meta 10) is a cube: planks below, a top and two kinds of sides. */
const drawingTableTex = (s: number) => (s === 1 ? 752 : s === 0 ? 784 : s >= 4 ? 753 : 754);

def({
  id: 159,
  recordFacing: deviceFacing,
  key: 'particlespray',
  name: 'Источник частиц',
  group: 'bak',
  render: 'model',
  tex: (s, m) => (m === 10 ? drawingTableTex(s) : m === 0 && (s === 0 || s === 1) ? 310 : 311),
  opaque: false,
  // Model by meta, as the client picks it (the tile entity type follows the meta).
  model: (m) => (m === 10 ? undefined : PARTICLESPRAY_MODELS[m]),
  models: [...new Set(Object.values(PARTICLESPRAY_MODELS)), 'barrel/barrel2_squad'],
  place: devicePlace,
  // The power transmitter is two blocks high.
  tall: (m) => m === 3,
  // The cells that are cubes: the particle source and the single drawing table.
  boxes: (_v, _x, _y, _z, m) => (m === 0 || m === 10 ? [FULL] : []),
  metaName: (m) => (m === 13 ? 'Деревянная бочка' : m === 14 ? 'Металлическая бочка' : undefined),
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
  facing: 'sixSides',
  key: 'detector',
  name: 'Детектор',
  group: 'bak',
  render: 'cube',
  tex: (s, m) => (s === (m & 7) ? 316 : 315),
  color: '#59606b',
});
def({
  id: 33,
  facing: 'sixSides',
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
  facing: 'sixSides',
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
  facing: 'sixSides',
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
  facing: 'lever',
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
  facing: 'fromNorth',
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
  facing: 'fromNorth',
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
  facing: 'torch',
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
  facing: 'torch',
  key: 'torchRedstone',
  name: 'Красный факел',
  group: 'bak',
  render: 'torch',
  tex: all(99),
  opaque: false,
  pass: 'cutout',
  color: '#e03030',
});
