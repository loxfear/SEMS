// Social interactions, relationships, self actions and the characters' inner monologue.
// Pure data + helpers (no DOM). Adult humor: crude, sweary, but never explicit.

/**
 * Social actions you can do to another player.
 * rel: relationship change {f: friendship, r: romance} applied on both sides.
 * need: minimum relationship *you* need with them. ask: they have to say yes first.
 * bed: happens on the nearest bed.  fail: what happens if you try without `need`.
 */
export const SOCIAL = {
  chat:   { id: 's_chat', label: 'Chat', icon: '💬', anim: 'chat', dur: 6, gain: { social: 5 }, skill: { charisma: 0.05 }, recv: { social: 20 }, rel: { f: 4 }, verb: 'is chatting with' },
  joke:   { id: 's_joke', label: 'Tell a dirty joke', icon: '🤭', anim: 'chat', dur: 5, gain: { social: 4, fun: 3 }, skill: { charisma: 0.06 }, recv: { social: 10, fun: 12 }, rel: { f: 3 }, verb: 'told a filthy joke to' },
  wave:   { id: 's_wave', label: 'Wave', icon: '👋', anim: 'wave', dur: 2.5, gain: { social: 3 }, recv: { social: 6 }, rel: { f: 1 }, verb: 'waved at' },
  hug:    { id: 's_hug', label: 'Hug', icon: '🤗', anim: 'hug', dur: 3, gain: { social: 7 }, skill: { charisma: 0.03 }, recv: { social: 18 }, rel: { f: 4 }, verb: 'hugged' },
  dance:  { id: 's_dance', label: 'Dance together', icon: '💃', anim: 'dance', dur: 8, gain: { fun: 4, social: 3 }, skill: { charisma: 0.03, fitness: 0.02 }, recv: { fun: 12, social: 15 }, rel: { f: 3 }, verb: 'is dancing with' },
  flirt:  { id: 's_flirt', label: 'Flirt', icon: '😏', anim: 'chat', dur: 5, gain: { social: 5, fun: 2 }, skill: { charisma: 0.05 }, recv: { social: 10, fun: 6 }, rel: { r: 6, f: 1 },
            need: { f: 15 }, fail: { rel: { f: -3, r: -2 }, msg: 'found that creepy as hell 😬', verb: 'awkwardly hit on' }, verb: 'is flirting with' },
  kiss:   { id: 's_kiss', label: 'Make out', icon: '💋', anim: 'kiss', dur: 6, gain: { social: 8, fun: 5 }, recv: { social: 15, fun: 8 }, rel: { r: 8, f: 2 }, need: { r: 25 }, ask: true, verb: 'is making out with',
            askText: 'wants to make out with you 💋', yes: 'Pucker up 💋', no: 'Ew, no' },
  woohoo: { id: 's_woohoo', label: 'WooHoo', icon: '🔥', anim: 'woohoo', dur: 18, gain: { fun: 6, social: 4, energy: -1, hygiene: -1 }, recv: { fun: 6, social: 4 }, rel: { r: 10, f: 3 }, need: { r: 50 }, ask: true, bed: true, seat: true, verb: 'is WooHoo-ing with',
            askText: 'wants to WooHoo 😏🔥', yes: 'Hell yes 🔥', no: 'Not tonight, I have a headache' },
  insult: { id: 's_insult', label: 'Insult their mom', icon: '🤬', anim: 'chat', dur: 4, gain: { fun: 3, social: 2 }, recv: { fun: -6, social: -4 }, rel: { f: -8, r: -3 }, verb: 'insulted the mother of', react: { id: 'solo_talk', anim: 'chat', icon: '😤', dur: 3 } },
  fart:   { id: 's_fart', label: 'Fart in their face', icon: '💨', anim: 'fart', dur: 3, gain: { fun: 6 }, recv: { hygiene: -12, fun: -4 }, rel: { f: -5, r: -4 }, verb: 'farted right in the face of', react: { id: 'solo_wave', anim: 'wave', icon: '🤢', dur: 3 } },
  slap:   { id: 's_slap', label: 'Slap', icon: '🖐️', anim: 'slap', dur: 2, gain: { fun: 2 }, recv: { fun: -8, social: -2 }, rel: { f: -12, r: -6 }, verb: 'slapped', react: { id: 'solo_cry', anim: 'cry', icon: '😢', dur: 4 } },
};

/** Things you do on your own (tap yourself). aoe: nearby players notice. */
export const SELF_ACTIONS = [
  { id: 'solo_dance', label: 'Dance', icon: '💃', anim: 'dance', dur: 8, gain: { fun: 3, energy: -0.5 } },
  { id: 'solo_fart', label: 'Rip a massive fart', icon: '💨', anim: 'fart', dur: 3, gain: { fun: 5 }, aoe: { msg: 'ripped a massive fart. It reeks 🤢', recv: { hygiene: -6, fun: -2 } } },
  { id: 'solo_burp', label: 'Burp the alphabet', icon: '🫧', anim: 'chat', dur: 5, gain: { fun: 4 }, aoe: { msg: 'burped the whole alphabet. Classy.', recv: { fun: 3 } } },
  { id: 'solo_scream', label: 'Scream into the void', icon: '😱', anim: 'wave', dur: 4, gain: { fun: 3, energy: -1 }, aoe: { msg: 'is screaming into the void. Same.', recv: {} } },
  { id: 'solo_flex', label: 'Flex on nobody', icon: '💪', anim: 'flex', dur: 5, gain: { fun: 2 }, skill: { fitness: 0.02 } },
  { id: 'solo_cry', label: 'Have a little cry', icon: '😢', anim: 'cry', dur: 8, gain: { fun: 1.5 } },
  { id: 'solo_talk', label: 'Talk to yourself', icon: '🗯️', anim: 'chat', dur: 6, gain: { social: 1.5 }, skill: { charisma: 0.02 } },
  { id: 'solo_wave', label: 'Wave', icon: '👋', anim: 'wave', dur: 2.5, gain: {} },
];

// ----- relationships -----
export const REL_MAX = 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function relOf(rels, pid) { return rels[pid] || { n: '', f: 0, r: 0 }; }
export function changeRel(rels, pid, name, d) {
  const cur = rels[pid] || { n: name, f: 0, r: 0 };
  cur.n = String(name || cur.n || '').slice(0, 16);
  cur.f = clamp(cur.f + (d.f || 0), -REL_MAX, REL_MAX);
  cur.r = clamp(cur.r + (d.r || 0), 0, REL_MAX);
  cur.t = Date.now();
  rels[pid] = cur;
  // keep the save small: drop the least recent if there are too many
  const ids = Object.keys(rels);
  if (ids.length > 40) { ids.sort((a, b) => (rels[a].t || 0) - (rels[b].t || 0)); delete rels[ids[0]]; }
  return cur;
}
export function relLabel(rel) {
  if (rel.r >= 60) return '❤️‍🔥 Lovers';
  if (rel.r >= 30) return '😍 Crushing hard';
  if (rel.f >= 60) return '👯 Best friends';
  if (rel.f >= 25) return '😊 Friends';
  if (rel.f <= -40) return '🖕 Sworn enemies';
  if (rel.f <= -10) return "😒 Can't stand them";
  return '🙂 Acquaintances';
}
export function sanitizeRels(x) {
  const out = {};
  if (!x || typeof x !== 'object') return out;
  for (const [k, v] of Object.entries(x).slice(0, 40)) {
    if (!/^[a-z0-9]{6,16}$/.test(k) || !v || typeof v !== 'object') continue;
    out[k] = { n: String(v.n || '').slice(0, 16), f: clamp(+v.f || 0, -REL_MAX, REL_MAX), r: clamp(+v.r || 0, 0, REL_MAX), t: +v.t || 0 };
  }
  return out;
}
export function meetsNeed(rel, need) {
  if (!need) return true;
  return (need.f === undefined || rel.f >= need.f) && (need.r === undefined || rel.r >= need.r);
}

// ----- inner monologue -----
export const NEED_THOUGHTS = {
  hunger: ["I'd kill for a fucking sandwich", 'My stomach is eating itself', 'Is it rude to eat the houseplant?', 'Hangry. Very hangry.'],
  energy: ["I'm so tired I can hear colors", 'Bed. Now. Or I die.', 'Running on spite and fumes'],
  bladder: ['Gotta piss like a racehorse', "Don't sneeze. Don't sneeze.", "That bush is looking real tempting"],
  hygiene: ['Is that smell… me? Oh god, it is', "I smell like a gym sock's gym sock", 'My armpits have a pulse'],
  fun: ['Bored. So bored. Fuck.', 'I could watch paint dry. That would be an upgrade.', 'Entertain me, damn it'],
  social: ['Will anyone love me?', "I'd hug a raccoon right now", 'Talking to the plant again…'],
};
export const IDLE_THOUGHTS = [
  "Did I leave the stove on? Who cares.",
  'I should drink more water. *opens beer*',
  "I'm not lazy, I'm in energy-saving mode",
  'What if birds are just sky rats?',
  'Note to self: buy more toilet paper',
  "I'm one bad day away from moving to the woods",
  'Is it too early for wine? No.',
  'My ass is a national treasure',
  'Somebody tell me I look hot',
  "Taxes? Never heard of 'em",
  'I could totally fight a goose',
  'Who keeps eating my leftovers?! Oh. Me.',
  'Budget: 🪙0 for bullshit. Spent: 🪙all of it on bullshit.',
  'Life is short. Fart loud.',
];
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
