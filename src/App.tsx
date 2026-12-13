import { Download, FolderOpen, Moon, PanelLeftClose, PanelLeftOpen, Sun } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { appRoot, readUrlState, viewLink } from './app/url';
import { ATLAS_HD_SIZE } from './render/atlas';
import { BlockList } from './components/BlockList';
import { TerrainHdContext, TerrainUrlContext } from './components/BlockIcon';
import { HotkeysDialog } from './components/HotkeysDialog';
import { SlicePanel } from './components/SlicePanel';
import { Frame } from './components/Frame';
import { Loader } from './components/Loader';
import { PluginWindow } from './components/PluginWindow';
import { UnsavedDialog } from './components/UnsavedDialog';
import { PluginsMenu } from './components/PluginsMenu';
import { AddPluginDialog } from './components/AddPluginDialog';
import { PluginBoundary } from './components/PluginBoundary';
import { restoreDefaults } from './plugins/external';
import { Toolbar } from './components/Toolbar';
import { ExportMenu } from './components/ExportMenu';
import { OpenDialog } from './components/OpenDialog';
import { useDocument } from './hooks/use-document';
import { useEditorBridge } from './hooks/use-editor-bridge';
import { useViewState } from './hooks/use-view-state';
import { useDisplaySettings } from './hooks/use-display-settings';
import type { ViewportHandle } from './components/Viewport';
import { usePluginHost } from './hooks/use-plugin-host';
import { blankLike, type Schematic } from './schematic/schematic';
import { useEditorHotkeys, useViewerHotkeys, type ViewerActions } from './hooks/use-hotkeys';
import { useFullscreen } from '@/hooks/use-fullscreen';
import { EditorPanel } from './components/EditorPanel';
import { Tip } from './components/Tip';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useDarkTheme } from '@/hooks/use-dark-theme';
import { useStored } from '@/hooks/use-stored';
import { APP_NAME } from '@/lib/app';
import { BUILTIN_HD_PACK } from '@/lib/texturepacks';
import { useTexturePacks } from '@/hooks/use-texture-packs';
import { z } from 'zod';
import { CubeLogo } from './components/CubeLogo';

const EXAMPLE = `${import.meta.env.BASE_URL}examples/all-blocks.schematic`;
/** Five colliders for the БАК particle plugin (a third-party one, connected by default). */
const EXAMPLE_BAK = `${import.meta.env.BASE_URL}examples/bak.schematic`;
const EXAMPLE_TILES = `${import.meta.env.BASE_URL}examples/tile-entities.schematic`;
/** The viewport brings three.js with it: it is loaded when a schematic is shown, not with the welcome page. */
const Viewport = lazy(() => import('./components/Viewport').then((m) => ({ default: m.Viewport })));

const initial = readUrlState();

/** A wide screen with a mouse has room for the list of blocks beside the scene; on a phone (also turned sideways) it starts closed. */
const wideScreen = () =>
  typeof window === 'undefined' || window.matchMedia('(min-width: 768px) and (pointer: fine)').matches;

export default function App() {
  const { t, i18n } = useTranslation();
  const [dark, setDark, darkFromLink] = useDarkTheme(initial.dark);
  const [sidebar, setSidebar, sidebarFromLink] = useStored('sidebar', wideScreen(), {
    schema: z.boolean(),
    override: initial.list,
  });
  const embed = initial.embed ?? false;
  const [measureMode, setMeasureMode] = useState(false);
  /** The schematic the scene shows: an opened one is not on the screen until the viewport says so. */
  const [drawn, setDrawn] = useState<Schematic | null>(null);
  const doc = useDocument({
    // `viewState` is made below: these run later, when a schematic is shown or closed.
    onOpened: (s, first) => viewState.opened(s, first),
    onClosed: () => {
      viewState.closed();
      setMeasureMode(false);
    },
  });
  const { schematic, source, loading, error, setError, unsaved, open, openUrl, openFile, guard, markUnsaved } = doc;
  const viewState = useViewState(initial, schematic);
  const {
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
  } = viewState;
  const settings = useDisplaySettings(dark);
  const { display, showFps, setShowFps, hoverTips, setHoverTips } = settings;
  const packs = useTexturePacks(setError);
  /** The viewport (three.js) is loaded when there is something to show, and then stays. */
  const [viewportWanted, setViewportWanted] = useState(false);
  if (!viewportWanted && (schematic || loading)) setViewportWanted(true);
  const viewportRef = useRef<ViewportHandle | null>(null);
  /** The same handle as state, for what is built while rendering. */
  const [viewport, setViewport] = useState<ViewportHandle | null>(null);
  const bindViewport = useCallback((h: ViewportHandle | null) => {
    viewportRef.current = h;
    setViewport(h);
  }, []);

  const {
    editor,
    on: editorOn,
    toggle: setEditorToggled,
    stats,
  } = useEditorBridge({ schematic, viewport, markUnsaved });
  const [exploreLocked, setExploreLocked] = useState(false);
  const [help, setHelp] = useState(false);
  const [fullscreen, toggleFullscreen] = useFullscreen();
  const [dragging, setDragging] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [addPluginDialog, setAddPluginDialog] = useState(false);
  // The browser may end a drag without a word (a lost dragleave), which would leave the drop highlight on the page for
  // good. The page gets no pointer moves during a drag, so the first one says it is over.
  useEffect(() => {
    if (!dragging) return;
    const end = () => setDragging(false);
    window.addEventListener('pointermove', end);
    return () => window.removeEventListener('pointermove', end);
  }, [dragging]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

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
    [guard, editor, open, t, setEditorToggled],
  );
  /** The same, after the user has decided what to do with an unsaved schematic. */
  const openUrlGuarded = useCallback((url: string) => guard(() => void openUrl(url)), [guard, openUrl]);
  const openFileGuarded = useCallback((f: File) => guard(() => void openFile(f)), [guard, openFile]);

  const pageTitle = `${APP_NAME} - ${schematic && source ? source.name : t('app.home')}`;
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  // The schematic the link asks for: loading starts after the first render, not inside the effect.
  const linkOpened = useRef(false);
  useEffect(() => {
    // Once: a second run of the effect (StrictMode in development) must not open it again over the first.
    if (!initial.url || linkOpened.current) return;
    linkOpened.current = true;
    void Promise.resolve().then(() => openUrl(initial.url!));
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

  const viewerActions = useMemo<ViewerActions>(
    () => ({
      setNavMode,
      fit: () => viewportRef.current?.fit(),
      rotate: (d) => viewportRef.current?.rotate(d),
      toggleSlice,
      stepSlice,
      isolateSlice,
      toggleOrtho: settings.toggleOrtho,
      toggleGrid: settings.toggleGrid,
      toggleSidebar: () => setSidebar((v) => !v),
      toggleFullscreen,
      toggleHelp: () => setHelp((h) => !h),
      escape: () => {
        if (!viewportRef.current?.clear()) setMeasureMode(false);
      },
    }),
    [
      toggleSlice,
      stepSlice,
      isolateSlice,
      settings.toggleOrtho,
      settings.toggleGrid,
      setNavMode,
      setSidebar,
      toggleFullscreen,
    ],
  );
  useViewerHotkeys(schematic, navMode, viewerActions);

  useEditorHotkeys(editor, editorOn, schematic, navMode);

  const nonAir = useMemo(() => stats.reduce((a, s) => a + s.count, 0), [stats]);
  const materials = useMemo(
    () => ({
      fileName: source?.name ?? 'schematic',
      size,
      rows: stats.map((s) => ({ count: s.count, key: s.key, name: s.name })),
    }),
    [source, size, stats],
  );
  const onError = useCallback((m: string) => setError(m), [setError]);

  const {
    pluginWindow,
    windowPlugin,
    builtinButtons,
    external,
    openExternal,
    removeExternal,
    togglePluginWindow,
    makeHost,
    makeWindowHost,
    blockActions,
    slotNodes,
    infoSlots,
    measureSlots,
    pluginRun,
    closePlugin,
  } = usePluginHost({ schematic, editor, viewport, open, guard, onError });
  const terrainHd =
    packs.activePackId === BUILTIN_HD_PACK.id ||
    packs.packs.find((p) => p.id === packs.activePackId)?.width === ATLAS_HD_SIZE;
  const fmt = new Intl.NumberFormat(i18n.language);
  const listSlots = slotNodes('blockList', { blocks: stats });

  return (
    <TerrainUrlContext.Provider value={packs.terrainUrl ?? null}>
      <TerrainHdContext.Provider value={terrainHd}>
        <TooltipProvider delay={300}>
          <div
            className="flex h-full flex-col"
            onDragOver={(e) => {
              e.preventDefault();
              // While a plugin window is open, drops are the plugin's (a picture is not a schematic): no highlight, no opening.
              // Only for files: dragged text or a link of the page is nothing to drop here.
              setDragging(pluginWindow === null && e.dataTransfer.types.includes('Files'));
            }}
            onDragLeave={(e) => {
              // The drag has left the page (or was cancelled): no element is entered next. The event comes from whatever
              // child was under the cursor, so its target says nothing.
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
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
                        if (schematic) guard(doc.close);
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
                  <PluginsMenu
                    builtin={builtinButtons}
                    external={external.plugins}
                    removedDefaults={external.removedDefaults}
                    openPlugin={pluginWindow}
                    onPlugin={togglePluginWindow}
                    onExternal={openExternal}
                    onRemove={removeExternal}
                    onAdd={() => setAddPluginDialog(true)}
                    onRestore={restoreDefaults}
                  />
                  {schematic && (
                    <Button variant="outline" size="sm" onClick={() => void doc.save()}>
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
                          clearFilter();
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
                {viewportWanted && (
                  <Suspense fallback={null}>
                    <Viewport
                      ref={bindViewport}
                      schematic={schematic}
                      view={view}
                      display={display}
                      navMode={navMode}
                      measureMode={measureMode}
                      showFps={showFps}
                      terrainUrl={packs.terrainUrl}
                      hoverTips={hoverTips}
                      onMeasureDone={() => setMeasureMode(false)}
                      onExploreLock={setExploreLocked}
                      onError={onError}
                      onShown={setDrawn}
                      blockActions={blockActions}
                      infoSlots={infoSlots}
                      measureSlots={measureSlots}
                      initialPose={initial.camera}
                      onPose={onPose}
                      editor={editorOn && schematic ? editor : null}
                    />
                  </Suspense>
                )}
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
                          onClose={closeSlice}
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
                        onDisplay={settings.applyDisplay}
                        onReset={() => viewportRef.current?.fit()}
                        showFps={showFps}
                        onShowFps={setShowFps}
                        hoverTips={hoverTips}
                        onHoverTips={setHoverTips}
                        onHelp={() => setHelp(true)}
                        fullscreen={fullscreen}
                        onFullscreen={toggleFullscreen}
                        texturePacks={packs.packs}
                        activePackId={packs.activePackId}
                        onSelectPack={packs.select}
                        onUploadPack={(f) => void packs.upload(f)}
                        onDeletePack={(id) => void packs.remove(id)}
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
                    <PluginBoundary id={windowPlugin.id} name={windowPlugin.name}>
                      <windowPlugin.Window
                        host={makeWindowHost(windowPlugin)}
                        onClose={() => togglePluginWindow(windowPlugin.id)}
                      />
                    </PluginBoundary>
                  </PluginWindow>
                )}
                {pluginRun && pluginRun.plugin.Panel && makeHost(pluginRun.plugin) && (
                  <div className="absolute top-3 left-3 z-20 w-80">
                    <PluginBoundary id={pluginRun.plugin.id} name={pluginRun.plugin.name}>
                      <pluginRun.plugin.Panel
                        host={makeHost(pluginRun.plugin)!}
                        block={pluginRun.block}
                        action={pluginRun.action}
                        onClose={closePlugin}
                      />
                    </PluginBoundary>
                  </div>
                )}
                {!schematic && (
                  <Welcome
                    loading={loading}
                    onOpen={() => setOpenDialog(true)}
                    onExample={() => void openUrl(EXAMPLE)}
                    onExampleBak={() => void openUrl(EXAMPLE_BAK)}
                    onExampleTiles={() => void openUrl(EXAMPLE_TILES)}
                  />
                )}
                {dragging && (
                  <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center border-2 border-dashed border-primary bg-background/80">
                    <Frame bodyClassName="px-4 py-2 text-lg font-medium text-primary">{t('app.dropHere')}</Frame>
                  </div>
                )}
                {/* From the start of opening until the scene has the blocks: reading, then building. */}
                {(loading || (schematic && drawn !== schematic)) && (
                  <Loader label={loading ? t('app.reading') : t('app.building')} />
                )}
              </main>
              {schematic && editorOn && navMode !== 'explore' && !fullscreen && (
                <aside className="flex max-h-[38vh] w-full shrink-0 flex-col overflow-hidden border-b bg-sidebar md:max-h-none md:w-80 md:border-b-0 md:border-l">
                  <EditorPanel editor={editor} onClose={() => setEditorToggled(false)} />
                </aside>
              )}
            </div>
            <HotkeysDialog open={help} onOpenChange={setHelp} />
            <AddPluginDialog open={addPluginDialog} onOpenChange={setAddPluginDialog} />
            <UnsavedDialog open={doc.pendingLeave !== null} onCancel={doc.cancelLeave} onDiscard={doc.confirmLeave} />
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

function Welcome({
  loading,
  onOpen,
  onExample,
  onExampleBak,
  onExampleTiles,
}: {
  loading: boolean;
  onOpen: () => void;
  onExample: () => void;
  onExampleBak: () => void;
  onExampleTiles: () => void;
}) {
  const { t } = useTranslation();
  return (
    // `m-auto` on the column, not centring on the box: on a low screen it scrolls from the top
    <div className="absolute inset-0 flex overflow-y-auto bg-background p-4">
      <div className="m-auto flex w-full max-w-md flex-col gap-3">
        <div className="flex flex-col items-center gap-4 border bg-card p-8 text-center shadow-sm">
          <FolderOpen className="size-10 text-muted-foreground" />
          <div>
            <p className="text-lg font-semibold">{t('welcome.title')}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              <Trans i18nKey="welcome.text" components={{ code: <code /> }} />
            </p>
          </div>
          <Button onClick={onOpen} disabled={loading}>
            {t('welcome.open')}
          </Button>
        </div>
        <Frame
          title={t('welcome.examples')}
          className="shadow-sm"
          bodyClassName="flex flex-wrap justify-center gap-2 p-3"
        >
          <Button variant="outline" onClick={onExample} disabled={loading}>
            {t('welcome.example')}
          </Button>
          <Button variant="outline" onClick={onExampleBak} disabled={loading}>
            {t('welcome.exampleBak')}
          </Button>
          <Button variant="outline" onClick={onExampleTiles} disabled={loading}>
            {t('welcome.exampleTiles')}
          </Button>
        </Frame>
      </div>
    </div>
  );
}
