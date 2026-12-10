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
function makeCar(kind, paint) {
  const g = new THREE.Group(), wheels = [], lamp = toon({ color: '#f6e9b8', emissive: '#000000' });
  const L = kind === 'van' ? 4.4 : kind === 'small' ? 3.2 : 3.9, W = 1.7;
  if (kind === 'van') {
    box(g, L, 1.5, W, paint, 0, 1.15, 0);
    box(g, 0.05, 0.6, W - 0.2, GLASS, L / 2, 1.45, 0);
    for (const s of [-1, 1]) box(g, 0.9, 0.5, 0.02, GLASS, L / 2 - 0.6, 1.5, s * W / 2);
    box(g, 1.8, 0.35, 0.02, '#f3f4f2', -0.5, 1.2, W / 2 + 0.01); box(g, 1.8, 0.35, 0.02, '#f3f4f2', -0.5, 1.2, -W / 2 - 0.01); // a sign on the side
  } else {
    box(g, L, 0.62, W, paint, 0, 0.72, 0);
    const cab = kind === 'small' ? 1.7 : 2.3;
    box(g, cab, 0.55, W - 0.12, paint, kind === 'estate' ? -0.35 : -0.15, 1.3, 0);
    box(g, 0.04, 0.42, W - 0.3, GLASS, (kind === 'estate' ? -0.35 : -0.15) + cab / 2 + 0.01, 1.3, 0);
    for (const s of [-1, 1]) box(g, cab - 0.3, 0.38, 0.02, GLASS, kind === 'estate' ? -0.35 : -0.15, 1.32, s * (W - 0.12) / 2);
    if (kind === 'police') {
      box(g, L + 0.02, 0.16, W + 0.02, '#f1c232', 0, 0.78, 0); // the stripe
      box(g, 0.5, 0.12, 0.3, '#2e6fd8', -0.15, 1.64, 0.18); box(g, 0.5, 0.12, 0.3, '#d8392f', -0.15, 1.64, -0.18);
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
  return { g, wheels, lamp, L };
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
  update(dt) {
    dt = Math.min(dt, 0.1);
    this.next -= dt;
    if (this.next <= 0) {
      if (this.cars.length < 3) this.spawn();
      this.next = 6 + Math.random() * 22 * (Math.random() < 0.2 ? 0.25 : 1); // (sometimes two close together)
    }
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      c.g.position.x += c.dir * c.speed * dt;
      for (const w of c.wheels) w.rotation.z -= c.speed * dt / 0.3;
      if (Math.abs(c.g.position.x) > 100) {
        this.parent.remove(c.g); c.lamp.dispose(); this.cars.splice(i, 1);
      }
    }
  }
}
