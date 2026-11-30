// Plugin contract. A plugin adds tools on top of the schematic: actions for a selected block, a panel opened by
// an action, its own 3D layer in the scene, and its own content in the app's windows (see `slots`). Plugins are registered in ./index.ts.
//
// Planned first plugin: BAK particle — "Запустить частицу" on a terminal (160): checks the assembly, finds the
// particle source, flies the particle
// and draws its path, laps, uranium cost, speed and reaction or the reason it died.

import type { ComponentType, ReactNode } from 'react';
import type { Object3D } from 'three';
import type { Schematic } from '../schematic/schematic';

/** A block of the schematic: position (schematic coordinates), id and metadata. */
export interface BlockRef {
  x: number;
  y: number;
  z: number;
  id: number;
  meta: number;
}

/** What the app gives a plugin. */
export interface PluginHost {
  readonly schematic: Schematic;
  /** Block at a cell; id 0 — air or outside the schematic. */
  block(x: number, y: number, z: number): { id: number; meta: number };
  /** Shows, replaces or clears (null) this plugin's 3D layer in the scene. */
  setOverlay(object: Object3D | null): void;
}

/** An action offered in the card of the selected block. */
export interface BlockAction {
  id: string;
  label: string;
  icon?: ReactNode;
}

export interface PluginPanelProps {
  host: PluginHost;
  /** The block the action was started on. */
  block: BlockRef;
  /** The action id. */
  action: string;
  /** Closes the panel; the app clears the plugin's 3D layer. */
  onClose: () => void;
}

/** The measured box (inclusive cell bounds, schematic coordinates). */
export interface MeasureBox {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

/** The slice as the app shows it. `value` is the 0-based cut position along `axis`. */
export interface SliceInfo {
  axis: 'x' | 'y' | 'z';
  value: number;
  isolate: boolean;
}

/** A row of the block list: one block variant of the schematic. */
export interface ListEntry {
  id: number;
  meta: number;
  count: number;
}

/** Every slot component gets the host; the rest depends on the window. */
export interface BlockInfoSlotProps {
  host: PluginHost;
  /** The selected block. */
  block: BlockRef;
}
export interface MeasureSlotProps {
  host: PluginHost;
  box: MeasureBox;
}
export interface SliceSlotProps {
  host: PluginHost;
  slice: SliceInfo;
}
export interface BlockListSlotProps {
  host: PluginHost;
  blocks: readonly ListEntry[];
}

/**
 * Content a plugin adds to the app's windows. A slot component is rendered inside the window, after its own
 * content; return null to show nothing (e.g. for a block the plugin does not care about). Several plugins fill
 * the same slot in registration order. Windows are small: keep the content compact. The slice panel is narrow
 * (about 80 px).
 */
export interface PluginSlots {
  /** Block card (top right, after a click on a block): below the description and the actions. */
  blockInfo?: ComponentType<BlockInfoSlotProps>;
  /** Measurement card: below the size and the block count. */
  measure?: ComponentType<MeasureSlotProps>;
  /** Slice panel: below its buttons. */
  slice?: ComponentType<SliceSlotProps>;
  /** Block list (left): between the header and the list. */
  blockList?: ComponentType<BlockListSlotProps>;
}

export interface Plugin {
  /** Stable id, e.g. "bak-particle". */
  id: string;
  name: string;
  /** Actions for the selected block (empty — none). */
  blockActions?(block: BlockRef, host: PluginHost): BlockAction[];
  /** Panel shown after an action is picked. */
  Panel?: ComponentType<PluginPanelProps>;
  /** Content for the app's windows. */
  slots?: PluginSlots;
}
