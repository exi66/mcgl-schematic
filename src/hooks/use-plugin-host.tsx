import i18next from 'i18next';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode, ComponentProps, ComponentType } from 'react';
import { PluginBoundary } from '../components/PluginBoundary';
import type { CardAction, ViewportHandle } from '../components/Viewport';
import type { EditorController } from '../editor/controller';
import {
  getPlugins,
  usePlugins,
  type BlockRef,
  type MeasureBox,
  type Plugin,
  type PluginHost,
  type PluginSlots,
  type PluginWindowHost,
} from '../plugins';
import { loadPlugin, removePlugin, useExternalPlugins, type ExternalPlugin } from '../plugins/external';
import { blankLike, blockIndex, type Schematic } from '../schematic/schematic';
import { cropSchematic } from '../schematic/crop';
import { schematicBytes } from '../schematic/write';
import type { Source } from '../app/source';

/** The file bytes a plugin may ask for: the whole schematic, and the selected region of it. */
function bytesOf(schematic: Schematic | null, editor: EditorController) {
  return {
    schematicBytes: async () => (schematic ? schematicBytes(schematic) : null),
    selectionBytes: async () => {
      const part = schematic && editor.selection ? cropSchematic(schematic, editor.selection) : null;
      return part ? schematicBytes(part) : null;
    },
  };
}

/** What the app gives the plugin system: the open schematic and what can be done with it. */
export interface PluginHostDeps {
  schematic: Schematic | null;
  editor: EditorController;
  viewport: ViewportHandle | null;
  /** Shows a schematic that `job` makes. */
  open(job: () => Promise<Schematic>, source: Source): Promise<void>;
  /** Runs the action now, or after the user has decided what to do with an unsaved schematic. */
  guard(action: () => void): void;
  onError(message: string): void;
}

/** The plugins as the app uses them: hosts, the window that is open, the block panel, the slots. */
export function usePluginHost({ schematic, editor, viewport, open, guard, onError }: PluginHostDeps) {
  /** The plugin panel opened by a block action (src/plugins). */
  const [pluginRun, setPluginRun] = useState<{ plugin: Plugin; block: BlockRef; action: string } | null>(null);
  /** The plugin whose window is open (id). */
  const plugins = usePlugins();
  const external = useExternalPlugins();
  // What third-party plugins add to the windows of a schematic has to be there with it.
  useEffect(() => {
    if (!schematic) return;
    for (const p of external.plugins) if (p.status === 'idle') void loadPlugin(p.url).catch(() => {});
  }, [schematic, external.plugins]);
  const [pluginWindow, setPluginWindow] = useState<string | null>(null);
  /** A plugin's 3D layer goes to the viewport (a call, not a read of the ref while rendering). */
  const setPluginOverlay = useCallback(
    (key: string, object: Parameters<ViewportHandle['setOverlay']>[1]) => viewport?.setOverlay(key, object),
    [viewport],
  );

  /** The open schematic, for hosts that outlive it (a plugin may keep one for an animation). */
  const openSchematicRef = useRef(schematic);
  useEffect(() => {
    openSchematicRef.current = schematic;
  }, [schematic]);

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
        setOverlay: (object) => {
          // a removed plugin may still be running (an animation): it draws nothing more
          if (openSchematicRef.current === schematic && getPlugins().includes(plugin))
            setPluginOverlay(plugin.id, object);
        },
        // three.js comes with the viewport: not part of the first load
        model: async (name) => (await import('../render/entity-model')).loadEntityModel(name),
        ...bytesOf(schematic, editor),
      },
    [schematic, setPluginOverlay, editor],
  );

  /** A plugin's window works with or without a schematic, and can open one. */
  const makeWindowHost = useCallback(
    (plugin: Plugin): PluginWindowHost => ({
      schematic,
      block: (x, y, z) => makeHost(plugin)?.block(x, y, z) ?? { id: 0, meta: 0 },
      setOverlay: (object) => {
        if (getPlugins().includes(plugin)) setPluginOverlay(plugin.id, object);
      },
      ...bytesOf(schematic, editor),
      // What a plugin makes is made like anything else: an empty schematic, then its blocks put on it as one edit of the
      // editor's history. So it is unsaved for the same reason (an edit), and Ctrl+Z takes the plugin's blocks away.
      openSchematic: (s, name) =>
        guard(() => {
          const blank = blankLike(s);
          editor.attach(blank);
          editor.putBlocks(s);
          void open(async () => blank, { name, unsaved: editor.history.canUndo });
          // On a phone the window covers the screen: it gives way to the schematic the plugin has made.
          if (window.matchMedia('(max-width: 639px)').matches) {
            setPluginWindow(null);
            setPluginOverlay(plugin.id, null);
          }
        }),
    }),
    [schematic, makeHost, open, guard, setPluginOverlay, editor],
  );

  const blockActions = useCallback(
    (block: BlockRef): CardAction[] =>
      plugins.flatMap((plugin) => {
        const host = makeHost(plugin);
        if (!host || !plugin.blockActions) return [];
        try {
          return plugin.blockActions(block, host).map((a) => ({
            key: `${plugin.id}:${a.id}`,
            label: a.label,
            icon: a.icon,
            run: () => setPluginRun({ plugin, block, action: a.id }),
          }));
        } catch (e) {
          console.error(`Plugin ${plugin.id}`, e);
          return [];
        }
      }),
    [plugins, makeHost],
  );

  /** What the plugins put into a window's slot, one node per plugin that has the slot. */
  const slotNodes = useCallback(
    <K extends keyof PluginSlots>(
      slot: K,
      props: Omit<ComponentProps<NonNullable<PluginSlots[K]>>, 'host'>,
    ): ReactNode[] =>
      plugins.flatMap((plugin) => {
        const Slot = plugin.slots?.[slot] as ComponentType<Record<string, unknown>> | undefined;
        const host = makeHost(plugin);
        return Slot && host
          ? [
              <PluginBoundary key={`${plugin.id}:${slot}`} id={plugin.id} name={plugin.name}>
                <Slot host={host} {...props} />
              </PluginBoundary>,
            ]
          : [];
      }),
    [plugins, makeHost],
  );
  const infoSlots = useCallback((block: BlockRef) => slotNodes('blockInfo', { block }), [slotNodes]);
  const measureSlots = useCallback((box: MeasureBox) => slotNodes('measure', { box }), [slotNodes]);

  const windowPlugin = plugins.find((p) => p.id === pluginWindow && p.Window);
  /** The plugins that came with the app and have a window; the third-party ones are listed by what is connected. */
  const builtinButtons = plugins
    .filter((p) => p.Window && !external.plugins.some((e) => e.plugin === p))
    .map((p) => ({ id: p.id, name: p.name, icon: p.icon }));
  const togglePluginWindow = useCallback(
    (id: string) => {
      if (pluginWindow) setPluginOverlay(pluginWindow, null);
      setPluginWindow(pluginWindow === id ? null : id);
    },
    [pluginWindow, setPluginOverlay],
  );

  /** A third-party plugin of the menu: its window opens as soon as the module is there. */
  const openExternal = useCallback(
    (entry: ExternalPlugin) => {
      if (entry.id) togglePluginWindow(entry.id);
      loadPlugin(entry.url).catch(() => onError(i18next.t('plugins.loadFailed', { name: entry.name })));
    },
    [togglePluginWindow, onError],
  );

  const removeExternal = useCallback(
    (entry: ExternalPlugin) => {
      setPluginOverlay(entry.id, null);
      if (pluginWindow === entry.id) setPluginWindow(null);
      if (pluginRun && pluginRun.plugin === entry.plugin) setPluginRun(null);
      removePlugin(entry.url);
    },
    [setPluginOverlay, pluginWindow, pluginRun],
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

  return {
    plugins,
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
  };
}
