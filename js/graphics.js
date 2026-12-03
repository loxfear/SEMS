// Rendering quality. "High" adds soft ambient occlusion (contact shadows in corners and under
// furniture), a glow around lamps and lit windows at night, multisampled edges and sharper sun
// shadows. "Low" is plain rendering for slow phones. "Auto" starts high and drops to low if the
// frame rate tanks.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';

// Thin dark-brown ink lines, like the concept art (colour is linear: ≈ #3a2618).
const OUTLINE = { defaultThickness: 0.0045, defaultColor: [0.04, 0.02, 0.009], defaultAlpha: 1 };

/** The scene render, but drawn through the OutlineEffect so the ink lines land in the composer. */
class OutlinedRenderPass extends RenderPass {
  constructor(scene, camera, outline) { super(scene, camera); this.outline = outline; }
  render(renderer, ...args) {
    const real = renderer.render;
    renderer.render = (s, c) => { renderer.render = real; this.outline.render(s, c); };
    try { super.render(renderer, ...args); } finally { renderer.render = real; }
  }
}

// Final colour grade: a touch warmer and punchier, with soft dark corners (like an illustration).
const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = (c - 0.5) * 1.06 + 0.5;                 // a little contrast
      c *= vec3(1.03, 1.0, 0.94);                 // warm
      vec2 d = vUv - 0.5;
      c *= 1.0 - smoothstep(0.45, 0.9, length(d * vec2(1.0, 0.8))) * 0.18; // soft vignette
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

const KEY = 'littlelives.gfx';
const MODES = ['auto', 'high', 'low'];

export class Graphics {
  constructor(renderer, scene, camera, sun, onDrop) {
    Object.assign(this, { renderer, scene, camera, sun, onDrop });
    this.mode = MODES.includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'auto';
    this.high = this.mode !== 'low';
    this.composer = null;
    this.outline = new OutlineEffect(renderer, OUTLINE);
    this.frames = 0; this.elapsed = 0; this.checked = false;
    this.apply();
  }

  get label() { return { auto: `Auto (${this.high ? 'high' : 'low'})`, high: 'High', low: 'Low' }[this.mode]; }

  cycle() {
    this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length];
    try { localStorage.setItem(KEY, this.mode); } catch { /* ignore */ }
    this.high = this.mode !== 'low';
    this.frames = 0; this.elapsed = 0; this.checked = this.mode !== 'auto';
    this.apply();
  }

  build() {
    const w = innerWidth, h = innerHeight;
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(this.renderer, target);
    c.addPass(new OutlinedRenderPass(this.scene, this.camera, this.outline));
    const ao = new GTAOPass(this.scene, this.camera, w, h);
    ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 12 });
    ao.blendIntensity = 0.85;
    c.addPass(ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.45, 0.5, 0.92);
    this.bloom.enabled = false; // night only
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    c.addPass(new ShaderPass(GRADE));
    this.composer = c;
  }

  apply() {
    const r = this.renderer;
    r.setPixelRatio(this.high ? Math.min(devicePixelRatio, 2) : 1);
    r.setSize(innerWidth, innerHeight);
    const size = this.high ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
    if (this.high && !this.composer) this.build();
    if (this.composer) { this.composer.setPixelRatio(r.getPixelRatio()); this.composer.setSize(innerWidth, innerHeight); }
  }

  resize() { this.apply(); }

  setNight(night) { if (this.bloom) this.bloom.enabled = night > 0.3; }

  render(dt) {
    if (this.high && this.composer) this.composer.render(dt);
    else this.outline.render(this.scene, this.camera);
    // Auto: after a few seconds, fall back to low if it's struggling
    if (this.mode === 'auto' && this.high && !this.checked && !document.hidden) {
      this.elapsed += dt;
      if (this.elapsed < 2) return; // skip the first hitchy seconds (shaders compiling)
      this.frames++;
      if (this.elapsed > 8) {
        this.elapsed -= 2;
        const fps = this.frames / this.elapsed;
        this.checked = true;
        if (fps < 30) { this.high = false; this.apply(); this.onDrop?.(fps); }
      }
    }
  }
}
