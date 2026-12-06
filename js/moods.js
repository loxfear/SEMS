// Moods: things that happen to you stick for a while, and change how well you work and learn.
// Pure data + helpers (no DOM). `v` = how good or bad it feels, `min` = real minutes it lasts (1 = a game hour).

export const MOODS = {
  element: { icon: '🥰', label: 'In their element', v: 8, min: 5 },
  rested: { icon: '😴', label: 'Slept like the dead', v: 12, min: 10 },
  fresh: { icon: '🫧', label: 'Smells like a person', v: 6, min: 6 },
  fed: { icon: '🍳', label: 'Ate real food', v: 7, min: 6 },
  relieved: { icon: '💩', label: 'Two kilos lighter', v: 6, min: 4 },
  pumped: { icon: '💪', label: 'Feeling the gains', v: 8, min: 6 },
  wired: { icon: '☕', label: 'Vibrating slightly', v: 6, min: 4 },
  soaked: { icon: '♨️', label: 'Fully poached', v: 8, min: 6 },
  catharsis: { icon: '🥲', label: 'Cried it all out', v: 6, min: 5 },
  hyped: { icon: '🪞', label: 'Believes their own hype', v: 8, min: 5 },
  proud: { icon: '🎨', label: 'A serious artist now', v: 7, min: 6 },
  loved: { icon: '💋', label: 'Somebody likes them', v: 12, min: 8 },
  glow: { icon: '❤️‍🔥', label: 'Afterglow', v: 18, min: 10 },
  handy: { icon: '🔧', label: 'Fixed it without crying', v: 7, min: 6 },
  lucky: { icon: '🍀', label: 'On a roll', v: 12, min: 8 },
  legend: { icon: '🎉', label: 'Party legend', v: 22, min: 15 },
  partied: { icon: '🥳', label: 'Great night, no memory of it', v: 12, min: 10 },
  tipsy: { icon: '🍻', label: 'Pleasantly tipsy', v: 8, min: 4 },
  hammered: { icon: '🥴', label: 'Absolutely hammered', v: -4, min: 4 },
  hungover: { icon: '🤯', label: 'Hungover', v: -12, min: 7 },
  high: { icon: '🌈', label: 'Higher than the rent', v: 10, min: 5 },
  smug: { icon: '😏', label: 'Insufferably smug', v: 8, min: 6 },
  itchy: { icon: '🐛', label: 'Something bit them', v: -8, min: 6 },
  queasy: { icon: '🤢', label: 'Regrets that meal', v: -8, min: 4 },
  peed: { icon: '💦', label: 'Peed themselves', v: -18, min: 6 },
  floor: { icon: '🤕', label: 'Woke up on the floor', v: -10, min: 6 },
  slapped: { icon: '🖐️', label: 'Got slapped', v: -8, min: 4 },
  insulted: { icon: '🤬', label: 'Still thinking of a comeback', v: -6, min: 4 },
  robbed: { icon: '💸', label: 'Got ripped off', v: -12, min: 8 },
  guilty: { icon: '😬', label: 'A little ashamed', v: -7, min: 5 },
  flop: { icon: '🦗', label: 'Nobody had fun', v: -14, min: 8 },
  ick: { icon: '😖', label: 'That was NOT for them', v: -6, min: 4 },
  starving: { icon: '🦴', label: 'Starving', v: -12, min: 1 },
  soggy: { icon: '🌧️', label: 'Soaked to the pants', v: -8, min: 5 },
  freezing: { icon: '🥶', label: 'Freezing their bits off', v: -8, min: 5 },
  sunny: { icon: '😎', label: 'Sun on their face', v: 7, min: 6 },
  snowball: { icon: '☃️', label: 'Built a rude snowman', v: 10, min: 8 },
  living: { icon: '🌟', label: 'Living the dream', v: 14, min: 10 },
  wed: { icon: '💒', label: 'Just married', v: 20, min: 20 },
  heartbroken: { icon: '💔', label: 'Heartbroken', v: -16, min: 12 },
  jealous: { icon: '😡', label: 'Saw what you did', v: -12, min: 8 },
  haunted: { icon: '👻', label: 'Heard something', v: -6, min: 6 },
  sugar: { icon: '🍩', label: 'Sugar rush', v: 7, min: 4 },
  bargain: { icon: '🎸', label: 'Got a bargain', v: 7, min: 6 },
  deadmans: { icon: '👔', label: "Wearing a dead man's suit", v: 5, min: 8 },
  saint: { icon: '😇', label: 'A good person, technically', v: 8, min: 8 },
};

/** Finishing one of these (by action id) leaves you in a mood. */
export const MOOD_AFTER = {
  sleep: 'rested', shower: 'fresh', cook: 'fed', grill: 'fed', dump: 'relieved', workout: 'pumped', coffee: 'wired',
  soak: 'soaked', bathsoak: 'soaked', binsnack: 'queasy', punch: 'pumped', showercry: 'catharsis', solo_cry: 'catharsis', mirror: 'hyped', paint: 'proud', s_kiss: 'loved', s_woohoo: 'glow',
  repair: 'handy', bed_gross: 'itchy', sketchsleep: 'itchy', petraccoon: 'itchy', fridge_gross: 'queasy', oldpizza: 'queasy',
  passout: 'floor',
};

export const MOOD_MAX = 30;

export function sanitizeMoods(list, now = Date.now()) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const m of list.slice(0, 20)) {
    const def = Object.hasOwn(MOODS, m?.id) ? MOODS[m.id] : null, until = +m?.until;
    if (!def || !(until > now) || out.some(o => o.id === m.id)) continue;
    out.push({ id: m.id, until: Math.min(until, now + def.min * 60000) });
  }
  return out;
}

/** Add a mood, or start its clock again. */
export function addMood(list, id, now = Date.now()) {
  const def = MOODS[id]; if (!def) return list;
  return [...list.filter(m => m.id !== id), { id, until: now + def.min * 60000 }];
}

/** Everything you're feeling, added up (-30..30). */
export function moodSum(list) {
  return Math.max(-MOOD_MAX, Math.min(MOOD_MAX, list.reduce((n, m) => n + MOODS[m.id].v, 0)));
}
