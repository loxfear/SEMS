// Growing things, mixing them with whatever's under the sink, and selling them to the neighbours.
// All made up: pretend plants with pretend effects. Pure data + helpers (no DOM).

/** min = real minutes to grow, n = how many you get, price = what one is worth. Sales you need before the seeds are offered: `after`. */
export const CROPS = {
  tomato: { name: 'Tomatoes', icon: '🍅', seed: 5, min: 4, n: 3, price: 9, legal: true, eat: 10, leaf: '#4f9d4a', fruit: '#d8392f' },
  chilli: { name: 'Arse-burner chillies', icon: '🌶️', seed: 10, min: 7, n: 4, price: 13, legal: true, eat: 5, leaf: '#3f8a3f', fruit: '#e0532a' },
  pumpkin: { name: 'Pumpkins', icon: '🎃', seed: 18, min: 14, n: 2, price: 55, legal: true, eat: 30, leaf: '#5d8f3a', fruit: '#e58a2a' },
  giggle: { name: 'Giggleweed', icon: '🌿', seed: 25, min: 9, n: 4, price: 26, leaf: '#7bbf3f', fruit: '#c9e26a' },
  snore: { name: 'Snorewort', icon: '🪻', seed: 35, min: 12, n: 4, price: 36, after: 8, leaf: '#5a7fa8', fruit: '#9b7bd0' },
  moon: { name: 'Moon Caps', icon: '🍄', seed: 50, min: 16, n: 4, price: 50, after: 25, leaf: '#e9dcc3', fruit: '#7fd6e0' },
};
/** What you can stir in. `fx` = what it does to whoever takes it: an animation, and sometimes their size or their feet leaving the floor. */
export const MIXERS = {
  beans: { name: 'Beans', icon: '🥫', cost: 6, adj: 'Trumpeting', mult: 1.35, anim: 'fart' },
  coffee: { name: 'Instant coffee', icon: '☕', cost: 8, adj: 'Jittery', mult: 1.4, anim: 'dance' },
  yoghurt: { name: 'Old yoghurt', icon: '🥛', cost: 6, adj: 'Tiny', mult: 1.5, anim: 'cry', size: 0.55 },
  protein: { name: 'Protein powder', icon: '💪', cost: 14, adj: 'Massive', mult: 1.6, anim: 'flex', size: 1.4 },
  glitter: { name: 'Craft glitter', icon: '✨', cost: 12, adj: 'Fabulous', mult: 1.55, anim: 'twerk' },
  paste: { name: 'Toothpaste', icon: '🪥', cost: 16, adj: 'Floating', mult: 1.7, anim: 'wave', float: 0.55 },
};
const BEST = { giggle: 'beans', snore: 'protein', moon: 'glitter' };  // made for each other: worth a lot more
const WORST = { giggle: 'yoghurt', snore: 'coffee', moon: 'beans' };  // and the ones that taste of regret
export const MIX_MAX = 4;   // per batch
export const ORDER_MS = 24 * 60000;  // how long a customer waits for an order: one game day
export const DAVE_AFTER = 15, DAVE_MAX = 10, DAVE_MS = 10 * 60000, DAVE_CUT = 0.3; // Drunk Dave sells for you, even while you're not playing
/** Somebody texts you wanting something particular, and pays well over the odds for it. */
export function newOrder(sold, names) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const c = pick(Object.keys(CROPS).filter(k => !CROPS[k].legal && sold >= (CROPS[k].after || 0)));
  const key = Math.random() < 0.7 ? `${c}+${pick(Object.keys(MIXERS))}` : c, n = 2 + Math.floor(Math.random() * 3);
  return { who: pick(names), key, n, pay: Math.round(n * Math.max(product(key).price, CROPS[c].price) * 1.9), until: Date.now() + ORDER_MS };
}
export const ORDER_LINES = ["It's for a funeral.", 'My mum is visiting.', 'No questions. Please ask no questions.', "It's book club tonight.", 'The dog ate the last lot. The dog wants more.', 'I have a job interview.'];
export const DEAL_MAX = 3;  // per customer per game day

/** Stash keys: 'giggle', or 'giggle+beans' once it's been mixed. */
export function product(key) {
  const [c, m] = String(key).split('+');
  const crop = Object.hasOwn(CROPS, c) ? CROPS[c] : null, mix = m && Object.hasOwn(MIXERS, m) ? MIXERS[m] : null;
  if (!crop || (m !== undefined && (!mix || crop.legal))) return null;
  const best = mix && BEST[c] === m, worst = mix && WORST[c] === m;
  const price = Math.round(crop.price * (mix ? mix.mult * (best ? 1.4 : worst ? 0.5 : 1) : 1));
  return { key, crop, mix, mixKey: m, best, worst, price, icon: crop.icon, legal: !!crop.legal, name: (best ? '⭐ ' : '') + (mix ? mix.adj + ' ' : '') + crop.name };
}

/** { stash: { key: n }, heat: 0-100, at: when heat was last counted, sold: total, day, dealt: { neighbour: n } } */
export function sanitizeFarm(f) {
  const out = { stash: {}, heat: 0, at: Date.now(), sold: 0, day: 0, dealt: {}, best: [], order: null, dave: null };
  if (!f || typeof f !== 'object') return out;
  const num = (v, max) => Math.max(0, Math.min(max, +v || 0));
  for (const [k, v] of Object.entries(f.stash || {}).slice(0, 60)) if (product(k) && v > 0) out.stash[k] = Math.floor(num(v, 999));
  out.heat = num(f.heat, 100); out.at = num(f.at, Date.now()) || Date.now(); out.sold = Math.floor(num(f.sold, 1e6)); out.day = Math.floor(num(f.day, 1e6));
  const o = f.order, d = f.dave;
  if (o && product(o.key) && typeof o.who === 'string' && o.until > Date.now()) out.order = { who: o.who.slice(0, 24), key: o.key, n: Math.floor(num(o.n, 4)) || 1, pay: Math.floor(num(o.pay, 1500)), until: Math.min(+o.until, Date.now() + ORDER_MS) };
  if (d && product(d.key) && d.n > 0) out.dave = { key: d.key, n: Math.floor(num(d.n, DAVE_MAX)) || 1, at: Math.min(num(d.at, 1e15), Date.now() + DAVE_MS) };
  if (Array.isArray(f.best)) out.best = [...new Set(f.best)].filter(k => product(k)?.best).slice(0, 3);
  for (const [k, v] of Object.entries(f.dealt || {}).slice(0, 20)) if (/^[a-z]{2,10}$/.test(k)) out.dealt[k] = Math.floor(num(v, 9));
  return out;
}

/** A plant in a pot: { c: crop, t: planted at (ms), d: minutes it takes, w: times watered } */
export function sanitizePlant(g) {
  if (!g || typeof g !== 'object' || !Object.hasOwn(CROPS, g.c)) return null;
  return { c: g.c, t: Math.min(Date.now() + 60000, +g.t || 0), d: Math.max(0.5, Math.min(60, +g.d || 10)), w: Math.max(0, Math.min(3, g.w | 0)) };
}
export const grown = (g, now = Date.now()) => Math.max(0, Math.min(1, (now - g.t) / (g.d * 60000)));
/** Thirsty once in each third of its life; every drink brings the harvest closer. */
export const thirsty = (g, now = Date.now()) => grown(g, now) < 1 && g.w < 3 && g.w <= Math.floor(grown(g, now) * 3);
export const watered = (g) => ({ ...g, w: g.w + 1, d: g.d * 0.88 });

/** The cops, when you've been selling too openly. (Same shape as the life events.) */
export const RAID = { id: 'raid', icon: '🚓', title: 'Officer Dunk is at the door', text: "\"We've had reports of a smell. And of Gary, floating.\" He's looking past you. He's looking at the pots.", choices: [
  { icon: '🚽', label: 'Flush the lot', win: { text: "All gone. The sewer rats are having the best night of their lives.", flush: true, heat: -100 } },
  { icon: '🪙', label: 'A donation to the police ball', cost: 150, win: { text: "There is no police ball. There is now a police jet ski.", heat: -60 } },
  { icon: '😎', label: '"It\'s oregano, officer"', skill: 'charisma', odds: 0.35, win: { text: 'He put it on a pizza. He has not blinked since.', heat: -70, mood: 'smug' }, lose: { text: "Evidence bag, 🪙200 fine, and he kept the pizza.", money: -200, flush: true, heat: -60, mood: 'robbed' } },
  { icon: '🌿', label: 'Offer him some', odds: 0.45, win: { text: 'He gave you 🪙60, a hug and his handcuffs.', money: 60, heat: -100, mood: 'lucky' }, lose: { text: '"I have a drug test on Thursday," he sobbed, and fined you 🪙150.', money: -150, flush: true, heat: -60, mood: 'robbed' } },
] };
export const DEAL_LINES = {
  yes: ["I'm buying this for a friend. The friend is me.", 'Do you take coupons?', "It's for my back.", 'Put it in the hedge like last time.'],
  love: ['OH, that is the GOOD one.', 'I can hear my teeth. Lovely.', 'This is what church was supposed to be like.'],
  no: ['Not today, I have to operate a forklift.', "I'm off it. Until six.", 'Is that a wire? Are you wearing a wire?'],
  full: ["I've still got yesterday's. And yesterday's me.", "Any more and I'll meet God again."],
  karen: ['I am calling the police, the council AND your mother.', 'DRUGS! On a TUESDAY!'],
};
