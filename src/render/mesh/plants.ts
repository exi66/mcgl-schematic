// Plants (client render type 1): two crossed vertical planes, 0.45 either side of the block centre, one block high,
// each visible from both sides. The texture is the block's slot; no face shading.
import { tileX, tileY } from '../atlas';
import type { GeoBuilder } from './geometry';

const A = 512;

export function drawCross(
  g: GeoBuilder,
  x: number,
  y: number,
  z: number,
  slot: number,
  tint: [number, number, number] = [1, 1, 1],
): void {
  const U = tileX(slot);
  const V = tileY(slot);
  const u0 = U / A;
  const u1 = (U + 15.99) / A;
  const v0 = V / A;
  const v1 = (V + 15.99) / A;
  const xa = x + 0.5 - 0.45;
  const xb = x + 0.5 + 0.45;
  const za = z + 0.5 - 0.45;
  const zb = z + 0.5 + 0.45;
  g.color(tint[0], tint[1], tint[2]);
  // Plane xa,za → xb,zb and plane xa,zb → xb,za; each emitted facing both ways.
  for (const [x0, z0, x1, z1] of [
    [xa, za, xb, zb],
    [xa, zb, xb, za],
  ]) {
    const quad: [number, number, number, number, number][] = [
      [x0, y + 1, z0, u0, v0],
      [x0, y, z0, u0, v1],
      [x1, y, z1, u1, v1],
      [x1, y + 1, z1, u1, v0],
    ];
    for (const [px, py, pz, u, v] of quad) g.vertex(px, py, pz, u, v);
    for (let i = 3; i >= 0; i--) g.vertex(quad[i][0], quad[i][1], quad[i][2], quad[i][3], quad[i][4]);
  }
}
