// The 3D layer of a launch: the path up to the current moment, the particle, and — once it is over — a marker where it
// ended. Loaded with the first launch: it brings three.js.

import { FrontSide, Group, type Material, type Mesh, type Object3D } from 'three';
import { PathOverlay } from '../../sdk';
import type { Frame } from './timeline';

export interface EndMarker {
  x: number;
  y: number;
  z: number;
  label: string;
  color: string;
}

/** The game draws the particle's model 1.1 times its size: a cube a little larger than the iron block it runs on. */
const SCALE = 1.1;

/** The game's model as the head of the path: standing on the floor of the particle's cell, seen through the blocks. */
function particle(model: Object3D): Object3D {
  model.scale.setScalar(SCALE);
  // the head is put at the centre of the cell, the model's origin is the floor
  model.position.y = -0.5;
  model.traverse((o) => {
    const material = (o as Mesh).material as Material | undefined;
    if (!material) return;
    // Over the blocks (the tube would hide it). A cube needs only its front faces to be right without a depth test.
    material.depthTest = false;
    material.transparent = true;
    material.side = FrontSide;
    o.renderOrder = 26;
  });
  return new Group().add(model);
}

/** `model` — the particle (null: it did not load, a ball instead). */
export function createOverlay(frames: readonly Frame[], end: EndMarker | null, model: Object3D | null) {
  const path = new PathOverlay(frames, model ? { head: particle(model) } : {});
  const marker = new PathOverlay([], { markers: end ? [end] : [] });
  const object = new Group();
  object.add(path.object, marker.object);
  return {
    object,
    show(distance: number, finished: boolean) {
      path.setTime(distance);
      marker.object.visible = finished;
    },
  };
}
