// Mastery: get a skill to 10 and something new opens up (one for each skill). Pure data + helpers (no DOM); the
// actions themselves are in main.js (masteryOptions, and the pub's bar for the bouncer and the plates).

export const MASTERY = {
  handy: { icon: '🔧', title: 'Master of Handiness',
    text: 'Tap any furniture at home that does you some good and pick ✨ Upgrade to deluxe. Gold trim, it fills your needs half as fast again, and the house is worth more.' },
  logic: { icon: '🧠', title: 'Master of Logic',
    text: "Sit at a computer and pick ✨ Hack the council. Once a week: halve your bill, or lose the police file on you. Don't get caught." },
  cooking: { icon: '🍳', title: 'Master of Cooking',
    text: "At the stove: ✨ Cook your signature dish. It fills you right up, and Sheila at the pub buys the plates you don't eat." },
  creativity: { icon: '🎨', title: 'Master of Creativity',
    text: 'At the easel: ✨ Paint a commission. Every day a neighbour wants their portrait done, and they pay properly.' },
  fitness: { icon: '💪', title: 'Master of Fitness',
    text: 'At the pub, from 6 PM: ✨ Work the door. Sheila pays you to throw people out. Once a night.' },
  charisma: { icon: '😎', title: 'Master of Charisma',
    text: 'Once a week, when Officer Dunk comes knocking, "It\'s oregano, officer" can\'t fail.' },
};

/** The trophies (and titles) for each one. */
export const MASTERY_TROPHIES = [
  ['handy', '🔧', 'Fix-It Legend'], ['logic', '🧠', 'Big Brain'], ['cooking', '🍳', 'Master Chef'],
  ['creativity', '🎨', 'Visionary'], ['fitness', '💪', 'Absolute Unit'], ['charisma', '😎', 'Smooth Operator'],
].map(([k, icon, title]) => ({ id: 'm_' + k, icon, title, text: `Get ${icon} ${MASTERY[k].title.replace('Master of ', '')} to 10`, on: 'master:' + k, n: 1, pay: 500 }));

export const DISHES = ['Famous Hotpot', 'Midnight Lasagne', 'Disgraceful Curry', 'Legendary Fry-Up', 'Suspicious Stew', 'Award-Losing Chilli', 'Sunday Roast (Any Day)', 'Notorious Pie'];
export const PLATE_PRICE = 45, PLATES_MAX = 6;

export const DOOR_STORIES = [
  'Threw out Gary for juggling pint glasses.', 'Refused a man dressed as a horse. Both halves.', 'Carried a stag do out one groom at a time.',
  'Stopped a fight over the jukebox. It was about Phil Collins.', 'Asked a pensioner for ID. She was flattered, then furious.', 'Nobody kicked off. You stood there looking massive. Paid anyway.',
];

/** One a game week for the hack and the silver tongue, one a game day for the door and the commission. */
export const WEEK = 7;
export const daysLeft = (last, every, day) => (last ? Math.max(0, last + every - day) : 0);

/** Who wants a portrait today (the same one all day). */
export const sitterFor = (locals, pid, day) => {
  let h = day * 31; for (const c of String(pid)) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return locals[h % locals.length];
};

export function sanitizePerks(p) {
  const o = p && typeof p === 'object' ? p : {}, n = (v, max) => Math.max(0, Math.min(max, Math.round(+v) || 0));
  return {
    told: Array.isArray(o.told) ? o.told.filter(k => MASTERY[k]).slice(0, 6) : [], // (masteries you've been told about)
    hack: n(o.hack, 1e6), tongue: n(o.tongue, 1e6), portrait: n(o.portrait, 1e6), door: n(o.door, 1e6), // (the day each was last used)
    half: o.half ? 1 : 0, // (the next bill comes in at half: hacked)
    dish: typeof o.dish === 'string' ? o.dish.slice(0, 60) : '', plates: n(o.plates, PLATES_MAX),
  };
}
