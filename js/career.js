// Skills, careers and money — pure data + helpers (no DOM).

export const START_MONEY = 1000;
export const SHIFT_HOURS = [6, 20];      // jobs are open 6 AM – 8 PM game time

export const SKILLS = [
  { key: 'cooking', label: 'Cooking', icon: '🍳' },
  { key: 'logic', label: 'Logic', icon: '🧠' },
  { key: 'creativity', label: 'Creativity', icon: '🎨' },
  { key: 'fitness', label: 'Fitness', icon: '💪' },
  { key: 'charisma', label: 'Charisma', icon: '😎' },
  { key: 'handy', label: 'Handiness', icon: '🔧' },
];
export const MAX_SKILL = 10;

export const CAREERS = {
  chef: { name: 'Culinary', icon: '👩‍🍳', skill: 'cooking',
    titles: ['Dish Pig', 'Fry Cook', 'Sous Chef', 'Head Chef', 'Celebrity Chef With Anger Issues'] },
  tech: { name: 'Tech', icon: '👩‍💻', skill: 'logic',
    titles: ['Unpaid Intern', 'Code Monkey', 'Developer', 'Senior Stack Overflow Copier', 'Tech Bro Overlord'] },
  art: { name: 'Art', icon: '🧑‍🎨', skill: 'creativity',
    titles: ['Starving Artist', 'Sellout', 'Painter', 'Pretentious Gallery Artist', 'Misunderstood Genius'] },
  sport: { name: 'Athletics', icon: '🏃', skill: 'fitness',
    titles: ['Water Boy', 'Benchwarmer', 'Starter', 'All-Star', 'Steroid-Free Champion (Allegedly)'] },
  media: { name: 'Media', icon: '🎤', skill: 'charisma',
    titles: ['Reply Guy', 'Shitposter', 'Influencer', 'Clout Goblin', 'Cult Leader'] },
  plumber: { name: 'Plumbing', icon: '🪠', skill: 'handy',
    titles: ['Bucket Holder', 'Drip Chaser', 'Plumber', 'Master of the U-Bend', 'Emperor of Pipes'] },
  doctor: { name: 'Medicine', icon: '🩺', skill: 'logic',
    titles: ['Person In A White Coat', 'Stretcher Pusher', 'Doctor, Apparently', 'Surgeon (Steady-ish Hands)', 'God, According To You'] },
  funeral: { name: 'Funerals', icon: '⚰️', skill: 'creativity',
    titles: ['Professional Mourner', 'Coffin Polisher', 'Undertaker', 'Grief Influencer', 'Best Friend Of Death'] },
  post: { name: 'Deliveries', icon: '📦', skill: 'fitness',
    titles: ['Parcel Kicker', 'Doorbell Ringer And Runner', 'Courier', 'Lord Of The Van', 'Man Who Knows Where You Live'] },
  police: { name: 'Police', icon: '👮', skill: 'charisma',
    titles: ['Cone Guard', 'Traffic Pointer', 'Officer', 'Detective With A Drink Problem', 'Chief Of Everything'] },
  zoo: { name: 'Zoo', icon: '🐘', skill: 'cooking',
    titles: ['Poo Intern', 'Penguin Counter', 'Zookeeper', 'Lion Dentist', 'Basically An Elephant'] },
  bus: { name: 'Buses', icon: '🚌', skill: 'handy',
    titles: ['Ticket Licker', 'Bell Tester', 'Bus Driver', 'Night Bus Survivor', 'Admiral Of The Fleet'] },
};
export const PAY = [120, 200, 320, 500, 800];
/** Skill level needed to be promoted *out of* career level i. */
export const PROMO_SKILL = [1, 2, 4, 6];

export function skillLevel(skills, key) { return Math.floor(skills[key] || 0); }

const SKILL_PACE = 0.8; // (everything you learn: 20% slower than it was, so a 10 means something)
/** Skill gain slows down as you get better. */
export function addSkill(skills, key, amount) {
  const before = skillLevel(skills, key);
  const v = Math.min(MAX_SKILL, (skills[key] || 0) + SKILL_PACE * amount / (1 + before * 0.45));
  skills[key] = v;
  const after = Math.floor(v);
  return after > before ? after : 0;
}

export function sanitizeCareerState(s) {
  const out = { money: START_MONEY, skills: {}, job: null, ranks: {} }; // ranks: how far you'd got in jobs you've left { career: [level, perf] }, and the last day you worked
  if (!s || typeof s !== 'object') return out;
  if (Number.isFinite(+s.money)) out.money = Math.max(0, Math.min(1e7, Math.round(+s.money)));
  for (const { key } of SKILLS) {
    const v = +s.skills?.[key];
    out.skills[key] = Number.isFinite(v) ? Math.max(0, Math.min(MAX_SKILL, v)) : 0;
  }
  for (const id in CAREERS) {
    const r = s.ranks?.[id];
    if (Array.isArray(r)) out.ranks[id] = [Math.max(0, Math.min(4, r[0] | 0)), Math.max(0, Math.min(100, +r[1] || 0))];
  }
  out.ranks.day = s.ranks?.day | 0;
  const j = s.job;
  if (j && CAREERS[j.career]) {
    out.job = {
      career: j.career,
      level: Math.max(0, Math.min(4, j.level | 0)),
      perf: Math.max(0, Math.min(100, +j.perf || 0)),
      lastShiftDay: j.lastShiftDay | 0,
    };
  }
  return out;
}

export function jobTitle(job) { return job ? CAREERS[job.career].titles[job.level] : 'Unemployed'; }
