import { GRASS_TINT } from '../../render/biome';
import type { Side } from '../types';
import { def } from '../define';

// ── Plants (render type 1, the same drawing as the rose 38) ───────────────────
const cross = (id: number, key: string, name: string, tex: (s: Side, m: number) => number, color: string) =>
  def({ id, key, name, group: 'base', render: 'cross', tex, opaque: false, pass: 'cutout', color });
// Sapling 6: the kind is meta & 15.
const SAPLING = new Map([
  [1, 63],
  [2, 79],
  [3, 338],
  [4, 404],
  [8, 515],
  [9, 517],
  [10, 518],
  [11, 513],
  [12, 512],
  [13, 514],
  [14, 516],
]);
cross(6, 'sapling', 'Саженец дуба', (_s, m) => SAPLING.get(m & 15) ?? 15, '#4a8a3a');
cross(30, 'web', 'Паутина', () => 11, '#e8e8e8');
cross(32, 'deadbush', 'Мертвый куст', () => 55, '#7a5a3a');
// Flower 37 (meta picks the flower).
const FLOWER = new Map([
  [1, 406],
  [2, 382],
  [3, 383],
  [4, 366],
  [5, 367],
]);
cross(37, 'flower', 'Одуванчик', (_s, m) => FLOWER.get(m) ?? 13, '#e8d820');
cross(39, 'mushroomBrownPlant', 'Коричневый гриб', () => 29, '#8a6a4a');
cross(40, 'mushroomRedPlant', 'Мухомор', () => 28, '#c03030');
cross(83, 'reeds', 'Тростник', () => 73, '#8ac860');
def({
  id: 123,
  key: 'smallTree',
  name: 'Куст',
  group: 'base',
  render: 'cross',
  tex: () => 355,
  tint: () => GRASS_TINT,
  opaque: false,
  pass: 'cutout',
  color: '#4a8a3a',
});
cross(152, 'mushroomBlue', 'Синий гриб', () => 261, '#3a5ac8');
cross(156, 'tropicLiana', 'Тропическая лиана', () => 290, '#4a8a3a');
// Tomato bush 220: 1 ripe, 2–5 other stages with a row of slots, 6–8 slots of their own.
cross(
  220,
  'tomatoVine',
  'Куст помидора',
  (_s, m) => (m === 1 ? 292 : m >= 2 && m <= 5 ? 303 + m : m >= 6 && m <= 8 ? 346 + m : 291),
  '#c83a3a',
);
cross(224, 'coralAlive', 'Коралл', () => 294, '#e86a8a');
