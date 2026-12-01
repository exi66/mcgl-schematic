import { Download, FolderOpen, Moon, PanelLeftClose, PanelLeftOpen, Sun } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { loadFromFile, loadFromUrl } from './app/load';
import { downloadSchematic } from './app/save';
import { appRoot, readUrlState, viewLink } from './app/url';
import type { CameraPose, DisplayState, NavMode, SliceState, ViewState } from './render/viewer';
import { ATLAS_HD_SIZE } from './render/atlas';
import type { Schematic } from './schematic/schematic';
import { BlockList, blockStats, type BlockStat } from './components/BlockList';
import { TerrainHdContext, TerrainUrlContext } from './components/BlockIcon';
import { HotkeysDialog } from './components/HotkeysDialog';
import { SlicePanel } from './components/SlicePanel';
import { Frame } from './components/Frame';
import { PluginWindow } from './components/PluginWindow';
import { UnsavedDialog } from './components/UnsavedDialog';
import { PluginsMenu } from './components/PluginsMenu';
import { Toolbar } from './components/Toolbar';
import { ExportMenu } from './components/ExportMenu';
import { OpenDialog } from './components/OpenDialog';
import { Viewport, type CardAction, type ViewportHandle } from './components/Viewport';
import {
  usePlugins,
  type BlockRef,
  type MeasureBox,
  type Plugin,
  type PluginHost,
  type PluginSlots,
  type PluginWindowHost,
} from './plugins';
import { blankLike, blockIndex } from './schematic/schematic';
import { EditorController, type Tool } from './editor/controller';
import { EditorPanel } from './components/EditorPanel';
import { Tip } from './components/Tip';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useDarkTheme } from '@/hooks/use-dark-theme';
import { useCanEdit } from '@/hooks/use-can-edit';
import { useStored } from '@/hooks/use-stored';
import { APP_NAME } from '@/lib/app';
import {
  BUILTIN_HD_PACK,
  deleteTexturePack,
  getTexturePackUrl,
  listTexturePacks,
  packName,
  saveTexturePack,
  type TexturePackMeta,
} from '@/lib/texturepacks';
import { z } from 'zod';
import { CubeLogo } from './components/CubeLogo';

const EXAMPLE = `${import.meta.env.BASE_URL}examples/all-blocks.schematic`;
const initial = readUrlState();

/** Saved viewer background: a #rrggbb colour, or null for the theme's own. */
const BACKGROUND = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .nullable();

/** Where the shown schematic came from: a link, or (no url) a file from disk. */
interface Source {
  name: string;
  url?: string;
  /**
   * Made or changed in the app and not saved to a file yet: going elsewhere would lose it, so the app asks first (see
   * `guard`). A schematic from a file or a link is saved by definition. Every change of the blocks sets it, a plugin's
   * result included (see `openSchematic` of the window host).
   */
  unsaved?: boolean;
}

/** A wide screen with a mouse has room for the list of blocks beside the scene; on a phone (also turned sideways) it starts closed. */
const wideScreen = () =>
  typeof window === 'undefined' || window.matchMedia('(min-width: 768px) and (pointer: fine)').matches;

const isTyping = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

export default function App() {
  const { t, i18n } = useTranslation();
  const [dark, setDark, darkFromLink] = useDarkTheme(initial.dark);
  const [schematic, setSchematic] = useState<Schematic | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [pose, setPose] = useState<CameraPose | null>(null);
  const poseTimer = useRef(0);
  const onPose = useCallback((p: CameraPose | null) => {
    clearTimeout(poseTimer.current);
    poseTimer.current = window.setTimeout(() => setPose(p), 300);
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [navMode, setNavMode] = useState<NavMode>(initial.view ?? 'orbit');
  const [slice, setSlice] = useState<SliceState>({ enabled: false, axis: 'y', value: 0, isolate: false });
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [highlight, setHighlight] = useState<string | null>(null);
  const [grid, setGrid] = useStored('grid', true, { schema: z.boolean() });
  const [ortho, setOrtho] = useStored('ortho', false, { schema: z.boolean() });
  const [background, setBackground] = useStored<string | null>('background', null, { schema: BACKGROUND });
  const [animate, setAnimate] = useStored('animate', true, { schema: z.boolean() });
  const [labels, setLabels] = useStored('labels', true, { schema: z.boolean() });
  const [showFps, setShowFps] = useStored('fps', false, { schema: z.boolean() });
  const [hoverTips, setHoverTips] = useStored('hover-tips', false, { schema: z.boolean() });
  const [activePackId, setActivePackId] = useStored<string | null>('texturepack', null, {
    schema: z.string().nullable(),
  });
  const [texturePacks, setTexturePacks] = useState<TexturePackMeta[]>([]);
  // undefined until the saved texture pack is found, so the viewer does not load the built-in atlas first.
  const [terrainUrl, setTerrainUrl] = useState<string | null | undefined>(activePackId ? undefined : null);
  const [sidebar, setSidebar, sidebarFromLink] = useStored('sidebar', wideScreen(), {
    schema: z.boolean(),
    override: initial.list,
  });
  const embed = initial.embed ?? false;
  const [measureMode, setMeasureMode] = useState(false);
  /** The editor mode (src/editor): the schematic can be changed. */
  const [editorToggled, setEditorToggled] = useState(false);
  /** Not on a phone: the editor needs a keyboard and a mouse. */
  const canEdit = useCanEdit();
  const editorOn = editorToggled && canEdit;
  const editor = useMemo(() => new EditorController(), []);
  /** The block counts after an edit (the schematic is changed in place, so the memo below does not see it). */
  const [editedStats, setEditedStats] = useState<{ schematic: Schematic; stats: BlockStat[] } | null>(null);
  const [exploreLocked, setExploreLocked] = useState(false);
  const [help, setHelp] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const viewportRef = useRef<ViewportHandle | null>(null);
  /** The same handle as state, for what is built while rendering. */
  const [viewport, setViewport] = useState<ViewportHandle | null>(null);
  const bindViewport = useCallback((h: ViewportHandle | null) => {
    viewportRef.current = h;
    setViewport(h);
  }, []);
  /** The plugin panel opened by a block action (src/plugins). */
  const [pluginRun, setPluginRun] = useState<{ plugin: Plugin; block: BlockRef; action: string } | null>(null);
  /** The plugin whose window is open (id). */
  const plugins = usePlugins();
  const [pluginWindow, setPluginWindow] = useState<string | null>(null);
  const firstLoad = useRef(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  useEffect(() => {
    let cancelled = false;
    void listTexturePacks().then((list) => {
      if (!cancelled) setTexturePacks(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load =
      activePackId === BUILTIN_HD_PACK.id
        ? Promise.resolve(BUILTIN_HD_PACK.url)
        : activePackId
          ? getTexturePackUrl(activePackId)
          : Promise.resolve(null);
    void load.then((url) => {
      if (cancelled) return;
      if (activePackId && !url) {
        setActivePackId(null);
        setTerrainUrl(null);
      } else {
        setTerrainUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePackId, setActivePackId]);

  const handleUploadPack = useCallback(
    async (file: File) => {
      setError(null);
      // The same file again: just select the pack we already have.
      const same = texturePacks.find((p) => p.name === packName(file) && p.sizeBytes === file.size);
      if (same) {
        setActivePackId(same.id);
        return;
      }
      try {
        const meta = await saveTexturePack(file);
        setTexturePacks((prev) => [...prev, meta]);
        setActivePackId(meta.id);
      } catch (e) {
        setError((e as Error).message);
      }
    },
    [texturePacks, setActivePackId],
  );

  const handleDeletePack = useCallback(
    async (id: string) => {
      await deleteTexturePack(id);
      setTexturePacks((prev) => prev.filter((p) => p.id !== id));
      if (activePackId === id) setActivePackId(null);
    },
    [activePackId, setActivePackId],
  );

  const open = useCallback(async (job: () => Promise<Schematic>, src: Source) => {
    setLoading(true);
    setError(null);
    try {
      const s = await job();
      setSchematic(s);
      setSource(src);
      // The link's camera is applied by the viewport once the schematic is shown: keep it in the address meanwhile.
      setPose(firstLoad.current ? (initial.camera ?? null) : null);
      setHidden(new Set());
      setHighlight(null);
      const fromLink = firstLoad.current ? initial.slice : undefined;
      if (fromLink) {
        const size = { x: s.width, y: s.height, z: s.length }[fromLink.axis];
        setSlice({ enabled: true, ...fromLink, value: Math.min(fromLink.value, size - 1) });
      } else {
        setSlice({ enabled: false, axis: 'y', value: s.height - 1, isolate: false });
      }
      firstLoad.current = false;
      if (s.warnings.length) setError(s.warnings.join('\n'));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  /** What the user wanted to do when the schematic is not saved, waiting for the answer of the dialog. */
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const unsaved = schematic !== null && source?.unsaved === true;
  /** Runs `action` now, or after the user has decided what to do with the unsaved schematic. */
  const guard = useCallback(
    (action: () => void) => {
      if (unsaved) setPendingLeave(() => action);
      else action();
    },
    [unsaved],
  );
  // The browser asks too when the tab is closed or reloaded.
  useEffect(() => {
    if (!unsaved) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [unsaved]);

  /** The main page: no schematic, no link parameters. */
  const goHome = useCallback(() => {
    setSchematic(null);
    setSource(null);
    setPose(null);
    setHidden(new Set());
    setHighlight(null);
    setError(null);
    setMeasureMode(false);
    window.history.replaceState(null, '', appRoot());
  }, []);

  /** Saves the open schematic to a file; true if it was. */
  const saveSchematic = useCallback(async (): Promise<boolean> => {
    if (!schematic || !source) return false;
    try {
      await downloadSchematic(schematic, source.name);
      setSource((s) => s && { ...s, unsaved: false });
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }, [schematic, source]);

  const openUrl = useCallback(
    (url: string) => {
      const name = decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() || url);
      return open(() => loadFromUrl(url), { name, url });
    },
    [open],
  );
  /** An empty schematic: it is a schematic of its own, unsaved only once something is put on it. */
  const createEmpty = useCallback(
    (width: number, height: number, length: number) =>
      guard(() => {
        const blank = blankLike({ width, height, length, warnings: [] });
        editor.attach(blank);
        void open(async () => blank, { name: t('open.emptyName') });
        // An empty schematic is for the editor.
        setEditorToggled(true);
      }),
    [guard, editor, open, t],
  );
  const openFile = useCallback((f: File) => open(() => loadFromFile(f), { name: f.name }), [open]);
  /** The same, after the user has decided what to do with an unsaved schematic. */
  const openUrlGuarded = useCallback((url: string) => guard(() => void openUrl(url)), [guard, openUrl]);
  const openFileGuarded = useCallback((f: File) => guard(() => void openFile(f)), [guard, openFile]);

  const pageTitle = `${APP_NAME} - ${schematic && source ? source.name : t('app.home')}`;
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  // The schematic the link asks for: loading starts after the first render, not inside the effect.
  useEffect(() => {
    if (initial.url) void Promise.resolve().then(() => openUrl(initial.url!));
  }, [openUrl]);

  // Keep the schematic, the view and the layout in the address bar (see src/app/url.ts).
  useEffect(() => {
    if (!source) return; // still loading what the link asks for: leave the address as it is
    const link = viewLink(
      {
        url: source.url,
        view: navMode,
        slice,
        camera: pose,
        embed,
        list: sidebarFromLink ? sidebar : undefined,
        dark: darkFromLink ? dark : undefined,
      },
      appRoot(),
    );
    if (link !== window.location.href) window.history.replaceState(null, '', link);
  }, [source, navMode, slice, pose, embed, sidebar, sidebarFromLink, dark, darkFromLink]);

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }, []);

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

  // Hotkeys (as in shulkr).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!schematic) return;
      const exploring = navMode === 'explore' && document.pointerLockElement !== null;
      const k = e.key;
      if (k === '1') setNavMode('orbit');
      else if (k === '2') setNavMode('plan');
      else if (k === '3') setNavMode('explore');
      else if (exploring) return;
      else if (k === 'r' || k === 'R' || k === 'к' || k === 'К') viewportRef.current?.fit();
      else if (e.code === 'KeyL') toggleSlice();
      else if (e.code === 'KeyQ') viewportRef.current?.rotate(-1);
      else if (e.code === 'KeyE') viewportRef.current?.rotate(1);
      else if (e.code === 'KeyO') setOrtho((o) => !o);
      else if (e.code === 'KeyG') setGrid((g) => !g);
      else if (e.code === 'BracketRight') stepSlice(e.shiftKey ? 10 : 1);
      else if (e.code === 'BracketLeft') stepSlice(e.shiftKey ? -10 : -1);
      else if (e.code === 'KeyI') setSlice((s) => ({ ...s, enabled: true, isolate: !s.isolate }));
      else if (e.code === 'KeyM') setSidebar((v) => !v);
      else if (e.code === 'KeyF') toggleFullscreen();
      else if (k === '?' || (e.code === 'Slash' && e.shiftKey)) setHelp((h) => !h);
      else if (k === 'Escape') {
        if (!viewportRef.current?.clear()) setMeasureMode(false);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [schematic, navMode, toggleSlice, stepSlice, setOrtho, setGrid, setSidebar, toggleFullscreen]);

  // The editor works on the open schematic; its edits redraw the viewport and make the schematic unsaved.
  useEffect(() => {
    editor.attach(schematic);
    if (import.meta.env.DEV) (window as unknown as { __editor: EditorController }).__editor = editor;
  }, [editor, schematic]);
  /** The schematic that is shown: an edit of another one (a plugin's result being made) is not drawn yet. */
  const shownSchematic = useRef<Schematic | null>(null);
  useEffect(() => {
    shownSchematic.current = schematic;
  }, [schematic]);
  useEffect(() => {
    editor.setOnEdit((box) => {
      if (editor.schematic !== shownSchematic.current) return;
      viewport?.refresh(box);
      if (editor.schematic) setEditedStats({ schematic: editor.schematic, stats: blockStats(editor.schematic) });
      setSource((s) => (s && !s.unsaved ? { ...s, unsaved: true } : s));
    });
  }, [editor, viewport]);
  useEffect(() => {
    if (!editorOn) editor.cancelPaste();
  }, [editor, editorOn]);
  // Editor hotkeys come before the viewer's (the capture phase), so that Ctrl+Z, ⇧Q and the like are the editor's.
  useEffect(() => {
    if (!editorOn || !schematic) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.altKey) return;
      if (navMode === 'explore' && document.pointerLockElement !== null) return;
      const ctrl = e.ctrlKey || e.metaKey;
      let done = false;
      if (ctrl) {
        if (e.code === 'KeyZ') done = e.shiftKey ? editor.redo() || true : editor.undo() || true;
        else if (e.code === 'KeyY') done = editor.redo() || true;
        else if (e.code === 'KeyC') done = editor.copy() || true;
        else if (e.code === 'KeyX') done = editor.cut() || true;
        else if (e.code === 'KeyV') done = editor.startPaste() || true;
        else if (e.code === 'KeyA') {
          editor.selectAll();
          done = true;
        }
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        done = editor.clearSelection() || editor.selection !== null;
      } else if (e.code === 'Escape') {
        if (editor.cancelPaste()) done = true;
        else if (editor.selection) {
          editor.setSelection(null);
          done = true;
        }
      } else if (e.code.startsWith('Arrow') || e.code === 'PageUp' || e.code === 'PageDown') {
        // Arrows move the selected region (as on the plan: up is −Z), PageUp / PageDown — up and down.
        const step = e.shiftKey ? 10 : 1;
        const d = {
          ArrowLeft: [-1, 0, 0],
          ArrowRight: [1, 0, 0],
          ArrowUp: [0, 0, -1],
          ArrowDown: [0, 0, 1],
          PageUp: [0, 1, 0],
          PageDown: [0, -1, 0],
        }[e.code];
        if (d && editor.selection) done = editor.moveSelection(d[0] * step, d[1] * step, d[2] * step) || true;
      } else if (e.shiftKey && (e.code === 'KeyQ' || e.code === 'KeyE')) {
        const q = e.code === 'KeyE' ? 1 : -1;
        if (editor.paste) editor.turnPaste(q);
        else editor.turnSelection(q);
        done = true;
      } else if (
        !e.shiftKey &&
        (e.code === 'KeyV' || e.code === 'KeyS' || e.code === 'KeyB' || e.code === 'KeyX' || e.code === 'KeyP')
      ) {
        editor.setTool({ KeyV: 'move', KeyS: 'select', KeyB: 'place', KeyX: 'erase', KeyP: 'pipette' }[e.code] as Tool);
        done = true;
      }
      if (!done) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editor, editorOn, schematic, navMode]);

  const loadedStats = useMemo(() => (schematic ? blockStats(schematic) : []), [schematic]);
  const stats = editedStats && editedStats.schematic === schematic ? editedStats.stats : loadedStats;
  const nonAir = useMemo(() => stats.reduce((a, s) => a + s.count, 0), [stats]);
  const materials = useMemo(
    () => ({
      fileName: source?.name ?? 'schematic',
      size,
      rows: stats.map((s) => ({ count: s.count, key: s.key, name: s.name })),
    }),
    [source, size, stats],
  );
  const view: ViewState = useMemo(() => ({ slice, hidden, highlight }), [slice, hidden, highlight]);
  const display: DisplayState = useMemo(
    () => ({ grid, ortho, background, dark, animate, labels }),
    [grid, ortho, background, dark, animate, labels],
  );
  const onError = useCallback((m: string) => setError(m), []);

  /** A plugin's 3D layer goes to the viewport (a call, not a read of the ref while rendering). */
  const setPluginOverlay = useCallback(
    (key: string, object: Parameters<ViewportHandle['setOverlay']>[1]) => viewport?.setOverlay(key, object),
    [viewport],
  );

  const makeHost = useCallback(
    (plugin: Plugin): PluginHost | null =>
      schematic && {
        schematic,
        block: (x, y, z) => {
          if (x < 0 || y < 0 || z < 0 || x >= schematic.width || y >= schematic.height || z >= schematic.length)
            return { id: 0, meta: 0 };
          const i = blockIndex(schematic, x, y, z);
          return { id: schematic.blocks[i], meta: schematic.data[i] };
        },
        setOverlay: (object) => setPluginOverlay(plugin.id, object),
      },
    [schematic, setPluginOverlay],
  );

  /** A plugin's window works with or without a schematic, and can open one. */
  const makeWindowHost = useCallback(
    (plugin: Plugin): PluginWindowHost => ({
      schematic,
      block: (x, y, z) => makeHost(plugin)?.block(x, y, z) ?? { id: 0, meta: 0 },
      setOverlay: (object) => setPluginOverlay(plugin.id, object),
      // What a plugin makes is made like anything else: an empty schematic, then its blocks put on it as one edit of the
      // editor's history. So it is unsaved for the same reason (an edit), and Ctrl+Z takes the plugin's blocks away.
      openSchematic: (s, name) =>
        guard(() => {
          const blank = blankLike(s);
          editor.attach(blank);
          editor.putBlocks(s);
          void open(async () => blank, { name, unsaved: editor.history.canUndo });
        }),
    }),
    [schematic, makeHost, open, guard, setPluginOverlay, editor],
  );

  const blockActions = useCallback(
    (block: BlockRef): CardAction[] =>
      plugins.flatMap((plugin) => {
        const host = makeHost(plugin);
        if (!host || !plugin.blockActions) return [];
        return plugin.blockActions(block, host).map((a) => ({
          key: `${plugin.id}:${a.id}`,
          label: a.label,
          icon: a.icon,
          run: () => setPluginRun({ plugin, block, action: a.id }),
        }));
      }),
    [plugins, makeHost],
  );

  /** What the plugins put into a window's slot, one node per plugin that has the slot. */
  const slotNodes = useCallback(
    <K extends keyof PluginSlots>(
      slot: K,
      props: Omit<React.ComponentProps<NonNullable<PluginSlots[K]>>, 'host'>,
    ): React.ReactNode[] =>
      plugins.flatMap((plugin) => {
        const Slot = plugin.slots?.[slot] as React.ComponentType<Record<string, unknown>> | undefined;
        const host = makeHost(plugin);
        return Slot && host ? [<Slot key={`${plugin.id}:${slot}`} host={host} {...props} />] : [];
      }),
    [plugins, makeHost],
  );
  const infoSlots = useCallback((block: BlockRef) => slotNodes('blockInfo', { block }), [slotNodes]);
  const measureSlots = useCallback((box: MeasureBox) => slotNodes('measure', { box }), [slotNodes]);

  const windowPlugin = plugins.find((p) => p.id === pluginWindow && p.Window);
  const pluginButtons = plugins.filter((p) => p.Window).map((p) => ({ id: p.id, name: p.name, icon: p.icon }));
  const togglePluginWindow = useCallback(
    (id: string) => {
      if (pluginWindow) setPluginOverlay(pluginWindow, null);
      setPluginWindow(pluginWindow === id ? null : id);
    },
    [pluginWindow, setPluginOverlay],
  );

  const closePlugin = useCallback(() => {
    if (pluginRun) setPluginOverlay(pluginRun.plugin.id, null);
    setPluginRun(null);
  }, [pluginRun, setPluginOverlay]);

  // A new schematic closes the plugin panel (its layer belongs to the old one).
  const [runSchematic, setRunSchematic] = useState(schematic);
  if (runSchematic !== schematic) {
    setRunSchematic(schematic);
    setPluginRun(null);
  }

  const terrainHd =
    activePackId === BUILTIN_HD_PACK.id || texturePacks.find((p) => p.id === activePackId)?.width === ATLAS_HD_SIZE;
  const fmt = new Intl.NumberFormat(i18n.language);
  const listSlots = slotNodes('blockList', { blocks: stats });

  return (
    <TerrainUrlContext.Provider value={terrainUrl ?? null}>
      <TerrainHdContext.Provider value={terrainHd}>
        <TooltipProvider delay={300}>
          <div
            className="flex h-full flex-col"
            onDragOver={(e) => {
              e.preventDefault();
              // While a plugin window is open, drops are the plugin's (a picture is not a schematic): no highlight, no opening.
              setDragging(pluginWindow === null);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget === e.target) setDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (pluginWindow !== null) return;
              const f = e.dataTransfer.files[0];
              if (f) openFileGuarded(f);
            }}
          >
            {!fullscreen && !embed && (
              <header className="flex items-center gap-x-2 border-b bg-card px-3 py-2 sm:gap-x-4">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {schematic && (
                    <Tip content={`${sidebar ? t('app.hideList') : t('app.showList')} (M)`}>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setSidebar((v) => !v)}
                        aria-label={t('app.blockList')}
                      >
                        {sidebar ? <PanelLeftClose /> : <PanelLeftOpen />}
                      </Button>
                    </Tip>
                  )}
                  <h1 className="flex min-w-0 items-center gap-2 overflow-hidden text-base font-semibold tracking-tight">
                    {/* The logo and the name lead to the main page (a real link: it opens in a new tab with Ctrl). */}
                    <a
                      href={appRoot()}
                      title={t('app.home')}
                      className="flex shrink-0 items-center gap-2"
                      onClick={(e) => {
                        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        e.preventDefault();
                        if (schematic) guard(goHome);
                      }}
                    >
                      <CubeLogo />
                      <span className="max-sm:sr-only">{APP_NAME}</span>
                    </a>
                    <span className="truncate" title={schematic && source ? (source.url ?? source.name) : undefined}>
                      <span className="max-sm:hidden">- </span>
                      {schematic && source ? source.name : t('app.home')}
                    </span>
                    {unsaved && (
                      <span className="shrink-0 text-primary" title={t('app.unsaved')}>
                        *
                      </span>
                    )}
                  </h1>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2">
                  {pluginButtons.length > 0 && (
                    <PluginsMenu plugins={pluginButtons} openPlugin={pluginWindow} onPlugin={togglePluginWindow} />
                  )}
                  {schematic && (
                    <Button variant="outline" size="sm" onClick={() => void saveSchematic()}>
                      <Download /> <span className="max-sm:sr-only">{t('app.download')}</span>
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => setOpenDialog(true)} disabled={loading}>
                    <FolderOpen /> <span className="max-sm:sr-only">{t('app.open')}</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDark((d) => !d)}
                    title={dark ? t('theme.light') : t('theme.dark')}
                    aria-label={t('theme.toggle')}
                  >
                    {dark ? <Sun /> : <Moon />}
                  </Button>
                </div>
              </header>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-sm whitespace-pre-line text-destructive"
              >
                <span className="flex-1">{error}</span>
                <Button variant="link" size="xs" className="h-auto p-0 text-destructive" onClick={() => setError(null)}>
                  {t('app.closeError')}
                </Button>
              </div>
            )}

            <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
              {schematic && sidebar && !fullscreen && (
                <aside className="flex max-h-[38vh] w-full shrink-0 flex-col overflow-hidden border-t bg-sidebar md:max-h-none md:w-80 md:border-t-0 md:border-r">
                  <div className="flex items-center gap-3 px-3 pt-3 pb-1">
                    <h2 className="flex-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t('app.blocks')}
                    </h2>
                    <ExportMenu list={materials} />
                    {(hidden.size > 0 || highlight !== null) && (
                      <Button
                        variant="link"
                        size="xs"
                        className="-my-1 px-0"
                        onClick={() => {
                          setHidden(new Set());
                          setHighlight(null);
                        }}
                      >
                        {t('app.showAll')}
                      </Button>
                    )}
                  </div>
                  {listSlots.length > 0 && <div className="space-y-2 border-b px-3 py-2 empty:hidden">{listSlots}</div>}
                  <ScrollArea className="min-h-0 flex-1">
                    <div className="px-1.5 pb-3">
                      <BlockList
                        stats={stats}
                        hidden={hidden}
                        highlight={highlight}
                        onToggleHidden={(id) =>
                          setHidden((h) => {
                            const n = new Set(h);
                            if (n.has(id)) n.delete(id);
                            else n.add(id);
                            return n;
                          })
                        }
                        onHighlight={setHighlight}
                      />
                    </div>
                  </ScrollArea>
                </aside>
              )}
              <main className="relative min-h-0 min-w-0 flex-1">
                <Viewport
                  ref={bindViewport}
                  schematic={schematic}
                  view={view}
                  display={display}
                  navMode={navMode}
                  measureMode={measureMode}
                  showFps={showFps}
                  terrainUrl={terrainUrl}
                  hoverTips={hoverTips}
                  onMeasureDone={() => setMeasureMode(false)}
                  onExploreLock={setExploreLocked}
                  onError={onError}
                  blockActions={blockActions}
                  infoSlots={infoSlots}
                  measureSlots={measureSlots}
                  initialPose={initial.camera}
                  onPose={onPose}
                  editor={editorOn && schematic ? editor : null}
                />
                {schematic && (
                  <>
                    <Frame
                      className="pointer-events-none absolute bottom-3 left-3 z-10 max-lg:top-3 max-lg:bottom-auto"
                      bodyClassName="px-2.5 py-1.5 text-xs leading-5 tabular-nums"
                    >
                      <div>
                        {schematic.width} × {schematic.height} × {schematic.length}
                      </div>
                      <div>{t('app.blockCount', { count: nonAir, formatted: fmt.format(nonAir) })}</div>
                      {slice.enabled && (
                        <div className="text-primary">
                          {t(slice.isolate ? 'app.sliceLayer' : 'app.sliceUpTo', {
                            axis: slice.axis.toUpperCase(),
                            layer: slice.value + 1,
                            count: size[slice.axis],
                          })}
                        </div>
                      )}
                    </Frame>
                    {navMode !== 'explore' && slice.enabled && (
                      <div className="absolute top-1/2 right-3 z-10 -translate-y-1/2">
                        <SlicePanel
                          slice={slice}
                          size={size}
                          onChange={setSlice}
                          onClose={() => setSlice((s) => ({ ...s, enabled: false }))}
                          extra={slotNodes('slice', { slice })}
                        />
                      </div>
                    )}
                    <div
                      className={cn(
                        'pointer-events-none absolute bottom-3 left-1/2 z-20 max-w-[calc(100%-1rem)] -translate-x-1/2',
                        exploreLocked && 'hidden',
                      )}
                    >
                      <Toolbar
                        navMode={navMode}
                        onNavMode={setNavMode}
                        slice={slice.enabled}
                        onSlice={toggleSlice}
                        measure={measureMode}
                        onMeasure={() => setMeasureMode((m) => !m)}
                        editor={editorOn}
                        onEditor={() => setEditorToggled((v) => !v)}
                        display={display}
                        onDisplay={(d) => {
                          setGrid(d.grid);
                          setOrtho(d.ortho);
                          setBackground(d.background);
                          setAnimate(d.animate);
                          setLabels(d.labels);
                        }}
                        onReset={() => viewportRef.current?.fit()}
                        showFps={showFps}
                        onShowFps={setShowFps}
                        hoverTips={hoverTips}
                        onHoverTips={setHoverTips}
                        onHelp={() => setHelp(true)}
                        fullscreen={fullscreen}
                        onFullscreen={toggleFullscreen}
                        texturePacks={texturePacks}
                        activePackId={activePackId}
                        onSelectPack={setActivePackId}
                        onUploadPack={(f) => void handleUploadPack(f)}
                        onDeletePack={(id) => void handleDeletePack(id)}
                        pluginButtons={pluginButtons}
                        openPlugin={pluginWindow}
                        onPlugin={togglePluginWindow}
                      />
                    </div>
                  </>
                )}
                {windowPlugin?.Window && (
                  <PluginWindow
                    key={windowPlugin.id}
                    id={windowPlugin.id}
                    title={windowPlugin.name}
                    options={windowPlugin.windowOptions}
                    onClose={() => togglePluginWindow(windowPlugin.id)}
                  >
                    <windowPlugin.Window
                      host={makeWindowHost(windowPlugin)}
                      onClose={() => togglePluginWindow(windowPlugin.id)}
                    />
                  </PluginWindow>
                )}
                {pluginRun && pluginRun.plugin.Panel && makeHost(pluginRun.plugin) && (
                  <div className="absolute top-3 left-3 z-20 w-80">
                    <pluginRun.plugin.Panel
                      host={makeHost(pluginRun.plugin)!}
                      block={pluginRun.block}
                      action={pluginRun.action}
                      onClose={closePlugin}
                    />
                  </div>
                )}
                {!schematic && (
                  <Welcome
                    loading={loading}
                    onOpen={() => setOpenDialog(true)}
                    onExample={() => void openUrl(EXAMPLE)}
                  />
                )}
                {dragging && (
                  <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center border-2 border-dashed border-primary bg-primary/10 text-lg font-medium text-primary">
                    {t('app.dropHere')}
                  </div>
                )}
                {loading && schematic && (
                  <Frame className="absolute top-3 left-1/2 z-30 -translate-x-1/2" bodyClassName="px-3 py-1 text-sm">
                    {t('app.loading')}
                  </Frame>
                )}
              </main>
              {schematic && editorOn && navMode !== 'explore' && !fullscreen && (
                <aside className="flex max-h-[38vh] w-full shrink-0 flex-col overflow-hidden border-b bg-sidebar md:max-h-none md:w-80 md:border-b-0 md:border-l">
                  <EditorPanel editor={editor} onClose={() => setEditorToggled(false)} />
                </aside>
              )}
            </div>
            <HotkeysDialog open={help} onOpenChange={setHelp} />
            <UnsavedDialog
              open={pendingLeave !== null}
              onCancel={() => setPendingLeave(null)}
              onDiscard={() => {
                const action = pendingLeave;
                setPendingLeave(null);
                action?.();
              }}
            />
            <OpenDialog
              open={openDialog}
              onOpenChange={setOpenDialog}
              onUrl={openUrlGuarded}
              onFile={openFileGuarded}
              onCreate={createEmpty}
              onError={onError}
              loading={loading}
            />
          </div>
        </TooltipProvider>
      </TerrainHdContext.Provider>
    </TerrainUrlContext.Provider>
  );
}

function Welcome({ loading, onOpen, onExample }: { loading: boolean; onOpen: () => void; onExample: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background p-4">
      <div
        className={cn(
          'flex max-w-md flex-col items-center gap-4 border bg-card p-8 text-center shadow-sm',
          loading && 'opacity-70',
        )}
      >
        <FolderOpen className="size-10 text-muted-foreground" />
        <div>
          <p className="text-lg font-semibold">{loading ? t('app.loading') : t('welcome.title')}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            <Trans i18nKey="welcome.text" components={{ code: <code /> }} />
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={onOpen} disabled={loading}>
            {t('welcome.open')}
          </Button>
          <Button variant="outline" onClick={onExample} disabled={loading}>
            {t('welcome.example')}
          </Button>
        </div>
      </div>
    </div>
  );
}
