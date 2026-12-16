import { readdirSync } from 'node:fs';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { getPlugins } from '../src/plugins';

describe('plugins', () => {
  const folders = readdirSync('src/plugins', { withFileTypes: true })
    .filter((f) => f.isDirectory() && f.name !== 'sdk')
    .map((f) => f.name)
    .sort();

  it('every folder is a plugin with its id', () => {
    expect(getPlugins().map((p) => p.id)).toEqual(folders);
  });

  it('has its strings added under the id', () => {
    for (const id of folders) expect(i18next.t(`${id}.name` as 'mapart.name')).not.toBe(`${id}.name`);
  });
});
