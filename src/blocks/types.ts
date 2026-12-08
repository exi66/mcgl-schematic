// Types of the block pool.
import { type Bounds, type UvRot } from './shape';
import type { Rgb } from './biome';
import type { Voxels } from '../schematic/voxels';

/** Sides as in the game: 0 bottom (−Y), 1 top (+Y), 2 −Z, 3 +Z, 4 −X, 5 +X. */
export type Side = 0 | 1 | 2 | 3 | 4 | 5;

export type RenderKind =
  | 'cube' // full block, textures per side/meta
  | 'fluid'
  | 'redstoneWire' // 55
  | 'electricWire' // 170
  | 'torch' // 75/76
  | 'lever' // 69
  | 'repeater' // 93/94
  | 'piston' // 29/33
  | 'superconductor' // 158: core + connectors to neighbours
  | 'lamp' // 138: light strip on the face given by meta
  | 'tube' // 172
  | 'fieldCube' // 229: translucent cube, no faces between neighbours
  | 'model' // XML model from public/assets/media/graph/block
  | 'cauldron' // 211: vanilla cauldron (meta 1 — witch cauldron model)
  | 'transport' // 212 pipe, 209 node: frame + glass by connections (src/render/mesh/transport.ts)
  | 'wedge' // 233: a diagonal half-block (src/render/mesh/wedge.ts)
  | 'pane' // 102: a thin pane joined to its neighbours
  | 'cocoa' // 197
  | 'ladder' // 116 (src/render/mesh/special.ts)
  | 'vine' // 106
  | 'crops' // 59
  | 'lily' // 204
  | 'stem' // 104
  | 'cactus' // 81
  | 'sphere' // 149: sphere, cylinder, pyramid, cone (src/render/mesh/special.ts)
  | 'fire' // 51
  | 'boxes' // several boxes by the metadata and the neighbours: `boxes`
  | 'cross' // 38, 140: a plant of two crossed planes (src/render/mesh/plants.ts)
  | 'stairs' // 53: up to three boxes by the neighbouring stairs (src/render/mesh/stairs.ts)
  | 'bounded' // a box that depends on the meta (plates, button, trapdoors, panels): `bounds`
  | 'rail' // 27, 28, 66 (src/render/mesh/mechanisms.ts)
  | 'tripwireHook' // 198
  | 'tripwire' // 199
  | 'barrier' // 135: portal-like plate, 4 px thick, along the row of barriers
  | 'none'; // drawn by another block (piston head 34 is drawn by the piston base)

export type Pass = 'solid' | 'cutout' | 'translucent';

export type Group = 'base' | 'bak' | 'producer' | 'machines' | 'factory' | 'fluids';

export interface BlockDef {
  id: number;
  key: string; // the block's name in the game
  name: string; // Russian name
  group: Group;
  render: RenderKind;
  /** Texture slot for a side and metadata. */
  tex: (side: Side, meta: number) => number;
  /** Fully opaque full cube: hides neighbour faces (isOpaqueCube in the game). */
  opaque: boolean;
  pass: Pass;
  /** Fluid family for fluids. */
  fluid?: FluidKind;
  /** Meta-specific name override. */
  metaName?: (meta: number) => string | undefined;
  /** Model name per meta (render === 'model'); undefined → draw as cube. */
  model?: (meta: number) => string | undefined;
  /** The boxes of a `boxes` block by metadata and neighbours (a box may carry its own textures). */
  boxes?: (v: Voxels, x: number, y: number, z: number, meta: number) => BoxPart[];
  /** Biome colour of a side (grass, leaves): the face texture is multiplied by it. */
  tint?: (side: number, meta: number) => Rgb | undefined;
  /** A second, tinted texture over a side (the green fringe of a grass block). */
  overlay?: (side: number, meta: number) => { tex: number; tint: Rgb } | undefined;
  /** UV rotation per side by metadata (logs, quartz pillars: the texture turns with the block). */
  uvRot?: (meta: number) => UvRot;
  /** Box of a `bounded` block by metadata. */
  bounds?: (meta: number) => Bounds;
  /** Every model the block can show (for loading), when `model` alone does not list them. */
  models?: readonly string[];
  /**
   * Model picked by the neighbours (double chests) or the tile entity: the model and a shift in blocks (several —
   * a table under its cloth), or null when there is none to draw here (`boxes` are drawn then). Replaces `model` when
   * present.
   */
  place?: (v: Voxels, x: number, y: number, z: number, meta: number) => ModelPlace | ModelPlace[] | null;
  /** Rotate the model by metadata like the client (2 → 180°, 4 → −90°, 5 → 90°). */
  rotateModel?: boolean;
  /** First slot of the edge texture of a `pane` (plus the meta). */
  edge?: number;
  /** The block a `stem` bends towards when grown (the pumpkin when absent). */
  fruit?: number;
  /**
   * Whether the block's model fills the cell above too, with no block of its own there: pointing, walking and the
   * outline take that cell as part of this block.
   */
  tall?: (meta: number) => boolean;
  /** How the meta says which way the block faces: the editor turns and mirrors it by this (editor/meta.ts). */
  facing?: Facing;
  /** The same for a block that keeps its direction in the tile entity. */
  recordFacing?: (meta: number) => RecordFacing | undefined;
  /** Two of these standing together are one thing (a double chest, a cupboard): turned by one, they turn together. */
  joins?: 'sideways' | 'upright';
  /** Colour for the legend / unknown fallback. */
  color: string;
}

/**
 * The ways a meta names a direction. `sides` — the side numbers 2…5; `sidesSouth` — the same, any other value drawn as
 * south; `sixSides` — all six sides; `wall` — the wall a torch is on, `lever` and `button` with their floor and ceiling;
 * `fromSouth` / `fromNorth` — quarter turns clockwise from there.
 */
export type Facing =
  | 'sides'
  | 'sidesSouth'
  | 'sixSides'
  | 'fromSouth'
  | 'fromNorth'
  | 'torch'
  | 'lever'
  | 'button'
  | 'stairs'
  | 'trapdoor'
  | 'door'
  | 'codeLock'
  | 'lamp'
  | 'log'
  | 'beam'
  | 'quartz'
  | 'sign'
  | 'vine'
  | 'mushroom'
  | 'rail'
  | 'stateRail'
  | 'wedge';

export interface RecordFacing {
  /** The `id` of the record. */
  kind: string;
  /** The side number drawn without a record. */
  side?: number;
  /** The record has a `yaw` in degrees instead of a `facing` (heads). */
  yaw?: boolean;
  /** It also faces up and down. */
  upDown?: boolean;
  /** Without a record the side follows from the neighbours (transport nodes). */
  fromNeighbours?: boolean;
}

/** One box of a `boxes` block; `tex` replaces the block's textures for this box. */
export type BoxPart = Bounds & { tex?: (side: number) => number; all?: boolean; rot?: UvRot };

export interface ModelPlace {
  model: string;
  /** Metadata that picks the rotation, when it is not the block's own meta (doors). */
  rotation?: number;
  /** Shift of the model from the block centre, in blocks (a double chest sits between its two blocks). */
  dx?: number;
  dz?: number;
}

export type FluidKind = 'water' | 'lava' | 'plasma' | 'oil';
