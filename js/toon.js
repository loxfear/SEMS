// Cartoon look: flat cel shading (3 hard light bands) instead of smooth realistic shading.
import * as THREE from 'three';

const bands = new Uint8Array([150, 255]); // flat cartoon look: one shadow tone, one lit tone
export const GRADIENT = new THREE.DataTexture(bands, bands.length, 1, THREE.RedFormat);
GRADIENT.minFilter = GRADIENT.magFilter = THREE.NearestFilter;
GRADIENT.generateMipmaps = false;
GRADIENT.needsUpdate = true;

/** Drop-in for MeshStandardMaterial params (roughness etc. are ignored). */
export function toon(params = {}) {
  const { roughness, metalness, flatShading, ...rest } = params;
  return new THREE.MeshToonMaterial({ gradientMap: GRADIENT, ...rest });
}

/** Turn off the black outline for things like floors and roads. */
export function noOutline(material) {
  material.userData.outlineParameters = { visible: false };
  return material;
}
