import { lhc } from './lhc';
import { mapart } from './mapart';
import { registerPlugin } from './registry';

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

// Built-in plugins (see api.ts for the contract); third-party ones are loaded by URL (external.ts).
registerPlugin(mapart);
registerPlugin(lhc);
