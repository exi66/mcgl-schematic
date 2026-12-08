import { tileEntityAt } from '../schematic/tile-entities';
import { variantKey } from '../blocks/pool';
import type { Schematic } from '../schematic/schematic';
import type { Voxels } from './mesher';
import type { ViewState } from './viewer';

// What of a schematic is drawn: the slice, the hidden block kinds and the highlight decide a visibility per cell.

/** Per cell: 0 hidden, 1 normal, 2 ghost (translucent). */
export type Visibility = 0 | 1 | 2;

export function computeVisibility(s: Schematic, st: ViewState): { vis: Uint8Array; hasGhost: boolean } {
  const vis = new Uint8Array(s.blocks.length);
  const sl = st.slice;
  const needKey = st.hidden.size > 0 || st.highlight !== null;
  if (!sl.enabled && !needKey) {
    for (let i = 0; i < s.blocks.length; i++) {
      if (s.blocks[i] !== 0) vis[i] = 1;
    }
    return { vis, hasGhost: false };
  }
  let hasGhost = false;
  const W = s.width,
    L = s.length;
  for (let i = 0; i < s.blocks.length; i++) {
    const id = s.blocks[i];
    if (id === 0) continue;
    const key = needKey ? variantKey(id, s.data[i]) : '';
    if (st.hidden.has(key)) continue;
    let v: Visibility = 1;
    if (sl.enabled) {
      const x = i % W;
      const z = Math.floor(i / W) % L;
      const y = Math.floor(i / (W * L));
      const c = sl.axis === 'x' ? x : sl.axis === 'y' ? y : z;
      if (sl.isolate) {
        if (c === sl.value) v = 1;
        else if (c === sl.value - 1) v = 2;
        else continue;
      } else if (c > sl.value) continue;
    }
    if (st.highlight !== null && key !== st.highlight) v = 2;
    if (v === 2) hasGhost = true;
    vis[i] = v;
  }
  return { vis, hasGhost };
}

/** The blocks with the visibility `want` as the mesher reads them (the other cells are air; metas are all there). */
export function voxelsOf(s: Schematic, vis: Uint8Array, want: Visibility): Voxels {
  const W = s.width,
    H = s.height,
    L = s.length;
  return {
    id: (x, y, z) => {
      if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= L) return 0;
      const i = (y * L + z) * W + x;
      return vis[i] === want ? s.blocks[i] : 0;
    },
    meta: (x, y, z) => {
      if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= L) return 0;
      return s.data[(y * L + z) * W + x];
    },
    te: (x, y, z) => {
      if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= L) return undefined;
      return tileEntityAt(s, (y * L + z) * W + x);
    },
  };
}
