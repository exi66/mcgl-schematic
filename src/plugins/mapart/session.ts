import { useSyncExternalStore } from 'react';
import type { Picture } from './picture';

// What the Mapart window keeps while it is closed: the picture and the size of the map. The window is gone when it is
// closed, so this lives outside it (until the page is reloaded; the settings are saved in localStorage separately).

export interface MapartSession {
  picture: Picture | null;
  /** Size of the map in blocks. */
  size: { width: number; height: number };
  /** Changing one side changes the other (the chain between the fields). */
  keepAspect: boolean;
}

let state: MapartSession = { picture: null, size: { width: 1, height: 1 }, keepAspect: true };
const listeners = new Set<() => void>();

export const getSession = (): MapartSession => state;

export function setSession(patch: Partial<MapartSession>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useSession = (): MapartSession => useSyncExternalStore(subscribe, getSession);
