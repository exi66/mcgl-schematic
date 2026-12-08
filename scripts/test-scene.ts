// Test scene: every block of the pool with its meaningful metadata, a few blocks outside the pool (stubs)
// and small connection demos (wires, tubes, superconductor, lamps, fluid levels).
// Written to test/fixtures/all-blocks.schematic and public/examples/all-blocks.schematic by make-test-schematic.ts.

import { BLOCKS, type BlockDef } from '../src/blocks/pool';

/** Ids outside the pool, drawn as stubs. */
export const UNKNOWN_IDS = [36, 175, 240];

/** Metadata variants worth showing for a block. */
export function variants(d: BlockDef): number[] {
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  switch (d.id) {
    case 38: // rose and ficus
      return [0, 4];
    case 140: // large bush: lower/upper half × kind
      return range(0, 5);
    case 17: // log: wood kind × axis
    case 145: // palm trunk, sakura trunk: the same

    case 186:
      return range(0, 11);
    case 217: // quartz: block, chiseled, pillars
      return range(0, 4);
    case 78: // snow layers
      return range(0, 7);
    case 113: // tile: slab, floor lattice, ceiling lattice
      return range(0, 2);
    case 241: // niobium: cluster size
      return range(0, 3);
    case 213: // end portal frame: turn, with an eye
      return [...range(0, 3), ...range(4, 7)];
    case 197: // cocoa: direction × age
      return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    case 65: // ladder: wall side
      return range(2, 5);
    case 18: // leaves: oak, spruce, birch, tropical
      return range(0, 3);
    case 31: // tall grass, fern
      return [0, 2];
    case 146: // palm leaves: layers, bamboo
      return [0, 1, 2, 3, 4, 8];
    case 233: // diagonal half-block: every orientation
    case 234:
    case 235:
    case 236:
    case 237:
    case 238:
      return range(0, 15);
    case 89: // glowstone: colours, and the one in glass
      return range(0, 4);
    case 59: // wheat: growth stages
      return range(0, 7);
    case 104: // stem: young, grown
      return [0, 3, 7];
    case 116: // jump vine: wall side
      return range(2, 5);
    case 106: // vine: single walls and corners
      return [1, 2, 4, 8, 3, 6, 15];
    case 107: // fence gate: direction × open
      return range(0, 7);
    case 53: // stairs: direction, upside down, post
    case 67:
    case 108:
    case 109:
    case 162:
    case 163:
    case 164:
    case 165:
    case 168:
    case 207:
    case 218:
    case 222:
    case 249:
    case 255:
      return range(0, 11);
    case 138: // lamp: attachment side
    case 230: // detector: front side
      return range(0, 5);
    case 29:
    case 33: // piston: facing, + extended
      return [...range(0, 5), 8 | 1, 8 | 2];
    case 69: // lever: attachment, + on
      return [...range(1, 7), 8 | 5];
    case 93:
    case 94: // repeater: direction × delay
      return [0, 1, 2, 3, 4, 8, 12];
    case 75:
    case 76: // torch: attachment
      return range(1, 5);
    case 55:
      return [0, 7, 15];
    case 170:
      return [0, 1];
    case 42: // iron, bronze, copper, tin, hazard ×2, titanium
      return range(0, 6);
    case 34: // piston head: drawn by an extended piston
      return [];
    case 100:
    case 129:
      return range(0, 9);
    case 178:
      return range(0, 2);
    case 179:
    case 158:
    case 172:
      return range(0, 3);
    case 159: // particle source, MEU container, crusher, transmitter, factory parts, draw table, concrete mixer, barrels
      return range(0, 14);
    case 61: // furnace: front by meta; 8+ — electric furnace
      return [0, 2, 3, 4, 5, 8, 10, 11, 12, 13];
    case 62:
      return [3, 11];
    case 211: // cauldron, witch cauldron
      return [0, 1];
    case 212: // transport pipe colours
      return [0, 1, 2, 3, 4];
    case 209: // transport node types
      return range(0, 10);
    case 54: // chest, 221 cupboard, 227 safe, 194 brewing stand: facing
    case 221:
    case 227:
    case 194:
    case 23:
      return [2, 3, 4, 5];
    case 180: // collector: front side (meta & 3)
      return [0, 1, 2, 3];
    case 251: // code lock: wall (meta & 3), open (4)
      return [0, 1, 2, 3, 4, 5, 6, 7];
    case 70: // pressure plates: released, pressed
    case 72:
      return [0, 1];
    case 77: // button: walls, ceiling, pressed
      return [1, 2, 3, 4, 6, 9];
    case 96: // trapdoors: closed bottom, closed top, open on each side, open top
    case 114:
      return [0, 8, 4, 5, 6, 7, 12];
    case 66: // rail: straight, ascending, curves
      return range(0, 9);
    case 27: // powered rail: off and on
    case 28:
      return [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13];
    case 198: // tripwire hook: walls, attached, triggered
      return [0, 1, 2, 3, 4, 5, 6, 7, 12, 13];
    case 199: // tripwire thread: plain, suspended, attached
      return [0, 2, 4, 6];
    case 64: // doors: lower halves — closed and open on each side
    case 71:
    case 155:
      return range(0, 7);
    case 137:
    case 101: // iron bars
      return [0, 1];
    case 149: // sphere, cylinder, pyramid, cone
    case 127: // beam joint: bar, joint
      return range(0, 3);
    case 126: // beam: along Z, X, upright
      return range(0, 2);
    case 134: // active LCD pixel: colours
      return range(0, 15);
    case 63: // standing signs: the turns
      return [0, 2, 4, 6, 8, 10, 12, 14];
    case 68: // wall signs: sides
      return range(2, 5);
    case 139: // bamboo: the axes
      return [0, 4, 8];
    case 6: // saplings
      return [0, 1, 2, 3, 4, 8, 9, 10, 11, 12, 13, 14];
    case 37: // flowers
      return range(0, 5);
    case 85: // fences: kinds, a bare pole, chains
      return range(0, 11);
    case 189: // decor: table, chair, coffee table, jar, flask
      return range(0, 4);
    case 208: // nether wart: stages
      return range(0, 3);
    case 220: // tomato bush: stages
      return range(0, 8);
    case 253: // coloured glass panes
      return range(0, 15);
    case 1: // stone and its eight kinds
      return range(0, 8);
    case 5: // planks: oak and the other woods
    case 43: // double slab, slabs: the materials
    case 44:
    case 99:
      return range(0, 14);
    case 15: // iron ore and the ores next to it
      return range(0, 3);
    case 20: // glass
      return range(0, 5);
    case 24: // sandstone
    case 118: // stone brick
      return range(0, 7);
    case 35: // wool, glass, concrete, carpet, slabs, leaves of colour: one colour per meta
    case 95:
    case 121:
    case 122:
    case 154:
    case 181:
    case 182:
    case 191:
    case 219:
      return range(0, 15);
    case 45: // brick: the colour multiplier
      return range(0, 16);
    case 80: // snow block, marble, silverfish block
    case 125:
    case 150:
      return range(0, 2);
    case 86: // pumpkins: the face on each side
    case 91:
      return range(0, 3);
    case 92: // cake: whole and eaten
      return [0, 2, 4, 6];
    case 60: // farmland: dry and wet
    case 110:
    case 120:
    case 148:
      return [0, 1];
    case 117: // mushroom blocks: the cap grid and the stem
    case 119:
      return range(0, 10);
    case 136: // impulse: digits
      return range(0, 9);
    case 176: // statue pedestal: four materials
      return [0, 4, 8, 12];
    case 195: // emerald block
      return range(0, 8);
    case 210: // leaves of colour (low 3 bits)
      return range(0, 7);
    case 225: // limestone
      return range(0, 4);
    case 229: // energy field: the colours
      return range(0, 13);
    case 239: // straw
      return [0, ...range(4, 12)];
    case 242: // creeper head: four kinds × four turns
      return range(0, 15);
    default:
      return d.render === 'fluid' ? [0, 1, 3, 5, 7, 8] : [0];
  }
}

export interface Scene {
  width: number;
  height: number;
  length: number;
  blocks: Uint8Array;
  data: Uint8Array;
}

export function buildTestScene(): Scene {
  const defs = [...BLOCKS.values()].sort((a, b) => a.id - b.id);
  const catalogRows = defs.length + 1; // + unknown ids
  // The catalog is split into panels side by side and the demos get a panel of their own, so the scene is close to
  // a square instead of one long strip.
  const PANEL = 2 + 2 * 12;
  const catalogPanels = 4;
  const rowsPerPanel = Math.ceil(catalogRows / catalogPanels);
  const width = PANEL * (catalogPanels + 1);
  const height = 5; // the bottom layer is a temporary floor, cut off at the end
  const length = 1 + 2 * rowsPerPanel; // the demos (about 30 blocks long) fit in the last panel
  const blocks = new Uint8Array(width * height * length);
  const data = new Uint8Array(width * height * length);
  let panelX = 0; // x of the current panel
  const set = (px: number, y: number, z: number, id: number, meta = 0) => {
    const x = px + panelX;
    if (x < 0 || y < 0 || z < 0 || x >= width || y >= height || z >= length)
      throw new Error(`out of scene: ${x},${y},${z}`);
    const i = (y * length + z) * width + x;
    blocks[i] = id;
    data[i] = meta;
  };

  // Catalog: one row per block, variants along +X (wrapping onto y=2 if more than 12); rows fill a panel, then the
  // next one.
  const place = (row: number) => {
    panelX = PANEL * Math.floor(row / rowsPerPanel);
    return 1 + 2 * (row % rowsPerPanel);
  };
  defs.forEach((d, row) => {
    const z0 = place(row);
    variants(d).forEach((meta, i) => {
      const x = 1 + 2 * (i % 12);
      const y = 1 + 2 * Math.floor(i / 12);
      set(x, y, z0, d.id, meta);
      // A drawing table of level 2 is a pair of blocks with one model.
      if (d.id === 159 && meta === 11) set(x + 1, y, z0, d.id, meta);
      // A door is two blocks: the upper half stands on the lower one.
      if (d.id === 64 || d.id === 71 || d.id === 155) set(x, y + 1, z0, d.id, 8 | (meta & 3));
    });
  });
  const unknownZ = place(defs.length);
  UNKNOWN_IDS.forEach((id, i) => set(1 + 2 * i, 1, unknownZ, id));
  panelX = PANEL * catalogPanels;
  let z = 1;

  // Demo 1: redstone line — torch, wire, repeater, wire, climbing onto a block, lever.
  set(1, 1, z, 76, 5);
  for (let x = 2; x <= 5; x++) set(x, 1, z, 55, 15);
  set(6, 1, z, 94, 1);
  for (let x = 7; x <= 9; x++) set(x, 1, z, 55, 12);
  set(10, 1, z, 4);
  set(10, 2, z, 55, 11);
  set(11, 2, z, 55, 10);
  set(11, 1, z, 4);
  set(12, 1, z, 69, 5);
  set(3, 1, z + 1, 55, 15); // a T-junction
  z += 2;

  // Demo 2: electric grid and water supply — generator, wire, pump, tubes, tank.
  set(1, 1, z, 226);
  set(1, 2, z, 89);
  for (let x = 2; x <= 5; x++) set(x, 1, z, 170, 1);
  set(6, 1, z, 171, 5);
  for (let x = 7; x <= 9; x++) set(x, 1, z, 172, 3);
  set(9, 2, z, 172, 3);
  set(10, 2, z, 172, 3);
  set(11, 2, z, 173, 5);
  set(12, 2, z, 9);
  z += 2;

  // Demo 3: BAK fragment — iron line with superconductor above/below and ice at the ring edge, lamp strip.
  for (let x = 1; x <= 8; x++) {
    set(x, 1, z, 158);
    set(x, 2, z, 42);
    set(x, 3, z, 158);
  }
  set(9, 1, z, 79);
  set(9, 3, z, 79);
  set(10, 2, z, 160);
  set(11, 2, z, 159);
  for (let x = 13; x <= 16; x++) set(x, 3, z, 138, 0);
  z += 2;

  // Demo 4: fluid level ramps (source → level 7) for every fluid kind.
  for (const [i, id] of [8, 10, 97, 143].entries()) {
    for (let m = 0; m <= 7; m++) set(1 + m, 1, z + (i % 2), id, m);
    if (i % 2 === 1) z += 2;
  }

  // Demo 5: falling water (meta 8) onto a pool, and plasma pool 3×3 under a synthesizer with obsidian.
  set(1, 3, z, 9, 0);
  set(1, 2, z, 8, 8);
  set(1, 1, z, 8, 8);
  set(2, 1, z, 8, 1);
  for (let dx = -1; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) set(6 + dx, 1, z + dz, 98, 0);
  set(6, 3, z, 131, 1);
  set(5, 3, z, 49);
  set(7, 3, z, 49);
  set(6, 3, z + 1, 49);
  set(10, 1, z, 231);
  set(10, 2, z, 229, 0);
  set(10, 3, z, 229, 1);
  set(12, 1, z, 248);
  set(13, 1, z, 248);
  set(15, 1, z, 135);
  set(15, 2, z, 135);
  for (let x = 17; x <= 19; x++) for (let y = 1; y <= 3; y++) set(x, y, z, 135);
  for (let y = 1; y <= 3; y++) set(16, y, z, 49);
  for (let y = 1; y <= 3; y++) set(20, y, z, 49);
  // Demo 6: transport pipes — straight runs, a corner, a T, a vertical riser, colours meeting at a coupling.
  z += 2;
  for (let x = 1; x <= 5; x++) set(x, 1, z, 212, 0);
  set(5, 1, z + 1, 212, 0);
  set(5, 2, z + 1, 212, 0);
  set(5, 3, z + 1, 212, 0);
  set(3, 1, z + 1, 212, 0);
  set(6, 1, z, 212, 3);
  for (let x = 7; x <= 9; x++) set(x, 1, z, 212, 1);
  set(10, 1, z, 209, 0);
  for (let x = 11; x <= 13; x++) set(x, 1, z, 212, 4);
  for (let x = 15; x <= 17; x++) set(x, 1, z, 212, 2);
  set(1, 1, z + 1, 212, 1); // red next to black: no connection
  // Demo 7: node types on a pipe line, each between two pipes; types 0/2 attach to a chest, 5/10 use an air side.
  z += 3;
  for (let t = 0; t <= 10; t++) {
    set(1 + 2 * t, 1, z, 209, t);
    set(2 * t, 1, z, 212, 0);
    set(2 + 2 * t, 1, z, 212, 0);
  }
  set(1, 2, z, 54, 3); // chest above node 0
  set(5, 1, z + 1, 54, 3); // chest next to node 2
  // Demo 9: rails (straight, ascending, a curve), a tripwire between two hooks, doors (lower and upper halves).
  z += 3;
  for (let x = 1; x <= 4; x++) set(x, 1, z, 66, 0);
  set(5, 1, z, 66, 2);
  set(6, 1, z, 66, 6);
  set(7, 1, z, 27, 8);
  set(8, 1, z, 28, 0);
  set(0, 1, z + 2, 1);
  set(6, 1, z + 2, 1);
  set(1, 1, z + 2, 198, 3 | 4);
  for (let x = 2; x <= 4; x++) set(x, 1, z + 2, 199, 4);
  set(5, 1, z + 2, 198, 1 | 4);
  for (const [i, m] of [0, 1, 2, 3, 4, 5, 6, 7].entries()) {
    set(9 + 2 * (i % 8), 1, z, 64, m);
    set(9 + 2 * (i % 8), 2, z, 64, 8 | (m & 3));
  }
  // Demo 8: double chest (both axes), a tall cupboard and a single one.
  z += 3;
  set(1, 1, z, 54, 3);
  set(2, 1, z, 54, 3);
  set(4, 1, z, 54, 5);
  set(4, 1, z + 1, 54, 5);
  set(6, 1, z, 221, 3);
  set(6, 2, z, 221, 3);
  set(8, 1, z, 221, 2);
  // Demo 10: stairs — a straight run up, an inner and an outer corner (neighbouring stairs join), upside down.
  z += 3;
  for (let i = 0; i < 3; i++) set(1 + i, 1 + i, z, 53, 0);
  set(1, 1, z + 2, 53, 0);
  set(2, 1, z + 2, 53, 0);
  set(2, 1, z + 3, 53, 2);
  set(5, 1, z + 2, 53, 0);
  set(6, 1, z + 2, 53, 3);
  set(6, 1, z + 3, 53, 3);
  set(9, 1, z + 2, 53, 4);
  set(10, 1, z + 2, 53, 4 | 3);
  set(12, 1, z + 2, 44);
  // Two-block plants: a lower and an upper half, each kind.
  for (let k = 0; k < 3; k++) {
    set(14 + 2 * k, 1, z + 2, 140, 2 * k);
    set(14 + 2 * k, 2, z + 2, 140, 2 * k + 1);
  }
  set(20, 1, z + 2, 38, 0);
  // Panes joining into a corner, a fire on top of a log, a cocoa pod on a log, a dragon egg.
  set(22, 1, z + 2, 102);
  set(23, 1, z + 2, 102);
  set(23, 1, z + 3, 102);
  set(23, 1, z + 4, 102);
  set(16, 1, z + 4, 17);
  set(16, 2, z + 4, 51);
  set(18, 1, z + 4, 17);
  set(19, 1, z + 4, 197, 3);
  set(20, 1, z + 4, 215);
  // A cone of three stacked blocks, a beam joint between solid blocks and beams.
  for (let k = 0; k < 3; k++) set(22, 1 + k, z + 6, 149, 3);
  set(18, 1, z + 6, 127, 1);
  set(19, 1, z + 6, 126, 1);
  set(18, 2, z + 6, 127, 1);
  set(17, 1, z + 6, 4);

  // Drop the bottom layer: the viewer draws its own floor grid.
  const layer = width * length;
  return {
    width,
    height: height - 1,
    length,
    blocks: blocks.slice(layer),
    data: data.slice(layer),
  };
}
