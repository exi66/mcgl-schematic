// Translucent faces are blended in the order they are drawn, so they are drawn from far to near: the quads inside a
// mesh and the meshes among themselves. Redone only when the camera has moved enough to change that order. Pure: the
// viewer feeds it the arrays of its meshes.

export type Point = readonly [number, number, number];

/** The centres of the quads of a geometry (4 vertices a quad, as GeoBuilder makes them). */
export function quadCentres(positions: Float32Array): Float32Array {
  const quads = positions.length / 12;
  const out = new Float32Array(quads * 3);
  for (let q = 0; q < quads; q++)
    for (let a = 0; a < 3; a++) {
      const at = q * 12 + a;
      out[q * 3 + a] = (positions[at] + positions[at + 3] + positions[at + 6] + positions[at + 9]) / 4;
    }
  return out;
}

/** How far along the view a point is. */
export const depthOf = (p: Point, eye: Point, forward: Point): number =>
  (p[0] - eye[0]) * forward[0] + (p[1] - eye[1]) * forward[1] + (p[2] - eye[2]) * forward[2];

/** Rewrites the indices (6 a quad) so that the quads go from far to near. */
export function sortQuads(centres: Float32Array, eye: Point, forward: Point, indices: Uint32Array): void {
  const quads = centres.length / 3;
  const depth = new Float32Array(quads);
  for (let q = 0; q < quads; q++)
    depth[q] = depthOf([centres[q * 3], centres[q * 3 + 1], centres[q * 3 + 2]], eye, forward);
  const order = Array.from({ length: quads }, (_, q) => q).sort((a, b) => depth[b] - depth[a]);
  for (let i = 0; i < quads; i++) {
    const v = order[i] * 4;
    indices.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6);
  }
}

/** Whether the view has changed enough since the last sort: half a block moved or about 5° turned. */
export function viewChanged(eye: Point, forward: Point, lastEye: Point, lastForward: Point): boolean {
  const moved = Math.hypot(eye[0] - lastEye[0], eye[1] - lastEye[1], eye[2] - lastEye[2]);
  const turned = forward[0] * lastForward[0] + forward[1] * lastForward[1] + forward[2] * lastForward[2];
  return moved > 0.5 || turned < 0.996;
}
