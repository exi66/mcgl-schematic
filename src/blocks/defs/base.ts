import { box, FULL } from '../shape';
import { all, def } from '../define';

// ── 4.1 Base and light ────────────────────────────────────────────────────────
def({ id: 4, key: 'cobblestone', name: 'Булыжник', group: 'base', render: 'cube', tex: all(16), color: '#7a7a7a' });
def({
  id: 138,
  facing: 'lamp',
  key: 'lamp',
  name: 'Лампочка',
  group: 'base',
  render: 'lamp',
  tex: all(264),
  pass: 'cutout',
  color: '#f4e9a8',
});
// Glowstone 89 (render type 127): meta 0 the usual one, 1 white, 2 violet, 3 diamond. Meta 4 is a glass cube with a
// small usual glowstone (4/16 in from every side) in it. It is not an opaque cube.
const GLOWSTONE_TEX = [105, 186, 187, 188, 912];
const GLOWSTONE_CORE = box(0.25, 0.25, 0.25, 0.75, 0.75, 0.75);
def({
  id: 89,
  key: 'glowStone',
  name: 'Светокамень',
  group: 'base',
  render: 'boxes',
  tex: (_s, m) => GLOWSTONE_TEX[m] ?? 105,
  opaque: false,
  boxes: (_v, _x, _y, _z, m) => (m === 4 ? [{ ...GLOWSTONE_CORE, tex: all(105) }, FULL] : [FULL]),
  color: '#d9b25c',
});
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
