import { all, def } from '../define';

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
