import { useSyncExternalStore } from 'react';

// The editor needs a keyboard and a mouse (hotkeys, a held button to select): it is off on a phone (a narrow screen or
// a touch screen), the same condition as the explore mode in the toolbar (`max-sm:hidden pointer-coarse:hidden`).
const QUERY = '(max-width: 639px), (pointer: coarse)';

const subscribe = (fn: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener('change', fn);
  return () => m.removeEventListener('change', fn);
};

/** False on a phone: the editor is not offered. */
export function useCanEdit(): boolean {
  return !useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
