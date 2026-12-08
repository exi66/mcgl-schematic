import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HD_MODELS, modelTextureUrl } from '../src/render/model-textures';

describe('HD model textures', () => {
  it('HD_MODELS lists exactly the models that have a *_hd.png', () => {
    const found: string[] = [];
    const walk = (dir: string, rel: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) walk(`${dir}/${e.name}`, rel ? `${rel}/${e.name}` : e.name);
        else if (e.name.endsWith('_hd.png')) found.push(rel);
      }
    };
    walk('public/assets/media/graph/block', '');
    expect(found.sort()).toEqual([...HD_MODELS].sort());
  });

  it('picks the HD file only for models that have one', () => {
    expect(modelTextureUrl('/', 'chest', true)).toBe('/assets/media/graph/block/chest/chest_hd.png');
    expect(modelTextureUrl('/', 'chest', false)).toBe('/assets/media/graph/block/chest/chest.png');
    expect(modelTextureUrl('/', 'door_wood@mirror', true)).toBe('/assets/media/graph/block/door_wood/door_wood_hd.png');
    expect(modelTextureUrl('/', 'pump', true)).toBe('/assets/media/graph/block/pump/pump.png');
    expect(modelTextureUrl('/', 'mob:halloween/angel', false)).toBe(
      '/assets/media/graph/mob/halloween/angel/angel.png',
    );
    expect(existsSync('public/assets/media/graph/block/chest/chest_hd.png')).toBe(true);
  });
});
