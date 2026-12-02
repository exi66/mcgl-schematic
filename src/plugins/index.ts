import { bak } from './bak';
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

// Built-in plugins. Others can be added at any time with registerPlugin() (see api.ts for the contract).
registerPlugin(mapart);
registerPlugin(lhc);
registerPlugin(bak);
