// Picking what to say. Remembers what's been said lately (across visits too) so lines don't keep coming round, and fills
// in the {blanks}, so the same line comes out different next time. Pure data + helpers (no DOM).

/** What can go in a {blank}. One with a number on the end, like {thing2}, is another one from the same list. */
const WORDS = {
  food: ['a cheese toastie', 'a cold sausage', 'half a trifle', 'a family bag of crisps', 'a microwave lasagne', 'a pickled onion', 'an entire quiche', 'a kebab', 'a pork pie', 'some old custard', 'a fish finger', 'a tin of peaches', 'a warm yoghurt', 'a scotch egg'],
  thing: ['a ladder', 'a wet sock', 'a traffic cone', 'a broken kettle', 'a single roller skate', 'a wig', 'a garden gnome', 'a tambourine', 'a suitcase full of spoons', 'a deflated paddling pool', 'a glass eye', 'a trombone', 'a photo of a horse', 'a left shoe', 'a toilet brush', 'a mannequin leg', 'a car battery', 'a bag of keys'],
  animal: ['a goose', 'a badger', 'a very old dog', 'a swan', 'an owl', 'a raccoon', 'a pigeon', 'a ferret', 'a goat', 'a wasp', 'a hedgehog', 'a seagull'],
  room: ['the bathroom', 'the loft', 'the shed', 'the airing cupboard', 'the kitchen', 'the garage', 'the hallway', 'the spare room', 'the cupboard under the stairs'],
  person: ['Gary', 'Karen', 'Jen', 'Mr. Pickles', 'Dave', 'the postie', 'Brad', 'Aunt Linda', 'Magnus', 'Officer Dunk', 'Sheila'],
  bit: ['knee', 'left ear', 'elbow', 'good hip', 'big toe', 'lower back', 'neck', 'bottom', 'spleen', 'eyebrow', 'one nice tooth'],
  num: ['three', 'four', 'six', 'nine', 'eleven', 'fourteen', 'twenty-two', 'forty'],
  day: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  job: ['a dentist', 'a pirate', 'a lifeguard', 'a wedding DJ', 'a spy', 'a vet', 'a hand model', 'a bishop', 'a lorry driver', 'a ventriloquist', 'a beekeeper'],
  place: ['a car park', 'the dentist', 'a bouncy castle', 'a garden centre', 'the bus shelter', 'somebody\'s wedding', 'a ball pit', 'the tip', 'a carvery', 'an airport', 'a hospital lift'],
  smell: ['soup', 'wet dog', 'onions', 'a swimming pool', 'burnt hair', 'old pennies', 'a foot', 'gravy', 'regret', 'a library'],
};
const any = (a) => a[Math.floor(Math.random() * a.length)];
/** Fill in the {blanks}. Give several lines the same `slots` and they'll all be talking about the same thing. `not`: whoever's talking (nobody gossips about themselves). */
export function fill(text, slots = {}, not = '') {
  return text.replace(/\{([a-z]+)(\d?)\}/g, (all, kind, n, at) => {
    if (!WORDS[kind]) return all;
    const used = Object.keys(slots).filter(k => k.startsWith(kind)).map(k => slots[k]);
    const w = (slots[kind + n] ??= any(WORDS[kind].filter(w => !used.includes(w) && !not.toLowerCase().includes(w.toLowerCase()))));
    return /(^|[^.][.!?] )$/.test(text.slice(0, at)) ? w[0].toUpperCase() + w.slice(1) : w; // (starting a sentence)
  });
}

const KEY = 'll.said', KEEP = 600;
let said = [];
try { said = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* private mode */ }
if (!Array.isArray(said)) said = [];
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
export const heard = (text) => said.includes(hash(text));
/** One from the list that hasn't been said yet, or failing that one of those said longest ago. textOf: what to remember it by. */
export function fresh(list, textOf = (x) => x) {
  const when = list.map(x => said.lastIndexOf(hash(textOf(x)))), unsaid = list.filter((_, i) => when[i] < 0);
  const from = unsaid.length ? unsaid : list.map((x, i) => [when[i], x]).sort((a, b) => a[0] - b[0]).slice(0, Math.ceil(list.length / 2)).map(x => x[1]);
  const x = any(from), h = hash(textOf(x));
  said = [...said.filter(o => o !== h), h].slice(-KEEP);
  try { localStorage.setItem(KEY, JSON.stringify(said)); } catch { /* private mode */ }
  return x;
}
/** One of a list. If it's a list of things to say: one you haven't heard lately, with the blanks filled in. */
export function pick(list, not) {
  if (typeof list[0] !== 'string' || !list.some(s => /[ .!?]/.test(s))) return any(list);
  return fill(fresh(list), {}, not);
}
