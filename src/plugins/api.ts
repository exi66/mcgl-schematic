// Plugin contract. A plugin adds tools on top of the schematic: actions for a selected block, a panel opened by
// an action, its own 3D layer in the scene, and its own content in the app's windows (see `slots`). Plugins are added with registerPlugin() (./registry.ts, re-exported by ./index.ts); built-in ones are registered in ./index.ts,
// third-party ones are loaded by ./external.ts (their copy of this contract: public/plugin-api.d.ts).
//

import type { ComponentType, ReactNode } from 'react';
import type { Object3D } from 'three';
import type { Box } from '../schematic/box';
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
  /**
   * Shows, replaces or clears (null) this plugin's 3D layer in the scene; the same object again redraws it after a
   * change in place. The app removes the layer when another schematic is shown, and ignores a host of an old one.
   */
  setOverlay(object: Object3D | null): void;
  /**
   * A model of the game's entity (public/assets/media/graph/mob/<name>) to put into a layer: its origin is the bottom centre of
   * a cell. A fresh object every call.
   */
  model(name: string): Promise<Object3D>;
  /**
   * The open schematic as a .schematic file (gzipped NBT), as it is now, edits included; null when none is open. For
   * handing it to a service or saving it.
   */
  schematicBytes(): Promise<Uint8Array | null>;
  /** The selected region (the measuring box) as a .schematic file of its own; null when nothing is selected. */
  selectionBytes(): Promise<Uint8Array | null>;
}

/** An action offered in the card of the selected block. */
export interface BlockAction {
  id: string;
  label: string;
  icon?: ReactNode;
}

/** What the app gives a plugin's window. Unlike `PluginHost` it works without an open schematic. */
export interface PluginWindowHost {
  /** The schematic that is open, if any. */
  readonly schematic: Schematic | null;
  /** Block at a cell of the open schematic; id 0 — air, outside, or no schematic. */
  block(x: number, y: number, z: number): { id: number; meta: number };
  /** Shows, replaces or clears (null) this plugin's 3D layer in the scene (needs an open schematic). */
  setOverlay(object: Object3D | null): void;
  /**
   * The open schematic as a .schematic file (gzipped NBT), as it is now, edits included; null when none is open. For
   * handing it to a service or saving it.
   */
  schematicBytes(): Promise<Uint8Array | null>;
  /** The selected region (the measuring box) as a .schematic file of its own; null when nothing is selected. */
  selectionBytes(): Promise<Uint8Array | null>;
  /**
   * Opens a schematic the plugin made in the viewer (replacing the open one); `name` is what the title shows. The app
   * makes it an empty schematic with the plugin's blocks put on it as an edit: unsaved, and undoable in the editor. On a
   * phone the plugin's window gives way to the schematic (it covers the screen).
   */
  openSchematic(schematic: Schematic, name: string): void;
}

export interface PluginWindowProps {
  host: PluginWindowHost;
  /** Closes the window; the app clears the plugin's 3D layer. */
  onClose: () => void;
}

/** How the plugin's window opens. */
export interface PluginWindowOptions {
  /** Width in px (default 320; never wider than the viewport). */
  width?: number;
  /** Where it opens, px from the top-left corner of the viewport (default 12, 12). */
  x?: number;
  y?: number;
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
export type MeasureBox = Box;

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
  /** Icon of the plugin's button in the toolbar (shown only with `Window`). */
  icon?: ReactNode;
  /** The plugin's own window: a button in the toolbar opens it, it floats over the viewport and can be dragged. */
  Window?: ComponentType<PluginWindowProps>;
  /** Size and place of the window. */
  windowOptions?: PluginWindowOptions;
}
