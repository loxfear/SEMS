// Moonshine: veg from the garden goes in the mash tub, the mash goes through the still, and what comes out is
// rotgut. Put it in an oak cask and leave it (real days, not game ones) and it gets better and worth a lot more.
// Sheila buys it under the counter at the pub; the neighbours knock for a bottle; Customs come sniffing.
// Pure data + helpers (no DOM): main.js does the doing.
import { CROPS } from './farm.js';

/** What each crop turns into. mash = what it's called while it ferments; need = how many go in a mash; price = a bottle of rotgut (aged is worth more: GRADES). */
export const SPIRITS = {
  tomato: { mash: 'Tomato mash', name: 'Tomato schnapps', need: 6, price: 18, color: '#e8a08a' },
  cucumber: { mash: 'Cucumber mash', name: 'Cucumber gin', need: 6, price: 20, color: '#dff0d8' },
  onion: { mash: 'Onion mash', name: 'Onion vodka', need: 6, price: 15, color: '#f1eee6' },
  chilli: { mash: 'Chilli mash', name: 'Chilli firewater', need: 5, price: 24, color: '#e0703a' },
  sunflower: { mash: 'Sunflower-seed mash', name: 'Sunflower whiskey', need: 5, price: 26, color: '#c98a2e' },
  pumpkin: { mash: 'Pumpkin mash', name: 'Pumpkin rum', need: 3, price: 32, color: '#a0522d' },
};
/** How good it's got in the cask: after `days` real days. */
export const GRADES = [
  { name: 'Rotgut', icon: '🫗', days: 0, mult: 1 },
  { name: 'Decent', icon: '🥃', days: 1, mult: 1.8 },
  { name: 'Good', icon: '🍾', days: 3, mult: 3 },
  { name: 'Top shelf', icon: '👑', days: 7, mult: 5 },
];
export const REAL_DAY = 86400000;
export const FERMENT_MS = 24 * 60000;    // a mash takes a game day
export const STILL_MS = 2 * 60000;       // the still runs for two game hours
export const BOIL_MS = 6 * 60000;        // ...and boils over if it's left this long after that (more if you're handy)
export const CASK_MAX = 6;               // bottles in a cask
export const SHEILA_DAY = 6;             // bottles Sheila takes a game day
export const BOTTLE_MAX = 60;

/** Which grade a cask filled at `t` has got to by `now`. */
export function gradeAt(t, now = Date.now()) {
  const days = (now - t) / REAL_DAY;
  let g = 0; GRADES.forEach((x, i) => { if (days >= x.days) g = i; });
  return g;
}
/** Until the next grade (ms), or 0 if it's as good as it gets. */
export function nextGradeIn(t, now = Date.now()) {
  const g = gradeAt(t, now); if (g >= GRADES.length - 1) return 0;
  return t + GRADES[g + 1].days * REAL_DAY - now;
}
/** A bottle: 'tomato:2' → { key, spirit, grade, name, price, icon } */
export function bottle(key) {
  const [s, gs] = String(key).split(':'), g = +gs;
  if (!Object.hasOwn(SPIRITS, s) || !(g >= 0 && g < GRADES.length && Number.isInteger(g))) return null;
  const sp = SPIRITS[s], gr = GRADES[g];
  return { key, s, g, spirit: sp, grade: gr, crop: CROPS[s], icon: gr.icon, name: g ? `${gr.name} ${sp.name.toLowerCase()}` : `${sp.name} (rotgut)`, price: Math.round(sp.price * gr.mult) };
}
export const bottleKey = (s, g) => `${s}:${g}`;
/** "3 days 4 h" */
export function untilText(ms) {
  const h = Math.max(1, Math.ceil(ms / 3600000));
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} day${h >= 48 ? 's' : ''}${h % 24 ? ` ${h % 24} h` : ''}`;
}

/** me.still: { tubs: { uid: { c, t } }, casks: { uid: { s, n, t } }, run: { uid, c, t } | null, bottles: { key: n },
 *  heat: Customs' interest 0-100, at: when it was last counted, day: the game day Sheila last bought on, sheila: how
 *  many she's had that day, made: bottles you've ever made, sold } */
export function sanitizeStill(v) {
  const out = { tubs: {}, casks: {}, run: null, bottles: {}, heat: 0, at: Date.now(), day: 0, sheila: 0, made: 0, sold: 0 };
  if (!v || typeof v !== 'object') return out;
  const num = (x, max) => Math.max(0, Math.min(max, +x || 0)), uid = (k) => /^[a-zA-Z0-9_-]{1,24}$/.test(k), soon = Date.now() + 60000;
  for (const [k, t] of Object.entries(v.tubs || {}).slice(0, 30)) if (uid(k) && t && Object.hasOwn(SPIRITS, t.c)) out.tubs[k] = { c: t.c, t: Math.min(soon, num(t.t, 1e15)) };
  for (const [k, c] of Object.entries(v.casks || {}).slice(0, 30)) if (uid(k) && c && Object.hasOwn(SPIRITS, c.s) && c.n > 0) out.casks[k] = { s: c.s, n: Math.min(CASK_MAX, Math.floor(num(c.n, CASK_MAX))) || 1, t: Math.min(soon, num(c.t, 1e15)) };
  const r = v.run;
  if (r && uid(r.uid) && Object.hasOwn(SPIRITS, r.c)) out.run = { uid: r.uid, c: r.c, t: Math.min(soon, num(r.t, 1e15)) };
  for (const [k, n] of Object.entries(v.bottles || {}).slice(0, 40)) if (bottle(k) && n > 0) out.bottles[k] = Math.min(BOTTLE_MAX, Math.floor(num(n, BOTTLE_MAX)));
  out.heat = num(v.heat, 100); out.at = num(v.at, Date.now()) || Date.now();
  out.day = Math.floor(num(v.day, 1e6)); out.sheila = Math.floor(num(v.sheila, 99));
  out.made = Math.floor(num(v.made, 1e6)); out.sold = Math.floor(num(v.sold, 1e6));
  return out;
}

/** Customs: a man in a white van who has driven a long way to look in your barrels. */
export const CUSTOMS = { id: 'customs', traits: ['neat', 'loner'], name: 'Mr Pratt from Customs', look: { skin: 0, hair: 2, shirt: 4, pants: 2, style: 1, glasses: 1, build: -1, face: 0 },
  lines: ['Duty has been paid on that, has it?', 'I can smell an unlicensed copper coil at forty paces.', 'I drove up from Dover for this.', 'I have a form for everything. This is the form for that.', 'Lovely barrels. Whose are they?'] };
/** He comes round when Customs' interest in you is up (see main.js). The same shape as the life events, plus:
 *  csearch (he has a look round: see grow.js search), clean (and finds nothing), all (and finds everything),
 *  customs (his interest, up or down), empty (he pours the lot away), gift (he takes your best bottle). */
export const CUSTOMS_VISIT = { id: 'customs', icon: '🕵️', title: 'Customs are at the door', text: '"Mr Pratt, HM Customs. We\'ve had a report of a smell. Of fruit. Fermenting. Mind if I have a look in your barrels?" He has a clipboard and a torch.', choices: [
  { icon: '🚪', label: '"Come in, have a look"', win: { csearch: true } },
  { icon: '🛢️', label: 'Roll the barrels out the back first', skill: 'fitness', odds: 0.45, win: { csearch: true, clean: true, text: 'You were out the back door and over the fence with the lot before he got his shoes off.' },
    lose: { csearch: true, all: true, text: 'One got away from you and rolled all the way down the path. Into his shins.' } },
  { icon: '😎', label: '"It\'s for personal use"', skill: 'charisma', odds: 0.35, win: { text: 'Somehow you convinced him it was cough medicine. For a horse. He wished the horse well.', customs: -70, mood: 'smug' },
    lose: { text: '"All of it? Personally?" He poured the lot down the drain and fined you 🪙200.', money: -200, empty: true, customs: -50, mood: 'robbed' } },
  { icon: '🍾', label: 'Offer him your best bottle', odds: 0.6, need: (c) => c.good, win: { text: 'He held it up to the light. A single tear. He tucked it in his coat and left without another word.', gift: true, customs: -100, mood: 'lucky' },
    lose: { text: 'He drank it, said "lovely", and fined you 🪙150 for it.', gift: true, money: -150, customs: -40, mood: 'robbed' } },
  { icon: '🪙', label: 'Pay the "export duty"', cost: 250, win: { text: 'He wrote you a receipt for "miscellaneous". He seemed to like you more after that.', customs: -60 } },
] };

export const BOIL_LINES = ['The still boiled over. The kitchen smells like a brewery fell on a bonfire.', 'BANG. The lid went through the ceiling. The batch went everywhere else.', 'It boiled dry. The copper is now a very interesting colour.'];
export const SHEILA_SAYS = ['Under the counter. Quick.', "I'll call it the guest ale.", "I don't know you. Put it there.", 'If anyone asks, it came from Keith.', 'This is the good stuff. I can tell from the fumes.'];
/** A neighbour knocks wanting a bottle. */
export const BOTTLE_ASKS = ["It's my sister's wedding and the venue's dry. On purpose. Can you help?", "I've heard you make a little something. For medicinal purposes. My medicine.", "The vicar's coming for tea. I need to get through it.", "It's for a christening. Mostly for the dad.", "I've got the in-laws for a week. Any size bottle. Any."];
export const BOTTLE_VISIT = { id: 'bottle', who: 'buyer', icon: '🍾', title: 'A neighbour wants a bottle', at: 'door', when: (c) => c.bottles > 0 && c.hour >= 10 && c.hour < 23,
  knock: '{name} is at the door, looking left and right.', text: '"{ask}"', choices: [
    { icon: '🍾', label: 'Sell them your best bottle', need: (c) => c.bottles > 0, win: { sell: 'best', mult: 1.4, text: '"Oh, that\'s lovely. That\'s dangerous." They paid over the odds.', rel: { f: 4 }, say: 'Not a word. To anyone. Especially my wife.', then: 'leave' } },
    { icon: '🫗', label: 'Palm them off with rotgut as "the good stuff"', skill: 'charisma', odds: 0.5, need: (c) => c.rotgut, win: { sell: 'rotgut', mult: 3, text: "They couldn't tell. Nobody can tell. That's the beauty of it.", mood: 'smug', say: 'Ooh, it burns. That means quality.', then: 'leave' },
      lose: { sell: 'rotgut', mult: 1, text: 'They took one sniff and paid rotgut prices. And they\'ll tell people.', rel: { f: -4 }, say: 'This is paint stripper.', then: 'storm' } },
    { icon: '🤷', label: '"Never heard of it"', win: { text: 'They winked at you, very slowly, and left.', rel: { f: -1 }, then: 'leave' } },
  ], ignore: { text: 'They left a note: "I know you\'re in. I can smell it."', then: 'leave' } };
