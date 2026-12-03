// Cartoon look: flat cel shading (2 hard light bands) instead of smooth realistic shading.
import * as THREE from 'three';
import { TEX, painted } from './textures.js';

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

/** Wall material with vertical board grooves and a darker skirting board, drawn from world position
 *  so it doesn't stretch on wall segments of different lengths. */
export function panelled(color) {
  const m = toon({ color });
  const usePaint = painted.wall ? 1 : 0; // painted panelling from assets/textures/wall.jpg, if it loaded
  if (usePaint) m.color.set('#ffffff');
  m.onBeforeCompile = s => {
    s.uniforms.uWall = { value: TEX.wall }; s.uniforms.uPaint = { value: usePaint };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
        #endif
        vWP = (modelMatrix * wp4).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform sampler2D uWall;\nuniform float uPaint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (uPaint > 0.5) diffuseColor.rgb *= texture2D(uWall, vec2((vWP.x + vWP.z) * 0.75, vWP.y / 0.8)).rgb;
        else {
          float u = (vWP.x + vWP.z) * 6.0;
          float d = abs(fract(u) - 0.5);
          float w = fwidth(u);
          diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.5 - 0.06 - w, 0.5 - 0.06 + w, d);
        }
        if (vWP.y < 0.09) diffuseColor.rgb *= vec3(0.78, 0.66, 0.55);`);
  };
  m.customProgramCacheKey = () => 'panelled' + usePaint;
  return m;
}

/** Turn off the black outline for things like floors and roads. */
export function noOutline(material) {
  material.userData.outlineParameters = { visible: false };
  return material;
}
