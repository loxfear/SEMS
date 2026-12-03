// Daily goals: three silly tasks per game day, each pays out when done.
// Events are strings like 'act:cook' (started an action), 'work', 'earn' (amount), 'friend', 'sell'.

export const GOALS = [
  { id: 'dump', text: 'Take 2 massive dumps 💩', on: 'act:dump', n: 2, pay: 60 },
  { id: 'cook', text: 'Cook 2 (probably edible) meals 🍳', on: 'act:cook', n: 2, pay: 80 },
  { id: 'farts', text: 'Rip 3 farts 💨', on: 'act:solo_fart', n: 3, pay: 50 },
  { id: 'farton', text: "Fart in someone's face 💨", on: 'act:s_fart', n: 1, pay: 90 },
  { id: 'kiss', text: 'Make out with someone 💋', on: 'act:s_kiss', n: 1, pay: 150 },
  { id: 'insult', text: "Insult 2 people's moms 🤬", on: 'act:s_insult', n: 2, pay: 70 },
  { id: 'joke', text: 'Tell 2 dirty jokes 🤭', on: 'act:s_joke', n: 2, pay: 70 },
  { id: 'chat', text: 'Have 3 conversations 💬', on: 'act:s_chat', n: 3, pay: 60 },
  { id: 'work', text: 'Survive a work shift 💼', on: 'work', n: 1, pay: 100 },
  { id: 'beer', text: 'Crack open 3 cold ones 🍺', on: 'act:beer', n: 3, pay: 60 },
  { id: 'twerk', text: 'Twerk twice 🍑', on: 'act:twerk', n: 2, pay: 60 },
  { id: 'earn', text: 'Earn 🪙200', on: 'earn', n: 200, pay: 80 },
  { id: 'friend', text: 'Make a new friend 😊', on: 'friend', n: 1, pay: 120 },
  { id: 'sell', text: 'Sell 2 pretentious paintings 🎨', on: 'sell', n: 2, pay: 90 },
  { id: 'workout', text: 'Sweat like a pig twice 🏃', on: 'act:workout', n: 2, pay: 60 },
  { id: 'novel', text: 'Read a steamy romance novel 📙', on: 'act:sexbook', n: 1, pay: 50 },
  { id: 'cry', text: 'Have a good cry in the shower 😭', on: 'act:showercry', n: 1, pay: 50 },
  { id: 'bush', text: 'Pee in a bush like an animal 🌿', on: 'act:peebush', n: 1, pay: 50 },
  { id: 'docs', text: 'Watch some "documentaries" 🫣', on: 'act:docs', n: 1, pay: 50 },
  { id: 'scream', text: 'Scream into the void 😱', on: 'act:solo_scream', n: 1, pay: 40 },
  { id: 'clean', text: 'Haul out 3 piles of junk 🧹', on: 'cleaned', n: 3, pay: 90 },
  { id: 'party', text: 'Throw a house party 🎉', on: 'party', n: 1, pay: 120 },
  { id: 'repair', text: 'Fix something broken 🔧', on: 'repaired', n: 1, pay: 100 },
];

/** Same three goals for a given player and day, even after a reload. */
export function goalsForDay(day, seed) {
  let h = day * 2654435761;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const pool = [...GOALS], out = [];
  for (let i = 0; i < 3; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out;
}

export function sanitizeGoals(g) {
  const out = { day: 0, prog: {}, done: [] };
  if (!g || typeof g !== 'object') return out;
  out.day = g.day | 0;
  for (const def of GOALS) {
    const v = +g.prog?.[def.id];
    if (Number.isFinite(v) && v > 0) out.prog[def.id] = Math.min(def.n, v);
  }
  if (Array.isArray(g.done)) out.done = g.done.filter(id => GOALS.some(d => d.id === id)).slice(0, 3);
  return out;
}
