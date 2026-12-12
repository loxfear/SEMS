import { lastErrors, report } from './errors.js'; // (first, so it catches errors while everything else loads)
import { Scenery } from './scenery.js';
import { vw, vh } from './viewport.js';
import * as THREE from 'three';
import { toon, noOutline } from './toon.js';
import { LM } from './lightmap.js';
import { Graphics } from './graphics.js';
import { loadPainted } from './textures.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Pet, PET_HOMES, critterModel } from './pets.js';
import { Neighbors, LOCALS, POSTIE } from './neighbors.js';
import { Party, CRASHERS, COP, PARTY_COST, PARTY_MS, VERDICTS, VISIT_MOVES } from './party.js';
import { VISITS, VISITORS, STORY_LINES, CALLS, pickVisit, sanitizeVis } from './visits.js';
import { World, CATALOG, defaultLayout, sanitizeLayout, sanitizeItem, isTileChar, UPPER_CHARS, ACTION_ICONS, W, H, OX, OZ, BASE_H,
  tileCenter, tileToWorld, worldToTile, LEVEL_H, MAX_LEVELS, setSeasonLook, openingEdge, WALL_FINISHES, isLow, SHADOW_LAYER, footprint, canDeluxe, DELUXE_GAIN } from './world.js';
import { findPath } from './path.js';
import { Avatar, PALETTE, HAIR_STYLES, DEFAULT_LOOK, ACCESSORIES, CLOTHES, HAT_COLOR, sanitizeLook } from './avatar.js';
import { BuildMode } from './build.js';
import { Sky, gameTime, formatClock, DAY_MS } from './sky.js';
import { Weather, weatherAt, forecast, SEASON_TINT, SEASON_DAYS } from './weather.js';
import { SKILLS, CAREERS, PAY, PROMO_SKILL, SHIFT_HOURS, addSkill, skillLevel,
  sanitizeCareerState, jobTitle, MAX_SKILL } from './career.js';
import { MASTERY, DISHES, PLATE_PRICE, PLATES_MAX, DOOR_STORIES, WEEK, daysLeft, sitterFor, sanitizePerks } from './mastery.js';
import { Net } from './net.js';
import { SOCIAL, SELF_ACTIONS, relOf, changeRel, relLabel, sanitizeRels, meetsNeed, STATUS, TOGETHER, spouseOf,
  NEED_THOUGHTS, IDLE_THOUGHTS, ACTION_THOUGHTS, pick as pickOne } from './social.js';
import { goalsForDay, sanitizeGoals } from './goals.js';
import { LIFE, STAGE_PAY, lifeOf, sanitizeLife, countLife } from './life.js';
import { MOODS, MOOD_AFTER, sanitizeMoods, addMood, moodSum } from './moods.js';
import { TRAITS, TRAIT_GROUPS, TRAIT_MAX, TRAIT_PRICE, TRAIT_ACTS, sanitizeTraits, clashes, needRate, skillRate, luck, isImmune, taste, chemistry, chemistryText, warm, likes } from './traits.js';
import { nextConvo, situational } from './talk.js';
import { EVENTS, pickEvent, oddsOf } from './events.js';
import { ACTS, EXTRAS } from './acts.js';
import { SHOW, SHOW_NAME, showLayout } from './showhome.js';
import { PLACES, placeOf, scratch, binBag, TENANTS, pickTenant, rentFor } from './places.js';
import { PUB, PUB_NAME, pubLayout, LANDLADY, PUB_MENU, SONGS, SING_VERDICTS, spin, anyReel, FRUIT_PAYS, dart, DART_SAYS } from './pub.js';
import { planShift } from './shifts.js';
import { playRound, ROUND_SECS } from './jobgames.js';
import { TIERS, jobGame } from './jobtiers.js';
import { TROPHIES, trophyTitle, sanitizeTrophies, countTrophies } from './trophies.js';
import { STEPS, sanitizeStep } from './steps.js';
import { Pointer } from './pointer.js';
import { CROPS, MIXERS, ADDS, EFFECTS, MAX_ADDS, MIX_MAX, BIG_MAX, POO_MAX, DEAL_MAX, product, fxIcons, nameIdeas, useNames, sanitizeFarm, grown, thirsty, watered, RAID, DEAL_LINES, newOrder, ORDER_LINES, ORDER_MS, DAVE_AFTER, DAVE_MAX, DAVE_MS, DAVE_CUT } from './farm.js';
import { smellReport, sameRoomHas, search as dunkLooks } from './grow.js';
import { SPIRITS, GRADES, FERMENT_MS, STILL_MS, BOIL_MS, CASK_MAX, SHEILA_DAY, BOTTLE_MAX, gradeAt, nextGradeIn, bottle, bottleKey, untilText, sanitizeStill,
  CUSTOMS, CUSTOMS_VISIT, BOIL_LINES, SHEILA_SAYS, BOTTLE_ASKS, BOTTLE_VISIT } from './still.js';
import { plantGame, harvestGame, waterGame, mixGame, bigMixGame, seriesGame, runFarmGame } from './farmgames.js';
import { LEAVINGS, LEFT_MAX, SNITCH, SNITCH_LINES } from './doorstep.js';
import { pushState, enablePush, disablePush, refreshPush, notifyAway } from './push.js';
import { canInstall, openInstall, maybeNudge, onSaveKey } from './install.js';
import { knownChars, rememberChar, forgetChar, openSaveKey, openLoadKey } from './keys.js';
import { generateWreck, generateHouse, listings, houseValue, todo, damageItems, THEMES, TIERS as HOUSE_TIERS } from './flip.js';
import { Sound, ACT_LOOP, ACT_START, ACT_END } from './audio.js';
import { startIcons, setMyForm } from './icons.js';

const sound = new Sound();
let lastSfx = 0; { const play = sound.play.bind(sound); sound.play = (n, ...a) => { lastSfx = performance.now(); return play(n, ...a); }; } // (when something last made a noise: see pumpToast)
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.unlock(), { capture: true });
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const $ = (id) => document.getElementById(id);
startIcons(); // drawn icons in place of emojis, as they arrive

// ---------------------------------------------------------------------------
// Needs & social definitions
// ---------------------------------------------------------------------------
/** How fast every need drops, on top of each one's own rate (and your traits). 0.5 = half the original speed: it was stressful. */
const NEED_PACE = 0.5;
const NEEDS = [
  { key: 'hunger', icon: '🍔', label: 'Hunger', decay: 0.14, low: "You're so hungry you'd eat ass. Hit the fridge!" },
  { key: 'energy', icon: '⚡', label: 'Energy', decay: 0.09, low: "You're fucking exhausted. Go to bed." },
  { key: 'bladder', icon: '🚽', label: 'Bladder', decay: 0.17, low: "You're about to piss yourself. Bathroom. NOW." },
  { key: 'hygiene', icon: '🚿', label: 'Hygiene', decay: 0.08, low: 'You smell like a hot dumpster. Shower, please.' },
  { key: 'fun', icon: '🎉', label: 'Fun', decay: 0.12, low: "You're bored as shit. Do something fun!" },
  { key: 'social', icon: '💬', label: 'Social', decay: 0.1, low: "You're lonely as hell. Go bother someone!" },
];
for (const s of Object.values(SOCIAL)) ACTION_ICONS[s.id] = s.icon;
SELF_ACTIONS.push(...TRAIT_ACTS);
for (const s of SELF_ACTIONS) ACTION_ICONS[s.id] = s.icon;

// ---------------------------------------------------------------------------
// Renderer, scene, camera
// ---------------------------------------------------------------------------
const container = $('game');
// Phones: no multisampling on the screen itself. The game draws into its own buffer and only copies the finished
// picture to the screen, so it would just be an extra, wasted resolve of a full-screen buffer every frame.
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !matchMedia('(pointer: coarse)').matches, powerPreference: 'high-performance' });
} catch (err) {
  // No 3D on this browser (graphics switched off, no graphics card, some bots and remote browsers): say so on the
  // start screen instead of leaving it to spin and then go blank.
  report(err, 'webgl');
  window.__splash?.fail('This browser can’t draw 3D graphics (WebGL is off or missing), so the game can’t start here. Try another browser, or turn on hardware acceleration in its settings.');
  throw err;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(vw(), vh());
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.setSize(vw(), vh());
labels.domElement.className = 'labels';
container.appendChild(labels.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fd3ee');
scene.fog = new THREE.Fog('#9fd3ee', 30, 60);

const hemi = new THREE.HemisphereLight('#fff3e2', '#9a7a58', 1.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
scene.add(sun.target);
sun.position.set(8, 16, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
// The roof and walls hidden for the cutaway (see world.js shadowOnly) still throw the house's shadow: three draws into
// the shadow map whatever the *viewing* camera can see, so it sees their layer just while the shadow map is drawn
{ const sm = renderer.shadowMap, draw = sm.render.bind(sm);
  sm.render = (lights, sc, cam) => { const m = cam.layers.mask; cam.layers.enable(SHADOW_LAYER); draw(lights, sc, cam); cam.layers.mask = m; }; }
scene.add(sun);

const camera = new THREE.PerspectiveCamera(45, vw() / vh(), 0.1, 200);
const gfx = new Graphics(renderer, scene, camera, sun, () => toast('✨ Graphics set to low so it runs smoother (change it in ☰)', 4000));
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = 2.5;
controls.maxDistance = 26;
controls.minPolarAngle = 0.3;
controls.maxPolarAngle = 1.2;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }; // twisting is handled by hand (see setPlayControls)

const sky = new Sky(scene, sun, hemi);
const world = new World(scene);
world.lockedOut = () => { try { return !(room === homeLot() || (room.startsWith('home-') && me.friends?.[room.slice(5)])); } catch { return false; } }; // locked doors: only you, and friends (they have a key). (try: it can be asked before the game is set up)
const weather = new Weather(scene, sun, hemi);
setSeasonLook(weather.state.season.id); // (before anything is built: trees and grass come out in the season's colours)
const scenery = new Scenery(scene);
scenery.setSeason(SEASON_TINT[weather.state.season.id]);
loadPainted(() => { world.rebuildTiles(); scenery.refreshPainted(); }); // painted textures, if any
world.setLayout(defaultLayout());
let tvScreens = world.tvScreens;
// Pets: they come with pet furniture (the cat with a cat tree) (see pets.js). One player's game in the
// house runs them and the others follow it (see "shared houses"): what they get up to is told to everyone (`remote`).
function petEvent(kind, pet, it, remote = false) {
  if (!remote && netState === 'online' && remotes.size) net.send('pev', { p: petKey(pet), k: kind, it: kind === 'squawk' ? String(it).slice(0, 80) : it?.uid || '' });
  if (creatorOpen || me.work) return;
  const near = pet.root.position.distanceTo(me.avatar.root.position) < 9; // didn't see it, didn't happen
  const name = pet.species === 'cat' ? 'The cat' : pet.name.split(' the ')[0];
  if (kind === 'poop') { // no litter box (or you never scoop it): anywhere will do
    if (room === homeLot() && !remote) setTimeout(() => { const [x, z] = pet.tile; dropMess('poop', x, z); }, 3000);
    if (near) toast(`💩 ${name} is doing a poo. On the floor. Maintaining eye contact.`, 3500);
    return;
  }
  if (kind === 'litter' && !remote) { petsState.litter++; savePetsState(); if (petsState.litter > 4 && Math.random() < 0.5) { petEvent('poop', pet); return; } }
  if (!near) return;
  const say = {
    knock: () => `😼 ${name} just knocked something off the ${it.name.toLowerCase()}. It's looking right at you.`,
    hump: () => `🐕 ${name} is humping the ${it.name.toLowerCase()}. Nobody look.`,
    rummage: () => `🦝 ${name} is going through the ${it.name.toLowerCase()}. It found ${pickOne(['a chicken bone', 'your diary', 'half a kebab', 'a fiver', 'something wet', 'the good cheese'])}.`,
    dig: () => `🕳️ ${name} is digging up the garden. There goes ${pickOne(['the lawn', 'a bone you didn\'t bury', 'a pipe', 'Derek\'s treasure'])}.`,
    zoomies: () => `💨 ${name} has the zoomies.`,
    bark: () => `🐕 WOOF WOOF WOOF. ${name} has seen someone. It's ${pickOne(['furious', 'in love', 'very worried about them', 'reporting them'])}.`,
    hungry: () => `${pet.icon} ${name} is staring at you. It's hungry. Fill the 🥣 bowl${world.items.size && [...world.items.values()].some(i => i.type === 'petbowl') ? '' : ' (buy one in build mode, 🐾 Pets)'}.`,
    squawk: () => `🦜 ${pet.name.split(' the ')[0]}: “${it}”`,
    litter: () => petsState.litter > 3 ? `💩 ${name} used the litter box. It's getting full. You can smell it from here.` : null,
  }[kind]?.();
  if (!say) return;
  // (what they get up to is flavour: shown if the screen's clear, never queued; being hungry or a full litter box matters)
  const snd = kind === 'bark' ? 'grumble' : kind === 'squawk' ? 'chatter' : 'tick';
  if (kind === 'hungry' || kind === 'litter') toast(say, 3500, snd); else toast(say, 3500, snd, true);
}
/** The pets that came with furniture, by the furniture's uid. */
const pets = new Map();
const allPets = () => [...pets.values()];
const petKey = (p) => p.home;
const petByKey = (k) => pets.get(k);
// the bowl and the litter box, per house (on this device)
const petsState = { food: 0, litter: 0, room: '' };
function loadPetsState() {
  let st = {}; try { st = JSON.parse(localStorage.getItem('ll.pets.' + room)) || {}; } catch { /* ignore */ }
  Object.assign(petsState, { food: st.food | 0, litter: st.litter | 0, room });
}
function savePetsState() { try { localStorage.setItem('ll.pets.' + room, JSON.stringify({ food: petsState.food, litter: petsState.litter })); } catch { /* ignore */ } petLevels(); }
/** The bowl and the litter box show how full they are: kibble going down, a little pile of poo per visit. */
function petLevels() {
  const f = petsState.food / 8, lt = petsState.litter;
  for (const it of world.items.values()) if (it.type === 'petbowl' || it.type === 'litterbox') it.group.traverse(o => {
    const lv = o.userData.level;
    if (!lv) return;
    if (lv === 'food') { o.visible = f > 0; o.scale.set(0.45 + 0.55 * f, 1, 0.45 + 0.55 * f); }
    else if (lv === 'heap') { o.visible = f > 0.5; o.scale.set(0.6 + 0.4 * f, 0.45 * f, 0.6 + 0.4 * f); }
    else if (lv.startsWith('poo')) o.visible = +lv.slice(3) < lt;
  });
}
/** Pets come and go with their furniture. */
function syncPets() {
  if (petsState.room !== room) loadPetsState();
  petLevels();
  for (const [uid, p] of pets) if (!world.items.has(uid)) { p.remove(); pets.delete(uid); }
  for (const it of world.items.values()) {
    const species = PET_HOMES[it.type];
    if (species && !pets.has(it.uid)) { const p = new Pet(scene, world, { species, home: it.uid, onEvent: petEvent }); pets.set(it.uid, p); if (p.walker) world.onLevel(0, () => p.placeSomewhere()); }
  }
}
const petCtx = {
  hour: 12, strangers: [],
  bowl: () => petsState.food > 0 ? [...world.items.values()].find(i => i.type === 'petbowl' && !(i.l > 0)) : null,
  ate: () => { petsState.food = Math.max(0, petsState.food - 1); savePetsState(); },
  litter: () => petsState.litter <= 4 ? [...world.items.values()].find(i => i.type === 'litterbox' && !(i.l > 0)) : null,
  visible: (l) => !world.view.cut || l <= world.view.level,
};
ACTION_ICONS.petcat = '🐈'; ACTION_ICONS.stareback = '😐'; ACTION_ICONS.fetch = '🎾'; ACTION_ICONS.petfeed = '🍗'; ACTION_ICONS.parrotteach = '🦜';
// The neighbours walking past on the street (one player's game runs them, like the pets: see "shared houses")
const neighbors = new Neighbors(scene, {
  busy: (id) => party.on || party.guests.size > 1 || party.has(id), // they're round at yours
  greet: (id) => { // they remember how you've treated them
    const r = relOf(me.rels, npcPid(id)), who = LOCALS.find(d => d.id === id)?.name;
    if (r.r >= 30) return pickOne(['Well, hello, you. 😏', "I wasn't walking past on purpose. Much.", 'I put on clean pants for this street.', "I dreamt about your {bit}.", "I've shaved. Not where you think."]);
    if (r.f <= -20) return pickOne(['Oh. It\'s YOU.', 'I have nothing to say to that house.', 'Keep your trousers on this time.', "I'd rather talk to {animal}.", "I've told {person} about you. ALL of it."], who);
    const st = me.vis.story; // (what the street's saying about you, for a couple of days)
    if (st && clock.day - st.day <= 2 && Math.random() < 0.45) return pickOne(STORY_LINES[st.k].map(l => l.replace(/\{gossip\}/g, st.t)), who);
    if (r.f >= 25) return pickOne([`${me.name}! My favourite idiot!`, 'There you are! Got a minute? I have gossip.', "Looking good! Well. Looking. That's what matters.", "I saw {thing} and thought of you!", "Come here! I've got news about {person}!"], who);
    return null;
  },
  mayBark: (gap) => mayBark(gap),
  house: () => todo(world.getLayout()),
  mailbox: () => { const m = [...world.items.values()].find(it => it.type === 'mailbox' && !(it.l || 0)); return m ? tileCenter(m.x, m.z) : null; },
});

// House parties (see party.js): who comes, where they can stand and what they leave behind
// Officer Dunk comes by car: it pulls up out front (lights going), he gets out, and he drives off when he's done.
const exitAt = new Map(); // (someone who came in their van goes back to it: id → { at, car })
let copCar = null, cutscene = false; // (cutscene: something's being acted out; leave the player be)
/** Where the front path meets the pavement (or the way onto the lot, if there's no front door). */
function frontEntry() {
  const d = frontDoor();
  if (d) { const [tx] = worldToTile(d.center); for (const x of [tx, tx - 1, tx + 1]) if (world.onLevel(0, () => isFree(x, H - 1))) return tileCenter(x, H - 1); }
  return party.opts.door();
}
const copSeat = () => (copCar ? new THREE.Vector3(copCar.g.position.x - 0.7, 0, H / 2 + 1.0) : null); // (on the kerb, by the passenger door)
const party = new Party(scene, {
  byCar: (g) => {
    if (g.def.id !== 'cop' || g.puppet || !scenery.traffic) return;
    const av = g.av, path = av.path, cb = av.onArrive, anim = av.anim;
    av.path = []; av.onArrive = null; av.anim = 'away'; // (in the car, on the way: 'away' hides them)
    copCar = scenery.traffic.police(frontEntry().x + 1.6, () => {
      if (party.get('cop') !== g) return;
      av.root.position.copy(copSeat()); av.anim = 'idle';
      const end = path[path.length - 1], gate = frontEntry(), up = end && party.opts.route(gate, end); // (up the front path, not round by the bus stop)
      av.setPath(up ? [new THREE.Vector3(gate.x, 0, H / 2 + 0.3), gate, ...up] : path, cb); if (anim === 'run') av.anim = 'run';
    });
  },
  entry: () => frontEntry(),
  exit: (def) => (def.id === 'cop' ? copSeat() : exitAt.get(def.id)?.at || null),
  gone: (def) => {
    if (def.id === 'cop' && copCar) { const c = copCar; copCar = null; setTimeout(() => c.leave(), 800); }
    const e = exitAt.get(def.id); if (e) { exitAt.delete(def.id); if (e.car && ![...exitAt.values()].some(o => o.car === e.car)) setTimeout(() => e.car.leave(), 800); } // (back in the van, and off)
  },
  outside: (id) => neighbors.walkers.has(id),
  door: () => {
    const [x, z] = world.onLevel(0, () => (isFree(BUS[0], H - 1) ? [BUS[0], H - 1] : world.nearestFree(BUS[0], H - 1, ...BUS) || BUS));
    return tileCenter(x, z);
  },
  route: (from, to) => planPath(world.levelAt(from.y), ...worldToTile(from), world.levelAt(to.y), ...worldToTile(to), from),
  spot: (taken) => {
    const st = hangout(), l = st?.l || 0, [cx, cz] = st ? [st.x, st.z] : BUS;
    return world.onLevel(l, () => {
      const inside = world.isIndoor(cx, cz, l), ok = [];
      for (let z = cz - 5; z <= cz + 5; z++) for (let x = cx - 5; x <= cx + 5; x++) {
        if (!isFree(x, z) || world.isIndoor(x, z, l) !== inside || (l && !world.hasFloor(l, x, z))) continue;
        const p = tileCenter(x, z).setY(l * LEVEL_H);
        if (!taken.some(t => t.distanceTo(p) < 0.8)) ok.push(p);
      }
      return ok.length ? pickOne(ok) : null;
    });
  },
  mess: (type, p) => dropMess(type, ...worldToTile(p), world.levelAt(p.y)),
  bark: (gap) => mayBark(gap),
  noise: (name, p) => sound.play(name, Math.max(0, 0.8 - p.distanceTo(me.avatar.root.position) / 12)),
});
const npcPid = (id) => 'npc' + id; // neighbours get a place in your relationships like anyone else
/** Where people gather: by the stereo, or failing that the comfiest thing in the house. */
const hangout = () => (room === PUB ? { x: OX + 10, z: OZ + 8, l: 0 } : null) || stereo() || ['sofa', 'broken_sofa', 'bed', 'broken_bed', 'table', 'fridge', 'broken_fridge'].map(t => [...world.items.values()].find(it => it.type === t)).find(Boolean);
const stereo = () => [...world.items.values()].find(it => it.type === 'stereo');

// Tap marker
const marker = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 24),
  noOutline(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })));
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
  work: null,       // { start, end } while at a job shift
  ...sanitizeCareerState(saved), // money, skills, job
  rels: sanitizeRels(saved?.rels), // public id -> { n: name, f: friendship, r: romance }
  autonomy: saved?.autonomy !== false,
  goals: sanitizeGoals(saved?.goals),
  owned: sanitizeOwned(saved?.owned),
  friends: sanitizeFriends(saved?.friends), // public id -> { n: name }
  step: sanitizeStep(saved?.step, !saved?.name), // first steps for new players (see steps.js)
  perks: sanitizePerks(saved?.perks),          // what mastering a skill opened up (see mastery.js)
  tut: sanitizeTut(saved?.tut),               // how the first day went: [what, how, unix seconds] (see tutLog)
  trophies: sanitizeTrophies(saved?.trophies),
  life: sanitizeLife(saved?.life), // your life goal (see life.js)
  still: sanitizeStill(saved?.still),        // moonshine: mash, the still, casks, bottles, and how interested Customs are (see still.js)
  farm: sanitizeFarm(saved?.farm),          // what you've grown and mixed, and how interested the cops are
  partyDay: saved?.partyDay | 0,            // the last game day you threw a party
  welcomed: String(saved?.welcomed || '').slice(0, 80), // the house you've had the welcome speech for
  traits: sanitizeTraits(saved?.traits), freeTraits: saved?.freeTraits | 0, // who they are (see traits.js), and how many they've picked for free
  moods: sanitizeMoods(saved?.moods),       // [{ id, until }]: how you're feeling, see moods.js
  shared: sanitizeShared(saved?.shared), // living with your other half: { pid, n, lot } (see moveIn)
  rented: sanitizeRented(saved?.rented), // your own house let to a lodger while you live there: { id, rent, day }
  bills: sanitizeBills(saved?.bills),       // { day: last day counted, next: the day the next bill comes, due: 🪙 owed, late: days ignored, from: the day this bill's days started }
  vis: sanitizeVis(saved?.vis),             // visitors: what the street's saying about you, the lodger in the spare room (see visits.js)
};
/** The first day's log, so we can see how far new players get and where they stop: the intro ('intro': 'car' it pulled up,
 *  'in' you both got inside, 'late' it gave up waiting, 'plain' no car, 'read' you closed Dunk's card) and each first step (its
 *  STEPS index: 'done', 'skip', 'off' = "stop telling me what to do", 'job' = skipped, you already had one). */
function sanitizeTut(t) {
  if (!Array.isArray(t)) return [];
  return t.filter(e => Array.isArray(e) && e.length === 3 && (e[0] === 'intro' || Number.isInteger(e[0])) && typeof e[1] === 'string' && Number.isFinite(e[2]))
    .slice(-40).map(([a, b, c]) => [a, b.slice(0, 8), Math.round(c)]);
}
function tutLog(what, how) {
  me.tut.push([what, how, Math.round(Date.now() / 1000)]); if (me.tut.length > 40) me.tut.shift();
  saveProfile();
}
function sanitizeBills(b) {
  const n = (v, max) => Math.max(0, Math.min(max, Math.round(+v) || 0));
  return b && typeof b === 'object' ? { day: n(b.day, 1e6), next: n(b.next, 1e6), due: n(b.due, 1e5), late: n(b.late, 99), from: n(b.from, 1e6), seen: n(b.seen, 1e6) } : { day: 0, next: 0, due: 0, late: 0, from: 0, seen: 0 };
}
function sanitizeFriends(f) {
  const out = {};
  if (!f || typeof f !== 'object') return out;
  for (const [pid, v] of Object.entries(f).slice(0, 60)) if (/^[a-z0-9]{6,16}$/.test(pid)) out[pid] = { n: String(v?.n || 'Friend').slice(0, 16) };
  return out;
}
function sanitizeOwned(a) { return Array.isArray(a) ? [...new Set(a.filter(x => /^(hat|glasses|face|suit)\d$/.test(x)))] : []; }
/** Put on the dead man's suit (it's with the other tops in Look, to take off or put back on). */
function wearSuit() {
  if (!me.owned.includes('suit1')) me.owned.push('suit1');
  me.look.suit = 1; me.avatar.setLook(me.look); net.retrack(); saveProfile();
}
// Public id (shared with others, unlike the secret code) so relationships survive reconnects
const PID_RE = /^[a-z0-9]{6,16}$/;
me.pid = PID_RE.test(saved?.pid || '') ? saved.pid : Math.random().toString(36).slice(2, 12).padEnd(10, '0');
// Secret character code: lets you load this character on another device
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() { const a = new Uint8Array(12); crypto.getRandomValues(a); return [...a].map(b => CODE_CHARS[b % CODE_CHARS.length]).join(''); }
const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmtCode = (c) => c.match(/.{4}/g).join('-');
me.code = /^[A-Z0-9]{12}$/.test(saved?.code || '') ? saved.code : newCode();
function clampNeed(v) { return Math.max(0, Math.min(100, Number(v) || 0)); }
function profileData() {
  return { code: me.code, pid: me.pid, name: me.name, look: me.look, needs: me.needs, money: me.money, skills: me.skills, job: me.job, ranks: me.ranks,
    rels: me.rels, autonomy: me.autonomy, goals: me.goals, owned: me.owned, friends: me.friends, bills: me.bills, moods: me.moods, partyDay: me.partyDay, welcomed: me.welcomed, trophies: me.trophies, life: me.life, shared: me.shared, rented: me.rented, step: me.step, tut: me.tut, perks: me.perks, still: me.still, farm: me.farm, vis: me.vis, traits: me.traits, freeTraits: me.freeTraits };
}
// Only the newest tab plays (and saves) the character. A forgotten one would keep saving its old copy over everything since.
const TAB_KEY = 'll.tab';
let parked = false;
try { localStorage.setItem(TAB_KEY, myId); } catch { /* private mode */ }
function isParked() {
  if (parked) return true;
  let tab = null; try { tab = localStorage.getItem(TAB_KEY); } catch { /* private mode */ }
  if (!tab || tab === myId) return false;
  parked = true;
  const b = document.createElement('button'); b.id = 'parked'; b.type = 'button';
  b.textContent = "You're playing in another tab. Tap to play here instead.";
  b.addEventListener('click', () => location.reload());
  document.body.append(b);
  return true;
}
addEventListener('storage', (e) => { if (e.key === TAB_KEY) isParked(); });
addEventListener('pageshow', (e) => { if (e.persisted) isParked(); });
function saveProfile() {
  if (isParked()) return;
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profileData())); } catch { /* private mode */ }
}

const spawnTiles = [[6, 17], [7, 17], [6, 18], [7, 18], [8, 17], [5, 18]].map(([x, z]) => [x + OX, z + OZ]);
const BUS = [OX + 6, OZ + BASE_H - 1]; // where you catch the bus to work
const sp = spawnTiles[Math.floor(Math.random() * spawnTiles.length)];
me.avatar = new Avatar(myId, me.name || 'You', me.look, true);
me.avatar.root.position.copy(tileCenter(sp[0], sp[1]));
me.avatar.setTitle(trophyTitle(me.trophies.title));
scene.add(me.avatar.root);

useNames(() => me.farm.names); // (the names you've given what you've mixed)
const remotes = new Map(); // id -> { avatar, lastState }
const net = new Net();
let room = 'main';

// ---------------------------------------------------------------------------
// Movement & actions
// ---------------------------------------------------------------------------
const r2 = (v) => Math.round(v * 100) / 100;
const isFree = world.isFree; // on world.lv: the floor you're looking at, unless something sets another (world.onLevel)
function myTile() { return worldToTile(me.avatar.root.position); }
/** Which floor someone is on (sitting on a bed still counts as that floor). */
const levelOf = (av) => world.levelAt(av.root.position.y);
const myLevel = () => levelOf(me.avatar);
// What you see of the house (the floor buttons on the right): the whole thing with the roof on, or a
// cutaway of one floor. The cutaway follows you up and down the stairs unless you pick another floor.
let roofView = localStorage.getItem('ll.roofView') === '1', pickedFloor = null, lastMyLevel = 0, floorsKey = '';
let follow = localStorage.getItem('ll.follow2') === '1'; // the camera moves freely (the default) or sticks to you (the 🎥 button). (New key: everyone starts free once, whatever they'd picked before)
/** The floor being shown: the one you're building on, the one you picked, or the one you're standing on. */
const viewLevel = () => (build.active ? build.level : Math.min(pickedFloor ?? myLevel(), world.levels.length - 1));
function renderFloors() {
  const n = world.levels.length, vl = viewLevel(), here = myLevel();
  const key = [roofView, vl, here, n, follow].join();
  if (key === floorsKey) return;
  floorsKey = key;
  const box = $('floors'); box.textContent = '';
  const mk = (label, title, on, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pill' + (on ? ' on' : '');
    b.textContent = label; b.title = title; b.addEventListener('click', fn); box.append(b); return b;
  };
  mk(follow ? '🎥' : '✋', follow ? 'Camera follows you (tap to look around freely)' : 'Free camera: drag to look around (tap to follow you again)', follow, () => {
    follow = !follow; localStorage.setItem('ll.follow2', follow ? '1' : '0');
    toast(follow ? '🎥 Camera follows you' : '✋ Free camera: drag to move around, twist two fingers to turn, slide two fingers up or down to tilt. Tap ✋ to follow you again', 3500);
    renderFloors();
  }).classList.add('follow');
  mk('🏠', 'Whole house, roof on', roofView, () => { roofView = true; pickedFloor = null; localStorage.setItem('ll.roofView', '1'); renderFloors(); });
  for (let l = n - 1; l >= 0; l--) {
    const b = mk(String(l + 1), l ? `Floor ${l + 1}` : 'Ground floor', !roofView && vl === l, () => {
      roofView = false; pickedFloor = l === myLevel() ? null : l; localStorage.setItem('ll.roofView', '0'); renderFloors();
    });
    if (l === here) b.classList.add('here');
  }
}
function startTile() {
  return world.onLevel(myLevel(), () => {
    let [sx, sz] = myTile();
    if (!isFree(sx, sz)) { const n = world.nearestFree(sx, sz, sx, sz); if (n) [sx, sz] = n; }
    return [sx, sz];
  });
}

/** Can you walk in a straight line from a to b? (checks the tiles under you and walls, with some elbow room) */
const R_BODY = 0.22;
function lineFree(a, b) {
  const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(len / 0.12));
  for (let i = 0; i <= n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n;
    if (world.nearWall(x, z, R_BODY)) return false;
    for (const [ox, oz] of [[0, 0], [R_BODY, 0], [-R_BODY, 0], [0, R_BODY], [0, -R_BODY]]) {
      if (!world.isFreeFine(...toFine({ x: x + ox, z: z + oz }))) return false; // (half tiles: you can squeeze past something nudged half over)
    }
  }
  return true;
}
/** Which half tile a world point is on (see World.isFreeFine). */
const toFine = (v) => [Math.floor((v.x + W / 2) * 2), Math.floor((v.z + H / 2) * 2)];
const fineCenter = (fx, fz) => tileToWorld((fx + 0.5) / 2, (fz + 0.5) / 2);
/** A free half tile of tile (x, z), or null. */
const freeFineOf = (x, z) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [x * 2 + a, z * 2 + b]).find(c => world.isFreeFine(...c)) || null;
/** Tile path → a few straight lines (no more zig-zagging along the grid). */
function smoothPath(start, pts) {
  const out = [];
  let from = start, i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !lineFree(from, pts[j])) j--;
    out.push(pts[j]); from = pts[j]; i = j + 1;
  }
  return out;
}

/**
 * The way from (sx, sz) on floor sl to (tx, tz) on floor tl, as world points (with heights), taking
 * the stairs between floors; `from` is where you are now (for straightening the first bit). Null if there's no way.
 */
function planPath(sl, sx, sz, tl, tx, tz, from) {
  if (sl === tl) return world.onLevel(sl, () => {
    // on the half-tile grid, from where you're standing (or the tile you start on) to the tile you're going to
    const fromFine = from && toFine(from);
    const start = fromFine && world.isFreeFine(...fromFine) ? fromFine : freeFineOf(sx, sz) || [sx * 2, sz * 2];
    const goal = freeFineOf(tx, tz);
    if (!goal) return null;
    const cells = findPath(world.isFreeFine, W * 2, H * 2, ...start, ...goal, world.canStepFine);
    if (!cells) return null;
    let pts = cells.map(([x, z]) => fineCenter(x, z).setY(sl * LEVEL_H));
    if (isFree(tx, tz)) { if (pts.length) pts[pts.length - 1] = tileCenter(tx, tz).setY(sl * LEVEL_H); else pts = [tileCenter(tx, tz).setY(sl * LEVEL_H)]; } // (ending in the middle of the tile)
    else if (!pts.length) pts = [fineCenter(...goal).setY(sl * LEVEL_H)];
    if (from && fromFine && world.isFreeFine(...fromFine)) pts = smoothPath(from, pts).map(v => v.setY(sl * LEVEL_H));
    return pts;
  });
  // a different floor: try every staircase that goes the right way, keep the shortest
  const up = tl > sl, next = sl + (up ? 1 : -1);
  let best = null;
  for (const st of world.stairsFrom(up ? sl : next)) {
    const [on, off] = up ? [st.stairs.bottom, st.stairs.top] : [st.stairs.top, st.stairs.bottom];
    const a = planPath(sl, sx, sz, sl, on[0], on[1], from);
    if (!a) continue;
    const climb = up ? st.stairs.climb : [...st.stairs.climb].reverse();
    const b = planPath(next, off[0], off[1], tl, tx, tz, null);
    if (!b) continue;
    const pts = [...a, ...climb.slice(1).map(v => v.clone()), ...b];
    if (!best || pts.length < best.length) best = pts;
  }
  return best;
}

/** Walk to a tile on floor tl (default: the one you're on); `exact` (a world point on that tile) ends the walk right there. */
function walkTo(tx, tz, onArrive, exact = null, tl = myLevel()) {
  stopAction(false);
  me.walkJob = !!onArrive; // on the way to do something (vs just going somewhere)
  const [sx, sz] = startTile();
  const here = me.avatar.root.position;
  const pts = planPath(myLevel(), sx, sz, tl, tx, tz, here);
  if (!pts) { toast("Can't get there"); return false; }
  if (exact) pts[pts.length - 1] = new THREE.Vector3(exact.x, tl * LEVEL_H, exact.z);
  me.avatar.setPath(pts, onArrive);
  net.send('move', { from: [r2(here.x), r2(here.z), r2(here.y)], path: pts.map(v => (v.y ? [r2(v.x), r2(v.z), r2(v.y)] : [r2(v.x), r2(v.z)])) });
  return true;
}

/** Pick the reachable use-tile with the shortest walk. */
function bestUseTile(item) {
  const [sx, sz] = startTile(), il = item.l || 0, ml = myLevel();
  let best = null, bestLen = Infinity;
  for (const [x, z] of item.useTiles) {
    if (!world.onLevel(il, () => isFree(x, z) && world.canUseFrom(item, x, z))) continue;
    const p = planPath(ml, sx, sz, il, x, z, null);
    if (p && p.length < bestLen) { bestLen = p.length; best = [x, z]; }
  }
  return best;
}

/** Each character makes the sounds of whatever it's doing; others get quieter with distance. */
function avatarSounds(av, key, dt) {
  const vol = av === me.avatar ? 1 : Math.max(0, 1 - av.root.position.distanceTo(me.avatar.root.position) / 12);
  const act = av.root.visible ? av.act : null;
  if (act !== av._sndAct) {
    if (ACT_END[av._sndAct]) sound.play(ACT_END[av._sndAct], vol);
    if (ACT_START[act]) sound.play(ACT_START[act], vol);
    av._sndAct = act;
  }
  const name = act && ACT_LOOP[act];
  if (name && vol > 0.02) sound.loop(key, name, vol); else sound.stop(key);
  if (av.anim === 'walk' && av.root.visible) {
    av._step = (av._step || 0) - dt;
    if (av._step <= 0) { av._step = 0.32; sound.play('step', vol); }
  }
}

function sendPose() {
  const a = me.avatar, p = a.root.position;
  net.send('pose', { pos: [r2(p.x), r2(p.y), r2(p.z)], yaw: r2(a.targetYaw), anim: a.anim, act: a.act, hold: a.holding || null, dr: r2(a.drunk || 0), fx: a.fx || null });
}

/** Where `av` sits on `it`: the nearest of its seats that nobody else is sitting on (the nearest anyway if they're all taken). */
function seatFor(it, av) {
  const seats = it.seats || [it.seat], p = av.root.position;
  const others = [me.avatar, ...[...remotes.values()].map(r => r.avatar), ...[...party.guests.values()].map(g => g.av)].filter(o => o && o !== av);
  const byNear = [...seats].sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p));
  return byNear.find(s => !others.some(o => o.root.position.distanceTo(s.pos) < 0.35)) || byNear[0];
}

function startAction(def, loc, faceTarget) {
  const a = me.avatar;
  goalEvent('act:' + def.id);
  const standPos = a.root.position.clone();
  // now and then a comment on what you're doing, partway through (long or open-ended actions: after 3-9 s)
  const span = def.dur ? def.dur : 12;
  me.action = { def, loc, t: 0, standPos, quipAt: ACTION_THOUGHTS[def.id] && Math.random() < 0.35 ? Math.min(span * (0.25 + Math.random() * 0.35), 3 + Math.random() * 6) : Infinity };
  if (def.seat && loc?.seat) {
    const seat = loc.seats ? seatFor(loc, a) : loc.seat;
    a.setPose(seat.pos, seat.yaw, def.anim === 'sit' && seat.lounge ? 'lounge' : def.anim, def.id, def.icon);
  } else {
    let yaw = a.targetYaw;
    if (faceTarget) { const p = a.root.position; yaw = Math.atan2(faceTarget.x - p.x, faceTarget.z - p.z); }
    a.setPose(standPos, yaw, def.anim, def.id, def.icon);
  }
  sendPose();
  showActionChip(def);
  if (def.outfit) openCreator('edit', def.outfit, faceTarget);
  if (def.jobs) openJobPicker();
  def.open?.(loc, def);
}

function stopAction(send = true) {
  if (!me.action) return;
  const a = me.avatar;
  const { standPos, earned } = me.action;
  if (me.action.def.game) closeFarmGame();
  me.action = null; $('pubGame').hidden = true;
  if (earned >= 1) addMoney(Math.floor(earned), `Earned 🪙${Math.floor(earned)} freelancing`);
  a.setPose(standPos, a.targetYaw, 'idle');
  hideActionChip();
  if (send) sendPose();
}

function updateAction(dt) {
  const act = me.action;
  if (!act) return;
  act.t += dt;
  const d = act.def;
  const boost = act.loc?.dx ? DELUXE_GAIN : 1; // (deluxe furniture: does you good faster)
  for (const [k, v] of Object.entries(d.gain || {})) me.needs[k] = clampNeed(me.needs[k] + v * (v > 0 ? boost : 1) * dt);
  const joy = taste(me.traits, d.id);
  if (joy) me.needs.fun = clampNeed(me.needs.fun + (joy > 0 ? 1.2 : -1) * dt);
  for (const [k, v] of Object.entries(d.skill || {})) {
    const up = addSkill(me.skills, k, v * dt * learnRate() * skillRate(me.traits, k));
    if (up) skillUp(SKILLS.find(x => x.key === k), up);
  }
  if (d.earn) act.earned = (act.earned || 0) + (d.earn.base + d.earn.per * skillLevel(me.skills, d.earn.skill)) * dt;
  if (act.t >= act.quipAt) {
    act.quipAt = Infinity;
    if (performance.now() > me.avatar.bubbleUntil && mayBark(24000)) think(pickOne(ACTION_THOUGHTS[d.id]));
  }
  if (d.outfit || d.jobs || d.game) return; // these end when their panel (or game) closes
  if (d.dur) setActionProgress(act.t / d.dur);
  else if (d.untilFull) setActionProgress(me.needs[d.untilFull] / 100);
  const full = d.untilFull && me.needs[d.untilFull] >= 100;
  if ((d.dur && act.t >= d.dur) || full) {
    if (d.clean && act.loc) finishCleaning(act.loc);
    if (d.fix && act.loc) finishRepair(act.loc, d);
    d.done?.(act.loc);
    if (DRINKS[d.id]) drinkUp(DRINKS[d.id]);
    if (d.mug) me.avatar.hold('mug', 120); // carry the coffee around for a while
    if (d.sell) {
      const price = 8 + 12 * skillLevel(me.skills, 'creativity') + Math.round(Math.random() * 10);
      addMoney(price, `Someone paid 🪙${price} for your pretentious crap 🎨`);
      goalEvent('sell');
    }
    if (joy && act.t >= 3 && !d.trait) feel(joy > 0 ? 'element' : 'ick');
    if (MOOD_AFTER[d.id] && act.t >= 4) feel(MOOD_AFTER[d.id]); // (not for a two second shower)
    stopAction();
  }
}

// ----- moods: what happens to you sticks for a while (see moods.js) -----
function feel(id) { goalEvent('mood:' + id); if (isImmune(me.traits, id)) return; me.moods = addMood(me.moods, id); renderMoods(); }
const learnRate = () => 1 + moodSum(me.moods) / 60;  // half speed .. one and a half
const payRate = () => 1 + moodSum(me.moods) / 200;   // 15% less .. 15% more
let moodKey = '';
function renderMoods() {
  const now = Date.now();
  if (me.moods.some(m => m.until <= now)) me.moods = me.moods.filter(m => m.until > now);
  const sum = moodSum(me.moods); me.avatar.mood = sum >= 12 ? 'smile' : sum <= -12 ? 'sad' : 'deadpan'; // (your face)
  const key = me.moods.map(m => m.id).join(); if (key === moodKey) return;
  moodKey = key;
  const box = $('moods'); box.replaceChildren(); box.hidden = !me.moods.length;
  for (const m of me.moods) {
    const d = MOODS[m.id], b = document.createElement('button');
    b.type = 'button'; b.className = d.v > 0 ? 'up' : 'down'; b.textContent = d.icon; b.title = d.label;
    b.addEventListener('click', () => {
      const left = Math.max(1, Math.round((m.until - Date.now()) / 60000)), pct = Math.round((learnRate() - 1) * 100);
      tipAt(b, `${d.icon} ${d.label}`, `${left} min left. ${pct ? `All in all you're learning ${Math.abs(pct)}% ${pct > 0 ? 'faster' : 'slower'}.` : ''}`);
    });
    box.append(b);
  }
}
// ----- drinking: a few make everything better, then they don't -----
const DRINKS = { beer: 24, partydrink: 10, coffee: -25 }; // how much each one does (0 = sober, 100 = it's coming back up)
let booze = 0, peakBooze = 0;
function drinkUp(n) {
  booze = Math.max(0, booze + n); peakBooze = Math.max(peakBooze, booze);
  if (booze >= 100) {
    booze = 50;
    me.needs.hunger = clampNeed(me.needs.hunger - 25); me.needs.hygiene = clampNeed(me.needs.hygiene - 20);
    if (!dropMess('puke', ...myTile(), myLevel())) sound.play('burp');
    feel('queasy'); goalEvent('puked');
    toast('🤮 It all came back up. Some of it was from Tuesday.', 4000);
    think(pickOne(['Better out than in.', "I'm never drinking again. Today.", 'I can see... carrots?', "That was {food}. I remember it going in.", "Sorry, {person}. Sorry, shoes."]));
  } else if (n > 0 && booze > 60) feel('hammered');
  else if (n > 0 && booze > 20) feel('tipsy');
  me.avatar.drunk = Math.max(0, Math.min(1, (booze - 15) / 70));
}
function boozeTick(dt) {
  if (!booze && !peakBooze) return;
  drinkUp(-0.3 * dt);
  if (booze > 0) return;
  if (peakBooze > 60) { feel('hungover'); toast('🤯 And here comes the hangover.', 3500); }
  peakBooze = 0;
}
/** What you say after a few too many. */
function slur(text) {
  if (booze < 45) return text;
  return text.replace(/s(?!h)/gi, m => (m === 'S' ? 'Sh' : 'sh')).replace(/[aeou](?=\w)/gi, v => (Math.random() < 0.25 ? v + v : v))
    .replace(/ /g, () => (Math.random() < 0.12 ? ' *hic* ' : ' ')).slice(0, 120);
}
const PASSOUT = { id: 'passout', label: 'Passed out cold', icon: '😵', anim: 'sleep', dur: 15, gain: { energy: 2 } };
ACTION_ICONS.passout = PASSOUT.icon;
/** Let a need run all the way down and your body takes over. */
function bodyTick(grace = 60000) {
  if (performance.now() < grace) return; // just got here: a minute to find the toilet first
  if (creatorOpen || build.active || me.work || $('hud').hidden) return;
  if (me.needs.bladder <= 0 && !(me.action?.def.gain?.bladder > 0)) {
    const inBed = me.action?.def.anim === 'sleep' && me.action.loc;
    me.needs.bladder = 70; me.needs.hygiene = clampNeed(me.needs.hygiene - 45);
    feel('peed'); sound.play('pee');
    toast(inBed ? '💦 You wet the bed. As an adult.' : '💦 You pissed yourself. Everyone saw. Even the cat.', 4500);
    think(pickOne(['This never happened.', "It's sweat. It's SWEAT.", 'Warm. Then cold. Then shame.', 'I spilled a drink. In my lap. A warm drink.', "If anyone asks, it was {animal}.", "At least my {bit}'s warm."]));
  }
  if (me.needs.energy <= 0 && !(me.action?.def.gain?.energy > 0)) {
    me.needs.energy = 4;
    stopAction(false); startAction(PASSOUT, null, null);
    toast('😵 You passed out where you stood.', 4000);
  }
  if (me.needs.hunger <= 0 && !me.moods.some(m => m.id === 'starving')) feel('starving');
}

// ----- life events: now and then something happens at home and you choose what to do (see events.js) -----
// Half the time it's somebody at the door instead (see visits.js): they walk up the path and knock, and it plays
// out with them there.
// Events count down in play time, not clock time: only while you're actually here playing (at home, the game open,
// you've touched it lately), so a break doesn't leave one waiting the moment you're back. And there's a grace period
// when you start and when you come back from a break, so nobody's greeted by a knock at the door.
const EVENT_GRACE = 180000, AWAY = 180000; // (3 minutes' peace; a break is 3 minutes or more)
let event = null, eventWait = 300000 + Math.random() * 180000; // event: { def, until, visit? }; eventWait: ms of play till the next one
let lastEventTick = 0, awaySince = 0;
const recentEvents = [];
VISITS.push(BOTTLE_VISIT); // (a neighbour after a bottle: see still.js)
function eventTick() {
  const now = performance.now();
  boarderTick();
  const here = !(party.on || room !== homeLot() || creatorOpen || build.active || me.work || document.hidden || now - lastInput > 90000);
  const gap = lastEventTick ? now - lastEventTick : 0; lastEventTick = now; // (a big gap: the game was minimised, nothing ran)
  if (!here) awaySince ||= now - gap;
  else {
    if (awaySince && now - awaySince > AWAY || gap > AWAY) eventWait = Math.max(eventWait, EVENT_GRACE); // (back from a break)
    awaySince = 0;
    if (!event) eventWait -= Math.min(gap, 1000);
  }
  // someone at the door (or an event up) waits for you too: time you're not playing (minimised, building, away) doesn't count
  if (event) { const lost = here ? Math.max(0, gap - 1000) : gap; if (lost) { event.until += lost; if (Number.isFinite(event.reknock)) event.reknock += lost; } }
  if (event) {
    if (event.visit) { visitTick(now); return; }
    if (now > event.until && !(event.open && !$('menu').hidden)) {
      const raid = event.def === RAID, customs = event.def === CUSTOMS_VISIT; endEvent();
      if (customs) customsLooksRound({}, (text) => openMenu(`${CUSTOMS_VISIT.icon} ${CUSTOMS_VISIT.title}`, [{ icon: '👍', label: 'OK', run: closeMenu }], innerWidth / 2, innerHeight / 2, 'Nobody answered, so Mr Pratt let himself in. He has a form for that. ' + text));
      if (raid) dunkLooksRound('Nobody answered, so Officer Dunk let himself in. ', (text) => openMenu(`${RAID.icon} ${RAID.title}`, [{ icon: '👍', label: 'OK', run: closeMenu }], innerWidth / 2, innerHeight / 2, text)); // pretending you're out doesn't work
    }
    return;
  }
  if (!here || eventWait > 0) return;
  if (heat() > 45 && Math.random() < heat() / 100) { dunkToDoor(() => startEvent(RAID)); eventWait = 90000; return; }
  if (cheat() > 40 && Math.random() < cheat() / 120) { customsToDoor(() => startEvent(CUSTOMS_VISIT)); eventWait = 90000; return; }
  if (Math.random() < 0.6 && startVisit()) return;
  startEvent(pickEvent({ hour: clock.hour, night: clock.hour >= 21 || clock.hour < 5, money: me.money, job: !!me.job, season: weather.state.season.id, weather: weather.state.id }, recentEvents));
}
// ----- events, acted out (see acts.js): who's in them turns up, and what you pick happens on the lot -----
let stage = null;
const stages = new Set(); // (still playing: one that's ending tidies itself away)
const PROP_BUILD = {
  parcel: (g) => { boxOn(g, 0.42, 0.3, 0.32, '#b08a5a', 0.15); boxOn(g, 0.43, 0.05, 0.33, '#d9c38a', 0.2); },
  boxes: (g) => { boxOn(g, 0.45, 0.3, 0.35, '#b08a5a', 0.15); boxOn(g, 0.4, 0.28, 0.32, '#c49a62', 0.44, 0.05); boxOn(g, 0.35, 0.25, 0.3, '#b08a5a', 0.7, -0.04); },
  wallet: (g) => { boxOn(g, 0.18, 0.04, 0.12, '#5a3a22', 0.02); boxOn(g, 0.1, 0.045, 0.02, '#3d7a4a', 0.025).position.x = 0.03; },
  letter: (g) => { boxOn(g, 0.26, 0.012, 0.15, '#c9a46a', 0.006).rotation.y = 0.4; },
  card: (g) => { boxOn(g, 0.2, 0.012, 0.15, '#e7b7c8', 0.006).rotation.y = -0.3; },
  sock: (g) => { boxOn(g, 0.22, 0.05, 0.08, '#e8e2d4', 0.025); },
  note: (g) => { boxOn(g, 0.15, 0.01, 0.1, '#ffffff', 1.36).rotation.y = 0.2; },
  poop: (g) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon({ color: '#ece8dc' })); m.scale.y = 0.4; m.position.y = 0.02; g.add(m); },
  nest: (g) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 12), toon({ color: '#7a5a34' })); m.rotation.x = Math.PI / 2; m.position.y = 0.05; g.add(m); },
  snowman: (g) => {
    for (const [r, y] of [[0.42, 0.38], [0.3, 0.98], [0.2, 1.42]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), toon({ color: '#f4f6fa' })); m.position.y = y; m.castShadow = true; g.add(m); }
    const n = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 8), toon({ color: '#e07a2a' })); n.rotation.x = Math.PI / 2; n.position.set(0, 1.42, 0.28); g.add(n);
    for (const x of [-0.07, 0.07]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), toon({ color: '#1a1a1a' })); e.position.set(x, 1.5, 0.17); g.add(e); }
  },
};
function boxOn(g, w, h, d, c, y, x = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon({ color: c })); m.position.set(x, y, 0); m.castShadow = true; g.add(m); return m; }
/** A speech bubble that isn't anyone's: a noise from in the walls, a critter's squawk. */
function floater(parent, y) {
  const el = document.createElement('div'); el.className = 'bubble text hidden';
  const o = new CSS2DObject(el); o.position.y = y; parent.add(o);
  let until = 0;
  return { o, el, say(t, ms = 2600) { el.textContent = t; el.className = 'bubble text'; until = performance.now() + ms; }, tick() { if (until && performance.now() > until) { until = 0; el.className = 'bubble text hidden'; } } };
}
/** How long a line needs on screen before the next one may start (so two never pop up at once). */
const readMs = (t) => Math.min(5000, 1500 + String(t).length * 55);
let stageFree = 0; // (shared by every scene: one leaving while the next arrives still take turns)
const plain = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function makeStage() {
  const s = {}, timers = [], crits = [], props = [], noises = [], cars = [], held = [];
  // Everyone in the scene takes turns: a line waits till the last one's been read. And nobody says out loud what the
  // event's card already says (the card's on screen: the same words in a bubble too is just doubled).
  let card = '';
  s.heard = (t) => { card += ' ' + plain(t) + ' '; };
  let mainFree = 0; // (when the last line that matters has been read: noises and critters muttering don't count)
  const turn = (text, show, bg) => {
    if (!text) return 0;
    const p = plain(text); if (p.length >= 8 && card.includes(p)) return 0;
    const now = performance.now(), at = Math.max(now, stageFree); stageFree = at + readMs(text); if (!bg) mainFree = stageFree;
    if (at - now < 30) show(); else timers.push(setTimeout(() => !over && show(), at - now));
    return at - now;
  };
  const idle = () => performance.now() >= stageFree;
  // Whoever the scene's waiting for (someone walking up, a van pulling in): the event's button comes up once they're
  // all here, so the postie's at the door with the envelope before you're asked about it (see startEvent).
  let pending = 0, armed = false;
  const ready = () => { if (armed && pending <= 0) { armed = false; s.onReady?.(); } };
  s.arm = () => { armed = true; ready(); };
  const coming = () => { pending++; let done = false; return () => { if (done) return; done = true; pending--; ready(); }; };
  let over = false, ended = false, focus = null, side = Math.random() < 0.5 ? -1 : 1, wall = null, ceil = null;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const pave = (x) => V(x, 0, H / 2 + 0.3);
  const outdoorTile = (fn) => { const out = []; world.onLevel(0, () => { for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (isFree(x, z) && !world.isIndoor(x, z, 0) && fn(x, z)) out.push([x, z]); }); return out; };
  const doorAt = () => {
    const d = doorstep(); if (d !== BUS) return tileCenter(d[0], d[1]);
    const i = insideSpot(); if (!i) return frontEntry(); // (no door: just outside the way in)
    for (const [dx, dz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (!world.wallBetween(i[0], i[1], i[0] + dx, i[1] + dz) && !world.isIndoor(i[0] + dx, i[1] + dz, 0)) return tileCenter(i[0] + dx, i[1] + dz);
    return frontEntry();
  };
  const indoor = () => { const rs = world.houseMap().rooms.filter(r => !r.l); return rs.length ? roomSpot(pickOne(rs)) : null; };
  const near = (p, d = 0.9) => { const me0 = me.avatar.root.position, v = me0.clone().sub(p).setY(0); if (v.lengthSq() < 0.01) v.set(0, 0, 1); return p.clone().add(v.normalize().multiplyScalar(d)); };
  const where = (w) => {
    if (w?.isVector3) return w.clone();
    switch (w) {
      case 'me': return me.avatar.root.position.clone();
      case 'door': return doorAt();
      case 'step': { const d = doorAt(), [tx, tz] = worldToTile(d); for (const dx of [1, -1]) if (world.onLevel(0, () => isFree(tx + dx, tz)) && !world.wallBetween(tx, tz, tx + dx, tz)) return tileCenter(tx + dx, tz); return d.clone().add(V(0.35, 0, 0.3)); }
      case 'gate': return frontEntry();
      case 'kerb': return pave((cars[0]?.g.position.x ?? frontEntry().x + 2.2) - 0.4).setZ(H / 2 + 0.9);
      case 'far': return pave(side * (W / 2 + 4));
      case 'car': return cars[0] ? cars[0].g.position.clone() : frontEntry();
      case 'lawn': {
        const d = worldToTile(doorAt()), g = worldToTile(frontEntry());
        const t = outdoorTile((x, z) => z > d[1] + 1 && z < H - 1 && Math.abs(x - g[0]) >= 2 && Math.abs(x - g[0]) <= 6);
        return t.length ? tileCenter(...pickOne(t)) : frontEntry();
      }
      case 'kitchen': {
        const its = [...world.items.values()].filter(i => !i.l && ['fridge', 'counter', 'stove', 'ksink', 'minifridge', 'island'].includes(i.type)), out = [];
        world.onLevel(0, () => { for (const i of its) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1]]) { const x = i.x + dx, z = i.z + dz; if (isFree(x, z) && world.isIndoor(x, z, 0)) out.push([x, z]); } });
        return out.length ? tileCenter(...pickOne(out)) : indoor() || doorAt();
      }
      case 'inside': return indoor() || doorAt();
      case 'wall': if (!wall) { // somewhere indoors against a wall (the noise is in it)
        const out = []; world.onLevel(0, () => { for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (isFree(x, z) && world.isIndoor(x, z, 0) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => world.wallBetween(x, z, x + a, z + b) && world.isIndoor(x + a, z + b, 0))) out.push([x, z]); });
        wall = out.length ? tileCenter(...pickOne(out)) : indoor() || doorAt();
      } return wall.clone();
      case 'ceiling': if (!ceil) ceil = indoor() || doorAt(); return ceil.clone();
    }
    const t = typeof w === 'string' && thing(w); // (a critter, or someone, by name)
    return t ? t.clone() : frontEntry();
  };
  const critOf = (kind) => crits.find(c => c.kind === kind && !c.gone);
  const thing = (n) => n === 'me' ? me.avatar.root.position : n === 'car' ? cars[0]?.g.position : critOf(n)?.g.position || party.get(n)?.av.root.position || props.find(p => p.type === n)?.g.position;
  let live = 0; // (things still to happen: s.later timers not yet run)
  const later = (ms, fn) => { live++; timers.push(setTimeout(() => { live--; if (!over && room === homeLot()) try { fn(); } catch (e) { report(e); } }, ms)); };
  s.later = later;
  s.focus = (w) => { focus = w; };
  s.focusAt = () => (focus ? (focus === 'me' ? me.avatar.root.position.clone() : where(focus)) : null);
  s.name = () => me.name || 'you';
  s.near = (n) => { const p = thing(n); return p ? near(p, n === 'car' ? 2.4 : 0.9) : where('me'); }; // (a car's big: beside it, not in it)
  s.at = (type) => props.find(p => p.type === type)?.g.position.clone() || where('me');
  s.say = (who, text) => {
    if (!text) return;
    if (who === 'me') { turn(text, () => me.avatar.showBubble(text, 3500, true)); return; }
    const c = critOf(who); if (c) { turn(text, () => c.bub.say(text, readMs(text) + 900)); return; }
    turn(text, () => party.get(who)?.av.showBubble(text, 3500, true));
  };
  // you
  s.me = (anim, secs, line) => {
    stopAction(false); me.avatar.path = []; me.avatar.anim = anim; if (line) s.say('me', line);
    setTimeout(() => { if (me.avatar.anim === anim && !me.avatar.moving) me.avatar.anim = 'idle'; }, secs * 1000);
  };
  s.phone = (line) => { me.avatar.hold('phone', 9); s.say('me', line); };
  s.walk = (w, then, run) => {
    stopAction(false);
    let [tx, tz] = worldToTile(where(w));
    if (tx < 0 || tx >= W || tz < 0 || tz >= H) { // (off the lot: as far as the edge of it, then out of sight down the street for a bit)
      const cx = Math.max(0, Math.min(W - 1, tx)), cz = Math.max(0, Math.min(H - 1, tz));
      const t = outdoorTile(() => true).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz))[0];
      if (t) [tx, tz] = t;
      if (w === 'far') { const f = then; then = () => { me.avatar.anim = 'away'; setTimeout(() => { if (me.avatar.anim === 'away') me.avatar.anim = 'idle'; f?.(); }, 3000); }; }
    }
    if (!walkTo(tx, tz, () => later(150, () => then?.()), null, 0)) { then?.(); return; }
    if (run) me.avatar.anim = 'run';
  };
  // other people
  s.npc = (id, w, line, o = {}) => {
    const def = NPC_DEFS.get(id); if (!def) { o.then?.(null); return; }
    if (party.has(id)) { s.say(id, line); o.then?.(party.get(id)); return; }
    const walker = neighbors.get(id); if (walker) { walker.onDone = null; neighbors.remove(walker); } // (they were passing: now they're coming here)
    const to = where(w), here = coming();
    const go = (from) => {
      const g0 = party.call(def, from, to, (g) => {
        here();
        if (over) return;
        g.av.faceTowards(w === 'door' || w === 'step' ? (frontDoor()?.center || me.avatar.root.position) : me.avatar.root.position);
        if (line) turn(line, () => g.av.showBubble(line, 3500, true));
        o.then?.(g);
      });
      if (g0) g0.stage = s; // (the scene's: they go when it's over)
      else here(); // (couldn't get here: don't wait for them)
    };
    if (o.van) { s.van(o.van.kind, o.van.paint, o.van.o, 'gate', (c) => { const at = V(c.g.position.x - 0.7, 0, H / 2 + 1.0); exitAt.set(id, { at, car: c }); go(at); }); return; }
    if (o.from === 'van' && cars[0]) { const at = V(cars[0].g.position.x - 0.7, 0, H / 2 + 1.0); exitAt.set(id, { at, car: cars[0] }); go(at); return; }
    go(pave(side * (W / 2 + 6)));
  };
  s.leave = (id, line) => { const g = party.get(id); if (!g) return; const wait = line ? turn(line, () => g.av.showBubble(line, 3000, true)) : 0; setTimeout(() => party.get(id) === g && party.leave(g), wait + (line ? 1800 : 300)); };
  const walkNpc = (id, w, line, run) => { const g = party.get(id); if (!g) return; const path = party.opts.route(g.av.root.position, where(w)); if (!path) return; g.av.setPath(path, () => line && turn(line, () => g.av.showBubble(line, 3500, true))); if (run) g.av.anim = 'run'; };
  s.goIn = (id, w, line) => walkNpc(id, w, line);
  s.run = (id, w) => walkNpc(id, w, null, true);
  // animals
  s.critter = (kind, w, line) => {
    const m = critterModel(kind), at = where(w); if (crits.some(c => !c.gone && c.g.position.distanceTo(at) < 0.4)) at.x += 0.6;
    m.g.scale.multiplyScalar(1.35); // (big enough to see from up here)
    m.g.position.copy(at); m.g.rotation.y = Math.random() * 6; scene.add(m.g);
    const c = { kind, m, g: m.g, path: [], speed: 1.2, bird: kind === 'seagull' || kind === 'pigeon', bub: floater(m.g, kind === 'seagull' || kind === 'pigeon' ? 0.5 : 0.6), t: Math.random() * 9 };
    crits.push(c); c.line = line; c.nextSay = performance.now() + 600 + Math.random() * 800;
    return c;
  };
  const sendCrit = (c, to, speed, then) => { const path = c.bird ? [to] : party.opts.route(c.g.position, to) || [to]; c.path = path.map(p => p.clone()); c.speed = speed; c.then = then; };
  const gone = (c) => { c.gone = true; c.path = []; scene.remove(c.g); };
  s.runOff = (kind, line, slow) => { const c = critOf(kind); if (!c) return; if (line) turn(line, () => c.bub.say(line, readMs(line) + 900)); c.leaving = true; sendCrit(c, pave(side * (W / 2 + 8)), slow ? 1.1 : 3.4, () => gone(c)); };
  s.flyOff = (kind, line) => { const c = critOf(kind); if (!c) return; if (line) turn(line, () => c.bub.say(line, readMs(line) + 900)); c.leaving = true; c.fly = true; sendCrit(c, c.g.position.clone().add(V(side * 14, 9, 6)), 4.5, () => gone(c)); };
  s.scurry = (kind) => { const c = critOf(kind); if (!c) return; const p = c.g.position.clone().add(V((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3)); const [x, z] = worldToTile(p); if (world.onLevel(0, () => isFree(x, z))) sendCrit(c, tileCenter(x, z), 3.5); };
  // cars and vans
  s.van = (kind, paint, o = {}, w = 'gate', then, x = {}) => {
    const tr = scenery.traffic; if (!tr) return;
    const gx = frontEntry().x, lawn = w === 'lawn' ? lawnBay() : null, here = coming();
    const at = w === 'path' ? gx : w === 'lawn' ? (lawn ? lawn.x : gx + 4.5) : gx + 2.6 + cars.length * 5;
    const c = tr.park(kind, paint, at, () => {
      here();
      if (over) return;
      if (x.alarm) c.alarm = true;
      if (w === 'lawn') { // up the kerb and onto the grass (or, if there's nowhere free, half up on the pavement)
        tr.hold(c); held.push(c);
        const p = c.g.position;
        c.drive = lawn ? { from: p.clone(), to: V(p.x, 0, lawn.z), r0: 0, r1: -Math.PI / 2 + 0.25, t: 0 }
          : { from: p.clone(), to: V(p.x + 1.5, 0.12, H / 2 + 1.3), r0: 0, r1: 0.12, t: 0 };
      }
      then?.(c);
    }, o);
    cars.push(c); return c;
  };
  /** Somewhere on the front lawn a car could drive onto from the street: two tiles wide, five deep from the edge of the
   *  lot, nothing built or put there, no walls or fences in the way. Null if there isn't one (you've built on it all). */
  const lawnBay = () => {
    const gx = worldToTile(frontEntry())[0], ok = [];
    world.onLevel(0, () => {
      for (let x = 0; x < W - 1; x++) {
        if (Math.abs(x - gx) <= 1 || Math.abs(x + 1 - gx) <= 1) continue; // (not across the front path)
        let free = true;
        for (let z = H - 5; z < H && free; z++) for (const cx of [x, x + 1]) {
          if (!isFree(cx, z) || world.isIndoor(cx, z, 0)) free = false;
          else if (z > H - 5 && world.wallBetween(cx, z - 1, cx, z)) free = false;
        }
        if (free && (world.wallBetween(x, H - 1, x + 1, H - 1) || world.wallBetween(x, H - 3, x + 1, H - 3))) free = false;
        if (free) for (const it of world.items.values()) { // (nothing put there either, even things you can walk past: gnomes, lights, rugs; and clear of trees, their tops spread a couple of tiles)
          if ((it.l || 0) !== 0) continue;
          const f = footprint(it.type, it.face), m = it.type === 'tree' ? 2 : 0;
          if (it.x + f.w > x - m && it.x < x + 2 + m && it.z + f.d > H - 5 - m && it.z < H) { free = false; break; }
        }
        if (free) ok.push(x);
      }
    });
    if (!ok.length) return null;
    const x = ok.sort((a, b) => Math.abs(a - gx - 4) - Math.abs(b - gx - 4))[0];
    return { x: tileCenter(x, 0).x + 0.5, z: tileCenter(0, H - 3).z };
  };
  s.sink = () => { const c = cars[0]; if (c) { c.g.position.y = -0.1; c.g.rotation.z = 0.05; c.alarm = false; } };
  // things
  s.prop = (type, w, o = {}) => {
    const g = new THREE.Group(); (PROP_BUILD[type] || PROP_BUILD.parcel)(g);
    const p = where(w); g.position.set(p.x, p.y || 0, p.z); g.rotation.y = Math.random() * 0.6 - 0.3; scene.add(g);
    props.push({ type, g, shake: o.shake }); sound.play('pop');
  };
  s.take = (type) => { const i = props.findIndex(p => p.type === type); if (i >= 0) { scene.remove(props[i].g); props.splice(i, 1); sound.play('pop'); } };
  s.noise = (lines, w, every = 4000) => {
    const at = w === 'car' ? null : where(w), host = w === 'car' && cars[0] ? cars[0].g : scene;
    const y = w === 'ceiling' ? 2.3 : w === 'wall' ? 1.5 : w === 'car' ? 2.2 : w === 'far' ? 1.9 : 1.2;
    const f = floater(host, y); if (at) f.o.position.set(at.x, y, at.z);
    const n = { f, host, next: performance.now() + 400, every: every >= 99999 ? every : Math.max(9000, every * 2.5), lines }; // (now and then, not nonstop)
    noises.push(n);
  };
  s.quiet = () => { for (const n of noises.splice(0)) n.host.remove(n.f.o); };
  s.tick = (dt) => {
    const now = performance.now();
    if (!ended && room !== homeLot()) s.end(0, true);
    const asking = !$('menu').hidden; // (quiet while you're choosing)
    for (const n of noises) { n.f.tick(); if (now > n.next && idle() && !asking) { n.next = now + n.every; const l = pickOne(n.lines); turn(l, () => n.f.say(l, readMs(l) + 900), true); } }
    for (const p of props) if (p.shake) p.g.rotation.z = Math.sin(now / 40) * 0.06 * (Math.sin(now / 700) > 0.3 ? 1 : 0);
    for (const c of held) if (c.drive && c.drive.t < 1) {
      const d = c.drive; d.t = Math.min(1, d.t + dt / 2.6); const k = d.t * d.t * (3 - 2 * d.t);
      c.g.position.lerpVectors(d.from, d.to, k); c.g.rotation.y = d.r0 + (d.r1 - d.r0) * k;
      if (d.t >= 1 && d.done) d.done();
    }
    for (const c of crits) {
      if (c.gone) continue;
      c.bub.tick(); c.t += dt;
      if (c.line && !ended && !c.leaving && performance.now() > c.nextSay && idle() && !asking) { c.nextSay = performance.now() + 15000 + Math.random() * 5000; turn(c.line, () => c.bub.say(c.line, readMs(c.line) + 900), true); } // (till you do something about it)
      const p = c.g.position, to = c.path[0];
      if (to) {
        const v = to.clone().sub(p), dist = v.length(), step = c.speed * dt;
        if (dist <= step) { p.copy(to); c.path.shift(); if (!c.path.length) { const f = c.then; c.then = null; f?.(); } }
        else { p.add(v.multiplyScalar(step / dist)); c.g.rotation.y = Math.atan2(to.x - p.x, to.z - p.z); }
        if (c.m.body) c.m.body.position.y = (c.bird ? 0.1 : 0.17) + Math.abs(Math.sin(c.t * (c.bird ? 30 : 14))) * 0.03;
        if (c.fly && c.m.wings) for (const [i, w] of c.m.wings.entries()) w.rotation.z = (i ? 1 : -1) * (0.3 + Math.sin(c.t * 30) * 0.9);
      } else if (c.m.head) { c.m.head.rotation.y = Math.sin(c.t * 0.9) * 0.5; if (c.m.tailSegs) c.m.tailSegs[0].rotation.x = 0.6 + Math.sin(c.t * 3) * 0.3; }
    }
  };
  /** Nothing left to see: nobody on their way, nobody walking, every line read, nothing still to happen. */
  s.settled = () => pending <= 0 && live <= 0 && performance.now() >= mainFree && !me.avatar.moving
    && !crits.some(c => !c.gone && !c.leaving && c.path.length) && ![...party.guests.values()].some(g => g.stage === s && g.av.moving);
  /** Call `fn` once the scene has played out (settled for a moment, and at least `min` ms on), or after `cap` regardless. */
  s.whenDone = (fn, min = 1500, cap = 45000) => {
    const t0 = performance.now(); let calm = 0;
    const iv = setInterval(() => {
      const t = performance.now() - t0; calm = s.settled() ? calm + 250 : 0;
      if ((t >= min && calm >= 1000) || t >= cap) { clearInterval(iv); fn(); }
    }, 250);
  };
  /** Tidy up in `ms`: whoever's left goes home, the animals run off, the vans drive away. */
  s.end = (ms = 0, now = false) => {
    if (ended) return; ended = true;
    const tidy = () => {
      over = true; timers.forEach(clearTimeout); s.quiet();
      for (const c of crits) if (!c.gone && !c.leaving) { if (now) gone(c); else if (c.bird) s.flyOff(c.kind); else s.runOff(c.kind); }
      for (const p of props.splice(0)) scene.remove(p.g);
      for (const g of [...party.guests.values()]) if (exitAt.has(g.def.id) || EXTRAS.some(e => e.id === g.def.id) || g.stage === s) party.leave(g);
      const tr = scenery.traffic;
      for (const c of held) { if (now) { tr.release(c); continue; } c.drive = { from: c.g.position.clone(), to: V(c.g.position.x + 2, 0, tr.roadZ - 1.05), r0: c.g.rotation.y, r1: 0, t: 0, done: () => tr.release(c) }; }
      for (const c of cars) if (!held.includes(c)) setTimeout(() => c.leave(), now ? 0 : 1500 + Math.random() * 1500);
      setTimeout(() => { for (const c of crits) if (!c.gone) gone(c); stages.delete(s); }, now ? 0 : 12000);
    };
    if (ms) setTimeout(tidy, ms); else tidy();
  };
  stages.add(s);
  return s;
}
function stageTick(dt) { for (const s of stages) s.tick(dt); }
function startEvent(def) {
  if (!def) return;
  event = { def, until: performance.now() + 75000 };
  recentEvents.push(def.id); if (recentEvents.length > 10) recentEvents.shift();
  const ev = event, b = $('event');
  const show = () => { // (the button, once there's something to see: see makeStage's onReady)
    if (event !== ev || ev.shown) return; ev.shown = true; ev.until = performance.now() + 75000;
    b.textContent = `${def.icon} ${def.title}`; b.hidden = false; if (performance.now() - lastSfx > 1500) sound.play('ding'); // (not on top of a knock)
  };
  b.hidden = true;
  if (stage) { stage.end(0); stage = null; }
  if (ACTS[def.id] && room === homeLot()) {
    stage = makeStage(); stage.heard(def.title); stage.heard(def.text); stage.onReady = show;
    try { ACTS[def.id].start(stage); } catch (e) { report(e); }
    stage.arm(); setTimeout(show, 60000); // (somebody got lost on the way: on with it anyway)
  } else show();
}
function endEvent() {
  if (stage) { stage.end(1500); stage = null; } // (nobody answered: they give up and go)
  event = null; $('event').hidden = true;
  eventWait = 480000 + Math.random() * 480000; // (8 to 16 minutes: they were coming too thick and fast)
}
/** "{name}" and "{gossip}" in what a visit says. */
const visitText = (s, who) => String(s || '').replace(/\{ask\}/g, event?.visit?.ask || '').replace(/\{name\}/g, who?.name.replace(/ \(.*/, '') || 'Someone').replace(/\{gossip\}/g, me.vis.gossip?.t || 'did something');
$('event').addEventListener('click', () => {
  if (!event || event.waiting) return;
  if (stage) { const p = stage.focusAt(); if (p) { grab.ease = 3.5; grab.glide.set((p.x - controls.target.x) * grab.ease, 0, (p.z - controls.target.z) * grab.ease); } } // (look at what's going on)
  const { def } = event, r = $('event').getBoundingClientRect(), c = event.visit || def === CUSTOMS_VISIT ? visitContext() : null;
  event.open = true;
  openMenu(`${def.icon} ${def.title}`, def.choices.filter(ch => !ch.need || (c && ch.need(c))).map(ch => {
    const smooth = def === RAID && ch.skill === 'charisma' && tongueReady(); // (a master of charisma: once a week it can't fail)
    const p = smooth ? 1 : lucky(oddsOf(ch, k => skillLevel(me.skills, k))), sk = SKILLS.find(s => s.key === ch.skill);
    return { icon: ch.icon, label: ch.label + (ch.cost ? ` · 🪙${ch.cost}` : ''), note: smooth ? '✨ sure thing' : p < 1 ? `${sk ? sk.icon + ' ' : ''}${Math.round(p * 100)}%` : '', run: () => { if (smooth) { me.perks.tongue = clock.day; saveProfile(); } chooseEvent(def, ch, p); } };
  }), innerWidth / 2, r.top, event.visit ? visitText(def.text, event.visit.gs[0]?.def) : def.text);
});
const lucky = (p) => (p < 1 ? Math.min(0.95, p + luck(me.traits)) : p);
/** What happened to you: money, needs, skills, mood, mess. Returns the line of numbers for the card. */
function applyResult(r, at = myTile()) {
  if (r.money) addMoney(r.money);
  for (const [k, v] of Object.entries(r.needs || {})) me.needs[k] = clampNeed(me.needs[k] + v);
  for (const [k, v] of Object.entries(r.skill || {})) addSkill(me.skills, k, v);
  if (r.heat) setHeat(heat() + r.heat);
  if (r.customs) setCheat(cheat() + r.customs);
  if (r.empty) emptyStill(true);
  if (r.gift) { const b = bottleList()[0]; if (b) bottleAdd(b.key, -1); }
  if (r.flush) for (const k of Object.keys(me.farm.stash)) if (!product(k).legal) delete me.farm.stash[k];
  if (r.mood) feel(r.mood);
  if (r.junk) dropMess(r.junk, ...at, 0);
  const sign = (n) => (n > 0 ? '+' : '') + n;
  return [r.money && `🪙 ${sign(r.money)}`, ...Object.entries(r.needs || {}).map(([k, v]) => `${NEEDS.find(n => n.key === k)?.icon || k} ${sign(v)}`)].filter(Boolean).join('  ');
}
function chooseEvent(def, c, odds) {
  if (event?.def !== def) { closeMenu(); return; }
  if (c.cost && !pay(c.cost, 'That')) return;
  const gs = event.visit?.gs || null, who = gs?.[0]?.def, st = stage; stage = null;
  closeMenu(); endEvent(); goalEvent('event');
  const won = Math.random() < odds, r = won ? c.win : c.lose;
  if (st) { st.heard(r?.text); let ms; try { ms = ACTS[def.id].then?.(st, def.choices.indexOf(c), won); } catch (e) { report(e); } st.whenDone(() => st.end(1500), typeof ms === 'number' ? Math.min(ms, 20000) : 3000); } // (what you picked, acted out: it ends once it's played out, not on a timer)
  if (r.search) { // he has a look round, and you see how it went once he's done
    dunkLooksRound('', (text) => openMenu(`${def.icon} ${def.title}`, [{ icon: '👍', label: 'OK', run: closeMenu }], innerWidth / 2, innerHeight / 2, `${c.icon} ${c.label}\n\n${text}`));
    return;
  }
  if (r.csearch) { // Customs have a look round (having heard whatever you said first)
    const said = r.text ? visitText(r.text) + '\n\n' : '';
    customsLooksRound(r, (text) => openMenu(`${def.icon} ${def.title}`, [{ icon: '👍', label: 'OK', run: closeMenu }], innerWidth / 2, innerHeight / 2, `${c.icon} ${c.label}\n\n${said}${text}`));
    return;
  }
  if (def === CUSTOMS_VISIT) customsOff(won ? pickOne(['Good day.', "I'll see myself out.", '*writes "nothing" on the form*']) : pickOne(["I'll be back. With a bigger torch.", 'Noted.', 'Duty must be paid.']));
  if (def === RAID) dunkOff(won ? pickOne(["Right. I'll be off.", "Don't let me catch you.", '*writes something down*']) : pickOne(["I'll be back.", 'Noted.', "I've got my eye on you."]));
  let text = visitText(r.text, who);
  if (r.sell) text += sellBottle(r.sell, r.mult);
  if (r.present) { // (a parcel: one of the doorstep presents, from nobody in particular)
    const d = pickOne(Object.values(LEAVINGS).filter(x => x.got));
    text = `${d.icon} Inside: ${d.label.replace(/^"?A present"?: /, '')}. ${d.got.text}`; unwrap(d.got);
  }
  const got = applyResult(r, gs ? doorstep() : myTile());
  if (r.pet) { const t = givePet(r.pet, st ? 3600 : 0); if (t) text += '\n\n' + t; }
  if (odds < 1 && won) sound.play('jingle');
  if (gs) { me.vis.n++; goalEvent('visit'); visitThen(def, r, gs); }
  // how it went stays up until you've read it (after a bit, if it's being acted out: so you see it happen first)
  const card = () => openMenu(`${def.icon} ${def.title}`, [{ icon: '👍', label: 'OK', run: closeMenu }], innerWidth / 2, innerHeight / 2, `${c.icon} ${c.label}\n\n${text}${got ? '\n\n' + got : ''}`);
  if (st) st.whenDone(() => { if ($('menu').hidden) card(); else toast(`${c.icon} ${text}`, 6000); }, 1500, 30000); else card(); // (once you've seen it happen)
  saveProfile();
}

// ----- visitors (see visits.js) -----
function visitContext() {
  const types = new Set([...world.items.values()].map(i => i.type));
  return { hour: clock.hour, night: clock.hour >= 21 || clock.hour < 5, day: clock.day, money: me.money, heat: heat(),
    stash: Object.keys(me.farm.stash).some(k => !product(k).legal), season: weather.state.season.id,
    has: (...t) => t.some(x => types.has(x)), rel: (id) => relOf(me.rels, npcPid(id)),
    partied: !!me.partyDay && clock.day - me.partyDay <= 1 && !party.on, pet: true, gossip: me.vis.gossip?.t || '',
    bottles: bottleCount(), rotgut: bottleList().some(b => !b.g), good: bottleList().some(b => b.g >= 2) };
}
/** Somebody comes round. False if nobody can right now. */
function startVisit(force) {
  if (!leading() || [...party.guests.values()].some(g => g.def.id !== me.vis.boarder?.id)) return false;
  const c = visitContext(), v = force ? VISITS.find(x => x.id === force) : pickVisit(c, recentEvents); if (!v) return false;
  const ids = v.who === 'friend' ? [pickOne(LOCALS.filter(d => c.rel(d.id).f >= 25).map(d => d.id))].filter(Boolean)
    : v.who === 'buyer' ? [pickOne(LOCALS.filter(d => d.id !== 'karen' && c.rel(d.id).f > -20 && !party.has(d.id)).map(d => d.id))].filter(Boolean) : v.who; // (buyer: whoever fancies a bottle)
  const defs = ids.map(id => NPC_DEFS.get(id));
  if (!defs.length || defs.some(d => !d || party.has(d.id))) return false;
  for (const d of defs) { const w = neighbors.get(d.id); if (w) { w.onDone = null; neighbors.remove(w); } } // (they were walking past: now they're coming here)
  const side = Math.random() < 0.5 ? -1 : 1, from = new THREE.Vector3(side * (W / 2 + 6), 0, H / 2 + 0.3);
  let to;
  if (v.at === 'hedge') { // already there: asleep by a bush near the street, or failing that anywhere in the front garden
    const bush = [...world.items.values()].filter(i => i.type === 'bush' && !(i.l > 0)).sort((a, b) => b.center.z - a.center.z)[0];
    const [bx, bz] = bush ? worldToTile(bush.center) : BUS, near = [];
    world.onLevel(0, () => { for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (isFree(bx + dx, bz + dz) && !world.isIndoor(bx + dx, bz + dz, 0)) near.push([bx + dx, bz + dz, Math.hypot(dx, dz)]); });
    const t = near.sort((a, b) => a[2] - b[2])[0]; if (!t) return false;
    to = tileCenter(t[0], t[1]); from.copy(to);
  } else to = v.at === 'path' ? party.opts.door() : tileCenter(...doorstep());
  event = { def: v, until: performance.now() + 60000, visit: { gs: [], ask: pickOne(BOTTLE_ASKS) }, waiting: true };
  recentEvents.push(v.id); if (recentEvents.length > 10) recentEvents.shift();
  defs.forEach((d, i) => {
    const at = to.clone().add(new THREE.Vector3([0, 0.75, -0.75][i] || 0, 0, i ? 0.35 : 0)); // (side by side on the step)
    event.visit.gs.push(party.call(d, v.at === 'hedge' ? at : from, at, (g) => visitArrived(v, g)));
  });
  return true;
}
/** Where the front door is, to face it. */
const frontDoor = () => [...world.items.values()].filter(d => d.def.opening === 'door' && !d.def.gate && !d.l).sort((a, b) => b.center.z - a.center.z)[0];
function visitArrived(v, g) {
  if (event?.def !== v) return;
  const d = frontDoor();
  if (v.at === 'hedge') { g.av.setPose(g.av.root.position, Math.random() * 6, 'sleep'); g.av.showBubble('💤 Zzzz', 6000, true); }
  else if (v.at === 'door' && d) g.av.faceTowards(d.center);
  else g.av.faceTowards(me.avatar.root.position);
  if (!event.waiting) return; // (the first one here knocks)
  event.waiting = false; event.until = performance.now() + 75000; event.reknock = performance.now() + 35000;
  knock(v, g);
  const b = $('event'); b.textContent = `${v.icon} ${v.title}`; b.hidden = false;
  minorToast(`${v.at === 'door' ? '🚪' : v.icon} ${visitText(v.knock, g.def)}`, 5000); // (the knock and the button already say someone's here: this is just who, if the screen's clear)
}
function knock(v, g) {
  if (v.at === 'door') { sound.play('knock', 0.9); g.av.showBubble(pickOne(['*knock knock*', '*KNOCK KNOCK KNOCK*', 'Coo-ee!', 'Hello? I can see you.', 'I know you\'re in!']), 3000, true); }
  else sound.play('ding');
}
function visitTick(now) {
  const v = event.def, gs = event.visit.gs.filter(g => party.get(g.def.id) === g);
  if (!gs.length || room !== homeLot()) { $('event').hidden = true; event = null; eventWait = 60000; return; } // (they've gone, or you have)
  if (event.waiting) { if (now > event.until) { for (const g of gs) party.leave(g); $('event').hidden = true; event = null; eventWait = 60000; } return; } // (couldn't get to the door)
  if (event.open && !$('menu').hidden) return;
  if (now > event.reknock) { event.reknock = Infinity; knock(v, gs[0]); }
  if (now < event.until) return;
  endEvent(); // left on the step
  toast(`${v.icon} ${visitText(v.ignore.text, gs[0].def)}`, 6500);
  applyResult(v.ignore, doorstep());
  visitThen(v, v.ignore, gs);
  saveProfile();
}
/** How they take it, and what they do next. */
function visitThen(v, r, gs) {
  gs = gs.filter(g => party.get(g.def.id) === g);
  if (r.rel) for (const g of gs) { const d = r.rel.f != null || r.rel.r != null ? r.rel : r.rel[g.def.id]; if (d) bumpNpc(g.def, d); }
  if (r.gossip) me.vis.gossip = { t: visitText(r.gossip, gs[0]?.def), day: clock.day };
  if (r.story) { me.vis.story = { t: me.vis.gossip?.t || 'did something', k: r.story, day: clock.day }; me.vis.gossip = null; }
  if (r.lodger && gs[0]) me.vis.boarder = { id: gs[0].def.id, rent: r.lodger.rent, until: Date.now() + DAY_MS, day: clock.day };
  if (!gs.length) return;
  if (r.say) setTimeout(() => party.get(gs[0].def.id) === gs[0] && gs[0].av.showBubble(visitText(r.say, gs[0].def), 4500, true), 500);
  gs.forEach((g, i) => setTimeout(() => { if (party.get(g.def.id) === g) visitDo(g, r.then || 'leave', r.ms || 120000); }, 1800 + i * 900));
}
const SLEEP_ON = ['sofa', 'broken_sofa', 'bed', 'broken_bed', 'mattress', 'armchair'], LIE_ON = new Set(['bed', 'broken_bed', 'mattress']);
function visitDo(g, then, ms) {
  const leave = () => party.get(g.def.id) === g && party.leave(g);
  switch (then) {
    case 'storm': party.leave(g); g.av.speed = 4.5; sound.play('grumble', 0.6); break;
    case 'in': party.enter(g, ms); break;
    case 'stretch': party.enter(g, ms, VISIT_MOVES.stretch); break;
    case 'film': party.enter(g, ms, VISIT_MOVES.film); setTimeout(() => party.get(g.def.id) === g && filmVerdict(g), Math.max(8000, ms - 6000)); break;
    case 'sofa': useThing(g, SLEEP_ON, 'sleep', ms, leave) || party.enter(g, ms); break;
    case 'nap': useThing(g, ['armchair', 'chair', 'sofa', 'broken_sofa'], 'sit', ms, leave, '💤 Zzz… the war… Zzz') || party.enter(g, ms); break;
    case 'bath': useThing(g, ['bathtub', 'clawtub', 'hottub'], 'sit', ms, leave, '💤🛁') || useThing(g, ['shower', 'rainshower', 'broken_shower'], 'sit', ms, leave, '💤🚿') || party.enter(g, ms); break;
    case 'loo': useThing(g, ['toilet', 'broken_toilet', 'bidet'], 'sit', 30000, () => { dropMess(Math.random() < 0.5 ? 'stain' : 'bogroll', ...worldToTile(g.av.root.position), world.levelAt(g.av.root.position.y)); g.av.showBubble("I'd give it a minute.", 4000, true); leave(); }, '🚽 …') || leave(); break;
    case 'fridge': useThing(g, ['fridge', 'broken_fridge', 'minifridge'], 'use', 12000, () => party.enter(g, ms), '🍗 Ooh, what\'s this?') || party.enter(g, ms); break;
    case 'dig': digLawn(g, 3); break;
    case 'party': party.enter(g, 60000); freeParty(); break;
    case 'lodge': party.enter(g, Math.max(60000, (me.vis.boarder?.until || 0) - Date.now())); break;
    case 'clean': party.enter(g, 150000); setTimeout(() => guestClean(g, 5), 2500); break;
    case 'gary': leave(); setTimeout(() => { if (room === homeLot()) { toast("🏡 Off round to Gary's…", 2500); setTimeout(() => visitLot('gary'), 1500); } }, 2500); break;
    case 'sing': {
      g.av.anim = 'dance'; let n = Math.ceil(ms / 5000);
      const t = setInterval(() => { if (party.get(g.def.id) !== g || g.state === 'leaving' || --n < 0) { clearInterval(t); leave(); return; } g.av.showBubble(pickOne(['🎶 Fa la la la LAAA', '🎶 …and a PARTRIDGE in a… something', '🎶 Silent niiiight', '🎶 We wish you a merry… is that a stain?', '🎶 Ding dong merrily on HIGH']), 3500, true); }, 5000);
      break;
    }
    default: leave();
  }
}
/** Go and use one of these things (the nearest there is) for a while, then `after`. False if there isn't one to get to. */
function useThing(g, types, anim, ms, after, bubble) {
  const p = g.av.root.position;
  const it = types.map(t => world.nearestOfType(t, p, Infinity)).filter(Boolean).sort((a, b) => a.center.distanceTo(p) - b.center.distanceTo(p))[0];
  const l = it?.l || 0, tile = it?.useTiles.find(([x, z]) => world.onLevel(l, () => isFree(x, z) && world.canUseFrom(it, x, z)));
  const by = tile && tileCenter(...tile).setY(l * LEVEL_H), path = by && party.opts.route(p, by);
  if (!path) return false;
  g.state = 'busy';
  g.av.setPath(path, () => {
    if (party.get(g.def.id) !== g || g.state !== 'busy') return;
    const seat = it.seat && seatFor(it, g.av);
    const sitAs = seat?.lounge ? 'lounge' : 'sit';
    if (seat && anim !== 'use') g.av.setPose(seat.pos.clone(), seat.yaw, anim === 'sleep' && !LIE_ON.has(it.type) ? sitAs : anim === 'sit' ? sitAs : anim); // (asleep sitting up, unless it's a bed)
    else { g.av.faceTowards(it.center); g.av.anim = anim; }
    if (bubble || anim === 'sleep') g.av.showBubble(bubble || '💤', 5000, true);
    setTimeout(() => {
      if (party.get(g.def.id) !== g || g.state !== 'busy') return;
      g.av.setPose(by, g.av.targetYaw, 'idle');
      after ? after() : party.leave(g);
    }, ms);
  });
  return true;
}
/** Detector Derek digs a few holes in your lawn. */
function digLawn(g, n) {
  if (party.get(g.def.id) !== g || g.state === 'leaving') return;
  if (n <= 0) { party.leave(g); return; }
  const lawn = world.onLevel(0, () => {
    const ok = [];
    for (let z = 0; z < world.tiles.length; z++) for (let x = 0; x < world.tiles[z].length; x++) if (world.tileAt(x, z) === 'g' && isFree(x, z) && !world.isIndoor(x, z, 0)) ok.push([x, z]);
    return ok.sort(() => Math.random() - 0.5).slice(0, 8);
  });
  for (const t of lawn) {
    const path = party.opts.route(g.av.root.position, tileCenter(...t)); if (!path) continue;
    g.state = 'busy';
    g.av.setPath(path, () => {
      if (party.get(g.def.id) !== g || g.state !== 'busy') return;
      g.av.anim = 'use'; if (Math.random() < 0.5) g.av.showBubble(pickOne(['*beep* *beep* *BEEEEP*', 'Ooh. Ooh! No.', 'Roman. Definitely Roman.', 'Ring pull.']), 3500, true);
      setTimeout(() => { if (party.get(g.def.id) !== g) return; dropMess('hole', t[0], t[1], 0); digLawn(g, n - 1); }, 5000);
    });
    return;
  }
  party.leave(g);
}
/** Tash's verdict on your house, out loud, for her followers. */
function filmVerdict(g) {
  const mess = [...world.items.values()].filter(i => i.def.junk).length;
  const [stars, line, r] = mess === 0 ? ['★★★★★', "It's giving CLEAN. It's giving rich. Who ARE you?", { money: 40, mood: 'proud' }]
    : mess <= 5 ? ['★★★☆☆', 'Cute! If you squint. I squinted.', {}]
      : mess <= 15 ? ['★★☆☆☆', 'The smell has its own personality. Love that for it.', { mood: 'insulted' }]
        : ['★☆☆☆☆', "I've seen cleaner crime scenes. I've FILMED cleaner crime scenes.", { mood: 'insulted' }];
  g.av.showBubble(`${stars} ${line}`, 6000, true);
  applyResult(r);
  toast(`📱 Tash's verdict: ${stars} "${line}"${r.money ? ` A brand paid you 🪙${r.money} for the tour.` : ''}`, 7000);
  saveProfile();
}
/** Dave's birthday: the whole street comes round, no charge. */
function freeParty() {
  if (party.on || !stereo() || room !== homeLot()) return;
  party.start(PARTY_MS, true); tellParty(); goalEvent('party');
  toast('🎉 SURPRISE! Word is out. Dance, pour drinks and keep it going for Dave.', 5000);
}
/** The spare room's lodger: pays a day's rent each game day while they're here, and goes when their time's up. */
let boarderAt = 0;
function boarderTick() {
  const b = me.vis.boarder, now = performance.now();
  if (!b || now < boarderAt) return;
  boarderAt = now + 5000;
  const def = NPC_DEFS.get(b.id); if (!def) { me.vis.boarder = null; return; }
  if (clock.day > b.day) { b.day = clock.day; addMoney(b.rent); toast(`🧳 ${def.name.replace(/ \(.*/, '')} paid the rent: 🪙${b.rent}. ${pickOne(['Mostly in coins.', 'Plus a fish.', 'In an envelope marked "SORRY".', 'On time, which is suspicious.'])}`, 5000); saveProfile(); }
  if (Date.now() > b.until) {
    me.vis.boarder = null; saveProfile();
    const g = party.get(def.id); if (g) { g.av.showBubble("Right, I'm off. I've left you something in the spare room. Don't look.", 5000, true); party.leave(g); }
    toast(`🧳 ${def.name.replace(/ \(.*/, '')} has moved out. The spare room smells of someone else now.`, 5000);
    return;
  }
  if (room === homeLot() && leading() && !party.has(def.id) && !party.on && !creatorOpen) party.seat(def, b.until - Date.now()); // (they're in when you get home)
}
/** Leave something nasty on the floor near a spot. Never in anyone's way, and never more than a dozen. */
const MESS = new Set(['stain', 'cups', 'puke', 'poop', 'hole', 'trash', 'bogroll']);
function dropMess(type, x, z, l = 0) {
  if (room !== homeLot() || !MESS.has(type)) return false;
  const all = [...world.items.values()];
  if (all.filter(it => it.type === 'cups' || it.type === 'puke').length >= 12) return false;
  const spot = spotNear(type, x, z, l);
  if (!spot) return false;
  commitBuild({ op: 'put', item: { uid: 'm' + Math.random().toString(36).slice(2, 9), type, x: spot[0], z: spot[1], face: pickOne(['N', 'E', 'S', 'W']), ...(l ? { l } : {}) } });
  return true;
}
/** An animal of your own, out of an event (the stray cat): it comes with its furniture (see PET_HOMES), put down
 *  near you, after `ms` (so the acted-out one has gone first). Returns what to add to the card, or ''. */
function givePet(species, ms = 0) {
  const type = Object.keys(PET_HOMES).find(t => PET_HOMES[t] === species);
  if (!type || room !== homeLot()) return '';
  const spot = spotNear(type, ...myTile()) || (insideSpot() && spotNear(type, ...insideSpot()));
  if (!spot) return `(There was nowhere to put its ${CATALOG[type].name.split(' (')[0].toLowerCase()}. It left. Tidy up.)`;
  setTimeout(() => { if (room === homeLot()) commitBuild({ op: 'put', item: { uid: 'pet' + Math.random().toString(36).slice(2, 9), type, x: spot[0], z: spot[1], face: 'S' } }); }, ms);
  return `${CATALOG[type].icon} It's yours now. It lives by its ${CATALOG[type].name.split(' (')[0].toLowerCase()} (in 🔨 Build, 🐾 Pets, if you want to move it).`;
}
/** A free tile close by, on the same side of the front door. */
function spotNear(type, x, z, l = 0) {
  const all = [...world.items.values()];
  const spot = world.onLevel(l, () => {
    const near = [];
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, nz = z + dz;
      if (!isFree(nx, nz) || world.isIndoor(nx, nz, l) !== world.isIndoor(x, z, l) || !world.canPlace(type, nx, nz, 'S')) continue;
      if (all.some(it => (it.l || 0) === l && nx >= it.x && nx < it.x + it.w && nz >= it.z && nz < it.z + it.d)) continue;
      near.push([Math.hypot(dx, dz) + Math.random(), nx, nz]);
    }
    return near.sort((a, b) => a[0] - b[0])[0];
  });
  return spot ? [spot[1], spot[2]] : null;
}

// ----- going round to theirs: knock on a neighbour's door (see CALLS in visits.js) -----
function openRound(x, y) {
  const c = visitContext(), free = LOCALS.filter(d => me.vis.calls[d.id] !== clock.day && !party.has(d.id));
  if (!free.length) { closeMenu(); toast("You've been round to everyone today. They've started hiding.", 3500); return; }
  openMenu("Whose door?", free.map(d => {
    const rel = c.rel(d.id);
    return { icon: rel.f >= 25 ? '💛' : rel.f <= -15 ? '😠' : '🏠', label: d.name, note: relLabel(rel), run: () => openMenu(`${d.name}'s door`,
      Object.entries(CALLS).filter(([, k]) => k.when(c)).map(([k, call]) => ({ icon: call.icon, label: call.label, run: () => goRound(d, k) })), x, y) };
  }), x, y);
}
function goRound(def, k) {
  closeMenu();
  const call = CALLS[k], door = party.opts.door(), [tx, tz] = worldToTile(door), name = def.name.replace(/ \(.*/, '');
  const went = walkTo(tx, tz, () => {
    // along the pavement towards theirs, out of sight for a bit, and back
    const side = Math.random() < 0.5 ? -1 : 1, out = new THREE.Vector3(door.x + side * 14, 0, H / 2 + 0.3);
    me.avatar.setPath([new THREE.Vector3(door.x, 0, H / 2 + 0.3), out], () => {
      me.avatar.root.visible = false;
      setTimeout(() => {
        me.avatar.root.visible = true;
        me.avatar.setPath([new THREE.Vector3(door.x, 0, H / 2 + 0.3), door.clone()], () => roundResult(def, k, name));
      }, 4500);
    });
  });
  if (went) { me.vis.calls[def.id] = clock.day; toast(`${call.icon} Off round to ${name}'s…`, 3000); }
}
function roundResult(def, k, name) {
  const call = CALLS[k], rel = relOf(me.rels, npcPid(def.id));
  const good = rel.f > -15 && Math.random() < (call.odds ?? 0.75) + 0.05 * skillLevel(me.skills, 'charisma') + Math.max(0, rel.f) / 200;
  const r = good ? call.good : call.bad, text = visitText(r.text, def);
  const got = applyResult(r);
  if (r.rel) bumpNpc(def, r.rel);
  if (r.gossip) me.vis.gossip = { t: visitText(r.gossip, def), day: clock.day };
  goalEvent('visit');
  openMenu(`${call.icon} Round at ${name}'s`, [{ icon: '👍', label: 'OK', run: closeMenu }], innerWidth / 2, innerHeight / 2, `${text}${got ? '\n\n' + got : ''}`);
  saveProfile();
}

// ----- the doorstep: presents and pranks for other players, waiting until they come home (see doorstep.js) -----
ACTION_ICONS.leave = '🎁'; ACTION_ICONS.doorstep = '🎁';
/** Places that belong to the town: always the same, whoever's there. */
const fixedLot = () => room === PUB || room === SHOW || !!placeOf(room);
const visiting = () => /^home-/.test(room) && room !== homeLot();
const leftHere = () => [...world.items.values()].filter(it => it.b);
/** Just outside the front door (or by the bus stop, if there's no door left). */
function doorstep() {
  let best = null;
  for (const d of world.items.values()) {
    if (d.def.opening !== 'door' || d.def.gate || d.l) continue;
    for (const [dx, dz] of [[0, 0], [0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const x = d.x + dx, z = d.z + dz, far = Math.hypot(x - BUS[0], z - BUS[1]);
      if (world.onLevel(0, () => isFree(x, z)) && !world.isIndoor(x, z, 0) && (!best || far < best[2])) best = [x, z, far];
    }
  }
  return best || BUS;
}
function openLeave(x, y) {
  openMenu('Leave what, exactly?', Object.entries(LEAVINGS).map(([k, d]) => ({ icon: d.icon, label: d.label, note: d.cost ? `🪙${d.cost}` : 'free', run: () => leave(k) })), x, y);
}
function leave(k) {
  closeMenu();
  const d = LEAVINGS[k];
  if (leftHere().filter(it => it.b.p === me.pid && (it.b.k !== 'rolls' || k === 'rolls')).length >= LEFT_MAX) { toast("You've done enough here. Let them find it first.", 3500); return; }
  if (me.money < d.cost) { toast(`That costs 🪙${d.cost}. Being a menace isn't free.`, 3000); return; }
  const m = k === 'note' ? (prompt('What does the note say?') || '').trim().slice(0, 120) : '';
  if (k === 'note' && !m) return;
  enqueue(d.icon, d.label, () => {
    const [sx, sz] = doorstep(), spot = visiting() && spotNear(d.type, sx, sz);
    if (!spot) { toast("There's no room left out here. Somebody beat you to it.", 3000); return; }
    const stand = world.onLevel(0, () => world.nearestFree(spot[0], spot[1], ...myTile()));
    if (!stand) { toast("Can't get to the door."); return; }
    walkTo(stand[0], stand[1], () => startAction({ id: 'leave', label: d.label, icon: d.icon, anim: 'use', dur: 3, gain: { fun: 2 }, done: () => {
      if (!visiting() || !pay(d.cost, 'That')) return;
      for (let i = 0; i < (d.n || 1); i++) {
        const at = spotNear(d.type, sx, sz);
        if (at) commitBuild({ op: 'put', item: { uid: 'b' + Math.random().toString(36).slice(2, 9), type: d.type, x: at[0], z: at[1], face: d.type === 'gnome' ? 'S' : pickOne(['N', 'E', 'S', 'W']), b: { k, p: me.pid, n: me.name, ...(m ? { m } : {}) } } });
      }
      net.townSend({ to: room.slice(5), from: me.pid, name: me.name, kind: 'left' });
      tellAway([room.slice(5)], d.from ? 'doorstep' : 'prank');
      goalEvent(d.from ? 'gift' : 'prank');
      if (!d.from) feel('smug');
      toast(d.from ? `${d.icon} Left on the doorstep, with your name on it.` : `${d.icon} Done. Now walk away like a normal person.`, 3500);
      saveProfile();
    } }, null, tileCenter(...spot)), null, 0);
  });
}
/** You found something that somebody left for you. */
function openLeft(item, x, y) {
  const { b } = item, d = LEAVINGS[b.k], still = () => world.items.get(item.uid);
  if (room !== homeLot() && !item.actions.length) { toast(b.p === me.pid ? "You left that. Try to look surprised when they find it." : "It's not for you. It's killing you, but it's not for you.", 3500); return; }
  const take = (icon, label, anim, dur, then) => ({ icon, label, run: () => enqueue(icon, label, () => {
    if (still()) doObjectAction(still(), { id: 'doorstep', label, icon, anim, dur, gain: {}, done: () => { if (!still()) return; commitBuild({ op: 'del', uid: item.uid }); then(); } });
  }) });
  const acts = item.actions.map(a => ({ icon: a.icon, label: a.label, run: () => enqueue(a.icon, a.label, () => still() && doObjectAction(still(), a)) }));
  if (item.type === 'doornote') acts.push(take('🗑️', 'Bin it', 'use', 1.5, () => {}));
  if (item.type === 'parcel') acts.push(take('🎁', 'Open it', 'use', 3, () => {
    unwrap(d.got);
    if (d.from) { bumpRel(b.p, b.n, { f: 8 }); toast(`🎁 From ${b.n}: ${d.got.text}`, 6000, 'jingle'); }
    else { sound.play('pop'); blame(b, d.got.text); }
  }));
  if (item.type === 'firebag') acts.push(
    take('👟', 'Stamp it out', 'dance', 3, () => { unwrap({ needs: { hygiene: -40 }, mood: 'insulted' }); blame(b, "The fire's out. Your shoe, however, is now a legal matter."); }),
    take('🪣', 'Fetch a bucket of water', 'use', 7, () => { unwrap({ junk: 'stain' }); blame(b, 'Out. It has become a soup. But not on your shoes.'); }));
  if (room === homeLot() && b.p !== me.pid) acts.push(...(d.from || snitched.has(b.p + b.k) ? [revenge(b)] : [askKaren(b)]));
  openMenu(d.from ? `${d.icon} From ${b.n}` : item.name, acts, x, y, b.m ? `"${b.m}"` : '');
}
const snitched = new Set(); // what Karen's already told you
const revenge = (b) => ({ icon: '🏠', label: `Go round to ${b.n}'s`, run: () => visitLot('home-' + b.p) });
const askKaren = (b) => ({ icon: '🔍', label: 'Ask Karen who did it', note: `🪙${SNITCH}`, run: () => {
  closeMenu(); if (!pay(SNITCH, 'Karen')) return;
  snitched.add(b.p + b.k); bumpRel(b.p, b.n, { f: -4 });
  openMenu(`🔍 It was ${b.n}`, [revenge(b), { icon: '😇', label: 'Be the bigger person', run: closeMenu }], innerWidth / 2, innerHeight * 0.55, pickOne(SNITCH_LINES)(b.n));
} });
function blame(b, text) {
  openMenu('Who DOES that?', [snitched.has(b.p + b.k) ? revenge(b) : askKaren(b), { icon: '😤', label: 'Let it go', run: closeMenu }], innerWidth / 2, innerHeight * 0.55, text);
}
function unwrap(g) {
  for (const [k, v] of Object.entries(g.needs || {})) me.needs[k] = clampNeed(me.needs[k] + v);
  if (g.mood) feel(g.mood);
  if (g.money) addMoney(g.money);
  if (g.fx) { me.avatar.setFx(g.fx, 60); sendPose(); }
  if (g.junk) dropMess(g.junk, ...myTile());
  saveProfile();
}

// ----- growing, mixing and selling (see farm.js) -----
for (const [id, icon] of Object.entries({ farmplant: '🌱', farmwater: '💧', farmpick: '🧺', farmpull: '🗑️', farmmix: '⚗️', farmbig: '🏭', farmtake: '🌈', npcdeal: '🤝' })) ACTION_ICONS[id] = icon;
const heat = () => Math.max(0, me.farm.heat - (Date.now() - me.farm.at) / 60000 * 1.2); // they lose interest in the end
function setHeat(v) { me.farm.heat = Math.max(0, Math.min(100, v)); me.farm.at = Date.now(); }
const setPlant = (it, g) => commitBuild({ op: 'put', item: { uid: it.uid, type: it.type, x: it.x, z: it.z, face: it.face, l: it.l || 0, g, ...(it.h ? { h: it.h } : {}) } });
const stashAdd = (k, n) => { const v = (me.farm.stash[k] || 0) + n; if (v > 0) me.farm.stash[k] = Math.min(999, v); else delete me.farm.stash[k]; };
/** Growing and mixing by hand (see farmgames.js): over the game until it's done (cancelling the action closes it). */
let farmStop = null;
function playFarmGame(title, make, about, done) {
  closeFarmGame();
  $('menu').hidden = true; // (whatever you opened on the way there would sit on top of the game)
  $('farmTitle').textContent = title; $('farmHint').textContent = ''; $('farmOverlay').hidden = false;
  const end = (clean) => { closeFarmGame(); done(clean); };
  farmStop = runFarmGame($('farmGame'), make, about, { hint: (t) => { $('farmHint').textContent = t; }, sound: (n, v) => sound.play(n, v), done: end });
}
function closeFarmGame() { farmStop?.(); farmStop = null; $('farmOverlay').hidden = true; }
/** Go to a pot and do something to it. The pot's looked up again at each step: it's rebuilt whenever its plant changes.
 *  With `game` (and not `quick`), you do it by hand when you get there: done(it, clean) (clean: done well). */
function tend(uid, id, label, icon, dur, done, game, quick) {
  enqueue(icon, label, () => {
    const it = world.items.get(uid); if (!it) return;
    const def = { id, label, icon, anim: 'use', dur, gain: { hygiene: -0.5, fun: 0.5 }, skill: { handy: 0.03 }, done: () => { const now = world.items.get(uid); if (now) done(now, null); } };
    if (game && !quick) Object.assign(def, { game: true, done: null, open: () => { const [title, make, about] = game(it); playFarmGame(title, make, about, (clean) => {
      if (me.action?.def === def) stopAction();
      const now = world.items.get(uid); if (now) done(now, clean);
    }); } });
    doObjectAction(it, def);
  });
}
const waterIt = (it, clean) => {
  if (!it.g || !thirsty(it.g)) return;
  const g = watered(it.g); if (clean) g.d *= 0.95; // (just right: it grows a bit faster still)
  setPlant(it, g);
};
/** Where it's growing, for the minigames: outdoors (the back garden) and in a veg patch (not a pot). */
const siteOf = (it) => ({ out: !world.isIndoor(it.x, it.z, it.l || 0), bed: it.type === 'patch' });
const waterAbout = (it) => ({ crop: CROPS[it.g?.c] || CROPS.tomato, grown: it.g ? grown(it.g) : 0, ...siteOf(it) });
// You water a plant by hand (the minigame) the first time only: after that your character just goes and does it
const firstWater = (uid) => !(world.items.get(uid)?.g?.w > 0);
const water = (uid) => tend(uid, 'farmwater', 'Water it', '💧', 2, waterIt, (it) => [`💧 Watering ${waterAbout(it).crop.name.toLowerCase()}`, waterGame, waterAbout(it)], !firstWater(uid));
/** Do several pots by hand in one go: you go to the first, and they come to you (each slides in, in the game).
 *  Cancel it (the ✖ on the action) and none of them are done. */
function tendAll(uids, id, label, icon, each, about, make) {
  const got = new Map(); // (how each one went: applied at the end, as changing a pot mid-game would stop it)
  tend(uids[0], id, label, icon, 3, () => {
    for (const u of uids) { const it = world.items.get(u); if (it) each(it, got.has(u) ? got.get(u) : null); }
  }, () => {
    const list = uids.filter(u => world.items.get(u));
    return [`${icon} ${label}`, seriesGame(make), { list: list.map(u => about(world.items.get(u))), each: (i, clean) => got.set(list[i], clean) }];
  });
}
const reap = (it, clean) => {
  if (!it.g || grown(it.g) < 1 || room !== homeLot()) return;
  const c = CROPS[it.g.c], n = c.n + (it.g.w >= 2 ? 1 : 0) + (it.g.p ? 1 : 0) + (clean ? 1 : 0);
  stashAdd(it.g.c, n); goalEvent('harvest', n);
  const seen = !c.legal && !world.isIndoor(it.x, it.z, it.l || 0);
  if (seen) setHeat(heat() + 8);
  setPlant(it, null); sound.play('pop');
  toast(`${c.icon} ${n} × ${c.name}${clean ? ' (a clean harvest: +1)' : ''}. ${seen ? 'Karen watched the whole thing. 🚓' : 'Tap yourself → 🎒 stash.'}`, 3500);
  saveProfile();
};
const harvestAbout = (it) => { const c = CROPS[it.g?.c] || CROPS.tomato; return { crop: c, n: c.n + (it.g?.w >= 2 ? 1 : 0) + (it.g?.p ? 1 : 0) }; };
const harvest = (uid) => tend(uid, 'farmpick', 'Harvest', '🧺', 3, reap, (it) => [`🧺 Harvesting ${harvestAbout(it).crop.name.toLowerCase()}`, harvestGame, harvestAbout(it)]);
const plant = (uid, k) => {
  if (me.money < CROPS[k].seed) { toast(`Seeds are 🪙${CROPS[k].seed}. You have 🪙${me.money}.`, 3000); return; }
  tend(uid, 'farmplant', `Plant ${CROPS[k].name.toLowerCase()}`, CROPS[k].icon, 3, (it, clean) => {
    if (it.g || !pay(CROPS[k].seed, 'Seeds')) return;
    const lamp = world.nearestOfType('growlamp', it.center, 2.6) || sameRoomHas(world, it, 'ceilgrow');
    setPlant(it, { c: k, t: Date.now(), d: CROPS[k].min * (lamp ? 0.75 : 1) * (clean ? 0.85 : 1), w: 0 });
    if (clean) toast(`${CROPS[k].icon} Planted perfectly: it'll grow a bit faster.`, 3000);
  }, (it) => [`🌱 Planting ${CROPS[k].name.toLowerCase()}`, plantGame, { crop: CROPS[k], ...siteOf(it) }]);
};
/** Spread a bag of the cat's finest on it: it grows a quarter faster from here, and gives one more at harvest. */
const fertilise = (uid) => tend(uid, 'farmpoo', 'Spread the poo', '💩', 3, (it) => {
  if (!it.g || it.g.p || grown(it.g) >= 1 || !(me.farm.poo > 0)) return;
  me.farm.poo--; setPlant(it, { ...it.g, d: it.g.d * 0.75, p: 1 }); sound.play('slap', 0.5);
  toast(`💩 ${CROPS[it.g.c].icon} Fertilised. It's growing faster purely to get away from the smell.`, 3500); saveProfile();
});
function openPlantMenu(item, x, y) {
  const mine = room === homeLot(), { uid, g } = item, pots = [...world.items.values()].filter(i => i.g);
  const dry = pots.filter(i => thirsty(i.g)), ripe = pots.filter(i => grown(i.g) >= 1);
  if (!g) {
    if (!mine) { openMenu(item.name, [{ icon: '🤷', label: 'Nothing in it, and not yours', run: closeMenu }], x, y); return; }
    openMenu(item.name, Object.entries(CROPS).map(([k, c]) => (me.farm.sold < (c.after || 0)
      ? { icon: '🔒', label: `${c.name}: sell ${c.after - me.farm.sold} more doses first`, run: closeMenu }
      : { icon: c.icon, label: `${c.name} · 🪙${c.seed}`, note: `${c.min} min · ${EFFECTS[c.fx].icon}${c.legal ? ' to mix in' : ''}`, run: () => plant(uid, k) })), x, y,
      'Veg goes in mixes, or to the gate. The rest goes up noses.');
    return;
  }
  const c = CROPS[g.c], f = grown(g), left = Math.max(1, Math.ceil((1 - f) * g.d));
  openMenu(`${c.icon} ${c.name}`, [
    ...(f >= 1 && mine ? [{ icon: '🧺', label: 'Harvest', run: () => harvest(uid) }] : []),
    ...(f >= 1 && mine && ripe.length > 1 ? [
      { icon: '🧺', label: `Harvest everything ripe (${Math.min(6, ripe.length)})`, run: () => tendAll(ripe.slice(0, 6).map(i => i.uid), 'farmpick', 'Harvesting everything ripe', '🧺', reap, harvestAbout, harvestGame) }] : []),
    ...(thirsty(g) ? [{ icon: '💧', label: 'Water it', run: () => water(uid) }] : []),
    ...(dry.length > 1 ? [ // (by hand: the ones never watered get the minigame, the rest your character just waters)
      { icon: '🚿', label: `Water everything thirsty (${Math.min(6, dry.length)})`, run: () => {
        const some = dry.slice(0, 6), fresh = some.filter(i => firstWater(i.uid));
        if (fresh.length) tendAll(fresh.map(i => i.uid), 'farmwater', 'Watering everything thirsty', '💧', waterIt, waterAbout, waterGame);
        some.filter(i => !fresh.includes(i)).forEach(i => water(i.uid));
      } }] : []),
    ...(mine && f < 1 && !g.p && me.farm.poo > 0 ? [{ icon: '💩', label: `Spread cat poo on it (you have ${me.farm.poo})`, note: 'grows faster, +1 at harvest', run: () => fertilise(uid) }] : []),
    ...(mine ? [{ icon: '🗑️', label: 'Pull it out', run: () => tend(uid, 'farmpull', 'Pull it out', '🗑️', 2, it => setPlant(it, null)) }] : []),
  ], x, y, f >= 1 ? 'Ready!' : `About ${left} min to go. ${thirsty(g) ? "It's thirsty: watering speeds it up." : 'Happy and watered.'}${g.p ? ' Fertilised with love. And cat.' : ''}`);
}
/** "Giggleweed + Beans + Chillies" */
const recipe = (p) => [p.crop.name, ...p.adds.map(a => ADDS[a].name)].join(' + ');
const fxLine = (p) => p.fx.map(e => `${EFFECTS[e].icon} ${EFFECTS[e].name}`).join(' · ');
/** How many of a mix-in you've got (grown veg is in the stash; the cat's contributions are counted apart). */
const haveAdd = (k) => ADDS[k].poo ? me.farm.poo : me.farm.stash[k] || 0;
const useAdd = (k) => { if (ADDS[k].poo) me.farm.poo = Math.max(0, me.farm.poo - 1); else stashAdd(k, -1); };
const mixable = () => Object.keys(me.farm.stash).map(product).filter(p => !p.legal && p.adds.length < MAX_ADDS);
function openMixMenu(x, y) {
  const list = mixable(), book = me.farm.book.map(product).filter(Boolean);
  const bookItem = book.length ? [{ icon: '✏️', label: `Recipe book (${book.length})`, run: () => openBook(x, y) }] : [];
  if (!list.length) { openMenu('Mixing table', [...bookItem, { icon: '🌱', label: 'Nothing to mix. Grow something interesting first', run: closeMenu }], x, y); return; }
  openMenu('Mix what?', [...bookItem, ...list.map(p => ({ icon: p.icon, label: `${p.name} × ${me.farm.stash[p.key]}`, note: fxIcons(p.fx), run: () => openAddMenu(p, x, y) }))], x, y,
    'Everything you stir in adds what it does, and can change what was already in there. Mix it again to stack more.');
}
function openAddMenu(p, x, y) {
  const n = Math.min(MIX_MAX, me.farm.stash[p.key] || 0), known = new Set(me.farm.book);
  const can = Object.entries(ADDS).filter(([k, a]) => !a.grown || haveAdd(k));
  openMenu(`${n} × ${p.name} and...`, can.map(([k, a]) => {
    const out = product(`${p.key}+${k}`), seen = known.has(out.key);
    return { icon: a.icon, label: `${a.name}${a.grown ? ` (you have ${haveAdd(k)})` : ` · 🪙${a.cost}`}`, note: seen ? `→ ${fxIcons(out.fx)} 🪙${out.price}` : `${EFFECTS[a.fx].icon} + ?`, run: () => mix(p.key, k) };
  }), x, y, `In it now: ${fxLine(p)}`);
}
function openBook(x, y) {
  const book = me.farm.book.map(product).filter(Boolean).sort((a, b) => b.price - a.price);
  openMenu('✏️ Recipe book', book.map(p => ({ icon: p.icon, label: p.name, note: `${fxIcons(p.fx)} 🪙${p.price}`, run: () => openMenu(p.name, [
    { icon: '🔁', label: 'Make another batch', note: 'by hand', run: () => remake(p) },
    { icon: '⏩', label: 'Make another batch, quickly', run: () => remake(p, true) },
    { icon: '✏️', label: 'Rename it', run: () => nameIt(p.key, x, y) },
    { icon: '👍', label: 'OK', run: closeMenu },
  ], x, y, `${recipe(p)}\n\n${fxLine(p)} · 🪙${p.price} a dose`) })), x, y, 'Everything you\'ve mixed, best first. Grown veg and bought stuff both go in.');
}
function nameIt(key, x, y) {
  const p = product(key);
  const set = (name) => { closeMenu(); if (name) me.farm.names[key] = name.slice(0, 28); else delete me.farm.names[key]; saveProfile(); toast(`${p.icon} "${product(key).name}" it is.`, 2500); };
  openMenu('Name it', [
    ...nameIdeas(3).map(n => ({ icon: '🏷', label: n, run: () => set(n) })),
    { icon: '✏️', label: 'Something else…', run: () => { const n = (prompt('What do you call it?', p.name) || '').trim(); if (n) set(n); else closeMenu(); } },
    { icon: '🤷', label: `Just "${p.plain}"`, run: () => set('') },
  ], x, y, `${recipe(p)}\n${fxLine(p)}`);
}
/** Mix a recipe from the book again, from the plain crop up: one mix per thing stirred in. */
function remake(p, quick) {
  closeMenu();
  const base = p.key.split('+')[0], need = {}, cost = p.adds.reduce((n, k) => n + (ADDS[k].grown ? 0 : ADDS[k].cost), 0);
  for (const k of p.adds) if (ADDS[k].grown) need[k] = (need[k] || 0) + 1;
  const short = Object.keys(need).find(k => haveAdd(k) < need[k]);
  if (!me.farm.stash[base]) { toast(`${p.crop.icon} You need some plain ${p.crop.name.toLowerCase()} to start from. Grow some more.`, 3500); return; }
  if (short) { toast(`${ADDS[short].icon} You need ${need[short]} × ${ADDS[short].name.toLowerCase()} for that. ${ADDS[short].poo ? 'Feed the cat and wait.' : 'Grow some more.'}`, 3500); return; }
  if (me.money < cost) { toast(`That recipe costs 🪙${cost} in bits. You have 🪙${me.money}.`, 3000); return; }
  const step = (i) => mix(p.adds.slice(0, i).reduce((k, a) => `${k}+${a}`, base), p.adds[i], quick, i + 1 < p.adds.length ? () => setTimeout(() => step(i + 1), 300) : null);
  step(0);
}
/** Stir `add` into everything you've got of `key`. `quick`: no doing it by hand; `then`: what to do next (making a recipe again). */
function mix(key, add, quick, then) {
  const a = ADDS[add];
  if (a.grown ? !haveAdd(add) : me.money < a.cost) { closeMenu(); toast(a.grown ? `You're out of ${a.name.toLowerCase()}. ${a.poo ? 'Feed the cat and wait.' : 'Grow some more.'}` : `That's 🪙${a.cost}. You have 🪙${me.money}.`, 3000); return; }
  closeMenu();
  enqueue('⚗️', 'Mix a batch', () => {
    const table = world.nearestOfType('mixtable', me.avatar.root.position, Infinity); if (!table) return;
    const from = product(key), n = Math.min(MIX_MAX, me.farm.stash[key] || 0);
    const def = { id: 'farmmix', label: 'Mixing something regrettable', icon: '⚗️', anim: 'use', dur: quick ? 4 : 6, gain: { fun: 1 }, skill: { cooking: 0.06, logic: 0.04 }, game: !quick };
    const finish = (clean) => {
      if (!quick && me.action?.def === def) stopAction();
      const left = Math.min(MIX_MAX, me.farm.stash[key] || 0); if (!left) return;
      if (a.grown ? !haveAdd(add) : !pay(a.cost, 'That')) return;
      if (a.grown) useAdd(add);
      const out = product(`${key}+${add}`), made = left + (clean ? 1 : 0), first = !me.farm.book.includes(out.key);
      stashAdd(key, -left); stashAdd(out.key, made);
      const found = out.fx.filter(e => !me.farm.best.includes(e));
      for (const e of found) { me.farm.best.push(e); goalEvent('bestmix'); }
      if (first) me.farm.book.push(out.key);
      sound.play(found.length ? 'jingle' : 'ding');
      toast(`${out.icon} ${made} × ${out.name}${clean ? ' (+1 for a tidy job)' : ''}. ${fxIcons(out.fx)} 🪙${out.price} each.${found.length ? ` New: ${found.map(e => EFFECTS[e].icon + ' ' + EFFECTS[e].name).join(', ')}!` : ''}`, 5000);
      saveProfile();
      if (then) then();
      else if (first) setTimeout(() => nameIt(out.key, innerWidth / 2, innerHeight * 0.55), 900);
    };
    if (quick) def.done = () => finish(null);
    else def.open = () => playFarmGame(`⚗️ ${from.name} + ${a.name}`, mixGame, { n, what: from.mixed ? from.name : from.name.toLowerCase(), icon: from.icon, from: from.crop.fruit, blend: mixColor(from.crop.fruit, a.color), addName: a.name, addIcon: a.icon, addColor: a.color, grown: !!a.grown }, finish);
    doObjectAction(table, def);
  });
}
const mixColor = (x, y) => { const p = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const A = p(x), B = p(y); return '#' + A.map((v, i) => Math.round((v + B[i]) / 2).toString(16).padStart(2, '0')).join(''); };
// ----- the industrial mixer: up to BIG_MAX doses at once, and a whole recipe in one go -----
/** How much of `key` it can take with `adds` stirred in, and what that costs: each mix-in does a batch of MIX_MAX doses. */
function bigBatch(key, adds) {
  let n = Math.min(BIG_MAX, me.farm.stash[key] || 0);
  const need = {}; for (const k of adds) if (ADDS[k].grown) need[k] = (need[k] || 0) + 1;
  let short = null;
  for (const [k, c] of Object.entries(need)) { const can = Math.floor(haveAdd(k) / c) * MIX_MAX; if (can < n) { n = can; if (!n) short = k; } }
  const units = Math.ceil(n / MIX_MAX), cost = adds.reduce((s, k) => s + (ADDS[k].grown ? 0 : ADDS[k].cost * units), 0);
  return { n, units, cost, need, short };
}
function openBigMixer(x, y) {
  const book = me.farm.book.map(product).filter(p => p && me.farm.stash[p.key.split('+')[0]]).sort((a, b) => b.price - a.price);
  const list = mixable();
  const recipes = book.map(p => { const b = bigBatch(p.cropKey, p.adds); return {
    icon: p.icon, label: b.n ? `${p.name} · ${b.n} doses${b.cost ? ` · 🪙${b.cost}` : ''}` : `${p.name}: out of ${ADDS[b.short]?.name.toLowerCase() || 'something'}`,
    note: `${fxIcons(p.fx)} 🪙${p.price}`, run: () => b.n ? bigMenu(p.cropKey, p.adds, x, y) : closeMenu() }; });
  const stir = list.length ? [{ icon: '⚗️', label: 'Stir one thing in', note: '›', run: () => openMenu('Into the mixer', list.map(p => ({ icon: p.icon, label: `${p.name} × ${me.farm.stash[p.key]}`, note: fxIcons(p.fx), run: () => {
    const can = Object.entries(ADDS).filter(([k, a]) => !a.grown || haveAdd(k)), known = new Set(me.farm.book);
    openMenu(`${Math.min(BIG_MAX, me.farm.stash[p.key])} × ${p.name} and...`, can.map(([k, a]) => { const out = product(`${p.key}+${k}`), b = bigBatch(p.key, [k]);
      return { icon: a.icon, label: `${a.name}${a.grown ? ` (you have ${haveAdd(k)}, ${MIX_MAX} doses each)` : ` · 🪙${b.cost}`}`, note: known.has(out.key) ? `→ ${fxIcons(out.fx)} 🪙${out.price}` : `${EFFECTS[a.fx].icon} + ?`, run: () => bigRun(p.key, [k]) }; }), x, y, `In it now: ${fxLine(p)}`);
  } })), x, y) }] : [];
  if (!recipes.length && !stir.length) { openMenu('Industrial mixer', [{ icon: '🌱', label: 'Nothing to mix. Grow something interesting first', run: closeMenu }], x, y); return; }
  openMenu('🏭 Industrial mixer', [...recipes, ...stir], x, y, `Runs a whole recipe at once, up to ${BIG_MAX} doses. Bought bits cost the same per ${MIX_MAX} doses as at the table; grown ones go one per ${MIX_MAX}.`);
}
function bigMenu(key, adds, x, y) {
  const out = product([key, ...adds].join('+')), b = bigBatch(key, adds);
  openMenu(out.name, [
    { icon: '🏭', label: `Run it: ${b.n} doses`, note: 'by hand', run: () => bigRun(key, adds) },
    { icon: '⏩', label: 'Run it, and go make a cup of tea', run: () => bigRun(key, adds, true) },
  ], x, y, `${recipe(out)}\n${fxLine(out)} · 🪙${out.price} a dose${b.cost ? `\nBits: 🪙${b.cost}` : ''}`);
}
/** Put up to BIG_MAX of `key` through the mixer with every one of `adds` in it. `quick`: no doing it by hand (and no bonus). */
function bigRun(key, adds, quick) {
  closeMenu();
  const out = product([key, ...adds].join('+')); if (!out) return;
  const b0 = bigBatch(key, adds);
  if (!b0.n) { toast(b0.short ? `${ADDS[b0.short].icon} You're out of ${ADDS[b0.short].name.toLowerCase()}. ${ADDS[b0.short].poo ? 'Feed the cat and wait.' : 'Grow some more.'}` : 'Nothing to put in it.', 3000); return; }
  if (me.money < b0.cost) { toast(`The bits for that cost 🪙${b0.cost}. You have 🪙${me.money}.`, 3000); return; }
  enqueue('🏭', 'Run the mixer', () => {
    const mixer = world.nearestOfType('bigmixer', me.avatar.root.position, Infinity); if (!mixer) return;
    const from = product(key), b = bigBatch(key, adds); if (!b.n) return;
    const def = { id: 'farmbig', label: 'Running the industrial mixer', icon: '🏭', anim: 'use', dur: quick ? 10 : 6, gain: { fun: 1 }, skill: { logic: 0.08, handy: 0.05 }, game: !quick };
    const finish = (clean) => {
      if (!quick && me.action?.def === def) stopAction();
      const now = bigBatch(key, adds); if (!now.n) return;
      if (now.cost && !pay(now.cost, 'That')) return;
      for (const [k, c] of Object.entries(now.need)) for (let i = 0; i < c * now.units; i++) useAdd(k);
      const made = now.n + (clean ? Math.ceil(now.n / 10) : 0), first = !me.farm.book.includes(out.key);
      stashAdd(key, -now.n); stashAdd(out.key, made);
      const fx = new Set(); for (let i = 1; i <= adds.length; i++) product([key, ...adds.slice(0, i)].join('+')).fx.forEach(e => fx.add(e));
      const found = [...fx].filter(e => !me.farm.best.includes(e));
      for (const e of found) { me.farm.best.push(e); goalEvent('bestmix'); }
      if (first) me.farm.book.push(out.key);
      sound.play(found.length ? 'jingle' : 'ding');
      toast(`${out.icon} ${made} × ${out.name}${clean ? ` (+${made - now.n} for a smooth run)` : ''}. ${fxIcons(out.fx)} 🪙${out.price} each.${found.length ? ` New: ${found.map(e => EFFECTS[e].icon + ' ' + EFFECTS[e].name).join(', ')}!` : ''}`, 5000);
      saveProfile();
      if (first) setTimeout(() => nameIt(out.key, innerWidth / 2, innerHeight * 0.55), 900);
    };
    if (quick) def.done = () => finish(null);
    else {
      const steps = [{ name: from.mixed ? from.name : from.crop.name, icon: from.icon, color: from.crop.fruit }, ...adds.map(k => ({ name: ADDS[k].name, icon: ADDS[k].icon, color: ADDS[k].color }))];
      const blend = adds.reduce((col, k) => mixColor(col, ADDS[k].color), from.crop.fruit);
      def.open = () => playFarmGame(`🏭 ${b.n} × ${out.name}`, bigMixGame, { n: b.n, packs: Math.min(6, Math.ceil(b.n / 10)), steps, from: from.crop.fruit, blend }, finish);
    }
    doObjectAction(mixer, def);
  });
}
/** Everything in the stash that does `fx` (an order wants something that does that). */
const doing = (fx) => Object.keys(me.farm.stash).map(product).filter(p => !p.legal && p.fx.includes(fx)).sort((a, b) => a.price - b.price);
function openStash(x, y) {
  const list = Object.keys(me.farm.stash).map(product).filter(Boolean).sort((a, b) => b.price - a.price), veg = list.filter(p => p.legal), good = list.filter(p => !p.legal), h = Math.round(heat());
  const worth = veg.reduce((n, p) => n + p.price * me.farm.stash[p.key], 0);
  const o = me.farm.order, d = me.farm.dave, have = o ? doing(o.fx).reduce((n, p) => n + me.farm.stash[p.key], 0) : 0, want = o && EFFECTS[o.fx];
  const lines = [{ icon: '🚓', text: h > 45 ? 'The police are very interested in you. Lie low.' : 'Police interest', note: `${h}/100` }];
  if (o) lines.push(have >= o.n
    ? { icon: '🌳', text: `Leave ${o.who}'s order in the hedge`, note: `🪙${o.pay}`, run: fillOrder }
    : { icon: '📱', text: `${o.who} · ${o.n}× ${want.icon} · you have ${have} · ${Math.max(1, Math.ceil((o.left ?? (o.until - Date.now())) / 60000))} min`, note: `🪙${o.pay}` });
  if (daveWalk) lines.push({ icon: '🥴', text: "Dave's on his way round" });
  else if (d) lines.push({ icon: '🥴', text: d.at > Date.now() ? `Dave's out selling · back in ${Math.max(1, Math.ceil((d.at - Date.now()) / 60000))} min` : "Dave's done: he'll bring the money when you're home" });
  else if (me.farm.sold >= DAVE_AFTER && good.length) lines.push({ icon: '🥴', text: 'Send Drunk Dave out to sell', note: '›', run: () => openDave(x, y) });
  const tile = (p) => ({ icon: p.icon, label: p.name, badge: `×${me.farm.stash[p.key]}`, note: `${p.legal ? '' : fxIcons(p.fx) + ' '}🪙${p.price}`, run: () => enqueue(p.icon, p.name, () => takeIt(p.key)) });
  const st = me.still, casks = Object.values(st.casks), bottles = bottleList(), ch = Math.round(cheat());
  if (st.made || casks.length || Object.keys(st.tubs).length || st.run) lines.push({ icon: '🕵️', text: ch > 40 ? 'Customs are sniffing about. Go easy on the still.' : 'Customs interest', note: `${ch}/100` });
  if (casks.length) {
    const next = casks.map(c => nextGradeIn(c.t)).filter(Boolean).sort((a, b) => a - b)[0];
    lines.push({ icon: '🛢️', text: `${casks.reduce((n, c) => n + c.n, 0)} bottles ageing in ${casks.length === 1 ? 'a cask' : `${casks.length} casks`}${next ? ` · next better in ${untilText(next)}` : ''}` });
  }
  const btile = (b) => ({ icon: b.icon, label: b.name, badge: `×${st.bottles[b.key]}`, note: `🪙${b.price}`, run: () => { closeMenu(); enqueue('🥃', 'A swig', () => swig(b.key)); } });
  openTiles({ title: '🎒 Your stash', lines, sections: [
    ...(bottles.length ? [{ title: '🍾 Bottles · tap for a swig · sell them to Sheila at the pub', items: bottles.map(btile) }] : []),
    { title: '🍃 The good stuff · tap to take', items: good.map(tile) },
    { title: '🥕 Veg · tap to eat', btn: worth && room === homeLot() ? { icon: '🧺', label: 'Sell all', note: `🪙${worth}`, run: () => { closeMenu(); for (const p of veg) delete me.farm.stash[p.key]; addMoney(worth, `🧺 Sold your veg for 🪙${worth}. Honest work. Disgusting.`); } } : null, items: veg.map(tile) },
  ], text: good.length && h <= 45 ? 'Tap a neighbour to sell. They each have a favourite effect.' : list.length || bottles.length ? '' : 'Nothing in it. Grow something.' });
}
function takeIt(key) {
  const p = product(key); if (!me.farm.stash[key]) return;
  stashAdd(key, -1);
  if (p.legal) { doSelf({ id: 'snack', label: `Eating ${p.name.toLowerCase()}`, icon: p.icon, anim: 'use', dur: 4, gain: { hunger: p.crop.eat / 4 } }); return; }
  doSelf({ id: 'farmtake', label: p.name, icon: p.icon, anim: p.anim, dur: 10, gain: p.fx.includes('sleepy') ? { energy: 4, fun: 2 } : { fun: 6, hunger: -1.5 } });
  me.avatar.setFx(p.fx, 60);
  sendPose(); feel('high');
  think(pickOne(["I can taste the colour of my own name.", 'My hands have hands.', 'Somebody tell the fridge I love it.', 'Has the ceiling always been this rude?', "I'm fine. The floor isn't.", "I've just had a long talk with {thing}.", "Everything smells of {smell} and it's BEAUTIFUL."]));
}
/** Today's "Sell them something" entry for a neighbour, if you've got anything. */
function dealItem(id, run, x, y) {
  const like = me.farm.likes[id], loves = (p) => like && p.fx.includes(like);
  const list = Object.keys(me.farm.stash).map(product).filter(p => !p.legal).sort((a, b) => loves(b) - loves(a) || b.price - a.price);
  if (!list.length) return [];
  return [{ icon: '🤝', label: 'Sell them something', run: () => openMenu('What are they having?', list.map(p => ({ icon: loves(p) ? '❤️' : p.icon, label: `${p.name} × ${me.farm.stash[p.key]}`, note: `${fxIcons(p.fx)} 🪙${p.price}`, run: () => { closeMenu(); run(p.key); } })), x, y,
    like ? `They love anything ${EFFECTS[like].icon} ${EFFECTS[like].name.toLowerCase()}: it pays more.` : "Everyone's got a favourite effect. Sell them a few things and they'll let it slip.") }];
}
/** Count what's been sold. New seeds (and Dave) turn up as word gets around. */
function countSold(n) {
  const f = me.farm, before = f.sold; f.sold += n; goalEvent('dealt', n);
  const opened = Object.values(CROPS).find(c => c.after > before && c.after <= f.sold);
  const news = opened ? `${opened.icon} Word gets around. You can now grow ${opened.name}.` : before < DAVE_AFTER && f.sold >= DAVE_AFTER ? "🥴 Drunk Dave wants a job. He'll sell for you, even while you're away: see your 🎒 stash." : '';
  if (news) setTimeout(() => toast(news, 5500, 'jingle'), 3500);
}
let farmAt = 0, orderWait = 300000, orderTick = 0; // orderWait: ms of play till the next order (the first a good while in, not in the rush when you log in)
/** Every few seconds: sprinklers, texts from customers, and Dave coming back. */
// ----- weather (see weather.js) -----
let outFor = 0, feltSpell = -1;
const outdoors = () => { const [x, z] = myTile(); return !world.isIndoor(x, z, myLevel()); };
function weatherChanged(was) {
  const w = weather.state;
  if (w.season.id !== was.season.id) {
    setSeasonLook(w.season.id); scenery.setSeason(SEASON_TINT[w.season.id]);
    if (!build.active) { world.setLayout(world.getLayout()); afterLayoutChange(); }
    toast(`${w.season.icon} ${w.season.name} is here. ${SEASON_SAYS[w.season.id]}`, 5000);
    return;
  }
  // (no popup when the weather turns: you can see it, and your character grumbles about it out in it)
}
const SEASON_SAYS = { spring: 'Everything is sneezing.', summer: 'Hosepipe ban in 3, 2...', autumn: 'Leaves everywhere. Nobody is raking them.', winter: 'Heating bills incoming. Wrap up.' };
/** Every 4 seconds: rain waters the garden; being out in it does things to you. */
function weatherTick() {
  const w = weather.state, out = !me.work && !creatorOpen && outdoors();
  if (w.wet && room === homeLot() && !build.active) {
    const dry = [...world.items.values()].find(i => i.g && thirsty(i.g) && !world.isIndoor(i.x, i.z, i.l || 0));
    if (dry) setPlant(dry, watered(dry.g));
  }
  outFor = out ? outFor + 4 : 0;
  if (feltSpell === w.spell || outFor < 12) return;
  const day = clock.hour >= 8 && clock.hour < 19;
  if (w.wet) { feltSpell = w.spell; feel('soggy'); me.needs.hygiene = clampNeed(me.needs.hygiene + 10); think(pickOne(["I'm wet in places I didn't know I had.", 'Free shower. Ish.', 'This is fine. My pants are a pond.', 'I should have stayed in. I should always stay in.'])); }
  else if (w.cold) { feltSpell = w.spell; feel('freezing'); think(pickOne(["I can't feel my {bit}.", 'My nipples could cut glass.', 'Snow is just cold rain with a PR team.', "I'm going to build a snowman of {person}. Anatomically."])); }
  else if (w.id === 'sun' && day && w.season.id === 'summer') { feltSpell = w.spell; feel('sunny'); think(pickOne(['Ahh. Vitamin D. And probably a bit of sunburn.', 'Taps aff weather.', 'Sun on my face, beer in my... no beer. Ugh.'])); }
}
$('clock').addEventListener('click', () => {
  const w = weather.state, n = forecast(), d = ((w.day - 1) % SEASON_DAYS) + 1;
  toast(`${w.season.icon} ${w.season.name}, day ${d} of ${SEASON_DAYS} · ${w.icon} ${w.name} now${n.id !== w.id ? `, ${n.icon} ${n.name.toLowerCase()} later` : ', and later too'}`, 4500);
});
/** Plants whose smell gets out of the house (a window, an open doorway, out in the garden) slowly bring the cops'
 *  interest up; plants shut in a room behind doors, or under an extractor fan, don't (see grow.js). */
let smellAt = 0, smellTold = false;
function smellTick() {
  const now = performance.now();
  if (now < smellAt) return;
  smellAt = now + 20000;
  const { leaking } = smellReport(world);
  if (!leaking) return;
  setHeat(heat() + Math.min(12, leaking) * 0.12);
  if (!smellTold && leaking >= 2) {
    smellTold = true;
    toast("🤢 You can smell the plants from the street. Shut them in a room with no windows, or get an 🌀 extractor fan.", 6000);
  }
}
/** Dunk to the front door (by car), then `then()` (or then anyway, if he can't get there). */
function dunkToDoor(then) {
  const def = NPC_DEFS.get('cop');
  if (!def || party.has('cop') || room !== homeLot()) { then(); return; }
  let done = false; const go = () => { if (!done) { done = true; then(); } };
  const g0 = party.call(def, new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * (W / 2 + 6), 0, H / 2 + 0.3), tileCenter(...doorstep()), (g) => {
    const d = frontDoor(); if (d) g.av.faceTowards(d.center);
    sound.play('knock', 0.9); g.av.showBubble(pickOne(['*KNOCK KNOCK* Police.', "Open up. It's Dunk.", "*knock knock* I can smell you."]), 3500, true);
    go();
  });
  if (!g0) go(); else setTimeout(go, 60000); // (on once he's knocked: the minute's only if he gets lost on the way)
}
/** He says his bit and goes back to the car. */
function dunkOff(line) {
  const g = party.get('cop'); if (!g) return;
  if (line) g.av.showBubble(line, 3000, true);
  setTimeout(() => party.get('cop') === g && party.leave(g), 2200);
}
/** He comes in and goes room by room, the way grow.js says he would (the rooms he gets to, in order; he stops at the
 *  lock that's too much bother). Once he's done: what he found, as `then(text)`, and off he goes. */
function dunkLooksRound(intro, then) {
  const res = dunkLooks(world, heat());
  walkSearch('cop', res, ["What's that in the garden, then?", "Right. Let's have a look."], ['AHA.', 'Well, well, well.', "That's not oregano."], () => {
    const text = dunkSearch(intro, res); saveProfile(); then(text);
    dunkOff(res.found.length ? pickOne(['Evidence bag. Lovely.', "You're coming down the station. Just kidding. Pay the fine."]) : pickOne(['Smells like... oregano.', "I'll be back.", '*takes a biscuit*']));
  });
}
/** Whoever it is (`id`: Dunk, or Customs) walks the rooms the search got to, in order, saying `aha` where there's
 *  something to find (`start`: [what he says if it's in the garden, what he says otherwise]); then `done()`. */
function walkSearch(id, res, start, aha, done) {
  const g = party.get(id);
  let over = false;
  const finish = () => { if (over) return; over = true; done(); };
  if (!g || room !== homeLot()) { finish(); return; }
  const hot = new Set(res.found.map(it => res.map.roomAt(it.l || 0, it.x, it.z)));
  const spots = res.order.map(i => [i, roomSpot(res.map.rooms[i])]).filter(([, p]) => p);
  const step = (k) => {
    if (over) return;
    if (party.get(id) !== g) { finish(); return; }
    if (k >= spots.length) {
      if (res.stopped) g.av.showBubble(`A ${res.stopped.name.toLowerCase()}. Not worth the paperwork.`, 3000, true);
      setTimeout(finish, res.stopped ? 2600 : 700); return;
    }
    const [i, p] = spots[k], path = party.opts.route(g.av.root.position, p);
    if (!path) { step(k + 1); return; }
    g.av.speed = 1.9;
    g.av.setPath(path, () => {
      g.av.showBubble(hot.has(i) ? pickOne(aha) : pickOne(['*sniff*', 'Hmm.', '*opens a cupboard*', '*sniff sniff*', 'Interesting.']), 1800, true);
      setTimeout(() => step(k + 1), 1900);
    });
  };
  g.av.showBubble(hot.has(-1) ? start[0] : start[1], 2200, true);
  setTimeout(() => step(0), 1500);
  setTimeout(finish, 70000); // (lost in there: it's decided anyway)
}
/** Somewhere to stand in a room: the free tile nearest its middle. */
function roomSpot(r) {
  if (!r?.tiles.length) return null;
  const mx = r.tiles.reduce((a, t) => a + t[0], 0) / r.tiles.length, mz = r.tiles.reduce((a, t) => a + t[1], 0) / r.tiles.length;
  const t = world.onLevel(r.l, () => r.tiles.filter(([x, z]) => isFree(x, z))).sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz))[0];
  if (!t) return null;
  const c = tileCenter(t[0], t[1]); c.y = r.l * LEVEL_H; return c;
}
/** Officer Dunk has a look round (see grow.js). Takes whatever plants he finds, and fines you; returns what happened. */
function dunkSearch(intro = '', looked = null) {
  const h = heat(), { found, rooms, stopped } = looked || dunkLooks(world, h);
  if (!found.length) {
    setHeat(h - 60);
    return `${intro}He searched ${rooms === 1 ? 'one room' : `${rooms} rooms`}${stopped ? `, then gave up at the ${stopped.name.toLowerCase()}` : ''}. "Smells like... oregano." He left. He took a biscuit.`;
  }
  for (const it of found) setPlant(it, null);
  const fine = Math.min(me.money, 200); if (fine) addMoney(-fine);
  setHeat(h - 50);
  return `${intro}He found ${found.length === 1 ? 'a plant' : `${found.length} plants`}${rooms ? ` after searching ${rooms === 1 ? 'one room' : `${rooms} rooms`}` : ' in the garden'}. Evidence bag${fine ? `, 🪙${fine} fine` : ''} and a very long look.`;
}
function farmTick() {
  const now = performance.now(), f = me.farm;
  if (now < farmAt || creatorOpen) return;
  farmAt = now + 4000;
  weatherTick(); stillTick();
  if (room === homeLot() && !build.active) {
    const map = world.houseMap(); // (drip lines water every pot in their room)
    const dry = [...world.items.values()].find(i => i.g && thirsty(i.g) && (world.nearestOfType('sprinkler', i.center, 2.9) || sameRoomHas(world, i, 'dripline', map)));
    if (dry) setPlant(dry, watered(dry.g));
    smellTick();
  }
  if (f.dave && Date.now() >= f.dave.at && !daveWalk) { // back with the money: he brings it round (when you're home to answer the door)
    const pay = () => {
      if (!f.dave) return;
      const { key, n } = f.dave, p = product(key), ate = Math.min(n - 1, Math.floor(Math.random() * 3)), sold = n - ate, cash = Math.round(sold * p.price * (1 - DAVE_CUT));
      f.dave = null; countSold(sold);
      addMoney(cash, `🥴 Dave's back! Sold ${sold}${ate ? `, "lost" ${ate} in his mouth` : ''}. Your share: 🪙${cash}`);
      saveProfile();
      return cash;
    };
    if (!daveRound((g) => { const cash = pay(); g.av.showBubble(pickOne([`🪙${cash}. Don't count it.`, `Here. 🪙${cash}. I only spent a bit.`, `🪙${cash}! I'm a businessman now.`, `Your money. It's a bit damp. 🪙${cash}`]), 4000, true); }, 'Get your money off Dave')
      && (room !== homeLot() ? false : Date.now() > f.dave.at + 120000)) pay(); // (he couldn't get to you: it comes through the letterbox)
  }
  // orders count play time, like events: not while you're offline, minimised or at work
  const played = orderTick && !document.hidden && !me.work ? Math.min(now - orderTick, 5000) : 0; orderTick = now;
  if (f.order) f.order.left = (f.order.left ?? (f.order.until - Date.now())) - played;
  orderWait -= played;
  if (f.order && f.order.left <= 0) { toast(`📱 ${f.order.who}: "Forget it, I bought oregano."`, 4000); f.order = null; saveProfile(); }
  if (!f.order && f.sold >= 3 && orderWait <= 0 && !me.work && !document.hidden && !screenBusy() && !cutscene && !event) {
    const o = f.order = newOrder(f.sold, LOCALS.filter(l => l.id !== 'karen').map(l => l.name), f.best), e = EFFECTS[o.fx];
    o.left = ORDER_MS; orderWait = 240000 + Math.random() * 180000;
    sound.play('ding'); toast(`📱 ${o.who}: "${o.n} × anything ${e.name.toLowerCase()} ${e.icon}? ${pickOne(ORDER_LINES)}" 🪙${o.pay}`, 7000);
    saveProfile();
  }
}
function fillOrder() {
  const o = me.farm.order; closeMenu();
  const from = o ? doing(o.fx) : [];
  if (!o || from.reduce((n, p) => n + me.farm.stash[p.key], 0) < o.n) return;
  let left = o.n; for (const p of from) { const k = Math.min(left, me.farm.stash[p.key]); stashAdd(p.key, -k); if (!(left -= k)) break; } // (the cheapest first)
  me.farm.order = null; orderWait = Math.max(orderWait, 120000);
  countSold(o.n); goalEvent('order'); setHeat(heat() + o.n);
  addMoney(o.pay, `🌳 Left in the hedge. ${o.who} paid 🪙${o.pay} and took some of the hedge.`);
  saveProfile();
}

// ----- moonshine (see still.js): mash tub → still → bottles, and an oak cask to make them worth something -----
for (const [id, icon] of Object.entries({ stillmash: '🪣', stillrun: '🫕', stillbottle: '🍾', caskfill: '🛢️', casktap: '🛢️', swig: '🥃' })) ACTION_ICONS[id] = icon;
const cheat = () => Math.max(0, me.still.heat - (Date.now() - me.still.at) / 60000); // Customs' interest (they lose it a bit slower than Dunk)
function setCheat(v) { me.still.heat = Math.max(0, Math.min(100, v)); me.still.at = Date.now(); }
const bottleAdd = (k, n) => { const v = (me.still.bottles[k] || 0) + n; if (v > 0) me.still.bottles[k] = Math.min(BOTTLE_MAX, v); else delete me.still.bottles[k]; };
const bottleList = () => Object.keys(me.still.bottles).map(bottle).filter(Boolean).sort((a, b) => b.price - a.price);
const bottleCount = () => Object.values(me.still.bottles).reduce((a, b) => a + b, 0);
const stillYield = () => { const c = skillLevel(me.skills, 'cooking'); return 4 + (c >= 4 ? 1 : 0) + (c >= 8 ? 1 : 0); };
const boilMs = () => BOIL_MS * (1 + skillLevel(me.skills, 'handy') / 10); // (handy: you know how long you can leave it)
/** What Customs are after: the still itself, and a tub or cask with something in it. */
const contraband = (it) => it.type === 'still' || (it.type === 'mashtub' && !!me.still.tubs[it.uid]) || (it.type === 'cask' && !!me.still.casks[it.uid]);
const notYours = (item, x, y) => openMenu(item.name, [{ icon: '🤷', label: "Not yours. Hands off", run: closeMenu }], x, y);
const minsLeft = (ms) => `${Math.max(1, Math.ceil(ms / 60000))} min`;
function openMash(item, x, y) {
  if (room !== homeLot()) return notYours(item, x, y);
  const t = me.still.tubs[item.uid];
  if (t) {
    const sp = SPIRITS[t.c], left = t.t + FERMENT_MS - Date.now();
    openMenu(`🪣 ${SPIRITS[t.c].mash}`, [
      left > 0 ? { icon: '⏳', label: `Fermenting · about ${minsLeft(left)}`, run: closeMenu }
        : { icon: '🫕', label: 'Ready: put it through the still', run: () => { const st = world.nearestOfType('still', item.center, Infinity); if (st) openStill(st, x, y); else { closeMenu(); toast('🫕 You need a copper still for this: build mode → farm.', 3500); } } },
      { icon: '🗑️', label: 'Tip it out', run: () => { closeMenu(); delete me.still.tubs[item.uid]; saveProfile(); toast('🪣 Tipped out. The drain is having a lovely time.', 3000); } },
    ], x, y, `It'll be ${sp.name.toLowerCase()}. ${left > 0 ? 'Bubbling away. It smells like a student flat.' : "It's ready. The flies know."}`);
    return;
  }
  openMenu('🪣 Mash what?', Object.entries(SPIRITS).map(([k, sp]) => {
    const have = me.farm.stash[k] || 0, c = CROPS[k];
    return have >= sp.need ? { icon: c.icon, label: `${sp.need} × ${c.name.toLowerCase()} → ${sp.name}`, note: `you have ${have}`, run: () => mash(item.uid, k) }
      : { icon: '🔒', label: `${sp.name}: ${sp.need} × ${c.name.toLowerCase()}`, note: `you have ${have}`, run: closeMenu };
  }), x, y, 'Veg from the garden, sugar and hope. It ferments for a game day, then it goes through the still.');
}
function mash(uid, k) {
  closeMenu();
  enqueue('🪣', 'Make a mash', () => {
    const it = world.items.get(uid); if (!it) return;
    doObjectAction(it, { id: 'stillmash', label: `Mashing ${CROPS[k].name.toLowerCase()}`, icon: '🪣', anim: 'use', dur: 6, gain: { fun: 1, hygiene: -1 }, skill: { cooking: 0.05 }, done: () => {
      const sp = SPIRITS[k];
      if (me.still.tubs[uid] || (me.farm.stash[k] || 0) < sp.need) return;
      stashAdd(k, -sp.need); me.still.tubs[uid] = { c: k, t: Date.now() };
      setCheat(cheat() + 5); sound.play('slap', 0.5);
      toast(`🪣 ${CROPS[k].icon} Mashed. It'll be ready for the still in a game day.`, 3500); saveProfile();
    } });
  });
}
function openStill(item, x, y) {
  if (room !== homeLot()) return notYours(item, x, y);
  const r = me.still.run, now = Date.now(), about = "Mash goes in, rotgut comes out. Put that in an 🛢️ oak cask and leave it real days to get good.";
  if (r) {
    const left = r.t + STILL_MS - now, here = r.uid === item.uid;
    openMenu(`🫕 ${SPIRITS[r.c].name} on the go`, [
      left > 0 ? { icon: '⏳', label: `Dripping · about ${minsLeft(left)}`, run: closeMenu }
        : { icon: '🍾', label: `Bottle it (${stillYield()} bottles)`, run: () => bottleIt(r.uid) },
    ], x, y, here ? (left > 0 ? "Don't wander off. Stills don't like being left." : `Done! Bottle it before it boils over (about ${minsLeft(r.t + STILL_MS + boilMs() - now)}).`) : 'Your other still is running. One at a time: you only have the one nose.');
    return;
  }
  const ready = Object.entries(me.still.tubs).filter(([u, t]) => now >= t.t + FERMENT_MS && world.items.get(u));
  if (!ready.length) {
    const brewing = Object.values(me.still.tubs).map(t => t.t + FERMENT_MS - now).sort((a, b) => a - b)[0];
    openMenu('🫕 Copper still', [world.nearestOfType('mashtub', item.center, Infinity)
      ? { icon: '🪣', label: brewing > 0 ? `Your mash is fermenting · ${minsLeft(brewing)}` : 'Nothing to distil: make a mash in the tub first', run: closeMenu }
      : { icon: '🪣', label: 'You need a 🪣 mash tub too: build mode → farm', run: closeMenu }], x, y, about);
    return;
  }
  openMenu('🫕 Distil what?', ready.map(([u, t]) => ({ icon: CROPS[t.c].icon, label: `${SPIRITS[t.c].mash} → ${SPIRITS[t.c].name}`, note: `${stillYield()} bottles`, run: () => fireUp(item.uid, u) })), x, y,
    `It runs for two game hours and the street will smell it. Bottle it when it's done, or it boils over. ${about}`);
}
function fireUp(stillUid, tubUid) {
  closeMenu();
  enqueue('🫕', 'Fire up the still', () => {
    const it = world.items.get(stillUid); if (!it) return;
    doObjectAction(it, { id: 'stillrun', label: 'Firing up the still', icon: '🫕', anim: 'use', dur: 6, gain: { fun: 1 }, skill: { handy: 0.05, logic: 0.03 }, done: () => {
      const t = me.still.tubs[tubUid]; if (!t || me.still.run || Date.now() < t.t + FERMENT_MS) return;
      delete me.still.tubs[tubUid]; me.still.run = { uid: stillUid, c: t.c, t: Date.now() };
      setCheat(cheat() + 12); sound.play('ding');
      toast(`🫕 The still's going: ${SPIRITS[t.c].name.toLowerCase()} in two game hours. Come back and bottle it, or it boils over.`, 5000); saveProfile();
    } });
  });
}
function bottleIt(uid) {
  closeMenu();
  enqueue('🍾', 'Bottle it', () => {
    const it = world.items.get(uid); if (!it) return;
    doObjectAction(it, { id: 'stillbottle', label: 'Bottling', icon: '🍾', anim: 'use', dur: 5, gain: { fun: 2 }, skill: { cooking: 0.05 }, done: () => {
      const r = me.still.run; if (!r || r.uid !== uid || Date.now() < r.t + STILL_MS) return;
      const n = stillYield(); me.still.run = null; bottleAdd(bottleKey(r.c, 0), n); me.still.made += n;
      sound.play('jingle'); feel('proud');
      toast(`🍾 ${n} bottles of ${SPIRITS[r.c].name.toLowerCase()}. Rotgut: sell it now, or put it in an 🛢️ oak cask and leave it a few real days.`, 5500); saveProfile();
    } });
  });
}
const gradeLine = () => GRADES.slice(1).map(g => `${g.icon} ${g.days} day${g.days > 1 ? 's' : ''}: ×${g.mult}`).join(' · ');
function openCask(item, x, y) {
  if (room !== homeLot()) return notYours(item, x, y);
  const c = me.still.casks[item.uid], now = Date.now();
  if (c) {
    const g = gradeAt(c.t, now), next = nextGradeIn(c.t, now), b = bottle(bottleKey(c.s, g)), up = next && bottle(bottleKey(c.s, g + 1));
    openMenu(`🛢️ ${SPIRITS[c.s].name} × ${c.n}`, [
      { icon: b.icon, label: `Tap it: ${c.n} × ${b.grade.name.toLowerCase()}`, note: `🪙${b.price} each`, run: () => tapCask(item.uid) },
      { icon: '👍', label: 'Leave it be', run: closeMenu },
    ], x, y, `${b.grade.name} so far.${up ? ` ${up.grade.icon} ${up.grade.name} in ${untilText(next)} (real time): 🪙${up.price} a bottle.` : " As good as it'll ever get."}`);
    return;
  }
  const rot = bottleList().filter(b => !b.g);
  if (!rot.length) { openMenu('🛢️ Oak cask', [{ icon: '🫕', label: 'Empty. Make some rotgut on the still first', run: closeMenu }], x, y, `Rotgut gets better in here, in real days: ${gradeLine()}`); return; }
  openMenu('🛢️ Fill it with...', rot.map(b => ({ icon: b.crop.icon, label: `${Math.min(CASK_MAX, me.still.bottles[b.key])} × ${b.spirit.name}`, note: `🪙${b.price} now`, run: () => fillCask(item.uid, b.s) })), x, y,
    `Up to ${CASK_MAX} bottles. Real days in the cask: ${gradeLine()}. Tap it whenever you like.`);
}
function fillCask(uid, s) {
  closeMenu();
  enqueue('🛢️', 'Fill the cask', () => {
    const it = world.items.get(uid); if (!it) return;
    doObjectAction(it, { id: 'caskfill', label: 'Filling the cask', icon: '🛢️', anim: 'use', dur: 4, gain: { fun: 1 }, done: () => {
      const k = bottleKey(s, 0), n = Math.min(CASK_MAX, me.still.bottles[k] || 0);
      if (!n || me.still.casks[uid]) return;
      bottleAdd(k, -n); me.still.casks[uid] = { s, n, t: Date.now() }; sound.play('slap', 0.4);
      toast(`🛢️ ${n} × ${SPIRITS[s].name.toLowerCase()} in the cask. ${GRADES[1].icon} Decent tomorrow, ${GRADES[3].icon} top shelf in a week. Real days: go and live your life.`, 5500); saveProfile();
    } });
  });
}
function tapCask(uid) {
  closeMenu();
  enqueue('🛢️', 'Tap the cask', () => {
    const it = world.items.get(uid); if (!it) return;
    doObjectAction(it, { id: 'casktap', label: 'Tapping the cask', icon: '🛢️', anim: 'use', dur: 4, gain: { fun: 2 }, done: () => {
      const c = me.still.casks[uid]; if (!c) return;
      const b = bottle(bottleKey(c.s, gradeAt(c.t)));
      delete me.still.casks[uid]; bottleAdd(b.key, c.n); sound.play(b.g ? 'jingle' : 'pop');
      toast(`${b.icon} ${c.n} × ${b.name.toLowerCase()}, 🪙${b.price} a bottle. ${b.g >= 3 ? 'Liquid gold. Smells like a rich uncle.' : b.g ? 'Smooth. Ish.' : 'Still rotgut. Patience.'}`, 5000); saveProfile();
    } });
  });
}
/** A swig from the bottle. */
function swig(key) {
  const b = bottle(key); if (!b || !me.still.bottles[key]) return;
  bottleAdd(key, -1); saveProfile();
  doSelf({ id: 'swig', label: `A swig of ${b.name.toLowerCase()}`, icon: '🥃', anim: 'use', dur: 6, gain: { fun: 3 + b.g * 1.5 } });
  drinkUp(b.g ? 26 : 34);
  think(b.g >= 2 ? pickOne(['Oh, that is smooth. That is VERY smooth.', 'I made this. I am a genius. A wobbly genius.']) : pickOne(['My eyebrows have left.', 'I can see through time.', 'That has taken the enamel off my teeth.']));
}
/** A neighbour bought a bottle (a visit): the best one, or the worst one passed off as the best. Returns the line for the card. */
function sellBottle(which, mult = 1) {
  const list = bottleList(), b = which === 'rotgut' ? list.filter(x => !x.g)[0] : list[0];
  if (!b) return '';
  const cash = Math.round(b.price * mult);
  bottleAdd(b.key, -1); me.still.sold++; setCheat(cheat() + 3); addMoney(cash);
  return ` ${b.icon} One ${b.name.toLowerCase()}: +🪙${cash}.`;
}
/** Sheila takes a few bottles a day under the counter. */
function sheilaBottles() {
  if (!bottleCount()) return [];
  if (me.still.day !== clock.day) { me.still.day = clock.day; me.still.sheila = 0; }
  const left = SHEILA_DAY - me.still.sheila;
  return [left > 0 ? { icon: '🍾', label: 'Sell Sheila a bottle under the counter', note: `${left} more today`, run: openSheilaBottles }
    : { icon: '🍾', label: "Sheila's had enough bottles today", run: () => { closeMenu(); sheila(["I've got six under there already. The floor's bowing.", 'Tomorrow. Customs were in yesterday.']); } }];
}
function openSheilaBottles() {
  const list = bottleList(), left = SHEILA_DAY - me.still.sheila;
  if (!list.length || left <= 0) { closeMenu(); return; }
  openMenu('🍾 Which bottle?', list.map(b => ({ icon: b.icon, label: `${b.name} × ${me.still.bottles[b.key]}`, note: `🪙${b.price}`, run: () => sellSheila(b.key) })), innerWidth / 2, innerHeight / 2,
    `She'll take ${left} more today. Customs keep an eye on the pubs.`);
}
function sellSheila(key) {
  const b = bottle(key);
  if (!b || !me.still.bottles[key] || me.still.sheila >= SHEILA_DAY) { closeMenu(); return; }
  bottleAdd(key, -1); me.still.sheila++; me.still.sold++; setCheat(cheat() + 3);
  addMoney(b.price, `🍾 Under the counter: +🪙${b.price}.`); sound.play('cash'); sheila(SHEILA_SAYS); saveProfile();
  if (bottleCount() && me.still.sheila < SHEILA_DAY) openSheilaBottles(); else closeMenu();
}
/** Pour the lot away (Customs). `bottles`: the ones in your stash too. */
function emptyStill(bottles) {
  me.still.tubs = {}; me.still.casks = {}; me.still.run = null;
  if (bottles) me.still.bottles = {};
}
/** Every few seconds: the still boils over if it's left, things being ready, and tubs and casks that aren't there any more. */
const stillTold = new Set();
function stillTick() {
  const s = me.still, now = Date.now();
  if (s.run && now > s.run.t + STILL_MS + boilMs()) {
    const it = world.items.get(s.run.uid); s.run = null; setCheat(cheat() + 12);
    if (it && room === homeLot()) dropMess('stain', it.x, it.z + 1, it.l || 0);
    sound.play('slap'); toast(`💥 ${pickOne(BOIL_LINES)} The whole batch is gone.`, 6000); saveProfile();
  }
  if (s.run && now > s.run.t + STILL_MS && !stillTold.has('r' + s.run.t)) { stillTold.add('r' + s.run.t); toast("🫕 The still's done: go and bottle it before it boils over!", 5000, 'ding'); }
  for (const [u, t] of Object.entries(s.tubs)) if (now > t.t + FERMENT_MS && !stillTold.has(u + t.t)) { stillTold.add(u + t.t); toast(`🪣 Your ${SPIRITS[t.c].mash.toLowerCase()} is ready for the still.`, 4000, 'ding'); }
  // a tub or cask that's been sold or lost (moving house): what was in it comes back to you, so nothing's ever lost to a glitch
  if (room !== homeLot() || build.active || world.items.size < 6) return;
  let back = false;
  for (const [u, t] of Object.entries(s.tubs)) if (!world.items.get(u)) { delete s.tubs[u]; stashAdd(t.c, SPIRITS[t.c].need); back = true; }
  for (const [u, c] of Object.entries(s.casks)) if (!world.items.get(u)) { delete s.casks[u]; bottleAdd(bottleKey(c.s, gradeAt(c.t)), c.n); back = true; }
  if (s.run && !world.items.get(s.run.uid)) { stashAdd(s.run.c, SPIRITS[s.run.c].need); s.run = null; back = true; }
  if (back) { toast('🍾 What was in your tubs, casks and still is back in your 🎒 stash.', 4000); saveProfile(); }
}
// Customs: Mr Pratt drives up in a white van, knocks, and if he gets in he goes through the house like Dunk does
function customsToDoor(then) {
  const def = NPC_DEFS.get('customs');
  if (!def || party.has('customs') || room !== homeLot()) { then(); return; }
  let done = false; const go = () => { if (!done) { done = true; then(); } };
  const walk = (from) => party.call(def, from, tileCenter(...doorstep()), (g) => {
    const d = frontDoor(); if (d) g.av.faceTowards(d.center);
    sound.play('knock', 0.9); g.av.showBubble(pickOne(['*knock knock* HM Customs.', '*tap tap tap* Customs. Open up, please.', "*knock* I'm from the government. The fun bit."]), 3500, true);
    go();
  });
  const tr = scenery.traffic;
  if (tr) { const c = tr.park('van', '#f3f4f2', frontEntry().x + 1.6, () => { const at = new THREE.Vector3(c.g.position.x - 0.7, 0, H / 2 + 1.0); exitAt.set('customs', { at, car: c }); walk(at); }, { customs: true }); }
  else walk(new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * (W / 2 + 6), 0, H / 2 + 0.3));
  setTimeout(go, 30000);
}
function customsOff(line) {
  const g = party.get('customs'); if (!g) return;
  if (line) g.av.showBubble(line, 3000, true);
  setTimeout(() => party.get('customs') === g && party.leave(g), 2200);
}
/** He has a look round (r.clean: the barrels went over the fence first; r.all: he trips over the lot). */
function customsLooksRound(r, then) {
  const res = dunkLooks(world, cheat(), contraband);
  if (r.clean) res.found = res.found.filter(it => it.type === 'still');
  if (r.all) res.found = [...world.items.values()].filter(contraband);
  walkSearch('customs', res, ['Is that a barrel on the lawn?', 'Right. Barrels first.'], ['AHA. Copper.', 'Is that a coil?', 'I can smell the fruit from here.', 'Duty has NOT been paid on this.'], () => {
    const text = customsFind(res); saveProfile(); then(text);
    customsOff(res.found.length ? pickOne(['Paperwork. Lovely paperwork.', 'You will be hearing from us. By post.']) : pickOne(["Smells like a brewery. Can't prove it.", "I'll be back. With a bigger torch."]));
  });
}
function customsFind({ found, rooms }) {
  const c = cheat(), outside = found.some(it => !world.isIndoor(it.x, it.z, it.l || 0)), where = outside || !rooms ? 'in the garden' : `after searching ${rooms === 1 ? 'one room' : `${rooms} rooms`}`;
  if (!found.length) { setCheat(c - 60); return `He went through ${rooms === 1 ? 'one room' : `${rooms} rooms`} with his torch and found nothing he could put on a form. "Smells like a brewery," he said, and left.`; }
  let gone = 0;
  for (const it of found) {
    if (me.still.tubs[it.uid]) { delete me.still.tubs[it.uid]; gone++; }
    if (me.still.casks[it.uid]) { gone += me.still.casks[it.uid].n; delete me.still.casks[it.uid]; }
    if (me.still.run?.uid === it.uid) { me.still.run = null; gone++; }
  }
  const stills = found.filter(it => it.type === 'still').length, fine = Math.min(me.money, 100 + 60 * found.length);
  if (fine) addMoney(-fine);
  setCheat(c - 70);
  return `He found ${stills ? `your still${found.length > stills ? ' and' : ''}` : ''}${found.length > stills ? ` ${found.length - stills === 1 ? 'a barrel' : `${found.length - stills} barrels`}` : ''} ${where}. ${gone ? 'Everything in them went down the drain. ' : 'They were empty, which he found "suspicious". '}${fine ? `🪙${fine} fine. ` : ''}${stills ? 'The still stays: it was too heavy to lift, and he has a bad back.' : ''}`;
}
/** Drunk Dave walks round to your front door and waits; you go out to him (it goes in your queue as `label`),
 *  then does(g) and he wanders off again. False if he can't come right now. */
let daveWalk = false;
function daveRound(does, label = 'Go and see Dave') {
  const def = NPC_DEFS.get('dave');
  if (daveWalk || !def || room !== homeLot() || !leading() || party.has('dave') || creatorOpen) return false;
  const w = neighbors.get('dave'); if (w) { w.onDone = null; neighbors.remove(w); } // (he was staggering past anyway)
  const side = Math.random() < 0.5 ? -1 : 1, from = new THREE.Vector3(side * (W / 2 + 6), 0, H / 2 + 0.3), to = tileCenter(...doorstep());
  daveWalk = true;
  let done = false;
  const here = (g) => g && party.get('dave') === g;
  const finish = (g) => { // the hand-over itself
    if (done) return; done = true; daveWalk = false;
    does(here(g) ? g : { av: { showBubble() {} } });
    if (here(g)) setTimeout(() => here(g) && party.leave(g), 4500);
  };
  const arrive = (g) => { // at the door: knock, and wait for you to come out
    if (done) return;
    if (!here(g)) { finish(null); return; }
    const d = frontDoor(); if (d) g.av.faceTowards(d.center);
    sound.play('knock', 0.7); g.av.showBubble(pickOne(["Oi! It's Dave.", '*knocks on the wrong window*', 'Daaave delivery!', "It's me. Dave. Open up."]), 3500, true);
    itself(() => enqueue('🥴', label, () => { // you go out to him
      if (done || !here(g)) return;
      const [dx, dz] = worldToTile(g.av.root.position), [mx, mz] = myTile();
      const spot = world.onLevel(0, () => world.nearestFree(dx, dz, mx, mz));
      const meet = () => {
        if (done || !here(g)) return;
        g.av.faceTowards(me.avatar.root.position);
        startAction({ id: 'davehand', label, icon: '🥴', anim: 'use', dur: 1.6, gain: { social: 4 } }, null, g.av.root.position);
        finish(g);
      };
      if (!spot || !walkTo(spot[0], spot[1], meet, null, 0)) meet();
    }));
    setTimeout(() => finish(g), 90000); // (you never came out: he shoves it through the letterbox)
  };
  const g = party.call(def, from, to, arrive);
  setTimeout(() => { if (!done && !(here(g) && g.state === 'busy')) finish(null); }, 70000); // (lost on the way: it happens anyway)
  return true;
}
function openDave(x, y) {
  const list = Object.keys(me.farm.stash).map(product).filter(p => !p.legal).sort((a, b) => b.price - a.price);
  openMenu('What does Dave get?', list.map(p => {
    const n = Math.min(DAVE_MAX, me.farm.stash[p.key]);
    return { icon: p.icon, label: `${n} × ${p.name}`, note: `🪙${Math.round(n * p.price * (1 - DAVE_CUT))}`, run: () => {
      closeMenu();
      const hand = (g) => { // he takes it off you at the door
        const k = Math.min(n, me.farm.stash[p.key] || 0); if (!k || me.farm.dave) return;
        stashAdd(p.key, -k); me.farm.dave = { key: p.key, n: k, at: Date.now() + DAVE_MS }; saveProfile();
        g.av.showBubble(pickOne(['Leave it with Dave.', "I won't eat it. Much.", 'Dave is ON it.', 'Back in a bit. Probably.']), 3500, true);
        toast(`🥴 Dave took ${k} × ${p.name}, saluted, and walked into the fence.`, 3500);
      };
      if (daveRound(hand, `Give Dave the ${p.name.toLowerCase()}`)) toast("📱 You rang Dave. He's on his way round.", 3000);
      else hand({ av: { showBubble() {} } });
    } };
  }), x, y, `Back in ${DAVE_MS / 60000} minutes, even if you stop playing. He keeps ${DAVE_CUT * 100}% and eats a few.`);
}
const LIKED = Object.keys(EFFECTS).filter(e => EFFECTS[e].val > 0);
const favourite = (id) => LIKED[[...id].reduce((n, c) => n * 7 + c.charCodeAt(0), 3) % LIKED.length]; // (the effect they like best)
function dealTo(av, def, key) {
  const p = product(key), f = me.farm, have = f.stash[key] || 0, rel = relOf(me.rels, npcPid(def.id));
  if (!have) return;
  if (f.day !== clock.day) { f.day = clock.day; f.dealt = {}; }
  const say = (k) => av.showBubble(pickOne(DEAL_LINES[k]), 4500, true), done = f.dealt[def.id] || 0;
  if (def.id === 'karen' && rel.r < 30) { // (unless you two have an understanding)
    say('karen'); setHeat(heat() + 22); bumpNpc(def, { f: -5 }); toast('🚓 Karen is on the phone. Already.', 3000); return;
  }
  if (done >= DEAL_MAX) { say('full'); return; }
  if (Math.random() < 0.2 - 0.02 * skillLevel(me.skills, 'charisma') - rel.f / 500) { say('no'); return; }
  const n = Math.min(have, DEAL_MAX - done), love = p.fx.includes(favourite(def.id));
  const total = Math.round(n * p.price * (love ? 1.4 : 1) * (1 + Math.max(0, rel.f) / 400));
  stashAdd(key, -n); f.dealt[def.id] = done + n;
  countSold(n);
  const dark = clock.hour >= 21 || clock.hour < 6;
  setHeat(heat() + n * (dark || party.has(def.id) ? 2 : 4)); // after dark, or behind your own front door, fewer people notice
  bumpNpc(def, { f: love ? 5 : 2 });
  const fav = favourite(def.id), knew = me.farm.likes[def.id];
  if (!knew && (love || Math.random() < 0.4)) { // (they let slip what they're really after)
    me.farm.likes[def.id] = fav;
    setTimeout(() => { av.showBubble(love ? `${EFFECTS[fav].icon} Ooh, ${EFFECTS[fav].name.toLowerCase()}. My favourite.` : `Next time, something ${EFFECTS[fav].name.toLowerCase()} ${EFFECTS[fav].icon}. I'd pay extra.`, 5000, true); toast(`📝 ${def.name} loves anything ${EFFECTS[fav].icon} ${EFFECTS[fav].name.toLowerCase()}.`, 4000); }, 2600);
  }
  addMoney(total, `🤝 ${n} × ${p.name} to ${def.name}: 🪙${total}${love ? `. ${EFFECTS[favourite(def.id)].icon} Their favourite!` : ''}`);
  say(love ? 'love' : 'yes');
  av.setFx(p.fx, 45);
  setTimeout(() => { if (!av.path.length) av.anim = p.anim; }, 1500); // straight to their head
  if (heat() > 70) eventWait = Math.min(eventWait, 12000);
  saveProfile();
}

// ----- first steps for new players (see steps.js) -----
// Each step shows you what to do (the "how" pops up by itself the first time) and an arrow bobs over the thing to tap.
const pointer = new Pointer(scene);
const near = (list) => { const p = me.avatar.root.position; return list.sort((a, b) => a.position.distanceToSquared(p) - b.position.distanceToSquared(p))[0] || null; };
const itemsWhere = (f) => [...world.items.values()].filter(i => i.group && (i.l || 0) === myLevel() && f(i)).map(i => i.group);
const STEP_TARGET = {
  cleaned: () => near(itemsWhere(i => i.type === 'trash')) || near(itemsWhere(i => i.def.actions?.some(a => a.clean))), // (the bags, as the step says; then anything you can haul out, not holes and rot: those are build mode)
  repaired: () => near(itemsWhere(i => i.def.actions?.some(a => a.fix && (a.cost || 0) <= me.money))) || near(itemsWhere(i => i.def.actions?.some(a => a.fix))),
  'act:npcchat': () => near(neighbors.roots.filter(r => r.visible)),
  'act:findjob': () => near(itemsWhere(i => i.def.actions?.some(a => a.id === 'findjob'))),
  work: () => near(itemsWhere(i => i.type === 'mailbox')),
  party: () => near(itemsWhere(i => i.def.actions?.some(a => a.id === 'party'))),
};
let stepAim = 0, stepShown = -1, stepCalm = 0;
function renderStep() {
  checkMastery();
  const s = STEPS[me.step], b = $('step');
  // (someone who already has a job doesn't need to go looking for one)
  if (s?.on === 'act:findjob' && me.job) { tutLog(me.step++, 'job'); return; }
  b.hidden = !s || room !== homeLot() || party.on || !!event;
  const label = s ? `👉 ${s.text} · 🪙${s.pay}` : '';
  if (b.textContent !== label) b.textContent = label;
  // the arrow: over the nearest one (looked for again every couple of seconds: people walk off, junk gets hauled)
  const show = !b.hidden && !build.active && !me.work && !creatorOpen;
  if (!show) { pointer.point(null); return; }
  const now = performance.now();
  if (now > stepAim || !pointer.target) { stepAim = now + 2000; pointer.point(STEP_TARGET[s.on]?.() || null); }
  // what to do, once per step, when nothing else is up (a few seconds after the house is in: the welcome card goes first)
  if (document.getElementById('loading')?.hidden === false) stepCalm = 0; else stepCalm ||= now; // (the splash goes away for good once it's done)
  if (stepShown !== me.step && stepCalm && now - stepCalm > 3000 && $('menu').hidden && $('noticePanel').hidden && !me.action && now - lastInput > 1500 && !toastOn && !toastQ.length && !cutscene) { // (after the "✅ done" toast, not over it)
    let seen = -1; try { seen = +(localStorage.getItem('ll.stepSeen.' + me.pid) ?? -1); } catch { /* private mode */ }
    stepShown = me.step;
    if (seen !== me.step) { try { localStorage.setItem('ll.stepSeen.' + me.pid, me.step); } catch { /* private mode */ } setTimeout(openStep, 600); }
  }
}
function openStep() {
  const s = STEPS[me.step], r = $('step').getBoundingClientRect(); if (!s || $('step').hidden) return;
  openMenu(`${s.icon} ${s.text}`, [
    { icon: '👍', label: 'Got it', run: () => { closeMenu(); showStepTarget(); } },
    { icon: '⏭️', label: 'Skip this one', run: () => { closeMenu(); tutLog(me.step++, 'skip'); } },
    { icon: '🙉', label: 'Stop telling me what to do', run: () => { closeMenu(); tutLog(me.step, 'off'); me.step = STEPS.length; saveProfile(); } },
  ], innerWidth / 2, r.top, `${s.how}${pointer.target ? '\n\n👇 Look for the bouncing arrow.' : ''}`);
}
$('step').addEventListener('click', openStep);
/** Off screen? Glide the camera over to it (the free camera only: with 🎥 on, it stays on you). */
function showStepTarget() {
  const o = pointer.target; if (!o || follow || build.active) return;
  const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()), v = c.clone().project(camera);
  if (Math.abs(v.x) < 0.75 && Math.abs(v.y) < 0.6) return;
  grab.ease = 3.5; grab.glide.set((c.x - controls.target.x) * grab.ease, 0, (c.z - controls.target.z) * grab.ease); // (it glides glide/ease in all)
}

// ----- the pub (see pub.js) -----
let landlady = null, nextRegular = 0, toldPub = false;
function openPub() {
  if (landlady) return;
  landlady = new Avatar('npc-sheila', LANDLADY.name, sanitizeLook(LANDLADY.look));
  landlady.root.position.copy(tileCenter(LANDLADY.at[0] + OX, LANDLADY.at[1] + OZ)); landlady.targetYaw = 0;
  landlady.root.userData.objId = [...world.items.values()].find(i => i.type === 'bartaps').uid; // (tapping her is tapping the bar)
  scene.add(landlady.root);
}
function pubTick() {
  party.pub = room === PUB || !!placeOf(room)?.crowd;
  const host = landlady || staff;
  if (!party.pub || creatorOpen || !host) return;
  const now = performance.now(), p = me.avatar.root.position;
  sound.loop('pub', 'party', Math.max(0.03, (room === 'club' ? 0.6 : room === 'park' ? 0.15 : 0.4) - host.root.position.distanceTo(p) / 40));
  if (!toldPub && room === PUB) { toldPub = true; pubSince = now; toast(`🍺 ${PUB_NAME}. Everyone online can meet here. Tap the bar, the karaoke, the darts...`, 5500); }
  if (now < nextRegular || party.guests.size >= 5 || !leading()) return;
  const def = pickOne([...LOCALS, ...CRASHERS].filter(d => !party.has(d.id) && !neighbors.walkers.has(d.id)));
  const early = party.guests.size < 3 && now - pubSince < 8000, ms = 120000 + Math.random() * 240000;
  if (def) early ? party.seat(def, ms) : party.visit(def, new THREE.Vector3((Math.random() < 0.5 ? -1 : 1) * (W / 2 + 6), 0, H / 2 + 0.3), ms);
  nextRegular = now + (early ? 300 : 15000 + Math.random() * 20000);
}
let pubSince = performance.now(); // when you walked in
// ----- the other places in town (see places.js): someone behind the counter, selling things -----
let staff = null;
function openStaff(here) {
  const s = here.staff, till = [...world.items.values()].find(i => i.type === s.till); if (!till) return;
  staff = new Avatar('npc-' + s.id, s.name, sanitizeLook(s.look));
  staff.root.position.copy(tileCenter(s.at[0] + OX, s.at[1] + OZ));
  staff.targetYaw = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 }[till.face] ?? 0; // (looking the same way as the counter)
  staff.root.userData.objId = till.uid; // (tapping them is tapping the counter)
  scene.add(staff.root);
}
function openShop(here, item, x, y) {
  const s = here.staff;
  if (mayBark(8000)) staff?.showBubble(pickOne(s.hi), 4000, true);
  openMenu(here.name, [
    ...Object.entries(here.menu).filter(([k, m]) => !(m.once && doneOnce.has(k))).map(([k, m]) => ({ icon: m.icon, label: m.name, note: m.cost ? `🪙${m.cost}` : m.earn ? `+🪙${m.earn}` : 'free', run: () => buy(here, item, k) })),
    { icon: '💬', label: `Have a word with ${s.name}`, run: () => enqueue('💬', `A word with ${s.name}`, () => doObjectAction(item, { ...NPC_ACTS.chat, open: () => setTimeout(() => staff && converse(s, staff), 1000) })) },
  ], x, y);
}
const doneOnce = new Set(); // (things you can only do once a visit: Gary has one sofa)
function buy(here, item, k) {
  const m = here.menu[k];
  enqueue(m.icon, m.name, () => {
    if (me.money < m.cost) { closeMenu(); toast(`That's 🪙${m.cost}. You have 🪙${me.money} and a button.`, 3000); return; }
    doObjectAction(item, { id: 'buy_' + k, label: m.name, icon: m.icon, anim: m.anim || 'use', dur: m.dur || 4, gain: m.gain, skill: m.skill, mug: m.booze > 0, done: () => {
      if (m.cost && !pay(m.cost, 'That')) return;
      if (m.once) doneOnce.add(k);
      if (m.earn) addMoney(m.earn);
      if (m.rel) { const who = LOCALS.find(d => d.id === here.staff.id); if (who) bumpNpc(who, m.rel); }
      if (m.booze) drinkUp(m.booze);
      staff?.showBubble(pickOne(here.staff.serve), 3500, true);
      if (m.mood) feel(m.mood);
      if (m.dodgy && Math.random() < m.dodgy) { feel('queasy'); toast(`${m.icon} Something in that was moving.`, 3000); }
      if (m.suit) { wearSuit(); toast("👔 It fits. Mostly. It smells of mothballs and Werther's Originals. (Change in ☰ → Look.)", 4500); }
      if (m.bag) { const b = binBag(); if (b.money) addMoney(b.money); if (b.mood) feel(b.mood); if (b.suit) wearSuit(); toast(b.text(b.money), 4500); }
      if (m.scratch) {
        const won = scratch();
        if (won) { addMoney(won); feel('lucky'); toast(won >= 250 ? `🎫 JACKPOT! 🪙${won}! Bev looks furious.` : `🎫 Winner! 🪙${won}. Don't spend it all on scratchcards.`, 4000); }
        else toast(pickOne(['🎫 Nothing. Shocking.', '🎫 "Better luck next time." There is no next time. There is always a next time.', '🎫 Two out of three. So, nothing.']), 3000);
      }
      saveProfile();
    } });
  });
}
function sheila(lines) { if (landlady) landlady.showBubble(pickOne(lines), 4000, true); }
function openBar(item, x, y) {
  const heads = party.guests.size + remotes.size, cost = 5 * (heads + 1);
  if (landlady && mayBark(8000)) sheila(LANDLADY.hi);
  openMenu(landlady ? PUB_NAME : 'Your bar', [
    ...Object.entries(PUB_MENU).map(([k, m]) => ({ icon: m.icon, label: m.name, note: m.cost ? `🪙${m.cost}` : 'free', run: () => order(item, k) })),
    ...(heads ? [{ icon: '🍻', label: 'A round for everybody', note: `🪙${cost}`, run: () => order(item, 'round') }] : []),
    ...(landlady ? pubPerks(item) : []),
    ...(landlady ? sheilaBottles() : []),
    ...(landlady ? [{ icon: '💬', label: 'Have a word with Sheila', run: () => enqueue('💬', 'A word with Sheila', () => doObjectAction(item, { ...NPC_ACTS.chat, open: () => setTimeout(() => landlady && converse(LANDLADY, landlady), 1000) })) }] : []),
  ], x, y);
}
function order(item, k) {
  const round = k === 'round', m = round ? { name: 'A round for everybody', icon: '🍻', booze: 15, gain: { fun: 4, social: 5 } } : PUB_MENU[k];
  enqueue(m.icon, m.name, () => {
    const cost = round ? 5 * (party.guests.size + remotes.size + 1) : m.cost;
    if (me.money < cost) { closeMenu(); toast(`That's 🪙${cost}. You have 🪙${me.money} and a button.`, 3000); return; }
    doObjectAction(item, { id: 'pubdrink', label: m.name, icon: m.icon, anim: 'use', dur: 4, gain: m.gain, mug: m.booze > 0, done: () => {
      if (cost && !pay(cost, 'That')) return;
      if (m.booze) drinkUp(m.booze);
      sheila(LANDLADY.serve);
      if (m.mystery) { const fx = pickOne(Object.keys(MIXERS)); me.avatar.setFx(fx, 45); toast(`🥃 There was ${MIXERS[fx].name.toLowerCase()} in that. Why was there ${MIXERS[fx].name.toLowerCase()} in that?`, 4000); }
      if (m.dodgy && Math.random() < m.dodgy) { feel('queasy'); toast('🥚 It was not egg.', 3000); }
      if (!round) return;
      goalEvent('round'); net.send('round', {}); sound.play('jingle');
      for (const g of party.guests.values()) { if (g.state === 'leaving') continue; g.av.hold('mug', 60); bumpNpc(g.def, { f: 3 }); g.av.showBubble(pickOne(PARTY_TALK.drink, g.def.name), 4000, true); }
      toast(`🍻 A round for everybody! You have ${heads(party.guests.size + remotes.size)} now.`, 3500);
    } });
  });
}
const heads = (n) => `${n} best friend${n === 1 ? '' : 's'}`;
const sungToday = new Set(); // they only tip for a song once a day
function openSongs(item, x, y) {
  openMenu('What are you singing?', SONGS.map((s, i) => ({ icon: '🎤', label: s.name, run: () => enqueue('🎤', s.name, () => {
    doObjectAction(item, { id: 'pubsing', label: s.name, icon: '🎤', anim: 'chat', dur: 17, gain: { fun: 3, social: 2 }, skill: { charisma: 0.08 },
      open: (loc, def) => {
        me.avatar.targetYaw = 0; sendPose(); // face the room
        // lyrics keep time with the song: each one straight on, up till the next (not queued up behind the last, still going after you've stopped)
        const sing = (l) => { const av = me.avatar, now = performance.now(); av.bubbleQueue.length = 0; av.readUntil = 0; av.showBubble(l, 3800, true); av.bubbleUntil = av.readUntil = now + 3900; net.send('think', { text: l }); };
        s.lines.forEach((l, n) => setTimeout(() => { if (me.action?.def === def) sing(l); }, 600 + n * 4100));
        setTimeout(() => { if (me.action?.def === def) for (const g of party.guests.values()) if (g.state === 'act') { g.until = performance.now() + 9000; g.av.faceTowards(me.avatar.root.position); g.av.anim = pickOne(['dance', 'idle', 'cry', 'dance']); } }, 6000);
      },
      done: () => {
        const score = 15 + skillLevel(me.skills, 'charisma') * 6 + Math.random() * 45 + (booze > 20 && booze < 65 ? 18 : booze >= 80 ? -15 : 0); // a couple of drinks help. A couple.
        const v = SING_VERDICTS.find(d => score >= d.min), key = `${clock.day}:${i}`, tips = room === PUB && !sungToday.has(key) ? v.tips : 0;
        sungToday.add(key); goalEvent('sang');
        if (v.mood) feel(v.mood);
        if (tips) addMoney(tips);
        sound.play(v.tips > 20 ? 'jingle' : 'grumble');
        toast(`${v.icon} ${v.text}${tips ? ` 🪙${tips} in tips.` : ''}`, 5000); saveProfile();
      } });
  }) })), x, y);
}
/** The little panel the pub games are played on. It goes away when you stop (see stopAction). */
function gamePanel(title, view, buttons) {
  $('gameTitle').textContent = title; $('gameMsg').textContent = '';
  $('gameView').replaceChildren(view);
  $('gameBtns').replaceChildren(...buttons.map(([label, run, go]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (go) b.className = 'go';
    b.addEventListener('click', run); return b;
  }));
  $('pubGame').hidden = false;
}
const gameOff = (off) => { for (const b of $('gameBtns').querySelectorAll('.go')) b.disabled = off; };
function playFruit() {
  const view = document.createElement('div'); view.className = 'reels';
  const cells = [0, 1, 2].map(() => { const s = document.createElement('span'); s.textContent = anyReel(); view.append(s); return s; });
  let busy = false;
  const pull = (bet) => {
    if (busy || !pay(bet, 'A go')) return;
    busy = true; gameOff(true); goalEvent('spin');
    const r = spin(), t0 = performance.now();
    $('gameMsg').textContent = '...';
    const timer = setInterval(() => {
      const t = performance.now() - t0;
      cells.forEach((c, i) => { c.textContent = t > 600 + i * 450 ? r.reels[i] : anyReel(); });
      sound.play('tick', 0.4);
      if (t < 1550) return;
      clearInterval(timer); busy = false; gameOff(false);
      const won = r.mult * bet;
      if (won) { addMoney(won, null, true); sound.play(r.mult > 4 ? 'jingle' : 'coin'); }
      $('gameMsg').textContent = r.mult >= 50 ? `JACKPOT! 🪙${won}! Dave is crying. Everyone is crying.` : won ? `🪙${won}! Quick, put it all back in.`
        : r.reels.every(s => s === '💩') ? 'Three turds. It played a little song about you.' : pickOne(['Nothing. So close, though. (It was not close.)', 'It ate your money and burped.', "It's due. It's been due since 1998.", "It paid out {thing}. No, that was already there.", 'Nope.']);
      if (r.mult >= 15) think('🎰 I WON! I ACTUALLY WON!');
      saveProfile();
    }, 90);
  };
  gamePanel('🎰 Badger Millions', view, [['🪙10', () => pull(10), true], ['🪙50', () => pull(50), true], ['Leave', () => stopAction()]]);
  $('gameMsg').textContent = FRUIT_PAYS;
}
const DART_BET = 20;
function playDarts(loc, def) {
  const view = document.createElement('div'), pin = document.createElement('i'); view.className = 'darts'; view.append(pin);
  const rival = pickOne([...party.guests.values()].filter(g => g.state === 'act')), name = rival ? rival.def.name.replace(/ \(.*/, '') : "Keith's ghost";
  let live = false, left = 0, mine = 0, pos = 0, phase = 0, last = 0;
  const frame = (t) => {
    if (me.action?.def !== def) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    if (live) { // the drunker you are, the more it wanders
      phase += dt * (2.6 + booze / 30); pos = Math.sin(phase) * 0.8 + Math.sin(phase * 2.7) * (0.12 + booze / 400);
      pos = Math.max(-1, Math.min(1, pos)); pin.style.left = `${50 + pos * 50}%`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  const go = () => {
    if (!left) { // a new game
      if (!pay(DART_BET, 'A game')) return;
      left = 3; mine = 0; live = true; phase = Math.random() * 6;
      $('gameBtns').firstChild.textContent = 'Throw!'; $('gameMsg').textContent = 'Stop it on the red.'; return;
    }
    if (!live) return;
    const pts = dart(Math.abs(pos)); mine += pts; left--; live = false; sound.play('tick');
    $('gameMsg').textContent = `${pts}. ${DART_SAYS[pts]}${left ? ` ${left} to go.` : ''}`;
    gameOff(true);
    setTimeout(() => {
      if (me.action?.def !== def) return;
      gameOff(false);
      if (left) { live = true; return; }
      const theirs = [0, 0, 0].reduce(n => n + dart(Math.random() * 0.6), 0), won = mine > theirs, draw = mine === theirs;
      if (won) addMoney(DART_BET * 2, null, true); else if (draw) addMoney(DART_BET, null, true); if (won || draw) sound.play('coin');
      sound.play(won ? 'jingle' : 'grumble');
      $('gameMsg').textContent = `You: ${mine}. ${name}: ${theirs}. ${won ? `You win 🪙${DART_BET}!` : draw ? 'A draw. Awkward.' : 'They did a little dance.'}`;
      if (rival && party.get(rival.def.id) === rival && rival.state === 'act') { rival.av.anim = won ? 'cry' : 'dance'; bumpNpc(rival.def, { f: 1 }); }
      think(`🎯 ${mine}!${mine >= 100 ? ' GET IN!' : ''}`);
      $('gameBtns').firstChild.textContent = `Again · 🪙${DART_BET}`; saveProfile();
    }, 1100);
  };
  gamePanel(`🎯 You vs ${name}`, view, [[`Play · 🪙${DART_BET}`, go, true], ['Leave', () => stopAction()]]);
  $('gameMsg').textContent = 'Three darts each. Beat them and double your money.';
}
for (const [id, icon] of [['pubdrink', '🍺'], ['pubsing', '🎤'], ['pubfruit', '🎰'], ['pubdarts', '🎯']]) ACTION_ICONS[id] = icon;

// ----- house parties -----
const PARTY_ACTS = {
  talk: { id: 'partytalk', label: 'Small talk', icon: '💬', anim: 'chat', dur: 7, gain: { social: 4, fun: 1 }, skill: { charisma: 0.04 } },
  dance: { id: 'partydance', label: 'Dance with them', icon: '🕺', anim: 'dance', dur: 7, gain: { fun: 4, social: 3, energy: -0.6 }, skill: { fitness: 0.03 } },
  drink: { id: 'partydrink', label: 'Hand them a drink · 🪙5', icon: '🍺', anim: 'use', dur: 2.5, gain: { social: 3 } },
  joke: { id: 'partyjoke', label: 'Tell a filthy joke', icon: '🤭', anim: 'chat', dur: 4, gain: { social: 4 }, skill: { charisma: 0.08 } },
  flirt: { id: 'partyflirt', label: 'Flirt shamelessly', icon: '😏', anim: 'chat', dur: 5, gain: { social: 4 }, skill: { charisma: 0.08 } },
  kiss: { ...SOCIAL.kiss, label: 'Make out', need: { r: 25 } },
  woohoo: { ...SOCIAL.woohoo, label: 'WooHoo', need: { r: 50 } },
  deal: { id: 'npcdeal', label: 'A quiet word', icon: '🤝', anim: 'chat', dur: 3, gain: { social: 2 }, skill: { charisma: 0.05 }, need: { f: 1000 } }, // (has its own menu entry)
  help: { id: 'partyhelp', label: 'Ask them to help clean up', icon: '🧹', anim: 'chat', dur: 2.5, gain: { social: 1 }, need: { f: 25 } },
};
const PARTY_TALK = {
  dance: ['YES. HIPS.', "You dance like my dad and I'm into it.", 'Mind the knee!', "Is that a move or a cramp? Keep going.", "I've dislocated my {bit}. DON'T STOP."],
  drink: ["You're my best friend. What's your name?", 'Is this paint? I do not mind.', 'To the house! Whoever owns it!', "To {person}! Are they dead? To {person}!", "It tastes of {smell}. Same again."],
  jokeYes: ["I'm telling that one at the funeral.", 'HA! Say it again, I peed.', "I've snorted {food}. Worth it.", "I'm stealing that and telling people I'm you.", "That's disgusting. Go on."],
  jokeNo: ['My mother died of that.', '...', 'I get it. I wish I did not get it.', "{person} told it better. {person} was asleep.", "I've heard funnier things from my {bit}."],
  flirtYes: ["You're trouble. I've parked outside, if you like trouble.", 'Say that again, slower.', "I'm going to write that on my hand.", "My {bit} just went warm.", "Nobody's said that to me since {place}."],
  flirtNo: ["I'd rather eat the carpet.", 'Is there someone else I could talk to?', 'You have cheese on your face.', "I'd sooner marry {animal}.", "I'm washing my hair. On {day}. For {num} hours."],
  kissYes: ['Mmf.', 'You taste like crisps. More.', "Was that your tongue or {food}? Don't care.", "My {bit} tingled.", "That's my good ear. Keep going."],
  kissNo: ["Not with that breath.", "I've got a thing. On my lip. It's new.", "I've just had {food}. It's still in there.", "I'm saving myself for {person}."],
  woohooYes: ["I'm leaving my socks on.", 'Mind my hip.', 'Is the cat going to watch?', "{room}. Two minutes. Bring {thing}.", "I should warn you about my {bit}."],
  woohooNo: ['Tempting! But I had beans.', "Not tonight. I'm wearing my bad pants.", "I can't. My {bit}'s in a bandage.", "I've promised {day} to {person}."],
  help: ['Fine. But I am telling everyone about this.', "I'll do three. THREE.", 'My mother was right about you.', "I charge {food} an hour.", "If I find {thing} under here, I'm keeping it."],
  out: ['FINE. This party was mid.', "I was leaving anyway. I'm taking the cheese.", "You'll hear from my solicitor. He's in your bathroom.", "I've had better nights at {place}.", "I'm taking {thing} and I'm taking {person}."],
};
for (const d of Object.values(PARTY_ACTS)) ACTION_ICONS[d.id] = d.icon;
const PARTY_MOVES = new Set(['dance', 'twerk', 'solo_dance', 'solo_flex', 'solo_burp', 'partydance', 's_dance']);
let nextRound = 0;
const tellParty = (left = party.left) => net.send('party', { left: Math.round(left) });

function throwParty() {
  if (party.on) { toast("It's already going. Go and dance!"); return; }
  if (room !== homeLot()) { toast("You can't throw a party in someone else's house. Well. You can't.", 3500); return; }
  if (me.partyDay === clock.day) { toast('Everyone is still hungover. Try again tomorrow.', 3500); return; }
  if (!pay(PARTY_COST, 'A party')) return;
  me.partyDay = clock.day;
  party.start(PARTY_MS, true);
  tellParty(); goalEvent('party'); saveProfile();
  toast('🎉 Word is out! Dance, pour drinks and talk to people to keep it going.', 5000);
}
function endParty() {
  const v = VERDICTS.find(x => party.average() >= x.min);
  party.stop(); tellParty(0);
  if (v.mood) feel(v.mood);
  if (v.pay) addMoney(v.pay);
  sound.play(v.pay ? 'jingle' : 'grumble');
  toast(`${v.icon} ${v.text}${v.pay ? ` They left 🪙${v.pay} in a shoe.` : ''}`, 7000);
  saveProfile();
}
/** Four times a second while there's a party (or people still on their way out). */
function partyTick(dt) {
  const b = $('party');
  b.hidden = !party.on;
  if (!party.on) { sound.stop('houseparty'); return; }
  const st = stereo(), from = me.avatar.root.position, d = st ? st.center.distanceTo(from) : 12;
  sound.loop('houseparty', 'party', Math.max(0.05, 0.9 - d / 18));
  const here = d < 9 && !me.work && party.crowd > 0;
  if (here) for (const k of ['fun', 'social']) me.needs[k] = clampNeed(me.needs[k] + 0.8 * dt);
  if (here && PARTY_MOVES.has(me.action?.def.id)) party.cheer(0.7 * dt);
  for (const r of remotes.values()) party.cheer((PARTY_MOVES.has(r.avatar.act) ? 0.7 : 0.2) * dt); // real people liven it up
  if (party.host && party.hype > 78 && (clock.hour >= 21 || clock.hour < 6) && Math.random() < 0.02 && party.callCops()) {
    toast('🚓 Karen called the cops. The cops brought snacks.', 4500); party.cheer(8);
  }
  const s = Math.ceil(party.left / 1000);
  b.textContent = `🎉 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${party.hype > 70 ? '🔥' : party.hype > 35 ? '😎' : '🥱'} ${Math.round(party.hype)}`;
  if (party.left > 0) return;
  if (party.host) endParty();
  else { if (party.time > 30) feel('partied'); party.stop(); }
}
$('party').addEventListener('click', () => {
  const r = $('party').getBoundingClientRect(), shots = 4 * Math.max(3, party.crowd);
  const items = [{ icon: '🥃', label: `Shots for everyone · 🪙${shots}`, run: () => {
    closeMenu();
    if (performance.now() < nextRound) { toast('Let them swallow the last round first.'); return; }
    if (!party.on || !pay(shots, 'A round')) return;
    nextRound = performance.now() + 25000;
    party.cheer(14); sound.play('crack'); drinkUp(18);
    for (const g of party.guests.values()) if (g.state === 'act' || g.state === 'walk') g.av.hold('mug', 15);
    think(pickOne(['SHOTS! SHOTS! SHOTS!', 'To bad decisions!', "Drink up, it's going off!"]));
  } }];
  if (party.host) items.push({ icon: '🚪', label: 'Everybody out!', run: () => { closeMenu(); if (party.on) endParty(); } });
  openMenu(`The party · mood ${Math.round(party.hype)}/100`, items, innerWidth / 2, r.top, 'It dies down on its own. Dance, pour drinks and talk to the guests to keep it alive.');
});
// how each thing goes down with them: [it went well, it didn't]
const GUEST_REL = { talk: [{}], dance: [{ f: 4 }], drink: [{ f: 3 }], joke: [{ f: 5 }, { f: -2 }], flirt: [{ r: 8, f: 1 }, { r: -1, f: -2 }],
  kiss: [{ r: 8, f: 2 }, { r: -2 }], woohoo: [{ r: 10, f: 3 }, { r: -2 }], help: [{ f: -3 }], deal: [{}], out: [{ f: -8, r: -3 }] };
const bumpNpc = (def, d) => bumpRel(npcPid(def.id), def.name.replace(/ \(.*/, ''), d, def.traits);
/** What you know about somebody's personality, and how the two of you get on. Neighbours show theirs as you get to know them. */
function traitLine(theirs = [], known = theirs.length) {
  const seen = theirs.slice(0, known).map(t => `${TRAITS[t].icon} ${TRAITS[t].name}`);
  if (!theirs.length) return '';
  return [...seen, ...(known < theirs.length ? ['❔'] : [])].join(' · ') + (known && chemistryText(chemistry(me.traits, theirs)) ? '\n' + chemistryText(chemistry(me.traits, theirs)) : '');
}
const knownTraits = (def) => { const r = me.rels[npcPid(def.id)]; return !r ? 0 : Math.abs(r.f) >= 12 || r.r >= 12 ? 9 : 1; };
function openGuestMenu(id, x, y) {
  const g = party.get(id); if (!g) return;
  const rel = relOf(me.rels, npcPid(id)), mine = room === homeLot();
  openPersonMenu({ name: g.def.name, form: g.av.look?.form, rel, sub: traitLine(g.def.traits, knownTraits(g.def)) }, [
    ...Object.entries(PARTY_ACTS).filter(([k, d]) => (k !== 'help' || (mine && !party.on && !g.helped)) && (k !== 'dance' || party.on || (stereo() && !powerOut())) && (!d.need || meetsNeed(rel, d.need))).map(([k, d]) => ({ icon: d.icon, label: d.label, primary: k === 'talk', run: () => enqueue(d.icon, `${d.label} · ${g.def.name}`, () => guestAction(id, k)) })),
    ...dealItem(id, k => guestAction(id, 'deal', k), x, y),
    ...(mine ? [{ icon: '🚪', label: 'Throw them out', run: () => {
      closeMenu(); const g2 = party.hold(id); if (!g2) return;
      g2.av.showBubble(pickOne(PARTY_TALK.out, g2.def.name), 4000, true); party.cheer(-4); bumpNpc(g2.def, GUEST_REL.out[0]); party.leave(g2);
    } }] : []),
  ]);
}
/** They join you in bed (no need to ask twice: they already said yes). */
function guestBed(g) {
  const bed = world.nearestOfType('bed', g.av.root.position, Infinity);
  if (!bed) { toast('You need a bed for that, you animal 🛏️'); return; }
  const tile = bestUseTile(bed); if (!tile) { toast("Can't reach the bed"); return; }
  const l = bed.l || 0, by = tileCenter(...tile).setY(l * LEVEL_H), path = party.opts.route(g.av.root.position, by);
  g.state = 'busy';
  if (path) g.av.setPath(path);
  const free = () => { if (party.get(g.def.id) === g) { g.av.setPose(by, g.av.targetYaw, 'idle'); party.hold(g.def.id, 4000); } };
  const went = walkTo(tile[0], tile[1], () => {
    if (party.get(g.def.id) !== g) return;
    const d = { ...SOCIAL.woohoo, label: 'WooHoo' };
    startAction(d, bed, null);
    g.av.setPose(bed.seat.pos.clone().add(new THREE.Vector3(0.32, 0.04, 0)), bed.seat.yaw, 'woohoo');
    setTimeout(free, d.dur * 1000);
  }, null, l);
  if (!went) { free(); return; }
  setTimeout(() => { if (g.state === 'busy' && g.av.anim !== 'woohoo') free(); }, 30000); // you changed your mind on the way
}
/** A good friend hauls out a few bits of junk for you. */
function guestClean(g, n = 3) {
  const p = g.av.root.position, l = world.levelAt(p.y);
  if (party.get(g.def.id) !== g || g.state === 'leaving') return;
  const todoList = [...world.items.values()].filter(it => it.def.junk && !it.def.fixTo && !it.def.mend && (it.l || 0) === l).sort((a, b) => a.center.distanceTo(p) - b.center.distanceTo(p)).slice(0, 12);
  for (const it of n > 0 ? todoList : []) {
    const t = it.useTiles.find(([x, z]) => world.onLevel(l, () => isFree(x, z) && world.canUseFrom(it, x, z)));
    const path = t && party.opts.route(p, tileCenter(...t).setY(l * LEVEL_H)); if (!path) continue;
    g.state = 'busy';
    g.av.setPath(path, () => {
      g.av.faceTowards(it.center); g.av.anim = 'use';
      setTimeout(() => {
        if (party.get(g.def.id) !== g || g.state !== 'busy') return;
        if (world.items.get(it.uid) === it) { commitBuild({ op: 'del', uid: it.uid }); checkFlipDone(); }
        guestClean(g, n - 1);
      }, 5000);
    });
    return;
  }
  party.hold(g.def.id, 3000);
  g.av.showBubble(n === 3 ? 'There is nothing to clean. Are you showing off?' : "Done. I'm charging you in crisps.", 4000, true);
}
function guestAction(id, kind, key = '') {
  closeMenu();
  const g = party.hold(id); if (!g) { toast("They've gone. Or they're under something."); return; }
  const p = g.av.root.position, l = world.levelAt(p.y), t = worldToTile(p);
  const spot = world.onLevel(l, () => {
    const free = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [t[0] + dx, t[1] + dz])
      .filter(([x, z]) => isFree(x, z) && world.canStep(t[0], t[1], x, z));
    const [mx, mz] = myTile();
    return free.sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz))[0];
  });
  if (!spot) { toast("Can't get to them through the crowd."); return; }
  walkTo(spot[0], spot[1], () => {
    const g2 = party.hold(id, (PARTY_ACTS[kind].bed ? 4 : PARTY_ACTS[kind].dur) * 1000); if (!g2) return;
    if (kind === 'drink' && !pay(5, 'A drink')) return;
    g2.av.faceTowards(me.avatar.root.position);
    g2.av.anim = kind === 'dance' ? 'dance' : 'chat';
    const chance = { joke: 0.5, flirt: 0.4, kiss: 0.8, woohoo: 0.75 }[kind];
    const won = chance == null || Math.random() < chance + 0.2 * likes(g2.def.traits, kind) + 0.05 * skillLevel(me.skills, 'charisma');
    // a no, or getting an answer before going upstairs, is just talking
    startAction(kind === 'woohoo' || !won ? { ...PARTY_ACTS.flirt, dur: 2.5, skill: {} } : PARTY_ACTS[kind], null, g2.av.root.position);
    if (won && kind === 'kiss') g2.av.anim = 'kiss';
    const before = relLabel(relOf(me.rels, npcPid(id))), after = relLabel(bumpNpc(g2.def, GUEST_REL[kind][won ? 0 : 1]));
    if (after !== before) setTimeout(() => toast(`You & ${g2.def.name}: ${after}`, 3000), 1500);
    if (won && kind === 'woohoo') setTimeout(() => { if (party.get(id) === g2 && g2.state !== 'leaving') guestBed(g2); }, 2600);
    if (kind === 'help') { g2.helped = true; setTimeout(() => guestClean(g2), 2600); }
    party.cheer(won ? { dance: 9, drink: 7, joke: 11, flirt: 7 }[kind] || 3 : -5);
    if (kind === 'drink') g2.av.hold('mug', 40);
    if (kind === 'flirt') feel(won ? 'loved' : 'insulted');
    if (kind === 'talk') { party.hold(id, 30000); g2.av.anim = 'chat'; setTimeout(() => { if (party.get(id) === g2 && g2.state !== 'leaving') converse(g2.def, g2.av, () => party.hold(id, 6000)); }, 1200); return; }
    if (kind === 'deal') { setTimeout(() => { if (party.get(id) === g2 && g2.state !== 'leaving') { party.hold(id, 12000); dealTo(g2.av, g2.def, key); } }, 1200); return; }
    setTimeout(() => { if (party.has(id)) g2.av.showBubble(pickOne(PARTY_TALK[chance == null ? kind : kind + (won ? 'Yes' : 'No')], g2.def.name), 4000, true); }, 1200);
  }, null, l);
}

// ----- money -----
function addMoney(n, msg, fromGoal = false) {
  me.money = Math.max(0, Math.round(me.money + n));
  if (n > 0 && !fromGoal) goalEvent('earn', n);
  if (n && !fromGoal) sound.play(n > 0 ? 'coin' : 'cash'); // (a trophy or goal paying out: its own toast has the sound)
  renderMoney(n);
  if (msg) toast(msg, 2800);
}
function renderMoney(delta = 0) {
  const el = $('money');
  $('cash').textContent = `🪙 ${me.money.toLocaleString()}`;
  $('bills').hidden = !me.bills.due; $('bills').textContent = me.bills.due ? `🧾 ${me.bills.due.toLocaleString()}` : '';
  el.title = me.bills.due ? `Bills due: 🪙${me.bills.due} — pay them at the mailbox` : '';
  if (delta) { el.classList.remove('flash-up', 'flash-down'); void el.offsetWidth; el.classList.add(delta > 0 ? 'flash-up' : 'flash-down'); }
}
/** Build mode pays through this. Returns false if you can't afford it. */
function pay(cost, what) {
  if (cost > me.money) { toast(`Not enough money — ${what} costs 🪙${cost}`); return false; }
  addMoney(-cost);
  return true;
}

// ----- house flipping -----
const ownLot = () => 'home-' + me.pid;
const homeLot = () => me.shared?.lot || ownLot(); // (where you live: yours, or your other half's)
const ownsHere = () => room === ownLot() && !world.meta?.tenant; // (only the owner sells, and not while it's let)

// ----- bills: the house costs money every game day, billed once a week (a game day is 24 minutes: every 3 days still came too often).
// One bill at a time: while it's unpaid no new one comes, the days just count against you, and after CUTOFF_DAYS the power goes off -----
const BILL_DAYS = 7, CUTOFF_DAYS = 3;
const POWERED = new Set(['hack', 'tv_watch', 'games', 'freelance', 'docs', 'browse', 'dance', 'twerk', 'cook', 'workout', 'party', 'nuke', 'laundry', 'washersit', 'arcade', 'guitar', 'pubsing', 'pubfruit']);
const powerOut = () => room === homeLot() && me.bills.late >= CUTOFF_DAYS;
function dailyBill() { const b = Math.min(250, 30 + Math.round(houseValue(world.getLayout()) * 0.004)); return me.shared ? Math.round(b / 2) : b; } // (living together: you each pay half)
function billsTick(day) {
  if (creatorOpen) return;
  // Bills count days you play, not days you're away: the world clock keeps going while you're offline (or the game's minimised),
  // so a gap since you were last here moves the whole schedule on by it, and nothing comes due or goes late because you were gone
  const last = me.bills.seen || me.bills.day;
  if (last && day - last > 1 && me.bills.day) {
    const skip = day - last;
    me.bills.day += skip; if (me.bills.next) me.bills.next += skip; if (me.bills.from) me.bills.from += skip;
  }
  if (me.bills.seen !== day) { me.bills.seen = day; saveProfile(); }
  if (room !== homeLot()) return; // the bills find you when you get home
  if (!me.bills.day) { me.bills.day = day; me.bills.next = day + BILL_DAYS; return; }
  if (me.bills.due > BILL_DAYS * 250) { // more than one bill can be now (🪙250 a day at the most): stacked up under the old rules. Written off down to one bill
    me.bills.due = BILL_DAYS * dailyBill(); me.bills.late = 0;
    renderMoney(); saveProfile(); cloudSave();
    toast(`🧾 The council lost your old bills down the back of a radiator. You just owe one: 🪙${me.bills.due}.`, 6000);
  }
  if (day <= me.bills.day) return;
  const days = Math.min(3, day - me.bills.day), wasOut = powerOut();
  me.bills.day = day;
  if (me.bills.due) { // still unpaid: no new bill, just later
    me.bills.late += days;
    renderMoney(); saveProfile();
    if (powerOut() && !wasOut) toast(`🔌 The power's been cut. You owe 🪙${me.bills.due}. Pay at the 📫 mailbox to get it back.`, 6000);
    else if (!powerOut()) toast(`🧾 Reminder: you still owe 🪙${me.bills.due}. Pay at the 📫 mailbox before they cut the power.`, 5000);
    return;
  }
  if (!me.bills.next) me.bills.next = day + BILL_DAYS - 1; // (from before bills were every few days: the last one was yesterday)
  if (day < me.bills.next) { saveProfile(); return; }
  const billDays = me.bills.from ? Math.max(1, Math.min(BILL_DAYS, day - me.bills.from)) : 3; // (no 'from': this one was due under the old every-3-days rules)
  let amount = billDays * dailyBill();
  if (me.perks.half) { amount = Math.round(amount / 2); me.perks.half = 0; } // (hacked)
  me.bills.due = amount; me.bills.next = day + BILL_DAYS; me.bills.from = day;
  renderMoney(); saveProfile();
  sound.play('cash');
  toast(`🧾 The bills came: 🪙${amount} for the last ${billDays === BILL_DAYS ? 'week' : billDays + ' days'}. Pay them at the 📫 mailbox.`, 5000);
}
function payBills() {
  const due = me.bills.due;
  if (!due) { toast('🧾 Nothing due. Suspicious, but fine.'); return; }
  if (due > me.money) { toast(`🧾 You owe 🪙${due} and have 🪙${me.money}. Time to take a shift 🚌`, 3500); return; }
  const wasOut = powerOut();
  me.bills.due = 0; me.bills.late = 0;
  addMoney(-due, wasOut ? `💡 Bills paid (🪙${due}). The power's back on.` : `🧾 Bills paid: 🪙${due}. Adulting!`);
  saveProfile();
  goalEvent('act:paybills');
}
const LOOT = [
  [0.35, null],
  [0.2, () => { const n = 5 + Math.floor(Math.random() * 36); addMoney(n, `Found 🪙${n} in the junk. Finders keepers!`); }],
  [0.1, () => { me.needs.hunger = clampNeed(me.needs.hunger + 10); me.needs.hygiene = clampNeed(me.needs.hygiene - 8); minorToast('Found a half-eaten sandwich. You ate it. Why did you eat it? 🥪', 3500); }],
  [0.1, () => minorToast("Found a used… nope. Not touching that. 🙅", 3000)],
  [0.08, () => { me.needs.hygiene = clampNeed(me.needs.hygiene - 10); minorToast('Found a raccoon. It found you first. 🦝', 3000); }],
  [0.08, () => minorToast("Found grandma's dentures. Creepy. 🦷", 3000)],
  [0.07, () => { me.needs.fun = clampNeed(me.needs.fun + 15); minorToast('Found an old porn mag from 1994. Educational. 📖', 3000); }],
  [0.02, () => addMoney(250, 'Found a winning scratch card! 🪙250 🎉')],
];
/** Keep what you scooped up: it's fertiliser, or (see ADDS.poo) an ingredient. */
function bagPoo(n, from) {
  if (!(n > 0)) return;
  const had = me.farm.poo || 0; me.farm.poo = Math.min(POO_MAX, had + n); saveProfile();
  toast(`💩 Bagged ${n === 1 ? 'it' : `all ${n}`}${from === 'litter' ? '' : ' with a bag on your hand'}. You've got ${me.farm.poo} now: spread it on a plant, or stir it into something.${had ? '' : ' (Tap a pot, or the mixing table.)'}`, 4500);
}
function finishCleaning(item) {
  if (!world.items.has(item.uid)) return;
  if (item.type === 'poop') bagPoo(1, 'floor');
  commitBuild({ op: 'del', uid: item.uid });
  goalEvent('cleaned');
  let r = Math.random();
  for (const [p, fn] of LOOT) { if ((r -= p) < 0) { fn?.(); break; } }
  checkFlipDone();
}
/** The whole patch a bit of damage is part of: rotten boards that join up (in the same room), damp along the same wall. */
function mendGroup(item) {
  const l = item.l || 0, same = [...world.items.values()].filter(i => i.type === item.type && (i.l || 0) === l && (item.type !== 'damp' || i.face === item.face));
  const at = new Map(same.map(i => [`${i.x},${i.z}`, i])), got = new Set([item]), todo = [item];
  while (todo.length) {
    const it = todo.pop();
    const next = item.type === 'damp' ? (it.face === 'N' || it.face === 'S' ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dz] of next) {
      const n = at.get(`${it.x + dx},${it.z + dz}`);
      if (!n || got.has(n) || (item.type === 'rotfloor' && world.onLevel(l, () => world.wallBetween(it.x, it.z, n.x, n.z)))) continue;
      got.add(n); todo.push(n);
    }
  }
  return [...got];
}
function finishRepair(item, d) {
  const def = item.def;
  if (!world.items.has(item.uid) || !(def.fixTo || def.mend)) return;
  if (!pay(d.cost, d.parts ? d.parts[0].toUpperCase() + d.parts.slice(1) : 'The parts')) return;
  if (def.mend) for (const it of mendGroup(item)) commitBuild({ op: 'del', uid: it.uid, l: it.l || 0 }); // (the house's own damage: fixed, it's gone)
  else commitBuild({ op: 'put', item: { uid: item.uid, type: def.fixTo, x: item.x, z: item.z, face: item.face, ...(item.h ? { h: item.h } : {}) } });
  goalEvent('repaired'); // (no jingle on top: paying for the parts already went 'cash')
  minorToast(Array.isArray(d.fixed) ? `${d.icon || '🔧'} ${pickOne(d.fixed)}` // (several: mostly short, now and then a joke)
    : `🔧 Fixed! ${d.fixed || `The ${def.name.toLowerCase()} is now a working ${CATALOG[def.fixTo]?.name.toLowerCase()}.`}`, 3500);
  checkFlipDone();
}
let announcedDone = false;
function checkFlipDone() {
  if (room !== homeLot() || !world.meta || announcedDone) return;
  if (todo(world.getLayout()).done) {
    announcedDone = true;
    if (!world.meta.flips) notice('🚓 Officer Dunk has a look round', `"Fit for human habitation." He sounds disappointed.

"Sentence served. You're free to go."

You could sell it at the 📫 mailbox and move on. Or stay. The neighbours are hoping you won't.`, '🎉 Free!');
    else toast('🏡 The house is fixed up! Sell it at the 📫 mailbox, or keep it — your call.', 5000, 'jingle');
  }
}
function houseReport() {
  const l = world.getLayout(), t = todo(l), value = houseValue(l);
  const theme = THEMES[world.meta?.theme];
  return { l, t, value, theme, bought: world.meta?.bought || value };
}
function openFlipMenu() {
  if (!world.meta) { toast("This house can't be sold — it's a shared hangout 🏘️", 3500); return; }
  const { t, value, theme, bought } = houseReport();
  const mine = ownsHere();
  const left = todoText(t);
  const items = [{ icon: '📋', label: left ? `Still to fix: ${left}` : 'Spotless. Buyers are drooling.', run: closeMenu }];
  if (!mine) items.push({ icon: '🚫', label: "Not your house — only the owner can sell", run: closeMenu });
  else if (!t.done) items.push({ icon: '🙅', label: 'No buyer wants it until everything is fixed', run: closeMenu }, { icon: '🏘️', label: "Have a nosy at what's for sale", run: openListings });
  else items.push({ icon: '💰', label: `Sell it (🪙${value.toLocaleString()}) and pick your next place`, run: openListings });
  const gain = value - bought;
  openMenu(`${theme?.icon || '🏠'} Worth 🪙${value.toLocaleString()} · you paid 🪙${bought.toLocaleString()} (${gain >= 0 ? '+' : '−'}🪙${Math.abs(gain).toLocaleString()})`, items, innerWidth / 2, innerHeight * 0.55);
}
const todoText = (t) => [t.junk && `${t.junk} junk`, t.broken && `${t.broken} broken`, t.rot && `${t.rot} rotten floorboards`, t.damp && `${t.damp} damp`, t.holes && `${t.holes} ${t.holes > 1 ? 'holes' : 'hole'} in the walls`].filter(Boolean).join(', ');
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// What each kind of house has in it (the plans are fixed per kind: see flip.js)
const TIER_FACTS = { wreck: '1 bedroom · 1 bathroom · front garden', fixer: '2 bedrooms · 1 bathroom · garden with a BBQ', luxury: '2 bedrooms · ensuite · games room · pool · hot tub' };
let forSale = null; // { key, list } the houses on offer when you move out of this one
/** The houses for sale: one of each kind, the same ones until you move. Buying one sells yours. */
function openListings() {
  closeMenu();
  if (!world.meta || !ownsHere()) return;
  const key = `${room}:${(world.meta.flips || 0) + 1}`;
  if (forSale?.key !== key) forSale = { key, list: listings(room, (world.meta.flips || 0) + 1) };
  const { t, value } = houseReport(), budget = me.money + value;
  $('housesInfo').textContent = t.done
    ? `Yours sells for 🪙${value.toLocaleString()}. With your 🪙${me.money.toLocaleString()} that's 🪙${budget.toLocaleString()} to spend.`
    : `Just looking: nobody will buy yours until it's fixed (${todoText(t)}). Once it is, it's worth about 🪙${value.toLocaleString()}.`;
  const box = $('housesList'); box.replaceChildren();
  for (const L of forSale.list) {
    const tier = HOUSE_TIERS[L.meta.tier], th = THEMES[L.meta.theme], price = L.meta.bought, need = todo(L);
    const card = document.createElement('div'); card.className = 'house-card tier-' + L.meta.tier;
    const add = (cls, text, el = 'div') => { const e = document.createElement(el); e.className = cls; e.textContent = text; card.append(e); return e; };
    add('hc-tier', `${tier.icon} ${tier.name}`);
    add('hc-name', `${th.icon} ${cap(th.name)}`);
    add('hc-intro', th.intro);
    add('hc-facts', TIER_FACTS[L.meta.tier]);
    add('hc-fix', need.done ? '✨ Nothing to fix. Move straight in.' : `🔧 To fix: ${todoText(need)}`);
    const short = price - budget;
    const b = add('primary', !t.done ? `🪙${price.toLocaleString()}` : short > 0 ? `🪙${price.toLocaleString()} · ${short.toLocaleString()} short` : `Buy it · 🪙${price.toLocaleString()}`, 'button');
    b.type = 'button'; b.disabled = !t.done || short > 0;
    b.addEventListener('click', () => buyHouse(L));
    box.append(card);
  }
  $('housesPanel').hidden = false;
}
$('housesClose').addEventListener('click', () => { $('housesPanel').hidden = true; });
/** Sell this house and move into L (it takes this one's place on the lot). */
function buyHouse(L) {
  const { t, value } = houseReport(), price = L.meta.bought;
  if (!ownsHere() || !t.done || me.money + value < price) return;
  $('housesPanel').hidden = true;
  stopAction(false);
  const next = JSON.parse(JSON.stringify(L));
  next.rev = Date.now();
  world.setLayout(next); afterLayoutChange();
  net.send('layout', { layout: world.getLayout() });
  scheduleSave();
  announcedDone = false; forSale = null;
  addMoney(value - price, null);
  sound.play('jingle'); goalEvent('sold');
  const th = THEMES[next.meta.theme];
  toast(`💰 Sold yours for 🪙${value.toLocaleString()} and bought ${th.name} for 🪙${price.toLocaleString()}.`, 6000);
  saveProfile();
  welcomeHome();
}
/** The 👉 first steps for new players (steps.js). Off for now: people said the start was too much at once. */
const FIRST_STEPS = false;
/** Hide the HUD for the first-day drop-off (no fade out: it's gone before anyone sees it), and bring it back in. */
function introHud(on) { document.body.classList.toggle('intro', on); if (!on) nextQuip = Math.max(nextQuip, performance.now() + 180000); } // (the first idle thought a good while after the intro)
/** Do `then` once `cond()` is true (checked every so often), or after `max` ms whatever happens (somebody got stuck). For
 *  scenes that go by what's happened (they're there, they've said it) rather than by a stopwatch. */
function when(cond, then, max = 60000) {
  const t0 = performance.now();
  const check = () => { if (cond() || performance.now() - t0 > max) then(); else setTimeout(check, 150); };
  check();
}
/** They've finished saying it: their speech bubble's been up long enough to read, and nothing else is queued. */
const saidIt = (av) => performance.now() > av.readUntil && !av.bubbleQueue.length;
/** Dunk's card on your first day: the house, and your sentence. */
function dunkCard(th, then) {
  notice('🚓 Number 13', `${th.name[0].toUpperCase() + th.name.slice(1)}. ${th.intro.replace(/ Clean it up, fix it up, flip it for profit\.$/, '')}\n\n"Your sentence, in the judge's words: live in it and fix it up till it's fit for human habitation. The whole street signed the petition. They'll be watching. So will I."`, '😩 Fine', then);
}
/** Your first day, acted out: Dunk's car pulls up out front, the two of you get out, you go in, he throws a bin bag of
 *  your things in after you (the first bit of junk to haul out), tells you how it is, and drives off. */
function dropOff(th) {
  const tr = scenery.traffic, def = NPC_DEFS.get('cop'), inside = insideSpot();
  const plain = () => { arriveInside(); tutLog('intro', 'plain'); dunkCard(th, () => tutLog('intro', 'read')); };
  if (!tr || !def || !inside || party.has('cop')) { plain(); return; }
  const gate = frontEntry(), inC = tileCenter(...inside), route = party.opts.route(gate, inC);
  if (!route) { plain(); return; }
  const off = camera.position.clone().sub(controls.target), d = frontDoor(); // (the camera on the front of the house and the street, further out)
  controls.target.set(gate.x, 0.5, (d ? d.center.z : gate.z - 4) * 0.35 + tr.roadZ * 0.65); camera.position.copy(controls.target).add(off); syncCam();
  zoomTo(vw() < vh() ? 24 : 17);
  cutscene = true; me.avatar.path = []; me.avatar.onArrive = null; me.avatar.anim = 'away'; // (in the car)
  introHud(true); // (just the street, the car and the house: the buttons come in once Dunk's gone)
  let meIn = false, dunkIn = false, shown = false, over = false;
  const done = () => { if (over) return; over = true; cutscene = false; introHud(false); };
  setTimeout(done, 120000); // (whatever happens, you get your buttons back)
  const show = (late) => {
    if (shown) return; shown = true; tutLog('intro', late ? 'late' : 'in'); if (me.avatar.anim === 'away') me.avatar.anim = 'idle';
    zoomTo(vw() < vh() ? 17 : 11);
    dunkCard(th, () => { // read it: the two of you stand there a moment, he has the last word and goes, then it's over to you
      tutLog('intro', 'read');
      const g = party.get('cop'); if (!g) { done(); return; }
      const here = () => party.get('cop') === g;
      setTimeout(() => { // (a beat, the two of you looking at each other)
        if (!here()) { done(); return; }
        g.av.faceTowards(me.avatar.root.position); me.avatar.targetYaw = Math.atan2(g.av.root.position.x - me.avatar.root.position.x, g.av.root.position.z - me.avatar.root.position.z);
        g.av.showBubble("I'll be checking.", 2600, true);
        when(() => !here() || saidIt(g.av), () => { // said it: off he goes
          if (here()) party.leave(g);
          const gate = frontEntry(); // (and once he's out the gate, it's over to you)
          when(() => !here() || g.av.root.position.z > gate.z + 0.5, done);
        }, 15000);
      }, 1200);
    });
  };
  const both = () => { // you're both in, and he's said his bit (and a moment to take it in): then the card
    if (!meIn || !dunkIn) return;
    const g = party.get('cop');
    when(() => !g || party.get('cop') !== g || saidIt(g.av), () => setTimeout(show, 700), 15000);
  };
  party.call(def, new THREE.Vector3(gate.x, 0, H / 2 + 0.3), tileCenter(...doorstep()), (g) => {
    g.av.faceTowards(me.avatar.root.position);
    g.av.showBubble(pickOne(['Number 13. Home sweet home.', 'In you go. Mind the smell.', 'Your stuff. Catch.']), 3000, true);
    bagBeside(...inside); sound.play('pop'); // (in it goes)
    dunkIn = true; both();
  });
  tr.police(gate.x + 1.6, () => { // pulled up: out you get
    tutLog('intro', 'car');
    const at = copSeat(); if (at) me.avatar.root.position.set(at.x - 0.6, 0, at.z);
    me.avatar.anim = 'idle';
    me.avatar.setPath([new THREE.Vector3(gate.x, 0, H / 2 + 0.3), gate, ...route], () => {
      meIn = true; grab.ease = 3.5; grab.glide.set((inC.x - controls.target.x) * grab.ease, 0, (inC.z - controls.target.z) * grab.ease); both();
    });
  });
  setTimeout(() => show(true), 30000); // (stuck somewhere: on with it anyway)
}
/** Just inside the front door. */
function insideSpot() {
  let best = null;
  for (const d of world.items.values()) {
    if (d.def.opening !== 'door' || d.def.gate || d.def.open || d.l) continue;
    for (const [dx, dz] of [[0, 0], [0, 1], [1, 0], [-1, 0], [0, -1]]) {
      const x = d.x + dx, z = d.z + dz, far = Math.hypot(x - BUS[0], z - BUS[1]) - (d.type === 'frontdoor' ? 100 : 0);
      if (world.onLevel(0, () => isFree(x, z)) && world.isIndoor(x, z, 0) && (!best || far < best[2])) best = [x, z, far];
    }
  }
  if (best) return [best[0], best[1]];
  // no front door (some wrecks just have holes in the walls): the free spot indoors nearest the way in from the street
  const gate = party.opts.door(), [gx, gz] = worldToTile(gate), inside = [];
  world.onLevel(0, () => { for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (isFree(x, z) && world.isIndoor(x, z, 0)) inside.push([x, z, Math.hypot(x - gx, z - gz)]); });
  inside.sort((a, b) => a[2] - b[2]);
  for (const [x, z] of inside.slice(0, 12)) if (party.opts.route(gate, tileCenter(x, z))) return [x, z];
  return inside[0] ? [inside[0][0], inside[0][1]] : null;
}
/** Straight in, no car (if the scene can't be played out). */
function arriveInside() {
  const at = insideSpot(); if (!at) return;
  const [x, z] = at, p = tileCenter(x, z), off = camera.position.clone().sub(controls.target);
  me.avatar.path = []; me.avatar.onArrive = null; me.avatar.root.position.set(p.x, 0, p.z);
  bagBeside(x, z);
  controls.target.set(p.x, 0.5, p.z); camera.position.copy(controls.target).add(off); syncCam();
}
/** A bin bag of your things, beside where you're standing (or will be), and you facing it. */
function bagBeside(x, z) {
  const p = tileCenter(x, z);
  // the bag beside you, where the camera can see it (not behind you, or through a wall)
  const spot = world.onLevel(0, () => [[1, 0], [-1, 0], [1, 1], [-1, 1], [0, 1], [1, -1], [-1, -1]].map(([dx, dz]) => [x + dx, z + dz])
    .find(([bx, bz]) => isFree(bx, bz) && world.isIndoor(bx, bz, 0) && !world.wallBetween(x, z, bx, z) && !world.wallBetween(bx, z, bx, bz)
      && !inTheWay(bx, bz))); // (not in the way in: it'd shut the house)
  if (spot) {
    commitBuild({ op: 'put', item: { uid: 'm' + Math.random().toString(36).slice(2, 9), type: 'trash', x: spot[0], z: spot[1], face: 'S' } });
    const b = tileCenter(...spot); me.avatar.targetYaw = Math.atan2(b.x - p.x, b.z - p.z);
  } else if (!world.onLevel(0, () => inTheWay(x, z))) dropMess('trash', x, z, 0);
}
/** A tile you come in through (open to outside on some side). */
const inTheWay = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ax, az]) => !world.wallBetween(x, z, x + ax, z + az) && !world.isIndoor(x + ax, z + az, 0));
let homeOnce = 0; // (the first time home after launching: no "Home sweet home" on every launch)
function welcomeHome() {
  const firstHome = !homeOnce++;
  if (!me.traits.length) { // (a few minutes in, once you're playing: not on top of the first day)
    const nag = () => { if (me.traits.length) return; if (cutscene || !$('noticePanel').hidden || document.body.classList.contains('intro')) { setTimeout(nag, 30000); return; } toast('🧠 You have no personality. Pick one under ☰, the first three traits are free.', 6000); };
    setTimeout(nag, 180000);
  }
  if (visiting()) { toast("📫 Tap the mailbox to leave them a present. Or a \"present\".", 4500); return; }
  const n = room === homeLot() ? leftHere().filter(it => !it.actions.length).length : 0;
  if (n) { sound.play('ding'); toast(`🎁 ${n === 1 ? 'Something was' : n + ' things were'} left on your doorstep while you were out. Go and look.`, 7000); return; }
  const th = THEMES[world.meta?.theme];
  if (!th || room !== homeLot()) return;
  const t = todo(world.getLayout());
  if (t.done) { if (firstHome) return; toast(`🏡 Home sweet home. It's fixed up and worth 🪙${houseValue(world.getLayout()).toLocaleString()}.`, 4000); return; }
  const id = `${world.meta.theme}:${world.meta.seed}:${world.meta.flips || 0}`; // each house gets the speech once, the first time you walk in
  if (me.welcomed === id) return;
  const firstEver = !me.welcomed && me.step === 0; // (your very first house: how you ended up here)
  if (firstEver && !FIRST_STEPS) me.step = STEPS.length; // (the 👉 first steps are off for now: new players found it all a bit much)
  me.welcomed = id; saveProfile();
  if (firstEver) { dropOff(th); return; }
  const first = me.step === 0 ? "\n\nYou've got a few quid, a hangover and no plan. Here's one: do the 👉 at the bottom, one thing at a time, and follow the bouncing arrow. Each one pays." : '';
  notice(`${th.icon} Welcome to your new home`, `${th.name[0].toUpperCase() + th.name.slice(1)}. ${th.intro}${first}`, "🔨 Let's do this");
}
/** A message that stays up until you tap the button (for things worth reading). */
let noticeThen = null;
function notice(title, text, ok = 'OK', then = null) {
  noticeThen = then;
  $('noticeTitle').textContent = title; $('noticeText').textContent = text; $('noticeOk').textContent = ok;
  $('noticePanel').hidden = false; sound.play('ding');
}
$('noticeOk').addEventListener('click', () => { $('noticePanel').hidden = true; const f = noticeThen; noticeThen = null; f?.(); });

// ----- daily goals -----
function todaysGoals() {
  if (me.goals.day !== clock.day) me.goals = { day: clock.day, prog: {}, done: [] };
  return goalsForDay(clock.day, me.pid);
}
function goalEvent(ev, amount = 1) {
  if (!me.name) return;
  if (STEPS[me.step]?.on === ev) {
    tutLog(me.step, 'done');
    const s = STEPS[me.step++], next = STEPS[me.step];
    addMoney(s.pay, null, true);
    setTimeout(() => toast(`✅ ${s.text}: +🪙${s.pay}.${next ? ` Next: ${next.text.toLowerCase()} ${next.icon}` : " That's everything I know. Go and ruin your life your own way."}`, 5000, 'jingle'), 600);
  }
  for (const t of countTrophies(me.trophies, ev, amount)) {
    addMoney(t.pay, null, true);
    setTimeout(() => toast(`🏆 ${t.icon} "${t.title}": ${t.text.toLowerCase()}. +🪙${t.pay}, and a title to wear (☰ → Trophies)`, 6000, 'jingle'), 600);
  }
  const life = countLife(me.life, ev, amount);
  if (life) {
    addMoney(life.pay, null, true); feel('living');
    const next = life.life.stages[me.life.stage]?.text.toLowerCase();
    setTimeout(() => {
      if (life.last) { sound.play('jingle'); notice(`${life.life.icon} ${life.life.name}: done!`, `You actually did it. +🪙${life.pay}, a trophy and a title to wear. Pick another life goal under ☰ Me whenever you like.`, 'I peaked');
      } else toast(`🌟 Life goal: ${life.stage.text.toLowerCase()} ✅ +🪙${life.pay}. Next: ${next}`, 6000, 'jingle');
      if (life.last) goalEvent('life:' + life.life.id);
    }, 600);
  }
  for (const g of todaysGoals()) {
    if (g.on !== ev || me.goals.done.includes(g.id)) continue;
    const v = Math.min(g.n, (me.goals.prog[g.id] || 0) + amount);
    me.goals.prog[g.id] = v;
    if (v >= g.n) {
      me.goals.done.push(g.id);
      addMoney(g.pay, null, true);
      setTimeout(() => toast(`🎯 Goal done: ${g.text} · +🪙${g.pay}` + (me.goals.done.length === 3 ? ' — all done today, you legend!' : ''), 4000, 'jingle'), 600);
    }
  }
}

// ----- jobs -----
function openJobPicker() {
  const at = [innerWidth / 2, innerHeight * 0.55], rank = (id) => (me.job?.career === id ? me.job.level : me.ranks[id]?.[0] || 0);
  const items = Object.entries(CAREERS).map(([id, c]) => ({
    icon: c.icon, label: c.name, note: me.job?.career === id ? 'your job' : `🪙${PAY[rank(id)]}`,
    run: () => openMenu(`${c.icon} ${c.name}`, [
      ...(me.job?.career === id ? [] : [{ icon: '🤝', label: `Start as ${c.titles[rank(id)]}`, run: () => takeJob(id) }]),
      { icon: '←', label: 'Other jobs', run: openJobPicker },
    ], ...at, c.titles.map((t, i) => `${i === rank(id) ? '👉' : `${i + 1}.`} ${t} · 🪙${PAY[i]}`).join('\n')),
  }));
  if (me.job) items.push({ icon: '🚪', label: `Quit (${jobTitle(me.job)})`, run: () => { leaveJob(); closeMenu(); stopAction(); saveProfile(); toast('You quit. They\'ll have you back at the same rank.'); } });
  openMenu('Job listings', items, ...at);
}
/** Your rank is kept, in case you come crawling back. So is the day you last worked (it's one shift a day, whoever it's for). */
function leaveJob() {
  if (!me.job) return;
  me.ranks[me.job.career] = [me.job.level, me.job.perf]; me.ranks.day = me.job.lastShiftDay; me.job = null;
}
function takeJob(id) {
  leaveJob();
  const [level, perf] = me.ranks[id] || [0, 0];
  me.job = { career: id, level, perf, lastShiftDay: me.ranks.day || 0 };
  closeMenu(); stopAction(); saveProfile();
  toast(`💼 You're hired! Your title is ${jobTitle(me.job)}. Take the 🚌 from the mailbox between 6 AM and 8 PM.`, 5000);
}

function canWork() {
  if (!me.job) return "You need a job first — look for one on the computer 💻";
  const h = clock.hour;
  if (h < SHIFT_HOURS[0] || h >= SHIFT_HOURS[1]) return 'Work is closed — shifts run 6 AM to 8 PM 🌙';
  if (me.job.lastShiftDay === clock.day) return "You've already worked today. Come back tomorrow!";
  if (me.needs.energy < 15) return "You're too tired to work. Get some sleep first 😴";
  if (me.needs.hunger < 15) return "You're too hungry to work. Eat something first 🍔";
  return null;
}
function goToWork() {
  closeMenu();
  const why = canWork();
  if (why) { toast(why, 3500); return; }
  walkTo(BUS[0], BUS[1], () => {
    me.work = { plan: planShift(me.job.career), scores: [], pay: 0, perf: 0, stop: null };
    workIntro();
    me.avatar.setPose(me.avatar.root.position.clone(), Math.PI, 'away', 'work', '💼');
    sendPose();
    $('workOverlay').hidden = false;
    $('workTitle').textContent = `${CAREERS[me.job.career].icon} At work: ${jobTitle(me.job)}`;
  }, null, 0);
}
/** A shift is ROUNDS rounds of your job's game, with something to deal with in between. No waiting about. */
const ROUNDS = 3, stars = (s) => '⭐'.repeat(s >= 0.9 ? 3 : s >= 0.55 ? 2 : s >= 0.25 ? 1 : 0) || '💩';
function workPage(lines, buttons) {
  $('workCard').replaceChildren(...lines.filter(Boolean).map(t => { const d = document.createElement('div'); d.textContent = t; return d; }), ...buttons.map(([label, run, odds, main]) => {
    const b = document.createElement('button'); b.type = 'button'; b.append(label); if (main) b.className = 'go';
    if (odds) { const n = document.createElement('span'); n.className = 'odds'; n.textContent = odds; b.append(n); }
    b.addEventListener('click', run); return b;
  }));
  $('workCard').hidden = false; $('workPlay').hidden = true;
}
function workIntro() {
  const g = jobGame(me.job);
  $('workHome').hidden = false;
  workPage([g.name, g.how], [['▶️ Start', workRound, '', true]]);
}
function workRound() {
  const w = me.work, job = me.job, sk = CAREERS[job.career].skill; if (!w || w.stop) return;
  $('workCard').hidden = $('workHome').hidden = true; $('workPlay').hidden = false;
  let shown = '';
  w.stop = playRound($('workGame'), jobGame(job), {
    hard: Math.min(1, job.level * 0.08 + w.scores.length * 0.3), help: skillLevel(me.skills, sk) / 10, sound: (n, v) => sound.play(n, v), career: job.career,
    onTick(left, score) {
      $('workBar').style.width = (left / ROUND_SECS * 100).toFixed(1) + '%';
      const t = `Round ${w.scores.length + 1} of ${ROUNDS} · ${Math.ceil(left)}s · ${stars(score)}`; if (t !== shown) $('workLeft').textContent = shown = t;
    },
    done(score) { w.stop = null; w.scores.push(score); w.over = performance.now(); sound.play(score >= 0.55 ? 'jingle' : 'grumble'); if (w.scores.length < ROUNDS) workBreak(score); else finishWork(); },
  });
}
/** Between rounds: something to deal with. */
function workBreak(score) {
  const w = me.work, card = w.plan[w.scores.length - 1], sk = SKILLS.find(s => s.key === CAREERS[me.job.career].skill), sign = (n) => (n > 0 ? '+' : '') + n;
  $('workHome').hidden = false;
  workPage([`Round ${w.scores.length}: ${stars(score)}`, card.text], card.choices.map(c => {
    const p = lucky(oddsOf({ ...c, skill: sk.key }, k => skillLevel(me.skills, k)));
    return [`${c.icon} ${c.label}`, () => {
      const won = Math.random() < p, r = won ? c.win : c.lose;
      w.pay += r.pay || 0; w.perf += r.perf || 0; if (r.mood) feel(r.mood);
      sound.play(won ? 'ding' : 'grumble');
      const got = [r.pay && `🪙 ${sign(r.pay)}%`, r.perf && `⭐ ${sign(r.perf)}`].filter(Boolean).join(' · ');
      workPage([r.text + (got ? ` (${got})` : '')], [['▶️ Back to work', workRound, '', true]]);
    }, p < 1 ? `${sk.icon} ${Math.round(p * 100)}%` : ''];
  }));
}
// (you're still tapping like mad when the round ends: that doesn't count as an answer)
$('workOverlay').addEventListener('click', (e) => { if (performance.now() - (me.work?.over || -1e9) < 700) { e.stopPropagation(); e.preventDefault(); } }, true);
function leaveWork() {
  me.work?.stop?.(); me.work = null;
  $('workOverlay').hidden = true;
  me.avatar.setPose(tileCenter(BUS[0], BUS[1]), Math.PI, 'idle');
  sendPose();
}
/** Pay you for the rounds you did. You get paid before you see how it went, so nothing's lost if you close the game. */
function finishWork(early = false) {
  const w = me.work, job = me.job; if (!w) return;
  if (!job || !w.scores.length) { leaveWork(); return; } // (never started: you can still work today)
  const frac = w.scores.length / ROUNDS, score = w.scores.reduce((a, b) => a + b, 0) / w.scores.length, c = CAREERS[job.career];
  job.lastShiftDay = clock.day;
  if (frac > 0.5) goalEvent('work');
  const pay = Math.round(PAY[job.level] * frac * (early ? 0.8 : 1) * payRate() * (0.4 + score * 0.9) * (1 + Math.max(-50, Math.min(100, w.pay)) / 100));
  addMoney(pay);
  job.perf = Math.max(0, Math.min(100, job.perf + (early ? 5 : 20 + moodScore() * 0.4) * frac * (0.4 + score * 0.9) + w.perf));
  const sk = SKILLS.find(s => s.key === c.skill), up = addSkill(me.skills, c.skill, frac * (0.4 + score * 0.8) * learnRate() * skillRate(me.traits, c.skill)); // you learn on the job
  const game = jobGame(job), promoted = promote(), msg = promoted ? '' : promoText(job);
  saveProfile();
  if (early) { leaveWork(); toast(`Left early! Earned 🪙${pay}. ${promoted ? `🎉 And promoted to ${jobTitle(job)}, somehow.` : msg}`, 5000); return; }
  $('workHome').hidden = true;
  workPage([`Shift done! ${stars(score)}`, game.end[score >= 0.75 ? 2 : score >= 0.35 ? 1 : 0], `You earned 🪙${pay}.`, up && `${sk.icon} ${sk.label} is now level ${up}!`, msg], [promoted ? ['✉️ The boss wants to see you', () => workPromoted(promoted), '', true] : ['🏠 Go home', leaveWork, '', true]]);
}
/** Moves you up a tier if you've earned it. Returns your bonus. */
function promote() {
  const job = me.job;
  if (job.perf < 100 || job.level >= 4 || skillLevel(me.skills, CAREERS[job.career].skill) < PROMO_SKILL[job.level]) return 0;
  job.level++; job.perf = 0; addMoney(PAY[job.level]);
  return PAY[job.level];
}
function promoText(job) {
  if (job.level >= 4) return '👑 Top of the ladder. There is nowhere left to go but down.';
  const sk = SKILLS.find(s => s.key === CAREERS[job.career].skill), need = PROMO_SKILL[job.level], next = CAREERS[job.career].titles[job.level + 1];
  const short = skillLevel(me.skills, sk.key) < need ? ` It also takes ${sk.icon} ${sk.label} ${need}.` : '';
  return `📈 ${Math.round(job.perf)}% of the way to ${next}.${short}`;
}
const BOSS_SAYS = ["\"I don't like you, but you've got something on me.\"", '"The last one exploded. The job is yours."', '"My wife picked you out of a hat."', '"You were the only one who turned up."', '"Sign here. Don\'t read it."', '"Frankly, we\'ve mixed you up with somebody."', '"You\'ve got the right kind of face for it."', '"Nobody else fits the trousers."'];
function workPromoted(bonus) {
  const job = me.job, g = jobGame(job); sound.play('jingle'); feel('smug');
  $('workTitle').textContent = `${CAREERS[job.career].icon} Tier ${job.level + 1} of 5`;
  workPage([`🎉 PROMOTED! You are now: ${jobTitle(job)}`, pickOne(BOSS_SAYS), `🪙${PAY[job.level - 1]} → 🪙${PAY[job.level]} a shift, plus a 🪙${bonus} bonus.`, `🆕 New work tomorrow: ${g.name}`], [['🏠 Go home and brag', leaveWork, '', true]]);
}

/** How good life is right now (0-100): your needs, plus whatever mood you're in. */
function moodScore() { return clampNeed(NEEDS.reduce((a, n) => a + me.needs[n.key], 0) / NEEDS.length + moodSum(me.moods)); }

function doObjectAction(item, def) {
  closeMenu();
  if (def.work) { goToWork(); return; }
  if (def.flip) { openFlipMenu(); return; }
  if (def.bills) { payBills(); return; }
  if (powerOut() && POWERED.has(def.id)) { toast(`🔌 No power. Pay the bills (🪙${me.bills.due}) at the 📫 mailbox.`, 3500); think('Living off-grid. Not by choice.'); return; }
  if (def.party) { throwParty(); return; }
  if (def.fix && me.money < def.cost) { toast(`You can't afford ${def.parts || 'the parts'} (🪙${def.cost}). Go earn some cash 💸`, 3500); return; }
  if (def.fix || def.clean) {
    // handier people work faster
    const speed = 1 + skillLevel(me.skills, 'handy') * 0.15;
    def = { ...def, dur: def.dur / speed };
  }
  let loc = item;
  if (def.via) {
    const seat = world.nearestOfType(def.via, item.center);
    if (seat) loc = seat;
    else def = { ...def, seat: false, anim: 'idle' }; // no sofa nearby: watch standing up
  }
  if (def.fillbowl && me.money < 10) { toast("Pet food's 🪙10. You've got the money of a hamster.", 3000); return; }
  const tile = bestUseTile(loc);
  if (!tile) { toast(`Can't reach the ${loc.name.toLowerCase()}`); return; }
  walkTo(tile[0], tile[1], () => {
    startAction(def, loc, item.center);
    if (def.fillbowl && pay(10, 'Pet food')) { toast('🥣 Bowl filled. Every animal in the house heard that.', 3000); petEffect(null, 'fill'); sharePetAct(null, 'fill'); }
    if (def.smoke) smokeIt(def.smoke);
    if (def.scoop) { bagPoo(petsState.litter, 'litter'); petEffect(null, 'scoop'); sharePetAct(null, 'scoop'); }
    if (def.wakeHamster) { const p = pets.get(item.uid); if (p) { petEffect(p, 'watch'); sharePetAct(p, 'watch'); } }
  }, null, loc.l || 0);
}

function bumpRel(pid, name, d, theirs = [...remotes.values()].find(r => r.pid === pid)?.traits) {
  d = warm(d, me.traits, theirs);
  const before = relOf(me.rels, pid).f;
  const r = changeRel(me.rels, pid, name, d);
  if (before < 25 && r.f >= 25) goalEvent('friend');
  return r;
}
function relWith(remote) { return relOf(me.rels, remote.pid); }
function needText(def, rel) {
  if (def.need?.s && !def.need.s.includes(rel?.s || '')) return { dating: "You're already together, you muppet 💕", engaged: "You're already engaged. Book the venue.", married: "You're married. That's it now. Forever.", ex: "That ship has sailed 💔" }[rel?.s] || 'Not yet. Take it one step at a time 💕';
  if (def.need?.r) return `You two aren't close enough for that yet (romance ${def.need.r}+ needed). Flirt more 😏`;
  return `You need to be friends first (friendship ${def.need.f}+). Chat them up!`;
}
let offering = ''; // what you're holding out to another player
function doSocial(remote, kind, accepted = false) {
  closeMenu();
  const def = SOCIAL[kind];
  if (!def || !remotes.has(remote.id)) return;
  const name = remote.avatar.name;
  const rel = relWith(remote);
  const failed = !accepted && def.need && !meetsNeed(rel, def.need);
  if (failed && !def.fail) { toast(needText(def, rel), 3500); return; }
  if (!accepted && def.home) {
    if (me.shared?.pid === remote.pid) { toast("You already live together. That's the dream. Or the nightmare.", 3500); return; }
    if (me.shared) { toast(`You live with ${me.shared.n}. Move out first (☰ Me), you animal.`, 3500); return; }
    if (room !== ownLot() && room !== 'home-' + remote.pid) { toast("Go to one of your two houses first: the one you're in is the one you'll share 🏡", 4000); return; }
  }
  if (!accepted && def.cost && me.money < def.cost) { toast(`You need 🪙${def.cost} for that. Romance isn't free 💸`, 3500); return; }
  const spouse = spouseOf(me.rels);
  if (!accepted && (kind === 'propose' || kind === 'wed') && spouse && spouse !== remote.pid) { toast(`You're spoken for. ${me.rels[spouse].n || 'They'} would kill you 🔪`, 3500); return; }
  let bed = null;
  if (def.bed) {
    bed = world.nearestOfType('bed', remote.avatar.root.position, Infinity);
    if (!bed) { toast('You need a bed for that, you animal 🛏️'); return; }
  }
  if (def.ask && !accepted) {
    net.send('ask', { to: remote.id, kind });
    toast(`Asking ${name}… 🤞`, 2500);
    return;
  }
  const act = failed ? { ...def, id: 's_chat', icon: '😬', anim: 'chat', dur: 2.5, gain: {}, skill: {} } : def;
  const rl = levelOf(remote.avatar);
  const go = (tx, tz, loc, face) => walkTo(tx, tz, () => {
    const gift = kind === 'share' ? offering : undefined;
    if (kind === 'share') {
      if (!me.farm.stash[gift]) { toast("You're all out."); return; }
      stashAdd(gift, -1); feel('high'); me.avatar.setFx(product(gift).fx, 60);
    }
    startAction(act, loc, face || remote.avatar.root.position);
    net.send('social', { to: remote.id, kind, fail: failed || undefined, bed: bed?.uid, key: gift });
    remote.avatar.showBubble(failed ? '😬' : def.icon, 2500);
    const r = bumpRel(remote.pid, name, failed ? def.fail.rel : def.rel);
    if (!failed && def.to) { milestone(remote.pid, name, kind, true); saveProfile(); return; }
    if (!failed && def.home) { moveIn(remote.pid, name, room); saveProfile(); return; }
    if (failed) toast(`${name} ${def.fail.msg}`, 3500);
    else if (def.rel?.r > 0 || Math.abs(def.rel?.f || 0) >= 5) toast(`${def.icon} You & ${name}: ${relLabel(r)}`, 2500);
    saveProfile();
  }, null, loc ? loc.l || 0 : rl);
  if (bed) {
    const tile = bestUseTile(bed);
    if (!tile) { toast("Can't reach the bed"); return; }
    go(tile[0], tile[1], bed, null);
    return;
  }
  const tp = remote.avatar.root.position;
  const [tx, tz] = worldToTile(tp);
  const [mx, mz] = myTile();
  const spot = world.onLevel(rl, () => (rl === myLevel() && Math.abs(tx - mx) <= 1 && Math.abs(tz - mz) <= 1 && isFree(mx, mz) && !(tx === mx && tz === mz))
    ? [mx, mz] : world.nearestFree(tx, tz, mx, mz));
  if (!spot) { toast("Can't reach them"); return; }
  go(spot[0], spot[1], null, null);
}

/** Someone asked me for something that needs consent (kiss, WooHoo). */
function onAsk(r, kind) {
  const def = SOCIAL[kind]; if (!def?.ask) return;
  const answer = (yes) => { closeMenu(); net.send('answer', { to: r.id, kind, yes }); };
  if (creatorOpen || build.active || me.work) { answer(false); return; }
  r.avatar.showBubble(def.icon, 4000);
  sound.play('ding');
  openMenu(`${r.avatar.name} ${def.askText}`, [
    { icon: '✅', label: def.yes, run: () => answer(true) },
    { icon: '🙅', label: def.no, run: () => answer(false) },
  ], innerWidth / 2, innerHeight * 0.5);
}

const RECV_MOODS = { slap: 'slapped', insult: 'insulted' };
const CHEAT = new Set(['flirt', 'kiss', 'woohoo', 'date', 'propose', 'wed']);
/** Your other half just did something with someone else, in front of you. */
function caught(r, other, def) {
  const now = performance.now(); if (now < (r.caughtAt || 0)) return;
  r.caughtAt = now + 20000;
  bumpRel(r.pid, r.avatar.name, { r: -12, f: -8 }); feel('jealous');
  me.avatar.showBubble('😡', 3000);
  toast(`😡 ${r.avatar.name} ${def.verb} ${other?.avatar.name || 'someone'}. Right in front of you.`, 4500);
  think(pickOne(["I'm not jealous. I'm just going to key their car.", 'Cool. Cool cool cool. Cool.', "I hope they're very happy together. In hell.", "That's fine. I've got a cat. Well. Access to a cat."]));
  saveProfile();
}
const MILESTONE_TEXT = {
  date: (n) => [`💕 You and ${n} are dating now. Officially. God help you both.`],
  propose: (n, mine) => [mine ? `💍 ${n} said YES. You're engaged!` : `💍 You're engaged to ${n}! Show everyone the ring.`],
  wed: (n) => [`💒 You married ${n}! Till death, or boredom, do you part.`],
  dump: (n, mine) => [mine ? `💔 You dumped ${n}. Brutal. Effective.` : `💔 ${n} dumped you. Have a little cry.`],
};
/** Dating, engaged, married or exes now (both of you run this, each for your own half). */
function milestone(pid, name, kind, mine) {
  const def = SOCIAL[kind], rel = me.rels[pid]; if (!def?.to || !rel) return;
  if (mine && def.cost) addMoney(-def.cost);
  if (def.to === 'married' || def.to === 'engaged') for (const [k, v] of Object.entries(me.rels)) if (k !== pid && TOGETHER.includes(v.s)) { v.s = 'ex'; if (me.shared?.pid === k) moveOut('quiet'); } // (everyone else: it's over)
  if (def.to === 'ex' && me.shared?.pid === pid) setTimeout(() => moveOut('quiet'), 5500);
  rel.s = def.to; rel.since = Date.now();
  if (def.mood) feel(def.mood);
  sound.play(def.to === 'ex' ? 'blip' : 'jingle');
  me.avatar.showBubble(def.icon, 4000);
  toast(MILESTONE_TEXT[kind](name, mine)[0], 5000);
  goalEvent('rel:' + def.to);
}
// ----- living together, and the lodger in the house nobody lives in -----
function sanitizeShared(x) {
  if (!x || typeof x !== 'object' || !/^[a-z0-9]{6,16}$/.test(x.pid || '') || !/^home-[a-z0-9]{6,16}$/.test(x.lot || '')) return null; // (runs before PID_RE exists)
  return { pid: x.pid, n: String(x.n || 'Them').slice(0, 16), lot: x.lot };
}
function sanitizeRented(x) {
  if (!x || typeof x !== 'object' || !Object.hasOwn(TENANTS, x.id)) return null;
  return { id: x.id, rent: Math.max(0, Math.min(300, x.rent | 0)), day: Math.max(0, x.day | 0) };
}
/** Put a lodger in a house (or take them out) that isn't the one you're in: change it where it's stored. */
async function setLotTenant(code, make) {
  const key = 'littlelives.lot.' + code;
  let l = null;
  try { l = sanitizeLayout(JSON.parse(localStorage.getItem(key))); } catch { /* ignore */ }
  const { data } = await net.loadLot(code), d = sanitizeLayout(data);
  if (d && (!l || d.rev > l.rev)) l = d;
  if (!l) l = generateHouse(code, 0, 'wreck');
  const tenant = make && make(l);
  l.meta = { ...(l.meta || {}) };
  if (tenant) l.meta.tenant = tenant; else delete l.meta.tenant;
  l.rev = Date.now();
  try { localStorage.setItem(key, JSON.stringify(l)); } catch { /* full */ }
  await net.saveLot(code, l, me.code);
  return tenant;
}
/** You two live here now (both of you run this, for your own half). */
function moveIn(pid, name, lot) {
  if (lot !== ownLot() && lot !== 'home-' + pid) return;
  if (me.shared && me.shared.pid !== pid) moveOut('quiet');
  me.shared = { pid, n: String(name).slice(0, 16), lot };
  if (!me.friends[pid]) addFriend(pid, name);
  feel('loved'); sound.play('jingle'); me.avatar.showBubble('🏡', 4000); goalEvent('rel:movein');
  if (lot === ownLot()) {
    if (me.rented) { me.rented = null; evict(true); }
    toast(`🏡 ${name} is moving in with you. Hide the weird stuff. You'll split the bills.`, 5000);
  } else {
    const id = pickTenant(me.pid + Date.now());
    toast(`🏡 You've moved in with ${name}! Finding a lodger for your old place…`, 4000);
    setLotTenant(ownLot(), (l) => ({ id, rent: rentFor(houseValue(l)) })).then((t) => {
      if (!me.shared || me.shared.lot === ownLot()) { setLotTenant(ownLot(), null); return; } // (moved out again already)
      me.rented = { id, rent: t.rent, day: clock.day }; saveProfile(); cloudSave();
      toast(`🔑 ${TENANTS[id].name} is renting your old place: 🪙${t.rent} a day, straight to you.`, 6000);
    }).catch(() => toast("Couldn't find a lodger right now. Your place is empty.", 3500));
  }
  saveProfile(); cloudSave();
}
/** Not living together any more. how: 'me' (you left), 'them' (they did), 'quiet' (a breakup said it already). */
function moveOut(how) {
  const s = me.shared; if (!s) return;
  me.shared = null;
  if (how === 'me' && townList.some(t => t.pid === s.pid)) net.townSend({ to: s.pid, from: me.pid, name: me.name, kind: 'movedout' });
  if (me.rented) {
    const t = TENANTS[me.rented.id]; me.rented = null;
    if (room === ownLot()) evict(true); else setLotTenant(ownLot(), null).catch(() => {});
    setTimeout(() => toast(`🧳 ${t.name} has moved out of your place. They left a smell and half a lasagne.`, 5000), 2500);
  }
  if (how === 'me') toast(s.lot === ownLot() ? `🧳 ${s.n} has to pack. Their stuff's on the lawn.` : '🧳 You packed your things. Back to your own place.', 4500);
  else if (how === 'them') toast(s.lot === ownLot() ? `🧳 ${s.n} moved out. More room for your mess.` : `🧳 ${s.n} kicked you out. Your stuff's on the lawn. Go home.`, 5000);
  saveProfile(); cloudSave();
  if (!$('mePanel').hidden) renderHouse();
}
/** The rent comes in once a game day (up to 3 days' worth if you were away). */
function rentTick(day) {
  const r = me.rented; if (!r || creatorOpen) return;
  if (!r.day) { r.day = day; return; }
  if (day <= r.day) return;
  const days = Math.min(3, day - r.day), pay = days * r.rent;
  r.day = day; addMoney(pay); saveProfile();
  toast(`🔑 ${TENANTS[r.id].name} paid the rent: 🪙${pay}. ${pickOne(['Mostly in coins. Some of them sticky.', 'In an envelope that says "SORRY".', "On time, which is suspicious.", 'With a note: "the boiler made a noise".'])}`, 5000);
}
// The lodger, when you're in a house that's let
let lodger = null, lodgerAt = 0;
function checkLodger() {
  const t = world.meta?.tenant;
  if (t && room === ownLot() && !me.rented && room === homeLot()) { evict(true); return; } // (you live here again: they've gone)
  if (!t || !Object.hasOwn(TENANTS, t.id) || lodger) return;
  const def = { id: t.id, ...TENANTS[t.id] };
  const av = new Avatar('npc-' + t.id, def.name, sanitizeLook(def.look));
  const seat = [...world.items.values()].find(i => ['sofa', 'broken_sofa', 'armchair', 'bed', 'broken_bed', 'table'].includes(i.type));
  const at = seat ? world.nearestFree(seat.x, seat.z, seat.x, seat.z + 2) : null;
  av.root.position.copy(at ? tileCenter(at[0], at[1]) : tileCenter(OX + 6, OZ + 10)); av.targetYaw = 0;
  const mb = [...world.items.values()].find(i => i.type === 'mailbox'); if (mb) av.root.userData.objId = mb.uid; // (tapping them is tapping the mailbox)
  scene.add(av.root);
  lodger = { def, av }; lodgerAt = performance.now() + 3000;
  if (room === ownLot()) toast(`🔑 ${def.name} lives here now. Tap the 📫 mailbox to have a word.`, 4500);
}
function lodgerTick() {
  if (!lodger) return;
  if (performance.now() < lodgerAt) return;
  lodgerAt = performance.now() + 20000 + Math.random() * 20000;
  lodger.av.showBubble(pickOne(lodger.def.lines), 5000, true);
}
/** Take the lodger out of this house (you're in it). */
function evict(quiet = false) {
  if (!world.meta?.tenant) return;
  const name = TENANTS[world.meta.tenant.id]?.name || 'The lodger';
  world.meta = { ...world.meta }; delete world.meta.tenant;
  world.rev = Date.now(); cacheLayout(); scheduleSave(); net.send('layout', { layout: world.getLayout() });
  if (lodger) { lodger.av.leave(scene); lodger = null; }
  if (room === ownLot() && me.rented) me.rented = null;
  saveProfile();
  if (!quiet) toast(`🧳 You evicted ${name}. They took the toilet seat.`, 4000);
}
/** They ended it from somewhere else (a text, or found out when you next met). */
function gotDumped(pid, name) {
  const rel = me.rels[pid]; if (!rel || !TOGETHER.includes(rel.s)) return;
  rel.s = 'ex'; rel.r = Math.max(0, rel.r - 45); rel.f = Math.max(-100, rel.f - 15);
  feel('heartbroken'); sound.play('blip');
  if (me.shared?.pid === pid) setTimeout(() => moveOut('quiet'), 1000);
  notice('💔 Dumped', `${name} has ended things with you. By text. Coward. They kept the telly.`, 'Have a little cry');
  saveProfile();
}
/** End it with someone who isn't here. */
function dumpByText(pid) {
  const rel = me.rels[pid]; if (!rel || !TOGETHER.includes(rel.s)) return;
  rel.s = 'ex'; rel.r = Math.max(0, rel.r - 45); rel.f = Math.max(-100, rel.f - 15);
  if (me.shared?.pid === pid) moveOut('quiet');
  if (townList.some(t => t.pid === pid)) net.townSend({ to: pid, from: me.pid, name: me.name, kind: 'dumped' });
  else tellAway([pid], 'dumped');
  toast(`💔 Sent. You dumped ${rel.n || 'them'} by text. Classy.`, 4000);
  saveProfile(); renderRels();
}
/** Do the receiving half of a social action. */
function onSocial(r, m) {
  const def = SOCIAL[m.kind]; if (!def) return;
  const av = r.avatar;
  av.showBubble(m.fail ? '😬' : def.icon, 2500);
  if (m.to !== myId) {
    const other = remotes.get(m.to);
    other?.avatar.showBubble(def.icon, 2500);
    if (!m.fail && CHEAT.has(m.kind) && TOGETHER.includes(relOf(me.rels, r.pid).s) && other?.pid !== r.pid) caught(r, other, def);
    return;
  }
  if (m.fail) {
    bumpRel(r.pid, av.name, def.fail.rel);
    toast(`${av.name} ${def.fail.verb} you 😬`, 3000);
    return;
  }
  for (const [k, v] of Object.entries(def.recv)) me.needs[k] = clampNeed(me.needs[k] + v);
  const rel = bumpRel(r.pid, av.name, def.rel);
  if (def.to) milestone(r.pid, av.name, m.kind, false);
  if (def.home) moveIn(r.pid, av.name, room);
  if (RECV_MOODS[m.kind]) feel(RECV_MOODS[m.kind]);
  if (m.kind === 'share') { feel('high'); me.avatar.setFx(product(m.key)?.fx, 60); sendPose(); }
  me.avatar.showBubble(def.icon, 2500);
  if (!def.to && !def.home) toast(`${av.name} ${def.verb} you ${def.icon} · ${relLabel(rel)}`, 3000);
  saveProfile();
  if (build.active || me.work || creatorOpen) return;
  const bed = m.bed && world.items.get(m.bed);
  if (def.bed && bed?.seat) {
    // lie down next to them
    const spot = { ...bed, seat: { pos: bed.seat.pos.clone().add(new THREE.Vector3(0.32, 0.04, 0)), yaw: bed.seat.yaw } };
    const tile = bestUseTile(bed);
    if (tile) walkTo(tile[0], tile[1], () => startAction({ ...def, seat: true, gain: { fun: 6, social: 4, energy: -1, hygiene: -1 } }, spot, null), null, bed.l || 0);
    return;
  }
  if (!me.action && !me.avatar.moving) startAction({ ...def, ...(def.react || {}), gain: {}, skill: {} }, null, av.root.position);
}

// ----- the action queue: pick things to do while busy and they're done one after another -----
const queue = []; // { icon, label, run }
let queueId = 0;
/** Do it now if you're free, otherwise line it up (shown above the needs). */
function enqueue(icon, label, run) {
  closeMenu();
  if (!me.action && !me.avatar.moving && !queue.length) { run(); return; }
  if (queue.length >= 6) { toast("That's enough plans for now 😅", 2000); return; }
  queue.push({ id: ++queueId, icon, label, run });
  renderQueue();
}
/** Free again (the last thing finished or was stopped): start the next thing in line. */
function runQueue() {
  if (!queue.length || me.action || me.avatar.moving || creatorOpen || me.work || build.active) return;
  const next = queue.shift();
  renderQueue();
  itself(next.run);
}
function clearQueue() { if (queue.length) { queue.length = 0; renderQueue(); } }
/** A few words for the queue: "Rip up this rotten patch and lay new boards · 🪙20" → "Fix the floor", "Sing along out of the window" → "Sing along". */
const QSHORT = [[/^Rip up this rotten/, 'Fix the floor'], [/^Get up a ladder/, 'Patch the roof'], [/^Scrub the mould off/, 'Clean the mould'], [/^Patch it up/, 'Patch the wall'], [/^Nail it back up/, 'Nail it up']];
function shortLabel(label) {
  for (const [re, t] of QSHORT) if (re.test(label)) return t;
  let t = label.replace(/ · .*$/, '').replace(/\s*\(.*?\)/g, '').replace(/["“”]/g, '').trim();
  const cut = t.split(/[,:;.!?]\s| and | then | till | until | to | with | out of | under | for | at | in the | in your | on the | off the | from /)[0].trim();
  if (cut.split(' ').length >= 2 && !/^go$/i.test(cut)) t = cut; // (the first bit, if it's a whole thing on its own)
  t = t.replace(/^go and (\w)/i, (_, c) => c.toUpperCase()); // ("Go and check the fuse box" → "Check the fuse box")
  let w = t.split(/\s+/);
  if (w.length <= 4 && t.length <= 26) return t;
  const thin = w.filter(x => !/^(this|that|the|a|an|some|your|yours)$/i.test(x));
  if (thin.length >= 2) w = thin;
  if (w.length <= 4 && w.join(" ").length <= 22) return w.join(" ");
  if (w.length > 3) w = [w[0], w.at(-1)]; // ("Build an anatomically correct snowman" → "Build snowman")
  return w.join(' ');
}
function renderQueue() {
  const box = $('queue'); box.textContent = '';
  box.hidden = !queue.length;
  queue.forEach((q, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pill';
    b.title = q.label.replace(/ · 🪙.*$/, '') + ' (tap to take it off the list)';
    b.innerHTML = `<span class="qn">${i + 1}</span>`;
    const sh = shortLabel(q.label); b.append(`${q.icon} ${sh[0].toUpperCase() + sh.slice(1)}`);
    const x = document.createElement('span'); x.className = 'qx'; x.textContent = '✕'; b.append(x);
    b.addEventListener('click', () => { const k = queue.findIndex(o => o.id === q.id); if (k >= 0) queue.splice(k, 1); renderQueue(); });
    box.append(b);
  });
}

function doSelf(def) {
  closeMenu(); stopAction(false); startAction(def, null, null);
  if (def.aoe) net.send('aoe', { kind: def.id });
}

// ----- inner monologue -----
function think(text, ms = 4500) {
  me.avatar.showBubble(text, ms, true, 900); // (a beat first: what set it off lands, then the comment)
  net.send('think', { text });
}
let nextQuip = performance.now() + 120000;
// Unprompted chatter (idle thoughts, free will muttering, passers-by) shares one cooldown, so the street
// isn't a wall of bubbles. Replies to something you did don't count and always show.
let lastBark = -Infinity;
function mayBark(gap = 60000) {
  if (performance.now() - lastBark < gap) return false;
  lastBark = performance.now(); return true;
}
/** Something on your mind: about how things are going, very you, or just nonsense. */
function idleThought() {
  const r = Math.random(), home = room === homeLot(), t = home ? todo(world.getLayout()) : {};
  const now = situational({ hour: clock.hour, money: me.money, due: home ? me.bills.due : 0, dark: home && powerOut(), job: me.job, home, mess: t.junk || 0, done: t.done && !!world.meta, moods: me.moods.map(m => m.id), party: party.on && party.host });
  return pickOne(now.length && r < 0.45 ? now : me.traits.length && r < 0.75 ? TRAITS[pickOne(me.traits)].says : IDLE_THOUGHTS);
}
function maybeQuip() {
  if (performance.now() < nextQuip || creatorOpen || me.work) return;
  if (cutscene || event || stage || build.active || screenBusy() || !$('mapPanel').hidden || document.body.classList.contains('intro')) { nextQuip = performance.now() + 30000; return; } // (not over something else: in a bit)
  nextQuip = performance.now() + 120000 + Math.random() * 140000; // (every 2 to 4 minutes: they were a bit much)
  if (!me.avatar.moving && performance.now() > me.avatar.bubbleUntil && mayBark()) think(idleThought());
}

// ----- free will: when you leave them alone, they look after themselves -----
let lastInput = performance.now();
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true, capture: true });
const IDLE_BEFORE_FREE_WILL = 35000; // (left alone a while: not the moment you stop to read something)
function bestObjectFor(key) {
  const p = me.avatar.root.position, all = [];
  for (const item of world.items.values()) for (const def of item.actions) {
    if (def.work || def.jobs || def.outfit || def.earn || def.sell || def.clean || def.fix || def.flip || def.bills) continue;
    if (powerOut() && POWERED.has(def.id)) continue;
    const g = def.gain?.[key] || 0; if (g <= 0) continue;
    all.push({ item, def, s: g * Math.min(def.dur || 10, 20) / (1 + item.center.distanceTo(p) * 0.12) * [0.3, 1, 2][taste(me.traits, def.id) + 1] * (0.8 + Math.random() * 0.4) });
  }
  // the best one you can actually get to (a hot tub on a balcony with no stairs doesn't count)
  all.sort((a, b) => b.s - a.s);
  return all.slice(0, 6).find(c => bestUseTile(c.item)) || null;
}
function freeWill() {
  if (!me.autonomy || creatorOpen || cutscene || build.active || me.work || me.action || me.avatar.moving || queue.length) return;
  if (screenBusy() || !$('mapPanel').hidden || event?.open) return; // (reading something: they wait for you)
  if (performance.now() - lastInput < IDLE_BEFORE_FREE_WILL) return;
  const order = NEEDS.map(n => [n.key, me.needs[n.key]]).sort((a, b) => a[1] - b[1]);
  for (const [key, v] of order) {
    if (v > 55) break;
    if (key === 'social' && remotes.size) {
      const rs = [...remotes.values()].filter(r => r.avatar.root.visible);
      if (rs.length) { if (Math.random() < 0.4 && mayBark()) think(pickOne(NEED_THOUGHTS.social)); doSocial(pickOne(rs), me.traits.includes('menace') && Math.random() < 0.5 ? 'insult' : me.traits.includes('romantic') && Math.random() < 0.4 ? 'hug' : Math.random() < 0.3 ? 'joke' : 'chat'); return; }
    }
    const c = bestObjectFor(key);
    if (c) { if (Math.random() < 0.4 && mayBark()) think(pickOne(NEED_THOUGHTS[key])); doObjectAction(c.item, c.def); return; }
  }
  // Nothing urgent: occasionally do something for fun
  if (Math.random() < 0.15) {
    if (Math.random() < 0.1) { const d = pickOne([...SELF_ACTIONS.slice(0, 6), // (an outburst: a fart, a scream, a dance... now and then, not every minute)
      ...TRAIT_ACTS.filter(a => me.traits.includes(a.trait)).flatMap(a => [a, a])]); doSelf(d); return; }
    const c = bestObjectFor('fun'); if (c) doObjectAction(c.item, c.def);
  }
}

// ---------------------------------------------------------------------------
// Building: every change goes through commitBuild → applyOp
// ---------------------------------------------------------------------------
let saveTimer = null, dbWarned = false;
const lotKey = () => 'littlelives.lot.' + room;

function applyOp(op) {
  const l = Math.min(MAX_LEVELS - 1, Math.max(0, op?.l | 0));
  if (l && op.op !== 'tile' && op.op !== 'walls' && op.op !== 'put' && op.op !== 'del') return false;
  if (l && !world.levels[l]) { if (op.op === 'del' || !world.ensureLevel(l)) return false; }
  const ok = world.onLevel(l, () => applyOpHere(op, l));
  if (ok) afterLayoutChange();
  return ok;
}
function applyOpHere(op, l) {
  switch (op?.op) {
    case 'put': { const it = sanitizeItem(op.item); if (!it) return false; world.putItem(it); break; } // (the item carries its floor)
    case 'del': world.removeItem(String(op.uid)); break;
    case 'tile': {
      const x = op.x | 0, z = op.z | 0;
      if (x < 0 || z < 0 || x >= W || z >= H) return false;
      if (l ? !UPPER_CHARS.has(op.c) || !world.owns(x, z) : !isTileChar(op.c)) return false; // upper floors: floor or '.' (none)
      if (op.c === 'o' || world.tileAt(x, z) === 'o') return false; // land is bought with 'land'
      // no pulling the floor out from under furniture, or from the top of the stairs
      if (op.c === '.' && [...world.items.values()].some(it => ((it.l || 0) === l && x >= it.x && x < it.x + it.w + ((it.h | 0) & 1) && z >= it.z && z < it.z + it.d + (((it.h | 0) >> 1) & 1))
        || (it.def.stairs && (it.l || 0) === l - 1 && it.stairs.top[0] === x && it.stairs.top[1] === z))) return false;
      if (world.tileAt(x, z) === op.c) return false;
      world.setTile(x, z, op.c); break;
    }
    case 'land': if (!world.buyChunk(op.x | 0, op.z | 0)) return false; break;
    case 'roof': if (!world.setRoof({ s: op.s, c: op.c })) return false; break;
    case 'walls': {
      // a straight run of wall segments: 'h' along line z from x, 'v' along line x from z
      // on = the finish (see WALL_FINISHES) or 0 to knock it down; paint = only refinish walls that are already there
      const o = op.o === 'v' ? 'v' : 'h', n = Math.min(Math.max(op.n | 0, 1), Math.max(W, H)), fin = Math.min(WALL_FINISHES.length - 1, Math.max(0, op.on | 0));
      let changed = false; const doors = [];
      for (let i = 0; i < n; i++) {
        const x = (op.x | 0) + (o === 'h' ? i : 0), z = (op.z | 0) + (o === 'v' ? i : 0);
        if (op.kind && world.hasWall(o, x, z) && isLow(world.wallFinish(o, x, z)) !== (op.kind === 'low')) continue; // (the Fences tab leaves walls be, and the other way round)
        if (op.paint) {
          if (!fin || !world.hasWall(o, x, z) || world.wallFinish(o, x, z) === fin || !world.wallSides(o, x, z).some(t => world.owns(...t))) continue;
          const d = world.openingAt(o, x, z), it = d && world.items.get(d.uid); if (it) doors.push(it); // (its bit of wall changes colour too)
        } else if (fin ? !world.canSetWall(o, x, z) : !world.hasWall(o, x, z) || world.openingAt(o, x, z)) continue; // doors/windows keep their wall
        world.setWall(o, x, z, fin); changed = true;
      }
      if (!changed) return false;
      world.rebuildTiles();
      for (const it of new Set(doors)) world.putItem({ uid: it.uid, type: it.type, x: it.x, z: it.z, face: it.face, ...(it.l ? { l: it.l } : {}) });
      break;
    }
    case 'reset': world.setLayout(world.meta ? generateHouse(world.meta.seed || room, world.meta.flips || 0, world.meta.tier, world.meta.plan || 0) : defaultLayout()); break;
    default: return false;
  }
  return true;
}

function commitBuild(op) {
  if (fixedLot()) return; // nobody rebuilds the pub
  if (!applyOp(op)) return;
  world.rev = Date.now();
  net.send('build', { ...op, rev: world.rev });
  scheduleSave();
}

function afterLayoutChange() {
  tvScreens = world.tvScreens;
  syncPets();
  build.refresh();
  // Stop an action whose furniture was moved or removed
  const loc = me.action?.loc;
  if (loc && world.items.get(loc.uid) !== loc) stopAction();
  // Don't leave anyone standing inside a wall or a sofa (or in mid-air where a floor was)
  if (!me.action && !me.avatar.moving) world.onLevel(myLevel(), () => {
    const [x, z] = myTile();
    if (!isFree(x, z)) {
      let l = myLevel(), n = world.nearestFree(x, z, x, z);
      if (!n && l) { l = 0; n = world.onLevel(0, () => world.nearestFree(x, z, x, z)); } // fall back down to the ground
      if (n) { me.avatar.setPose(tileCenter(n[0], n[1]).setY(l * LEVEL_H), me.avatar.targetYaw, 'idle'); sendPose(); }
    }
  });
}

function cacheLayout() {
  if (fixedLot() || isParked()) return;
  try { localStorage.setItem(lotKey(), JSON.stringify(world.getLayout())); } catch { /* storage full / private */ }
}
function scheduleSave() {
  if (fixedLot() || isParked()) return;
  cacheLayout();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    let { error, denied } = await net.saveLot(room, world.getLayout(), me.code);
    // a brand-new character isn't in the database yet: put it there, then try again
    if (denied && room === homeLot()) { await cloudSave(); ({ error, denied } = await net.saveLot(room, world.getLayout(), me.code)); }
    if (denied) return; // (a visitor's change the house wouldn't take: it stays on this device)
    if (error && !dbWarned && netState !== 'solo') {
      dbWarned = true;
      console.warn('House not saved to the database:', error);
      toast("House saved on this device only — the database isn't set up yet", 4500);
    }
  }, 1200);
}
async function loadHouse() {
  const here = placeOf(room);
  if (here) { world.setLayout(here.layout()); afterLayoutChange(); allPets().forEach(p => world.onLevel(0, () => p.placeSomewhere())); openStaff(here); toast(here.hello, 6000); return; }
  if (room === SHOW) { world.setLayout(showLayout()); afterLayoutChange(); allPets().forEach(p => world.onLevel(0, () => p.placeSomewhere())); toast(`🏡 ${SHOW_NAME}. Try out all the furniture. Please don't tell anyone which bed.`, 5000); return; }
  if (room === PUB) { world.setLayout(pubLayout()); afterLayoutChange(); allPets().forEach(p => world.onLevel(0, () => p.placeSomewhere())); openPub(); return; }
  // Brand-new lots start as a wreck (the same one for everybody, it's seeded by the lot code)
  world.setLayout(generateHouse(room, 0, 'wreck')); afterLayoutChange();
  let found = false;
  try {
    const cached = sanitizeLayout(JSON.parse(localStorage.getItem(lotKey())));
    if (cached) { found = true; if (cached.rev > world.rev) { world.setLayout(cached); afterLayoutChange(); } }
  } catch { /* ignore */ }
  const { data, error } = await net.loadLot(room);
  if (error) { if (error !== 'offline') console.warn('Could not load house:', error); }
  const l = sanitizeLayout(data);
  if (l) {
    found = true;
    if (l.rev > world.rev) {
      world.setLayout(l); afterLayoutChange(); cacheLayout();
      if (data.v !== 2) scheduleSave(); // a house saved in an older format: store it in the new one, once
    }
  }
  if (!found && !error) { world.rev = Date.now(); scheduleSave(); }
  else if (l && l.rev < world.rev && livesHere()) scheduleSave(); // (changes that only got as far as this device: catch the database up)
  allPets().forEach(p => world.onLevel(0, () => p.placeSomewhere()));
  checkLodger();
  refundStacked();
  migrateDamage();
  welcomeHome();
}
/** Older houses had their damage as rotten floor tiles, damp-coloured walls and gaps knocked in walls, all fixed in build
 *  mode (nobody could work it out): turn them into things to tap and fix (see flip.js damageItems), once, when someone
 *  who lives here comes home. The holes are wherever the same house, made fresh, has one and this one still has a gap. */
function migrateDamage() {
  if (!livesHere() || fixedLot() || !world.meta || world.meta.dmg) return;
  const l = world.getLayout(), before = JSON.stringify(l);
  let n = damageItems(l);
  try {
    const fresh = generateHouse(l.meta.seed || room, l.meta.flips || 0, l.meta.tier, l.meta.plan || 0);
    for (const h of fresh.items) {
      if (h.type !== 'wallhole' || l.items.some(i => i.uid === h.uid)) continue;
      const [o, a, b] = openingEdge(h.x, h.z, h.face), row = l.walls[o][b];
      if (!row || row[a] !== '0' || l.items.some(i => CATALOG[i.type] && (CATALOG[i.type].hung || CATALOG[i.type].opening) && (i.l || 0) === 0 && openingEdge(i.x, i.z, i.face).join() === [o, a, b].join())) continue;
      l.walls[o][b] = row.slice(0, a) + '1' + row.slice(a + 1);
      l.items.push({ uid: h.uid, type: 'wallhole', x: h.x, z: h.z, face: h.face }); n++;
    }
  } catch (e) { console.warn('Could not find the old holes:', e); }
  l.meta = { ...l.meta, dmg: 1 };
  if (JSON.stringify(l) === before) return;
  world.setLayout(l); afterLayoutChange();
  world.rev = Date.now(); scheduleSave();
  if (n) toast(`🔨 The rotten floorboards, damp and holes in the walls are things you can tap and fix now (${n} of them).`, 6000);
}
/** Pictures used to stack up on one bit of wall (each tap bought another, and you couldn't see them in build mode):
 *  take the extras down and give the money back, once, when someone who lives here comes home. */
function refundStacked() {
  if (!room.startsWith('home-') || !livesHere()) return;
  const kept = new Set(), extra = [];
  for (const it of world.items.values()) { // (oldest first: the first one on each bit of wall stays up)
    if (!it.def.hung) continue;
    const k = [it.l || 0, ...openingEdge(it.x, it.z, it.face)].join();
    if (kept.has(k)) extra.push(it); else kept.add(k);
  }
  if (!extra.length) return;
  const back = extra.reduce((n, it) => n + it.def.price, 0);
  for (const it of extra) commitBuild({ op: 'del', uid: it.uid, l: it.l || 0 });
  addMoney(back); saveProfile(); cloudSave();
  notice('🍑 Sorry about that', `Some of your pictures were hung on top of each other (build mode hid them, so it looked like nothing happened and you paid again). ${extra.length} extra ${extra.length === 1 ? 'one is' : 'ones are'} down, and you've got the full 🪙${back} back.`);
}

// ---------------------------------------------------------------------------
// Input: tap = interact, drag = rotate (or pan in build mode), pinch/wheel = zoom
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
raycaster.layers.enable(1); // (ceiling lights: world.tapGroups only offers them while building)
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let down = null;
let creatorOpen = false;

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) { if (down) down.multi = true; return; }
  down = { x: e.clientX, y: e.clientY, t: performance.now(), multi: false, button: e.button, mouse: e.pointerType === 'mouse' };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!e.isPrimary || !down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), click = !down.multi && moved < 10 && performance.now() - down.t < 500;
  // mouse: only the left button taps; a right click (not a drag: that turns the camera) cancels in build mode, like the Sims
  if (click && down.button === 2) { if (build.active && !creatorOpen) build.rightClick(); }
  else if (click && down.button === 0) handleTap(e.clientX, e.clientY, down.mouse);
  down = null;
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
// PC, build mode: what you're placing follows the mouse (a click puts it down)
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && !e.buttons && build.active && build.placing && !creatorOpen) build.hover(e.clientX, e.clientY);
});

function castFrom(x, y) {
  // measured from where the canvas really is (in the home-screen app it can reach past the page area)
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
function groundTile() {
  groundPlane.constant = -viewLevel() * LEVEL_H;
  const p = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(groundPlane, p)) return null;
  const [tx, tz] = worldToTile(p);
  return tx >= 0 && tz >= 0 && tx < W && tz < H ? [tx, tz] : null;
}
const findTag = (o, key) => { while (o && o.userData[key] === undefined) o = o.parent; return o?.userData[key]; };

/** For build mode: which item (if any) and which ground tile is under the finger. */
function pick(x, y) {
  castFrom(x, y);
  const hit = raycaster.intersectObjects(world.tapGroups, true)[0];
  const tile = groundTile(); // (sets the ground plane to the floor being built on)
  const point = raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
  return { uid: hit ? findTag(hit.object, 'objId') : null, tile, point };
}

let lastGroundTap = null;
function handleTap(x, y, mouse = false) {
  if (!$('menu').hidden) { closeMenu(); return; }
  if (creatorOpen || me.work) return;
  if (build.active) { build.onTap(x, y, mouse); return; }
  const targets = [...world.tapGroups, ...neighbors.roots, ...party.roots.filter(r => r.visible), ...(landlady ? [landlady.root] : []), ...(staff ? [staff.root] : []), ...(lodger ? [lodger.av.root] : []), ...allPets().filter(p => p.root.visible).map(p => p.root), me.avatar.root, ...[...remotes.values()].filter(r => r.avatar.root.visible).map(r => r.avatar.root)];
  /** What's under (x, y) that has something to do: a function opening its menu, 'decor', or null. */
  const targetAt = (px, py) => {
    castFrom(px, py);
    for (const h of raycaster.intersectObjects(targets, true)) {
      const petKey = findTag(h.object, 'pet');
      if (petKey) { const p = pets.get(petKey); if (p) return () => openPetMenu(p, x, y); }
      const npc = findTag(h.object, 'npc');
      if (npc) return () => openNeighborMenu(npc, x, y);
      const guest = findTag(h.object, 'guest');
      if (guest) return () => openGuestMenu(guest, x, y);
      const avatarId = findTag(h.object, 'avatarId');
      if (avatarId === myId) return () => openSelfMenu(x, y);
      if (avatarId) { const r = remotes.get(avatarId); if (r) return () => openSocialMenu(r, x, y); }
      const uid = findTag(h.object, 'objId');
      const item = uid && world.items.get(uid);
      if (item && (item.actions.length || item.b)) return () => openObjectMenu(item, x, y);
      if (item?.def.opening || item?.def.hung) continue; // windows and doors don't do anything (and may be in a wall that's cut away): tap what's behind
      if (item) return 'decor'; // walk next to it
    }
    return null;
  };
  // Busy (doing something, on the way to it, or with things lined up): one tap won't throw that away, a
  // quick double tap does ("drop everything and go there")
  const busy = me.action || queue.length || (me.avatar.moving && me.walkJob);
  let open = targetAt(x, y);
  // While busy a tap is almost always meant to line something up: a finger landing just beside a thing still
  // counts as tapping it (instead of asking for the double tap that's only for moving)
  if (busy && !open) {
    search: for (const r of [16, 32]) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, t = targetAt(x + Math.cos(a) * r, y + Math.sin(a) * r);
      if (typeof t === 'function') { open = t; break search; }
    }
    castFrom(x, y);
  }
  if (typeof open === 'function') return open();
  let tile = groundTile();
  if (!tile) return;
  if (busy) {
    const now = performance.now(), d = lastGroundTap;
    lastGroundTap = { t: now, x, y };
    if (!d || now - d.t > 400 || Math.hypot(x - d.x, y - d.y) > 40) { toast("👆👆 Double-tap to drop what you're doing and go there", 1800); return; }
    lastGroundTap = null;
  }
  let [tx, tz] = tile;
  const tl = viewLevel();
  world.lv = tl;
  // walk to exactly where you tapped (kept a little away from walls and furniture)
  let exact = raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
  if (!isFree(tx, tz)) { const [mx, mz] = myTile(); const n = world.nearestFree(tx, tz, mx, mz); if (!n) return; [tx, tz] = n; exact = null; }
  if (exact) {
    const c = tileCenter(tx, tz), lim = 0.5 - R_BODY;
    for (const k of ['x', 'z']) {
      const d = exact[k] - c[k];
      const side = k === 'x' ? [tx + Math.sign(d), tz] : [tx, tz + Math.sign(d)];
      if (Math.abs(d) > lim && (!isFree(...side) || world.wallBetween(tx, tz, ...side))) exact[k] = c[k] + Math.sign(d) * lim;
    }
  }
  clearQueue(); // tapping the ground means "drop everything and go there"
  if (walkTo(tx, tz, null, exact, tl)) {
    marker.position.copy(exact || tileCenter(tx, tz)); marker.position.y = tl * LEVEL_H + 0.02;
    marker.material.opacity = 0.9; marker.scale.setScalar(1);
  }
}

// ---------------------------------------------------------------------------
// UI: menus, needs, chat, toasts
// ---------------------------------------------------------------------------
function openMenu(title, items, x, y, text = '') {
  const m = $('menu');
  m.replaceChildren(); m.className = ''; delete m.dataset.form;
  const h = document.createElement('div'); h.className = 'menu-title'; h.textContent = title; m.appendChild(h);
  if (text) { const t = document.createElement('div'); t.className = 'menu-text'; t.textContent = text; m.appendChild(t); }
  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = it.icon;
    if (it.sub) { // (a line of small print under the label)
      const t = document.createElement('span'), sm = document.createElement('small'); t.className = 'two'; sm.textContent = it.sub;
      t.append(it.label, sm); b.append(ic, t);
    } else b.append(ic, document.createTextNode(it.label));
    if (it.note) { const n = document.createElement('span'); n.className = 'odds'; n.textContent = it.note; b.append(n); }
    b.addEventListener('click', (ev) => { ev.stopPropagation(); it.run(); });
    m.appendChild(b);
  }
  m.hidden = false;
  sound.play('tick');
  const r = m.getBoundingClientRect();
  const left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2));
  let top = y - r.height - 18;
  if (top < 60) top = Math.min(innerHeight - r.height - 8, y + 18);
  m.style.left = left + 'px'; m.style.top = top + 'px';
}
// While the game starts something by itself (the next thing in the queue, free will, Dave at the door), whatever
// menu you've got open stays open: only your own taps close it.
let byItself = false;
function itself(fn) { const was = byItself; byItself = true; try { return fn(); } finally { byItself = was; } }
function closeMenu() { if (!byItself) $('menu').hidden = true; }
/**
 * The card for a person (another player, a neighbour, a party guest): their face, how you two get on, and
 * what you can do as a grid of tiles, docked above the bottom bar. p: { name, form, rel, sub, extra }.
 * Items are like openMenu's; `primary` marks the one to highlight, `locked` greys one out.
 */
function openPersonMenu(p, items) {
  const m = $('menu'), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  m.replaceChildren(); m.className = 'person';
  m.style.left = m.style.top = '';
  const rel = p.rel, f = Math.round(rel.f), r = Math.round(rel.r), label = relLabel(rel);
  const head = el('div', 'pc-head'); head.dataset.form = p.form === 1 ? 'f' : 'm'; // (their face is drawn as her or him, see icons.js; the things you can do are you)
  const face = el('div', 'pc-face', f >= 60 || r >= 30 ? '😄' : f <= -10 ? '😒' : '🙂');
  const who = el('div', 'pc-who'), name = el('div', 'pc-name', p.name);
  const close = el('button', 'pc-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', 'Close'); close.dataset.noicon = ''; // (a plain cream cross)
  close.addEventListener('click', (ev) => { ev.stopPropagation(); closeMenu(); });
  const row = el('div', 'pc-rel'), lab = el('span', 'pc-label', label), num = el('span', 'pc-num', `${f} / 100`);
  row.append(lab, num);
  const bar = el('div', 'pc-bar' + (f < 0 ? ' bad' : '')), fill = el('i'); fill.style.width = Math.min(100, Math.abs(f)) + '%'; bar.append(fill);
  who.append(name, row, bar);
  if (r > 0) { const lb = el('div', 'pc-bar love'), lf = el('i'); lf.style.width = Math.min(100, r) + '%'; lb.append(lf); lb.title = `Romance ${r} / 100`; who.append(lb); }
  head.append(face, who, close); m.append(head);
  if (p.sub) m.append(el('div', 'pc-sub', p.sub));
  const grid = el('div', 'pc-grid');
  for (const it of items) {
    const b = el('button', 'pc-act' + (it.primary ? ' on' : '') + (it.locked ? ' locked' : '')); b.type = 'button';
    const txt = el('span', 'pc-txt', it.label);
    if (it.note) txt.append(el('small', '', it.note));
    b.append(el('span', 'ic', it.locked ? '🔒' : it.icon), txt);
    b.addEventListener('click', (ev) => { ev.stopPropagation(); it.run(); });
    grid.append(b);
  }
  m.append(grid);
  if (p.extra) m.append(el('div', 'pc-sub', p.extra));
  m.hidden = false;
  sound.play('tick');
}
/**
 * A menu of tiles (yourself, your stash), docked above the bottom bar like a person's card:
 * { title, lines: [{ icon, text, note, run }] (short status lines, tappable if run), top: [{ icon, label, note, run }] (big
 *   buttons), sections: [{ title, btn, items: [{ icon, label, badge, note, run }], fold }], text }.
 * A section shows `fold` tiles (default 8) and folds the rest under "N more".
 */
function openTiles(spec) {
  const m = $('menu'), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  m.replaceChildren(); m.className = 'person tiles'; m.style.left = m.style.top = '';
  const click = (b, run) => b.addEventListener('click', (ev) => { ev.stopPropagation(); run(); });
  const head = el('div', 'tl-head'); head.append(el('div', 'tl-title', spec.title));
  const close = el('button', 'pc-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', 'Close'); close.dataset.noicon = '';
  click(close, closeMenu); head.append(close); m.append(head);
  for (const l of spec.lines || []) {
    const r = el(l.run ? 'button' : 'div', 'tl-line' + (l.run ? ' go' : '')); if (l.run) { r.type = 'button'; click(r, l.run); }
    r.append(el('span', 'ic', l.icon), el('span', 'tl-text', l.text)); if (l.note) r.append(el('span', 'tl-note', l.note));
    m.append(r);
  }
  if (spec.top?.length) {
    const t = el('div', 'tl-top');
    for (const it of spec.top) { const b = el('button', 'pc-act'); b.type = 'button'; const txt = el('span', 'pc-txt', it.label); if (it.note) txt.append(el('small', '', it.note)); b.append(el('span', 'ic', it.icon), txt); click(b, it.run); t.append(b); }
    m.append(t);
  }
  const tile = (it) => {
    const b = el('button', 'tl-tile'); b.type = 'button';
    b.append(el('span', 'ic', it.icon), el('span', 'tl-name', it.label));
    if (it.badge) b.append(el('span', 'tl-badge', it.badge));
    if (it.note) b.append(el('small', 'tl-price', it.note));
    click(b, it.run); return b;
  };
  for (const sec of spec.sections || []) {
    if (!sec.items.length && !sec.btn) continue;
    if (sec.title || sec.btn) {
      const h = el('div', 'tl-sec'); h.append(el('span', '', sec.title || ''));
      if (sec.btn) { const b = el('button', 'tl-secbtn'); b.type = 'button'; b.append(el('span', 'ic', sec.btn.icon), sec.btn.label + (sec.btn.note ? ' ' + sec.btn.note : '')); click(b, sec.btn.run); h.append(b); }
      m.append(h);
    }
    const n = sec.fold ?? 8, grid = el('div', 'tl-grid');
    grid.append(...sec.items.slice(0, n).map(tile)); m.append(grid);
    if (sec.items.length > n) {
      const d = el('details', 'tl-more'), sm = el('summary', '', `${sec.items.length - n} more`), g2 = el('div', 'tl-grid');
      g2.append(...sec.items.slice(n).map(tile)); d.append(sm, g2); m.append(d);
    }
  }
  if (spec.text) m.append(el('div', 'pc-sub', spec.text));
  m.hidden = false;
  sound.play('tick');
}

// ----- mastery: a skill at 10 opens something up (see mastery.js) -----
const mastered = (k) => skillLevel(me.skills, k) >= MAX_SKILL;
const tongueReady = () => mastered('charisma') && !daysLeft(me.perks.tongue, WEEK, clock.day);
let masteryChecked = false;
/** Skills already at 10 that you haven't been told about (mastered before this came in, or on another device). */
function checkMastery() {
  if (masteryChecked || !me.name || cutscene || !$('noticePanel').hidden || document.getElementById('loading')?.hidden === false) return;
  masteryChecked = true;
  const fresh = SKILLS.map(s => s.key).filter(k => mastered(k) && !me.perks.told.includes(k));
  if (fresh.length) setTimeout(() => masterUp(fresh), 4000);
}
function masterUp(keys) {
  keys = keys.filter(k => MASTERY[k] && !me.perks.told.includes(k));
  if (!keys.length) return;
  me.perks.told.push(...keys);
  for (const k of keys) goalEvent('master:' + k);
  saveProfile(); sound.play('jingle');
  const one = keys.length === 1, m = MASTERY[keys[0]];
  notice(one ? `✨ ${m.title}` : '✨ You\'ve mastered a few things', (one ? 'Ten out of ten. Something new has opened up:\n\n' : 'Ten out of ten, more than once. Something new for each:\n\n')
    + keys.map(k => `${MASTERY[k].icon} ${MASTERY[k].text}`).join('\n\n'), '😎 Nice');
}
/** What mastering a skill lets you do with this thing (in its menu, after its own actions). */
function masteryOptions(item) {
  const out = [], home = room === homeLot(), acts = item.def.actions || [], has = (id) => acts.some(a => a.id === id);
  const act = (a, label) => ({ icon: a.icon, label, run: () => enqueue(a.icon, a.label, () => world.items.get(item.uid) === item && doObjectAction(item, a)) });
  const later = (icon, label, n, what) => ({ icon, label: `${label} (in ${n} day${n === 1 ? '' : 's'})`, run: () => { closeMenu(); toast(`${icon} ${what} Give it ${n} more day${n === 1 ? '' : 's'}.`, 3500); } });
  if (item.def.junk) return out;
  if (mastered('handy') && home && !item.dx && canDeluxe(item.def)) {
    const cost = Math.max(60, Math.round(item.def.price * 0.6));
    out.push(act({ id: 'deluxe', label: `Upgrading the ${item.name.toLowerCase()}`, icon: '✨', anim: 'use', dur: 20, gain: { fun: 0.5 }, done: () => upgradeDeluxe(item, cost) }, `✨ Upgrade to deluxe · 🪙${cost}`));
  }
  if (mastered('logic') && home && has('freelance')) {
    const n = daysLeft(me.perks.hack, WEEK, clock.day);
    out.push(n ? later('💻', 'Hack the council', n, 'They patched the hole. They always leave another one.')
      : act({ id: 'hack', label: 'Hacking the council', icon: '💻', anim: 'sitwork', seat: true, dur: 15, gain: { fun: 2 }, done: hacked }, '✨ Hack the council'));
  }
  if (mastered('cooking') && has('cook')) {
    const dish = me.perks.dish || 'your signature dish';
    out.push(act({ id: 'cook', label: `Cooking ${dish}`, icon: '🍽️', anim: 'use', dur: 14, gain: { hunger: 9, fun: 1.5 }, done: cookedSignature }, `✨ Cook ${dish}`));
  }
  if (mastered('creativity') && has('paint')) {
    const who = sitterFor(LOCALS, me.pid, clock.day).name;
    out.push(me.perks.portrait === clock.day ? later('🖼️', 'Paint a commission', 1, `${who}'s portrait is drying.`)
      : act({ id: 'portrait', label: `Painting ${who}'s portrait`, icon: '🖼️', anim: 'use', dur: 25, gain: { fun: 2 }, done: () => paintedPortrait(who) }, `✨ Paint ${who}'s portrait (commission)`));
  }
  return out;
}
function upgradeDeluxe(item, cost) {
  if (world.items.get(item.uid) !== item) return;
  if (!pay(cost, 'Gold trim')) return;
  commitBuild({ op: 'put', item: { uid: item.uid, type: item.type, x: item.x, z: item.z, face: item.face, l: item.l || 0, dx: 1,
    ...(item.h ? { h: item.h } : {}), ...(item.k ? { k: item.k } : {}), ...(item.lk ? { lk: item.lk } : {}) } });
  sound.play('jingle'); feel('handy');
  toast(`✨ Deluxe ${item.def.name.toLowerCase()}. Gold trim, does you good half as fast again, and the house is worth more. Nobody needs this. You need this.`, 5000);
}
function hacked() {
  const due = me.bills.due, half = Math.round(due / 2);
  openMenu('💻 You\'re in the council\'s system', [
    { icon: '🧾', label: due ? `Halve your bill (🪙${due} → 🪙${half})` : 'Halve your next bill', run: () => hackDo('bill') },
    { icon: '🗂️', label: 'Lose the police file on you', run: () => hackDo('file') },
  ], innerWidth / 2, innerHeight / 2, 'Their password was "council1". Pick one before IT notices.');
}
function hackDo(what) {
  closeMenu(); me.perks.hack = clock.day;
  if (Math.random() < 0.1) { addMoney(-250, '🚨 IT noticed. A "computer misuse" fine: 🪙250. They\'ve changed the password to "council2".'); saveProfile(); return; }
  if (what === 'bill') {
    if (me.bills.due) { me.bills.due = Math.round(me.bills.due / 2); renderMoney(); toast(`🧾 Bill halved: you owe 🪙${me.bills.due}. The council's spreadsheet has never been so wrong.`, 5000); }
    else { me.perks.half = 1; toast('🧾 Your next bill will come in at half. Nobody will check. Nobody ever checks.', 5000); }
  } else { setHeat(heat() * 0.2); toast('🗂️ The police file on you is now a recipe for flapjacks. Dunk will be very confused.', 5000); }
  sound.play('cash'); saveProfile();
}
function cookedSignature() {
  if (!me.perks.dish) me.perks.dish = `${me.name}'s ${pickOne(DISHES)}`;
  me.needs.hunger = 100; feel('fed');
  const before = me.perks.plates; me.perks.plates = Math.min(PLATES_MAX, before + 2);
  const left = me.perks.plates - before;
  toast(`🍽️ ${me.perks.dish}. Full. ${left ? `${left} plate${left === 1 ? '' : 's'} left over: Sheila at the pub will buy ${left === 1 ? 'it' : 'them'} (🪙${PLATE_PRICE} each).` : 'The fridge is full of it. Go and sell some at the pub.'}`, 5000);
  saveProfile();
}
function paintedPortrait(who) {
  const fee = 180 + Math.floor(Math.random() * 9) * 10;
  me.perks.portrait = clock.day; goalEvent('sell');
  addMoney(fee, `🖼️ ${who} loves it. Well, says they do. +🪙${fee}. It's going over their mantelpiece.`);
  feel('proud'); saveProfile();
}
/** At the pub's bar: the plates you cooked, and the door (a master of fitness, from 6 PM, once a night). */
function pubPerks(item) {
  const out = [];
  if (me.perks.plates) out.push({ icon: '🍽️', label: `Sell Sheila your ${me.perks.dish || 'cooking'} × ${me.perks.plates}`, note: `+🪙${me.perks.plates * PLATE_PRICE}`, run: () => {
    closeMenu(); const n = me.perks.plates; me.perks.plates = 0;
    addMoney(n * PLATE_PRICE, `🍽️ Sheila took ${n} plate${n === 1 ? '' : 's'}: +🪙${n * PLATE_PRICE}. She's putting it on the specials board as "home-made". By you.`);
    sheila(['Lovely. I\'ll say I made it.', 'The regulars will eat anything. This is better than anything.']); saveProfile();
  } });
  if (mastered('fitness')) {
    const night = clock.hour >= 18 || clock.hour < 2;
    if (me.perks.door === clock.day) out.push({ icon: '💪', label: 'Work the door (done tonight)', run: () => { closeMenu(); toast("💪 You've done your shift on the door. Have a drink, you've earned it.", 3000); } });
    else if (!night) out.push({ icon: '💪', label: 'Work the door (from 6 PM)', run: () => { closeMenu(); toast('💪 Nobody needs throwing out yet. Come back after 6.', 3000); } });
    else out.push({ icon: '💪', label: '✨ Work the door tonight', run: () => enqueue('💪', 'Working the door', () => doObjectAction(item, {
      id: 'bouncer', label: 'Working the door', icon: '💪', anim: 'idle', dur: 30, gain: { energy: -1, social: 1.5 }, done: () => {
        const fee = 140 + Math.floor(Math.random() * 9) * 10; me.perks.door = clock.day;
        addMoney(fee, `💪 ${pickOne(DOOR_STORIES)} Sheila paid you 🪙${fee}.`); feel('pumped'); saveProfile();
      } })) });
  }
  return out;
}
function openObjectMenu(item, x, y) {
  if (item.b) return openLeft(item, x, y);
  const here = placeOf(room);
  if (here && staff && (item.type === here.staff.till || (item.type === 'bar' && here.staff.till === 'bartaps'))) return openShop(here, item, x, y);
  if (item.def.grow) return openPlantMenu(item, x, y);
  if (item.type === 'mixtable') return openMixMenu(x, y);
  if (item.type === 'bigmixer') return openBigMixer(x, y);
  if (item.type === 'mashtub') return openMash(item, x, y);
  if (item.type === 'still') return openStill(item, x, y);
  if (item.type === 'cask') return openCask(item, x, y);
  if (item.type === 'bar' || item.type === 'bartaps') return openBar(item, x, y);
  if (item.type === 'karaoke') return openSongs(item, x, y);
  if (item.type === 'fruit') return void enqueue('🎰', 'Fruit machine', () => doObjectAction(item, { id: 'pubfruit', label: 'Feeding the machine', icon: '🎰', anim: 'use', gain: {}, open: playFruit }));
  if (item.type === 'dartboard') return void enqueue('🎯', 'Darts', () => doObjectAction(item, { id: 'pubdarts', label: 'Playing darts', icon: '🎯', anim: 'idle', gain: { fun: 0.5 }, open: playDarts }));
  openMenu(item.name, [
    ...(item.type === 'mailbox' && visiting() ? [{ icon: '🎁', label: 'Leave something on the doorstep', run: () => openLeave(x, y) }] : []),
    ...(item.type === 'mailbox' && room === homeLot() ? [{ icon: '🚪', label: "Go round to a neighbour's", run: () => openRound(x, y) }] : []),
    ...(item.type === 'mailbox' && lodger ? [{ icon: '💬', label: `Have a word with ${lodger.def.name}`, run: () => { closeMenu(); converse(lodger.def, lodger.av); } },
      ...(room === ownLot() ? [{ icon: '🧳', label: 'Evict them (no more rent)', run: () => { closeMenu(); evict(); } }] : [])] : []),
    ...item.actions.map(a => ({ icon: a.icon, label: a.label, run: () => enqueue(a.icon, a.label, () => world.items.get(item.uid) === item && doObjectAction(item, a)) })),
    ...masteryOptions(item),
    ...smokeOption(item, x, y),
  ], x, y);
}
/** Somewhere to sit, and something in the stash: sit back and smoke a bit of it (like the start screen's painting). */
function smokeOption(item, x, y) {
  const sitting = item.actions.find(a => a.seat && a.anim === 'sit'), bag = Object.keys(me.farm.stash).map(product).filter(p => !p.legal);
  if (!sitting || !bag.length || item.def.junk) return [];
  return [{ icon: '🚬', label: 'Sit back and smoke something', run: () => openMenu('Smoke what?', bag.map(p => ({ icon: p.icon, label: `${p.name} × ${me.farm.stash[p.key]}`, note: fxIcons(p.fx),
    run: () => { closeMenu(); enqueue('🚬', 'Smoke', () => world.items.get(item.uid) === item && doObjectAction(item, { id: 'smoke', label: `Smoking ${p.name}`, icon: '🚬', anim: 'sit', seat: true, dur: 16, gain: { fun: 5, hunger: -1.5 }, smoke: p.key })); } })), x, y) }];
}
/** The smoking itself (once you're sat down): one dose out of the stash, the effects, and a joint in your hand. */
function smokeIt(key) {
  const p = product(key); if (!p || !me.farm.stash[key]) return;
  stashAdd(key, -1); saveProfile();
  me.avatar.hold('joint', 40); me.avatar.setFx(p.fx, 60);
  sendPose(); feel('high');
  setTimeout(() => { if (me.action?.def.id === 'smoke') think(line); }, 4500); // (sat down, a couple of puffs, then the deep thought)
  const line = pickOne(['This sofa gets me.', "I've been here for an hour. Or a minute. Both.", 'What if the cat is the landlord?', 'Somebody should invent a sandwich you can sit on.', 'I am at one with the cushions.']);
}
function openSocialMenu(r, x, y) {
  const rel = relWith(r);
  const items = Object.entries(SOCIAL).filter(([k, s]) => k !== 'share' && (!s.to || s.need.s.includes(rel.s || '')) && (!s.home || (TOGETHER.includes(rel.s) && me.shared?.pid !== r.pid))).map(([k, s]) => {
    const locked = s.need && !meetsNeed(rel, s.need) && !s.fail;
    return { icon: locked ? '🔒' : s.icon, label: s.label + (s.cost ? ` (🪙${s.cost})` : '') + (s.ask ? ' (asks first)' : ''), primary: k === 'chat', run: () => enqueue(s.icon, `${s.label} · ${r.avatar.name}`, () => remotes.get(r.id) === r && doSocial(r, k)) };
  });
  const bag = Object.keys(me.farm.stash).map(product).filter(p => !p.legal);
  if (bag.length) items.push({ icon: SOCIAL.share.icon, label: `${SOCIAL.share.label} (asks first)`, run: () => openMenu('Share what?', bag.map(p => ({ icon: p.icon, label: `${p.name} × ${me.farm.stash[p.key]}`,
    run: () => { offering = p.key; doSocial(r, 'share'); } })), x, y) });
  if (me.friends[r.pid]) items.unshift({ icon: '🏠', label: `Go to ${r.avatar.name}'s house`, run: () => { closeMenu(); visitLot('home-' + r.pid); } });
  else items.unshift({ icon: '🤝', label: 'Add as friend', run: () => { closeMenu(); sendFriendRequest(r.pid, r.avatar.name); } });
  openPersonMenu({ name: r.avatar.name + (me.friends[r.pid] ? ' 🤝' : ''), form: r.avatar.look?.form, rel, sub: traitLine(r.traits) }, items);
}
// ----- pets -----
const PET_ACTS = {
  pet: { id: 'petcat', label: 'Pet it', icon: '🐾', anim: 'use', dur: 5, gain: { fun: 3, social: 1.5 } },
  hissed: { id: 'petcat', label: 'Get hissed at', icon: '🙀', anim: 'idle', dur: 1.5, gain: { fun: -3 } },
  bitten: { id: 'petcat', label: 'Get bitten', icon: '🩸', anim: 'idle', dur: 2, gain: { fun: -4, hygiene: -6 } },
  stare: { id: 'stareback', label: 'Stare back', icon: '😐', anim: 'idle', dur: 8, gain: { fun: 0.6 } },
  fetch: { id: 'fetch', label: 'Play fetch', icon: '🎾', anim: 'use', dur: 6, gain: { fun: 6, energy: -1 } },
  lick: { id: 'petcat', label: 'Get your face licked', icon: '👅', anim: 'idle', dur: 4, gain: { fun: 4, social: 2, hygiene: -3 } },
  feed: { id: 'petfeed', label: 'Feed it from the bin', icon: '🍗', anim: 'use', dur: 4, gain: { fun: 2, hygiene: -2 } },
  shoo: { id: 'stareback', label: 'Shoo it', icon: '🧹', anim: 'use', dur: 3, gain: { fun: 1 } },
  teach: { id: 'parrotteach', label: 'Teach it a rude word', icon: '🦜', anim: 'chat', dur: 6, gain: { fun: 5 } },
  cracker: { id: 'petfeed', label: 'Give it a cracker', icon: '🍘', anim: 'use', dur: 3, gain: { fun: 2, social: 1 } },
  seed: { id: 'petfeed', label: 'Give it a seed', icon: '🌻', anim: 'use', dur: 3, gain: { fun: 2, social: 1 } },
  watch: { id: 'hamsterwatch', label: 'Watch it go nowhere', icon: '🐹', anim: 'idle', dur: 8, gain: { fun: 3 } },
};
const RUDE_WORDS = ['BUM', 'KNICKERS', 'Your nan!', 'Wet fart!', 'Sod off, Karen!', 'Where are my trousers?', 'Pants on fire!', 'Show us your bits!'];
/** A comment while you're doing something with a pet: partway through (before it's over, short ones too), and only if you still are. */
function petLine(def, line, ms) { setTimeout(() => { if (me.action?.def === def) think(line()); }, Math.min(ms, (def.dur || 10) * 400)); }
function openPetMenu(p, x, y) {
  const napping = p.state === 'nap', hungry = p.hunger > 60 ? ' (hungry)' : '';
  const go = (icon, label, kind) => ({ icon, label, run: () => enqueue(icon, label, () => petAction(p, kind)) });
  const opts = {
    cat: [go('🐈', napping ? 'Pet it anyway' : 'Pet the cat', 'pet'), go('😐', 'Stare back', 'stare')],
    dog: [go('🐕', 'Who is a good boy', 'pet'), go('🎾', 'Play fetch', 'fetch'), go('👅', 'Let it lick your face', 'lick')],
    raccoon: [go('🦝', 'Pet it (it has rabies, probably)', 'pet'), go('🍗', 'Feed it from the bin', 'feed'), go('🧹', 'Shoo it', 'shoo')],
    parrot: [go('🦜', 'Teach it a rude word', 'teach'), go('🍘', 'Give it a cracker', 'cracker')],
    hamster: [go('🐹', 'Watch it go nowhere', 'watch'), go('🌻', 'Give it a seed', 'seed')],
  }[p.species];
  const title = p.species === 'cat' ? (napping ? 'The cat (asleep, judging you in its dreams)' : 'The cat') : `${p.name}${napping ? ' (asleep)' : ''}${hungry}`;
  openMenu(title, opts, x, y);
}
/** What you did does to the pet (and the bowl, the litter box). Every game does it to its own copy; the one running the pets matters. */
function petEffect(p, kind, by = me.avatar, { how = null, word = '' } = {}) {
  if (kind === 'fill') { // they come running
    petsState.food = 8; savePetsState();
    world.onLevel(0, () => { for (const q of allPets()) if (q.walker && !q.net) { q.hunger = Math.max(q.hunger, 61); if (q.state !== 'walk') { if (q.state === 'nap') q.hopDown(); q.setState('idle', 0.3 + Math.random()); } } });
    return;
  }
  if (kind === 'scoop') { petsState.litter = 0; savePetsState(); return; }
  if (!p) return;
  if (kind === 'pet') return p.pet(by, how);
  if (kind === 'fetch') world.onLevel(0, () => p.fetch(by));
  else if (kind === 'lick') p.setState('purr', 4);
  else if (kind === 'feed') { p.hunger = 0; p.setState('eat', 4); }
  else if (kind === 'shoo') { p.hopDown?.(); p.setState('idle', 0.2); world.onLevel(0, () => { const [cx, cz] = p.tile; for (const [dx, dz] of [[5, 0], [-5, 0], [0, 5], [0, -5]]) if (world.isFree(cx + dx, cz + dz) && p.walkTo(cx + dx, cz + dz, () => p.setState('stare', 8), true)) break; }); }
  else if (kind === 'teach') { p.hear(word); setTimeout(() => p.setState('talk', 2), 3500); }
  else if (kind === 'cracker') p.setState('talk', 2);
  else if (kind === 'seed' || kind === 'watch') p.setState('purr', 20);
}
/** Tell the game running the pets (if it isn't this one). */
function sharePetAct(p, kind, extra = {}) {
  if (leading()) return;
  const at = me.avatar.root.position;
  net.send('pact', { p: p ? petKey(p) : '', k: kind, at: [Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100], ...extra });
}
const PET_KINDS = new Set(['pet', 'fetch', 'lick', 'feed', 'shoo', 'teach', 'cracker', 'seed', 'watch', 'fill', 'scoop']);
function petAction(p, kind) {
  closeMenu();
  const done = () => {
    const at = p.root.position;
    const word = kind === 'teach' ? pickOne(RUDE_WORDS) : '';
    const how = petEffect(p, kind, me.avatar, { word });
    if (PET_KINDS.has(kind)) sharePetAct(p, kind, { how, w: word });
    if (kind === 'pet') {
      startAction(how === 'bite' ? PET_ACTS.bitten : how === 'hiss' ? PET_ACTS.hissed : { ...PET_ACTS.pet, label: `Pet ${p.species === 'cat' ? 'the cat' : p.name.split(' the ')[0]}`, icon: p.icon }, null, at);
      if (how === 'bite') { feel('itchy'); think(pickOne(["It bit me. I've got rabies now. Probably.", 'It went for the face. Respect.', 'I deserved that.'])); }
      else if (how === 'hiss') think(pickOne(['Rude.', "Fine. I didn't want to anyway.", 'We had something special.', 'Cool. Cool cool cool.', "I've been rejected by better. By {animal}, once."]));
      else if (p.species === 'dog') think(pickOne(['He IS a good boy. The best boy.', 'Unconditional love. Never had it before.', "He'd die for me. He'd also eat a sock.", 'Better than people.']));
    } else if (kind === 'stare') {
      startAction(PET_ACTS.stare, null, at);
      petLine(PET_ACTS.stare, () => pickOne(['It blinked first. I win.', 'We understand each other.', "It's plotting something.", "It knows about {thing}."]), 6000);
    } else if (kind === 'fetch') {
      startAction(PET_ACTS.fetch, null, at);
      petLine(PET_ACTS.fetch, () => pickOne(["He brought back a different ball. Whose ball is this?", 'Again! AGAIN!', 'He came back with a pigeon.', "He didn't bring it back. He's just looking at me."]), 4000);
    } else if (kind === 'lick') {
      startAction(PET_ACTS.lick, null, at);
      petLine(PET_ACTS.lick, () => pickOne(["I know where that tongue's been.", 'Bit of slobber in my ear.', 'Like a wet hug.']), 3000);
    } else if (kind === 'feed') {
      startAction(PET_ACTS.feed, null, at);
      petLine(PET_ACTS.feed, () => pickOne(['It took the whole chicken carcass. And my hand, nearly.', 'We are the same, this raccoon and me.', 'It ate a nappy. Fair enough.']), 3000);
    } else if (kind === 'shoo') {
      startAction(PET_ACTS.shoo, null, at);
      petLine(PET_ACTS.shoo, () => pickOne(["It's back. It's always back.", 'It looked offended. It lives in a bin.', "It'll remember this."]), 3000);
    } else if (kind === 'teach') {
      const w = word;
      startAction(PET_ACTS.teach, null, at); me.avatar.showBubble(`Say "${w}"!`, 3000, true);
      setTimeout(() => { toast(`🦜 ${p.name.split(' the ')[0]}: “${w.toUpperCase()}! SQUAWK!”`, 3000); sound.play('chatter', 0.6); }, 3500);
    } else if (kind === 'cracker') {
      startAction(PET_ACTS.cracker, null, at);
      setTimeout(() => toast(`🦜 ${p.name.split(' the ')[0]}: “${p.squawk()}”`, 3000), 1500);
    } else if (kind === 'seed') startAction(PET_ACTS.seed, null, at);
    else if (kind === 'watch') startAction(PET_ACTS.watch, null, at);
  };
  if (!p.walker) { // caged: go to its furniture
    const it = world.items.get(p.home); if (!it) return;
    const tile = bestUseTile(it);
    if (!tile) { toast(`Can't reach ${p.name.split(' the ')[0]}.`); return; }
    walkTo(tile[0], tile[1], done, null, it.l || 0);
    return;
  }
  const [cx, cz] = p.tile, [mx, mz] = myTile();
  const spot = world.onLevel(0, () => (myLevel() === 0 && Math.hypot(cx - mx, cz - mz) <= 1.5 ? [mx, mz] : world.nearestFree(cx, cz, mx, mz)));
  if (!spot) { toast(`Can't reach ${p.species === 'cat' ? 'the cat. It knows' : p.name.split(' the ')[0]}.`); return; }
  walkTo(spot[0], spot[1], done, null, 0);
}
// ----- the neighbours -----
const NPC_ACTS = {
  chat: { id: 'npcchat', label: 'Small talk', icon: '💬', anim: 'chat', dur: 8, gain: { social: 4, fun: 1 }, skill: { charisma: 0.04 } },
  gossip: { id: 'npcgossip', label: 'Gossip about the other neighbours', icon: '🤫', anim: 'chat', dur: 8, gain: { social: 3, fun: 3 } },
  borrow: { id: 'npcborrow', label: 'Ask to borrow some cash', icon: '🪙', anim: 'chat', dur: 4, gain: { social: 1 } },
  flirt: { id: 'npcflirt', label: 'Flirt over the fence', icon: '😏', anim: 'chat', dur: 5, gain: { social: 4, fun: 1 }, skill: { charisma: 0.06 } },
  invite: { id: 'npcinvite', label: 'Invite them in', icon: '🚪', anim: 'wave', dur: 2.5, gain: { social: 2 } },
  deal: { id: 'npcdeal', label: 'A quiet word', icon: '🤝', anim: 'chat', dur: 3, gain: { social: 2 }, skill: { charisma: 0.05 } },
  moon: { id: 'npcmoon', label: 'Moon them', icon: '🍑', anim: 'twerk', dur: 4, gain: { fun: 5, social: -1 } },
};
const NPC_REPLIES = {
  gossip: ["The postie and Jen. I'm saying nothing. Her letters arrive VERY quickly.", "Pickles isn't ninety-one. He's fifty-eight. He just likes the seats on the bus.", 'Karen measures things at night. With her FEET.', "Officer Dunk's been undercover as a policeman for six years.", "There's no such person as Brad. Look it up.", 'Sheila keeps the badger in a cardigan. Two people have seen it. One of them came back.', 'Karen reported me for my BINS.', "Gary's lawn is fake. Plastic. I checked.", 'Dave sleeps in the bus shelter on Tuesdays.', 'Jen runs from her problems. Literally.', "{person} keeps {thing} in {room}. I've SEEN it.", "{person} and {person2}. In {place}. With {food}.", "{person}'s not really {job}. The {bit} gives it away.", "{person} was sick on {animal}. It's going to court.", "{person} has been married {num} times. Once to {job}."],
  moon: ['Put the moon back where you found it.', "That's going on the neighbourhood newsletter.", 'Wait, do that again, I need my glasses.', 'MY EYES.', "I'm calling the police. And my mother.", 'Is that... a tattoo?', 'Honestly? Seen worse.', "It looks like {person}.", "I've got {food} at home that looks like that."],
  borrowNo: ['I gave at the last house.', 'My money is in a trust. I trust nobody.', 'Get a job.', 'Ha. No.', 'I would, but I hate you.', 'Sure! Psych.', "I spent it all on {thing}.", "Ask {person}. They're soft in the head."],
  borrowYes: ["Take it before I sober up.", "It's a bit damp. Don't ask.", "Fine. Pay me back. You won't, but fine.", "Here. Don't spend it on crack.", "Take it. It was going on {thing} anyway.", "If {person} asks, you mugged me."],
};
for (const d of Object.values(NPC_ACTS)) ACTION_ICONS[d.id] = d.icon;
/** They say something, you pick an answer, they have feelings about it. after() runs when it's over. */
function converse(def, av, after) {
  const c = nextConvo(def.id, def.name), name = def.name.replace(/ \(.*/, '');
  av.showBubble(c.say, 7000, true);
  if (creatorOpen || build.active || me.work || !$('menu').hidden) { after?.(); return; }
  const mixed = c.re.map(a => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map(a => a[1]); // (three of them, in any order, plus what only you would say)
  const answers = [...mixed.filter(a => me.traits.includes(a[3]?.trait)), ...mixed.filter(a => !a[3]?.trait).slice(0, 3)];
  openMenu(name, answers.map(([say, back, f, x = {}]) => ({ icon: x.trait ? TRAITS[x.trait].icon : '💬', label: say, run: () => {
    closeMenu(); think(say);
    setTimeout(() => {
      av.readUntil = 0; av.bubbleQueue.length = 0; // (they've finished the first bit)
      av.showBubble(back, 5000, true);
      const before = relLabel(relOf(me.rels, npcPid(def.id))), now = relLabel(bumpNpc(def, { f, r: x.r || 0 }));
      if (x.mood) feel(x.mood);
      sound.play(f < 0 ? 'grumble' : 'ding');
      const how = now !== before ? `You & ${name}: ${now}` : f >= 8 ? `💛 ${name} loved that` : f > 0 ? `🙂 ${name} liked that` : f < 0 ? `😒 ${name} did not like that` : `😐 ${name} shrugged`;
      // what they said back stays up until you've read it (the bubble alone was gone too fast)
      if ($('menu').hidden) openMenu(name, [{ icon: '👍', label: 'OK', run: closeMenu }], innerWidth / 2, innerHeight, `You: “${say}”\n${name}: “${back}”\n\n${how}`);
      else toast(how, 2500);
      saveProfile(); after?.();
    }, 1200 + say.length * 30);
  } })), innerWidth / 2, innerHeight, c.say); // (at the bottom, so you can see them both)
}
const borrowed = new Set(); // one try per neighbour per game day
function openNeighborMenu(id, x, y) {
  const w = neighbors.get(id); if (!w) return;
  const key = id + ':' + clock.day;
  const rel = relOf(me.rels, npcPid(id));
  openPersonMenu({ name: w.def.name, form: w.av.look?.form, rel, sub: traitLine(w.def.traits, knownTraits(w.def)) }, [
    ...(id !== 'postie' && room === homeLot() && !party.on && (rel.f >= 12 || rel.r >= 12) ? [{ icon: '🚪', label: 'Invite them in', run: () => neighborAction(id, 'invite') }] : []),
    ...(id !== 'postie' ? [{ icon: '😏', label: 'Flirt', run: () => neighborAction(id, 'flirt') }] : []),
    ...(id !== 'postie' ? dealItem(id, k => neighborAction(id, 'deal', k), x, y) : []),
    { icon: '💬', label: 'Small talk', primary: true, run: () => neighborAction(id, 'chat') },
    { icon: '🤫', label: 'Gossip about the other neighbours', run: () => neighborAction(id, 'gossip') },
    ...(borrowed.has(key) ? [] : [{ icon: '🪙', label: 'Ask to borrow some cash', run: () => neighborAction(id, 'borrow') }]),
    { icon: '🍑', label: 'Moon them', run: () => neighborAction(id, 'moon') },
  ]);
}
function neighborAction(id, kind, key = '') {
  closeMenu();
  const w = neighbors.hold(id); if (!w) return;
  const p = w.av.root.position;
  const [nx] = worldToTile(p), tz = H - 1;
  const spot = world.onLevel(0, () => world.nearestFree(Math.min(W - 1, Math.max(0, nx)), tz, ...myTile()));
  if (!spot) { neighbors.release(id); toast("Can't get to them from here."); return; }
  walkTo(spot[0], spot[1], () => {
    const w2 = neighbors.get(id); if (!w2) return;
    w2.av.faceTowards(me.avatar.root.position);
    w2.av.anim = kind === 'moon' ? 'idle' : 'chat';
    startAction(NPC_ACTS[kind], null, w2.av.root.position);
    setTimeout(() => {
      if (kind === 'borrow') {
        borrowed.add(id + ':' + clock.day);
        if (Math.random() < 0.35 + 0.3 * likes(w2.def.traits, 'borrow')) { const n = 20 + Math.floor(Math.random() * 4) * 10; w2.av.showBubble(pickOne(NPC_REPLIES.borrowYes, w2.def.name), 4000, true); addMoney(n, `🪙 ${w2.def.name} lent you 🪙${n}. Awkward.`); }
        else w2.av.showBubble(pickOne(NPC_REPLIES.borrowNo, w2.def.name), 4000, true);
      } else if (kind === 'invite') {
        if (leading()) inviteIn(id); else net.send('npcvisit', { w: id });
        return;
      } else if (kind === 'chat') {
        neighbors.hold(id); w2.av.anim = 'chat';
        converse(w2.def, w2.av, () => neighbors.release(id, 6000));
        return;
      } else if (kind === 'deal') {
        dealTo(w2.av, w2.def, key); neighbors.release(id, 9000);
        return;
      } else if (kind === 'flirt') {
        const won = Math.random() < 0.4 + 0.2 * likes(w2.def.traits, 'flirt') + 0.05 * skillLevel(me.skills, 'charisma') + Math.max(0, relOf(me.rels, npcPid(id)).r) / 300;
        bumpNpc(w2.def, GUEST_REL.flirt[won ? 0 : 1]);
        w2.av.showBubble(pickOne(PARTY_TALK[won ? 'flirtYes' : 'flirtNo'], w2.def.name), 4000, true);
      } else w2.av.showBubble(pickOne(NPC_REPLIES[kind], w2.def.name), 4000, true);
      const t = likes(w2.def.traits, kind), d = { gossip: { f: t < 0 ? -3 : 5 + 4 * t }, moon: { f: t > 0 ? 8 : -8 }, borrow: { f: -2 } }[kind];
      if (d) bumpNpc(w2.def, d);
      neighbors.release(id, 3000);
    }, kind === 'borrow' ? 1500 : 2500);
  }, null, 0);
}
/** A passer-by comes in for a while. */
function inviteIn(id) {
  const w = neighbors.get(id); if (!w || party.has(id)) return;
  const { def } = w, from = w.av.root.position.clone();
  w.onDone = null; neighbors.remove(w);
  party.visit(def, from);
  party.get(id).av.showBubble(pickOne(['Ooh, yes. I love looking in other people\'s bathrooms.', 'Go on then. Five minutes. Or three hours.', 'Will there be snacks?', "Is {thing} still in {room}? I've thought about it a lot.", "I'll bring {food}. It's open."]), 4000, true);
}
// Short names for the tiles (the full one is still what's queued and shown)
const SHORT = { solo_dance: 'Dance', solo_fart: 'Fart', solo_burp: 'Burp', solo_scream: 'Scream', solo_flex: 'Flex', solo_cry: 'Cry', solo_talk: 'Talk to self', solo_wave: 'Wave',
  'Sniff your own armpit': 'Sniff pits', 'Tut at the state of this place': 'Tut', 'Sleep standing up': 'Stand-up nap', 'Kiss your biceps': 'Kiss biceps',
  'Eat something off your shirt': 'Shirt snack', 'Shout WOOOO at nobody': 'WOOOO', 'Hiss at the outside': 'Hiss', 'Recite a terrible love poem': 'Bad poem',
  'Laugh like a villain': 'Evil laugh', 'Phone somebody about somebody': 'Gossip call', 'Correct nobody in particular': 'Correct people',
  'Stare into the distance, meaningfully': 'Stare', 'Air things out': 'Air out', 'Panic quietly': 'Panic', 'Hit something, then listen to it': 'Hit & listen',
  'Flip a coin against yourself': 'Coin flip' };
function openSelfMenu(x, y) {
  const acts = SELF_ACTIONS.filter(a => !a.trait || me.traits.includes(a.trait)).sort((a, b) => !!b.trait - !!a.trait)
    .map(a => ({ icon: a.icon, label: SHORT[a.id] || SHORT[a.label] || a.label, run: () => enqueue(a.icon, a.label, () => doSelf(a)) }));
  const top = [];
  if (me.action) top.push({ icon: '✋', label: 'Stop', note: me.action.def.label, run: () => { closeMenu(); stopAction(); } });
  if (Object.keys(me.farm.stash).length || me.farm.order || me.farm.dave || heat() > 1) top.push({ icon: '🎒', label: 'Your stash', run: () => openStash(x, y) });
  openTiles({ title: me.name || 'You', top, sections: [{ items: acts, fold: 99 }] });
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeMenu(); if (build.active) { build.cancelPlacing(); build.deselect(); } }
  if (build.active && (e.key === 'r' || e.key === 'R') && document.activeElement.tagName !== 'INPUT') {
    if (build.placing) build.rotatePlacing(); else if (build.selected) build.rotateSelected();
  }
  if (build.active && (e.key === 'Delete' || e.key === 'Backspace') && build.selected) build.deleteSelected();
});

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
  row.addEventListener('click', () => { const v = Math.round(me.needs[n.key]); tipAt(row, `${n.icon} ${n.label}`, `${v}%${v < 30 ? '. ' + n.low : v > 60 ? '. All good.' : ''}`); }); // (tap one: how it's doing, and what to do if it's low)
  needBars[n.key] = fill;
}
{ const row = document.createElement('div'); row.id = 'moods'; row.hidden = true; needsEl.before(row); } // (a row of little badges sitting on top of the needs bar)
/** A little bubble pointing at what you tapped (a need, a mood): title + a line. Goes on the next tap anywhere, or after a few seconds. */
let tipTimer = 0, tipFor = null;
function tipAt(el, title, text) {
  const tip = $('tip');
  if (tipFor === el && !tip.hidden) { tip.hidden = true; tipFor = null; return; } // (tap it again: gone)
  tip.replaceChildren(); const b = document.createElement('b'); b.textContent = title; tip.append(b); if (text) { const s = document.createElement('span'); s.textContent = text; tip.append(s); }
  tip.hidden = false; tipFor = el; sound.play('pop', 0.3);
  const r = el.getBoundingClientRect(), w = tip.offsetWidth, x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
  tip.style.left = x + 'px'; tip.style.top = (r.top - tip.offsetHeight - 10) + 'px'; tip.style.setProperty('--ax', (r.left + r.width / 2 - x) + 'px');
  clearTimeout(tipTimer); tipTimer = setTimeout(() => { tip.hidden = true; tipFor = null; }, 5000);
}
addEventListener('pointerdown', (e) => { if (!$('tip').hidden && !tipFor?.contains(e.target)) { $('tip').hidden = true; tipFor = null; } }, { capture: true });
let lastNeedWarn = 0;
function renderNeeds() {
  for (const n of NEEDS) {
    const v = me.needs[n.key];
    const f = needBars[n.key];
    f.style.width = v + '%';
    f.style.background = v > 60 ? '#5cc46a' : v > 30 ? '#f3b33d' : '#e5533d';
    // getting desperate: they say so (the bar pulses, and tapping it says what to do). One at a time, and not mid-build
    if (v < 15 && !me.warned[n.key] && !build.active && !creatorOpen && !cutscene && performance.now() - lastNeedWarn > 60000) { me.warned[n.key] = true; lastNeedWarn = performance.now(); think(pickOne(NEED_THOUGHTS[n.key])); }
    if (v > 30) me.warned[n.key] = false;
  }
  const avg = moodScore();
  const face = avg > 75 ? '😄' : avg > 55 ? '🙂' : avg > 35 ? '😐' : avg > 18 ? '😟' : '😫';
  setMyForm(me.look?.form === 1 ? 'f' : 'm'); // (faces about you show your character: her or him)
  if ($('moodFace').dataset.f !== face) { $('moodFace').dataset.f = face; $('moodFace').textContent = face; }
  const name = me.name || 'You'; if ($('myName').textContent !== name) $('myName').textContent = name;
  // the lowest need, when it's getting low, as a chip above the needs
  const low = NEEDS.reduce((a, n) => (me.needs[n.key] < me.needs[a.key] ? n : a));
  // (shown on the needs bar itself, that need pulsing; the chip above only when the bar's folded away)
  const v = me.needs[low.key], al = $('needAlert'), folded = document.body.classList.contains('needs-collapsed'), txt = v < 30 && folded ? `${low.icon} ${low.label} low` : '';
  for (const n of NEEDS) needBars[n.key].closest('.need').classList.toggle('low', n === low && v < 30);
  if (al.dataset.t !== txt) { al.dataset.t = txt; al.textContent = txt; al.hidden = !txt; al.classList.toggle('bad', v < 15); }
}
$('needAlert').addEventListener('click', () => { const low = NEEDS.reduce((a, n) => (me.needs[n.key] < me.needs[a.key] ? n : a)); toast(low.icon + ' ' + low.low, 3500); });
$('mood').addEventListener('click', () => { const news = $('mood').classList.contains('news'); $('mood').classList.remove('news'); openMe(news ? 'me' : null); }); // (a skill went up: straight to your skills)
/** A skill went up: no message, just a little tag rising off your face (top left), and a dot on it till you look. */
function skillUp(sk, level) {
  const m = $('mood'), tag = document.createElement('span');
  tag.className = 'skillpop'; tag.textContent = `📈 ${sk.icon} ${sk.label} ${level}`;
  m.append(tag); m.classList.add('news'); sound.play('pop', 0.5);
  setTimeout(() => tag.remove(), 3200);
  if (level >= MAX_SKILL) masterUp([sk.key]);
}
// In build mode the tabs stay: Live (or Map, or Chat) is done building, like ✓ Done
$('liveBtn').addEventListener('click', () => { closeMenu(); if (build.active) { build.exit(); return; } document.body.classList.toggle('needs-collapsed'); });
$('chatBtn').addEventListener('click', () => {
  if (build.active) { build.exit(); if (!$('chatBar').hidden) return; }
  const bar = $('chatBar'), open = bar.hidden;
  bar.hidden = !open; $('chatBtn').classList.toggle('on', open);
  if (open) { unread = 0; $('unread').hidden = true; $('chatInput').focus(); } else $('chatInput').blur();
});
let unread = 0;

// Action chip
function showActionChip(def) {
  if (def.outfit) return;
  $('actionLabel').textContent = `${def.icon} ${def.label}`;
  $('actionBar').hidden = !(def.dur || def.untilFull);
  setActionProgress(0);
  $('actionChip').hidden = false;
}
/** How far along the action is (0..1), on the chip's progress bar. */
function setActionProgress(f) { $('actionBar').firstElementChild.style.width = Math.round(Math.min(1, Math.max(0, f)) * 100) + '%'; }
function hideActionChip() { $('actionChip').hidden = true; }
$('actionCancel').addEventListener('click', () => stopAction());

// Toasts: one at a time, with a breather between them, so they're not on screen back to back. A reply to something
// you just tapped is next in line (it never cuts off the one showing), and shows even with a menu open; the rest wait
// while a menu, a minigame or a card is open. Each makes its own sound as it shows (`snd`: 'jingle' for good news).
const TOAST_GAP = 1400, toastQ = [];
let toastOn = null, toastTimer = 0, toastGapUntil = 0;
const screenBusy = () => !$('menu').hidden || !$('farmOverlay').hidden || !$('noticePanel').hidden || !$('mePanel').hidden || !$('setPanel').hidden || creatorOpen;
const TRAITS_HINT = 'One more thing: what are you like? Pick up to three, or move in with no personality at all.';
/** A toast that doesn't matter much: shows if the coast is clear, otherwise it's skipped (see toast). */
const minorToast = (msg, ms) => toast(msg, ms, 'pop', true);
/** Take a toast back (showing or waiting), if it no longer makes sense. */
function dropToast(msg) {
  for (let i = toastQ.length - 1; i >= 0; i--) if (toastQ[i].msg === msg) toastQ.splice(i, 1);
  if (toastOn?.msg === msg) { clearTimeout(toastTimer); endToast(); }
}
function toast(msg, ms = 2200, snd = 'pop', minor = false) {
  const tap = /^(click|pointerup|pointerdown|keydown|submit|change|touchend)$/.test(window.event?.type || '');
  if (toastOn?.msg === msg || toastQ.some(t => t.msg === msg)) return;
  // a minor one ("Done.", a joke about what you found): now or never. Not worth waiting in line for, so it's dropped if
  // anything else is up or waiting, and anything that matters cuts it short
  if (minor && (toastOn || toastQ.length || screenBusy() || performance.now() < toastGapUntil)) return;
  if (!minor && toastOn?.minor) toastOn.ms = Math.min(toastOn.ms, Math.max(1500, performance.now() - toastOn.at)); // (it gets cut short, but not before you've seen it)
  ms = Math.min(minor ? 6000 : 8000, Math.max(ms, (minor ? 2000 : 2500) + String(msg).split(/\s+/).length * 250)); // (time to read each word, not much more)
  const t = { msg, ms, snd, tap, minor, born: performance.now() };
  if (tap) toastQ.unshift(t); else toastQ.push(t);
  while (toastQ.length > 6) toastQ.splice(toastQ.findIndex(x => !x.tap), 1); // (old news drops off)
  pumpToast();
}
function pumpToast() {
  clearTimeout(toastTimer);
  if (toastOn) { toastTimer = setTimeout(endToast, Math.max(0, toastOn.at + toastOn.ms - performance.now())); return; }
  if (!toastQ.length) return;
  const now = performance.now();
  if (document.hidden || document.body.classList.contains('intro')) { toastTimer = setTimeout(pumpToast, 500); return; } // (nobody's looking, or the intro's on: they wait)
  for (let k = toastQ.length - 1; k >= 0; k--) if (!toastQ[k].tap && now - toastQ[k].born > 20000 && !/^(🏆|🎯|🧾|🔌|⚠️)/u.test(toastQ[k].msg)) toastQ.splice(k, 1); // (old news: gone. Trophies, goals, bills and warnings wait)
  if (!toastQ.length) return;
  const i = toastQ.findIndex(t => t.tap || !screenBusy());
  if (now < toastGapUntil || i < 0) { toastTimer = setTimeout(pumpToast, i < 0 ? 400 : toastGapUntil - now + 10); return; }
  const t = toastOn = toastQ.splice(i, 1)[0]; t.at = now;
  if (t.snd !== 'pop' || performance.now() - lastSfx > 500) sound.play(t.snd, t.snd === 'pop' ? 0.6 : 1); // (one sound a moment: no pop on top of a coin, a knock, a ding)
  const el = $('toast'); el.textContent = t.msg; el.classList.add('show');
  toastTimer = setTimeout(endToast, t.ms);
}
function endToast() {
  $('toast').classList.remove('show'); const was = toastOn; toastOn = null;
  toastGapUntil = performance.now() + (was?.minor && toastQ.length ? 300 : TOAST_GAP); // (a minor one cut short: straight on to what matters)
  pumpToast();
}

// Chat
function addChatLine(name, text, mine = false) {
  const log = $('chatLog');
  const line = document.createElement('div'); line.className = 'line' + (mine ? ' mine' : '');
  const b = document.createElement('b'); b.textContent = name + ': ';
  line.append(b, document.createTextNode(text));
  log.appendChild(line);
  while (log.children.length > 5) log.firstChild.remove();
  if (!mine && $('chatBar').hidden) { unread++; $('unread').textContent = unread > 9 ? '9+' : unread; $('unread').hidden = false; }
  setTimeout(() => line.classList.add('fade'), 9000);
}
$('chatBar').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('chatInput');
  const text = slur(input.value.trim().slice(0, 120));
  if (!text) return;
  input.value = '';
  me.avatar.showBubble(text, 6000, true);
  addChatLine(me.name, text, true);
  for (const p of pets.values()) if (p.species === 'parrot' && p.root.position.distanceTo(me.avatar.root.position) < 10) p.hear(text); // it's always listening
  me.needs.social = clampNeed(me.needs.social + (remotes.size ? 4 : 1));
  net.send('chat', { text });
  input.blur();
});

// Status / invite
function setStatus(s) {
  const el = $('status');
  const count = remotes.size + 1;
  // a green pill on the Live tab: how many people are here (only when it's more than just you)
  el.textContent = `${count} here`; el.hidden = !(s === 'online' && count > 1); el.dataset.state = s;
  $('liveBtn').title = { solo: 'Playing solo', connecting: 'Connecting…', online: `${count} here`, offline: 'Offline' }[s] + ' · show/hide needs';
}
let netState = 'solo', roomSince = Date.now();
$('shareBtn').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?lot=${encodeURIComponent(room)}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Mind the Neighbours', text: 'Come hang out at my place!', url });
    else { await navigator.clipboard.writeText(url); toast('Invite link copied!'); }
  } catch { /* cancelled */ }
});

// Me panel: job, skills, invite, devices
function openMe(tab) {
  closeMenu(); $('setPanel').hidden = true;
  $('meName').textContent = `${me.name || 'Me'} · Day ${clock.day}`;
  const job = $('meJob'); job.replaceChildren();
  const lab = document.createElement('div'); lab.className = 'me-label'; lab.textContent = 'Career';
  const t = document.createElement('div'); t.className = 'me-job';
  const info = document.createElement('div'); info.className = 'hint';
  if (me.job) {
    const c = CAREERS[me.job.career];
    t.textContent = `${c.icon} ${c.name}`;
    for (let i = 4; i >= 0; i--) { // the ladder, top job first
      const row = document.createElement('div'), now = i === me.job.level; row.className = 'rung' + (now ? ' now' : i < me.job.level ? ' done' : '');
      const add = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; row.append(s); };
      add('n', i < me.job.level ? '✓' : i + 1); add('t', c.titles[i]); add('p', `🪙${PAY[i]}`); add('g', i <= me.job.level ? `🎮 ${TIERS[me.job.career][i].name}` : '🔒');
      if (now && i < 4) { const b = document.createElement('div'), f = document.createElement('div'); b.className = 'bar'; f.className = 'fill'; f.style.width = me.job.perf + '%'; f.style.background = 'var(--accent)'; b.append(f); row.append(b); }
      job.append(row);
    }
    info.textContent = `${promoText(me.job)} ${me.job.lastShiftDay === clock.day ? 'Done for today ✅' : 'You can work today: take the 🚌 at the mailbox (6 AM–8 PM).'}`;
  } else {
    t.textContent = '🛋️ Unemployed';
    info.textContent = 'Find a job on the computer 💻. Meanwhile: freelance on the computer or sell paintings 🎨.';
  }
  job.prepend(lab, t); job.append(info);
  const tr = $('meTraits'); tr.replaceChildren();
  for (const id of me.traits) {
    const d = document.createElement('div'), b = document.createElement('b'); d.className = 'trait';
    b.textContent = `${TRAITS[id].icon} ${TRAITS[id].name}`; d.append(b, ' ' + TRAITS[id].text); tr.append(d);
  }
  const ch = document.createElement('button'); ch.type = 'button'; ch.className = 'secondary wide';
  ch.textContent = me.traits.length ? '🛋️ Change who you are' : '🧠 Get a personality (free)';
  ch.addEventListener('click', () => { $('mePanel').hidden = true; stopAction(); openCreator('edit', 'traits'); });
  tr.append(ch);
  const sk = $('meSkills'); sk.replaceChildren();
  for (const s of SKILLS) {
    const v = me.skills[s.key] || 0;
    const row = document.createElement('div'); row.className = 'skill';
    const ic = document.createElement('span'); ic.textContent = s.icon;
    const nm = document.createElement('span'); nm.textContent = s.label;
    const bar = document.createElement('div'); bar.className = 'bar';
    const fill = document.createElement('div'); fill.className = 'fill'; fill.style.width = (v * 10) + '%'; fill.style.background = 'var(--accent)';
    bar.appendChild(fill);
    const lv = document.createElement('span'); lv.className = 'lvl'; lv.textContent = Math.floor(v);
    row.append(ic, nm, bar, lv); sk.appendChild(row);
  }
  renderHouse();
  renderLife();
  renderGoals();
  renderTrophies();
  renderRels();
  meTab(tab || meTabNow);
  $('mePanel').hidden = false;
}
// The Me panel's tabs (remembers the last one you looked at)
let meTabNow = 'today';
function meTab(t) {
  meTabNow = t;
  for (const b of $('meTabs').children) b.classList.toggle('on', b.dataset.tab === t);
  for (const p of $('mePanel').querySelectorAll('.me-page')) p.hidden = p.dataset.page !== t;
  $('mePanel').querySelector('.sheet').scrollTop = 0;
}
$('meTabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) meTab(b.dataset.tab); });
/** The ••• menu: sound, graphics, free will, your character key and devices, invites. */
function openSettings() {
  closeMenu(); $('mePanel').hidden = true; $('setPanel').hidden = true;
  $('autoToggle').checked = me.autonomy;
  renderSoundBtn(); renderGfxBtn(); renderFpsBtn(); renderStatsBtn(); renderDevicePanel();
  $('setPanel').hidden = false;
}
$('setClose').addEventListener('click', () => { $('setPanel').hidden = true; });
$('setPanel').addEventListener('click', (e) => { if (e.target.id === 'setPanel') $('setPanel').hidden = true; });
function renderHouse() {
  const el = $('meHouse'); el.replaceChildren();
  const lab = document.createElement('div'); lab.className = 'me-label'; el.appendChild(lab);
  const hint = (t) => { const h = document.createElement('div'); h.className = 'hint'; h.textContent = t; el.appendChild(h); };
  const mine = room === homeLot();
  lab.textContent = mine ? 'Your house' : 'Visiting';
  if (!world.meta) { hint(mine ? 'A normal house.' : "A shared hangout — it can't be sold."); }
  else {
    const { t, value, theme, bought } = houseReport();
    const left = [t.junk && `${t.junk} junk`, t.broken && `${t.broken} broken`, t.rot && `${t.rot} rotten floor`, t.damp && `${t.damp} damp`, t.holes && `${t.holes} ${t.holes > 1 ? 'holes' : 'hole'}`].filter(Boolean).join(' · ');
    hint(`${theme?.icon || '🏠'} ${theme ? theme.name[0].toUpperCase() + theme.name.slice(1) : 'House'} · worth 🪙${value.toLocaleString()} (was 🪙${bought.toLocaleString()})`);
    hint(left ? `To do: ${left}. Tap junk to clean it, and broken stuff, rotten floorboards, damp and holes to fix them (🔧).` : (mine ? 'All fixed up! Sell it at the 📫 mailbox for a new wreck to flip.' : 'All fixed up!'));
  }
  if (me.shared) {
    hint(`🏡 You live with ${me.shared.n}, ${me.shared.lot === ownLot() ? 'at yours' : 'at theirs'}. You each pay half the bills.`);
    if (me.rented) hint(`🔑 Your own place is let to ${TENANTS[me.rented.id].name}: 🪙${me.rented.rent} rent a day.`);
    const mo = document.createElement('button'); mo.type = 'button'; mo.className = 'secondary wide'; mo.textContent = '🧳 Move out';
    mo.addEventListener('click', () => openMenu(`Move out from ${me.shared.n}?`, [
      { icon: '🧳', label: me.shared.lot === ownLot() ? 'Yes. They have to go' : "Yes. I'm going home", run: () => { closeMenu(); moveOut('me'); } },
      { icon: '🙈', label: 'No, I panicked', run: closeMenu },
    ], innerWidth / 2, innerHeight * 0.5));
    el.appendChild(mo);
  }
  if (!mine) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary wide'; b.textContent = '🏠 Go to my own house';
    b.addEventListener('click', () => visitLot(homeLot()));
    el.appendChild(b);
  }
}
function renderLife() {
  const el = $('meLife'); el.replaceChildren();
  const s = me.life, l = lifeOf(s.id), mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pickBtn = (label, cls = 'secondary wide') => { const b = mk('button', cls, label); b.type = 'button'; b.addEventListener('click', pickLife); return b; };
  if (!l) {
    el.append(mk('div', 'hint', s.done.length ? `${s.done.length} life goal${s.done.length > 1 ? 's' : ''} done. Greedy? Pick another.` : 'No big dream yet. Pick one: each step pays, and seeing it through gets you a title.'), pickBtn('🌟 Pick a life goal'));
    return;
  }
  el.append(mk('div', 'life-name', `${l.icon} ${l.name}`), mk('div', 'hint', l.text));
  l.stages.forEach((st, i) => {
    const done = i < s.stage, now = i === s.stage, v = done ? st.n : now ? s.p : 0;
    const row = mk('div', 'goal' + (done ? ' done' : now ? '' : ' later'));
    row.append(mk('span', 'txt', (done ? '✅ ' : now ? '👉 ' : '') + st.text), mk('span', 'pay', st.n > 1 && now ? `${Math.floor(v)}/${st.n} · 🪙${STAGE_PAY[i]}` : `🪙${STAGE_PAY[i]}`));
    const bar = mk('div', 'bar'), f = mk('div', 'fill'); f.style.width = (v / st.n * 100) + '%'; f.style.background = done ? '#5cc46a' : 'var(--accent)';
    bar.append(f); row.append(bar); el.append(row);
  });
  el.append(pickBtn(s.stage >= l.stages.length ? '🌟 Pick another life goal' : '🔄 Change dream'));
}
function pickLife() {
  const s = me.life, mid = s.id && s.stage < (lifeOf(s.id)?.stages.length || 0) && (s.stage || s.p);
  openMenu(mid ? 'New dream? (you lose your progress on this one)' : 'Pick a life goal 🌟', LIFE.filter(l => l.id !== s.id || s.stage >= l.stages.length).map(l => ({
    icon: l.icon, label: l.name + (s.done.includes(l.id) ? ' ✅' : ''), sub: l.text,
    run: () => { closeMenu(); me.life = { ...s, id: l.id, stage: 0, p: 0 }; saveProfile(); renderLife(); toast(`${l.icon} New life goal: ${l.name}. First: ${l.stages[0].text.toLowerCase()}.`, 4500); },
  })), innerWidth / 2, innerHeight * 0.4);
}
function renderGoals() {
  const el = $('meGoals'); el.replaceChildren();
  for (const g of todaysGoals()) {
    const done = me.goals.done.includes(g.id);
    const v = done ? g.n : (me.goals.prog[g.id] || 0);
    const row = document.createElement('div'); row.className = 'goal' + (done ? ' done' : '');
    const txt = document.createElement('span'); txt.className = 'txt'; txt.textContent = (done ? '✅ ' : '') + g.text;
    const pay = document.createElement('span'); pay.className = 'pay'; pay.textContent = g.n > 1 ? `${Math.floor(v)}/${g.n} · 🪙${g.pay}` : `🪙${g.pay}`;
    const bar = document.createElement('div'); bar.className = 'bar';
    const f = document.createElement('div'); f.className = 'fill'; f.style.width = (v / g.n * 100) + '%'; f.style.background = done ? '#5cc46a' : 'var(--accent)';
    bar.appendChild(f); row.append(txt, pay, bar); el.appendChild(row);
  }
}
function renderTrophies() {
  const el = $('meTrophies'); el.replaceChildren();
  const s = me.trophies, got = TROPHIES.filter(t => s.done.includes(t.id));
  const rest = TROPHIES.filter(t => !s.done.includes(t.id)).sort((a, b) => (s.p[b.id] || 0) / b.n - (s.p[a.id] || 0) / a.n);
  $('trophyLabel').textContent = `Trophies 🏆 ${got.length}/${TROPHIES.length}`;
  const row = (t, done) => {
    const r = document.createElement('div'); r.className = 'goal' + (done ? ' done' : '');
    const txt = document.createElement('span'); txt.className = 'txt'; txt.textContent = done ? `${t.icon} ${t.title}` : `${t.icon} ${t.text}`;
    r.append(txt);
    if (done) {
      const b = document.createElement('button'), on = s.title === t.id;
      b.type = 'button'; b.textContent = on ? 'Wearing' : 'Wear'; b.className = on ? 'on' : '';
      b.addEventListener('click', () => { s.title = on ? '' : t.id; me.avatar.setTitle(trophyTitle(s.title)); net.retrack(); saveProfile(); renderTrophies(); });
      r.append(b);
      return r;
    }
    const v = Math.floor(s.p[t.id] || 0), pay = document.createElement('span'); pay.className = 'pay'; pay.textContent = `${v.toLocaleString()}/${t.n.toLocaleString()} · 🪙${t.pay}`;
    const bar = document.createElement('div'); bar.className = 'bar';
    const f = document.createElement('div'); f.className = 'fill'; f.style.width = (v / t.n * 100) + '%'; f.style.background = 'var(--accent)';
    bar.append(f); r.append(pay, bar);
    return r;
  };
  el.append(...got.map(t => row(t, true)), ...rest.slice(0, 3).map(t => row(t)));
  if (rest.length > 3) {
    const d = document.createElement('details'), sum = document.createElement('summary');
    sum.textContent = `${rest.length - 3} more`; d.append(sum, ...rest.slice(3).map(t => row(t))); el.append(d);
  }
}
function renderRels() {
  const el = $('meRels'); el.replaceChildren();
  const score = (x) => x.f + x.r * 2 + (TOGETHER.includes(x.s) ? 1000 : 0);
  const list = Object.entries(me.rels).sort((a, b) => score(b[1]) - score(a[1]));
  if (!list.length) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = "No one yet. Go chat someone up, or insult their mom — your call."; el.appendChild(h); return; }
  let more = null; // (the closest five, the rest folded away)
  list.slice(0, 30).forEach(([pid, rel], i) => {
    if (i === 5) { more = document.createElement('details'); const sm = document.createElement('summary'); sm.textContent = `Everyone else (${Math.min(30, list.length) - 5})`; more.append(sm); el.appendChild(more); }
    const row = document.createElement('div'); row.className = 'rel';
    const who = document.createElement('span'); who.className = 'who'; who.textContent = rel.n || 'Someone';
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = relLabel(rel);
    const bars = document.createElement('div'); bars.className = 'bars';
    const mk = (icon, v, color) => {
      const ic = document.createElement('span'); ic.textContent = icon;
      const bar = document.createElement('div'); bar.className = 'bar';
      const f = document.createElement('div'); f.className = 'fill'; f.style.width = Math.abs(v) + '%'; f.style.background = color;
      bar.appendChild(f); bars.append(ic, bar);
    };
    mk(rel.f < 0 ? '🖕' : '💛', rel.f, rel.f < 0 ? '#e5533d' : '#f3b33d');
    mk('❤️', rel.r, '#ff5d8f');
    row.append(who, tag, bars);
    if (TOGETHER.includes(rel.s) && ![...remotes.values()].some(r => r.pid === pid)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dump'; b.textContent = '💔 Dump by text';
      b.addEventListener('click', () => openMenu(`Dump ${rel.n || 'them'} by text?`, [
        { icon: '💔', label: "Do it. It's over", run: () => { closeMenu(); dumpByText(pid); } },
        { icon: '🙈', label: 'No, I panicked', run: closeMenu },
      ], innerWidth / 2, innerHeight * 0.5));
      row.append(b);
    }
    (more || el).appendChild(row);
  });
}
// ---------------------------------------------------------------------------
// Friends & the neighborhood map
// ---------------------------------------------------------------------------
let townList = []; // everyone online anywhere: { pid, name, room }
const lastReq = new Map();
let leftAt = 0;
function visitLot(lot) {
  saveProfile(); cloudSave();
  location.href = `${location.pathname}?lot=${encodeURIComponent(lot)}`; }
function addFriend(pid, name) {
  if (!PID_RE.test(pid) || pid === me.pid) return;
  me.friends[pid] = { n: String(name || 'Friend').slice(0, 16) };
  saveProfile(); cloudSave();
  if (!$('mapPanel').hidden) renderMap();
}
function sendFriendRequest(pid, name) {
  if (pid === me.pid) { toast("You can't befriend yourself. Well, you can, but not here."); return; }
  if (me.friends[pid]) { toast(`You and ${name || 'them'} are already friends 🤝`); return; }
  const online = townList.some(p => p.pid === pid);
  if (!online || !net.townSend({ to: pid, from: me.pid, name: me.name, kind: 'req' })) {
    toast("They're not online right now — they have to be around to say yes", 3500); return;
  }
  toast(`🤝 Friend request sent${name ? ' to ' + name : ''}`);
}
function onFriendMsg(m) {
  if (m.to !== me.pid || !PID_RE.test(m.from || '') || m.from === me.pid) return;
  const name = String(m.name || 'Someone').slice(0, 16);
  if (m.kind === 'left') {
    const now = Date.now(); if (now < leftAt || creatorOpen) return;
    leftAt = now + 20000; sound.play('ding');
    toast(`📫 Somebody just left something on your doorstep${room === homeLot() ? '. They ran.' : '.'}`, 4500);
  } else if (m.kind === 'dumped') {
    gotDumped(m.from, name);
  } else if (m.kind === 'movedout') {
    if (me.shared?.pid === m.from) moveOut('them');
  } else if (m.kind === 'req') {
    if (me.friends[m.from]) { addFriend(m.from, name); net.townSend({ to: m.from, from: me.pid, name: me.name, kind: 'yes' }); return; }
    const now = Date.now();
    if (now - (lastReq.get(m.from) || 0) < 20000) return; // no request spam
    lastReq.set(m.from, now);
    const answer = (yes) => {
      closeMenu();
      net.townSend({ to: m.from, from: me.pid, name: me.name, kind: yes ? 'yes' : 'no' });
      if (yes) { addFriend(m.from, name); toast(`🤝 You and ${name} are friends now. Visit each other from the 🗺️ map!`, 3500); }
    };
    if (creatorOpen) { answer(false); return; }
    sound.play('ding');
    openMenu(`🤝 ${name} wants to be friends`, [
      { icon: '✅', label: 'Sure, why not', run: () => answer(true) },
      { icon: '🙅', label: 'Hell no', run: () => answer(false) },
    ], innerWidth / 2, innerHeight * 0.5);
  } else if (m.kind === 'yes') {
    addFriend(m.from, name);
    sound.play('ding');
    toast(`🤝 ${name} accepted! Their house is on your 🗺️ map now.`, 3500);
  } else if (m.kind === 'no') {
    toast(`🙅 ${name} turned down your friend request. Ouch.`, 3000);
  } else if (m.kind === 'bye' && me.friends[m.from]) {
    delete me.friends[m.from]; saveProfile(); cloudSave();
    if (!$('mapPanel').hidden) renderMap();
  }
}
function whereIs(pid) {
  const p = townList.find(t => t.pid === pid);
  if (!p) return null;
  const r = String(p.room || '');
  if (r === 'home-' + pid) return 'at home';
  if (r === homeLot()) return 'at your place';
  if (r === PUB) return 'down the pub 🍺';
  if (r === SHOW) return 'at the Show Home 🏡';
  if (placeOf(r)) return placeOf(r).where;
  const host = r.startsWith('home-') && me.friends[r.slice(5)];
  return host ? `at ${host.n}'s` : 'out somewhere';
}
const SVGNS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent?.appendChild(el);
  return el;
}
// The map is painted (assets/map: sprites cut from gen/sprites.png by tools/slice_icons.py, grass, road), laid out
// as streets: the pub and the Show Home at the top, then everybody's houses facing each other across the roads.
const MAP_DIR = new URL('../assets/map/', import.meta.url).href;
const MAP_SPR = { house1: 300 / 284, house2: 246 / 300, house3: 273 / 300, house4: 300 / 284, house5: 300 / 232, house6: 300 / 273, house7: 300 / 240, house8: 300 / 268,
  pub: 300 / 274, showhome: 300 / 273, gym: 300 / 255, park: 300 / 279, shop: 300 / 279, club: 300 / 283, laundry: 300 / 290, cafe: 263 / 300, bakery: 272 / 300, charity: 295 / 300, tree: 275 / 300, pine: 229 / 300, bush: 300 / 204, bin: 281 / 300, car: 300 / 209, pin: 227 / 300 }; // (width / height)
/** A sprite standing on (x, y), at most w wide and h tall. */
function mapSprite(parent, id, x, y, w, h, cls) {
  const r = MAP_SPR[id], sw = Math.min(w, h * r), sh = sw / r;
  return svg('image', { href: MAP_DIR + id + '.webp', x: x - sw / 2, y: y - sh, width: sw, height: sh, ...(cls ? { class: cls } : {}) }, parent);
}
/** Which of the 8 painted houses someone's is (always the same one for them). */
function houseOf(pid) { let h = 2166136261; for (const c of pid) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return ((h ^ (h >>> 13)) >>> 0) % 8; }
// Two levels, like a real map app: the districts first (High Street = the places, Residential = everybody's
// houses), then a district's streets. Tapping something picks it (the bar at the bottom says who's there);
// tapping it again, or the button, goes.
let mapDistrict = null, mapSel = null, mapTab = 'map';
const hereCount = (lot) => townList.filter(p => p.room === lot).length;
function mapPlaces() {
  const inPub = hereCount(PUB), inShow = hereCount(SHOW);
  const spot = (id, lot, n, sub, quip) => ({ key: lot, id, n, count: hereCount(lot), here: room === lot,
    sub: room === lot ? "You're here" : hereCount(lot) ? `${hereCount(lot)} in there now` : sub,
    go: () => (room === lot ? toast(quip) : visitLot(lot)) });
  const P = (id) => spot(id, id, PLACES[id].name, PLACES[id].sub, "You're already here");
  return [spot('pub', PUB, PUB_NAME, inPub ? '' : 'Open all hours', "You're already here. You've been here for days."),
    P('club'), spot('showhome', SHOW, SHOW_NAME, inShow ? '' : 'Try the furniture', "You're already here. Stop bouncing on the beds."),
    P('gym'), P('park'), P('shop')];
}
const MARKET = ['laundry', 'cafe', 'bakery', 'charity'];
function mapMarket() {
  return MARKET.map(id => ({ key: id, id, n: PLACES[id].name, count: hereCount(id), here: room === id,
    sub: room === id ? "You're here" : hereCount(id) ? `${hereCount(id)} in there now` : PLACES[id].sub,
    go: () => (room === id ? toast("You're already here") : visitLot(id)) }));
}
function mapHomes() {
  const homes = [{ pid: me.pid, n: me.name || 'You', mine: true },
    ...Object.entries(me.friends).map(([pid, f]) => ({ pid, n: f.n }))
      .sort((a, b) => (whereIs(b.pid) ? 1 : 0) - (whereIs(a.pid) ? 1 : 0) || a.n.localeCompare(b.n))];
  return homes.map(h => {
    const lot = 'home-' + h.pid, where = h.mine ? null : whereIs(h.pid), here = room === lot;
    const lives = homeLot() === lot; // (where you live)
    return { key: lot, id: 'house' + (1 + houseOf(h.pid)), n: (h.mine ? `${h.n} (you)` : h.n) + (lives && me.shared ? ' 🏡' : ''), count: hereCount(lot), here, mine: h.mine,
      sub: here ? "You're here" : h.mine ? (me.rented ? `🔑 Let to ${TENANTS[me.rented.id].name.split(' ')[0]}` : 'Home sweet home') : where ? `🟢 ${where}` : '⚪ offline',
      online: !!where, dot: !h.mine, go: () => (here ? toast("You're already here") : visitLot(lot)) };
  });
}
const DISTRICTS = [
  { id: 'high', n: 'High Street', spots: mapPlaces, what: (n) => `${n} places`, show: ['club', 'pub', 'showhome'] },
  { id: 'market', n: 'Market Square', spots: mapMarket, what: (n) => `${n} shops`, show: ['cafe', 'laundry', 'bakery'] },
  { id: 'homes', n: 'Residential', spots: mapHomes, what: (n) => `${n} ${n === 1 ? 'house' : 'houses'}` },
];
const districtOf = (lot) => (String(lot).startsWith('home-') ? 'homes' : MARKET.includes(lot) ? 'market' : 'high');
const measure = document.createElement('canvas').getContext('2d');
/** A cream name plaque centred on (x, y), wrapped onto two lines when it's wider than `max`. */
function plaque(parent, x, y, text, max, cls = '') {
  measure.font = '700 12.5px ' + (getComputedStyle(document.body).getPropertyValue('--hud-font') || 'Georgia, serif');
  let lines = [text];
  if (measure.measureText(text).width > max - 14 && text.includes(' ')) {
    const words = text.split(' '); let best = null;
    for (let i = 1; i < words.length; i++) { const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')], w = Math.max(...l.map(t => measure.measureText(t).width)); if (!best || w < best.w) best = { l, w }; }
    lines = best.l;
  }
  const w = Math.min(max, Math.max(...lines.map(t => measure.measureText(t).width)) + 16), h = 8 + lines.length * 14;
  const g = svg('g', { class: 'map-plaque' + cls }, parent);
  svg('rect', { x: x - w / 2, y, width: w, height: h, rx: 7 }, g);
  lines.forEach((t, i) => { const e = svg('text', { x, y: y + 15 + i * 14, 'text-anchor': 'middle' }, g); e.textContent = t; });
  return h;
}
function herePill(parent, x, y, n) {
  const t = `👥 ${n} here`, w = 14 + t.length * 5.6;
  const g = svg('g', { class: 'map-pill' }, parent);
  svg('rect', { x: x - w / 2, y: y - 9, width: w, height: 18, rx: 9 }, g);
  const e = svg('text', { x, y: y + 4, 'text-anchor': 'middle' }, g); e.textContent = t;
}
// PC (wide screens): the map's laid out wide instead of tall (see style.css)
const wideMap = () => matchMedia('(min-width: 700px) and (orientation: landscape)').matches;
function mapSvg(W2, H2) {
  const box = $('mapView'); box.replaceChildren();
  const root = svg('svg', { viewBox: `0 0 ${W2} ${H2}`, width: '100%', class: 'map-svg' }, box);
  root.style.setProperty('--ar', String(W2 / H2));
  const defs = svg('defs', {}, root), pat = svg('pattern', { id: 'mapGrass', width: 120, height: 120, patternUnits: 'userSpaceOnUse' }, defs);
  svg('image', { href: MAP_DIR + 'grass.webp', width: 120, height: 120 }, pat);
  const clip = svg('clipPath', { id: 'mapClip' }, defs); svg('rect', { width: W2, height: H2, rx: 14 }, clip);
  const art = svg('g', { 'clip-path': 'url(#mapClip)' }, root);
  svg('rect', { width: W2, height: H2, fill: 'url(#mapGrass)' }, art);
  return art;
}
function tapSpot(g, spot) {
  g.addEventListener('click', () => { if (mapSel === spot.key) spot.go(); else { mapSel = spot.key; renderMap(); } });
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter') spot.go(); });
}
/** The town from above: a river, a road, and the districts as little clusters. */
function renderTown() {
  // tall on phones; on PC wide: the districts side by side along one road, the river down the right
  const wide = wideMap();
  const W2 = wide ? 840 : 360, H2 = wide ? 500 : 548, art = mapSvg(W2, H2);
  let seed = 11; const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const river = wide ? 'M 812 -20 C 782 80, 838 170, 808 260 S 782 420, 818 520' : 'M 345 -20 C 312 70, 368 150, 342 240 S 312 400, 350 560';
  const riverX = wide ? (y) => 808 + Math.sin(y / 70) * 14 : (y) => 340 + Math.sin(y / 70) * 14;
  svg('path', { d: river, class: 'map-river-bank' }, art); svg('path', { d: river, class: 'map-river' }, art); svg('path', { d: river, class: 'map-river-shine' }, art);
  const roads = wide ? ['M -20 290 C 160 276, 320 306, 480 286 S 700 270, 860 280'] : ['M -20 236 C 90 226, 170 252, 250 222 S 330 196, 390 200', 'M -20 404 C 100 396, 200 418, 280 398 S 340 386, 390 392'];
  const roadYs = wide ? [286] : [236, 404];
  for (const road of roads) {
    svg('path', { d: road, class: 'map-road-edge' }, art); svg('path', { d: road, class: 'map-road' }, art); svg('path', { d: road, class: 'map-road-line' }, art);
  }
  const spots = wide ? { high: { x: 160, y: 220 }, market: { x: 410, y: 440 }, homes: { x: 650, y: 220 } } : { high: { x: 108, y: 168 }, market: { x: 208, y: 345 }, homes: { x: 112, y: 505 } };
  const near = (x, y) => Object.values(spots).some(s => Math.abs(x - s.x) < 116 && y > s.y - 128 && y < s.y + 46);
  for (let i = 0; i < (wide ? 80 : 40); i++) { // trees, not on top of anything
    const x = 10 + rand() * (W2 - 20), y = 30 + rand() * (H2 - 48);
    if (near(x, y) || Math.abs(x - riverX(y)) < 36 || roadYs.some(r => Math.abs(y - r) < 30)) continue;
    mapSprite(art, ['tree', 'pine', 'bush', 'tree'][Math.floor(rand() * 4)], x, y, 44, 48);
  }
  if (wide) { mapSprite(art, 'car', 290, 300, 40, 26); mapSprite(art, 'car', 560, 292, 40, 26); }
  else { mapSprite(art, 'car', 150, 248, 40, 26); mapSprite(art, 'car', 250, 412, 40, 26); }
  for (const d of DISTRICTS) {
    const s = spots[d.id], list = d.spots(), people = list.reduce((t, p) => t + p.count, 0), mine = districtOf(room) === d.id;
    const g = svg('g', { class: 'map-house map-district' + (mapSel === 'd:' + d.id ? ' sel' : ''), tabindex: 0, role: 'button' }, art);
    svg('ellipse', { cx: s.x, cy: s.y - 4, rx: 108, ry: 28, class: 'map-shadow' }, g);
    const ids = d.show || [...new Set(list.map(p => p.id))].concat(['house2', 'house5', 'house7']).slice(0, 3);
    mapSprite(g, ids[0], s.x, s.y - 34, 88, 80); // back
    mapSprite(g, ids[1], s.x - 60, s.y, 100, 90); mapSprite(g, ids[2], s.x + 60, s.y, 100, 90);
    if (people) herePill(g, s.x + 56, s.y - 116, people);
    if (mine) mapSprite(g, 'pin', s.x - 70, s.y - 86, 28, 36, 'map-pin');
    plaque(g, s.x, s.y + 6, d.n, 150, mapSel === 'd:' + d.id ? ' sel' : '');
    const open = () => { mapDistrict = d.id; mapSel = list.find(p => p.here)?.key || null; renderMap(); $('mapView').scrollIntoView?.({ block: 'nearest' }); };
    g.addEventListener('click', () => { if (mapSel === 'd:' + d.id) open(); else { mapSel = 'd:' + d.id; renderMap(); } });
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
    d.open = open; d.people = people; d.count = list.length;
  }
  const d = DISTRICTS.find(x => 'd:' + x.id === mapSel);
  mapBar(d ? { id: d.show?.[1] || 'house1', n: d.n, sub: d.what(d.count) + (d.people ? ` · ${d.people} here` : ''), on: d.people > 0, btn: 'Explore', go: d.open }
    : { hint: 'Tap a district to see what’s there' });
}
/** One district: three to a row (six on PC), a road between the rows. */
function renderDistrict(d) {
  const list = d.spots(), rows = [], per = wideMap() ? 6 : 3;
  for (let i = 0; i < list.length; i += per) rows.push(list.slice(i, i + per));
  const W2 = 6 + per * 118, RH = 150, ROAD = 44, H2 = 10 + rows.length * RH + (rows.length - 1) * ROAD + 8, art = mapSvg(W2, H2);
  let y = 10, seed = 7; const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  rows.forEach((row, i) => {
    const slots = Array.from({ length: per }, (_, k) => 62 + k * 118), base = y + 100;
    slots.forEach((x, k) => {
      const p = row[k];
      if (!p) { mapSprite(art, rand() < 0.6 ? 'tree' : 'pine', x + (rand() - 0.5) * 30, base, 70, 80); if (rand() < 0.7) mapSprite(art, 'bush', x + 30, base + 4, 46, 30); return; }
      const sel = mapSel === p.key;
      const g = svg('g', { class: 'map-house' + (p.here ? ' here' : '') + (sel ? ' sel' : ''), tabindex: 0, role: 'button' }, art);
      svg('ellipse', { cx: x, cy: base - 3, rx: 50, ry: 10, class: 'map-shadow' }, g);
      mapSprite(g, p.id, x, base, 108, 92);
      if (p.count) herePill(g, x + 22, base - 86, p.count);
      else if (p.dot) svg('circle', { cx: x + 42, cy: base - 82, r: 6, class: 'map-dot' + (p.online ? ' on' : '') }, g);
      if (p.here) mapSprite(g, 'pin', x - 30, base - 66, 28, 36, 'map-pin');
      plaque(g, x, base + 4, p.n, 112, sel ? ' sel' : '');
      svg('title', {}, g).textContent = `${p.n} · ${p.sub}`;
      tapSpot(g, p);
    });
    y += RH;
    if (i === rows.length - 1) return;
    svg('image', { href: MAP_DIR + 'road.webp', x: 0, y: y - 2, width: W2, height: ROAD, preserveAspectRatio: 'none' }, art);
    if (rand() < 0.7) mapSprite(art, 'car', 40 + rand() * (W2 - 80), y + ROAD - 10, 50, 32);
    y += ROAD;
  });
  const p = list.find(x => x.key === mapSel);
  mapBar(p ? { id: p.id, n: p.n, sub: p.sub, on: p.count > 0 || p.online, btn: p.here ? 'Here' : 'Visit', go: p.go, off: p.here }
    : { hint: d.id === 'homes' ? 'Tap a house. Add friends to fill the street.' : 'Tap a place to see who’s in' });
}
function mapBar(o) {
  const bar = $('mapBar'); bar.replaceChildren();
  if (o.hint) { const h = document.createElement('div'); h.className = 'map-bar-hint'; h.textContent = o.hint; bar.append(h); return; }
  const img = document.createElement('img'); img.src = MAP_DIR + o.id + '.webp'; img.alt = '';
  const txt = document.createElement('div'); txt.className = 'map-bar-txt';
  const n = document.createElement('b'); n.textContent = o.n;
  const s = document.createElement('span'); s.className = o.on ? 'on' : ''; s.textContent = o.sub;
  txt.append(n, s);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'map-go'; b.textContent = o.btn + (o.off ? '' : ' →'); b.disabled = !!o.off;
  b.addEventListener('click', o.go);
  bar.append(img, txt, b);
}
function renderMap() {
  const d = DISTRICTS.find(x => x.id === mapDistrict);
  $('mapTitle').textContent = mapTab === 'map' && d ? d.n : '🗺️ Neighborhood';
  $('mapBack').hidden = !(mapTab === 'map' && d);
  $('mapPage').hidden = mapTab !== 'map'; $('friendsPage').hidden = mapTab !== 'friends';
  for (const b of $('mapTabs').children) b.classList.toggle('sel', b.dataset.t === mapTab);
  if (d) renderDistrict(d); else renderTown();

  // Friend list with status + unfriend
  const list = $('mapFriends'); list.replaceChildren();
  const fr = Object.entries(me.friends);
  if (!fr.length) {
    const h = document.createElement('div'); h.className = 'hint';
    h.textContent = 'No friends yet, loser. Tap someone and pick 🤝 Add as friend, or swap friend codes below.';
    list.appendChild(h);
  }
  for (const [pid, f] of fr.sort((a, b) => a[1].n.localeCompare(b[1].n))) {
    const row = document.createElement('div'); row.className = 'friend';
    const where = whereIs(pid);
    const nm = document.createElement('span'); nm.className = 'who'; nm.textContent = (where ? '🟢 ' : '⚪ ') + f.n;
    const st = document.createElement('span'); st.className = 'tag'; st.textContent = where || 'offline';
    const visit = document.createElement('button'); visit.type = 'button'; visit.className = 'secondary'; visit.textContent = '🏠 Visit';
    visit.addEventListener('click', () => visitLot('home-' + pid));
    const bye = document.createElement('button'); bye.type = 'button'; bye.className = 'secondary'; bye.textContent = '✕'; bye.title = 'Unfriend';
    bye.addEventListener('click', () => {
      if (!confirm(`Unfriend ${f.n}?`)) return;
      delete me.friends[pid]; saveProfile(); cloudSave();
      net.townSend({ to: pid, from: me.pid, name: me.name, kind: 'bye' });
      renderMap();
    });
    row.append(nm, st, visit, bye); list.appendChild(row);
  }
  $('myFriendCode').textContent = me.pid;
}
function openMap() {
  closeMenu(); $('mePanel').hidden = true;
  mapTab = 'map'; mapDistrict = null; mapSel = 'd:' + districtOf(room); // start on the town, where you are picked
  renderMap();
  $('mapPanel').hidden = false;
}
$('mapBtn').addEventListener('click', () => { if (build.active) build.exit(); openMap(); });
$('mapClose').addEventListener('click', () => { $('mapPanel').hidden = true; });
$('mapBack').addEventListener('click', () => { mapSel = 'd:' + mapDistrict; mapDistrict = null; renderMap(); });
$('mapTabs').addEventListener('click', (e) => { const t = e.target.closest('button')?.dataset.t; if (t) { mapTab = t; renderMap(); } });
$('mapPanel').addEventListener('click', (e) => { if (e.target.id === 'mapPanel') $('mapPanel').hidden = true; });
$('copyFriendCode').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(me.pid); toast('Friend code copied'); } catch { prompt('Your friend code:', me.pid); }
});
$('addFriendBtn').addEventListener('click', () => {
  const code = $('addFriendInput').value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!PID_RE.test(code)) { toast("That doesn't look like a friend code"); return; }
  const p = townList.find(t => t.pid === code);
  sendFriendRequest(code, p?.name);
  $('addFriendInput').value = '';
});

function renderSoundBtn() { $('soundBtn').textContent = `${sound.icon} ${sound.label}`; }
function renderGfxBtn() { $('gfxBtn').textContent = `✨ Graphics: ${gfx.label}`; }
$('gfxBtn').addEventListener('click', () => { gfx.cycle(); renderGfxBtn(); toast(`✨ Graphics: ${gfx.label}`); });
function renderFpsBtn() { $('fpsBtn').textContent = gfx.fpsLabel; }
$('fpsBtn').addEventListener('click', () => { gfx.toggleFps(); renderFpsBtn(); toast(gfx.fpsLabel); });
renderFpsBtn();
// Debug frame counter (☰ → 📊): frames drawn per second, how long the game's own work takes per frame,
// and what the last frame drew. (The phone's graphics chip time can't be measured from a web page.)
const stats = { on: localStorage.getItem('ll.stats') === '1', frames: 0, cpu: 0, gap: 0, last: 0, since: performance.now() };
function renderStatsBtn() { $('statsBtn').textContent = `📊 Frame counter: ${stats.on ? 'on' : 'off'}`; $('stats').hidden = !stats.on; }
$('statsBtn').addEventListener('click', () => { stats.on = !stats.on; localStorage.setItem('ll.stats', stats.on ? '1' : '0'); renderStatsBtn(); });
renderStatsBtn();
// (the page's size against the screen's, and the safe areas: to see what iOS is handing the home-screen app)
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)';
document.body.append(safeProbe);
function screenInfo() {
  const cs = getComputedStyle(safeProbe), html = document.documentElement;
  return `page ${innerWidth}×${innerHeight} · screen ${screen.width}×${screen.height} · html ${html.clientHeight} · safe ${parseInt(cs.paddingTop)}/${parseInt(cs.paddingBottom)}${html.classList.contains('app') ? ' · app' : ''}`;
}
function statsTick(cpuMs) {
  const now = performance.now();
  stats.frames++; stats.cpu += cpuMs;
  if (stats.last) stats.gap = Math.max(stats.gap, now - stats.last); // longest wait between two frames: a stutter
  stats.last = now;
  const span = now - stats.since;
  if (span < 1000) return;
  const i = renderer.info.render, k = (n) => (n >= 1000 ? Math.round(n / 1000) + 'k' : n);
  const cap = frameCap ? `cap ${frameCap}${frameIdle ? ' (idle)' : ''}` : 'no cap';
  $('stats').textContent = `${Math.round(stats.frames * 1000 / span)} fps · ${(stats.cpu / stats.frames).toFixed(1)} ms · worst gap ${Math.round(stats.gap)} ms
` +
    `${i.calls} draws · ${k(i.triangles)} tris
${gfx.label} · ${cap} · ${renderer.domElement.width}×${renderer.domElement.height}
${screenInfo()}` +
    (lastErrors.length ? `
⚠️ ${lastErrors[0].slice(0, 80)}` : '');
  stats.frames = 0; stats.cpu = 0; stats.gap = 0; stats.since = now;
}
$('soundBtn').addEventListener('click', () => { sound.unlock(); sound.cycle(); renderSoundBtn(); sound.play('pop'); });
$('autoToggle').addEventListener('change', (e) => { me.autonomy = e.target.checked; saveProfile(); toast(me.autonomy ? '🧠 Free will on' : '🎮 Free will off — you control everything'); });
let cloud = 'unknown'; // 'ok' once a cloud save worked, 'missing' if the server isn't set up
async function cloudSave() {
  if (!me.name || isParked()) return;
  const { error } = await net.savePlayer(me.code, profileData());
  if (!error) { cloud = 'ok'; rememberChar(me); } // (the characters this phone has played: see keys.js)
  else if (cloud !== 'ok') { cloud = 'missing'; console.warn('Character not saved to the cloud:', error); }
}
async function loadCharacter(code, fetched = null) {
  code = cleanCode(code);
  if (code.length !== 12) { toast('A character code has 12 letters/numbers'); return false; }
  const { data, error } = fetched ? { data: fetched } : await net.getPlayer(code);
  if (error) { toast("Couldn't load characters — the server isn't set up for it yet", 4000); console.warn(error); return false; }
  if (!data) { toast('No character found for that code'); return false; }
  me.code = code;
  me.name = String(data.name || '').slice(0, 16);
  me.look = sanitizeLook(data.look);
  for (const n of NEEDS) me.needs[n.key] = clampNeed(data.needs?.[n.key] ?? 80);
  Object.assign(me, sanitizeCareerState(data));
  if (PID_RE.test(data.pid || '')) me.pid = data.pid;
  me.rels = sanitizeRels(data.rels);
  me.autonomy = data.autonomy !== false;
  me.goals = sanitizeGoals(data.goals);
  me.life = sanitizeLife(data.life);
  me.owned = sanitizeOwned(data.owned);
  me.friends = sanitizeFriends(data.friends);
  me.shared = sanitizeShared(data.shared); me.rented = sanitizeRented(data.rented);
  me.bills = sanitizeBills(data.bills); me.moods = sanitizeMoods(data.moods); me.partyDay = data.partyDay | 0; me.welcomed = String(data.welcomed || '').slice(0, 80);
  me.step = sanitizeStep(data.step, false); me.tut = sanitizeTut(data.tut); me.perks = sanitizePerks(data.perks); masteryChecked = false; me.farm = sanitizeFarm(data.farm); me.still = sanitizeStill(data.still); me.vis = sanitizeVis(data.vis);
  me.trophies = sanitizeTrophies(data.trophies); me.avatar.setTitle(trophyTitle(me.trophies.title));
  me.traits = sanitizeTraits(data.traits); me.freeTraits = data.freeTraits | 0; ccTraits = [...me.traits]; askedTraits = true;
  buildShop();
  me.avatar.setName(me.name || 'You');
  applyLook(); renderMoney(); saveProfile();
  $('nameInput').value = me.name;
  goLabel();
  net.retrack();
  toast(`Welcome back, ${me.name}! 👋`, 3000);
  rememberChar(me);
  return true;
}
/**
 * Switch to another character (by its key), after showing who it is: their name, money and when they were last
 * played. The one you're leaving is saved first and stays on this phone, one tap away. True if it switched.
 */
async function switchTo(code) {
  code = cleanCode(code);
  if (code.length !== 12) { toast('A key has 12 letters/numbers'); return false; }
  if (me.name && code === me.code) { toast(`You're already ${me.name}.`); return true; }
  const { data, error } = await net.getPlayer(code);
  if (error) { toast("Couldn't reach the server. Try again in a minute.", 3500); return false; }
  if (!data) { toast('No character has that key. Check it and try again.', 3500); return false; }
  const go = async () => {
    closeMenu();
    if (me.name) { await cloudSave(); rememberChar(me); }
    if (!(await loadCharacter(code, data))) return false;
    if (creatorOpen && creatorMode === 'join') $('creatorForm').requestSubmit(); // (first screen: straight in)
    else { $('mePanel').hidden = true; location.href = `?lot=${encodeURIComponent(homeLot())}`; } // (their own house, from a clean start)
    return true;
  };
  if (!me.name) return go(); // (nobody to leave: no need to ask)
  const name = String(data.name || '?').slice(0, 16), money = Math.round(+data.money || 0);
  const when = knownChars().find(c => c.code === code)?.at, ago = when ? ` · played here ${Math.max(1, Math.round((Date.now() - when) / 864e5))}d ago` : '';
  return new Promise((done) => {
    openMenu(`Switch to ${name}?`, [
      { icon: '✅', label: `Play as ${name}`, primary: true, run: async () => done(await go()) },
      { icon: '✋', label: `Stay as ${me.name}`, run: () => { closeMenu(); done(false); } },
    ], innerWidth / 2, innerHeight / 2, `${name} · 🪙${money}${ago}\n\nYou'll leave ${me.name}, who stays on this phone: switch back any time from ••• → Characters on this phone.`);
  });
}
function renderDevicePanel() {
  const el = $('meDevice'); el.replaceChildren();
  renderPushRow(el);
  if (canInstall()) { // (top of the list: it's the one that makes everything else nicer)
    const b = document.createElement('button'); b.type = 'button'; b.className = 'primary wide'; b.textContent = '📲 Add to Home Screen';
    b.addEventListener('click', openInstall); el.prepend(b);
  }
  const lab = document.createElement('div'); lab.className = 'me-label'; lab.textContent = 'Play on another device';
  el.appendChild(lab);
  const hint = (t) => { const h = document.createElement('div'); h.className = 'hint'; h.textContent = t; el.appendChild(h); };
  if (cloud === 'missing') { hint('Needs a one-time server setup (supabase/players.sql). Your character is saved on this device.'); return; }
  // the key: hidden until you ask (it's a password, and phones get screenshotted)
  const code = document.createElement('button'); code.type = 'button'; code.className = 'code';
  const hidden = () => `${fmtCode(me.code).replace(/[A-Z0-9]/g, '•')}  👁️`;
  code.textContent = hidden(); code.title = 'Show the key';
  code.addEventListener('click', () => { code.textContent = code.textContent.includes('•') ? fmtCode(me.code) : hidden(); });
  el.appendChild(code);
  const save = document.createElement('button'); save.type = 'button'; save.className = 'primary wide'; save.textContent = '🔑 Save to my passwords';
  save.addEventListener('click', async () => { await cloudSave(); openSaveKey(me.name, me.code, (t, ms) => toast(t, ms || 3000)); });
  el.appendChild(save);
  const row = document.createElement('div'); row.className = 'row2';
  const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'secondary'; copy.textContent = '📋 Copy link';
  copy.addEventListener('click', async () => {
    await cloudSave();
    const url = `${location.origin}${location.pathname}?lot=${encodeURIComponent(room)}&player=${me.code}`;
    try { await navigator.clipboard.writeText(url); toast('Link copied — open it on your other device'); }
    catch { prompt('Copy this link:', url); }
  });
  row.appendChild(copy); el.appendChild(row);
  hint('The key is how you get this character back on another phone (or if this one loses it). Keep it secret: anyone with it can play as you.');
  const others = knownChars().filter(c => c.code !== me.code);
  if (others.length) {
    const lab2 = document.createElement('div'); lab2.className = 'me-label'; lab2.textContent = 'Characters on this phone'; el.appendChild(lab2);
    for (const c of others) {
      const r = document.createElement('div'); r.className = 'row2 charrow';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary'; b.textContent = `🔁 ${c.name} · 🪙${c.money}`;
      b.addEventListener('click', () => switchTo(c.code));
      const x = document.createElement('button'); x.type = 'button'; x.className = 'secondary forget'; x.textContent = '✕'; x.title = `Forget ${c.name} on this phone`;
      x.addEventListener('click', () => { if (confirm(`Forget ${c.name} on this phone? (They're still on the server: you'd need their key to play them again.)`)) { forgetChar(c.code); renderDevicePanel(); } });
      r.append(b, x); el.appendChild(r);
    }
  }
  const load = document.createElement('button'); load.type = 'button'; load.className = 'secondary wide'; load.textContent = '🔑 Load another character';
  load.addEventListener('click', () => openLoadKey(switchTo));
  el.appendChild(load);
  const lab3 = document.createElement('div'); lab3.className = 'me-label'; lab3.textContent = 'Full reset'; el.appendChild(lab3);
  hint(`Start ${me.name} over from day one: same name, look and traits, but no money, skills, job, friends or trophies, and a brand-new wreck.`);
  const over = document.createElement('button'); over.type = 'button'; over.className = 'secondary wide reset'; over.textContent = '🔄 Full reset';
  over.addEventListener('click', startOver);
  el.appendChild(over);
}
/** Start this character over: same name, look, traits and key, but back to day one (🪙 and the rest as a new character
 *  gets) in a fresh wreck. Done at home, and not while living with someone (moving out sorts out whose house is whose). */
async function startOver() {
  if (me.shared) { toast(`You live with ${me.shared.n}: move out first (☰ → your house), then start over.`, 4500); return; }
  if (room !== homeLot()) { toast('Go home first, then start over from there.', 3500); return; }
  $('setPanel').hidden = true; // (the are-you-sure goes on top of the game, not behind the settings)
  openMenu('🔄 Full reset: are you sure?', [
    { icon: '🔄', label: `Yes, start ${me.name} over`, run: () => { closeMenu(); resetNow(); } },
    { icon: '✋', label: 'No, keep playing', run: closeMenu },
  ], innerWidth / 2, innerHeight / 2, `${me.name} keeps their name, look and traits. Everything else goes: 🪙${me.money.toLocaleString()}, skills, job, friends, trophies and everything in your house. You get a brand-new wreck. This can't be undone.`);
}
async function resetNow() {
  stopAction(); queue.length = 0;
  const fresh = { name: me.name, look: me.look, traits: me.traits, freeTraits: me.freeTraits, pid: me.pid, step: 0 }; // (step 0 and no welcome yet: Dunk drops you off and the first steps start, as for a new player)
  try { localStorage.removeItem('ll.stepSeen.' + me.pid); } catch { /* private mode */ }
  world.setLayout(generateHouse(homeLot(), 0, 'wreck')); afterLayoutChange(); // (a brand-new wreck: the house this lot started as)
  world.rev = Date.now(); cacheLayout();
  await net.saveLot(room, world.getLayout(), me.code);
  await loadCharacter(me.code, fresh); // (everything else as a new character has it)
  await cloudSave();
  location.reload();
}
/** ☰ Me: 🔔 notifications while you're away. */
async function renderPushRow(el) {
  const box = document.createElement('div'); el.prepend(box);
  const lab = document.createElement('div'); lab.className = 'me-label'; lab.textContent = 'Notifications';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'secondary';
  const hint = document.createElement('div'); hint.className = 'hint';
  box.append(lab, btn, hint);
  const show = (st) => {
    btn.disabled = st === 'unsupported' || st === 'denied';
    btn.textContent = st === 'install' ? '📲 Add to Home Screen first' : st === 'on' ? '🔔 On — turn off' : '🔕 Off — turn on';
    hint.textContent = st === 'install' ? 'iPhones only do notifications for games on the Home Screen. Add it, open it from there, then turn them on.'
      : st === 'unsupported' ? "This browser can't do notifications."
      : st === 'denied' ? "Notifications are blocked for the game. Allow them in your phone's settings, then come back here."
      : st === 'error' ? "Couldn't save that. Try again in a minute."
      : "A ping when a friend comes online, someone leaves something on your doorstep, or someone turns up at your house while you're not playing.";
    btn.dataset.st = st;
  };
  show(await pushState().catch(() => 'unsupported'));
  btn.addEventListener('click', async () => {
    if (btn.dataset.st === 'install') { openInstall(); return; }
    const client = net.ensureClient(SUPABASE_URL, SUPABASE_KEY);
    if (!client) { toast("Can't reach the server right now"); return; }
    btn.disabled = true;
    try {
      await cloudSave(); // (the server finds your character by its code)
      const st = btn.dataset.st === 'on' ? await disablePush(client, me.code) : await enablePush(client, me.code);
      show(st);
      if (st === 'on') toast("🔔 Done. We'll only bother you when something actually happens.", 3500);
    } catch (e) { console.warn(e); show('error'); }
  });
}
$('meBtn').addEventListener('click', openSettings);
$('meClose').addEventListener('click', () => { $('mePanel').hidden = true; });
$('mePanel').addEventListener('click', (e) => { if (e.target.id === 'mePanel') $('mePanel').hidden = true; });

// Build mode
const build = new BuildMode({
  world, scene, controls, pick, commit: (op) => commitBuild({ ...op, bm: 1 }), toast, pay, // (bm: from build mode, see livesHere)
  centerTile: () => { castFrom(innerWidth / 2, innerHeight * 0.45); return groundTile() || myTile(); },
});
$('buildBtn').addEventListener('click', () => { closeMenu(); if (build.active) return; if (room === PUB) { toast('🔨 Sheila has a bigger hammer. Build at your own place.', 3000); return; } if (room === SHOW) { toast('🔨 Look, sit, lie down. But the furniture stays. Build at your own place.', 3000); return; } if (placeOf(room)) { toast(placeOf(room).nobuild, 3500); return; } if (world.meta?.tenant && TENANTS[world.meta.tenant.id]) { toast(`🔨 ${TENANTS[world.meta.tenant.id].name} lives here now. Move back in to rebuild.`, 3500); return; } if (!livesHere()) { toast("🔨 Not your house. Move in together first, then you can knock walls down.", 3500); return; } build.enter(myLevel()); zoomTo(vw() < vh() ? 22 : 15); });

// ---------------------------------------------------------------------------
// Character creator
// ---------------------------------------------------------------------------
let creatorMode = 'join';
// ----- character creator: Body / Face / Hair / Clothes tabs, each with sub-tabs of cards and colours -----
const SCALE = (labels, icons) => labels.map((name, i) => ({ name, icon: icons[i], value: i - 2 }));
const CREATOR = {
  body: { label: 'Body', subs: {
    form: { label: 'Form', key: 'form', options: [{ name: 'Male', icon: '🧍‍♂️' }, { name: 'Female', icon: '🧍‍♀️' }], color: ['skin', 'Skin'] },
    build: { label: 'Build', key: 'build', options: SCALE(['Twig', 'Slim', 'Average', 'Sturdy', 'Big'], ['🥢', '🧍', '🙂', '🧔', '🐻']), color: ['skin', 'Skin'] },
    height: { label: 'Height', key: 'height', options: SCALE(['Short', 'Shortish', 'Average', 'Tallish', 'Tall'], ['⬇️', '↘️', '↔️', '↗️', '⬆️']) },
  } },
  face: { label: 'Face', subs: {
    facial: { label: 'Facial hair', key: 'face', shop: true, icons: ['🙂', '👨', '🧔', '🧔‍♂️', '🧙'] },
    glasses: { label: 'Glasses', key: 'glasses', shop: true, icons: ['🙂', '🕶️', '🤓'] },
    earrings: { label: 'Earrings', key: 'earrings', options: [{ name: 'None', icon: '🙂' }, { name: 'Gold hoops', icon: '⭕' }] },
  } },
  hair: { label: 'Hair', subs: {
    style: { label: 'Style', key: 'style', options: HAIR_STYLES.map((name, i) => ({ name, icon: ['💇', '💁', '🍙', '🌀', '🎀', '🪒', '👴', '🌪️', '💇‍♂️', '🕴️', '🦔', '⚡', '🧑‍🎤', '🎀', '🎀'][i] })), color: ['hair', 'Colour'] },
  } },
  clothes: { label: 'Clothes', subs: {
    tops: { label: 'Tops', key: 'top', options: CLOTHES.top, color: ['shirt', 'Colour'], color2: ['inner', 'Underneath'] },
    bottoms: { label: 'Bottoms', key: 'bottom', options: CLOTHES.bottom, color: ['pants', 'Colour'] },
    shoes: { label: 'Shoes', key: 'shoes', options: CLOTHES.shoes, color: ['shoeColor', 'Colour'] },
    extras: { label: 'Extras', key: 'hat', shop: true, icons: ['🙂', '🧢', '🧶', '🤠', '🥳', '🛸', '👑'], color: ['hatColor', 'Colour'] },
  } },
};
const COLOR_SETS = { skin: PALETTE.skin, hair: PALETTE.hair, shirt: PALETTE.shirt, inner: PALETTE.shirt, pants: PALETTE.pants, shoeColor: PALETTE.shoes };
CREATOR.traits = { label: 'Traits', subs: Object.fromEntries(Object.entries(TRAIT_GROUPS).map(([id, label]) => [id, { label, traits: id }])) };
let ccTab = 'clothes', ccSub = 'tops';
let ccTraits = [...me.traits], ccTrait = '', askedTraits = false; // picked so far (they count once you save), the one being read about
const newTraits = () => ccTraits.filter(t => !me.traits.includes(t)).length;
/** The first three are free. Changing who you are after that takes therapy. */
const therapy = () => Math.max(0, newTraits() - Math.max(0, TRAIT_MAX - me.freeTraits)) * TRAIT_PRICE;
const ownsGear = (key, i) => i === 0 || ACCESSORIES[key][i].price === 0 || me.owned.includes(key + i);
// New players pick what they're wearing for free: while making the character, the shop items (all but the
// fancy ones) cost nothing, and whatever they have on when they're done is theirs. After that it's a shop.
const FREE_PICK_MAX = 200;
const freePick = (key, i) => creatorMode === 'join' && ACCESSORIES[key][i].price <= FREE_PICK_MAX;
const canWear = (key, i) => ownsGear(key, i) || freePick(key, i);

// (a new player's first tap goes on to the traits, not into the house: say so on the button)
const traitsNext = () => creatorMode === 'join' && !saved?.name && !ccTraits.length && !askedTraits;
function goLabel() {
  $('goBtn').textContent = creatorMode !== 'join' ? 'Save character' : traitsNext() ? 'Next: Traits' : me.name ? `Move in as ${me.name}` : 'Move in';
}
function renderCreator() {
  goLabel();
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const tabs = $('ccTabs'); tabs.replaceChildren();
  for (const [id, t] of Object.entries(CREATOR)) {
    const b = mk('button', ccTab === id ? 'sel' : '', t.label); b.type = 'button'; b.setAttribute('role', 'tab');
    b.addEventListener('click', () => { ccTab = id; ccSub = Object.keys(t.subs)[0]; renderCreator(); });
    tabs.appendChild(b);
  }
  const subs = CREATOR[ccTab].subs, subEl = $('ccSub'); subEl.replaceChildren();
  for (const [id, sb] of Object.entries(subs)) {
    const b = mk('button', ccSub === id ? 'sel' : '', sb.label); b.type = 'button';
    b.addEventListener('click', () => { ccSub = id; renderCreator(); });
    subEl.appendChild(b);
  }
  const sub = subs[ccSub], cards = $('ccCards'); cards.replaceChildren();
  if (sub.traits) { renderTraitCards(sub.traits, cards, mk); return; }
  const options = sub.shop ? ACCESSORIES[sub.key].map((it, i) => ({ name: it.name, icon: sub.icons[i] || '✨', price: it.price, value: i })) : sub.options;
  options.forEach((o, i) => {
    const value = o.value ?? i, owned = !sub.shop || canWear(sub.key, value);
    const b = mk('button', 'cc-card' + (me.look[sub.key] === value && !(sub.key === 'top' && me.look.suit) ? ' sel' : '') + (owned ? '' : ' locked')); b.type = 'button';
    b.append(mk('span', 'ic', o.icon), mk('span', '', o.name));
    if (!owned) b.append(mk('span', 'price', '🪙' + o.price));
    b.addEventListener('click', () => {
      if (sub.shop && !canWear(sub.key, value)) {
        if (me.money < o.price) { toast(`You're too broke for the ${o.name.toLowerCase()} (🪙${o.price}) 💸`); return; }
        addMoney(-o.price, `Bought the ${o.name.toLowerCase()}. Looking fly 😎`);
        me.owned.push(sub.key + value);
      }
      me.look[sub.key] = value; if (sub.key === 'top') me.look.suit = 0; applyLook(); saveProfile();
    });
    cards.appendChild(b);
  });
  if (sub.key === 'top') { // (the dead man's suit: one of the tops, like the rest)
    const b = mk('button', 'cc-card' + (me.look.suit ? ' sel' : '')); b.type = 'button';
    b.append(mk('span', 'ic', '👔'), mk('span', '', "Dead man's suit"));
    b.addEventListener('click', () => { me.look.suit = 1; applyLook(); saveProfile(); });
    cards.appendChild(b);
  }
  const colors = $('ccColors'); colors.replaceChildren();
  const noColor = (sub.key === 'top' && me.look.suit) || (sub.key === 'hat' && !(HAT_COLOR[me.look.hat] && canWear('hat', me.look.hat))); // (the suit comes in the one colour: his; a hat only once it's on)
  for (const c of noColor ? [] : [sub.color, sub.key === 'top' && CLOTHES.top[me.look.top].open ? sub.color2 : null]) {
    if (!c) continue;
    const [key, label] = c, row = mk('div', 'row');
    (key === 'hatColor' ? [HAT_COLOR[me.look.hat], ...PALETTE.hat] : COLOR_SETS[key]).forEach((col, i) => { // (a hat's first: its own colour)
      const b = mk('button', 'swatch' + (me.look[key] === i ? ' sel' : '')); b.type = 'button';
      b.style.background = col; b.setAttribute('aria-label', `${label} ${i + 1}`);
      b.addEventListener('click', () => { me.look[key] = i; applyLook(); });
      row.appendChild(b);
    });
    if (sub.color2) colors.appendChild(mk('div', 'lbl', label));
    colors.appendChild(row);
  }
  $('shopMoney').textContent = !sub.shop ? '' : creatorMode === 'join' ? "🎁 Free while you make your character: pick what you're wearing"
    : `You have 🪙${me.money.toLocaleString()}`;
}
function renderTraitCards(group, cards, mk) {
  for (const [id, t] of Object.entries(TRAITS)) {
    if (t.group !== group) continue;
    const on = ccTraits.includes(id), b = mk('button', 'cc-card' + (on ? ' sel' : '')); b.type = 'button';
    b.append(mk('span', 'ic', t.icon), mk('span', '', t.name));
    b.addEventListener('click', () => {
      ccTrait = id;
      const left = ccTraits.filter(x => x !== id && !clashes(x, id)); // (you can't be both: the new one wins)
      if (on) ccTraits = left;
      else if (left.length >= TRAIT_MAX) toast(`${TRAIT_MAX} is plenty of personality. Tap one you've got to drop it.`, 3000);
      else ccTraits = [...left, id];
      renderCreator();
    });
    cards.appendChild(b);
  }
  const t = TRAITS[ccTrait], cost = therapy();
  $('ccColors').replaceChildren(mk('div', 'cc-about', t ? `${t.icon} ${t.name}: ${t.text}` : "Pick three. They change what you need, what you're good at and what you enjoy."));
  $('shopMoney').textContent = `${ccTraits.length ? ccTraits.map(x => TRAITS[x].icon).join(' ') + ' · ' : ''}${ccTraits.length} of ${TRAIT_MAX}${cost ? ` · 🪙${cost} of therapy` : ''}`;
}
function buildShop() { renderCreator(); }
function applyLook() { me.avatar.setLook(me.look); renderCreator(); }
renderCreator();
$('codeBtn').addEventListener('click', () => openLoadKey(switchTo, knownChars()));
onSaveKey(() => me.name && me.code ? () => { cloudSave(); openSaveKey(me.name, me.code, (t, ms) => toast(t, ms || 3000)); } : null); // (the iPhone install help offers it first)
// First visit: a welcome card, then the creator. Returning players skip both.
$('wlNew').addEventListener('click', () => { $('welcome').hidden = true; $('creator').hidden = false; ccTab = 'body'; ccSub = 'form'; renderCreator(); });
$('wlCode').addEventListener('click', () => $('codeBtn').click());
$('randomBtn').addEventListener('click', () => {
  const r = (n) => Math.floor(Math.random() * n);
  if (ccTab === 'traits') { ccTrait = ''; ccTraits = sanitizeTraits(Object.keys(TRAITS).sort(() => Math.random() - 0.5)); renderCreator(); return; }
  const gear = (k) => { const own = ACCESSORIES[k].map((_, i) => i).filter(i => canWear(k, i)); return own[r(own.length)]; };
  me.look = { ...me.look, form: r(2), build: r(5) - 2, height: r(5) - 2, skin: r(PALETTE.skin.length), hair: r(PALETTE.hair.length), style: r(HAIR_STYLES.length),
    shirt: r(PALETTE.shirt.length), inner: r(PALETTE.shirt.length), pants: r(PALETTE.pants.length), top: r(CLOTHES.top.length), bottom: r(CLOTHES.bottom.length),
    shoes: r(CLOTHES.shoes.length), shoeColor: r(PALETTE.shoes.length), earrings: r(3) === 0 ? 1 : 0, hatColor: r(PALETTE.hat.length + 1), hat: gear('hat'), glasses: gear('glasses'), face: gear('face') };
  applyLook();
});
$('ccRotL').addEventListener('click', () => { me.avatar.targetYaw += Math.PI / 4; });
$('ccRotR').addEventListener('click', () => { me.avatar.targetYaw -= Math.PI / 4; });
$('ccBack').addEventListener('click', () => { if (creatorMode === 'join') { $('creator').hidden = true; $('welcome').hidden = false; } else $('creatorForm').requestSubmit(); });
$('nameInput').addEventListener('input', (e) => { me.avatar.setName(e.target.value.trim().slice(0, 16) || 'You'); });

/** mode 'join' (new player) or 'edit'; tab picks where to start: the mirror opens on hair, the wardrobe on clothes. */
function openCreator(mode, tab, from) {
  creatorMode = mode;
  ccTraits = [...me.traits];
  if (tab === 'traits') { ccTab = 'traits'; ccSub = 'habits'; } else if (tab === 'body') { ccTab = 'hair'; ccSub = 'style'; } else if (tab) { ccTab = 'clothes'; ccSub = 'tops'; }
  creatorOpen = true;
  closeMenu();
  $('creator').hidden = false;
  $('hud').hidden = true;
  $('roomField').hidden = mode !== 'join';
  $('creatorTitle').textContent = 'Character';
  $('ccBack').style.visibility = 'visible';
  $('codeBtn').hidden = mode !== 'join';
  goLabel();
  me.avatar.targetYaw = 0;
  if (from) {
    // turn away from the mirror/wardrobe and swing the camera round in front, so the furniture isn't in the way
    const p = me.avatar.root.position, yaw = Math.atan2(p.x - from.x, p.z - from.z);
    me.avatar.targetYaw = yaw;
    const off = camera.position.clone().sub(controls.target), flat = Math.hypot(off.x, off.z);
    camera.position.set(controls.target.x + Math.sin(yaw) * flat, camera.position.y, controls.target.z + Math.cos(yaw) * flat);
  }
  $('nameInput').value = me.name;
  buildShop();
  zoomTo(3.6);
}
function closeCreator() {
  creatorOpen = false;
  dropToast(TRAITS_HINT); // (it was about the creator: not once you've moved in)
  $('creator').hidden = true;
  $('welcome').hidden = true;
  $('hud').hidden = false;
  camera.clearViewOffset();
  // Back to the game's usual angle over your character: the creator swings the camera low and side-on (and you may
  // have spun it), which looked odd as your very first view of the house
  const p = me.avatar.root.position, dist = camera.position.distanceTo(controls.target);
  controls.target.set(p.x, myLevel() * LEVEL_H + 0.5, p.z);
  camera.position.copy(controls.target).add(new THREE.Vector3(2, 7, 9).setLength(dist));
  syncCam();
  zoomTo(vw() < vh() ? 17 : 11); // phones in portrait need to be further out
}
$('creatorForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('nameInput').value.trim().slice(0, 16);
  if (!name) { $('nameInput').focus(); toast('Pick a name first'); return; }
  if (traitsNext()) { // (new players only: everyone else walks straight in)
    askedTraits = true; ccTab = 'traits'; ccSub = 'habits'; renderCreator();
    toast(TRAITS_HINT, 4500); return;
  }
  const cost = therapy();
  if (cost > me.money) { toast(`Changing who you are takes 🪙${cost} of therapy. You have 🪙${me.money}.`, 3500); ccTraits = [...me.traits]; renderCreator(); return; }
  if (cost) addMoney(-cost, 'A whole new you. The therapist needs a lie down.');
  me.freeTraits = Math.min(TRAIT_MAX, me.freeTraits + newTraits()); me.traits = [...ccTraits];
  me.name = name; me.avatar.setName(name);
  saveProfile();
  const wasJoin = creatorMode === 'join';
  if (wasJoin) { // the free pick: keep what you're wearing
    for (const k of Object.keys(ACCESSORIES)) {
      const i = me.look[k] ?? 0;
      if (!ownsGear(k, i)) { if (freePick(k, i)) me.owned.push(k + i); else me.look[k] = 0; }
    }
    saveProfile();
  }
  closeCreator();
  if (wasJoin) {
    me.avatar.targetYaw = Math.PI; // turn toward the house
    room = ($('roomInput').value || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || homeLot();
    history.replaceState(null, '', `?lot=${encodeURIComponent(room)}`);
    startNetwork();
    Promise.resolve(loadHouse()).finally(() => requestAnimationFrame(splashDone)); // (gone once the house is there)
    cloudSave();
    // (no "Welcome to the neighborhood" every launch: new players get Officer Dunk, everyone else knows where they are)
    const nudge = () => { if (cutscene || screenBusy() || event || build.active || document.body.classList.contains('intro')) { setTimeout(nudge, 30000); return; } maybeNudge(); };
    setTimeout(nudge, 600000); // (once they've played a while, and when nothing else is up: put it on your Home Screen?)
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
    pos: [r2(p.x), r2(p.y), r2(p.z)], yaw: r2(a.targetYaw), anim: a.anim, act: a.act, dr: r2(a.drunk || 0), fx: a.fx || null, md: a.mood,
    path: a.path.map(v => (v.y ? [r2(v.x), r2(v.z), r2(v.y)] : [r2(v.x), r2(v.z)])),
  };
}

function addRemote(id, name, look) {
  const av = new Avatar(id, String(name || 'Neighbor').slice(0, 16), look);
  av.root.position.copy(tileCenter(OX + 6, OZ + 17));
  scene.add(av.root);
  const r = { id, avatar: av, lastState: null, pid: 'x' + id.replace(/[^a-z0-9]/g, '').slice(0, 14) };
  remotes.set(id, r);
  if (pending.has(id)) { applyState(r, pending.get(id)); pending.delete(id); }
  return r;
}
const pending = new Map();
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const vec = (a) => new THREE.Vector3(num(a?.[0]), num(a?.[1]), num(a?.[2]));
const path2 = (arr) => (Array.isArray(arr) ? arr.slice(0, 200).map(p => new THREE.Vector3(num(p?.[0]), Math.min(20, Math.max(0, num(p?.[2]))), num(p?.[1]))) : []);
const ANIMS = new Set(['idle', 'walk', 'run', 'away', 'sit', 'lounge', 'sitwork', 'sleep', 'use', 'read', 'dance', 'shower', 'wave', 'chat', 'hug',
  'twerk', 'fart', 'slap', 'kiss', 'woohoo', 'cry', 'flex']);
const safeAnim = (a) => (ANIMS.has(a) ? a : 'idle');
ACTION_ICONS.work = '💼';
const safeAct = (a) => (typeof a === 'string' && ACTION_ICONS[a] ? a : null);

function applyState(r, s) {
  const av = r.avatar;
  av.mood = ['smile', 'sad', 'deadpan'].includes(s.md) ? s.md : 'deadpan'; // (their face: see avatar.js)
  const pts = path2(s.path);
  if (pts.length) {
    av.root.position.copy(vec(s.pos));
    av.setPath(pts);
  } else {
    const act = safeAct(s.act);
    av.setPose(vec(s.pos), num(s.yaw), safeAnim(s.anim), act, act ? ACTION_ICONS[act] : null);
  }
}

const BUILD_ONLY = new Set(['tile', 'walls', 'land', 'roof', 'reset']);
/** Does this player (a remote, or me with no argument) live in the house we're in? Places that aren't anyone's home are fair game. */
function livesHere(r) {
  if (!room.startsWith('home-')) return true;
  if (!r) return room === homeLot() || room === ownLot();
  return room === 'home-' + r.pid || r.home === room;
}
function onMessage(ev, m) {
  if (fixedLot() && (ev === 'build' || ev === 'layout')) return;
  // Only the people who live in a house build in it (visitors' messes, gifts, cleaning and repairs still count)
  if (ev === 'build' && (m.bm || BUILD_ONLY.has(m.op)) && !(remotes.has(m.id) && livesHere(remotes.get(m.id)))) return;
  if (ev === 'build') { if (applyOp(m)) { world.rev = Math.max(world.rev, num(m.rev)); if (livesHere()) scheduleSave(); else cacheLayout(); } return; } // (what visitors do, saved by whoever lives here)
  if (ev === 'layout') {
    const l = sanitizeLayout(m.layout);
    if (l && l.rev > world.rev) { world.setLayout(l); afterLayoutChange(); cacheLayout(); }
    return;
  }
  const r = remotes.get(m.id);
  if (!r) { if (ev === 'state') pending.set(m.id, m); return; }
  const av = r.avatar;
  switch (ev) {
    case 'move': {
      const from = new THREE.Vector3(num(m.from?.[0]), Math.min(20, Math.max(0, num(m.from?.[2]))), num(m.from?.[1]));
      if (from.distanceTo(av.root.position) > 1.2) av.root.position.copy(from);
      av.setPath(path2(m.path));
      break;
    }
    case 'pose': {
      const act = safeAct(m.act);
      av.setPose(vec(m.pos), num(m.yaw), safeAnim(m.anim), act, act ? ACTION_ICONS[act] : null);
      av.hold(m.hold === 'mug' || m.hold === 'joint' ? m.hold : null, 120);
      if (m.fx !== undefined) av.setFx(m.fx);
      av.drunk = Math.min(1, Math.max(0, num(m.dr)));
      break;
    }
    case 'state': {
      if (m.fx !== undefined) av.setFx(m.fx);
      av.drunk = Math.min(1, Math.max(0, num(m.dr)));
      if (av.moving && !(m.path?.length)) {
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
      sound.play('blip');
      if (av.root.position.distanceTo(me.avatar.root.position) < 6) me.needs.social = clampNeed(me.needs.social + 2);
      break;
    }
    case 'party': { // only whoever owns the house can have one
      if (room !== 'home-' + r.pid) break;
      const left = Math.max(0, Math.min(PARTY_MS, num(m.left)));
      if (left && !party.on) { party.start(left, false); toast(`🎉 ${av.name} is having a party!`, 3500); }
      else if (party.on) party.until = performance.now() + left;
      break;
    }
    case 'social': onSocial(r, m); break;
    case 'sim': applySim(r, m); break;
    case 'pev': case 'npcsay': if (r.id === simLeader) (ev === 'pev' ? remotePetEvent : remoteSay)(m); break;
    case 'pact': case 'npchold': case 'npcleave': case 'npcvisit': if (leading()) leaderGets(ev, m); break;
    case 'round': {
      const now = performance.now(); if (now < (r.roundAt || 0) || me.work || creatorOpen) break;
      r.roundAt = now + 15000;
      me.needs.fun = clampNeed(me.needs.fun + 10); drinkUp(8); me.avatar.hold('mug', 60);
      bumpRel(r.pid, av.name, { f: 4 }); toast(`🍻 ${av.name} bought everybody a round!`, 3500);
      break;
    }
    case 'ask': if (m.to === myId) onAsk(r, m.kind); break;
    case 'rs': if (m.to === myId && m.s === 'ex') gotDumped(r.pid, av.name); break;
    case 'hs': if (m.to === myId && me.shared?.pid === r.pid && String(m.lot || '') !== me.shared.lot) moveOut('them'); break;
    case 'answer': {
      if (m.to !== myId) break;
      const def = SOCIAL[m.kind]; if (!def?.ask) break;
      if (m.yes) doSocial(r, m.kind, true);
      else { bumpRel(r.pid, av.name, { r: -2 }); toast(`${av.name}: "${def.no}" 💔`, 3500); av.showBubble('🙅', 2500); }
      break;
    }
    case 'think': {
      const text = String(m.text || '').slice(0, 90);
      if (text) av.showBubble(text, 4500, true);
      break;
    }
    case 'aoe': {
      const def = SELF_ACTIONS.find(a => a.id === m.kind && a.aoe); if (!def) break;
      av.showBubble(def.icon, 2500);
      if (av.root.position.distanceTo(me.avatar.root.position) < 4.5 && !me.work) {
        for (const [k, v] of Object.entries(def.aoe.recv)) me.needs[k] = clampNeed(me.needs[k] + v);
        toast(`${av.name} ${def.aoe.msg}`, 3000);
      }
      break;
    }
  }
}

function onPresence(list) {
  const ids = new Set(list.map(p => p.id));
  for (const [id, r] of remotes) {
    if (!ids.has(id)) { sound.stop(id); r.avatar.leave(scene); remotes.delete(id); }
  }
  for (const p of list) {
    const r = remotes.get(p.id);
    if (!r) {
      const nr = addRemote(p.id, p.name, p.look);
      nr.traits = sanitizeTraits(p.traits);
      if (PID_RE.test(p.pid || '')) nr.pid = p.pid;
      nr.home = typeof p.home === 'string' ? p.home.slice(0, 40) : ''; nr.since = num(p.since, LATE);
      nr.avatar.setTitle(trophyTitle(p.title));
      const rel = relOf(me.rels, nr.pid);
      if (rel.s === 'ex') setTimeout(() => remotes.get(nr.id) === nr && net.send('rs', { to: nr.id, s: 'ex' }), 2000); // (in case they missed the breakup)
      if (TOGETHER.includes(rel.s)) setTimeout(() => remotes.get(nr.id) === nr && net.send('hs', { to: nr.id, lot: me.shared?.pid === nr.pid ? me.shared.lot : '' }), 2200); // (or moving out)
    } else {
      r.traits = sanitizeTraits(p.traits);
      if (PID_RE.test(p.pid || '')) r.pid = p.pid;
      r.home = typeof p.home === 'string' ? p.home.slice(0, 40) : ''; r.since = num(p.since, LATE);
      r.avatar.setTitle(trophyTitle(p.title));
      const nm = String(p.name || 'Neighbor').slice(0, 16);
      if (nm !== r.avatar.name) r.avatar.setName(nm);
      if (JSON.stringify(sanitizeLook(p.look)) !== JSON.stringify(r.avatar.look)) r.avatar.setLook(p.look);
    }
  }
  if (netState === 'online') setStatus('online');
}

// ----- notifications for players who aren't in the game (see push.js) -----
let awayTold = false;
/** Push to whoever of these isn't online right now (the server rate-limits each kind). */
function tellAway(pids, kind) {
  const away = pids.filter(p => p !== me.pid && !townList.some(t => t.pid === p));
  if (away.length && cloud !== 'missing') cloudSave().then(() => notifyAway(me.code, away, kind)); // (the server looks you up by your code)
}
function tellOnArrival() {
  tellAway(Object.keys(me.friends), 'online');
  if (room.startsWith('home-') && room !== homeLot()) tellAway([room.slice(5)], 'visit');
  refreshPush(net.ensureClient(SUPABASE_URL, SUPABASE_KEY), me.code).catch(() => {});
  // once you have a friend, mention the 🔔 (just the once)
  if (Object.keys(me.friends).length && !localStorage.getItem('ll-push-nudge')) pushState().then(st => {
    if (st !== 'off') return;
    localStorage.setItem('ll-push-nudge', '1');
    toast('🔔 Want a ping when your friends come online or mess with your doorstep? ☰ Me → Notifications.', 6000);
  }).catch(() => {});
}

// ----- visits: who played and for how long (the `visits` table; just your pid, name, phone or not and the version) -----
// A ping a minute while the game is on screen; away for more than 5 minutes and coming back starts a new visit.
let visitId = null, visitLast = 0, visitTimer = 0;
function visitPing(leaving = false) {
  if (location.hostname === 'localhost' || (document.hidden && !leaving)) return;
  if (!visitId || Date.now() - visitLast > 5 * 60000) visitId = crypto.randomUUID?.() || ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c => (c ^ Math.random() * 16 >> c / 4).toString(16));
  visitLast = Date.now();
  let ver = '?'; try { ver = (JSON.parse(localStorage.getItem('ll.files') || '{}')['js/main.js'] || '?').slice(0, 40); } catch { /* private mode */ }
  fetch(`${SUPABASE_URL}/rest/v1/rpc/visit_ping`, {
    method: 'POST', keepalive: true,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ v: visitId, p: me.pid, n: me.name || '', mob: matchMedia('(pointer: coarse)').matches, ver }),
  }).catch(() => {});
}
function startVisits() {
  if (visitTimer) return;
  visitPing(); visitTimer = setInterval(visitPing, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { visitPing(); return; }
    if (visitId && Date.now() - visitLast > 15000) visitPing(true); // (the last stretch before you left counts too)
  });
}

function startNetwork() {
  startVisits();
  net.joinTown({
    url: SUPABASE_URL, key: SUPABASE_KEY, id: myId,
    me: () => ({ pid: me.pid, name: me.name, room }),
    on: {
      sync: (list) => {
        townList = list.filter(p => PID_RE.test(p.pid || '')).map(p => ({ pid: p.pid, name: String(p.name || '').slice(0, 16), room: String(p.room || '').slice(0, 24) }));
        // keep friends' names fresh
        for (const p of townList) if (me.friends[p.pid] && p.name && me.friends[p.pid].n !== p.name) me.friends[p.pid].n = p.name;
        if (!$('mapPanel').hidden) renderMap();
        if (!awayTold) { awayTold = true; setTimeout(tellOnArrival, 8000); } // (once everyone's presence has come in)
      },
      friend: onFriendMsg,
    },
  });
  roomSince = Date.now(); // (whoever's been in longest runs the pets and people: see "shared houses")
  net.connect({
    url: SUPABASE_URL, key: SUPABASE_KEY, room, id: myId,
    profile: () => ({ name: me.name, look: me.look, pid: me.pid, title: me.trophies.title, traits: me.traits, home: homeLot(), since: roomSince }),
    on: {
      status: (s) => {
        netState = s; setStatus(s);
        if (s === 'online') net.send('state', myState());
        if (s === 'offline') toast("Couldn't reach the server — playing solo");
      },
      message: onMessage,
      presence: onPresence,
      joined: () => {
        net.send('state', myState());
        if (party.on && party.host) tellParty();
        // Newcomers get the house from whoever has the newest version
        if (world.rev > 0) net.send('layout', { layout: world.getLayout() });
      },
    },
  });
}
// Where you are, now and then (in case one went missing): only if it changed, or every 12 s
let stateSent = '', stateSentAt = 0;
setInterval(() => {
  if (netState !== 'online' || !remotes.size) return;
  const s = myState(), key = JSON.stringify(s), now = performance.now();
  if (key === stateSent && now - stateSentAt < 12000) return;
  net.send('state', s); stateSent = key; stateSentAt = now;
}, 4000);

// ----- shared houses: the pets and people in them -----
// Everyone in a house sees the same pets, passers-by and guests. One player's game runs them and sends where they all
// are a few times a second ('sim'); the others show that, and ask it when they do something to them (pet the dog,
// invite someone in, throw a guest out). It's whoever's been in the house longest (everyone knows when everyone came
// in, so everyone agrees), so someone walking in sees the house as it is rather than resetting it to theirs. If they
// go quiet (phone locked, signal gone), the next longest takes over from where things are.
const SIM_MS = 500, SIM_KEEP = 2500, QUIET_MS = 4000; // (realtime messages are counted: 2 a second at most, and none when nothing moves)
let simSent = '', simSentAt = 0;
const PET_STATES = new Set(['idle', 'walk', 'stare', 'purr', 'groom', 'knock', 'beg', 'litter', 'eat', 'dig', 'rummage', 'hump', 'nap', 'perch', 'talk']);
const NPC_DEFS = new Map([...LOCALS, POSTIE, ...CRASHERS, COP, CUSTOMS, { ...LANDLADY, lines: LANDLADY.hi }, ...VISITORS, ...EXTRAS].map(d => [d.id, d])); // (Sheila comes round from the pub, too)
let simLeader = myId, simSince = 0, simNext = 0, wasLeading = true, lastSimTick = 0;
const leading = () => simLeader === myId;
const LATE = 9e15; // (an old version that doesn't say when it came in: never picked)
function leaderId() {
  if (netState !== 'online') return myId;
  const now = performance.now();
  const c = [[myId, me.avatar.anim === 'away' ? 0 : 1, roomSince],
    ...[...remotes.values()].filter(r => r.avatar.anim !== 'away' && !(r.simQuiet > now)).map(r => [r.id, 1, Math.min(LATE, num(r.since, LATE))])];
  c.sort((a, b) => (b[1] - a[1]) || (a[2] - b[2]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return c[0][0];
}
function simTick() {
  const now = performance.now();
  // this game wasn't running for a while (phone locked): what it has is stale, so it comes back in as if new
  if (lastSimTick && now - lastSimTick > 12000) { roomSince = Date.now(); net.retrack(); }
  lastSimTick = now;
  const id = leaderId();
  if (id !== simLeader) { simLeader = id; simSince = now; }
  if (!leading()) { // haven't heard from them: they're not running it after all (or they're on an old version)
    const r = remotes.get(simLeader);
    if (!r || now - Math.max(simSince, r.simAt || 0) > QUIET_MS) { if (r) r.simQuiet = now + 30000; simLeader = leaderId(); simSince = now; }
  }
  const lead = leading();
  if (lead !== wasLeading) {
    wasLeading = lead; neighbors.follow = party.follow = !lead;
    if (lead) { for (const p of allPets()) p.lead(); neighbors.lead(); party.lead(); }
  }
  if (lead && netState === 'online' && remotes.size && now > simNext) {
    simNext = now + SIM_MS;
    const p = {}; for (const q of allPets()) p[petKey(q)] = q.snapshot();
    const msg = { p, f: petsState.food, lt: petsState.litter, n: neighbors.snapshot(), g: party.snapshot() }, key = JSON.stringify(msg);
    // only what changed (a sleeping cat and an empty street cost nothing), and now and then anyway: that's how the
    // others know this game is still running them (QUIET_MS)
    if (key !== simSent || now - simSentAt > SIM_KEEP) { net.send('sim', msg); simSent = key; simSentAt = now; }
  }
}
const clampN = (v, a, b) => Math.min(b, Math.max(a, num(v)));
/** Walk (or jump, if it's far) a non-player to where the other game has them. */
function steer(av, at, yaw, anim) {
  const p = av.root.position, d = Math.hypot(at.x - p.x, at.z - p.z);
  if (d > 4 || Math.abs(at.y - p.y) > 1.5) { av.setPose(at, yaw, anim); return; }
  if (d > 0.08) {
    av.path = [at]; av.speed = Math.max(1.2, d * 3);
    av.onArrive = () => { av.anim = anim; av.targetYaw = yaw; };
    av.anim = anim === 'run' ? 'run' : 'walk';
  } else if (!av.path.length) { av.anim = anim; av.targetYaw = yaw; }
}
function applySim(r, m) {
  const now = performance.now();
  r.simAt = now; r.simQuiet = 0;
  simTick();
  if (simLeader !== r.id || !m || typeof m !== 'object') return;
  // the pets
  for (const q of allPets()) {
    const s = m.p?.[petKey(q)];
    if (!Array.isArray(s)) continue;
    q.net = { x: clampN(s[0], -80, 80), z: clampN(s[1], -80, 80), y: clampN(s[2], 0, 3), yaw: num(s[3]), st: PET_STATES.has(s[4]) ? s[4] : 'idle', fast: !!s[5], h: clampN(s[6], 0, 100), on: typeof s[7] === 'string' ? s[7].slice(0, 40) : '' };
  }
  const f = clampN(m.f, 0, 8) | 0, lt = clampN(m.lt, 0, 99) | 0;
  if (f !== petsState.food || lt !== petsState.litter) { petsState.food = f; petsState.litter = lt; savePetsState(); }
  // the people: passers-by, then guests
  const at = (s) => new THREE.Vector3(clampN(s[1], -80, 80), clampN(s[2], 0, 20), clampN(s[3], -80, 80));
  const seen = new Set();
  for (const s of (Array.isArray(m.n) ? m.n : []).slice(0, 12)) {
    const def = Array.isArray(s) && NPC_DEFS.get(s[0]);
    if (!def || party.has(def.id) || seen.has(def.id)) continue;
    seen.add(def.id);
    let w = neighbors.get(def.id);
    if (!w) w = neighbors.puppet(def, at(s));
    else if (!w.puppet) { w.puppet = true; w.state = 'puppet'; w.onDone = null; w.postie = null; }
    if (!(w.heldUntil > now)) steer(w.av, at(s), num(s[4]), safeAnim(s[5]));
  }
  for (const w of [...neighbors.walkers.values()]) if (!seen.has(w.def.id)) { w.onDone = null; neighbors.remove(w); }
  seen.clear();
  for (const s of (Array.isArray(m.g) ? m.g : []).slice(0, 16)) {
    const def = Array.isArray(s) && NPC_DEFS.get(s[0]);
    if (!def || neighbors.get(def.id) || seen.has(def.id)) continue;
    seen.add(def.id);
    let g = party.get(def.id);
    if (!g) g = party.puppet(def, at(s));
    else if (!g.puppet) { g.puppet = true; g.state = 'act'; g.until = Infinity; }
    if (!(g.heldUntil > now)) steer(g.av, at(s), num(s[4]), safeAnim(s[5]));
    g.av.hold(s[6] ? 'mug' : null, 120); g.av.drunk = clampN(s[7], 0, 1);
  }
  for (const g of [...party.guests.values()]) if (!seen.has(g.def.id)) party.remove(g);
}
/** Something a pet did, in the game running them. */
function remotePetEvent(m) {
  const pet = petByKey(String(m.p || '')), kind = String(m.k || '');
  if (!pet || !['poop', 'litter', 'knock', 'hump', 'rummage', 'dig', 'zoomies', 'bark', 'hungry', 'squawk'].includes(kind)) return;
  const it = kind === 'squawk' ? String(m.it || '').slice(0, 80) : world.items.get(String(m.it || ''));
  if (['knock', 'hump', 'rummage'].includes(kind) && !it) return;
  petEvent(kind, pet, it, true);
  if (kind === 'poop' && room === homeLot() && !livesHere(remotes.get(simLeader))) { // (their game can't put things in your house)
    const firstHere = [...remotes.values()].filter(r => livesHere(r) && r.avatar.anim !== 'away').every(r => r.id > myId);
    if (firstHere) setTimeout(() => { const [x, z] = pet.tile; dropMess('poop', x, z); }, 3000);
  }
}
/** Something a passer-by or guest said, in the game running them. */
function remoteSay(m) {
  const id = String(m.w || ''), text = String(m.t || '').slice(0, 200);
  const av = (m.g ? party.get(id) : neighbors.get(id))?.av;
  if (av && text) av.showBubble(text, clampN(m.ms, 500, 20000), !!m.x);
}
/** Another player did something to the pets or people this game runs. */
function leaderGets(ev, m) {
  const id = String(m.w || ''), now = performance.now();
  if (ev === 'pact') {
    const kind = String(m.k || ''); if (!PET_KINDS.has(kind)) return;
    const p = petByKey(String(m.p || ''));
    if (!p && kind !== 'fill' && kind !== 'scoop') return;
    const by = { root: { position: new THREE.Vector3(clampN(m.at?.[0], -80, 80), 0, clampN(m.at?.[1], -80, 80)) } };
    petEffect(p, kind, by, { how: ['purr', 'hiss', 'bite'].includes(m.how) ? m.how : null, word: String(m.w || '').slice(0, 60) });
  } else if (ev === 'npchold') {
    const ms = clampN(m.ms, 0, 30000);
    if (m.g) party.hold(id, ms);
    else { const w = neighbors.hold(id); if (w) w.until = now + ms; }
  } else if (ev === 'npcleave') { const g = party.get(id); if (g) party.leave(g); }
  else if (ev === 'npcvisit') inviteIn(id);
}
Object.assign(neighbors.opts, {
  said: (id, t, ms, x) => { if (leading() && netState === 'online' && remotes.size) net.send('npcsay', { w: id, t: String(t).slice(0, 200), ms, x: x ? 1 : 0 }); },
  held: (id, ms) => net.send('npchold', { w: id, ms }),
});
Object.assign(party.opts, {
  said: (id, t, ms, x) => { if (leading() && netState === 'online' && remotes.size) net.send('npcsay', { w: id, g: 1, t: String(t).slice(0, 200), ms, x: x ? 1 : 0 }); },
  held: (id, ms) => net.send('npchold', { w: id, g: 1, ms }),
  kicked: (id) => net.send('npcleave', { w: id }),
});
setInterval(saveProfile, 5000);
setInterval(() => { if (netState !== 'solo' || cloud === 'ok') cloudSave(); }, 20000);
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveProfile(); cloudSave(); } });

// ---------------------------------------------------------------------------
// Camera follow & zoom
// ---------------------------------------------------------------------------
let zoomGoal = null;
function zoomTo(d) { zoomGoal = d; }
const followTarget = new THREE.Vector3();
/** Camera gestures for play mode, free camera or following you. Mouse: left drag pans when free. */
function setPlayControls(free) {
  controls.enablePan = free; controls.screenSpacePanning = false;
  // free: one finger moves the camera; following: one finger turns it. Two fingers pinch (and move, when free),
  // and a two-finger twist turns the view (see below).
  controls.touches = { ONE: free ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.mouseButtons = free ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE } // (middle drag moves it too, like the Sims)
    : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
}
// Two-finger twist, like a map app: turning your fingers turns the view by the same angle. (OrbitControls'
// own two-finger rotate follows where the fingers move, not their angle, which feels wonky.) Small wobbles
// while pinching are ignored until the twist passes a few degrees.
const twist = { pts: new Map(), last: null, sum: 0 };
const twistAngle = () => { const [a, b] = [...twist.pts.values()]; return Math.atan2(b.y - a.y, b.x - a.x); };
function twistOn() { return !build.active && !creatorOpen && !me.work; }
const freeCam = () => !follow && !build.active && !creatorOpen && !me.work;
// The camera you move by hand (below): the free camera, and build mode too (walls are drawn with taps there).
const handCam = () => freeCam() || (build.active && !creatorOpen && !me.work);

// Free camera, by hand (like a map): the spot of ground you put a finger on stays under that finger. Two fingers
// pinch, twist and move around the point between them. (OrbitControls only does this loosely, so it's switched
// off for these drags; it still does the follow camera, build mode and the mouse wheel / right button.)
const grab = { pts: new Map(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hist: [], glide: new THREE.Vector3(), ease: 5, pinchEnd: -Infinity, two: null, start: null };
/** One-finger drags: how far the camera moved, and when (for the glide after a quick flick). */
function grabStep(prev, now) {
  // Fingers never lift at quite the same moment: the one left over after a pinch isn't a drag (or a flick) yet
  if (now.length === 1 && performance.now() - grab.pinchEnd < 200) { grab.hist = []; return; }
  const before = camera.position.clone();
  grabMove(prev, now);
  if (now.length !== 1) { grab.hist.length = 0; return; }
  const t = performance.now();
  grab.hist.push({ t, x: camera.position.x - before.x, z: camera.position.z - before.z });
  while (grab.hist.length && t - grab.hist[0].t > 100) grab.hist.shift();
}
/** Let go: carry on at the speed the finger had (not if it was held still first), easing to a stop. */
function startGlide() {
  const h = grab.hist, t = performance.now();
  grab.hist = [];
  if (h.length < 2 || t - h[h.length - 1].t > 60) return;
  const span = Math.max(h[h.length - 1].t - h[0].t, 8) / 1000, moves = h.slice(1); // (the first one happened before the span)
  grab.glide.set(moves.reduce((n, m) => n + m.x, 0) / span, 0, moves.reduce((n, m) => n + m.z, 0) / span);
  const v = grab.glide.length();
  if (v < 1.5) { grab.glide.set(0, 0, 0); return; } // (a slow drag just stops)
  grab.ease = Math.max(3.5, v / GLIDE_MAX); // faster flicks brake harder, so none goes further than GLIDE_MAX
}
const GLIDE_MAX = 4.5; // metres
/** Each frame: the glide, its speed fading smoothly to nothing (the same at any frame rate). */
function updateGlide(dt) {
  if (!grab.glide.lengthSq()) return;
  if (!handCam() || grab.pts.size) { grab.glide.set(0, 0, 0); return; }
  const left = Math.exp(-dt * grab.ease), step = (1 - left) / grab.ease;
  camera.position.addScaledVector(grab.glide, step); controls.target.addScaledVector(grab.glide, step);
  grab.glide.multiplyScalar(left);
  if (grab.glide.length() < 0.02) grab.glide.set(0, 0, 0);
}
function groundAt(x, y) {
  castFrom(x, y);
  const p = raycaster.ray.intersectPlane(grab.plane, new THREE.Vector3());
  return p && p.distanceTo(camera.position) < 80 ? p : null; // (not out at the horizon)
}
function syncCam() { camera.lookAt(controls.target); camera.updateMatrixWorld(); }
function grabMove(prev, now) {
  const h = viewLevel() * LEVEL_H; // the floor you're looking at
  grab.plane.constant = -h;
  syncCam();
  // Ground points under the fingers before (A) and now (B), with the camera as it is. Moving the whole camera
  // by the turn + zoom + shift of the ground that takes B to A puts A under the fingers exactly (it maps the
  // ground to itself, so rays and where they land move together). Worked out as complex numbers x + iz.
  const A = prev.map(p => groundAt(p.x, p.y)), B = now.map(p => groundAt(p.x, p.y));
  if (A.some(v => !v) || B.some(v => !v)) return;
  let ar = 1, ai = 0; // a: turn and zoom (1 = none)
  if (now.length === 2) {
    const ux = A[1].x - A[0].x, uz = A[1].z - A[0].z, vx = B[1].x - B[0].x, vz = B[1].z - B[0].z, vv = vx * vx + vz * vz;
    if (vv < 0.01) return;
    ar = (ux * vx + uz * vz) / vv; ai = (uz * vx - ux * vz) / vv; // a = (A1 - A0) / (B1 - B0)
    // keep the zoom within limits (the camera is |a| times as far after)
    const m = Math.hypot(ar, ai), dist = camera.position.distanceTo(controls.target);
    const k = THREE.MathUtils.clamp(dist * m, controls.minDistance, controls.maxDistance) / (dist * m);
    ar *= k; ai *= k;
  }
  // b = A - a·B, about the middle of the fingers (exact for one finger, and for two when the zoom wasn't capped)
  const n = now.length, bx0 = B.reduce((t, v) => t + v.x, 0) / n, bz0 = B.reduce((t, v) => t + v.z, 0) / n;
  const ax0 = A.reduce((t, v) => t + v.x, 0) / n, az0 = A.reduce((t, v) => t + v.z, 0) / n;
  const bx = ax0 - (ar * bx0 - ai * bz0), bz = az0 - (ar * bz0 + ai * bx0), m = Math.hypot(ar, ai);
  for (const v of [camera.position, controls.target]) {
    const x = v.x, z = v.z;
    v.set(ar * x - ai * z + bx, h + (v.y - h) * m, ar * z + ai * x + bz);
  }
  // put the point the camera orbits back at its usual height by sliding it along the line of sight (which
  // changes nothing on screen, so nothing eases afterwards and drifts under the fingers)
  const dir = controls.target.clone().sub(camera.position);
  if (dir.y < -1e-3) controls.target.copy(camera.position).addScaledVector(dir, (h + 0.5 - camera.position.y) / dir.y);
  syncCam();
}
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!handCam() || !(e.pointerType === 'touch' || e.button === 0)) return;
  grab.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  grab.glide.set(0, 0, 0); grab.hist = []; // (touching again catches it)
  if (grab.pts.size === 1) grab.pinchEnd = -Infinity; // a fresh touch
  if (grab.pts.size === 2) { grab.two = null; grab.start = [...grab.pts.values()].map(p => ({ ...p })); } // (not decided yet: see twoFingers)
  try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* ignore */ } // (still ours if it slides onto a button)
  controls.enabled = false;
}, true);
renderer.domElement.addEventListener('pointermove', (e) => {
  const p = grab.pts.get(e.pointerId); if (!p) return;
  const ids = [...grab.pts.keys()].slice(0, 2);
  const prev = ids.map(id => ({ ...grab.pts.get(id) }));
  p.x = e.clientX; p.y = e.clientY;
  if (!handCam()) return;
  const now = ids.map(id => grab.pts.get(id));
  if (now.length === 2 && twoFingers(prev, now)) return;
  grabStep(prev, now);
}, true);
/**
 * Two fingers sliding up or down together tilt the free camera (like a map app): up looks out towards the
 * horizon, down looks down from above. Anything else (pinch, twist, moving about) is a grab. Which one it is
 * gets decided once the fingers have moved a little, and stays that way until one lifts. True = it tilted.
 */
function twoFingers(prev, now) {
  if (!grab.two) {
    const d = now.map((p, i) => ({ x: p.x - grab.start[i].x, y: p.y - grab.start[i].y }));
    const len = d.map(v => Math.hypot(v.x, v.y)), moved = Math.max(...len);
    if (moved < 10 || (Math.min(...len) < 6 && moved < 30)) return true; // (too early to tell, or only one finger's moved so far: each finger moves in its own event)
    const gap = (q) => Math.hypot(q[1].x - q[0].x, q[1].y - q[0].y), squeeze = Math.abs(gap(now) - gap(grab.start));
    const upDown = d.every(v => Math.abs(v.y) > Math.abs(v.x) * 1.4) && Math.sign(d[0].y) === Math.sign(d[1].y) && squeeze < moved * 0.5;
    grab.two = upDown ? 'tilt' : 'grab';
    if (!upDown) return false;
  }
  if (grab.two !== 'tilt') return false;
  const dy = (now[0].y - prev[0].y + now[1].y - prev[1].y) / 2;
  const off = camera.position.clone().sub(controls.target), sph = new THREE.Spherical().setFromVector3(off);
  sph.phi = THREE.MathUtils.clamp(sph.phi - dy * 0.006, controls.minPolarAngle, controls.maxPolarAngle);
  camera.position.copy(controls.target).add(off.setFromSpherical(sph));
  syncCam();
  return true;
}
for (const ev of ['pointerup', 'pointercancel']) renderer.domElement.addEventListener(ev, (e) => {
  const p = grab.pts.get(e.pointerId); if (!p) return;
  // the last bit of a quick flick (between the last move and letting go) still counts
  if (ev === 'pointerup' && handCam() && grab.two !== 'tilt' && (p.x !== e.clientX || p.y !== e.clientY)) {
    const ids = [...grab.pts.keys()].slice(0, 2), prev = ids.map(id => ({ ...grab.pts.get(id) }));
    p.x = e.clientX; p.y = e.clientY;
    grabStep(prev, ids.map(id => grab.pts.get(id)));
  }
  const last = grab.pts.size === 1;
  grab.pts.delete(e.pointerId); grab.two = null;
  if (grab.pts.size === 1) { grab.pinchEnd = performance.now(); grab.hist = []; }
  if (!grab.pts.size) { controls.enabled = true; if (last && ev === 'pointerup' && handCam()) startGlide(); else grab.hist = []; }
}, true);

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  twist.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  twist.last = twist.pts.size === 2 ? twistAngle() : null; twist.sum = 0;
}, true);
renderer.domElement.addEventListener('pointermove', (e) => {
  const p = twist.pts.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (twist.pts.size !== 2 || twist.last === null || grab.pts.size) return; // (the free camera twists by hand above)
  const a = twistAngle();
  let d = a - twist.last; d = Math.atan2(Math.sin(d), Math.cos(d)); // wrap to -π..π
  twist.last = a;
  if (!twistOn()) return;
  if (Math.abs(twist.sum) < 0.12) { twist.sum += d; if (Math.abs(twist.sum) < 0.12) return; d = twist.sum; }
  const off = camera.position.clone().sub(controls.target).applyAxisAngle(THREE.Object3D.DEFAULT_UP, d);
  camera.position.copy(controls.target).add(off);
}, true);
for (const ev of ['pointerup', 'pointercancel']) renderer.domElement.addEventListener(ev, (e) => {
  twist.pts.delete(e.pointerId); twist.last = null; twist.sum = 0;
}, true);
// PC: WASD and the arrow keys slide the camera over the ground (whichever way it's facing), like dragging it;
// , and . turn it round (like the Sims), as long as they're held
const panKeys = new Set(), TURN_KEYS = { Comma: 1, Period: -1 };
const PAN_DIRS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
addEventListener('keydown', (e) => {
  if (!(PAN_DIRS[e.code] || TURN_KEYS[e.code]) || e.ctrlKey || e.metaKey || e.altKey || typing()) return;
  panKeys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => panKeys.delete(e.code));
// More PC shortcuts, like the Sims: Page Up/Down floors, Home back to you, Tab follow/free camera, Z/X zoom,
// F1/F2/F3/F4 Live/Build/Map/Chat, M moves the picked piece in build mode
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || typing() || creatorOpen || e.repeat && !/^Key[ZX]$/.test(e.code)) return;
  const k = e.code, go = () => e.preventDefault();
  if (k === 'PageUp' || k === 'PageDown') {
    go(); const up = k === 'PageUp';
    if (build.active) { build.setLevel(build.level + (up ? 1 : -1)); return; }
    const n = world.levels.length;
    if (up) { if (roofView) return; if (viewLevel() >= n - 1) roofView = true; else pickedFloor = viewLevel() + 1; }
    else if (roofView) { roofView = false; pickedFloor = n - 1; }
    else pickedFloor = Math.max(0, viewLevel() - 1);
    if (pickedFloor === myLevel()) pickedFloor = null;
    localStorage.setItem('ll.roofView', roofView ? '1' : '0'); renderFloors();
  } else if (k === 'Home') {
    go(); const p = me.avatar.root.position, d = new THREE.Vector3(p.x - controls.target.x, 0, p.z - controls.target.z);
    controls.target.add(d); camera.position.add(d);
  } else if (k === 'Tab' && !build.active) {
    go(); $('floors').querySelector('.follow')?.click();
  } else if (k === 'KeyZ' || k === 'KeyX') {
    const d = zoomGoal ?? camera.position.distanceTo(controls.target);
    zoomTo(THREE.MathUtils.clamp(d * (k === 'KeyZ' ? 0.8 : 1.25), controls.minDistance, controls.maxDistance));
  } else if (k === 'F1') { go(); if (build.active) build.exit(); $('mapPanel').hidden = true; }
  else if (k === 'F2') { go(); $('mapPanel').hidden = true; if (!build.active) $('buildBtn').click(); }
  else if (k === 'F3') { go(); if (build.active) build.exit(); openMap(); }
  else if (k === 'F4') { go(); if (build.active) build.exit(); $('mapPanel').hidden = true; $('chatBtn').click(); }
  else if (k === 'KeyM' && build.active && build.selected) build.startMoving();
});
addEventListener('blur', () => panKeys.clear());
function keyPan(dt) {
  if (!panKeys.size || typing() || creatorOpen || me.work) return;
  let ax = 0, az = 0, turn = 0;
  for (const k of panKeys) { if (TURN_KEYS[k]) turn += TURN_KEYS[k]; else { ax += PAN_DIRS[k][0]; az += PAN_DIRS[k][1]; } }
  if (turn) { // (round the spot you're looking at: also with the camera following you)
    const off = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn * 1.8 * dt);
    camera.position.copy(controls.target).add(off);
  }
  if (!handCam()) return;
  if (!ax && !az) return;
  const fwd = controls.target.clone().sub(camera.position).setY(0).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const speed = Math.max(4, camera.position.distanceTo(controls.target) * 0.9) * dt; // (further out: faster)
  const move = fwd.multiplyScalar(az).add(right.multiplyScalar(ax)).normalize().multiplyScalar(speed);
  controls.target.add(move); camera.position.add(move);
}
function updateCamera(dt) {
  keyPan(dt);
  if (build.active) {
    // The free camera's gestures (see grab), kept over the lot
    updateGlide(dt);
    const t = controls.target;
    const cx = THREE.MathUtils.clamp(t.x, -W / 2, W / 2), cz = THREE.MathUtils.clamp(t.z, -H / 2, H / 2);
    const delta = new THREE.Vector3(cx - t.x, 0, cz - t.z);
    t.add(delta); camera.position.add(delta);
  } else if (follow || creatorOpen || me.work) {
    if (controls.enablePan) setPlayControls(false);
    const p = me.avatar.root.position;
    followTarget.set(p.x, myLevel() * LEVEL_H + (creatorOpen ? 0.85 : 0.5), p.z);
    const delta = followTarget.clone().sub(controls.target).multiplyScalar(1 - Math.exp(-dt * 6));
    controls.target.add(delta); camera.position.add(delta);
  } else {
    // Free camera: drag to pan (like build mode), kept near the lot, at the height of the floor you're looking at
    if (!controls.enablePan) setPlayControls(true);
    updateGlide(dt);
    const t = controls.target, m = 8;
    const delta = new THREE.Vector3(THREE.MathUtils.clamp(t.x, -W / 2 - m, W / 2 + m) - t.x, 0, THREE.MathUtils.clamp(t.z, -H / 2 - m, H / 2 + m) - t.z);
    delta.y = (viewLevel() * LEVEL_H + 0.5 - t.y) * (1 - Math.exp(-dt * 6));
    t.add(delta); camera.position.add(delta);
  }
  if (zoomGoal !== null) {
    const off = camera.position.clone().sub(controls.target);
    const len = off.length();
    const nl = len + (zoomGoal - len) * (1 - Math.exp(-dt * 5));
    camera.position.copy(controls.target).add(off.setLength(nl));
    if (Math.abs(nl - zoomGoal) < 0.05) zoomGoal = null;
  }
  if (creatorOpen) {
    // frame the character in the space between the header and the sheet
    const w = vw(), h = vh(), wide = w > h && w >= 700;
    const top = 60, bottom = wide ? h - 70 : $('creatorForm').getBoundingClientRect().top - 54;
    const cx = wide ? (w - 432) / 2 : w / 2, cy = (top + bottom) / 2;
    camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
    controls.minPolarAngle = 1.12; // look at them more from the side, like a character sheet
    const fit = 1.75 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) * (h / Math.max(120, bottom - top));
    if (zoomGoal === null && Math.abs(camera.position.distanceTo(controls.target) - fit) > 0.05) zoomGoal = fit;
  }
  else controls.minPolarAngle = 0.3;
  controls.update();
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
const frameClock = new THREE.Clock();
const indoorAt = (x, z) => world.indoorAt(x, z); // (no rain indoors)
const _sunDir = new THREE.Vector3(), LAMP_GLOW = new THREE.Color('#ffc46b');
let uiTimer = 0, freeWillTimer = 2;
let clock = gameTime();
let lastFrameAt = 0, frameCap = 0, frameIdle = false;
const lastCamPos = new THREE.Vector3();
function frame(now = performance.now()) {
  if (parked) return; // (nothing moves in here until it's reloaded)
  requestAnimationFrame(frame);
  // battery saver: skip screen refreshes to hold the cap (a few ms early is fine, refreshes aren't exact)
  // and when nothing's happening (no touches for a few seconds, you and the camera standing still) 20 is plenty
  const idle = now - lastInput > 4000 && !me.avatar.moving && camera.position.distanceToSquared(lastCamPos) < 1e-6;
  lastCamPos.copy(camera.position);
  const cap = gfx.fps && idle ? Math.min(gfx.fps, 20) : gfx.fps;
  frameCap = cap; frameIdle = gfx.fps && idle;
  if (cap && now - lastFrameAt < 1000 / cap - 4) return;
  lastFrameAt = now;
  const t0 = performance.now();
  const dt = Math.min(frameClock.getDelta(), 0.1);
  const t = frameClock.elapsedTime;

  if (!creatorOpen || creatorMode === 'edit') {
    if (!$('hud').hidden || build.active) {
      for (const n of NEEDS) me.needs[n.key] = clampNeed(me.needs[n.key] - n.decay * NEED_PACE * needRate(me.traits, n.key, clock.hour) * dt);
    }
    updateAction(dt);
    runQueue();
  }
  me.avatar.update(dt);
  pointer.update(t);
  avatarSounds(me.avatar, 'me', dt);
  simTick();
  petCtx.hour = clock.hour; petCtx.strangers = neighbors.roots.map(r => r.position); // (people passing: not your own guests)
  const people = [me.avatar, ...[...remotes.values()].map(r => r.avatar)].filter(a => a.root.visible && a.anim !== 'away');
  petCtx.people = people.filter(a => a.root.position.y < 1); // (pets don't do stairs)
  world.onLevel(0, () => { for (const p of allPets()) if (p.walker) p.update(dt, me.avatar.root.visible && myLevel() === 0 ? me.avatar : null, petCtx); });
  petCtx.people = people;
  for (const p of pets.values()) if (!p.walker) p.update(dt, me.avatar.root.visible ? me.avatar : null, petCtx);
  neighbors.update(dt, clock.hour, clock.day, me.avatar.root.visible ? me.avatar : null);
  party.update(dt); landlady?.update(dt); staff?.update(dt); lodger?.av.update(dt);
  let tvOn = me.avatar.act === 'tv_watch';
  for (const r of remotes.values()) { r.avatar.update(dt); avatarSounds(r.avatar, r.id, dt); if (r.avatar.act === 'tv_watch') tvOn = true; }
  scenery.traffic.heat = me.farm ? heat() : 0; scenery.traffic.update(dt); // (cars going past)
  stageTick(dt);
  // doors open for whoever's walking through, people and the cat alike
  world.tickDoors(dt, [me.avatar.root, ...neighbors.roots, ...party.roots, ...(landlady ? [landlady.root] : []), ...(staff ? [staff.root] : []), ...(lodger ? [lodger.av.root] : []), ...allPets().filter(p => p.walker && p.root.visible).map(p => p.root), ...[...remotes.values()].filter(r => r.avatar.anim !== 'away').map(r => r.avatar.root)]);

  // TV flicker
  for (const s of tvScreens) {
    if (tvOn) { s.emissive.setHSL((t * 0.15) % 1, 0.6, 0.35 + Math.sin(t * 13) * 0.05); s.color.set('#223'); }
    else { s.emissive.set('#000000'); s.color.set('#0d1117'); }
  }

  if (marker.material.opacity > 0) { marker.material.opacity = Math.max(0, marker.material.opacity - dt * 1.5); marker.scale.multiplyScalar(1 + dt * 0.6); }

  if (weather.update(dt, controls.target, indoorAt) === 'flash') setTimeout(() => sound.play('thunder', 0.8), 400 + Math.random() * 1500);
  updateCamera(dt);
  sky.follow(controls.target); // (the sun's shadow box: every frame, the rest of the sky 4 times a second)
  // The floor buttons pick the view: roof on (the whole house), or one floor cut away, with the floors above
  // it hidden and the walls in the way dropped. Build mode cuts away the floor being built (not on the roof tab).
  if (myLevel() !== lastMyLevel) { lastMyLevel = myLevel(); pickedFloor = null; } // took the stairs: the view comes along
  const vl = Math.min(viewLevel(), world.levels.length - 1);
  world.lv = vl;
  const cut = build.active ? build.tab !== 'roof' : !roofView;
  renderFloors();
  world.setView(camera.position, controls.target, cut, vl, build.active); // (in build mode, pictures on cut-away walls stay in sight)
  for (const r of remotes.values()) {
    if (r.avatar.anim === 'away') continue;
    const show = !cut || levelOf(r.avatar) <= vl, a = r.avatar;
    if (a.root.visible !== show) { a.root.visible = show; a.label.visible = a.bubble.visible = show; }
  }
  for (const g of party.guests.values()) {
    if (g.av.anim === 'away') continue; // (still in the car)
    const show = !cut || levelOf(g.av) <= vl, a = g.av;
    if (a.root.visible !== show) { a.root.visible = show; a.label.visible = a.bubble.visible = show; }
  }
  uiTimer -= dt;
  if (uiTimer <= 0) {
    uiTimer = 0.25;
    renderStep(); world.growPlants(); boozeTick(0.25); bodyTick(); eventTick(); farmTick(); partyTick(0.25); pubTick(); renderNeeds(); renderMoods();
    clock = gameTime();
    const night = sky.update(clock.hour, controls.target);
    const was = weather.state;
    if (weather.check()) weatherChanged(was);
    weather.shade(night);
    if (weather.state.wet && !me.work) sound.loop('weather', 'rain', weather.state.id === 'storm' ? 0.7 : 0.45); else sound.stop('weather');
    // indoor light (see lightmap.js): lamps glow by night (and a little by day, in gloomy rooms), not in a power cut
    _sunDir.copy(sun.position).sub(sun.target.position).normalize();
    world.updateLight(_sunDir, fixedLot());
    LM.glow.value.copy(LAMP_GLOW).multiplyScalar(powerOut() ? 0 : 0.2 + 1.45 * night);
    billsTick(clock.day); rentTick(clock.day); lodgerTick();
    scenery.setNight(night > 0.5);
    sound.setNight(night > 0.5);
    gfx.setNight(night);
    const wx = weather.state;
    $('clock').textContent = `${night > 0.5 && wx.id === 'sun' ? '🌙' : night > 0.5 && wx.id === 'cloud' ? '☁️' : wx.icon} ${formatClock(clock.hour)}`;
    $('clock').title = `Day ${clock.day} · ${wx.season.name} · ${wx.name}`;
    maybeQuip();
    freeWillTimer -= 0.25;
    if (freeWillTimer <= 0) { freeWillTimer = 2; itself(freeWill); }
  }

  if (stats.on) { renderer.info.autoReset = false; renderer.info.reset(); } // count everything the frame draws
  if (!me.work) { gfx.render(dt); labels.render(scene, camera); } // (at work, the job's game covers it)
  if (stats.on) { renderer.info.autoReset = true; statsTick(performance.now() - t0); }
}

let lastSize = '';
function onResize() {
  const key = vw() + 'x' + vh(); if (key === lastSize) return; lastSize = key;
  camera.aspect = vw() / vh(); camera.updateProjectionMatrix();
  gfx.resize(); labels.setSize(vw(), vh());
}
addEventListener('resize', onResize);
new ResizeObserver(onResize).observe(container); // also catches the home-screen app settling to its real size

// Boot
function splashDone() { if (window.__splash) window.__splash.done(); else $('loading')?.remove(); }
const urlRoom = new URLSearchParams(location.search).get('lot');
$('roomInput').value = (urlRoom || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
if (urlRoom === homeLot()) $('roomInput').value = '';
setStatus('solo');
controls.target.copy(me.avatar.root.position);
camera.position.copy(me.avatar.root.position).add(new THREE.Vector3(2, 7, 9));
me.avatar.targetYaw = me.avatar.root.rotation.y = 0; // face the camera while customizing
openCreator('join');
// New players see the welcome card first; the creator opens from it
if (!me.name) { $('creator').hidden = true; $('welcome').hidden = false; }
window.__splash?.step(85);
renderMoney();
net.ensureClient(SUPABASE_URL, SUPABASE_KEY);
{
  const pc = new URLSearchParams(location.search).get('player');
  // You only make your character once: after that you walk straight in (change your look at a mirror or wardrobe)
  // (the start screen stays up until you're in: it goes once the house has loaded, or once there's something to do here)
  const walkIn = () => { if (creatorOpen && creatorMode === 'join') $('creatorForm').requestSubmit(); if (creatorOpen) splashDone(); };
  if (pc) loadCharacter(pc).then(ok => { if (ok) walkIn(); else splashDone(); }, splashDone);
  else if (me.name) walkIn();
  else splashDone();
}
$('workHome').addEventListener('click', () => finishWork(true));
window.__game = { get leader() { return simLeader; }, raidNow: () => dunkToDoor(() => startEvent(RAID)), toast, skillUp, livesHere, goToWork, finishWork, workIntro, openLeave, leave, openLeft, leftHere, doorstep, welcomeHome, openBar, order, openSongs, openObjectMenu, openMap, get landlady() { return landlady; }, farmTick, fillOrder, openDave, orderNow: () => { orderWait = 0; farmAt = 0; }, eventTick, get eventWait() { return eventWait; }, set eventWait(v) { eventWait = v; }, chooseEvent, RAID, expireEvent: () => { if (event) event.until = 0; }, plant, harvest, water, mix, openBigMixer, bigRun, openPlantMenu, openStash, dealTo, takeIt, heat, setHeat, commitBuild, neighborAction, guestClean, drinkUp, slur, goalEvent, openMe, party, throwParty, guestAction, openGuestMenu, onMessage, startEvent, EVENTS, dropMess, startVisit, visitContext, openRound, goRound, get event() { return event; }, feel, bodyTick, enqueue, queue, sky, scenery, walkTo, myLevel, pets, openPetMenu, petsState, openListings, buyHouse, billsTick, get bills() { return me.bills; }, neighbors, openNeighborMenu, payBills, billsTick, gfx, sound, houseReport, openFlipMenu, generateWreck, me, remotes, handleTap, camera, world, build, goToWork, finishWork, openJobPicker, doObjectAction, doSocial, doSelf, openSocialMenu, freeWill, converse, idleThought, onPresence, renderRels, dumpByText, onFriendMsg, myId, weather, weatherChanged, weatherTick, moveIn, moveOut, rentTick, checkLodger, evict, get lodger() { return lodger; } }; // handy for debugging in the console
frame();
