import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Schematic } from '../schematic/schematic';
import { ExploreControls } from './explore';
import type { CameraPose, NavMode } from './viewer';

const UP = new THREE.Vector3(0, 1, 0);
/** Plan view, as the map of the game and the Mapart preview: screen up = −Z (north), right = +X, down = +Z. */
const PLAN_UP = new THREE.Vector3(0, 0, -1);
const xyz = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];

/** What the cameras need from the viewer. */
export interface RigDeps {
  host: HTMLElement;
  domElement: HTMLCanvasElement;
  schematic(): Schematic | undefined;
  /** The orbit camera is orthographic (a display setting). */
  ortho(): boolean;
  /** Whether the cell stops the player in the explore mode. */
  isSolid(x: number, y: number, z: number): boolean;
  requestRender(): void;
  cameraChanged(): void;
  exploreLockChanged(locked: boolean): void;
}

/**
 * The cameras of the viewer (perspective, orthographic orbit, plan) and what moves them: orbit controls, or the first
 * person controls of the explore mode. Knows the navigation mode, where `fit()` put the camera, and the link pose.
 */
export class CameraRig {
  readonly persp: THREE.PerspectiveCamera;
  readonly orbitOrtho: THREE.OrthographicCamera;
  readonly plan: THREE.OrthographicCamera;
  private controls?: OrbitControls;
  private explore?: ExploreControls;
  private mode: NavMode = 'orbit';
  private loop = 0;
  private lastTime = 0;
  /** The camera is where fit() put it (not moved since): links leave it out. */
  private atFit = false;

  constructor(private readonly deps: RigDeps) {
    this.persp = new THREE.PerspectiveCamera(60, 1, 0.05, 5000);
    this.orbitOrtho = new THREE.OrthographicCamera(-10, 10, 10, -10, -5000, 5000);
    this.plan = new THREE.OrthographicCamera(-10, 10, 10, -10, -5000, 5000);
  }

  get camera(): THREE.Camera {
    if (this.mode === 'plan') return this.plan;
    if (this.mode === 'orbit' && this.deps.ortho()) return this.orbitOrtho;
    return this.persp;
  }

  get navMode(): NavMode {
    return this.mode;
  }

  setupControls(): void {
    this.controls?.dispose();
    this.controls = undefined;
    this.explore?.dispose();
    this.explore = undefined;
    cancelAnimationFrame(this.loop);
    this.loop = 0;
    if (this.mode === 'explore') {
      const ex = new ExploreControls(this.persp, this.deps.domElement, {
        solid: (x, y, z) => this.deps.isSolid(x, y, z),
        floorY: 0,
      });
      // Mouse look changes only the rotation: redraw right away, not just when the player moves.
      ex.onChange = () => {
        this.atFit = false;
        this.deps.requestRender();
        this.deps.cameraChanged();
      };
      ex.onLockChange = (l) => this.deps.exploreLockChanged(l);
      this.explore = ex;
      this.lastTime = performance.now();
      const tick = (t: number) => {
        this.loop = requestAnimationFrame(tick);
        const dt = (t - this.lastTime) / 1000;
        this.lastTime = t;
        if (ex.update(dt)) this.deps.requestRender();
      };
      this.loop = requestAnimationFrame(tick);
      return;
    }
    const cam = this.camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    const c = new OrbitControls(cam, this.deps.domElement);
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
      this.deps.requestRender();
      this.deps.cameraChanged();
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
      const s = this.deps.schematic();
      if (prev === 'plan' && s) {
        this.persp.position.set(-4, s.height + 4, s.length / 2);
        this.persp.lookAt(s.width / 2, 0, s.length / 2);
      }
      this.persp.updateMatrixWorld();
      this.setupControls();
      this.explore!.placeFromCamera();
      this.explore!.lock();
    } else {
      this.setupControls();
      const s = this.deps.schematic();
      if (mode === 'orbit' && prev === 'explore' && s) {
        // Keep the explore viewpoint, orbit around the build centre.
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
    this.deps.requestRender();
    this.deps.cameraChanged();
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
    this.deps.requestRender();
    this.deps.cameraChanged();
  }

  /** Frames the whole schematic (reset view). */
  fit(): void {
    const s = this.deps.schematic();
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
      if (this.deps.ortho()) this.syncOrthoFromPersp();
    }
    this.controls?.update();
    this.atFit = true;
    this.deps.requestRender();
    this.deps.cameraChanged();
  }

  /** The camera for a link; null while it stays where fit() put it. */
  cameraPose(): CameraPose | null {
    if (this.atFit || !this.deps.schematic()) return null;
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
    const s = this.deps.schematic();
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
      if (this.deps.ortho()) this.syncOrthoFromPersp();
    }
    this.controls?.update();
    this.atFit = false;
    this.deps.requestRender();
    this.deps.cameraChanged();
  }

  private aspect(): number {
    const w = this.deps.host.clientWidth || 1;
    const h = this.deps.host.clientHeight || 1;
    return w / h;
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

  /** The viewport has a new size: the projections follow. */
  resize(w: number, h: number): void {
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    for (const o of [this.orbitOrtho, this.plan]) {
      const halfH = (o.top - o.bottom) / 2;
      o.left = -halfH * (w / h);
      o.right = halfH * (w / h);
      o.updateProjectionMatrix();
    }
  }

  /** The ortho display setting changed: the orbit camera switches kind and keeps its target. */
  orthoChanged(ortho: boolean): void {
    if (this.mode !== 'orbit') return;
    if (ortho) this.syncOrthoFromPersp();
    else this.syncPerspFromOrtho();
    const target = this.controls?.target.clone();
    this.setupControls();
    if (target) {
      this.controls!.target.copy(target);
      this.controls!.update();
    }
  }

  dispose(): void {
    this.controls?.dispose();
    this.explore?.dispose();
    cancelAnimationFrame(this.loop);
  }
}
