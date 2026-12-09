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
  // Sun through windows is worked out exactly per pixel (so its edges stay sharp however close you zoom): `idx`
  // says, per light-map texel, which openings (up to 4, numbered from 1) might shine there; `ops` holds each
  // opening (row 0: its two ends x, z in world space; row 1: bottom and top heights); `sun` points at the sun.
  idx: { value: null },
  ops: { value: null },
  sun: { value: new THREE.Vector3(0, 1, 0) },
};
{ // until the world makes the real one: everywhere is outdoors
  const t = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1); t.needsUpdate = true; LM.map.value = t;
  const i = new THREE.DataTexture(new Uint8Array(4), 1, 1); i.needsUpdate = true; LM.idx.value = i;
  LM.ops.value = opsTexture(new Float32Array(8), 1);
}
/** The openings list as a float texture (nearest, read with texelFetch). */
export function opsTexture(data, n) {
  const t = new THREE.DataTexture(data, n, 2, THREE.RGBAFormat, THREE.FloatType);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

const WALL_SKIP = 0.1;   // half a wall's thickness and a bit (see lmBeam)
const WALL_TOP = 2.3, WALL_CUT = 0.8; // how tall a house's walls stand (and their cap 6 cm on top), and cut down when you look in (world.js WALL_FULL, WALL_H; it imports this file)
const NORMAL_PUSH = 0.2; // read the map a little in front of the surface, so a wall's two faces read their own side
const LIGHTS = THREE.ShaderChunk.lights_toon_pars_fragment
  .replace('getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;', 'getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color * lmV.r;')
  .replace('reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.indirectDiffuse += ( irradiance * lmV.g + uLmGlow * lmV.b ) * BRDF_Lambert( material.diffuseColor );');
if (!LIGHTS.includes('lmV.r') || !LIGHTS.includes('lmV.g')) console.warn('lightmap: three.js toon chunk changed, indoor light is off');

/** Make a toon shader read the light map. `glass` also glows when the room on its far side (from the camera) is lit. */
export function lmPatch(s, glass = false) {
  s.uniforms.uLm = LM.map; s.uniforms.uLmDims = LM.dims; s.uniforms.uLmGlow = LM.glow;
  s.uniforms.uLmIdx = LM.idx; s.uniforms.uLmOps = LM.ops; s.uniforms.uLmSun = LM.sun;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vLmP; varying vec3 vLmW;${glass ? '\nvarying vec3 vLmQ;' : ''}`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec4 lw = vec4(transformed, 1.0); vec3 ln = objectNormal;
        #ifdef USE_INSTANCING
          lw = instanceMatrix * lw; ln = mat3(instanceMatrix) * ln;
        #endif
        lw = modelMatrix * lw; ln = normalize(mat3(modelMatrix) * ln);
        vLmW = lw.xyz; vLmP = lw.xyz + ln * ${NORMAL_PUSH};${glass ? `\n        vLmQ = lw.xyz - ln * ${NORMAL_PUSH};` : ''}
      }`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>
      #define LM_SHADOW
      uniform sampler2D uLm; uniform vec4 uLmDims; uniform vec3 uLmGlow;
      uniform sampler2D uLmIdx; uniform sampler2D uLmOps; uniform vec3 uLmSun;
      varying vec3 vLmP; varying vec3 vLmW;${glass ? '\nvarying vec3 vLmQ;' : ''}
      vec4 lmV = vec4(1.0, 1.0, 0.0, 0.0);
      float lmShadowK = 1.0;
      vec4 lmAt(vec3 p) {
        float lv = max(floor(p.y / uLmDims.w + 0.05), 0.0);
        if (lv > uLmDims.z - 1.0) return vec4(1.0, 1.0, 0.0, 1.0); // above the top floor's roof
        vec2 uv = vec2((p.x + uLmDims.x * 0.5) / uLmDims.x, (p.z + uLmDims.y * 0.5) / uLmDims.y);
        float e = 0.5 / (uLmDims.y * ${LM_RES}.0);
        uv.y = (lv + clamp(uv.y, e, 1.0 - e)) / uLmDims.z;
        return texture2D(uLm, uv);
      }
      // Is there a room right beside this spot (either side of a wall it's on)?
      bool lmRoomBy(vec3 p) {
        return min(min(lmAt(p + vec3(0.15, 0.0, 0.0)).g, lmAt(p - vec3(0.15, 0.0, 0.0)).g),
                   min(lmAt(p + vec3(0.0, 0.0, 0.15)).g, lmAt(p - vec3(0.0, 0.0, 0.15)).g)) < 0.995;
      }
      // How far inside opening n's sunbeam the point w is, in metres (negative: outside it)
      float lmBeam(float n, vec3 w) {
        vec4 a = texelFetch(uLmOps, ivec2(int(n) - 1, 0), 0), b = texelFetch(uLmOps, ivec2(int(n) - 1, 1), 0);
        vec2 E = a.zw - a.xy, d = a.xy - w.xz;
        float det = uLmSun.z * E.x - uLmSun.x * E.y;
        if (abs(det) < 1e-4) return -1.0;
        float t = (d.y * E.x - d.x * E.y) / det, u = (uLmSun.x * d.y - uLmSun.z * d.x) / det; // w + sun·t hits the wall at u along it
        float y = w.y + uLmSun.y * t;
        // (the opening is measured in the middle of the wall: the wall's own inside face, beside the window, isn't in
        // the beam, though a line from it to the sun passes through the window's middle. It lit a band beside the frame)
        if (abs(d.y * E.x - d.x * E.y) < ${WALL_SKIP} * length(E)) return -1.0;
        return t < 0.0 ? -1.0 : min(min(u, 1.0 - u) * length(E), min(y - b.x, b.y - y));
      }
      // Sun through windows at this spot (p: where to look up which windows, w: the surface itself)
      float lmSunIn(vec3 p, vec3 w) {
        float lv = max(floor(p.y / uLmDims.w + 0.05), 0.0);
        if (lv > uLmDims.z - 1.0) return 0.0;
        ivec2 sz = textureSize(uLmIdx, 0); int rows = sz.y / int(uLmDims.z);
        ivec2 ij = ivec2(clamp(floor((p.x / uLmDims.x + 0.5) * float(sz.x)), 0.0, float(sz.x - 1)),
                         clamp(floor((p.z / uLmDims.y + 0.5) * float(rows)), 0.0, float(rows - 1)) + lv * float(rows));
        vec4 ids = floor(texelFetch(uLmIdx, ij, 0) * 255.0 + 0.5);
        float best = -1.0;
        if (ids.x > 0.0) best = max(best, lmBeam(ids.x, w));
        if (ids.y > 0.0) best = max(best, lmBeam(ids.y, w));
        if (ids.z > 0.0) best = max(best, lmBeam(ids.z, w));
        if (ids.w > 0.0) best = max(best, lmBeam(ids.w, w));
        return best;
      }`)
    .replace('#include <lights_toon_pars_fragment>', LIGHTS)
    .replace('#include <lights_fragment_begin>', `lmV = lmAt(vLmP);
      // The top of a house's wall, standing or cut down (seen when you look inside, with the floor above and the roof
      // hidden): lit like outdoors, the open sky it is then, without the light of a room upstairs (it read that floor's)
      // or any shadow (the hidden roof's and walls' full height, still cast for the garden by World._shadowHouse, fell
      // across it). Facing up, at either height, by a room.
      float lmTop = vLmW.y - max(floor(vLmW.y / uLmDims.w + 0.05), 0.0) * uLmDims.w;
      lmTop += lmTop < 0.0 ? uLmDims.w : 0.0; // (floor() above counts a wall's top as the next floor up)
      bool lmWallTop = vLmP.y - vLmW.y > ${(NORMAL_PUSH * 0.9).toFixed(2)} && (abs(lmTop - ${WALL_TOP} - 0.03) < 0.05 || abs(lmTop - ${WALL_CUT}) < 0.04)
        && lmRoomBy(vLmW - vec3(0.0, 0.5, 0.0));
      if (lmWallTop) lmV.rg = vec2(1.0);
      {
        // indoors (less sky than outside): the sun only gets in through windows, worked out exactly here so the
        // patch has a crisp, anti-aliased edge at any zoom; elsewhere just a little bounce
        float beam = lmSunIn(vLmP, vLmW);
        float aa = min(fwidth(beam) * 0.75, 0.05) + 0.002;
        float sunPatch = smoothstep(-aa, aa, beam);
        lmV.r = lmV.g < 0.995 ? mix(0.11, 1.0, sunPatch) : lmV.r;
        // no shadow map indoors: the patches above already have the window's shape, and it only added streaky bits
        // of window frame and wall inside them, and darkened the faint bounce wherever full-height walls stood
        // between the room and the sun (a room went darker whenever the walls in front of the camera stood up)
        lmShadowK = lmV.g < 0.995 ? 0.0 : 1.0;
        if (lmWallTop) lmShadowK = 0.0;
        // soft shadows from above on the floors indoors (4th channel: see World._floorShade): on the floor itself only,
        // not on rugs lying on it (a centimetre up) or anything else
        float lmUp = vLmW.y - max(floor(vLmW.y / uLmDims.w + 0.05), 0.0) * uLmDims.w;
        lmV.rgb *= mix(lmV.a, 1.0, step(0.004, abs(lmUp)));
      }
#include <lights_fragment_begin>`);
  // Glass glows with the lit room on the far side of it from you (not the light spilling outside), and isn't lit up
  // by lamps itself, so from inside a lit room at night you still see out into the dark
  if (glass) s.fragmentShader = s.fragmentShader
    .replace('float beam = lmSunIn(vLmP, vLmW);', 'float beam = lmSunIn(vLmP, vLmW); lmV.b = 0.0;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec4 far = lmAt(dot(cameraPosition - vLmW, vLmP - vLmQ) > 0.0 ? vLmQ : vLmP);
        totalEmissiveRadiance += uLmGlow * (far.g < 0.995 ? far.b : 0.0) * 0.9; }`);
}
// Every toon material gets it (ones with their own onBeforeCompile call lmPatch themselves)
THREE.MeshToonMaterial.prototype.onBeforeCompile = function (s) { lmPatch(s, this.userData.lmGlass === true); };
THREE.MeshToonMaterial.prototype.customProgramCacheKey = function () { return this.userData.lmGlass === true ? 'lm-glass' : 'lm'; };
