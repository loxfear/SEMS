// Pets. The house cat everyone has, plus the ones that move in with pet furniture (a dog with its bed, a raccoon with
// its bin, a parrot with its perch, a hamster with its cage). Walkers wander the ground floor, nap somewhere comfy,
// come and stare at you, eat from the bowl and commit their own kind of crime; caged ones stay put and do their thing.
// One player's game in the house runs them and the others follow it (see "shared houses" in main.js), so everyone sees the same pet doing the same thing.
import * as THREE from 'three';
import { toon } from './toon.js';
import { findPath } from './path.js';
import { W, H, tileCenter, worldToTile, fuse, LEVEL_H } from './world.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/**
 * Who's who. beds: where they nap (item type → how high up they lie). follow: how often they come to you.
 * crimes: what they get up to. night: up all night, asleep all day. caged: lives in/on its furniture.
 */
export const SPECIES = {
  cat: { name: 'The cat', icon: '🐈', speed: 1.3, run: 3.2, follow: 0.12, nap: 0.3,
    beds: { sofa: 0.46, bed: 0.62, rug: 0.03, rug_lilac: 0.03, bench: 0.44, chair: 0.48, cattree: 1.12, dogbed: 0.06 }, crimes: ['knock', 'litter'] },
  dog: { name: 'Biscuit the dog', icon: '🐕', speed: 1.8, run: 4.4, follow: 0.35, nap: 0.22,
    beds: { dogbed: 0.06, sofa: 0.46, rug: 0.03, rug_lilac: 0.03 }, crimes: ['hump', 'dig', 'zoomies'] },
  raccoon: { name: 'Trash Panda', icon: '🦝', speed: 1.5, run: 3.8, follow: 0.08, nap: 0.25, night: true,
    beds: { raccoonbin: 0.32 }, crimes: ['rummage', 'rummage', 'knock'] },
  parrot: { name: 'Captain Filth the parrot', icon: '🦜', caged: { y: 1.38 } },
  hamster: { name: 'Gerald the hamster', icon: '🐹', caged: { y: 0.06 } },
};
/** Which bits of pet furniture bring which pet. */
export const PET_HOMES = { cattree: 'cat', dogbed: 'dog', raccoonbin: 'raccoon', perch: 'parrot', hamstercage: 'hamster' };
const KNOCKABLE = ['counter', 'table', 'coffeetable', 'nightstand', 'desk', 'ksink', 'island', 'bistro', 'sidetable'];
const HUMPABLE = ['sofa', 'chair', 'table', 'armchair', 'loveseat', 'chesterfield', 'beanbag', 'bench', 'futon', 'statue', 'grandclock'];
const BINS = ['fridge', 'pedalbin', 'minifridge', 'pantry', 'winefridge', 'trash', 'pizzaboxes', 'bbq'];
export const PARROT_LINES = ['SHOW US YOUR BUM', "Who's a pretty boy? Not you.", '*perfect impression of the microwave*', 'Bills! BILLS!', 'Karen is a narc! SQUAWK!',
  "I've seen what you do in the shower.", 'Pieces of eight! Pieces of EIGHT! ...I mean money. Give me money.', '*does your laugh, but worse*', 'Call your mother!', 'Nobody loves you! Except me! For crackers!'];

// ----- models -----
function quadruped(o) {
  const g = new THREE.Group();
  const fur = toon({ color: o.fur }), belly = toon({ color: o.belly }), dark = toon({ color: o.dark || '#2a1c14' }), accent = toon({ color: o.accent || o.fur });
  const mesh = (geo, m, x, y, z, parent = g) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = true; parent.add(k); return k; };
  const body = new THREE.Group(); body.position.y = 0.17; g.add(body);
  mesh(new THREE.SphereGeometry(0.12, 14, 10), fur, 0, 0, 0, body).scale.set(o.wide || 0.85, 0.75, o.long || 1.55);
  mesh(new THREE.SphereGeometry(0.09, 12, 8), belly, 0, -0.035, 0.03, body).scale.set(0.8, 0.6, 1.5);
  if (o.stripes) for (const z of [-0.1, -0.03, 0.04]) mesh(new THREE.TorusGeometry(0.1, 0.012, 4, 12, Math.PI), accent, 0, 0.005, z, body).rotation.y = Math.PI / 2;
  const head = new THREE.Group(); head.position.set(0, 0.08, 0.17); body.add(head);
  mesh(new THREE.SphereGeometry(0.085, 14, 10), fur, 0, 0, 0, head).scale.set(1.1, 0.95, 0.95);
  if (o.snout) { // a dog's long nose (and the tongue, always out)
    mesh(new THREE.SphereGeometry(0.05, 10, 8), belly, 0, -0.025, 0.075, head).scale.set(0.9, 0.7, 1.3);
    mesh(new THREE.SphereGeometry(0.02, 8, 6), dark, 0, -0.005, 0.135, head);
    mesh(new THREE.BoxGeometry(0.03, 0.006, 0.05), toon({ color: '#d9647a' }), 0.012, -0.058, 0.1, head).rotation.x = 0.4;
  } else {
    mesh(new THREE.SphereGeometry(0.045, 10, 8), belly, 0, -0.03, 0.06, head).scale.set(1.2, 0.7, 0.8);
    mesh(new THREE.SphereGeometry(0.01, 6, 4), o.mask ? dark : toon({ color: '#c46a6a' }), 0, -0.01, 0.085, head);
  }
  if (o.mask) mesh(new THREE.SphereGeometry(0.06, 10, 6), dark, 0, 0.012, 0.035, head).scale.set(1.55, 0.42, 0.9); // the bandit mask
  for (const x of [-0.05, 0.05]) {
    if (o.ears === 'floppy') { const e = mesh(new THREE.SphereGeometry(0.035, 8, 6), accent, x * 1.5, 0.02, -0.005, head); e.scale.set(0.5, 1.5, 0.9); e.rotation.z = x * 6; }
    else if (o.ears === 'round') mesh(new THREE.SphereGeometry(0.03, 8, 6), fur, x * 1.05, 0.075, -0.01, head).scale.set(1, 1, 0.5);
    else mesh(new THREE.ConeGeometry(0.032, 0.07, 4), fur, x, 0.08, -0.005, head).rotation.z = -x * 4;
    mesh(new THREE.SphereGeometry(0.017, 8, 6), o.mask ? toon({ color: '#f2ead8' }) : dark, x * 0.75, 0.015, 0.072, head).scale.set(1, o.eyesOpen ? 1 : 0.5, 0.6);
    if (o.eyesOpen) mesh(new THREE.SphereGeometry(0.009, 6, 4), dark, x * 0.75, 0.015, 0.084, head);
  }
  const legs = [];
  for (const [x, z] of [[-0.05, 0.1], [0.05, 0.1], [-0.05, -0.1], [0.05, -0.1]]) {
    const l = new THREE.Group(); l.position.set(x, 0.12, z); g.add(l);
    mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.12, 6), o.legs ? toon({ color: o.legs }) : fur, 0, -0.06, 0, l);
    mesh(new THREE.SphereGeometry(0.024, 6, 4), o.mask ? dark : belly, 0, -0.115, 0.008, l);
    legs.push(l);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.21, -0.17); g.add(tail);
  let seg = tail; const tailSegs = [], n = o.tailSegs || 4, th = o.tailThick || 1;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Group(); s.position.set(0, i ? 0.075 : 0, 0); seg.add(s);
    const ring = o.rings && i % 2 === 1;
    mesh(new THREE.CylinderGeometry(0.018 * th, 0.022 * th, 0.08, 6), ring ? dark : i === n - 1 && o.tipColor ? toon({ color: o.tipColor }) : fur, 0, 0.04, 0, s);
    tailSegs.push(s); seg = s;
  }
  [body, head, ...legs, ...tailSegs].forEach(fuse);
  if (o.size) g.scale.setScalar(o.size);
  return { g, body, head, legs, tail, tailSegs };
}

function parrotModel() {
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const m = (c) => toon({ color: c });
  const mesh = (geo, mat, x, y, z, parent) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.castShadow = true; parent.add(k); return k; };
  g.add(body); body.position.y = 0.12;
  mesh(new THREE.SphereGeometry(0.075, 12, 10), m('#3aa655'), 0, 0, 0, body).scale.set(0.9, 1.35, 0.95);
  mesh(new THREE.SphereGeometry(0.055, 10, 8), m('#f2c230'), 0, -0.02, 0.035, body).scale.set(0.8, 1.2, 0.6);
  const tail = mesh(new THREE.BoxGeometry(0.05, 0.16, 0.02), m('#d8392f'), 0, -0.13, -0.06, body); tail.rotation.x = 0.5;
  body.add(head); head.position.set(0, 0.11, 0.01);
  mesh(new THREE.SphereGeometry(0.055, 12, 10), m('#3aa655'), 0, 0, 0, head);
  mesh(new THREE.ConeGeometry(0.025, 0.06, 6), m('#2a2a2a'), 0, -0.012, 0.06, head).rotation.x = Math.PI / 2 + 0.5;
  for (const x of [-0.03, 0.03]) { mesh(new THREE.SphereGeometry(0.016, 8, 6), m('#ffffff'), x, 0.012, 0.042, head); mesh(new THREE.SphereGeometry(0.008, 6, 4), m('#111111'), x * 1.05, 0.012, 0.055, head); }
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.06, 0.04, 0); body.add(w); mesh(new THREE.SphereGeometry(0.05, 8, 6), m('#2d7fc4'), 0, -0.04, -0.01, w).scale.set(0.35, 1.3, 0.9); return w; });
  for (const x of [-0.025, 0.025]) mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 5), m('#8a8f99'), x, 0.02, 0, g);
  return { g, body, head, wings };
}

function hamsterModel() {
  const g = new THREE.Group(), body = new THREE.Group(), wheel = new THREE.Group();
  const m = (c) => toon({ color: c });
  const mesh = (geo, mat, x, y, z, parent) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.castShadow = true; parent.add(k); return k; };
  // the wheel (spins), on a stand
  wheel.position.set(0.12, 0.17, -0.02); g.add(wheel);
  mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 20), m('#e05a8a'), 0, 0, 0, wheel).rotation.y = Math.PI / 2;
  for (let i = 0; i < 4; i++) { const s = mesh(new THREE.BoxGeometry(0.008, 0.3, 0.008), m('#c9c6c0'), 0, 0, 0, wheel); s.rotation.x = i * Math.PI / 4; }
  mesh(new THREE.BoxGeometry(0.02, 0.17, 0.02), m('#8a8f99'), 0.12, 0.085, -0.17, g);
  g.add(body); body.position.set(0.12, 0.05, -0.02);
  mesh(new THREE.SphereGeometry(0.05, 12, 10), m('#d9a05a'), 0, 0, 0, body).scale.set(0.85, 0.8, 1.15);
  mesh(new THREE.SphereGeometry(0.035, 10, 8), m('#f6e6cf'), 0, -0.012, 0.03, body).scale.set(1, 0.8, 1.2);
  for (const x of [-0.022, 0.022]) { mesh(new THREE.SphereGeometry(0.012, 6, 4), m('#d9a05a'), x, 0.04, 0.03, body); mesh(new THREE.SphereGeometry(0.006, 6, 4), m('#111111'), x * 0.8, 0.018, 0.058, body); }
  return { g, body, wheel };
}

const LOOKS = {
  cat: () => quadruped({ fur: '#d98a45', belly: '#f3dcc0', dark: '#3a2618', accent: '#b8692e', tipColor: '#b8692e', stripes: true }),
  dog: () => quadruped({ fur: '#b07a45', belly: '#ecd7b5', accent: '#6e4526', ears: 'floppy', snout: true, eyesOpen: true, size: 1.4, long: 1.45, tailSegs: 2, tailThick: 1.3 }),
  raccoon: () => quadruped({ fur: '#7c7b80', belly: '#c9c6c0', dark: '#2b2a2e', ears: 'round', mask: true, eyesOpen: true, size: 1.2, wide: 1, tailSegs: 5, tailThick: 1.8, rings: true }),
  parrot: parrotModel,
  hamster: hamsterModel,
};

/** A bird that's just visiting (seagull, pigeon): body, head, wings and a beak. */
function birdModel(o) {
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const m = (c) => toon({ color: c });
  const mesh = (geo, mat, x, y, z, parent) => { const k = new THREE.Mesh(geo, mat); k.position.set(x, y, z); k.castShadow = true; parent.add(k); return k; };
  g.add(body); body.position.y = 0.1;
  mesh(new THREE.SphereGeometry(0.075, 12, 10), m(o.body), 0, 0, 0, body).scale.set(0.85, 0.85, 1.4);
  mesh(new THREE.BoxGeometry(0.07, 0.02, 0.1), m(o.tail), 0, 0.02, -0.13, body).rotation.x = -0.3;
  body.add(head); head.position.set(0, 0.075, 0.08);
  mesh(new THREE.SphereGeometry(0.045, 12, 10), m(o.head || o.body), 0, 0, 0, head);
  if (o.neck) mesh(new THREE.SphereGeometry(0.05, 10, 8), m(o.neck), 0, -0.045, -0.01, head).scale.set(1, 0.8, 0.9);
  mesh(new THREE.ConeGeometry(0.014, o.beak || 0.05, 6), m(o.beakColor), 0, -0.005, 0.06, head).rotation.x = Math.PI / 2;
  for (const x of [-0.026, 0.026]) mesh(new THREE.SphereGeometry(0.008, 6, 4), m('#111111'), x, 0.012, 0.035, head);
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.06, 0.03, 0); body.add(w); mesh(new THREE.SphereGeometry(0.05, 8, 6), m(o.wing), 0, -0.01, -0.02, w).scale.set(0.3, 0.8, 1.7); return w; });
  for (const x of [-0.025, 0.025]) mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 5), m(o.legs || '#e0a060'), x, 0.03, 0, g);
  if (o.size) g.scale.setScalar(o.size);
  return { g, body, head, wings, legs: [] };
}
/** Animals that turn up in events (see acts.js): { g, body, head, legs, wings? }, facing +z. */
export function critterModel(kind) {
  switch (kind) {
    case 'raccoon': return LOOKS.raccoon();
    case 'cat': return quadruped({ fur: '#2b2a2e', belly: '#efeae0', dark: '#151416', accent: '#2b2a2e', tipColor: '#efeae0', eyesOpen: true });
    case 'fox': return quadruped({ fur: '#c8642a', belly: '#f2ead8', dark: '#2a1c14', legs: '#2a1c14', tipColor: '#f2ead8', eyesOpen: true, size: 1.35, long: 1.7, tailSegs: 4, tailThick: 2.1 });
    case 'ferret': return quadruped({ fur: '#e6d7b8', belly: '#f6efe0', dark: '#5a4632', legs: '#5a4632', ears: 'round', mask: true, eyesOpen: true, wide: 0.65, long: 2.5, tailSegs: 3 });
    case 'seagull': return birdModel({ body: '#f2f2ee', wing: '#9aa3ad', tail: '#2b2b2b', beakColor: '#f2c230', legs: '#e8b070', beak: 0.07, size: 1.6 });
    case 'pigeon': return birdModel({ body: '#8a8f99', head: '#6b6f7a', neck: '#5f7d6e', wing: '#a8adb6', tail: '#4a4d55', beakColor: '#3a3a3a', legs: '#c96f6f', size: 1.15 });
  }
  return LOOKS.cat();
}

// ----- the pet -----
export class Pet {
  /** opts: species, home (uid of the furniture it came with), onEvent(kind, pet, extra) */
  constructor(scene, world, { species = 'cat', home = null, onEvent } = {}) {
    this.kind = SPECIES[species]; this.species = species; this.home = home;
    Object.assign(this, LOOKS[species]());
    this.world = world; this.scene = scene; this.onEvent = onEvent;
    this.root = this.g; this.root.userData.ink = true; this.root.userData.pet = home || species;
    // a generous invisible tap target (pets are small and phones are fiddly)
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.4 / (this.g.scale.x || 1), 8, 6), new THREE.MeshBasicMaterial());
    hit.position.y = 0.2; hit.visible = false; this.g.add(hit);
    scene.add(this.root);
    this.name = this.kind.name; this.icon = this.kind.icon;
    this.state = 'idle'; this.timer = 2; this.path = []; this.t = rnd(0, 10); this.yaw = 0; this.y = 0;
    this.hunger = rnd(10, 50); this.taught = [];
    if (this.kind.caged) this.state = 'perch'; else this.placeSomewhere();
  }

  get tile() { return worldToTile(this.root.position); }
  get walker() { return !this.kind.caged; }
  remove() { this.scene.remove(this.root); }

  placeSomewhere() {
    if (!this.walker) return;
    const free = [];
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (this.world.isFree(x, z) && this.world.owns(x, z)) free.push([x, z]);
    const [x, z] = free.length ? pick(free) : [W >> 1, H >> 1];
    this.root.position.copy(tileCenter(x, z)); this.y = 0;
    this.setState('idle', rnd(2, 5));
  }

  setState(s, time) { this.state = s; this.timer = time; this.path = []; }

  walkTo(tx, tz, then, fast = false) {
    const [sx, sz] = this.tile;
    const p = findPath(this.world.isFree, W, H, sx, sz, tx, tz, this.world.canStep);
    if (!p) return false;
    // a little wobble on the way, none where it stops
    this.path = p.map(([x, z], i) => tileCenter(x, z).add(i < p.length - 1 ? new THREE.Vector3(rnd(-0.06, 0.06), 0, rnd(-0.06, 0.06)) : new THREE.Vector3()));
    this.state = 'walk'; this.then = then; this.y = 0; this.speedUp = fast ? 1 : 0;
    return true;
  }

  /** A free tile next to an item, reachable without walls in the way. */
  besideItem(it) {
    if (it.def.block === false && this.world.isFree(it.x, it.z)) return [it.x, it.z];
    for (const [x, z] of it.useTiles) if (this.world.isFree(x, z) && this.world.canUseFrom(it, x, z)) return [x, z];
    return null;
  }
  /** Go and stand by (or on) an item, then do `state` for a while there. */
  visit(it, state, time, then) {
    const spot = it && this.besideItem(it);
    return !!spot && this.walkTo(spot[0], spot[1], () => { this.faceTo(it.center); this.setState(state, time); this.doing = it; then?.(); });
  }

  /** ctx: { hour, bowl() → a pet bowl with food in it, ate(), litter() → litter box, strangers: [Vector3] } */
  decide(player, ctx = {}) {
    if (ctx.people?.length) player = pick(ctx.people); // anyone in the house will do
    const k = this.kind, items = [...this.world.items.values()].filter(it => !(it.l > 0));
    const asleepTime = k.night ? ctx.hour >= 7 && ctx.hour < 19 : false;
    // hungry: the bowl, if there's anything in it
    if (this.hunger > 60) {
      const bowl = ctx.bowl?.();
      if (bowl && this.visit(bowl, 'eat', 5, () => { this.hunger = 0; ctx.ate?.(); })) return;
      if (player && Math.random() < 0.5) { // nothing in it: go and make it your problem
        const [px, pz] = worldToTile(player.root.position);
        const near = this.world.nearestFree(px, pz, ...this.tile);
        if (near && this.walkTo(near[0], near[1], () => { this.faceTo(player.root.position); this.setState('beg', rnd(6, 10)); this.onEvent?.('hungry', this); })) return;
      }
    }
    const r = Math.random();
    if (r < k.nap || asleepTime) { // nap somewhere comfy (its own bed first)
      const own = this.home && this.world.items.get(this.home);
      const beds = own && k.beds[own.type] !== undefined && (asleepTime || Math.random() < 0.6) ? [own] : items.filter(it => k.beds[it.type] !== undefined);
      const it = beds.length && pick(beds);
      const spot = it && this.besideItem(it);
      if (spot && this.walkTo(spot[0], spot[1], () => this.hop(it, spot))) return;
    } else if (r < k.nap + k.follow && player) { // come and look at the human
      const [px, pz] = worldToTile(player.root.position);
      const near = this.world.nearestFree(px, pz, ...this.tile);
      if (near && this.walkTo(near[0], near[1], () => { this.faceTo(player.root.position); this.setState('stare', rnd(6, 12)); })) return;
    } else if (r < k.nap + k.follow + 0.15 || this.hunger > 60) {
      if (this.crime(pick(k.crimes), items, ctx)) return;
    }
    // wander a few tiles
    const [cx, cz] = this.tile;
    for (let i = 0; i < 12; i++) {
      const x = cx + Math.round(rnd(-5, 5)), z = cz + Math.round(rnd(-5, 5));
      if (this.world.isFree(x, z) && this.world.owns(x, z) && this.walkTo(x, z, () => this.setState(Math.random() < 0.5 ? 'groom' : 'idle', rnd(3, 8)))) return;
    }
    this.setState('idle', rnd(2, 5));
  }

  /** Being a menace. True if it found something to do. */
  crime(kind, items, ctx) {
    const of = (types) => { const l = items.filter(it => types.includes(it.type)); return l.length ? pick(l) : null; };
    if (kind === 'knock') { const it = of(KNOCKABLE); return this.visit(it, 'knock', 2.2, () => { this.knockOf = it; }); }
    if (kind === 'hump') { const it = of(HUMPABLE); return this.visit(it, 'hump', 4, () => this.onEvent?.('hump', this, it)); }
    if (kind === 'rummage') { const it = of(BINS); return this.visit(it, 'rummage', 5, () => this.onEvent?.('rummage', this, it)); }
    if (kind === 'litter') {
      const box = ctx.litter?.();
      if (box) return this.visit(box, 'litter', 4, () => this.onEvent?.('litter', this, box));
      if (Math.random() < 0.3) { this.setState('litter', 4); this.onEvent?.('poop', this); return true; } // no box: anywhere will do
      return false;
    }
    if (kind === 'dig') { // only outside, on the grass
      const [cx, cz] = this.tile;
      for (let i = 0; i < 10; i++) {
        const x = cx + Math.round(rnd(-6, 6)), z = cz + Math.round(rnd(-6, 6));
        if (this.world.isFree(x, z) && this.world.tiles[z]?.[x] === 'g' && this.walkTo(x, z, () => { this.setState('dig', 4); this.onEvent?.('dig', this); })) return true;
      }
      return false;
    }
    if (kind === 'zoomies') {
      const [cx, cz] = this.tile;
      for (let i = 0; i < 10; i++) {
        const x = cx + Math.round(rnd(-9, 9)), z = cz + Math.round(rnd(-9, 9));
        if (this.world.isFree(x, z) && this.world.owns(x, z) && this.walkTo(x, z, () => this.setState('idle', 2), true)) { this.onEvent?.('zoomies', this); return true; }
      }
    }
    return false;
  }

  /** Jump up onto the furniture (or into the bin) and curl up. */
  hop(it, from) {
    this.hopFrom = from; // where it jumps back down to
    const seat = it.seat?.pos || it.center;
    const jitter = it.type === 'cattree' || it.type === 'raccoonbin' || it.type === 'dogbed' ? 0 : 1;
    this.root.position.set(seat.x + rnd(-0.15, 0.15) * jitter, 0, seat.z + rnd(-0.1, 0.1) * jitter);
    this.y = this.kind.beds[it.type] ?? 0;
    this.yaw = rnd(0, Math.PI * 2);
    this.setState('nap', rnd(25, 60));
    this.napOn = it.uid;
  }

  faceTo(v) { const p = this.root.position; this.yaw = Math.atan2(v.x - p.x, v.z - p.z); }

  /** Down off the furniture, onto the tile it climbed up from. */
  hopDown() {
    this.y = 0; this.root.position.y = 0;
    const f = this.hopFrom; this.hopFrom = null;
    if (f && this.world.isFree(...f)) this.root.position.copy(tileCenter(...f));
  }

  /** You pet it. Returns 'purr' or 'hiss' (or 'bite', if it's the raccoon). `how` forces the outcome (another player's game rolled it). */
  pet(by, how = null) {
    if (!this.walker) return how || (Math.random() < 0.2 ? 'hiss' : 'purr');
    this.faceTo(by.root.position);
    const grumpy = { cat: 0.25, dog: 0.03, raccoon: 0.5 }[this.species] ?? 0.2;
    if (how ? how !== 'purr' : Math.random() < (this.state === 'nap' ? grumpy + 0.2 : grumpy) + (this.hunger > 60 ? 0.15 : 0)) {
      this.hopDown();
      const [cx, cz] = this.tile;
      const away = [[cx + 4, cz], [cx - 4, cz], [cx, cz + 4], [cx, cz - 4]].filter(([x, z]) => this.world.isFree(x, z));
      this.setState('idle', 1);
      if (away.length) this.walkTo(...pick(away), () => this.setState('groom', 6), true);
      return this.species === 'raccoon' ? 'bite' : 'hiss';
    }
    this.setState(this.state === 'nap' ? 'nap' : 'purr', this.state === 'nap' ? this.timer : 5);
    return 'purr';
  }
  /** Fetch: the dog sprints off and comes back. */
  fetch(by) {
    const [px, pz] = worldToTile(by.root.position);
    for (let i = 0; i < 12; i++) {
      const x = px + Math.round(rnd(-7, 7)), z = pz + Math.round(rnd(-7, 7));
      if (this.world.isFree(x, z) && this.world.owns(x, z) && this.walkTo(x, z, () => {
        const near = this.world.nearestFree(px, pz, x, z);
        if (!near || !this.walkTo(near[0], near[1], () => { this.faceTo(by.root.position); this.setState('purr', 4); }, true)) this.setState('idle', 2);
      }, true)) return true;
    }
    return false;
  }
  /** The parrot picks up whatever it hears (it keeps the last few). */
  hear(text) { if (this.species === 'parrot' && text) { this.taught.push(String(text).slice(0, 60)); if (this.taught.length > 6) this.taught.shift(); } }
  squawk() { return this.taught.length && Math.random() < 0.6 ? pick(this.taught).toUpperCase() + '! SQUAWK!' : pick(PARROT_LINES); }

  update(dt, player, ctx = {}) {
    this.t += dt;
    if (!this.walker) return this.cagedUpdate(dt, player, ctx);
    if (this.net) this.follow(dt); else this.live(dt, player, ctx);
    this.pose(dt);
  }

  /** Someone else's game runs this pet (see main.js, shared houses): go where it says, do what it says. */
  follow(dt) {
    const n = this.net, p = this.root.position;
    const dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz);
    if (d > 3) { p.x = n.x; p.z = n.z; }
    else if (d > 0.02) {
      const step = Math.max(n.fast ? this.kind.run : this.kind.speed, d * 3) * dt;
      if (d <= step) { p.x = n.x; p.z = n.z; } else { p.x += dx / d * step; p.z += dz / d * step; }
    }
    const catching = d > 0.15 && n.st !== 'nap';
    this.yaw = catching ? Math.atan2(dx, dz) : n.yaw;
    this.state = catching ? 'walk' : n.st; this.speedUp = n.fast; this.y = n.y; this.hunger = n.h; this.napOn = n.on;
  }
  /** What another player's game needs to show this pet the same: [x, z, y, yaw, state, fast, hunger, bed]. */
  snapshot() {
    const p = this.root.position, r = (v) => Math.round(v * 100) / 100;
    return [r(p.x), r(p.z), r(this.y), r(this.yaw), this.state, this.speedUp ? 1 : 0, Math.round(this.hunger), this.state === 'nap' ? this.napOn || '' : ''];
  }
  /** This game runs it again (whoever was running it left): carry on from where it is. */
  lead() {
    if (!this.net) return;
    this.net = null; this.path = []; this.then = null;
    if (this.state === 'walk' || this.state === 'talk') this.setState(this.walker ? 'idle' : 'perch', 1);
    else this.timer = Math.min(this.timer, 2 + Math.random() * 3);
  }

  live(dt, player, ctx) {
    const t = this.t, p = this.root.position;
    this.hunger = Math.min(100, this.hunger + dt * 0.25);
    // furniture moved or the lot changed under it: find somewhere else to be
    if (this.state === 'nap' && !this.world.items.has(this.napOn)) { this.hopDown(); this.setState('idle', 1); }
    if (this.state !== 'nap' && !this.world.isFree(...this.tile)) {
      const n = this.world.nearestFree(...this.tile, ...this.tile);
      if (n) { p.copy(tileCenter(...n)); this.setState('idle', 0.5); } else this.placeSomewhere();
    }
    // the dog has opinions about people walking past
    if (this.species === 'dog' && this.state !== 'nap' && ctx.strangers?.some(s => s.distanceTo(p) < 7) && !(this.barkedAt > t - 120)) { // (once every couple of minutes at most)
      this.barkedAt = t; this.onEvent?.('bark', this); }

    if (this.state === 'walk') {
      const tgt = this.path[0];
      if (!tgt) { const cb = this.then; this.then = null; this.setState('idle', rnd(2, 5)); cb?.(); }
      else {
        const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz), step = (this.speedUp ? this.kind.run : this.kind.speed) * dt;
        if (d <= step) { p.x = tgt.x; p.z = tgt.z; this.path.shift(); }
        else { p.x += dx / d * step; p.z += dz / d * step; this.yaw = Math.atan2(dx, dz); }
      }
    } else {
      this.speedUp = 0;
      this.timer -= dt;
      if (this.state === 'knock' && this.timer < 1.2 && this.knockOf) { const it = this.knockOf; this.knockOf = null; this.onEvent?.('knock', this, it); }
      if (this.timer <= 0) { if (this.state === 'nap') this.hopDown(); this.decide(player, ctx); }
    }
  }

  pose(dt) {
    const t = this.t, p = this.root.position;
    const k = 1 - Math.exp(-dt * 10);
    this.root.rotation.y += Math.atan2(Math.sin(this.yaw - this.root.rotation.y), Math.cos(this.yaw - this.root.rotation.y)) * Math.min(1, dt * 8);
    p.y += (this.y - p.y) * Math.min(1, dt * 12);
    const st = this.state, walking = st === 'walk', s = Math.sin(t * (this.speedUp ? 22 : 12));
    this.legs.forEach((l, i) => {
      l.rotation.x = walking ? s * 0.6 * (i % 2 ? 1 : -1) * (i < 2 ? 1 : -1) : st === 'dig' && i < 2 ? Math.sin(t * 24 + i * 3) * 0.9 : 0;
      l.visible = st !== 'nap';
    });
    const curl = st === 'nap', sit = ['idle', 'stare', 'purr', 'groom', 'knock', 'beg', 'litter'].includes(st), down = st === 'eat' || st === 'dig' || st === 'rummage';
    const by = curl ? 0.08 : sit ? 0.13 : down ? 0.14 : 0.17;
    this.body.position.y += (by - this.body.position.y) * k;
    this.body.position.z = st === 'hump' ? Math.sin(t * 16) * 0.035 : 0;
    this.body.rotation.x += ((sit ? -0.45 : down ? 0.35 : st === 'hump' ? -0.3 : 0) - this.body.rotation.x) * k;
    this.body.scale.z += ((curl ? 0.8 : 1) - this.body.scale.z) * k;
    this.head.rotation.x = curl ? 0.5 : down ? 0.5 + Math.sin(t * (st === 'rummage' ? 14 : 9)) * 0.15 : st === 'groom' ? 0.6 + Math.sin(t * 8) * 0.15 : st === 'stare' || st === 'beg' ? -0.15 : Math.sin(t * 0.8) * 0.08;
    this.head.rotation.y = st === 'knock' || st === 'rummage' ? Math.sin(t * 3) * 0.3 : st === 'beg' ? Math.sin(t * 1.5) * 0.25 : 0;
    // the tail never stops (unless it's asleep); dogs wag like they mean it
    const wag = curl ? 0.05 : st === 'purr' || st === 'beg' ? 0.5 : st === 'knock' ? 0.8 : 0.3, fast = this.species === 'dog' && !curl ? 3.5 : 1;
    this.tail.rotation.x = curl ? -1.5 : this.species === 'dog' ? -0.2 : -0.6;
    this.tailSegs.forEach((sg, i) => { sg.rotation.z = curl ? 0.5 + Math.sin(t * 0.8 - i) * 0.05 : Math.sin(t * 2.2 * fast - i * 0.7) * wag * (this.species === 'dog' ? 1.4 : 1); sg.rotation.x = curl ? 0 : 0.25; });
  }

  /** The parrot on its perch, the hamster in its cage: they go where their furniture goes. */
  cagedUpdate(dt, player, ctx) {
    const it = this.world.items.get(this.home); if (!it) return;
    const t = this.t, c = this.kind.caged;
    this.root.position.set(it.center.x, (it.l || 0) * LEVEL_H + c.y, it.center.z);
    this.root.rotation.y = it.group.rotation.y;
    this.root.visible = ctx.visible?.(it.l || 0) ?? true;
    if (this.net) { this.state = this.net.st; this.timer = 1e9; } // (another player's game decides)
    if (this.species === 'parrot') {
      const talk = this.state === 'talk';
      this.head.rotation.x = talk ? Math.sin(t * 18) * 0.2 : Math.sin(t * 1.3) * 0.15;
      this.head.rotation.y = Math.sin(t * 0.7) * 0.6;
      this.body.position.y = 0.12 + (talk ? Math.abs(Math.sin(t * 9)) * 0.03 : 0);
      this.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (talk ? 0.3 + Math.abs(Math.sin(t * 20)) * 0.9 : 0.05); });
      this.timer -= dt;
      if (this.timer <= 0) {
        if (talk) this.setState('perch', rnd(90, 180)); // (a squawk every couple of minutes, not every half minute)
        else if ((ctx.people?.length ? ctx.people : player ? [player] : []).some(a => a.root.position.distanceTo(this.root.position) < 9)) { this.setState('talk', 2); this.onEvent?.('squawk', this, this.squawk()); }
        else this.setState('perch', 8);
      }
    } else { // the hamster: runs and runs (at night), sleeps in a heap (by day)
      const awake = !(ctx.hour >= 8 && ctx.hour < 18) || this.state === 'purr';
      if (this.state === 'purr') { this.timer -= dt; if (this.timer <= 0) this.state = 'perch'; }
      this.wheel.rotation.x += dt * (awake ? 9 : 0);
      this.body.position.y = 0.05 + (awake ? Math.abs(Math.sin(t * 18)) * 0.015 : 0);
      this.body.scale.y = awake ? 1 : 0.8;
    }
  }
}
