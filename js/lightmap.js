// Inside and outside light, without real lights. One small texture (see World.updateLight) says, for every spot
// on every floor: how much sun gets there (R: 1 outdoors, 0 under a roof, except patches through windows and
// doors), how much sky light (G: less indoors, a bit more in rooms with more windows) and how much lamp light (B:
// rooms with a lamp in them, lamps outside, a little spill out of lit windows). Every cartoon material reads it once
// per pixel (see lmPatch) instead of the scene carrying point lights, so lit rooms at night cost nothing extra.
import * as THREE from 'three';

export const LM_RES = 8;     // texels per tile (the sun patches are sharpened in the shader too, see lmPatch)
export const LM_LEVELS = 3;  // one layer per floor (above the top floor it's all open sky)
export const LM = {
  map: { value: null },
  dims: { value: new THREE.Vector4(1, 1, LM_LEVELS, 2.4) }, // width and depth in tiles, layers, floor height
  glow: { value: new THREE.Color(0, 0, 0) },               // lamp colour × how strongly lamps shine right now
};
{ // until the world makes the real one: everywhere is outdoors
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1); t.needsUpdate = true; LM.map.value = t;
}

const NORMAL_PUSH = 0.2; // read the map a little in front of the surface, so a wall's two faces read their own side
const LIGHTS = THREE.ShaderChunk.lights_toon_pars_fragment
  .replace('getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;', 'getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color * lmV.r;')
  .replace('reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.indirectDiffuse += ( irradiance * lmV.g + uLmGlow * lmV.b ) * BRDF_Lambert( material.diffuseColor );');
if (!LIGHTS.includes('lmV.r') || !LIGHTS.includes('lmV.g')) console.warn('lightmap: three.js toon chunk changed, indoor light is off');

/** Make a toon shader read the light map. `glass` also glows when either side of it is a lit room. */
export function lmPatch(s, glass = false) {
  s.uniforms.uLm = LM.map; s.uniforms.uLmDims = LM.dims; s.uniforms.uLmGlow = LM.glow;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vLmP;${glass ? '\nvarying vec3 vLmQ;' : ''}`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec4 lw = vec4(transformed, 1.0); vec3 ln = objectNormal;
        #ifdef USE_INSTANCING
          lw = instanceMatrix * lw; ln = mat3(instanceMatrix) * ln;
        #endif
        lw = modelMatrix * lw; ln = normalize(mat3(modelMatrix) * ln);
        vLmP = lw.xyz + ln * ${NORMAL_PUSH};${glass ? `\n        vLmQ = lw.xyz - ln * ${NORMAL_PUSH};` : ''}
      }`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform sampler2D uLm; uniform vec4 uLmDims; uniform vec3 uLmGlow;
      varying vec3 vLmP;${glass ? '\nvarying vec3 vLmQ;' : ''}
      vec4 lmV = vec4(1.0, 1.0, 0.0, 0.0);
      vec4 lmAt(vec3 p) {
        float lv = max(floor(p.y / uLmDims.w + 0.05), 0.0);
        if (lv > uLmDims.z - 1.0) return vec4(1.0, 1.0, 0.0, 1.0); // above the top floor's roof
        vec2 uv = vec2((p.x + uLmDims.x * 0.5) / uLmDims.x, (p.z + uLmDims.y * 0.5) / uLmDims.y);
        float e = 0.5 / (uLmDims.y * ${LM_RES}.0);
        uv.y = (lv + clamp(uv.y, e, 1.0 - e)) / uLmDims.z;
        return texture2D(uLm, uv);
      }`)
    .replace('#include <lights_toon_pars_fragment>', LIGHTS)
    .replace('#include <lights_fragment_begin>', `lmV = lmAt(vLmP);
      {
        // indoors (less sky than outside): the sun's either in a patch or not, with a crisp, anti-aliased edge
        // (the map is soft at 8 texels a tile; this turns that blur into a sharp cartoon edge), plus a little bounce
        float aa = fwidth(lmV.r) * 0.75 + 0.02;
        float sunPatch = smoothstep(0.5 - aa, 0.5 + aa, lmV.r);
        lmV.r = lmV.g < 0.995 ? mix(0.11, 1.0, sunPatch) : lmV.r;
      }
#include <lights_fragment_begin>`);
  if (glass) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLmGlow * max(lmAt(vLmP).b, lmAt(vLmQ).b) * 0.9;');
}
// Every toon material gets it (ones with their own onBeforeCompile call lmPatch themselves)
THREE.MeshToonMaterial.prototype.onBeforeCompile = function (s) { lmPatch(s, this.userData.lmGlass === true); };
THREE.MeshToonMaterial.prototype.customProgramCacheKey = function () { return this.userData.lmGlass === true ? 'lm-glass' : 'lm'; };
