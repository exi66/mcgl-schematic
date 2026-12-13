// three.js scene for a schematic: chunked block meshes, instanced models, ghost blocks, cameras and navigation
// modes (orbit / plan / explore), slicing, floor grid, measuring and picking.

import * as THREE from 'three';
import { BLOCKS } from '../blocks/pool';
import type { Clip } from '../editor/clip';
import type { Box } from '../schematic/box';
import { SIDE_DX, SIDE_DY, SIDE_DZ } from '../schematic/sides';
import type { Schematic } from '../schematic/schematic';
import { CameraRig } from './camera-rig';
import type { GeoArrays } from './mesh/geometry';
import { meshRegion, type ModelInstance } from './mesh/mesher';
import type { Voxels } from '../schematic/voxels';
import type { Extra } from './extras/collect';
import { ExtrasLayer } from './extras/layer';
import { modelRotationDeg } from './model';

import { disposeObject, makeGrid, type Cell } from './overlays';
import { accentColor } from './theme-color';
import { Markers } from './markers';
import { PasteGhost } from './paste-ghost';
import { AssetStore } from './asset-store';
import { toGeometry } from './assets';
import { computeVisibility, voxelsOf, type Visibility } from './visibility';
import { depthOf, quadCentres, sortQuads, viewChanged, type Point } from './translucent';
import { floorCell, pickVoxel, rayAtHeight, rayHitsBox, upperPart, type PickHit } from './pick';

export type NavMode = 'orbit' | 'plan' | 'explore';
export type Axis = 'x' | 'y' | 'z';

export interface SliceState {
  enabled: boolean;
  axis: Axis;
  /** Cut position along the axis (cells ≤ value are shown). */
  value: number;
  /** Only the slice itself, with the previous one as a translucent underlay. */
  isolate: boolean;
}

export interface ViewState {
  slice: SliceState;
  /** Hidden variants ("id:meta" keys, see variantKey). */
  hidden: ReadonlySet<string>;
  /** Highlighted variant key: everything else becomes translucent. */
  highlight: string | null;
}

export interface DisplayState {
  grid: boolean;
  ortho: boolean;
  /** Viewport background colour; null — follow the theme. */
  background: string | null;
  dark: boolean;
  /** Animated textures (fluids, portal, plutonium…), 20 ticks per second like the game. */
  animate: boolean;
  /** Side labels (±X, ±Z) on the floor. */
  labels: boolean;
}

/** Camera for a link: where it stands and the point it looks at (orbit and plan: the pivot). */
export interface CameraPose {
  pos: [number, number, number];
  at: [number, number, number];
  /** Plan only: screen-up turned from −X by this many quarter turns (Q / E). */
  rot?: number;
}

const xyz = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];

const CHUNK = 32;
/** Blocks you can walk through in the explore mode. */
const PASSABLE = new Set([
  'barrier',
  'fluid',
  'redstoneWire',
  'electricWire',
  'torch',
  'lever',
  'lamp',
  'rail',
  'cross',
  'ladder',
  'vine',
  'crops',
  'lily',
  'stem',
  'fire',
  'cocoa',
  'tripwire',
  'tripwireHook',
  'none',
]);

/** After the browser has painted what is on the page now; a hidden tab paints nothing and is not waited for. */
const nextPaint = () =>
  new Promise<void>((resolve) => {
    if (document.hidden) resolve();
    else requestAnimationFrame(() => setTimeout(resolve));
  });

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly rig: CameraRig;
  private display: DisplayState = {
    grid: true,
    ortho: false,
    background: null,
    dark: false,
    animate: true,
    labels: true,
  };
  /** Frames per second over the last second (for the FPS meter). */
  fps = 0;
  private fpsFrames = 0;
  private fpsStart = 0;
  private readonly content = new THREE.Group();
  private grid?: THREE.Group;
  private readonly assets = new AssetStore({
    requestRender: () => this.requestRender(),
    disposed: () => this.disposed,
    animate: () => this.display.animate,
    hasSchematic: () => this.schematic !== undefined,
  });
  private readonly pasteGhost = new PasteGhost(
    this.scene,
    () => this.assets.materials,
    (list, target, translucent) => this.addModels(list, translucent, target),
    () => this.requestRender(),
  );
  private readonly markers = new Markers(this.scene, () => this.requestRender());
  private schematic?: Schematic;
  private state?: ViewState;
  private vis?: Uint8Array;
  private hasGhost = false;
  private frame = 0;
  private disposed = false;
  private readonly resizeObserver: ResizeObserver;
  onCameraChange?: () => void;
  onExploreLock?: (locked: boolean) => void;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';
    this.rig = new CameraRig({
      host,
      domElement: this.renderer.domElement,
      schematic: () => this.schematic,
      ortho: () => this.display.ortho,
      isSolid: (x, y, z) => this.isSolid(x, y, z),
      requestRender: () => this.requestRender(),
      cameraChanged: () => this.onCameraChange?.(),
      exploreLockChanged: (l) => this.onExploreLock?.(l),
    });
    this.scene.add(this.content, this.extras.group);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.rig.setupControls();
    this.resize();
  }

  // ── Cameras and navigation ──────────────────────────────────────────────────

  get camera(): THREE.Camera {
    return this.rig.camera;
  }

  get navMode(): NavMode {
    return this.rig.navMode;
  }

  /** Temporarily stops orbit/pan (while measuring with the left button). */
  setControlsEnabled(on: boolean): void {
    this.rig.setControlsEnabled(on);
  }

  setNavMode(mode: NavMode): void {
    this.rig.setNavMode(mode);
  }

  /** Rotates the view by 90° around the vertical axis (Q / E). */
  rotateView(dir: 1 | -1): void {
    this.rig.rotateView(dir);
  }

  /** Frames the whole schematic (reset view). */
  fit(): void {
    this.rig.fit();
  }

  /** The camera for a link; null while it stays where fit() put it. */
  cameraPose(): CameraPose | null {
    return this.rig.cameraPose();
  }

  /** Puts the camera as in a link (see cameraPose). */
  applyPose(p: CameraPose): void {
    this.rig.applyPose(p);
  }

  /** Camera position in schematic coordinates (for the explore HUD). */
  cameraPosition(): THREE.Vector3 {
    return this.rig.cameraPosition();
  }

  exploreLocked(): boolean {
    return this.rig.exploreLocked();
  }

  lockExplore(): void {
    this.rig.lockExplore();
  }

  exploreState(): { flying: boolean; speed: number } | null {
    return this.rig.exploreState();
  }

  setDisplay(d: DisplayState): void {
    const prev = this.display;
    this.display = d;
    this.renderer.setClearColor(d.background ?? (d.dark ? '#16181d' : '#dfe3ea'), 1);
    if (prev.ortho !== d.ortho) this.rig.orthoChanged(d.ortho);
    if (prev.dark !== d.dark || !this.grid) this.rebuildGrid();
    if (prev.animate && !d.animate) this.assets.restoreModels();
    this.applyGridVisibility();
    this.requestRender();
  }

  private resize(): void {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.rig.resize(w, h);
    this.requestRender();
    this.onCameraChange?.();
  }

  requestRender(): void {
    if (this.frame || this.disposed) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.sortTranslucent();
      this.renderer.render(this.scene, this.camera);
      this.countFrame();
    });
  }

  /** The view the translucent faces were last sorted for; meshes not sorted yet are sorted on the next frame. */
  private sortedFor: { eye: Point; forward: Point } = { eye: [0, 0, 0], forward: [0, 0, 0] };

  /** Draws the translucent faces from far to near (translucent.ts). */
  private sortTranslucent(): void {
    const camera = this.camera;
    camera.updateMatrixWorld();
    const eye = camera.position.toArray();
    const forward = camera.getWorldDirection(new THREE.Vector3()).toArray();
    const turned = viewChanged(eye, forward, this.sortedFor.eye, this.sortedFor.forward);
    if (turned) this.sortedFor = { eye, forward };
    for (const meshes of this.chunkMeshes.values())
      for (const mesh of meshes) {
        const data = mesh.userData as { centres?: Float32Array; middle?: Point; sorted?: boolean };
        if (!data.centres || !data.middle || (data.sorted && !turned)) continue;
        const index = (mesh as THREE.Mesh).geometry.index!;
        sortQuads(data.centres, eye, forward, index.array as Uint32Array);
        index.needsUpdate = true;
        data.sorted = true;
        // Farther chunks first, within the translucent order (3 … 4).
        const depth = depthOf(data.middle, eye, forward);
        mesh.renderOrder = 3.5 - Math.atan(depth / 100) / Math.PI;
      }
  }

  private countFrame(): void {
    const now = performance.now();
    if (!this.fpsStart) this.fpsStart = now;
    this.fpsFrames++;
    if (now - this.fpsStart >= 1000) {
      this.fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsStart));
      this.fpsFrames = 0;
      this.fpsStart = now;
    }
  }

  // ── Assets and meshes ───────────────────────────────────────────────────────

  /** Switches the terrain atlas at runtime (null = built-in terrain.png). */
  setTerrainUrl(url: string | null): Promise<void> {
    return this.assets.setTerrainUrl(url);
  }

  /** The schematic being put on the screen; settled, it is drawn. */
  private showing?: Promise<void>;

  /** Sets a new schematic and frames it; resolves when its blocks are in the scene. */
  setSchematic(s: Schematic, state: ViewState): Promise<void> {
    this.schematic = s;
    this.state = state;
    this.markers.clearPluginOverlays();
    this.setMeasure(null);
    this.setSelected(null);
    const showing = this.show(s).finally(() => {
      if (this.showing === showing) this.showing = undefined;
    });
    this.showing = showing;
    return showing;
  }

  private async show(s: Schematic): Promise<void> {
    await this.assets.ready;
    // Meshing holds the thread: let the page paint first (the loader must be there while it runs).
    await nextPaint();
    // another schematic was set meanwhile: it is shown by its own call
    if (this.disposed || this.schematic !== s) return;
    this.rebuildGrid();
    this.rebuild();
    this.fit();
  }

  /** Re-meshes for a new view state. */
  async update(state: ViewState): Promise<void> {
    this.state = state;
    // a schematic on its way is drawn with the latest state
    if (this.showing) return this.showing;
    await this.assets.ready;
    if (this.disposed || !this.schematic) return;
    this.rebuild();
  }

  private rebuildGrid(): void {
    if (this.grid) {
      this.scene.remove(this.grid);
      disposeObject(this.grid);
      this.grid = undefined;
    }
    if (!this.schematic) return;
    this.grid = makeGrid(
      this.schematic.width,
      this.schematic.length,
      this.display.dark,
      accentColor(this.display.dark),
    );
    this.scene.add(this.grid);
    this.applyGridVisibility();
    this.requestRender();
  }

  private applyGridVisibility(): void {
    if (!this.grid) return;
    this.grid.getObjectByName('lines')!.visible = this.display.grid;
    this.grid.getObjectByName('labels')!.visible = this.display.labels;
    this.requestRender();
  }

  private voxels(want: Visibility): Voxels {
    return voxelsOf(this.schematic!, this.vis!, want);
  }

  private isSolid(x: number, y: number, z: number): boolean {
    const s = this.schematic;
    const vis = this.vis;
    if (!s || !vis) return false;
    if (x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return false;
    let i = (y * s.length + z) * s.width + x;
    if (upperPart(s, x, y, z)) i -= s.width * s.length;
    if (vis[i] !== 1) return false;
    const d = BLOCKS.get(s.blocks[i]);
    return !d || !PASSABLE.has(d.render);
  }

  private clearContent(): void {
    this.assets.animatedModels.clear();
    this.chunkMeshes.clear();
    this.chunkModels.clear();
    this.chunkExtras.clear();
    this.extras.clear();
    this.modelMeshes = [];
    for (const obj of [...this.content.children]) {
      this.content.remove(obj);
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      else if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    }
  }

  /** The meshes of each chunk (by "cx,cz") and the models standing in it, so that a chunk can be rebuilt alone. */
  private chunkMeshes = new Map<string, THREE.Object3D[]>();
  private chunkModels = new Map<string, { normal: ModelInstance[]; ghost: ModelInstance[] }>();
  private chunkExtras = new Map<string, Extra[]>();
  private readonly extras = new ExtrasLayer(
    () => this.assets.materials?.cutout,
    () => this.requestRender(),
  );
  /** The instanced meshes of the models (all chunks together). */
  private modelMeshes: THREE.Object3D[] = [];

  private disposeObject(obj: THREE.Object3D): void {
    this.content.remove(obj);
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    else if (obj instanceof THREE.Mesh) obj.geometry.dispose();
  }

  private rebuild(): void {
    const s = this.schematic!;
    const { vis, hasGhost } = computeVisibility(s, this.state!);
    this.vis = vis;
    this.hasGhost = hasGhost;
    this.clearContent();
    const normal = this.voxels(1);
    const ghost = hasGhost ? this.voxels(2) : null;
    for (let cz = 0; cz < s.length; cz += CHUNK)
      for (let cx = 0; cx < s.width; cx += CHUNK) this.meshChunk(cx, cz, normal, ghost);
    this.rebuildModels();
    this.requestRender();
  }

  /** Meshes one chunk (its corner column) and keeps its meshes and models. */
  private meshChunk(cx: number, cz: number, normal: Voxels, ghost: Voxels | null): void {
    const s = this.schematic!;
    const m = this.assets.materials!;
    const key = `${cx},${cz}`;
    const meshes: THREE.Object3D[] = [];
    const add = (a: GeoArrays, mat: THREE.Material, order: number) => {
      if (a.indices.length === 0) return;
      const mesh = new THREE.Mesh(toGeometry(a), mat);
      mesh.renderOrder = order;
      mesh.matrixAutoUpdate = false;
      this.content.add(mesh);
      meshes.push(mesh);
      return mesh;
    };
    const region = {
      x0: cx,
      y0: 0,
      z0: cz,
      x1: Math.min(s.width, cx + CHUNK),
      y1: s.height,
      z1: Math.min(s.length, cz + CHUNK),
    };
    const a = meshRegion(normal, region);
    add(a.solid, m.solid, 0);
    add(a.unknown, m.unknown, 0);
    add(a.cutout, m.cutout, 1);
    const glass = add(a.translucent, m.translucent, 3);
    if (glass)
      glass.userData = {
        centres: quadCentres(a.translucent.positions),
        middle: [(region.x0 + region.x1) / 2, s.height / 2, (region.z0 + region.z1) / 2],
      };
    const models = { normal: a.models, ghost: [] as ModelInstance[] };
    if (ghost) {
      const b = meshRegion(ghost, region);
      for (const part of [b.solid, b.cutout, b.translucent]) add(part, m.ghost, 4);
      add(b.unknown, m.ghostUnknown, 4);
      models.ghost = b.models;
    }
    this.chunkMeshes.set(key, meshes);
    this.chunkModels.set(key, models);
    this.chunkExtras.set(key, a.extras);
  }

  /** The instanced meshes of all models, from the models of every chunk. */
  private rebuildModels(): void {
    for (const obj of this.modelMeshes) this.disposeObject(obj);
    this.modelMeshes = [];
    this.assets.animatedModels.clear();
    const normal: ModelInstance[] = [];
    const ghost: ModelInstance[] = [];
    for (const c of this.chunkModels.values()) {
      normal.push(...c.normal);
      ghost.push(...c.ghost);
    }
    this.addModels(normal, false);
    if (ghost.length > 0) this.addModels(ghost, true);
    void this.showExtras();
  }

  /** Counts the calls of `showExtras`: a slower, older one must not add its mobs to a newer scene. */
  private extrasSeq = 0;

  /** What the tile entities add; their data loads on first use, and mobs made as models join the models. */
  private async showExtras(): Promise<void> {
    const seq = ++this.extrasSeq;
    const all = [...this.chunkExtras.values()].flat();
    const mobs = await this.extras.show(all);
    if (!mobs) return;
    await Promise.all(mobs.map((m) => this.assets.loadModel(m.model)));
    if (this.disposed || seq !== this.extrasSeq) return;
    this.addModels(mobs, false);
    this.requestRender();
  }

  /**
   * The blocks of a box (cells, both corners inclusive) were changed in the schematic: re-meshes the chunks around it
   * (a block shapes its neighbours) and the models. Cheap compared with a rebuild of everything.
   */
  refreshBox(box: Box): void {
    const s = this.schematic;
    if (!s || !this.state || !this.assets.materials) return;
    const { vis, hasGhost } = computeVisibility(s, this.state!);
    this.vis = vis;
    if (hasGhost !== this.hasGhost) {
      // The ghost layer appeared or went away: everything is drawn anew.
      this.rebuild();
      return;
    }
    const normal = this.voxels(1);
    const ghost = hasGhost ? this.voxels(2) : null;
    const m = 2; // a block reads the neighbours up to two cells away
    const cx0 = Math.floor(Math.max(0, box.x0 - m) / CHUNK) * CHUNK;
    const cx1 = Math.floor(Math.min(s.width - 1, box.x1 + m) / CHUNK) * CHUNK;
    const cz0 = Math.floor(Math.max(0, box.z0 - m) / CHUNK) * CHUNK;
    const cz1 = Math.floor(Math.min(s.length - 1, box.z1 + m) / CHUNK) * CHUNK;
    for (let cz = cz0; cz <= cz1; cz += CHUNK)
      for (let cx = cx0; cx <= cx1; cx += CHUNK) {
        for (const obj of this.chunkMeshes.get(`${cx},${cz}`) ?? []) this.disposeObject(obj);
        this.meshChunk(cx, cz, normal, ghost);
      }
    this.rebuildModels();
    this.requestRender();
  }

  private addModels(list: ModelInstance[], ghost: boolean, target: THREE.Object3D = this.content): void {
    const byModel = new Map<string, ModelInstance[]>();
    for (const inst of list) {
      const arr = byModel.get(inst.model) ?? [];
      arr.push(inst);
      byModel.set(inst.model, arr);
    }
    const mtx = new THREE.Matrix4();
    const rot = new THREE.Matrix4();
    for (const [name, arr] of byModel) {
      const model = this.assets.models.get(name);
      if (!model) continue;
      const mesh = new THREE.InstancedMesh(model.geometry, ghost ? model.ghost : model.material, arr.length);
      arr.forEach((inst, i) => {
        // glTranslate(x + 0.5, y, z + 0.5) then glRotatef(angle, 0, 1, 0).
        rot.makeRotationY(THREE.MathUtils.degToRad(inst.angle ?? modelRotationDeg(inst.rotation)));
        if (inst.scale) rot.scale(new THREE.Vector3(inst.scale, inst.scale, inst.scale));
        mtx.makeTranslation(inst.x + 0.5 + (inst.dx ?? 0), inst.y, inst.z + 0.5 + (inst.dz ?? 0)).multiply(rot);
        mesh.setMatrixAt(i, mtx);
      });
      mesh.renderOrder = ghost ? 4 : 1;
      mesh.computeBoundingSphere();
      if (model.animation) {
        // Parts move: the box computed from the rest pose may not hold.
        mesh.frustumCulled = false;
        this.assets.animatedModels.add(model);
      }
      target.add(mesh);
      if (target === this.content) this.modelMeshes.push(mesh);
    }
  }

  // ── Picking, hover, selection, measuring ───────────────────────────────────

  /**
   * Visible block under a canvas point (client coordinates); in explore mode — at the screen centre. The upper part of a
   * tall block is that block.
   */
  pick(clientX: number, clientY: number): PickHit | null {
    const hit = this.pickRay(clientX, clientY);
    return hit && upperPart(this.schematic!, hit.x, hit.y, hit.z) ? { ...hit, y: hit.y - 1 } : hit;
  }

  /** The first filled cell under a canvas point, upper parts of tall blocks included. */
  private pickRay(clientX: number, clientY: number): PickHit | null {
    const s = this.schematic;
    const vis = this.vis;
    if (!s || !vis) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc =
      this.navMode === 'explore' && this.exploreLocked()
        ? new THREE.Vector2(0, 0)
        : new THREE.Vector2(
            ((clientX - rect.left) / rect.width) * 2 - 1,
            -((clientY - rect.top) / rect.height) * 2 + 1,
          );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    let o = ray.ray.origin;
    const d = ray.ray.direction;
    // Orthographic rays start at the near plane, possibly inside the build: back them off.
    if ((this.camera as THREE.OrthographicCamera).isOrthographicCamera) o = o.clone().addScaledVector(d, -1000);
    const W = s.width,
      L = s.length;
    return pickVoxel(
      [o.x, o.y, o.z],
      [d.x, d.y, d.z],
      [s.width, s.height, s.length],
      (x, y, z) => vis[(y * L + z) * W + x] === 1 || (upperPart(s, x, y, z) && vis[((y - 1) * L + z) * W + x] === 1),
      5000,
    );
  }

  /**
   * The cell a block would be put in when the user points at the canvas: the one next to the face under the cursor, or,
   * with nothing under it, the cell of the floor (y = 0) there. Null outside the schematic.
   */
  pickPlace(clientX: number, clientY: number): Cell | null {
    const s = this.schematic;
    if (!s) return null;
    // Next to the face that was pointed at, the upper part of a tall block included.
    const hit = this.pickRay(clientX, clientY);
    if (hit) {
      if (hit.side < 0) return null;
      const c = { x: hit.x + SIDE_DX[hit.side], y: hit.y + SIDE_DY[hit.side], z: hit.z + SIDE_DZ[hit.side] };
      return c.x < 0 || c.y < 0 || c.z < 0 || c.x >= s.width || c.y >= s.height || c.z >= s.length ? null : c;
    }
    return this.pickFloor(clientX, clientY);
  }

  /** Whether the ray through a canvas point passes through the box of cells (both corners inclusive). */
  rayHitsBox(clientX: number, clientY: number, box: Box): boolean {
    const { o, d } = this.rayAt(clientX, clientY);
    return rayHitsBox(xyz(o), xyz(d), box);
  }

  /** Where the ray through a canvas point crosses the horizontal plane at height `y` (x and z in cells, fractional). */
  pickPlaneAt(clientX: number, clientY: number, y: number): { x: number; z: number } | null {
    const { o, d } = this.rayAt(clientX, clientY);
    return rayAtHeight(xyz(o), xyz(d), y);
  }

  private rayAt(clientX: number, clientY: number): { o: THREE.Vector3; d: THREE.Vector3 } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    return { o: ray.ray.origin.clone(), d: ray.ray.direction.clone() };
  }

  /** The block under a canvas point, or the cell of the floor there: the editor selects empty places too. */
  pickCell(clientX: number, clientY: number): Cell | null {
    return this.pick(clientX, clientY) ?? this.pickFloor(clientX, clientY);
  }

  /** The cell of the floor (y = 0) under a canvas point; null outside the schematic or when the ray misses it. */
  private pickFloor(clientX: number, clientY: number): Cell | null {
    const s = this.schematic;
    if (!s) return null;
    const { o, d } = this.rayAt(clientX, clientY);
    return floorCell(xyz(o), xyz(d), s);
  }

  /**
   * Shows a clip as a translucent ghost with its corner at the cell (the paste that follows the cursor); null — removes
   * it. Giving the same clip again only moves it.
   */
  setPasteGhost(clip: Clip | null, at?: Cell): void {
    this.pasteGhost.show(clip, at);
  }

  setHover(pos: Cell | null): void {
    this.markers.setHover(pos, this.heightAt(pos));
  }

  setSelected(pos: Cell | null): void {
    this.markers.setSelected(pos, this.heightAt(pos));
  }

  /** How many cells the block at a cell takes upwards. */
  private heightAt(pos: Cell | null): number {
    const s = this.schematic;
    if (!s || !pos || pos.y + 1 >= s.height) return 1;
    return upperPart(s, pos.x, pos.y + 1, pos.z) ? 2 : 1;
  }

  /** Box between two cells with its dimensions, or null to clear. */
  setMeasure(a: Cell | null, b?: Cell | null): void {
    this.markers.setMeasure(a, b);
  }

  /** A plugin's 3D layer: shows, replaces or (null) removes the object under the plugin's key. */
  setPluginOverlay(key: string, object: THREE.Object3D | null): void {
    this.markers.setPluginOverlay(key, object);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.assets.dispose();
    this.resizeObserver.disconnect();
    this.rig.dispose();
    this.clearContent();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
