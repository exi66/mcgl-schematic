import { box, FULL } from '../shape';
import { all, halfStep, def } from '../define';
import type { Voxels } from '../../schematic/voxels';
import { teFacing, teSide, teString } from '../../schematic/tile-entities';
import type { ModelPlace } from '../types';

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
const px = 1 / 16;
const POT = [
  box(5 * px, 0, 5 * px, 6 * px, 6 * px, 11 * px),
  box(10 * px, 0, 5 * px, 11 * px, 6 * px, 11 * px),
  box(6 * px, 0, 5 * px, 10 * px, 6 * px, 6 * px),
  box(6 * px, 0, 10 * px, 10 * px, 6 * px, 11 * px),
  box(6 * px, 0, 6 * px, 10 * px, px, 10 * px),
];
// A player's head 187 has no shape of its own: the head is drawn from the tile entity (extras), a human one without it.
def({
  id: 187,
  recordFacing: () => ({ kind: 'Head', yaw: true }),
  key: 'skull',
  name: 'Голова игрока',
  group: 'base',
  render: 'none',
  tex: all(4),
  opaque: false,
  color: '#b98a6a',
});
def({
  id: 188,
  recordFacing: (m) => (m === 1 ? { kind: 'FlowerPot', side: 3 } : undefined),
  key: 'flowerpot',
  name: 'Цветочный горшок',
  group: 'base',
  render: 'model',
  // Meta 0 is a wooden pot of walls and a floor (the soil and the plant come from the tile entity), 1 — a skull.
  tex: (_s, m) => (m === 0 ? 784 : 4),
  opaque: false,
  model: (m) => (m === 0 ? undefined : 'halloween/head_pot'),
  models: ['halloween/head_pot'],
  place: (v, x, y, z, m) =>
    m === 0 ? null : { model: 'halloween/head_pot', rotation: teFacing(v.te?.(x, y, z)) ?? m },
  boxes: (_v, _x, _y, _z, m) => (m === 0 ? POT : []),
  color: '#a85a3a',
});
// Decor 189: the model by meta; the tile entity gives the facing, the pairing of tables and the cloth
// (SCHEMATIC.md 4.14).
const DECOR = ['table/size-1', 'table/chair', 'table/coffee_table', 'cookies', 'halloween/head_potion'];
function decorPlace(v: Voxels, x: number, y: number, z: number, meta: number): ModelPlace[] | null {
  const te = v.te?.(x, y, z);
  const rotation = teFacing(te) ?? meta;
  if (meta !== 0 && meta !== 2) return [{ model: DECOR[meta] ?? DECOR[0], rotation }];
  const part = teString(te, 'part');
  if (part === 'second') return null;
  const long = part === 'main';
  const shift = long ? halfStep(teSide(te, 'other')) : {};
  if (meta === 2) return [{ model: long ? 'table/coffee_table2' : 'table/coffee_table', rotation, ...shift }];
  const table = [{ model: long ? 'table/size-2' : 'table/size-1', rotation, ...shift }];
  // The item of a table is its cloth.
  if (te?.item !== undefined)
    table.push({ model: long ? 'table/tablecloth-2' : 'table/tablecloth-1', rotation, ...shift });
  return table;
}
/** Chairs, coffee tables and jars turn by their records. */
const decorFacing = (m: number) =>
  m === 1
    ? { kind: 'Chair', side: 3 }
    : m === 2
      ? { kind: 'CoffeeTable', side: 2 }
      : m === 3
        ? { kind: 'Jar', side: 3 }
        : undefined;
def({
  id: 189,
  recordFacing: decorFacing,
  key: 'decorate',
  name: 'Деревянный стол',
  group: 'base',
  render: 'model',
  tex: all(785),
  opaque: false,
  model: (m) => DECOR[m] ?? DECOR[0],
  place: decorPlace,
  models: [
    ...DECOR,
    'table/size-2',
    'table/size-4',
    'table/coffee_table2',
    'table/tablecloth-1',
    'table/tablecloth-2',
    'table/tablecloth-3',
  ],
  color: '#a98a52',
});
