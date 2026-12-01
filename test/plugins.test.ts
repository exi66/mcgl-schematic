import { describe, expect, it } from 'vitest';
import type { Plugin } from '../src/plugins/api';
import { getPlugins, registerPlugin } from '../src/plugins/registry';

const plugin = (id: string): Plugin => ({ id, name: id });

describe('plugin registry', () => {
  it('adds plugins in order and removes them', () => {
    const off = registerPlugin(plugin('a'));
    registerPlugin(plugin('b'))();
    expect(getPlugins().map((p) => p.id)).toEqual(['a']);
    off();
    off(); // twice is harmless
    expect(getPlugins()).toEqual([]);
  });

  it('rejects a taken id and changes the list identity on every change', () => {
    const before = getPlugins();
    const off = registerPlugin(plugin('c'));
    expect(getPlugins()).not.toBe(before);
    expect(() => registerPlugin(plugin('c'))).toThrow();
    off();
  });
});
