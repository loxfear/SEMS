import * as THREE from 'three';
import { CATALOG, CATEGORIES, FACES, FLOOR_TYPES, CHUNK, LAND_PRICE, W, H, buildModel, footprint, tileToWorld } from './world.js';

const $ = (id) => document.getElementById(id);
const newUid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const TOOL_TABS = [
  { id: 'walls', label: 'Walls', icon: '🧱' },
  { id: 'floors', label: 'Floors', icon: '🎨' },
  { id: 'land', label: 'Land', icon: '🌳' },
];
const GOOD = '#5cc46a', BAD = '#e5533d', SEL = '#f3b33d';
export const WALL_COST = 20, FLOOR_COST = 5, REFUND = 0.5;

/**
 * Build mode: place / move / rotate / delete furniture, paint floors, draw or remove walls.
 * Every change goes through `commit(op)`, which applies it, syncs it and saves it.
 */
export class BuildMode {
  constructor({ world, scene, controls, pick, commit, toast, centerTile, pay }) {
    Object.assign(this, { world, scene, controls, pick, commit, toast, centerTile, pay });
    this.active = false;
    this.tab = 'living';
    this.floorType = 'f';
    this.placing = null;   // { type, x, z, face, uid, moving }
    this.selected = null;  // uid

    this.ghostMat = new THREE.MeshBasicMaterial({ color: GOOD, transparent: true, opacity: 0.55, depthWrite: false });
    this.ghostMat.userData.outlineParameters = { visible: false };
    this.footMat = new THREE.MeshBasicMaterial({ color: GOOD, transparent: true, opacity: 0.35, depthWrite: false });
    this.footMat.userData.outlineParameters = { visible: false };
    this.foot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.footMat);
    this.foot.rotation.x = -Math.PI / 2; this.foot.position.y = 0.025; this.foot.visible = false; this.foot.renderOrder = 2;
    scene.add(this.foot);
    this.ghost = null;

    // Wall tool: a grid on the ground, a post where the wall starts, a ghost of the wall being drawn
    this.wallStart = null; // [gx, gz] grid corner
    const noInk = (m) => { m.userData.outlineParameters = { visible: false }; return m; };
    this.grid = new THREE.GridHelper(Math.max(W, H), Math.max(W, H), '#3a2618', '#3a2618');
    noInk(this.grid.material); this.grid.material.transparent = true; this.grid.material.opacity = 0.22; this.grid.material.depthWrite = false;
    this.grid.position.y = 0.012; this.grid.visible = false; scene.add(this.grid);
    this.post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 12), noInk(new THREE.MeshBasicMaterial({ color: GOOD })));
    this.post.position.y = 0.5; this.post.visible = false; scene.add(this.post);

    $('buildDone').addEventListener('click', () => this.exit());
    $('buildReset').addEventListener('click', () => {
      if (confirm('Reset the whole house to the starting layout for everyone in this neighborhood?')) {
        this.cancelPlacing(); this.deselect(); this.commit({ op: 'reset' }); this.toast('House reset');
      }
    });
  }

  // ----- enter / exit -----
  enter() {
    this.active = true;
    this.grid.visible = true;
    $('hud').hidden = true; $('buildHud').hidden = false;
    const c = this.controls;
    c.enablePan = true; c.screenSpacePanning = false;
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    this.renderTabs(); this.renderItems(); this.renderCtx();
  }
  exit() {
    this.cancelPlacing(); this.deselect(); this.endWall();
    this.grid.visible = false;
    this.active = false;
    $('hud').hidden = false; $('buildHud').hidden = true;
    const c = this.controls;
    c.enablePan = false;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    c.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  }

  // ----- UI -----
  renderTabs() {
    const el = $('buildTabs'); el.replaceChildren();
    for (const t of [...CATEGORIES, ...TOOL_TABS]) {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'tab' + (this.tab === t.id ? ' sel' : '');
      b.textContent = `${t.icon} ${t.label}`;
      b.addEventListener('click', () => { this.tab = t.id; this.landPick = null; this.foot.visible = false; this.endWall(); this.cancelPlacing(); this.deselect(); this.renderTabs(); this.renderItems(); this.renderCtx(); });
      el.appendChild(b);
    }
  }
  renderItems() {
    const el = $('buildItems'); el.replaceChildren();
    if (this.tab === 'land') {
      const p = document.createElement('div'); p.className = 'hint';
      p.textContent = `Tap the wild grass next to your lot to buy a ${CHUNK}×${CHUNK} chunk (🪙${LAND_PRICE} per tile). More land = more room and a pricier house.`;
      el.appendChild(p); return;
    }
    if (this.tab === 'walls') {
      const p = document.createElement('div'); p.className = 'hint';
      p.textContent = `Tap a corner of the grid where the wall starts, then where it ends (🪙${WALL_COST} a square). Keep tapping to carry on. Draw over a wall to knock it down.`;
      el.appendChild(p); return;
    }
    if (this.tab === 'floors') {
      for (const [c, f] of Object.entries(FLOOR_TYPES)) {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'item' + (this.floorType === c ? ' sel' : '');
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = f.color;
        const lb = document.createElement('span'); lb.textContent = `${f.name} 🪙${FLOOR_COST}`;
        b.append(sw, lb);
        b.addEventListener('click', () => { this.floorType = c; this.renderItems(); });
        el.appendChild(b);
      }
      return;
    }
    for (const [type, def] of Object.entries(CATALOG)) {
      if (def.cat !== this.tab) continue;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'item';
      const ic = document.createElement('span'); ic.className = 'big'; ic.textContent = def.icon;
      const lb = document.createElement('span'); lb.textContent = def.name;
      const pr = document.createElement('span'); pr.className = 'price'; pr.textContent = `🪙${def.price}`;
      b.append(ic, lb, pr);
      b.addEventListener('click', () => this.startPlacing(type));
      el.appendChild(b);
    }
  }
  renderCtx() {
    const el = $('buildCtx'); el.replaceChildren();
    const btn = (label, fn, cls = '') => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ctx ' + cls; b.textContent = label;
      b.addEventListener('click', fn); el.appendChild(b);
    };
    const hint = (t) => { const s = document.createElement('span'); s.className = 'hint'; s.textContent = t; el.appendChild(s); };
    if (this.placing) {
      hint(this.placing.moving ? 'Tap the floor to move it' : `Tap the floor to move it · 🪙${CATALOG[this.placing.type].price}`);
      btn('⟳ Rotate', () => this.rotatePlacing());
      btn('✓ Place', () => this.confirmPlacing(), 'go');
      btn('✕', () => this.cancelPlacing());
    } else if (this.selected) {
      const it = this.world.items.get(this.selected);
      hint(it ? `${it.def.icon} ${it.name}` : '');
      btn('✥ Move', () => this.startMoving());
      btn('⟳ Rotate', () => this.rotateSelected());
      btn(it?.def.junk ? `🗑 Dumpster 🪙${it.def.haul}` : `🗑 Sell 🪙${it ? Math.round(it.def.price * REFUND) : 0}`, () => this.deleteSelected(), 'bad');
      btn('✕', () => this.deselect());
    } else if (this.tab === 'land' && this.landPick) {
      const c = this.landPick;
      hint(c.buyable ? `🌳 ${c.tiles.length} tiles of land` : "Pick land that touches your lot");
      if (c.buyable) btn(`✓ Buy for 🪙${c.price}`, () => this.buyLand(), 'go');
      btn('✕', () => { this.landPick = null; this.foot.visible = false; this.renderCtx(); });
    } else if (this.tab === 'walls' && this.wallStart) {
      hint('🧱 Tap where the wall ends');
      btn('✓ Done', () => this.endWall(), 'go');
    } else if (this.tab === 'walls' || this.tab === 'floors' || this.tab === 'land') {
      hint(this.tab === 'walls' ? '🧱 Wall tool' : '🎨 Paint tool');
    } else {
      hint('Pick an item below, or tap furniture to edit it. Drag to look around.');
    }
  }

  // ----- tapping -----
  onTap(x, y) {
    const { uid, tile, point } = this.pick(x, y);
    if (this.tab === 'land' && !this.placing) { if (tile) this.pickLand(tile); return; }
    if (this.tab === 'walls' && !this.placing) { if (point) this.wallTap(point); return; }
    if (this.tab === 'floors' && !this.placing) { if (tile) this.paint(tile); return; }
    if (this.placing) { if (tile) this.moveGhostTo(tile); return; }
    if (uid) this.select(uid); else this.deselect();
  }

  // ----- placing new / moved items -----
  startPlacing(type) {
    this.deselect(); this.cancelPlacing();
    const [tx, tz] = this.centerTile();
    this.placing = { type, face: 'S', uid: newUid(), moving: false, x: 0, z: 0 };
    this.ghost = buildModel(type);
    this.ghost.traverse(o => { if (o.isMesh) { o.material = this.ghostMat; o.castShadow = false; o.receiveShadow = false; } });
    this.scene.add(this.ghost);
    this.moveGhostTo([tx, tz]);
    this.renderCtx();
  }
  startMoving() {
    const it = this.world.items.get(this.selected);
    if (!it) return;
    this.deselect();
    this.placing = { type: it.type, face: it.face, uid: it.uid, moving: true, x: it.x, z: it.z };
    it.group.visible = false;
    this.ghost = buildModel(it.type);
    this.ghost.traverse(o => { if (o.isMesh) { o.material = this.ghostMat; o.castShadow = false; } });
    this.scene.add(this.ghost);
    this.updateGhost();
    this.renderCtx();
  }
  moveGhostTo([tx, tz]) {
    const p = this.placing;
    const { w, d } = footprint(p.type, p.face);
    p.x = tx - Math.floor((w - 1) / 2);
    p.z = tz - Math.floor((d - 1) / 2);
    this.updateGhost();
  }
  rotatePlacing() {
    const p = this.placing; if (!p) return;
    p.face = FACES[(FACES.indexOf(p.face) + 1) % 4];
    this.updateGhost();
  }
  updateGhost() {
    const p = this.placing; if (!p || !this.ghost) return;
    const { w, d } = footprint(p.type, p.face);
    const c = tileToWorld(p.x + w / 2, p.z + d / 2);
    this.ghost.position.copy(c); this.ghost.position.y = 0.01;
    this.ghost.rotation.y = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[p.face];
    const ok = this.world.canPlace(p.type, p.x, p.z, p.face, p.moving ? p.uid : null);
    this.ghostMat.color.set(ok ? GOOD : BAD);
    this.showFoot(p.x, p.z, w, d, ok ? GOOD : BAD);
    p.ok = ok;
  }
  confirmPlacing() {
    const p = this.placing; if (!p) return;
    if (!p.ok) { this.toast("There's something in the way"); return; }
    const item = { uid: p.uid, type: p.type, x: p.x, z: p.z, face: p.face };
    if (!p.moving && !this.pay(CATALOG[p.type].price, CATALOG[p.type].name)) return;
    const keepType = p.moving ? null : p.type;
    this.clearGhost();
    this.commit({ op: 'put', item });
    // Keep placing more of the same thing — handy for counters, chairs, plants…
    if (keepType) this.startPlacing(keepType); else this.renderCtx();
  }
  cancelPlacing() {
    const p = this.placing; if (!p) return;
    if (p.moving) { const it = this.world.items.get(p.uid); if (it) it.group.visible = true; }
    this.clearGhost();
    this.renderCtx();
  }
  clearGhost() {
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; }
    this.placing = null; this.foot.visible = false;
  }

  // ----- selection -----
  select(uid) {
    const it = this.world.items.get(uid); if (!it) return;
    this.selected = uid;
    this.showFoot(it.x, it.z, it.w, it.d, SEL);
    this.renderCtx();
  }
  deselect() {
    if (!this.selected) return;
    this.selected = null; this.foot.visible = false; this.renderCtx();
  }
  rotateSelected() {
    const it = this.world.items.get(this.selected); if (!it) return;
    const face = FACES[(FACES.indexOf(it.face) + 1) % 4];
    const { w, d } = footprint(it.type, face);
    // keep it roughly centred where it was
    const x = Math.round(it.x + it.w / 2 - w / 2), z = Math.round(it.z + it.d / 2 - d / 2);
    if (!this.world.canPlace(it.type, x, z, face, it.uid)) { this.toast('No room to rotate here'); return; }
    this.commit({ op: 'put', item: { uid: it.uid, type: it.type, x, z, face } });
    this.select(it.uid);
  }
  deleteSelected() {
    const uid = this.selected; if (!uid) return;
    const it = this.world.items.get(uid);
    if (it?.def.junk && !this.pay(it.def.haul, 'The dumpster')) return;
    this.deselect();
    if (it && !it.def.junk) this.pay(-Math.round(it.def.price * REFUND));
    this.commit({ op: 'del', uid });
  }
  /** Called after any layout change (including from other players). */
  refresh() {
    if (this.selected && !this.world.items.has(this.selected)) this.deselect();
    else if (this.selected) this.select(this.selected);
    if (this.placing) this.updateGhost();
  }

  // ----- land -----
  pickLand([x, z]) {
    const c = this.world.chunkAt(x, z);
    if (!c.tiles.length) { this.toast('You already own this land'); this.landPick = null; this.foot.visible = false; this.renderCtx(); return; }
    this.landPick = c;
    this.showFoot(c.x0, c.z0, CHUNK, CHUNK, c.buyable ? GOOD : BAD);
    this.renderCtx();
  }
  buyLand() {
    const c = this.landPick; if (!c?.buyable) return;
    if (!this.pay(c.price, 'This land')) return;
    this.commit({ op: 'land', x: c.x0, z: c.z0 });
    this.landPick = null; this.foot.visible = false;
    this.toast('🌳 Land bought! Build something ugly on it.');
    this.renderCtx();
  }

  // ----- walls & floors -----
  /** Walls go on grid lines: first tap picks the corner it starts at, each next tap draws to there. */
  wallTap(p) {
    const gx = Math.min(W, Math.max(0, Math.round(p.x + W / 2))), gz = Math.min(H, Math.max(0, Math.round(p.z + H / 2)));
    const s = this.wallStart;
    if (!s) { this.setWallStart([gx, gz]); return; }
    if (s[0] === gx && s[1] === gz) { this.endWall(); return; }
    // straight lines only: follow whichever direction you moved most
    const horiz = Math.abs(gx - s[0]) >= Math.abs(gz - s[1]);
    const end = horiz ? [gx, s[1]] : [s[0], gz];
    const o = horiz ? 'h' : 'v';
    const from = horiz ? Math.min(s[0], end[0]) : Math.min(s[1], end[1]);
    const n = Math.abs(horiz ? end[0] - s[0] : end[1] - s[1]);
    const seg = (i) => horiz ? [from + i, s[1]] : [s[0], from + i];
    let have = 0, can = 0;
    for (let i = 0; i < n; i++) {
      const [x, z] = seg(i);
      if (this.world.hasWall(o, x, z)) have++;
      else if (this.world.canSetWall(o, x, z)) can++;
    }
    const op = { op: 'walls', o, x: horiz ? from : s[0], z: horiz ? s[1] : from, n };
    if (have === n) {
      this.commit({ ...op, on: 0 }); // the whole stretch is wall already: knock it down
    } else if (!can) {
      this.toast("Can't build there — buy the land first, and walls can't go through furniture"); this.setWallStart(end); return;
    } else {
      if (!this.pay(WALL_COST * can, 'A wall')) return;
      this.commit({ ...op, on: 1 });
    }
    this.setWallStart(end);
  }
  setWallStart(g) {
    this.wallStart = g;
    const c = tileToWorld(g[0], g[1]);
    this.post.position.set(c.x, 0.5, c.z); this.post.visible = true;
    this.renderCtx();
  }
  endWall() {
    if (!this.wallStart) return;
    this.wallStart = null; this.post.visible = false; this.renderCtx();
  }
  paint([x, z]) {
    const c = this.world.tileAt(x, z);
    if (c === undefined) return;
    if (c === 'o') { this.toast("You don't own this land — buy it in 🌳 Land"); return; }
    if (c !== this.floorType && this.pay(FLOOR_COST, 'Flooring')) this.commit({ op: 'tile', x, z, c: this.floorType });
  }

  showFoot(x, z, w, d, color) {
    const c = tileToWorld(x + w / 2, z + d / 2);
    this.foot.position.set(c.x, 0.025, c.z);
    this.foot.scale.set(w, d, 1);
    this.footMat.color.set(color);
    this.foot.visible = true;
  }
}
