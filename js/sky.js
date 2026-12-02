import * as THREE from 'three';

/** One game day = 24 real minutes (1 game hour per real minute), shared by everyone via the wall clock. */
export const DAY_MS = 24 * 60 * 1000;
const EPOCH = Date.UTC(2026, 11, 1) / DAY_MS; // day 1 = launch
const OFFSET = 0.3; // any constant works: everyone computes the same time

// ?hour=14 in the URL pins the clock (handy for testing / screenshots)
const PIN = new URLSearchParams(location.search).get('hour');
export function gameTime(now = Date.now()) {
  const t = now / DAY_MS + OFFSET;
  const hour = PIN !== null && PIN !== '' && Number.isFinite(+PIN) ? ((+PIN % 24) + 24) % 24 : (t % 1) * 24;
  return { day: Math.floor(t - EPOCH) + 1, hour };
}
export function formatClock(h) {
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const h12 = ((hh + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
}
/** 0 in daylight, 1 at night, smooth around dawn/dusk. */
export function nightFactor(h) {
  if (h >= 7 && h <= 18) return 0;
  if (h > 18 && h < 20) return (h - 18) / 2;
  if (h > 5 && h < 7) return 1 - (h - 5) / 2;
  return 1;
}

// hour, sky colour, sun colour, sun intensity, ambient intensity
const KEYS = [
  [0, '#13234a', '#9fb4ff', 0.6, 0.75],
  [5, '#22305c', '#9fb4ff', 0.6, 0.8],
  [6.5, '#f2a57e', '#ffb37a', 1.2, 0.9],
  [8, '#9fd3ee', '#fff4e0', 2.2, 1.4],
  [17, '#9fd3ee', '#fff4e0', 2.2, 1.4],
  [18.5, '#f4a06c', '#ff9a5c', 1.3, 1.0],
  [20, '#2c3670', '#9fb4ff', 0.65, 0.85],
  [24, '#13234a', '#9fb4ff', 0.6, 0.75],
].map(([h, sky, sun, si, hi]) => ({ h, sky: new THREE.Color(sky), sun: new THREE.Color(sun), si, hi }));

export class Sky {
  constructor(scene, sun, hemi) {
    Object.assign(this, { scene, sun, hemi });
    this.skyColor = new THREE.Color();
    // Stars
    const n = 400, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.random() * 0.45 + 0.08;
      pos[i * 3] = Math.cos(u) * Math.cos(v) * 55;
      pos[i * 3 + 1] = Math.sin(v) * 55;
      pos[i * 3 + 2] = Math.sin(u) * Math.cos(v) * 55;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.35, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.stars = new THREE.Points(g, this.starMat);
    scene.add(this.stars);
  }

  update(hour, focus) {
    let a = KEYS[0], b = KEYS[1];
    for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i].h && hour <= KEYS[i + 1].h) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    const k = (hour - a.h) / Math.max(0.001, b.h - a.h);
    this.skyColor.copy(a.sky).lerp(b.sky, k);
    this.scene.background.copy(this.skyColor);
    this.scene.fog.color.copy(this.skyColor);
    this.sun.color.copy(a.sun).lerp(b.sun, k);
    this.sun.intensity = a.si + (b.si - a.si) * k;
    this.hemi.intensity = a.hi + (b.hi - a.hi) * k;

    // Sun travels east → west; at night the "sun" light becomes the moon on the other side.
    let ang = ((hour - 6) / 24) * Math.PI * 2;
    if (Math.sin(ang) < 0.05) ang += Math.PI;
    const y = Math.max(0.35, Math.sin(ang));
    this.sun.position.set(focus.x + Math.cos(ang) * 14, y * 18, focus.z + 7);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.sun.target.updateMatrixWorld();

    const night = nightFactor(hour);
    this.starMat.opacity = night * 0.9;
    this.stars.position.set(focus.x, 0, focus.z);
    return night;
  }
}
