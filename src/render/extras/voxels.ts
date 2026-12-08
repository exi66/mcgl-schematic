// The voxel models of the 3D decor (the hats and the like), from the client's archive media/graph/itemdata/voxels.dat.
// A model is 16 × 16 × 16 voxels; voxel i is at x = i % 16, y = ⌊i / 16⌋ % 16, z = ⌊i / 256⌋.
//
// The archive: int count; per model short id, short damage, int offset, int length (from the end of this table); a
// model is a palette (u16 size at byte 2, then 4 bytes a colour: unused, blue, green, red) and runs of palette indices:
//   0 n c        n voxels of colour c − 10
//   1 hi lo c    the same, a long run
//   2 c          one voxel of colour c + 245
//   c            one voxel of colour c − 10

export const VOXEL_SIDE = 16;
const VOXELS = VOXEL_SIDE ** 3;

/** Whether the client draws the item as a voxel model. */
export const isVoxelItem = (id: number): boolean => (id >= 800 && id < 1000) || (id >= 1500 && id < 1700);

/** The colours of a model's voxels as 0xRRGGBB, 0 — empty. */
export type VoxelModel = Uint32Array;

/** Models of the archive by item: unpacked when first asked for; an item without its damage takes damage 0. */
export function voxelArchive(bytes: Uint8Array): (id: number, damage: number) => VoxelModel | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getInt32(0);
  const start = 4 + count * 12;
  const entries = new Map<string, [number, number]>();
  for (let i = 0; i < count; i++) {
    const at = 4 + i * 12;
    const key = `${view.getInt16(at)}:${view.getInt16(at + 2)}`;
    entries.set(key, [start + view.getInt32(at + 4), view.getInt32(at + 8)]);
  }
  const done = new Map<string, VoxelModel>();
  return (id, damage) => {
    const key = entries.has(`${id}:${damage}`) ? `${id}:${damage}` : `${id}:0`;
    const entry = entries.get(key);
    if (!entry) return undefined;
    let model = done.get(key);
    if (!model) done.set(key, (model = unpack(bytes.subarray(entry[0], entry[0] + entry[1]))));
    return model;
  };
}

function unpack(data: Uint8Array): VoxelModel {
  const size = (data[2] << 8) | data[3];
  const palette = Array.from({ length: size }, (_, i) => {
    const at = 4 + i * 4;
    return (data[at + 3] << 16) | (data[at + 2] << 8) | data[at + 1];
  });
  const model = new Uint32Array(VOXELS);
  let voxel = 0;
  // Some models have a padding byte after the last voxel.
  for (let p = 4 + size * 4; p < data.length && voxel < VOXELS;) {
    const op = data[p];
    let run = 1;
    let colour: number;
    if (op === 0) {
      run = data[p + 1];
      colour = data[p + 2] - 10;
      p += 3;
    } else if (op === 1) {
      run = (data[p + 1] << 8) | data[p + 2];
      colour = data[p + 3] - 10;
      p += 4;
    } else if (op === 2) {
      colour = data[p + 1] + 245;
      p += 2;
    } else {
      colour = op - 10;
      p += 1;
    }
    model.fill(palette[colour] ?? 0, voxel, Math.min(voxel + run, VOXELS));
    voxel += run;
  }
  return model;
}
