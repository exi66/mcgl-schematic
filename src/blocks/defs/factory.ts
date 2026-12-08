import { furnaceTex, def } from '../define';

// ── Factory ───────────────────────────────────────────────────────────────────
def({
  id: 61,
  facing: 'sidesSouth',
  key: 'stoneOvenIdle',
  name: 'Печь',
  group: 'factory',
  render: 'cube',
  tex: furnaceTex(false),
  color: '#6b6b6b',
});
def({
  id: 62,
  facing: 'sidesSouth',
  key: 'stoneOvenActive',
  name: 'Работающая печь',
  group: 'factory',
  render: 'cube',
  tex: furnaceTex(true),
  color: '#8a6b4b',
});
// Cauldron (item 380 places block 211): the vanilla cauldron shape — outer cube, inner walls and a floor.
// Meta 1 (witch cauldron) is a model; the client picks it by the fill level kept in the tile entity (empty, min,
// middle, full), which a schematic lacks, so the empty one is drawn.
def({
  id: 211,
  key: 'cauldron',
  name: 'Котёл',
  group: 'factory',
  render: 'cauldron',
  tex: (s) => (s === 1 ? 138 : s === 0 ? 155 : 154),
  opaque: false,
  pass: 'cutout',
  model: (m) => (m === 1 ? 'halloween/cauldron_empty' : undefined),
  models: ['empty', 'min', 'middle', 'full'].map((n) => `halloween/cauldron_${n}`),
  color: '#3a3a3a',
});
