// Grass tufts: a few painted sprites (assets/textures/tufts.webp, 4 side by side, each 2.5 wide to 1 tall) standing on the lawn as billboards,
// turned to face the camera in the shader. One instanced mesh per lot / per street, so they cost one draw call each.
import * as THREE from 'three';
import { toon, noOutline } from './toon.js';
import { lmPatch } from './lightmap.js';

const CELLS = 4, ASPECT = 0.4; // (height / width of each painted tuft)
let atlas = null;
const waiting = new Set();
function texture() {
  if (atlas) return atlas;
  atlas = new THREE.TextureLoader().load('assets/textures/tufts.webp', () => { for (const m of waiting) m.visible = true; waiting.clear(); });
  atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4;
  return atlas;
}

// a quad 1 wide and ASPECT tall standing on y = 0 (lit like the ground under it: its normal points up)
const QUAD = (() => {
  const g = new THREE.PlaneGeometry(1, ASPECT); g.translate(0, ASPECT / 2, 0);
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
})();

/** A material for the tufts, tinted `color` (the season). */
export function tuftMaterial(color = '#ffffff') {
  const m = noOutline(toon({ color, map: texture(), alphaTest: 0.5, side: THREE.DoubleSide }));
  m.onBeforeCompile = s => {
    lmPatch(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv.x = (vMapUv.x + aCell) / ${CELLS}.0;`)
      .replace('#include <project_vertex>', `
        // a billboard: the quad's corners laid out across the screen around where the tuft stands
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec2 sz = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        mvPosition.xy += transformed.xy * sz;
        gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}

/** An instanced mesh of tufts at `spots`: [x, y, z, size, cell] each (size: how wide, in metres; cell: which of the painted ones). */
export function tuftMesh(spots, material) {
  const mesh = new THREE.InstancedMesh(QUAD, material, Math.max(1, spots.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const cell = new Float32Array(Math.max(1, spots.length));
  spots.forEach(([x, y, z, s, c], i) => { mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), q, sc.set(s, s, s))); cell[i] = c % CELLS; });
  mesh.count = spots.length;
  mesh.geometry = QUAD.clone(); mesh.geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1));
  mesh.frustumCulled = false; // (the bounding box is the quad's, not the whole lawn's)
  mesh.raycast = () => {};
  const done = mesh.dispose.bind(mesh); mesh.dispose = () => { done(); mesh.geometry.dispose(); waiting.delete(mesh); return mesh; };
  if (!atlas?.image) { mesh.visible = false; waiting.add(mesh); }
  return mesh;
}
export const TUFT_CELLS = CELLS;
