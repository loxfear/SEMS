// Cartoon look: flat cel shading (2 hard light bands) instead of smooth realistic shading.
import * as THREE from 'three';
import { TEX, painted } from './textures.js';
import { lmPatch } from './lightmap.js';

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
// `corners`: the mesh carries a per-instance `aInk` (vec4: ink the box's vertical corner at -x-z, +x-z, -x+z, +x+z?),
// so wall runs only ink the corners that stick out, not the ones buried in (or flush with) the wall they meet.
export function panelled(color, ink = 'xz', corners = false) {
  // Walls are boxes that overlap at corners and junctions, and the outline effect would ink every box's
  // edge (poking through the wall it joins when zoomed out). So walls get no outline: the shader inks the
  // box edges along the axes in `ink` instead ('xz' = the vertical ends of a run, 'y' = top/bottom edges, '-' = none).
  const m = noOutline(toon({ color }));
  m.onBeforeCompile = s => {
    lmPatch(s); // (inside faces of walls are indoors: see lightmap.js)
    // painted panelling from assets/textures/wall.jpg once it has loaded. Read every frame, so walls (and door and
    // window pieces) made before it arrived switch over too, instead of keeping the drawn grooves.
    s.uniforms.uWall = WALL_TEX; s.uniforms.uPaint = WALL_PAINT; s.uniforms.uCream = WALL_CREAM_LIN; s.uniforms.uInk = INK;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vEdge;\nvarying vec3 vHalf;\nvarying vec3 vAx;' + (corners ? '\nattribute vec4 aInk;\nvarying vec4 vInk;' : ''))
      .replace('#include <project_vertex>', `#include <project_vertex>${corners ? '\n        vInk = aInk;' : ''}
        vec4 wp4 = vec4(transformed, 1.0);
        vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4;
          sc *= vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #endif
        vWP = (modelMatrix * wp4).xyz;
        vEdge = position * sc; vHalf = 0.5 * sc; // box-local position and half size, in metres
        vAx = abs(normal);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vEdge;\nvarying vec3 vHalf;\nvarying vec3 vAx;\nuniform sampler2D uWall;\nuniform float uPaint;\nuniform vec3 uCream;\nuniform vec4 uInk;' + (corners ? '\nvarying vec4 vInk;' : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vAx.y > 0.5) {} // top (and bottom) faces: plain paint in the wall's colour, no panelling stretched across them
        else if (uPaint > 0.5) diffuseColor.rgb = texture2D(uWall, vec2((vWP.x + vWP.z) * 0.75, vWP.y / 0.8)).rgb * diffuseColor.rgb / uCream; // (the painting is plaster-coloured: tinted to the wall's finish)
        else {
          float u = (vWP.x + vWP.z) * 6.0;
          float d = abs(fract(u) - 0.5);
          float w = fwidth(u);
          diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.5 - 0.06 - w, 0.5 - 0.06 + w, d);
        }
        if (vWP.y < 0.09) diffuseColor.rgb *= vec3(0.78, 0.66, 0.55);
        float e = 1e4; // distance to the nearest inked edge, in pixels
        ${corners ? CORNER_INK : `${ink.includes('x') ? 'if (vAx.x < 0.5) e = min(e, (vHalf.x - abs(vEdge.x)) / max(fwidth(vEdge.x), 1e-5));' : ''}
        ${ink.includes('y') ? 'if (vAx.y < 0.5) e = min(e, (vHalf.y - abs(vEdge.y)) / max(fwidth(vEdge.y), 1e-5));' : ''}
        ${ink.includes('z') ? 'if (vAx.z < 0.5) e = min(e, (vHalf.z - abs(vEdge.z)) / max(fwidth(vEdge.z), 1e-5));' : ''}`}
        // as wide as the outlines on everything else (see INK)
        float inkPx = clamp(uInk.x * uInk.y * gl_FragCoord.w, uInk.z, uInk.w);
        float inkMix = smoothstep(inkPx - 0.5, inkPx + 0.5, e);`)
      // drawn over the lit colour, not lit itself: the same colour as the outlines on everything else (they're unlit),
      // in sun or shade (then tone mapping and fog, like theirs)
      .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb = mix(vec3(${INK_COLOR.join(', ')}), gl_FragColor.rgb, inkMix);
        #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => 'panelled' + ink + corners;
  return m;
}
const WALL_CREAM_LIN = { value: new THREE.Color('#efe2c6') }; // (linear, like diffuseColor)
/**
 * The walls' painted-on edge lines, the same width as the outlines (graphics.js sets it every frame): x = the width in
 * metres, y = pixels per metre at 1 m away (the projection's focal length × half the screen's height in pixels),
 * z and w = the least and most width in pixels.
 */
export const INK = { value: new THREE.Vector4(0.015, 800, 1, 4) };
/** The ink's colour (linear), for the outlines and the walls' edges: the dark brown of the grass tufts' painted lines,
 *  with about half black mixed in (on screen, about rgb 27, 17, 2 in daylight). */
export const INK_COLOR = [0.020, 0.0095, 0.001];
const WALL_TEX = { get value() { return TEX.wall; } }, WALL_PAINT = { get value() { return painted.wall ? 1 : 0; } };

// Ink for wall runs (see `corners` above). Sides and ends: their vertical edges, only at the corners flagged in vInk.
// Tops: the end edge if either corner there is inked, the long edges except over the square shared with a wall
// that meets this one there.
const CORNER_INK = `
        vec2 sg = step(0.0, vEdge.xz);
        float ck = dot(vInk, vec4((1.0 - sg.x) * (1.0 - sg.y), sg.x * (1.0 - sg.y), (1.0 - sg.x) * sg.y, sg.x * sg.y));
        float ex = (vHalf.x - abs(vEdge.x)) / max(fwidth(vEdge.x), 1e-5), ez = (vHalf.z - abs(vEdge.z)) / max(fwidth(vEdge.z), 1e-5);
        if (vAx.y < 0.5) {
          if (ck > 0.5) e = vAx.x < 0.5 ? ex : ez;
        } else if (vHalf.x > vHalf.z) { // a run along x
          float endAny = sg.x > 0.5 ? vInk.y + vInk.w : vInk.x + vInk.z;
          if (endAny > 0.5) e = min(e, ex);
          if (vHalf.x - abs(vEdge.x) > ${0.17} || ck > 0.5) e = min(e, ez);
        } else {                        // a run along z
          float endAny = sg.y > 0.5 ? vInk.z + vInk.w : vInk.x + vInk.y;
          if (endAny > 0.5) e = min(e, ez);
          if (vHalf.z - abs(vEdge.z) > ${0.17} || ck > 0.5) e = min(e, ex);
        }`;

/** Turn off the black outline for things like floors and roads. */
export function noOutline(material) {
  material.userData.outlineParameters = { visible: false };
  return material;
}
