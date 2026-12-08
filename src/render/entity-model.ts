// Models of the game's entities (public/assets/media/graph/mob/<name>/, the client's files): the same format as the block
// models, drawn on their own — not part of the schematic's mesh.

import * as THREE from 'three';
import { loadTexture, modelBasic, toGeometry } from './assets';
import { buildModelGeometry, parseModel } from './model';
import { modelPath } from './model-textures';

/**
 * A model as a mesh of its own: the origin at the bottom centre of a cell, +Y up. A fresh one every call (what removes
 * it from the scene disposes its geometry and texture).
 */
export async function loadEntityModel(name: string): Promise<THREE.Mesh> {
  const base = `${import.meta.env.BASE_URL}assets/${modelPath(`mob:${name}`)}`;
  const [xml, texture] = await Promise.all([
    fetch(`${base}.xml`).then((r) => {
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r.text();
    }),
    loadTexture(`${base}.png`),
  ]);
  const geometry = toGeometry(buildModelGeometry(parseModel(name, xml)));
  return new THREE.Mesh(geometry, modelBasic({ map: texture, alphaTest: 0.5 }));
}
