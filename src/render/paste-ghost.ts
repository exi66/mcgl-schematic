import * as THREE from 'three';
import type { Clip } from '../editor/clip';
import { toGeometry, type Materials } from './assets';
import { meshRegion, type ModelInstance, type Voxels } from './mesher';
import { makeMeasureBox, type Cell } from './overlays';

/**
 * What follows the cursor, put with its corner at a cell: the paste (a clip drawn translucent, with a frame and its
 * size) or the block in hand (a clip of one cell, drawn as it will look: the way it faces must be seen).
 */
export class PasteGhost {
  private group?: THREE.Group;
  private clip: Clip | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly materials: () => Materials | undefined,
    /** Adds the instanced models of the ghost to its group, translucent or not. */
    private readonly addModels: (list: ModelInstance[], target: THREE.Object3D, translucent: boolean) => void,
    private readonly requestRender: () => void,
  ) {}

  /** Shows the clip at the cell (hidden without one); a clip of null removes the ghost. Giving the same clip only moves it. */
  show(clip: Clip | null, at?: Cell): void {
    if (clip !== this.clip) {
      this.remove();
      this.clip = clip;
      const m = this.materials();
      if (clip && m) this.build(clip, m);
    }
    if (this.group) {
      this.group.visible = at !== undefined;
      if (at) this.group.position.set(at.x, at.y, at.z);
    }
    this.requestRender();
  }

  private remove(): void {
    if (!this.group) return;
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.group = undefined;
  }

  private build(clip: Clip, m: Materials): void {
    const group = new THREE.Group();
    const W = clip.width;
    const L = clip.length;
    const v: Voxels = {
      id: (x, y, z) =>
        x < 0 || y < 0 || z < 0 || x >= W || y >= clip.height || z >= L ? 0 : clip.blocks[(y * L + z) * W + x],
      meta: (x, y, z) =>
        x < 0 || y < 0 || z < 0 || x >= W || y >= clip.height || z >= L ? 0 : clip.data[(y * L + z) * W + x],
      te: (x, y, z) =>
        x < 0 || y < 0 || z < 0 || x >= W || y >= clip.height || z >= L
          ? undefined
          : clip.records?.get((y * L + z) * W + x),
    };
    const out = meshRegion(v, { x0: 0, y0: 0, z0: 0, x1: W, y1: clip.height, z1: L });
    const single = clip.blocks.length === 1;
    for (const [part, material] of [
      [out.solid, m.solid],
      [out.cutout, m.cutout],
      [out.translucent, m.translucent],
    ] as const) {
      if (part.indices.length === 0) continue;
      const mesh = new THREE.Mesh(toGeometry(part), single ? material : m.ghost);
      mesh.renderOrder = 5;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    if (out.unknown.indices.length > 0) {
      const mesh = new THREE.Mesh(toGeometry(out.unknown), single ? m.unknown : m.ghostUnknown);
      mesh.renderOrder = 5;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    if (out.models.length > 0) this.addModels(out.models, group, !single);
    const frame = makeMeasureBox({ x: 0, y: 0, z: 0 }, { x: W - 1, y: clip.height - 1, z: L - 1 });
    // One block needs no size written over it.
    if (single) for (const o of [...frame.children]) if (o instanceof THREE.Sprite) frame.remove(o);
    group.add(frame);
    this.group = group;
    this.scene.add(group);
  }
}
