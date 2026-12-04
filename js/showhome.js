// The Show Home: a furnished two-storey house with (nearly) every piece of furniture, open to anyone from the town map.
// Like the pub, it's built from here and can't be rebuilt. Handy for looking at new furniture and checking it runs smoothly.
import { BASE_W, BASE_H, padLayout, footprint } from './world.js';

export const SHOW = 'showhome', SHOW_NAME = 'The Show Home';
const X0 = 2, X1 = 19, Z0 = 2, Z1 = 14; // indoors, inclusive
const ITEMS = [
  // kitchen
  ['fridge', 2, 2, 'S'], ['pantry', 3, 2, 'S'], ['stove', 4, 2, 'S'], ['counter', 5, 2, 'S'], ['ksink', 6, 2, 'S'], ['microwave', 7, 2, 'S'], ['coffeemaker', 8, 2, 'S'],
  ['wallshelf', 5, 2, 'S'], ['island', 4, 5, 'S'], ['barstool', 4, 6, 'N'], ['barstool', 5, 6, 'N'], ['pedalbin', 2, 4, 'E'], ['bistro', 8, 5, 'S'], ['chair', 8, 4, 'S'], ['chair', 8, 6, 'N'], ['monstera', 2, 7, 'S'],
  // bathroom
  ['shower', 9, 2, 'S'], ['toilet', 10, 2, 'S'], ['bidet', 11, 2, 'S'], ['washer', 12, 2, 'S'], ['bathtub', 9, 5, 'S'], ['bsink', 12, 4, 'W'], ['towels', 12, 5, 'W'], ['rug_blue', 10, 6, 'S'],
  // hobby room
  ['piano', 13, 2, 'S'], ['arcade', 15, 2, 'S'], ['arcade', 16, 2, 'S'], ['guitar', 17, 2, 'S'], ['punchbag', 19, 2, 'S'], ['pooltable', 15, 5, 'S'], ['dartboard', 19, 4, 'W'], ['easel', 13, 7, 'E'], ['painting', 14, 2, 'S'], ['portrait', 18, 2, 'S'],
  // living room
  ['mediaunit', 3, 8, 'S'], ['painting', 3, 8, 'S'], ['grandclock', 2, 8, 'S'], ['fireplace', 2, 10, 'E'], ['rug_round', 3, 10, 'S'], ['armchair', 5, 10, 'W'], ['sidetable', 5, 9, 'S'], ['beanbag', 4, 12, 'N'],
  ['aquarium', 2, 13, 'E'], ['bigtv', 7, 8, 'S'], ['rug', 7, 9, 'S'], ['loveseat', 7, 12, 'N'], ['floorlamp', 9, 8, 'S'], ['statue', 4, 14, 'S'], ['cactus', 9, 12, 'S'], ['stereo', 8, 14, 'N'], ['portrait', 11, 13, 'W'],
  // bedroom
  ['singlebed', 12, 8, 'S'], ['lavalamp', 13, 8, 'S'], ['nightstand', 15, 8, 'S'], ['waterbed', 16, 8, 'S'], ['sidetable', 18, 8, 'S'], ['painting', 14, 8, 'S'], ['rug_lilac', 15, 11, 'S'],
  ['dresser', 19, 10, 'W'], ['vanity', 19, 11, 'W'], ['wardrobe', 19, 12, 'W'], ['hamper', 19, 14, 'N'], ['desk', 17, 14, 'N'], ['screen', 13, 14, 'N'], ['bookshelf', 15, 14, 'N'], ['plant', 12, 14, 'S'],
];
const DOORS = [['archway', 5, 8, 'S'], ['door', 10, 8, 'S'], ['archway', 19, 8, 'S'], ['door', 12, 11, 'E']];
const WINDOWS = [['window', 7, 2, 'S'], ['window', 16, 14, 'N'], ['bigwindow', 9, 14, 'N'], ['window', 19, 9, 'W']];
const STAIRS = { x: 10, z: 11, n: 3 }; // up towards the front of the house

export function showLayout() {
  const inside = (x, z) => x >= X0 && x <= X1 && z >= Z0 && z <= Z1;
  const floor = (x, z) => (z <= 7 && x <= 12 ? 't' : z > 7 && x >= 12 ? 'w' : 'f');
  const map = (f) => Array.from({ length: BASE_H }, (_, z) => Array.from({ length: BASE_W }, (_, x) => f(x, z)).join(''));
  const well = (x, z) => x === STAIRS.x && z >= STAIRS.z && z < STAIRS.z + STAIRS.n;
  const tiles = map((x, z) => (inside(x, z) ? floor(x, z) : z > Z1 && (x === 6 || x === 7) ? 'p' : 'g'));
  const upper = map((x, z) => (inside(x, z) && !well(x, z) ? floor(x, z) : '.'));
  const walls = {
    h: Array.from({ length: BASE_H + 1 }, (_, z) => Array.from({ length: BASE_W }, (_, x) => (x >= X0 && x <= X1 && (z === Z0 || z === 8 || z === Z1 + 1) ? '1' : '0')).join('')),
    v: Array.from({ length: BASE_H }, (_, z) => Array.from({ length: BASE_W + 1 }, (_, x) => (z >= Z0 && z <= Z1 && (x === X0 || x === X1 + 1 || (z < 8 ? x === 9 || x === 13 : x === 12)) ? '1' : '0')).join('')),
  };
  let n = 0;
  const item = ([type, x, z, face], l) => ({ uid: 't' + n++, type, x, z, face, ...(l ? { l } : {}) });
  const clear = ([type, x, z, face]) => { const f = footprint(type, face); return !(x <= STAIRS.x && x + f.w > STAIRS.x && z + f.d > STAIRS.z - 1 && z <= STAIRS.z + STAIRS.n); }; // not over the stairs
  const ground = padLayout({ v: 2, rev: Date.now(), meta: null, tiles, walls, items: [
    ...[...ITEMS, ...DOORS, ...WINDOWS, ['door', 6, 14, 'N'], ['stairs', STAIRS.x, STAIRS.z, 'N'], ['mailbox', 5, 17, 'E']].map(i => item(i)),
  ] });
  const up = padLayout({ tiles: upper.map(r => r.replace(/\./g, 'g')), walls, items: [...ITEMS.filter(clear), ...DOORS, ...WINDOWS].map(i => item(i, 1)) });
  const X = up.tiles.findIndex(r => /[^o]/.test(r)), OX = up.tiles[X].search(/[^o]/); // (where the lot sits on the map)
  ground.floors = [{ tiles: up.tiles.map((r, z) => [...r].map((c, x) => upper[z - X]?.[x - OX] ?? '.').join('')), walls: up.walls }];
  ground.items.push(...up.items.filter(i => i.l));
  return ground;
}
