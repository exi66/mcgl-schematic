import i18next from 'i18next';
import type { Schematic } from '../../schematic/schematic';
import { LhcError, type LhcScheme } from './scheme';

// The plan of the editor becomes a schematic five blocks high. The plan is the particle layer (Y = 2); the editor draws a
// pipe as one cell with several blocks stacked, which is a column of the real thing:
//
//   iron + conductor + ice   the axis of a pipe: iron in the layer, conductor above and below, ice above those
//   conductor                a side of a pipe: conductor in the layer and one above and below
//   ice                      the outside of a pipe: ice in the layer and one above and below
//   conductor + ice          a side with a cap: conductor like above, ice over it and under it
//
// The other blocks stand in the layer: the iron line, terminal, particle source, uranium, generator, redstone wire.
// Under uranium and wire goes cobblestone (uranium falls, the wire needs a floor); over a generator a lamp (it makes
// energy from the light over it), the lower one: meta 1, the strip at the bottom of its cell, so that it stands on the
// generator. The x of the plan is the x of the schematic, the y of the plan its z: in the plan view the schematic looks
// as in the editor.

/** Ids of the blocks in the editor's palette. */
export const EDITOR = {
  iron: 0,
  conductor: 1,
  ice: 2,
  uranium: 3,
  terminal: 4,
  generator: 5,
  source: 6,
  wire: 7,
} as const;
/** The last id the plugin carries over: 8 (cobblestone), 9 (obsidian) and 10 (nuclear synthesizer) are not. */
export const LAST_CARRIED = 7;

/** The game's blocks. */
const GAME = {
  iron: 42,
  conductor: 158,
  ice: 79,
  uranium: 132,
  terminal: 160,
  generator: 226,
  source: 159,
  wire: 55,
  lamp: 138,
  cobble: 4,
};

/** The meta of the lamp whose strip is at the bottom of its cell (0 is the top). */
const LAMP_BOTTOM = 1;

/** Height of the schematic and the level of the particle layer in it. */
export const HEIGHT = 5;
export const LAYER = 2;

/** What stands in the layer, in the order that wins when a cell has several of them. */
const LAYER_BLOCKS: [editorId: number, gameId: number][] = [
  [EDITOR.iron, GAME.iron],
  [EDITOR.terminal, GAME.terminal],
  [EDITOR.source, GAME.source],
  [EDITOR.uranium, GAME.uranium],
  [EDITOR.generator, GAME.generator],
  [EDITOR.wire, GAME.wire],
];

export interface BuildStats {
  /** Blocks of the schematic by game id. */
  counts: Map<number, number>;
  /** Entries left out: the editor's other blocks (cobblestone, obsidian, nuclear synthesizer) and unknown ids. */
  skipped: number;
  /** Places where two blocks wanted one cell; the one of the layer or the pipe won. */
  conflicts: number;
  /** Width and length of the plan in cells. */
  width: number;
  length: number;
}

export interface Built {
  schematic: Schematic;
  stats: BuildStats;
}

/** Strength of a claim on a cell: the layer, then the pipe's conductor, its ice, and last the extras (lamp, cobblestone). */
const RANK = { layer: 4, conductor: 3, ice: 2, extra: 1 };

export function buildBak(scheme: LhcScheme): Built {
  const cells = new Map<string, Set<number>>();
  let skipped = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of scheme.cells) {
    if (c.id < 0 || c.id > LAST_CARRIED) {
      skipped++;
      continue;
    }
    const key = `${c.x},${c.y}`;
    let ids = cells.get(key);
    if (!ids) cells.set(key, (ids = new Set()));
    ids.add(c.id);
    minX = Math.min(minX, c.x);
    maxX = Math.max(maxX, c.x);
    minY = Math.min(minY, c.y);
    maxY = Math.max(maxY, c.y);
  }
  if (cells.size === 0) throw new LhcError(i18next.t('lhc.errors.empty'));
  const width = maxX - minX + 1;
  const length = maxY - minY + 1;
  const blocks = new Uint8Array(width * HEIGHT * length);
  const data = new Uint8Array(blocks.length);
  const rank = new Uint8Array(blocks.length);
  const counts = new Map<number, number>();
  let conflicts = 0;

  const put = (x: number, y: number, z: number, game: number, r: number, meta = 0) => {
    const i = (y * length + z) * width + x;
    if (blocks[i] === game && data[i] === meta) return;
    if (blocks[i] !== 0) {
      conflicts++;
      if (rank[i] >= r) return;
      counts.set(blocks[i], (counts.get(blocks[i]) ?? 1) - 1);
    }
    blocks[i] = game;
    data[i] = meta;
    rank[i] = r;
    counts.set(game, (counts.get(game) ?? 0) + 1);
  };

  for (const [key, ids] of cells) {
    const [px, py] = key.split(',').map(Number);
    const x = px - minX;
    const z = py - minY;
    const layer = LAYER_BLOCKS.find(([id]) => ids.has(id));
    if (layer) {
      put(x, LAYER, z, layer[1], RANK.layer);
      if (layer[0] === EDITOR.uranium || layer[0] === EDITOR.wire) put(x, LAYER - 1, z, GAME.cobble, RANK.extra);
      if (layer[0] === EDITOR.generator) put(x, LAYER + 1, z, GAME.lamp, RANK.extra, LAMP_BOTTOM);
    }
    const conductor = ids.has(EDITOR.conductor);
    const ice = ids.has(EDITOR.ice);
    // Around a block of the layer the pipe's blocks lie above and below it; alone they fill the layer and one each way.
    const near = layer ? [-1, 1] : [-1, 0, 1];
    if (conductor) for (const d of near) put(x, LAYER + d, z, GAME.conductor, RANK.conductor);
    if (ice) {
      const iceAt = conductor ? [-2, 2] : layer ? [-1, 1] : [-1, 0, 1];
      for (const d of iceAt) put(x, LAYER + d, z, GAME.ice, RANK.ice);
    }
  }
  for (const [id, n] of counts) if (n <= 0) counts.delete(id);

  const schematic: Schematic = {
    width,
    height: HEIGHT,
    length,
    blocks,
    data,
    tileEntities: [],
    warnings: [],
  };
  return { schematic, stats: { counts, skipped, conflicts, width, length } };
}
