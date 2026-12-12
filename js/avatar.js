import { EFFECTS, fxList, fxLook } from './farm.js';
import * as THREE from 'three';
import { toon, noOutline } from './toon.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_H, fuse } from './world.js';

export const PALETTE = {
  skin: ['#f6d7c3', '#eec1a0', '#d9a47e', '#b97f57', '#8d5a3b', '#5e3a26'],
  hair: ['#2b1d14', '#5a3a22', '#a0662f', '#e2c27a', '#d4553a', '#8a8f99', '#3b5fc4', '#e58fb8'],
  // muted, lived-in colours (like the concept art)
  shirt: ['#2f5a57', '#efe3cc', '#b5552f', '#6b7040', '#4a4a4c', '#c99a3a', '#7d3b3b', '#3b4a6b'],
  pants: ['#4b3a33', '#2f3a48', '#3a3b3d', '#7a3e3a', '#6b6a4a', '#c9b18a'],
  shoes: ['#3e342e', '#6b4027', '#2a2a2a', '#b09477'],
  hat: ['#b5552f', '#2f5a57', '#3b4a6b', '#6b7040', '#c99a3a', '#efe3cc', '#2a2a2a', '#7d3b3b', '#e58fb8'],
};
/** Each hat's own colour (by ACCESSORIES.hat index): look.hatColor 0 is that, 1.. is PALETTE.hat. null: it only comes in the one
 *  (the tinfoil hat is tinfoil, the crown is gold). */
export const HAT_COLOR = [null, '#d64545', '#5d6b62', '#8a5a2b', '#ff5da2', null, null];
const HAT_TINT = [null, 'col_d64545', 'Beanie', 'col_8a5a2b', 'col_ff5da2', null, null]; // (the part of the hand-made hat that takes it)
export const HAIR_STYLES = ['Short', 'Long', 'Bun', 'Curly', 'Ponytail', 'Buzz', 'Balding', 'Messy', 'Neat', 'Slicked back', 'Spiky', 'Very spiky',
  'Longish', 'High ponytail', 'Low ponytail'];
/** Clothes (free). Tops with an open front show an undershirt in the `inner` colour (the cardigan brings its own: `inner`). */
export const CLOTHES = {
  top: [{ name: 'Sweater', icon: '🧶' }, { name: 'Cardigan', icon: '🧥', open: true, inner: true }, { name: 'Overshirt', icon: '👔', open: true, pockets: true, rolled: true },
    { name: 'Field jacket', icon: '🧥', open: true, pockets: true, rolled: true }, { name: 'Hoodie', icon: '🧥' },
    { name: 'Tank top', icon: '🎽', arms: true }],
  bottom: [{ name: 'Trousers', icon: '👖' }, { name: 'Rolled cuffs', icon: '👖', cuffs: true }],
  shoes: [{ name: 'Sneakers', icon: '👟' }, { name: 'Boots', icon: '🥾', boots: true }, { name: 'Loafers', icon: '👞', low: true }],
};
export const DEFAULT_LOOK = { skin: 1, hair: 1, shirt: 0, pants: 0, style: 0, hat: 0, glasses: 0, face: 0,
  form: 0, build: 0, height: 0, top: 0, inner: 1, bottom: 0, shoes: 0, shoeColor: 0, earrings: 0, hatColor: 0 };
/** Accessories you buy in the wardrobe shop. Index 0 is always "none" (free). */
export const ACCESSORIES = {
  hat: [
    { name: 'No hat', price: 0 }, { name: 'Trucker cap', price: 60 }, { name: 'Beanie', price: 50 },
    { name: 'Cowboy hat', price: 120 }, { name: 'Party hat', price: 40 }, { name: 'Tinfoil hat', price: 30 },
    { name: 'Crown', price: 800 },
  ],
  glasses: [{ name: 'No glasses', price: 0 }, { name: 'Shades', price: 80 }, { name: 'Nerd glasses', price: 60 }],
  face: [{ name: 'Clean shaven', price: 0 }, { name: 'Porn-stache', price: 70 }, { name: 'Lumberjack beard', price: 90 }, { name: 'Stubble', price: 20 },
    { name: 'Wizard beard', price: 140 }],
};

/** Clamp a look coming from the network/storage to valid indexes. */
export function sanitizeLook(l) {
  const out = { ...DEFAULT_LOOK };
  if (!l || typeof l !== 'object') return out;
  for (const k of ['skin', 'hair', 'shirt', 'pants']) {
    const v = l[k] | 0; if (v >= 0 && v < PALETTE[k].length) out[k] = v;
  }
  const s = l.style | 0; if (s >= 0 && s < HAIR_STYLES.length) out.style = s;
  const int = (k, lo, hi) => { const v = Math.round(+l[k]); if (Number.isFinite(v) && v >= lo && v <= hi) out[k] = v; };
  int('form', 0, 1); int('build', -2, 2); int('height', -2, 2); int('earrings', 0, 1);
  int('top', 0, CLOTHES.top.length - 1); int('bottom', 0, CLOTHES.bottom.length - 1); int('shoes', 0, CLOTHES.shoes.length - 1);
  int('inner', 0, PALETTE.shirt.length - 1); int('shoeColor', 0, PALETTE.shoes.length - 1); int('suit', 0, 1); int('hatColor', 0, PALETTE.hat.length);
  for (const k of Object.keys(ACCESSORIES)) { const v = l[k] | 0; if (v >= 0 && v < ACCESSORIES[k].length) out[k] = v; }
  return out;
}

/** The dead man's suit (from the charity shop): brown-grey wool, a yellowed shirt, a tie from 1974. */
const SUIT = { cloth: '#4a4239', shirt: '#e8dfc6', shoes: '#2a2420', tie: '#7a2e2a' };
const std = (color) => toon({ color, roughness: 0.75, flatShading: true });
const PUFF_GEO = new THREE.IcosahedronGeometry(0.09, 0);
const EYE_GEO = new THREE.SphereGeometry(0.03, 12, 8);
const PUPIL_GEO = new THREE.SphereGeometry(0.011, 8, 6);
const LID_GEO = new THREE.SphereGeometry(0.031, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); // top half: a half-closed lid
const EYE_WHITE = toon({ color: '#ffffff' });
// Mouths (each made once, shared by everyone) and a brow
const arc = (up) => { const g = new THREE.TorusGeometry(0.034, 0.0065, 4, 12, Math.PI); if (up) g.rotateZ(Math.PI); return g; };
const MOUTH_GEO = {
  flat: new THREE.BoxGeometry(0.075, 0.012, 0.02),
  smile: arc(true).translate(0, 0.018, 0),
  frown: arc(false).translate(0, -0.016, 0),
  grin: new THREE.CircleGeometry(0.042, 14, Math.PI, Math.PI).scale(1, 0.85, 1).translate(0, 0.008, 0),
  teeth: new THREE.BoxGeometry(0.07, 0.012, 0.004),
  o: new THREE.CircleGeometry(0.019, 12).scale(1, 1.3, 1).translate(0, -0.004, 0),
};
const BROW_GEO = new THREE.BoxGeometry(0.056, 0.017, 0.014);
// The hand-made hair styles and hats on the newer body (by HAIR_STYLES / ACCESSORIES.hat index), and their colours:
// a material named col_<hex> is that colour (shared by everyone)
const HAIR_KIT = ['Hair', 'Hair_Long', 'Hair_Bun', 'Hair_Curly', 'Hair_Ponytail', 'Hair_Buzz', 'Hair_Balding', 'Hair_ShortMessy', 'Hair_ShortSimple', 'Hair_Slick',
  'Hair_Spikes', 'Hair_SpikesLong', 'Hair_Longish', 'Hair_HighPonytail', 'Hair_LowPonytail'];
const HAT_KIT = [null, 'Hat_Cap', 'Beanie', 'Hat_Cowboy', 'Hat_Party', 'Hat_Tinfoil', 'Hat_Crown'];
// Under a hat some hair would stick through it: it's worn as the nearest style that fits instead (by HAIR_STYLES index), for
// as long as the hat's on. Hats that cover the scalp (cap, beanie, tinfoil, the police helmet) and ones that sit on top
// (party hat, crown). Checked one by one: curls, spikes, a bun or a high ponytail poke out; the old ponytail runs down outside.
// (Hair that looks fine under one stays: the cowboy hat sits high, so only curls and long spikes go.)
const UNDER_HAT = { 2: 14, 3: 0, 4: 14, 5: 6, 10: 7, 11: 7, 13: 14 }, UNDER_COWBOY = { 3: 0, 11: 10 }, UNDER_TOP_HAT = { 3: 0, 11: 10, 13: 14 };
const hatHair = (style, hat, police) => (police || [1, 2, 5].includes(hat) ? UNDER_HAT : hat === 3 ? UNDER_COWBOY : [4, 6].includes(hat) ? UNDER_TOP_HAT : {})[style] ?? style;
const FACE_KIT = [null, 'Face_Mustache', 'Face_Beard', null, 'Face_BeardLong']; // (by ACCESSORIES.face index: hair coloured; stubble stays drawn)
// The hand-made clothes on the newer body (by CLOTHES index; null = the body's own Shirt / Pants / shoes). A top is worn
// over the Shirt (which shows down an open front, in the "Underneath" colour); trousers and shoes replace the body's own.
const OUTFIT_KIT = { top: [null, 'Top_Cardigan', 'Top_Overshirt', 'Top_FieldJacket', 'Top_Hoodie', 'Top_Tanktop'], bottom: [null, 'Pants_Rolled'], shoes: [null, 'Shoes_Boots', 'Shoes_Loafers'] };
const OUTFIT_INDEX = new Map(); // which triangles of the body to draw, per outfit (shared by everyone wearing it)
const KIT_MATS = {};
const kitMat = (name) => KIT_MATS[name] ||= std(/^col_[0-9a-f]{6}$/i.test(name) ? '#' + name.slice(4) : name === 'Beanie' ? '#5d6b62' : '#888888');
// dark ink-brown like the concept's, and drawn over a fringe (pulled towards the camera in the depth test, not in space)
const BROW_MAT = toon({ color: '#3a2a20', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -60 });
/** Faces: which mouth, the brows (raise, tilt: + = the inner ends up, worried; - = down, cross), eyes shut. */
const FACES = {
  deadpan: { mouth: 'flat', raise: 0, tilt: 0 },
  smile: { mouth: 'smile', raise: 0.006, tilt: 0.05 },
  grin: { mouth: 'grin', raise: 0.012, tilt: 0.1 },
  sad: { mouth: 'frown', raise: 0.004, tilt: 0.45 },
  cross: { mouth: 'frown', raise: -0.008, tilt: -0.45 },
  shock: { mouth: 'o', raise: 0.02, tilt: 0.12 },
  gross: { mouth: 'frown', raise: 0.006, tilt: -0.2 },
  smug: { mouth: 'smile', raise: 0.002, tilt: -0.2 },
  asleep: { mouth: 'flat', raise: -0.004, tilt: 0, shut: true },
  talk: { mouth: 'o', raise: 0.004, tilt: 0.05 }, // (flaps between this and the mood's mouth)
};
/** What the face does for an animation or an action (action ids win). */
const ANIM_FACE = { dance: 'grin', twerk: 'grin', woohoo: 'grin', flex: 'smug', wave: 'smile', hug: 'smile', kiss: 'shock', cry: 'sad', fart: 'smug', slap: 'cross', sleep: 'asleep', run: 'shock', chat: 'talk' };
const ACT_FACE = [[/insult|slap|fight|rage|games/, 'cross'], [/joke|laugh|party|beer|shot|drink/, 'grin'], [/gross|puke|poop|scoop|clean|unclog|plunge/, 'gross'],
  [/scream|scare|raid|fire/, 'shock'], [/cry|sad|dump$/, 'sad'], [/flirt|compliment|pet|cuddle/, 'smile']];
// Body measurements. Seats in the world are built for hips at 0.42, so sitting lowers the body.
const HIP = 0.6, HEAD = 0.82, LABEL_Y = 1.72, SEAT_DROP = 0.42 - HIP;
// One speech bubble at a time near you: someone else's words wait while a person close by is still being read
// (yours never wait). Weak refs: people who leave are forgotten.
const TALKERS = new Set();
let ME = null;
function floorBusy(av, now, polite = false) {
  if (av === ME && !polite) return false; // (yours never wait: except a comment of your own, which lets whoever's talking finish)
  for (const r of TALKERS) {
    const o = r.deref(); if (!o) { TALKERS.delete(r); continue; }
    if (o !== av && o.readUntil > now && o.root.parent && o.root.position.distanceTo(av.root.position) < 9) return true;
  }
  return false;
}
// (the hand-made body's hip joint sits higher in its thighs: up this much more, or its legs sink into the cushion)
const SEAT_UP = 0.1;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// The body mesh made in Blender (tools/blender/make_character_fbx.py, or the older make_character.py): one smooth skinned
// mesh with Female / Heavy / Thin (and Blink) shape keys. Until (or unless) it loads, avatars use the simple built-in body.
let BODY = null, BODY_PARTS = [], BODY_HEAD = false;
const BODY_MAT = toon({ color: '#ffffff', vertexColors: true });
const waitingForBody = new Set();
// A body still being worked on (make_character_fbx.py --out assets/models/dev) shows on a local copy of the game, or
// with ?body=dev in the address, if there is one; everyone else (and otherwise) gets the finished one.
const DEV_BODY = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || new URLSearchParams(location.search).get('body') === 'dev';
const loadBody = () => new GLTFLoader().loadAsync('assets/models/body.glb');
(DEV_BODY ? new GLTFLoader().loadAsync('assets/models/dev/body.glb').catch(loadBody) : loadBody()).then((g) => {
  BODY = g.scene;
  // It comes as four meshes (skin, shirt, trousers, shoes). Join them into one that carries its colours, so a person is one
  // thing to draw instead of four (see paintBody).
  let parts = []; BODY.traverse(o => { if (o.isSkinnedMesh) parts.push(o); });
  // (the skin under the clothes, chest to toes, is only drawn in the shower, see setBare: dressed, it would poke through
  // where the body bends)
  let from = 0;
  let ifrom = 0;
  BODY_PARTS = parts.map(p => {
    const n = p.geometry.attributes.position.count, ni = p.geometry.index.count; from += n; ifrom += ni;
    // a part of one of the extra clothes is named '<piece>:<role>' (see make_character_fbx.py)
    const [piece, role] = p.material.name.includes(':') ? p.material.name.split(':') : [null, p.material.name];
    return { name: role, piece, from: from - n, n, ifrom: ifrom - ni, ni };
  });
  BODY_HEAD = BODY_PARTS.some(p => p.name === 'Eye'); // (the body from make_character_fbx.py brings its own head: see fitModel)
  // (pieces modelled elsewhere may bring extra channels, like UVs: keep only what every part has, or they won't merge)
  const common = (get) => Object.keys(get(parts[0].geometry)).filter(k => parts.every(p => k in get(p.geometry)));
  const attrs = common(g => g.attributes), morphs = common(g => g.morphAttributes);
  for (const { geometry: g } of parts) {
    for (const k of Object.keys(g.attributes)) if (!attrs.includes(k)) g.deleteAttribute(k);
    for (const k of Object.keys(g.morphAttributes)) if (!morphs.includes(k)) delete g.morphAttributes[k];
  }
  const whole = mergeGeometries(parts.map(p => p.geometry));
  whole.morphTargetsRelative = parts[0].geometry.morphTargetsRelative; // (merging forgets this, and any body shape but the plain one vanishes)
  parts[0].geometry = whole;
  for (const p of parts.slice(1)) p.removeFromParent();
  for (const a of waitingForBody) a.attachBody();
  waitingForBody.clear();
}).catch(() => { /* no model: keep the built-in body */ });
const BONE_FOR = { spine: 'torso', head: 'head', legL: 'legL', legR: 'legR', armL: 'armL', armR: 'armR', forearmL: 'foreL', forearmR: 'foreR', shinL: 'shinL', shinR: 'shinR' };
const _q = new THREE.Quaternion();
// The telly-style pixelated blur over the naughty bits while someone's in the shower (see setBare): one texture for everyone
let CENSOR = null;
function censorMat() {
  if (CENSOR) return CENSOR;
  const c = document.createElement('canvas'); c.width = c.height = 6; const g = c.getContext('2d');
  const tones = ['#e8b89a', '#d9a283', '#f0c8ac', '#c98f72', '#f3d4be', '#b97c62'];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { g.fillStyle = tones[(x * 7 + y * 13 + x * y) % tones.length]; g.fillRect(x, y, 1, 1); }
  const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  return (CENSOR = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
}

export class Avatar {
  constructor(id, name, look, isMe = false) {
    this.id = id;
    TALKERS.add(new WeakRef(this)); if (isMe) ME = this;
    this.root = new THREE.Group();
    this.root.userData.avatarId = id;
    this.root.userData.ink = true; // (people get the ink outline: see graphics.js)
    this.pose = new THREE.Group();
    this.root.add(this.pose);
    this.m = { skin: std('#fff'), hair: std('#fff'),  shirt: std('#fff'), pants: std('#fff'), dark: std('#2a2a2a'), shoe: std('#3a3a3a'), hat: std('#fff') };

    // Legs (pivot at hips)
    this.hip = new THREE.Group(); this.hip.position.y = HIP; this.pose.add(this.hip);
    // Deadpan-cartoon proportions: tall and lanky, long thin limbs, narrow shoulders, modest head
    const legGeo = new THREE.CylinderGeometry(0.04, 0.032, HIP, 12).translate(0, -HIP / 2, 0);
    const shoeGeo = new THREE.SphereGeometry(0.068, 10, 6).scale(0.85, 0.5, 1.6).translate(0, -HIP, 0.04);
    const mkLeg = (x) => {
      const g = new THREE.Group(); g.position.x = x;
      g.add(new THREE.Mesh(legGeo, this.m.pants), new THREE.Mesh(shoeGeo, this.m.shoe));
      this.hip.add(g); return g;
    };
    this.legL = mkLeg(-0.062); this.legR = mkLeg(0.062);

    // Torso
    this.torso = new THREE.Group(); this.torso.position.y = HIP; this.pose.add(this.torso);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.5, 20), this.m.shirt);
    t.position.y = 0.25; t.scale.z = 0.8; this.torso.add(t);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), this.m.shirt);
    shoulders.scale.set(1, 0.35, 0.8); shoulders.position.y = 0.5; this.torso.add(shoulders);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), this.m.pants);
    belly.scale.set(1, 0.3, 0.8); belly.position.y = 0.0; this.torso.add(belly);

    // Arms (pivot at shoulders)
    const armGeo = new THREE.CylinderGeometry(0.032, 0.027, 0.46, 12).translate(0, -0.23, 0);
    const handGeo = new THREE.SphereGeometry(0.04, 8, 6).scale(0.9, 1.2, 0.8).translate(0, -0.48, 0);
    const mkArm = (x) => {
      const g = new THREE.Group(); g.position.set(x, 0.47, 0);
      g.add(new THREE.Mesh(armGeo, this.m.shirt), new THREE.Mesh(handGeo, this.m.skin));
      this.torso.add(g); return g;
    };
    this.armL = mkArm(-0.135); this.armR = mkArm(0.135);
    // elbows and knees: only the newer body has them (see fitModel); on the old one these turn nothing
    this.foreL = new THREE.Group(); this.armL.add(this.foreL); this.foreR = new THREE.Group(); this.armR.add(this.foreR);
    this.shinL = new THREE.Group(); this.legL.add(this.shinL); this.shinR = new THREE.Group(); this.legR.add(this.shinR);

    this.oldBody = [];
    this.pose.traverse(o => { if (o.isMesh) this.oldBody.push(o); });
    // Head
    this.head = new THREE.Group(); this.head.position.y = 0.52; this.torso.add(this.head);
    this.headFit = new THREE.Group(); this.headFit.scale.setScalar(HEAD); this.head.add(this.headFit); // (where the face sits: see fitModel)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.1, 8), this.m.skin); neck.position.y = 0.53; this.torso.add(neck); this.oldBody.push(neck);
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 18), this.m.skin);
    hm.position.y = 0.17; hm.scale.set(0.93, 1.12, 0.95); // a bit of an egg
    // Small cartoon eyes: white with a dot pupil, under heavy, tired eyelids
    this.eyes = new THREE.Group(); this.eyes.position.y = 0.168; this.headFit.add(this.eyes); // (they blink, so they're separate)
    this.headParts = [hm];
    for (const x of [-0.062, 0.062]) {
      const e = new THREE.Mesh(EYE_GEO, EYE_WHITE); e.position.set(x, 0, 0.172); e.scale.set(1, 1.1, 0.6);
      const p = new THREE.Mesh(PUPIL_GEO, this.m.dark); p.position.set(x, -0.007, 0.186);
      this.eyes.add(e, p);
      const lid = new THREE.Mesh(LID_GEO, this.m.skin); lid.position.set(x, 0.168, 0.172); lid.scale.set(1.08, 1.15, 0.8); lid.rotation.x = 0.18; this.headParts.push(lid);
    }
    fuse(this.eyes);
    // The face: deadpan at rest (a short, flat, unimpressed line under heavy lids, like the concept), but with brows
    // and a mouth that follow what you're up to and how you feel (see FACES). Its own pieces: they change.
    this.face = new THREE.Group(); this.headFit.add(this.face);
    this.mouths = {};
    for (const [k, geo] of Object.entries(MOUTH_GEO)) {
      const m = new THREE.Mesh(geo, k === 'teeth' ? EYE_WHITE : this.m.dark); m.visible = k === 'flat'; m.castShadow = false;
      m.position.set(0.012, 0.072, 0.168); m.rotation.x = -0.45; // (on the face, tilted with it)
      this.mouths[k] = m; this.face.add(m);
    }
    this.mouths.teeth.position.y += 0.003; this.mouths.teeth.position.z += 0.004;
    this.brows = [-1, 1].map(sx => {
      const b = new THREE.Mesh(BROW_GEO, BROW_MAT); b.position.set(sx * 0.064, 0.207, 0.19); b.rotation.x = -0.25; b.userData.sx = sx;
      b.castShadow = false; this.face.add(b); return b;
    });
    this.mood = 'deadpan'; this.faceNow = null; this.browY = 0.207;
    this.hairGroup = new THREE.Group(); this.gear = new THREE.Group(); // what goes on the head: it's all drawn as one piece (see setLook)
    this.skull = new THREE.Group(); this.headFit.add(this.skull);

    // A coffee mug, for carrying around looking tired
    this.mug = new THREE.Group(); this.mug.position.set(0.01, -0.5, 0.045); this.mug.visible = false; this.armR.add(this.mug);
    const mugMat = toon({ color: '#f1ebe0' });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.085, 12), mugMat); this.mug.add(cup);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 4, 10), mugMat); handle.position.set(0.04, 0, 0); this.mug.add(handle);
    const brew = new THREE.Mesh(new THREE.CircleGeometry(0.032, 10), toon({ color: '#4a2c1a' })); brew.rotation.x = -Math.PI / 2; brew.position.y = 0.036; this.mug.add(brew);
    // ...or a joint (see hold), in the same hand: rolled paper, and the end glowing
    this.joint = new THREE.Group(); this.joint.visible = false; this.mug.add(this.joint);
    const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.09, 6), toon({ color: '#f4efe4' })); paper.rotation.x = Math.PI / 2; this.joint.add(paper);
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), noOutline(new THREE.MeshBasicMaterial({ color: '#ff7a2a' }))); ember.position.z = 0.047; this.joint.add(ember);
    // ...or a phone (see hold), screen towards the face
    this.phone = new THREE.Group(); this.phone.position.set(0.01, -0.5, 0.05); this.phone.visible = false; this.armR.add(this.phone);
    const ph = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.095, 0.01), toon({ color: '#1e1e22' })); ph.rotation.x = -0.4; this.phone.add(ph);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.08), noOutline(new THREE.MeshBasicMaterial({ color: '#9fd3ff' }))); glow.position.set(0, 0.002, 0.0055); glow.rotation.x = -0.4; this.phone.add(glow);
    this.holding = null; this.holdLeft = 0;
    this.blinkAt = 2 + Math.random() * 3; this.sighAt = 12 + Math.random() * 10; this.sighT = -1; this.sipAt = 5;

    for (const o of this.headParts) o.castShadow = true;
    this.root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    this.eyes.children.forEach(o => { o.castShadow = false; });

    // Big invisible tap target
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.6, 8),
      noOutline(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })));
    hit.position.y = 0.8; hit.visible = false; this.root.add(hit); // raycastable, never drawn

    // Labels
    this.nameEl = document.createElement('div');
    this.nameEl.className = 'nametag' + (isMe ? ' me' : '');
    this.label = new CSS2DObject(this.nameEl); this.label.position.y = LABEL_Y; this.root.add(this.label);
    this.bubbleEl = document.createElement('div');
    this.bubbleEl.className = 'bubble hidden';
    this.bubble = new CSS2DObject(this.bubbleEl); this.bubble.position.y = LABEL_Y + 0.27; this.root.add(this.bubble);

    // Little puffs (fart clouds, hearts) that float up and fade
    this.puffs = []; this.puffTimer = 0;

    // Clothing details (pockets, open fronts, cuffs) ride on the body; rebuilt with the look
    this.clothes = new THREE.Group(); this.torso.add(this.clothes);
    this.legWear = [new THREE.Group(), new THREE.Group()]; this.legL.add(this.legWear[0]); this.legR.add(this.legWear[1]);
    this.armWear = [new THREE.Group(), new THREE.Group()]; this.armL.add(this.armWear[0]); this.armR.add(this.armWear[1]);
    this.m.inner = std('#fff'); this.m.shoe2 = this.m.shoe;
    this.body = null;
    if (BODY) this.attachBody(); else waitingForBody.add(this);

    this.path = []; this.speed = 2.6; this.anim = 'idle'; this.act = null; this.activity = null;
    this.targetYaw = 0; this.onArrive = null; this.bubbleUntil = 0; this.readUntil = 0; this.bubbleQueue = []; this.t = Math.random() * 10;
    this.setName(name); this.setLook(look);
  }

  get moving() { return this.path.length > 0; }

  /** Swap the simple built-in body for the Blender one, driven by the same joints. */
  attachBody() {
    if (this.body || !BODY) return;
    const body = cloneSkinned(BODY);
    // where its joints are (in the body's own space, standing at the origin)
    body.updateMatrixWorld(true); this.joints = {};
    body.traverse(o => { if (o.isBone) this.joints[o.name] = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); });
    this.bodyMeshes = [];
    body.traverse(o => {
      if (!o.isSkinnedMesh) return;
      o.geometry = o.geometry.clone(); o.material = BODY_MAT; // (its own copy: everyone's dressed differently)
      o.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 3), 3));
      o.castShadow = true; o.frustumCulled = false;
      this.bodyMeshes.push(o);
    });
    this.pose.add(body);
    // Each bone follows its joint group. Bones have their own rest orientation, so a joint
    // rotation R (in the character's axes) becomes:  local = parentRest⁻¹ · R · rest
    const restOf = (o) => { const q = new THREE.Quaternion(); for (let x = o; x && x !== body; x = x.parent) q.premultiply(x.quaternion); return q; };
    this.bones = [];
    body.traverse(o => {
      if (!o.isBone || !BONE_FOR[o.name]) return;
      this.bones.push({ bone: o, group: this[BONE_FOR[o.name]], parentInv: restOf(o.parent).invert(), rest: restOf(o) });
    });
    for (const o of this.oldBody) o.visible = false;
    this.body = body;
    if (BODY_HEAD) this.fitModel();
    this.applyShape(); this.paintBody(); this.shadowFromBody();
  }
  /** The newer body has its own head with big tired eyes (and longer arms): drop the drawn head and eyes, and move
   *  the joints, mouth, brows, hair and hats onto it. Numbers measured off the model (tools/blender/make_character_fbx.py). */
  fitModel() {
    this.fitted = true;
    this.headParts = []; this.eyes.visible = false;
    this.headFit.position.set(0, 0.059, 0.02); this.headFit.scale.set(0.75, 0.8, 0.8);
    for (const [k, m] of Object.entries(this.mouths)) m.position.set(0.006, k === 'teeth' ? 0.048 : 0.045, k === 'teeth' ? 0.179 : 0.175);
    this.browY = 0.245;
    for (const b of this.brows) b.position.set(b.userData.sx * 0.073, this.browY, 0.175);
    const J = this.joints, rel = (a, b) => J[a].clone().sub(J[b]);
    for (const s of ['L', 'R']) {
      const arm = this['arm' + s], fore = this['fore' + s], leg = this['leg' + s], shin = this['shin' + s];
      if (!J['forearm' + s]) { arm.position.set(s === 'L' ? -0.171 : 0.171, 0.414, 0); continue; }
      arm.position.copy(J['arm' + s]).sub(this.torso.position);
      fore.position.copy(rel('forearm' + s, 'arm' + s));
      leg.position.set(J['leg' + s].x, 0, J['leg' + s].z);
      shin.position.copy(rel('shin' + s, 'leg' + s));
      // cuffs and soles bend with the forearm and shin: same numbers as before, measured from the shoulder / hip
      const i = s === 'L' ? 0 : 1;
      fore.add(this.armWear[i]); this.armWear[i].position.copy(fore.position).negate();
      shin.add(this.legWear[i]); this.legWear[i].position.copy(shin.position).negate();
    }
    this.jointed = !!J.forearmL;
    if (J.handR) { this.foreR.add(this.mug); this.mug.position.copy(rel('handR', 'forearmR')).add(new THREE.Vector3(0.01, -0.05, 0.045)); }
    this.blinks = this.bodyMeshes.map(m => [m, m.morphTargetDictionary?.Blink]).filter(([, i]) => i !== undefined);
    this.fitKit();
    if (this.look) this.setLook(this.look);
  }
  /** The hand-made hair, hats, brows and mouth that come with the newer body, on its head bone (make_character_fbx.py,
   *  make_headwear.py): they stand in for the drawn hair styles, hats, brows and deadpan mouth (any that's missing stays drawn). Each hangs in a little frame that's square
   *  to the body (y up, z forward), so a brow can be raised and tilted, and the mouth flipped into a smile. */
  fitKit() {
    const find = (n) => { let f = null; this.body.traverse(o => { if (!f && !o.isBone && !o.isSkinnedMesh && o.name === n) f = o; }); return f; };
    const hair = find('Hair'); if (!hair) return;
    const head = hair.parent, inBody = (o) => { const q = new THREE.Quaternion(); for (let x = o; x && x !== this.body; x = x.parent) q.premultiply(x.quaternion); return q; };
    const frame = new THREE.Group(); frame.quaternion.copy(inBody(head)).invert(); head.add(frame);
    this.body.updateMatrixWorld(true);
    const hang = (mesh, mat) => { // a pivot at the piece's middle, in the body's axes
      const pivot = new THREE.Group(); frame.add(pivot);
      frame.updateMatrixWorld(true); pivot.position.copy(frame.worldToLocal(mesh.getWorldPosition(new THREE.Vector3())));
      pivot.updateMatrixWorld(true); pivot.attach(mesh);
      mesh.traverse(m => { if (m.isMesh) { m.material = (typeof mat === 'function' ? mat(m.material.name) : mat) || kitMat(m.material.name); m.castShadow = mat !== BROW_MAT && mat !== this.m.dark; } });
      return pivot;
    };
    // hair styles (by look.style) and hats (by look.hat), where there's a hand-made one
    const piece = (n, mat) => { const o = find(n); return o ? hang(o, mat) : null; };
    this.kit = { hair: HAIR_KIT.map(n => piece(n, this.m.hair)), hats: HAT_KIT.map((n, i) => n && piece(n, (name) => name === HAT_TINT[i] ? this.m.hat : null)), face: FACE_KIT.map(n => n && piece(n, this.m.hair)) };
    // brows: they still go up and tilt with the mood (see updateFace), about their own middles
    for (const b of this.brows) b.removeFromParent();
    this.brows = ['Eyebrow_L', 'Eyebrow_R'].map(n => { const p = hang(find(n), BROW_MAT); p.userData.sx = Math.sign(p.position.x); p.position.z += 0.012; return p; }); // (a touch forward: cross brows dip over the lids)
    this.browY = this.brows[0].position.y;
    // the mouth: as it is for deadpan, upside down for a smile, deeper for a frown (the open mouths stay the drawn ones)
    const mouth = hang(find('Mouth'), this.m.dark);
    const flip = (sy) => { const p = mouth.clone(); p.scale.y = sy; frame.add(p); return p; };
    for (const k of ['flat', 'smile', 'frown']) this.mouths[k].removeFromParent();
    Object.assign(this.mouths, { flat: mouth, smile: flip(-1), frown: flip(1.8) });
    this.faceNow = null;
  }
  /** Which hand-made hair, hat and facial hair are on (the hair as it fits under the hat: see hatHair). */
  showKit() {
    if (!this.kit) return;
    const hat = this.bare ? 0 : this.look.hat, hc = this.look.hatColor;
    if (HAT_COLOR[hat]) this.m.hat.color.set(hc ? PALETTE.hat[hc - 1] : HAT_COLOR[hat]);
    const style = hatHair(this.look.style, hat, this.costume === 'police' && !this.bare);
    this.kit.hair.forEach((p, i) => p && (p.visible = i === style));
    this.kit.hats.forEach((p, i) => p && (p.visible = i === hat));
    this.kit.face.forEach((p, i) => p && (p.visible = i === this.look.face));
  }
  /** Skin, shirt, trousers and shoe colours. */
  paintBody() {
    if (!this.bodyMeshes?.length || !this.look) return;
    // which of the hand-made clothes are on (see OUTFIT_KIT): the rest of the body's triangles are left out
    const L = this.look, bare = this.bare, has = (n) => !bare && n && BODY_PARTS.some(p => p.piece === n); // (bare: in the shower, see setBare)
    const top = has(OUTFIT_KIT.top[L.top]) ? OUTFIT_KIT.top[L.top] : null, bottom = has(OUTFIT_KIT.bottom[L.bottom]) ? OUTFIT_KIT.bottom[L.bottom] : null;
    const shoes = has(OUTFIT_KIT.shoes[L.shoes]) ? OUTFIT_KIT.shoes[L.shoes] : null, over = top && CLOTHES.top[L.top].open && !CLOTHES.top[L.top].inner;
    const under = bare && BODY_PARTS.some(p => p.name === 'Under'); // (a body without it gets its clothes painted skin)
    const shown = (p) => p.piece ? p.piece === top || p.piece === bottom || p.piece === shoes
      : p.name === 'Under' ? under
      : p.name === 'UnderShirt' ? under || !!(top && CLOTHES.top[L.top].arms) // (the arms and shoulders: bare in a tank top)
      : under ? !['Shirt', 'Pants', 'Shoes'].includes(p.name) // (no clothes at all: the skin under them instead)
      : !(p.name === 'Shirt' && top && !over) && !(p.name === 'Pants' && bottom) && !(p.name === 'Shoes' && shoes);
    const key = [top, bottom, shoes, bare ? 'bare' : ''].join();
    const cols = { Skin: this.m.skin.color, Under: this.m.skin.color, UnderShirt: this.m.skin.color, Inner: this.m.inner.color, Pants: this.m.pants.color, Shoes: this.m.shoe.color, Eye: EYE_WHITE.color, Iris: this.m.dark.color,
      Sole: new THREE.Color('#2b2420'), ShirtTrim: this.m.shirt.color.clone().multiplyScalar(0.72), PantsTrim: this.m.pants.color.clone().multiplyScalar(0.8) };
    if (bare) for (const k of ['Pants', 'Shoes', 'Sole', 'ShirtTrim', 'PantsTrim']) cols[k] = this.m.skin.color;
    for (const m of this.bodyMeshes) {
      const { color } = m.geometry.attributes;
      for (const p of BODY_PARTS) {
        if (!shown(p)) continue;
        // the body's own Shirt is the undershirt under an open top
        const c = p.name === 'Shirt' ? (bare ? this.m.skin : p.piece || !over ? this.m.shirt : this.m.inner).color : cols[p.name] || kitMat(p.name).color;
        for (let i = p.from; i < p.from + p.n; i++) color.setXYZ(i, c.r, c.g, c.b);
      }
      color.needsUpdate = true;
      if (!BODY_PARTS.some(p => p.piece || p.name === 'Under')) continue;
      if (!OUTFIT_INDEX.has(key)) {
        const all = m.userData.allIndex ||= m.geometry.index.array, keep = [];
        for (const p of BODY_PARTS) if (shown(p)) keep.push(all.subarray(p.ifrom, p.ifrom + p.ni));
        const out = new all.constructor(keep.reduce((a, k) => a + k.length, 0)); let o = 0;
        for (const k of keep) { out.set(k, o); o += k.length; }
        OUTFIT_INDEX.set(key, new THREE.BufferAttribute(out, 1));
      }
      m.userData.allIndex ||= m.geometry.index.array;
      m.geometry.setIndex(OUTFIT_INDEX.get(key));
    }
    this.handClothes = { top, bottom, shoes };
  }

  /** Out of their clothes (in the shower) or back in them. Skin where the clothes were, and a pixelated blur, like on telly. */
  setBare(on) {
    this.bare = on;
    this.paintBody();
    for (const g of [this.clothes, ...this.legWear, ...this.armWear]) g.visible = !on;
    this.showKit(); // (hat off too, and the hair as it is)
    if (on && !this.censor) {
      this.censor = new THREE.Group(); this.torso.add(this.censor);
      const blur = (w, h, y, z, back) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), censorMat()); m.position.set(0, y, z); if (back) m.rotation.y = Math.PI; this.censor.add(m); return m; };
      const [, d] = this.torsoAt(0.66);
      blur(0.18, 0.12, -0.035, d + 0.04); blur(0.19, 0.12, -0.03, -d - 0.05, true); // (front and back)
      this.censorChest = blur(0.2, 0.08, 0.36, 0.1);
    }
    if (this.censor) {
      this.censor.visible = on;
      if (on) { const [, d] = this.torsoAt(0.95); this.censorChest.visible = this.look.form === 1; this.censorChest.position.z = d + 0.045; }
    }
  }

  /** Body shape from the look: male/female form, build, height. */
  applyShape() {
    const L = this.look; if (!L) return;
    const fem = L.form === 1 ? 1 : 0, heavy = Math.max(0, L.build) / 2, thin = Math.max(0, -L.build) / 2;
    if (this.bubbleEl) this.bubbleEl.dataset.form = fem ? 'f' : 'm'; // (faces in their bubble show her or him: see icons.js)
    for (const m of this.bodyMeshes || []) {
      const d = m.morphTargetDictionary; if (!d) continue;
      if (d.Female !== undefined) m.morphTargetInfluences[d.Female] = fem;
      if (d.Heavy !== undefined) m.morphTargetInfluences[d.Heavy] = heavy;
      if (d.Thin !== undefined) m.morphTargetInfluences[d.Thin] = thin;
    }
    this.pose.scale.setScalar(1 + L.height * 0.035);
  }

  /** Carry something (just 'mug' for now) for a while, or null to put it down. */
  hold(kind, seconds = 120) {
    this.holding = kind; this.holdLeft = kind ? seconds : 0;
    this.mug.visible = kind === 'mug' || kind === 'joint'; this.phone.visible = kind === 'phone';
    for (const c of this.mug.children) c.visible = kind === 'joint' ? c === this.joint : c !== this.joint;
  }

  setName(name) { this.name = name; this.drawName(); }
  /** A title worn under the name (see trophies.js). */
  setTitle(title) { if (title !== this.title) { this.title = title; this.drawName(); } }
  placeLabels() {
    if (!this.label) return;
    this.label.position.y = LABEL_Y + (this.lift || 0) + (this.title ? 0.05 : 0);
    this.bubble.position.y = LABEL_Y + 0.27 + (this.lift || 0) + (this.title ? 0.05 : 0);
    this.bubbleEl.style.translate = this.title ? '0 -16px' : ''; // clear of the second line, however far away you are
  }
  drawName() {
    this.placeLabels();
    this.nameEl.textContent = this.name + (this.fx ? ' ' + this.fx.map(e => EFFECTS[e].icon).join('') : ''); // (what they're on, while it lasts)
    if (this.title) { const t = document.createElement('small'); t.textContent = this.title; this.nameEl.append(t); }
  }

  setLook(look) {
    this.look = sanitizeLook(look);
    if (this.look.suit) Object.assign(this.look, { top: 2, bottom: 0, shoes: 2 }); // (the dead man's suit: an open jacket, plain trousers and his shoes)
    this.m.skin.color.set(PALETTE.skin[this.look.skin]);
    this.m.hair.color.set(PALETTE.hair[this.look.hair]);
    this.m.shirt.color.set(this.look.suit ? SUIT.cloth : PALETTE.shirt[this.look.shirt]);
    this.m.pants.color.set(this.look.suit ? SUIT.cloth : PALETTE.pants[this.look.pants]);
    this.m.inner.color.set(this.look.suit ? SUIT.shirt : PALETTE.shirt[this.look.inner]);
    this.m.shoe.color.set(this.look.suit ? SUIT.shoes : PALETTE.shoes[this.look.shoeColor]);
    this.applyShape(); this.paintBody();
    this.buildClothes();
    this.buildGear();
    this.hairGroup.clear();
    const add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, this.m.hair); m.position.set(x, y, z); m.castShadow = true; this.hairGroup.add(m); return m; };
    const dome = new THREE.SphereGeometry(0.205, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    this.showKit();
    switch (this.kit?.hair[this.look.style] ? -1 : this.look.style) {
      case 0: add(dome, 0, 0.2, -0.01); add(new THREE.BoxGeometry(0.34, 0.14, 0.1), 0, 0.17, -0.13); break;
      case 1: add(dome, 0, 0.2, -0.01); add(new THREE.BoxGeometry(0.38, 0.4, 0.12), 0, 0.08, -0.13); break;
      case 2: add(dome, 0, 0.2, -0.01); add(new THREE.SphereGeometry(0.1, 10, 8), 0, 0.4, -0.08); break;
      case 3: for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        add(new THREE.IcosahedronGeometry(0.085, 0), Math.sin(a) * 0.15, 0.3 + (i % 2) * 0.04, Math.cos(a) * 0.12 - 0.04);
      } add(new THREE.IcosahedronGeometry(0.1, 0), 0, 0.37, -0.03); break;
      case 4: add(dome, 0, 0.2, -0.01); add(new THREE.SphereGeometry(0.06, 10, 8), 0, 0.24, -0.2);
        add(new THREE.SphereGeometry(0.07, 10, 8), 0, 0.12, -0.24).scale.set(0.8, 1.6, 0.8); break;
      case 5: add(new THREE.SphereGeometry(0.197, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), 0, 0.185, -0.005); break;
    }
    if (this.fitted) for (const m of this.hairGroup.children) m.position.y += 0.05; // (clear of the bigger eyes)
    // Everything that moves together is drawn together: 3 days of stubble alone was 26 things to draw
    for (const o of this.skull.children) o.geometry.dispose();
    this.skull.clear();
    const onHead = [...this.headParts, ...this.hairGroup.children, ...this.gear.children]; if (onHead.length) this.skull.add(...onHead);
    for (const g of [this.skull, this.clothes, ...this.legWear, ...this.armWear]) fuse(g);
    this.shadowFromBody();
  }
  /** Only the body throws a sun shadow: hair, hats, glasses and clothes details don't change its shape much from
   *  up here, and each one is drawn again into the shadow map every frame. (Before the body loads, all of it does.) */
  shadowFromBody() {
    if (!this.body) return;
    this.root.traverse(o => { if (o.isMesh) o.castShadow = this.bodyMeshes.includes(o); });
  }

  /** Rough size of the torso at a height (world y), for this body shape: [half width, front depth]. Mirrors make_character.py. */
  torsoAt(y) {
    const L = this.look, f = L.form === 1 ? 1 : 0, h = Math.max(0, L.build) / 2, t = Math.max(0, -L.build) / 2;
    const R = (b, fe, he, th) => b + (fe - b) * f + (he - b) * h + (th - b) * t;
    if (this.fitted) { // the newer body (raycast off its shapes): y, half width, front depth
      const rows = [[0.66, R(0.102, 0.112, 0.135, 0.088), R(0.056, 0.056, 0.104, 0.046)], [0.8, R(0.095, 0.087, 0.142, 0.079), R(0.069, 0.075, 0.152, 0.057)],
        [0.87, R(0.091, 0.089, 0.131, 0.076), R(0.063, 0.089, 0.12, 0.052)], [0.95, R(0.09, 0.085, 0.124, 0.076), R(0.057, 0.066, 0.088, 0.046)],
        [1.04, R(0.107, 0.096, 0.142, 0.09), R(0.042, 0.042, 0.061, 0.035)]];
      let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++;
      const [y0, w0, d0] = rows[i], [y1, w1, d1] = rows[i + 1], k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
      return [w0 + (w1 - w0) * k, d0 + (d1 - d0) * k];
    }
    const rows = [ // y, half width, depth, forward offset
      [0.66, R(0.118, 0.132, 0.15, 0.1), R(0.088, 0.095, 0.125, 0.075), 0],
      [0.80, R(0.104, 0.09, 0.16, 0.088), R(0.08, 0.072, 0.15, 0.068), 0.035 * h * 0.6],
      [0.95, R(0.118, 0.108, 0.162, 0.1), R(0.085, 0.098, 0.125, 0.072), 0.035 * h * 0.3 + 0.008 * f],
      [1.04, R(0.112, 0.096, 0.148, 0.096), R(0.072, 0.07, 0.098, 0.062), 0],
    ];
    let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++;
    const [y0, w0, d0, o0] = rows[i], [y1, w1, d1, o1] = rows[i + 1], k = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
    return [(w0 + (w1 - w0) * k) * 0.93, (d0 + (d1 - d0) * k + o0 + (o1 - o0) * k) * 0.93];
  }

  /** Pockets, open fronts, cuffs and soles: small pieces on top of the body. */
  buildClothes() {
    for (const g of [this.clothes, ...this.legWear, ...this.armWear]) { for (const o of g.children) o.geometry.dispose(); g.clear(); }
    const L = this.look, top = CLOTHES.top[L.top], bottom = CLOTHES.bottom[L.bottom], shoe = CLOTHES.shoes[L.shoes];
    const mk = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const shirt = this.m.shirt, dark = std(new THREE.Color(PALETTE.shirt[L.shirt]).multiplyScalar(0.72).getStyle());
    const arm = L.build > 0 ? 1 + L.build * 0.17 : 1 + L.build * 0.1, leg = L.build > 0 ? 1 + L.build * 0.16 : 1 + L.build * 0.09;
    const HIP = 0.6;
    if (this.costume === 'police') { // hi-vis over the uniform, with the reflective bands
      const vis = std('#d4ec3a'), band = toon({ color: '#d8dde4', metalness: 0.5, roughness: 0.35 });
      for (let y = 0.7; y < 1.02; y += 0.064) {
        const [w, d] = this.torsoAt(y + 0.032), r = mk(this.clothes, new THREE.CylinderGeometry(1, 1, 0.066, 20, 1, true), vis, 0, y + 0.032 - HIP, 0);
        r.scale.set(w * 1.14 + 0.006, 1, d * 1.2 + 0.006); r.material.side = THREE.DoubleSide;
      }
      for (const y of [0.76, 0.86]) { const [w, d] = this.torsoAt(y), r = mk(this.clothes, new THREE.CylinderGeometry(1, 1, 0.022, 20, 1, true), band, 0, y - HIP, 0); r.scale.set(w * 1.17 + 0.008, 1, d * 1.24 + 0.008); }
      const [w, d] = this.torsoAt(0.93); mk(this.clothes, new THREE.BoxGeometry(0.05, 0.022, 0.008), std('#1d2740'), w * 0.4, 0.93 - HIP, d * 1.2 + 0.012); // POLICE, on the chest (near enough)
    }
    if (L.suit) { // his tie, down the front of the shirt, with a knot at the collar
      const tie = std(SUIT.tie), pos = [], idx = [], NY = 8;
      for (let j = 0; j <= NY; j++) {
        const y = 1.02 - (1.02 - 0.76) * j / NY, [w, d] = this.torsoAt(y), half = 0.012 + 0.014 * j / NY;
        for (const x of [-half, half]) pos.push(x, y - HIP, d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + 0.01);
      }
      pos.push(0, 0.74 - HIP, this.torsoAt(0.76)[1] + 0.01); // (the point)
      for (let j = 0; j < NY; j++) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      idx.push(NY * 2, NY * 2 + 2, NY * 2 + 1);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = mk(this.clothes, g, tie, 0, 0, 0); m.material = tie.clone(); m.material.side = THREE.DoubleSide;
      const [, dk] = this.torsoAt(1.03); mk(this.clothes, new THREE.BoxGeometry(0.03, 0.026, 0.02), tie, 0, 1.03 - HIP, dk + 0.012);
    }
    const H = this.handClothes || {}; // (the hand-made clothes bring their own open fronts, pockets, cuffs and boots)
    if (top.open && !H.top) {
      // the undershirt showing down the open front, following the belly
      // a smooth strip hugging the curve of the chest and belly (cross-section ≈ ellipse)
      const pos = [], idx = [], NX = 5, NY = 12, half = 0.04;
      for (let j = 0; j <= NY; j++) {
        const y = 0.68 + (1.035 - 0.68) * j / NY, [w, d] = this.torsoAt(y);
        for (let i = 0; i <= NX; i++) {
          const x = -half + 2 * half * i / NX;
          pos.push(x, y - HIP, d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + 0.004);
        }
      }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      mk(this.clothes, g, this.m.inner, 0, 0, 0);
      if (!top.pockets) for (let y = 0.74; y < 1.0; y += 0.07) { const [, d] = this.torsoAt(y); mk(this.clothes, new THREE.SphereGeometry(0.008, 6, 4), dark, 0.048, y - HIP, d + 0.006); }
    }
    if (top.pockets && !H.top) {
      const [w, d] = this.torsoAt(0.93);
      for (const x of [-1, 1]) {
        mk(this.clothes, new THREE.BoxGeometry(0.055, 0.05, 0.01), dark, x * w * 0.45, 0.92 - HIP, d * 0.96 + 0.004);
        mk(this.clothes, new THREE.BoxGeometry(0.06, 0.014, 0.014), dark, x * w * 0.45, 0.95 - HIP, d * 0.96 + 0.008);
      }
    }
    // hem band at the waist (sweater, cardigan), rolled-up or ribbed cuffs on the sleeves. (The hand-made clothes on
    // the jointed body have their own hem, cuffs and soles.)
    if (!top.pockets && !this.jointed) {
      const [w, d] = this.torsoAt(0.69);
      const hem = mk(this.clothes, new THREE.CylinderGeometry(1, 1, 0.04, 20, 1, true), dark, 0, 0.69 - HIP, 0.0); hem.scale.set(w * 1.06, 1, d * 1.08);
    }
    const cuffY = top.rolled ? -0.32 : -0.43, cuffR = (top.rolled ? 0.04 : 0.033) * arm * (this.fitted ? 0.85 : 1);
    if (!this.jointed) for (const g of this.armWear) mk(g, new THREE.CylinderGeometry(cuffR, cuffR, top.rolled ? 0.06 : 0.035, 12), dark, 0.008, cuffY, 0);
    // trousers: rolled cuffs; shoes: soles, boot tops
    for (const g of this.legWear) {
      if (bottom.cuffs && !H.bottom) mk(g, new THREE.CylinderGeometry(0.043 * leg, 0.043 * leg, 0.04, 12), std(new THREE.Color(PALETTE.pants[L.pants]).multiplyScalar(0.8).getStyle()), 0, -0.47, 0);
      if (shoe.boots && !H.shoes) mk(g, new THREE.CylinderGeometry(0.042, 0.045, 0.1, 12), this.m.shoe, 0, -0.5, 0.0);
      if (!this.jointed) mk(g, new THREE.BoxGeometry(0.085, 0.022, 0.2), shoe.boots ? std('#2b2420') : shoe.low ? std('#4a3426') : std('#ece6da'), 0, -0.588, 0.045);
    }
  }

  /** A uniform that isn't in the wardrobe shop ('police': Officer Dunk's helmet and hi-vis vest). */
  setCostume(c) { this.costume = c || null; this.setLook(this.look); }
  buildGear() {
    this.gear.clear();
    const L = this.look;
    const lift = L.hat || this.costume === 'police' ? 0.18 : 0;
    this.lift = lift * HEAD; this.placeLabels();
    const add = (geo, color, x, y, z, opts = {}) => {
      const m = new THREE.Mesh(geo, toon({ color, roughness: opts.rough ?? 0.7, metalness: opts.metal ?? 0, flatShading: true, transparent: !!opts.opacity, opacity: opts.opacity ?? 1 }));
      m.position.set(x, y, z); if (opts.rx) m.rotation.x = opts.rx; m.castShadow = true; this.gear.add(m); return m;
    };
    switch (this.kit?.hats[L.hat] ? -1 : L.hat) { // (the newer body brings its own hats: see fitKit)
      case 1: add(new THREE.CylinderGeometry(0.2, 0.215, 0.12, 14), '#d64545', 0, 0.36, 0); add(new THREE.BoxGeometry(0.24, 0.025, 0.18), '#d64545', 0, 0.31, 0.19); break;
      case 2: { // slouchy knit beanie with a rolled cuff, worn far back like it's been on for three days
        const top = add(new THREE.SphereGeometry(0.218, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), '#5d6b62', 0, 0.21, -0.02);
        top.scale.set(1, 1.2, 1.05); top.rotation.x = -0.25;
        add(new THREE.CylinderGeometry(0.212, 0.216, 0.075, 18, 1, true), '#4e5a52', 0, 0.225, -0.005, { rx: -0.12 });
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(new THREE.BoxGeometry(0.012, 0.07, 0.01), '#44503f', Math.sin(a) * 0.218, 0.225, Math.cos(a) * 0.218 - 0.005, { rx: -0.12 }).rotation.y = a; }
        break;
      }
      case 3: add(new THREE.CylinderGeometry(0.38, 0.38, 0.025, 20), '#8a5a2b', 0, 0.33, 0); add(new THREE.CylinderGeometry(0.15, 0.19, 0.2, 12), '#8a5a2b', 0, 0.44, 0); break;
      case 4: add(new THREE.ConeGeometry(0.12, 0.32, 12), '#ff5da2', 0, 0.5, 0, { rx: -0.15 }); add(new THREE.SphereGeometry(0.04, 6, 4), '#ffd23f', 0, 0.67, -0.03); break;
      case 5: add(new THREE.ConeGeometry(0.21, 0.26, 7), '#c9ced6', 0, 0.48, 0, { metal: 0.9, rough: 0.25 }); break;
      case 6: add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10, 1, true), '#f2c230', 0, 0.42, 0, { metal: 0.8, rough: 0.3 });
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(new THREE.ConeGeometry(0.035, 0.08, 4), '#f2c230', Math.sin(a) * 0.16, 0.5, Math.cos(a) * 0.16, { metal: 0.8, rough: 0.3 }); }
        break;
    }
    if (this.costume === 'police') { // a proper bobby's helmet: tall, navy, a silver badge on the front and a knob on top
      const navy = '#1d2740', silver = { metal: 0.85, rough: 0.3 };
      add(new THREE.CylinderGeometry(0.222, 0.222, 0.014, 18), navy, 0, 0.27, 0);
      add(new THREE.CylinderGeometry(0.198, 0.204, 0.06, 18), navy, 0, 0.3, 0);
      add(new THREE.SphereGeometry(0.198, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), navy, 0, 0.325, 0).scale.set(1, 1.2, 1.05);
      add(new THREE.CylinderGeometry(0.02, 0.026, 0.03, 10), '#c9ced6', 0, 0.56, 0, silver);
      add(new THREE.SphereGeometry(0.02, 10, 6), '#c9ced6', 0, 0.58, 0, silver);
      const badge = add(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 8), '#c9ced6', 0, 0.39, 0.2, silver); badge.rotation.x = Math.PI / 2 - 0.35;
      add(new THREE.BoxGeometry(0.022, 0.022, 0.01), '#2e6fd8', 0, 0.39, 0.207).rotation.x = -0.35;
    }
    if (this.fitted) for (const m of this.gear.children) m.position.y += 0.05; // (hats up with the hair: see setLook)
    switch (L.glasses) {
      case 1: add(new THREE.BoxGeometry(0.3, 0.085, 0.03), '#111', 0, 0.18, 0.2, { rough: 0.2 }); break;
      case 2: for (const x of [-0.065, 0.065]) add(new THREE.BoxGeometry(0.1, 0.08, 0.015), '#dfefff', x, 0.19, 0.19, { opacity: 0.55 });
        add(new THREE.BoxGeometry(0.24, 0.015, 0.02), '#222', 0, 0.23, 0.19); break;
    }
    if (L.earrings) for (const x of [-0.172, 0.172]) add(new THREE.TorusGeometry(0.028, 0.006, 6, 14), '#d9a441', x, 0.1, 0.0, { metal: 0.6, rough: 0.35 }).rotation.y = Math.PI / 2;
    const hair = PALETTE.hair[L.hair], faceFrom = this.gear.children.length;
    switch (this.kit?.face[L.face] ? -1 : L.face) { // (hand-made ones on the newer body: see fitKit)
      case 1: add(new THREE.BoxGeometry(0.15, 0.035, 0.03), hair, 0, 0.128, 0.185); break;
      case 2: add(new THREE.BoxGeometry(0.27, 0.16, 0.12), hair, 0, 0.07, 0.11); break;
      case 3: for (let i = 0; i < 26; i++) { // three days of not bothering
        const a = -1.1 + (i % 13) / 12 * 2.2, y = i < 13 ? 0.06 : 0.1;
        add(new THREE.SphereGeometry(0.006, 4, 3), hair, Math.sin(a) * 0.168, y + Math.cos(a * 2) * 0.01, Math.cos(a) * 0.168);
      } break;
    }
    // the newer head's nose sits lower and its jaw is narrower: facial hair goes under the nose
    if (this.fitted) for (const m of this.gear.children.slice(faceFrom)) { m.position.y -= L.face === 1 ? 0.045 : 0.065; m.position.x *= 0.85; }
  }

  /** Walk along world-space points. */
  setPath(points, onArrive) {
    // points carry their height (upper floors, stairs); the avatar follows it along the way
    this.path = points.map(p => p.clone ? p.clone() : new THREE.Vector3(p[0], p[2] || 0, p[1]));
    this.onArrive = onArrive || null;
    if (this.path.length) this.root.position.y = Math.round(this.root.position.y / LEVEL_H) * LEVEL_H; // off the sofa, onto the floor
    this.anim = 'walk'; this.act = null; this.activity = null;
    if (!this.path.length) { this.anim = 'idle'; const cb = this.onArrive; this.onArrive = null; cb && cb(); }
  }

  /** The face for now: what you're doing beats how you feel (mood: 'deadpan', 'smile', 'sad'... set from outside). */
  updateFace(dt, t, blinking) {
    let id = ANIM_FACE[this.anim] || this.mood;
    const act = this.act || '';
    for (const [re, f] of ACT_FACE) if (re.test(act)) { id = f; break; }
    if (this.anim === 'sleep') id = 'asleep';
    if (id === 'talk' && Math.sin(t * 13) < 0) id = FACES[this.mood] ? this.mood : 'deadpan'; // (yap yap)
    const f = FACES[id] || FACES.deadpan;
    if (this.faceNow !== f.mouth) { for (const [k, m] of Object.entries(this.mouths)) m.visible = k === f.mouth || (k === 'teeth' && f.mouth === 'grin'); this.faceNow = f.mouth; }
    const k = 1 - Math.exp(-dt * 10);
    for (const b of this.brows) {
      b.position.y += (this.browY + f.raise - b.position.y) * k;
      b.rotation.z += (-b.userData.sx * f.tilt - b.rotation.z) * k;
    }
    const shut = blinking || f.shut;
    if (this.blinks) for (const [m, i] of this.blinks) m.morphTargetInfluences[i] = shut ? 1 : 0;
    else this.eyes.scale.y = shut ? 0.12 : 1;
  }

  /** Snap into a pose (sitting, sleeping, ...). */
  setPose(pos, yaw, anim, act = null, icon = null) {
    this.path = []; this.onArrive = null;
    this.root.position.copy(pos);
    this.targetYaw = yaw; this.root.rotation.y = yaw;
    this.anim = anim; this.act = act; this.activity = icon;
  }

  /** Gone for good: out of the scene, along with the name tag and bubble (those are page elements). */
  leave(scene) {
    scene.remove(this.root);
    this.root.traverse(o => o.isMesh && o.geometry?.dispose?.());
    this.label?.element?.remove(); this.bubble?.element?.remove();
  }

  /** Under the influence of something from the mixing table (see farm.js), for a while. */
  setFx(v, seconds = 1e6) { const l = fxList(v); this.fx = l.length ? l : null; this.fxLook = fxLook(l); this.fxUntil = performance.now() + seconds * 1000; this.drawName(); }

  faceTowards(v) {
    const p = this.root.position;
    if (Math.hypot(v.x - p.x, v.z - p.z) > 0.01) this.targetYaw = Math.atan2(v.x - p.x, v.z - p.z);
  }

  /**
   * A speech/thought bubble. Text stays up long enough to read (about 2s plus 70ms a letter), and a new
   * line waits its turn instead of wiping one that's still being read.
   * `beat`: ms to wait first (a reaction: give the thing that set it off a moment to land). Nothing else talks over it meanwhile.
   */
  showBubble(text, ms = 4000, isText = false, beat = 0) {
    const now = performance.now();
    if (beat > 0 && isText) {
      if (now >= this.readUntil && !floorBusy(this, now, true) && !this.bubbleQueue.length) this.readUntil = now + beat; // (holds the line: the queue below shows it when the beat's up)
      if (text !== this.bubbleText && !this.bubbleQueue.some(b => b.text === text)) {
        this.bubbleQueue.push({ text, ms, isText, polite: true, born: now }); // (after whoever's talking nearby, if anyone: a few seconds at most)
        if (this.bubbleQueue.length > 2) this.bubbleQueue.shift();
      }
      this.onSay?.(text, ms, isText);
      return;
    }
    this.onSay?.(text, ms, isText); // (a non-player whose words other players should see too)
    if (isText) ms = Math.min(18000, Math.max(ms * 1.5, 3000 + String(text).length * 100)); // (time to read it on a phone)
    if (isText && (now < this.readUntil || floorBusy(this, now))) {
      if (text !== this.bubbleText && !this.bubbleQueue.some(b => b.text === text)) {
        this.bubbleQueue.push({ text, ms, isText });
        if (this.bubbleQueue.length > 2) this.bubbleQueue.shift(); // only the latest couple: stale chatter isn't worth the wait
      }
      return;
    }
    this.bubbleEl.textContent = this.bubbleText = text; // (kept: the page swaps emojis in it for drawn icons)
    this.bubbleEl.className = 'bubble' + (isText ? ' text' : '');
    this.bubbleUntil = now + ms;
    this.readUntil = isText ? now + Math.min(ms, 2500 + String(text).length * 75) : 0; // the bit nobody may interrupt
  }

  update(dt) {
    this.t += dt;
    const t = this.t;
    if ((this.anim === 'shower') !== !!this.bare) this.setBare(this.anim === 'shower'); // (nobody showers in their clothes)

    // Movement
    if (this.path.length) {
      const tgt = this.path[0], p = this.root.position;
      const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz), step = this.speed * dt;
      if (d <= step) {
        p.x = tgt.x; p.z = tgt.z; p.y = tgt.y; this.path.shift();
        if (!this.path.length) { this.anim = 'idle'; const cb = this.onArrive; this.onArrive = null; cb && cb(); }
      } else {
        p.x += dx / d * step; p.z += dz / d * step; p.y += (tgt.y - p.y) * step / d;
        this.targetYaw = Math.atan2(dx, dz);
      }
    }
    this.root.rotation.y += wrap(this.targetYaw - this.root.rotation.y) * Math.min(1, dt * 12);
    // 'away' = at work, off the lot
    const away = this.anim === 'away';
    if (this.root.visible === away) { this.root.visible = !away; this.label.visible = this.bubble.visible = !away; }

    // Bubble: timed message first, otherwise the current activity icon
    const now = performance.now();
    if (this.bubbleQueue.length && now >= this.readUntil && !floorBusy(this, now, this.bubbleQueue[0].polite && now - this.bubbleQueue[0].born < 8000)) { const b = this.bubbleQueue.shift(); this.readUntil = 0; const say = this.onSay; this.onSay = null; this.showBubble(b.text, b.ms, b.isText); this.onSay = say; }
    if (now < this.bubbleUntil) { /* keep */ }
    else if (this.activity) { if (this.bubbleText !== this.activity || this.bubbleEl.className !== 'bubble activity') { this.bubbleEl.textContent = this.bubbleText = this.activity; this.bubbleEl.className = 'bubble activity'; } }
    else if (!this.bubbleEl.classList.contains('hidden')) this.bubbleEl.classList.add('hidden'); // (keeps its size while it fades)

    // Particles: green clouds while farting, hearts while WooHoo-ing, tears while crying
    // (and whatever they've taken: steam off the Spicy, hearts off the Loved-up, a cloud round the Stinky...)
    let emit = { fart: ['#9bc53d', 0.07, 0.35, -0.25], woohoo: ['#ff5d8f', 0.12, 1.0], kiss: ['#ff8fb1', 0.3, 1.5], cry: ['#6fb7ff', 0.12, 1.25] }[this.anim];
    if (!emit && this.holding === 'joint') emit = ['#e8e4dc', this.sipAt < 0 ? 0.12 : 0.5, ['sit', 'lounge'].includes(this.anim) ? 1.15 : 1.5]; // (a wisp off the end, and a big cloud after a drag)
    const fxPuffs = this.fx ? this.fx.map(e => EFFECTS[e].puff).filter(Boolean) : [];
    if (!emit && fxPuffs.length) emit = fxPuffs[Math.floor(t * 2) % fxPuffs.length];
    this.puffTimer -= dt;
    if (emit && this.root.visible && this.puffTimer <= 0) {
      this.puffTimer = emit[1];
      const color = emit[0] === 'rainbow' ? new THREE.Color().setHSL(Math.random(), 0.8, 0.65) : emit[0];
      const m = new THREE.Mesh(PUFF_GEO, noOutline(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false })));
      const back = emit[3] ?? 0.1, fart = back < 0;
      m.position.set((Math.random() - 0.5) * (fart ? 0.25 : 0.4), emit[2] + Math.random() * 0.1, back);
      m.scale.setScalar(fart ? 0.6 + Math.random() * 0.6 : 0.35);
      m.userData.v = fart ? -0.35 : 0;
      this.root.add(m); this.puffs.push(m);
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const m = this.puffs[i];
      m.position.y += dt * (this.anim === 'cry' ? -0.5 : 0.45); m.position.z += dt * m.userData.v;
      m.scale.multiplyScalar(1 + dt * 0.8);
      m.material.opacity -= dt * 0.6;
      if (m.material.opacity <= 0) { this.root.remove(m); m.material.dispose(); this.puffs.splice(i, 1); }
    }

    // Procedural animation
    // default posture: slouched, head poking forward, arms hanging a bit loose
    let lL = 0, lR = 0, aL = 0.05, aR = 0.05, aLz = -0.12, aRz = 0.12, bob = 0, lie = 0, headX = -0.12, spin = 0, lean = 0.12;
    // Steps keep up with how fast you're actually going (the cycle's made for 2.6 m/s walking, 4.2 running): slower
    // people take slower AND shorter steps, so the feet don't slide
    const pace = this.speed / (this.anim === 'run' ? 4.2 : 2.6), rate = Math.min(1.6, Math.max(0.4, Math.sqrt(pace))), amp = Math.min(1.3, Math.max(0.35, pace / rate));
    this.stepT = (this.stepT || 0) + dt * rate;
    const st = this.stepT, s = Math.sin(st * 10);
    switch (this.anim) {
      case 'run': { const r = Math.sin(st * 16) * amp; lL = r * 0.8; lR = -r * 0.8; aL = -r * 0.7 - 0.3; aR = r * 0.7 - 0.3; bob = Math.abs(Math.cos(st * 16)) * 0.06 * amp; break; }
      case 'walk': lL = s * 0.6 * amp; lR = -lL; aL = -s * 0.6 * amp; aR = -aL; bob = Math.abs(Math.cos(st * 10)) * 0.035 * amp; spin = Math.sin(st * 5) * 0.08; break;
      case 'idle': bob = Math.sin(t * 2) * 0.006; spin = Math.sin(t * 0.7) * 0.06; headX = -0.12 + Math.sin(t * 1.3) * 0.04; break;
      case 'sit': case 'lounge': lL = lR = -1.5; aL = aR = -0.35; bob = SEAT_DROP + (this.jointed ? SEAT_UP : 0); break;
      case 'sitwork': lL = lR = -1.5; bob = SEAT_DROP + (this.jointed ? SEAT_UP : 0); aL = -1.15 + Math.sin(t * 16) * 0.07; aR = -1.15 + Math.sin(t * 16 + 1.3) * 0.07; break;
      case 'sleep': lie = -Math.PI / 2; aLz = -0.1; aRz = 0.1; break;
      case 'use': aL = -1.1 + Math.sin(t * 6) * 0.18; aR = -1.1 + Math.sin(t * 6 + 2) * 0.18; break;
      case 'read': aL = aR = -1.2; aLz = 0.3; aRz = -0.3; headX = 0.3; break;
      case 'dance': {
        const d = t * 7; bob = Math.abs(Math.sin(d)) * 0.1;
        aL = -2.5 + Math.sin(d) * 0.5; aR = -2.5 - Math.sin(d) * 0.5; lL = Math.sin(d) * 0.3; lR = -lL; spin = Math.sin(t * 3) * 0.5; break;
      }
      case 'shower': aL = -2.8 + Math.sin(t * 9) * 0.25; aR = -2.8 + Math.sin(t * 9 + 1) * 0.25; headX = -0.2; break;
      case 'wave': aRz = 2.6 + Math.sin(t * 12) * 0.35; break;
      case 'chat': aL = -0.5 + Math.sin(t * 4) * 0.3; aR = -0.3 + Math.sin(t * 5 + 1) * 0.4; headX = Math.sin(t * 3) * 0.1; break;
      case 'hug': aL = aR = -1.45; aLz = 0.45; aRz = -0.45; break;
      case 'twerk': { const w = Math.sin(t * 18); lean = 0.55; lL = lR = 0.35; aL = aR = -1.2; bob = Math.abs(w) * 0.07; spin = Math.PI + w * 0.12; break; }
      case 'fart': lean = 0.6; aL = aR = -0.4; lL = -0.25 + Math.sin(t * 20) * 0.05; break;
      case 'slap': aR = -1.6; aRz = 1.4 * (0.5 + 0.5 * Math.sin(t * 9)); break;
      case 'kiss': lean = 0.22; aL = aR = -1.3; aLz = 0.5; aRz = -0.5; headX = 0.15; break;
      case 'woohoo': lie = -Math.PI / 2; bob = Math.abs(Math.sin(t * 9)) * 0.08; aLz = -0.6; aRz = 0.6; break;
      case 'cry': aL = aR = -2.3; aLz = 0.6; aRz = -0.6; headX = 0.45; bob = Math.sin(t * 14) * 0.01; break;
      case 'flex': aL = aR = -1.55; aLz = -1.5; aRz = 1.5; bob = Math.sin(t * 3) * 0.01; headX = -0.15; break;
    }
    // the newer body has elbows and knees: bend them, and hold the arms more naturally where they bend
    let eL = -0.15, eR = -0.15, kL = 0.04, kR = 0.04;
    if (this.jointed) {
      const c = Math.cos(st * 10);
      switch (this.anim) {
        // (on the way forward the thigh comes up too, so the foot lifts clear instead of skimming the ground)
        case 'run': { const rc = Math.cos(st * 16); kL = 0.25 + Math.max(0, -rc) * 1.3 * amp; kR = 0.25 + Math.max(0, rc) * 1.3 * amp; lL -= Math.max(0, -rc) * 0.45 * amp; lR -= Math.max(0, rc) * 0.45 * amp; eL = eR = -1.4; break; }
        case 'walk': kL = 0.08 + Math.max(0, -c) * 1.0 * amp; kR = 0.08 + Math.max(0, c) * 1.0 * amp; lL -= Math.max(0, -c) * 0.42 * amp; lR -= Math.max(0, c) * 0.42 * amp; eL = -0.2 - Math.max(0, s) * 0.35 * amp; eR = -0.2 - Math.max(0, -s) * 0.35 * amp; break;
        case 'sit': kL = kR = 1.35; lean = -0.06; headX = 0; aL = aR = -0.5; aLz = -0.04; aRz = 0.04; eL = eR = -0.45; break; // (hands on the thighs)
        case 'lounge': kL = kR = 0.85; lean = -0.62; headX = 0.45; aL = aR = 0.1; aLz = -0.14; aRz = 0.14; eL = eR = -0.3; break; // (sofas: sunk back into it, looking at the telly)
        case 'sitwork': aL = -0.7 + Math.sin(t * 16) * 0.05; aR = -0.7 + Math.sin(t * 16 + 1.3) * 0.05; kL = kR = 1.35;
          eL = -0.8 + Math.sin(t * 16) * 0.06; eR = -0.8 + Math.sin(t * 16 + 1.3) * 0.06; break;
        case 'sleep': kL = 0.25; kR = 0.1; eL = eR = -0.4; break;
        case 'use': aL = -0.7 + Math.sin(t * 6) * 0.18; aR = -0.7 + Math.sin(t * 6 + 2) * 0.18; eL = eR = -0.7; break;
        case 'read': aL = aR = -0.5; eL = eR = -1.3; break;
        case 'dance': { const d = Math.sin(t * 7); eL = -0.9 + d * 0.5; eR = -0.9 - d * 0.5; kL = 0.15 + Math.max(0, d) * 0.4; kR = 0.15 + Math.max(0, -d) * 0.4; break; }
        case 'shower': eL = eR = -1.3; break;
        case 'wave': aRz = 2.4; eR = -0.6 + Math.sin(t * 12) * 0.45; break;
        case 'chat': aL = -0.3 + Math.sin(t * 4) * 0.2; aR = -0.2 + Math.sin(t * 5 + 1) * 0.3; eL = -0.9 + Math.sin(t * 4) * 0.3; eR = -0.7 + Math.sin(t * 5 + 1) * 0.4; break;
        case 'hug': eL = eR = -0.9; break;
        case 'twerk': lL = lR = -0.35; kL = kR = 0.8; aL = aR = -0.9; eL = eR = -0.6; bob -= 0.05; break;
        case 'fart': kL = 0.5; kR = 0.2; eL = eR = -0.5; break;
        case 'slap': eR = -0.3 * (0.5 - 0.5 * Math.sin(t * 9)); break;
        case 'kiss': eL = eR = -0.8; break;
        case 'woohoo': kL = kR = 0.5; eL = eR = -0.6; break;
        case 'cry': aL = aR = -0.9; aLz = 0.35; aRz = -0.35; eL = eR = -2.0; break;
        case 'flex': eL = eR = -1.7 + Math.sin(t * 3) * 0.15; break;
      }
    }
    // Little deadpan habits, only when standing around: slow blinks, the occasional big sigh, zoning out
    const idle = this.anim === 'idle' && !this.path.length;
    this.blinkAt -= dt;
    const blinking = this.blinkAt < 0;
    if (this.blinkAt < -0.16) this.blinkAt = 2.5 + Math.random() * 4;
    this.updateFace(dt, t, blinking);
    if (idle) {
      this.sighAt -= dt;
      if (this.sighAt < 0) { this.sighAt = 14 + Math.random() * 16; this.sighT = 0; }
    }
    if (this.sighT >= 0) {
      this.sighT += dt;
      const st = this.sighT;
      if (st < 0.7) { lean = 0.02; headX = -0.3; bob += st * 0.03; aLz = -0.2; aRz = 0.2; eL = eR = -0.3; } // breathe in...
      else if (st < 1.8) { lean = 0.3; headX = 0.35; aL = aR = 0.12; }                        // ...and deflate
      if (st > 1.8 || !idle) this.sighT = -1;
    } else if (idle && Math.sin(t * 0.21) > 0.93) { spin = 0; headX = -0.02; }               // staring into the middle distance

    // Holding a coffee: arm bent, the odd sip
    if (this.holding) {
      this.holdLeft -= dt;
      if (this.holdLeft <= 0 || ['sleep', 'shower', 'woohoo', 'dance', 'twerk', 'run', 'away'].includes(this.anim)) this.hold(null);
    }
    if (this.holding === 'phone' && ['idle', 'walk', 'chat', 'sit', 'lounge'].includes(this.anim)) { aR = this.jointed ? -0.75 : -1.6; eR = -1.6; aRz = 0.35; headX = 0.3; } // (looking down at it)
    else if ((this.holding === 'mug' || this.holding === 'joint') && ['idle', 'walk', 'chat', 'sit', 'lounge'].includes(this.anim)) {
      aR = this.jointed ? -0.25 : -0.75; aRz = 0.05; eR = -1.3;
      this.sipAt -= dt;
      if (this.sipAt < 0) { aR = this.jointed ? -0.9 : -2.05; eR = -1.9; aRz = 0.45; headX = -0.25; if (this.sipAt < -1.1) this.sipAt = 5 + Math.random() * 5; }
    }

    const k = 1 - Math.exp(-dt * 14);
    const lerp = (o, prop, v) => { o.rotation[prop] += (v - o.rotation[prop]) * k; };
    lerp(this.legL, 'x', lL); lerp(this.legR, 'x', lR);
    lerp(this.armL, 'x', aL); lerp(this.armR, 'x', aR);
    lerp(this.armL, 'z', aLz); lerp(this.armR, 'z', aRz);
    lerp(this.foreL, 'x', eL); lerp(this.foreR, 'x', eR); lerp(this.shinL, 'x', kL); lerp(this.shinR, 'x', kR);
    if (this.mug.parent === this.foreR) this.mug.rotation.x = -(this.armR.rotation.x + this.foreR.rotation.x) * (this.sipAt < 0 ? 0.55 : 1); // (kept upright, tipped for a sip)
    lerp(this.head, 'x', headX); lerp(this.pose, 'x', lie); lerp(this.pose, 'y', spin); lerp(this.torso, 'x', lean);
    if (this.fx && now > this.fxUntil) { this.fx = null; this.drawName(); }
    const fx = this.fx ? this.fxLook : null, size = fx?.size || 1, sc = this.root.scale.x;
    if (Math.abs(size - sc) > 0.002) this.root.scale.setScalar(sc + (size - sc) * Math.min(1, dt * 3));
    if (fx?.float) bob += fx.float * (1 + Math.sin(t * 1.4) * 0.15);
    this.pose.position.y += (bob - this.pose.position.y) * (fx?.float ? Math.min(1, dt * 3) : k);
    // a few drinks in: swaying, and no longer walking in straight lines
    const w = ['idle', 'walk', 'run', 'chat', 'wave'].includes(this.anim) ? Math.max(this.drunk || 0, fx?.sway || 0) : 0;
    lerp(this.pose, 'z', Math.sin(t * 2.1) * 0.2 * w);
    this.pose.position.x += (Math.sin(t * 1.6) * (this.path.length ? 0.22 : 0.05) * w - this.pose.position.x) * k;
    if (this.bones) for (const b of this.bones) b.bone.quaternion.copy(b.parentInv).multiply(_q.copy(b.group.quaternion)).multiply(b.rest);
  }
}
