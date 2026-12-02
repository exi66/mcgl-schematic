// A path of the service as something to play: the particle moves on the screen at a constant speed, whatever its real
// speed is, so the playback runs over the distance covered. The real speed and tick are those of the current point.

import type { Launch } from './api';

export interface Frame {
  /** Schematic cells for the 3D layer (cell n is centred on n). */
  x: number;
  y: number;
  z: number;
  /** Distance covered up to here, cells. */
  t: number;
  tick: number;
  speed: number;
  laps: number;
}

export function toFrames(path: NonNullable<Launch['path']>): Frame[] {
  const frames: Frame[] = [];
  let t = 0;
  for (const [tick, px, pz, speed, laps] of path.points) {
    const x = px - 0.5;
    const z = pz - 0.5;
    const last = frames.at(-1);
    if (last) t += Math.hypot(x - last.x, z - last.z);
    frames.push({ x, y: path.y - 0.5, z, t, tick, speed, laps });
  }
  return frames;
}

export const lengthOf = (frames: readonly Frame[]): number => frames.at(-1)?.t ?? 0;

/** The frame the particle is at after `distance` cells: the last one not farther than that. */
export function frameAt(frames: readonly Frame[], distance: number): Frame {
  if (distance >= lengthOf(frames)) return frames[frames.length - 1];
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid].t <= distance) lo = mid;
    else hi = mid - 1;
  }
  return frames[lo];
}
