// The Soggy Badger: the pub at the end of the street. One shared place where everybody online can meet. It's always
// the same (nothing in it is saved, and nobody can rebuild it). Pure data + helpers (no DOM).
import { BASE_W, BASE_H, padLayout } from './world.js';

export const PUB = 'pub', PUB_NAME = 'The Soggy Badger';

/** The building: one big room with the bar on the left, the toilets in the back corner, and a beer garden out front. */
export function pubLayout() {
  const X0 = 3, X1 = 18, Z0 = 3, Z1 = 14; // indoor tiles, inclusive
  const tiles = Array.from({ length: BASE_H }, (_, z) => Array.from({ length: BASE_W }, (_, x) => {
    if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1) return x >= 16 && z <= 5 ? 't' : 'f';
    return z > Z1 && (x === 6 || x === 7 || (x >= 10 && x <= 18 && z >= 16 && z <= 18)) ? 'p' : 'g';
  }).join(''));
  const h = Array.from({ length: BASE_H + 1 }, () => Array(BASE_W).fill('0')), v = Array.from({ length: BASE_H }, () => Array(BASE_W + 1).fill('0'));
  for (let x = X0; x <= X1; x++) { h[Z0][x] = '1'; if (x !== 6 && x !== 7) h[Z1 + 1][x] = '1'; }
  for (let z = Z0; z <= Z1; z++) { v[z][X0] = '1'; v[z][X1 + 1] = '1'; }
  for (let x = 16; x <= 18; x++) h[6][x] = '1';   // the toilets
  for (let z = 3; z <= 4; z++) v[z][16] = '1';
  const items = [
    ['barshelf', 4, 3, 'S'], ['barshelf', 5, 3, 'S'], ['barshelf', 6, 3, 'S'], ['barshelf', 7, 3, 'S'],
    ['bar', 3, 5, 'S'], ['bar', 4, 5, 'S'], ['bartaps', 5, 5, 'S'], ['bartaps', 6, 5, 'S'], ['bar', 7, 5, 'S'], ['bar', 8, 5, 'S'], ['bar', 9, 5, 'S'], ['bar', 9, 4, 'E'], ['bar', 9, 3, 'E'],
    ['barstool', 4, 6, 'N'], ['barstool', 7, 6, 'N'], ['barstool', 9, 6, 'N'],
    ['stereo', 12, 3, 'S'], ['karaoke', 14, 3, 'S'], ['floorlamp', 11, 3, 'S'],
    ['toilet', 17, 3, 'S'], ['bsink', 18, 3, 'S'],
    ['pooltable', 13, 8, 'S'], ['dartboard', 18, 8, 'W'], ['fruit', 18, 11, 'W'], ['fruit', 18, 12, 'W'],
    ['table', 4, 10, 'S'], ['chair', 4, 9, 'S'], ['chair', 5, 9, 'S'], ['chair', 4, 11, 'N'], ['chair', 5, 11, 'N'],
    ['table', 10, 12, 'S'], ['chair', 10, 11, 'S'], ['chair', 11, 13, 'N'],
    ['floorlamp', 3, 14, 'N'], ['floorlamp', 18, 14, 'N'], ['plant', 15, 14, 'N'],
    ['pubsign', 9, 17, 'S'], ['bench', 11, 17, 'S'], ['bench', 14, 17, 'S'], ['bench', 17, 17, 'S'],
    ['tree', 1, 4, 'S'], ['tree', 20, 9, 'S'], ['tree', 1, 13, 'S'], ['bush', 4, 17, 'S'], ['bush', 2, 18, 'S'], ['bush', 20, 16, 'S'],
    ['bigwindow', 10, 14, 'N'], ['bigwindow', 13, 14, 'N'], ['window', 4, 14, 'N'], ['window', 16, 14, 'N'], ['bigwindow', 3, 11, 'E'], ['window', 18, 9, 'W'],
  ].map(([type, x, z, face], i) => ({ uid: 'pub' + i, type, x, z, face }));
  return { ...padLayout({ v: 2, rev: 0, tiles, walls: { h: h.map(r => r.join('')), v: v.map(r => r.join('')) }, items }), meta: null, roof: { s: 'hip', c: 2 } };
}
/** Where the landlady stands (starting-lot tile), and which bit of bar she belongs to. */
export const LANDLADY = { id: 'sheila', traits: ['gossip', 'menace'], name: 'Big Sheila', at: [6, 4], look: { skin: 1, hair: 4, shirt: 6, pants: 2, style: 3, form: 1, build: 2, height: 1, top: 1 },
  hi: ["What'll it be, trouble?", 'We have beer, and we have other beer.', "If you're sick on the floor, you name it and you keep it.", 'No tabs. Not after Dave.', 'The badger is real. Do not ask about the badger.', 'Mind that stool. It bites.', "Happy hour's at four. It's never been happy.", "You again. I'd just got the smell out."],
  serve: ['Get that down you.', "Don't smell it first.", "That's older than you, that.", 'Cheers, sweetcheeks.', "That'll put hairs on your chest. Or take them off.", "If it fizzes, that's the glass.", 'Sip it. Well. Aim it.'] };

/** What's on at the bar. booze = how drunk it makes you; gain = need points per second while it goes down. */
export const PUB_MENU = {
  pint: { name: "Pint of Badger's Bottom", icon: '🍺', cost: 6, booze: 22, gain: { fun: 4, hunger: 0.5, bladder: -4 } },
  shot: { name: 'Mystery shot', icon: '🥃', cost: 9, booze: 16, gain: { fun: 6 }, mystery: true },
  water: { name: 'Water, like a coward', icon: '💧', cost: 0, booze: -18, gain: { bladder: -2, fun: -0.5 } },
  chips: { name: 'Chips and something brown', icon: '🍟', cost: 8, booze: -5, gain: { hunger: 9, fun: 1 } },
  egg: { name: 'Pickled egg (vintage 1994)', icon: '🥚', cost: 3, booze: 0, gain: { hunger: 5 }, dodgy: 0.35 },
};
export const PUB_LINES = ["I've been in here since Thursday. Which Thursday, I couldn't say.", 'That fruit machine owes me a kitchen.', 'My wife thinks I am at the gym. I think I am at the gym.',
  "Don't sit there, that's Keith's. Keith's dead. Still his.", 'One more and I am telling Karen what I think.', 'The pool cue is load-bearing.', 'I invented crisps. Look it up.', 'Who keeps singing?', "I swapped my wife for {thing} in here. She drove the bargain.", "{person} still owes me {num} pints and {thing}.", "I was {job} once. For {num} minutes.", "My {bit}'s gone to sleep. Lucky bastard.", 'I would fight the moon.', 'They changed the crisps in 2009 and I have never been the same.', "I'm not crying, it's the pickled eggs.", 'Is this my pint or is it soup?', 'I came in for the toilet. That was eight years ago.', 'My horse won! I do not own a horse. Whose horse have I got?'];

/** Karaoke: our own terrible songs. */
export const SONGS = [
  { name: "Officer, Those Aren't My Trousers", lines: ['🎵 Officer, those are not my trousers...', '🎵 ...though I agree they fit me WELL!', '🎵 And that is not my wheelie bin, sir...', '🎵 ...but I can EXPLAIN THE SMELL!'] },
  { name: 'Faulty Boiler of Love', lines: ['🎵 My heart is like a faulty boiler...', '🎵 ...it bangs all night and then goes COLD!', '🎵 You called a man, he sucked his teeth, girl...', '🎵 ...said "ooh, this model\'s OLD!"'] },
  { name: 'Bin Day (Don\'t You Leave Me)', lines: ['🎵 You said that you would stay for ever...', '🎵 ...you left on BIN DAY!', '🎵 I chased your taxi with the recycling...', '🎵 ...it was the WRONG WEEK ANYWAY!'] },
  { name: 'The Raccoon Was Right', lines: ['🎵 He looked at me behind the toaster...', '🎵 ...he looked at what my life had BEEN!', '🎵 He shook his head and took my sandwich...', '🎵 ...the wisest eyes I EVER SEEN!'] },
];
export const SING_VERDICTS = [
  { min: 85, icon: '👑', text: 'Grown men wept. Sheila rang the bell. They want you buried here.', tips: 70, mood: 'hyped' },
  { min: 60, icon: '🎤', text: 'Actual applause, from actual hands.', tips: 35, mood: 'hyped' },
  { min: 35, icon: '🫤', text: 'Someone clapped, but it was to kill a fly.', tips: 8 },
  { min: 0, icon: '🐕', text: 'Dogs are howling three streets away. One of them was better.', tips: 0, mood: 'guilty' },
];

/** One pull of the fruit machine: { reels: [3 icons], mult }. Pays back about 90% in the long run, like a kind one. */
const REELS = ['🍒', '🦡', '👑', '🍋', '🔔', '💩'];
const PAYS = [{ p: 0.003, mult: 50, r: ['👑', '👑', '👑'] }, { p: 0.015, mult: 15, r: ['🦡', '🦡', '🦡'] }, { p: 0.05, mult: 5, r: ['🍒', '🍒', '🍒'] },
  { p: 0.14, mult: 2, r: ['🍒', '🍒', null] }, { p: 0.03, mult: 0, r: ['💩', '💩', '💩'] }];
export function spin(rnd = Math.random) {
  let x = rnd();
  for (const w of PAYS) {
    if (x < w.p) return { reels: w.r.map(s => s || REELS[1 + Math.floor(rnd() * 5)]), mult: w.mult };
    x -= w.p;
  }
  const a = Math.floor(rnd() * 6), b = (a + 1 + Math.floor(rnd() * 5)) % 6; // (never two the same next to each other)
  return { reels: [REELS[a], REELS[b], REELS[(b + 1 + Math.floor(rnd() * 5)) % 6]].map((s, i, r) => (i === 2 && s === '🍒' && r.filter(q => q === '🍒').length > 1 ? '🍋' : s)), mult: 0 };
}
export const anyReel = () => REELS[Math.floor(Math.random() * REELS.length)];
export const FRUIT_PAYS = '👑👑👑 ×50 · 🦡🦡🦡 ×15 · 🍒🍒🍒 ×5 · 🍒🍒 ×2';

/** Darts: how far off the middle you stopped it (0-1) → points. */
export const dart = (off) => (off < 0.05 ? 50 : off < 0.14 ? 25 : off < 0.3 ? 18 : off < 0.5 ? 11 : off < 0.75 ? 4 : 0);
export const DART_SAYS = { 50: 'BULLSEYE!', 25: 'Ooh, lovely.', 18: 'Respectable.', 11: 'Hm.', 4: 'That hit the wall first.', 0: "That's in Keith." };
