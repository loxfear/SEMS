// Trees like the first concept art: a slim trunk that forks into a couple of branches, under a lumpy canopy of a
// few clustered leaf clumps (olive green, darker where the clumps tuck under each other). Used for the trees around
// the neighbourhood (scenery.js, merged into a few big meshes) and the one you can plant on your lot (world.js).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const OLIVE = ['#6f8a3c', '#7d9644', '#62803a', '#86a04a'];
const BARK = '#6b4a2e';

// a leaf clump: a ball with a few soft lumps in it (the same lumps wherever two faces share a corner, so no cracks)
function clump(r, R, detail = 1) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'));
  const p = g.attributes.position, v = new THREE.Vector3(), k = [R() * 9, R() * 9, R() * 9];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const bump = 1 + 0.09 * Math.sin(v.x * 5 + k[0]) * Math.sin(v.y * 4 + k[1]) + 0.07 * Math.sin(v.z * 6 + k[2]);
    v.multiplyScalar(r * bump); v.y *= 0.88; // (a little flatter than a ball)
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const paint = (g, color) => {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
const limb = (r0, r1, len, color) => { const g = new THREE.CylinderGeometry(r1, r0, len, 6, 1).deleteAttribute('uv'); g.translate(0, len / 2, 0); return paint(g, color); };

/**
 * One tree, standing on y = 0, about 3.4 m tall at size 1. R: a random() to vary it. detail 2: rounder clumps (4x the triangles).
 * { trunk, leaves }: geometries with a colour per vertex (leaves: `colors`, picked per clump); pieces: [geometry, colour]
 * one by one, for drawing it with plain coloured materials (the lot's furniture is merged by colour).
 */
export function treeGeometry(R = Math.random, { colors = OLIVE, clumps = 5, bark = BARK, detail = 1 } = {}) {
  const trunk = [], leaves = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const lean = (R() - 0.5) * 0.12, spin = R() * Math.PI * 2;
  // the trunk, a touch crooked, and two or three branches off the top of it into the canopy
  const t = limb(0.17, 0.1, 1.7, bark); t.applyMatrix4(m.makeRotationZ(lean)); trunk.push(t);
  const top = new THREE.Vector3(-Math.sin(lean) * 1.55, 1.55, 0);
  const nb = 2 + (R() < 0.5 ? 1 : 0);
  for (let i = 0; i < nb; i++) {
    const a = spin + i * (Math.PI * 2 / nb) + (R() - 0.5) * 0.8, tilt = 0.45 + R() * 0.35;
    const b = limb(0.08, 0.04, 0.75 + R() * 0.3, bark);
    b.applyMatrix4(m.compose(top, q.setFromEuler(e.set(Math.sin(a) * tilt, 0, Math.cos(a) * tilt)), new THREE.Vector3(1, 1, 1)));
    trunk.push(b);
  }
  // the canopy: one big clump in the middle, smaller ones around and on top of it
  const mid = new THREE.Vector3(top.x, 2.45, 0);
  const pieces = [[mergeGeometries(trunk.map(g => g.clone())), bark]];
  const add = (r, x, y, z, ci) => { const g = clump(r, R, detail), c = colors[ci % colors.length]; g.translate(mid.x + x, mid.y + y, mid.z + z); leaves.push(paint(g, c)); pieces.push([g, c]); };
  add(0.95, 0, 0, 0, Math.floor(R() * colors.length));
  for (let i = 0; i < clumps - 1; i++) {
    const a = spin + i * (Math.PI * 2 / (clumps - 1)) + (R() - 0.5) * 0.6, up = i === clumps - 2 ? 0.55 : (R() - 0.6) * 0.5;
    const d = up > 0.4 ? 0.2 : 0.62 + R() * 0.2;
    add(0.52 + R() * 0.2, Math.cos(a) * d, up, Math.sin(a) * d, Math.floor(R() * colors.length));
  }
  return { trunk: mergeGeometries(trunk), leaves: mergeGeometries(leaves), pieces };
}

/**
 * A bush, standing on y = 0, about 0.8 m tall: a low mound of lumpy leaf clumps (darker ones tucked in low, lighter
 * ones on top), with a few flowers or berries dotted over it. colors: [dark, light, dots]. Same shape for the same R.
 * { leaves }: one geometry with a colour per vertex; pieces: [geometry, colour] one by one (like treeGeometry).
 */
export function bushGeometry(R = Math.random, colors = ['#4f8a3a', '#6aa84c', '#ff7aa2'], { detail = 1, dots = 10 } = {}) {
  const [dark, light, dot] = colors, leaves = [], pieces = [], spin = R() * Math.PI * 2;
  const add = (g, c) => { leaves.push(paint(g, c)); pieces.push([g, c]); };
  // a ring of low clumps round the base, a couple more stacked on them, one on top
  const ring = 5;
  for (let i = 0; i < ring; i++) {
    const a = spin + i * (Math.PI * 2 / ring) + (R() - 0.5) * 0.5, d = 0.22 + R() * 0.08, r = 0.24 + R() * 0.06;
    const g = clump(r, R, detail); g.translate(Math.cos(a) * d, r * 0.8, Math.sin(a) * d); add(g, dark);
  }
  for (let i = 0; i < 3; i++) {
    const a = spin + i * 2.1 + R() * 0.5, d = 0.1 + R() * 0.08, r = 0.22 + R() * 0.05;
    const g = clump(r, R, detail); g.translate(Math.cos(a) * d, 0.42 + R() * 0.06, Math.sin(a) * d); add(g, light);
  }
  { const g = clump(0.2, R, detail); g.translate(0, 0.6, 0); add(g, light); }
  // flowers / berries: little balls sitting just out of the leaves, mostly on the upper half
  for (let i = 0; i < dots; i++) { // (out on the surface of the mound, not buried in it)
    const a = R() * Math.PI * 2, t = 0.15 + R() * 1.1, rr = 0.5 * Math.sin(t) + 0.04, y = 0.18 + 0.52 * Math.cos(t);
    const g = mergeVertices(new THREE.IcosahedronGeometry(0.045, 0).deleteAttribute('uv').deleteAttribute('normal')); g.computeVertexNormals();
    g.translate(Math.cos(a) * rr, y, Math.sin(a) * rr); add(g, dot);
  }
  return { leaves: mergeGeometries(leaves), pieces };
}

/** A tuft of grass: a few thin blades fanning out from one spot, dark at the root and light at the tips. About 0.15 m tall. */
export function tuftGeometry(base = '#6f8c3c', tip = '#b4c86a') {
  const pos = [], col = [], b = new THREE.Color(base), t = new THREE.Color(tip), N = 8;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + i * 0.7, lean = 0.04 + (i % 3) * 0.025, h = 0.11 + ((i * 37) % 5) * 0.018, w = 0.028;
    const cx = Math.cos(a), cz = Math.sin(a), px = -cz * w, pz = cx * w; // (the blade's width runs across the way it leans)
    pos.push(px, 0, pz, -px, 0, -pz, cx * lean, h, cz * lean);
    b.toArray(col, col.length); b.toArray(col, col.length); t.toArray(col, col.length);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // the blades are lit like the ground they grow from (straight up), not edge-on
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
