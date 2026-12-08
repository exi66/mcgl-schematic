import i18next from 'i18next';
import { modelPath } from './model-textures';
import * as THREE from 'three';
import type { GeoArrays } from './mesh/geometry';
import { AtlasMips } from './mipmaps';
import { parseAnimation, type AnimDef, type ModelDef } from './model';
import { isHdAtlas } from './model-textures';
import { makeStubAtlas } from './stubs';
import { AtlasAnimator } from './texfx';

// Loading and materials of the viewer: textures, the animated atlas, the materials of terrain and models.

export const GHOST_OPACITY = 0.22;

export function loadTexture(url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(
      url,
      (t) => resolve(pixelTexture(t)),
      undefined,
      () => reject(new Error(i18next.t('errors.texture', { url }))),
    );
  });
}

export function pixelTexture<T extends THREE.Texture>(t: T): T {
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  // Like the game: colours and shading stay in gamma space (no sRGB conversion).
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * The "run" animation of a model that declares one (<model>_run.xml): the machine working, played in a loop.
 * Other animations (opening a chest or a node) need a player and are not played. Null when there is none.
 */
export async function loadRunAnimation(
  base: string,
  name: string,
  def: ModelDef,
  geometry: THREE.BufferGeometry,
): Promise<ModelAnimation | undefined> {
  if (!def.animations.includes('run')) return undefined;
  try {
    const r = await fetch(`${base}assets/${modelPath(name)}_run.xml`);
    if (!r.ok) return undefined;
    const anim = parseAnimation(await r.text());
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = geometry.getAttribute('color') as THREE.BufferAttribute;
    pos.setUsage(THREE.DynamicDrawUsage);
    col.setUsage(THREE.DynamicDrawUsage);
    return {
      def,
      anim,
      restPositions: Float32Array.from(pos.array),
      restColors: Float32Array.from(col.array),
    };
  } catch (e) {
    console.warn(`Анимация модели ${name} не загрузилась:`, e);
    return undefined;
  }
}

export function toGeometry(a: GeoArrays): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(a.uvs, 2));
  g.setAttribute('color', new THREE.BufferAttribute(a.colors, 3));
  g.setIndex(new THREE.BufferAttribute(a.indices, 1));
  g.computeBoundingSphere();
  return g;
}

export interface Materials {
  solid: THREE.Material;
  cutout: THREE.Material;
  translucent: THREE.Material;
  unknown: THREE.Material;
  ghost: THREE.Material;
  ghostUnknown: THREE.Material;
}

/** A model's looping "run" animation (the machine working) and the rest pose to go back to. */
export interface ModelAnimation {
  def: ModelDef;
  anim: AnimDef;
  restPositions: Float32Array;
  restColors: Float32Array;
}

export interface LoadedModel {
  animation?: ModelAnimation;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  ghost: THREE.Material;
}

export interface LoadedAtlas {
  hd: boolean;
  animator: AtlasAnimator;
  texture: THREE.CanvasTexture;
  mips: AtlasMips;
}

/** Loads the atlas into a canvas so animated tiles can be redrawn every tick. */
export async function loadAtlas(url: string): Promise<LoadedAtlas> {
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => {
    throw new Error(i18next.t('errors.texture', { url }));
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  // The animator first: it writes the first frame of the animated tiles.
  const animator = new AtlasAnimator(ctx);
  const mips = new AtlasMips(ctx);
  const texture = pixelTexture(new THREE.CanvasTexture(canvas));
  // Sharp texels up close, the smaller levels far away.
  texture.mipmaps = mips.levels as HTMLCanvasElement[]; // WebGL takes ImageData too; the type does not say so
  texture.minFilter = THREE.NearestMipmapLinearFilter;
  return { hd: isHdAtlas(img.width), animator, texture, mips };
}

/** Vertex-coloured, unlit material (the game shades by vertex colour). */
export const modelBasic = (p: THREE.MeshBasicMaterialParameters) =>
  new THREE.MeshBasicMaterial({ vertexColors: true, ...p });

/**
 * With antialiasing a pixel on the edge of a face may be centred outside it, and its texture coordinate then falls on the
 * neighbour tile of the atlas — far away a whole other block, seen as lines between blocks. "centroid" keeps the
 * coordinate inside the face.
 */
export function keepInTile<T extends THREE.Material>(material: T): T {
  const centroid = (chunk: string) => chunk.replace('varying vec2 vMapUv;', 'centroid varying vec2 vMapUv;');
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_pars_vertex>',
      centroid(THREE.ShaderChunk.uv_pars_vertex),
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <uv_pars_fragment>',
      centroid(THREE.ShaderChunk.uv_pars_fragment),
    );
  };
  return material;
}

/** The materials of the terrain meshes, all on one atlas texture. */
export function makeMaterials(terrain: THREE.Texture): Materials {
  const stub = pixelTexture(new THREE.CanvasTexture(makeStubAtlas()));
  const basic = modelBasic;
  const atlas = (p: THREE.MeshBasicMaterialParameters) => keepInTile(modelBasic(p));
  return {
    solid: atlas({ map: terrain, alphaTest: 0.1 }),
    cutout: atlas({ map: terrain, alphaTest: 0.5, side: THREE.DoubleSide }),
    translucent: atlas({
      map: terrain,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      alphaTest: 0.02,
    }),
    unknown: basic({ map: stub }),
    ghost: atlas({
      map: terrain,
      transparent: true,
      opacity: GHOST_OPACITY,
      depthWrite: false,
      side: THREE.DoubleSide,
      alphaTest: 0.02,
    }),
    ghostUnknown: basic({ map: stub, transparent: true, opacity: GHOST_OPACITY, depthWrite: false }),
  };
}
