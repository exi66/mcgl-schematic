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
import { TOOLS } from '../editor/tools';
import type { Box } from '../schematic/box';
import type { EditorController } from '../editor/controller';
import type { Cell } from '../render/overlays';
import { Viewer, type CameraPose, type DisplayState, type NavMode, type ViewState } from '../render/viewer';
import { blockIndex, type Schematic } from '../schematic/schematic';
import { Frame } from './Frame';
import { useRafThrottle } from '@/hooks/use-raf-throttle';
import { useViewportPointer } from '../hooks/use-viewport-pointer';
import {
  ExploreHint,
  HoverCard,
  InfoCard,
  MeasureCard,
  hoverStyle,
  type BlockAt,
  type CardAction,
} from './ViewportCards';
import type { Object3D } from 'three';
import { RotateCcw, RotateCw } from 'lucide-react';
import { tileEntityAt } from '../schematic/tile-entities';
import type { MeasureBox } from '../plugins';

export type { CardAction } from './ViewportCards';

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
  /** The schematic is in the scene (or could not be put there): there is nothing more to wait for. */
  onShown: (schematic: Schematic) => void;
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
    onShown,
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
  // The editor: its state redraws the viewport; clicks go to it unless the user explores.
  const editVersion = useSyncExternalStore(editor ? editor.subscribe : noSubscribe, editor ? editor.getSnapshot : zero);
  const ed = editor && navMode !== 'explore' ? editor : null;
  /** The cell the paste ghost is at (where a click puts it). */
  const pasteCell = useRef<Cell | null>(null);

  const blockAt = useCallback(
    (c: Cell): BlockAt => {
      const i = blockIndex(schematic!, c.x, c.y, c.z);
      return { ...c, id: schematic!.blocks[i], meta: schematic!.data[i], record: tileEntityAt(schematic!, i) };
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
    })
      .catch((e: Error) => onError(e.message))
      .finally(() => {
        // not of a schematic that another one has replaced meanwhile
        if (shownRef.current === schematic) onShown(schematic);
      });
    setHover(null);
    v.setHover(null);
    if (fresh) {
      setSelected(null);
      setMeasure(null);
    }
  }, [schematic, view, onError, onShown]);

  // The card reads its block anew on every render: an edit changes it, an erased block has none.
  const card =
    schematic &&
    selected &&
    selected.x < schematic.width &&
    selected.y < schematic.height &&
    selected.z < schematic.length
      ? blockAt(selected)
      : null;
  const shownCard = card && card.id !== 0 ? card : null;
  // The turn keys turn the block of the card.
  useEffect(() => {
    editor?.setFocus(selected);
  }, [editor, selected]);

  // The ghost under the cursor: the paste, or the block in hand, shown as it will be put.
  useEffect(() => {
    if (!viewer || !editor) return;
    const clip = editor.paste ?? (editor.tool === 'place' && navMode !== 'explore' ? editor.brushClip() : null);
    viewer.setPasteGhost(clip, pasteCell.current ?? undefined);
  }, [viewer, editor, editVersion, navMode]);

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

  const { onPointerDown, onPointerMove, onPointerUp, onLeave } = useViewportPointer({
    viewerRef,
    hostRef,
    schematic,
    ed,
    navMode,
    measureMode,
    blockAt,
    pasteCellRef: pasteCell,
    onMeasureDone,
    setHover,
    setMeasure,
    setSelected,
  });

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
  /** In the editor the card of a block that faces somewhere turns it. */
  const turnActions = (b: BlockAt): CardAction[] =>
    ed?.canTurnBlock(b.x, b.y, b.z)
      ? (
          [
            ['cardTurnLeft', -1, <RotateCcw key="l" />],
            ['cardTurnRight', 1, <RotateCw key="r" />],
          ] as const
        ).map(([key, step, icon]) => ({
          key,
          label: t(`editor.${key}`),
          icon,
          run: () => ed.turnBlock(b.x, b.y, b.z, step),
        }))
      : [];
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
          (measureMode || (ed && TOOLS[ed.tool].selects)) && !explore
            ? 'absolute inset-0 cursor-crosshair'
            : ed && TOOLS[ed.tool].cursor === 'cell'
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
      {shownCard && (
        <div className="absolute top-3 right-3 z-10 w-72 max-sm:top-auto max-sm:bottom-16 max-sm:left-3 max-sm:w-auto">
          <InfoCard
            block={shownCard}
            actions={[...turnActions(shownCard), ...(blockActions?.(shownCard) ?? [])]}
            extra={infoSlots?.(shownCard) ?? []}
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
