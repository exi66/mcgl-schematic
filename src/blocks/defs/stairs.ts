import type { Side, Pass } from '../types';
import { all, sandstoneTex, def } from '../define';

// ── Stairs of the client (the same class as the wooden stairs 53) ─────────────
// The texture is the one of the block they are made of, at a fixed meta of it.
const stairs = (id: number, key: string, name: string, texture: number, color: string, pass: Pass = 'solid') =>
  def({
    id,
    key,
    name,
    group: 'base',
    render: 'stairs',
    facing: 'stairs',
    tex: all(texture),
    opaque: false,
    pass,
    color,
  });
stairs(67, 'stairsStone', 'Булыжниковые ступеньки', 16, '#7a7a7a');
stairs(108, 'stairsBrick', 'Краснокирпичные ступеньки', 7, '#9a4a3a');
stairs(109, 'stairsStoneBrickSmooth', 'Каменнокирпичные ступеньки', 1008, '#7a7a7a');
stairs(162, 'stairsWoodPine', 'Сосновые ступеньки', 785, '#7a5a3a');
stairs(163, 'stairsWoodBrich', 'Березовые ступеньки', 786, '#d8cc9a');
stairs(164, 'stairsWoodJungle', 'Свитениевые ступеньки', 787, '#a8784a');
stairs(165, 'stairsWoodPalm', 'Пальмовые ступеньки', 788, '#b8944a');
stairs(168, 'marbleStairs', 'Мраморные ступеньки', 435, '#d8d8d8');
stairs(207, 'stairsNetherBrick', 'Адские ступеньки', 224, '#4a2a2a');
stairs(218, 'stairsQuartz', 'Кварцевые ступеньки', 215, '#e8e4dc');
stairs(222, 'stairsObsidian', 'Обсидиановые ступеньки', 37, '#1d1530');
stairs(249, 'stairsWoodChalk', 'Силикатные ступеньки', 277, '#d8d4c8');
stairs(255, 'stairsGlass', 'Стеклянные ступеньки', 912, '#cfe8ef', 'cutout');

// ── Diagonal half-blocks (the same class as 233) ──────────────────────────────
// Faces that the wedge cuts at a slant take the block's own slot (480 + the distance from 233 + 1); the rest — the
// texture of the block it is made of.
const rampTex = (id: number, model: (s: number) => number) => (s: Side, m: number) => {
  const own = 481 + id - 233;
  if (s === 1 && m >= 8 && m <= 11) return own;
  if (s === 0 && m >= 12) return own;
  if ((s === 1 && m < 4) || (s === 0 && m >= 4 && m < 8)) return model(2);
  return model(s);
};
const ramp = (id: number, key: string, name: string, model: (s: number) => number, color: string, pass: Pass) =>
  def({
    id,
    key,
    name,
    group: 'base',
    render: 'wedge',
    facing: 'wedge',
    tex: rampTex(id, model),
    opaque: false,
    pass,
    color,
  });
ramp(234, 'halfBlockWood', 'Деревянный полублок', () => 784, '#a98a52', 'cutout');
ramp(235, 'halfBlockBrick', 'Кирпичный полублок', () => 7, '#9a4a3a', 'cutout');
ramp(236, 'halfBlockGlass', 'Стеклянный полублок', () => 912, '#cfe8ef', 'cutout');
ramp(237, 'halfBlockStoneBrick', 'Камнекирпичный полублок', () => 1008, '#7a7a7a', 'cutout');
ramp(238, 'halfBlockSandStone', 'Песчаный полублок', (s) => sandstoneTex(s, 0), '#d8cc8f', 'cutout');
