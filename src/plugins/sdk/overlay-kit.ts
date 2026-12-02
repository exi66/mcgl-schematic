import * as THREE from 'three';

// Ready-made 3D layers for plugins that show something moving through the schematic (a particle, a flow, a route):
// a path drawn up to a moment in time, a marker for the head, fixed markers with captions. A plugin builds one, gives
// `.object` to `host.setOverlay()`, and calls `setTime()` as the user drags the slider (see TimeSlider).
// Points are cells: the kit centres them in the cell.

export interface PathPoint {
  x: number;
  y: number;
  z: number;
  /** The moment the head is here; the points go in order of time. */
  t: number;
}

export interface Marker {
  x: number;
  y: number;
  z: number;
  /** A caption that always faces the screen. Skipped where there is no canvas (tests). */
  label?: string;
  color?: string;
}

export interface PathOptions {
  /** Colour of the line (default a bright orange). */
  color?: string;
  /** Colour of the head (default white). */
  headColor?: string;
  /** Instead of the ball: what moves along the path. It is put at the centre of the cell the head is in. */
  head?: THREE.Object3D;
  markers?: readonly Marker[];
}

/** Position of a path at time `t`: the segment it is on and the interpolated point (clamped to the ends). */
export function pathAt(points: readonly PathPoint[], t: number): { index: number; x: number; y: number; z: number } {
  if (points.length === 0) return { index: -1, x: 0, y: 0, z: 0 };
  if (t <= points[0].t) return { index: 0, x: points[0].x, y: points[0].y, z: points[0].z };
  const last = points.length - 1;
  if (t >= points[last].t) return { index: last, x: points[last].x, y: points[last].y, z: points[last].z };
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
  return { index: lo, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
}

/** A screen-facing caption of constant size with a dark outline. Null where there is no canvas. */
function caption(text: string): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  if (!g) return null;
  const font = 'bold 48px sans-serif';
  g.font = font;
  const pad = 14;
  c.width = Math.ceil(g.measureText(text).width) + pad * 2;
  c.height = 48 + pad * 2;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 9;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(text, c.width / 2, c.height / 2 + 2);
  g.fillStyle = '#fff';
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, sizeAttenuation: false }));
  const h = 0.045;
  s.scale.set((c.width / c.height) * h, h, 1);
  s.renderOrder = 30;
  return s;
}

/** A path through the schematic, drawn up to a moment, with the head and fixed markers. */
export class PathOverlay {
  readonly object = new THREE.Group();
  /** The time of the last point. */
  readonly duration: number;
  private readonly line: THREE.Line;
  private readonly positions: Float32Array;
  private readonly head: THREE.Object3D;

  constructor(
    private readonly points: readonly PathPoint[],
    options: PathOptions = {},
  ) {
    this.duration = points.length ? points[points.length - 1].t : 0;
    this.positions = new Float32Array((points.length + 1) * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({ color: options.color ?? '#ff8a00', depthTest: false, transparent: true }),
    );
    this.line.renderOrder = 25;
    this.line.frustumCulled = false;
    if (options.head) this.head = options.head;
    else {
      this.head = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 12),
        new THREE.MeshBasicMaterial({ color: options.headColor ?? '#ffffff', depthTest: false }),
      );
      this.head.renderOrder = 26;
    }
    this.object.add(this.line, this.head);
    for (const m of options.markers ?? []) this.addMarker(m);
    this.setTime(0);
  }

  private addMarker(m: Marker): void {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 8),
      new THREE.MeshBasicMaterial({ color: m.color ?? '#3aa0ff', depthTest: false }),
    );
    dot.position.set(m.x + 0.5, m.y + 0.5, m.z + 0.5);
    dot.renderOrder = 26;
    this.object.add(dot);
    const label = m.label ? caption(m.label) : null;
    if (label) {
      label.position.set(m.x + 0.5, m.y + 1.3, m.z + 0.5);
      this.object.add(label);
    }
  }

  /** Shows the path up to the moment `t` (clamped) and puts the head where it is then. */
  setTime(t: number): void {
    const p = this.points;
    if (p.length === 0) {
      this.line.visible = false;
      this.head.visible = false;
      return;
    }
    const at = pathAt(p, t);
    let n = 0;
    for (let i = 0; i <= at.index; i++) {
      this.positions[n++] = p[i].x + 0.5;
      this.positions[n++] = p[i].y + 0.5;
      this.positions[n++] = p[i].z + 0.5;
    }
    this.positions[n++] = at.x + 0.5;
    this.positions[n++] = at.y + 0.5;
    this.positions[n++] = at.z + 0.5;
    this.line.geometry.setDrawRange(0, n / 3);
    (this.line.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.head.position.set(at.x + 0.5, at.y + 0.5, at.z + 0.5);
  }

  dispose(): void {
    this.object.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        (x as THREE.SpriteMaterial).map?.dispose();
        x.dispose();
      }
    });
  }
}
