import { box, NO_ROT } from '../../render/faces';
import { STAIRS } from '../../render/stairs';
import type { Voxels } from '../../render/mesher';
import type { Side, BoxPart, ModelPlace } from '../types';
import { all, planksTex, def, BLOCKS } from '../define';
import { plant } from './shapes';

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
