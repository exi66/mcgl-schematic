import { all, def } from '../define';

// ── Panes (the same class as 102) ─────────────────────────────────────────────
// Iron bars 101: the face and the edge both come from rows of slots (meta 1 — the next row of the face).
def({
  id: 101,
  key: 'fenceIron',
  name: 'Железная решетка',
  group: 'base',
  render: 'pane',
  tex: (_s, m) => 85 + m * 16,
  edge: 85,
  opaque: false,
  pass: 'cutout',
  color: '#8a8a90',
});
// Coloured glass pane 253: sixteen colours; the face and the edge each have a row of slots.
def({
  id: 253,
  key: 'thinGlassColored',
  name: 'Белая стеклянная панель',
  group: 'base',
  render: 'pane',
  tex: (_s, m) => 688 + m,
  edge: 704,
  opaque: false,
  // The same half-transparent glass as the block 95: a cut-out pass would drop its filling.
  pass: 'translucent',
  color: '#cfe8ef',
});

// Melon stem 105: the same drawing as the pumpkin stem 104, bends towards a melon.
def({
  id: 105,
  key: 'melonStem',
  name: 'Арбузная лоза',
  group: 'base',
  render: 'stem',
  tex: all(111),
  fruit: 103,
  opaque: false,
  pass: 'cutout',
  color: '#60a030',
});
