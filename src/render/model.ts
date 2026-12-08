// Models from public/assets/media/graph/{block,mob}/<name>/<name>.xml (the game's model format).
// A model is a tree of boxes. Each node: position (blocks), orientation (quaternion), offset (box centre,
// blocks), size (pixels), scale, and a UV unwrap of 6 faces on the model texture (texwidth × texheight).
// Animations (<model>_<name>.xml, keyframes per node) are played by animatePositions; the viewer plays "run".

import { GeoBuilder, type GeoArrays } from './mesh/geometry';

interface XmlEl {
  name: string;
  attrs: Record<string, string>;
  children: XmlEl[];
}

/** Tiny XML parser: elements and attributes only (enough for the model format). */
export function parseXml(text: string): XmlEl {
  const root: XmlEl = { name: '#root', attrs: {}, children: [] };
  const stack: XmlEl[] = [root];
  const re =
    /<(\/?)([A-Za-z_][\w.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (!m[2]) continue; // declaration or comment
    const [, closing, name, attrText, selfClosing] = m;
    if (closing) {
      while (stack.length > 1 && stack.pop()!.name !== name);
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of attrText.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = a[2] ?? a[3] ?? '';
    const el: XmlEl = { name, attrs, children: [] };
    stack[stack.length - 1].children.push(el);
    if (!selfClosing) stack.push(el);
  }
  return root;
}

type V3 = [number, number, number];

interface UvCorner {
  u: number;
  v: number;
}
type FaceUv = [UvCorner, UvCorner, UvCorner, UvCorner];

export interface ModelNode {
  id: number;
  position: V3;
  offset: V3;
  scale: V3;
  orientation: [number, number, number, number]; // w, x, y, z
  size: V3;
  faces: FaceUv[]; // num0..num5
  children: ModelNode[];
}

export interface ModelDef {
  name: string;
  texWidth: number;
  texHeight: number;
  noCullFace: boolean;
  alpha: boolean;
  nodes: ModelNode[];
  /** Names of the animations the model declares (their keyframes are in <model>_<name>.xml). */
  animations: string[];
}

const num = (s: string | undefined, d = 0) => (s === undefined ? d : Number.parseFloat(s));

function vec(el: XmlEl | undefined, d: number): V3 {
  if (!el) return [d, d, d];
  return [num(el.attrs.x, d), num(el.attrs.y, d), num(el.attrs.z, d)];
}

/** UV corners of a face rectangle, as the client computes them (transform: rotation/flip bits). */
export function unwrapCorners(
  x: number,
  y: number,
  w: number,
  h: number,
  tw: number,
  th: number,
  transform: number,
): FaceUv {
  let c0: [number, number], c1: [number, number], c2: [number, number], c3: [number, number];
  if (transform === 0) {
    c0 = [(x + w) / tw, (y + h) / th];
    c1 = [(x + w) / tw, y / th];
    c2 = [x / tw, y / th];
    c3 = [x / tw, (y + h) / th];
  } else {
    const kind = transform & 7;
    const flipA = (transform & 8) !== 0;
    const flipB = (transform & 16) !== 0;
    let a = 0;
    let b = 0;
    let u0: number, v0: number, u1: number, v1: number;
    if (kind === 1) {
      if (flipB) a = h;
      if (flipA) b = w;
      u0 = x - h + a;
      v0 = y - b;
      u1 = x + a;
      v1 = y + w - b;
    } else if (kind === 2) {
      if (flipA) a = w;
      if (flipB) b = h;
      u0 = x - w + a;
      v0 = y - h + b;
      u1 = x + a;
      v1 = y + b;
    } else if (kind === 4) {
      if (flipB) a = h;
      if (flipA) b = w;
      u0 = x - a;
      v0 = y - w + b;
      u1 = x + h - a;
      v1 = y + b;
    } else {
      if (flipA) a = w;
      if (flipB) b = h;
      u0 = x - a;
      v0 = y - b;
      u1 = x + w - a;
      v1 = y + h - b;
    }
    u0 /= tw;
    u1 /= tw;
    v0 /= th;
    v1 /= th;
    if (kind === 1) {
      c0 = [u0, v1];
      c1 = [u1, v1];
      c2 = [u1, v0];
      c3 = [u0, v0];
    } else if (kind === 2) {
      c0 = [u0, v0];
      c1 = [u0, v1];
      c2 = [u1, v1];
      c3 = [u1, v0];
    } else if (kind === 4) {
      c0 = [u1, v0];
      c1 = [u0, v0];
      c2 = [u0, v1];
      c3 = [u1, v1];
    } else {
      c0 = [u1, v1];
      c1 = [u1, v0];
      c2 = [u0, v0];
      c3 = [u0, v1];
    }
    if (flipA) [c0, c1, c2, c3] = [c3, c2, c1, c0];
    if (flipB) [c0, c1, c2, c3] = [c1, c0, c3, c2];
  }
  return [c0, c1, c2, c3].map(([u, v]) => ({ u, v })) as FaceUv;
}

function parseNode(el: XmlEl, tw: number, th: number): ModelNode {
  const child = (n: string) => el.children.find((c) => c.name.toLowerCase() === n);
  const o = child('orientation');
  const size = vec(child('size'), 0);
  const node: ModelNode = {
    id: Number.parseInt(el.attrs.id ?? '0', 10),
    position: vec(child('position'), 0),
    offset: vec(child('offset'), 0),
    scale: vec(child('scale'), 1),
    orientation: o ? [num(o.attrs.w, 1), num(o.attrs.x), num(o.attrs.y), num(o.attrs.z)] : [1, 0, 0, 0],
    size,
    faces: [],
    children: [],
  };
  const unwrap = child('unwrap');
  // Face rectangle dimensions: num0/num1 X×Y, num2/num4 Z×Y, num3/num5 X×Z.
  const dims: [number, number][] = [
    [size[0], size[1]],
    [size[0], size[1]],
    [size[2], size[1]],
    [size[0], size[2]],
    [size[2], size[1]],
    [size[0], size[2]],
  ];
  for (let i = 0; i < 6; i++) {
    const f = unwrap?.children.find((c) => c.name.toLowerCase() === `num${i}`);
    if (f) {
      node.faces.push(
        unwrapCorners(num(f.attrs.x), num(f.attrs.y), dims[i][0], dims[i][1], tw, th, num(f.attrs.transform)),
      );
    } else {
      node.faces.push([
        { u: 0, v: 0 },
        { u: 0, v: 0 },
        { u: 0, v: 0 },
        { u: 0, v: 0 },
      ]);
    }
  }
  for (const c of el.children) if (c.name.toLowerCase() === 'node') node.children.push(parseNode(c, tw, th));
  return node;
}

export function parseModel(name: string, xml: string): ModelDef {
  const doc = parseXml(xml);
  const model = doc.children.find((c) => c.name === 'model');
  if (!model) throw new Error(`Модель ${name}: нет элемента <model>`);
  const tw = num(model.attrs.texwidth, 64);
  const th = num(model.attrs.texheight, 64);
  const flag = (k: string) => model.attrs[k] === 'true';
  return {
    name,
    texWidth: tw,
    texHeight: th,
    noCullFace: flag('nocullface'),
    alpha: flag('alpha'),
    nodes: model.children.filter((c) => c.name.toLowerCase() === 'node').map((c) => parseNode(c, tw, th)),
    animations: (model.children.find((c) => c.name === 'animations')?.children ?? [])
      .filter((c) => c.name === 'animation' && c.attrs.name)
      .map((c) => c.attrs.name),
  };
}

/**
 * The model mirrored along X, as the client makes the right-hand door: position, offset and scale of every node get
 * the X sign flipped (the orientations stay).
 */
export function mirrorModelX(def: ModelDef): ModelDef {
  const flip = (n: ModelNode): ModelNode => ({
    ...n,
    position: [-n.position[0], n.position[1], n.position[2]],
    offset: [-n.offset[0], n.offset[1], n.offset[2]],
    scale: [-n.scale[0], n.scale[1], n.scale[2]],
    children: n.children.map(flip),
  });
  return { ...def, nodes: def.nodes.map(flip) };
}

// ── Geometry ─────────────────────────────────────────────────────────────────

type M4 = number[]; // column-major 4×4

const ident = (): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function mul(a: M4, b: M4): M4 {
  const r = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let row = 0; row < 4; row++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + row] * b[c * 4 + k];
      r[c * 4 + row] = s;
    }
  return r;
}

function translate(m: M4, v: V3): M4 {
  return mul(m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1]);
}

/** Rotation matrix exactly as the client builds it from the node quaternion (column-major). */
function quatMatrix([w, qx, qy, qz]: [number, number, number, number]): M4 {
  const k = 2;
  const v11 = -qx * k;
  const v12 = -qy * k;
  const v13 = qz * k;
  const v5 = -qx * v11;
  const v8 = -qx * v12;
  const v9 = -qx * v13;
  const v6 = -qy * v12;
  const v7 = -qy * v13;
  const v10 = qz * v13;
  const v2 = w * v11;
  const v3 = w * v12;
  const v4 = w * v13;
  return [
    1 - (v6 + v10),
    v8 - v4,
    v9 + v3,
    0,
    v8 + v4,
    1 - (v5 + v10),
    v7 - v2,
    0,
    v9 - v3,
    v7 + v2,
    1 - (v5 + v6),
    0,
    0,
    0,
    0,
    1,
  ];
}

function apply(m: M4, p: V3): V3 {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

function swapCorners(f: FaceUv, a: boolean, b: boolean): FaceUv {
  let r = f;
  if (a) r = [r[3], r[2], r[1], r[0]];
  if (b) r = [r[1], r[0], r[3], r[2]];
  return r;
}

type Quat = [number, number, number, number]; // w, x, y, z

/** Animated change of one node (what the keyframes give at a moment); absent parts keep the node's own value. */
interface NodePose {
  position?: V3;
  offset?: V3;
  scale?: V3;
  size?: V3;
  /** Keyframe rotation, applied before the node's own orientation. */
  rotation?: Quat;
}

/**
 * Visits the six quads of every node (depth first) with their UV and world-space corners. `pose` gives a node's
 * animated change by id; the node's own values are the base it is added to (as the client does).
 */
function walkQuads(
  def: ModelDef,
  pose: ((id: number) => NodePose | undefined) | null,
  emit: (uv: FaceUv, pts: V3[]) => void,
): void {
  const walk = (node: ModelNode, parent: M4) => {
    const p = pose?.(node.id);
    const add = (a: V3, d?: V3): V3 => (d ? [a[0] + d[0], a[1] + d[1], a[2] + d[2]] : a);
    const position = add(node.position, p?.position);
    const c = add(node.offset, p?.offset);
    const scale = add(node.scale, p?.scale);
    const size = add(node.size, p?.size);
    const orientation = p?.rotation ? quatMul(p.rotation, node.orientation) : node.orientation;
    let m = translate(parent, position);
    m = mul(m, quatMatrix(orientation));
    const hx = ((size[0] / 16) * Math.abs(scale[0])) / 2;
    const hy = ((size[1] / 16) * Math.abs(scale[1])) / 2;
    const hz = ((size[2] / 16) * Math.abs(scale[2])) / 2;
    const nx = scale[0] < 0,
      ny = scale[1] < 0,
      nz = scale[2] < 0;
    const F = node.faces;
    const quads: [FaceUv, V3[]][] = [
      // +Z
      [
        swapCorners(F[nz ? 1 : 0], nx, ny),
        [
          [hx, -hy, hz],
          [hx, hy, hz],
          [-hx, hy, hz],
          [-hx, -hy, hz],
        ],
      ],
      // −Z
      [
        swapCorners(F[nz ? 0 : 1], nx, ny),
        [
          [-hx, -hy, -hz],
          [-hx, hy, -hz],
          [hx, hy, -hz],
          [hx, -hy, -hz],
        ],
      ],
      // +X
      [
        swapCorners(F[nx ? 4 : 2], nz, ny),
        [
          [hx, -hy, -hz],
          [hx, hy, -hz],
          [hx, hy, hz],
          [hx, -hy, hz],
        ],
      ],
      // −Y
      [
        swapCorners(F[ny ? 5 : 3], nx, nz),
        [
          [hx, -hy, -hz],
          [hx, -hy, hz],
          [-hx, -hy, hz],
          [-hx, -hy, -hz],
        ],
      ],
      // −X
      [
        swapCorners(F[nx ? 2 : 4], nz, ny),
        [
          [-hx, -hy, hz],
          [-hx, hy, hz],
          [-hx, hy, -hz],
          [-hx, -hy, -hz],
        ],
      ],
      // +Y
      [
        swapCorners(F[ny ? 3 : 5], nx, nz),
        [
          [hx, hy, hz],
          [hx, hy, -hz],
          [-hx, hy, -hz],
          [-hx, hy, hz],
        ],
      ],
    ];
    for (const [uv, pts] of quads)
      emit(
        uv,
        pts.map((q) => apply(m, [q[0] + c[0], q[1] + c[1], q[2] + c[2]])),
      );
    if (node.children.length) {
      const cm = translate(m, c);
      for (const ch of node.children) walk(ch, cm);
    }
  };
  for (const n of def.nodes) walk(n, ident());
}

/**
 * Model geometry in block space: origin at the bottom centre of the block, +Y up.
 * UVs are relative to the model texture (v grows downward).
 */
export function buildModelGeometry(def: ModelDef): GeoArrays {
  const g = new GeoBuilder(0.25 / Math.max(def.texWidth, def.texHeight));
  walkQuads(def, null, (uv, w) => {
    g.color(...shadeFor(w));
    for (let i = 0; i < 4; i++) g.vertex(w[i][0], w[i][1], w[i][2], uv[i].u, uv[i].v);
  });
  return g.build();
}

// ── Animation ────────────────────────────────────────────────────────────────

type Keys<T> = [number, T][];

interface NodeAnim {
  positions: Keys<V3>;
  offsets: Keys<V3>;
  scales: Keys<V3>;
  sizes: Keys<V3>;
  orientations: Keys<Quat>;
}

export interface AnimDef {
  name: string;
  /** In ticks (the keyframe index unit). */
  duration: number;
  /** Stays on the last frame instead of looping. */
  hold: boolean;
  nodes: Map<number, NodeAnim>;
}

/** Game ticks per second (keyframe indexes are in ticks). */
export const TICKS_PER_SECOND = 20;

/** Parses <model>_<name>.xml: per node keyframes of position, orientation, offset, scale and size. */
export function parseAnimation(xml: string): AnimDef {
  const root = parseXml(xml).children.find((c) => c.name === 'animation');
  if (!root) throw new Error('Анимация: нет элемента <animation>');
  const nodes = new Map<number, NodeAnim>();
  for (const el of root.children) {
    if (el.name.toLowerCase() !== 'node') continue;
    const group = (g: string, item: string): XmlEl[] =>
      el.children.find((c) => c.name.toLowerCase() === g)?.children.filter((c) => c.name.toLowerCase() === item) ?? [];
    const vecs = (g: string, item: string): Keys<V3> =>
      group(g, item)
        .map((k): [number, V3] => [num(k.attrs.index), [num(k.attrs.x), num(k.attrs.y), num(k.attrs.z)]])
        .sort((a, b) => a[0] - b[0]);
    nodes.set(Number.parseInt(el.attrs.id ?? '-1', 10), {
      positions: vecs('positions', 'position'),
      offsets: vecs('offsets', 'offset'),
      scales: vecs('scales', 'scale'),
      sizes: vecs('sizes', 'size'),
      orientations: group('orientations', 'orientation')
        .map((k): [number, Quat] => [
          num(k.attrs.index),
          quatNormalize([num(k.attrs.w, 1), num(k.attrs.x), num(k.attrs.y), num(k.attrs.z)]),
        ])
        .sort((a, b) => a[0] - b[0]),
    });
  }
  return {
    name: root.attrs.name ?? '',
    duration: Number.parseInt(root.attrs.duration ?? '0', 10),
    hold: Number.parseInt(root.attrs.holdlastframe ?? '0', 10) !== 0,
    nodes,
  };
}

function quatNormalize([w, x, y, z]: Quat): Quat {
  const l = Math.hypot(w, x, y, z) || 1;
  return [w / l, x / l, y / l, z / l];
}

/** The client's quaternion product `a *= b` (its own formula). */
export function quatMul(a: Quat, b: Quat): Quat {
  const [aw, ax, ay, az] = a;
  const [bw, bx, by, bz] = b;
  const v2 = (ax + aw) * (bx + bw);
  const v3 = (az - ay) * (by - bz);
  const v4 = (ax - aw) * (by + bz);
  const v5 = (ay + az) * (bx - bw);
  const v6 = (ax + az) * (bx + by);
  const v7 = (ax - az) * (bx - by);
  const v8 = (aw + ay) * (bw - bz);
  const v9 = (aw - ay) * (bw + bz);
  return [
    v3 + (-v6 - v7 + v8 + v9) * 0.5,
    v2 - (v6 + v7 + v8 + v9) * 0.5,
    -v4 + (v6 - v7 + v8 - v9) * 0.5,
    -v5 + (v6 - v7 - v8 + v9) * 0.5,
  ];
}

/** The client's slerp between two unit quaternions (nearly equal ones are blended linearly). */
export function quatSlerp(a: Quat, b: Quat, f: number): Quat {
  const dot = a[1] * b[1] + a[2] * b[2] + a[3] * b[3] + a[0] * b[0];
  let k1: number, k2: number;
  if (1 - dot > 0.01) {
    const ang = Math.acos(Math.abs(dot));
    const inv = 1 / Math.sin(ang);
    k1 = Math.sin(ang * (1 - f)) * inv;
    k2 = Math.sin(ang * f) * inv;
    if (dot < 0) k1 = -k1;
  } else {
    k1 = 1 - f;
    k2 = f;
  }
  return quatNormalize([a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2, a[3] * k1 + b[3] * k2]);
}

/**
 * Keyframe value at tick `t` as the client picks it: between the surrounding keys; after the last one it runs on
 * to the first (looping), or stays (hold). Null — no keys.
 */
function sample<T>(
  keys: Keys<T>,
  t: number,
  duration: number,
  hold: boolean,
  mix: (a: T, b: T, f: number) => T,
  quat = false,
): T | null {
  if (keys.length === 0 || duration <= 0) return null;
  let prev = -1;
  let next = -1;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i][0] >= t) {
      next = i;
      break;
    }
    prev = i;
  }
  const first = keys[0];
  const last = keys[keys.length - 1];
  let ta: number, tb: number, va: T, vb: T;
  if (prev >= 0 && next >= 0) {
    [ta, va] = keys[prev];
    [tb, vb] = keys[next];
  } else if (prev >= 0) {
    [ta, va] = keys[prev];
    if (hold) {
      tb = duration;
      vb = va;
    } else {
      tb = first[0] + (quat && first[0] === ta ? 0 : duration);
      vb = first[1];
    }
  } else if (t === 0 && !hold) {
    [ta, va] = keys[next];
    tb = ta;
    vb = va;
  } else if (quat && hold) {
    ta = 0;
    tb = first[0];
    va = vb = first[1];
  } else {
    ta = last[0] - (quat && first[0] === last[0] ? 0 : duration);
    va = last[1];
    [tb, vb] = first;
  }
  return tb !== ta ? mix(va, vb, (t - ta) / (tb - ta)) : va;
}

const lerp3 = (a: V3, b: V3, f: number): V3 => [
  a[0] + (b[0] - a[0]) * f,
  a[1] + (b[1] - a[1]) * f,
  a[2] + (b[2] - a[2]) * f,
];

/** What an animation changes in node `id` at tick `t` (already inside the duration). */
function nodePose(anim: AnimDef, id: number, t: number): NodePose | undefined {
  const n = anim.nodes.get(id);
  if (!n) return undefined;
  const d = anim.duration;
  const h = anim.hold;
  return {
    position: sample(n.positions, t, d, h, lerp3) ?? undefined,
    offset: sample(n.offsets, t, d, h, lerp3) ?? undefined,
    scale: sample(n.scales, t, d, h, lerp3) ?? undefined,
    size: sample(n.sizes, t, d, h, lerp3) ?? undefined,
    rotation: sample(n.orientations, t, d, h, quatSlerp, true) ?? undefined,
  };
}

/**
 * Positions and colours of the model's vertices at time `seconds` of the animation, in the order of
 * buildModelGeometry's vertices (the UVs and indices stay the same). The animation loops; with `hold` it stops.
 */
export function animatePositions(
  def: ModelDef,
  anim: AnimDef,
  seconds: number,
  positions: Float32Array,
  colors: Float32Array,
): void {
  const ticks = seconds * TICKS_PER_SECOND;
  const t = anim.duration > 0 ? (anim.hold ? Math.min(ticks, anim.duration) : ticks % anim.duration) : 0;
  let v = 0;
  walkQuads(
    def,
    (id) => nodePose(anim, id, t),
    (_uv, w) => {
      const [r, g, b] = shadeFor(w);
      for (let i = 0; i < 4; i++, v++) {
        positions[v * 3] = w[i][0];
        positions[v * 3 + 1] = w[i][1];
        positions[v * 3 + 2] = w[i][2];
        colors[v * 3] = r;
        colors[v * 3 + 1] = g;
        colors[v * 3 + 2] = b;
      }
    },
  );
}

/** Face shade from its normal, blending the game's per-axis shades. */
function shadeFor(p: V3[]): [number, number, number] {
  const ax = p[1][0] - p[0][0],
    ay = p[1][1] - p[0][1],
    az = p[1][2] - p[0][2];
  const bx = p[2][0] - p[0][0],
    by = p[2][1] - p[0][1],
    bz = p[2][2] - p[0][2];
  let nx = ay * bz - az * by,
    ny = az * bx - ax * bz,
    nz = ax * by - ay * bx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;
  const s = nx * nx * 0.6 + nz * nz * 0.8 + ny * ny * (ny > 0 ? 1 : 0.5);
  return [s, s, s];
}

/** Model rotation around Y (degrees) by block metadata, as the client applies it. */
export function modelRotationDeg(meta: number): number {
  // 100 + n: a turn by n sixteenths of a full circle (standing signs).
  if (meta >= 100) return -((meta - 100) * 22.5);
  switch (meta) {
    case 2:
      return -180;
    case 4:
      return -90;
    case 5:
      return 90;
    default:
      return 0;
  }
}
