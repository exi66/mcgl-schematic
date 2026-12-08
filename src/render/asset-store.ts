import * as THREE from 'three';
import { MODEL_NAMES } from '../blocks/pool';
import {
  loadAtlas,
  loadRunAnimation,
  loadTexture,
  makeMaterials,
  modelBasic,
  toGeometry,
  GHOST_OPACITY,
  type LoadedAtlas,
  type LoadedModel,
  type Materials,
} from './assets';
import type { AtlasMips } from './mipmaps';
import { animatePositions, buildModelGeometry, mirrorModelX, parseModel } from './model';
import { HD_MODELS, modelFile, modelPath, modelTextureUrl } from './model-textures';
import { CANVAS_FONT } from './overlays';

import { AtlasAnimator } from './texfx';

/** What the store needs from the viewer. */
export interface AssetDeps {
  requestRender(): void;
  disposed(): boolean;
  /** The "animation" display setting. */
  animate(): boolean;
  hasSchematic(): boolean;
}

/**
 * The terrain atlas (animated: its canvas is redrawn every tick), the materials and the models of the viewer, loaded
 * once and switched when the texture pack changes.
 */
export class AssetStore {
  materials?: Materials;
  readonly models = new Map<string, LoadedModel>();
  /** Animated models that have instances in the scene now. */
  readonly animatedModels = new Set<LoadedModel>();
  private animator?: AtlasAnimator;
  private atlasTexture?: THREE.CanvasTexture;
  private atlasMips?: AtlasMips;
  private animLoop = 0;
  /** Settles when the atlas and the models are loaded. */
  readonly ready: Promise<void>;

  constructor(private readonly deps: AssetDeps) {
    this.terrainGate = new Promise((resolve) => (this.openTerrainGate = resolve));
    this.ready = this.loadAssets();
  }

  /** Machines stop: every animated model goes back to its rest pose. */
  restoreModels(): void {
    for (const m of this.models.values()) {
      const a = m.animation;
      if (!a) continue;
      const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
      const col = m.geometry.getAttribute('color') as THREE.BufferAttribute;
      (pos.array as Float32Array).set(a.restPositions);
      (col.array as Float32Array).set(a.restColors);
      pos.needsUpdate = true;
      col.needsUpdate = true;
    }
  }

  private terrainUrl: string | null = null;
  private loadedTerrainUrl: string | null = null;
  /** Bumped by every setTerrainUrl: a slower, older atlas load must not overwrite a newer choice. */
  private terrainSeq = 0;
  /** Whether the models carry their HD textures (the atlas is the HD one). */
  private hdModels = false;
  /** Opened by the first setTerrainUrl, so the first atlas load already uses the saved texture pack. */
  private terrainGate!: Promise<void>;
  private openTerrainGate!: () => void;

  async loadAssets(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    // Canvas labels and stub textures use the UI font: wait for it.
    await document.fonts?.load(`bold 48px ${CANVAS_FONT}`).catch(() => undefined);
    await this.terrainGate;
    const target = this.terrainUrl ?? `${base}assets/terrain.png`;
    this.loadedTerrainUrl = target;
    const atlas = await loadAtlas(target);
    this.hdModels = atlas.hd;
    this.adoptAtlas(atlas);
    this.materials = makeMaterials(atlas.texture);
    await Promise.all(MODEL_NAMES.map((name) => this.loadModel(name)));
  }

  /** Loads a model unless it is there already (mobs made as models are loaded when a schematic has them). */
  loadModel(name: string): Promise<void> {
    let loading = this.loading.get(name);
    if (!loading) this.loading.set(name, (loading = this.readModel(name)));
    return loading;
  }

  private readonly loading = new Map<string, Promise<void>>();

  private async readModel(name: string): Promise<void> {
    const base = import.meta.env.BASE_URL;
    try {
      // "door_wood@mirror" — the model of "door_wood" mirrored along X (the right-hand version).
      const file = modelFile(name);
      const [xml, tex] = await Promise.all([
        fetch(`${base}assets/${modelPath(name)}.xml`).then((r) => {
          if (!r.ok) throw new Error(`${r.status}`);
          return r.text();
        }),
        loadTexture(modelTextureUrl(base, name, this.hdModels)),
      ]);
      const def = name.endsWith('@mirror') ? mirrorModelX(parseModel(file, xml)) : parseModel(name, xml);
      const geometry = toGeometry(buildModelGeometry(def));
      // A machine runs; a mob made as a model (a statue, a spawner) stands still.
      const animation = name.startsWith('mob:') ? undefined : await loadRunAnimation(base, name, def, geometry);
      this.models.set(name, {
        animation,
        geometry,
        material: modelBasic({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }),
        ghost: modelBasic({
          map: tex,
          transparent: true,
          opacity: GHOST_OPACITY,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      });
    } catch (e) {
      console.warn(`Модель ${name} не загрузилась:`, e);
    }
  }

  /** Switches the terrain atlas at runtime (null = built-in terrain.png). */
  async setTerrainUrl(url: string | null): Promise<void> {
    const seq = ++this.terrainSeq;
    this.terrainUrl = url;
    this.openTerrainGate();
    await this.ready;
    if (this.deps.disposed() || seq !== this.terrainSeq) return;
    const target = url ?? `${import.meta.env.BASE_URL}assets/terrain.png`;
    if (this.loadedTerrainUrl === target) return;
    let atlas: LoadedAtlas;
    try {
      atlas = await loadAtlas(target);
    } catch (e) {
      if (seq !== this.terrainSeq) return; // superseded: its error no longer matters
      throw e;
    }
    if (this.deps.disposed() || seq !== this.terrainSeq) {
      atlas.texture.dispose();
      return;
    }
    const prev = this.atlasTexture;
    const tex = atlas.texture;
    this.adoptAtlas(atlas);
    this.loadedTerrainUrl = target;
    if (atlas.hd !== this.hdModels) await this.reloadModelTextures(atlas.hd, seq);
    for (const mat of [
      this.materials!.solid,
      this.materials!.cutout,
      this.materials!.translucent,
      this.materials!.ghost,
    ]) {
      (mat as THREE.MeshBasicMaterial).map = tex;
      mat.needsUpdate = true;
    }
    prev?.dispose();
    this.deps.requestRender();
  }

  /** Swaps the textures of the models that have an HD version (after the atlas switched between standard and HD). */
  private async reloadModelTextures(hd: boolean, seq: number): Promise<void> {
    const base = import.meta.env.BASE_URL;
    await Promise.all(
      [...this.models].map(async ([name, m]) => {
        if (!HD_MODELS.has(modelFile(name))) return;
        try {
          const tex = await loadTexture(modelTextureUrl(base, name, hd));
          if (this.deps.disposed() || seq !== this.terrainSeq) {
            tex.dispose();
            return;
          }
          const prev = (m.material as THREE.MeshBasicMaterial).map;
          for (const mat of [m.material, m.ghost] as THREE.MeshBasicMaterial[]) {
            mat.map = tex;
            mat.needsUpdate = true;
          }
          prev?.dispose();
        } catch (e) {
          console.warn(`Текстура модели ${name} не загрузилась:`, e);
        }
      }),
    );
    if (!this.deps.disposed() && seq === this.terrainSeq) this.hdModels = hd;
    this.deps.requestRender();
  }

  /** Makes a loaded atlas the animated one (its canvas is what the animation loop redraws). */
  private adoptAtlas(a: LoadedAtlas): void {
    this.animator = a.animator;
    this.atlasTexture = a.texture;
    this.atlasMips = a.mips;
    this.startAnimation();
  }

  startAnimation(): void {
    cancelAnimationFrame(this.animLoop);
    const loop = (t: number) => {
      this.animLoop = requestAnimationFrame(loop);
      if (!this.deps.animate() || !this.deps.hasSchematic() || document.hidden) return;
      if (this.animator?.step(t)) {
        for (const rect of this.animator.rects) this.atlasMips!.update(...rect);
        this.atlasTexture!.needsUpdate = true;
        this.deps.requestRender();
      }
      if (this.animatedModels.size > 0) {
        for (const m of this.animatedModels) {
          const a = m.animation!;
          const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute;
          const col = m.geometry.getAttribute('color') as THREE.BufferAttribute;
          animatePositions(a.def, a.anim, t / 1000, pos.array as Float32Array, col.array as Float32Array);
          pos.needsUpdate = true;
          col.needsUpdate = true;
        }
        this.deps.requestRender();
      }
    };
    this.animLoop = requestAnimationFrame(loop);
  }

  dispose(): void {
    this.openTerrainGate();
    cancelAnimationFrame(this.animLoop);
  }
}
