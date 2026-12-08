// Reading cells by coordinates, as the renderer does: whatever holds blocks (a schematic, a clip) is read through this.
import type { NbtCompound } from './nbt';

/** Voxel access; returns 0 for air, out of bounds and hidden blocks. */
export interface Voxels {
  id(x: number, y: number, z: number): number;
  meta(x: number, y: number, z: number): number;
  /** The tile entity record of a cell (SCHEMATIC.md); absent — there are none at all. */
  te?(x: number, y: number, z: number): NbtCompound | undefined;
}

interface Grid {
  width: number;
  height: number;
  length: number;
  blocks: Uint8Array;
  data: Uint8Array;
}

/**
 * The cells of a grid indexed (y * length + z) * width + x. `record` gives the tile entity of a cell index; the cells
 * `shown` refuses read as air (their metas stay).
 */
export function voxelsFrom(
  grid: Grid,
  record?: (i: number) => NbtCompound | undefined,
  shown: (i: number) => boolean = () => true,
): Voxels {
  const { width: W, height: H, length: L } = grid;
  /** The cell's index, −1 outside. */
  const at = (x: number, y: number, z: number) =>
    x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= L ? -1 : (y * L + z) * W + x;
  return {
    id: (x, y, z) => {
      const i = at(x, y, z);
      return i < 0 || !shown(i) ? 0 : grid.blocks[i];
    },
    meta: (x, y, z) => {
      const i = at(x, y, z);
      return i < 0 ? 0 : grid.data[i];
    },
    te: record && ((x, y, z) => (at(x, y, z) < 0 ? undefined : record(at(x, y, z)))),
  };
}
