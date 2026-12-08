import { blockIndex, type Schematic } from '../../../schematic/schematic';
import { blockColor, brightnessLevels } from './color/colors';

// The client's minimap, column by column: how a schematic would look on it from above. Ported from the client's
// minimap code (colour of a column, height of a column), see colors.ts for the table.

export interface MinimapImage {
  width: number;
  height: number;
  /** RGBA, row after row: x to the right, z down (north is −Z). */
  data: Uint8ClampedArray<ArrayBuffer>;
}

/** The base brightness level of a column, before the slope is applied. */
const BASE_LEVEL = 12;
/**
 * The client does not look at the lowest layer of the world (bedrock) when it searches for the top of a column. A
 * schematic is built above it, so all its layers count.
 */
const FIRST_LAYER = 0;

/**
 * The top of a column: the highest block that is not fully transparent (opacity 0 — plants, air). The client does
 * not look below the schematic; a column without such a block is empty (-2).
 */
function columnTop(s: Schematic, x: number, z: number): number {
  for (let y = s.height - 1; y >= FIRST_LAYER; y--) {
    const i = blockIndex(s, x, y, z);
    if (blockColor(s.blocks[i], 0).opacity !== 0) return y;
  }
  return -2;
}

/** Colour (0xRRGGBB) of the column, or -1 for an empty one (black on the map). */
export function columnColor(s: Schematic, x: number, z: number, tops: Int16Array): number {
  const top = tops[z * s.width + x];
  if (top === -2) return -1;
  // The slope: the diagonal neighbour (x-1, z+1) lower than this column lights it up, higher darkens it.
  // Outside the schematic the world is unknown: no slope.
  const nx = x - 1;
  const nz = z + 1;
  const neighbour = nx >= 0 && nz < s.length ? tops[nz * s.width + nx] : top;
  let level = BASE_LEVEL;
  if (neighbour < top) level += 2;
  else if (neighbour > top) level -= 5;
  level = Math.max(1, Math.min(15, level));

  // From the top down, layers blend until one is opaque. The first layer's colour is taken whole, whatever its
  // opacity (as the client does it), the next ones fill in what is left.
  let alpha = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let y = top; y >= 0; y--) {
    const i = blockIndex(s, x, y, z);
    const c = blockColor(s.blocks[i], s.data[i]);
    const color = brightnessLevels(c.rgb)[level];
    if (alpha === 0) {
      alpha = c.opacity;
      r = (color >> 16) & 255;
      g = (color >> 8) & 255;
      b = color & 255;
    } else {
      const rest = 1 - alpha;
      r = Math.min(255, Math.trunc(r + rest * (color >> 16)));
      g = Math.min(255, Math.trunc(g + rest * ((color >> 8) & 255)));
      b = Math.min(255, Math.trunc(b + rest * (color & 255)));
      alpha += c.opacity * rest;
    }
    if (c.opacity === 1) break;
  }
  return (r << 16) | (g << 8) | b;
}

/** The whole schematic as the minimap shows it from above (one pixel per block column). */
export function renderMinimap(s: Schematic): MinimapImage {
  const tops = new Int16Array(s.width * s.length);
  for (let z = 0; z < s.length; z++) for (let x = 0; x < s.width; x++) tops[z * s.width + x] = columnTop(s, x, z);
  const data = new Uint8ClampedArray(s.width * s.length * 4);
  for (let z = 0; z < s.length; z++) {
    for (let x = 0; x < s.width; x++) {
      const c = columnColor(s, x, z, tops);
      const o = (z * s.width + x) * 4;
      data[o] = c < 0 ? 0 : (c >> 16) & 255;
      data[o + 1] = c < 0 ? 0 : (c >> 8) & 255;
      data[o + 2] = c < 0 ? 0 : c & 255;
      data[o + 3] = 255;
    }
  }
  return { width: s.width, height: s.length, data };
}
