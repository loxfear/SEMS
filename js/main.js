import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { buildWorld, OBJ_BY_ID, ACTION_ICONS, FACE_YAW, W, H, isFree, nearestFree,
  tileCenter, tileToWorld, worldToTile, objectCenter } from './world.js';
import { findPath } from './path.js';
import { Avatar, PALETTE, HAIR_STYLES, DEFAULT_LOOK, sanitizeLook } from './avatar.js';
import { Net } from './net.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// Needs & social definitions
// ---------------------------------------------------------------------------
const NEEDS = [
  { key: 'hunger', icon: '🍔', label: 'Hunger', decay: 0.14, low: "You're starving! Visit the fridge or stove." },
  { key: 'energy', icon: '⚡', label: 'Energy', decay: 0.09, low: "You're exhausted. Time for bed!" },
  { key: 'bladder', icon: '🚽', label: 'Bladder', decay: 0.17, low: 'You really need the bathroom!' },
  { key: 'hygiene', icon: '🧼', label: 'Hygiene', decay: 0.08, low: 'You could use a shower…' },
  { key: 'fun', icon: '🎉', label: 'Fun', decay: 0.12, low: "You're bored. Watch TV, dance or play games!" },
  { key: 'social', icon: '💬', label: 'Social', decay: 0.1, low: "You're lonely. Chat with someone!" },
];
const SOCIAL = {
  chat:  { id: 's_chat', label: 'Chat', icon: '💬', anim: 'chat', dur: 6, gain: { social: 5 }, recv: { social: 20 }, verb: 'is chatting with' },
  wave:  { id: 's_wave', label: 'Wave', icon: '👋', anim: 'wave', dur: 2.5, gain: { social: 3 }, recv: { social: 6 }, verb: 'waved at' },
  hug:   { id: 's_hug', label: 'Hug', icon: '🤗', anim: 'hug', dur: 3, gain: { social: 7 }, recv: { social: 18 }, verb: 'hugged' },
  dance: { id: 's_dance', label: 'Dance together', icon: '💃', anim: 'dance', dur: 8, gain: { fun: 4, social: 3 }, recv: { fun: 12, social: 15 }, verb: 'is dancing with' },
};
const SELF_ACTIONS = [
  { id: 'solo_dance', label: 'Dance', icon: '💃', anim: 'dance', dur: 8, gain: { fun: 3, energy: -0.5 } },
  { id: 'solo_wave', label: 'Wave', icon: '👋', anim: 'wave', dur: 2.5, gain: {} },
];
for (const s of Object.values(SOCIAL)) ACTION_ICONS[s.id] = s.icon;
for (const s of SELF_ACTIONS) ACTION_ICONS[s.id] = s.icon;

// ---------------------------------------------------------------------------
// Renderer, scene, camera
// ---------------------------------------------------------------------------
const container = $('game');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.setSize(innerWidth, innerHeight);
labels.domElement.className = 'labels';
container.appendChild(labels.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fd3ee');
scene.fog = new THREE.Fog('#9fd3ee', 30, 60);

scene.add(new THREE.HemisphereLight('#dff1ff', '#8a6a4a', 1.4));
const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
sun.position.set(8, 16, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
camera.position.set(6, 11, 12);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = 2.5;
controls.maxDistance = 24;
controls.minPolarAngle = 0.3;
controls.maxPolarAngle = 1.2;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

const world = buildWorld(scene);

// Tap marker
const marker = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 24),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
marker.rotation.x = -Math.PI / 2; marker.position.y = 0.02; scene.add(marker);

// ---------------------------------------------------------------------------
// Player state
// ---------------------------------------------------------------------------
const PROFILE_KEY = 'littlelives.profile.v1';
const saved = (() => { try { return JSON.parse(localStorage.getItem(PROFILE_KEY)); } catch { return null; } })();
const myId = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36));
const me = {
  id: myId,
  name: (saved?.name || '').slice(0, 16),
  look: sanitizeLook(saved?.look || DEFAULT_LOOK),
  needs: Object.fromEntries(NEEDS.map(n => [n.key, clampNeed(saved?.needs?.[n.key] ?? 80)])),
  action: null,     // { def, loc, t, standPos }
  warned: {},
};
function clampNeed(v) { return Math.max(0, Math.min(100, Number(v) || 0)); }
function saveProfile() {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ name: me.name, look: me.look, needs: me.needs })); } catch { /* private mode */ }
}

const spawnTiles = [[6, 17], [7, 17], [6, 18], [7, 18], [8, 17], [5, 18]];
const sp = spawnTiles[Math.floor(Math.random() * spawnTiles.length)];
me.avatar = new Avatar(myId, me.name || 'You', me.look, true);
me.avatar.root.position.copy(tileCenter(sp[0], sp[1]));
me.avatar.targetYaw = me.avatar.root.rotation.y = Math.PI; // face the house
scene.add(me.avatar.root);

const remotes = new Map(); // id -> { avatar, lastState }
const net = new Net();
let room = 'main';

// ---------------------------------------------------------------------------
// Movement & actions
// ---------------------------------------------------------------------------
const r2 = (v) => Math.round(v * 100) / 100;
function myTile() { return worldToTile(me.avatar.root.position); }

function walkTo(tx, tz, onArrive) {
  stopAction(false);
  let [sx, sz] = myTile();
  if (!isFree(sx, sz)) { const n = nearestFree(sx, sz, sx, sz); if (n) [sx, sz] = n; }
  const tiles = findPath(isFree, W, H, sx, sz, tx, tz);
  if (!tiles) { toast("Can't get there"); return false; }
  const pts = (tiles.length ? tiles : [[sx, sz]]).map(([x, z]) => tileCenter(x, z));
  const from = me.avatar.root.position;
  me.avatar.setPath(pts, onArrive);
  net.send('move', { from: [r2(from.x), r2(from.z)], path: pts.map(v => [r2(v.x), r2(v.z)]) });
  return true;
}

function sendPose() {
  const a = me.avatar, p = a.root.position;
  net.send('pose', { pos: [r2(p.x), r2(p.y), r2(p.z)], yaw: r2(a.targetYaw), anim: a.anim, act: a.act });
}

function startAction(def, loc, faceTarget) {
  const a = me.avatar;
  const standPos = a.root.position.clone();
  me.action = { def, loc, t: 0, standPos };
  if (def.seat && loc?.seat) {
    const s = loc.seat;
    a.setPose(tileToWorld(s.p[0], s.p[1], s.y || 0), FACE_YAW[s.face], def.anim, def.id, def.icon);
  } else {
    let yaw = a.targetYaw;
    if (faceTarget) { const p = a.root.position; yaw = Math.atan2(faceTarget.x - p.x, faceTarget.z - p.z); }
    a.setPose(standPos, yaw, def.anim, def.id, def.icon);
  }
  sendPose();
  showActionChip(def);
  if (def.outfit) openCreator('edit');
}

function stopAction(send = true) {
  if (!me.action) return;
  const a = me.avatar;
  const { standPos } = me.action;
  me.action = null;
  a.setPose(standPos, a.targetYaw, 'idle');
  hideActionChip();
  if (send) sendPose();
}

function updateAction(dt) {
  const act = me.action;
  if (!act) return;
  act.t += dt;
  const d = act.def;
  for (const [k, v] of Object.entries(d.gain || {})) me.needs[k] = clampNeed(me.needs[k] + v * dt);
  if (d.outfit) return; // ends when the creator closes
  const full = d.untilFull && me.needs[d.untilFull] >= 100;
  if ((d.dur && act.t >= d.dur) || full) stopAction();
}

function doObjectAction(obj, def) {
  closeMenu();
  const loc = def.via ? OBJ_BY_ID[def.via] : obj;
  const center = objectCenter(obj);
  walkTo(loc.use[0], loc.use[1], () => startAction(def, loc, center));
}

function doSocial(remote, kind) {
  closeMenu();
  const def = SOCIAL[kind];
  const tp = remote.avatar.root.position;
  const [tx, tz] = worldToTile(tp);
  const [mx, mz] = myTile();
  const spot = (Math.abs(tx - mx) <= 1 && Math.abs(tz - mz) <= 1 && isFree(mx, mz) && !(tx === mx && tz === mz))
    ? [mx, mz] : nearestFree(tx, tz, mx, mz);
  if (!spot) { toast("Can't reach them"); return; }
  walkTo(spot[0], spot[1], () => {
    startAction(def, null, remote.avatar.root.position);
    net.send('social', { to: remote.id, kind });
    remote.avatar.showBubble(def.icon, 2500);
  });
}

function doSelf(def) { closeMenu(); stopAction(false); startAction(def, null, null); }

// ---------------------------------------------------------------------------
// Input: tap = interact, drag = rotate, pinch/wheel = zoom
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let down = null;
let creatorOpen = false;

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) { if (down) down.multi = true; return; }
  down = { x: e.clientX, y: e.clientY, t: performance.now(), multi: false };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!e.isPrimary || !down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);  if (!down.multi && moved < 10 && performance.now() - down.t < 500) handleTap(e.clientX, e.clientY);
  down = null;
});

function handleTap(x, y) {
  if (!$('menu').hidden) { closeMenu(); return; }
  if (creatorOpen) return;
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const targets = [...world.interactive, me.avatar.root, ...[...remotes.values()].map(r => r.avatar.root)];
  const hits = raycaster.intersectObjects(targets, true);
  for (const h of hits) {
    let o = h.object;
    while (o && o.userData.objId === undefined && o.userData.avatarId === undefined) o = o.parent;
    if (!o) continue;
    if (o.userData.avatarId === myId) return openSelfMenu(x, y);
    if (o.userData.avatarId) { const r = remotes.get(o.userData.avatarId); if (r) return openSocialMenu(r, x, y); }
    if (o.userData.objId) return openObjectMenu(OBJ_BY_ID[o.userData.objId], x, y);
  }
  const p = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(groundPlane, p)) return;
  let [tx, tz] = worldToTile(p);
  if (!isFree(tx, tz)) { const [mx, mz] = myTile(); const n = nearestFree(tx, tz, mx, mz); if (!n) return; [tx, tz] = n; }
  if (walkTo(tx, tz)) {
    marker.position.copy(tileCenter(tx, tz)); marker.position.y = 0.02;
    marker.material.opacity = 0.9; marker.scale.setScalar(1);
  }
}

// ---------------------------------------------------------------------------
// UI: menus, needs, chat, toasts
// ---------------------------------------------------------------------------
function openMenu(title, items, x, y) {
  const m = $('menu');
  m.replaceChildren();
  const h = document.createElement('div'); h.className = 'menu-title'; h.textContent = title; m.appendChild(h);
  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = it.icon;
    b.append(ic, document.createTextNode(it.label));
    b.addEventListener('click', (ev) => { ev.stopPropagation(); it.run(); });
    m.appendChild(b);
  }
  m.hidden = false;
  const r = m.getBoundingClientRect();
  const left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2));
  let top = y - r.height - 18;
  if (top < 60) top = Math.min(innerHeight - r.height - 8, y + 18);
  m.style.left = left + 'px'; m.style.top = top + 'px';
}
function closeMenu() { $('menu').hidden = true; }

function openObjectMenu(obj, x, y) {
  openMenu(obj.name, obj.actions.map(a => ({ icon: a.icon, label: a.label, run: () => doObjectAction(obj, a) })), x, y);
}
function openSocialMenu(r, x, y) {
  openMenu(r.avatar.name, Object.entries(SOCIAL).map(([k, s]) => ({ icon: s.icon, label: s.label, run: () => doSocial(r, k) })), x, y);
}
function openSelfMenu(x, y) {
  const items = SELF_ACTIONS.map(a => ({ icon: a.icon, label: a.label, run: () => doSelf(a) }));
  if (me.action) items.unshift({ icon: '✋', label: 'Stop ' + me.action.def.label.toLowerCase(), run: () => { closeMenu(); stopAction(); } });
  openMenu(me.name || 'You', items, x, y);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

// Needs panel
const needsEl = $('needs');
const needBars = {};
for (const n of NEEDS) {
  const row = document.createElement('div'); row.className = 'need'; row.title = n.label;
  const ic = document.createElement('span'); ic.className = 'need-ic'; ic.textContent = n.icon;
  const bar = document.createElement('div'); bar.className = 'bar';
  const fill = document.createElement('div'); fill.className = 'fill'; bar.appendChild(fill);
  const lbl = document.createElement('span'); lbl.className = 'need-label'; lbl.textContent = n.label;
  row.append(ic, lbl, bar); needsEl.appendChild(row);
  needBars[n.key] = fill;
}
function renderNeeds() {
  let sum = 0;
  for (const n of NEEDS) {
    const v = me.needs[n.key]; sum += v;
    const f = needBars[n.key];
    f.style.width = v + '%';
    f.style.background = v > 60 ? '#5cc46a' : v > 30 ? '#f3b33d' : '#e5533d';
    if (v < 15 && !me.warned[n.key]) { me.warned[n.key] = true; toast(n.icon + ' ' + n.low, 4000); }
    if (v > 30) me.warned[n.key] = false;
  }
  const avg = sum / NEEDS.length;
  $('mood').textContent = avg > 75 ? '😄' : avg > 55 ? '🙂' : avg > 35 ? '😐' : avg > 18 ? '😟' : '😫';
}
$('mood').addEventListener('click', () => document.body.classList.toggle('needs-collapsed'));

// Action chip
function showActionChip(def) {
  if (def.outfit) return;
  $('actionLabel').textContent = `${def.icon} ${def.label}`;
  $('actionChip').hidden = false;
}
function hideActionChip() { $('actionChip').hidden = true; }
$('actionCancel').addEventListener('click', () => stopAction());

// Toasts
let toastTimer;
function toast(msg, ms = 2200) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// Chat
function addChatLine(name, text, mine = false) {
  const log = $('chatLog');
  const line = document.createElement('div'); line.className = 'line' + (mine ? ' mine' : '');
  const b = document.createElement('b'); b.textContent = name + ': ';
  line.append(b, document.createTextNode(text));
  log.appendChild(line);
  while (log.children.length > 5) log.firstChild.remove();
  setTimeout(() => line.classList.add('fade'), 9000);
}
$('chatBar').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('chatInput');
  const text = input.value.trim().slice(0, 120);
  if (!text) return;
  input.value = '';
  me.avatar.showBubble(text, 6000, true);
  addChatLine(me.name, text, true);
  me.needs.social = clampNeed(me.needs.social + (remotes.size ? 4 : 1));
  net.send('chat', { text });
  input.blur();
});

// Status / invite
function setStatus(s) {
  const el = $('status');
  const count = remotes.size + 1;
  const txt = { solo: '● Solo', connecting: '● Connecting…', online: `● ${count} here`, offline: '● Offline (solo)' }[s];
  el.textContent = txt; el.dataset.state = s;
}
let netState = 'solo';
$('shareBtn').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?lot=${encodeURIComponent(room)}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Little Lives', text: 'Come hang out at my place!', url });
    else { await navigator.clipboard.writeText(url); toast('Invite link copied!'); }
  } catch { /* cancelled */ }
});

// ---------------------------------------------------------------------------
// Character creator
// ---------------------------------------------------------------------------
let creatorMode = 'join';
function buildSwatches(containerId, key, colors) {
  const el = $(containerId); el.replaceChildren();
  colors.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch';
    b.style.background = c; b.setAttribute('aria-label', `${key} ${i + 1}`);
    b.addEventListener('click', () => { me.look[key] = i; applyLook(); });
    el.appendChild(b);
  });
}
function buildStyles() {
  const el = $('styleRow'); el.replaceChildren();
  HAIR_STYLES.forEach((s, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = s;
    b.addEventListener('click', () => { me.look.style = i; applyLook(); });
    el.appendChild(b);
  });
}
function applyLook() {
  me.avatar.setLook(me.look);
  for (const [id, key] of [['skinRow', 'skin'], ['hairRow', 'hair'], ['shirtRow', 'shirt'], ['pantsRow', 'pants'], ['styleRow', 'style']]) {
    [...$(id).children].forEach((b, i) => b.classList.toggle('sel', me.look[key] === i));
  }
}
buildSwatches('skinRow', 'skin', PALETTE.skin);
buildSwatches('hairRow', 'hair', PALETTE.hair);
buildSwatches('shirtRow', 'shirt', PALETTE.shirt);
buildSwatches('pantsRow', 'pants', PALETTE.pants);
buildStyles();
$('randomBtn').addEventListener('click', () => {
  const r = (n) => Math.floor(Math.random() * n);
  me.look = { skin: r(PALETTE.skin.length), hair: r(PALETTE.hair.length), shirt: r(PALETTE.shirt.length), pants: r(PALETTE.pants.length), style: r(HAIR_STYLES.length) };
  applyLook();
});
$('nameInput').addEventListener('input', (e) => { me.avatar.setName(e.target.value.trim().slice(0, 16) || 'You'); });

function openCreator(mode) {
  creatorMode = mode;
  creatorOpen = true;
  closeMenu();
  $('creator').hidden = false;
  $('hud').hidden = true;
  $('roomField').hidden = mode !== 'join';
  $('creatorTitle').textContent = mode === 'join' ? 'Create your character' : 'Change outfit';
  $('goBtn').textContent = mode === 'join' ? (me.name ? `Move in as ${me.name}` : 'Move in') : 'Done';
  $('nameInput').value = me.name;
  applyLook();
  zoomTo(3.6);
}
function closeCreator() {
  creatorOpen = false;
  $('creator').hidden = true;
  $('hud').hidden = false;
  camera.clearViewOffset();
  zoomTo(innerWidth < innerHeight ? 17 : 11); // phones in portrait need to be further out
}
$('creatorForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('nameInput').value.trim().slice(0, 16);
  if (!name) { $('nameInput').focus(); toast('Pick a name first'); return; }
  me.name = name; me.avatar.setName(name);
  saveProfile();
  const wasJoin = creatorMode === 'join';
  closeCreator();
  if (wasJoin) {
    me.avatar.targetYaw = Math.PI; // turn toward the house
    room = ($('roomInput').value || 'main').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'main';
    history.replaceState(null, '', `?lot=${encodeURIComponent(room)}`);
    startNetwork();
    toast(`Welcome to the neighborhood, ${name}!`, 3000);
  } else {
    net.retrack();
    if (me.action?.def.outfit) stopAction();
  }
});

// ---------------------------------------------------------------------------
// Networking
// ---------------------------------------------------------------------------
function myState() {
  const a = me.avatar, p = a.root.position;
  return {
    pos: [r2(p.x), r2(p.y), r2(p.z)], yaw: r2(a.targetYaw), anim: a.anim, act: a.act,
    path: a.path.map(v => [r2(v.x), r2(v.z)]),
  };
}

function addRemote(id, name, look) {
  const av = new Avatar(id, String(name || 'Neighbor').slice(0, 16), look);
  av.root.position.copy(tileCenter(6, 17));
  scene.add(av.root);
  const r = { id, avatar: av, lastState: null };
  remotes.set(id, r);
  if (pending.has(id)) { applyState(r, pending.get(id)); pending.delete(id); }
  return r;
}
const pending = new Map();
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const vec = (a) => new THREE.Vector3(num(a?.[0]), num(a?.[1]), num(a?.[2]));
const path2 = (arr) => (Array.isArray(arr) ? arr.slice(0, 200).map(p => new THREE.Vector3(num(p?.[0]), 0, num(p?.[1]))) : []);
const ANIMS = new Set(['idle', 'walk', 'sit', 'sitwork', 'sleep', 'use', 'read', 'dance', 'shower', 'wave', 'chat', 'hug']);
const safeAnim = (a) => (ANIMS.has(a) ? a : 'idle');
const safeAct = (a) => (typeof a === 'string' && ACTION_ICONS[a] ? a : null);

function applyState(r, s) {
  const av = r.avatar;
  const pts = path2(s.path);
  if (pts.length) {
    av.root.position.copy(vec([s.pos?.[0], 0, s.pos?.[2]]));
    av.setPath(pts);
  } else {
    const act = safeAct(s.act);
    av.setPose(vec(s.pos), num(s.yaw), safeAnim(s.anim), act, act ? ACTION_ICONS[act] : null);
  }
}

function onMessage(ev, m) {
  const r = remotes.get(m.id);
  if (!r) { if (ev === 'state') pending.set(m.id, m); return; }
  const av = r.avatar;
  switch (ev) {
    case 'move': {
      const from = new THREE.Vector3(num(m.from?.[0]), 0, num(m.from?.[1]));
      if (from.distanceTo(av.root.position) > 1.2) av.root.position.copy(from);
      av.setPath(path2(m.path));
      break;
    }
    case 'pose': {
      const act = safeAct(m.act);
      av.setPose(vec(m.pos), num(m.yaw), safeAnim(m.anim), act, act ? ACTION_ICONS[act] : null);
      break;
    }
    case 'state': {
      if (av.moving && !(m.path?.length)) {
        // let the local walk finish unless we've drifted far away
        if (vec(m.pos).distanceTo(av.root.position) > 2) applyState(r, m);
      } else if (!av.moving) {
        const d = vec(m.pos).distanceTo(av.root.position);
        if (d > 0.25 || safeAnim(m.anim) !== av.anim || m.path?.length) applyState(r, m);
      }
      break;
    }
    case 'chat': {
      const text = String(m.text || '').slice(0, 120);
      if (!text) return;
      av.showBubble(text, 6000, true);
      addChatLine(av.name, text);
      if (av.root.position.distanceTo(me.avatar.root.position) < 6) me.needs.social = clampNeed(me.needs.social + 2);
      break;
    }
    case 'social': {
      const def = SOCIAL[m.kind]; if (!def) return;
      av.showBubble(def.icon, 2500);
      if (m.to === myId) {
        for (const [k, v] of Object.entries(def.recv)) me.needs[k] = clampNeed(me.needs[k] + v);
        me.avatar.showBubble(def.icon, 2500);
        toast(`${av.name} ${def.verb} you ${def.icon}`);
        if (!me.action && !me.avatar.moving) startAction({ ...def, gain: {}, id: def.id }, null, av.root.position);
      } else {
        remotes.get(m.to)?.avatar.showBubble(def.icon, 2500);
      }
      break;
    }
  }
}

function onPresence(list) {
  const ids = new Set(list.map(p => p.id));
  for (const [id, r] of remotes) {
    if (!ids.has(id)) { scene.remove(r.avatar.root); remotes.delete(id); addChatLine('🏠', `${r.avatar.name} went home`); }
  }
  for (const p of list) {
    const r = remotes.get(p.id);
    if (!r) { const nr = addRemote(p.id, p.name, p.look); addChatLine('🏠', `${nr.avatar.name} is here`); }
    else {
      const nm = String(p.name || 'Neighbor').slice(0, 16);
      if (nm !== r.avatar.name) r.avatar.setName(nm);
      if (JSON.stringify(sanitizeLook(p.look)) !== JSON.stringify(r.avatar.look)) r.avatar.setLook(p.look);
    }
  }
  if (netState === 'online') setStatus('online');
}

function startNetwork() {
  net.connect({
    url: SUPABASE_URL, key: SUPABASE_KEY, room, id: myId,
    profile: () => ({ name: me.name, look: me.look }),
    on: {
      status: (s) => {
        netState = s; setStatus(s);
        if (s === 'online') net.send('state', myState());
        if (s === 'offline') toast("Couldn't reach the server — playing solo");
      },
      message: onMessage,
      presence: onPresence,
      joined: () => net.send('state', myState()),
    },
  });
}
setInterval(() => { if (netState === 'online') net.send('state', myState()); }, 4000);
setInterval(saveProfile, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveProfile(); });

// ---------------------------------------------------------------------------
// Camera follow & zoom
// ---------------------------------------------------------------------------
let zoomGoal = null;
function zoomTo(d) { zoomGoal = d; }
const followTarget = new THREE.Vector3();
function updateCamera(dt) {
  const p = me.avatar.root.position;
  followTarget.set(p.x, creatorOpen ? 0.75 : 0.5, p.z);
  const delta = followTarget.clone().sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 6));
  controls.target.add(delta); camera.position.add(delta);
  if (zoomGoal !== null) {
    const off = camera.position.clone().sub(controls.target);
    const len = off.length();
    const nl = len + (zoomGoal - len) * (1 - Math.exp(-dt * 5));
    camera.position.copy(controls.target).add(off.setLength(nl));
    if (Math.abs(nl - zoomGoal) < 0.05) zoomGoal = null;
  }
  if (creatorOpen) {
    const w = innerWidth, h = innerHeight;
    if (w > h && w >= 700) camera.setViewOffset(w, h, w * 0.2, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.24, w, h);
  }
  controls.update();
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
let uiTimer = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  if (!creatorOpen || creatorMode === 'edit') {
    if ($('hud').hidden === false) {
      for (const n of NEEDS) me.needs[n.key] = clampNeed(me.needs[n.key] - n.decay * dt);
    }
    updateAction(dt);
  }
  me.avatar.update(dt);
  let tvOn = me.avatar.act === 'tv_watch';
  for (const r of remotes.values()) { r.avatar.update(dt); if (r.avatar.act === 'tv_watch') tvOn = true; }

  // TV flicker
  const s = world.tvScreen;
  if (tvOn) { s.emissive.setHSL((t * 0.15) % 1, 0.6, 0.35 + Math.sin(t * 13) * 0.05); s.color.set('#223'); }
  else { s.emissive.set('#000000'); s.color.set('#0d1117'); }

  if (marker.material.opacity > 0) { marker.material.opacity = Math.max(0, marker.material.opacity - dt * 1.5); marker.scale.multiplyScalar(1 + dt * 0.6); }

  updateCamera(dt);
  uiTimer -= dt;
  if (uiTimer <= 0) { uiTimer = 0.25; renderNeeds(); }

  renderer.render(scene, camera);
  labels.render(scene, camera);
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); labels.setSize(innerWidth, innerHeight);
});

// Boot
const urlRoom = new URLSearchParams(location.search).get('lot');
$('roomInput').value = (urlRoom || 'main').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
setStatus('solo');
controls.target.copy(me.avatar.root.position);
camera.position.copy(me.avatar.root.position).add(new THREE.Vector3(2, 7, 9));
me.avatar.targetYaw = me.avatar.root.rotation.y = 0; // face the camera while customizing
openCreator('join');
$('loading')?.remove();
window.__game = { me, remotes, handleTap, camera }; // handy for debugging in the console
frame();
