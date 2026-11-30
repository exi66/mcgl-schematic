import type { Plugin } from './api';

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
  SliceInfo,
  SliceSlotProps,
} from './api';

/** Registered plugins. Add a plugin here (see api.ts for the contract and the planned BAK particle plugin). */
export const PLUGINS: readonly Plugin[] = [];
