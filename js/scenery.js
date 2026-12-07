// The world outside your lot: endless grass, a street, neighbors' houses and trees,
// so the map never just ends in a drop into the void. Purely decoration (not tappable),
// and the same for everyone because it uses a fixed seed.
import * as THREE from 'three';
import { toon, noOutline } from './toon.js';
import { W, H, mergeStatic } from './world.js';
import { TEX, painted } from './textures.js';
import { treeGeometry } from './trees.js';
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

// every house's windows share one material, so they can all be drawn at once (and light up together at night)
const GLASS = mat('#bfe3f2', { emissive: '#ffcf70', emissiveIntensity: 0 });
const WALLS = ['#f4e2c4', '#d8e6ef', '#f2cfc4', '#e3edd2', '#efe3a8', '#d9d0ea', '#c9b8a2'];
const ROOFS = ['#a8524a', '#5d6a7a', '#7a5a46', '#3f5d4a', '#8c6d9e'];

function house(R, wreck) {
  const g = new THREE.Group();
  const w = 5 + R() * 3, d = 4.5 + R() * 2, h = 2.6 + R() * 0.8;
  const wall = mat(wreck ? '#8d8576' : WALLS[Math.floor(R() * WALLS.length)]);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  // Gable roof: a stretched triangular prism
  const roofShape = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.3, 0), new THREE.Vector2(w / 2 + 0.3, 0), new THREE.Vector2(0, 1.6 + R() * 0.6)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.6, bevelEnabled: false }),
    mat(wreck ? '#4b4540' : ROOFS[Math.floor(R() * ROOFS.length)]));
  roof.position.set(0, h, -d / 2 - 0.3); roof.castShadow = true;
  if (wreck) roof.rotation.z = 0.08;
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
  return g;
}

export class Scenery {
  constructor(scene) {
    this.group = new THREE.Group();
    this.windows = [];
    scene.add(this.group);
    const R = rng(1337);

    // Endless grass (fog hides where it stops). Sits just under the lot's floor tiles.
    const grassTex = TEX.grass.clone(); grassTex.repeat.set(320, 320); // 1 texture per metre, like the lot tiles
    const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 48), noOutline(mat('#8fa556', { map: grassTex })));
    this.grassTex = grassTex; this.ground = ground;
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.015; ground.receiveShadow = true;
    this.group.add(ground);

    // A street along the front of the lot (where the bus stops)
    const roadZ = HALF_H + 3.2;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(320, 4.4), noOutline(mat('#5b5d63')));
    road.rotation.x = -Math.PI / 2; road.position.set(0, -0.01, roadZ); road.receiveShadow = true;
    this.group.add(road);
    for (const s of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(320, 0.08, 1.4), mat('#cfc8bb'));
      walk.position.set(0, 0.02, roadZ + s * 2.9); walk.receiveShadow = true; this.group.add(walk);
    }
    const dashGeo = new THREE.PlaneGeometry(1.4, 0.16), dashMat = noOutline(mat('#f1d55a'));
    const dashes = new THREE.InstancedMesh(dashGeo, dashMat, 100);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    for (let i = 0; i < 100; i++) dashes.setMatrixAt(i, m4.compose(new THREE.Vector3(-150 + i * 3, -0.005, roadZ), q, new THREE.Vector3(1, 1, 1)));
    this.group.add(dashes);

    // Neighbors' houses: across the street, behind the lot and on both sides
    const spots = [];
    for (let x = -46; x <= 46; x += 11) spots.push([x + (R() - 0.5) * 2, roadZ + 9, 0]);           // across the street, facing us
    for (let x = -42; x <= 42; x += 12) spots.push([x + (R() - 0.5) * 3, -HALF_H - 8, Math.PI]);    // behind
    for (let z = -HALF_H + 2; z <= HALF_H - 7; z += 11) { // (the last one stays clear of the pavement: they're up to 8 m wide)
      spots.push([-HALF_W - 8, z + (R() - 0.5) * 2, -Math.PI / 2]);                                 // left
      spots.push([HALF_W + 8, z + (R() - 0.5) * 2, Math.PI / 2]);                                   // right
    }
    // One merged mesh per side of the lot (not one for the whole street): the ones off screen, or outside the sun's
    // shadow box, are skipped instead of the whole neighbourhood being drawn into the shadow map every frame
    const sides = new Map();
    spots.forEach(([x, z, ry], i) => {
      const hs = house(R, i % 7 === 3); // every so often another wreck someone gave up on
      hs.position.set(x, 0, z); hs.rotation.y = ry;
      if (hs.userData.glass && !this.windows.includes(hs.userData.glass)) this.windows.push(hs.userData.glass);
      delete hs.userData.glass;
      if (!sides.has(ry)) { const g = new THREE.Group(); g.userData.ink = true; sides.set(ry, g); } // (inked like the concept; kept out of the merge below)
      sides.get(ry).add(hs);
    });
    for (const homes of sides.values()) { mergeStatic(homes, true); this.group.add(homes); }

    // Trees scattered around (not on the lot, road or houses), drawn like the first concept (trees.js) with the ink outline. Merged into
    // one trunk mesh and one leaf mesh per slice of the circle (so the ones off screen, and out of the sun's shadow
    // box, are skipped): the outline effect can't follow instanced meshes.
    const SLICES = 8, parts = Array.from({ length: SLICES }, () => ({ trunk: [], leaves: [] }));
    const blocked = (x, z) =>
      (Math.abs(x) < HALF_W + 1.5 && Math.abs(z) < HALF_H + 1.5) ||
      Math.abs(z - roadZ) < 4.2 ||
      spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 5.5);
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

    // Nothing out here can be tapped or walked on
    this.group.traverse(o => { o.raycast = () => {}; });
  }

  /** A painted grass texture arrived: use it on the ground too, untinted. */
  refreshPainted() {
    if (!painted.grass || this.grassTex.userData.painted) return;
    const t = TEX.grass.clone(); t.repeat.set(320, 320); t.userData.painted = true;
    this.grassTex.dispose(); this.grassTex = this.ground.material.map = t;
    this.ground.material.color.set('#fbfdf0');
  }

  /** Neighbors turn their lights on at night. */
  /** Tint the grass and trees for the season: { grass, leaf, far } colours to multiply by (see weather.js). */
  setSeason(t) {
    this.ground.material.color.set('#8fa556').multiply(new THREE.Color(t.grass));
    this.leaves.color.set(t.far);
  }
  setNight(night) {
    for (const g of this.windows) g.emissiveIntensity = night ? 0.9 : 0;
  }
}
