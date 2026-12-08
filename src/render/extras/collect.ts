// What a block shows beyond its own shape, taken from its tile entity record (TILE-ENTITIES.md): items, text, mobs,
// heads and the small quads of liquids and cushions. Ported from the client's tile entity renderers. Pure: the mesher
// calls it, build.ts turns the result into geometry once the data it needs is loaded.

import { BLOCKS } from '../../blocks/pool';
import type { NbtCompound, NbtValue } from '../../schematic/nbt';
import { teNumber, teSide, teString, teFacing } from '../../schematic/tile-entities';
import { Matrix, type V3 } from './matrix';
import { headTexture, RACES } from './skins';
import { isVoxelItem } from './voxels';

/** A corner: position and texture coordinates in 0..1 (v from the top). */
export type Corner = [number, number, number, number, number];

export type Extra =
  /** Quads with a ready texture: 'terrain' or a file under assets/. */
  | { kind: 'quads'; texture: string; color: number; quads: Corner[][] }
  /**
   * An item at the origin of `at`: a sprite held as the client's ItemRenderer holds it, or a small block. A 3D decor
   * item is a voxel model instead, placed by `voxels` (its cube is x 0..1, y 0..1, z −0.5..0.5).
   */
  | { kind: 'item'; id: number; damage: number; at: Matrix; voxels?: Matrix }
  /** A plant block standing in a pot, its bottom centre at the origin of `at`. */
  | { kind: 'plant'; id: number; damage: number; at: Matrix }
  /** A line of text centred at x = 0, 8 units high, y down. */
  | { kind: 'text'; text: string; y: number; at: Matrix }
  /** A mob standing at the origin of `at`, facing south. `material` — a statue's. */
  | { kind: 'mob'; name: string; material?: string; at: Matrix; turn: number };

const WHITE = 0xffffff;
/** Terrain slots. */
const WOOL = 624;
const DIRT = 2;
const BOARD = 401;
const GAUGE = 356;
/** Fluid blocks whose texture a jar takes: oil and plasma have their own, the rest look like water. */
const LIQUID_BLOCK: Record<string, number> = { oil: 143, plasma: 97 };
const WATER = 205;
const LIQUID_COLOR: Record<string, number> = {
  water: 0x1f55ff,
  lava: 0xfc5700,
  oil: 0x222222,
  plasma: 0xac5757,
  milk: 0xf0f0f0,
  blood: 0xff0000,
};

/** A slot of the terrain atlas as a texture rectangle [u0, v0, u1, v1] (the layout of render/atlas.ts). */
export function slotUv(slot: number, w = 16, h = 16): [number, number, number, number] {
  const x = ((slot % 16) + (slot > 511 ? 16 : 0)) * 16;
  const y = Math.floor((slot % 512) / 16) * 16;
  return [x / 512, y / 512, (x + w - 0.02) / 512, (y + h - 0.02) / 512];
}

/** A quad from four points and a texture rectangle: p0 bottom left, p1 bottom right, p2 top right, p3 top left. */
function quad(at: Matrix, p: [V3, V3, V3, V3], uv: [number, number, number, number]): Corner[] {
  const [u0, v0, u1, v1] = uv;
  const t: [number, number][] = [
    [u0, v1],
    [u1, v1],
    [u1, v0],
    [u0, v0],
  ];
  return p.map((q, i) => [...at.apply(...q), ...t[i]] as Corner);
}

/** The six faces of a box. */
export function boxQuads(
  at: Matrix,
  [x0, y0, z0]: V3,
  [x1, y1, z1]: V3,
  uv: (side: number) => [number, number, number, number],
): Corner[][] {
  const f: [V3, V3, V3, V3][] = [
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
    [
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
    ],
    [
      [x1, y0, z0],
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
    ],
    [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
      [x0, y1, z0],
    ],
    [
      [x1, y0, z1],
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
    ],
  ];
  return f.map((p, side) => quad(at, p, uv(side)));
}

const terrain = (quads: Corner[][], color = WHITE): Extra => ({ kind: 'quads', texture: 'terrain', color, quads });

interface Item {
  id: number;
  damage: number;
}

function asItem(v: NbtValue | undefined): Item | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v) || ArrayBuffer.isView(v)) return undefined;
  const c = v as NbtCompound;
  return typeof c.id === 'number' && c.id > 0
    ? { id: c.id, damage: typeof c.Damage === 'number' ? c.Damage : 0 }
    : undefined;
}

const items = (te: NbtCompound): Item[] =>
  Array.isArray(te.Items) ? te.Items.map(asItem).filter((i): i is Item => !!i) : [];

const itemAt = (it: Item, at: Matrix, voxels?: Matrix): Extra => ({
  kind: 'item',
  id: it.id,
  damage: it.damage,
  at,
  voxels,
});

/** The coffee table and the jar show a 3D decor item as bone meal. */
const flat = (it: Item): Item => (isVoxelItem(it.id) ? { id: 351, damage: 15 } : it);

/** Facing as the angle a model is turned by, degrees counterclockwise seen from above (south 0). */
const FACING_TURN = [0, 0, 180, 0, 270, 90];

/** A box of a client model: its corner and size in pixels (y down), its place on the skin, how much it is inflated. */
interface SkinBox {
  at: V3;
  size: V3;
  uv: [number, number];
  grow?: number;
}

const skinBox = (x: number, y: number, z: number, w: number, h: number, d: number, u: number, v: number): SkinBox => ({
  at: [x, y, z],
  size: [w, h, d],
  uv: [u, v],
});

/** The head of a player: one box, the neck at the origin. */
const SKULL: SkinBox[] = [skinBox(-4, -8, -4, 8, 8, 8, 0, 0)];

/**
 * The robot's skull of the client: a brain, two eyes, the bars of a frame and a shell with holes around them all, half
 * a pixel larger.
 */
const ROBOT_SKULL: SkinBox[] = [
  skinBox(-2, -6, -2, 4, 4, 4, 0, 0),
  skinBox(-2, -6, -4, 1, 1, 2, 34, 29),
  skinBox(1, -6, -4, 1, 1, 2, 34, 29),
  ...[
    [-4, -8, -4],
    [3, -8, -4],
    [-4, -8, 3],
    [3, -8, 3],
  ].map(([x, y, z]) => skinBox(x, y, z, 1, 8, 1, 0, 19)),
  ...[-8, 0].flatMap((y) => [
    skinBox(-4, y, -4, 8, 1, 1, 0, 19),
    skinBox(-4, y, 3, 8, 1, 1, 0, 19),
    skinBox(-4, y, -3, 1, 1, 6, 0, 19),
    skinBox(3, y, -3, 1, 1, 6, 0, 19),
  ]),
  { ...skinBox(-4, -8, -4, 8, 8, 8, 32, 0), grow: 0.5 },
];

/** The six faces of a box with the client's unwrap; the picture's top is at the smaller y (the model's y is down). */
function skinQuads(m: Matrix, { at, size, uv, grow = 0 }: SkinBox): Corner[][] {
  const [x0, y0, z0] = at.map((v) => v - grow);
  const [x1, y1, z1] = at.map((v, i) => v + size[i] + grow);
  const [w, h, d] = size;
  const [u, v] = uv;
  // Skins are 64 wide and 32 or 64 high: v is given as if square, the material stretches it to the picture.
  const rect = (left: number, top: number, width: number, height: number): [number, number, number, number] => [
    left / 64,
    top / 64,
    (left + width) / 64,
    (top + height) / 64,
  ];
  const faces: [[V3, V3, V3, V3], [number, number, number, number]][] = [
    // the top of the head, then the bottom
    [
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
      ],
      rect(u + d, v, w, d),
    ],
    [
      [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
      ],
      rect(u + d + w, v, w, d),
    ],
    // the face and the back
    [
      [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y0, z0],
        [x0, y0, z0],
      ],
      rect(u + d, v + d, w, h),
    ],
    [
      [
        [x1, y1, z1],
        [x0, y1, z1],
        [x0, y0, z1],
        [x1, y0, z1],
      ],
      rect(u + d + w + d, v + d, w, h),
    ],
    // the cheeks
    [
      [
        [x1, y1, z0],
        [x1, y1, z1],
        [x1, y0, z1],
        [x1, y0, z0],
      ],
      rect(u + d + w, v + d, d, h),
    ],
    [
      [
        [x0, y1, z1],
        [x0, y1, z0],
        [x0, y0, z0],
        [x0, y0, z1],
      ],
      rect(u, v + d, d, h),
    ],
  ];
  return faces.map(([p, r]) => quad(m, p, r));
}

function headExtra(at: Matrix, race: string, player: number): Extra {
  const r = RACES[race] ?? RACES.human;
  const m = at.scale(r.scale[0] / 16, r.scale[1] / 16, r.scale[2] / 16);
  const quads = (r.robot ? ROBOT_SKULL : SKULL).flatMap((b) => skinQuads(m, b));
  return { kind: 'quads', texture: headTexture(r, player), color: WHITE, quads };
}

function signExtras(at: Matrix, te: NbtCompound, id: number, meta: number): Extra[] {
  const s = 2 / 3;
  const f = 0.01666667 * s;
  let m = at.translate(0.5, 0.75 * s, 0.5);
  if (id === 63) m = m.rotateY(-meta * 22.5).translate(0, -0.1, 0);
  else m = m.rotateY(-(meta === 2 ? 180 : meta === 4 ? 90 : meta === 5 ? -90 : 0)).translate(0, -0.3125, -0.4375);
  const text = m.translate(0, 0.5 * s, 0.07 * s).scale(f, -f, f);
  return [1, 2, 3, 4].flatMap((n, i): Extra[] => {
    const line = teString(te, `Text${n}`);
    return line ? [{ kind: 'text', text: line, y: i * 10 - 20, at: text }] : [];
  });
}

/** The price board of a market stall, on the side given by the meta, with its lines. */
function marketExtras(at: Matrix, te: NbtCompound, meta: number): Extra[] {
  const d = meta & 3;
  const s = 2 / 3;
  const f = 0.01666667 * s;
  const m = at.translate([0.5, 0.01, 0.5, 0.99][d], 0.6 * s, [0.99, 0.5, 0.01, 0.5][d]).rotateY(-d * 90);
  const board = quad(
    m,
    [
      [-0.5, -0.4, 0],
      [0.5, -0.4, 0],
      [0.5, 0.6, 0],
      [-0.5, 0.6, 0],
    ],
    slotUv(BOARD),
  );
  const text = m.translate(0, 0.5 * s, 0.02).scale(f, -f, f);
  return [
    terrain([board]),
    ...[-17, 3, 25, 48].flatMap((y, i): Extra[] => {
      const line = teString(te, `Text${i + 1}`);
      return line ? [{ kind: 'text', text: line, y, at: text }] : [];
    }),
  ];
}

/** The seat cushion and the back pad of a chair, in the colour of wool. */
function cushion(at: Matrix, te: NbtCompound, item: Item, meta: number): Extra[] {
  const [u0, v0] = slotUv(WOOL + (item.damage & 15));
  const px = 1 / 512;
  const uv = (): [number, number, number, number] => [u0 + 3 * px, v0 + 3 * px, u0 + 13 * px, v0 + 13 * px];
  const seat = boxQuads(at, [0.1875, 0.625, 0.1875], [0.8125, 0.6875, 0.8125], uv);
  const facing = teFacing(te) ?? meta;
  // The back of an unturned chair is on the north side.
  const back = at
    .translate(0.5, 0, 0.5)
    .rotateY(FACING_TURN[facing] ?? 0)
    .translate(0, 0, -0.28125);
  return [terrain([...seat, ...boxQuads(back, [-0.3125, 1.0625, -0.04], [0.3125, 1.4375, 0.04], uv)])];
}

/** The liquid of a jar: a box up to its level. */
function jarLiquid(at: Matrix, liquid: string, level: number): Extra {
  const e = 4 / 16 + 0.01;
  const h = (2 + 2 * level) / 16;
  const slot = BLOCKS.get(LIQUID_BLOCK[liquid])?.tex(1, 0) ?? WATER;
  return terrain(boxQuads(at, [e, 0.001, e], [1 - e, h, 1 - e], () => slotUv(slot, 10, 2 + 2 * level)));
}

/** The fill bar on the side of a barrel. */
function gauge(at: Matrix, te: NbtCompound, meta: number): Extra[] {
  const amount = teNumber(te, 'amount') ?? 0;
  const liquid = teString(te, 'liquid');
  if (amount <= 0 || !liquid) return [];
  const wood = meta !== 14;
  const full = Math.min(amount / (wood ? 512 : 2048), 1);
  const y = wood ? 0.9 : 0.75;
  const inset = wood ? 0.06 : 0.085;
  // The bar is on the side a quarter turn clockwise from the facing.
  const facing = teFacing(te) ?? 3;
  const m = at.translate(0.5, 0, 0.5).rotateY((FACING_TURN[facing] ?? 0) - 90);
  const z = 0.5 - inset;
  const bar = (part: number, dz: number): Corner[] =>
    quad(
      m,
      [
        [-0.1875, y, z + dz],
        [-0.1875 + 0.375 * part, y, z + dz],
        [-0.1875 + 0.375 * part, y + 0.0625, z + dz],
        [-0.1875, y + 0.0625, z + dz],
      ],
      slotUv(GAUGE, Math.max(1, Math.round(16 * part)), 2),
    );
  return [
    terrain([bar(1, 0.001)], wood ? 0x493824 : 0x333333),
    terrain([bar(full, 0.002)], LIQUID_COLOR[liquid] ?? 0x666666),
  ];
}

/** Everything a block at (x, y, z) with a record shows beyond its own shape. */
export function blockExtras(x: number, y: number, z: number, id: number, meta: number, te: NbtCompound): Extra[] {
  const at = Matrix.identity().translate(x, y, z);
  const item = asItem(te.item);
  switch (id) {
    case 63:
    case 68:
      return signExtras(at, te, id, meta);
    case 167:
      return marketExtras(at, te, meta);
    case 52: {
      const name = teString(te, 'EntityId');
      const m = at.translate(0.5, 0.4, 0.5).rotateX(-30).translate(0, -0.4, 0).scale(0.4375);
      return name ? [{ kind: 'mob', name, at: m, turn: 0 }] : [];
    }
    case 79:
      return item
        ? [itemAt(item, at.translate(0.5, 0.2, 0.5).rotateY(94).scale(0.5), at.translate(0, 0.2, 0.5).scale(0.9))]
        : [];
    case 159: {
      if (meta === 13 || meta === 14) return gauge(at, te, meta);
      const side = teSide(te, 'other');
      if (meta !== 11 || !teNumber(te, 'paper') || side === undefined) return [];
      const d = [
        [0, 0],
        [0, 0],
        [0, -0.5],
        [0, 0.5],
        [-0.5, 0],
        [0.5, 0],
      ][side];
      // Paper floats over the middle of the table.
      return [
        itemAt(
          { id: 339, damage: 0 },
          at
            .translate(0.5 + d[0], 1.3, 0.5 + d[1])
            .rotateY(90)
            .scale(0.4),
        ),
      ];
    }
    case 176: {
      const name = teString(te, 'mob');
      const turn = -90 * (meta % 4);
      const m = at.translate(0.5, 0.125, 0.5).rotateY(turn);
      return name ? [{ kind: 'mob', name, material: teString(te, 'material'), at: m, turn }] : [];
    }
    case 187: {
      const yaw = teNumber(te, 'yaw') ?? 0;
      const pitch = teNumber(te, 'pitch') ?? 0;
      const m = at
        .translate(0.5, meta === 1 ? 0.25 : 0.5, 0.5)
        .rotateY(-yaw)
        .rotateX(pitch - 180);
      const race = teString(te, 'race') ?? 'human';
      const head = headExtra(m, race, teNumber(te, 'idPlayer') ?? 0);
      const worn = teNumber(te, 'item') ?? 0;
      if (!isVoxelItem(worn)) return [head];
      // The decor on the head: turned upright in the head's frame (its y is down) and sized as the race's head.
      const [sx, sy, sz] = (RACES[race] ?? RACES.human).scale;
      const hat = m.scale(sx, sy, sz).rotateZ(180).translate(-0.5, 0, 0);
      return [head, itemAt({ id: worn, damage: 0 }, hat, hat)];
    }
    case 188: {
      const soil = quad(
        at,
        [
          [0.3125, meta === 0 ? 0.3125 : 0.4375, 0.6875],
          [0.6875, meta === 0 ? 0.3125 : 0.4375, 0.6875],
          [0.6875, meta === 0 ? 0.3125 : 0.4375, 0.3125],
          [0.3125, meta === 0 ? 0.3125 : 0.4375, 0.3125],
        ],
        slotUv(DIRT, 6, 6),
      );
      if (!item) return [terrain([soil])];
      // A plant stands in the soil as in the world, raised by 5 px.
      return [terrain([soil]), { kind: 'plant', id: item.id, damage: item.damage, at: at.translate(0.5, 0.3125, 0.5) }];
    }
    case 189: {
      if (!item) return meta === 3 && teString(te, 'liquid') ? [jarOf(at, te)] : [];
      if (meta === 0) {
        // The cloth item: damage 1..16 is a colour of wool laid on the table top.
        if (item.damage <= 0) return [];
        const top = quad(
          at,
          [
            [0, 1.001, 1],
            [1, 1.001, 1],
            [1, 1.001, 0],
            [0, 1.001, 0],
          ],
          slotUv(WOOL + ((item.damage - 1) & 15)),
        );
        return [terrain([top])];
      }
      if (meta === 1) return cushion(at, te, item, meta);
      const base = at.translate(0.5, 0.2, 0.5);
      if (meta === 2)
        return [
          itemAt(flat(item), base.translate(-0.21, 0.39, -0.33).rotateY(90).rotateX(-45).rotateZ(-270).scale(0.5)),
        ];
      if (meta === 3) {
        const liquid = teString(te, 'liquid');
        const size = liquid ? 0.36 : 0.4;
        const pieces = [
          [-0.23, -0.14, -0.1, 0, 0, 3],
          [-0.23, 0.01, -0.1, 0.07, -0.45, 3],
          [-0.1, 0.27, 0.24, 1.07, -1.45, 3],
        ].map(([dx, dy, dz, ry, rx, rz]) =>
          itemAt(
            flat(item),
            base
              .translate(dx, dy, dz)
              .rotateY(90 * ry)
              .rotateX(-45 * rx)
              .rotateZ(-270 * rz)
              .scale(size),
          ),
        );
        return liquid ? [...pieces, jarOf(at, te)] : pieces;
      }
      const turned = base.rotateY(180);
      return [itemAt(item, turned.scale(0.4), turned.translate(-0.25, 0, 0).scale(0.5))];
    }
    case 246: {
      const first = items(te)[0];
      const over = at.translate(0.5, 1.4, 0.5).scale(0.5);
      return first ? [itemAt(first, over, over.translate(-0.5, 0, 0))] : [];
    }
    default:
      return [];
  }
}

const jarOf = (at: Matrix, te: NbtCompound): Extra =>
  jarLiquid(at, teString(te, 'liquid')!, Math.min(Math.max(teNumber(te, 'level') ?? 3, 0), 6));
