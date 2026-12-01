import { all, topBottom, FIELD_TINT, def } from '../define';

// ── 4.3 Uranium synthesizer and its structures ───────────────────────────────
def({
  id: 131,
  key: 'nuclearProducer',
  name: 'Синтезатор',
  group: 'producer',
  render: 'cube',
  tex: all(281),
  color: '#3f7f4f',
});
def({ id: 49, key: 'obsidian', name: 'Обсидиан', group: 'producer', render: 'cube', tex: all(37), color: '#1d1530' });
def({
  id: 177,
  key: 'redBlock',
  name: 'Блок редстоуна',
  group: 'producer',
  render: 'cube',
  tex: all(464),
  opaque: false,
  color: '#b31b1b',
});
def({
  id: 100,
  key: 'number',
  name: 'Цифра',
  group: 'producer',
  render: 'cube',
  tex: (_s, m) => (m === 15 ? 368 : 368 + (m < 10 ? m : m + 6)),
  color: '#e8e8e8',
});
def({
  id: 178,
  key: 'stealBlock',
  name: 'Стальной блок',
  group: 'producer',
  render: 'cube',
  tex: (_s, m) => (m === 1 ? 498 : m === 2 ? 58 : 497),
  color: '#8d99a6',
});
def({
  id: 179,
  key: 'nickelBlock',
  name: 'Никелевый блок',
  group: 'producer',
  render: 'cube',
  tex: (s, m) => (m === 1 ? 467 - 16 : m > 1 ? 928 + m : s === 0 ? 467 - 15 : s === 1 ? 468 : 467),
  color: '#b7b48f',
});
def({
  id: 129,
  key: 'counter',
  name: 'Счётчик',
  group: 'producer',
  render: 'cube',
  tex: (_s, m) => (m === 0 ? 368 : 368 + (m < 10 ? m : 0)),
  opaque: false,
  color: '#dcdcdc',
});
def({
  id: 231,
  key: 'efGenerator',
  name: 'Генератор энергополя',
  group: 'producer',
  render: 'cube',
  tex: topBottom(309, 310, 310),
  color: '#4d6fa8',
});
def({
  id: 135,
  key: 'barrier',
  name: 'Барьер',
  group: 'producer',
  render: 'barrier',
  tex: all(14),
  opaque: false,
  pass: 'translucent',
  color: '#7fb6ff',
});
def({
  id: 248,
  key: 'efBridge',
  name: 'Энергомост',
  group: 'producer',
  render: 'cube',
  tex: all(501),
  opaque: false,
  pass: 'translucent',
  color: '#86e0ff',
});
def({
  id: 229,
  key: 'energyField',
  name: 'Энергополе',
  group: 'producer',
  render: 'fieldCube',
  tex: all(496),
  tint: (_s, m) => FIELD_TINT(m) ?? FIELD_TINT(0),
  opaque: false,
  pass: 'translucent',
  color: '#6ad1ff',
});
