import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Lot layout. g=grass p=path f=wood t=tile w=carpet #=wall
// Each character is one 1x1 tile. x = column, z = row.
// ---------------------------------------------------------------------------
export const MAP = [
  'gggggggggggggggggggggg', // 0
  'gggggggggggggggggggggg', // 1
  'gg##################gg', // 2
  'gg#tttttt#ffff#tttt#gg', // 3  kitchen | dining | bathroom
  'gg#tttttt#ffff#tttt#gg', // 4
  'gg#tttttt#ffff#tttt#gg', // 5
  'gg#ttttttfffffftttt#gg', // 6  doors
  'gg###tt###ff########gg', // 7
  'gg#fffffffff#wwwwww#gg', // 8  living | bedroom
  'gg#fffffffff#wwwwww#gg', // 9
  'gg#ffffffffffwwwwww#gg', // 10 bedroom door
  'gg#fffffffff#wwwwww#gg', // 11
  'gg#fffffffff#wwwwww#gg', // 12
  'gg#fffffffff#wwwwww#gg', // 13
  'gg#fffffffff#wwwwww#gg', // 14
  'gg####ff############gg', // 15 front door
  'ggggggppgggggggggggggg', // 16
  'ggggggppgggggggggggggg', // 17
  'ggggggppgggggggggggggg', // 18
  'ggggggppgggggggggggggg', // 19
];
export const W = MAP[0].length;
export const H = MAP.length;
MAP.forEach((r, i) => { if (r.length !== W) console.warn('Map row', i, 'has length', r.length); });

export const FACE_YAW = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };

/** Tile-space floats -> world. Tile (x,z) spans [x, x+1). */
export function tileToWorld(tx, tz, y = 0) { return new THREE.Vector3(tx - W / 2, y, tz - H / 2); }
export function tileCenter(x, z) { return tileToWorld(x + 0.5, z + 0.5); }
export function worldToTile(v) { return [Math.floor(v.x + W / 2), Math.floor(v.z + H / 2)]; }

const blocked = new Uint8Array(W * H);
export function isFree(x, z) {
  return x >= 0 && z >= 0 && x < W && z < H && !blocked[z * W + x];
}
export function nearestFree(x, z, fromX, fromZ) {
  let best = null, bd = Infinity;
  for (let r = 1; r <= 2 && !best; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, nz = z + dz;
      if (!isFree(nx, nz)) continue;
      const d = Math.hypot(nx - fromX, nz - fromZ) + Math.hypot(dx, dz) * 0.5;
      if (d < bd) { bd = d; best = [nx, nz]; }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Objects. x,z,w,d are the world tile rectangle; face is where the front points;
// use = tile the avatar stands on; seat = where the avatar snaps for seated actions.
// Action gains are need points per second.
// ---------------------------------------------------------------------------
export const OBJECTS = [
  // Kitchen
  { id: 'fridge', name: 'Fridge', type: 'fridge', x: 3, z: 3, face: 'S', use: [3, 4], actions: [
    { id: 'snack', label: 'Grab a snack', icon: '🥪', anim: 'use', dur: 5, gain: { hunger: 6 } },
    { id: 'juice', label: 'Drink juice', icon: '🧃', anim: 'use', dur: 3, gain: { hunger: 2, fun: 2, bladder: -3 } },
  ] },
  { id: 'counter1', type: 'counter', x: 4, z: 3, face: 'S' },
  { id: 'stove', name: 'Stove', type: 'stove', x: 5, z: 3, face: 'S', use: [5, 4], actions: [
    { id: 'cook', label: 'Cook a meal', icon: '🍳', anim: 'use', dur: 12, gain: { hunger: 7, fun: 1 } },
  ] },
  { id: 'counter2', type: 'counter', x: 6, z: 3, face: 'S' },
  { id: 'ksink', type: 'ksink', x: 7, z: 3, face: 'S' },
  { id: 'counter3', type: 'counter', x: 8, z: 3, face: 'S' },
  { id: 'kplant', type: 'plant', x: 8, z: 6, face: 'S' },

  // Dining
  { id: 'dtable', type: 'table', x: 11, z: 4, w: 2, d: 1, face: 'S' },
  { id: 'dchair1', type: 'chair', x: 11, z: 3, face: 'S' },
  { id: 'dchair2', type: 'chair', x: 12, z: 3, face: 'S' },
  { id: 'dchair3', type: 'chair', x: 11, z: 5, face: 'N' },
  { id: 'dchair4', type: 'chair', x: 12, z: 5, face: 'N' },

  // Bathroom
  { id: 'shower', name: 'Shower', type: 'shower', x: 15, z: 3, face: 'S', use: [15, 4],
    seat: { p: [15.5, 3.5], y: 0.08, face: 'S' }, actions: [
    { id: 'shower', label: 'Take a shower', icon: '🚿', anim: 'shower', seat: true, dur: 12, untilFull: 'hygiene', gain: { hygiene: 10 } },
  ] },
  { id: 'toilet', name: 'Toilet', type: 'toilet', x: 17, z: 3, face: 'S', use: [17, 4],
    seat: { p: [17.5, 3.6], y: 0, face: 'S' }, actions: [
    { id: 'toilet', label: 'Use the toilet', icon: '🚽', anim: 'sit', seat: true, dur: 8, untilFull: 'bladder', gain: { bladder: 20 } },
  ] },
  { id: 'bsink', name: 'Sink', type: 'bsink', x: 18, z: 5, face: 'W', use: [17, 5], actions: [
    { id: 'wash', label: 'Wash up', icon: '🧼', anim: 'use', dur: 4, gain: { hygiene: 5 } },
  ] },
  { id: 'brug', type: 'rug', x: 15, z: 5, w: 2, d: 1, face: 'S', color: '#8fc1d4', block: false },

  // Living room
  { id: 'tv', name: 'TV', type: 'tv', x: 3, z: 11, face: 'E', actions: [
    { id: 'tv_watch', label: 'Watch TV', icon: '📺', anim: 'sit', via: 'sofa', seat: true, dur: 20, gain: { fun: 5 } },
  ] },
  { id: 'sofa', name: 'Sofa', type: 'sofa', x: 7, z: 10, w: 1, d: 3, face: 'W', use: [6, 11],
    seat: { p: [7.55, 11.5], y: 0, face: 'W' }, actions: [
    { id: 'tv_watch', label: 'Watch TV', icon: '📺', anim: 'sit', seat: true, dur: 20, gain: { fun: 5 } },
    { id: 'relax', label: 'Sit & relax', icon: '🛋️', anim: 'sit', seat: true, dur: 15, gain: { energy: 2, fun: 2 } },
    { id: 'doze', label: 'Doze off', icon: '💤', anim: 'sit', seat: true, dur: 20, gain: { energy: 4 } },
  ] },
  { id: 'lrug', type: 'rug', x: 4, z: 10, w: 2, d: 3, face: 'S', color: '#d98c5f', block: false },
  { id: 'ctable', type: 'coffeetable', x: 5, z: 11, face: 'S' },
  { id: 'books', name: 'Bookshelf', type: 'bookshelf', x: 3, z: 8, face: 'S', use: [3, 9], actions: [
    { id: 'read', label: 'Read a book', icon: '📖', anim: 'read', dur: 15, gain: { fun: 3 } },
  ] },
  { id: 'stereo', name: 'Stereo', type: 'stereo', x: 10, z: 14, face: 'N', use: [10, 13], actions: [
    { id: 'dance', label: 'Dance', icon: '💃', anim: 'dance', dur: 12, gain: { fun: 6, energy: -1, hygiene: -0.5 } },
  ] },
  { id: 'lplant', type: 'plant', x: 3, z: 14, face: 'S' },
  { id: 'lamp1', type: 'floorlamp', x: 8, z: 8, face: 'S' },

  // Bedroom
  { id: 'bed', name: 'Bed', type: 'bed', x: 17, z: 12, w: 2, d: 2, face: 'W', use: [16, 12],
    seat: { p: [17.2, 13], y: 0.72, face: 'W' }, actions: [
    { id: 'sleep', label: 'Sleep', icon: '😴', anim: 'sleep', seat: true, dur: 45, untilFull: 'energy', gain: { energy: 6 } },
    { id: 'nap', label: 'Quick nap', icon: '💤', anim: 'sleep', seat: true, dur: 10, gain: { energy: 5 } },
  ] },
  { id: 'nstand', type: 'nightstand', x: 18, z: 11, face: 'W' },
  { id: 'desk', name: 'Computer', type: 'desk', x: 18, z: 9, face: 'W', use: [17, 9],
    seat: { p: [17.5, 9.5], y: 0, face: 'E' }, actions: [
    { id: 'games', label: 'Play video games', icon: '🎮', anim: 'sitwork', seat: true, dur: 15, gain: { fun: 6, energy: -0.5 } },
    { id: 'browse', label: 'Chat online', icon: '💻', anim: 'sitwork', seat: true, dur: 10, gain: { social: 4 } },
  ] },
  { id: 'dchair', type: 'chair', x: 17, z: 9, face: 'E', block: false },
  { id: 'wardrobe', name: 'Wardrobe', type: 'wardrobe', x: 13, z: 14, face: 'N', use: [13, 13], actions: [
    { id: 'outfit', label: 'Change outfit', icon: '👕', anim: 'idle', outfit: true, dur: 0 },
  ] },
  { id: 'wrug', type: 'rug', x: 14, z: 10, w: 2, d: 2, face: 'S', color: '#b9a3d9', block: false },
  { id: 'bplant', type: 'plant', x: 13, z: 8, face: 'S' },

  // Yard
  { id: 'bench', name: 'Bench', type: 'bench', x: 14, z: 17, w: 2, d: 1, face: 'S', use: [14, 18],
    seat: { p: [15, 17.45], y: 0, face: 'S' }, actions: [
    { id: 'sun', label: 'Sit in the sun', icon: '☀️', anim: 'sit', seat: true, dur: 12, gain: { fun: 2, energy: 1 } },
  ] },
  { id: 'mailbox', type: 'mailbox', x: 5, z: 17, face: 'E' },
  { id: 't1', type: 'tree', x: 1, z: 1 }, { id: 't2', type: 'tree', x: 20, z: 0 },
  { id: 't3', type: 'tree', x: 0, z: 9 }, { id: 't4', type: 'tree', x: 21, z: 6 },
  { id: 't5', type: 'tree', x: 1, z: 18 }, { id: 't6', type: 'tree', x: 20, z: 18 },
  { id: 't7', type: 'tree', x: 10, z: 18 }, { id: 't8', type: 'tree', x: 20, z: 12 },
  { id: 'b1', type: 'bush', x: 3, z: 16 }, { id: 'b2', type: 'bush', x: 9, z: 16 },
  { id: 'b3', type: 'bush', x: 17, z: 16 }, { id: 'b4', type: 'bush', x: 0, z: 4 },
];
export const OBJ_BY_ID = Object.fromEntries(OBJECTS.map(o => [o.id, o]));
for (const o of OBJECTS) { o.w ??= 1; o.d ??= 1; o.face ??= 'S'; }

/** Every action id -> its icon (used to show what remote players are doing). */
export const ACTION_ICONS = {};
for (const o of OBJECTS) for (const a of o.actions || []) ACTION_ICONS[a.id] = a.icon;

// ---------------------------------------------------------------------------
// Model building helpers
// ---------------------------------------------------------------------------
const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...opts }));
  }
  return matCache.get(key);
}
function box(g, w, h, d, color, x, y, z, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts?.unique ? new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts.mat }) : mat(color, opts));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  g.add(m); return m;
}
function cyl(g, rt, rb, h, color, x, y, z, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  g.add(m); return m;
}
function blob(g, r, color, x, y, z, detail = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  g.add(m); return m;
}

const WOOD = '#a8774f', DARKWOOD = '#7a5236', WHITE = '#f3f4f2';

function counterBase(g, top = '#e9e4da') {
  box(g, 0.98, 0.82, 0.75, '#c99566', 0, 0.41, -0.1);
  box(g, 1.0, 0.06, 0.8, top, 0, 0.85, -0.1);
  box(g, 0.3, 0.03, 0.02, DARKWOOD, 0, 0.66, 0.28);
}

// Each builder makes a model whose front faces +z, centered on its footprint.
const BUILDERS = {
  fridge(g) {
    box(g, 0.82, 1.6, 0.72, WHITE, 0, 0.8, -0.08);
    box(g, 0.84, 0.02, 0.02, '#c9ced3', 0, 1.05, 0.29);
    box(g, 0.04, 0.3, 0.04, '#9aa3ab', 0.32, 1.3, 0.3);
    box(g, 0.04, 0.3, 0.04, '#9aa3ab', 0.32, 0.75, 0.3);
    box(g, 0.1, 0.1, 0.01, '#e4572e', -0.15, 1.35, 0.285);
    box(g, 0.08, 0.12, 0.01, '#2e86ab', 0.0, 1.25, 0.285);
  },
  counter(g) { counterBase(g); },
  stove(g) {
    box(g, 0.98, 0.82, 0.75, '#e3e6e8', 0, 0.41, -0.1);
    box(g, 1.0, 0.06, 0.8, '#2b2b2b', 0, 0.85, -0.1);
    for (const [x, z] of [[-0.22, -0.28], [0.22, -0.28], [-0.22, 0.08], [0.22, 0.08]]) cyl(g, 0.11, 0.11, 0.02, '#555', x, 0.89, z, 12);
    box(g, 0.62, 0.32, 0.02, '#333', 0, 0.45, 0.28);
    box(g, 0.5, 0.03, 0.04, '#aaa', 0, 0.68, 0.29);
  },
  ksink(g) {
    counterBase(g);
    box(g, 0.55, 0.02, 0.42, '#9fb3c2', 0, 0.885, -0.08);
    cyl(g, 0.025, 0.025, 0.3, '#b8c0c8', 0, 1.02, -0.38, 8);
    box(g, 0.04, 0.04, 0.18, '#b8c0c8', 0, 1.16, -0.3);
  },
  table(g) {
    box(g, 1.8, 0.07, 0.9, '#b5835a', 0, 0.74, 0);
    for (const [x, z] of [[-0.82, -0.36], [0.82, -0.36], [-0.82, 0.36], [0.82, 0.36]]) box(g, 0.07, 0.72, 0.07, DARKWOOD, x, 0.36, z);
    cyl(g, 0.16, 0.1, 0.08, '#f0e6d2', 0, 0.82, 0, 12);
    blob(g, 0.06, '#e4572e', -0.04, 0.88, 0.02); blob(g, 0.06, '#f3a712', 0.05, 0.88, -0.03); blob(g, 0.06, '#29bf12', 0.0, 0.9, 0.06);
  },
  chair(g) {
    box(g, 0.45, 0.06, 0.45, '#8b5e3c', 0, 0.45, 0);
    for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box(g, 0.05, 0.45, 0.05, DARKWOOD, x, 0.22, z);
    box(g, 0.45, 0.45, 0.06, '#8b5e3c', 0, 0.72, -0.2);
  },
  shower(g) {
    box(g, 0.94, 0.08, 0.94, '#dfe8ee', 0, 0.04, 0);
    box(g, 0.94, 1.9, 0.05, '#bfe0ea', 0, 0.95, -0.45);
    box(g, 0.04, 1.8, 0.92, '#bfe9ff', 0.45, 0.94, 0, { transparent: true, opacity: 0.3 });
    cyl(g, 0.02, 0.02, 0.4, '#b8c0c8', 0, 1.85, -0.35, 6).rotation.x = Math.PI / 2;
    cyl(g, 0.09, 0.06, 0.05, '#b8c0c8', 0, 1.82, -0.15, 10);
  },
  toilet(g) {
    cyl(g, 0.15, 0.13, 0.36, WHITE, 0, 0.18, 0.02, 12);
    cyl(g, 0.22, 0.18, 0.08, WHITE, 0, 0.4, 0.05, 12);
    box(g, 0.44, 0.48, 0.18, WHITE, 0, 0.62, -0.3);
    box(g, 0.1, 0.03, 0.03, '#b8c0c8', 0.12, 0.8, -0.2);
  },
  bsink(g) {
    cyl(g, 0.07, 0.1, 0.75, WHITE, 0, 0.375, -0.2, 10);
    box(g, 0.56, 0.14, 0.42, WHITE, 0, 0.82, -0.15);
    box(g, 0.4, 0.02, 0.26, '#9fb3c2', 0, 0.895, -0.12);
    cyl(g, 0.02, 0.02, 0.18, '#b8c0c8', 0, 0.98, -0.32, 8);
    box(g, 0.56, 0.66, 0.04, '#e8d9b0', 0, 1.5, -0.46);
    box(g, 0.48, 0.58, 0.02, '#cfe8f5', 0, 1.5, -0.43);
  },
  tv(g) {
    box(g, 0.95, 0.42, 0.42, '#5b4636', 0, 0.21, -0.2);
    box(g, 0.98, 0.6, 0.06, '#1d1d1f', 0, 0.8, -0.28);
    const screen = box(g, 0.88, 0.5, 0.01, '#0d1117', 0, 0.8, -0.245, { unique: true, mat: { emissive: '#000000' } });
    g.userData.screen = screen.material;
  },
  sofa(g) {
    const c1 = '#3f8f8a', c2 = '#357a76', c3 = '#4aa39d';
    box(g, 2.8, 0.36, 0.8, c1, 0, 0.18, 0);
    box(g, 2.8, 0.55, 0.22, c2, 0, 0.6, -0.3);
    box(g, 0.2, 0.55, 0.8, c2, 1.3, 0.28, 0); box(g, 0.2, 0.55, 0.8, c2, -1.3, 0.28, 0);
    box(g, 1.18, 0.1, 0.6, c3, -0.6, 0.41, 0.06); box(g, 1.18, 0.1, 0.6, c3, 0.6, 0.41, 0.06);
    box(g, 0.35, 0.3, 0.12, '#f3a712', -0.95, 0.6, -0.15).rotation.z = 0.2;
  },
  coffeetable(g) {
    box(g, 0.8, 0.06, 0.6, '#a07850', 0, 0.38, 0);
    for (const [x, z] of [[-0.34, -0.24], [0.34, -0.24], [-0.34, 0.24], [0.34, 0.24]]) box(g, 0.05, 0.36, 0.05, DARKWOOD, x, 0.18, z);
    cyl(g, 0.05, 0.04, 0.1, '#e4572e', 0.15, 0.46, 0.05, 8);
    box(g, 0.22, 0.03, 0.16, '#2e86ab', -0.15, 0.425, -0.05);
  },
  bookshelf(g) {
    box(g, 0.92, 1.75, 0.36, DARKWOOD, 0, 0.875, -0.3);
    const cols = ['#e4572e', '#f3a712', '#2e86ab', '#7d5ba6', '#29bf12', '#f6f7f8', '#ff7aa2'];
    let k = 0;
    for (const y of [0.35, 0.8, 1.25]) {
      let x = -0.38;
      while (x < 0.36) {
        const w = 0.06 + ((k * 7) % 5) * 0.012, h = 0.26 + ((k * 3) % 4) * 0.03;
        box(g, w, h, 0.06, cols[k % cols.length], x + w / 2, y + h / 2, -0.1);
        x += w + 0.015; k++;
      }
    }
  },
  stereo(g) {
    box(g, 0.42, 0.5, 0.36, '#2b2b2b', 0, 0.25, -0.1);
    box(g, 0.3, 0.04, 0.01, '#29bf12', 0, 0.38, 0.085, { unique: true, mat: { emissive: '#29bf12', emissiveIntensity: 0.8 } });
    for (const x of [-0.37, 0.37]) {
      box(g, 0.24, 0.72, 0.26, '#1d1d1f', x, 0.36, -0.12);
      const c = cyl(g, 0.08, 0.08, 0.02, '#555', x, 0.48, 0.015, 12); c.rotation.x = Math.PI / 2;
      const c2 = cyl(g, 0.05, 0.05, 0.02, '#555', x, 0.22, 0.015, 12); c2.rotation.x = Math.PI / 2;
    }
  },
  bed(g) {
    box(g, 1.55, 0.3, 1.95, WOOD, 0, 0.15, 0);
    box(g, 1.45, 0.22, 1.85, '#f5f1e8', 0, 0.4, 0);
    box(g, 0.95, 0.12, 0.35, '#ffffff', 0, 0.56, -0.68);
    box(g, 1.5, 0.07, 1.2, '#e07a5f', 0, 0.52, 0.32);
    box(g, 1.6, 0.95, 0.1, DARKWOOD, 0, 0.47, -0.98);
  },
  nightstand(g) {
    box(g, 0.5, 0.5, 0.45, WOOD, 0, 0.25, -0.1);
    cyl(g, 0.06, 0.08, 0.25, '#e9e4da', 0, 0.62, -0.1, 8);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.18, 10, 1, true),
      new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffcf70', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    shade.position.set(0, 0.82, -0.1); g.add(shade);
  },
  floorlamp(g) {
    cyl(g, 0.14, 0.16, 0.04, '#333', 0, 0.02, 0, 10);
    cyl(g, 0.02, 0.02, 1.4, '#333', 0, 0.72, 0, 6);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.25, 10, 1, true),
      new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffcf70', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    shade.position.set(0, 1.45, 0); g.add(shade);
  },
  desk(g) {
    box(g, 0.95, 0.05, 0.62, '#d9c7a7', 0, 0.74, -0.1);
    for (const [x, z] of [[-0.42, -0.36], [0.42, -0.36], [-0.42, 0.16], [0.42, 0.16]]) box(g, 0.05, 0.72, 0.05, '#555', x, 0.36, z);
    box(g, 0.08, 0.16, 0.06, '#333', 0, 0.85, -0.28);
    box(g, 0.56, 0.34, 0.04, '#1d1d1f', 0, 1.08, -0.28);
    box(g, 0.5, 0.28, 0.01, '#3aa0ff', 0, 1.08, -0.255, { unique: true, mat: { emissive: '#1d6fd6', emissiveIntensity: 0.7 } });
    box(g, 0.42, 0.02, 0.13, '#ddd', 0, 0.775, 0.05);
  },
  wardrobe(g) {
    box(g, 0.96, 1.85, 0.56, '#9b6b43', 0, 0.925, -0.2);
    box(g, 0.01, 1.7, 0.01, DARKWOOD, 0, 0.95, 0.085);
    box(g, 0.03, 0.12, 0.03, '#e0c070', -0.06, 1.0, 0.09);
    box(g, 0.03, 0.12, 0.03, '#e0c070', 0.06, 1.0, 0.09);
  },
  rug(g, o, lw, ld) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(lw * 0.92, 0.015, ld * 0.92), mat(o.color || '#d98c5f'));
    m.position.y = 0.008; m.receiveShadow = true; g.add(m);
  },
  plant(g) {
    cyl(g, 0.18, 0.13, 0.32, '#c4683f', 0, 0.16, 0, 10);
    blob(g, 0.3, '#4f9d4a', 0, 0.58, 0);
    blob(g, 0.2, '#5fb35a', 0.1, 0.8, 0.05);
  },
  tree(g) {
    cyl(g, 0.1, 0.15, 0.9, '#7a5230', 0, 0.45, 0, 7);
    blob(g, 0.75, '#4f9d4a', 0, 1.4, 0);
    blob(g, 0.5, '#5fb35a', 0.15, 1.95, 0.1);
  },
  bush(g) { blob(g, 0.38, '#5a9e45', 0, 0.3, 0); blob(g, 0.26, '#6db552', 0.18, 0.45, 0.1); blob(g, 0.08, '#ff7aa2', -0.1, 0.62, 0.15); },
  bench(g) {
    box(g, 1.8, 0.08, 0.45, '#b07a4a', 0, 0.43, 0);
    box(g, 1.8, 0.35, 0.06, '#b07a4a', 0, 0.72, -0.22);
    for (const x of [-0.75, 0.75]) { box(g, 0.06, 0.43, 0.45, '#444', x, 0.215, 0); box(g, 0.06, 0.4, 0.06, '#444', x, 0.6, -0.22); }
  },
  mailbox(g) {
    cyl(g, 0.04, 0.04, 0.9, '#6b4f3a', 0, 0.45, 0, 6);
    box(g, 0.25, 0.22, 0.4, '#2e86ab', 0, 0.98, 0);
    box(g, 0.03, 0.14, 0.06, '#e4572e', 0.14, 1.1, -0.05);
  },
};

// ---------------------------------------------------------------------------
// Build the scene
// ---------------------------------------------------------------------------
const FLOOR_COLORS = {
  g: ['#7fbf5c', '#86c662', '#78b856'],
  p: ['#d8c9a8', '#d1c19f'],
  f: ['#c89464', '#be8a5b'],
  t: ['#eef1f3', '#d7dee4'],
  w: ['#a99ccf', '#a294c9'],
  '#': ['#cfc4b2'],
};

export function buildWorld(scene) {
  const interactive = [];
  const objGroups = {};

  // Floor tiles: one instanced mesh per floor type
  const counts = {};
  for (const row of MAP) for (const c of row) counts[c] = (counts[c] || 0) + 1;
  const floorGeo = new THREE.BoxGeometry(1, 0.1, 1);
  const meshes = {};
  for (const [c, n] of Object.entries(counts)) {
    const m = new THREE.InstancedMesh(floorGeo, new THREE.MeshStandardMaterial({ roughness: 0.95 }), n);
    m.receiveShadow = true; m.userData.i = 0; meshes[c] = m; scene.add(m);
  }
  const mtx = new THREE.Matrix4(), col = new THREE.Color();
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const c = MAP[z][x];
    const m = meshes[c];
    const p = tileCenter(x, z);
    mtx.makeTranslation(p.x, -0.05, p.z);
    m.setMatrixAt(m.userData.i, mtx);
    const pal = FLOOR_COLORS[c] || ['#888'];
    let ci = c === 't' ? (x + z) % 2 : c === 'f' ? x % 2 : (x * 7 + z * 13) % pal.length;
    m.setColorAt(m.userData.i, col.set(pal[ci % pal.length]));
    m.userData.i++;
    if (c === '#') blocked[z * W + x] = 1;
  }

  // Walls: thin segments connecting neighbouring wall tiles ("cutaway" height)
  const WALL_H = 0.8, T = 0.16;
  const isWall = (x, z) => x >= 0 && z >= 0 && x < W && z < H && MAP[z][x] === '#';
  const parts = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (!isWall(x, z)) continue;
    const c = tileCenter(x, z);
    parts.push([c.x, c.z, T, T]);
    if (isWall(x + 1, z)) parts.push([c.x + 0.29, c.z, 0.42, T]);
    if (isWall(x - 1, z)) parts.push([c.x - 0.29, c.z, 0.42, T]);
    if (isWall(x, z + 1)) parts.push([c.x, c.z + 0.29, T, 0.42]);
    if (isWall(x, z - 1)) parts.push([c.x, c.z - 0.29, T, 0.42]);
  }
  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: '#f1e6d2', roughness: 0.9 }), parts.length);
  const capMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: '#b98e6a', roughness: 0.9 }), parts.length);
  parts.forEach(([x, z, sx, sz], i) => {
    mtx.compose(new THREE.Vector3(x, WALL_H / 2, z), new THREE.Quaternion(), new THREE.Vector3(sx, WALL_H, sz));
    wallMesh.setMatrixAt(i, mtx);
    mtx.compose(new THREE.Vector3(x, WALL_H + 0.02, z), new THREE.Quaternion(), new THREE.Vector3(sx + 0.02, 0.04, sz + 0.02));
    capMesh.setMatrixAt(i, mtx);
  });
  wallMesh.castShadow = wallMesh.receiveShadow = true;
  scene.add(wallMesh, capMesh);

  // Objects
  for (const o of OBJECTS) {
    const g = new THREE.Group();
    const sideways = o.face === 'E' || o.face === 'W';
    const lw = sideways ? o.d : o.w, ld = sideways ? o.w : o.d;
    BUILDERS[o.type]?.(g, o, lw, ld);
    const c = tileToWorld(o.x + o.w / 2, o.z + o.d / 2);
    g.position.copy(c);
    g.rotation.y = FACE_YAW[o.face];
    // A big invisible hit box makes small objects easy to tap on a phone
    if (o.actions) {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(lw * 0.95, 1.3, ld * 0.95),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.position.y = 0.65; g.add(hit);
      g.userData.objId = o.id;
      interactive.push(g);
    }
    scene.add(g);
    objGroups[o.id] = g;
    if (o.block !== false) {
      for (let z = o.z; z < o.z + o.d; z++) for (let x = o.x; x < o.x + o.w; x++) blocked[z * W + x] = 1;
    }
  }

  return { interactive, objGroups, tvScreen: objGroups.tv.userData.screen };
}

export function objectCenter(o) { return tileToWorld(o.x + o.w / 2, o.z + o.d / 2); }
