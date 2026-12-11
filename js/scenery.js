// The world outside your lot: endless grass, a street, neighbors' houses and trees,
// so the map never just ends in a drop into the void. Purely decoration (not tappable),
// and the same for everyone because it uses a fixed seed.
import * as THREE from 'three';
import { toon, noOutline } from './toon.js';
import { W, H, mergeStatic, SHADOW_LAYER } from './world.js';
import { TEX, painted } from './textures.js';
import { treeGeometry, bushGeometry } from './trees.js';
import { tuftMesh, tuftMaterial } from './tufts.js';
import { Traffic } from './traffic.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HALF_W = W / 2, HALF_H = H / 2;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mat = (color, extra = {}) => toon({ color, roughness: 0.9, ...extra });

/**
 * The pavement's top, PAVE_M metres of it (the texture repeats along the street): big stone flags 0.9 m long across
 * most of it, and the kerb stones (darker, joints halfway along the flags') on the road side, at the bottom. Inked
 * joints and a little wear, like the intro picture.
 */
const PAVE_M = 3.6;
const blankTex = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); return new THREE.CanvasTexture(c); };
function pavingTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 400;
  const g = c.getContext('2d'), Wd = c.width, KERB = 314, N = 4, L = Wd / N;
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stone = (x, y, w, h, base, k = 0.94 + rnd() * 0.1) => { g.fillStyle = `rgb(${base.map(v => Math.round(v * k)).join(',')})`; g.fillRect(x, y, w, h);
    for (let i = 0; i < w * h / 900; i++) { // (weathering: soft lighter and darker blotches)
      const r = 4 + rnd() * 18; g.fillStyle = rnd() < 0.5 ? 'rgba(255,240,215,0.08)' : 'rgba(150,105,60,0.09)';
      g.beginPath(); g.ellipse(x + rnd() * w, y + rnd() * h, r * 1.6, r, 0, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(255,240,215,0.22)'; g.fillRect(x, y, w, 4); g.fillRect(x, y, 4, h); // (worn bright edges)
  };
  for (let i = 0; i < N; i++) stone(i * L, 0, L, KERB, [226, 194, 154]); // (the colours of the path up to the house)
  for (let i = 0; i <= N; i++) stone(i * L - L / 2, KERB, // (half a stone over each end, the same stone: it wraps round)
     L, c.height - KERB, [190, 160, 126], 0.94 + ((i % N) * 0.37 % 1) * 0.1);
  const ink = (pts, w = 4) => { g.strokeStyle = 'rgba(110,82,60,0.9)'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  const wob = (x0, y0, x1, y1) => { const p = []; for (let t = 0; t <= 1.001; t += 0.125) p.push([x0 + (x1 - x0) * t + (t % 1 ? (rnd() - 0.5) * 2.5 : 0), y0 + (y1 - y0) * t + (t % 1 ? (rnd() - 0.5) * 2.5 : 0)]); return p; };
  for (let i = 0; i < N; i++) ink(wob(i * L, 0, i * L, KERB)); // the flags' joints
  for (let i = 0; i < N; i++) ink(wob(i * L + L / 2, KERB, i * L + L / 2, c.height), 3.5); // the kerb's
  ink(wob(0, KERB, Wd, KERB), 5); // flags meet the kerb
  ink([[0, 1], [Wd, 1]], 3); ink([[0, c.height - 2], [Wd, c.height - 2]], 5); // the back edge, and the kerb's edge down to the road
  for (let i = 0; i < 3; i++) { // a crack or two
    let x = rnd() * Wd, y = 20 + rnd() * (KERB - 60); const p = [[x, y]];
    for (let j = 0; j < 4; j++) { x += 14 + rnd() * 22; y += (rnd() - 0.5) * 26; p.push([x, y]); }
    ink(p, 1.6);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// every house's windows share one material, so they can all be drawn at once (and light up together at night)
const GLASS = mat('#bfe3f2', { emissive: '#ffcf70', emissiveIntensity: 0 });
// porch lamps and street lamps: off by day, glowing at night (see setNight)
const LAMP = mat('#bfe3f2', { emissive: '#ffad4a', emissiveIntensity: 0 });
const box = (g, w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? mat(m) : m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
/** A plain box only the sun sees (gathered into one mesh, see Scenery): a fence's or gate's shadow in one piece instead of
 *  every board's (hundreds of little boxes drawn into the shadow map each frame, which phones feel). */
const shadowBox = (g, w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); b.position.set(x, y, z); b.userData.shadowOnly = true; g.add(b); return b; };
const noShadow = (m) => { m.castShadow = false; return m; };
const WALLS = ['#f4e2c4', '#d8e6ef', '#f2cfc4', '#e3edd2', '#efe3a8', '#d9d0ea', '#c9b8a2'];
const ROOFS = ['#a8524a', '#5d6a7a', '#7a5a46', '#3f5d4a', '#8c6d9e'];

// Every house stands on a plot GARDEN metres deep either side of its middle: the front garden wall GARDEN in front
// of it, a fence GARDEN behind, and a wall shared with the next house halfway between them (see gardenWalls).
const GARDEN = 5.6;
const BRICK = '#a85a42', COPING = '#c9b8a0', PILLAR = 0.42, COPE = 0.17; // (COPE: half a brick wall's coping's depth)
/** A straight run of garden wall from (x0, z0) to (x1, z1), in g's frame: low brick wall or picket fence (wreck: lopsided). */
function wallRun(g, R, x0, z0, x1, z1, kind) {
  const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.05) return;
  const s = new THREE.Group(); s.position.set(x0, 0, z0); s.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(s);
  if (kind === 'brick') { box(s, len, 0.55, 0.28, BRICK, len / 2, 0.28, 0); box(s, len, 0.06, 0.34, COPING, len / 2, 0.58, 0); return; } // (coping exactly as long: runs meet end to end, and overlapping tops flickered)
  const wreck = kind === 'wreck';
  noShadow(box(s, len, 0.06, 0.04, wreck ? '#5e4b3a' : '#7a4f2e', len / 2, 0.72, -0.03));
  shadowBox(s, len, 0.95, 0.03, len / 2, 0.475, 0);
  // (the wrecks' boards lean every which way, but not so far they cross the next; the neat ones are only a touch off)
  for (let x = 0.08; x < len - 0.05; x += 0.2) {
    const h = 0.95 + (R() - 0.5) * (wreck ? 0.12 : 0.04);
    const p = noShadow(box(s, 0.13, h, 0.03, wreck ? '#6e5a46' : '#9a6a42', x, h / 2, 0)); p.rotation.z = (R() - 0.5) * (wreck ? 0.14 : 0.04); // (±4°: the gap between boards is 7 cm)
  }
}
/** The gate in a garden wall's gap, from x0 to x1 along z (a brick wall gets a pillar either side; a wreck's hangs open). */
function gardenGate(g, R, x0, x1, z, kind) {
  const w = x1 - x0, leaf = new THREE.Group(); leaf.position.set(x0 + 0.05, 0, z); g.add(leaf);
  // (pillars wider and deeper than the wall's coping, so none of their faces lie on its: those flickered)
  if (kind === 'brick') for (const x of [x0 - PILLAR / 2, x1 + PILLAR / 2]) { box(g, PILLAR, 0.8, PILLAR, BRICK, x, 0.4, z); box(g, PILLAR + 0.08, 0.07, PILLAR + 0.08, COPING, x, 0.835, z); }
  const col = kind === 'brick' ? '#3f4a3c' : kind === 'wreck' ? '#6e5a46' : '#a8774f', lw = w - 0.1;
  noShadow(box(leaf, lw, 0.07, 0.04, col, lw / 2, 0.25, 0)); noShadow(box(leaf, lw, 0.07, 0.04, col, lw / 2, 0.72, 0));
  for (let x = 0.06; x < lw - 0.03; x += 0.16) noShadow(box(leaf, 0.06, kind === 'brick' ? 0.7 : 0.82, 0.03, col, x, kind === 'brick' ? 0.48 : 0.46, 0.02));
  shadowBox(leaf, lw, kind === 'brick' ? 0.7 : 0.82, 0.03, lw / 2, kind === 'brick' ? 0.48 : 0.46, 0.01);
  if (kind === 'wreck') { leaf.rotation.y = -0.9 - R() * 0.5; leaf.rotation.z = 0.06; } // (off its top hinge, swung open)
}
/**
 * The garden walls of a row of houses (all turned `ry`, standing along one line): one front wall along the whole row,
 * each stretch in its house's style with a gate in front of the door; a wall shared with the next house halfway
 * between them, one at each end, and one along the back, in the same styles. `from`/`to` (world points on the row's line) cut the row
 * short where it meets another one's garden; there's no end fence there (that one's wall is it).
 */
function gardenWalls(R, row, ry, from = null, to = null) {
  const g = new THREE.Group(); g.rotation.y = ry;
  const along = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)); // (the row's local x)
  const o = row[0].position.clone(); o.sub(along.clone().multiplyScalar(o.dot(along))); g.position.copy(o); // (on the row's line, at its middle)
  const lx = (p) => p.clone().sub(o).dot(along);
  const hs = row.map(h => ({ x: lx(h.position), ...h.userData.plot })).sort((a, b) => a.x - b.x);
  const ends = [from, to].map(p => p && lx(p)), lo = ends[0] != null && ends[1] != null ? Math.min(...ends) : null, hi = lo != null ? Math.max(...ends) : null;
  const b = [hs[0].x - GARDEN];
  for (let i = 0; i + 1 < hs.length; i++) b.push((hs[i].x + hs[i + 1].x) / 2);
  b.push(hs[hs.length - 1].x + GARDEN);
  const cutLo = lo != null && b[0] < lo, cutHi = hi != null && b[b.length - 1] > hi;
  if (cutLo) b[0] = lo; if (cutHi) b[b.length - 1] = hi;
  hs.forEach((h, i) => { // the front: the wall either side of the gate
    const door = h.x + h.door, g0 = door - 0.6, g1 = door + 0.6, inset = h.kind === 'brick' ? PILLAR / 2 : 0; // (a brick wall stops in its pillar's middle)
    wallRun(g, R, b[i], GARDEN, g0 - inset, GARDEN, h.kind); wallRun(g, R, g1 + inset, GARDEN, b[i + 1], GARDEN, h.kind);
    gardenGate(g, R, g0, g1, GARDEN, h.kind);
  });
  // between two gardens: a wreck's lopsided fence if either is one, else a low brick wall if either has one, else a picket fence
  const shared = (a, c) => [a, c].includes('wreck') ? 'wreck' : [a, c].includes('brick') ? 'brick' : 'picket';
  b.forEach((x, i) => {
    if ((i === 0 && cutLo) || (i === b.length - 1 && cutHi)) return;
    const kind = shared(hs[Math.max(0, i - 1)].kind, hs[Math.min(hs.length - 1, i)].kind);
    wallRun(g, R, x, GARDEN - COPE, x, -GARDEN + COPE, kind); // (from the front wall to the back one, not into them: their tops would overlap)
  });
  hs.forEach((h, i) => wallRun(g, R, b[i], -GARDEN, b[i + 1], -GARDEN, h.kind)); // and along the back, in each garden's own
  return g;
}

function house(R, wreck) {
  const g = new THREE.Group();
  const w = 5 + R() * 3, d = 4.5 + R() * 2, h = 2.6 + R() * 0.8;
  const wall = mat(wreck ? '#8d8576' : WALLS[Math.floor(R() * WALLS.length)]);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  // Gable roof: a stretched triangular prism
  // (a wreck's sags: its ridge off to one side, one slope steep and the other long and slumped. Not tipped over as a
  // whole: its flat underside then sank into the walls on one side)
  const W2 = w / 2 + 0.3, px = wreck ? -w * 0.18 : 0;
  const roofShape = new THREE.Shape([new THREE.Vector2(-W2, 0), new THREE.Vector2(W2, 0), new THREE.Vector2(px, 1.6 + R() * 0.6)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.6, bevelEnabled: false }),
    mat(wreck ? '#4b4540' : ROOFS[Math.floor(R() * ROOFS.length)]));
  roof.position.set(0, h, -d / 2 - 0.3); roof.castShadow = true;
  g.add(roof);
  // Door and windows on the front (+z)
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.7, 0.08), mat(wreck ? '#5a4a3a' : '#7b4f33'));
  door.position.set(-w / 4, 0.85, d / 2 + 0.04); g.add(door);
  const glass = wreck ? mat('#6b5a44') : GLASS;
  for (const x of [w / 6, w / 2.6]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.08), glass);
    win.position.set(x, 1.6, d / 2 + 0.04); g.add(win);
  }
  if (!wreck) g.userData.glass = glass; // lit up at night
  const peak = roofShape.getPoints()[2].y, roofAt = (x) => h + peak * (x < px ? (x + W2) / (px + W2) : (W2 - x) / (W2 - px));
  // a chimney (and most of them a TV aerial)
  const cx = (R() < 0.5 ? -1 : 1) * w / 4, ctop = roofAt(cx) + 0.9;
  box(g, 0.6, ctop - roofAt(cx) + 0.6, 0.6, '#a0533d', cx, (ctop + roofAt(cx) - 0.6) / 2, -d / 6);
  box(g, 0.7, 0.1, 0.7, '#7a3b2a', cx, ctop, -d / 6);
  if (R() < 0.75) {
    noShadow(box(g, 0.04, 1.2, 0.04, '#3a3d42', cx + 0.35, ctop + 0.4, -d / 6)); // (too thin to show in the shadow)
    noShadow(box(g, 0.04, 0.04, 1.0, '#3a3d42', cx + 0.35, ctop + 0.9, -d / 6));
    for (let i = 0; i < 4; i++) noShadow(box(g, 0.4 - i * 0.06, 0.03, 0.03, '#3a3d42', cx + 0.35, ctop + 0.9, -d / 6 - 0.4 + i * 0.27));
  }
  // a lamp by the door
  if (!wreck) { noShadow(box(g, 0.08, 0.16, 0.1, '#2f3237', -w / 4 + 0.65, 1.95, d / 2 + 0.06)); noShadow(box(g, 0.14, 0.2, 0.14, LAMP, -w / 4 + 0.65, 1.8, d / 2 + 0.14)); }
  // the front garden: walled in along with the neighbours' (see gardenWalls), with a gate in line with the door; a wheelie bin.
  // (the random numbers the wall used to take are still drawn, so every house keeps the colours it had)
  const fz = GARDEN - 0.3, x0 = -w / 2 - 0.4, x1 = w / 2 + 0.4, gap = [-w / 4 - 0.6, -w / 4 + 0.6], brick = !wreck && R() < 0.5;
  if (!brick) for (const [a, b] of [[x0, gap[0]], [gap[1], x1]]) for (let x = a + 0.08; x < b - 0.05; x += 0.2) if (wreck) R();
  if (!brick && !wreck) R();
  g.userData.plot = { door: -w / 4, kind: wreck ? 'wreck' : brick ? 'brick' : 'picket' };
  box(g, 0.56, 0.95, 0.6, ['#3f5a3a', '#4a5560', '#3a4f6e'][Math.floor(R() * 3)], w / 2 - 0.2, 0.48, d / 2 + 0.9);
  box(g, 0.62, 0.06, 0.66, '#2b3b27', w / 2 - 0.2, 0.98, d / 2 + 0.9);
  // a few bushes along the inside of the garden wall (drawn with the trees, see below); the wrecks are overgrown
  g.userData.bushes = [[x0 + 0.7, fz - 0.7], [w / 6, fz - 0.75], [w / 2.6 + 0.5, fz - 0.7]].filter(() => wreck || R() < 0.75);
  if (wreck) g.userData.bushes.push([-w / 4 - 1.3, d / 2 + 0.7], [x1 - 0.3, fz - 1.4]);
  // the wrecks: a tarp over the hole in the roof, and plaster off the front showing the bricks
  if (wreck) {
    const tx = w / 5, slope = Math.atan2(peak, W2 - px); // (on the long slope)
    const tarp = box(g, 1.8, 0.04, 1.6, '#2f7d70', tx, roofAt(tx) + 0.05, 0.2); tarp.rotation.z = -slope;
    for (const [x, y, s2] of [[-w / 3, 1.0, 0.7], [w / 4, 2.1, 0.5], [w / 2.6, 0.6, 0.4]]) {
      noShadow(box(g, s2, s2 * 0.6, 0.05, '#9a4f3a', x, y, d / 2 + 0.02));
      for (let r = 0; r < 2; r++) noShadow(box(g, s2 * 0.9, 0.025, 0.06, '#c9b8a0', x, y - s2 * 0.15 + r * s2 * 0.3, d / 2 + 0.025)); // (mortar lines)
    }
  }
  return g;
}

// The neighbourhood's grass, a shade darker than the land next to your lot you could buy, which is darker than your own
// garden: you can tell at a glance where you can build (world.js FLOOR_COLORS / PAINT_TINT 'g' and 'o'). With the plain
// texture and with the painted one.
const GROUND = { plain: '#76894a', painted: '#dad5b2' }, WHITE = new THREE.Color('#ffffff');

export class Scenery {
  constructor(scene) {
    this.group = new THREE.Group();
    this.windows = [];
    scene.add(this.group);
    const R = rng(1337);

    // Endless grass (fog hides where it stops). Sits just under the lot's floor tiles.
    const grassTex = TEX.grass.clone(); grassTex.repeat.set(320, 320); // 1 texture per metre, like the lot tiles
    const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 48), noOutline(mat(GROUND.plain, { map: grassTex })));
    this.grassTex = grassTex; this.ground = ground;
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.015; ground.receiveShadow = true;
    this.group.add(ground);

    // A street along the front of the lot (where the bus stops)
    const roadZ = HALF_H + 3.2;
    this.traffic = new Traffic(this.group, roadZ); // (cars going past now and then)
    // (its painted texture, 6 m of it, comes in below: grey until then; with a map from the start so it isn't merged away)
    const roadMat = noOutline(mat('#5b5d63', { map: blankTex() }));
    const road = new THREE.Mesh(new THREE.PlaneGeometry(320, 4.4), roadMat);
    road.rotation.x = -Math.PI / 2; road.position.set(0, -0.01, roadZ); road.receiveShadow = true;
    this.group.add(road);
    // Pavements like the intro picture's: a row of big stone flags with inked joints, and a darker kerb along the road
    const flags = pavingTexture(); flags.repeat.set(320 / PAVE_M, 1);
    const walkMats = [mat('#a88a6a'), mat('#a88a6a'), mat('#ffffff', { map: flags }), mat('#a88a6a'), mat('#9a7d5f'), mat('#9a7d5f')]; // (+x -x top bottom +z -z)
    for (const s of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(320, 0.08, 1.4), walkMats);
      walk.position.set(0, 0.02, roadZ + s * 2.9); walk.receiveShadow = true; this.group.add(walk);
      if (s > 0) walk.rotation.y = Math.PI; // (the kerb on the road side of both)
    }
    // The pool of light under each lamp: lights up what's under it (ground × (1 + warm light)), like the light lit
    // windows spill onto the ground, instead of laying a see-through cream disc over it. Brightest under the lamp, fading softly out.
    const pool = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.25, 0.92], [0.5, 0.66], [0.75, 0.3], [1, 0]].forEach(([t, k]) => gr.addColorStop(t, `rgb(${255 * k},${125 * k},${34 * k})`)); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    this.pools = noOutline(new THREE.MeshBasicMaterial({ map: pool, color: '#000000', transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }));
    const lamps = new THREE.Group(); lamps.userData.ink = true;
    for (const side of [-1, 1]) for (let x = -63 + (side > 0 ? 6 : 0); x <= 63; x += 12) {
      const z = roadZ + side * 2.45, out = -side; // (by the kerb, so the ones in front of your lot stay off it; they lean out over the road)
      box(lamps, 0.1, 3.0, 0.1, '#3a3d42', x, 1.5, z);
      box(lamps, 0.06, 0.06, 0.7, '#3a3d42', x, 3.0, z + out * 0.33);
      box(lamps, 0.34, 0.1, 0.26, '#2f3237', x, 2.95, z + out * 0.66);
      box(lamps, 0.3, 0.12, 0.22, LAMP, x, 2.86, z + out * 0.66);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 5.2), this.pools); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.07, z + out * 0.6); p.userData.glow = true; this.group.add(p); // (flagged: kept out of the merge)
    }
    mergeStatic(lamps, true); this.group.add(lamps);
    // The painted road and pavement (assets/textures/road.jpg, pavement.jpg: 6 m of street each, made to match the
    // path up to the houses): until they're here, a grey road with dashes and the pavement drawn above
    const street = (name, then) => new THREE.TextureLoader().load(`assets/textures/${name}.jpg`, t => {
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(320 / 6, 1); then(t);
    });
    street('road', t => { roadMat.map = t; roadMat.color.set('#ffffff'); roadMat.needsUpdate = true; dashes.visible = false; });
    street('pavement', t => { walkMats[2].map = t; walkMats[2].needsUpdate = true; flags.dispose(); });
    const dashGeo = new THREE.PlaneGeometry(1.4, 0.16), dashMat = noOutline(mat('#f1d55a'));
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 100);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    for (let i = 0; i < 100; i++) dashes.setMatrixAt(i, m4.compose(new THREE.Vector3(-150 + i * 3, -0.005, roadZ), q, new THREE.Vector3(1, 1, 1)));
    this.group.add(dashes);

    // Neighbors' houses: across the street, behind the lot and on both sides, all facing your lot (a house's front, its
    // door, windows and garden, is its +z: turned by ry it faces (sin ry, cos ry))
    const spots = [];
    for (let x = -46; x <= 46; x += 11) spots.push([x + (R() - 0.5) * 2, roadZ + 10, Math.PI, 'street']); // across the street (its garden wall clear of the pavement)
    for (let x = -42; x <= 42; x += 12) spots.push([x + (R() - 0.5) * 3, -HALF_H - 8, 0, 'back']);       // behind
    for (let z = -HALF_H + 2; z <= HALF_H - 7; z += 11) { // (the last one stays clear of the pavement: they're up to 8 m wide)
      spots.push([-HALF_W - 8, z + (R() - 0.5) * 2, Math.PI / 2, 'left']);                               // left
      spots.push([HALF_W + 8, z + (R() - 0.5) * 2, -Math.PI / 2, 'right']);                              // right
    }
    // One merged mesh per side of the lot (not one for the whole street): the ones off screen, or outside the sun's
    // shadow box, are skipped instead of the whole neighbourhood being drawn into the shadow map every frame
    const sides = new Map(), gardenBushes = [], rows = new Map();
    spots.forEach(([x, z, ry, row], i) => {
      const hs = house(R, i % 7 === 3); // every so often another wreck someone gave up on
      hs.position.set(x, 0, z); hs.rotation.y = ry;
      if (hs.userData.glass && !this.windows.includes(hs.userData.glass)) this.windows.push(hs.userData.glass);
      hs.updateMatrixWorld(true); for (const [bx, bz] of hs.userData.bushes) gardenBushes.push(hs.localToWorld(new THREE.Vector3(bx, 0, bz))); delete hs.userData.bushes;
      delete hs.userData.glass;
      if (!sides.has(ry)) { const g = new THREE.Group(); g.userData.ink = true; sides.set(ry, g); } // (inked like the concept; kept out of the merge below)
      sides.get(ry).add(hs);
      if (!rows.has(row)) rows.set(row, { ry, list: [] });
      rows.get(row).list.push(hs);
    });
    // Their garden walls, joined up along each row (their own random numbers: the houses and trees stay as they were).
    // The side rows run from the back row's front wall to short of the pavement.
    const RW = rng(4242), backFront = -HALF_H - 8 + GARDEN, sideEnd = roadZ - 4;
    for (const [name, { ry, list }] of rows) {
      const side = name === 'left' || name === 'right', x = list[0].position.x;
      sides.get(ry).add(gardenWalls(RW, list, ry, side ? new THREE.Vector3(x, 0, backFront) : null, side ? new THREE.Vector3(x, 0, sideEnd) : null));
    }
    // (the label each house carried for its garden would stop it being merged: mergeStatic leaves labelled things alone)
    for (const { list } of rows.values()) for (const hs of list) delete hs.userData.plot;
    for (const homes of sides.values()) { mergeStatic(homes, true); this.group.add(homes); }
    // the fences' and gates' shadows, all in one mesh only the sun sees (see shadowBox; main.js shows it the layer)
    const stand = [];
    this.group.updateMatrixWorld(true);
    for (const homes of sides.values()) homes.traverse(o => { if (o.userData.shadowOnly) stand.push(o); });
    if (stand.length) {
      const geos = stand.map(o => { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); g.deleteAttribute('normal'); g.deleteAttribute('uv'); return g; });
      const sm = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial());
      sm.castShadow = true; sm.layers.set(SHADOW_LAYER); sm.raycast = () => {}; sm.userData.shadowOnly = true; this.group.add(sm); // (the label keeps the merge below off it)
      for (const o of stand) { o.geometry.dispose(); o.removeFromParent(); } for (const g of geos) g.dispose();
    }

    // Trees scattered around (not on the lot, road or houses), drawn like the first concept (trees.js) with the ink outline. Merged into
    // one trunk mesh and one leaf mesh per slice of the circle (so the ones off screen, and out of the sun's shadow
    // box, are skipped): the outline effect can't follow instanced meshes.
    const SLICES = 8, parts = Array.from({ length: SLICES }, () => ({ trunk: [], leaves: [] }));
    const blocked = (x, z) =>
      (Math.abs(x) < HALF_W + 1.5 && Math.abs(z) < HALF_H + 1.5) ||
      Math.abs(z - roadZ) < 4.2 ||
      spots.some(([sx, sz]) => Math.abs(x - sx) < GARDEN + 1.5 && Math.abs(z - sz) < GARDEN + 1.5); // (nor in their gardens)
    const placed = [], m4t = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let tries = 0; tries < 2000 && placed.length < 100; tries++) {
      const a = R() * Math.PI * 2, r = 22 + R() * 55;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (blocked(x, z) || placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2.6)) continue;
      placed.push([x, z]);
      const s = 0.75 + R() * 0.6, t = treeGeometry(R, { clumps: r < 40 ? 5 : r < 55 ? 4 : 3 }) // (fewer clumps further out: phones);
      m4t.compose(new THREE.Vector3(x, 0, z), qt.setFromAxisAngle(up, R() * 6.28), new THREE.Vector3(s, s, s));
      const slice = parts[Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * SLICES) % SLICES];
      slice.trunk.push(t.trunk.applyMatrix4(m4t)); slice.leaves.push(t.leaves.applyMatrix4(m4t));
    }
    // bushes: in the neighbours' front gardens, and a few out among the trees
    const sliceOf = (x, z) => parts[Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * SLICES) % SLICES];
    const DOTS = ['#ff7aa2', '#ffd24a', '#f4f1e6', '#b84a6a'];
    // (about 100 of them, so they're kept plain: the ring round the base of a front-garden bush, and every clump of
    // the ones out among the trees, are 20-sided rather than 80. A bush went from 920 triangles to 620 or 380.)
    const bushAt = (x, z, s, wild = false) => {
      const b = bushGeometry(R, ['#55863a', '#74a64a', DOTS[Math.floor(R() * DOTS.length)]], wild ? { detail: 0 } : { low: 0 }).leaves;
      m4t.compose(new THREE.Vector3(x, 0, z), qt.setFromAxisAngle(up, R() * 6.28), new THREE.Vector3(s, s * (0.85 + R() * 0.3), s));
      sliceOf(x, z).leaves.push(b.applyMatrix4(m4t));
    };
    for (const p of gardenBushes) bushAt(p.x, p.z, 0.8 + R() * 0.35);
    for (let tries = 0, n = 0; tries < 800 && n < 45; tries++) {
      const a = R() * Math.PI * 2, r = 20 + R() * 40, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (blocked(x, z) || placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < 1.4)) continue;
      placed.push([x, z]); bushAt(x, z, 0.9 + R() * 0.6, true); n++;
    }
    const trunkMat = mat('#ffffff', { vertexColors: true }), leafMat = mat('#ffffff', { vertexColors: true });
    const trees = new THREE.Group(); trees.userData.ink = true; // (the ink outline, like the things you can tap)
    for (const p of parts) for (const [list, m] of [[p.trunk, trunkMat], [p.leaves, leafMat]]) {
      if (!list.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(list), m); mesh.castShadow = true; mesh.receiveShadow = true;
      trees.add(mesh); for (const g of list) g.dispose();
    }
    this.leaves = leafMat;

    // The houses never change: draw them as one mesh per colour instead of ~6 meshes each
    mergeStatic(this.group, true);

    this.group.add(trees); // (after the merge: kept apart, with their own colours and the outline)

    // Grass tufts: a few painted ones over the ground near the lot (tufts.js)
    const tuftSpots = [];
    for (let tries = 0; tries < 3000 && tuftSpots.length < 140; tries++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * 34, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if ((Math.abs(x) < HALF_W + 0.2 && Math.abs(z) < HALF_H + 0.2) || Math.abs(z - roadZ) < 3.7 || spots.some(([sx, sz]) => Math.abs(x - sx) < 4.6 && Math.abs(z - sz) < 4.2)) continue;
      tuftSpots.push([x, 0, z, 0.4 + R() * 0.2, Math.floor(R() * 4)]);
    }
    // coloured by the ground under each one (the ground's uv: x + 160 across, 160 - z down, one texture a metre)
    this.tufts = tuftMaterial(ground.material.color, { map: grassTex, scale: [1, -1], offset: [160, 160] });
    this.group.add(tuftMesh(tuftSpots, this.tufts));

    // Nothing out here can be tapped or walked on
    this.group.traverse(o => { o.raycast = () => {}; });
  }

  /** A painted grass texture arrived: use it on the ground too, untinted. */
  refreshPainted() {
    if (!painted.grass || this.grassTex.userData.painted) return;
    const t = TEX.grass.clone(); t.repeat.set(320, 320); t.userData.painted = true;
    this.grassTex.dispose(); this.grassTex = this.ground.material.map = t;
    this.ground.material.color.set(GROUND.painted).multiply(this.seasonGrass || WHITE);
    this.tufts.userData.setGround({ map: t, scale: [1, -1], offset: [160, 160] }); this.tufts.color.copy(this.ground.material.color);
  }

  /** Neighbors turn their lights on at night. */
  /** Tint the grass and trees for the season: { grass, leaf, far } colours to multiply by (see weather.js). */
  setSeason(t) {
    this.seasonGrass = new THREE.Color(t.grass);
    this.ground.material.color.set(this.grassTex.userData.painted ? GROUND.painted : GROUND.plain).multiply(this.seasonGrass);
    this.leaves.color.set(t.far);
    this.tufts.color.copy(this.ground.material.color); // (the same as the ground under them)
  }
  setNight(night) {
    this.traffic.setNight(night);
    for (const g of this.windows) g.emissiveIntensity = night ? 0.9 : 0;
    LAMP.emissiveIntensity = night ? 0.9 : 0; this.pools.color.setScalar(night ? 0.6 : 0); // (black: no light at all)
  }
}
