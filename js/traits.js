// Personality: everyone gets three traits. They change how fast you need things, what you're good at, what you enjoy
// (and so what you do when left alone), what goes through your head and who you get on with. Pure data + helpers (no DOM).
//   decay: need -> how fast it drops · learn: skill -> how fast you pick it up · rel: f/r -> how fast people warm to you
//   loves / hates: action ids · immune: moods you don't get · luck: better odds · act: something only they can do
//   says: what they think to themselves (neighbours say it out loud)

export const TRAIT_MAX = 3, TRAIT_PRICE = 300; // the first three are free, after that it's therapy

export const TRAITS = {
  // ----- habits -----
  slob: { group: 'habits', icon: '🐷', name: 'Slob', text: 'Stays "clean enough" for days and nothing turns their stomach. Hates washing and tidying.',
    decay: { hygiene: 0.5 }, immune: ['itchy', 'queasy'], loves: ['oldpizza', 'binsnack', 'fridge_gross', 'toilet_gross', 'bed_gross'], hates: ['shower', 'wash', 'clean', 'laundry', 'bidet'],
    act: { label: 'Sniff your own armpit', icon: '👃', anim: 'use', dur: 4, gain: { fun: 4 } },
    says: ["If it sticks to the wall, it's art.", 'These pants have one more day in them. Maybe a week.', "I don't have a floor. I have a low shelf.", 'Deodorant is just gossip for armpits.'] },
  neat: { group: 'habits', icon: '🧽', name: 'Neat Freak', text: 'Scrubbing is the best part of the day. Feels filthy much sooner than everyone else.',
    decay: { hygiene: 1.4 }, learn: { handy: 1.15 }, loves: ['clean', 'wash', 'shower', 'bathsoak', 'laundry', 'bidet'], hates: ['oldpizza', 'binsnack', 'fridge_gross', 'toilet_gross', 'bed_gross', 'peebush'],
    act: { label: 'Tut at the state of this place', icon: '😤', anim: 'chat', dur: 4, gain: { fun: 3 } },
    says: ['I can hear that stain.', 'Who touched the cushions. WHO.', 'I alphabetised the bin.', "Coasters aren't decoration. They're the law."] },
  lazy: { group: 'habits', icon: '🛋️', name: 'Professional Sofa', text: 'Never bored lying down, and never in a hurry. Exercise feels like a hate crime.',
    decay: { fun: 0.75 }, learn: { fitness: 0.6 }, loves: ['relax', 'doze', 'nap', 'tv_watch', 'loungenap', 'poolnap', 'slosh'], hates: ['workout', 'punch', 'clean', 'repair'],
    act: { label: 'Sleep standing up', icon: '🥱', anim: 'idle', dur: 8, gain: { energy: 1.5 } },
    says: ["I'll do it tomorrow. Tomorrow's me is a chump.", 'I pulled a muscle reaching for the remote.', 'Stairs? In this economy?', 'My step counter asked if I was okay.'] },
  gym: { group: 'habits', icon: '💪', name: 'Gym Rat', text: 'Gets fit fast and loves every sweaty second. Eats like a horse. Might be one.',
    decay: { hunger: 1.25 }, learn: { fitness: 1.5 }, loves: ['workout', 'punch', 'solo_flex', 'pool'], hates: ['doze', 'relax'],
    act: { label: 'Kiss your biceps', icon: '😘', anim: 'flex', dur: 5, gain: { fun: 4 }, skill: { fitness: 0.02 } },
    says: ["It's leg day. It's always leg day.", 'I named them. Left is Kevin.', 'Is there protein in this air?', "I don't have feelings. I have triceps."] },
  glutton: { group: 'habits', icon: '🍔', name: 'Bottomless Pit', text: 'Always hungry, eats anything, and learns to cook out of pure desperation.',
    decay: { hunger: 1.35 }, learn: { cooking: 1.4 }, immune: ['queasy'], loves: ['snack', 'cook', 'grill', 'cereal', 'nuke', 'oldpizza', 'binsnack', 'fridge_gross'],
    act: { label: 'Eat something off your shirt', icon: '🍟', anim: 'use', dur: 4, gain: { hunger: 2, fun: 1 } },
    says: ["I'm not hungry. I'm between meals.", 'Is that going spare? Is any of it?', 'A salad is just a delay.', "I've had lunch. I'd like to have it again."] },
  night: { group: 'habits', icon: '🦉', name: 'Night Owl', text: 'Barely gets tired after dark. Mornings are a personal attack.',
    night: true, loves: ['stars', 'spy', 'games', 'arcade'], hates: ['sun', 'tan'],
    act: { label: 'Howl', icon: '🌕', anim: 'wave', dur: 4, gain: { fun: 4 }, aoe: { msg: 'is howling. Nobody asked.', recv: { fun: 2 } } },
    says: ['The sun is doing too much.', "It's only 4 AM. The night's a baby.", 'I have seen this morning. From the wrong side.', 'Birds? Already? Snitches.'] },
  // ----- people -----
  party: { group: 'people', icon: '🥳', name: 'Party Animal', text: 'The life of every party, including ones they were not invited to. Gets bored fast.',
    decay: { fun: 1.25, social: 1.1 }, learn: { charisma: 1.2 }, loves: ['dance', 'twerk', 'solo_dance', 's_dance', 'partydance', 'partydrink', 'beer', 'pubdrink', 'pubsing'], hates: ['read', 'chair_sit'],
    act: { label: 'Shout WOOOO at nobody', icon: '📣', anim: 'dance', dur: 4, gain: { fun: 4 }, aoe: { msg: 'went WOOOO. You felt it in your ribs.', recv: { fun: 4 } } },
    says: ["It's a Tuesday? Not with that attitude.", "I don't remember it, so it was brilliant.", 'Who needs a reason? Who needs trousers?', 'Last one to pass out does the dishes!'] },
  loner: { group: 'people', icon: '🦔', name: 'Hermit', text: 'Hardly ever lonely. People are fine, in other buildings.',
    decay: { social: 0.4 }, learn: { logic: 1.15 }, loves: ['read', 'stars', 'fish', 'games', 'fire', 'farmwater', 'farmpick'], hates: ['s_chat', 's_hug', 'npcchat', 'partytalk', 'partydance', 's_dance'],
    act: { label: 'Hiss at the outside', icon: '😾', anim: 'idle', dur: 4, gain: { fun: 4 } },
    says: ['The doorbell rang. I have moved house.', 'I love people. On telly. On mute.', 'Let me know if you need anything. From someone else.', "I was going to come, but then I didn't want to."] },
  romantic: { group: 'people', icon: '🌹', name: 'Hopeless Romantic', text: 'Falls in love at bus stops. Romance grows much faster, and so does loneliness.',
    decay: { social: 1.2 }, rel: { r: 1.4 }, loves: ['s_flirt', 's_kiss', 's_woohoo', 's_hug', 'npcflirt', 'partyflirt', 'sexbook', 'fire'],
    act: { label: 'Recite a terrible love poem', icon: '📜', anim: 'chat', dur: 6, gain: { fun: 3, social: 1.5 }, aoe: { msg: 'rhymed "heart" with "fart". On purpose.', recv: { social: 4, fun: 2 } } },
    says: ['They said "excuse me". In THAT voice.', "We'll call the first one Brenda.", "I've been hurt before. Mostly by doors.", 'Love is all around. So is damp.'] },
  menace: { group: 'people', icon: '😈', name: 'Menace', text: 'Insults, slaps and moonings are self-care. Friends are harder to come by.',
    rel: { f: 0.75 }, immune: ['guilty'], loves: ['s_insult', 's_slap', 's_fart', 'npcmoon', 'leave', 'spy', 'burn'], hates: ['s_hug'],
    act: { label: 'Laugh like a villain', icon: '🦹', anim: 'flex', dur: 4, gain: { fun: 4 }, aoe: { msg: 'is laughing at something. Check your shoes.', recv: {} } },
    says: ["I've swapped the salt and the sugar. Everywhere.", "It wasn't me. But it was brilliant.", "I'm not petty. I have a list.", "Somebody's tyres are about to learn something."] },
  charmer: { group: 'people', icon: '😎', name: 'Smooth Talker', text: 'Everybody likes them at once, nobody knows why. Has never held a hammer.',
    rel: { f: 1.3 }, learn: { charisma: 1.4, handy: 0.6 }, loves: ['s_chat', 's_joke', 'npcchat', 'mirror', 'partyjoke', 'partytalk'], hates: ['repair'],
    act: { label: 'Finger guns', icon: '👉', anim: 'wave', dur: 3, gain: { fun: 3 }, aoe: { msg: 'did finger guns at you. Annoyingly, it worked.', recv: { social: 4 } } },
    says: ['Have we met? Would you like to have?', "I don't lie. I upholster.", "My teeth are insured. Not by anyone real.", 'You look great. Whoever you are.'] },
  gossip: { group: 'people', icon: '🤫', name: 'Gossip', text: 'Knows everything about everyone. Lonely the moment nobody is being talked about.',
    decay: { social: 1.25 }, rel: { f: 1.15 }, loves: ['npcgossip', 'spy', 's_chat', 'npcchat', 'partytalk', 'browse', 'oldnews'],
    act: { label: 'Phone somebody about somebody', icon: '📞', anim: 'chat', dur: 7, gain: { social: 3, fun: 1 } },
    says: ["You didn't hear it from me. You did, but you didn't.", 'She said it was a rash. It was NOT a rash.', "I'm not nosy. I'm well informed.", 'Third delivery this week. Third. Same van.'] },
  // ----- head -----
  genius: { group: 'head', icon: '🧠', name: 'Insufferable Genius', text: 'Learns logic at terrifying speed and cannot stop mentioning it.',
    learn: { logic: 1.5, charisma: 0.7 }, loves: ['read', 'browse', 'freelance', 'stars', 'cookbook'], hates: ['tv_watch', 'docs'],
    act: { label: 'Correct nobody in particular', icon: '☝️', anim: 'chat', dur: 5, gain: { fun: 3 }, skill: { logic: 0.02 }, aoe: { msg: 'said "well, actually". To a lamp.', recv: { fun: -2 } } },
    says: ['Well, actually.', "I'd explain it, but I only have a whiteboard.", "I'm not always right. I was wrong once, about being wrong.", "It's 'fewer'. FEWER."] },
  artist: { group: 'head', icon: '🎨', name: 'Tortured Artist', text: 'Wildly creative, cries recreationally, and is never quite happy with the light in here.',
    decay: { fun: 1.15 }, learn: { creativity: 1.5 }, loves: ['paint', 'piano', 'guitar', 'showercry', 'solo_cry', 'pubsing'], hates: ['freelance'],
    act: { label: 'Stare into the distance, meaningfully', icon: '🌫️', anim: 'idle', dur: 7, gain: { fun: 2.5 }, skill: { creativity: 0.02 } },
    says: ['This wall is a lie.', "I'm in my beige period.", "Nobody understands me. I've checked. I don't either.", "It's not unfinished. YOU'RE unfinished."] },
  shameless: { group: 'head', icon: '🍑', name: 'Shameless', text: 'Nothing is embarrassing. Not the slap, not the insult, not even the puddle.',
    immune: ['peed', 'guilty', 'insulted', 'floor'], loves: ['peebush', 'tubpee', 'solo_fart', 'bathfart', 'docs', 'twerk', 'npcmoon', 'tan'],
    act: { label: 'Air things out', icon: '🪭', anim: 'twerk', dur: 5, gain: { fun: 4 }, aoe: { msg: 'is airing things out. You have seen all of the things.', recv: { fun: 3, social: -1 } } },
    says: ["Yes, it's mine. Yes, I did.", 'Curtains are for cowards.', "I've been asked to leave a nudist beach.", "That's not a stain, that's a memory."] },
  worrier: { group: 'head', icon: '😰', name: 'Worrier', text: 'Over-prepares for everything, so learns everything a bit faster. Has a nervous bladder.',
    decay: { bladder: 1.3 }, learn: { all: 1.15 }, loves: ['solo_scream', 'showercry', 'solo_talk', 'fish', 'read'], hates: ['burn', 'pubfruit', 'petraccoon'],
    act: { label: 'Panic quietly', icon: '😬', anim: 'cry', dur: 5, gain: { fun: 3 } },
    says: ['Did I leave the oven on? Do I own an oven?', "What if it's a tooth? What if it's ALL teeth?", "I've made a list of ways this could go wrong. It's bound.", 'They said "no rush". What did they MEAN.'] },
  bodger: { group: 'head', icon: '🔧', name: 'Bodger', text: 'Fixes anything with tape and confidence. Reads no instructions, and not much else.',
    learn: { handy: 1.6, logic: 0.8 }, loves: ['repair', 'clean', 'tv_hit', 'farmmix'], hates: ['read'],
    act: { label: 'Hit something, then listen to it', icon: '🔨', anim: 'use', dur: 5, gain: { fun: 3 }, skill: { handy: 0.02 } },
    says: ["That'll hold. Don't lean on it.", "Spare screws mean it's lighter now.", "It's not a leak, it's a feature with water.", "I know a guy. I'm the guy."] },
  chancer: { group: 'head', icon: '🎲', name: 'Chancer', text: 'Luck is on their side in life and at work. Patience never was.',
    luck: 0.1, decay: { fun: 1.25 }, loves: ['pubfruit', 'pubdarts', 'arcade', 'games', 'npcborrow'], hates: ['read', 'chair_sit'],
    act: { label: 'Flip a coin against yourself', icon: '🪙', anim: 'use', dur: 4, gain: { fun: 4 } },
    says: ['Double or nothing on that sandwich.', "I've got a system. It's hope.", "I'm due. I've been due since March.", "What's the worst that could happen? Again, I mean."] },
};
export const TRAIT_GROUPS = { habits: 'Habits', people: 'People', head: 'Head' };
const CLASH = [['slob', 'neat'], ['lazy', 'gym'], ['party', 'loner'], ['gossip', 'loner'], ['menace', 'charmer'], ['shameless', 'worrier'], ['genius', 'bodger']];
export const clashes = (a, b) => CLASH.some(c => c.includes(a) && c.includes(b) && a !== b);

/** Things only people with that trait can do (they join the other things you can do on your own). */
export const TRAIT_ACTS = Object.entries(TRAITS).map(([trait, t]) => ({ id: 'tr_' + trait, trait, ...t.act }));

export function sanitizeTraits(list) {
  const out = [];
  for (const t of Array.isArray(list) ? list.slice(0, 10) : []) {
    if (out.length < TRAIT_MAX && typeof t === 'string' && Object.hasOwn(TRAITS, t) && !out.includes(t) && !out.some(o => clashes(o, t))) out.push(t);
  }
  return out;
}

const product = (traits, of) => traits.reduce((n, t) => n * (of(TRAITS[t]) ?? 1), 1);
export const needRate = (traits, key, hour) => product(traits, t => (t.night && key === 'energy' ? (hour >= 20 || hour < 6 ? 0.35 : 1.15) : t.decay?.[key]));
export const skillRate = (traits, key) => product(traits, t => t.learn?.[key] ?? t.learn?.all);
export const luck = (traits) => traits.reduce((n, t) => n + (TRAITS[t].luck || 0), 0);
export const isImmune = (traits, mood) => traits.some(t => TRAITS[t].immune?.includes(mood));
/** 1 = they love doing this, -1 = they hate it. */
export const taste = (traits, act) => Math.sign(traits.reduce((n, t) => n + (TRAITS[t].loves?.includes(act) || act === 'tr_' + t ? 1 : TRAITS[t].hates?.includes(act) ? -1 : 0), 0));

/** How well two people get on: one up for everything they share, one down for everything they can't stand. */
export function chemistry(a, b) {
  let n = 0;
  for (const x of a) for (const y of b) n += x === y ? 1 : clashes(x, y) ? -1 : 0;
  return n;
}
export const chemistryText = (n) => (n > 0 ? '💚 You two just click' : n < 0 ? '💢 You get on each other\'s nerves' : '');
/** A change in how someone feels about you, with your personality (and theirs) taken into account. Only the good bits. */
export function warm(d, mine, theirs = []) {
  const out = { ...d }, c = Math.max(0.5, 1 + 0.3 * chemistry(mine, theirs));
  for (const k of ['f', 'r']) if (out[k] > 0) out[k] *= c * product(mine, t => t.rel?.[k]);
  return out;
}

/** What goes down well with whom, for the neighbours: 1, 0 or -1. */
const TASTES = {
  moon: { shameless: 1, menace: 1, party: 1 }, gossip: { gossip: 1, menace: 1, loner: -1 }, flirt: { romantic: 1, shameless: 1, loner: -1, worrier: -1 },
  joke: { shameless: 1, party: 1, neat: -1 }, dance: { party: 1, gym: 1, lazy: -1 }, drink: { party: 1, gym: -1 }, chat: { charmer: 1, gossip: 1, loner: -1 }, borrow: { chancer: 1, romantic: 1, worrier: -1 },
};
export const likes = (traits = [], kind) => Math.sign(traits.reduce((n, t) => n + (TASTES[kind]?.[t] || 0), 0));
