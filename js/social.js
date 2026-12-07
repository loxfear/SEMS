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
  share:  { id: 's_share', label: 'Share something from your stash', icon: '🍃', anim: 'use', dur: 4, gain: { social: 5, fun: 6 }, recv: { social: 12, fun: 20 }, rel: { f: 5 }, ask: true, verb: 'shared something suspicious with',
            askText: 'is offering you something from a little bag 🍃', yes: 'What could go wrong', no: "No thanks, I've seen you afterwards" },
  // Milestones (to: the status you both get. need.s: what you have to be now. cost: what you pay)
  date:   { id: 's_date', label: 'Ask them out', icon: '💕', anim: 'hug', dur: 4, gain: { social: 8, fun: 4 }, recv: { social: 15, fun: 6 }, rel: { r: 8, f: 3 }, need: { r: 40, s: ['', 'ex'] }, ask: true, to: 'dating', mood: 'loved', verb: 'is now dating',
            askText: 'wants to go out with you. Like, officially 💕', yes: "Fine. Yes. Don't make it weird", no: 'I see you more as a cousin' },
  propose:{ id: 's_propose', label: 'Propose', icon: '💍', anim: 'hug', dur: 5, gain: { social: 10, fun: 6 }, recv: { social: 20, fun: 10 }, rel: { r: 10, f: 5 }, need: { r: 75, f: 40, s: ['dating'] }, cost: 200, ask: true, to: 'engaged', mood: 'loved', verb: 'got engaged to',
            askText: 'is down on one knee with a 🪙200 ring 💍', yes: 'YES. Obviously. Get up', no: 'Oh god. Oh no. Everyone is looking' },
  wed:    { id: 's_wed', label: 'Get married', icon: '💒', anim: 'kiss', dur: 8, gain: { social: 12, fun: 10 }, recv: { social: 25, fun: 12 }, rel: { r: 12, f: 8 }, need: { r: 80, s: ['engaged'] }, cost: 300, ask: true, to: 'married', mood: 'wed', verb: 'just married',
            askText: 'wants to get married. Right here. Right now 💒', yes: 'I do. God help me', no: "Let's... let's wait" },
  movein: { id: 's_movein', label: 'Move in together (here)', icon: '🏡', anim: 'hug', dur: 4, gain: { social: 8, fun: 4 }, recv: { social: 12, fun: 4 }, rel: { r: 5, f: 5 }, need: { s: ['dating', 'engaged', 'married'] }, ask: true, home: true, mood: 'loved', verb: 'is moving in with',
            askText: 'wants to move in together. Into THIS house 🏡', yes: "Yes. You're doing the bins", no: "I like you. I don't like you THAT much" },
  dump:   { id: 's_dump', label: 'Break up', icon: '💔', anim: 'chat', dur: 4, gain: { social: -4 }, recv: { social: -10, fun: -12 }, rel: { r: -45, f: -15 }, need: { s: ['dating', 'engaged', 'married'] }, to: 'ex', mood: 'heartbroken', verb: 'dumped', react: { id: 'solo_cry', anim: 'cry', icon: '😭', dur: 5 } },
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
  // keep the save small: drop the least recent if there are too many (never someone you're with)
  const ids = Object.keys(rels).filter(k => !TOGETHER.includes(rels[k].s));
  if (ids.length > 40) { ids.sort((a, b) => (rels[a].t || 0) - (rels[b].t || 0)); delete rels[ids[0]]; }
  return cur;
}
/** Where you two are: '' | 'dating' | 'engaged' | 'married' | 'ex'. */
export const STATUS = { dating: '💕 Dating', engaged: '💍 Engaged', married: '💒 Married', ex: '💔 Exes' };
export const TOGETHER = ['dating', 'engaged', 'married'];
/** The person you're engaged or married to, if any (you can only do that with one). */
export function spouseOf(rels) { return Object.keys(rels).find(k => rels[k].s === 'engaged' || rels[k].s === 'married') || null; }
export function relLabel(rel) {
  if (STATUS[rel.s] && (rel.s !== 'ex' || rel.r < 30)) return STATUS[rel.s];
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
    if (STATUS[v.s]) out[k].s = v.s;
  }
  return out;
}
export function meetsNeed(rel, need) {
  if (!need) return true;
  return (need.f === undefined || rel.f >= need.f) && (need.r === undefined || rel.r >= need.r) && (!need.s || need.s.includes(rel.s || ''));
}

// ----- inner monologue -----
export const NEED_THOUGHTS = {
  hunger: ["I-I'd kill a man for a sandwich. Like, a small man.", "My stomach is digesting itself. That's — *burp* — that's just efficient.", "Food is just fuel for the meat suit. The meat suit wants nachos.", 'Is the houseplant edible? Asking for me.', "I'd do things for {food}. Filthy things. Twice.", "I just licked a photo of {food}.", "If {person} walked past dressed as {food}, I'd bite."],
  energy: ["Sleep is just death being shy. Anyway, I need a nap.", "I'm so tired I can hear the color beige.", 'Running on spite and expired energy drinks.', "I could sleep on {thing}. I have slept on {thing}.", "I just blinked and it was {day}.", "My eyelids weigh the same as {animal}."],
  bladder: ["Gotta piss so bad I'm seeing the afterlife.", "Don't sneeze. Don't laugh. Don't — oh no.", "That bush has been looking at me. It wants this.", "Any minute now I'm going to be banned from {place}.", "I'm {num} seconds from ruining {room}.", "I'd pee in {thing}. I'm not proud. I'm just full."],
  hygiene: ['Is that smell me? Yeah. Yeah, that\'s me. Cool.', "I smell like a gym sock's gym sock.", 'My armpits have achieved sentience.', "I smell of {smell}. With notes of {smell2}.", "{animal} just sniffed me and moved house.", "My {bit} has its own weather."],
  fun: ['Boredom is just the universe reminding you none of this matters. Fun!', "I'm bored enough to do my taxes. That's a cry for help.", 'Entertain me, you — *burp* — you useless furniture.', "I've started giving {room} a voice. It's French.", "I'd watch {person} clip their toenails right now.", "I could teach {animal} to drive. I've got time."],
  social: ['Everybody dies alone, but I-I\'d like to at least get a text first.', "I'd hug a raccoon. A rabid one. I'm not picky.", "I've been talking to the plant. The plant's a better listener than my family.", "I'd even talk to {person}. That's how bad it is.", "I hugged {thing} today. It didn't hug back.", "I rang the wrong number on purpose. We spoke for {num} minutes."],
};
export const IDLE_THOUGHTS = [
  "Nothing matters, so I'm gonna — *burp* — have a snack.",
  'I should drink more water. *opens beer*',
  "I'm not lazy, I'm in power-saving mode. There's a difference. There isn't.",
  "We're all just meat on a rock flying through space. Anyway, nice couch.",
  "I peaked in 7th grade and honestly? Respect.",
  "If I'm being honest, and I'm never honest, this place is a dump.",
  'Is it too early for wine? Time is a construct. Wine is not.',
  'My ass is a national treasure and nobody appreciates it.',
  "Somebody tell me I'm hot. Lie if you have to. Especially if you have to.",
  "Taxes? I-I don't know her.",
  "I could fight a goose. I've thought about it a lot. Too much, probably.",
  "Who keeps eating my leftovers?! Oh. It's me. It's always me.",
  'Budget for bullshit: 🪙0. Spent on bullshit: 🪙everything.',
  "Life's short and meaningless. Fart loud.",
  "The trick to adulthood is pretending you know what you're — *burp* — doing.",
  "Every time I clean, the universe makes more mess. That's entropy, baby.",
  "My therapist says I deflect with humor. Joke's on her, I don't pay her.",
  "I have the confidence of a man who has never once read the instructions.",
  "Somewhere out there is a version of me with abs. I hope he's miserable.",
  "I don't have a drinking problem. I have a drinking solution.",
  "Every room in this house smells different and none of them smell good.",
  "My love language is leaving people alone.",
  "I've made a lot of bad decisions. Most of them on purpose.",
  "Do raccoons pay rent? Asking because they live here more than I do.",
  "If anyone needs me, I'll be avoiding my responsibilities in a different room.",
  "My bank account and I are no longer on speaking terms.",
  "I'm one minor inconvenience away from moving into the woods.",
  "Note to self: buy groceries. Note to note to self: lol no.",
  "I'm not saying I'm a genius. I'm saying I've never been proven wrong in this house.",
  "Plot twist: I was the mess all along.",
  "I could clean. Or, hear me out, I could not.",
  "Hot take: pants are a scam.",
  // (these come out different every time: see lines.js)
  "I could have been {job}. I've got the {bit} for it.",
  "One day I'll tell {person} about {thing}. Not today.",
  "Who put {thing} in {room}? Was it me? It was me.",
  "I've been thinking about {animal}. Romantically? No. ...No.",
  "Note to self: never bring {food} to {place} again.",
  "{person} owes me {num} quid and {thing}.",
  "If {animal} fought {person}, I'd sell tickets.",
  "My {bit} always hurts before it rains. Or on {day}s.",
  "Something in {room} smells of {smell}. I hope it's not me.",
  "I bet {person} has never even been to {place}.",
  "I'd swap this whole life for {food} and {thing}.",
  "Is {food} a breakfast? It is if you're brave.",
  "I once cried at {place}. They've named a bench after it.",
  "{num} years of school, and I'm stuck in {thing}.",
  "I don't trust {room}. It knows what it did.",
  "Note to self: apologise to {person}. And to {animal}.",
];

/** Comments now and then while doing something (by action id). One at most per action, see main.js. */
export const ACTION_THOUGHTS = {
  read: ["This book has a lot of words. Bold choice.", "Page 3 and I already hate the main character. Relatable.", "Reading makes me smarter. I can feel my brain getting heavier.", "I'm only reading this so I can be smug about it later."],
  sexbook: ["Oh. Oh my. He's taking off his WHAT.", "Chapter 9 and still no plot. Perfect.", "I need a cold shower and a new personality.", "Why is the pirate's chest heaving so much? Is he okay?"],
  oldnews: ["Wow, 1987. Gas was cheap and so was hairspray.", "'Experts say the internet is a fad.' Experts were cowards.", "Horoscope says I'll meet a tall stranger. Thirty-nine years late."],
  cookbook: ["Step one: own ingredients. Already failing.", "'Season to taste.' My taste is 'ketchup'.", "Why does every recipe start with someone's life story?"],
  relax: ["This couch has my butt print in it. We're one now.", "I'm not lazy, I'm horizontal with purpose.", "Five more minutes. Or five more hours. Who's counting."],
  doze: ["Zzz… no, mom, I did my homework… zzz", "*snores like a leaf blower*", "Zzz… the raccoons… they want the crown… zzz"],
  tv_watch: ["These people are worse than me. Love that for me.", "She did NOT just say that. She did. Rewind.", "One more episode. That's what I said eight episodes ago.", "Who are these people and why am I emotionally invested?"],
  docs: ["This is a very… educational documentary.", "For the plot. I'm watching it for the plot.", "Wow, the production values. Very… thorough."],
  games: ["You're cheating! Everybody in this lobby is cheating!", "That was lag. That was 100% lag.", "I'm not mad. I'M NOT MAD.", "Twelve-year-olds are ruthless now."],
  browse: ["Why do I do this to myself.", "Strangers on the internet are fighting about soup. I'm taking sides.", "One more scroll. Then I'm a functioning adult.", "Everyone online is either rich or furious. I'm neither. Wait, furious."],
  freelance: ["Turning coffee into code and code into regret.", "The client wants it 'more pop'. What does that MEAN.", "It works and I don't know why. Do not touch it.", "Billing this as 'research'."],
  findjob: ["'Must have 10 years of experience' for an entry-level job. Sure.", "Do they hire professional nappers?", "Lying on a resume is just creative writing."],
  sleep: ["Zzz… five more years… zzz", "*drools on the pillow with pride*", "Zzz… I can fly… I can't stop flying… zzz"],
  nap: ["Just resting my eyes. Aggressively.", "Power nap. Emphasis on nap."],
  bed_gross: ["Something just moved under me. I'm choosing not to know.", "Itchy. So itchy. Character building."],
  sketchsleep: ["Is this mattress damp? Don't answer that.", "I'm sleeping with one eye open."],
  shower: ["🎵 I will always love youuuuuu 🎵", "Shower thought: what if I'm the main character?", "Hot water is the only thing that's never let me down.", "🎵 *mumbles the words she doesn't know* 🎵"],
  showercry: ["I'm fine. It's the shower that's wet.", "Nobody can see me cry in here. Perfect."],
  shower_gross: ["Is the water supposed to be brown?", "I'm getting dirtier. Somehow I'm getting dirtier."],
  soak: ["This is how soup feels.", "I'm never getting out. Mail my stuff here.", "Bubbles. Some of them mine."],
  tubpee: ["Nobody saw that. Nobody saw anything.", "It's warm because of the heater. Mostly."],
  toilet: ["My office.", "Best seat in the house, honestly.", "Ahh, the sweet relief of not exploding."],
  toilet_gross: ["Don't look down. Don't look down. I looked down.", "I'm hovering. My thighs are on fire."],
  dump: ["This one's gonna need a eulogy.", "I'm bringing a phone in. We're gonna be here a while.", "Do NOT come in here for an hour."],
  peebush: ["Nature is my toilet. Nature consented. Probably.", "Hi, neighbours. Nice evening."],
  wash: ["Twenty seconds. Happy birthday to me, twice.", "Washing off my sins. Mostly ketchup."],
  snack: ["Second dinner. Third dinner. Who's counting.", "Calories don't count if you eat them standing up.", "The fridge light is the only one who understands me."],
  beer: ["Hydration.", "Cheers to me, the only one who showed up.", "Ahh. Liquid bread."],
  fridge_gross: ["It's furry. Fur is protein.", "I'm 60% sure this was lasagna."],
  oldpizza: ["Cold pizza is a breakfast food and I'll die on this hill.", "It's not stale, it's aged."],
  coffee: ["Instant coffee: for when you hate yourself, quickly.", "Tastes like brown sadness. Perfect."],
  cook: ["The smoke alarm is just cheering me on.", "A pinch of salt. A fistful of salt. Whatever.", "If it's black on the outside it's cooked on the inside. That's science."],
  grill: ["This meat and I have an understanding.", "Grilling is just campfire with ego.", "Nobody touches the tongs. NOBODY."],
  burn: ["Was that my eyebrow? That was my eyebrow.", "I smell like a campfire and bad decisions."],
  workout: ["One more rep. Or zero more reps. Let's see.", "Feel the burn! I feel it. I hate it.", "Summer body loading… 3%… 2%…", "I can see my abs! No, that's a crumb."],
  paint: ["It's not a mess. It's a statement.", "I call this one 'Divorce, but Beige'.", "Art is suffering. Mostly for the people who look at it.", "Happy little accident. Lots of them."],
  dance: ["Nobody's watching. Everybody should be.", "These moves are illegal in three states.", "Hips don't lie. Knees do though."],
  twerk: ["Physics is optional.", "This is my cardio now."],
  mirror: ["Look at you. LOOK at you. Gorgeous disaster.", "You can do it! You can't. But you can try!", "Damn. Mirror's lucky."],
  tan: ["I'm basting.", "Ten more minutes on this side. Then flip me."],
  loungenap: ["Zzz… I'm a rotisserie… zzz", "Zzz… sunscreen is for cowards… zzz"],
  sun: ["That guy's walking like he owes someone money.", "Judging people is free and I'm rich in it."],
  stars: ["We're all made of stardust. Some of us more dusty.", "Every star is somebody's sun. Somebody up there has it worse.", "Space is big and I'm small. Comforting, somehow."],
  spy: ["Ooh, the neighbours are fighting. Popcorn time.", "Nice curtains. Terrible marriage.", "I'm not nosy, I'm community-minded."],
  chair_sit: ["Thinking about everything. And nothing. Mostly nothing.", "This chair and I are both just holding it together."],
  repair: ["Righty tighty, lefty… loosey? Close enough.", "If it doesn't fit, use a bigger hammer.", "Who built this? Oh, nobody. It just happened.", "Duct tape is a load-bearing material now."],
  clean: ["Every time I clean, I find a new reason to move.", "This stain has seen things.", "Bye, garbage. You were… there.", "Whose sock is this. Whose SOCK is this."],
  petraccoon: ["It's so soft! It's biting me! It's so soft!", "We have an understanding. It's mostly fear."],
  tv_hit: ["Percussive maintenance.", "Work, you stupid box!"],
  chop: ["This onion knows what it did.", "I'm not angry. The carrot is just in the way.", "Nine fingers is still loads of fingers."],
  nuke: ["The middle's frozen and the outside's the sun. Perfect.", "It's screaming. Is it meant to scream?", "Three minutes. A whole life passes by in three minutes."],
  cereal: ["The box says 'family size'. I AM the family.", "Milk is a commitment.", "There's a toy in here! No. That's a moth."],
  binsnack: ["It was on TOP. Top is basically a plate.", "Five second rule. Five day rule. Who's counting.", "Waste not, want not, vomit later."],
  laundry: ["One sock in. No socks out. Explain that, science.", "This shirt has been brown so long I forgot it was blue.", "The instructions say 'gentle'. I'm doing 'volcano'."],
  washersit: ["I'm just checking it's level.", "Nobody talks about this setting. They should.", "Ooh. That's the towels."],
  bathsoak: ["The duck and I have an understanding.", "I'm a tea bag. I'm a beautiful tea bag.", "Is that bubble bath or dishwasher tablets?"],
  bathfart: ["Behold! Luxury!", "That one had a bass line.", "The duck's left. The duck has LEFT."],
  bidet: ["OH. Oh hello.", "So that's what the French are so smug about.", "We've been through a lot together in ten seconds."],
  fire: ["Fire. Nature's telly.", "I could burn everything I own and be warm for an hour.", "I see faces in there. One of them owes me money."],
  burnmail: ["Final notice? It certainly is.", "Goodbye, council. Goodbye, dentist. Goodbye, jury duty."],
  fish: ["He's a good listener. He's forgotten it already.", "You won't tell anyone about the incident, will you, Gerald?", "That fish just judged me and it doesn't even have eyebrows."],
  slosh: ["I'm seasick in my own bedroom.", "It moves after I stop. It's keeping the memories.", "One pin. One pin and it's a very different night."],
  sniff: ["Clean-ish. Clean adjacent.", "That's a two-day sock. It's got one more in it.", "Oh GOD. Okay. So that's a 'no'."],
  piano: ["And that's the bit I know. Again!", "The black ones are the sad ones.", "Somewhere a music teacher just woke up screaming."],
  guitar: ["This one's about a girl. It's got one chord. So did she.", "Is it out of tune, or am I jazz?", "Anyway, here's the riff again."],
  arcade: ["I'm top of the leaderboard! I'm also ASS. Those are the initials.", "The joystick is sticky. We don't ask.", "One more go. I've said that since the eighties."],
  punch: ["That's for school! And that's for the OTHER school!", "It hit me back. How did it hit me BACK?", "Therapy is eighty quid. This was sixty."],
  cactus: ["Worth it. OW. Worth it.", "We've both got trust issues.", "I'll be pulling these out till spring."],
  statue: ["Those can't be life size. Can they?", "It's art, so I'm allowed to look.", "Cold hands, warm buttocks."],
  stool: ["There's somebody in there. Oh. It's me. I look terrible.", "The answer's at the bottom. It was last time, too."],
  pool: ["I meant to do that. I meant to do ALL of that.", "Which ones am I? The loser ones? Great.", "Hold my drink. No, the OTHER ball hold my drink."],
  poolnap: ["I look amazing. My leg's gone dead.", "Yeah. I hustle. Emotionally."],
  gnome: ["He's seen things. Mostly ankles.", "Look at the little hat. I'd die for him."],
  petcat: ["It's purring. Or growling. It's got a range.", "Who's a horrible little landlord? YOU are.", "It let me touch it. I'm CHOSEN."],
  farmwater: ["Drink up, you expensive salad.", "I'm somebody's mother now.", "It moved. I swear to God it moved."],
  farmpick: ["You were like a child to me. A delicious child.", "Organic. I think. It's definitely alive.", "Nobody ask what this one's for."],
  farmmix: ["It's gone green. Was it meant to go green? It's gone AWAY.", "A pinch of this. A shovel of that.", "The spoon has dissolved. We continue."],
  sofa_gross: ["It's damp and it's warm. Don't think. Don't think.", "Something's living in here and I've just sat on its dad."],
  npcchat: ["Nod. Keep nodding. They'll stop eventually.", "I don't know their name and it's been a year."],
  partydance: ["I learned this one from a wasp.", "My knees are going to write me a letter."],
  bills: ["Money in, money out. Mostly out.", "I'm paying for the privilege of being broke."],
};
export { pick } from './lines.js';
