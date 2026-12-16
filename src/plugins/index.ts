// The plugins of the app. Every folder here with an index.tsx is one (README.md): nothing outside it names it.

import type { Plugin } from './api';
import { registerPlugin } from './registry';
import { registerPluginMessages } from './sdk/messages';

export type {
  BlockAction,
  BlockInfoSlotProps,
  BlockListSlotProps,
  BlockRef,
  ListEntry,
  MeasureBox,
  MeasureSlotProps,
  Plugin,
  PluginHost,
  PluginPanelProps,
  PluginSlots,
  PluginWindowHost,
  PluginWindowOptions,
  PluginWindowProps,
  SliceInfo,
  SliceSlotProps,
} from './api';

export { getPlugins, registerPlugin, usePlugins } from './registry';

const plugins = import.meta.glob<Plugin>('./*/index.tsx', { eager: true, import: 'default' });
const messages = import.meta.glob<object>('./*/messages.*.json', { eager: true, import: 'default' });

// the folder is named after the plugin's id, its strings are added under it
for (const [path, strings] of Object.entries(messages)) {
  const [, id, language] = /^\.\/([^/]+)\/messages\.(\w+)\.json$/.exec(path)!;
  registerPluginMessages(id, { [language]: strings });
}
// in the order of the folders: the one the menu shows them in
for (const path of Object.keys(plugins).sort()) registerPlugin(plugins[path]);
