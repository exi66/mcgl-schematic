import { useSyncExternalStore } from 'react';
import type { Plugin } from './api';

// The plugin registry: plugins are added (and removed) at runtime; the app re-renders when the list changes.

let plugins: readonly Plugin[] = [];
const listeners = new Set<() => void>();

/** Adds a plugin; returns a function that removes it again. Throws if the id is taken. */
export function registerPlugin(plugin: Plugin): () => void {
  if (plugins.some((p) => p.id === plugin.id)) throw new Error(`Plugin "${plugin.id}" is already registered`);
  // A new array every time: useSyncExternalStore compares snapshots by identity.
  plugins = [...plugins, plugin];
  listeners.forEach((l) => l());
  return () => {
    if (!plugins.includes(plugin)) return;
    plugins = plugins.filter((p) => p !== plugin);
    listeners.forEach((l) => l());
  };
}

/** The registered plugins, in registration order. */
export const getPlugins = (): readonly Plugin[] => plugins;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The registered plugins as React state. */
export const usePlugins = (): readonly Plugin[] => useSyncExternalStore(subscribe, getPlugins);
