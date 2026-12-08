// The extras in the three.js scene: loads their tables and textures when a schematic first needs them.

import * as THREE from 'three';
import { keepInTile, loadTexture, modelBasic, pixelTexture, toGeometry } from '../assets';
import type { GeoArrays } from '../mesh/geometry';
import type { ModelInstance } from '../mesh/mesher';
import { buildExtras, type ExtraData } from './build';
import type { Extra } from './collect';
import { fontOf } from './font';
import { clientSkin, headSeeThrough, headSources } from './skins';
import { voxelArchive } from './voxels';

/** The texture of a downloaded skin after the client's processing. */
function processed(texture: THREE.Texture): THREE.Texture {
  const image = texture.image as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, image.width, image.height);
  clientSkin(data.data, image.width);
  context.putImageData(data, 0, 0);
  texture.dispose();
  return pixelTexture(new THREE.CanvasTexture(canvas));
}

export class ExtrasLayer {
  readonly group = new THREE.Group();
  private data?: Promise<ExtraData>;
  private readonly materials = new Map<string, Promise<THREE.Material>>();
  private seq = 0;

  /**
   * @param terrain the material of the terrain atlas, as it is now (texture packs change its map).
   * @param changed called when something is added later (a skin has come).
   */
  constructor(
    private readonly terrain: () => THREE.Material | undefined,
    private readonly changed: () => void,
  ) {}

  clear(): void {
    this.seq++;
    for (const mesh of [...this.group.children] as THREE.Mesh[]) {
      this.group.remove(mesh);
      mesh.geometry.dispose();
    }
  }

  /** Shows these extras instead of the ones shown; resolves to the mobs that are XML models (null — superseded). */
  async show(extras: readonly Extra[]): Promise<ModelInstance[] | null> {
    this.clear();
    if (extras.length === 0) return [];
    const seq = this.seq;
    const { layers, models } = buildExtras(extras, await this.load());
    if (seq !== this.seq) return null;
    const add = async ([texture, arrays]: [string, GeoArrays]) => {
      const material = texture === 'terrain' ? this.terrain() : await this.material(texture);
      if (!material || seq !== this.seq) return;
      const mesh = new THREE.Mesh(toGeometry(arrays), material);
      mesh.renderOrder = 2;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    };
    const all = [...layers];
    // Players' skins come from a server: whatever else there is does not wait for them.
    for (const layer of all.filter(([t]) => t.startsWith('head:'))) void add(layer).then(this.changed);
    await Promise.all(all.filter(([t]) => !t.startsWith('head:')).map(add));
    return seq === this.seq ? models : null;
  }

  private load(): Promise<ExtraData> {
    const json = async <T>(file: string): Promise<T> => {
      const r = await fetch(`${import.meta.env.BASE_URL}assets/${file}`);
      if (!r.ok) throw new Error(`${file}: ${r.status}`);
      return (await r.json()) as T;
    };
    const bytes = async (file: string) => {
      const r = await fetch(`${import.meta.env.BASE_URL}assets/${file}`);
      if (!r.ok) throw new Error(`${file}: ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    };
    // The client's characters and the widths of their glyphs, measured on the font picture.
    const loadFont = async () => {
      const assets = `${import.meta.env.BASE_URL}assets/`;
      const [text, picture] = await Promise.all([bytes('font.txt'), loadTexture(`${assets}fonts/default.png`)]);
      const image = picture.image as HTMLImageElement;
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.drawImage(image, 0, 0);
      picture.dispose();
      return fontOf(new TextDecoder().decode(text), context.getImageData(0, 0, image.width, image.height));
    };
    this.data ??= Promise.all([
      json<ExtraData['items']>('data/items.json'),
      json<ExtraData['mobs']>('data/mobs.json'),
      loadFont(),
      bytes('media/graph/itemdata/voxels.dat'),
    ]).then(([items, mobs, font, archive]) => ({ items, mobs, font, voxels: voxelArchive(archive) }));
    return this.data;
  }

  /** A head: the first of its skins that loads. All but the last are downloaded ones, treated as the client does. */
  private async head(urls: string[], seeThrough: boolean): Promise<THREE.Material> {
    let failed: unknown;
    for (const [i, url] of urls.entries()) {
      try {
        const loaded = await loadTexture(url);
        const map = i < urls.length - 1 ? processed(loaded) : loaded;
        const image = map.image as { width: number; height: number };
        map.repeat.y = image.width / image.height;
        return keepInTile(modelBasic({ map, alphaTest: seeThrough ? 0.5 : 0, side: THREE.DoubleSide }));
      } catch (e) {
        failed = e;
      }
    }
    throw failed;
  }

  private material(texture: string): Promise<THREE.Material | undefined> {
    let m = this.materials.get(texture);
    if (!m) {
      const assets = `${import.meta.env.BASE_URL}assets/`;
      const skins = headSources(texture, assets);
      m = skins
        ? this.head(skins, headSeeThrough(texture))
        : texture === 'color'
          ? // Voxel models: the colour of a face is all in its vertices.
            Promise.resolve(modelBasic({ side: THREE.DoubleSide }))
          : loadTexture(`${assets}${texture}`).then((map) =>
              // Double sided: sprites, text and the mirrored mob quads are seen from either side.
              keepInTile(modelBasic({ map, alphaTest: 0.1, side: THREE.DoubleSide })),
            );
      this.materials.set(texture, m);
    }
    return m.catch((e: unknown) => {
      console.warn(e);
      return undefined;
    });
  }
}
