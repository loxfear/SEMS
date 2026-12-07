// Life goals: one big dream per character, in four stages. Each stage pays, and finishing the lot gets you a
// trophy (and the title that comes with it, see trophies.js). Pure data + helpers (no DOM).
// `on` = the same events the daily goals and trophies use (see goals.js). Each stage counts from when it starts.

export const LIFE = [
  { id: 'tycoon', icon: '🏚️', name: 'Property Tycoon', text: 'Buy wrecks, fix them, flog them. Become your own landlord.', stages: [
    { text: 'Fix 5 broken things', on: 'repaired', n: 5 },
    { text: 'Haul out 20 piles of junk', on: 'cleaned', n: 20 },
    { text: 'Flip your first house', on: 'sold', n: 1 },
    { text: 'Flip 3 more houses', on: 'sold', n: 3 },
  ] },
  { id: 'pub', icon: '🍺', name: 'Pub Legend', text: 'Have your own stool. Have your own tankard. Have no liver.', stages: [
    { text: 'Crack open 10 cold ones', on: 'act:beer', n: 10 },
    { text: 'Sing 3 songs at the karaoke', on: 'sang', n: 3 },
    { text: 'Buy 3 rounds for everyone', on: 'round', n: 3 },
    { text: 'Feed the fruit machine 40 times', on: 'spin', n: 40 },
  ] },
  { id: 'romantic', icon: '💕', name: 'Hopeless Romantic', text: 'Find the one. Or someone. Anyone, really.', stages: [
    { text: 'Flirt 10 times', on: 'act:s_flirt', n: 10 },
    { text: 'Ask someone out', on: 'rel:dating', n: 1 },
    { text: 'Get engaged', on: 'rel:engaged', n: 1 },
    { text: 'Get married', on: 'rel:married', n: 1 },
  ] },
  { id: 'kingpin', icon: '🍃', name: 'Garden Kingpin', text: "It's just tomatoes, officer. Lots and lots of tomatoes.", stages: [
    { text: 'Harvest 20 things', on: 'harvest', n: 20 },
    { text: 'Find 4 different effects at the mixing table', on: 'bestmix', n: 4 },
    { text: 'Sell 50 doses of nonsense', on: 'dealt', n: 50 },
    { text: 'Leave 10 orders in the hedge', on: 'order', n: 10 },
  ] },
  { id: 'party', icon: '🎉', name: 'Party Animal', text: 'The neighbours will remember you. In court.', stages: [
    { text: 'Dance 10 times', on: 'act:solo_dance', n: 10 },
    { text: 'Throw a house party', on: 'party', n: 1 },
    { text: 'Throw 3 more parties', on: 'party', n: 3 },
    { text: 'Throw a LEGENDARY party', on: 'mood:legend', n: 1 },
  ] },
  { id: 'menace', icon: '😈', name: 'Neighbourhood Menace', text: 'Everyone on the street knows your name. And your bum.', stages: [
    { text: "Fart in 5 people's faces", on: 'act:s_fart', n: 5 },
    { text: 'Moon 5 neighbours', on: 'act:npcmoon', n: 5 },
    { text: "Leave 5 horrible things on people's doorsteps", on: 'prank', n: 5 },
    { text: 'Slap 10 people', on: 'act:s_slap', n: 10 },
  ] },
  { id: 'artist', icon: '🎨', name: 'Tortured Artist', text: 'Suffer for your art. Make others suffer for it too.', stages: [
    { text: 'Paint 10 times', on: 'act:paint', n: 10 },
    { text: 'Sell 3 paintings', on: 'sell', n: 3 },
    { text: 'Cry in the shower 5 times', on: 'act:showercry', n: 5 },
    { text: 'Sell 10 more paintings', on: 'sell', n: 10 },
  ] },
];
export const STAGE_PAY = [150, 300, 500, 1000];
export const lifeOf = (id) => LIFE.find(l => l.id === id) || null;

/** { id: the one you're on ('' = none), stage: 0-4, p: progress in this stage, done: [ids finished] } */
export function sanitizeLife(s) {
  const out = { id: '', stage: 0, p: 0, done: [] };
  if (!s || typeof s !== 'object') return out;
  if (Array.isArray(s.done)) out.done = LIFE.filter(l => s.done.includes(l.id)).map(l => l.id);
  const l = lifeOf(s.id);
  if (l) {
    out.id = l.id;
    out.stage = Math.max(0, Math.min(l.stages.length, Math.floor(+s.stage || 0)));
    const st = l.stages[out.stage];
    out.p = st ? Math.max(0, Math.min(st.n, +s.p || 0)) : 0;
  }
  return out;
}

/** Count something you did. Returns { stage, pay, last } when a stage just got finished, else null. */
export function countLife(s, ev, amount = 1) {
  const l = lifeOf(s.id), st = l?.stages[s.stage];
  if (!st || st.on !== ev) return null;
  s.p = Math.min(st.n, s.p + amount);
  if (s.p < st.n) return null;
  const done = { stage: st, pay: STAGE_PAY[s.stage] || 0, last: s.stage === l.stages.length - 1, life: l };
  s.stage++; s.p = 0;
  if (done.last && !s.done.includes(l.id)) s.done.push(l.id);
  return done;
}
