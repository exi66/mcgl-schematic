import { box, type Bounds } from '../shape';
import { all, def, BLOCKS } from '../define';
import { cubeBase } from './cubes';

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
  facing: 'beam',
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
  facing: 'sign',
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
  facing: 'sides',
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
