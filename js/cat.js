// The house cat. It wanders the lot, naps on the comfiest furniture, sits and stares at you,
// and now and then knocks something off a counter. You can pet it; it tolerates that (mostly).
// Each player's game runs its own cat, so it does its own thing for everyone.
import * as THREE from 'three';
import { toon } from './toon.js';
import { findPath } from './path.js';
import { W, H, tileCenter, worldToTile, fuse } from './world.js';

const GINGER = '#d98a45', CREAM = '#f3dcc0', DARK = '#3a2618';
// Where a cat likes to sleep, and how high the cushion is
const BEDS = { sofa: 0.46, bed: 0.62, rug: 0.03, rug_lilac: 0.03, bench: 0.44, chair: 0.48 };
const KNOCKABLE = ['counter', 'table', 'coffeetable', 'nightstand', 'desk', 'ksink'];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function catModel() {
  const g = new THREE.Group();
  const fur = toon({ color: GINGER }), belly = toon({ color: CREAM }), dark = toon({ color: DARK });
  const mesh = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const body = new THREE.Group(); body.position.y = 0.17; g.add(body);
  mesh(new THREE.SphereGeometry(0.12, 14, 10), fur, 0, 0, 0, body).scale.set(0.85, 0.75, 1.55);
  mesh(new THREE.SphereGeometry(0.09, 12, 8), belly, 0, -0.035, 0.03, body).scale.set(0.8, 0.6, 1.5);
  // stripes, because every ginger cat has them
  for (const z of [-0.1, -0.03, 0.04]) mesh(new THREE.TorusGeometry(0.1, 0.012, 4, 12, Math.PI), toon({ color: '#b8692e' }), 0, 0.005, z, body).rotation.y = Math.PI / 2;
  const head = new THREE.Group(); head.position.set(0, 0.08, 0.17); body.add(head);
  mesh(new THREE.SphereGeometry(0.085, 14, 10), fur, 0, 0, 0, head).scale.set(1.1, 0.95, 0.95);
  mesh(new THREE.SphereGeometry(0.045, 10, 8), belly, 0, -0.03, 0.06, head).scale.set(1.2, 0.7, 0.8);
  for (const x of [-0.05, 0.05]) {
    mesh(new THREE.ConeGeometry(0.032, 0.07, 4), fur, x, 0.08, -0.005, head).rotation.z = -x * 4;
    mesh(new THREE.SphereGeometry(0.017, 8, 6), dark, x * 0.75, 0.015, 0.072, head).scale.set(1, 0.5, 0.6); // half-shut, unimpressed
  }
  mesh(new THREE.SphereGeometry(0.01, 6, 4), toon({ color: '#c46a6a' }), 0, -0.01, 0.085, head);
  const legs = [];
  for (const [x, z] of [[-0.05, 0.1], [0.05, 0.1], [-0.05, -0.1], [0.05, -0.1]]) {
    const l = new THREE.Group(); l.position.set(x, 0.12, z); g.add(l);
    mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.12, 6), fur, 0, -0.06, 0, l);
    mesh(new THREE.SphereGeometry(0.024, 6, 4), belly, 0, -0.115, 0.008, l);
    legs.push(l);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.21, -0.17); g.add(tail);
  let seg = tail; const tailSegs = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Group(); s.position.set(0, i ? 0.075 : 0, 0); seg.add(s);
    mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.08, 6), i === 3 ? toon({ color: '#b8692e' }) : fur, 0, 0.04, 0, s);
    tailSegs.push(s); seg = s;
  }
  [body, head, ...legs, ...tailSegs].forEach(fuse); // 24 little shapes, 10 things to draw
  // a generous invisible tap target (cats are small and phones are fiddly)
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial());
  hit.position.y = 0.2; hit.visible = false; g.add(hit);
  g.userData.cat = true;
  return { g, body, head, legs, tail, tailSegs };
}

export class Cat {
  constructor(scene, world, { onEvent } = {}) {
    Object.assign(this, catModel());
    this.world = world; this.onEvent = onEvent;
    this.root = this.g; this.root.userData.ink = true; scene.add(this.root);
    this.name = 'The cat';
    this.state = 'idle'; this.timer = 2; this.path = []; this.t = 0; this.yaw = 0; this.y = 0; this.target = null;
    this.placeSomewhere();
  }

  get tile() { return worldToTile(this.root.position); }

  placeSomewhere() {
    const free = [];
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (this.world.isFree(x, z) && this.world.owns(x, z)) free.push([x, z]);
    const [x, z] = free.length ? pick(free) : [W >> 1, H >> 1];
    this.root.position.copy(tileCenter(x, z)); this.y = 0;
    this.setState('idle', rnd(2, 5));
  }

  setState(s, time) { this.state = s; this.timer = time; this.path = []; }

  walkTo(tx, tz, then) {
    const [sx, sz] = this.tile;
    const p = findPath(this.world.isFree, W, H, sx, sz, tx, tz, this.world.canStep);
    if (!p) return false;
    // a little wobble on the way (not much: a cat's nose to tail is half a tile, and walls start 0.42 from the middle), none where it stops
    this.path = p.map(([x, z], i) => tileCenter(x, z).add(i < p.length - 1 ? new THREE.Vector3(rnd(-0.06, 0.06), 0, rnd(-0.06, 0.06)) : new THREE.Vector3()));
    this.state = 'walk'; this.then = then; this.y = 0;
    return true;
  }

  /** A free tile next to an item, reachable without walls in the way. */
  besideItem(it) {
    for (const [x, z] of it.useTiles) if (this.world.isFree(x, z) && this.world.canUseFrom(it, x, z)) return [x, z];
    return null;
  }

  decide(player) {
    const r = Math.random();
    const items = [...this.world.items.values()];
    if (r < 0.3) { // nap somewhere comfy
      const beds = items.filter(it => BEDS[it.type] !== undefined);
      const it = beds.length && pick(beds);
      const spot = it && this.besideItem(it);
      if (spot && this.walkTo(spot[0], spot[1], () => this.hop(it, spot))) return;
    } else if (r < 0.42 && player) { // come and judge the human
      const [px, pz] = worldToTile(player.root.position);
      const near = this.world.nearestFree(px, pz, ...this.tile);
      if (near && this.walkTo(near[0], near[1], () => { this.faceTo(player.root.position); this.setState('stare', rnd(6, 12)); })) return;
    } else if (r < 0.5) { // crime
      const tables = items.filter(it => KNOCKABLE.includes(it.type));
      const it = tables.length && pick(tables);
      const spot = it && this.besideItem(it);
      if (spot && this.walkTo(spot[0], spot[1], () => { this.faceTo(it.center); this.setState('knock', 2.2); this.knockOf = it; })) return;
    }
    // wander a few tiles
    const [cx, cz] = this.tile;
    for (let i = 0; i < 12; i++) {
      const x = cx + Math.round(rnd(-5, 5)), z = cz + Math.round(rnd(-5, 5));
      if (this.world.isFree(x, z) && this.world.owns(x, z) && this.walkTo(x, z, () => this.setState(Math.random() < 0.5 ? 'groom' : 'idle', rnd(3, 8)))) return;
    }
    this.setState('idle', rnd(2, 5));
  }

  /** Jump up onto the furniture and curl up. */
  hop(it, from) {
    this.hopFrom = from; // where it jumps back down to
    const seat = it.seat?.pos || it.center;
    this.root.position.set(seat.x + rnd(-0.15, 0.15), 0, seat.z + rnd(-0.1, 0.1));
    this.y = BEDS[it.type] ?? 0;
    this.yaw = rnd(0, Math.PI * 2);
    this.setState('nap', rnd(25, 60));
    this.napOn = it.uid;
  }

  faceTo(v) { const p = this.root.position; this.yaw = Math.atan2(v.x - p.x, v.z - p.z); }

  /** Down off the furniture, onto the tile it climbed up from (not whichever free tile is nearest: that can be the far side of a wall). */
  hopDown() {
    this.y = 0; this.root.position.y = 0;
    const f = this.hopFrom; this.hopFrom = null;
    if (f && this.world.isFree(...f)) this.root.position.copy(tileCenter(...f));
  }

  /** You pet the cat. Returns how it went. */
  pet(by) {
    this.faceTo(by.root.position);
    if (this.state === 'nap' ? Math.random() < 0.45 : Math.random() < 0.25) {
      this.hopDown();
      const [cx, cz] = this.tile;
      const away = [[cx + 4, cz], [cx - 4, cz], [cx, cz + 4], [cx, cz - 4]].filter(([x, z]) => this.world.isFree(x, z));
      this.setState('idle', 1);
      if (away.length) this.walkTo(...pick(away), () => this.setState('groom', 6));
      this.speedUp = 3;
      return 'hiss';
    }
    this.setState(this.state === 'nap' ? 'nap' : 'purr', this.state === 'nap' ? this.timer : 5);
    return 'purr';
  }

  update(dt, player) {
    this.t += dt;
    const t = this.t, p = this.root.position;
    // furniture moved or the lot changed under it: find somewhere else to be
    if (this.state === 'nap' && !this.world.items.has(this.napOn)) { this.hopDown(); this.setState('idle', 1); }
    if (this.state !== 'nap' && !this.world.isFree(...this.tile)) { // somehow inside something: out, and forget the old route (it started in the wrong place)
      const n = this.world.nearestFree(...this.tile, ...this.tile);
      if (n) { p.copy(tileCenter(...n)); this.setState('idle', 0.5); } else this.placeSomewhere();
    }

    if (this.state === 'walk') {
      const tgt = this.path[0];
      if (!tgt) { const cb = this.then; this.then = null; this.setState('idle', rnd(2, 5)); cb?.(); }
      else {
        const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz), step = (this.speedUp ? 3.2 : 1.3) * dt;
        if (d <= step) { p.x = tgt.x; p.z = tgt.z; this.path.shift(); }
        else { p.x += dx / d * step; p.z += dz / d * step; this.yaw = Math.atan2(dx, dz); }
      }
    } else {
      this.speedUp = 0;
      this.timer -= dt;
      if (this.state === 'knock' && this.timer < 1.2 && this.knockOf) { const it = this.knockOf; this.knockOf = null; this.onEvent?.('knock', it); }
      if (this.timer <= 0) { if (this.state === 'nap') this.hopDown(); this.decide(player); }
    }

    // pose
    const k = 1 - Math.exp(-dt * 10);
    this.root.rotation.y += Math.atan2(Math.sin(this.yaw - this.root.rotation.y), Math.cos(this.yaw - this.root.rotation.y)) * Math.min(1, dt * 8);
    p.y += (this.y - p.y) * Math.min(1, dt * 12);
    const walking = this.state === 'walk', s = Math.sin(t * (this.speedUp ? 22 : 12));
    this.legs.forEach((l, i) => { l.rotation.x = walking ? s * 0.6 * (i % 2 ? 1 : -1) * (i < 2 ? 1 : -1) : 0; l.visible = this.state !== 'nap'; });
    const curl = this.state === 'nap', sit = ['idle', 'stare', 'purr', 'groom', 'knock'].includes(this.state);
    const by = curl ? 0.08 : sit ? 0.13 : 0.17;
    this.body.position.y += (by - this.body.position.y) * k;
    this.body.rotation.x += ((sit ? -0.45 : 0) - this.body.rotation.x) * k;
    this.body.scale.z += ((curl ? 0.8 : 1) - this.body.scale.z) * k;
    this.head.rotation.x = curl ? 0.5 : this.state === 'groom' ? 0.6 + Math.sin(t * 8) * 0.15 : this.state === 'stare' ? -0.1 : Math.sin(t * 0.8) * 0.08;
    this.head.rotation.y = this.state === 'knock' ? Math.sin(t * 3) * 0.3 : 0;
    // the tail never stops (unless it's asleep)
    const wag = curl ? 0.05 : this.state === 'purr' ? 0.5 : this.state === 'knock' ? 0.8 : 0.3;
    this.tail.rotation.x = curl ? -1.5 : -0.6;
    this.tailSegs.forEach((sg, i) => { sg.rotation.z = curl ? 0.5 + Math.sin(t * 0.8 - i) * 0.05 : Math.sin(t * 2.2 - i * 0.7) * wag; sg.rotation.x = curl ? 0 : 0.25; });
  }
}
