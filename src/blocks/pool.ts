// Block pool: id/meta → name, render kind and textures. The single source of truth for blocks.
// Names shown to the user come from the game's item info (iteminfo.ts) when it has them.
// Texture numbers are slots of public/assets/terrain.png (see src/render/atlas.ts), taken from the game client.
//
// The blocks are defined in defs/ (one file per group of the client's code; the order of the files is the order of the
// table), the types are in types.ts, the helpers they use in define.ts. This file is the public face of the pool.

import { hasOwnItem, itemInfo } from './iteminfo';
import { BLOCKS } from './define';
import type { BlockDef, Group } from './types';
import './defs/base';
import './defs/bak';
import './defs/synth';
import './defs/machines';
import './defs/factory';
import './defs/mechanisms';
import './defs/shapes';
import './defs/machinery';
import './defs/fluids';
import './defs/cubes';
import './defs/stairs';
import './defs/plants';
import './defs/panes';
import './defs/decor';
import './defs/models';
import './defs/misc';

export { BLOCKS } from './define';
export type { Side, RenderKind, Pass, Group, BlockDef, BoxPart, ModelPlace, FluidKind } from './types';

export const GROUP_NAMES: Record<Group, string> = {
  base: 'Основа и свет',
  bak: 'БАК',
  producer: 'Синтезатор и структуры',
  machines: 'Машины',
  factory: 'Завод',
  fluids: 'Жидкости',
};

export function blockDef(id: number): BlockDef | undefined {
  return BLOCKS.get(id);
}

/** Name as in the game (item info), or the pool name. */
export function blockName(id: number, meta: number): string {
  const d = BLOCKS.get(id);
  const own = d?.metaName?.(meta);
  if (own) return own;
  const info = itemInfo(id, meta);
  if (info) return info[0];
  return d ? d.name : `Блок ${id}`;
}

/** Game description from item info. */
export function blockDescription(id: number, meta: number): string | undefined {
  return itemInfo(id, meta)?.[1] || undefined;
}

/** Torch-like blocks that a redstone wire connects to (in addition to wires and repeaters). */
export const REDSTONE_PROVIDERS = new Set([55, 69, 75, 76, 129, 177, 230]);
/** Blocks that an electric wire connects to. */
export const ELECTRIC_CONNECT = new Set([170, 171]);
/** Blocks a tube connects to. */
export const TUBE_CONNECT = new Set([172, 171, 173]);

/**
 * Block variant as the game lists items: "id:meta" when that meta is an item of its own (42:6 titanium,
 * 159:2 crusher), otherwise "id:0" (fluid levels, rotations, signal strength stay one entry).
 */
export function variantMeta(id: number, meta: number): number {
  return hasOwnItem(id, meta) ? meta : 0;
}

export function variantKey(id: number, meta: number): string {
  return `${id}:${variantMeta(id, meta)}`;
}

/** Game name of a variant for lists (item name; for unknown items — the pool name). */
export function variantName(id: number, meta: number): string {
  const vm = variantMeta(id, meta);
  return itemInfo(id, vm)?.[0] ?? blockName(id, vm);
}

/** All model names used by the pool (loaded by the viewer). */
export const MODEL_NAMES: readonly string[] = [
  ...new Set(
    [...BLOCKS.values()].flatMap((d) =>
      d.model
        ? [...(d.models ?? []), ...Array.from({ length: 32 }, (_, m) => d.model!(m)).filter((x): x is string => !!x)]
        : [],
    ),
  ),
];
