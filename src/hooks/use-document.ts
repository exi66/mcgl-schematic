import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Schematic } from '../schematic/schematic';
import { DocumentStore } from '../app/document';
import { loadFromFile, loadFromUrl } from '../app/load';
import { downloadSchematic } from '../app/save';
import { appRoot } from '../app/url';

/**
 * The open document (see document.ts) as React state: the schematic, where it came from, whether it is saved, and the
 * ways to open, close and save it. Anything that would lose unsaved work goes through `guard` (the app shows the dialog
 * from `pendingLeave`).
 *
 * `onOpened` and `onClosed` are for what depends on the document but is not part of it (the camera, the slice, the
 * hidden blocks).
 */
export function useDocument(callbacks: { onOpened(s: Schematic, first: boolean): void; onClosed(): void }) {
  const store = useMemo(
    () =>
      new DocumentStore({
        ...callbacks,
        download: downloadSchematic,
      }),
    // The store is made once; the callbacks of the latest render are given to it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  useEffect(() => {
    store.setHooks({
      onOpened: callbacks.onOpened,
      onClosed: () => {
        callbacks.onClosed();
        window.history.replaceState(null, '', appRoot());
      },
      download: downloadSchematic,
    });
  });
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const unsaved = state.schematic !== null && state.source?.unsaved === true;

  // The browser asks too when the tab is closed or reloaded.
  useEffect(() => {
    if (!unsaved) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [unsaved]);

  const open = useCallback(
    (job: () => Promise<Schematic>, source: Parameters<DocumentStore['open']>[1]) => store.open(job, source),
    [store],
  );
  const openUrl = useCallback(
    (url: string) => {
      const name = decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() || url);
      return store.open(() => loadFromUrl(url), { name, url });
    },
    [store],
  );
  const openFile = useCallback((f: File) => store.open(() => loadFromFile(f), { name: f.name }), [store]);

  return {
    schematic: state.schematic,
    source: state.source,
    loading: state.loading,
    error: state.error,
    setError: useCallback((e: string | null) => store.setError(e), [store]),
    unsaved,
    open,
    openUrl,
    openFile,
    close: useCallback(() => store.close(), [store]),
    save: useCallback(() => store.save(), [store]),
    markUnsaved: useCallback(() => store.markUnsaved(), [store]),
    guard: useCallback((action: () => void) => store.guard(action), [store]),
    pendingLeave: state.pendingLeave,
    cancelLeave: useCallback(() => store.cancelLeave(), [store]),
    confirmLeave: useCallback(() => store.confirmLeave(), [store]),
  };
}
