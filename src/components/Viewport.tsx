import { useTranslation } from 'react-i18next';
import {
  type ReactNode,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { blockDef, blockDescription, blockName } from '../blocks/pool';
import { boxOf, copyBox, type Box, type Clip } from '../editor/clip';
import type { EditorController } from '../editor/controller';
import type { Cell } from '../render/overlays';
import { Viewer, type CameraPose, type DisplayState, type NavMode, type ViewState } from '../render/viewer';
import { blockIndex, type Schematic } from '../schematic/schematic';
import { BlockIcon } from './BlockIcon';
import { Frame } from './Frame';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import type { Object3D } from 'three';
import type { MeasureBox } from '../plugins';

export interface ViewportHandle {
  fit(): void;
  rotate(dir: 1 | -1): void;
  /** Clears selection and measurement; returns true if there was something to clear. */
  clear(): boolean;
  /** A plugin's 3D layer (see src/plugins). */
  setOverlay(key: string, object: Object3D | null): void;
  /** The blocks of a box were changed in the schematic (by the editor): redraws what they touch. */
  refresh(box: Box): void;
}

/** An action for the selected block, offered by a plugin (shown in the block card). */
export interface CardAction {
  key: string;
  label: string;
  icon?: ReactNode;
  run: () => void;
}

interface BlockAt extends Cell {
  id: number;
  meta: number;
}

interface Props {
  schematic: Schematic | null;
  view: ViewState;
  display: DisplayState;
  navMode: NavMode;
  measureMode: boolean;
  showFps: boolean;
  /** Custom terrain.png URL (null = built-in atlas, undefined = the saved texture pack is still being found). */
  terrainUrl?: string | null;
  /** Tooltip with the block under the cursor (and under the crosshair in explore). */
  hoverTips: boolean;
  onMeasureDone: () => void;
  /** Explore mode grabbed / released the mouse (the toolbar gives way to the controls hint). */
  onExploreLock: (locked: boolean) => void;
  onError: (msg: string) => void;
  /** Plugin actions for the selected block. */
  blockActions?: (block: BlockAt) => CardAction[];
  /** Plugin content for the block card (see src/plugins `slots.blockInfo`); empty — none. */
  infoSlots?: (block: BlockAt) => ReactNode[];
  /** Plugin content for the measurement card (`slots.measure`). */
  measureSlots?: (box: MeasureBox) => ReactNode[];
  /** Camera from the link: applied once, to the first schematic shown. */
  initialPose?: CameraPose;
  /** The camera moved (null — back at the default framing). Called often: debounce on the other side. */
  onPose?: (pose: CameraPose | null) => void;
  /** The editor, while the editor mode is on (it takes the clicks and the selection); null — a plain viewer. */
  editor?: EditorController | null;
}

const noSubscribe = () => () => {};
const zero = () => 0;

/** Calls fn at most once per animation frame with the latest arguments. */
function useRafThrottle<A extends unknown[]>(fn: (...a: A) => void): (...a: A) => void {
  const frame = useRef(0);
  const args = useRef<A | null>(null);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return useCallback((...a: A) => {
    args.current = a;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (args.current) fnRef.current(...args.current);
    });
  }, []);
}

export const Viewport = forwardRef<ViewportHandle, Props>(function Viewport(
  {
    schematic,
    view,
    display,
    navMode,
    measureMode,
    showFps,
    terrainUrl,
    hoverTips,
    onMeasureDone,
    onExploreLock,
    onError,
    blockActions,
    infoSlots,
    measureSlots,
    initialPose,
    onPose,
    editor = null,
  },
  ref,
) {
  const pendingPose = useRef(initialPose);
  const onPoseRef = useRef(onPose);
  useEffect(() => {
    onPoseRef.current = onPose;
  }, [onPose]);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  /** The same viewer as state: what is drawn from its numbers (frames, look-at block) is read while rendering. */
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const shownRef = useRef<Schematic | null>(null);
  const [hover, setHover] = useState<(BlockAt & { px: number; py: number }) | null>(null);
  const { t } = useTranslation();
  const [selected, setSelected] = useState<BlockAt | null>(null);
  const [measure, setMeasure] = useState<{ a: Cell; b: Cell } | null>(null);
  const [locked, setLocked] = useState(false);
  const [, setTick] = useState(0);
  const drag = useRef<{
    x: number;
    y: number;
    measuring: boolean;
    a?: Cell;
    b?: Cell;
    moved: boolean;
    /** Dragging the selected region: where the plane was grabbed, the box and the clip. */
    grab?: { gx: number; gz: number; planeY: number; box: Box; clip: Clip };
  } | null>(null);
  // The editor: its state redraws the viewport; clicks go to it unless the user explores.
  const editVersion = useSyncExternalStore(editor ? editor.subscribe : noSubscribe, editor ? editor.getSnapshot : zero);
  const ed = editor && navMode !== 'explore' ? editor : null;
  /** The cell the paste ghost is at (where a click puts it). */
  const pasteCell = useRef<Cell | null>(null);

  const blockAt = useCallback(
    (c: Cell): BlockAt => {
      const i = blockIndex(schematic!, c.x, c.y, c.z);
      return { ...c, id: schematic!.blocks[i], meta: schematic!.data[i] };
    },
    [schematic],
  );

  const clearAll = useCallback(() => {
    setSelected(null);
    setMeasure(null);
    editor?.setSelection(null);
    viewerRef.current?.setSelected(null);
    viewerRef.current?.setMeasure(null);
  }, [editor]);

  useImperativeHandle(
    ref,
    () => ({
      fit: () => viewerRef.current?.fit(),
      rotate: (d) => viewerRef.current?.rotateView(d),
      clear: () => {
        const had = selected !== null || measure !== null;
        clearAll();
        return had;
      },
      setOverlay: (key, object) => viewerRef.current?.setPluginOverlay(key, object),
      refresh: (box) => viewerRef.current?.refreshBox(box),
    }),
    [selected, measure, clearAll],
  );

  const bump = useRafThrottle(() => setTick((t) => (t + 1) % 1e6));

  useEffect(() => {
    const v = new Viewer(hostRef.current!);
    viewerRef.current = v;
    setViewer(v);
    if (import.meta.env.DEV) (window as unknown as { __viewer: Viewer }).__viewer = v;
    v.onExploreLock = (l) => setLocked(l);
    v.onCameraChange = () => {
      if (v.navMode === 'explore') bump();
      onPoseRef.current?.(v.cameraPose());
    };
    return () => {
      v.dispose();
      viewerRef.current = null;
      setViewer(null);
      shownRef.current = null;
    };
  }, [bump]);

  useEffect(() => {
    onExploreLock(navMode === 'explore' && locked);
  }, [navMode, locked, onExploreLock]);

  // FPS meter refresh.
  useEffect(() => {
    if (!showFps) return;
    const t = setInterval(() => setTick((x) => (x + 1) % 1e6), 500);
    return () => clearInterval(t);
  }, [showFps]);

  useEffect(() => {
    viewerRef.current?.setDisplay(display);
  }, [display]);

  useEffect(() => {
    if (terrainUrl === undefined) return;
    viewerRef.current?.setTerrainUrl(terrainUrl).catch((e: Error) => onError(e.message));
  }, [terrainUrl, onError]);

  useEffect(() => {
    const v = viewerRef.current;
    if (!v || !schematic) return;
    const fresh = shownRef.current !== schematic;
    const p = fresh ? v.setSchematic(schematic, view) : v.update(view);
    shownRef.current = schematic;
    p.then(() => {
      const pose = pendingPose.current;
      pendingPose.current = undefined;
      if (fresh && pose) v.applyPose(pose);
    }).catch((e: Error) => onError(e.message));
    setHover(null);
    v.setHover(null);
    if (fresh) {
      setSelected(null);
      setMeasure(null);
    }
  }, [schematic, view, onError]);

  // The editor's selection is the measuring box.
  const selection = editor?.selection ?? null;
  useEffect(() => {
    if (!editor || !viewer) return;
    if (selection) {
      viewer.setMeasure(
        { x: selection.x0, y: selection.y0, z: selection.z0 },
        { x: selection.x1, y: selection.y1, z: selection.z1 },
      );
    } else viewer.setMeasure(null);
  }, [editor, viewer, selection, editVersion]);
  // Leaving the editor drops its selection box and its paste ghost.
  const hadEditor = useRef(false);
  useEffect(() => {
    if (editor) hadEditor.current = true;
    else if (hadEditor.current) {
      hadEditor.current = false;
      viewerRef.current?.setMeasure(null);
      viewerRef.current?.setPasteGhost(null);
      viewerRef.current?.setHover(null);
    }
  }, [editor]);
  const pasteClip = editor?.paste ?? null;
  useEffect(() => {
    if (!pasteClip) {
      pasteCell.current = null;
      viewer?.setPasteGhost(null);
    }
  }, [pasteClip, viewer]);
  const editTool = editor?.tool;
  useEffect(() => {
    viewer?.setHover(null);
  }, [editTool, viewer]);

  const [seenNavMode, setSeenNavMode] = useState(navMode);
  if (seenNavMode !== navMode) {
    setSeenNavMode(navMode);
    setHover(null);
    if (navMode !== 'explore') setLocked(false);
  }
  useEffect(() => {
    viewerRef.current?.setNavMode(navMode);
    viewerRef.current?.setHover(null);
  }, [navMode]);

  const hoverAt = useRafThrottle((clientX: number, clientY: number) => {
    const v = viewerRef.current;
    if (!v || !schematic || drag.current) return;
    if (ed && (ed.paste || ed.tool === 'place')) {
      // The cell a block (or the paste) would go to.
      const cell = v.pickPlace(clientX, clientY);
      setHover(null);
      if (ed.paste) {
        pasteCell.current = cell;
        v.setPasteGhost(ed.paste, cell ?? undefined);
        v.setHover(null);
      } else v.setHover(cell);
      return;
    }
    const hit = v.pick(clientX, clientY);
    if (!hit) {
      setHover(null);
      v.setHover(null);
      return;
    }
    const rect = hostRef.current!.getBoundingClientRect();
    setHover({ ...blockAt(hit), px: clientX - rect.left, py: clientY - rect.top });
    v.setHover(hit);
  });

  const measureTo = useRafThrottle((clientX: number, clientY: number) => {
    const v = viewerRef.current;
    const d = drag.current;
    if (!v || !d?.a) return;
    const hit = v.pickCell(clientX, clientY);
    if (hit) {
      d.b = hit;
      if (!ed) setMeasure({ a: d.a, b: hit });
      v.setMeasure(d.a, hit);
    }
  });

  /** The region follows the cursor over the horizontal plane through the grabbed point (a ghost; the drop moves it). */
  /** How far the dragged region has come (cells). */
  const grabShift = useRef({ dx: 0, dz: 0 });
  const moveTo = useRafThrottle((clientX: number, clientY: number) => {
    const v = viewerRef.current;
    const g = drag.current?.grab;
    if (!v || !schematic || !g) return;
    const p = v.pickPlaneAt(clientX, clientY, g.planeY);
    if (!p) return;
    const { box } = g;
    // The region stays inside the schematic.
    const dx = Math.max(-box.x0, Math.min(schematic.width - 1 - box.x1, Math.floor(p.x) - Math.floor(g.gx)));
    const dz = Math.max(-box.z0, Math.min(schematic.length - 1 - box.z1, Math.floor(p.z) - Math.floor(g.gz)));
    grabShift.current = { dx, dz };
    v.setPasteGhost(g.clip, { x: box.x0 + dx, y: box.y0, z: box.z0 + dz });
  });

  const onPointerDown = (e: React.PointerEvent) => {
    const v = viewerRef.current;
    if (!v || !schematic || e.button !== 0 || navMode === 'explore') return;
    // The move tool: grabbing the selected region drags it (anywhere else the mouse is the viewer's).
    if (ed && !ed.paste && ed.tool === 'move' && !e.shiftKey && !measureMode && ed.selection) {
      const box = ed.selection;
      if (v.rayHitsBox(e.clientX, e.clientY, box)) {
        const planeY = (box.y0 + box.y1 + 1) / 2;
        const p = v.pickPlaneAt(e.clientX, e.clientY, planeY);
        const clip = copyBox(schematic, box);
        if (p && clip) {
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            measuring: false,
            moved: false,
            grab: { gx: p.x, gz: p.z, planeY, box, clip },
          };
          grabShift.current = { dx: 0, dz: 0 };
          v.setControlsEnabled(false);
          setHover(null);
          v.setHover(null);
          return;
        }
      }
    }
    const measuring = !ed?.paste && (e.shiftKey || measureMode || ed?.tool === 'select');
    drag.current = { x: e.clientX, y: e.clientY, measuring, moved: false };
    if (measuring) {
      const hit = v.pickCell(e.clientX, e.clientY);
      if (hit) {
        drag.current.a = hit;
        v.setControlsEnabled(false);
        if (!ed) setMeasure({ a: hit, b: hit });
        v.setMeasure(hit, hit);
        setHover(null);
        v.setHover(null);
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
      if (d.grab) moveTo(e.clientX, e.clientY);
      else if (d.measuring && d.a) measureTo(e.clientX, e.clientY);
      return;
    }
    if (navMode !== 'explore') hoverAt(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const v = viewerRef.current;
    const d = drag.current;
    drag.current = null;
    if (!v || !d || !schematic) return;
    v.setControlsEnabled(true);
    if (d.grab) {
      v.setPasteGhost(null);
      const { dx, dz } = grabShift.current;
      if (ed && (dx !== 0 || dz !== 0)) ed.moveSelection(dx, 0, dz);
      return;
    }
    if (d.measuring) {
      // In the editor the box (or a clicked block, or nothing) is the selection.
      if (ed) ed.setSelection(d.a ? boxOf(d.a, d.b ?? d.a) : null);
      if (d.a) onMeasureDone();
      return;
    }
    if (d.moved || navMode === 'explore') return;
    if (ed && (ed.paste || ed.tool !== 'move')) {
      if (ed.paste) {
        const cell = pasteCell.current ?? v.pickPlace(e.clientX, e.clientY);
        if (cell) ed.commitPaste(cell.x, cell.y, cell.z);
      } else if (ed.tool === 'place') {
        const cell = v.pickPlace(e.clientX, e.clientY);
        if (cell) ed.place(cell.x, cell.y, cell.z);
      } else {
        const hit = v.pick(e.clientX, e.clientY);
        if (hit && ed.tool === 'erase') ed.erase(hit.x, hit.y, hit.z);
        else if (hit && ed.tool === 'pipette') ed.pipette(hit.x, hit.y, hit.z);
      }
      setHover(null);
      return;
    }
    // A click: select the block under the cursor.
    const hit = v.pick(e.clientX, e.clientY);
    const sel = hit ? blockAt(hit) : null;
    setSelected(sel);
    v.setSelected(sel);
  };

  const onLeave = useCallback(() => {
    setHover(null);
    viewerRef.current?.setHover(null);
  }, []);

  // The measuring box: the editor's selection in the editor, the user's measurement otherwise.
  const shownMeasure =
    editor && selection
      ? {
          a: { x: selection.x0, y: selection.y0, z: selection.z0 },
          b: { x: selection.x1, y: selection.y1, z: selection.z1 },
        }
      : editor
        ? null
        : measure;
  const v = viewer;
  const explore = navMode === 'explore';
  const lookAt = hoverTips && explore && locked && schematic ? v?.pick(0, 0) : null;
  const ex = explore ? v?.exploreState() : null;
  const camPos = explore ? v?.cameraPosition() : null;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={hostRef}
        className={
          (measureMode || ed?.tool === 'select') && !explore
            ? 'absolute inset-0 cursor-crosshair'
            : ed && ed.tool !== 'move'
              ? 'absolute inset-0 cursor-cell'
              : 'absolute inset-0'
        }
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onLeave}
        onContextMenu={(e) => e.preventDefault()}
      />
      {schematic && hoverTips && hover && !explore && <HoverCard block={hover} style={hoverStyle(hover)} />}
      {schematic && shownMeasure && (
        <MeasureCard
          a={shownMeasure.a}
          b={shownMeasure.b}
          schematic={schematic}
          onClose={clearAll}
          below={explore && locked}
          extra={
            measureSlots?.({
              x0: Math.min(shownMeasure.a.x, shownMeasure.b.x),
              y0: Math.min(shownMeasure.a.y, shownMeasure.b.y),
              z0: Math.min(shownMeasure.a.z, shownMeasure.b.z),
              x1: Math.max(shownMeasure.a.x, shownMeasure.b.x),
              y1: Math.max(shownMeasure.a.y, shownMeasure.b.y),
              z1: Math.max(shownMeasure.a.z, shownMeasure.b.z),
            }) ?? []
          }
        />
      )}
      {schematic && selected && (
        <div className="absolute top-3 right-3 z-10 w-72 max-sm:top-auto max-sm:bottom-16 max-sm:left-3 max-sm:w-auto">
          <InfoCard
            block={selected}
            actions={blockActions?.(selected) ?? []}
            extra={infoSlots?.(selected) ?? []}
            onClose={() => {
              setSelected(null);
              v?.setSelected(null);
            }}
          />
        </div>
      )}
      {showFps && v && (
        <Frame
          className="pointer-events-none absolute right-3 bottom-3 z-20 max-lg:top-3 max-lg:bottom-auto"
          bodyClassName="px-2.5 py-1.5 text-xs leading-5 tabular-nums"
        >
          {v.fps} FPS
        </Frame>
      )}
      {explore && locked && (
        <>
          <div className="pointer-events-none absolute top-1/2 left-1/2 size-4 -translate-x-1/2 -translate-y-1/2 before:absolute before:top-1/2 before:left-0 before:h-0.5 before:w-full before:-translate-y-1/2 before:bg-white/80 after:absolute after:top-0 after:left-1/2 after:h-full after:w-0.5 after:-translate-x-1/2 after:bg-white/80" />
          {ex && camPos && (
            <Frame
              className="pointer-events-none absolute top-3 left-3 z-10"
              bodyClassName="px-2.5 py-1.5 text-xs leading-5 tabular-nums"
            >
              {ex.flying ? t('viewport.flying', { speed: ex.speed.toFixed(0) }) : t('viewport.walking')} ·{' '}
              {camPos.x.toFixed(1)} {camPos.y.toFixed(1)} {camPos.z.toFixed(1)}
            </Frame>
          )}
          {hoverTips && lookAt && schematic && (
            <div className="pointer-events-none absolute top-[calc(50%+24px)] left-1/2 z-10 -translate-x-1/2">
              <HoverCard block={blockAt(lookAt)} />
            </div>
          )}
          <ExploreHint flying={ex?.flying ?? true} />
        </>
      )}
      {explore && !locked && (
        <button
          type="button"
          className="absolute inset-0 z-10 flex items-center justify-center bg-black/35 backdrop-blur-[3px]"
          onClick={() => v?.lockExplore()}
        >
          <Frame bodyClassName="px-7 py-4 text-center">
            <span className="block text-sm font-semibold">{t('viewport.clickToLook')}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{t('viewport.leaveExplore')}</span>
          </Frame>
        </button>
      )}
    </div>
  );
});

/** Controls hint shown in place of the toolbar while the explore mode holds the mouse (as in shulkr). */
function ExploreHint({ flying }: { flying: boolean }) {
  const { t } = useTranslation();
  /** Keys of a hint (one key cap each) and what they do. */
  const rows: { keys: string[]; label: string }[] = [
    { keys: ['W', 'A', 'S', 'D'], label: flying ? t('explore.fly') : t('explore.walk') },
    { keys: [t('explore.mouse')], label: t('explore.look') },
    { keys: ['Space'], label: flying ? t('explore.up') : t('explore.jump') },
    { keys: ['⇧'], label: flying ? t('explore.down') : t('explore.sneak') },
    { keys: ['Space', 'Space'], label: flying ? t('explore.land') : t('explore.takeOff') },
    { keys: ['W', 'W'], label: t('explore.sprint') },
    ...(flying ? [{ keys: [t('explore.wheel')], label: t('explore.flySpeed') }] : []),
    { keys: ['Esc'], label: t('explore.releaseMouse') },
  ];
  return (
    <Frame
      className="pointer-events-none absolute bottom-3 left-1/2 z-20 max-w-[calc(100%-24px)] -translate-x-1/2"
      bodyClassName="px-4 py-2.5 text-xs"
    >
      <ul className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 lg:flex-nowrap lg:whitespace-nowrap">
        {rows.map(({ keys, label }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className="flex gap-0.5">
              {keys.map((k, i) => (
                <Kbd key={i}>{k}</Kbd>
              ))}
            </span>
            <span className="text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/** `below`: the explore status line sits in the top-left corner, so the card goes under it. */
function MeasureCard({
  a,
  b,
  schematic,
  onClose,
  below,
  extra,
}: {
  a: Cell;
  b: Cell;
  schematic: Schematic;
  onClose: () => void;
  below: boolean;
  extra: ReactNode[];
}) {
  const { t, i18n } = useTranslation();
  const x0 = Math.min(a.x, b.x),
    x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y),
    y1 = Math.max(a.y, b.y);
  const z0 = Math.min(a.z, b.z),
    z1 = Math.max(a.z, b.z);
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1,
    l = z1 - z0 + 1;
  let inside = 0;
  for (let y = y0; y <= y1; y++)
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) if (schematic.blocks[blockIndex(schematic, x, y, z)] !== 0) inside++;
  const fmt = new Intl.NumberFormat(i18n.language);
  return (
    <Frame
      title={`${w} × ${h} × ${l}`}
      onClose={onClose}
      closeLabel={t('measure.close')}
      className={`absolute left-3 z-10 w-56 max-sm:top-auto max-sm:bottom-16 max-sm:w-[calc(100%-1.5rem)] ${below ? 'top-12' : 'top-3'}`}
      bodyClassName="p-3 text-sm"
    >
      <div className="text-xs text-muted-foreground">
        {t('measure.cells', { count: w * h * l, formatted: fmt.format(w * h * l) })}
      </div>
      <div className="mt-3 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {t('measure.blocksInside')}
      </div>
      <div className="mt-0.5">{fmt.format(inside)}</div>
      <div className="mt-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {t('measure.range')}
      </div>
      <div className="mt-0.5 text-xs">
        {x0} {y0} {z0} → {x1} {y1} {z1}
      </div>
      {extra.length > 0 && <div className="mt-2 space-y-2 border-t pt-2 empty:hidden">{extra}</div>}
    </Frame>
  );
}

function hoverStyle(h: { px: number; py: number }): React.CSSProperties {
  const left = Math.min(h.px + 16, (typeof window !== 'undefined' ? window.innerWidth : 1e4) - 320);
  return { position: 'absolute', left: Math.max(8, left), top: h.py + 16 };
}

function HoverCard({ block, style }: { block: BlockAt; style?: React.CSSProperties }) {
  const { t } = useTranslation();
  return (
    <Frame
      className="pointer-events-none z-10 max-w-72"
      style={style}
      bodyClassName="flex items-center gap-2.5 px-3 py-2 text-xs"
    >
      <BlockIcon id={block.id} meta={block.meta} size={32} />
      <div className="min-w-0 flex-1">
        <div className="text-sm leading-5 font-medium">{blockName(block.id, block.meta)}</div>
        <div className="leading-5 text-muted-foreground tabular-nums">
          ID: {block.id}:{block.meta}
        </div>
        <div className="leading-5 text-muted-foreground tabular-nums">
          {t('block.position', { x: block.x, y: block.y, z: block.z })}
        </div>
        {!blockDef(block.id) && <div className="mt-1 text-muted-foreground">{t('block.stubShort')}</div>}
      </div>
    </Frame>
  );
}

function InfoCard({
  block,
  actions,
  extra,
  onClose,
}: {
  block: BlockAt;
  actions: CardAction[];
  extra: ReactNode[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const desc = blockDescription(block.id, block.meta);
  return (
    <Frame
      title={blockName(block.id, block.meta)}
      onClose={onClose}
      closeLabel={t('block.deselect')}
      bodyClassName="p-3 text-xs"
    >
      <div className="flex items-center gap-2.5">
        <BlockIcon id={block.id} meta={block.meta} size={32} />
        <div className="min-w-0 flex-1">
          <div className="leading-5 text-muted-foreground tabular-nums">
            ID: {block.id}:{block.meta}
          </div>
          <div className="leading-5 text-muted-foreground tabular-nums">
            {t('block.position', { x: block.x, y: block.y, z: block.z })}
          </div>
        </div>
      </div>
      {desc && <div className="mt-2 leading-relaxed text-muted-foreground">{desc}</div>}
      {!blockDef(block.id) && <div className="mt-2 text-muted-foreground">{t('block.stubLong')}</div>}
      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {actions.map((a) => (
            <Button key={a.key} variant="outline" size="xs" onClick={a.run}>
              {a.icon}
              {a.label}
            </Button>
          ))}
        </div>
      )}
      {extra.length > 0 && <div className="mt-3 space-y-2 border-t pt-2 empty:hidden">{extra}</div>}
    </Frame>
  );
}
