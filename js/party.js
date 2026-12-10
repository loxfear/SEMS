// House parties: put the stereo on, and the neighbours (and people nobody invited) come round to dance, drink
// and leave things on your floor. One player's game in the house runs the crowd and the others follow it (see
// "shared houses" in main.js); only the host's game makes the mess and keeps the score.
import * as THREE from 'three';
import { Avatar, sanitizeLook } from './avatar.js';
import { LOCALS, pose } from './neighbors.js';
import { W, H } from './world.js';
import { PUB_LINES } from './pub.js';
import { nextChat, exchange } from './talk.js';
import { pick } from './lines.js';

export const PARTY_COST = 100;
export const PARTY_MS = 150000;
const SIDEWALK_Z = H / 2 + 0.3, END = W / 2 + 10;

export const CRASHERS = [
  { id: 'brad', traits: ['party', 'gym'], name: 'Brad (nobody knows Brad)', look: { skin: 1, hair: 3, shirt: 5, pants: 5, style: 0, hat: 1, build: 1, top: 2, glasses: 1 },
    lines: ['Who wants to see me eat this candle, bro?', "I'm not lost, bro. The exit is.", 'BRO.', 'Whose house is this, bro?', "I've never seen you before and I'd die for you, bro."] },
  { id: 'linda', traits: ['romantic', 'shameless'], name: 'Aunt Linda', look: { skin: 2, hair: 4, shirt: 6, pants: 0, style: 3, form: 1, build: 2, hat: 4 },
    lines: ["I've buried three husbands. One of them was dead.", 'Is that your real hair? Can I have it?', "I'm not your aunt. I'm everyone's aunt.", 'Feel my leg. Titanium.', 'Who put vodka in my vodka?'] },
  { id: 'magnus', traits: ['artist', 'genius'], name: 'DJ Magnus', look: { skin: 0, hair: 1, shirt: 4, pants: 2, style: 5, hat: 5, glasses: 1, face: 1, top: 3 },
    lines: ['I only dance sarcastically.', 'This song is about a fridge. Listen.', "You wouldn't know this one.", "It's called silence-step.", 'I only play B-sides of B-sides.'] },
];
export const COP = { id: 'cop', costume: 'police', traits: ['glutton', 'chancer'], name: 'Officer Dunk', look: { skin: 4, hair: 0, shirt: 7, pants: 1, style: 5, hat: 0, face: 1, build: 1 },
  lines: ['Nobody move! ...Nobody except you. Great moves.', 'I followed the smell of onions. I always do.', "Is that dip? I'm taking that dip as evidence.", "I'm off duty. I've just decided.", 'Has anyone seen my handcuffs? Serious question.'] };
const LINES = ['THIS IS MY SONG', 'Where do I put this? Floor? Floor.', "I'm fine. I'm FINE.", 'Is there more cheese?', "I love this house. Who lives here?",
  'Somebody is crying in the shower.', 'I have work in four hours.', "I'm telling everyone about your bathroom.", 'WOOOOO', "I've put {thing} in {room}. Don't tell them.", "{person}'s in {room} with {food}. Give them a minute.", "Who do I see about my {bit}?", "I'm {job}! Trust me!", "There's {animal} on the stairs and it's WINNING.", "Don't go upstairs.", 'My shoes are gone. Good.', 'I just proposed to somebody. Who was that?', "There's a man in your bath and he's lovely.", "I've licked everything on this table. It's all mine.", 'Is the ceiling always that close?', 'Who brought a horse? It\'s a dog? Who brought a HORSE-dog?', "I'm having the time of somebody's life."];
const MOVES = [
  { anim: 'dance', w: 7, sec: [8, 16] }, { anim: 'twerk', w: 1.5, sec: [5, 9] }, { anim: 'chat', w: 3, sec: [6, 12], face: true },
  { anim: 'idle', w: 2, sec: [5, 10], drink: true }, { anim: 'flex', w: 0.7, sec: [3, 5] }, { anim: 'fart', w: 0.6, sec: [3, 3] }, { anim: 'cry', w: 0.5, sec: [5, 8] },
];
/** Just visiting: less twerking. */
const CALM = [{ anim: 'idle', w: 5, sec: [6, 14] }, { anim: 'idle', w: 3, sec: [8, 14], drink: true }, { anim: 'use', w: 1.5, sec: [4, 7] }, { anim: 'chat', w: 1, sec: [4, 7], face: true }];
const VISIT_LINES = ["So this is where you live. Hm.", "I've just had a look in your cupboards.", 'Is it meant to smell like this?', "Don't mind me. Pretend I'm a lamp.", 'Nice. Is that stain original?', 'Your cat hates me. I respect that.', 'Do you always keep it this... temperature?', "I've used the good towel. You'll know which.", 'I was told there would be biscuits.', "I've had a lie down in {room}. Hope that's all right.", "I brought you {food}. I ate it on the way.", "You haven't got {thing}. Everyone's got {thing} now.", "It smells of {smell} in here. I feel at home.", 'Lovely windows. You can see right in. I do.'];
const BYE = ["Right. I'm off, I've left something in the oven. Since Monday.", "Well, this was... yes.", 'Lovely. Same time never?', "I'd stay, but I've seen all of it now.", "I've put something in my pocket. You won't miss it.", "I've got to see {person} about {thing}.", "I'm off. {animal}'s waiting in the car.", "I've left {food} in {room}. For later."];
/** Down the pub (see pub.js). */
const PUB_MOVES = [{ anim: 'idle', w: 5, sec: [8, 16], drink: true }, { anim: 'chat', w: 4, sec: [6, 12], face: true }, { anim: 'dance', w: 1.5, sec: [6, 12] }, { anim: 'idle', w: 2, sec: [6, 12] }, { anim: 'fart', w: 0.4, sec: [3, 3] }, { anim: 'cry', w: 0.4, sec: [5, 8] }];
/** What some visitors get up to instead (see visits.js). */
export const VISIT_MOVES = {
  stretch: [{ anim: 'flex', w: 3, sec: [4, 7] }, { anim: 'twerk', w: 2, sec: [4, 7] }, { anim: 'idle', w: 1, sec: [3, 5], drink: true }],
  film: [{ anim: 'use', w: 4, sec: [4, 8] }, { anim: 'chat', w: 2, sec: [3, 6] }, { anim: 'wave', w: 1, sec: [2, 3] }],
};
const anyMove = (moves) => { let r = Math.random() * moves.reduce((n, m) => n + m.w, 0); return moves.find(m => (r -= m.w) < 0) || moves[0]; };

/** What people say about it afterwards, by how good it was on average (0-100). */
export const VERDICTS = [
  { min: 70, icon: '👑', text: 'LEGENDARY. People will name children after this party.', pay: 190, mood: 'legend' },
  { min: 48, icon: '🎉', text: 'A proper party. Somebody lost a tooth and laughed.', pay: 120, mood: 'partied' },
  { min: 28, icon: '😐', text: 'It was... a gathering. People said "well, anyway" a lot.', pay: 50, mood: null },
  { min: 0, icon: '🦗', text: 'Gary left to "check on his car". Gary has no car.', pay: 0, mood: 'flop' },
];

export class Party {
  /**
   * opts: door() → the way in, as a world point (where the path meets the street) · route(from, to) → world points or null
   * spot(taken) → somewhere to stand (a world point) or null · mess(type, point) · bark(ms) → may someone speak
   */
  constructor(scene, opts) {
    this.scene = scene; this.opts = opts;
    this.guests = new Map();
    this.on = false; this.host = false;
    this.hype = 0;
  }
  start(ms, host) {
    const now = performance.now();
    this.on = true; this.host = host; this.until = now + ms;
    this.hype = 45; this.sum = 0; this.time = 0; this.messes = 0; this.cops = false;
    this.coming = [...LOCALS.filter(d => !this.opts.outside(d.id) && !this.guests.has(d.id)), ...CRASHERS].sort(() => Math.random() - 0.5).slice(0, 6);
    this.next = now + 800;
  }
  get left() { return Math.max(0, this.until - performance.now()); }
  average() { return this.time ? this.sum / this.time : 0; }
  cheer(n) { this.hype = Math.max(0, Math.min(100, this.hype + n)); }
  has(id) { return this.guests.has(id); }
  get(id) { return this.guests.get(id); }
  get roots() { return [...this.guests.values()].map(g => g.av.root); }
  /** Guests who've made it inside. */
  get crowd() { return [...this.guests.values()].filter(g => g.state !== 'coming' && g.state !== 'leaving').length; }

  /** A guest's body (what they say is shared with the other players, if this game runs the house). */
  body(def) {
    const av = new Avatar('guest-' + def.id, def.name, sanitizeLook(def.look));
    if (def.costume) av.setCostume(def.costume);
    av.root.userData.guest = def.id;
    av.onSay = (text, ms, isText) => this.opts.said?.(def.id, text, ms, isText);
    return av;
  }
  arrive(def) {
    const door = this.opts.door(), side = Math.random() < 0.5 ? 1 : -1;
    const av = this.body(def);
    av.root.position.set(side * END, 0, SIDEWALK_Z);
    av.speed = 4.2;
    this.scene.add(av.root);
    const g = { def, av, state: 'coming', until: 0 };
    this.guests.set(def.id, g);
    av.setPath([new THREE.Vector3(door.x, 0, SIDEWALK_Z), door], () => { av.speed = 1.9; this.wander(g); });
    av.anim = 'run';
    this.opts.byCar?.(g);
  }
  /** One neighbour comes in for a while (no party needed), from where they're standing on the street. */
  visit(def, from, ms = 180000) {
    const door = this.opts.door(), av = this.body(def);
    av.root.position.copy(from); av.speed = 2.4;
    this.scene.add(av.root);
    const g = { def, av, state: 'coming', until: 0, leaveAt: performance.now() + ms };
    this.guests.set(def.id, g);
    av.setPath([new THREE.Vector3(door.x, 0, SIDEWALK_Z), door], () => { av.speed = 1.7; this.wander(g); });
    this.opts.byCar?.(g);
  }
  /**
   * Somebody comes round and waits outside (see visits.js): up the path to `to` (a world point by the front door, or
   * anywhere on the lot), where they stop and `then(g)`. They stay put ('busy') until you `enter` or `leave` them.
   */
  call(def, from, to, then) {
    const door = this.opts.entry?.() || this.opts.door(), av = this.body(def); // (up the front path, if there is one)
    av.root.position.copy(from); av.speed = 2.3;
    this.scene.add(av.root);
    const g = { def, av, state: 'coming', until: 0, visit: true };
    this.guests.set(def.id, g);
    if (from.distanceTo(to) < 0.01) { g.state = 'busy'; setTimeout(() => then?.(g), 0); return g; } // (already there)
    const rest = this.opts.route(door, to) || [to];
    av.setPath([new THREE.Vector3(door.x, 0, SIDEWALK_Z), door, ...rest], () => { g.state = 'busy'; then?.(g); });
    this.opts.byCar?.(g); // (some come by car: they wait in it till it's pulled up)
    return g;
  }
  /** Come in and make yourself at home for a while (moves: what they get up to, if not the usual). */
  enter(g, ms = 120000, moves = null) {
    if (this.guests.get(g.def.id) !== g || g.state === 'leaving') return;
    g.moves = moves; g.leaveAt = performance.now() + ms; g.av.speed = 1.7;
    this.wander(g);
  }
  /** Somebody who was already here when you came in. */
  seat(def, ms = 180000) {
    const door = this.opts.door(); let at = null;
    for (let i = 0; i < 8 && !at; i++) { const p = this.opts.spot([...this.guests.values()].map(o => o.av.root.position)); if (p && this.opts.route(door, p)) at = p; }
    if (!at) return;
    const av = this.body(def);
    av.root.position.copy(at); av.speed = 1.7;
    this.scene.add(av.root);
    const g = { def, av, state: 'act', until: 0, spot: at, leaveAt: performance.now() + ms };
    this.guests.set(def.id, g);
    this.act(g);
  }
  wander(g) {
    const taken = [...this.guests.values()].filter(o => o !== g).map(o => o.spot || o.av.root.position);
    const to = this.opts.spot(taken), path = to && this.opts.route(g.av.root.position, to);
    if (!path) { this.act(g); return; }
    g.state = 'walk'; g.spot = to;
    g.av.setPath(path, () => this.act(g));
  }
  act(g) {
    const m = anyMove(g.moves || (this.pub ? PUB_MOVES : this.on ? MOVES : CALM));
    g.state = 'act'; g.until = performance.now() + (m.sec[0] + Math.random() * (m.sec[1] - m.sec[0])) * 1000;
    g.av.anim = m.anim;
    if (m.drink) { g.av.hold('mug', 20); g.av.drunk = Math.min(1, (g.av.drunk || 0.2) + 0.2); }
    const others = [...this.guests.values()].filter(o => o !== g && o.state === 'act');
    if (m.face && others.length) {
      const o = others.sort((a, b) => a.av.root.position.distanceTo(g.av.root.position) - b.av.root.position.distanceTo(g.av.root.position))[0];
      g.av.faceTowards(o.av.root.position);
      if (Math.random() < 0.7 && o.av.root.position.distanceTo(g.av.root.position) < 5 && this.opts.bark(9000)) { // a word with whoever's nearest
        const here = (x) => this.guests.get(x.def.id) === x && x.state === 'act';
        const ms = exchange(g.av, o.av, nextChat(g.def.id, o.def.id, g.def.name + o.def.name), () => here(g) && here(o));
        o.av.faceTowards(g.av.root.position);
        g.until = Math.max(g.until, performance.now() + ms); o.until = Math.max(o.until, performance.now() + ms);
        return;
      }
    }
    else g.av.targetYaw = Math.random() * Math.PI * 2;
    if (m.anim === 'fart') this.opts.noise?.('fart', g.av.root.position);
    if (Math.random() < 0.3 && this.opts.bark(7000)) g.av.showBubble(pick(Math.random() < 0.4 ? g.def.lines : this.pub ? PUB_LINES : this.on ? LINES : VISIT_LINES, g.def.name), 4000, true);
  }
  /** Stay put for a bit: the player's coming over. */
  hold(id, ms = 15000) {
    const g = this.guests.get(id); if (!g || g.state === 'coming' || g.state === 'leaving') return null;
    g.av.path = []; g.av.onArrive = null; g.av.anim = 'idle'; g.state = 'act'; g.until = g.heldUntil = performance.now() + ms;
    if (g.puppet) this.opts.held?.(id, ms);
    return g;
  }

  // ----- shared houses: one player's game runs the guests, the others show what it says (see main.js) -----
  /** [id, x, y, z, yaw, anim, drink, drunk] for each of them. */
  snapshot() { return [...this.guests.values()].map(g => [g.def.id, ...pose(g.av), g.av.holding === 'mug' ? 1 : 0, Math.round((g.av.drunk || 0) * 10) / 10]); }
  puppet(def, at) {
    const av = this.body(def);
    av.root.position.copy(at); av.speed = 2.4;
    this.scene.add(av.root);
    const g = { def, av, state: 'act', until: Infinity, puppet: true };
    this.guests.set(def.id, g);
    return g;
  }
  /** This game runs the house again: the guests carry on (and go home in a while, if there's no party). */
  lead() {
    const now = performance.now();
    for (const g of this.guests.values()) if (g.puppet) { g.puppet = false; g.state = 'act'; g.until = now + 2000; g.leaveAt = now + 60000 + Math.random() * 120000; }
  }
  leave(g) {
    if (g.puppet) { this.opts.kicked?.(g.def.id); return; } // (the game running the house sees them out)
    if (g.state === 'leaving') return;
    const door = this.opts.door(), side = Math.random() < 0.5 ? 1 : -1;
    const out = g.state === 'coming' ? [] : this.opts.route(g.av.root.position, door);
    g.state = 'leaving'; g.until = performance.now() + 40000; // (locked in, or lost: gone by then anyway)
    g.av.speed = 2.6;
    if (!out) { this.remove(g); return; }
    const car = this.opts.exit?.(g.def); // (back to the car they came in, if they did)
    g.av.setPath([...out, new THREE.Vector3(door.x, 0, SIDEWALK_Z), car || new THREE.Vector3(side * END, 0, SIDEWALK_Z)], () => this.remove(g));
  }
  remove(g) { g.av.leave(this.scene); this.guests.delete(g.def.id); this.opts.gone?.(g.def); }
  /** Music off: everybody goes home. */
  stop() { this.on = false; this.coming = []; for (const g of [...this.guests.values()]) this.leave(g); }
  /** Not here any more (you left the lot). */
  clear() { this.on = false; for (const g of [...this.guests.values()]) this.remove(g); }

  update(dt) {
    const now = performance.now();
    if (this.on) {
      if (this.coming.length && now > this.next && !this.follow) { this.arrive(this.coming.pop()); this.next = now + 1500 + Math.random() * 3500; }
      this.hype = Math.max(0, this.hype - dt * 0.4); // it dies down unless somebody keeps it going
      this.sum += this.hype * dt; this.time += dt;
    }
    for (const g of [...this.guests.values()]) {
      g.av.update(dt);
      if (g.puppet) continue;
      if (g.state === 'leaving') { if (now > g.until) this.remove(g); continue; }
      if (g.state !== 'act' || now < g.until) continue;
      if (this.on && this.host && this.messes < 8 && Math.random() < 0.16) {
        const r = Math.random();
        if (this.opts.mess(r < 0.65 ? 'cups' : r < 0.85 ? 'puke' : 'stain', g.av.root.position)) this.messes++;
      }
      if (!this.on && (!g.leaveAt || now > g.leaveAt)) { g.av.showBubble(pick(BYE, g.def.name), 4000, true); this.leave(g); continue; }
      this.wander(g);
    }
  }
  callCops() { if (this.cops) return false; this.cops = true; this.arrive(COP); return true; }
}
