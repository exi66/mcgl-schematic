import type { Side } from '../types';
import { all, def } from '../define';

// ── 4.5 Fluids (flowing / still) and interaction products ────────────────────
const fluidTex = (base: number) => (s: Side) => (s === 0 || s === 1 ? base : base + 1);
for (const [flowing, still, kind, name, base, color] of [
  [8, 9, 'water', 'Вода', 12 * 16 + 13, '#3b62d6'],
  [10, 11, 'lava', 'Лава', 14 * 16 + 13, '#e35d12'],
  [97, 98, 'plasma', 'Плазма', 16 * 16 + 13, '#9a5cf0'],
  [143, 144, 'oil', 'Нефть', 18 * 16 + 13, '#2b2420'],
] as const) {
  // Plasma and oil have the names swapped in the game's names (*Still = flowing); ids decide.
  for (const [id, state] of [
    [flowing, 'текущая'],
    [still, 'стоячая'],
  ] as const) {
    def({
      id,
      key: kind,
      name: `${name} (${state})`,
      group: 'fluids',
      render: 'fluid',
      fluid: kind,
      tex: fluidTex(base),
      opaque: false,
      pass: kind === 'lava' ? 'solid' : 'translucent',
      color,
    });
  }
}
def({ id: 157, key: 'magma', name: 'Магма', group: 'fluids', render: 'cube', tex: all(298), color: '#7a2a10' });
