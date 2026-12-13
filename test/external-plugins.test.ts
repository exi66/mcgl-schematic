import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Plugin } from '../src/plugins/api';
import {
  addPlugin,
  DEFAULT_PLUGINS,
  externalState,
  loadPlugin,
  pluginUrl,
  removePlugin,
  resetExternal,
  restoreDefaults,
} from '../src/plugins/external';
import { getPlugins } from '../src/plugins/registry';

const URL_A = 'https://example.org/a/plugin.js';
const DEFAULT = DEFAULT_PLUGINS[0].url;

const moduleOf = (plugin: Partial<Plugin>, apiVersion = 1) => ({ default: { apiVersion, plugin } });
const modules: Record<string, unknown> = {};
const importer = vi.fn(async (url: string) => {
  const module = modules[url.split('?')[0]];
  if (!module) throw new TypeError('Failed to fetch');
  return module;
});

const storage = new Map<string, string>();

beforeEach(() => {
  storage.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  for (const key of Object.keys(modules)) delete modules[key];
  modules[DEFAULT] = moduleOf({ id: 'simulated', name: 'БАК' });
  modules[URL_A] = moduleOf({ id: 'a', name: 'A' });
  resetExternal(importer);
});

afterEach(() => {
  resetExternal(importer);
  importer.mockClear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const urls = () => externalState().plugins.map((p) => p.url);

describe('third-party plugins', () => {
  it('lists the default one without importing it', () => {
    expect(urls()).toEqual([DEFAULT]);
    expect(externalState().plugins[0]).toMatchObject({ id: 'simulated', status: 'idle' });
    expect(importer).not.toHaveBeenCalled();
  });

  it('registers a plugin once, however often it is asked for', async () => {
    await Promise.all([loadPlugin(DEFAULT), loadPlugin(DEFAULT)]);
    await loadPlugin(DEFAULT);
    expect(importer).toHaveBeenCalledTimes(1);
    expect(getPlugins().map((p) => p.id)).toEqual(['simulated']);
    expect(externalState().plugins[0]).toMatchObject({ status: 'loaded', name: 'БАК' });
  });

  it('keeps what the user has added and removed', async () => {
    await addPlugin(`  ${URL_A} `);
    removePlugin(DEFAULT);
    expect(getPlugins().map((p) => p.id)).toEqual(['a']);
    // another page load
    resetExternal(importer);
    expect(urls()).toEqual([URL_A]);
    expect(externalState()).toMatchObject({ removedDefaults: true, plugins: [{ id: 'a', name: 'A' }] });
    restoreDefaults();
    expect(urls()).toEqual([DEFAULT, URL_A]);
    removePlugin(URL_A);
    expect(urls()).toEqual([DEFAULT]);
  });

  it('does not save a plugin that did not load', async () => {
    const cases: [unknown, string][] = [
      [undefined, 'network'],
      [{}, 'format'],
      [moduleOf({ id: 'a', name: 'A' }, 2), 'version'],
      [moduleOf({ id: 'toolbar', name: 'A' }), 'id'],
      [moduleOf({ id: 'A b', name: 'A' }), 'id'],
    ];
    for (const [module, code] of cases) {
      modules[URL_A] = module;
      await expect(addPlugin(URL_A)).rejects.toMatchObject({ code });
      expect(urls()).toEqual([DEFAULT]);
    }
    expect(getPlugins()).toEqual([]);
  });

  it('refuses a second plugin with a taken id', async () => {
    await loadPlugin(DEFAULT);
    modules[URL_A] = moduleOf({ id: 'simulated', name: 'Fake' });
    await expect(addPlugin(URL_A)).rejects.toMatchObject({ code: 'id' });
    expect(getPlugins().map((p) => p.name)).toEqual(['БАК']);
  });

  it('tries a failed one again at another address', async () => {
    delete modules[DEFAULT];
    await expect(loadPlugin(DEFAULT)).rejects.toMatchObject({ code: 'network' });
    expect(externalState().plugins[0]).toMatchObject({ status: 'failed', error: 'network' });
    modules[DEFAULT] = moduleOf({ id: 'simulated', name: 'БАК' });
    await loadPlugin(DEFAULT);
    expect(importer.mock.calls.at(-1)![0]).toBe(`${DEFAULT}?retry=1`);
  });

  it('does not register a plugin removed while it was loading', async () => {
    const task = loadPlugin(DEFAULT);
    removePlugin(DEFAULT);
    await task;
    expect(getPlugins()).toEqual([]);
  });

  it('takes code over https only, or from the own machine', () => {
    expect(pluginUrl('http://localhost:3000/plugin/plugin.js')).toBe('http://localhost:3000/plugin/plugin.js');
    for (const bad of ['plugin.js', 'http://example.org/p.js', 'javascript:alert(1)', 'data:text/javascript,1'])
      expect(() => pluginUrl(bad)).toThrow();
  });
});
