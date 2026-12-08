// Geometry of the extras (collect.ts) once the item, mob and font tables are loaded. Pure: no three.js.

import { FULL } from '../../blocks/shape';
import { BLOCKS, type Side } from '../../blocks/pool';
import { GeoBuilder, type GeoArrays } from '../mesh/geometry';
import type { ModelInstance } from '../mesh/mesher';
import { boxQuads, slotUv, type Corner, type Extra } from './collect';
import type { Font } from './font';
import { Matrix } from './matrix';
import { isVoxelItem, VOXEL_SIDE, type VoxelModel } from './voxels';

/** `0` — drawn as a small block; else layers [icon, colour, sheet] (sheet — a file under assets/ or the terrain). */
export type ItemTable = Record<string, 0 | [number, number, string][]>;

export interface MobEntry {
  /** Texture file under assets/ and quads of 4 × [x, y, z, u, v]: a mob standing at the origin, facing south. */
  texture?: string;
  quads?: number[][];
  /** Texture files of the statue materials that have their own, by material number. */
  statue?: Record<string, string>;
  /** Or an XML model ("mob:<folder>"). */
  model?: string;
}

export interface ExtraData {
  items: ItemTable;
  mobs: Record<string, MobEntry>;
  font: Font;
  voxels: (id: number, damage: number) => VoxelModel | undefined;
}

export interface BuiltExtras {
  /** Geometry per texture: 'terrain' or a file under assets/. */
  layers: Map<string, GeoArrays>;
  /** Mobs that are XML models. */
  models: ModelInstance[];
}

const MATERIALS: Record<string, number> = { stone: 0, gold: 1, diamond: 2, natural: 3 };
const FONT_TEXTURE = 'fonts/default.png';
/** The colours of the "§x" codes. */
const CODES = [
  0x000000, 0x0000aa, 0x00aa00, 0x00aaaa, 0xaa0000, 0xaa00aa, 0xffaa00, 0xaaaaaa, 0x555555, 0x5555ff, 0x55ff55,
  0x55ffff, 0xff5555, 0xff55ff, 0xffff55, 0xffffff,
];

/**
 * How far the UVs of a texture's quads are pulled in, a quarter of its texel, as the terrain's are: at the very edge of
 * a face the sampling would take the neighbouring part of the picture, seen as light lines.
 */
function uvInset(texture: string): number {
  if (texture === 'terrain') return 0.25 / 512;
  // Skins and mob textures are 64 wide; sheets of items and the font are bigger.
  return texture.startsWith('head:') || texture.includes('mob/') ? 0.25 / 64 : 0.25 / 256;
}

/** Brightness of the six faces of a voxel (0 −Y … 5 +X), as the terrain is shaded. */
const VOXEL_SHADE = [0.5, 1, 0.8, 0.8, 0.6, 0.6];
const NEIGHBOUR = [
  [0, -1, 0],
  [0, 1, 0],
  [0, 0, -1],
  [0, 0, 1],
  [-1, 0, 0],
  [1, 0, 0],
];

export function buildExtras(extras: readonly Extra[], data: ExtraData): BuiltExtras {
  const builders = new Map<string, GeoBuilder>();
  const models: ModelInstance[] = [];
  const add = (texture: string, color: number, corners: Corner[]) => {
    let g = builders.get(texture);
    if (!g) builders.set(texture, (g = new GeoBuilder(uvInset(texture))));
    g.color(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255);
    for (const c of corners) g.vertex(...c);
  };

  /** A block as a unit cube (or its box) around the origin of `at`. */
  const smallBlock = (id: number, damage: number, at: Matrix) => {
    const d = BLOCKS.get(id);
    if (!d) return;
    const b = d.bounds?.(damage) ?? FULL;
    const m = at.translate(-0.5, -0.5, -0.5);
    for (const q of boxQuads(m, [b.x0, b.y0, b.z0], [b.x1, b.y1, b.z1], (s) => slotUv(d.tex(s as Side, damage))))
      add('terrain', 0xffffff, q);
  };

  /** The outer faces of a voxel model's voxels, in its cube of the client: z from −0.5. */
  const voxelModel = (model: VoxelModel, at: Matrix) => {
    const n = VOXEL_SIDE;
    const m = at.translate(0, 0.001, -0.5);
    const filled = (x: number, y: number, z: number) =>
      x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n && model[(z * n + y) * n + x] !== 0;
    for (let z = 0; z < n; z++)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const colour = model[(z * n + y) * n + x];
          if (colour === 0) continue;
          const open = NEIGHBOUR.map(([dx, dy, dz]) => !filled(x + dx, y + dy, z + dz));
          if (!open.includes(true)) continue;
          const faces = boxQuads(m, [x / n, y / n, z / n], [(x + 1) / n, (y + 1) / n, (z + 1) / n], () => [0, 0, 0, 0]);
          faces.forEach((q, side) => {
            if (!open[side]) return;
            const s = VOXEL_SHADE[side];
            const shaded =
              (Math.round(((colour >> 16) & 255) * s) << 16) |
              (Math.round(((colour >> 8) & 255) * s) << 8) |
              Math.round((colour & 255) * s);
            add('color', shaded, q);
          });
        }
  };

  const iconUv = (icon: number, sheet: string): [number, number, number, number] => {
    if (sheet === 'terrain') return slotUv(icon);
    const cols = sheet === 'gui/shields.png' ? 8 : 16;
    const size = cols * 16;
    const x = (icon % cols) * 16;
    const y = Math.floor(icon / cols) * 16;
    return [x / size, y / size, (x + 15.99) / size, (y + 15.99) / size];
  };

  for (const e of extras) {
    if (e.kind === 'quads') {
      for (const q of e.quads) add(e.texture, e.color, q);
    } else if (e.kind === 'plant') {
      const d = BLOCKS.get(e.id);
      if (!d) continue;
      const [u0, v0, u1, v1] = slotUv(d.tex(0, e.damage));
      for (const [ax, az] of [
        [0.45, 0.45],
        [0.45, -0.45],
      ]) {
        add('terrain', 0xffffff, [
          [...e.at.apply(-ax, 0, -az), u0, v1],
          [...e.at.apply(ax, 0, az), u1, v1],
          [...e.at.apply(ax, 1, az), u1, v0],
          [...e.at.apply(-ax, 1, -az), u0, v0],
        ]);
      }
    } else if (e.kind === 'item' && isVoxelItem(e.id)) {
      const model = data.voxels(e.id, e.damage);
      if (model && e.voxels) voxelModel(model, e.voxels);
    } else if (e.kind === 'item') {
      const layers = data.items[`${e.id}:${e.damage}`] ?? data.items[`${e.id}:0`];
      if (layers === undefined) continue;
      if (layers === 0) {
        smallBlock(e.id, e.damage, e.at);
        continue;
      }
      // The client's ItemRenderer: the sprite is mirrored in its unit square, one layer in front of another.
      const held = e.at.translate(0, -0.3, 0).scale(1.5).rotateY(50).rotateZ(335).translate(-0.9375, -0.0625, 0);
      layers.forEach(([icon, color, sheet], i) => {
        const [u0, v0, u1, v1] = iconUv(icon, sheet);
        const z = -0.03125 + i * 0.001;
        add(sheet, color, [
          [...held.apply(0, 0, z), u1, v1],
          [...held.apply(1, 0, z), u0, v1],
          [...held.apply(1, 1, z), u0, v0],
          [...held.apply(0, 1, z), u1, v0],
        ]);
      });
    } else if (e.kind === 'text') {
      const { chars, widths } = data.font;
      let color = 0;
      const glyphs: { glyph: number; color: number }[] = [];
      for (let i = 0; i < e.text.length; i++) {
        if (e.text[i] === '§' && i + 1 < e.text.length) {
          color = CODES[Number.parseInt(e.text[++i], 16)] ?? 0;
          continue;
        }
        const at = chars.indexOf(e.text[i]);
        // The table of characters is in the order of the glyphs of the font picture.
        glyphs.push({ glyph: at < 0 ? chars.indexOf('?') : at, color });
      }
      const advance = (g: number) => (g === 32 ? 4 : widths[g] + 1);
      let x = -Math.floor(glyphs.reduce((w, g) => w + advance(g.glyph), 0) / 2);
      for (const { glyph, color: tint } of glyphs) {
        const w = widths[glyph];
        if (glyph !== 32 && w > 0) {
          const u = (glyph % 16) * 8;
          const v = Math.floor(glyph / 16) * 8;
          add(FONT_TEXTURE, tint, [
            [...e.at.apply(x, e.y, 0), u / 128, v / 128],
            [...e.at.apply(x, e.y + 7.99, 0), u / 128, (v + 7.99) / 128],
            [...e.at.apply(x + w, e.y + 7.99, 0), (u + w) / 128, (v + 7.99) / 128],
            [...e.at.apply(x + w, e.y, 0), (u + w) / 128, v / 128],
          ]);
        }
        x += advance(glyph);
      }
    } else {
      const mob = data.mobs[e.name];
      if (!mob) continue;
      if (mob.model) {
        const origin = e.at.apply(0, 0, 0);
        const unit = e.at.apply(1, 0, 0);
        const scale = Math.hypot(unit[0] - origin[0], unit[1] - origin[1], unit[2] - origin[2]);
        models.push({
          model: mob.model,
          x: origin[0] - 0.5,
          y: origin[1],
          z: origin[2] - 0.5,
          rotation: 0,
          angle: e.turn,
          scale,
        });
        continue;
      }
      const n = MATERIALS[e.material ?? ''];
      const texture = (n !== undefined && mob.statue?.[n]) || mob.texture;
      if (!texture) continue;
      for (const q of mob.quads ?? []) {
        const corners: Corner[] = [];
        for (let i = 0; i < 20; i += 5) corners.push([...e.at.apply(q[i], q[i + 1], q[i + 2]), q[i + 3], q[i + 4]]);
        add(texture, 0xffffff, corners);
      }
    }
  }
  return { layers: new Map([...builders].map(([k, g]) => [k, g.build()])), models };
}
