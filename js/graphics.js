// Rendering quality. "High" adds soft ambient occlusion (contact shadows in corners and under
// furniture), multisampled edges and sharper sun
// shadows. "Medium" drops the occlusion, "Low" is plain rendering for slow phones. "Auto" starts high and
// steps down a tier at a time if frames stay slow once the game has settled.
import * as THREE from 'three';
import { vw, vh } from './viewport.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutlineEffect } from './outline.js'; // (three's, changed: see there)
import { INK, INK_COLOR } from './toon.js';

// Thin dark-brown ink lines: the grass tufts' brown, darkened (INK_COLOR). The walls' painted-on edges in toon.js
// match them (see INK). The same width on screen at every zoom: 0.24% of the screen's height (about 1.5 pixels on a 1200-pixel-high screen). (outline.js can also make them a
// width in the world, between a least and a most on screen; pinning both to one width holds them steady.)
const OUTLINE = { defaultThickness: 0.015, minThickness: 0.0024, maxThickness: 0.0024, defaultColor: INK_COLOR, defaultAlpha: 1 };

/** The scene render, but drawn through the OutlineEffect so the ink lines land in the composer. */
class OutlinedRenderPass extends RenderPass {
  constructor(scene, camera, outline) { super(scene, camera); this.outline = outline; }
  render(renderer, ...args) {
    const real = renderer.render;
    renderer.render = (s, c) => { renderer.render = real; this.outline.render(s, c); };
    try { super.render(renderer, ...args); } finally { renderer.render = real; }
  }
}

// three r180's GTAOPass crashes when handed an existing depth buffer (it still pokes at its own normal
// target): give it an empty one. It's never drawn into, so it never takes any memory.
const setGBuffer = GTAOPass.prototype.setGBuffer;
GTAOPass.prototype.setGBuffer = function (depthTexture, normalTexture) {
  if (depthTexture && !this.normalRenderTarget) this.normalRenderTarget = new THREE.WebGLRenderTarget(1, 1);
  return setGBuffer.call(this, depthTexture, normalTexture);
};

// Final colour grade: a touch warmer and punchier, with soft dark corners (like an illustration). Done inside the
// output pass (tone mapping + sRGB) so it costs no extra full-screen pass.
const GRADE = `
      vec3 c = gl_FragColor.rgb;
      c = (c - 0.5) * 1.06 + 0.5;                 // a little contrast
      c *= vec3(1.03, 1.0, 0.94);                 // warm
      vec2 d = vUv - 0.5;
      c *= 1.0 - smoothstep(0.45, 0.9, length(d * vec2(1.0, 0.8))) * 0.18; // soft vignette
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
`;
function gradedOutput() {
  const p = new OutputPass(), f = p.material.fragmentShader, i = f.lastIndexOf('}');
  p.material.fragmentShader = f.slice(0, i) + GRADE + f.slice(i);
  return p;
}

const KEY = 'littlelives.gfx';
const MODES = ['auto', 'high', 'medium', 'low'];
// Quality tiers: 2 = high (ambient occlusion), 1 = medium (everything but AO), 0 = low (no post effects, softer)
const TIER_NAMES = ['low', 'medium', 'high'];
const FIXED = { low: 0, medium: 1, high: 2 }; // (auto: picks its own)
// Phones start at medium: AO over a phone's 3x-density screen costs more than everything else put together
const PHONE = matchMedia('(pointer: coarse)').matches;
const START_TIER = PHONE ? 1 : 2;
// Battery saver: draw at most 30 frames a second (half the work of 60, and the game is slow-paced anyway).
// Off by default (it felt choppy); turn it on in ☰ to save battery.
const FPS_KEY = 'littlelives.fps';

export class Graphics {
  constructor(renderer, scene, camera, sun, onDrop) {
    Object.assign(this, { renderer, scene, camera, sun, onDrop });
    this.mode = MODES.includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'auto';
    this.tier = FIXED[this.mode] ?? START_TIER;
    this.composer = null;
    const f = localStorage.getItem(FPS_KEY);
    this.fps = f === null ? 0 : +f || 0; // 0 = as fast as the screen goes (the default: the saver is opt-in)
    this.outline = new OutlineEffect(renderer, OUTLINE); // (on everything, like the concept: only noOutline() materials go without)
    this.resetCheck();
    this.apply();
  }
  get high() { return this.tier > 0; }

  get label() { return { auto: `Auto (${TIER_NAMES[this.tier]})`, high: 'High', medium: 'Medium', low: 'Low' }[this.mode]; }

  cycle() {
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
    try { localStorage.setItem(KEY, this.mode); } catch { /* ignore */ }
    this.tier = FIXED[this.mode] ?? START_TIER;
    this.resetCheck();
    this.apply();
  }
  get fpsLabel() { return this.fps ? `🔋 Battery saver: on (${this.fps} fps)` : '🔋 Battery saver: off (smoothest)'; }
  toggleFps() {
    this.fps = this.fps ? 0 : 30;
    try { localStorage.setItem(FPS_KEY, String(this.fps)); } catch { /* ignore */ }
    this.resetCheck();
  }
  resetCheck() { this.samples = []; this.warmup = 0; this.checked = this.mode !== 'auto'; }

  build() {
    const w = vw(), h = vh();
    // the scene's depth is kept so ambient occlusion can work from it (instead of drawing everything again)
    // Edge smoothing: 4x multisampling was two thirds of a phone's frame, and on a PC (with the outlines drawn too)
    // more than half of it (9 of 15 ms at 1600x900). SMAA, a pass over the finished picture, looks nearly the same
    // for about 1.5 ms. Phones skip it: their pixels are small enough (and the ink outlines cover enough).
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0, depthTexture: new THREE.DepthTexture(w, h) });
    const c = new EffectComposer(this.renderer, target);
    c.addPass(new OutlinedRenderPass(this.scene, this.camera, this.outline));
    const ao = new GTAOPass(this.scene, this.camera, w, h, { depthTexture: c.renderTarget1.depthTexture });
    ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 8 });
    ao.blendIntensity = 0.85;
    ao.updatePdMaterial({ samples: 8 }); // (its blur: half the default, the shading's soft anyway)
    const setSize = ao.setSize.bind(ao);
    ao.setSize = (sw, sh) => setSize(Math.max(1, Math.round(sw / 2)), Math.max(1, Math.round(sh / 2))); // half resolution: soft anyway
    this.ao = ao;
    c.addPass(ao);
    if (!PHONE) c.addPass(new SMAAPass());
    c.addPass(gradedOutput());
    this.composer = c;
  }

  apply() {
    const r = this.renderer;
    // Sharper than the screen's own pixels costs, and on a big PC screen with Windows' 150% scaling a full-screen
    // window is 2880x1620 (4.7 million pixels, every frame, through every pass). So: at most about 3 million
    // pixels on high and 2 on medium (1080p at 150%: 1.2x and 1x). Small windows and phones are under it anyway.
    const fit = Math.sqrt([Infinity, 2.1e6, 3.1e6][this.tier] / Math.max(1, vw() * vh()));
    r.setPixelRatio(Math.max(0.75, Math.min(devicePixelRatio, [1.25, 2, 2][this.tier], fit)));
    r.setSize(vw(), vh());
    const size = this.tier === 2 ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
    if (this.high && !this.composer) this.build();
    if (this.composer) {
      this.ao.enabled = this.tier === 2;
      this.composer.setPixelRatio(r.getPixelRatio()); this.composer.setSize(vw(), vh());
    }
  }

  resize() { this.apply(); }

  setNight() { /* (no night glow: it didn't suit the flat cartoon look) */ }

  render(dt) {
    // the walls' edge lines, as wide as the outlines (see toon.js): this frame's pixels per metre at 1 m away
    const h = this.high && this.composer ? this.composer.readBuffer.height : this.renderer.getDrawingBufferSize(this._size ||= new THREE.Vector2()).y;
    INK.value.set(OUTLINE.defaultThickness, this.camera.projectionMatrix.elements[5] * h / 2, OUTLINE.minThickness * h / 2, OUTLINE.maxThickness * h / 2);
    if (this.high && this.composer) {
      // The composer swaps its two buffers an odd number of times a frame, so the scene lands in the other one each
      // frame: point the ambient occlusion at this frame's depth (reading last frame's made the shading flicker)
      const depth = this.composer.readBuffer.depthTexture, ao = this.ao;
      if (ao.depthTexture !== depth) { ao.depthTexture = ao.gtaoMaterial.uniforms.tDepth.value = ao.pdMaterial.uniforms.tDepth.value = depth; }
      this.composer.render(dt);
    }
    else this.outline.render(this.scene, this.camera);
    // Auto: watch how long frames take once things have settled, and step down a tier at a time if it's slow
    if (this.checked || document.hidden) return;
    this.warmup += dt;
    if (this.warmup < 5) return;               // loading, shaders compiling, the house being built
    if (dt > 0.25) return;                     // one-off hitches (a new model, a tab switch) don't count
    this.samples.push(dt);
    if (this.samples.length < 240) return;
    const sorted = [...this.samples].sort((a, b) => a - b), typical = sorted[Math.floor(sorted.length / 2)];
    this.samples = [];
    // smooth enough: keep it (when capped, frames only need to keep up with the cap)
    // (the battery saver drops to 20 fps when nothing's happening, so judge against that)
    if (typical <= (this.fps ? 1.3 / 20 : 1 / 40)) { this.checked = true; return; }
    if (this.tier === 0) { this.checked = true; return; }
    this.tier--; this.warmup = 3;              // give the new tier a moment before judging it
    this.apply();
    if (this.tier === 0) this.onDrop?.(1 / typical);
  }
}
