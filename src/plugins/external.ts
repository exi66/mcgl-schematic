// Third-party plugins: ES modules loaded by URL (the format: public/plugin-api.d.ts, PLUGINS.md). Which ones the user
// has connected is saved; some are connected by default and can be removed like any other. A module is imported when
// it is first needed (a schematic is shown or its window is opened), not with the welcome page.

import i18next from 'i18next';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { readStored, writeStored } from '@/lib/storage';
import ru from '@/messages/ru.json';
import type { Plugin } from './api';
import { registerPlugin } from './registry';

export const API_VERSION = 1;

export interface PluginEntry {
  url: string;
  /** As the plugin said when it was last loaded: shown before it is loaded again, and when it cannot be. */
  id: string;
  name: string;
}

export const DEFAULT_PLUGINS: readonly PluginEntry[] = [
  {
    url: 'https://simulated-plugin.mcgl.exi.moe/plugin/plugin.js',
    id: 'simulated',
    get name() {
      return i18next.t('plugins.defaultSimulated');
    },
  },
];

export type LoadErrorCode = 'url' | 'network' | 'format' | 'version' | 'id';

export class PluginLoadError extends Error {
  constructor(readonly code: LoadErrorCode) {
    super(code);
  }
}

export interface ExternalPlugin extends PluginEntry {
  status: 'idle' | 'loading' | 'loaded' | 'failed';
  error: LoadErrorCode | null;
  /** The registered plugin, once loaded. */
  plugin: Plugin | null;
}

export interface ExternalState {
  plugins: readonly ExternalPlugin[];
  /** Some default plugin has been removed (it can be brought back). */
  removedDefaults: boolean;
}

const KEY = 'plugins';
const savedSchema = z.object({
  added: z.array(z.object({ url: z.string(), id: z.string(), name: z.string() })),
  removed: z.array(z.string()),
});
type Saved = z.infer<typeof savedSchema>;

/** Ids a plugin may not take: they are the app's own message sections and settings. */
const RESERVED = new Set([...Object.keys(ru), 'sidebar', 'grid', 'ortho', 'animate', 'labels', 'fps', 'hover-tips']);

interface Loaded {
  plugin: Plugin;
  remove(): void;
}

let saved: Saved | undefined;
const loaded = new Map<string, Loaded>();
const loading = new Map<string, Promise<void>>();
const failed = new Map<string, { code: LoadErrorCode; times: number }>();
const listeners = new Set<() => void>();
let snapshot: ExternalState | undefined;

const read = (): Saved => (saved ??= readStored(KEY, savedSchema) ?? { added: [], removed: [] });

function write(next: Saved): void {
  saved = next;
  writeStored(KEY, next);
}

function changed(): void {
  snapshot = undefined;
  listeners.forEach((l) => l());
}

/** The connected plugins: the defaults the user has not removed, then those the user has added. */
function entries(): PluginEntry[] {
  const { added, removed } = read();
  const out: PluginEntry[] = DEFAULT_PLUGINS.filter((d) => !removed.includes(d.url));
  for (const e of added) if (!out.some((o) => o.url === e.url)) out.push(e);
  return out;
}

export function externalState(): ExternalState {
  snapshot ??= {
    plugins: entries().map((e) => {
      const plugin = loaded.get(e.url)?.plugin ?? null;
      const error = failed.get(e.url)?.code ?? null;
      return {
        url: e.url,
        id: plugin?.id ?? e.id,
        name: plugin?.name ?? e.name,
        plugin,
        error: plugin || loading.has(e.url) ? null : error,
        status: plugin ? 'loaded' : loading.has(e.url) ? 'loading' : error ? 'failed' : 'idle',
      };
    }),
    removedDefaults: DEFAULT_PLUGINS.some((d) => read().removed.includes(d.url)),
  };
  return snapshot;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useExternalPlugins = (): ExternalState => useSyncExternalStore(subscribe, externalState);

/** The address as it is kept. Code is taken over https only (and from a developer's own machine). */
export function pluginUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new PluginLoadError('url');
  }
  const local = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  if (url.protocol !== 'https:' && !local) throw new PluginLoadError('url');
  return url.href;
}

type Importer = (url: string) => Promise<unknown>;

const importModule: Importer = async (url) => {
  const { installBridge } = await import('./sdk/bridge');
  installBridge();
  return import(/* @vite-ignore */ url);
};
let importer = importModule;

/** For tests: another way to get a module; also forgets everything loaded and read. */
export function resetExternal(next: Importer = importModule): void {
  importer = next;
  for (const l of loaded.values()) l.remove();
  loaded.clear();
  loading.clear();
  failed.clear();
  saved = undefined;
  changed();
}

function check(module: unknown): { plugin: Plugin; styles: string | undefined } {
  const m = (module as { default?: { apiVersion?: unknown; plugin?: Plugin; styles?: unknown } } | null)?.default;
  if (!m || typeof m !== 'object') throw new PluginLoadError('format');
  if (m.apiVersion !== API_VERSION) throw new PluginLoadError('version');
  const { plugin } = m;
  if (!plugin || typeof plugin.id !== 'string' || typeof plugin.name !== 'string') throw new PluginLoadError('format');
  if (!/^[a-z][a-z0-9-]*$/.test(plugin.id) || RESERVED.has(plugin.id)) throw new PluginLoadError('id');
  return { plugin, styles: typeof m.styles === 'string' ? m.styles : undefined };
}

function addStyles(id: string, css: string): () => void {
  if (typeof document === 'undefined') return () => {};
  const style = document.createElement('style');
  style.dataset.pluginStyle = id;
  style.textContent = css;
  document.head.append(style);
  return () => style.remove();
}

async function importPlugin(url: string): Promise<void> {
  // A failed import of a module is remembered by the browser: another try needs another address.
  const times = failed.get(url)?.times ?? 0;
  const address = new URL(url);
  if (times) address.searchParams.set('retry', String(times));
  let module: unknown;
  try {
    module = await importer(address.href);
  } catch (e) {
    console.error(`Plugin ${url}`, e);
    throw new PluginLoadError('network');
  }
  const { plugin, styles } = check(module);
  // removed while it was loading
  if (!entries().some((e) => e.url === url)) return;
  let unregister: () => void;
  try {
    unregister = registerPlugin(plugin);
  } catch {
    throw new PluginLoadError('id');
  }
  const unstyle = styles ? addStyles(plugin.id, styles) : () => {};
  loaded.set(url, {
    plugin,
    remove: () => {
      unregister();
      unstyle();
    },
  });
  // what the list shows next time, before the module is there
  const { added, removed } = read();
  if (added.some((e) => e.url === url))
    write({ added: added.map((e) => (e.url === url ? { url, id: plugin.id, name: plugin.name } : e)), removed });
}

/** Imports a connected plugin and registers it; does nothing when it is there. Throws `PluginLoadError`. */
export function loadPlugin(url: string): Promise<void> {
  if (loaded.has(url)) return Promise.resolve();
  let task = loading.get(url);
  if (!task) {
    task = importPlugin(url)
      .then(() => void failed.delete(url))
      .catch((e: unknown) => {
        const code = e instanceof PluginLoadError ? e.code : 'format';
        failed.set(url, { code, times: (failed.get(url)?.times ?? 0) + 1 });
        throw new PluginLoadError(code);
      })
      .finally(() => {
        loading.delete(url);
        changed();
      });
    loading.set(url, task);
    changed();
  }
  return task;
}

/** Connects the plugin at an address the user has given: saved only if it loads. */
export async function addPlugin(input: string): Promise<void> {
  const url = pluginUrl(input);
  if (entries().some((e) => e.url === url)) return loadPlugin(url);
  const before = read();
  const isDefault = DEFAULT_PLUGINS.some((d) => d.url === url);
  write({
    added: isDefault ? before.added : [...before.added, { url, id: '', name: url }],
    removed: before.removed.filter((r) => r !== url),
  });
  changed();
  try {
    await loadPlugin(url);
  } catch (e) {
    removePlugin(url);
    failed.delete(url);
    throw e;
  }
}

/** Disconnects a plugin. Its code stays in the page until a reload, but the app no longer uses it. */
export function removePlugin(url: string): void {
  loaded.get(url)?.remove();
  loaded.delete(url);
  const { added, removed } = read();
  const isDefault = DEFAULT_PLUGINS.some((d) => d.url === url);
  write({
    added: added.filter((e) => e.url !== url),
    removed: isDefault && !removed.includes(url) ? [...removed, url] : removed,
  });
  changed();
}

export function restoreDefaults(): void {
  write({ ...read(), removed: [] });
  changed();
}
