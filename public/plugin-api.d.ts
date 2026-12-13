// mcgl-schematic: the API of third-party plugins, version 1. How to write and publish one: PLUGINS.md in the
// repository (github.com/exi66/mcgl-schematic). Copy this file into the plugin's project; it needs the types of
// react, i18next, react-i18next and three.
//
// The app's `tsc` checks the object it gives against these declarations (src/plugins/sdk/bridge.tsx): a change that
// breaks them needs a new API version.

import type * as React from 'react';
import type * as ReactJsxRuntime from 'react/jsx-runtime';
import type * as ReactI18next from 'react-i18next';
import type { i18n } from 'i18next';
import type * as THREE from 'three';

declare global {
  interface Window {
    /** Set by the app before it imports a plugin. */
    mcglSchematic: McglSchematicApp;
  }
}

type Component<P> = React.ComponentType<P>;

/** An open schematic. Index of a block: (y * length + z) * width + x. Read only: the app does not see changes. */
export interface Schematic {
  width: number; // X
  height: number; // Y
  length: number; // Z
  blocks: Uint8Array;
  data: Uint8Array;
  tileEntities: TileEntity[];
  warnings: string[];
}

export interface TileEntity {
  [key: string]: unknown;
}

export interface Box {
  min: [number, number, number];
  max: [number, number, number];
}

export interface BlockRef {
  x: number;
  y: number;
  z: number;
  id: number;
  meta: number;
}

export interface PluginHost {
  readonly schematic: Schematic;
  /** Block at a cell; id 0 — air or outside the schematic. */
  block(x: number, y: number, z: number): { id: number; meta: number };
  /** Shows, replaces or clears (null) the plugin's 3D layer; the same object again redraws it. */
  setOverlay(object: THREE.Object3D | null): void;
  /** A model of a game entity (media/graph/mob/<name>); a fresh object every call. */
  model(name: string): Promise<THREE.Object3D>;
  /** The schematic as a .schematic file (gzipped NBT), edits included. */
  schematicBytes(): Promise<Uint8Array | null>;
  /** The selected region as a .schematic file; null when nothing is selected. */
  selectionBytes(): Promise<Uint8Array | null>;
}

export interface PluginWindowHost {
  readonly schematic: Schematic | null;
  block(x: number, y: number, z: number): { id: number; meta: number };
  setOverlay(object: THREE.Object3D | null): void;
  schematicBytes(): Promise<Uint8Array | null>;
  selectionBytes(): Promise<Uint8Array | null>;
  /** Opens a schematic the plugin made (replacing the open one, after asking about unsaved work). */
  openSchematic(schematic: Schematic, name: string): void;
}

export interface PluginSlots {
  blockInfo?: Component<{ host: PluginHost; block: BlockRef }>;
  measure?: Component<{ host: PluginHost; box: Box }>;
  slice?: Component<{ host: PluginHost; slice: { axis: 'x' | 'y' | 'z'; value: number; isolate: boolean } }>;
  blockList?: Component<{ host: PluginHost; blocks: readonly { id: number; meta: number; count: number }[] }>;
}

export interface BlockAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

export interface Plugin {
  /** Stable id: a-z, 0-9 and "-". It names the plugin's messages and saved settings. */
  id: string;
  name: string;
  blockActions?(block: BlockRef, host: PluginHost): BlockAction[];
  Panel?: Component<{ host: PluginHost; block: BlockRef; action: string; onClose: () => void }>;
  slots?: PluginSlots;
  icon?: React.ReactNode;
  Window?: Component<{ host: PluginWindowHost; onClose: () => void }>;
  windowOptions?: { width?: number; x?: number; y?: number };
}

/** What a plugin's module exports by default. */
export interface PluginModule {
  apiVersion: 1;
  plugin: Plugin;
  /**
   * CSS added to the page while the plugin is connected. The app's slots, window and panel of the plugin are inside
   * an element with `data-plugin="<id>"`: scope the rules to it, so that they cannot restyle the app.
   */
  styles?: string;
}

// ---- UI: the app's components (shadcn, Base UI) ----

type ButtonProps = React.ComponentProps<'button'> & {
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link';
  size?: 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';
};
type DivProps = { className?: string; children?: React.ReactNode };

export interface Ui {
  Alert: Component<DivProps & { variant?: 'default' | 'destructive' }>;
  AlertDescription: Component<DivProps>;
  Badge: Component<DivProps & { variant?: 'default' | 'secondary' | 'destructive' | 'outline' }>;
  Button: Component<ButtonProps>;
  Checkbox: Component<{
    id?: string;
    checked?: boolean;
    disabled?: boolean;
    onCheckedChange?: (checked: boolean) => void;
    className?: string;
  }>;
  Input: Component<React.ComponentProps<'input'>>;
  Label: Component<React.ComponentProps<'label'>>;
  Slider: Component<{
    min?: number;
    max?: number;
    step?: number;
    value?: number[];
    disabled?: boolean;
    onValueChange?: (value: number | readonly number[]) => void;
    className?: string;
    'aria-label'?: string;
  }>;
  Switch: Component<{
    id?: string;
    checked?: boolean;
    disabled?: boolean;
    onCheckedChange?: (checked: boolean) => void;
    className?: string;
  }>;
  /** A tooltip around one element. */
  Tip: Component<{ content: React.ReactNode; children: React.ReactElement; side?: 'top' | 'bottom' | 'left' | 'right' }>;
  /** Joins class names, a later Tailwind class winning over an earlier one. */
  cn(...classes: (string | false | null | undefined)[]): string;
}

// ---- SDK: the same building blocks the built-in plugins use ----

export interface Session<T extends object> {
  get(): T;
  set(patch: Partial<T>): void;
  use(): T;
}

export interface Marker {
  x: number;
  y: number;
  z: number;
  label?: string;
  color?: string;
}

export interface PathOverlay {
  readonly object: THREE.Group;
  readonly duration: number;
  setTime(t: number): void;
  dispose(): void;
}

export interface SchematicBuilder {
  readonly blocks: Uint8Array;
  readonly data: Uint8Array;
  conflicts: number;
  has(x: number, y: number, z: number): boolean;
  put(x: number, y: number, z: number, id: number, meta?: number, rank?: number): boolean;
  counts(): Map<string, number>;
  build(): Schematic;
}

/** A validator of saved values: zod 4 and other Standard Schema libraries fit. */
export interface SavedSchema<T> {
  readonly '~standard': {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) =>
      | { readonly value: T; readonly issues?: undefined }
      | { readonly issues: ReadonlyArray<{ readonly message: string }> }
      | Promise<
          | { readonly value: T; readonly issues?: undefined }
          | { readonly issues: ReadonlyArray<{ readonly message: string }> }
        >;
    readonly types?: { readonly input: unknown; readonly output: T };
  };
}

export interface Sdk {
  /** Adds the plugin's strings under its id: `t('<id>.key')`. */
  registerPluginMessages(id: string, byLanguage: Record<string, object>): void;
  createSession<T extends object>(initial: T): Session<T>;
  /** Saved settings (localStorage of the app); `key` — the plugin id or a name that starts with it. */
  readStored<T>(key: string, schema?: SavedSchema<T>): T | undefined;
  writeStored<T>(key: string, value: T): void;
  blockIndex(s: { width: number; length: number }, x: number, y: number, z: number): number;
  blockName(id: number, meta?: number): string;
  PathOverlay: new (
    points: readonly { x: number; y: number; z: number; t: number }[],
    options?: { color?: string; headColor?: string; head?: THREE.Object3D; markers?: readonly Marker[] },
  ) => PathOverlay;
  SchematicBuilder: new (width: number, height: number, length: number) => SchematicBuilder;
  Field: Component<{ label: string; children: React.ReactNode }>;
  NumberField: Component<{
    value: number;
    min: number;
    max: number;
    onChange: (v: number) => void;
    label: string;
    placeholder?: string;
    className?: string;
  }>;
  Segmented: Component<{
    value: string;
    options: { value: string; label: string }[];
    onChange: (v: string) => void;
    label: string;
  }>;
  TimeSlider: Component<{ value: number; duration: number; onChange: (t: number) => void; speed?: number }>;
  BlockCounts: Component<{ counts: ReadonlyMap<string, number> }>;
  BlockIcon: Component<{ id: number; meta: number; size?: number; className?: string }>;
  pickSchematicFile(): Promise<File | null>;
  pickImageFile(): Promise<File | null>;
}

export interface McglSchematicApp {
  apiVersion: 1;
  /** The app's own instances: a plugin must use them and not bundle its own. */
  modules: {
    react: typeof React;
    'react/jsx-runtime': typeof ReactJsxRuntime;
    'react-i18next': typeof ReactI18next;
    i18next: i18n;
    three: typeof THREE;
  };
  ui: Ui;
  sdk: Sdk;
}
