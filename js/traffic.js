// Cars going past on the street in front of the lot, now and then, both ways (on the left, it's that kind of
// country). Nobody stops; the police car comes by more often when the cops are interested in you.
import * as THREE from 'three';
import { toon } from './toon.js';

const PAINT = ['#b8433a', '#3d6b8a', '#e8e2d4', '#5f8f9a', '#d9a441', '#4a4d52', '#7a8a4a', '#8a5a7a', '#c96f3a'];
const geo = new Map();
const boxGeo = (w, h, d) => { const k = `${w},${h},${d}`; if (!geo.has(k)) geo.set(k, new THREE.BoxGeometry(w, h, d)); return geo.get(k); };
const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, toon({ color: c })); return mats.get(c); };
function box(g, w, h, d, c, x, y, z) {
  const m = new THREE.Mesh(boxGeo(w, h, d), typeof c === 'string' ? mat(c) : c);
  m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
}
const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 14).rotateX(Math.PI / 2);
const GLASS = '#2f3d48', TYRE = '#222226';

/** A car facing +x: `kind` small, estate, van or police. Returns { g, wheels, lamps }. */
function makeCar(kind, paint, o = {}) {
  const g = new THREE.Group(), wheels = [], lamp = toon({ color: '#f6e9b8', emissive: '#000000' });
  let flash = null;
  const L = kind === 'van' ? 4.4 : kind === 'small' ? 3.2 : 3.9, W = 1.7;
  if (kind === 'van') {
    box(g, L, 1.5, W, o.customs ? '#f3f4f2' : paint, 0, 1.15, 0);
    box(g, 0.05, 0.6, W - 0.2, GLASS, L / 2, 1.45, 0);
    for (const s of [-1, 1]) box(g, 0.9, 0.5, 0.02, GLASS, L / 2 - 0.6, 1.5, s * W / 2);
    box(g, 1.8, 0.35, 0.02, o.sign || '#f3f4f2', -0.5, 1.2, W / 2 + 0.01); box(g, 1.8, 0.35, 0.02, o.sign || '#f3f4f2', -0.5, 1.2, -W / 2 - 0.01); // a sign on the side
    if (o.stripe) for (const s of [-1, 1]) box(g, L - 0.4, 0.12, 0.02, o.stripe, 0, 0.75, s * (W / 2 + 0.012));
    if (o.ladder) { for (const s of [-0.35, 0.35]) box(g, 3.2, 0.05, 0.06, '#b8bcc0', -0.3, 1.98, s); for (let i = 0; i < 8; i++) box(g, 0.04, 0.04, 0.7, '#b8bcc0', -1.8 + i * 0.43, 1.98, 0); }
    if (o.hatch) { box(g, 1.0, 0.75, 0.05, '#2b2b2b', 0, 1.25, -W / 2 - 0.02); box(g, 1.2, 0.08, 0.3, o.stripe || '#d8392f', 0, 1.67, -W / 2 - 0.15); } // (a serving hatch, with an awning)
    if (o.dish) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#e8e8e8')); d.rotation.z = 1.2; d.position.set(-1.2, 2.1, 0); g.add(d); }
    if (o.customs) {
      const navy = '#2d3a56', gold = '#c9a04e';
      for (const s of [-1, 1]) {
        box(g, L - 0.08, 0.22, 0.025, navy, 0, 1.02, s * (W / 2 + 0.025));
        // A plain shield silhouette, legible at street-camera distance.
        const shape = new THREE.Shape();
        shape.moveTo(-0.15, 0.12); shape.lineTo(0.15, 0.12); shape.lineTo(0.13, -0.04);
        shape.lineTo(0, -0.18); shape.lineTo(-0.13, -0.04); shape.closePath();
        const crest = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(gold));
        crest.position.set(-0.55, 1.55, s * (W / 2 + 0.031));
        crest.rotation.y = s < 0 ? Math.PI : 0;
        g.add(crest);
      }
      box(g, 0.72, 0.045, 0.32, navy, 0.15, 1.925, 0);
      box(g, 0.3, 0.105, 0.3, '#4b83ad', 0.15, 2.0, -0.18);
      box(g, 0.3, 0.105, 0.3, '#4b83ad', 0.15, 2.0, 0.18);
    }
  } else {
    box(g, L, 0.62, W, paint, 0, 0.72, 0);
    const cab = kind === 'small' ? 1.7 : 2.3;
    box(g, cab, 0.55, W - 0.12, paint, kind === 'estate' ? -0.35 : -0.15, 1.3, 0);
    box(g, 0.04, 0.42, W - 0.3, GLASS, (kind === 'estate' ? -0.35 : -0.15) + cab / 2 + 0.01, 1.3, 0);
    for (const s of [-1, 1]) box(g, cab - 0.3, 0.38, 0.02, GLASS, kind === 'estate' ? -0.35 : -0.15, 1.32, s * (W - 0.12) / 2);
    if (kind === 'police') {
      box(g, L + 0.02, 0.16, W + 0.02, '#f1c232', 0, 0.78, 0); // the stripe
      flash = [toon({ color: '#2e6fd8', emissive: '#000000' }), toon({ color: '#d8392f', emissive: '#000000' })]; // (the lights: they go when it's on a job)
      box(g, 0.5, 0.12, 0.3, flash[0], -0.15, 1.64, 0.18); box(g, 0.5, 0.12, 0.3, flash[1], -0.15, 1.64, -0.18);
    }
  }
  box(g, 0.08, 0.14, W - 0.2, '#b8bcc0', L / 2, 0.5, 0); box(g, 0.08, 0.14, W - 0.2, '#b8bcc0', -L / 2, 0.5, 0); // bumpers
  const lamps = [];
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(boxGeo(0.05, 0.14, 0.3), lamp); m.position.set(L / 2 + 0.02, 0.78, s * 0.55); g.add(m); lamps.push(m);
    box(g, 0.05, 0.14, 0.26, '#c0392b', -L / 2 - 0.02, 0.78, s * 0.55);
  }
  for (const x of [L / 2 - 0.75, -L / 2 + 0.75]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat(TYRE)); w.position.set(x, 0.3, s * (W / 2 - 0.05)); w.castShadow = true; g.add(w); wheels.push(w);
  }
  return { g, wheels, lamp, L, flash };
}

export class Traffic {
  /** `parent`: the street's group; `roadZ`: the middle of the road. */
  constructor(parent, roadZ) {
    this.parent = parent; this.roadZ = roadZ;
    this.cars = []; this.next = 4 + Math.random() * 10; this.night = false;
    this.heat = 0; // (0–100: how interested the cops are; more police cars)
  }
  setNight(n) { this.night = n; for (const c of this.cars) c.lamp.emissive.set(n ? '#f6e0a0' : '#000000'); }
  spawn() {
    const police = Math.random() < 0.03 + this.heat / 400;
    const kind = police ? 'police' : ['small', 'small', 'estate', 'estate', 'van'][Math.floor(Math.random() * 5)];
    const paint = police ? '#f3f4f2' : PAINT[Math.floor(Math.random() * PAINT.length)];
    const c = makeCar(kind, paint), dir = Math.random() < 0.5 ? 1 : -1;
    c.dir = dir; c.speed = (kind === 'van' ? 8 : 10) + Math.random() * 4;
    c.g.position.set(-dir * 95, 0, this.roadZ - dir * 1.05); // (on the left of the road, going its way)
    c.g.rotation.y = dir > 0 ? 0 : Math.PI;
    c.lamp.emissive.set(this.night ? '#f6e0a0' : '#000000');
    this.parent.add(c.g); this.cars.push(c);
  }
  /**
   * A police car that drives up and parks at `x` on this side of the road, lights going: `onStop()` once it's there.
   * Returns it; `.leave()` sends it off again. (Only one at a time: asking again while one's here gives that one.)
   */
  police(x, onStop) {
    const was = this.cars.find(c => c.job && c.flash);
    if (was) { if (was.parked) setTimeout(onStop, 0); else was.onStop.push(onStop); return was; }
    return this.park('police', '#f3f4f2', x, onStop);
  }
  /** Any car (or van: `o` sign, stripe, ladder, hatch, dish) that drives up and parks at `x`; same as police(). */
  park(kind, paint, x, onStop, o = {}) {
    const c = makeCar(kind, paint, o);
    while (this.cars.some(k => k.job && Math.abs(k.job.x - x) < 5.2)) x += 5.6; // (behind whoever's already parked there)
    c.dir = 1; c.speed = 13; c.job = { x }; c.onStop = [onStop]; c.parked = false;
    c.g.position.set(x - 70, 0, this.roadZ - 1.05);
    c.lamp.emissive.set(this.night ? '#f6e0a0' : '#000000');
    c.leave = () => { if (c.job) { c.job = null; c.leaving = true; c.speed = 0; } };
    this.parent.add(c.g); this.cars.push(c);
    return c;
  }
  /** Off the road for a bit (someone else moves it: a car on your lawn); `release()` puts it back and off it goes. */
  hold(c) { const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); c.job = null; c.speed = 0; }
  release(c) {
    if (this.cars.includes(c)) return;
    c.g.position.set(c.g.position.x, 0, this.roadZ - 1.05); c.g.rotation.set(0, 0, 0); c.dir = 1; c.leaving = true; c.speed = 0; c.alarm = false;
    this.cars.push(c);
  }
  update(dt) {
    dt = Math.min(dt, 0.1);
    this.next -= dt;
    if (this.next <= 0) {
      if (this.cars.length < 3) this.spawn();
      this.next = 6 + Math.random() * 22 * (Math.random() < 0.2 ? 0.25 : 1); // (sometimes two close together)
    }
    const parked = this.cars.find(c => c.job), t = performance.now() / 1000;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      if (c.job) { // pulling in: slow down to a stop on the spot
        const left = c.job.x - c.g.position.x;
        c.speed = Math.min(13, Math.sqrt(Math.max(0, 2 * 6 * left)));
        if (left < 0.03) { c.speed = 0; c.g.position.x = c.job.x; if (!c.parked) { c.parked = true; const fs = c.onStop; c.onStop = []; fs.forEach(f => f?.()); } }
      } else if (c.leaving) c.speed = Math.min(12, c.speed + 5 * dt); // (pulling away)
      if (c.alarm) c.lamp.emissive.set(Math.floor(t * 3) % 2 ? '#ffb347' : '#000000'); // (a car alarm: the lights going)
      if (c.flash) { const on = Math.floor(t * 4) % 2; c.flash[0].emissive.set(c.job && on ? '#2e6fd8' : '#000000'); c.flash[1].emissive.set(c.job && !on ? '#d8392f' : '#000000'); }
      c.g.position.x += c.dir * c.speed * dt;
      for (const w of c.wheels) w.rotation.z -= c.speed * dt / 0.3;
      // round a parked police car (out into the middle of the road and back)
      if (c.dir > 0 && !c.job) {
        const lane = this.roadZ - 1.05, dx = parked ? parked.g.position.x - c.g.position.x : 99;
        const want = parked && dx > -6 && dx < 12 ? this.roadZ + 0.3 : lane;
        c.g.position.z += (want - c.g.position.z) * Math.min(1, dt * 2.5);
      }
      if (Math.abs(c.g.position.x) > 100) {
        this.parent.remove(c.g); c.lamp.dispose(); c.flash?.forEach(m => m.dispose()); this.cars.splice(i, 1);
      }
    }
  }
}
