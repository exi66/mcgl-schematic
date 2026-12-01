import { all, topBottom, TONED_TINT, def } from '../define';

// ── 4.4 Machines ──────────────────────────────────────────────────────────────
def({
  id: 170,
  key: 'electricWire',
  name: 'Электропровод',
  group: 'machines',
  render: 'electricWire',
  tex: all(164),
  opaque: false,
  pass: 'cutout',
  color: '#2a5bd7',
});
def({
  id: 171,
  key: 'pump',
  name: 'Насос',
  group: 'machines',
  render: 'model',
  tex: (s) => (s === 0 || s === 1 ? 433 : 449),
  opaque: false,
  model: () => 'pump',
  color: '#5a6d7a',
});
def({
  id: 172,
  key: 'tubeWire',
  name: 'Труба',
  group: 'machines',
  render: 'tube',
  tex: all(448),
  opaque: false,
  color: '#7d8c99',
});
def({
  id: 173,
  key: 'tank',
  name: 'Бак',
  group: 'machines',
  render: 'model',
  tex: (s) => (s === 0 || s === 1 ? 438 : 454),
  opaque: false,
  model: () => 'tank',
  color: '#6f8796',
});
def({
  id: 243,
  key: 'compressor',
  name: 'Компрессор',
  group: 'machines',
  render: 'cube',
  tex: topBottom(322, 321, 321),
  color: '#7a7f86',
});
def({
  id: 154,
  key: 'tonedGlass',
  name: 'Тонированное стекло',
  group: 'machines',
  render: 'cube',
  tex: all(276),
  tint: (_s, m) => TONED_TINT(m),
  opaque: false,
  pass: 'translucent',
  color: '#4c5a66',
});
