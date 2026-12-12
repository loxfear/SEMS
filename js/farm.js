// Growing things, mixing them with whatever's under the sink (or whatever else you grew), and selling them to the
// neighbours. All made up: pretend plants with pretend effects. Pure data + helpers (no DOM).

/** What a dose does to whoever takes it. val = how much it adds to the price; anim = what they do when they take
 *  it; size / float / sway = how it changes them for a while, puff = [colour, every s, height, back] what comes off
 *  them meanwhile (see avatar.js). */
export const EFFECTS = {
  giggly: { name: 'Giggly', icon: '🤣', val: 0.25, anim: 'dance', puff: ['#ffe066', 0.5, 1.8] },
  sleepy: { name: 'Sleepy', icon: '😴', val: 0.25, anim: 'sleep', puff: ['#9fb3d1', 0.55, 1.85] },
  trippy: { name: 'Trippy', icon: '🌀', val: 0.4, anim: 'dance', puff: ['rainbow', 0.22, 1.6] },
  wobbly: { name: 'Wobbly', icon: '🥴', val: 0.35, anim: 'idle', sway: 0.8, puff: ['#c9e26a', 0.6, 1.7] },
  gassy: { name: 'Trumpeting', icon: '💨', val: 0.2, anim: 'fart', puff: ['#9bc53d', 0.35, 0.4, -0.25] },
  jittery: { name: 'Jittery', icon: '⚡', val: 0.25, anim: 'dance', puff: ['#fff27a', 0.18, 1.3] },
  tiny: { name: 'Tiny', icon: '🫧', val: 0.4, anim: 'cry', size: 0.55 },
  massive: { name: 'Massive', icon: '💪', val: 0.45, anim: 'flex', size: 1.4 },
  fabulous: { name: 'Fabulous', icon: '✨', val: 0.4, anim: 'twerk', puff: ['#ffd84a', 0.2, 1.2] },
  floaty: { name: 'Floating', icon: '🎈', val: 0.55, anim: 'wave', float: 0.55 },
  spicy: { name: 'Spicy', icon: '🥵', val: 0.2, anim: 'cry', puff: ['#ffffff', 0.25, 1.75] },
  saucy: { name: 'Saucy', icon: '😏', val: 0.3, anim: 'kiss', puff: ['#ff7a5a', 0.5, 1.7] },
  spooky: { name: 'Spooky', icon: '👻', val: 0.3, anim: 'cry', puff: ['#e8e8f0', 0.4, 1.3] },
  chilled: { name: 'Chilled', icon: '🧊', val: 0.2, anim: 'chat', puff: ['#bfe9ff', 0.35, 1.6] },
  stinky: { name: 'Stinky', icon: '🤢', val: -0.15, anim: 'fart', puff: ['#8fa83a', 0.3, 0.9] },
  lovedup: { name: 'Loved-up', icon: '🥰', val: 0.35, anim: 'hug', puff: ['#ff5d8f', 0.4, 1.7] },
};
/** min = real minutes to grow, n = how many you get, price = what one is worth, fx = what it does (a crop you can't
 *  sell as a drug, `legal`, goes INTO mixes instead). Sales you need before the seeds are offered: `after`. */
export const CROPS = {
  tomato: { name: 'Tomatoes', icon: '🍅', seed: 5, min: 4, n: 3, price: 9, legal: true, eat: 10, fx: 'saucy', leaf: '#4f9d4a', fruit: '#d8392f' },
  cucumber: { name: 'Cucumbers', icon: '🥒', seed: 6, min: 5, n: 3, price: 9, legal: true, eat: 8, fx: 'chilled', leaf: '#4a8f3f', fruit: '#3f7d33' },
  onion: { name: 'Onions', icon: '🧅', seed: 4, min: 5, n: 3, price: 7, legal: true, eat: 6, fx: 'stinky', leaf: '#6fa35a', fruit: '#c98fb0' },
  chilli: { name: 'Arse-burner chillies', icon: '🌶️', seed: 10, min: 7, n: 4, price: 13, legal: true, eat: 5, fx: 'spicy', leaf: '#3f8a3f', fruit: '#e0532a' },
  sunflower: { name: 'Sunflowers', icon: '🌻', seed: 12, min: 8, n: 3, price: 15, legal: true, eat: 4, fx: 'lovedup', leaf: '#5d9a3e', fruit: '#f2c12e' },
  pumpkin: { name: 'Pumpkins', icon: '🎃', seed: 18, min: 14, n: 2, price: 55, legal: true, eat: 30, fx: 'spooky', leaf: '#5d8f3a', fruit: '#e58a2a' },
  giggle: { name: 'Giggleweed', icon: '🍃', seed: 25, min: 9, n: 4, price: 26, fx: 'giggly', leaf: '#7bbf3f', fruit: '#c9e26a' },
  snore: { name: 'Snorewort', icon: '🪻', seed: 35, min: 12, n: 4, price: 36, after: 8, fx: 'sleepy', leaf: '#5a7fa8', fruit: '#9b7bd0' },
  moon: { name: 'Moon Caps', icon: '🍄', seed: 50, min: 16, n: 4, price: 50, after: 25, fx: 'trippy', leaf: '#e9dcc3', fruit: '#7fd6e0' },
  cactus: { name: 'Wobble Cactus', icon: '🌵', seed: 70, min: 18, n: 4, price: 64, after: 45, fx: 'wobbly', leaf: '#4f8a5a', fruit: '#ff7aa2' },
};
/** Things you buy to stir in. (The legal crops go in too: see ADDS.) */
export const MIXERS = {
  beans: { name: 'Beans', icon: '🥫', cost: 6, fx: 'gassy', color: '#c46a32' },
  coffee: { name: 'Instant coffee', icon: '☕', cost: 8, fx: 'jittery', color: '#5b3a24' },
  yoghurt: { name: 'Old yoghurt', icon: '🥛', cost: 6, fx: 'tiny', color: '#f2efe4' },
  protein: { name: 'Protein powder', icon: '💪', cost: 14, fx: 'massive', color: '#d9c7a3' },
  glitter: { name: 'Craft glitter', icon: '✨', cost: 12, fx: 'fabulous', color: '#e7a6ff' },
  paste: { name: 'Toothpaste', icon: '🪥', cost: 16, fx: 'floaty', color: '#8fd3e8' },
};
/** Everything that can go in a mix: { name, icon, fx, color, cost (coins) | grown (one from your stash) }. */
export const ADDS = { ...MIXERS };
for (const [k, c] of Object.entries(CROPS)) if (c.legal) ADDS[k] = { name: c.name, icon: c.icon, fx: c.fx, color: c.fruit, grown: true };
// What you scooped out of the litter box: free, counted apart from the stash (farm.poo), and chopped on the board like veg
ADDS.poo = { name: 'Cat poo', icon: '💩', fx: 'stinky', color: '#6b4a2b', grown: true, poo: true };
export const POO_MAX = 30;
/** Adding one of these turns an effect that's already in there into another (then adds its own, if there's room). */
export const TURNS = {
  beans: { tiny: 'floaty', chilled: 'stinky' },
  coffee: { sleepy: 'giggly', wobbly: 'jittery' },
  yoghurt: { massive: 'tiny', spicy: 'chilled' },
  protein: { tiny: 'massive', sleepy: 'wobbly' },
  glitter: { stinky: 'fabulous', spooky: 'trippy' },
  paste: { stinky: 'chilled', gassy: 'floaty' },
  tomato: { giggly: 'saucy', spooky: 'lovedup' },
  cucumber: { spicy: 'chilled', jittery: 'sleepy' },
  onion: { lovedup: 'stinky', trippy: 'wobbly' },
  chilli: { sleepy: 'jittery', chilled: 'spicy', lovedup: 'saucy' },
  sunflower: { saucy: 'lovedup', wobbly: 'giggly' },
  pumpkin: { fabulous: 'spooky', jittery: 'trippy' },
  poo: { sleepy: 'trippy', giggly: 'wobbly', chilled: 'gassy' }, // (nobody knows why. Nobody wants to know)
};
export const MAX_ADDS = 4;  // mix-ins per product (so up to five effects)
export const MIX_MAX = 6;   // doses per batch
export const BIG_MAX = 60;  // doses per run of the industrial mixer (a mix-in goes a batch of MIX_MAX doses: so 10 of each)
export const ORDER_MS = 24 * 60000;  // how long a customer waits for an order: one game day
export const DAVE_AFTER = 15, DAVE_MAX = 10, DAVE_MS = 10 * 60000, DAVE_CUT = 0.3; // Drunk Dave sells for you, even while you're not playing

/** What a list of mix-ins does to a list of effects, one at a time. */
export function mixFx(fx, adds) {
  let out = [...fx];
  for (const a of adds) {
    const turn = TURNS[a] || {};
    out = [...new Set(out.map(e => turn[e] || e))];
    const own = ADDS[a].fx;
    if (!out.includes(own) && out.length < MAX_ADDS + 1) out.push(own);
  }
  return out;
}

// Names you've given your own products (main.js says where to find them: see useNames).
let names = () => ({});
export const useNames = (get) => { names = get; };

/** Stash keys: 'giggle', and once it's been mixed 'giggle+beans+chilli' (in the order they went in). */
export function product(key) {
  const [c, ...adds] = String(key).split('+');
  const crop = Object.hasOwn(CROPS, c) ? CROPS[c] : null;
  if (!crop || adds.length > MAX_ADDS || adds.some(a => !Object.hasOwn(ADDS, a)) || (adds.length && crop.legal)) return null;
  const fx = mixFx([crop.fx], adds);
  const extra = fx.reduce((n, e) => n + (e === crop.fx ? 0 : EFFECTS[e].val), 0);
  const price = Math.round(crop.price * Math.max(0.5, 1 + extra));
  const adj = fx.filter(e => e !== crop.fx).slice(-2).map(e => EFFECTS[e].name);
  const plain = (adj.length ? adj.join(' ') + ' ' : '') + crop.name + (fx.length > 3 ? ' Deluxe' : '');
  const last = [...fx].reverse().find(e => EFFECTS[e].anim && EFFECTS[e].anim !== 'idle');
  return { key, crop, cropKey: c, adds, fx, price, icon: crop.icon, legal: !!crop.legal, mixed: adds.length > 0, name: names()?.[key] || plain, plain, anim: last ? EFFECTS[last].anim : 'dance' };
}
/** "🤣 🎈 ✨": what something does, as icons. */
export const fxIcons = (fx) => fx.map(e => EFFECTS[e]?.icon || '').join(' ');

/** For the avatar: what a list of effects (or an old mixer name) does to someone's body. */
const OLD = Object.fromEntries(Object.entries(MIXERS).map(([k, m]) => [k, m.fx]));
export function fxList(v) {
  const list = (Array.isArray(v) ? v : v ? [v] : []).map(e => OLD[e] || e).filter(e => typeof e === 'string' && Object.hasOwn(EFFECTS, e));
  return [...new Set(list)].slice(0, MAX_ADDS + 1);
}
export function fxLook(list) {
  let size = 1, float = 0, sway = 0;
  for (const e of list) { const f = EFFECTS[e]; if (f.size) size *= f.size; float = Math.max(float, f.float || 0); sway = Math.max(sway, f.sway || 0); }
  return { size, float, sway };
}

/** Somebody texts you wanting something that does a particular thing, and pays well over the odds for it. */
export function newOrder(sold, names, found = []) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const open = Object.values(CROPS).filter(c => !c.legal && sold >= (c.after || 0));
  const can = [...new Set([...open.map(c => c.fx), ...found.filter(e => EFFECTS[e].val > 0)])]; // (something you know how to make)
  const fx = pick(can), n = 2 + Math.floor(Math.random() * 3), base = Math.max(...open.map(c => c.price));
  return { who: pick(names), fx, n, pay: Math.round(n * base * (1 + EFFECTS[fx].val) * 1.6), until: Date.now() + ORDER_MS };
}
export const ORDER_LINES = ["It's for a funeral.", 'My mum is visiting.', 'No questions. Please ask no questions.', "It's book club tonight.", 'The dog ate the last lot. The dog wants more.', 'I have a job interview.'];
export const DEAL_MAX = 3;  // per customer per game day
/** Silly names for a new product, to pick from. */
const NAME_A = ["Gary's", "Nan's", 'Council', 'Tuesday', 'Hedge', "Karen's", 'Bin Day', 'Wheelie', 'Allotment', 'Church Hall', "Dave's", 'Bus Stop'];
const NAME_B = ['Revenge', 'Surprise', 'Kush', 'Special', 'Dream', 'Haze', 'Mistake', 'Delight', 'Reserve', 'Regret', 'Blend', 'Lightning'];
export function nameIdeas(n = 3) {
  const out = new Set();
  while (out.size < n) out.add(NAME_A[Math.floor(Math.random() * NAME_A.length)] + ' ' + NAME_B[Math.floor(Math.random() * NAME_B.length)]);
  return [...out];
}

/** { stash: { key: n }, heat: 0-100, at: when heat was last counted, sold: total, day, dealt: { neighbour: n },
 *  best: effects you've found, book: products you've made, names: { key: what you called it }, likes: { neighbour: the
 *  effect they've let slip they love }, order, dave } */
export function sanitizeFarm(f) {
  const out = { stash: {}, poo: 0, heat: 0, at: Date.now(), sold: 0, day: 0, dealt: {}, best: [], book: [], names: {}, likes: {}, order: null, dave: null };
  if (!f || typeof f !== 'object') return out;
  const num = (v, max) => Math.max(0, Math.min(max, +v || 0));
  for (const [k, v] of Object.entries(f.stash || {}).slice(0, 80)) if (product(k) && v > 0) out.stash[k] = Math.floor(num(v, 999));
  out.poo = Math.floor(num(f.poo, POO_MAX));
  out.heat = num(f.heat, 100); out.at = num(f.at, Date.now()) || Date.now(); out.sold = Math.floor(num(f.sold, 1e6)); out.day = Math.floor(num(f.day, 1e6));
  const o = f.order, d = f.dave;
  if (o && typeof o.fx === 'string' && Object.hasOwn(EFFECTS, o.fx) && typeof o.who === 'string' && (o.left > 0 || o.until > Date.now())) out.order = { who: o.who.slice(0, 24), fx: o.fx, n: Math.floor(num(o.n, 4)) || 1, pay: Math.floor(num(o.pay, 3000)), until: Math.min(+o.until || 0, Date.now() + ORDER_MS), left: o.left > 0 ? Math.min(+o.left, ORDER_MS) : Math.min(+o.until - Date.now(), ORDER_MS) }; // (left: ms of play the customer still waits)
  if (d && product(d.key) && d.n > 0) out.dave = { key: d.key, n: Math.floor(num(d.n, DAVE_MAX)) || 1, at: Math.min(num(d.at, 1e15), Date.now() + DAVE_MS) };
  if (Array.isArray(f.best)) out.best = [...new Set(f.best)].filter(k => typeof k === 'string' && Object.hasOwn(EFFECTS, k));
  if (Array.isArray(f.book)) out.book = [...new Set(f.book)].filter(k => product(k)?.mixed).slice(-60);
  if (f.names && typeof f.names === 'object') for (const [k, v] of Object.entries(f.names).slice(0, 60)) if (product(k)?.mixed && typeof v === 'string' && v.trim()) out.names[k] = v.trim().slice(0, 28);
  for (const [k, v] of Object.entries(f.likes || {}).slice(0, 40)) if (/^[a-z0-9_]{2,16}$/.test(k) && Object.hasOwn(EFFECTS, v)) out.likes[k] = v;
  for (const [k, v] of Object.entries(f.dealt || {}).slice(0, 20)) if (/^[a-z]{2,10}$/.test(k)) out.dealt[k] = Math.floor(num(v, 9));
  return out;
}

/** A plant in a pot: { c: crop, t: planted at (ms), d: minutes it takes, w: times watered, p: had cat poo spread on it } */
export function sanitizePlant(g) {
  if (!g || typeof g !== 'object' || !Object.hasOwn(CROPS, g.c)) return null;
  return { c: g.c, t: Math.min(Date.now() + 60000, +g.t || 0), d: Math.max(0.5, Math.min(60, +g.d || 10)), w: Math.max(0, Math.min(3, g.w | 0)), ...(g.p ? { p: 1 } : {}) };
}
export const grown = (g, now = Date.now()) => Math.max(0, Math.min(1, (now - g.t) / (g.d * 60000)));
/** Thirsty once in each third of its life; every drink brings the harvest closer. */
export const thirsty = (g, now = Date.now()) => grown(g, now) < 1 && g.w < 3 && g.w <= Math.floor(grown(g, now) * 3);
export const watered = (g) => ({ ...g, w: g.w + 1, d: g.d * 0.88 });

/** The cops, when you've been selling too openly. (Same shape as the life events.) */
export const RAID = { id: 'raid', icon: '🚓', title: 'Officer Dunk is at the door', text: "\"We've had reports of a smell. And of Gary, floating.\" He's sniffing. If nobody answers, he's letting himself in for a look round.", choices: [
  { icon: '🚪', label: '"Have a look round, officer"', win: { search: true } }, // (he searches room by room: see grow.js)
  { icon: '🚽', label: 'Flush the lot', win: { text: "All gone. The sewer rats are having the best night of their lives.", flush: true, heat: -100 } },
  { icon: '🪙', label: 'A donation to the police ball', cost: 150, win: { text: "There is no police ball. There is now a police jet ski.", heat: -60 } },
  { icon: '😎', label: '"It\'s oregano, officer"', skill: 'charisma', odds: 0.35, win: { text: 'He put it on a pizza. He has not blinked since.', heat: -70, mood: 'smug' }, lose: { text: "Evidence bag, 🪙200 fine, and he kept the pizza.", money: -200, flush: true, heat: -60, mood: 'robbed' } },
  { icon: '🍃', label: 'Offer him some', odds: 0.45, win: { text: 'He gave you 🪙60, a hug and his handcuffs.', money: 60, heat: -100, mood: 'lucky' }, lose: { text: '"I have a drug test on Thursday," he sobbed, and fined you 🪙150.', money: -150, flush: true, heat: -60, mood: 'robbed' } },
] };
export const DEAL_LINES = {
  yes: ["I'm buying this for a friend. The friend is me.", 'Do you take coupons?', "It's for my back.", 'Put it in the hedge like last time.'],
  love: ['OH, that is the GOOD one.', 'I can hear my teeth. Lovely.', 'This is what church was supposed to be like.'],
  no: ['Not today, I have to operate a forklift.', "I'm off it. Until six.", 'Is that a wire? Are you wearing a wire?'],
  full: ["I've still got yesterday's. And yesterday's me.", "Any more and I'll meet God again."],
  karen: ['I am calling the police, the council AND your mother.', 'DRUGS! On a TUESDAY!'],
};
