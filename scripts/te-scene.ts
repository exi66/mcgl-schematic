// A scene of blocks with tile entity records (TILE-ENTITIES.md): the example of the format.
// Written to test/fixtures/tile-entities.schematic and public/examples/ by make-test-schematic.ts.

import { nbt, type Tagged } from '../src/schematic/nbt-write';

export interface TeScene {
  width: number;
  height: number;
  length: number;
  blocks: Uint8Array;
  data: Uint8Array;
  tileEntities: Tagged[];
}

export function buildTileEntityScene(): TeScene {
  const width = 23,
    height = 2,
    length = 28;
  const blocks = new Uint8Array(width * height * length);
  const data = new Uint8Array(blocks.length);
  const tileEntities: Tagged[] = [];
  const set = (x: number, y: number, z: number, id: number, meta = 0) => {
    const i = (y * length + z) * width + x;
    blocks[i] = id;
    data[i] = meta;
  };
  const te = (x: number, y: number, z: number, kind: string, fields: Record<string, Tagged>) =>
    tileEntities.push(nbt.compound({ id: nbt.string(kind), x: nbt.int(x), y: nbt.int(y), z: nbt.int(z), ...fields }));
  const item = (id: number, damage = 0) =>
    nbt.compound({ id: nbt.short(id), Damage: nbt.short(damage), Count: nbt.byte(1) });
  const facing = (side: string) => ({ facing: nbt.string(side) });
  const SIDES = ['north', 'east', 'south', 'west'];

  // Doors: every design of the wooden and the iron one.
  const door = (x: number, id: number, design: number) => {
    set(x, 0, 1, id, 1);
    set(x, 1, 1, id, 9);
    for (const y of [0, 1]) te(x, y, 1, 'Door', { type: nbt.byte(design) });
  };
  for (let t = 0; t < 8; t++) door(1 + 2 * t, 64, t);
  for (let t = 0; t < 2; t++) door(17 + 2 * t, 71, t);

  // Furniture: a table without and with a cloth, a long table, a long coffee table, chairs.
  set(1, 0, 4, 189, 0);
  te(1, 0, 4, 'Table', { part: nbt.string('single') });
  set(3, 0, 4, 189, 0);
  te(3, 0, 4, 'Table', { part: nbt.string('single'), item: item(35, 15) });
  for (const [x, meta, kind] of [
    [5, 0, 'Table'],
    [9, 2, 'CoffeeTable'],
  ] as const) {
    set(x, 0, 4, 189, meta);
    set(x + 1, 0, 4, 189, meta);
    te(x, 0, 4, kind, {
      part: nbt.string('main'),
      other: nbt.string('east'),
      ...facing('south'),
      item: meta === 0 ? item(35, 3) : item(264),
    });
    te(x + 1, 0, 4, kind, { part: nbt.string('second'), other: nbt.string('west') });
  }
  SIDES.forEach((side, i) => {
    set(13 + 2 * i, 0, 4, 189, 1);
    te(13 + 2 * i, 0, 4, 'Chair', { ...facing(side), item: item(35, 14 - i) });
  });

  // Devices: the wooden barrels, a metal one, a single drawing table, a pair, a concrete mixer.
  for (let wood = 0; wood < 5; wood++) {
    set(1 + 2 * wood, 0, 7, 159, 13);
    te(1 + 2 * wood, 0, 7, 'Barrel', {
      ...facing(SIDES[wood % 4]),
      variant: nbt.byte(wood),
      liquid: nbt.string('lava'),
      amount: nbt.int(100 * (wood + 1)),
    });
  }
  set(11, 0, 7, 159, 14);
  te(11, 0, 7, 'Barrel', facing('west'));
  set(13, 0, 7, 159, 10);
  set(15, 0, 7, 159, 11);
  set(16, 0, 7, 159, 11);
  te(15, 0, 7, 'DrawingTable', {
    part: nbt.string('main'),
    other: nbt.string('east'),
    ...facing('south'),
    paper: nbt.byte(1),
  });
  te(16, 0, 7, 'DrawingTable', { part: nbt.string('second') });
  set(19, 0, 7, 159, 12);
  te(19, 0, 7, 'ConcreteMixer', facing('north'));

  // Cauldrons: the witch one at every level, the plain one with water, a brewing stand alone and joined.
  for (let level = 0; level < 4; level++) {
    set(1 + 2 * level, 0, 10, 211, 1);
    te(1 + 2 * level, 0, 10, 'Cauldron', { level: nbt.byte(level), liquid: nbt.string('water') });
  }
  for (let level = 1; level < 4; level++) {
    set(7 + 2 * level, 0, 10, 211, 0);
    te(7 + 2 * level, 0, 10, 'Cauldron', { level: nbt.byte(level), liquid: nbt.string('water') });
  }
  set(15, 0, 10, 194, 3);
  set(18, 0, 10, 194, 3);
  te(18, 0, 10, 'Alchemy', { withCauldron: nbt.byte(1) });
  set(19, 0, 10, 211, 1);
  te(19, 0, 10, 'Cauldron', { joined: nbt.byte(1) });

  // Transport: a splitting node with marked sides, a marking node under a signal, a node pointing up.
  const tube = (x: number, id: number, meta: number, bits: number, fields: Record<string, Tagged> = {}) => {
    set(x, 0, 13, id, meta);
    te(x, 0, 13, 'TransportTube', { connections: nbt.byte(bits), ...fields });
  };
  const EAST_WEST = 16 | 32;
  const node = (side: string, pipe: number) => ({ ...facing(side), pipe: nbt.byte(pipe) });
  tube(1, 212, 1, 32);
  tube(2, 212, 1, EAST_WEST);
  tube(3, 209, 1, EAST_WEST, { ...node('north', 1), sideColors: nbt.byteArray(new Uint8Array([1, 4, 11, 2, 0, 0])) });
  tube(4, 212, 1, EAST_WEST);
  tube(5, 212, 1, 16);
  tube(7, 212, 4, 32);
  tube(8, 209, 4, EAST_WEST, { ...node('east', 4), markColor: nbt.byte(14) });
  tube(9, 212, 4, 16);
  tube(11, 212, 0, 32);
  tube(12, 209, 5, EAST_WEST, node('up', 0));
  tube(13, 212, 0, 16);

  // Signs (standing and on a wall) and a market stall with lines.
  const lines = (...text: string[]) => Object.fromEntries(text.map((t, i) => [`Text${i + 1}`, nbt.string(t)]));
  set(1, 0, 16, 63, 0);
  te(1, 0, 16, 'Sign', lines('Табличка', 'вторая строка', '§4красная', 'ABC 123'));
  set(3, 0, 16, 4);
  set(3, 0, 17, 68, 3);
  te(3, 0, 17, 'Sign', lines('', 'На стене'));
  set(5, 0, 16, 167, 0);
  te(5, 0, 16, 'Market', lines('Продам', 'алмазы', '10 gold', ''));

  // Items: in ice, on a coffee table, in a jar with a liquid and without, in a flask, in pots, on a projector.
  set(7, 0, 16, 79);
  te(7, 0, 16, 'Ice', { item: item(276) });
  set(9, 0, 16, 189, 2);
  te(9, 0, 16, 'CoffeeTable', { part: nbt.string('single'), item: item(264) });
  set(11, 0, 16, 189, 3);
  te(11, 0, 16, 'Jar', { ...facing('south'), item: item(263) });
  set(13, 0, 16, 189, 3);
  te(13, 0, 16, 'Jar', { ...facing('south'), liquid: nbt.string('oil'), level: nbt.byte(4), item: item(266) });
  set(15, 0, 16, 189, 4);
  te(15, 0, 16, 'Flask', { item: item(367) });
  set(17, 0, 16, 188, 0);
  te(17, 0, 16, 'FlowerPot', { item: item(37) });
  set(19, 0, 16, 188, 1);
  te(19, 0, 16, 'FlowerPot', facing('south'));
  set(21, 0, 16, 246);
  te(21, 0, 16, 'Projection', { Items: nbt.list(10, [item(264)]) });

  // Statues of every material, spawners, heads of the races.
  ['stone', 'gold', 'diamond', 'natural'].forEach((material, i) => {
    set(1 + 3 * i, 0, 20, 176, 0);
    te(1 + 3 * i, 0, 20, 'Statue', { mob: nbt.string('Creeper'), material: nbt.string(material) });
  });
  ['Pig', 'Zombie', 'Skeleton', 'Cow'].forEach((mob, i) => {
    set(13 + 2 * i, 0, 20, 52);
    te(13 + 2 * i, 0, 20, 'MobSpawner', { EntityId: nbt.string(mob) });
  });
  set(21, 0, 20, 176, 0);
  te(21, 0, 20, 'Statue', { mob: nbt.string('Crab'), material: nbt.string('natural') });
  ['human', 't800', 'elf', 'ogr', 'vampire', 'waterman'].forEach((race, i) => {
    set(1 + 3 * i, 0, 24, 187, 1);
    te(1 + 3 * i, 0, 24, 'Head', { race: nbt.string(race), yaw: nbt.float(0), pitch: nbt.float(0) });
  });
  // Heads of players: a skin from the game's server, and an id nobody has (the default is shown).
  [1, 999999999].forEach((id, i) => {
    set(19 + 2 * i, 0, 24, 187, 1);
    te(19 + 2 * i, 0, 24, 'Head', { race: nbt.string('human'), idPlayer: nbt.int(id), yaw: nbt.float(0) });
  });

  // 3D decor: worn on a head (of two sizes), frozen in ice, in a flask, over a projector.
  [
    [1, 'human'],
    [3, 'elf'],
  ].forEach(([x, race]) => {
    set(x as number, 0, 27, 187, 1);
    te(x as number, 0, 27, 'Head', { race: nbt.string(race as string), item: nbt.int(939), yaw: nbt.float(0) });
  });
  set(5, 0, 27, 79);
  te(5, 0, 27, 'Ice', { item: item(954) });
  set(7, 0, 27, 189, 4);
  te(7, 0, 27, 'Flask', { item: item(964) });
  set(9, 0, 27, 246);
  te(9, 0, 27, 'Projection', { Items: nbt.list(10, [item(948)]) });

  return { width, height, length, blocks, data, tileEntities };
}
