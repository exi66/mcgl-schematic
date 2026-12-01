// three.js scene for a schematic: chunked block meshes, instanced models, ghost blocks, cameras and navigation
// modes (orbit / plan / explore), slicing, floor grid, measuring and picking.

import i18next from 'i18next';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BLOCKS, MODEL_NAMES, variantKey } from '../blocks/pool';
import type { Clip } from '../editor/clip';
import type { Schematic } from '../schematic/schematic';
import { ExploreControls } from './explore';
import type { GeoArrays } from './geometry';
import { meshRegion, type ModelInstance, type Voxels } from './mesher';
import {
  animatePositions,
  buildModelGeometry,
  mirrorModelX,
  modelRotationDeg,
  parseAnimation,
  parseModel,
  type AnimDef,
  type ModelDef,
} from './model';
import { HD_MODELS, isHdAtlas, modelFile, modelTextureUrl } from './model-textures';
import { CANVAS_FONT, disposeObject, makeGrid, makeMeasureBox, type Cell } from './overlays';
import { accentColor, accentHoverColor } from './theme-color';
import { pickVoxel, type PickHit } from './pick';
import { makeStubAtlas } from './stubs';
import { AtlasAnimator } from './texfx';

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

type Visibility = 0 | 1 | 2; // hidden, normal, ghost

const UP = new THREE.Vector3(0, 1, 0);
/** Plan view, as the map of the game and the Mapart preview: screen up = −Z (north), right = +X, down = +Z. */
const PLAN_UP = new THREE.Vector3(0, 0, -1);
const xyz = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];

const CHUNK = 32;
const GHOST_OPACITY = 0.22;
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

function loadTexture(url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(
      url,
      (t) => resolve(pixelTexture(t)),
      undefined,
      () => reject(new Error(i18next.t('errors.texture', { url }))),
    );
  });
}

function pixelTexture<T extends THREE.Texture>(t: T): T {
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
async function loadRunAnimation(
  base: string,
  name: string,
  def: ModelDef,
  geometry: THREE.BufferGeometry,
): Promise<ModelAnimation | undefined> {
  if (!def.animations.includes('run')) return undefined;
  const short = name.split('/').pop();
  try {
    const r = await fetch(`${base}assets/models/${name}/${short}_run.xml`);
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

function toGeometry(a: GeoArrays): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(a.uvs, 2));
  g.setAttribute('color', new THREE.BufferAttribute(a.colors, 3));
  g.setIndex(new THREE.BufferAttribute(a.indices, 1));
  g.computeBoundingSphere();
  return g;
}

interface Materials {
  solid: THREE.Material;
  cutout: THREE.Material;
  translucent: THREE.Material;
  unknown: THREE.Material;
  ghost: THREE.Material;
  ghostUnknown: THREE.Material;
}

/** A model's looping "run" animation (the machine working) and the rest pose to go back to. */
interface ModelAnimation {
  def: ModelDef;
  anim: AnimDef;
  restPositions: Float32Array;
  restColors: Float32Array;
}

interface LoadedModel {
  animation?: ModelAnimation;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  ghost: THREE.Material;
}

interface LoadedAtlas {
  hd: boolean;
  animator: AtlasAnimator;
  texture: THREE.CanvasTexture;
}

export class Viewer {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly persp: THREE.PerspectiveCamera;
  private readonly orbitOrtho: THREE.OrthographicCamera;
  private readonly plan: THREE.OrthographicCamera;
  private controls?: OrbitControls;
  private explore?: ExploreControls;
  private mode: NavMode = 'orbit';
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
  private animator?: AtlasAnimator;
  private atlasTexture?: THREE.CanvasTexture;
  private animLoop = 0;
  private readonly content = new THREE.Group();
  private grid?: THREE.Group;
  private measureObj?: THREE.Group;
  private selectObj?: THREE.LineSegments;
  private hoverBox?: THREE.LineSegments;
  private hoverCell: Cell | null = null;
  private selectedCell: Cell | null = null;
  private materials?: Materials;
  private models = new Map<string, LoadedModel>();
  /** Animated models that have instances in the scene now. */
  private animatedModels = new Set<LoadedModel>();
  private ready: Promise<void>;
  private schematic?: Schematic;
  private state?: ViewState;
  private vis?: Uint8Array;
  private hasGhost = false;
  private frame = 0;
  private loop = 0;
  private lastTime = 0;
  private disposed = false;
  /** The camera is where fit() put it (not moved since): links leave it out. */
  private atFit = false;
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
    this.persp = new THREE.PerspectiveCamera(60, 1, 0.05, 5000);
    this.orbitOrtho = new THREE.OrthographicCamera(-10, 10, 10, -10, -5000, 5000);
    this.plan = new THREE.OrthographicCamera(-10, 10, 10, -10, -5000, 5000);
    this.scene.add(this.content);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.setupControls();
    this.resize();
    this.terrainGate = new Promise((resolve) => (this.openTerrainGate = resolve));
    this.ready = this.loadAssets();
  }

  // ── Cameras and navigation ──────────────────────────────────────────────────

  get camera(): THREE.Camera {
    if (this.mode === 'plan') return this.plan;
    if (this.mode === 'orbit' && this.display.ortho) return this.orbitOrtho;
    return this.persp;
  }

  get navMode(): NavMode {
    return this.mode;
  }

  private setupControls(): void {
    this.controls?.dispose();
    this.controls = undefined;
    this.explore?.dispose();
    this.explore = undefined;
    cancelAnimationFrame(this.loop);
    this.loop = 0;
    if (this.mode === 'explore') {
      const ex = new ExploreControls(this.persp, this.renderer.domElement, {
        solid: (x, y, z) => this.isSolid(x, y, z),
        floorY: 0,
      });
      // Mouse look changes only the rotation: redraw right away, not just when the player moves.
      ex.onChange = () => {
        this.atFit = false;
        this.requestRender();
        this.onCameraChange?.();
      };
      ex.onLockChange = (l) => this.onExploreLock?.(l);
      this.explore = ex;
      this.lastTime = performance.now();
      const tick = (t: number) => {
        this.loop = requestAnimationFrame(tick);
        const dt = (t - this.lastTime) / 1000;
        this.lastTime = t;
        if (ex.update(dt)) this.requestRender();
      };
      this.loop = requestAnimationFrame(tick);
      return;
    }
    const cam = this.camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    const c = new OrbitControls(cam, this.renderer.domElement);
    c.enableDamping = false;
    c.screenSpacePanning = true;
    c.zoomToCursor = true;
    if (this.mode === 'plan') {
      c.enableRotate = false;
      c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
      c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    } else {
      c.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    }
    c.addEventListener('change', () => {
      this.atFit = false;
      this.requestRender();
      this.onCameraChange?.();
    });
    this.controls = c;
  }

  /** Temporarily stops orbit/pan (while measuring with the left button). */
  setControlsEnabled(on: boolean): void {
    if (this.controls) this.controls.enabled = on;
  }

  setNavMode(mode: NavMode): void {
    if (mode === this.mode) return;
    const prev = this.mode;
    const prevCam = this.camera;
    const prevTarget = this.controls?.target.clone();
    this.mode = mode;
    this.atFit = false; // fit() below sets it again
    if (mode === 'explore') {
      // Start from where the orbit camera looked from.
      this.persp.position.copy(prevCam.position);
      this.persp.quaternion.copy(prevCam.quaternion);
      if (prev === 'plan' && this.schematic) {
        const s = this.schematic;
        this.persp.position.set(-4, s.height + 4, s.length / 2);
        this.persp.lookAt(s.width / 2, 0, s.length / 2);
      }
      this.persp.updateMatrixWorld();
      this.setupControls();
      this.explore!.placeFromCamera();
      this.explore!.lock();
    } else {
      this.setupControls();
      if (mode === 'orbit' && prev === 'explore' && this.schematic) {
        // Keep the explore viewpoint, orbit around the build centre.
        const s = this.schematic;
        this.controls!.target.set(s.width / 2, s.height / 2, s.length / 2);
        this.syncOrthoFromPersp();
        this.controls!.update();
      } else if (mode === 'orbit' && prevTarget) {
        this.controls!.target.copy(prevTarget);
        this.controls!.update();
      } else {
        this.fit();
      }
    }
    this.requestRender();
    this.onCameraChange?.();
  }

  setDisplay(d: DisplayState): void {
    const prev = this.display;
    this.display = d;
    this.renderer.setClearColor(d.background ?? (d.dark ? '#16181d' : '#dfe3ea'), 1);
    if (prev.ortho !== d.ortho && this.mode === 'orbit') {
      if (d.ortho) this.syncOrthoFromPersp();
      else this.syncPerspFromOrtho();
      const target = this.controls?.target.clone();
      this.setupControls();
      if (target) {
        this.controls!.target.copy(target);
        this.controls!.update();
      }
    }
    if (prev.dark !== d.dark || !this.grid) this.rebuildGrid();
    if (prev.dark !== d.dark && this.selectObj)
      (this.selectObj.material as THREE.LineBasicMaterial).color.copy(accentColor(d.dark));
    if (prev.animate && !d.animate) this.restoreModels();
    this.applyGridVisibility();
    this.requestRender();
  }

  /** Machines stop: every animated model goes back to its rest pose. */
  private restoreModels(): void {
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

  private syncOrthoFromPersp(): void {
    const target = this.controls?.target ?? new THREE.Vector3();
    const dist = this.persp.position.distanceTo(target);
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2));
    const aspect = this.aspect();
    const o = this.orbitOrtho;
    o.position.copy(this.persp.position);
    o.quaternion.copy(this.persp.quaternion);
    o.zoom = 1;
    o.top = halfH;
    o.bottom = -halfH;
    o.left = -halfH * aspect;
    o.right = halfH * aspect;
    o.updateProjectionMatrix();
  }

  private syncPerspFromOrtho(): void {
    const target = this.controls?.target ?? new THREE.Vector3();
    const o = this.orbitOrtho;
    const halfH = (o.top - o.bottom) / 2 / o.zoom;
    const dist = halfH / Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2));
    const dir = o.position.clone().sub(target).normalize();
    this.persp.position.copy(target).addScaledVector(dir, dist);
    this.persp.lookAt(target);
  }

  /** Rotates the view by 90° around the vertical axis (Q / E). */
  rotateView(dir: 1 | -1): void {
    const c = this.controls;
    if (!c) return;
    const angle = (dir * Math.PI) / 2;
    if (this.mode === 'plan') {
      this.plan.up.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      this.plan.lookAt(c.target.x, 0, c.target.z);
    } else {
      const cam = this.camera;
      const offset = cam.position
        .clone()
        .sub(c.target)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      cam.position.copy(c.target).add(offset);
      cam.lookAt(c.target);
    }
    c.update();
    this.requestRender();
    this.onCameraChange?.();
  }

  /** Frames the whole schematic (reset view). */
  fit(): void {
    const s = this.schematic;
    if (!s) return;
    const center = new THREE.Vector3(s.width / 2, s.height / 2, s.length / 2);
    const radius = Math.hypot(s.width, s.height, s.length) / 2;
    const aspect = this.aspect();
    if (this.mode === 'explore') {
      this.persp.position.set(center.x - radius * 1.2, s.height + radius * 0.6, center.z);
      this.persp.lookAt(center);
      this.explore?.placeFromCamera();
    } else if (this.mode === 'plan') {
      // Plan: screen up = −Z, screen right = +X, as on the game map. A rotation, not a mirror.
      this.plan.up.copy(PLAN_UP);
      this.plan.position.set(center.x, s.height + 100, center.z);
      this.plan.lookAt(center.x, 0, center.z);
      // The screen's height is the length (Z), its width is the width (X).
      const half = Math.max(s.length / 2, s.width / 2 / aspect) * 1.1;
      this.plan.zoom = 1;
      this.plan.top = half;
      this.plan.bottom = -half;
      this.plan.left = -half * aspect;
      this.plan.right = half * aspect;
      this.plan.updateProjectionMatrix();
      this.controls?.target.set(center.x, 0, center.z);
    } else {
      const fovRad = THREE.MathUtils.degToRad(this.persp.fov / 2);
      const dist = (radius / Math.sin(Math.min(fovRad, Math.atan(Math.tan(fovRad) * aspect)))) * 1.02;
      // From the −X side (map "up"), slightly from above.
      const dir = new THREE.Vector3(-1, 0.9, 0.55).normalize();
      this.persp.position.copy(center).addScaledVector(dir, dist);
      this.persp.near = Math.max(0.05, dist / 2000);
      this.persp.far = dist * 20;
      this.persp.updateProjectionMatrix();
      this.persp.lookAt(center);
      this.controls?.target.copy(center);
      if (this.display.ortho) this.syncOrthoFromPersp();
    }
    this.controls?.update();
    this.atFit = true;
    this.requestRender();
    this.onCameraChange?.();
  }

  /** The camera for a link; null while it stays where fit() put it. */
  cameraPose(): CameraPose | null {
    if (this.atFit || !this.schematic) return null;
    const fovTan = Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2));
    if (this.mode === 'explore') {
      const dir = this.persp.getWorldDirection(new THREE.Vector3());
      return { pos: xyz(this.persp.position), at: xyz(this.persp.position.clone().add(dir)) };
    }
    const target = this.controls?.target ?? new THREE.Vector3();
    if (this.mode === 'plan') {
      // As the perspective camera straight above that would show the same area.
      const halfH = (this.plan.top - this.plan.bottom) / 2 / this.plan.zoom;
      let rot = 0;
      for (let k = 1; k < 4; k++) {
        const up = PLAN_UP.clone().applyAxisAngle(UP, (k * Math.PI) / 2);
        if (up.dot(this.plan.up) > 0.5) rot = k;
      }
      return { pos: [target.x, target.y + halfH / fovTan, target.z], at: xyz(target), rot };
    }
    if (this.camera === this.orbitOrtho) {
      const o = this.orbitOrtho;
      const dist = (o.top - o.bottom) / 2 / o.zoom / fovTan;
      const dir = o.position.clone().sub(target).normalize();
      return { pos: xyz(target.clone().addScaledVector(dir, dist)), at: xyz(target) };
    }
    return { pos: xyz(this.persp.position), at: xyz(target) };
  }

  /** Puts the camera as in a link (see cameraPose). */
  applyPose(p: CameraPose): void {
    const s = this.schematic;
    if (!s) return;
    const pos = new THREE.Vector3(...p.pos);
    const at = new THREE.Vector3(...p.at);
    const dist = Math.max(0.1, pos.distanceTo(at));
    const fovTan = Math.tan(THREE.MathUtils.degToRad(this.persp.fov / 2));
    if (this.mode === 'explore') {
      this.persp.position.copy(pos);
      this.persp.lookAt(at);
      this.persp.updateMatrixWorld();
      this.explore?.placeFromCamera();
    } else if (this.mode === 'plan') {
      const halfH = dist * fovTan;
      const aspect = this.aspect();
      this.plan.up.copy(PLAN_UP).applyAxisAngle(UP, ((p.rot ?? 0) * Math.PI) / 2);
      this.plan.position.set(at.x, s.height + 100, at.z);
      this.plan.lookAt(at.x, 0, at.z);
      this.plan.zoom = 1;
      this.plan.top = halfH;
      this.plan.bottom = -halfH;
      this.plan.left = -halfH * aspect;
      this.plan.right = halfH * aspect;
      this.plan.updateProjectionMatrix();
      this.controls?.target.set(at.x, 0, at.z);
    } else {
      this.persp.position.copy(pos);
      this.persp.near = Math.max(0.05, dist / 2000);
      this.persp.far = Math.max(dist, Math.hypot(s.width, s.height, s.length)) * 20;
      this.persp.updateProjectionMatrix();
      this.persp.lookAt(at);
      this.controls?.target.copy(at);
      if (this.display.ortho) this.syncOrthoFromPersp();
    }
    this.controls?.update();
    this.atFit = false;
    this.requestRender();
    this.onCameraChange?.();
  }

  private aspect(): number {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    return w / h;
  }

  private resize(): void {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    for (const o of [this.orbitOrtho, this.plan]) {
      const halfH = (o.top - o.bottom) / 2;
      o.left = -halfH * (w / h);
      o.right = halfH * (w / h);
      o.updateProjectionMatrix();
    }
    this.requestRender();
    this.onCameraChange?.();
  }

  requestRender(): void {
    if (this.frame || this.disposed) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.renderer.render(this.scene, this.camera);
      this.countFrame();
    });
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

  /** Camera position in schematic coordinates (for the explore HUD). */
  cameraPosition(): THREE.Vector3 {
    return this.camera.position.clone();
  }

  exploreLocked(): boolean {
    return this.explore?.isLocked ?? false;
  }

  lockExplore(): void {
    this.explore?.lock();
  }

  exploreState(): { flying: boolean; speed: number } | null {
    return this.explore ? { flying: this.explore.flying, speed: this.explore.flySpeed } : null;
  }

  // ── Assets and meshes ───────────────────────────────────────────────────────

  private terrainUrl: string | null = null;
  private loadedTerrainUrl: string | null = null;
  /** Bumped by every setTerrainUrl: a slower, older atlas load must not overwrite a newer choice. */
  private terrainSeq = 0;
  /** Whether the models carry their HD textures (the atlas is the HD one). */
  private hdModels = false;
  /** Opened by the first setTerrainUrl, so the first atlas load already uses the saved texture pack. */
  private terrainGate!: Promise<void>;
  private openTerrainGate!: () => void;

  private async loadAssets(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    // Canvas labels and stub textures use the UI font: wait for it.
    await document.fonts?.load(`bold 48px ${CANVAS_FONT}`).catch(() => undefined);
    await this.terrainGate;
    const target = this.terrainUrl ?? `${base}assets/terrain.png`;
    this.loadedTerrainUrl = target;
    const atlas = await this.loadAtlas(target);
    this.hdModels = atlas.hd;
    this.adoptAtlas(atlas);
    const terrain = atlas.texture;
    const stub = pixelTexture(new THREE.CanvasTexture(makeStubAtlas()));
    const basic = (p: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ vertexColors: true, ...p });
    this.materials = {
      solid: basic({ map: terrain, alphaTest: 0.1 }),
      cutout: basic({ map: terrain, alphaTest: 0.5, side: THREE.DoubleSide }),
      translucent: basic({
        map: terrain,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        alphaTest: 0.02,
      }),
      unknown: basic({ map: stub }),
      ghost: basic({
        map: terrain,
        transparent: true,
        opacity: GHOST_OPACITY,
        depthWrite: false,
        side: THREE.DoubleSide,
        alphaTest: 0.02,
      }),
      ghostUnknown: basic({ map: stub, transparent: true, opacity: GHOST_OPACITY, depthWrite: false }),
    };
    await Promise.all(
      MODEL_NAMES.map(async (name) => {
        try {
          // "door_wood@mirror" — the model of "door_wood" mirrored along X (the right-hand version).
          const file = modelFile(name);
          const [xml, tex] = await Promise.all([
            // "factory/node-1" → models/factory/node-1/node-1.xml (as the client lays out its models).
            fetch(`${base}assets/models/${file}/${file.split('/').pop()}.xml`).then((r) => {
              if (!r.ok) throw new Error(`${r.status}`);
              return r.text();
            }),
            loadTexture(modelTextureUrl(base, name, this.hdModels)),
          ]);
          const def = name.endsWith('@mirror') ? mirrorModelX(parseModel(file, xml)) : parseModel(name, xml);
          const geometry = toGeometry(buildModelGeometry(def));
          const animation = await loadRunAnimation(base, name, def, geometry);
          this.models.set(name, {
            animation,
            geometry,
            material: basic({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }),
            ghost: basic({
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
      }),
    );
  }

  /** Switches the terrain atlas at runtime (null = built-in terrain.png). */
  async setTerrainUrl(url: string | null): Promise<void> {
    const seq = ++this.terrainSeq;
    this.terrainUrl = url;
    this.openTerrainGate();
    await this.ready;
    if (this.disposed || seq !== this.terrainSeq) return;
    const target = url ?? `${import.meta.env.BASE_URL}assets/terrain.png`;
    if (this.loadedTerrainUrl === target) return;
    let atlas: LoadedAtlas;
    try {
      atlas = await this.loadAtlas(target);
    } catch (e) {
      if (seq !== this.terrainSeq) return; // superseded: its error no longer matters
      throw e;
    }
    if (this.disposed || seq !== this.terrainSeq) {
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
    this.requestRender();
  }

  /** Swaps the textures of the models that have an HD version (after the atlas switched between standard and HD). */
  private async reloadModelTextures(hd: boolean, seq: number): Promise<void> {
    const base = import.meta.env.BASE_URL;
    await Promise.all(
      [...this.models].map(async ([name, m]) => {
        if (!HD_MODELS.has(modelFile(name))) return;
        try {
          const tex = await loadTexture(modelTextureUrl(base, name, hd));
          if (this.disposed || seq !== this.terrainSeq) {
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
    if (!this.disposed && seq === this.terrainSeq) this.hdModels = hd;
    this.requestRender();
  }

  /** Makes a loaded atlas the animated one (its canvas is what the animation loop redraws). */
  private adoptAtlas(a: LoadedAtlas): void {
    this.animator = a.animator;
    this.atlasTexture = a.texture;
    this.startAnimation();
  }

  /** Loads the atlas into a canvas so animated tiles can be redrawn every tick. No side effects until adoptAtlas. */
  private async loadAtlas(url: string): Promise<LoadedAtlas> {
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
    return {
      hd: isHdAtlas(img.width),
      animator: new AtlasAnimator(ctx),
      texture: pixelTexture(new THREE.CanvasTexture(canvas)),
    };
  }

  private startAnimation(): void {
    cancelAnimationFrame(this.animLoop);
    const loop = (t: number) => {
      this.animLoop = requestAnimationFrame(loop);
      if (!this.display.animate || !this.schematic || document.hidden) return;
      if (this.animator?.step(t)) {
        this.atlasTexture!.needsUpdate = true;
        this.requestRender();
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
        this.requestRender();
      }
    };
    this.animLoop = requestAnimationFrame(loop);
  }

  /** Sets a new schematic and frames it. */
  async setSchematic(s: Schematic, state: ViewState): Promise<void> {
    this.schematic = s;
    this.setMeasure(null);
    this.setSelected(null);
    await this.ready;
    this.rebuildGrid();
    await this.update(state);
    this.fit();
  }

  /** Re-meshes for a new view state. */
  async update(state: ViewState): Promise<void> {
    await this.ready;
    if (this.disposed || !this.schematic) return;
    this.state = state;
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

  private computeVisibility(): { vis: Uint8Array; hasGhost: boolean } {
    const s = this.schematic!;
    const st = this.state!;
    const vis = new Uint8Array(s.blocks.length);
    const sl = st.slice;
    const needKey = st.hidden.size > 0 || st.highlight !== null;
    if (!sl.enabled && !needKey) {
      for (let i = 0; i < s.blocks.length; i++) {
        if (s.blocks[i] !== 0) vis[i] = 1;
      }
      return { vis, hasGhost: false };
    }
    let hasGhost = false;
    const W = s.width,
      L = s.length;
    for (let i = 0; i < s.blocks.length; i++) {
      const id = s.blocks[i];
      if (id === 0) continue;
      const key = needKey ? variantKey(id, s.data[i]) : '';
      if (st.hidden.has(key)) continue;
      let v: Visibility = 1;
      if (sl.enabled) {
        const x = i % W;
        const z = Math.floor(i / W) % L;
        const y = Math.floor(i / (W * L));
        const c = sl.axis === 'x' ? x : sl.axis === 'y' ? y : z;
        if (sl.isolate) {
          if (c === sl.value) v = 1;
          else if (c === sl.value - 1) v = 2;
          else continue;
        } else if (c > sl.value) continue;
      }
      if (st.highlight !== null && key !== st.highlight) v = 2;
      if (v === 2) hasGhost = true;
      vis[i] = v;
    }
    return { vis, hasGhost };
  }

  private voxels(want: Visibility): Voxels {
    const s = this.schematic!;
    const vis = this.vis!;
    const W = s.width,
      H = s.height,
      L = s.length;
    return {
      id: (x, y, z) => {
        if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= L) return 0;
        const i = (y * L + z) * W + x;
        return vis[i] === want ? s.blocks[i] : 0;
      },
      meta: (x, y, z) => {
        if (x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= L) return 0;
        return s.data[(y * L + z) * W + x];
      },
    };
  }

  private isSolid(x: number, y: number, z: number): boolean {
    const s = this.schematic;
    const vis = this.vis;
    if (!s || !vis) return false;
    if (x < 0 || y < 0 || z < 0 || x >= s.width || y >= s.height || z >= s.length) return false;
    const i = (y * s.length + z) * s.width + x;
    if (vis[i] !== 1) return false;
    const d = BLOCKS.get(s.blocks[i]);
    return !d || !PASSABLE.has(d.render);
  }

  private clearContent(): void {
    this.animatedModels.clear();
    this.chunkMeshes.clear();
    this.chunkModels.clear();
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
  /** The instanced meshes of the models (all chunks together). */
  private modelMeshes: THREE.Object3D[] = [];

  private disposeObject(obj: THREE.Object3D): void {
    this.content.remove(obj);
    if (obj instanceof THREE.InstancedMesh) obj.dispose();
    else if (obj instanceof THREE.Mesh) obj.geometry.dispose();
  }

  private rebuild(): void {
    const s = this.schematic!;
    const { vis, hasGhost } = this.computeVisibility();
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
    const m = this.materials!;
    const key = `${cx},${cz}`;
    const meshes: THREE.Object3D[] = [];
    const add = (a: GeoArrays, mat: THREE.Material, order: number) => {
      if (a.indices.length === 0) return;
      const mesh = new THREE.Mesh(toGeometry(a), mat);
      mesh.renderOrder = order;
      mesh.matrixAutoUpdate = false;
      this.content.add(mesh);
      meshes.push(mesh);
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
    add(a.translucent, m.translucent, 3);
    const models = { normal: a.models, ghost: [] as ModelInstance[] };
    if (ghost) {
      const b = meshRegion(ghost, region);
      for (const part of [b.solid, b.cutout, b.translucent]) add(part, m.ghost, 4);
      add(b.unknown, m.ghostUnknown, 4);
      models.ghost = b.models;
    }
    this.chunkMeshes.set(key, meshes);
    this.chunkModels.set(key, models);
  }

  /** The instanced meshes of all models, from the models of every chunk. */
  private rebuildModels(): void {
    for (const obj of this.modelMeshes) this.disposeObject(obj);
    this.modelMeshes = [];
    this.animatedModels.clear();
    const normal: ModelInstance[] = [];
    const ghost: ModelInstance[] = [];
    for (const c of this.chunkModels.values()) {
      normal.push(...c.normal);
      ghost.push(...c.ghost);
    }
    this.addModels(normal, false);
    if (ghost.length > 0) this.addModels(ghost, true);
  }

  /**
   * The blocks of a box (cells, both corners inclusive) were changed in the schematic: re-meshes the chunks around it
   * (a block shapes its neighbours) and the models. Cheap compared with a rebuild of everything.
   */
  refreshBox(box: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }): void {
    const s = this.schematic;
    if (!s || !this.state || !this.materials) return;
    const { vis, hasGhost } = this.computeVisibility();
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
      const model = this.models.get(name);
      if (!model) continue;
      const mesh = new THREE.InstancedMesh(model.geometry, ghost ? model.ghost : model.material, arr.length);
      arr.forEach((inst, i) => {
        // glTranslate(x + 0.5, y, z + 0.5) then glRotatef(angle, 0, 1, 0).
        rot.makeRotationY(THREE.MathUtils.degToRad(modelRotationDeg(inst.rotation)));
        mtx.makeTranslation(inst.x + 0.5 + (inst.dx ?? 0), inst.y, inst.z + 0.5 + (inst.dz ?? 0)).multiply(rot);
        mesh.setMatrixAt(i, mtx);
      });
      mesh.renderOrder = ghost ? 4 : 1;
      mesh.computeBoundingSphere();
      if (model.animation) {
        // Parts move: the box computed from the rest pose may not hold.
        mesh.frustumCulled = false;
        this.animatedModels.add(model);
      }
      target.add(mesh);
      if (target === this.content) this.modelMeshes.push(mesh);
    }
  }

  // ── Picking, hover, selection, measuring ───────────────────────────────────

  /** Visible block under a canvas point (client coordinates); in explore mode — at the screen centre. */
  pick(clientX: number, clientY: number): PickHit | null {
    const s = this.schematic;
    const vis = this.vis;
    if (!s || !vis) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc =
      this.mode === 'explore' && this.exploreLocked()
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
      (x, y, z) => vis[(y * L + z) * W + x] === 1,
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
    const hit = this.pick(clientX, clientY);
    if (hit) {
      if (hit.side < 0) return null;
      const DX = [0, 0, 0, 0, -1, 1];
      const DY = [-1, 1, 0, 0, 0, 0];
      const DZ = [0, 0, -1, 1, 0, 0];
      const c = { x: hit.x + DX[hit.side], y: hit.y + DY[hit.side], z: hit.z + DZ[hit.side] };
      return c.x < 0 || c.y < 0 || c.z < 0 || c.x >= s.width || c.y >= s.height || c.z >= s.length ? null : c;
    }
    return this.pickFloor(clientX, clientY);
  }

  /** Whether the ray through a canvas point passes through the box of cells (both corners inclusive). */
  rayHitsBox(
    clientX: number,
    clientY: number,
    box: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number },
  ): boolean {
    const { o, d } = this.rayAt(clientX, clientY);
    const min = [box.x0, box.y0, box.z0];
    const max = [box.x1 + 1, box.y1 + 1, box.z1 + 1];
    const origin = [o.x, o.y, o.z];
    const dir = [d.x, d.y, d.z];
    let t0 = -Infinity;
    let t1 = Infinity;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(dir[a]) < 1e-12) {
        if (origin[a] < min[a] || origin[a] > max[a]) return false;
      } else {
        const ta = (min[a] - origin[a]) / dir[a];
        const tb = (max[a] - origin[a]) / dir[a];
        t0 = Math.max(t0, Math.min(ta, tb));
        t1 = Math.min(t1, Math.max(ta, tb));
      }
    }
    return t0 <= t1 && t1 >= 0;
  }

  /** Where the ray through a canvas point crosses the horizontal plane at height `y` (x and z in cells, fractional). */
  pickPlaneAt(clientX: number, clientY: number, y: number): { x: number; z: number } | null {
    const { o, d } = this.rayAt(clientX, clientY);
    if (Math.abs(d.y) < 1e-9) return null;
    const t = (y - o.y) / d.y;
    return t < 0 ? null : { x: o.x + d.x * t, z: o.z + d.z * t };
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
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    if (d.y >= -1e-9) return null;
    const t = -o.y / d.y;
    if (t < 0) return null;
    const x = Math.floor(o.x + d.x * t);
    const z = Math.floor(o.z + d.z * t);
    return x < 0 || z < 0 || x >= s.width || z >= s.length ? null : { x, y: 0, z };
  }

  /**
   * Shows a clip as a translucent ghost with its corner at the cell (the paste that follows the cursor); null — removes
   * it. Giving the same clip again only moves it.
   */
  setPasteGhost(clip: Clip | null, at?: Cell): void {
    if (clip !== this.ghostClip) {
      if (this.pasteGroup) {
        this.scene.remove(this.pasteGroup);
        this.pasteGroup.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose();
          else if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
        this.pasteGroup = undefined;
      }
      this.ghostClip = clip;
      if (clip && this.materials) {
        const m = this.materials;
        const group = new THREE.Group();
        const W = clip.width;
        const L = clip.length;
        const v: Voxels = {
          id: (x, y, z) =>
            x < 0 || y < 0 || z < 0 || x >= W || y >= clip.height || z >= L ? 0 : clip.blocks[(y * L + z) * W + x],
          meta: (x, y, z) =>
            x < 0 || y < 0 || z < 0 || x >= W || y >= clip.height || z >= L ? 0 : clip.data[(y * L + z) * W + x],
        };
        const out = meshRegion(v, { x0: 0, y0: 0, z0: 0, x1: W, y1: clip.height, z1: L });
        for (const part of [out.solid, out.cutout, out.translucent]) {
          if (part.indices.length === 0) continue;
          const mesh = new THREE.Mesh(toGeometry(part), m.ghost);
          mesh.renderOrder = 5;
          mesh.matrixAutoUpdate = false;
          group.add(mesh);
        }
        if (out.unknown.indices.length > 0) {
          const mesh = new THREE.Mesh(toGeometry(out.unknown), m.ghostUnknown);
          mesh.renderOrder = 5;
          mesh.matrixAutoUpdate = false;
          group.add(mesh);
        }
        if (out.models.length > 0) this.addModels(out.models, true, group);
        const frame = makeMeasureBox({ x: 0, y: 0, z: 0 }, { x: W - 1, y: clip.height - 1, z: L - 1 });
        group.add(frame);
        this.pasteGroup = group;
        this.scene.add(group);
      }
    }
    if (this.pasteGroup) {
      this.pasteGroup.visible = at !== undefined;
      if (at) this.pasteGroup.position.set(at.x, at.y, at.z);
    }
    this.requestRender();
  }

  private pasteGroup?: THREE.Group;
  private ghostClip: Clip | null = null;

  private outline(color: THREE.ColorRepresentation, size = 1.004): THREE.LineSegments {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, size, size));
    const l = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }),
    );
    l.renderOrder = 10;
    this.scene.add(l);
    return l;
  }

  setHover(pos: Cell | null): void {
    this.hoverCell = pos;
    this.hoverBox ??= this.outline(accentHoverColor(this.display.dark));
    this.syncHoverBox();
    if (pos) this.hoverBox.position.set(pos.x + 0.5, pos.y + 0.5, pos.z + 0.5);
    this.requestRender();
  }

  /** The hover outline is hidden over the selected block: its own outline already marks it. */
  private syncHoverBox(): void {
    if (!this.hoverBox) return;
    const h = this.hoverCell,
      s = this.selectedCell;
    this.hoverBox.visible = h !== null && !(s && h.x === s.x && h.y === s.y && h.z === s.z);
  }

  setSelected(pos: Cell | null): void {
    this.selectedCell = pos;
    this.selectObj ??= this.outline(accentColor(this.display.dark), 1.05);
    this.selectObj.visible = pos !== null;
    this.syncHoverBox();
    if (pos) this.selectObj.position.set(pos.x + 0.5, pos.y + 0.5, pos.z + 0.5);
    this.requestRender();
  }

  /** Box between two cells with its dimensions, or null to clear. */
  setMeasure(a: Cell | null, b?: Cell | null): void {
    if (this.measureObj) {
      this.scene.remove(this.measureObj);
      disposeObject(this.measureObj);
      this.measureObj = undefined;
    }
    if (a && b) {
      this.measureObj = makeMeasureBox(a, b);
      this.scene.add(this.measureObj);
    }
    this.requestRender();
  }

  private pluginOverlays = new Map<string, THREE.Object3D>();

  /** A plugin's 3D layer: shows, replaces or (null) removes the object under the plugin's key. */
  setPluginOverlay(key: string, object: THREE.Object3D | null): void {
    const old = this.pluginOverlays.get(key);
    if (old) {
      this.scene.remove(old);
      disposeObject(old);
      this.pluginOverlays.delete(key);
    }
    if (object) {
      this.pluginOverlays.set(key, object);
      this.scene.add(object);
    }
    this.requestRender();
  }

  dispose(): void {
    this.disposed = true;
    this.openTerrainGate();
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.loop);
    cancelAnimationFrame(this.animLoop);
    this.resizeObserver.disconnect();
    this.controls?.dispose();
    this.explore?.dispose();
    this.clearContent();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
