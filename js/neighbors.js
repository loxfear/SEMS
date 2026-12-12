// The neighbours: locals who walk (or jog, or stagger) past on the pavement in front of your lot, stop to
// pass judgement on your house, and can be talked to. One player's game in the house runs them and the others
// follow it (like the pets: see "shared houses" in main.js), so everyone sees the same people.
import * as THREE from 'three';
import { Avatar, sanitizeLook } from './avatar.js';
import { W, H } from './world.js';
import { nextChat, exchange } from './talk.js';
import { pick } from './lines.js';

const SIDEWALK_Z = H / 2 + 0.3;  // the pavement on our side of the street (see scenery.js)
const END = W / 2 + 12;          // they appear / disappear this far along the street

/** Who lives round here. `hours` = when they're out; `gait` = walk / run / stagger. */
export const LOCALS = [
  { id: 'gary', traits: ['neat', 'bodger'], name: 'Gary', gait: 'walk', speed: 1.3, hours: [7, 21],
    look: { skin: 1, hair: 5, shirt: 3, pants: 1, style: 5, face: 1, build: 2, top: 0 },
    lines: ['Morning. Mowed my lawn twice today.', "I can hear your grass from my house. It's crying.", 'Edges. Life is all about edges.', "Don't step there. Or there. Just hover.", 'My hose reaches your window. Just so you know.', "That's a lot of house for one person.", 'You hear the raccoons last night?', "So you're the one the judge sent. Thoughts and prayers."] },
  { id: 'jen', traits: ['gym', 'worrier'], name: 'Jogging Jen', gait: 'run', speed: 3.4, hours: [6, 11],
    look: { skin: 3, hair: 3, shirt: 6, pants: 2, style: 4, form: 1, build: -1, height: 1 },
    lines: ['On my fourteenth mile!', 'Sweat is just fear leaving!', "I've got a blister with its own pulse!", 'Is this still our town?', 'If I stop I have to open my emails!', "Can't stop, heart rate zone!", 'You should run. You look like you should run.'] },
  { id: 'karen', traits: ['gossip', 'menace'], name: 'Karen from #7', gait: 'walk', speed: 1.1, hours: [9, 19],
    look: { skin: 0, hair: 3, shirt: 1, pants: 5, style: 2, form: 1, glasses: 1, top: 1 },
    lines: ["I'll be speaking to the HOA about that.", "I'm not staring. I'm documenting.", 'That gnome is facing the wrong way.', 'I know what day you put your bins out. EVERYONE knows.', "I've got a ruler and I'm not afraid to use it.", 'Is that a permitted colour?', 'Some of us have property values.', 'I started that petition. You are WELCOME.', "I'll be reporting back to Officer Dunk. Weekly."] },
  { id: 'pickles', traits: ['loner', 'glutton'], name: 'Old Mr. Pickles', gait: 'walk', speed: 0.55, hours: [8, 17],
    look: { skin: 2, hair: 5, shirt: 5, pants: 0, style: 5, hat: 2, build: -1, height: -2, top: 1 },
    lines: ['Back in my day this was all swamp.', 'I had this hip put in by a vet.', "You've got a ghost. Nice fella. Bit clingy.", 'In my day we had one sock and we shared it.', "I'd race you, but I'd win, and then you'd be sad.", 'Have you seen my glasses?', 'I knew the guy who died in there.', "Community service, is it? I got the war. You got a bathroom."] },
  { id: 'dave', traits: ['party', 'shameless', 'romantic'], name: 'Drunk Dave', gait: 'stagger', speed: 0.9, hours: [21, 4],
    look: { skin: 4, hair: 0, shirt: 4, pants: 3, style: 0, hat: 1, face: 3, build: 1, top: 2 },
    lines: ['Is this my house? This is not my house.', 'Shh, the hedge is asleep.', 'I only had one. One what? Exactly.', "You're beautiful. All three of you.", 'Which way is down? I need it.', "I love you, man. I don't know you, but I love you.", 'Where... where did the street go'] },
  { id: 'tash', traits: ['charmer', 'shameless'], name: 'Tash the Influencer', gait: 'walk', speed: 1.0, hours: [10, 20],
    look: { skin: 2, hair: 3, shirt: 1, pants: 5, style: 4, form: 1, glasses: 1, earrings: 1, top: 1, inner: 6, height: 1 },
    lines: ["Don't look at the camera. Actually, DO look at the camera.", "Hi guys, it's me, outside a stranger's house!", 'This hedge is giving main character.', 'I got paid in hummus again.', 'Can you pretend to be my boyfriend for one TikTok?', "I'm not lost, I'm doing a walking vlog.", 'Rate this house out of ten. Wrong. It was a six.', 'Are you the court-order one?? Can I film you?'] },
  { id: 'derek', traits: ['loner', 'bodger'], name: 'Detector Derek', gait: 'walk', speed: 0.7, hours: [8, 18],
    look: { skin: 1, hair: 5, shirt: 3, pants: 4, style: 5, hat: 1, face: 2, build: 1, top: 3, shoes: 1 },
    lines: ['*beep* ...Ring pull. Again.', "There's treasure under your lawn. Probably. Can I dig?", 'Forty years. Two Roman nails. One of them was mine.', 'Found a ring once. Still on the finger.', 'Shh. I can hear a coin.', "Your garden's got a buried bike in it. I'm not saying whose.", "If you hear beeping at 3am, it's not a bomb. It's me."] },
  { id: 'joan', traits: ['chancer', 'menace'], name: 'Nana Joan', gait: 'walk', speed: 0.6, hours: [7, 16],
    look: { skin: 0, hair: 5, shirt: 6, pants: 1, style: 3, form: 1, glasses: 2, build: -1, height: -2, top: 1, inner: 1 },
    lines: ["I'm off to the bookies. Don't tell the vicar.", 'I could take you. I could take ALL of you.', 'Ninety-three and still got all my own teeth. In a bag.', "Bingo's rigged. I've been banned from three.", 'My grandson says I swear too much. He can f— fly a kite.', 'Got any scratchcards? I can smell them.', "Carry my shopping. Yes, you. It's only gin.", "What did you do, then? Go on. I won't tell. I'll tell everyone."] },
  { id: 'kyle', traits: ['party', 'chancer'], name: 'Scooterless Kyle', gait: 'run', speed: 4.8, hours: [15, 23],
    look: { skin: 3, hair: 0, shirt: 4, pants: 2, style: 5, hat: 1, height: 1, build: -1, top: 0, shoes: 0 },
    lines: ['MOVE, MOVE, NO BRAKES!', "It's not stolen, it's borrowed forever!", 'Thirty-one miles an hour, bruv!', 'Is this the pavement? Sick.', "Tell my mum I'm at the library!", 'WHEEEEE—', "I've got no license and no fear!"] },
  { id: 'bob', traits: ['romantic', 'gossip'], name: 'Reverend Bob', gait: 'walk', speed: 1.0, hours: [9, 18],
    look: { skin: 3, hair: 5, shirt: 4, pants: 2, style: 0, glasses: 2, build: 1, top: 0, shoes: 2 },
    lines: ["Lovely house. Is that a shrine? It's a shrine to the telly. Fair enough.", 'Are you coming Sunday? There are biscuits. Bourbon ones.', "I'm not judging. That's the boss's job.", 'I hear confessions. I also repeat them. Different job.', 'Bless this house. And that bin. Especially that bin.', "God works in mysterious ways. So does the boiler at the church hall.", 'Keep your nose clean. And the rest of you, ideally.'] },
  { id: 'roxy', traits: ['night', 'worrier'], name: 'Nurse Roxy', gait: 'walk', speed: 1.7, hours: [21, 6],
    look: { skin: 4, hair: 4, shirt: 0, pants: 2, style: 4, form: 1, top: 0, shoes: 0, height: 0 },
    lines: ["Twelve-hour shift. Don't talk to me about bodily fluids. I'll talk to YOU about them.", "Is that a rash? Don't show me. I'm off duty.", "I've seen things go into people you would not believe.", 'Wash your hands. I can tell. I can ALWAYS tell.', "Coffee. I need coffee. Or a defibrillator. Either.", "If you're going to do something stupid, do it before seven. I'm on till seven.", 'Your colour looks off. Eat a vegetable. Any of them.'] },
  { id: 'ted', traits: ['bodger', 'chancer'], name: 'Tradesman Ted', gait: 'walk', speed: 1.1, hours: [7, 15],
    look: { skin: 2, hair: 1, shirt: 5, pants: 1, style: 5, hat: 1, build: 2, top: 3, shoes: 1 },
    lines: ["That's a job, that is. That's a BIG job.", "Who did your guttering? Was it a child?", "I'll be back Tuesday. Don't ask which Tuesday.", 'Six sugars. And a biscuit. And another biscuit.', "Cash is fine. Cash is lovely. Cash is the only thing.", "I could have that roof off by lunch. On is another day.", "*Sucks teeth* ...Ooh. Ooh, that's not good."] },
  { id: 'mags', traits: ['moon', 'charmer'], name: 'Mystic Mags', gait: 'walk', speed: 0.8, hours: [17, 1],
    look: { skin: 1, hair: 7, shirt: 6, pants: 3, style: 1, form: 1, earrings: 1, top: 1, inner: 5 },
    lines: ['I sense a great change coming. Or a bus.', "Your aura's lovely. Your gutters aren't.", "The cards say you'll meet a tall stranger. It's Terry. It's always Terry.", "Mercury's in retrograde, love. Don't buy a toaster.", "I knew you'd say that. I didn't hear it, but I knew.", 'Cross my palm with silver. Or a fiver. Or a biscuit.', "I saw your future once. I've been nice to you ever since."] },
  { id: 'wendy', traits: ['worrier', 'chancer'], name: 'Wendy (and the pram)', gait: 'walk', speed: 0.9, hours: [10, 18],
    look: { skin: 3, hair: 2, shirt: 0, pants: 2, style: 4, form: 1, top: 4, height: -1 },
    lines: ["Shh, Baby's sleeping. Don't look in the pram.", "Baby's had a big lunch. Baby had a pigeon.", "He's not a ferret. He's a VERY hairy baby.", "Has anyone seen my keys? Baby likes keys.", "Baby bit the postman. The postman was asking for it.", "We're off to Zumba. Baby loves Zumba.", "Coo! Coo coo! ...He's ignoring me again."] },
  { id: 'terry', traits: ['loner', 'romantic'], name: 'Big Terry', gait: 'walk', speed: 0.8, hours: [20, 2],
    look: { skin: 4, hair: 0, shirt: 4, pants: 2, style: 5, build: 2, height: 2, glasses: 1, top: 2, shoes: 1 },
    lines: ["Evening. Don't worry, I'm much softer than I look.", "People keep ringing me for 'the usual'. The usual's a scone.", "I'm doing a cardigan. Want to feel the wool?", "I've been banned from two pubs. For crying at the jukebox.", 'Lovely night. Lovely, lovely night.', "Mags says I'll meet someone. I've met loads of people. Nobody stays.", "If anyone gives you trouble, mention my name. They'll go very quiet."] },
];
/** The postie brings the mail to your mailbox once a game day, mid-morning. */
export const POSTIE = { id: 'postie', traits: ['gossip', 'worrier'], name: 'The Postie', gait: 'walk', speed: 1.6, look: { skin: 2, hair: 1, shirt: 7, pants: 1, style: 0, hat: 1, top: 0 },
  lines: ['Bills. Lots of bills.', "It said 'do not bend'. It's bent.", "You've got a fan letter. It's from the bank.", 'I know what everybody on this street is getting for Christmas.', 'Nice dog. Oh, it\'s a cat. Even worse.', 'Sign here. Just kidding, nobody signs anymore.'] };

/** What a passer-by thinks of the house, from what's still left to fix. */
function verdict(t) {
  if (!t) return null;
  if (t.junk > 8) return pick(['I think that pile just waved.', 'Even the flies look embarrassed.', 'Is that... a crackhouse?', 'Smells like regret from here.', 'Somebody call the council.', "I've seen {place} with more class.", "There's {animal} living in that. It's embarrassed.", "It smells of {smell}. From HERE."]);
  if (t.junk + t.broken > 3) return pick(['Bold choice, leaving the trash out.', "Love what you're *going* to do with the place.", 'Fixer-upper, huh?', "That bin's got {thing} in it. I'm coming back later.", "My nan's {bit} is in better nick than that."]);
  if (t.rot) return pick(['Mind the floorboards.', 'Almost decent. Almost.', "One good sneeze and that porch is gone.", "I'd not put {animal} on those boards."]);
  return pick(["It's so tidy. What are they hiding?", "I'd buy that. If I had money. Or a job. Or a plan.", 'Nice place. Not as nice as mine.', 'Ooh, that roof is very this-year.', "Looking good! What's that worth now?", "I bet they've got {thing} in {room}. That sort always does.", "Looks like {job} lives there.", "I'd wee in that garden. As a compliment."]);
}

/** Where someone is and what they're doing, for the other players: [x, y, z, yaw, anim]. */
export const pose = (av) => { const p = av.root.position, r = (v) => Math.round(v * 100) / 100; return [r(p.x), r(p.y), r(p.z), r(av.targetYaw ?? av.root.rotation.y), av.anim]; };

export class Neighbors {
  /** opts: hour() → game hour, house() → todo() of the lot, mailbox() → Vector3 or null, near(pos) → is the player close */
  constructor(scene, opts) {
    this.scene = scene; this.opts = opts;
    this.walkers = new Map();     // id -> { def, av, state, until, dir }
    this.next = performance.now() + 4000;
    this.lastMailDay = -1;
  }
  out(def, h) { const [a, b] = def.hours; return a < b ? h >= a && h < b : h >= a || h < b; }

  spawn(def, from, path, onDone) {
    const av = new Avatar('npc-' + def.id, def.name, sanitizeLook(def.look));
    av.root.userData.npc = def.id;
    av.onSay = (text, ms, isText) => this.opts.said?.(def.id, text, ms, isText); // (shared with the other players, if this game runs the street)
    av.root.position.copy(from);
    av.speed = def.speed;
    this.scene.add(av.root);
    const w = { def, av, state: 'walk', until: 0, onDone, stopped: false, chatted: false };
    this.walkers.set(def.id, w);
    this.go(w, path);
    return w;
  }
  go(w, path) {
    w.state = 'walk';
    w.av.setPath(path, () => { w.state = 'done'; });
    if (w.def.gait === 'run') w.av.anim = 'run';
  }
  remove(w) {
    w.av.leave(this.scene);
    this.walkers.delete(w.def.id);
    w.onDone?.();
  }

  /** Someone new along the pavement, now and then (fewer at night). */
  maybeSpawn(h) {
    if (performance.now() < this.next || this.opts.busy?.()) return;
    this.next = performance.now() + 40000 + Math.random() * 50000; // (every 40-90 s: a quiet street, not a parade)
    if ([...this.walkers.values()].filter(w => w.def !== POSTIE).length >= 2) return;
    const who = LOCALS.filter(d => !this.opts.busy?.(d.id) && this.out(d, h) && !this.walkers.has(d.id));
    if (!who.length) return;
    const def = pick(who), dir = Math.random() < 0.5 ? 1 : -1;
    const z = SIDEWALK_Z + (Math.random() - 0.5) * 0.5;
    const w = this.spawn(def, new THREE.Vector3(-dir * END, 0, z), [new THREE.Vector3(dir * END, 0, z)]);
    w.stopAt = def.gait === 'run' ? null : (Math.random() - 0.5) * (W - 10); // where they stop to look at the house
    w.dir = dir;
  }

  /** The postie walks up to your mailbox once a game day, between 9 and 11. */
  maybePostie(h, day) {
    if (h < 9 || h >= 11 || this.lastMailDay === day || this.walkers.has('postie')) return;
    const box = this.opts.mailbox?.(); if (!box) return;
    this.lastMailDay = day;
    const z = SIDEWALK_Z, front = box.clone().add(new THREE.Vector3(0, 0, 0.75)).setY(0);
    const start = new THREE.Vector3(-END, 0, z);
    const w = this.spawn(POSTIE, start, [new THREE.Vector3(front.x, 0, z), front]);
    w.postie = { box, back: [new THREE.Vector3(front.x, 0, z), new THREE.Vector3(END, 0, z)] };
  }

  /** Stop and wait for the player (they tapped us). */
  hold(id) {
    const w = this.walkers.get(id); if (!w) return null;
    w.av.path = []; w.av.anim = 'idle'; w.state = 'held'; w.until = w.heldUntil = performance.now() + 20000; w.greeted = true;
    if (w.puppet) this.opts.held?.(id, 20000);
    return w;
  }
  /** Carry on along the street. */
  release(id, after = 0) {
    const w = this.walkers.get(id); if (!w) return;
    w.state = 'pause'; w.until = w.heldUntil = performance.now() + after;
    if (w.puppet) this.opts.held?.(id, after);
  }

  // ----- shared streets: one player's game runs the passers-by, the others show what it says (see main.js) -----
  /** [id, x, y, z, yaw, anim] for each of them. */
  snapshot() { return [...this.walkers.values()].map(w => [w.def.id, ...pose(w.av)]); }
  /** Show someone the other game is running. */
  puppet(def, at) {
    const w = this.spawn(def, at, []);
    w.state = 'puppet'; w.puppet = true; w.greeted = Math.random() < 0.5;
    return w;
  }
  /** This game runs the street again: the ones on it carry on along it. */
  lead() {
    for (const w of this.walkers.values()) if (w.puppet) {
      w.puppet = false; w.state = 'pause'; w.until = 0; w.met = true;
      w.dir = Math.sin(w.av.root.rotation.y) >= 0 ? 1 : -1;
    }
  }

  update(dt, h, day, player) {
    if (!this.follow) { this.maybeSpawn(h); this.maybePostie(h, day); }
    const now = performance.now();
    for (const w of [...this.walkers.values()]) {
      const av = w.av, p = av.root.position;
      av.update(dt);
      if (w.puppet) { this.greet(w, player); continue; }
      if (w.def.gait === 'stagger' && av.path.length) { // a gentle zigzag
        av.root.position.z = SIDEWALK_Z + Math.sin(av.t * 1.7) * 0.45;
        av.root.rotation.z = Math.sin(av.t * 2.3) * 0.12;
      }
      // stop in front of the house and have an opinion about it
      if (w.state === 'walk' && w.stopAt != null && Math.abs(p.x - w.stopAt) < 0.3) {
        w.stopAt = null; av.path = []; av.anim = 'idle';
        av.faceTowards(new THREE.Vector3(p.x, 0, 0));
        if (this.opts.mayBark?.(50000) ?? true) av.showBubble(verdict(this.opts.house?.()) || pick(w.def.lines), 4500, true);
        w.state = 'pause'; w.until = now + 5000;
      }
      if (w.postie && w.state === 'done' && !w.postie.done) {
        w.postie.done = true; av.anim = 'use'; av.faceTowards(w.postie.box);
        av.showBubble(pick(POSTIE.lines), 4000, true);
        w.state = 'pause'; w.until = now + 3500; w.resume = w.postie.back;
      }
      // two of them crossing paths: they stop and have a word (the runner never does)
      if (w.state === 'walk' && !w.met && !w.postie && w.def.gait !== 'run') {
        const o = [...this.walkers.values()].find(o => o !== w && o.state === 'walk' && !o.met && !o.postie && o.def.gait !== 'run' && o.av.root.position.distanceTo(p) < 1.8 && Math.abs(p.x) < W / 2 + 4);
        if (o && (this.opts.mayBark?.(30000) ?? true)) {
          const ms = exchange(av, o.av, nextChat(w.def.id, o.def.id, w.def.name + o.def.name), () => w.state === 'pause' && o.state === 'pause' && this.walkers.has(w.def.id) && this.walkers.has(o.def.id));
          for (const [a, b] of [[w, o], [o, w]]) { a.met = true; a.av.path = []; a.av.anim = 'chat'; a.av.faceTowards(b.av.root.position); a.state = 'pause'; a.until = now + ms; }
        }
      }
      if (w.state === 'held' && now > w.until) w.state = 'pause';
      if (w.state === 'pause' && now > w.until) {
        av.root.rotation.z = 0;
        const path = w.resume || [new THREE.Vector3(w.dir ? w.dir * END : END, 0, SIDEWALK_Z)];
        w.resume = null;
        this.go(w, path);
      }
      if (w.state === 'done' && !w.postie) this.remove(w);
      else if (w.state === 'done' && w.postie?.done && Math.abs(p.x) >= END - 0.1) this.remove(w);
      this.greet(w, player);
    }
  }
  /** Say hi to the player when passing close by (just to them: it's not shared). */
  greet(w, player) {
    if (!player || w.greeted || (w.state !== 'walk' && !(w.puppet && w.av.anim !== 'idle')) || w.av.root.position.distanceTo(player.root.position) >= 3.5) return;
    w.greeted = true;
    if (Math.random() < 0.35 && (this.opts.mayBark?.() ?? true)) {
      const say = w.av.onSay; w.av.onSay = null;
      w.av.showBubble(this.opts.greet?.(w.def.id) || pick(w.def.lines), 3500, true);
      w.av.onSay = say;
    }
  }
  get roots() { return [...this.walkers.values()].map(w => w.av.root); }
  get(id) { return this.walkers.get(id); }
}
