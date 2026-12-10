import * as THREE from 'three';
import { CATALOG, CATEGORIES, FACES, FLOOR_TYPES, CHUNK, LAND_PRICE, W, H, buildModel, footprint, halfMask, tileToWorld, LEVEL_H, MAX_LEVELS, ROOF_STYLES, ROOF_COLORS, WALL_FINISHES, isLow, paintable, PAINTS, LOCKS, lockable } from './world.js';

const $ = (id) => document.getElementById(id);
const newUid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const TOOL_TABS = [
  { id: 'walls', label: 'Walls', icon: '🧱' },
  { id: 'fences', label: 'Fences', icon: '🪵' }, // (garden fences and low walls: drawn like walls, see WALL_FINISHES .low)
  { id: 'floors', label: 'Floors', icon: '🖌️' },
  { id: 'land', label: 'Land', icon: '🪧' },
  { id: 'roof', label: 'Roof', icon: '🏠' },
];
/** The four sections along the top of the build menu, each with its own row of tabs (CATEGORIES and TOOL_TABS by id). */
const SECTIONS = [
  { id: 'house', label: 'House', icon: '🏠', tabs: ['walls', 'floors', 'openings', 'stairs', 'roof', 'land'] },
  { id: 'rooms', label: 'Rooms', icon: '🛋️', tabs: ['kitchen', 'bath', 'living', 'bedroom', 'garage', 'decor'] },
  { id: 'fun', label: 'Fun', icon: '🎉', tabs: ['hobby', 'pets'] },
  { id: 'garden', label: 'Garden', icon: '🌳', tabs: ['outdoor', 'farm', 'fences'] },
];
const TAB_DEFS = Object.fromEntries([...CATEGORIES, ...TOOL_TABS].map(t => [t.id, t]));
const sectionOf = (tab) => SECTIONS.find(s => s.tabs.includes(tab)) || SECTIONS[1];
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
    let saved = null; try { saved = localStorage.getItem('ll.buildTab'); } catch { /* private mode */ }
    this.tab = TAB_DEFS[saved] ? saved : 'living'; // (opens where you left off)
    this.lastTab = { [sectionOf(this.tab).id]: this.tab }; // the tab you were on in each section
    this.floorType = 'f'; this.pipette = false;
    this.placing = null;   // { type, x, z, face, uid, moving }
    this.selected = null;  // uid
    this.level = 0;        // which floor you're building on (0 = ground)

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
    noInk(this.grid.material); this.grid.material.transparent = true; this.grid.material.opacity = 0.3; this.grid.material.depthWrite = false;
    this.grid.position.y = 0.012; this.grid.visible = false; scene.add(this.grid);
    this.post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 12), noInk(new THREE.MeshBasicMaterial({ color: GOOD })));
    this.post.position.y = 0.5; this.post.visible = false; scene.add(this.post);
    // See-through preview of the run being drawn: one box per grid segment, coloured by what will happen to it
    this.wallMode = 'build';  // or 'paint' (refinish walls that are there) or 'erase'
    this.wallFin = 1;         // the finish new / repainted walls get (see WALL_FINISHES)
    this.wallEnd = null;      // tapped end corner, waiting for ✓
    const N = Math.max(W, H) + 1;
    this.preview = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
      noInk(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false })), N);
    this.preview.count = 0; this.preview.renderOrder = 3; this.preview.frustumCulled = false;
    this.preview.raycast = () => {}; scene.add(this.preview);

    $('buildDone').addEventListener('click', () => this.exit());
    $('buildReset').addEventListener('click', () => {
      if (confirm('Reset the whole house to the starting layout for everyone in this neighborhood?')) {
        this.cancelPlacing(); this.deselect(); this.commit({ op: 'reset' }); this.toast('House reset');
      }
    });
  }

  // ----- enter / exit -----
  enter(level = 0) {
    this.active = true;
    this.level = level;
    this.setLevel(level, true);
    this.grid.visible = true;
    this.world.showCeiling(this.controls.object, true);
    $('hud').classList.add('building'); $('buildHud').hidden = false;
    // the tabs (Live, Build, Map, Chat) stay along the bottom: the build panel sits on top of them
    $('buildBtn').classList.add('on'); $('liveBtn').classList.remove('on');
    document.documentElement.style.setProperty('--tabs-h', $('tabs').offsetHeight + 'px');
    // your money comes along into the build bar, next to the title (and goes back on exit)
    const m = $('money'); this.moneyHome = [m.parentNode, m.nextSibling]; $('buildTitle').after(m);
    const c = this.controls;
    c.enablePan = true; c.screenSpacePanning = false;
    this.applyControls();
    this.renderTabs(); this.renderItems(); this.renderCtx();
  }
  /** The camera works the same in every tab (walls are drawn with taps, so dragging is always the camera). */
  applyControls() {
    const c = this.controls;
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE }; // (middle drag moves it too, like the Sims)
  }
  exit() {
    this.cancelPlacing(); this.deselect(); this.endWall();
    this.grid.visible = false;
    this.world.showCeiling(this.controls.object, false);
    this.active = false;
    $('hud').classList.remove('building'); $('buildHud').hidden = true;
    $('buildBtn').classList.remove('on'); $('liveBtn').classList.add('on');
    if (this.moneyHome) { const [par, next] = this.moneyHome; par.insertBefore($('money'), next); this.moneyHome = null; }
    const c = this.controls;
    c.enablePan = false;
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    c.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  }

  /** Switch the floor you're building on (you can always start one more floor above the top one). */
  setLevel(l, quiet) {
    l = Math.max(0, Math.min(MAX_LEVELS - 1, l));
    if (this.tab === 'land' && l) this.tab = 'floors';
    this.world.ensureLevel(l); // an empty floor until you paint some (it isn't saved while it's empty)
    const dy = (l - this.level) * LEVEL_H; // the camera goes up and down with you
    this.controls.target.y += dy; this.controls.object.position.y += dy;
    this.level = l; this.world.lv = l;
    this.cancelPlacing(); this.deselect(); this.endWall(); this.landPick = null; this.foot.visible = false;
    const y = l * LEVEL_H;
    this.grid.position.y = y + 0.012; this.foot.position.y = y + 0.025;
    if (!quiet) { this.renderTabs(); this.renderItems(); this.renderCtx(); this.toast(l ? `🏗️ Floor ${l + 1}: paint some floor (🖌️ Floors), then put stairs up to it on the floor below` : '🏠 Ground floor', 3500); }
  }

  // ----- UI -----
  renderTabs() {
    const el = $('buildTabs'); el.replaceChildren();
    // floor picker: ▲ / ▼ and which floor you're on
    const fl = document.createElement('span'); fl.className = 'floor-pick';
    const mk = (t, d, on) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.textContent = t; b.disabled = !on; b.addEventListener('click', () => this.setLevel(this.level + d)); return b; };
    const lab = document.createElement('span'); lab.className = 'floor-label'; lab.textContent = this.level ? `Floor ${this.level + 1}` : 'Ground';
    fl.append(mk('▼', -1, this.level > 0), lab, mk('▲', 1, this.level < MAX_LEVELS - 1));
    $('buildFloor').replaceChildren(fl); // (its own pill, floating above the panel)
    // the section (House / Rooms / Fun / Garden): one button at the start of the row, which opens a little menu
    const sec = sectionOf(this.tab), menu = $('buildSections'); menu.replaceChildren();
    menu.hidden = !this.secOpen;
    for (const s of SECTIONS) {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'sec' + (s === sec ? ' sel' : '');
      b.textContent = `${s.icon} ${s.label}`;
      b.addEventListener('click', () => { this.secOpen = false; if (s !== sec) this.openTab(this.lastTab[s.id] || s.tabs[0]); else this.renderTabs(); });
      menu.appendChild(b);
    }
    const pick = document.createElement('button'); pick.type = 'button';
    pick.className = 'tab sec-pick' + (this.secOpen ? ' open' : '');
    pick.textContent = `${sec.icon} ${sec.label} ▾`;
    pick.addEventListener('click', () => { this.secOpen = !this.secOpen; this.renderTabs(); });
    el.appendChild(pick);
    for (const id of sec.tabs) {
      if (id === 'land' && this.level) continue; // land is bought from the ground
      const t = TAB_DEFS[id];
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'tab' + (this.tab === t.id ? ' sel' : '');
      b.textContent = `${t.icon} ${t.label}`;
      b.addEventListener('click', () => this.openTab(t.id));
      el.appendChild(b);
    }
    el.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  openTab(id) {
    this.secOpen = false; this.pipette = false; this.tab = id; this.lastTab[sectionOf(id).id] = id;
    try { localStorage.setItem('ll.buildTab', id); } catch { /* private mode */ }
    this.landPick = null; this.foot.visible = false; this.endWall(); this.cancelPlacing(); this.deselect(); this.applyControls(); this.renderTabs(); this.renderItems(); this.renderCtx();
    $('buildItems').scrollLeft = 0;
  }
  /** The Walls or the Fences tab: both draw runs along the grid lines (fences are low wall finishes). */
  get walling() { return this.tab === 'walls' || this.tab === 'fences'; }
  get fencing() { return this.tab === 'fences'; }
  /** What this tab calls the thing it builds. */
  get wallWord() { return this.fencing ? 'fence' : 'wall'; }
  renderItems() {
    const el = $('buildItems'); el.replaceChildren();
    const modes = $('buildModes'); modes.replaceChildren(); // (the walls tab's Build / Repaint / Knock down switch)
    if (this.tab === 'land') {
      const p = document.createElement('div'); p.className = 'hint';
      p.textContent = `Tap the wild grass next to your lot to buy a ${CHUNK}×${CHUNK} chunk (🪙${LAND_PRICE} per tile). More land = more room and a pricier house.`;
      el.appendChild(p); return;
    }
    if (this.tab === 'roof') {
      // free to change: the roof is just looks
      const cur = this.world.roof || { s: 'hip', c: 0 };
      for (const t of ROOF_STYLES) {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'item' + (cur.s === t.id ? ' sel' : '');
        const ic = document.createElement('span'); ic.className = 'big'; ic.textContent = t.icon;
        const lb = document.createElement('span'); lb.textContent = t.name;
        b.append(ic, lb);
        b.addEventListener('click', () => { this.commit({ op: 'roof', s: t.id, c: cur.c }); this.renderItems(); });
        el.appendChild(b);
      }
      ROOF_COLORS.forEach(([hex, name], c) => {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'item' + (cur.c === c ? ' sel' : '');
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = hex;
        const lb = document.createElement('span'); lb.textContent = name;
        b.append(sw, lb);
        b.addEventListener('click', () => { this.commit({ op: 'roof', s: cur.s, c }); this.renderItems(); });
        el.appendChild(b);
      });
      return;
    }
    if (this.walling) {
      if (isLow(this.wallFin) !== this.fencing) this.wallFin = this.fencing ? WALL_FINISHES.findIndex(f => f?.low) : 1; // (each tab its own finishes)
      for (const [mode, icon, name] of [['build', this.fencing ? '🪵' : '🧱', 'Build'], ['paint', '🖌️', this.fencing ? 'Swap' : 'Repaint'], ['erase', '⛏', this.fencing ? 'Take down' : 'Knock down']]) { // (floats above the panel, left; only the chosen one says its name)
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'mode' + (this.wallMode === mode ? ' sel' : '');
        b.textContent = this.wallMode === mode ? `${icon} ${name}` : icon; b.title = name; b.setAttribute('aria-label', name);
        b.addEventListener('click', () => { this.wallMode = mode; this.showRun(); this.renderItems(); this.renderCtx(); });
        modes.appendChild(b);
      }
      if (this.wallMode !== 'erase') WALL_FINISHES.forEach((f, i) => { // what it's finished in
        if (!f || f.wreck || !!f.low !== this.fencing) return;
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'item' + (this.wallFin === i ? ' sel' : '');
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = f.color;
        const lb = document.createElement('span'); lb.textContent = f.name;
        const pr = document.createElement('span'); pr.className = 'price'; pr.textContent = `🪙${this.wallMode === 'paint' ? f.price : WALL_COST + f.price}/m`;
        b.append(sw, lb, pr);
        b.addEventListener('click', () => { this.wallFin = i; this.showRun(); this.renderItems(); this.renderCtx(); });
        el.appendChild(b);
      });
      if (this.fencing && this.wallMode === 'build') this.catalogItems('fences', el); // (the garden gate)
      const p = document.createElement('div'); p.className = 'hint';
      p.textContent = this.wallMode === 'erase'
        ? `Tap where to start and where to stop, then ✓ to ${this.fencing ? 'take it down' : 'knock it down'} (free). Drag to look around.`
        : this.wallMode === 'paint' ? (this.fencing ? 'Tap where to start and where to stop, then ✓ to swap the fence for this one.' : 'Tap where to start and where to stop, then ✓ to refinish (damp walls in old houses need doing before you can sell).')
        : `Tap where the ${this.wallWord} starts and where it ends, then ✓ to build. Drag to look around.`;
      el.appendChild(p); return;
    }
    if (this.tab === 'floors') {
      const types = this.floorTypes();
      if (!types[this.floorType]) this.floorType = 'f';
      { // the pipette: tap a floor in the house to pick that one
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'item' + (this.pipette ? ' sel' : '');
        const ic = document.createElement('span'); ic.className = 'big';
        const img = document.createElement('img'); img.className = 'ico'; img.alt = ''; img.draggable = false; img.decoding = 'async';
        img.src = 'assets/icons/png/eyedropper.webp'; img.onerror = () => ic.replaceChildren('💧'); ic.append(img);
        const lb = document.createElement('span'); lb.textContent = 'Copy a floor';
        b.append(ic, lb);
        b.addEventListener('click', () => { this.pipette = !this.pipette; this.renderItems(); this.renderCtx(); });
        el.appendChild(b);
      }
      for (const [c, f] of Object.entries(types)) {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'item' + (this.floorType === c && !this.pipette ? ' sel' : '');
        const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = f.color;
        const lb = document.createElement('span'); lb.textContent = f.name;
        const pr = document.createElement('span'); pr.className = 'price'; pr.textContent = c === '.' ? '' : `🪙${f.price ?? FLOOR_COST}`;
        b.append(sw, lb, pr);
        b.addEventListener('click', () => { this.floorType = c; this.pipette = false; this.renderItems(); this.renderCtx(); });
        el.appendChild(b);
      }
      return;
    }
    this.catalogItems(this.tab, el);
  }
  /** The furniture of this category, as buttons to buy and place. */
  catalogItems(cat, el) {
    for (const [type, def] of Object.entries(CATALOG)) {
      if (def.cat !== cat && def.also !== cat) continue; // (the garage door: in Garage and in Doors & windows)
      const b = document.createElement('button'); b.type = 'button'; b.className = 'item';
      const ic = document.createElement('span'); ic.className = 'big';
      if (def.art) { // its own painted picture (assets/icons/png), not the emoji's
        const img = document.createElement('img'); img.className = 'ico'; img.alt = def.icon; img.draggable = false; img.decoding = 'async';
        img.src = `assets/icons/png/${def.art}.webp`; img.onerror = () => ic.replaceChildren(def.icon); ic.append(img);
      } else ic.textContent = def.icon;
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
      const op = CATALOG[this.placing.type].opening;
      const p = this.placing, it = p.moving && this.world.items.get(p.uid);
      hint((it ? `${it.def.icon} ${it.name} · ` : '') + (op ? `Tap the floor next to a ${CATALOG[p.type].gate ? 'fence' : 'wall'}${p.moving ? '' : ` · 🪙${CATALOG[p.type].price}`}`
        : p.moving ? 'Tap the floor to move it' : `Tap the floor to move it · 🪙${CATALOG[p.type].price}`));
      btn('⟳ Rotate', () => this.rotatePlacing());
      if (it && paintable(it.def)) btn('🎨 Colour', () => { this.cancelPlacing(); this.select(it.uid); this.painting = true; this.renderCtx(); });
      if (it && lockable(it.def)) btn(it.lk ? `${LOCKS[it.lk].icon} Lock` : '🔒 Lock', () => { this.cancelPlacing(); this.select(it.uid); this.locking = true; this.renderCtx(); });
      btn('✓ Place', () => this.confirmPlacing(), 'go');
      // picking furniture up starts a move, so selling lives here too
      if (it) btn(it.def.junk ? `🗑 Dumpster 🪙${it.def.haul}` : `🗑 Sell 🪙${Math.round(it.def.price * REFUND)}`, () => { this.cancelPlacing(); this.selected = it.uid; this.deleteSelected(); }, 'bad');
      btn('✕', () => this.cancelPlacing());
    } else if (this.selected && this.locking) { // which lock on this door: harder to get through, the more it costs
      const it = this.world.items.get(this.selected);
      if (!it) { this.locking = false; return this.renderCtx(); }
      hint(`🔒 ${it.name}: only you and your friends get through. Slows the cops down.`);
      LOCKS.forEach((L, i) => {
        const on = (it.lk | 0) === i;
        btn(L ? `${L.icon} ${L.name}${on ? '' : ` 🪙${L.price}`}` : '🔓 No lock', () => {
          if (on) return;
          if (L && !this.pay(L.price, L.name)) return;
          this.commit({ op: 'put', item: { uid: it.uid, type: it.type, x: it.x, z: it.z, face: it.face, l: it.l || 0, lk: i, ...(it.h ? { h: it.h } : {}), ...(it.dx ? { dx: 1 } : {}) } });
          this.select(it.uid); this.locking = true; this.renderCtx();
        }, on ? 'go' : '');
      });
      btn('✓ Done', () => { this.locking = false; this.renderCtx(); }, 'go');
    } else if (this.selected && this.painting) { // picking its colour: tap a colour and it changes straight away
      const it = this.world.items.get(this.selected);
      if (!it) { this.painting = false; return this.renderCtx(); }
      hint(`🎨 ${it.name}`);
      const row = document.createElement('div'); row.className = 'paints';
      const swatch = (hex, label, fn) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch' + ((it.k || '') === hex ? ' sel' : ''); b.title = label;
        if (hex) b.style.background = hex; else { b.classList.add('orig'); b.textContent = '↺'; }
        b.addEventListener('click', fn); row.appendChild(b);
      };
      swatch('', 'How it came', () => this.paintSelected(''));
      for (const hex of PAINTS) swatch(hex, hex, () => this.paintSelected(hex));
      const pick = document.createElement('label'); pick.className = 'swatch any' + (it.k && !PAINTS.includes(it.k) ? ' sel' : ''); pick.title = 'Any colour';
      if (it.k && !PAINTS.includes(it.k)) pick.style.background = it.k;
      const inp = document.createElement('input'); inp.type = 'color'; inp.value = it.k || '#888888';
      inp.addEventListener('change', () => this.paintSelected(inp.value));
      pick.appendChild(inp); row.appendChild(pick);
      el.appendChild(row);
      btn('✓ Done', () => { this.painting = false; this.renderCtx(); }, 'go');
    } else if (this.selected) {
      const it = this.world.items.get(this.selected);
      hint(it ? `${it.def.icon} ${it.name}` : '');
      btn('✥ Move', () => this.startMoving());
      if (it && paintable(it.def)) btn('🎨 Colour', () => { this.painting = true; this.renderCtx(); });
      btn('⟳ Rotate', () => this.rotateSelected());
      btn(it?.def.junk ? `🗑 Dumpster 🪙${it.def.haul}` : `🗑 Sell 🪙${it ? Math.round(it.def.price * REFUND) : 0}`, () => this.deleteSelected(), 'bad');
      btn('✕', () => this.deselect());
    } else if (this.tab === 'land' && this.landPick) {
      const c = this.landPick;
      hint(c.buyable ? `🪧 ${c.tiles.length} tiles of land` : "Pick land that touches your lot");
      if (c.buyable) btn(`✓ Buy for 🪙${c.price}`, () => this.buyLand(), 'go');
      btn('✕', () => { this.landPick = null; this.foot.visible = false; this.renderCtx(); });
    } else if (this.walling && this.wallEnd) {
      const r = this.currentRun();
      hint(r ? this.runLabel(r) : '');
      if (r) {
        const ok = this.wallMode === 'erase' ? r.have : this.wallMode === 'paint' ? r.paint : r.can;
        if (ok) btn(this.wallMode === 'erase' ? '✓ Knock down' : this.wallMode === 'paint' ? `✓ Repaint 🪙${this.finPrice() * r.paint}` : `✓ Build 🪙${this.wallPrice() * r.can}`, () => this.confirmWall(), this.wallMode === 'erase' ? 'bad' : 'go');
        btn('✕', () => this.endWall());
      }
    } else if (this.walling && this.wallStart) {
      hint(this.wallMode === 'erase' ? '⛏ Tap where to stop' : this.wallMode === 'paint' ? '🖌️ Tap where to stop' : `🧱 Tap where the ${this.wallWord} ends`);
      btn('✕', () => this.endWall());
    } else if (this.tab === 'floors' && this.pipette) {
      hint('Tap a floor to copy it');
      btn('✕', () => { this.pipette = false; this.renderItems(); this.renderCtx(); });
    } else if (this.walling || this.tab === 'floors' || this.tab === 'land') {
      hint(this.walling ? (this.wallMode === 'erase' ? '⛏ Tap where to start knocking down' : this.wallMode === 'paint' ? '🖌️ Tap where to start repainting' : `🧱 Tap where the ${this.wallWord} starts`) : '🖌️ Paint tool');
    } else if (this.tab === 'roof') {
      hint('🏠 Pick a roof shape and colour (free). Drag to look around.');
    } else {
      hint('Pick an item below, or tap furniture to move it. Drag to look around.');
    }
  }

  // ----- tapping -----
  /** PC: the mouse moved (no button held). What's being placed follows it. */
  hover(x, y) {
    if (!this.placing) return;
    const { tile, point } = this.pick(x, y); if (!tile) return;
    const key = `${tile[0]},${tile[1]},${point ? Math.round(point.x * 2) + ',' + Math.round(point.z * 2) : ''}`;
    if (key === this.hoverKey) return;
    this.hoverKey = key; this.moveGhostTo(tile, point);
  }
  /** PC: a right click puts back what you're holding, else lets go of what's picked, else stops drawing walls. */
  rightClick() {
    if (this.placing) this.cancelPlacing();
    else if (this.walling && this.wallStart) this.endWall();
    else if (this.selected) this.deselect();
  }
  onTap(x, y, mouse = false) {
    const { uid, tile, point } = this.pick(x, y);
    if (this.tab === 'land' && !this.placing) { if (tile) this.pickLand(tile); return; }
    if (this.walling && !this.placing) { if (point) this.wallTap(point); return; }
    if (this.tab === 'floors' && !this.placing) { if (tile) this.paint(tile); return; }
    if (this.tab === 'roof') return;
    if (this.placing) { if (tile) { this.moveGhostTo(tile, point); if (mouse) this.confirmPlacing(); } return; } // (mouse: it's already there, a click puts it down)
    if (uid) { this.select(uid); this.startMoving(); } else this.deselect(); // tapping furniture picks it up to move
  }

  // ----- placing new / moved items -----
  startPlacing(type) {
    this.deselect(); this.cancelPlacing();
    const [tx, tz] = this.centerTile();
    this.placing = { type, face: 'S', uid: newUid(), moving: false, x: 0, z: 0, h: 0 };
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
    this.placing = { type: it.type, face: it.face, uid: it.uid, moving: true, x: it.x, z: it.z, h: it.h | 0 };
    it.group.visible = false; it.group.userData.moving = true; this.world.rebatch();
    this.ghost = buildModel(it.type);
    this.ghost.traverse(o => { if (o.isMesh) { o.material = this.ghostMat; o.castShadow = false; } });
    this.scene.add(this.ghost);
    this.updateGhost();
    this.renderCtx();
  }
  moveGhostTo([tx, tz], point = null) {
    const p = this.placing;
    if (CATALOG[p.type].opening) {
      // doors and windows snap into whichever wall around the tapped tile has room
      p.tap = [tx, tz];
      this.snapToWall(FACES.indexOf(p.face));
      return;
    }
    const { w, d } = footprint(p.type, p.face);
    p.x = tx - Math.floor((w - 1) / 2);
    p.z = tz - Math.floor((d - 1) / 2);
    p.h = 0;
    if (point) this.snapHalf(p, point.x + W / 2, point.z + H / 2);
    this.updateGhost();
  }
  /** Centre it on (cx, cz) (in tiles), to the nearest half tile where it may go half over (see halfMask). */
  snapHalf(p, cx, cz) {
    const { w, d } = footprint(p.type, p.face), mask = halfMask(p.type, p.face);
    let h = 0;
    for (const [axis, size, bit] of [['x', w, 1], ['z', d, 2]]) {
      if (!(mask & bit)) continue;
      const lo = Math.round(((axis === 'x' ? cx : cz) - size / 2) * 2) / 2, whole = Math.floor(lo);
      p[axis] = whole; if (lo - whole > 0.25) h |= bit;
    }
    p.h = h;
  }
  /** Put a door or window in the first wall around the tapped tile that has room, starting with facing number `from`. */
  snapToWall(from) {
    const p = this.placing, [tx, tz] = p.tap || [p.x, p.z];
    let to = null;
    for (let i = 0; i < 4 && !to; i++) {
      const face = FACES[(from + i) % 4], { w, d } = footprint(p.type, face);
      for (let k = 0; k < Math.max(w, d) && !to; k++) { // a double door can have either half on the tapped tile
        const x = tx - (w > 1 ? k : 0), z = tz - (d > 1 ? k : 0);
        if (this.world.canPlace(p.type, x, z, face, p.moving ? p.uid : null)) to = { x, z, face };
      }
    }
    Object.assign(p, to || { x: tx, z: tz, face: FACES[from % 4] });
    this.updateGhost();
  }
  rotatePlacing() {
    const p = this.placing; if (!p) return;
    const next = FACES.indexOf(p.face) + 1;
    if (CATALOG[p.type].opening) { this.snapToWall(next); return; } // the next wall around this tile that fits
    const { w, d } = footprint(p.type, p.face), cx = p.x + w / 2 + ((p.h | 0) & 1) / 2, cz = p.z + d / 2 + (((p.h | 0) >> 1) & 1) / 2;
    p.face = FACES[next % 4];
    this.snapHalf(p, cx, cz); // (turning on the spot: still centred where it was)
    this.updateGhost();
  }
  updateGhost() {
    const p = this.placing; if (!p || !this.ghost) return;
    const { w, d } = footprint(p.type, p.face), h = (p.h | 0) & halfMask(p.type, p.face);
    const c = tileToWorld(p.x + w / 2 + (h & 1) / 2, p.z + d / 2 + ((h >> 1) & 1) / 2);
    this.ghost.position.copy(c); this.ghost.position.y = this.level * LEVEL_H + 0.01;
    this.ghost.rotation.y = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 }[p.face];
    const ok = this.world.canPlace(p.type, p.x, p.z, p.face, p.moving ? p.uid : null, h);
    this.ghostMat.color.set(ok ? GOOD : BAD);
    this.showFoot(p.x, p.z, w, d, ok ? GOOD : BAD, h);
    p.ok = ok;
  }
  confirmPlacing() {
    const p = this.placing; if (!p) return;
    if (!p.ok) { this.toast(CATALOG[p.type].gate ? 'Gates go in a fence — tap the ground right next to one' : CATALOG[p.type].opening ? 'Doors and windows go in a wall — tap the floor right next to one' : "There's something in the way"); return; }
    const item = { uid: p.uid, type: p.type, x: p.x, z: p.z, face: p.face, l: this.level, ...(p.h ? { h: p.h } : {}) };
    if (!p.moving && !this.pay(CATALOG[p.type].price, CATALOG[p.type].name)) return;
    const def = CATALOG[p.type]; // (one at a time: buy it again from the catalogue for another)
    this.clearGhost();
    this.commit({ op: 'put', item });
    if (!p.moving) this.toast(`${def.icon} ${def.name} · −🪙${def.price}`, 2500);
    this.renderCtx();
  }
  cancelPlacing() {
    const p = this.placing; if (!p) return;
    if (p.moving) { const it = this.world.items.get(p.uid); if (it) { it.group.visible = true; it.group.userData.moving = false; this.world.rebatch(); } }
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
    if (uid !== this.selected) this.painting = this.locking = false;
    this.selected = uid;
    this.showFoot(it.x, it.z, it.w, it.d, SEL, it.h);
    this.renderCtx();
  }
  /** Give the selected piece a colour ('' = back to how it came). Free: it's only paint. */
  paintSelected(k) {
    const it = this.world.items.get(this.selected); if (!it || (it.k || '') === k) return;
    this.commit({ op: 'put', item: { uid: it.uid, type: it.type, x: it.x, z: it.z, face: it.face, l: it.l || 0, k, ...(it.h ? { h: it.h } : {}), ...(it.dx ? { dx: 1 } : {}) } });
    this.select(it.uid);
  }
  deselect() {
    this.painting = this.locking = false;
    if (!this.selected) return;
    this.selected = null; this.foot.visible = false; this.renderCtx();
  }
  rotateSelected() {
    const it = this.world.items.get(this.selected); if (!it) return;
    const face = FACES[(FACES.indexOf(it.face) + 1) % 4];
    // keep it centred where it was (to the half tile)
    const q = { type: it.type, face, x: it.x, z: it.z, h: 0 };
    this.snapHalf(q, it.x + it.w / 2 + ((it.h | 0) & 1) / 2, it.z + it.d / 2 + (((it.h | 0) >> 1) & 1) / 2);
    if (!halfMask(it.type, face)) { const { w, d } = footprint(it.type, face); q.x = Math.round(it.x + it.w / 2 - w / 2); q.z = Math.round(it.z + it.d / 2 - d / 2); }
    const { x, z, h } = q;
    if (!this.world.canPlace(it.type, x, z, face, it.uid, h)) { this.toast('No room to rotate here'); return; }
    this.commit({ op: 'put', item: { uid: it.uid, type: it.type, x, z, face, l: it.l || 0, ...(h ? { h } : {}), ...(it.k ? { k: it.k } : {}), ...(it.lk ? { lk: it.lk } : {}), ...(it.dx ? { dx: 1 } : {}) } }); // (moved: still painted, locked, deluxe)
    this.select(it.uid);
  }
  deleteSelected() {
    const uid = this.selected; if (!uid) return;
    const it = this.world.items.get(uid);
    if (it?.def.junk && !this.pay(it.def.haul, 'The dumpster')) return;
    this.deselect();
    if (it && !it.def.junk) this.pay(-Math.round(it.def.price * REFUND));
    this.commit({ op: 'del', uid, l: it?.l || 0 });
  }
  /** Called after any layout change (including from other players). */
  refresh() {
    if (this.level) this.world.ensureLevel(this.level); // someone else's change can drop an empty floor
    if (this.active) this.renderTabs();
    if (this.selected && !this.world.items.has(this.selected)) this.deselect();
    else if (this.selected) this.select(this.selected);
    if (this.placing) this.updateGhost();
    if (this.walling) this.showRun();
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
    this.toast('🪧 Land bought! Build something ugly on it.');
    this.renderCtx();
  }

  // ----- walls & floors -----
  // Walls go on grid lines: tap a start corner, tap an end corner, check the preview and press ✓ (dragging is
  // the camera). Runs are always straight.
  corner(p) {
    return [Math.min(W, Math.max(0, Math.round(p.x + W / 2))), Math.min(H, Math.max(0, Math.round(p.z + H / 2)))];
  }
  /** The straight run from corner s towards corner g, and what would happen to each segment of it. */
  run(s, g) {
    const horiz = Math.abs(g[0] - s[0]) >= Math.abs(g[1] - s[1]);
    const end = horiz ? [g[0], s[1]] : [s[0], g[1]];
    const o = horiz ? 'h' : 'v';
    const from = horiz ? Math.min(s[0], end[0]) : Math.min(s[1], end[1]);
    const n = Math.abs(horiz ? end[0] - s[0] : end[1] - s[1]);
    const segs = []; let have = 0, can = 0, paint = 0;
    for (let i = 0; i < n; i++) {
      const x = horiz ? from + i : s[0], z = horiz ? s[1] : from + i;
      const other = this.world.hasWall(o, x, z) && isLow(this.world.wallFinish(o, x, z)) !== this.fencing; // (a wall in the Fences tab, or the other way round: left alone)
      let st = other ? 'bad' : this.world.hasWall(o, x, z) ? (this.wallMode === 'erase' && this.world.openingAt(o, x, z) ? 'door' : 'have')
        : this.world.canSetWall(o, x, z) ? 'can' : 'bad';
      if (st === 'have') have++; else if (st === 'can') can++;
      if (this.wallMode === 'paint' && !other) {
        st = st === 'have' || st === 'door' ? (this.world.wallFinish(o, x, z) === this.wallFin ? 'have' : this.world.wallSides(o, x, z).some(t => this.world.owns(...t)) ? 'can' : 'bad') : null;
        if (st === 'can') paint++;
      }
      segs.push({ x, z, st });
    }
    return { o, horiz, end, n, have, can, paint, segs, op: { op: 'walls', o, x: horiz ? from : s[0], z: horiz ? s[1] : from, n, kind: this.fencing ? 'low' : 'wall' } };
  }
  finPrice() { return WALL_FINISHES[this.wallFin]?.price || 0; }
  wallPrice() { return WALL_COST + this.finPrice(); }
  currentRun() {
    if (this.wallStart && this.wallEnd) return this.run(this.wallStart, this.wallEnd);
    return null;
  }
  runLabel(r) {
    if (!r.n) return '';
    if (this.wallMode === 'erase') return r.have ? `⛏ ${r.have} m of ${this.wallWord}` : `No ${this.wallWord} here`;
    if (this.wallMode === 'paint') return r.paint ? `🖌️ ${r.paint} m of ${WALL_FINISHES[this.wallFin].name.toLowerCase()} · 🪙${this.finPrice() * r.paint}` : 'Nothing to repaint here';
    const blocked = r.n - r.have - r.can;
    return r.can ? `🧱 ${r.can} m · 🪙${this.wallPrice() * r.can}${blocked ? ` · ${blocked} m blocked` : ''}` : (r.have === r.n ? `Already a ${this.wallWord}` : "Can't build here — buy the land, and keep clear of furniture");
  }
  /** Draw the see-through preview of the current run (and the start post). */
  showRun() {
    const r = this.currentRun(), m = this.preview;
    m.count = 0;
    if (r) {
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      const erase = this.wallMode === 'erase';
      for (const sg of r.segs) {
        const c = r.horiz ? tileToWorld(sg.x + 0.5, sg.z) : tileToWorld(sg.x, sg.z + 0.5);
        const color = erase ? (sg.st === 'have' ? BAD : null) : sg.st === 'can' && this.wallMode === 'paint' ? WALL_FINISHES[this.wallFin].color : { can: GOOD, have: '#d9c7a4', door: '#d9c7a4', bad: BAD }[sg.st];
        if (!color) continue;
        const h = sg.st === 'have' ? 0.86 : 0.8;
        m.setMatrixAt(m.count, mtx.compose(v.set(c.x, this.level * LEVEL_H + h / 2, c.z), q, sc.set(r.horiz ? 1.02 : 0.2, h, r.horiz ? 0.2 : 1.02)));
        m.setColorAt(m.count, col.set(color));
        m.count++;
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    const s = this.wallStart;
    if (s) {
      const c = tileToWorld(s[0], s[1]);
      this.post.position.set(c.x, this.level * LEVEL_H + 0.5, c.z); this.post.visible = true;
      this.post.material.color.set(this.wallMode === 'erase' ? BAD : GOOD);
    } else this.post.visible = false;
  }
  /** Build (or knock down) the run. Returns true if it went through. */
  applyRun(r) {
    if (!r?.n) return false;
    if (this.wallMode === 'erase') {
      if (!r.have) { this.toast('No wall there to knock down'); return false; }
      this.commit({ ...r.op, on: 0, l: this.level });
      return true;
    }
    if (this.wallMode === 'paint') {
      if (!r.paint) { this.toast('Nothing to repaint there'); return false; }
      if (!this.pay(this.finPrice() * r.paint, 'Paint')) return false;
      this.commit({ ...r.op, on: this.wallFin, paint: 1, l: this.level });
      return true;
    }
    if (!r.can) {
      this.toast(r.have === r.n ? "There's already a wall there" : "Can't build there — buy the land first, and walls can't go through furniture");
      return false;
    }
    if (!this.pay(this.wallPrice() * r.can, 'A wall')) return false;
    this.commit({ ...r.op, on: this.wallFin, l: this.level });
    return true;
  }
  wallTap(p) {
    const g = this.corner(p);
    const s = this.wallStart;
    if (!s) { this.wallStart = g; this.wallEnd = null; this.showRun(); this.renderCtx(); return; }
    if (s[0] === g[0] && s[1] === g[1]) { this.endWall(); return; }
    this.wallEnd = this.run(s, g).end; // a new tap moves the end; ✓ builds it
    this.showRun(); this.renderCtx();
  }
  confirmWall() {
    const r = this.currentRun();
    if (!this.applyRun(r)) return;
    this.wallStart = r.end; this.wallEnd = null; // carry on from the end, like drawing a room
    this.showRun(); this.renderCtx();
  }
  endWall() {
    this.wallStart = null; this.wallEnd = null;
    this.post.visible = false; this.preview.count = 0; this.renderCtx();
  }
  /** The floors you can lay on this floor of the house (upstairs: no grass, but you can take the floor away). */
  floorTypes() {
    return this.level ? { ...Object.fromEntries(Object.entries(FLOOR_TYPES).filter(([c]) => c !== 'g')), '.': { name: 'No floor', color: 'repeating-linear-gradient(45deg,#ddd 0 4px,#999 4px 8px)' } } : FLOOR_TYPES;
  }
  paint([x, z]) {
    const l = this.level;
    if (this.pipette) { // copy this floor, then go back to laying it
      const c = l < this.world.levels.length ? this.world.levels[l].tiles[z]?.[x] : '.', t = this.floorTypes()[c];
      if (!t) { this.toast("There's no floor to copy there", 2000); return; }
      this.floorType = c; this.pipette = false; this.renderItems(); this.renderCtx();
      this.toast(`Copied ${t.name}: tap to lay it`, 2000); return;
    }
    if (!this.world.owns(x, z)) { this.toast("You don't own this land — buy it in 🪧 Land"); return; }
    const c = l < this.world.levels.length ? this.world.levels[l].tiles[z]?.[x] : '.';
    if (c === undefined || c === this.floorType) return;
    if (this.floorType === '.') { this.commit({ op: 'tile', x, z, c: '.', l }); return; } // pulling up floor is free
    if (this.pay(FLOOR_TYPES[this.floorType]?.price ?? FLOOR_COST, 'Flooring')) this.commit({ op: 'tile', x, z, c: this.floorType, l });
  }

  showFoot(x, z, w, d, color, h = 0) {
    const c = tileToWorld(x + w / 2 + ((h | 0) & 1) / 2, z + d / 2 + (((h | 0) >> 1) & 1) / 2);
    this.foot.position.set(c.x, this.level * LEVEL_H + 0.025, c.z);
    this.foot.scale.set(w, d, 1);
    this.footMat.color.set(color);
    this.foot.visible = true;
  }
}
