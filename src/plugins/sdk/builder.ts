import type { Schematic } from '../../schematic/schematic';

/**
 * Builds a schematic block by block. Every claim on a cell has a rank: when two blocks want one cell, the higher rank
 * stays (the first one on a tie) and the clash is counted. The counts of the blocks always match what is in the cells.
 */
export class SchematicBuilder {
  readonly blocks: Uint8Array;
  readonly data: Uint8Array;
  private readonly rank: Uint8Array;
  private readonly kinds = new Map<string, number>();
  /** How many times a block was put on a cell that held another block. */
  conflicts = 0;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly length: number,
  ) {
    this.blocks = new Uint8Array(width * height * length);
    this.data = new Uint8Array(this.blocks.length);
    this.rank = new Uint8Array(this.blocks.length);
  }

  /** Whether the cell is inside the schematic. */
  has(x: number, y: number, z: number): boolean {
    return x >= 0 && y >= 0 && z >= 0 && x < this.width && y < this.height && z < this.length;
  }

  /** Puts a block on a cell; returns whether it is there now. A cell outside the schematic is a bug of the plugin. */
  put(x: number, y: number, z: number, id: number, meta = 0, rank = 1): boolean {
    if (!this.has(x, y, z))
      throw new RangeError(`cell ${x},${y},${z} is outside ${this.width}×${this.height}×${this.length}`);
    const i = (y * this.length + z) * this.width + x;
    if (this.blocks[i] === id && this.data[i] === meta) return true;
    if (this.blocks[i] !== 0) {
      this.conflicts++;
      if (this.rank[i] >= rank) return false;
      this.count(this.blocks[i], this.data[i], -1);
    }
    this.blocks[i] = id;
    this.data[i] = meta;
    this.rank[i] = rank;
    this.count(id, meta, 1);
    return true;
  }

  private count(id: number, meta: number, d: number): void {
    const key = `${id}:${meta}`;
    const n = (this.kinds.get(key) ?? 0) + d;
    if (n > 0) this.kinds.set(key, n);
    else this.kinds.delete(key);
  }

  /** Blocks by "id:meta" → how many. */
  counts(): Map<string, number> {
    return new Map(this.kinds);
  }

  /** Blocks by id → how many (the metas added up). */
  countsById(): Map<number, number> {
    const out = new Map<number, number>();
    for (const [key, n] of this.kinds) {
      const id = Number(key.split(':')[0]);
      out.set(id, (out.get(id) ?? 0) + n);
    }
    return out;
  }

  build(): Schematic {
    return {
      width: this.width,
      height: this.height,
      length: this.length,
      blocks: this.blocks,
      data: this.data,
      tileEntities: [],
      warnings: [],
    };
  }
}
