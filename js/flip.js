// House flipping: every house is generated from the lot code (+ how many times it was flipped, + which kind of
// house it is), so everyone who visits the same lot sees the same mess without having to send it around.
// There are three kinds of house to buy (see TIERS): wrecks, fixer-uppers and luxury homes, each on its own
// floor plan, each with its own run of themes.
import { CATALOG, BASE_LAYOUT, DEFAULT_ITEMS, DEFAULT_WINDOWS, openingEdge, footprint, padLayout, LAND_PRICE, BASE_W as W, BASE_H as H, FLOOR_TYPES, WALL_FINISHES, DAMP } from './world.js';
import { wallsFromStrings, wallsToStrings, wallBetween, emptyWalls, wallValue } from './walls.js';
// Every house is built on the starting lot (22x20) and then placed in the middle of the map.

/** The kinds of house you can buy. */
export const TIERS = {
  wreck: { name: 'Wreck', icon: '🏚️', blurb: 'Cheap, filthy, and a lot of work. Biggest profit if you fix it up.' },
  fixer: { name: 'Fixer-upper', icon: '🏡', blurb: 'Three bedrooms, a few problems. Somebody tried, once.' },
  luxury: { name: 'Luxury', icon: '💎', blurb: 'Move straight in. Marble, a pool, and neighbours who hate you.' },
};

export const THEMES = {
  // ----- wrecks (these five first and in this order: older houses were generated from this list) -----
  crack: {
    name: 'a former crackhouse', icon: '🏚️',
    intro: 'It smells like regret and burnt spoons. Clean it up, fix it up, flip it for profit.',
    junk: { trash: 5, stain: 6, mattress: 2, bottles: 2, raccoons: 1, roofleak: 1, rottenfence: 2 }, broken: 0.7, remove: 0.55, rot: 0.25, holes: 6,
  },
  hoarder: {
    name: "a hoarder's paradise", icon: '📰',
    intro: 'Someone kept EVERY newspaper since 1987. Haul it all out and make it livable.',
    junk: { newspapers: 9, trash: 4, stain: 2, roofleak: 1 }, broken: 0.4, remove: 0.2, rot: 0.1, holes: 2,
  },
  frat: {
    name: 'an abandoned frat house', icon: '🍺',
    intro: 'The party ended in 2011. Nobody cleaned up. Ever.',
    junk: { pizzaboxes: 5, bottles: 5, stain: 5, mattress: 1, trash: 2, rottenfence: 2 }, broken: 0.6, remove: 0.4, rot: 0.15, holes: 4,
  },
  foreclosed: {
    name: 'a foreclosed money pit', icon: '💸',
    intro: 'The bank took everything worth taking. Including the toilet seat.',
    junk: { trash: 3, stain: 3, roofleak: 1, rottenfence: 1 }, broken: 0.5, remove: 0.75, rot: 0.3, holes: 3,
  },
  raccoon: {
    name: 'a raccoon-infested dump', icon: '🦝',
    intro: 'The raccoons think this is THEIR house. Evict the little bastards.',
    junk: { raccoons: 4, trash: 4, stain: 3, roofleak: 1, rottenfence: 2 }, broken: 0.6, remove: 0.45, rot: 0.2, holes: 5,
  },
  // ----- fixer-uppers -----
  divorce: {
    tier: 'fixer', name: 'a divorce house', icon: '💔',
    intro: 'She took the sofa, the TV and the dog. He took the kitchen sink. Literally. Everything else is fine. Mostly.',
    junk: { stain: 2, bottles: 2 }, broken: 0.2, remove: 0.35, rot: 0.04, holes: 1, damp: 0.08, boarded: 0.15,
  },
  grandma: {
    tier: 'fixer', name: "grandma's old place", icon: '🧶',
    intro: 'Smells of cabbage and Werther’s. Some damp, some doilies, and a bed nobody wants to ask about.',
    junk: { newspapers: 2, stain: 1, roofleak: 1 }, broken: 0.3, remove: 0.1, rot: 0.06, holes: 0, damp: 0.25, boarded: 0.1,
  },
  landlord: {
    tier: 'fixer', name: 'a landlord special', icon: '🧾',
    intro: 'Painted over the mould, called it "characterful", charged six grand a month. Undo his crimes.',
    junk: { trash: 2, stain: 2, roofleak: 1, rottenfence: 1 }, broken: 0.35, remove: 0.1, rot: 0.08, holes: 2, damp: 0.35, boarded: 0.25,
  },
  // ----- luxury -----
  footballer: {
    tier: 'luxury', name: "a footballer's mansion", icon: '⚽',
    intro: 'Pool, marble, a portrait of himself in the hall. He moved to Saudi. It’s all yours.',
  },
  techbro: {
    tier: 'luxury', name: "a tech bro's smart home", icon: '🤖',
    intro: 'The fridge has opinions. The doorbell judges your outfit. The previous owner "pivoted" to prison.',
  },
  tvchef: {
    tier: 'luxury', name: "a disgraced TV chef's villa", icon: '👨‍🍳',
    intro: 'Six-burner range, wine fridge, and a lawsuit-shaped hole in the career. Lovely light in the mornings.',
  },
};
const WRECKS = ['crack', 'hoarder', 'frat', 'foreclosed', 'raccoon']; // (fixed order: older houses were generated from it)
const themesOf = (tier) => Object.keys(THEMES).filter(k => (THEMES[k].tier || 'wreck') === tier);

/** Small seeded random number generator (mulberry32). */
function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KEEP = new Set(['mailbox', 'tree', 'bush', 'wardrobe', 'dresser']); // nobody can carry a wardrobe out, so every wreck has one to change in
const FLOORS = new Set(['f', 't', 'w', 'l', 'c', 'k', 'h', 'm', 'a', 'd', 'r', 'e', 'n', 'b']);

// ---------------------------------------------------------------------------------------------------------
// Floor plans. Rooms are rectangles [x, z, w, d, floor, wall finish]; walls go wherever two rooms (or a room
// and the outside) meet, in the first room's finish (outside walls: `outside`). `open` = wall edges knocked
// through ([o, x, z], see walls.js). Items are [type, x, z, face]; doors and windows sit in walls like
// furniture against one (see openingEdge).
// ---------------------------------------------------------------------------------------------------------
function planFrom({ rooms, open = [], path = [], outside = 1 }) {
  const tiles = Array.from({ length: H }, () => Array(W).fill('g'));
  const id = new Int8Array(W * H);
  rooms.forEach(([x0, z0, w, d, floor], i) => { for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++) { tiles[z][x] = floor; id[z * W + x] = i + 1; } });
  for (const [x, z] of path) tiles[z][x] = 'p';
  const at = (x, z) => (x < 0 || z < 0 || x >= W || z >= H ? 0 : id[z * W + x]);
  const fin = (a, b) => (a && b ? rooms[Math.min(a, b) - 1][5] : outside);
  const walls = emptyWalls(W, H);
  for (let l = 0; l <= H; l++) for (let x = 0; x < W; x++) { const a = at(x, l - 1), b = at(x, l); if (a !== b) walls.h[l * W + x] = fin(a, b); }
  for (let z = 0; z < H; z++) for (let l = 0; l <= W; l++) { const a = at(l - 1, z), b = at(l, z); if (a !== b) walls.v[z * (W + 1) + l] = fin(a, b); }
  for (const [o, x, z] of open) if (o === 'h') walls.h[z * W + x] = 0; else walls.v[z * (W + 1) + x] = 0;
  return { tiles: tiles.map(r => r.join('')), walls: wallsToStrings(walls, W, H) };
}
const span = (o, x, z, n) => Array.from({ length: n }, (_, i) => (o === 'h' ? [o, x + i, z] : [o, x, z + i]));
const column = (x, z0, z1) => Array.from({ length: z1 - z0 + 1 }, (_, i) => [x, z0 + i]);

/** A three-bed semi: kitchen-diner, living room, two bedrooms, a bathroom off the hall. */
const SEMI = {
  ...planFrom({
    rooms: [
      [2, 2, 8, 5, 'l', 1],   // kitchen-diner (lino: it's that kind of house)
      [10, 2, 4, 4, 't', 1],  // bathroom
      [14, 2, 6, 6, 'w', 6],  // small bedroom
      [10, 6, 4, 9, 'f', 1],  // hall
      [2, 7, 8, 8, 'f', 4],   // living room
      [14, 8, 6, 7, 'w', 4],  // main bedroom
    ],
    open: span('h', 5, 7, 2), path: column(11, 15, 19), outside: 2,
  }),
  entry: [11, H - 1], inside: [3, 18, 3, 14], yard: [16, 19],
  items: [
    ['fridge', 2, 2, 'S'], ['stove', 3, 2, 'S'], ['counter', 4, 2, 'S'], ['ksink', 5, 2, 'S'], ['counter', 6, 2, 'S'], ['coffeemaker', 7, 2, 'S'], ['microwave', 8, 2, 'S'],
    ['table', 3, 4, 'S'], ['chair', 3, 5, 'N'], ['chair', 4, 5, 'N'], ['chair', 2, 4, 'E'], ['pedalbin', 9, 6, 'W'],
    ['shower', 10, 2, 'S'], ['toilet', 13, 2, 'S'], ['bsink', 13, 4, 'W'], ['rug_blue', 10, 4, 'S'],
    ['singlebed', 18, 2, 'S'], ['dresser', 16, 2, 'S'], ['desk', 19, 5, 'W'], ['hamper', 14, 2, 'S'],
    ['tv', 2, 10, 'E'], ['sofa', 6, 9, 'W'], ['rug', 3, 9, 'S'], ['coffeetable', 4, 10, 'S'], ['bookshelf', 9, 14, 'N'], ['floorlamp', 9, 8, 'S'], ['plant', 2, 14, 'S'], ['armchair', 4, 13, 'N'],
    ['bed', 17, 12, 'W'], ['nightstand', 19, 11, 'W'], ['wardrobe', 14, 14, 'N'], ['vanity', 19, 8, 'W'], ['rug_lilac', 15, 9, 'S'],
    ['plant', 13, 14, 'N'], ['wallshelf', 12, 8, 'W'],
    ['mailbox', 12, 16, 'E'], ['bench', 16, 17, 'S'], ['bbq', 6, 17, 'S'],
    ['tree', 1, 1, 'S'], ['tree', 20, 0, 'S'], ['tree', 0, 9, 'S'], ['tree', 21, 6, 'S'], ['tree', 1, 18, 'S'], ['tree', 20, 18, 'S'],
    ['bush', 3, 16, 'S'], ['bush', 9, 16, 'S'], ['bush', 19, 16, 'S'],
  ],
  openings: [
    ['door', 10, 6, 'E'], ['door', 11, 6, 'S'], ['door', 13, 7, 'W'], ['door', 10, 11, 'E'], ['door', 13, 11, 'W'], ['door', 11, 14, 'N'],
    ['window', 4, 2, 'S'], ['window', 7, 2, 'S'], ['window', 2, 3, 'E'], ['window', 12, 2, 'S'], ['window', 17, 2, 'S'], ['window', 19, 3, 'W'],
    ['bigwindow', 2, 12, 'E'], ['bigwindow', 6, 14, 'N'], ['window', 19, 13, 'W'], ['window', 16, 14, 'N'],
  ],
};

/** A detached villa: open-plan kitchen and dining room, a big living room onto the garden, master suite with an
 *  ensuite, a second bedroom, a games room, and a pool. */
const VILLA = {
  ...planFrom({
    rooms: [
      [1, 1, 7, 5, 'm', 7],   // kitchen
      [8, 1, 5, 5, 'h', 6],   // dining room
      [13, 1, 8, 6, 'w', 5],  // master bedroom
      [1, 6, 10, 8, 'h', 4],  // living room
      [11, 6, 2, 8, 'k', 8],  // hall
      [17, 7, 4, 4, 'm', 7],  // ensuite
      [13, 7, 4, 7, 'w', 6],  // second bedroom
      [17, 11, 4, 3, 'c', 8], // games room
    ],
    open: [...span('v', 8, 2, 3), ...span('h', 2, 6, 5), ...span('v', 11, 8, 2)],
    path: column(11, 14, 19), outside: 7,
  }),
  entry: [11, H - 1], inside: [2, 19, 2, 12], yard: [15, 19],
  items: [
    ['fridge', 1, 1, 'S'], ['counter', 2, 1, 'S'], ['rangecooker', 3, 1, 'S'], ['counter', 5, 1, 'S'], ['ksink', 6, 1, 'S'], ['winefridge', 7, 1, 'S'],
    ['island', 3, 3, 'S'], ['coffeemaker', 1, 5, 'E'],
    ['table', 9, 3, 'S'], ['chair', 9, 2, 'S'], ['chair', 10, 2, 'S'], ['chair', 9, 4, 'N'], ['chair', 10, 4, 'N'], ['mediaunit', 11, 1, 'S'], ['barcart', 12, 4, 'W'],
    ['kingbed', 16, 1, 'S'], ['nightstand', 15, 1, 'S'], ['nightstand', 18, 1, 'S'], ['wardrobe', 13, 1, 'S'], ['vanity', 20, 4, 'W'], ['armchair', 13, 4, 'E'], ['rug_round', 16, 4, 'S'],
    ['bigtv', 1, 8, 'E'], ['chesterfield', 6, 8, 'W'], ['coffeetable', 4, 9, 'S'], ['rug', 3, 8, 'S'], ['fireplace', 10, 11, 'W'],
    ['grandpiano', 8, 6, 'S'], ['olivetree', 1, 12, 'S'], ['floorlamp', 7, 12, 'S'], ['modernart', 9, 13, 'N'], ['armchair', 3, 12, 'N'],
    ['grandclock', 12, 7, 'W'], ['plant', 12, 12, 'W'],
    ['clawtub', 20, 7, 'S'], ['rainshower', 17, 7, 'S'], ['bsink', 17, 9, 'E'], ['toilet', 20, 10, 'W'],
    ['bed', 15, 7, 'S'], ['nightstand', 14, 7, 'S'], ['desk', 16, 10, 'W'], ['wardrobe', 13, 13, 'N'], ['dresser', 14, 13, 'N'],
    ['arcade', 20, 11, 'W'], ['punchbag', 19, 13, 'N'], ['guitar', 18, 13, 'N'],
    ['pool', 15, 14, 'S'], ['lounger', 13, 15, 'S'], ['lounger', 19, 15, 'S'], ['hottub', 2, 15, 'S'], ['firepit', 7, 17, 'S'], ['bench', 6, 15, 'S'],
    ['mailbox', 10, 18, 'E'],
    ['tree', 0, 17, 'S'], ['tree', 21, 1, 'S'], ['tree', 0, 1, 'S'], ['tree', 21, 19, 'S'], ['bush', 9, 15, 'S'], ['bush', 13, 18, 'S'], ['olivetree', 12, 15, 'S'],
  ],
  openings: [
    ['frontdoor', 11, 13, 'N'], ['door', 11, 6, 'S'], ['door', 12, 6, 'W'], ['door', 18, 7, 'S'], ['door', 12, 10, 'W'], ['door', 16, 12, 'W'],
    ['glassdoor', 4, 13, 'N'],
    ['window', 2, 1, 'S'], ['window', 5, 1, 'S'], ['window', 1, 3, 'E'], ['bigwindow', 10, 1, 'S'], ['tallwindow', 14, 1, 'S'], ['tallwindow', 19, 1, 'S'],
    ['window', 20, 2, 'W'], ['roundwindow', 20, 8, 'W'], ['window', 15, 13, 'N'], ['window', 20, 12, 'W'],
    ['bigwindow', 1, 10, 'E'], ['tallwindow', 2, 13, 'N'], ['tallwindow', 7, 13, 'N'], ['tallwindow', 8, 13, 'N'],
  ],
};

/** The old starting house, as a plan. */
const STARTER = { tiles: BASE_LAYOUT.tiles, walls: BASE_LAYOUT.walls, entry: [6, H - 1], inside: [3, 19, 3, 15], yard: [16, 19], items: DEFAULT_ITEMS, openings: DEFAULT_WINDOWS };

// More starter houses (wrecks), so the street isn't all one bungalow. Same rough size and furniture as the old one.
/** A long, low bungalow: kitchen and living room knocked through, a bathroom off the hall, a bedroom and a box room
 *  you get to through it. */
const BUNGALOW = {
  ...planFrom({
    rooms: [
      [1, 4, 6, 4, 'l', 1],   // kitchen
      [7, 4, 4, 4, 't', 1],   // bathroom
      [11, 4, 6, 9, 'w', 6],  // bedroom
      [17, 4, 4, 9, 'w', 4],  // box room (through the bedroom)
      [1, 8, 6, 5, 'f', 3],   // living room
      [7, 8, 4, 5, 'f', 1],   // hall
    ],
    open: span('h', 2, 8, 3), path: column(8, 13, 19), outside: 2,
  }),
  entry: [8, H - 1], inside: [2, 20, 5, 12], yard: [14, 19],
  items: [
    ['fridge', 1, 4, 'S'], ['counter', 2, 4, 'S'], ['stove', 3, 4, 'S'], ['ksink', 4, 4, 'S'], ['counter', 5, 4, 'S'], ['microwave', 6, 4, 'S'],
    ['table', 3, 6, 'S'], ['chair', 3, 5, 'S'], ['chair', 4, 5, 'S'], ['chair', 4, 7, 'N'], ['pedalbin', 6, 7, 'W'],
    ['tv', 1, 9, 'E'], ['sofa', 5, 9, 'W'], ['rug', 2, 9, 'S'], ['coffeetable', 3, 10, 'S'], ['bookshelf', 6, 12, 'N'], ['plant', 1, 12, 'N'], ['floorlamp', 1, 8, 'E'],
    ['shower', 7, 4, 'S'], ['toilet', 10, 4, 'S'], ['bsink', 10, 6, 'W'], ['rug_blue', 8, 6, 'S'], ['hamper', 7, 7, 'E'],
    ['plant', 10, 12, 'N'],
    ['bed', 13, 4, 'S'], ['nightstand', 12, 4, 'S'], ['nightstand', 15, 4, 'S'], ['wardrobe', 11, 4, 'S'], ['dresser', 16, 12, 'N'], ['desk', 16, 6, 'W'], ['rug_lilac', 13, 8, 'S'],
    ['singlebed', 19, 4, 'S'], ['nightstand', 20, 4, 'S'], ['desk', 20, 10, 'W'], ['easel', 17, 12, 'N'],
    ['mailbox', 9, 16, 'E'], ['bench', 14, 15, 'S'], ['bbq', 3, 15, 'S'],
    ['tree', 0, 1, 'S'], ['tree', 21, 1, 'S'], ['tree', 0, 17, 'S'], ['tree', 21, 17, 'S'], ['tree', 15, 18, 'S'], ['tree', 4, 18, 'S'],
    ['bush', 5, 14, 'S'], ['bush', 12, 14, 'S'], ['bush', 18, 14, 'S'],
  ],
  openings: [
    ['frontdoor', 8, 12, 'N'], ['door', 8, 8, 'S'], ['door', 7, 10, 'E'], ['door', 10, 10, 'W'], ['door', 17, 8, 'E'],
    ['window', 3, 4, 'S'], ['window', 5, 4, 'S'], ['window', 1, 6, 'E'], ['bigwindow', 1, 10, 'E'], ['bigwindow', 3, 12, 'N'], ['window', 5, 12, 'N'],
    ['window', 9, 4, 'S'], ['window', 13, 4, 'S'], ['window', 13, 12, 'N'], ['window', 15, 12, 'N'], ['window', 20, 7, 'W'], ['window', 18, 12, 'N'],
  ],
};
/** An L-shaped cottage round a little courtyard: a big living room, kitchen-diner, the bathroom through the kitchen,
 *  a bedroom down the wing, and the front door in the corner. */
const COTTAGE = {
  ...planFrom({
    rooms: [
      [2, 2, 8, 7, 'f', 3],   // living room
      [10, 2, 6, 5, 'l', 1],  // kitchen
      [16, 2, 4, 5, 't', 1],  // bathroom (through the kitchen)
      [10, 7, 4, 4, 'f', 1],  // hall
      [14, 7, 6, 7, 'w', 6],  // bedroom
    ],
    path: column(11, 11, 19), outside: 2,
  }),
  entry: [11, H - 1], inside: [3, 19, 3, 13], yard: [15, 19],
  items: [
    ['tv', 2, 4, 'E'], ['sofa', 6, 3, 'W'], ['rug', 3, 3, 'S'], ['coffeetable', 4, 4, 'S'], ['armchair', 4, 7, 'N'], ['bookshelf', 9, 2, 'S'], ['floorlamp', 2, 2, 'S'],
    ['plant', 8, 8, 'N'], ['stereo', 2, 8, 'N'],
    ['fridge', 10, 2, 'S'], ['counter', 11, 2, 'S'], ['stove', 12, 2, 'S'], ['ksink', 13, 2, 'S'], ['counter', 14, 2, 'S'], ['coffeemaker', 15, 2, 'S'],
    ['table', 12, 4, 'S'], ['chair', 12, 5, 'N'], ['chair', 13, 5, 'N'], ['chair', 12, 3, 'S'], ['pedalbin', 10, 6, 'E'],
    ['shower', 16, 2, 'S'], ['toilet', 19, 2, 'S'], ['bsink', 19, 5, 'W'], ['rug_blue', 17, 4, 'S'], ['hamper', 16, 6, 'E'],
    ['plant', 13, 7, 'S'],
    ['bed', 18, 9, 'W'], ['nightstand', 19, 8, 'W'], ['nightstand', 19, 11, 'W'], ['wardrobe', 14, 13, 'N'], ['dresser', 15, 13, 'N'], ['desk', 17, 7, 'S'], ['rug_lilac', 15, 10, 'S'],
    ['mailbox', 12, 15, 'E'], ['bench', 4, 11, 'S'], ['bbq', 7, 11, 'S'],
    ['tree', 0, 0, 'S'], ['tree', 21, 0, 'S'], ['tree', 0, 16, 'S'], ['tree', 21, 17, 'S'], ['tree', 3, 18, 'S'], ['tree', 18, 18, 'S'],
    ['bush', 2, 10, 'S'], ['bush', 9, 12, 'S'], ['bush', 16, 15, 'S'],
  ],
  openings: [
    ['frontdoor', 11, 10, 'N'], ['door', 10, 8, 'E'], ['door', 11, 7, 'S'], ['door', 13, 9, 'W'], ['door', 15, 4, 'W'],
    ['window', 4, 2, 'S'], ['window', 7, 2, 'S'], ['bigwindow', 2, 5, 'E'], ['bigwindow', 4, 8, 'N'], ['window', 7, 8, 'N'],
    ['window', 12, 2, 'S'], ['window', 14, 2, 'S'], ['window', 18, 2, 'S'], ['window', 19, 4, 'W'],
    ['window', 19, 10, 'W'], ['window', 16, 13, 'N'], ['window', 18, 13, 'N'],
  ],
};
/** A narrow house that goes a long way back: living room at the front, the kitchen behind it, a bathroom off a bit
 *  of corridor, and the bedroom right at the back through the kitchen. */
const NARROW = {
  ...planFrom({
    rooms: [
      [6, 1, 10, 4, 'w', 6],  // bedroom (at the back)
      [6, 5, 6, 5, 'l', 1],   // kitchen
      [12, 5, 4, 3, 't', 1],  // bathroom
      [12, 8, 4, 2, 'f', 1],  // corridor
      [6, 10, 10, 6, 'f', 3], // living room (at the front)
    ],
    open: span('h', 7, 10, 3), path: column(10, 16, 19), outside: 2,
  }),
  entry: [10, H - 1], inside: [7, 15, 2, 15], yard: [16, 19],
  items: [
    ['bed', 10, 1, 'S'], ['nightstand', 9, 1, 'S'], ['nightstand', 12, 1, 'S'], ['wardrobe', 15, 1, 'W'], ['dresser', 6, 4, 'E'], ['desk', 14, 4, 'N'], ['rug_lilac', 10, 3, 'S'],
    ['fridge', 6, 5, 'S'], ['counter', 7, 5, 'S'], ['counter', 9, 5, 'S'], ['stove', 10, 5, 'S'], ['ksink', 11, 5, 'S'],
    ['table', 8, 7, 'S'], ['chair', 8, 8, 'N'], ['chair', 9, 8, 'N'], ['chair', 9, 6, 'S'], ['pedalbin', 6, 9, 'E'],
    ['shower', 12, 5, 'S'], ['toilet', 15, 5, 'S'], ['bsink', 15, 7, 'W'],
    ['plant', 15, 8, 'W'],
    ['tv', 6, 13, 'E'], ['sofa', 9, 12, 'W'], ['rug', 7, 12, 'S'], ['coffeetable', 7, 13, 'S'], ['armchair', 12, 13, 'W'], ['bookshelf', 15, 14, 'W'], ['floorlamp', 15, 11, 'W'],
    ['plant', 6, 15, 'N'], ['stereo', 12, 15, 'N'],
    ['mailbox', 11, 17, 'E'], ['bench', 2, 13, 'S'], ['bbq', 18, 6, 'S'],
    ['tree', 2, 2, 'S'], ['tree', 19, 2, 'S'], ['tree', 2, 9, 'S'], ['tree', 19, 10, 'S'], ['tree', 2, 17, 'S'], ['tree', 19, 17, 'S'],
    ['bush', 7, 17, 'S'], ['bush', 13, 17, 'S'], ['bush', 17, 13, 'S'],
  ],
  openings: [
    ['frontdoor', 10, 15, 'N'], ['door', 8, 5, 'S'], ['door', 13, 9, 'N'], ['door', 13, 8, 'S'], ['door', 12, 9, 'E'],
    ['bigwindow', 7, 15, 'N'], ['bigwindow', 13, 15, 'N'], ['window', 6, 12, 'E'], ['window', 15, 12, 'W'],
    ['window', 6, 7, 'E'], ['window', 15, 6, 'W'],
    ['window', 8, 1, 'S'], ['window', 13, 1, 'S'], ['window', 6, 2, 'E'], ['window', 15, 3, 'W'],
  ],
};
/** The starter houses (wrecks), by number (layout.meta.plan): 0, the old one, for every house made before the others. */
const STARTERS = [STARTER, BUNGALOW, COTTAGE, NARROW];
const PLANS = { wreck: STARTER, fixer: SEMI, luxury: VILLA };

/**
 * A house for this lot. tier: 'wreck' | 'fixer' | 'luxury' (none = how houses were made before there were
 * tiers, so old houses still come out the same when they're started over). plan: which of the starter houses a
 * wreck is (see STARTERS); left out, a new house picks one by its lot code. (Starting a house over passes the one
 * it had: 0, the old starter, for houses from before there were others.)
 */
export function generateHouse(code, flips = 0, tier, plan) {
  if (!tier) return generateWreck(code, flips);
  const seed = tier === 'wreck' ? `${code}:${flips}` : `${code}:${flips}:${tier}`;
  const R = rng(seed);
  const keys = tier === 'wreck' ? WRECKS : themesOf(tier);
  const themeId = keys[Math.floor(R() * keys.length)];
  if (tier === 'wreck' && !(plan >= 0 && plan < STARTERS.length)) plan = Math.floor(rng(seed + ':plan')() * STARTERS.length);
  const layout = buildHouse(R, THEMES[themeId], tier === 'wreck' ? STARTERS[plan] : PLANS[tier], code, flips, themeId);
  layout.meta.tier = tier;
  if (tier === 'wreck' && plan) layout.meta.plan = plan;
  if (tier !== 'luxury') extraWear(rng(seed + ':wear'), THEMES[themeId], layout);
  damageItems(layout);
  layout.meta.bought = houseValue(layout);
  return layout;
}

/** The houses as they were before tiers: the starter plan, wrecked by one of the five wreck themes. */
export function generateWreck(code, flips = 0) {
  const R = rng(`${code}:${flips}`);
  const themeId = WRECKS[Math.floor(R() * WRECKS.length)];
  const layout = buildHouse(R, THEMES[themeId], STARTER, code, flips, themeId);
  damageItems(layout);
  layout.meta.bought = houseValue(layout);
  return layout;
}

function buildHouse(R, T, plan, code, flips, themeId) {
  const tiles = plan.tiles.map(r => r.split(''));
  const walls = wallsFromStrings(plan.walls, W, H);
  const doorEdges = new Set(), wallEdges = new Set();
  for (const [type, x, z, face] of plan.openings) if (CATALOG[type].opening === 'door') {
    const { w, d } = footprint(type, face);
    for (let i = 0; i < Math.max(w, d); i++) doorEdges.add(openingEdge(x + (w > 1 ? i : 0), z + (d > 1 ? i : 0), face).join());
  }
  const wallAt = (ax, az, bx, bz) => {
    if (!wallBetween(walls, W, H, ax, az, bx, bz)) return false;
    const e = bx > ax ? ['v', bx, az] : bx < ax ? ['v', ax, az] : bz > az ? ['h', ax, bz] : ['h', ax, az];
    return !doorEdges.has(e.join()); // (you can walk through a door)
  };
  for (const [type, x, z, face] of plan.openings) wallEdges.add(openingEdge(x, z, face).join());

  // Furniture: some broken, some gone
  const items = [];
  plan.items.forEach(([type, x, z, face], i) => {
    if (KEEP.has(type) || !T.junk) { items.push({ uid: 'd' + i, type, x, z, face }); return; }
    const broken = 'broken_' + type;
    if (CATALOG[broken] && R() < T.broken) items.push({ uid: 'd' + i, type: broken, x, z, face });
    else if (R() >= T.remove) items.push({ uid: 'd' + i, type, x, z, face });
  });

  // Holes in straight stretches of wall (never next to a corner or junction, nor where a door or window goes)
  const hW = (x, l) => x >= 0 && x < W && !!walls.h[l * W + x], vW = (l, z) => z >= 0 && z < H && !!walls.v[z * (W + 1) + l];
  const straight = [];
  for (let l = 0; l <= H; l++) for (let x = 0; x < W; x++) {
    if (hW(x, l) && hW(x - 1, l) && hW(x + 1, l) && !vW(x, l - 1) && !vW(x, l) && !vW(x + 1, l - 1) && !vW(x + 1, l) && !wallEdges.has(`h,${x},${l}`)) straight.push(['h', x, l]);
  }
  for (let z = 0; z < H; z++) for (let l = 0; l <= W; l++) {
    if (vW(l, z) && vW(l, z - 1) && vW(l, z + 1) && !hW(l - 1, z) && !hW(l, z) && !hW(l - 1, z + 1) && !hW(l, z + 1) && !wallEdges.has(`v,${l},${z}`)) straight.push(['v', l, z]);
  }
  // (they used to be gaps in the wall, fixed by building the wall back in build mode, which nobody could work out:
  // now the wall stays and a hole hangs on it, on the inside, to tap and patch. The same spots as ever: see migrateDamage)
  const holes = [];
  for (let i = 0; i < (T.holes || 0) && straight.length; i++) holes.push(straight.splice(Math.floor(R() * straight.length), 1)[0]);

  // Rotten floorboards
  if (T.rot) for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (FLOORS.has(tiles[z][x]) && R() < T.rot / 2) tiles[z][x] = 'x';

  // Junk, placed so every room stays reachable
  const occ = () => {
    const o = new Uint8Array(W * H);
    for (const it of items) {
      const d = CATALOG[it.type]; if (!d.block) continue;
      const f = footprint(it.type, it.face);
      for (let zz = it.z; zz < it.z + f.d; zz++) for (let xx = it.x; xx < it.x + f.w; xx++) o[zz * W + xx] = 1;
    }
    return o;
  };
  const [ex, ez] = plan.entry;
  const reach = (o) => {
    const seen = new Uint8Array(W * H), q = [[ex, ez]];
    seen[ez * W + ex] = 1; let n = 0;
    while (q.length) {
      const [x, z] = q.pop(); n++;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz, k = nz * W + nx;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H || seen[k] || o[k] || wallAt(x, z, nx, nz)) continue;
        seen[k] = 1; q.push([nx, nz]);
      }
    }
    return { seen, n };
  };
  const [ix0, ix1, iz0, iz1] = plan.inside, [yz0, yz1] = plan.yard;
  let uid = 0;
  for (const [type, count] of Object.entries(T.junk || {})) {
    for (let c = 0; c < count; c++) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const inside = CATALOG[type].indoor ? true : CATALOG[type].yard ? false : R() < 0.8; // (a leak's under the roof; a fence is out in the garden)
        const x = inside ? ix0 + Math.floor(R() * (ix1 - ix0)) : Math.floor(R() * W);
        const z = inside ? iz0 + Math.floor(R() * (iz1 - iz0)) : yz0 + Math.floor(R() * (yz1 - yz0 + 1));
        const face = ['S', 'E', 'N', 'W'][Math.floor(R() * 4)];
        const f = footprint(type, face);
        if (x + f.w > W || z + f.d > H) continue;
        const o = occ();
        let ok = true;
        for (let zz = z; zz < z + f.d && ok; zz++) for (let xx = x; xx < x + f.w && ok; xx++) {
          if (o[zz * W + xx] || tiles[zz][xx] === 'p') ok = false;
          if ((xx > x && wallAt(xx - 1, zz, xx, zz)) || (zz > z && wallAt(xx, zz - 1, xx, zz))) ok = false; // no walls through it
          // non-blocking junk (stains) can't stack on each other
          if (!CATALOG[type].block && items.some(it => !CATALOG[it.type].block && it.x === xx && it.z === zz)) ok = false;
        }
        if (!ok) continue;
        const item = { uid: 'j' + flips + '_' + uid, type, x, z, face };
        if (CATALOG[type].block) {
          // only allowed if it doesn't cut anything else off
          const before = reach(o);
          let covered = 0;
          for (let zz = z; zz < z + f.d; zz++) for (let xx = x; xx < x + f.w; xx++) covered += before.seen[zz * W + xx];
          items.push(item);
          const after = reach(occ());
          let side = false;
          for (let zz = z - 1; zz <= z + f.d && !side; zz++) for (let xx = x - 1; xx <= x + f.w && !side; xx++) {
            const inFoot = xx >= x && xx < x + f.w && zz >= z && zz < z + f.d;
            if (!inFoot && xx >= 0 && zz >= 0 && xx < W && zz < H && (xx === x - 1 || xx === x + f.w) !== (zz === z - 1 || zz === z + f.d) && after.seen[zz * W + xx]) side = true;
          }
          if (!side || after.n !== before.n - covered) { items.pop(); continue; }
        } else items.push(item);
        uid++;
        break;
      }
    }
  }

  // The doors and windows survived (wherever there's still a wall to hold them)
  plan.openings.forEach(([type, x, z, face], i) => {
    const [o, a, b] = openingEdge(x, z, face);
    if (o === 'h' ? walls.h[b * W + a] : walls.v[b * (W + 1) + a]) items.push({ uid: 'win' + i, type, x, z, face });
  });

  for (const [o, a, b] of holes) {
    const spot = wallSide(o, a, b, (x, z) => FLOORS.has(tiles[z]?.[x]) || tiles[z]?.[x] === 'x', items);
    if (spot) items.push({ uid: `wh_${o}_${a}_${b}`, type: 'wallhole', ...spot });
  }

  return padLayout({ v: 2, rev: 0, tiles: tiles.map(r => r.join('')), walls: wallsToStrings(walls, W, H), items, meta: { theme: themeId, seed: code, flips, bought: 0, dmg: 1 } });
}

/** Where to hang something on wall edge (o, a, b): the side with a room (inside(x, z)) and nothing already hung or
 *  set in that bit of wall. { x, z, face }, or null. */
function wallSide(o, a, b, inside, items) {
  const sides = o === 'h' ? [[a, b, 'S'], [a, b - 1, 'N']] : [[a, b, 'E'], [a - 1, b, 'W']];
  for (const [x, z, face] of sides) {
    if (!inside(x, z)) continue;
    const e = openingEdge(x, z, face).join();
    if (items.some(it => { const d = CATALOG[it.type]; return d && (d.hung || d.opening) && openingEdge(it.x, it.z, it.face).join() === e; })) continue;
    return { x, z, face };
  }
  return null;
}

const INSIDE = new Set([...FLOORS, 'x']);
/**
 * Rotten floor tiles ('x') and damp walls (DAMP) as things to tap and fix: the floor goes back to what's round it
 * with rotten boards on top, the wall to plaster with a damp patch on its inside. On a padded layout; changes it in
 * place. Returns how many it turned. (New houses come out like this; older ones are turned when you get home.)
 */
export function damageItems(layout) {
  const tiles = layout.tiles.map(r => [...r]), PH = tiles.length, PW = tiles[0]?.length || 0, items = layout.items;
  const inside = (x, z) => z >= 0 && z < PH && x >= 0 && x < PW && INSIDE.has(tiles[z][x]);
  let n = 0;
  for (let z = 0; z < PH; z++) for (let x = 0; x < PW; x++) if (tiles[z][x] === 'x') {
    const count = {};
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = tiles[z + dz]?.[x + dx]; if (FLOORS.has(c)) count[c] = (count[c] || 0) + 1; }
    tiles[z][x] = Object.keys(count).sort((p, q) => count[q] - count[p])[0] || 'f';
    if (!items.some(it => it.type === 'rotfloor' && it.x === x && it.z === z)) items.push({ uid: `rf_${x}_${z}`, type: 'rotfloor', x, z, face: 'S' });
    n++;
  }
  const D = String(DAMP);
  for (const o of ['h', 'v']) layout.walls[o] = layout.walls[o].map((row, b) => [...row].map((c, a) => {
    if (c !== D) return c;
    const spot = wallSide(o, a, b, inside, items);
    if (spot) items.push({ uid: `dp_${o}_${a}_${b}`, type: 'damp', ...spot });
    n++;
    return '1';
  }).join(''));
  layout.tiles = tiles.map(r => r.join(''));
  return n;
}

/** What newer houses have wrong with them on top: damp walls and boarded-up windows. (On the padded layout.) */
function extraWear(R, T, layout) {
  if (T.boarded) for (const it of layout.items) if (it.type === 'window' && R() < T.boarded) it.type = 'broken_window';
  if (!T.damp) return;
  const rows = (list) => list.map(r => [...r].map(c => (c !== '0' && c !== '9' && R() < T.damp ? '9' : c)).join(''));
  layout.walls = { h: rows(layout.walls.h), v: rows(layout.walls.v) };
}

/** What a buyer would pay: furniture + nice floors + walls, minus every mess. */
const FLOOR_VALUE = { x: -40, w: 4, t: 4, f: 3, l: 1, c: 3, k: 8, h: 11, m: 18 };
export function houseValue(layout) {
  let v = 3000;
  for (const it of layout.items) {
    const d = CATALOG[it.type]; if (!d) continue;
    if (d.mend) v += d.worth || 0; // (the house's own damage: see furniture.js)
    else if (d.fixTo) v -= CATALOG[d.fixTo].price; // (buyers knock off more than it costs you to fix: that's the profit in flipping)
    else if (d.junk) v -= 250;
    else v += d.price + (it.dx ? Math.round(d.price * 0.6) : 0); // (deluxe: worth more)
  }
  for (const row of layout.tiles) for (const c of row) {
    if (c === 'o') continue;
    v += Math.round(LAND_PRICE * 0.8); // land you own
    v += FLOOR_VALUE[c] || 0;
  }
  for (const row of [...(layout.walls?.h || []), ...(layout.walls?.v || [])]) for (const c of row) {
    if (c === '0') continue;
    v += c === String(DAMP) ? -30 : 5 + Math.round((WALL_FINISHES[wallValue(c)]?.price || 0) * 0.6);
  }
  return Math.max(500, v);
}

/** What's still left to do before anyone will buy it. */
export function todo(layout) {
  let junk = 0, broken = 0, rot = 0, damp = 0, holes = 0;
  for (const it of layout.items) { const d = CATALOG[it.type]; if (d?.mend) { if (it.type === 'rotfloor') rot++; else if (it.type === 'damp') damp++; else holes++; } else if (d?.fixTo) broken++; else if (d?.junk) junk++; }
  for (const row of layout.tiles) for (const c of row) if (c === 'x') rot++;
  for (const fl of [layout, ...(layout.floors || [])]) for (const row of [...(fl.walls?.h || []), ...(fl.walls?.v || [])]) for (const c of row) if (c === String(DAMP)) damp++;
  return { junk, broken, rot, damp, holes, done: !junk && !broken && !rot && !damp && !holes };
}

/** The houses for sale when you move out of this one: one of each kind. */
export function listings(code, flips) {
  return Object.keys(TIERS).map(tier => generateHouse(code, flips, tier));
}
