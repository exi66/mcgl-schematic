import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { animatePositions, buildModelGeometry, parseAnimation, parseModel, quatMul, quatSlerp } from '@/render/model';

const read = (p: string) =>
  readFileSync(`public/assets/media/graph/${p.startsWith('particle') ? 'mob' : 'block'}/${p}`, 'utf8');

describe('model animation', () => {
  it.each([
    ['pump', 'pump/pump', 'pump/pump_run'],
    ['tank', 'tank/tank', 'tank/tank_run'],
    ['factory-1', 'factory/factory-1/factory-1', 'factory/factory-1/factory-1_run'],
  ])('%s: the animation moves the model and loops', (name, model, anim) => {
    const def = parseModel(name, read(`${model}.xml`));
    const a = parseAnimation(read(`${anim}.xml`));
    expect(def.animations).toContain('run');
    expect(a.duration).toBeGreaterThan(0);
    const rest = buildModelGeometry(def);
    const pos = new Float32Array(rest.positions.length);
    const col = new Float32Array(rest.colors.length);

    animatePositions(def, a, 0, pos, col);
    const start = Float32Array.from(pos);
    if (name === 'pump') for (let i = 0; i < pos.length; i++) expect(pos[i]).toBeCloseTo(rest.positions[i], 3);

    animatePositions(def, a, a.duration / 2 / 20, pos, col);
    let moved = 0;
    for (let i = 0; i < pos.length; i++) moved += Math.abs(pos[i] - start[i]);
    expect(moved).toBeGreaterThan(0.1);

    // One full duration later the animation is where it began.
    animatePositions(def, a, a.duration / 20, pos, col);
    for (let i = 0; i < pos.length; i++) expect(pos[i]).toBeCloseTo(start[i], 2);
  });

  it('quaternion helpers follow the client', () => {
    expect(quatMul([1, 0, 0, 0], [0.5, 0.5, 0.5, 0.5])).toEqual([0.5, 0.5, 0.5, 0.5]);
    const half = quatSlerp([1, 0, 0, 0], [0, 0, 1, 0], 0.5);
    expect(half[0]).toBeCloseTo(Math.SQRT1_2);
    expect(half[2]).toBeCloseTo(Math.SQRT1_2);
  });
});
