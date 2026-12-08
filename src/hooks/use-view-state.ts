import { useCallback, useMemo, useRef, useState } from 'react';
import type { CameraPose, NavMode, SliceState, ViewState } from '../render/viewer';
import type { Schematic } from '../schematic/schematic';
import type { UrlState } from '../app/url';

/**
 * How the open schematic is looked at: the camera pose (for the link), the navigation mode, the slice, the hidden and
 * highlighted block kinds. `opened` and `closed` are for the document (see use-document.ts): a new schematic starts
 * with a clean view, except that the first one of the page takes what the link asks for.
 */
export function useViewState(initial: Pick<UrlState, 'view' | 'camera' | 'slice'>, schematic: Schematic | null) {
  const [pose, setPose] = useState<CameraPose | null>(null);
  const poseTimer = useRef(0);
  /** The camera moves a lot: the link follows it once it has been still for a moment. */
  const onPose = useCallback((p: CameraPose | null) => {
    clearTimeout(poseTimer.current);
    poseTimer.current = window.setTimeout(() => setPose(p), 300);
  }, []);
  const [navMode, setNavMode] = useState<NavMode>(initial.view ?? 'orbit');
  const [slice, setSlice] = useState<SliceState>({ enabled: false, axis: 'y', value: 0, isolate: false });
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [highlight, setHighlight] = useState<string | null>(null);

  const size = useMemo(
    () => (schematic ? { x: schematic.width, y: schematic.height, z: schematic.length } : { x: 1, y: 1, z: 1 }),
    [schematic],
  );

  const toggleSlice = useCallback(
    () =>
      setSlice((s) => ({
        ...s,
        enabled: !s.enabled,
        value: s.enabled ? s.value : Math.min(s.value, size[s.axis] - 1),
      })),
    [size],
  );
  const stepSlice = useCallback(
    (d: number) =>
      setSlice((s) => ({ ...s, enabled: true, value: Math.max(0, Math.min(size[s.axis] - 1, s.value + d)) })),
    [size],
  );
  const isolateSlice = useCallback(() => setSlice((s) => ({ ...s, enabled: true, isolate: !s.isolate })), []);
  const closeSlice = useCallback(() => setSlice((s) => ({ ...s, enabled: false })), []);

  /** Shows every block kind again. */
  const clearFilter = useCallback(() => {
    setHidden(new Set());
    setHighlight(null);
  }, []);

  const opened = useCallback(
    (s: Schematic, first: boolean) => {
      // The link's camera is applied by the viewport once the schematic is shown: keep it in the address meanwhile.
      setPose(first ? (initial.camera ?? null) : null);
      clearFilter();
      const fromLink = first ? initial.slice : undefined;
      if (fromLink) {
        const n = { x: s.width, y: s.height, z: s.length }[fromLink.axis];
        setSlice({ enabled: true, ...fromLink, value: Math.min(fromLink.value, n - 1) });
      } else {
        setSlice({ enabled: false, axis: 'y', value: s.height - 1, isolate: false });
      }
    },
    [initial, clearFilter],
  );
  const closed = useCallback(() => {
    setPose(null);
    clearFilter();
  }, [clearFilter]);

  const view: ViewState = useMemo(() => ({ slice, hidden, highlight }), [slice, hidden, highlight]);

  return {
    pose,
    onPose,
    navMode,
    setNavMode,
    slice,
    setSlice,
    hidden,
    setHidden,
    highlight,
    setHighlight,
    size,
    view,
    toggleSlice,
    stepSlice,
    isolateSlice,
    closeSlice,
    clearFilter,
    opened,
    closed,
  };
}
