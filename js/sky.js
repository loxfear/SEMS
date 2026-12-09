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
  // Warm, sunny illustration light: soft golden sun, plenty of fill so shadows stay mid-brown, not black.
  // Golden hour tints things warm but never turns the grass to mud.
  [0, '#121c3c', '#8ea4ff', 0.75, 0.5],
  [5, '#1c2750', '#8ea4ff', 0.75, 0.55],
  [6.5, '#efc4a0', '#ffd2a8', 1.8, 0.95],
  [8.5, '#bcd8e2', '#fff1dc', 2.3, 1.3],
  [15.5, '#bcd8e2', '#fff1dc', 2.3, 1.3],
  [17.5, '#eed2a8', '#ffe2b4', 2.3, 1.25],
  [18.8, '#f0b68a', '#ffcf98', 2.1, 1.1],
  [20, '#2a2f5e', '#8ea4ff', 0.8, 0.6],
  [24, '#121c3c', '#8ea4ff', 0.75, 0.5],
].map(([h, sky, sun, si, hi]) => ({ h, sky: new THREE.Color(sky), sun: new THREE.Color(sun), si, hi }));

// The sun's shadows fade out over the last 3.5 m of the shadow box (about half a neighbour's house) instead of stopping at a hard line at its edge
// (the box follows the camera, so that line slid across the ground as you panned). Patched into three's shadow
// lookup before anything compiles; only the first copy of that line is the sun's kind (the second: point lights).
const SHADOW_FADE = 3.5 / 30; // (the box is 30 m wide)
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  'return mix( 1.0, shadow, shadowIntensity );',
  `vec2 edge = min( shadowCoord.xy, 1.0 - shadowCoord.xy );
		float k = shadowIntensity * smoothstep( 0.0, ${SHADOW_FADE.toFixed(3)}, min( edge.x, edge.y ) );
		#ifdef LM_SHADOW
		k *= lmShadowK; // (indoors, only in the sun coming through a window: see lmPatch)
		#endif
		return mix( 1.0, shadow, k );`);
const SUN_STEP = Math.PI / 180; // the sun moves 1° at a time (about every 4 real seconds)
const _UP = new THREE.Vector3(0, 1, 0), _off = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();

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
    this.starMat.userData.outlineParameters = { visible: false };
    this.stars = new THREE.Points(g, this.starMat);
    scene.add(this.stars);
  }

  /**
   * Move the sun's shadow box over `focus` (what the camera's looking at): every frame, so the shadows at the far
   * edge of the view are there as you pan, not a quarter of a second later. Kept on whole shadow-map pixels in the
   * light's view, or wall shadows shimmer and swim along their edges as the camera moves.
   */
  follow(focus) {
    if (!_off.lengthSq()) return; // (no sun yet: update hasn't run)
    const cam = this.sun.shadow.camera, texel = (cam.right - cam.left) / this.sun.shadow.mapSize.x;
    _d.copy(_off).normalize(); _r.crossVectors(_UP, _d).normalize(); _u.crossVectors(_d, _r);
    _f.set(focus.x, 0, focus.z);
    const fr = Math.round(_f.dot(_r) / texel) * texel, fu = Math.round(_f.dot(_u) / texel) * texel, fd = _f.dot(_d);
    _f.copy(_r).multiplyScalar(fr).addScaledVector(_u, fu).addScaledVector(_d, fd);
    this.sun.target.position.copy(_f);
    this.sun.position.copy(_f).add(_off);
    this.sun.target.updateMatrixWorld();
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
    ang = Math.round(ang / SUN_STEP) * SUN_STEP; // in small steps: a sun creeping every frame makes shadow edges crawl
    const y = Math.max(0.55, Math.sin(ang)); // never too low: flat ground would go dark
    _off.set(Math.cos(ang) * 14, y * 18, 7);
    this.follow(focus);

    const night = nightFactor(hour);
    this.starMat.opacity = night * 0.9;
    this.stars.position.set(focus.x, 0, focus.z);
    return night;
  }
}
