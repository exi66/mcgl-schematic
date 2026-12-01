import { useSyncExternalStore } from 'react';
import type { StandardSchemaV1 } from '@/lib/standard-schema';
import { useStored } from '@/hooks/use-stored';

/**
 * A plugin's saved settings (localStorage, kept after the page is reloaded). The plugin id is the namespace: pick the
 * id once and keep it. The value is checked with the schema (zod…); a saved value that fails falls back to `init`.
 */
export function usePluginSettings<T>(
  pluginId: string,
  init: T,
  schema: StandardSchemaV1<unknown, T>,
): [T, (v: T | ((p: T) => T)) => void] {
  const [value, set] = useStored(pluginId, init, { schema });
  return [value, set];
}

export interface Session<T extends object> {
  get(): T;
  set(patch: Partial<T>): void;
  /** The state as React state. */
  use(): T;
}

/**
 * State that outlives a plugin window (the window is gone when it is closed) but not the page: a loaded picture, a
 * size, a typed link. One per plugin, made at module level.
 */
export function createSession<T extends object>(initial: T): Session<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  const get = () => state;
  return {
    get,
    set(patch) {
      state = { ...state, ...patch };
      listeners.forEach((l) => l());
    },
    use: () => useSyncExternalStore(subscribe, get),
  };
}
