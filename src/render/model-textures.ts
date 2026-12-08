// Model textures: most models have one texture, a few also have an HD one (`<name>_hd.png`, 4× the pixels, same
// UV unwrap) that goes with the HD terrain atlas.
import { ATLAS_HD_SIZE } from './atlas';

/** Models that have an HD texture next to the standard one (a test checks this list against the files). */
export const HD_MODELS: ReadonlySet<string> = new Set([
  'chest',
  'largechest',
  'cupboard',
  'largecupboard',
  'safe',
  'crusher',
  'bed',
  'door_wood',
  'door_steel',
  'door_glass',
]);

/** Whether an atlas of this side is the HD one. */
export const isHdAtlas = (side: number): boolean => side >= ATLAS_HD_SIZE;

/** "door_wood@mirror" is the model "door_wood" mirrored; the files are those of "door_wood". */
export const modelFile = (name: string): string => name.replace(/@mirror$/, '');

/**
 * A model's files under assets/, without the extension, laid out as in the client: "factory/node-1" →
 * media/graph/block/factory/node-1/node-1, a mob's "mob:crab" → media/graph/mob/crab/crab.
 */
export function modelPath(name: string): string {
  const file = modelFile(name);
  const mob = file.startsWith('mob:');
  const dir = mob ? file.slice('mob:'.length) : file;
  return `media/graph/${mob ? 'mob' : 'block'}/${dir}/${dir.split('/').pop()}`;
}

/** Model texture url, the HD one when it exists and `hd`. */
export function modelTextureUrl(base: string, name: string, hd: boolean): string {
  return `${base}assets/${modelPath(name)}${hd && HD_MODELS.has(modelFile(name)) ? '_hd' : ''}.png`;
}
