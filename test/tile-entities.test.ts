import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODEL_NAMES } from '../src/blocks/pool';
import { meshRegion, type ModelInstance } from '../src/render/mesh/mesher';
import { pipeConnections } from '../src/render/mesh/transport';
import { voxelsOf } from '../src/render/visibility';
import { copyBox, fillChanges, pasteChanges, turnClip } from '../src/editor/clip';
import { EditHistory } from '../src/editor/history';
import { transformRecord } from '../src/editor/record';
import { buildExtras, type MobEntry } from '../src/render/extras/build';
import { clientSkin, headSeeThrough, headSources } from '../src/render/extras/skins';
import { fontOf } from '../src/render/extras/font';
import { isVoxelItem, voxelArchive } from '../src/render/extras/voxels';
import { modelPath } from '../src/render/model-textures';
import { cropSchematic } from '../src/schematic/crop';
import { blockIndex, parseSchematic, type Schematic } from '../src/schematic/schematic';
import { liveTileEntities, tileEntityAt } from '../src/schematic/tile-entities';
import { schematicBytes } from '../src/schematic/write';
import { buildTileEntityScene } from '../scripts/te-scene';
import ru from '../src/messages/ru.json';

const load = () =>
  parseSchematic(new Uint8Array(readFileSync(new URL('./fixtures/tile-entities.schematic', import.meta.url))));

const voxels = (s: Schematic) => voxelsOf(s, new Uint8Array(s.blocks.length).fill(1), 1);
const mesh = (s: Schematic) => meshRegion(voxels(s), { x0: 0, y0: 0, z0: 0, x1: s.width, y1: s.height, z1: s.length });
const at = (models: ModelInstance[], x: number, z: number) => models.filter((m) => m.x === x && m.z === z && m.y === 0);
const names = (models: ModelInstance[], x: number, z: number) => at(models, x, z).map((m) => m.model);

describe('tile entities', () => {
  it('reads every record of the example', async () => {
    const s = await load();
    expect(s.tileEntities.length).toBe(buildTileEntityScene().tileEntities.length);
    expect(liveTileEntities(s).length).toBe(s.tileEntities.length);
  });

  it('picks models, turns and pairs by the records', async () => {
    const { models } = mesh(await load());
    expect(names(models, 3, 1)).toEqual(['door_wood2']);
    expect(names(models, 19, 1)).toEqual(['doors/iron/hc12']);
    expect(names(models, 3, 4)).toEqual(['table/size-1', 'table/tablecloth-1']);
    expect(names(models, 5, 4)).toEqual(['table/size-2', 'table/tablecloth-2']);
    expect(names(models, 6, 4)).toEqual([]);
    expect(at(models, 5, 4)[0].dx).toBe(0.5);
    expect(at(models, 13, 4)[0].rotation).toBe(2);
    expect(names(models, 9, 7)).toEqual(['barrel/barrel5_squad']);
    expect(names(models, 11, 7)).toEqual(['barrel/metal']);
    expect(names(models, 13, 7)).toEqual([]);
    expect(names(models, 15, 7)).toEqual(['drawtable']);
    expect(names(models, 16, 7)).toEqual([]);
    expect(names(models, 7, 10)).toEqual(['halloween/cauldron_full']);
    expect(names(models, 18, 10)).toEqual(['alchemy_hw']);
    expect(names(models, 19, 10)).toEqual([]);
    for (const m of models) expect(MODEL_NAMES).toContain(m.model);
  });

  it('takes pipe connections from the record', async () => {
    const s = await load();
    expect(pipeConnections(voxels(s), 3, 0, 13)).toBe(48);
  });

  it('keeps records with their tags through saving', async () => {
    const s = await load();
    const again = await parseSchematic(await schematicBytes(s));
    expect(again.tileEntities).toEqual(s.tileEntities);
    expect(await schematicBytes(again)).toEqual(await schematicBytes(s));
  });

  it('moves records with a crop', async () => {
    const s = await load();
    const part = cropSchematic(s, { x0: 15, y0: 0, z0: 7, x1: 16, y1: 0, z1: 7 })!;
    expect(part.tileEntities.map((t) => [t.x, t.z, t.part])).toEqual([
      [0, 0, 'main'],
      [1, 0, 'second'],
    ]);
  });

  it('builds what the records add', async () => {
    const json = (f: string) => JSON.parse(readFileSync(`public/assets/data/${f}.json`, 'utf8'));
    const voxels = voxelArchive(new Uint8Array(readFileSync('public/assets/media/graph/itemdata/voxels.dat')));
    // Any widths do here: the glyphs are not looked at.
    const font = fontOf(readFileSync('public/assets/font.txt', 'utf8'), {
      width: 128,
      height: 128,
      data: new Uint8ClampedArray(128 * 128 * 4).fill(255),
    });
    const data = { items: json('items'), mobs: json('mobs'), font, voxels };
    const { extras } = mesh(await load());
    const built = buildExtras(extras, data);
    const textures = [...built.layers.keys()];
    for (const t of textures) {
      const file =
        headSources(t, 'public/assets/')?.at(-1) ?? (t === 'terrain' || t === 'color' ? null : `public/assets/${t}`);
      if (file) expect(existsSync(file), t).toBe(true);
    }
    expect(textures).toContain('fonts/default.png');
    expect(textures).toContain('media/graph/mob/statue/1/creeper.png');
    // Only the robot's head keeps the holes of its skin.
    expect(textures.filter(headSeeThrough)).toEqual(['head:|mob/races/T800.png|alpha']);
    expect(textures).toContain('head:https://forum.minecraft-galaxy.ru/getdata/1/skin|mob/races/humanoid.png');
    expect(built.models.map((m) => m.model)).toEqual(['mob:crab']);
    // No corner of a head sits on a pixel boundary of its skin: there the neighbouring pixel would show as a line.
    const skin = textures.find((t) => t.startsWith('head:'))!;
    for (const uv of built.layers.get(skin)!.uvs) expect(Math.abs(uv * 64 - Math.round(uv * 64))).toBeGreaterThan(0.1);
  });

  it("reads the client's font: the characters in the order of the glyphs, widths from the picture", () => {
    // A picture where only the glyph of "A" has pixels, in its columns 0 … 4.
    const data = new Uint8ClampedArray(128 * 128 * 4);
    for (let x = 0; x < 5; x++) data[((4 * 8 + 2) * 128 + 8 + x) * 4 + 3] = 255;
    const text = readFileSync('public/assets/font.txt', 'utf8');
    const { chars, widths } = fontOf(text, { width: 128, height: 128, data });
    expect([chars.length, chars.indexOf(' '), chars.indexOf('A'), chars.indexOf('А')]).toEqual([256, 32, 65, 128]);
    expect([widths[65], widths[66], widths[32]]).toEqual([5, 0, 3]);
  });

  it('has a name for every mob', () => {
    const mobs = JSON.parse(readFileSync('public/assets/data/mobs.json', 'utf8')) as Record<string, MobEntry>;
    expect(Object.keys(ru.record.mobs).sort()).toEqual(Object.keys(mobs).sort());
  });

  it('takes the mobs from their main models', () => {
    const mobs = JSON.parse(readFileSync('public/assets/data/mobs.json', 'utf8')) as Record<string, MobEntry>;
    // [width, bottom] in blocks: the creeper is 8 px wide (its charged shell would be 12) and stands on the ground.
    const size = (name: string) => {
      const at = (k: number) => mobs[name].quads!.flatMap((q) => [q[k], q[k + 5], q[k + 10], q[k + 15]]);
      return [Math.max(...at(0)) - Math.min(...at(0)), Math.round(Math.min(...at(1)) * 10) / 10];
    };
    expect(size('Creeper')).toEqual([0.5, 0]);
    // Adults: a baby would be only as wide as its head, 8 px for the pig and 4 for the chicken.
    expect(size('Pig')).toEqual([0.625, 0]);
    expect(size('Chicken')).toEqual([0.5, 0]);
  });

  it('has every file the mob table names', () => {
    const mobs = JSON.parse(readFileSync('public/assets/data/mobs.json', 'utf8')) as Record<string, MobEntry>;
    // Case matters on the site: compare with the names the folders really have.
    const exists = (path: string) =>
      path.split('/').reduce<string | null>((dir, part) => {
        if (dir === null || !readdirSync(dir).includes(part)) return null;
        return `${dir}/${part}`;
      }, 'public/assets') !== null;
    for (const [name, m] of Object.entries(mobs)) {
      const files = m.model
        ? [`${modelPath(m.model)}.xml`, `${modelPath(m.model)}.png`]
        : [m.texture!, ...Object.values(m.statue ?? {})];
      for (const f of files) expect(exists(f), `${name}: ${f}`).toBe(true);
    }
  });

  it('unpacks every voxel model of the archive', () => {
    const bytes = new Uint8Array(readFileSync('public/assets/media/graph/itemdata/voxels.dat'));
    const get = voxelArchive(bytes);
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    for (let i = 0; i < view.getInt32(0); i++) {
      const id = view.getInt16(4 + i * 12);
      const model = get(id, view.getInt16(6 + i * 12))!;
      // The archive has a couple of empty entries outside the decor.
      if (isVoxelItem(id))
        expect(
          model.some((c) => c !== 0),
          `${id}`,
        ).toBe(true);
    }
    expect(isVoxelItem(939) && isVoxelItem(1500) && !isVoxelItem(264)).toBe(true);
  });

  it('treats a downloaded skin as the client does', () => {
    const skin = (fill: (x: number, y: number) => number) => {
      const pixels = new Uint8ClampedArray(64 * 32 * 4).fill(200);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) pixels[(y * 64 + x) * 4 + 3] = fill(x, y);
      clientSkin(pixels, 64);
      return (x: number, y: number) => Array.from(pixels.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4));
    };
    // A brain cut out of the skin turns black; the shell keeps its holes.
    const cut = skin((x, y) => ((x < 32 && y < 16) || (x === 40 && y === 10) ? 0 : 255));
    expect(cut(5, 5)).toEqual([0, 0, 0, 255]);
    expect(cut(40, 10)[3]).toBe(0);
    expect(cut(44, 10)[3]).toBe(255);
    // A shell without a single hole is taken away; the frame and the eyes below stay.
    const solid = skin(() => 255);
    expect(solid(44, 10)[3]).toBe(0);
    expect(solid(5, 5)[3]).toBe(255);
    expect(solid(36, 31)[3]).toBe(255);
  });

  it('moves records with copy, turn and paste, and takes them back on undo', async () => {
    const s = await load();
    const cell = (x: number, z: number) => blockIndex(s, x, 0, z);
    const chair = tileEntityAt(s, cell(13, 4))!; // faces north
    const clip = turnClip(copyBox(s, { x0: 13, y0: 0, z0: 4, x1: 13, y1: 0, z1: 4 })!, 1);
    const history = new EditHistory();
    history.commit(s, pasteChanges(s, clip, 13, 0, 26));
    const pasted = tileEntityAt(s, cell(13, 26))!;
    expect([pasted.facing, pasted.x, pasted.z]).toEqual(['east', 13, 26]);
    expect(tileEntityAt(s, cell(13, 4))).toBe(chair);
    expect(liveTileEntities(s)).toContain(pasted);
    history.undo(s);
    expect(tileEntityAt(s, cell(13, 26))).toBeUndefined();
    history.redo(s);
    expect(tileEntityAt(s, cell(13, 26))!.facing).toBe('east');
    // Deleting takes the record away, undo brings it back.
    history.commit(s, fillChanges(s, { x0: 13, y0: 0, z0: 4, x1: 13, y1: 0, z1: 4 }, 0, 0));
    expect(tileEntityAt(s, cell(13, 4))).toBeUndefined();
    history.undo(s);
    expect(tileEntityAt(s, cell(13, 4))).toBe(chair);
  });

  it('mirrors the sides a record names', () => {
    const te = { facing: 'east', connections: 32 | 4, sideColors: new Int8Array([0, 0, 1, 2, 3, 4]), yaw: 90 };
    const out = transformRecord(te, { mirror: 'x' });
    expect([out.facing, out.connections, out.yaw]).toEqual(['west', 16 | 4, 270]);
    expect(Array.from(out.sideColors as Int8Array)).toEqual([0, 0, 1, 2, 4, 3]);
  });

  it('forgets a record while its cell holds another block', async () => {
    const s = await load();
    const i = (0 * s.length + 7) * s.width + 11;
    s.blocks[i] = 1;
    expect(tileEntityAt(s, i)).toBeUndefined();
    expect(liveTileEntities(s).length).toBe(s.tileEntities.length - 1);
    s.blocks[i] = 159;
    expect(tileEntityAt(s, i)).toBeDefined();
  });
});
