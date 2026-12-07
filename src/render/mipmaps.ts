// Mip levels of the terrain atlas: without them a block far away takes one texel of its tile at random and large flat
// builds shimmer with moiré. Every level halves the one before it, so a texel never mixes two tiles: the chain stops
// where a tile is one pixel.

/** Tiles along a side of the atlas (two halves of 16, see atlas.ts). */
const TILES = 32;

export interface Pixels {
  readonly width: number;
  readonly data: Uint8ClampedArray;
}

/**
 * Writes the square of `from` at (x, y) with side `size`, halved, into `to` at (toX, toY). The colour is the mean of the opaque part
 * (by alpha), so the transparent texels around leaves or glass do not darken them.
 */
export function halve(from: Pixels, to: Pixels, x: number, y: number, size: number, toX: number, toY: number): void {
  const half = size >> 1;
  for (let dy = 0; dy < half; dy++) {
    for (let dx = 0; dx < half; dx++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let k = 0; k < 4; k++) {
        const i = ((y + dy * 2 + (k >> 1)) * from.width + x + dx * 2 + (k & 1)) * 4;
        const alpha = from.data[i + 3];
        r += from.data[i] * alpha;
        g += from.data[i + 1] * alpha;
        b += from.data[i + 2] * alpha;
        a += alpha;
      }
      const o = ((toY + dy) * to.width + toX + dx) * 4;
      to.data[o] = a ? r / a : 0;
      to.data[o + 1] = a ? g / a : 0;
      to.data[o + 2] = a ? b / a : 0;
      to.data[o + 3] = a / 4;
    }
  }
}

/** The mip chain of an atlas canvas. `levels` is what the texture takes as its mipmaps: the canvas, then the halves. */
export class AtlasMips {
  readonly levels: (HTMLCanvasElement | ImageData)[];
  private readonly smaller: ImageData[] = [];

  constructor(private readonly ctx: CanvasRenderingContext2D) {
    const { width } = ctx.canvas;
    for (let side = width / 2; side >= TILES; side /= 2) this.smaller.push(new ImageData(side, side));
    this.levels = [ctx.canvas, ...this.smaller];
    this.update(0, 0, width);
  }

  /** Redoes the levels under a square of the canvas that changed (aligned to its side, a power of two). */
  update(x: number, y: number, size: number): void {
    let from: Pixels = this.ctx.getImageData(x, y, size, size);
    // The square inside `from`: the first step reads a copy of it, the next ones the level above.
    let fx = 0;
    let fy = 0;
    for (let level = 0; level < this.smaller.length && size >> level > 1; level++) {
      const to = this.smaller[level];
      const side = size >> level;
      const tx = x >> (level + 1);
      const ty = y >> (level + 1);
      halve(from, to, fx, fy, side, tx, ty);
      from = to;
      fx = tx;
      fy = ty;
    }
  }
}
