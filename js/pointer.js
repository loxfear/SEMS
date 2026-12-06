// "Tap this one": a fat ink-outlined arrow bobbing over the thing the first steps are about (a junk bag, the
// computer, a passer-by), and a ring pulsing on the floor under it. One at a time; it follows whatever it points at.
import * as THREE from 'three';
import { toon } from './toon.js';

export class Pointer {
  constructor(scene) {
    const mat = toon({ color: '#f3a712', emissive: '#6a3b00', emissiveIntensity: 0.35 });
    this.arrow = new THREE.Group(); this.arrow.userData.ink = true; // (inked like everything you can tap)
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.38, 4), mat); head.rotation.x = Math.PI; head.rotation.y = Math.PI / 4;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), mat); shaft.position.y = 0.34;
    head.position.y = 0; this.arrow.add(head, shaft);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 32), new THREE.MeshBasicMaterial({ color: '#f3a712', transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    for (const o of [this.arrow, this.ring]) { o.visible = false; o.renderOrder = 5; o.traverse(m => { m.raycast = () => {}; }); scene.add(o); }
    this.target = null; this.box = new THREE.Box3();
  }
  /** target: an Object3D to point at (its top), or null to hide. */
  point(target) {
    this.target = target || null;
    this.arrow.visible = this.ring.visible = !!this.target;
  }
  update(t) {
    const o = this.target;
    if (!o) return;
    if (!o.parent) { this.point(null); return; } // (it was hauled out, walked off, rebuilt)
    this.box.setFromObject(o, false);
    if (this.box.isEmpty()) return;
    const x = (this.box.min.x + this.box.max.x) / 2, z = (this.box.min.z + this.box.max.z) / 2;
    // (a person's or a tree's head, not the sky; and clear of low things, whose tap box is only ankle-high)
    const top = THREE.MathUtils.clamp(this.box.max.y, this.box.min.y + 0.9, this.box.min.y + 2.4);
    this.arrow.position.set(x, top + 0.45 + Math.abs(Math.sin(t * 3.2)) * 0.3, z);
    this.arrow.rotation.y = t * 1.4;
    const p = (t * 1.1) % 1;
    this.ring.position.set(x, this.box.min.y + 0.03, z);
    this.ring.scale.setScalar(0.8 + p * 0.7);
    this.ring.material.opacity = 0.85 * (1 - p);
  }
}
