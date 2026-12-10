// Trophies: things you've done a ridiculous number of times. Each pays out once and gives you a title to wear
// under your name. Pure data + helpers (no DOM). `on` = the same events the daily goals use (see goals.js).

import { LIFE } from './life.js';
import { MASTERY_TROPHIES } from './mastery.js';

export const TROPHIES = [
  { id: 'wind', icon: '💨', title: 'Wind Farm', text: 'Rip 50 farts', on: 'act:solo_fart', n: 50, pay: 200 },
  { id: 'throne', icon: '💩', title: 'Dump Lord', text: 'Take 25 massive dumps', on: 'act:dump', n: 25, pay: 200 },
  { id: 'bush', icon: '🌿', title: 'Nature Lover', text: 'Pee in the bush 10 times', on: 'act:peebush', n: 10, pay: 100 },
  { id: 'peed', icon: '💦', title: 'Damp', text: 'Piss yourself', on: 'mood:peed', n: 1, pay: 25 },
  { id: 'floor', icon: '😵', title: 'Floor Enthusiast', text: 'Pass out 3 times', on: 'mood:floor', n: 3, pay: 75 },
  { id: 'chef', icon: '🍳', title: 'Probably Edible', text: 'Cook 25 meals', on: 'act:cook', n: 25, pay: 250 },
  { id: 'beer', icon: '🍺', title: 'Hydrated', text: 'Crack open 30 cold ones', on: 'act:beer', n: 30, pay: 150 },
  { id: 'puke', icon: '🤮', title: 'Lightweight', text: 'Drink until it comes back up', on: 'puked', n: 1, pay: 50 },
  { id: 'grow', icon: '🌱', title: 'Green Fingers', text: 'Harvest 50 things', on: 'harvest', n: 50, pay: 250 },
  { id: 'deal', icon: '🌿', title: 'Local Pharmacist', text: 'Sell 100 doses of nonsense', on: 'dealt', n: 100, pay: 600 },
  { id: 'hedge', icon: '🌳', title: 'Hedge Fund Manager', text: 'Leave 10 orders in the hedge', on: 'order', n: 10, pay: 500 },
  { id: 'sing', icon: '🎤', title: 'Karaoke Criminal', text: 'Sing 10 songs in public', on: 'sang', n: 10, pay: 250 },
  { id: 'spin', icon: '🎰', title: 'The House Always Wins', text: 'Pull the fruit machine 50 times', on: 'spin', n: 50, pay: 200 },
  { id: 'door', icon: '🚪', title: 'The Revolving Door', text: 'Deal with 25 neighbours at the door (or on theirs)', on: 'visit', n: 25, pay: 250 },
  { id: 'round', icon: '🍻', title: "Everybody's Best Mate", text: 'Buy 5 rounds for everyone', on: 'round', n: 5, pay: 300 },
  { id: 'prank', icon: '🔥', title: 'Terrible Neighbour', text: "Leave 10 horrible things on people's doorsteps", on: 'prank', n: 10, pay: 300 },
  { id: 'gift', icon: '🎁', title: 'Suspiciously Nice', text: 'Leave 5 real presents or notes', on: 'gift', n: 5, pay: 200 },
  { id: 'best', icon: '⭐', title: 'Mixologist', text: 'Find 12 different effects at the mixing table', on: 'bestmix', n: 12, pay: 400 },
  { id: 'sweat', icon: '🏃', title: 'Sweaty Legend', text: 'Work out 25 times', on: 'act:workout', n: 25, pay: 250 },
  { id: 'twerk', icon: '🍑', title: 'Cheek Engineer', text: 'Twerk 25 times', on: 'act:twerk', n: 25, pay: 150 },
  { id: 'docs', icon: '🫣', title: 'Documentary Buff', text: 'Watch 15 "documentaries"', on: 'act:docs', n: 15, pay: 100 },
  { id: 'cry', icon: '😭', title: 'Emotionally Available', text: 'Cry in the shower 10 times', on: 'act:showercry', n: 10, pay: 100 },
  { id: 'cat', icon: '🐈', title: 'Cat Servant', text: 'Pet the cat 25 times (hissing counts)', on: 'act:petcat', n: 25, pay: 150 },
  { id: 'moon', icon: '🌕', title: 'Full Moon', text: 'Moon 10 neighbours', on: 'act:npcmoon', n: 10, pay: 150 },
  { id: 'junk', icon: '🧹', title: 'Bin Juice', text: 'Haul out 60 piles of junk', on: 'cleaned', n: 60, pay: 400 },
  { id: 'fix', icon: '🔧', title: 'Duct Tape Wizard', text: 'Fix 20 broken things', on: 'repaired', n: 20, pay: 400 },
  { id: 'flip', icon: '🏚️', title: 'Slumlord', text: 'Flip 3 houses', on: 'sold', n: 3, pay: 1000 },
  { id: 'work', icon: '💼', title: 'Wage Goblin', text: 'Survive 10 work shifts', on: 'work', n: 10, pay: 300 },
  { id: 'rich', icon: '🪙', title: 'Loaded', text: 'Earn 🪙10,000', on: 'earn', n: 10000, pay: 500 },
  { id: 'art', icon: '🎨', title: 'Pretentious', text: 'Sell 15 paintings', on: 'sell', n: 15, pay: 250 },
  { id: 'party', icon: '🎉', title: 'Noise Complaint', text: 'Throw 5 house parties', on: 'party', n: 5, pay: 250 },
  { id: 'legend', icon: '👑', title: 'Party Legend', text: 'Throw a LEGENDARY party', on: 'mood:legend', n: 1, pay: 250 },
  { id: 'event', icon: '🎲', title: 'Bad Decisions', text: 'Deal with 20 life events', on: 'event', n: 20, pay: 250 },
  { id: 'friends', icon: '👯', title: 'Social Butterfly', text: 'Make 3 friends', on: 'friend', n: 3, pay: 300 },
  { id: 'woohoo', icon: '🔥', title: 'Bed Inspector', text: 'WooHoo 5 times', on: 'act:s_woohoo', n: 5, pay: 300 },
  { id: 'facefart', icon: '😤', title: 'War Criminal', text: "Fart in 10 people's faces", on: 'act:s_fart', n: 10, pay: 150 },
  // (one for each life goal you see through, see life.js)
  // (one for each skill you get to 10, see mastery.js)
  ...MASTERY_TROPHIES,
  ...LIFE.map(l => ({ id: 'life_' + l.id, icon: l.icon, title: l.name, text: `See the "${l.name}" life goal through`, on: 'life:' + l.id, n: 1, pay: 500 })),
];
export const trophyTitle = (id) => TROPHIES.find(t => t.id === id)?.title || '';

/** { p: { trophyId: count }, done: [ids], title: id worn } */
export function sanitizeTrophies(s) {
  const out = { p: {}, done: [], title: '' };
  if (!s || typeof s !== 'object') return out;
  for (const t of TROPHIES) {
    const v = +s.p?.[t.id];
    if (v > 0) out.p[t.id] = Math.min(t.n, v);
    if (Array.isArray(s.done) && s.done.includes(t.id)) out.done.push(t.id);
  }
  if (out.done.includes(s.title)) out.title = s.title;
  return out;
}

/** Count something you did. Returns the trophies that just got finished. */
export function countTrophies(s, ev, amount = 1) {
  const won = [];
  for (const t of TROPHIES) {
    if (t.on !== ev || s.done.includes(t.id)) continue;
    s.p[t.id] = Math.min(t.n, (s.p[t.id] || 0) + amount);
    if (s.p[t.id] >= t.n) { s.done.push(t.id); delete s.p[t.id]; won.push(t); }
  }
  return won;
}
