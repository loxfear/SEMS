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

const KEY = 'littlelives.gfx';
const MODES = ['auto', 'high', 'low'];

export class Graphics {
  constructor(renderer, scene, camera, sun, onDrop) {
    Object.assign(this, { renderer, scene, camera, sun, onDrop });
    this.mode = MODES.includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'auto';
    this.high = this.mode !== 'low';
    this.composer = null;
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
    c.addPass(new RenderPass(this.scene, this.camera));
    const ao = new GTAOPass(this.scene, this.camera, w, h);
    ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 12 });
    ao.blendIntensity = 0.85;
    c.addPass(ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.45, 0.5, 0.92);
    this.bloom.enabled = false; // night only
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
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
    else this.renderer.render(this.scene, this.camera);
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
