// Weather and seasons. Everyone gets the same weather: it's worked out from the wall clock (like the time of day,
// see sky.js), in 3-hour spells, and the seasons turn every 7 game days. Rain waters the garden and soaks you if
// you're outside; snow freezes you; summer sun cheers you up. The Weather class draws the rain and snow and darkens
// the sky; the rest (moods, plants) is in main.js.
import * as THREE from 'three';
import { DAY_MS } from './sky.js';

const OFFSET = 0.3, EPOCH = Date.UTC(2026, 11, 1) / DAY_MS; // (the same as sky.js)
export const SEASON_DAYS = 7;
export const SEASONS = [
  { id: 'spring', icon: '🌸', name: 'Spring', w: { sun: 4, cloud: 3, rain: 2.5, storm: 0.5 } },
  { id: 'summer', icon: '☀️', name: 'Summer', w: { sun: 6.5, cloud: 2, rain: 1, storm: 0.5 } },
  { id: 'autumn', icon: '🍂', name: 'Autumn', w: { sun: 2, cloud: 3.5, rain: 3.5, storm: 1 } },
  { id: 'winter', icon: '❄️', name: 'Winter', w: { sun: 1.5, cloud: 3, rain: 1.5, snow: 3.5, storm: 0.5 } },
];
export const WEATHER = {
  sun: { icon: '☀️', night: '🌙', name: 'Sunny', dark: 0 },
  cloud: { icon: '☁️', name: 'Cloudy', dark: 0.3 },
  rain: { icon: '🌧️', name: 'Raining', dark: 0.5, wet: true },
  storm: { icon: '⛈️', name: 'Thunderstorm', dark: 0.7, wet: true },
  snow: { icon: '🌨️', name: 'Snowing', dark: 0.35, cold: true },
};
const SPELL_H = 3; // game hours per spell

export function seasonOf(day) { return SEASONS[Math.floor((Math.max(1, day) - 1) / SEASON_DAYS) % 4]; }
const hash = (n) => { let h = (n | 0) ^ 0x9e3779b9; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** The weather at a moment: { id, ...WEATHER[id], season, spell (which 3-hour spell), next (when it changes, ms) }. */
export function weatherAt(now = Date.now()) {
  const t = now / DAY_MS + OFFSET, hours = t * 24, spell = Math.floor(hours / SPELL_H);
  const day = Math.floor(t - EPOCH) + 1, season = seasonOf(day);
  const w = Object.entries(season.w), total = w.reduce((s, [, v]) => s + v, 0);
  let r = hash(spell) * total, id = 'sun';
  for (const [k, v] of w) { if ((r -= v) < 0) { id = k; break; } }
  const next = ((spell + 1) * SPELL_H / 24 - OFFSET) * DAY_MS;
  return { id, ...WEATHER[id], season, day, spell, next };
}
/** What comes after this spell. */
export const forecast = (now = Date.now()) => weatherAt(weatherAt(now).next + 1000);

// Seasonal colours: grass and leaves get multiplied by these (white = as painted).
export const SEASON_TINT = {
  spring: { grass: '#ffffff', leaf: '#ffffff', far: '#ffffff' },
  summer: { grass: '#fff4cf', leaf: '#f4ffd8', far: '#f4ffd8' },
  autumn: { grass: '#f2dcae', leaf: '#ffab5a', far: '#ffb36a' },
  winter: { grass: '#f4f8ff', leaf: '#c9d6cf', far: '#dfe8ea' },
};
const GREY = new THREE.Color('#8b949c'), SNOWSKY = new THREE.Color('#c9d1d8');

/** Rain or snow falling around you, and a gloomier sky. */
export class Weather {
  constructor(scene, sun, hemi) {
    Object.assign(this, { scene, sun, hemi });
    this.state = weatherAt();
    this.flash = 0; this.nextFlash = 4;
    const N = 1400, R = this.R = 16, TOP = this.TOP = 16;
    // rain: short streaks
    const rp = new Float32Array(N * 6), rs = this.rainSeed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { rs[i * 3] = (Math.random() * 2 - 1) * R; rs[i * 3 + 1] = Math.random() * TOP; rs[i * 3 + 2] = (Math.random() * 2 - 1) * R; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    const rm = new THREE.LineBasicMaterial({ color: '#cfe0ef', transparent: true, opacity: 0.45, depthWrite: false });
    rm.userData.outlineParameters = { visible: false };
    this.rain = new THREE.LineSegments(rg, rm); this.rain.frustumCulled = false; this.rain.visible = false;
    // snow: soft dots
    const sp = new Float32Array(N * 3), ss = this.snowSeed = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { ss[i * 4] = (Math.random() * 2 - 1) * R; ss[i * 4 + 1] = Math.random() * TOP; ss[i * 4 + 2] = (Math.random() * 2 - 1) * R; ss[i * 4 + 3] = Math.random() * 6.28; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32;
    const c2 = dot.getContext('2d'), grd = c2.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.55, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    c2.fillStyle = grd; c2.fillRect(0, 0, 32, 32);
    const sm = new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.95, depthWrite: false, alphaTest: 0.05 });
    sm.userData.outlineParameters = { visible: false };
    this.snow = new THREE.Points(sg, sm); this.snow.frustumCulled = false; this.snow.visible = false;
    scene.add(this.rain, this.snow);
    this.t = 0;
  }
  /** Every quarter second or so: what's the weather now (returns true when it just changed). */
  check(now = Date.now()) {
    const w = weatherAt(now), changed = w.id !== this.state.id || w.season.id !== this.state.season.id;
    this.state = w;
    return changed;
  }
  /** After the sky has set its colours for the hour: make it gloomier. */
  shade(night) {
    const w = this.state, d = w.dark * (1 - night * 0.6);
    if (!d) { this.baseHemi = this.hemi.intensity; return; }
    this.sun.intensity *= 1 - d * 0.75;
    this.hemi.intensity *= 1 - d * 0.3;
    const bg = this.scene.background;
    bg.lerp(w.cold ? SNOWSKY : GREY, d * 0.7 * (1 - night)); this.scene.fog?.color.copy(bg);
    this.baseHemi = this.hemi.intensity;
  }
  /** Every frame: move the drops along, around `focus`. */
  update(dt, focus, indoors = null) {
    const w = this.state, wet = !!w.wet, cold = !!w.cold;
    this.rain.visible = wet; this.snow.visible = cold;
    this.t += dt;
    const R = this.R, TOP = this.TOP, span = R * 2, wrap = (v) => ((v % span) + span) % span - R;
    if (wet) {
      const pos = this.rain.geometry.attributes.position.array, s = this.rainSeed, fall = (w.id === 'storm' ? 22 : 16) * this.t, len = w.id === 'storm' ? 0.55 : 0.4;
      for (let i = 0; i < s.length / 3; i++) {
        const y = TOP - ((s[i * 3 + 1] + fall) % TOP), x = focus.x + wrap(s[i * 3] - focus.x - y * 0.08), z = focus.z + wrap(s[i * 3 + 2] - focus.z);
        const j = i * 6, hide = indoors && indoors(x, z) ? -99 : 0; // (none over the house: the roof catches it)
        pos[j] = x; pos[j + 1] = y + hide; pos[j + 2] = z; pos[j + 3] = x + len * 0.08; pos[j + 4] = y + len + hide; pos[j + 5] = z;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
    if (cold) {
      const pos = this.snow.geometry.attributes.position.array, s = this.snowSeed, fall = 1.3 * this.t;
      for (let i = 0; i < s.length / 4; i++) {
        const ph = s[i * 4 + 3], y = TOP - ((s[i * 4 + 1] + fall) % TOP);
        const j = i * 3, x = focus.x + wrap(s[i * 4] - focus.x + Math.sin(this.t * 0.9 + ph) * 0.6), z = focus.z + wrap(s[i * 4 + 2] - focus.z + Math.cos(this.t * 0.7 + ph) * 0.6);
        pos[j] = x; pos[j + 1] = indoors && indoors(x, z) ? -99 : y; pos[j + 2] = z;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
    // lightning
    if (w.id === 'storm') {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) { this.flash = 0.18; this.nextFlash = 6 + Math.random() * 14; return 'flash'; }
    }
    if (this.flash > 0) { this.flash -= dt; this.hemi.intensity = (this.baseHemi ?? this.hemi.intensity) + 2.5 * Math.max(0, this.flash / 0.18); }
    else if (this.baseHemi !== undefined && w.id === 'storm') this.hemi.intensity = this.baseHemi;
    return null;
  }
}
