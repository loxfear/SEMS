import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, noOutline, panelled } from './toon.js';
import { LM, LM_RES, LM_LEVELS, lmPatch, opsTexture } from './lightmap.js';
import { CROPS, sanitizePlant, grown } from './farm.js';
import { sanitizeLeft } from './doorstep.js';
import { FURNITURE, furnitureModels } from './furniture.js';
import { treeGeometry, bushGeometry } from './trees.js';
import { tuftMesh, tuftMaterial } from './tufts.js';
import { FLOOR_TEX, painted } from './textures.js';
import { emptyWalls, wallsToStrings, wallsFromStrings, wallBetween, convertWallTiles } from './walls.js';

// ---------------------------------------------------------------------------
// Lot layout. g=grass p=path f=wood t=tile w=carpet
// Each character is one 1x1 tile. x = column, z = row. Walls sit on the grid lines between tiles
// (see walls.js); this template still draws them as '#' tiles and gets converted below.
// ---------------------------------------------------------------------------
export const DEFAULT_TILES = [
  'gggggggggggggggggggggg', // 0
  'gggggggggggggggggggggg', // 1
  'gg##################gg', // 2
  'gg#tttttt#ffff#tttt#gg', // 3  kitchen | dining | bathroom
  'gg#tttttt#ffff#tttt#gg', // 4
  'gg#tttttt#ffff#tttt#gg', // 5
  'gg#ttttttfffffftttt#gg', // 6  doors
  'gg###tt###ff########gg', // 7
  'gg#fffffffff#wwwwww#gg', // 8  living | bedroom
  'gg#fffffffff#wwwwww#gg', // 9
  'gg#ffffffffffwwwwww#gg', // 10 bedroom door
  'gg#fffffffff#wwwwww#gg', // 11
  'gg#fffffffff#wwwwww#gg', // 12
  'gg#fffffffff#wwwwww#gg', // 13
  'gg#fffffffff#wwwwww#gg', // 14
  'gg####ff############gg', // 15 front door
  'ggggggppgggggggggggggg', // 16
  'ggggggppgggggggggggggg', // 17
  'ggggggppgggggggggggggg', // 18
  'ggggggppgggggggggggggg', // 19
];
// The starting lot (the template above) sits in a bigger map: lots of room behind and to the sides, a short front
// garden down to the street. Land around it ('o' tiles) is public: you can walk there but only build after buying it
// (4x4 chunks).
export const BASE_W = DEFAULT_TILES[0].length;
export const BASE_H = DEFAULT_TILES.length;
export const OX = 20, OZ = 20, FRONT = 8;    // where the starting lot sits in the map, and the land in front of it
export const W = BASE_W + OX * 2;
export const H = BASE_H + OZ + FRONT;
// Maps saved before lots could get this big: 8 tiles all round the starting lot (moved over by growMap)
const OLD_W = BASE_W + 16, OLD_H = BASE_H + 16;
export const CHUNK = 4, LAND_PRICE = 12;     // 🪙 per tile of land

export const FACES = ['S', 'W', 'N', 'E']; // rotation order (clockwise seen from above)
export const FACE_YAW = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };

export const FLOOR_TYPES = {
  f: { name: 'Wood', color: '#c89464' },
  t: { name: 'Tile', color: '#e3e8ec' },
  w: { name: 'Carpet', color: '#a99ccf' },
  p: { name: 'Stone', color: '#d8c9a8' },
  g: { name: 'Grass', color: '#7fbf5c' },
  l: { name: 'Lino', color: '#cfc59a', price: 2 },
  c: { name: 'Concrete', color: '#a7a7a2', price: 4 },
  k: { name: 'Checkerboard', color: 'repeating-conic-gradient(#f4f4f4 0 25%, #333 0 50%) 0 0 / 12px 12px', price: 10 },
  h: { name: 'Parquet', color: '#a8693c', price: 14 },
  m: { name: 'Marble', color: '#eeeae2', price: 22 },
  // more woods (made from the painted wood by tools/woodfloors.py)
  a: { name: 'Pale oak', color: 'url(assets/textures/oak.jpg) center / 140%', price: 9 },
  d: { name: 'Walnut', color: 'url(assets/textures/walnut.jpg) center / 140%', price: 12 },
  r: { name: 'Cherry', color: 'url(assets/textures/cherry.jpg) center / 140%', price: 12 },
  e: { name: 'Driftwood', color: 'url(assets/textures/driftwood.jpg) center / 140%', price: 8 },
  n: { name: 'Reclaimed planks', color: 'url(assets/textures/reclaimed.jpg) center / 140%', price: 7 },
  b: { name: 'Herringbone', color: 'url(assets/textures/herringbone.jpg) center / 140%', price: 18 },
};
for (const f of Object.values(FLOOR_TYPES)) f.price ??= 5;
const TILE_CHARS = new Set(['g', 'p', 'f', 't', 'w', 'x', 'o', 'l', 'c', 'k', 'h', 'm', 'a', 'd', 'r', 'e', 'n', 'b']); // x = rotten floorboards, o = land you don't own (yet)
const LEGACY_WALL = '#'; // walls used to be tiles; old saves still have them

/** The starting house with its walls on grid lines (tiles + wall strings, starting-lot sized). */
export const BASE_LAYOUT = (() => {
  const c = convertWallTiles(DEFAULT_TILES, BASE_W, BASE_H);
  // Doors come out 3 wide after the move: make them normal 2-wide doors
  c.walls.h[15 * BASE_W + 8] = 1; c.walls.h[8 * BASE_W + 7] = 1; c.walls.h[8 * BASE_W + 12] = 1;
  return { tiles: c.tiles, walls: wallsToStrings(c.walls, BASE_W, BASE_H) };
})();

/** Tile-space floats -> world. Tile (x,z) spans [x, x+1). */
export function tileToWorld(tx, tz, y = 0) { return new THREE.Vector3(tx - W / 2, y, tz - H / 2); }
export function tileCenter(x, z) { return tileToWorld(x + 0.5, z + 0.5); }
export function worldToTile(v) { return [Math.floor(v.x + W / 2), Math.floor(v.z + H / 2)]; }

// ---------------------------------------------------------------------------
// Furniture catalog. w/d = footprint in the item's own frame (front faces +z).
// use = tiles (own frame, may be outside the footprint) the avatar stands on to
// interact, in order of preference. seat = where the avatar sits/lies, as an
// offset from the footprint centre; face 'back' means the sitter faces the item.
// Action gains are need points per second.
// ---------------------------------------------------------------------------
export const CATEGORIES = [
  { id: 'kitchen', label: 'Kitchen', icon: '🍳' },
  { id: 'bath', label: 'Bathroom', icon: '🛁' },
  { id: 'living', label: 'Living', icon: '🛋️' },
  { id: 'bedroom', label: 'Bedroom', icon: '🛏️' },
  { id: 'hobby', label: 'Games & bar', icon: '🎱' },
  { id: 'farm', label: 'Growing', icon: '🌱' },
  { id: 'decor', label: 'Decor', icon: '🪴' },
  { id: 'pets', label: 'Pets', icon: '🐾' },
  { id: 'garage', label: 'Garage', icon: '🔧' },
  { id: 'outdoor', label: 'Outdoor', icon: '🌳' },
  { id: 'openings', label: 'Doors & windows', icon: '🚪' },
  { id: 'stairs', label: 'Stairs', icon: '🪜' },
];
/** Houses can have up to this many floors (ground floor included); each floor is LEVEL_H higher than the last. */
export const MAX_LEVELS = 3, LEVEL_H = 2.4;
export const UPPER_CHARS = new Set(['.', 'f', 't', 'w', 'p', 'l', 'c', 'k', 'h', 'm', 'a', 'd', 'r', 'e', 'n', 'b']); // '.' = no floor here

const SIT_AROUND = [[0, 1], [-1, 0], [1, 0], [0, -1]];

export const CATALOG = {
  fridge: { name: 'Fridge', icon: '🧊', cat: 'kitchen', actions: [
    { id: 'snack', label: 'Raid the fridge', icon: '🥪', anim: 'use', dur: 5, gain: { hunger: 6 } },
    { id: 'beer', label: 'Crack open a cold one', icon: '🍺', anim: 'use', dur: 5, gain: { hunger: 1, fun: 3, bladder: -4 } },
  ] },
  stove: { name: 'Stove', icon: '🔥', cat: 'kitchen', row: true, actions: [
    { id: 'cook', label: 'Cook something (probably edible)', icon: '🍳', anim: 'use', dur: 12, gain: { hunger: 7, fun: 1 }, skill: { cooking: 0.08 } },
  ] },
  counter: { name: 'Counter', icon: '🟫', cat: 'kitchen', row: true, actions: [
    { id: 'coffee', label: 'Make instant coffee (sad)', icon: '☕', anim: 'use', dur: 6, gain: { energy: 1.5 }, mug: true },
  ] },
  coffeemaker: { name: 'Coffee machine', icon: '☕', cat: 'kitchen', actions: [
    { id: 'coffee', label: "Make real coffee (it's not a personality, it's survival)", icon: '☕', anim: 'use', dur: 8, gain: { energy: 2.5, fun: 0.5 }, mug: true },
  ] },
  ksink: { name: 'Kitchen sink', icon: '🚰', cat: 'kitchen', row: true },
  table: { name: 'Dining table', icon: '🍽️', cat: 'kitchen', w: 2 },
  chair: { name: 'Chair', icon: '🪑', cat: 'kitchen', use: SIT_AROUND, seat: { p: [0, 0], y: 0, face: 'front' }, actions: [
    { id: 'chair_sit', label: 'Sit and stare into space', icon: '🪑', anim: 'sit', seat: true, dur: 10, gain: { energy: 1 } },
  ] },
  shower: { name: 'Shower', icon: '🚿', cat: 'bath', seat: { p: [0, 0], y: 0.08, face: 'front' }, actions: [
    { id: 'shower', label: 'Shower (sing badly)', icon: '🚿', anim: 'shower', seat: true, dur: 12, untilFull: 'hygiene', gain: { hygiene: 10, fun: 0.3 } },
    { id: 'showercry', label: 'Cry in the shower', icon: '😭', anim: 'shower', seat: true, dur: 12, gain: { hygiene: 7, fun: 1.2 } },
  ] },
  toilet: { name: 'Toilet', icon: '🚽', cat: 'bath', seat: { p: [0, 0.1], y: 0, face: 'front' }, actions: [
    { id: 'toilet', label: 'Take a piss', icon: '🚽', anim: 'sit', seat: true, dur: 6, untilFull: 'bladder', gain: { bladder: 25 } },
    { id: 'dump', label: 'Take a massive dump', icon: '💩', anim: 'sit', seat: true, dur: 16, gain: { bladder: 12, fun: 1, hygiene: -0.5 } },
  ] },
  bsink: { name: 'Sink', icon: '🧼', cat: 'bath', actions: [
    { id: 'wash', label: 'Wash your filthy hands', icon: '🧼', anim: 'use', dur: 4, gain: { hygiene: 5 } },
    { id: 'mirror', label: 'Hype yourself up in the mirror', icon: '🗣️', anim: 'chat', dur: 12, gain: { fun: 0.5 }, skill: { charisma: 0.08 } },
    { id: 'look', label: 'Change your look', icon: '🪞', anim: 'idle', outfit: 'body', dur: 0 },
  ] },
  sofa: { name: 'Sofa', icon: '🛋️', cat: 'living', w: 3, use: [[1, 1], [0, 1], [2, 1]], seat: { p: [0, 0.14], y: 0, face: 'front', xs: [-0.6, 0.6], lounge: true }, actions: [
    { id: 'tv_watch', label: 'Watch trashy TV', icon: '📺', anim: 'sit', seat: true, dur: 20, gain: { fun: 5 } },
    { id: 'relax', label: 'Rot on the couch', icon: '🛋️', anim: 'sit', seat: true, dur: 15, gain: { energy: 2, fun: 2 } },
    { id: 'doze', label: 'Pass out', icon: '💤', anim: 'sit', seat: true, dur: 20, gain: { energy: 4 } },
  ] },
  tv: { name: 'TV', icon: '📺', cat: 'living', actions: [
    // via: sit on the nearest sofa if there is one, otherwise stand in front
    { id: 'tv_watch', label: 'Watch trashy TV', icon: '📺', anim: 'sit', via: 'sofa', seat: true, dur: 20, gain: { fun: 5 } },
  ] },
  coffeetable: { name: 'Coffee table', icon: '☕', cat: 'living' },
  bookshelf: { name: 'Bookshelf', icon: '📚', cat: 'living', actions: [
    { id: 'read', label: 'Read a book like a nerd', icon: '📖', anim: 'read', dur: 15, gain: { fun: 3 }, skill: { logic: 0.05 } },
    { id: 'cookbook', label: 'Study recipes', icon: '📕', anim: 'read', dur: 15, gain: { fun: 1 }, skill: { cooking: 0.06 } },
    { id: 'sexbook', label: 'Read a steamy romance novel', icon: '📙', anim: 'read', dur: 15, gain: { fun: 4 }, skill: { charisma: 0.04 } },
  ] },
  stereo: { name: 'Stereo', icon: '🎵', cat: 'living', actions: [
    { id: 'dance', label: "Dance like nobody's watching", icon: '💃', anim: 'dance', dur: 12, gain: { fun: 6, energy: -1, hygiene: -0.5 }, skill: { fitness: 0.03, charisma: 0.02 } },
    { id: 'party', label: 'Throw a house party · 🪙100', icon: '🎉', party: true },
    { id: 'twerk', label: 'Twerk', icon: '🍑', anim: 'twerk', dur: 10, gain: { fun: 7, energy: -1.2 }, skill: { fitness: 0.04 } },
  ] },
  floorlamp: { name: 'Floor lamp', icon: '💡', cat: 'decor', light: 1.45 },
  // Lights the room it's in at night. Only drawn (and tappable) while building, so it doesn't hang in your face.
  ceilinglight: { name: 'Ceiling light', icon: '💡', cat: 'decor', light: 2.1, ceiling: true, block: false },
  bed: { name: 'Bed', icon: '🛏️', cat: 'bedroom', w: 2, d: 2,
    use: [[0, 2], [1, 2], [-1, 1], [2, 1], [-1, 0], [2, 0]], seat: { p: [0, 0.8], y: 0.72, face: 'front' }, actions: [
    { id: 'sleep', label: 'Sleep like the dead', icon: '😴', anim: 'sleep', seat: true, dur: 45, untilFull: 'energy', gain: { energy: 6 } },
    { id: 'nap', label: 'Power nap', icon: '💤', anim: 'sleep', seat: true, dur: 10, gain: { energy: 5 } },
  ] },
  nightstand: { name: 'Nightstand', icon: '🕯️', cat: 'bedroom', light: 0.85 },
  desk: { name: 'Computer desk', icon: '💻', cat: 'living', seat: { p: [0, 1], y: 0, face: 'back' }, actions: [
    { id: 'games', label: 'Rage at video games', icon: '🎮', anim: 'sitwork', seat: true, dur: 15, gain: { fun: 6, energy: -0.5 } },
    { id: 'freelance', label: 'Freelance coding (soul-crushing)', icon: '⌨️', anim: 'sitwork', seat: true, dur: 20, gain: { energy: -1.2, fun: -0.5 }, skill: { logic: 0.06 }, earn: { base: 0.8, per: 0.4, skill: 'logic' } },
    { id: 'findjob', label: 'Look for a job', icon: '💼', anim: 'sitwork', seat: true, dur: 0, jobs: true },
    { id: 'browse', label: 'Doomscroll', icon: '📱', anim: 'sitwork', seat: true, dur: 10, gain: { social: 4, fun: 1 } },
    { id: 'docs', label: 'Watch "documentaries" 😏', icon: '🫣', anim: 'sitwork', seat: true, dur: 12, gain: { fun: 6, energy: -0.5, hygiene: -0.3 } },
  ] },
  wardrobe: { name: 'Wardrobe', icon: '👕', cat: 'bedroom', actions: [
    { id: 'outfit', label: 'Change outfit', icon: '👕', anim: 'idle', outfit: 'clothes', dur: 0 },
  ] },
  plant: { name: 'Plant', icon: '🪴', cat: 'decor' },
  rug: { name: 'Big rug', icon: '🟧', cat: 'decor', w: 2, d: 3, block: false, color: '#d98c5f' },
  rug_blue: { name: 'Bath mat', icon: '🟦', cat: 'bath', w: 2, d: 1, block: false, color: '#8fc1d4' },
  rug_lilac: { name: 'Square rug', icon: '🟪', cat: 'decor', w: 2, d: 2, block: false, color: '#b9a3d9' },
  tree: { name: 'Tree', icon: '🌳', cat: 'outdoor', ink: true, spin: true }, // (inked like the concept's trees, though there's nothing to do with it)
  bush: { name: 'Bush', icon: '🌿', cat: 'outdoor', actions: [
    { id: 'peebush', label: 'Pee in the bush', icon: '🌿', anim: 'use', dur: 5, gain: { bladder: 20, hygiene: -2, fun: 1 } },
  ] },
  // Things you grow in (`grow` = how high the soil is), and what you do with the result: see farm.js. Their menus are made in main.js.
  pot: { name: 'Grow pot', icon: '🪴', cat: 'farm', grow: 0.3, use: SIT_AROUND, actions: [{ id: 'farm', label: 'Tend it', icon: '🌱', menu: true }] },
  patch: { name: 'Veg patch', icon: '🥕', cat: 'farm', grow: 0.12, use: SIT_AROUND, actions: [{ id: 'farm', label: 'Tend it', icon: '🌱', menu: true }] },
  growlamp: { name: 'Grow lamp (25% faster nearby)', icon: '💜', cat: 'farm', light: 1.5 },
  sprinkler: { name: 'Sprinkler (waters nearby pots)', icon: '🚿', cat: 'farm' },
  ceilgrow: { name: 'Grow light panel (the whole room grows 25% faster)', icon: '💜', cat: 'farm', light: 1.6, ceiling: true, block: false },
  dripline: { name: 'Drip line (waters every pot in the room)', icon: '💧', cat: 'farm', ceiling: true, block: false },
  extractor: { name: 'Extractor fan (hides the smell of 4 plants)', icon: '🌀', cat: 'farm', ceiling: true, block: false },
  mixtable: { name: 'Mixing table', icon: '⚗️', cat: 'farm', actions: [{ id: 'mix', label: 'Mix something', icon: '⚗️', menu: true }] },
  bigmixer: { name: 'Industrial mixer (60 doses at once, whole recipes in one go)', icon: '🏭', cat: 'farm', actions: [{ id: 'bigmix', label: 'Run the mixer', icon: '🏭', menu: true }] },
  // Moonshine (see still.js): veg ferments in the tub, goes through the still, and ages in a cask. Menus in main.js.
  mashtub: { name: 'Mash tub (ferments veg for the still)', icon: '🪣', cat: 'farm', actions: [{ id: 'mash', label: 'Mash tub', icon: '🪣', menu: true }] },
  still: { name: 'Copper still', icon: '🫕', cat: 'farm', actions: [{ id: 'still', label: 'The still', icon: '🫕', menu: true }] },
  cask: { name: 'Oak cask (ages spirits over real days)', icon: '🛢️', cat: 'farm', actions: [{ id: 'cask', label: 'Oak cask', icon: '🛢️', menu: true }] },
  // Pub things (the ones with menus are handled in main.js; see pub.js)
  bar: { name: 'Bar', icon: '🍻', cat: 'hobby', row: true, use: [[0, 1], [1, 1], [-1, 1], [2, 1], [-2, 1]], actions: [{ id: 'pubdrink', label: 'See what they have', icon: '🍺' }] },
  bartaps: { name: 'Beer taps', icon: '🍺', cat: 'hobby', row: true, light: 2.1, use: [[0, 1], [1, 1], [-1, 1], [2, 1], [-2, 1]], actions: [{ id: 'pubdrink', label: 'See what they have', icon: '🍺' }] },
  barshelf: { name: 'Bottle shelf', icon: '🍾', cat: 'hobby', row: true },
  barstool: { name: 'Bar stool', icon: '🪑', cat: 'hobby', use: SIT_AROUND, seat: { p: [0, 0], y: 0.22, face: 'front' }, actions: [
    { id: 'stool', label: 'Stare into your drink', icon: '🥲', anim: 'sit', seat: true, dur: 12, gain: { fun: 2, energy: 1 } },
  ] },
  fruit: { name: 'Fruit machine', icon: '🎰', cat: 'hobby', actions: [{ id: 'pubfruit', label: 'Have a flutter', icon: '🎰' }] },
  dartboard: { name: 'Dartboard', icon: '🎯', cat: 'hobby', hung: true, block: false, use: [[0, 2], [0, 1]], actions: [{ id: 'pubdarts', label: 'Throw some darts', icon: '🎯' }] },
  karaoke: { name: 'Karaoke machine', icon: '🎤', cat: 'hobby', actions: [{ id: 'pubsing', label: 'Sing something', icon: '🎤' }] },
  pooltable: { name: 'Pool table', icon: '🎱', cat: 'hobby', w: 3, d: 2, use: [[1, 2], [0, 2], [2, 2], [1, -1], [0, -1], [2, -1], [-1, 0], [3, 0]], actions: [
    { id: 'pool', label: 'Play pool (badly)', icon: '🎱', anim: 'use', dur: 14, gain: { fun: 5, social: 1 }, skill: { logic: 0.05 } },
    { id: 'poolnap', label: 'Lean on the cue and look dangerous', icon: '😎', anim: 'idle', dur: 8, gain: { fun: 2 }, skill: { charisma: 0.05 } },
  ] },
  pubsign: { name: 'Pub sign', icon: '🦡', cat: 'hobby' },
  bench: { name: 'Bench', icon: '🪵', cat: 'outdoor', w: 2, use: [[0, 1], [1, 1]], seat: { p: [0, -0.05], y: 0, face: 'front', xs: [-0.45, 0.45] }, actions: [
    { id: 'sun', label: 'Sit and judge people', icon: '☀️', anim: 'sit', seat: true, dur: 12, gain: { fun: 2, energy: 1 } },
  ] },
  // Made for balconies and roof terraces (but nobody stops you putting a hot tub in the living room)
  hottub: { name: 'Hot tub', icon: '♨️', cat: 'outdoor', w: 2, d: 2, use: [[0, 2], [1, 2], [-1, 0], [2, 0], [-1, 1], [2, 1]],
    seat: { p: [0, 0.35], y: -0.1, face: 'front' }, actions: [
    { id: 'soak', label: 'Soak like a boiled ham', icon: '♨️', anim: 'sit', seat: true, dur: 15, gain: { fun: 4, energy: 2, hygiene: 3 } },
    { id: 'tubpee', label: 'Pee in the hot tub', icon: '🫣', anim: 'sit', seat: true, dur: 6, gain: { bladder: 25, hygiene: -3, fun: 2 } },
  ] },
  lounger: { name: 'Sun lounger', icon: '🏖️', cat: 'outdoor', d: 2, use: [[1, 0], [1, 1], [-1, 0], [-1, 1], [0, 2]],
    seat: { p: [0, 0.35], y: 0.2, face: 'front' }, actions: [
    { id: 'tan', label: 'Work on your tan', icon: '😎', anim: 'sleep', seat: true, dur: 15, gain: { fun: 3, energy: 2 } },
    { id: 'loungenap', label: 'Fall asleep in the sun', icon: '💤', anim: 'sleep', seat: true, dur: 20, gain: { energy: 4, hygiene: -1 } },
  ] },
  telescope: { name: 'Telescope', icon: '🔭', cat: 'outdoor', actions: [
    { id: 'stars', label: 'Look at the stars', icon: '✨', anim: 'use', dur: 14, gain: { fun: 3 }, skill: { logic: 0.06 } },
    { id: 'spy', label: 'Spy on the neighbours', icon: '👀', anim: 'use', dur: 10, gain: { fun: 5, social: 1 } },
  ] },
  bbq: { name: 'BBQ grill', icon: '🍖', cat: 'outdoor', actions: [
    { id: 'grill', label: 'Grill some meat', icon: '🍖', anim: 'use', dur: 12, gain: { hunger: 8, fun: 2 }, skill: { cooking: 0.06 } },
    { id: 'burn', label: 'Burn your eyebrows off', icon: '🔥', anim: 'use', dur: 5, gain: { fun: 3, hygiene: -2 } },
  ] },
  gnome: { name: 'Rude gnome', icon: '🍑', cat: 'outdoor', left: true, block: false, use: SIT_AROUND, actions: [
    { id: 'gnome', label: 'Admire the craftsmanship', icon: '🍑', anim: 'use', dur: 5, gain: { fun: 3 } },
  ] },
  // Left on your doorstep by other players (see doorstep.js)
  parcel: { name: 'Parcel', icon: '🎁', cat: 'left', left: true, block: false, use: SIT_AROUND },
  doornote: { name: 'Note', icon: '✉️', cat: 'left', left: true, block: false, use: SIT_AROUND },
  firebag: { name: 'Burning paper bag', icon: '🔥', cat: 'left', left: true, block: false, use: SIT_AROUND },
  mailbox: { name: 'Mailbox', icon: '📫', cat: 'outdoor', actions: [
    { id: 'work', label: 'Go to work (ugh)', icon: '🚌', work: true },
    { id: 'flip', label: 'House value / sell it 💰', icon: '💰', flip: true },
    { id: 'bills', label: 'Pay the bills', icon: '🧾', bills: true },
  ] },
  easel: { name: 'Easel', icon: '🖼️', cat: 'hobby', actions: [
    { id: 'paint', label: 'Paint some pretentious crap', icon: '🎨', anim: 'use', dur: 20, gain: { fun: 3 }, skill: { creativity: 0.08 }, sell: true },
  ] },
  treadmill: { name: 'Treadmill', icon: '🏃', cat: 'hobby', d: 2, use: [[1, 0], [1, 1], [-1, 0], [-1, 1], [0, 2]],
    seat: { p: [0, 0], y: 0.14, face: 'front' }, actions: [
    { id: 'workout', label: 'Sweat like a pig', icon: '🏃', anim: 'run', seat: true, dur: 15, gain: { energy: -1.5, hygiene: -1, fun: 1 }, skill: { fitness: 0.08 } },
  ] },
  // Doors and windows go into a wall: they sit on the edge behind the tile they're placed on
  door: { name: 'Door', icon: '🚪', cat: 'openings', opening: 'door', block: false },
  doubledoor: { name: 'Double door', icon: '🚪', cat: 'openings', opening: 'door', w: 2, block: false },
  archway: { name: 'Open doorway', open: true, icon: '⛩️', cat: 'openings', opening: 'door', block: false },
  window: { name: 'Window', icon: '🪟', cat: 'openings', opening: 'window', block: false },
  bigwindow: { name: 'Picture window', icon: '🖼️', cat: 'openings', opening: 'window', block: false },
  frontdoor: { name: 'Posh front door', icon: '🚪', cat: 'openings', opening: 'door', block: false },
  frenchdoors: { name: 'French doors', icon: '🚪', cat: 'openings', opening: 'door', w: 2, block: false },
  glassdoor: { name: 'Sliding glass door', icon: '🪟', cat: 'openings', opening: 'door', w: 2, block: false },
  rollgate: { name: 'Roll-up garage door', icon: '🚘', cat: 'garage', also: 'openings', opening: 'door', w: 3, block: false }, // (rolls up when someone comes by)
  workbench: { name: 'Workbench', icon: '🛠️', cat: 'garage', w: 2, use: [[0, 1], [1, 1]], actions: [
    { id: 'tinker', label: 'Tinker with something', icon: '🔧', anim: 'use', dur: 15, gain: { fun: 2, hygiene: -0.5 }, skill: { handy: 0.08 } },
  ] },
  toolchest: { name: 'Tool chest', icon: '🧰', cat: 'garage' },
  garageshelf: { name: 'Metal shelving', icon: '📦', cat: 'garage', w: 2 },
  projectcar: { name: 'Project car (on bricks)', icon: '🚗', cat: 'garage', w: 2, d: 3, use: [[-1, 1], [2, 1], [0, 3], [1, 3]], actions: [
    { id: 'fixcar', label: "Fix up the car (it'll never run)", icon: '🔧', anim: 'use', dur: 20, gain: { fun: 2, hygiene: -1.5, energy: -1 }, skill: { handy: 0.1 } },
  ] },
  tyres: { name: 'Pile of tyres', icon: '🛞', cat: 'garage' },
  chestfreezer: { name: 'Chest freezer', icon: '🧊', cat: 'garage', w: 2, use: [[0, 1], [1, 1]], actions: [
    { id: 'freezer', label: 'Dig out something frozen', icon: '🍕', anim: 'use', dur: 6, gain: { hunger: 5 } },
  ] },
  punchbag: { name: 'Punching bag', icon: '🥊', cat: 'garage', use: [[0, 1]], actions: [
    { id: 'punch', label: 'Punch it like it owes you money', icon: '🥊', anim: 'use', dur: 12, gain: { energy: -1, fun: 2, hygiene: -0.5 }, skill: { fitness: 0.06 } },
  ] },
  oilstain: { name: 'Oil stain', icon: '🛢️', cat: 'garage', w: 2, d: 2, block: false },
  tallwindow: { name: 'Floor-to-ceiling window', icon: '🪟', cat: 'openings', opening: 'window', block: false },
  roundwindow: { name: 'Porthole window', icon: '⭕', cat: 'openings', opening: 'window', block: false },
  // goes in a fence (or low garden wall) like a door in a wall, and swings open when someone comes through
  fencegate: { name: 'Garden gate', icon: '🚪', cat: 'fences', opening: 'door', gate: true, block: false, art: 'f_gardengate' },
  // Goes up one floor: you walk on at the front and come out on the floor above, behind the top step
  stairs: { name: 'Stairs', icon: '🪜', cat: 'stairs', w: 1, d: 3, stairs: true, use: [[0, 3]] },
};
Object.assign(CATALOG, FURNITURE);
// Everything in the shop has its own painted picture in the build menu (assets/icons/png/f_<type>.webp), not a
// borrowed emoji (the pets have theirs already). Junk is added below, so it keeps its emoji.
for (const [t, d] of Object.entries(CATALOG)) if (!d.art && CATEGORIES.some(c => c.id === d.cat)) d.art = 'f_' + t;
const PRICES_EARLY = {window: 90, fridge: 300, stove: 250, ksink: 120, shower: 300, toilet: 200, bsink: 120, sofa: 350, tv: 400, bed: 400, desk: 450};
// ---------------------------------------------------------------------------
// Junk and broken stuff found in run-down houses. Not for sale in build mode
// (cat 'junk'); hauling it away in build mode costs a dumpster fee.
// ---------------------------------------------------------------------------
const clean = (label, dur, gain) => ({ id: 'clean', label, icon: '🧹', anim: 'use', dur, gain: gain || { hygiene: -2, fun: -0.5 }, skill: { handy: 0.05 }, clean: true });
const junk = (name, icon, extra) => ({ name, icon, cat: 'junk', junk: true, haul: 40, price: 0, use: SIT_AROUND, ...extra });
Object.assign(CATALOG, {
  trash: junk('Pile of trash bags', '🗑️', { actions: [clean('Haul this shit out', 8)] }),
  pizzaboxes: junk('Tower of pizza boxes', '🍕', { actions: [clean('Throw out the pizza boxes', 7),
    { id: 'oldpizza', label: 'Check for leftover pizza', icon: '🍕', anim: 'use', dur: 4, gain: { hunger: 4, hygiene: -2 } }] }),
  newspapers: junk('Hoarded newspapers', '📰', { actions: [clean('Haul out 30 years of newspapers', 10),
    { id: 'oldnews', label: 'Read a newspaper from 1987', icon: '📰', anim: 'read', dur: 8, gain: { fun: 2 }, skill: { logic: 0.02 } }] }),
  bottles: junk('Empty bottle graveyard', '🍾', { actions: [clean('Bag up the bottles', 6)] }),
  stain: junk('Suspicious stain', '🟤', { block: false, haul: 20, actions: [clean("Scrub it (don't ask what it is)", 7, { hygiene: -3 })] }),
  hole: junk("A hole (Derek's)", '🕳️', { block: false, haul: 15, actions: [clean('Fill it in', 6, { hygiene: -3, fun: -0.5 })] }),
  cups: junk('Party cups', '🥤', { block: false, haul: 10, actions: [clean('Pick up the cups', 4)] }),
  bogroll: junk('Bog roll', '🧻', { left: true, block: false, use: SIT_AROUND, haul: 10, actions: [clean('Pick up the bog roll', 4)] }),
  poop: junk('A little present from the pet', '💩', { block: false, haul: 15, actions: [clean('Pick it up with a bag on your hand', 4, { hygiene: -4, fun: -1 })] }),
  puke: junk('Puddle of regret', '🤮', { block: false, haul: 20, actions: [clean("Mop it up (don't breathe in)", 6, { hygiene: -4, fun: -1 })] }),
  raccoons: junk('Raccoon nest', '🦝', { actions: [clean('Evict the raccoons', 9, { hygiene: -3, fun: 1 }),
    { id: 'petraccoon', label: 'Pet a raccoon (bad idea)', icon: '🦝', anim: 'use', dur: 3, gain: { fun: 4, hygiene: -4 } }] }),
  mattress: junk('Sketchy mattress', '🛏️', { d: 2, use: [[1, 0], [1, 1], [-1, 0], [-1, 1]], seat: { p: [0, 0], y: 0.16, face: 'front' }, actions: [
    clean('Drag it to the curb', 8),
    { id: 'sketchsleep', label: 'Sleep on it (risky)', icon: '😬', anim: 'sleep', seat: true, dur: 30, gain: { energy: 4, hygiene: -0.6 } }] }),
});
/** Broken versions of real furniture: same size, grimy, fixable for a fraction of the price. Each one says what the
 *  money goes on, so it's clear why scrubbing something costs anything: [name, the job, what you buy, how it went]. */
const BROKEN = {
  toilet: ['Clogged toilet', 'Unclog it', 'a plunger and a snorkel', 'The plunger did nothing. The snorkel was essential.', { id: 'toilet_gross', label: 'Use it anyway', icon: '🤢', anim: 'sit', seat: true, dur: 8, untilFull: 'bladder', gain: { bladder: 20, hygiene: -1.5 } }],
  fridge: ['Fridge from hell', 'Fix the fridge', 'a second-hand compressor', 'The compressor came from a man called Steve. Steve asked no questions.', { id: 'fridge_gross', label: 'Eat the mystery leftovers', icon: '🤢', anim: 'use', dur: 5, gain: { hunger: 5, hygiene: -1, fun: -1 } }],
  stove: ['Grease-fire stove', 'Scrape off 10 years of grease', 'industrial degreaser', "The degreaser is banned in three countries. The grease didn't stand a chance."],
  shower: ['Mouldy shower', 'Scrub the mould', 'mould killer and a face mask', 'The mould fought back. The mould lost.', { id: 'shower_gross', label: "Shower anyway (the water's brown)", icon: '🤢', anim: 'shower', seat: true, dur: 10, gain: { hygiene: 5, fun: -1 } }],
  sofa: ['Ratty couch', 'Reupholster it', "fabric that doesn't smell", "The new fabric doesn't smell. Give it a week.", { id: 'sofa_gross', label: "Sit (it's damp)", icon: '🤢', anim: 'sit', seat: true, dur: 12, gain: { energy: 2, hygiene: -0.5 } }],
  tv: ['Busted TV', 'Rewire it', 'new wires and a fuse', 'You only got shocked twice. Personal best.', { id: 'tv_hit', label: 'Smack it', icon: '👊', anim: 'slap', dur: 2, gain: { fun: 1 } }],
  bed: ['Bedbug bed', 'Fumigate it', 'a bug bomb', "The bedbugs have moved out. They've left a forwarding address. It's yours.", { id: 'bed_gross', label: 'Sleep with the bedbugs', icon: '🐛', anim: 'sleep', seat: true, dur: 30, gain: { energy: 4, hygiene: -0.8 } }],
  desk: ['Smashed computer', 'Replace the screen', 'a screen from a bloke at the pub', "The screen from the pub bloke works. It's got someone else's stickers on."],
  bsink: ['Leaky sink', 'Fix the leak', 'washers and a lot of tape', "Fixed. Mostly tape. Don't look under it."],
  ksink: ['Rusty kitchen sink', 'Replace the pipes', 'new pipes', 'The old pipes were 80% rust and 20% something alive.'],
  window: ['Boarded-up window', 'Pull the boards off and reglaze it', 'a pane of glass', 'New glass. You can see out now. The neighbours can see in.'],
};
export const REPAIR_SHARE = 0.35; // repairs cost this much of the new price
for (const [base, [name, fixLabel, parts, done, extra]] of Object.entries(BROKEN)) {
  const b = CATALOG[base];
  const cost = Math.round(PRICES_EARLY[base] * REPAIR_SHARE);
  CATALOG['broken_' + base] = {
    ...b, name, cat: 'junk', junk: true, haul: 40, price: 0, fixTo: base, fixCost: cost,
    actions: [{ id: 'repair', label: `${fixLabel} · 🪙${cost} for ${parts}`, icon: '🔧', anim: 'use', dur: 14, gain: { fun: -0.3 }, skill: { handy: 0.08 }, fix: true, cost, parts, fixed: done }, ...(extra ? [extra] : [])],
  };
}
const PRICES = {rollgate: 700, workbench: 280, toolchest: 220, garageshelf: 150, projectcar: 1500, tyres: 40, chestfreezer: 260, punchbag: 160, oilstain: 5, ceilgrow: 260, dripline: 180, extractor: 220, ceilinglight: 40, doubledoor: 210, gnome: 45, parcel: 0, doornote: 0, firebag: 0, pot: 60, patch: 45, growlamp: 140, sprinkler: 120, bar: 180, bartaps: 350, barshelf: 160, barstool: 60, fruit: 900, dartboard: 90, karaoke: 600, pooltable: 700, pubsign: 120, mixtable: 300, bigmixer: 2400, mashtub: 120, still: 1500, cask: 90, fridge: 300, stove: 250, counter: 80, coffeemaker: 90, ksink: 120, table: 150, chair: 40, shower: 300, toilet: 200, bsink: 120, sofa: 350, tv: 400, coffeetable: 60, bookshelf: 150, stereo: 200, floorlamp: 50, bed: 400, nightstand: 50, desk: 450, wardrobe: 180, plant: 30, rug: 80, rug_blue: 40, rug_lilac: 60, tree: 60, bush: 20, bench: 100, mailbox: 40, easel: 150, treadmill: 350, door: 120, archway: 60, window: 90, bigwindow: 140, frontdoor: 320, fencegate: 60, frenchdoors: 520, glassdoor: 600, tallwindow: 180, roundwindow: 150, stairs: 450, hottub: 900, lounger: 120, telescope: 250, bbq: 180};
for (const [type, def] of Object.entries(CATALOG)) {
  def.price = PRICES[type] ?? def.price;
  def.price ??= 50;
  def.w ??= 1; def.d ??= 1; def.use ??= [[0, 1]]; def.block ??= true; def.actions ??= [];
}

/** Every action id -> its icon (used to show what remote players are doing). */
export const ACTION_ICONS = {};
for (const def of Object.values(CATALOG)) for (const a of def.actions) ACTION_ICONS[a.id] = a.icon;

export const DEFAULT_ITEMS = [
  ['fridge', 3, 3, 'S'], ['counter', 4, 3, 'S'], ['stove', 5, 3, 'S'], ['counter', 6, 3, 'S'],
  ['ksink', 7, 3, 'S'], ['counter', 8, 3, 'S'], ['plant', 8, 6, 'S'],
  ['table', 11, 4, 'S'], ['chair', 11, 3, 'S'], ['chair', 12, 3, 'S'], ['chair', 11, 5, 'N'], ['chair', 12, 5, 'N'],
  ['shower', 15, 3, 'S'], ['toilet', 17, 3, 'S'], ['bsink', 18, 5, 'W'], ['rug_blue', 15, 5, 'S'],
  ['tv', 3, 11, 'E'], ['sofa', 7, 10, 'W'], ['rug', 4, 10, 'S'], ['coffeetable', 5, 11, 'S'],
  ['bookshelf', 3, 8, 'S'], ['stereo', 10, 14, 'N'], ['plant', 3, 14, 'S'], ['floorlamp', 8, 8, 'S'],
  ['bed', 17, 12, 'W'], ['nightstand', 18, 11, 'W'], ['desk', 18, 9, 'W'], ['wardrobe', 13, 14, 'N'],
  ['rug_lilac', 14, 10, 'S'], ['plant', 13, 8, 'S'], ['easel', 14, 8, 'S'], ['treadmill', 18, 17, 'S'],
  ['bench', 14, 17, 'S'], ['mailbox', 5, 17, 'E'],
  ['tree', 1, 1, 'S'], ['tree', 20, 0, 'S'], ['tree', 0, 9, 'S'], ['tree', 21, 6, 'S'],
  ['tree', 1, 18, 'S'], ['tree', 20, 18, 'S'], ['tree', 10, 18, 'S'], ['tree', 20, 12, 'S'],
  ['bush', 3, 16, 'S'], ['bush', 9, 16, 'S'], ['bush', 17, 16, 'S'], ['bush', 0, 4, 'S'],
];

// Windows in the starting house's outside walls (each on the indoor tile, facing away from its wall)
export const DEFAULT_WINDOWS = [
  ['bigwindow', 4, 14, 'N'], ['window', 10, 14, 'N'], ['window', 15, 14, 'N'], ['window', 17, 14, 'N'],
  ['window', 5, 3, 'S'], ['window', 11, 3, 'S'], ['window', 16, 3, 'S'],
  ['window', 3, 5, 'E'], ['bigwindow', 3, 11, 'E'], ['window', 18, 5, 'W'], ['window', 18, 11, 'W'],
];
export function defaultLayout() {
  return padLayout({
    v: 1, rev: 0,
    tiles: BASE_LAYOUT.tiles.slice(), walls: BASE_LAYOUT.walls,
    items: [...DEFAULT_ITEMS.map(([type, x, z, face], i) => ({ uid: 'd' + i, type, x, z, face })),
      ...DEFAULT_WINDOWS.map(([type, x, z, face], i) => ({ uid: 'win' + i, type, x, z, face }))],
  });
}

// Public trees around every lot (they become yours when you buy that land)
const WILD = [[1, 2, 'tree'], [5, 0, 'tree'], [12, 1, 'bush'], [20, 3, 'tree'], [27, 0, 'tree'], [34, 2, 'tree'], [36, 9, 'bush'],
  [33, 15, 'tree'], [36, 22, 'tree'], [32, 30, 'tree'], [35, 34, 'bush'], [25, 33, 'tree'], [17, 32, 'bush'], [10, 34, 'tree'],
  [3, 31, 'tree'], [0, 24, 'bush'], [2, 17, 'tree'], [5, 10, 'bush'], [29, 5, 'bush'], [14, 4, 'tree']]
  .map(([x, z, t]) => [x + OX - 8, z + OZ - 8, t]).concat([ // (those were placed on the smaller map)
  [2, 3, 'tree'], [9, 6, 'bush'], [17, 2, 'tree'], [26, 5, 'tree'], [38, 1, 'bush'], [47, 4, 'tree'], [56, 2, 'tree'], [60, 9, 'bush'],
  [3, 14, 'tree'], [6, 26, 'bush'], [1, 37, 'tree'], [7, 44, 'tree'], [58, 18, 'tree'], [54, 29, 'bush'], [60, 40, 'tree'], [55, 45, 'bush']]);

/** A starting-lot sized layout (22x20) → the full map, with unowned land around it. */
export function padLayout(l) {
  const tiles = [];
  for (let z = 0; z < H; z++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      const bx = x - OX, bz = z - OZ;
      row += bx >= 0 && bz >= 0 && bx < BASE_W && bz < BASE_H ? l.tiles[bz][bx] : 'o';
    }
    tiles.push(row);
  }
  // Walls (if any) move along with the tiles
  let walls;
  if (l.walls?.h && l.walls?.v) {
    const hs = [], vs = [];
    for (let line = 0; line <= H; line++) {
      let r = '';
      for (let x = 0; x < W; x++) { const bx = x - OX, bl = line - OZ; r += bx >= 0 && bx < BASE_W && bl >= 0 && bl <= BASE_H ? (/[1-9a-z]/.test(String(l.walls.h[bl] || '')[bx]) ? String(l.walls.h[bl])[bx] : '0') : '0'; }
      hs.push(r);
    }
    for (let z = 0; z < H; z++) {
      let r = '';
      for (let line = 0; line <= W; line++) { const bz = z - OZ, bl = line - OX; r += bz >= 0 && bz < BASE_H && bl >= 0 && bl <= BASE_W ? (/[1-9a-z]/.test(String(l.walls.v[bz] || '')[bl]) ? String(l.walls.v[bz])[bl] : '0') : '0'; }
      vs.push(r);
    }
    walls = { h: hs, v: vs };
  }
  const items = l.items.map(it => ({ ...it, x: (it.x | 0) + OX, z: (it.z | 0) + OZ }));
  WILD.forEach(([x, z, type], i) => items.push({ uid: 'w' + i, type, x, z, face: 'S' }));
  return { ...l, tiles, walls, items };
}

/** Half steps: an item can sit half a tile further along x (h bit 1) and/or z (h bit 2). Doors, windows and stairs
 *  stay on whole tiles; things hung on a wall only slide along it. */
export function halfMask(type, face) {
  const def = CATALOG[type];
  if (!def || def.opening || def.stairs) return 0;
  if (def.hung) return face === 'N' || face === 'S' ? 1 : 2;
  return 3;
}
/** The floor an item covers, in half tiles: [x0, z0, x1, z1) (a whole tile is 2 x 2 of them). */
export function halfSpan(x, z, w, d, h = 0) {
  const x0 = x * 2 + (h & 1), z0 = z * 2 + ((h >> 1) & 1);
  return [x0, z0, x0 + w * 2, z0 + d * 2];
}
/** Locks for doors (and garden gates): item.lk is the index. cost = how much of Officer Dunk's patience it eats when he
 *  searches the house (Infinity: he can't get through at all unless your heat is sky-high, see grow.js). */
export const LOCKS = [
  null,
  { name: 'Latch', icon: '🔩', price: 40, cost: 1, color: '#a7a9a6' },
  { name: 'Padlock', icon: '🔒', price: 120, cost: 3, color: '#c9a24a' },
  { name: 'Deadbolt', icon: '🔐', price: 300, cost: 5, color: '#7f817e' },
  { name: 'Steel door with keypad', icon: '🔢', price: 900, cost: Infinity, color: '#5a5a60' },
];
/** Doors you can put a lock on (not an open doorway). */
export const lockable = (def) => !!def && def.opening === 'door' && !def.open;
/** Furniture a master of 🔧 handiness can upgrade to deluxe (gold trim, fills your needs half as fast again, worth more):
 *  anything you use that does you some good, not junk, plants, doors or windows. The item keeps its type (dx: 1), so
 *  everything that looks for a bed or a fridge still finds it. */
export function canDeluxe(def) {
  return !!def && !def.junk && !def.fixTo && !def.grow && !def.opening && !def.left
    && def.actions.some(a => a.gain && Object.values(a.gain).some(v => v > 0));
}
export const DELUXE_GAIN = 1.5;
export function sanitizeItem(p) {
  if (!p || typeof p !== 'object' || !CATALOG[p.type] || !FACE_YAW.hasOwnProperty(p.face)) return null;
  const x = p.x | 0, z = p.z | 0;
  if (x < 0 || z < 0 || x >= W || z >= H) return null;
  const uid = String(p.uid || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  if (!uid) return null;
  const l = Math.min(MAX_LEVELS - 1, Math.max(0, p.l | 0));
  const out = l ? { uid, type: p.type, x, z, face: p.face, l } : { uid, type: p.type, x, z, face: p.face };
  const h = (p.h | 0) & halfMask(p.type, p.face);
  if (h) out.h = h;
  if (typeof p.k === 'string' && paintable(CATALOG[p.type])) { const k = p.k.toLowerCase(); if (k === '' || PAINT_RE.test(k)) out.k = k; } // its colour
  if (CATALOG[p.type].grow && p.g !== undefined) out.g = sanitizePlant(p.g); // what's growing in it (null = nothing)
  if (p.lk !== undefined && lockable(CATALOG[p.type])) out.lk = Math.max(0, Math.min(LOCKS.length - 1, p.lk | 0)); // its lock (0: none)
  const b = CATALOG[p.type].left && sanitizeLeft(p.b); // who left it on the doorstep
  if (b) out.b = b;
  if (p.dx && canDeluxe(CATALOG[p.type])) out.dx = 1; // upgraded (see canDeluxe)
  return out;
}
/** Upper floors from the network / database: up to MAX_LEVELS - 1 of { tiles, walls }. */
function sanitizeFloors(f) {
  if (!Array.isArray(f)) return [];
  const out = [];
  for (const fl of f.slice(0, MAX_LEVELS - 1)) {
    const tiles = Array.isArray(fl?.tiles) ? fl.tiles.map(r => String(r)) : null;
    if (!tiles || tiles.length !== H || tiles.some(r => r.length !== W || [...r].some(c => !UPPER_CHARS.has(c)))) break;
    const walls = wallsFromStrings(fl.walls, W, H) || emptyWalls(W, H);
    out.push({ tiles, walls: wallsToStrings(walls, W, H) });
  }
  return out;
}

/** A map saved before lots could get this big → this size: more public land round the edges, everything moved over. */
function growMap(l) {
  const dx = OX - 8, dz = OZ - 8, pad = (rows, w, h, fill) => Array.from({ length: h }, (_, z) => {
    const r = rows[z - dz]; return r === undefined ? fill.repeat(w) : fill.repeat(dx) + String(r) + fill.repeat(w - dx - String(r).length);
  });
  const walls = (s) => s?.h && s?.v ? { h: pad(s.h, W, H + 1, '0'), v: pad(s.v, W + 1, H, '0') } : s;
  const moved = new Set(l.items.map(p => p?.uid));
  return { ...l, tiles: pad(l.tiles, W, H, 'o'), walls: walls(l.walls),
    floors: Array.isArray(l.floors) ? l.floors.map(f => ({ tiles: pad(f?.tiles || [], W, H, '.'), walls: walls(f?.walls) })) : l.floors,
    items: [...l.items.map(p => p && typeof p === 'object' ? { ...p, x: (p.x | 0) + dx, z: (p.z | 0) + dz } : p),
      ...WILD.map(([x, z, type], i) => ({ uid: 'w' + i, type, x, z, face: 'S' })).filter(p => !moved.has(p.uid) && !(p.x >= dx && p.x < dx + OLD_W && p.z >= dz && p.z < dz + OLD_H))] };
}

/** Validate a layout from the network / database. Returns null if unusable. */
export function sanitizeLayout(l) {
  if (!l || typeof l !== 'object' || !Array.isArray(l.tiles) || !Array.isArray(l.items)) return null;
  // Houses saved before lots could grow are only the starting lot: put them in the middle of the map
  if (l.tiles.length === BASE_H && String(l.tiles[0]).length === BASE_W) l = padLayout({ ...l, items: l.items.slice(0, 400).filter(p => p && typeof p === 'object') });
  else if (l.tiles.length === OLD_H && String(l.tiles[0]).length === OLD_W) l = growMap({ ...l, items: l.items.slice(0, 400) });
  if (l.tiles.length !== H) return null;
  let tiles = l.tiles.map(r => String(r));
  if (tiles.some(r => r.length !== W || [...r].some(c => !TILE_CHARS.has(c) && c !== LEGACY_WALL))) return null;
  let walls = wallsFromStrings(l.walls, W, H) || emptyWalls(W, H);
  if (tiles.some(r => r.includes(LEGACY_WALL))) {
    // A house from before walls moved onto grid lines: convert it (and keep any edge walls it already had)
    const c = convertWallTiles(tiles, W, H);
    tiles = c.tiles;
    for (let i = 0; i < walls.h.length; i++) walls.h[i] |= c.walls.h[i];
    for (let i = 0; i < walls.v.length; i++) walls.v[i] |= c.walls.v[i];
  }
  const items = l.items.slice(0, 400).map(sanitizeItem).filter(Boolean);
  const m = l.meta;
  const meta = m && typeof m === 'object' ? {
    theme: String(m.theme || '').slice(0, 20), seed: String(m.seed || '').slice(0, 40),
    flips: Math.max(0, m.flips | 0), bought: Math.max(0, Math.round(+m.bought || 0)),
    ...(['wreck', 'fixer', 'luxury'].includes(m.tier) ? { tier: m.tier } : {}),
    ...((m.plan | 0) > 0 && (m.plan | 0) < 10 ? { plan: m.plan | 0 } : {}), // (which starter house: see flip.js STARTERS)
    ...(m.dmg ? { dmg: 1 } : {}), // (its damage is things to tap and fix: see flip.js damageItems)
    ...(m.tenant && typeof m.tenant === 'object' ? { tenant: { id: String(m.tenant.id || '').replace(/[^a-z]/g, '').slice(0, 12), rent: Math.max(0, Math.min(500, m.tenant.rent | 0)) } } : {}), // (a lodger: see places.js)
  } : null;
  const floors = sanitizeFloors(l.floors), roof = sanitizeRoof(l.roof);
  return { v: 2, rev: Number(l.rev) || 0, tiles, walls: wallsToStrings(walls, W, H), items: items.filter(it => (it.l || 0) <= floors.length), meta, ...(floors.length ? { floors } : {}), ...(roof ? { roof } : {}) };
}

export const isTileChar = (c) => TILE_CHARS.has(c);

// ---------------------------------------------------------------------------
// Model building helpers
// ---------------------------------------------------------------------------
// Seasons (see weather.js): trees, bushes and grass are drawn in the season's colours.
let SEASON = 'spring';
const LEAVES = { spring: ['#6f8a3c', '#f0b9c8'], summer: ['#6f8a3c', '#7d9644'], autumn: ['#c46f2c', '#e0a040'], winter: ['#8d9c8f', '#eef3f6'] };
const BUSHES = { spring: ['#5a9e45', '#6db552', '#ff7aa2'], summer: ['#4f9640', '#64ad4c', '#ffd24a'], autumn: ['#a8682c', '#c98d3a', '#8a3b2a'], winter: ['#87978a', '#eef3f6', '#eef3f6'] };
// the lot's trees all look the same (the same seed): a tree that changed shape every time the house redrew would be odd
const rngTree = () => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
const GRASS = { spring: '#ffffff', summer: '#fff2c8', autumn: '#f0d9a4', winter: '#f2f6fb' };
// grass tufts on the lawn (see _buildLevel and tufts.js), tinted for the season
const TUFT = GRASS; // (the same as the lawn, so they stay its colour)
/** Change the season the world is drawn in (the caller rebuilds the layout). */
export function setSeasonLook(id) { if (LEAVES[id]) SEASON = id; }
const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, toon({ color, roughness: 0.8, flatShading: true, ...opts }));
  }
  return matCache.get(key);
}
// Slightly rounded edges catch the light and look far less "default cube"
const geoCache = new Map();
/** A box with its edges and corners cut off. Each corner is three points, one per face, so the light rolls over the bevel. */
function bevelBox(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], S = [-1, 1];
  const at = (s, a) => ((s[0] + 1) * 2 + (s[1] + 1) + (s[2] + 1) / 2) * 3 + a; // corner s (-1/1 each way), its point on the face along axis a
  for (const x of S) for (const y of S) for (const z of S) for (let a = 0; a < 3; a++) {
    [x, y, z].forEach((s, i) => { pos.push(s * (half[i] - (i === a ? 0 : r))); nor.push(i === a ? s : 0); });
  }
  const tri = (a, b, c) => { // whichever way round faces outwards
    const [A, B, C] = [a, b, c].map(i => new THREE.Vector3().fromArray(pos, i * 3));
    const out = B.clone().sub(A).cross(C.clone().sub(A)).dot(A.add(B).add(C));
    idx.push(...(out > 0 ? [a, b, c] : [a, c, b]));
  };
  const strip = (a, b, c, e) => { tri(a, b, c); tri(b, e, c); };
  for (let a = 0; a < 3; a++) for (const s of S) {
    const b = (a + 1) % 3, v = (p, q) => { const c = []; c[a] = s; c[b] = p; c[(a + 2) % 3] = q; return c; };
    strip(at(v(-1, -1), a), at(v(1, -1), a), at(v(-1, 1), a), at(v(1, 1), a));                 // the face
    for (const t of S) strip(at(v(t, -1), a), at(v(t, 1), a), at(v(t, -1), b), at(v(t, 1), b)); // its edges with the next face round
  }
  for (const x of S) for (const y of S) for (const z of S) tri(at([x, y, z], 0), at([x, y, z], 1), at([x, y, z], 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
function roundBox(w, h, d) {
  const key = `${w},${h},${d}`;
  if (!geoCache.has(key)) {
    // One flat bevel (44 triangles; a rounded one was 108, a plain box is 12): with flat cel shading it reads the same.
    // Thin parts (frames, slats, shelves) get plain boxes: the rounding on them is too small to see.
    const r = Math.min(0.035, Math.min(w, h, d) * 0.3);
    geoCache.set(key, r < 0.02 ? new THREE.BoxGeometry(w, h, d) : bevelBox(w, h, d, r));
  }
  return geoCache.get(key);
}
const sharpGeo = new Map();
function box(g, w, h, d, color, x, y, z, opts) {
  // sharp: square edges (pieces that butt up against each other, like a window frame: rounded ends left notches)
  let geo;
  if (opts?.sharp) { const k = `${w},${h},${d}`; if (!sharpGeo.has(k)) sharpGeo.set(k, new THREE.BoxGeometry(w, h, d)); geo = sharpGeo.get(k); opts = opts.rest; }
  else geo = roundBox(w, h, d);
  const m = new THREE.Mesh(geo, opts?.unique ? toon({ color, roughness: 0.6, ...opts.mat }) : mat(color, opts));
  if (opts?.unique) m.userData.unique = true; // (its own material, maybe changed later: never merged)
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  g.add(m); return m;
}
function cyl(g, rt, rb, h, color, x, y, z, seg = 18) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  g.add(m); return m;
}
function blob(g, r, color, x, y, z, detail = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  g.add(m); return m;
}

const WOOD = '#a8774f', DARKWOOD = '#7a5236', WHITE = '#f3f4f2';

function counterBase(g, top = '#e9e4da') {
  box(g, 0.98, 0.82, 0.75, '#c99566', 0, 0.41, -0.1);
  box(g, 1.0, 0.06, 0.8, top, 0, 0.85, -0.1);
  box(g, 0.3, 0.03, 0.02, DARKWOOD, 0, 0.66, 0.28);
}

// Each builder makes a model whose front faces +z, centred on its footprint.
const BUILDERS = {
  fridge(g) {
    box(g, 0.82, 1.6, 0.72, WHITE, 0, 0.8, -0.08);
    box(g, 0.84, 0.02, 0.02, '#c9ced3', 0, 1.05, 0.29);
    box(g, 0.04, 0.3, 0.04, '#9aa3ab', 0.32, 1.3, 0.3);
    box(g, 0.04, 0.3, 0.04, '#9aa3ab', 0.32, 0.75, 0.3);
    box(g, 0.1, 0.1, 0.01, '#e4572e', -0.15, 1.35, 0.285);
    box(g, 0.08, 0.12, 0.01, '#2e86ab', 0.0, 1.25, 0.285);
  },
  counter(g) { counterBase(g); },
  coffeemaker(g) {
    counterBase(g);
    box(g, 0.3, 0.36, 0.28, '#2f2f33', 0.05, 1.06, -0.2);
    box(g, 0.3, 0.06, 0.12, '#2f2f33', 0.05, 1.2, -0.02);
    cyl(g, 0.07, 0.06, 0.12, '#cfe3ea', 0.05, 0.95, -0.04, 12);
    cyl(g, 0.04, 0.035, 0.08, '#f1ebe0', -0.25, 0.92, 0.05, 10);
  },
  stove(g) {
    box(g, 0.98, 0.82, 0.75, '#e3e6e8', 0, 0.41, -0.1);
    box(g, 1.0, 0.06, 0.8, '#2b2b2b', 0, 0.85, -0.1);
    for (const [x, z] of [[-0.22, -0.28], [0.22, -0.28], [-0.22, 0.08], [0.22, 0.08]]) cyl(g, 0.11, 0.11, 0.02, '#555', x, 0.89, z, 12);
    box(g, 0.62, 0.32, 0.02, '#333', 0, 0.45, 0.28);
    box(g, 0.5, 0.03, 0.04, '#aaa', 0, 0.68, 0.29);
  },
  ksink(g) {
    counterBase(g);
    box(g, 0.55, 0.02, 0.42, '#9fb3c2', 0, 0.885, -0.08);
    cyl(g, 0.025, 0.025, 0.3, '#b8c0c8', 0, 1.02, -0.38, 8);
    box(g, 0.04, 0.04, 0.18, '#b8c0c8', 0, 1.16, -0.3);
  },
  table(g) {
    box(g, 1.8, 0.07, 0.9, '#b5835a', 0, 0.74, 0);
    for (const [x, z] of [[-0.82, -0.36], [0.82, -0.36], [-0.82, 0.36], [0.82, 0.36]]) box(g, 0.07, 0.72, 0.07, DARKWOOD, x, 0.36, z);
    cyl(g, 0.16, 0.1, 0.08, '#f0e6d2', 0, 0.82, 0, 12);
    blob(g, 0.06, '#e4572e', -0.04, 0.88, 0.02); blob(g, 0.06, '#f3a712', 0.05, 0.88, -0.03); blob(g, 0.06, '#29bf12', 0.0, 0.9, 0.06);
  },
  chair(g) {
    box(g, 0.45, 0.06, 0.45, '#8b5e3c', 0, 0.45, 0);
    for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box(g, 0.05, 0.45, 0.05, DARKWOOD, x, 0.22, z);
    box(g, 0.45, 0.45, 0.06, '#8b5e3c', 0, 0.72, -0.2);
  },
  shower(g) {
    box(g, 0.94, 0.08, 0.94, '#dfe8ee', 0, 0.04, 0);
    box(g, 0.94, 1.9, 0.05, '#bfe0ea', 0, 0.95, -0.45);
    box(g, 0.04, 1.8, 0.92, '#bfe9ff', 0.45, 0.94, 0, { transparent: true, opacity: 0.3 });
    cyl(g, 0.02, 0.02, 0.4, '#b8c0c8', 0, 1.85, -0.35, 6).rotation.x = Math.PI / 2;
    cyl(g, 0.09, 0.06, 0.05, '#b8c0c8', 0, 1.82, -0.15, 10);
  },
  toilet(g) {
    cyl(g, 0.15, 0.13, 0.36, WHITE, 0, 0.18, 0.02, 12);
    cyl(g, 0.22, 0.18, 0.08, WHITE, 0, 0.4, 0.05, 12);
    box(g, 0.44, 0.48, 0.18, WHITE, 0, 0.62, -0.3);
    box(g, 0.1, 0.03, 0.03, '#b8c0c8', 0.12, 0.8, -0.2);
  },
  bsink(g) {
    cyl(g, 0.07, 0.1, 0.75, WHITE, 0, 0.375, -0.2, 10);
    box(g, 0.56, 0.14, 0.42, WHITE, 0, 0.82, -0.15);
    box(g, 0.4, 0.02, 0.26, '#9fb3c2', 0, 0.895, -0.12);
    cyl(g, 0.02, 0.02, 0.18, '#b8c0c8', 0, 0.98, -0.32, 8);
    box(g, 0.56, 0.66, 0.04, '#e8d9b0', 0, 1.5, -0.46);
    box(g, 0.48, 0.58, 0.02, '#cfe8f5', 0, 1.5, -0.43);
  },
  tv(g) {
    box(g, 0.95, 0.42, 0.42, '#5b4636', 0, 0.21, -0.2);
    box(g, 0.98, 0.6, 0.06, '#1d1d1f', 0, 0.8, -0.28);
    const screen = box(g, 0.88, 0.5, 0.01, '#0d1117', 0, 0.8, -0.245, { unique: true, mat: { emissive: '#000000' } });
    g.userData.screen = screen.material;
  },
  sofa(g) {
    const c1 = '#3f8f8a', c2 = '#357a76', c3 = '#4aa39d';
    // (the arms stand a little proud of the base and the back: faces in the same plane flicker)
    // (and it stops short of the walls at either end: it's often in a corner)
    box(g, 2.68, 0.36, 0.8, c1, 0, 0.18, 0);
    box(g, 2.68, 0.55, 0.22, c2, 0, 0.6, -0.29);
    box(g, 0.22, 0.55, 0.84, c2, 1.26, 0.28, 0); box(g, 0.22, 0.55, 0.84, c2, -1.26, 0.28, 0);
    box(g, 1.14, 0.1, 0.6, c3, -0.58, 0.41, 0.06); box(g, 1.14, 0.1, 0.6, c3, 0.58, 0.41, 0.06);
    box(g, 0.35, 0.3, 0.12, '#f3a712', -0.95, 0.6, -0.15).rotation.z = 0.2;
  },
  coffeetable(g) {
    box(g, 0.8, 0.06, 0.6, '#a07850', 0, 0.38, 0);
    for (const [x, z] of [[-0.34, -0.24], [0.34, -0.24], [-0.34, 0.24], [0.34, 0.24]]) box(g, 0.05, 0.36, 0.05, DARKWOOD, x, 0.18, z);
    cyl(g, 0.05, 0.04, 0.1, '#e4572e', 0.15, 0.46, 0.05, 8);
    box(g, 0.22, 0.03, 0.16, '#2e86ab', -0.15, 0.425, -0.05);
  },
  bookshelf(g) {
    box(g, 0.92, 1.75, 0.36, DARKWOOD, 0, 0.875, -0.3);
    const cols = ['#e4572e', '#f3a712', '#2e86ab', '#7d5ba6', '#29bf12', '#f6f7f8', '#ff7aa2'];
    let k = 0;
    for (const y of [0.35, 0.8, 1.25]) {
      let x = -0.38;
      while (x < 0.36) {
        const w = 0.06 + ((k * 7) % 5) * 0.012, h = 0.26 + ((k * 3) % 4) * 0.03;
        box(g, w, h, 0.06, cols[k % cols.length], x + w / 2, y + h / 2, -0.1);
        x += w + 0.015; k++;
      }
    }
  },
  stereo(g) {
    box(g, 0.42, 0.5, 0.36, '#2b2b2b', 0, 0.25, -0.1);
    box(g, 0.3, 0.04, 0.01, '#29bf12', 0, 0.38, 0.085, { unique: true, mat: { emissive: '#29bf12', emissiveIntensity: 0.8 } });
    for (const x of [-0.37, 0.37]) {
      box(g, 0.24, 0.72, 0.26, '#1d1d1f', x, 0.36, -0.12);
      const c = cyl(g, 0.08, 0.08, 0.02, '#555', x, 0.48, 0.015, 12); c.rotation.x = Math.PI / 2;
      const c2 = cyl(g, 0.05, 0.05, 0.02, '#555', x, 0.22, 0.015, 12); c2.rotation.x = Math.PI / 2;
    }
  },
  bed(g) {
    box(g, 1.55, 0.3, 1.95, WOOD, 0, 0.15, 0);
    box(g, 1.45, 0.22, 1.85, '#f5f1e8', 0, 0.4, 0);
    box(g, 0.95, 0.12, 0.35, '#ffffff', 0, 0.56, -0.68);
    box(g, 1.5, 0.07, 1.2, '#e07a5f', 0, 0.52, 0.32);
    box(g, 1.6, 0.95, 0.1, DARKWOOD, 0, 0.47, -0.98);
  },
  nightstand(g) {
    box(g, 0.5, 0.5, 0.45, WOOD, 0, 0.25, -0.1);
    cyl(g, 0.06, 0.08, 0.25, '#e9e4da', 0, 0.62, -0.1, 8);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.18, 10, 1, true),
      toon({ color: '#fff3cf', emissive: '#ffcf70', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    shade.position.set(0, 0.82, -0.1); g.add(shade);
  },
  ceilinglight(g) {
    cyl(g, 0.012, 0.012, 0.3, '#333', 0, 2.15, 0, 6); // the flex
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.16, 12, 1, true),
      toon({ color: '#fff3cf', emissive: '#ffcf70', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    shade.position.set(0, 1.95, 0); g.add(shade);
    blob(g, 0.06, '#fff6d8', 0, 1.88, 0, 1);
    cyl(g, 0.3, 0.3, 0.02, '#ffcf70', 0, 0.02, 0, 16); // a ring on the floor, so you can see where it is from above
  },
  floorlamp(g) {
    cyl(g, 0.14, 0.16, 0.04, '#333', 0, 0.02, 0, 10);
    cyl(g, 0.02, 0.02, 1.4, '#333', 0, 0.72, 0, 6);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.25, 10, 1, true),
      toon({ color: '#fff3cf', emissive: '#ffcf70', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    shade.position.set(0, 1.45, 0); g.add(shade);
  },
  desk(g) {
    box(g, 0.95, 0.05, 0.62, '#d9c7a7', 0, 0.74, -0.1);
    for (const [x, z] of [[-0.42, -0.36], [0.42, -0.36], [-0.42, 0.16], [0.42, 0.16]]) box(g, 0.05, 0.72, 0.05, '#555', x, 0.36, z);
    box(g, 0.08, 0.16, 0.06, '#333', 0, 0.85, -0.28);
    box(g, 0.56, 0.34, 0.04, '#1d1d1f', 0, 1.08, -0.28);
    box(g, 0.5, 0.28, 0.01, '#3aa0ff', 0, 1.08, -0.255, { unique: true, mat: { emissive: '#1d6fd6', emissiveIntensity: 0.7 } });
    box(g, 0.42, 0.02, 0.13, '#ddd', 0, 0.775, 0.05);
    // desk chair sits on the (walkable) tile in front
    const chair = new THREE.Group(); chair.position.z = 0.95; chair.rotation.y = Math.PI;
    BUILDERS.chair(chair); g.add(chair);
  },
  wardrobe(g) {
    box(g, 0.96, 1.85, 0.56, '#9b6b43', 0, 0.925, -0.2);
    box(g, 0.01, 1.7, 0.01, DARKWOOD, 0, 0.95, 0.085);
    box(g, 0.03, 0.12, 0.03, '#e0c070', -0.06, 1.0, 0.09);
    box(g, 0.03, 0.12, 0.03, '#e0c070', 0.06, 1.0, 0.09);
  },
  rug(g, def) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(def.w * 0.92, 0.015, def.d * 0.92), mat(def.color || '#d98c5f'));
    m.position.y = 0.008; m.receiveShadow = true; g.add(m);
  },
  plant(g) {
    cyl(g, 0.18, 0.13, 0.32, '#c4683f', 0, 0.16, 0, 10);
    blob(g, 0.3, '#4f9d4a', 0, 0.58, 0);
    blob(g, 0.2, '#5fb35a', 0.1, 0.8, 0.05);
  },
  pot(g) {
    cyl(g, 0.3, 0.22, 0.32, '#3a3b3d', 0, 0.16, 0, 14);
    cyl(g, 0.27, 0.27, 0.02, '#4a3325', 0, 0.31, 0, 14);
  },
  patch(g) {
    box(g, 0.94, 0.12, 0.94, '#8a5a3a', 0, 0.06, 0);
    box(g, 0.82, 0.04, 0.82, '#4a3325', 0, 0.12, 0);
    for (const x of [-0.25, 0, 0.25]) box(g, 0.1, 0.03, 0.74, '#5a4030', x, 0.145, 0);
  },
  ceilgrow(g) { // a panel of purple LEDs on two chains
    for (const x of [-0.3, 0.3]) cyl(g, 0.01, 0.01, 0.3, '#333', x, 2.2, 0, 6);
    box(g, 0.84, 0.06, 0.42, '#2c2c30', 0, 2.03, 0);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.015, 0.36), toon({ color: '#d9a8ff', emissive: '#c77dff', emissiveIntensity: 0.9 }));
    led.position.set(0, 1.995, 0); g.add(led);
    cyl(g, 0.32, 0.32, 0.02, '#c77dff', 0, 0.02, 0, 16); // (a ring on the floor, so you can see where it is from above)
  },
  dripline(g) { // a black hose along the ceiling with drippers hanging off it
    cyl(g, 0.025, 0.025, 0.96, '#222', 0, 2.25, 0, 8).rotation.z = Math.PI / 2;
    for (const x of [-0.36, -0.12, 0.12, 0.36]) { cyl(g, 0.006, 0.006, 0.3, '#222', x, 2.1, 0, 4); blob(g, 0.025, '#5b93b8', x, 1.94, 0, 1); }
    cyl(g, 0.32, 0.32, 0.02, '#5b93b8', 0, 0.02, 0, 16);
  },
  extractor(g) { // a round fan in a grey housing, with a fat duct up through the ceiling
    cyl(g, 0.16, 0.16, 0.25, '#9aa0a6', 0, 2.27, 0, 14);
    cyl(g, 0.26, 0.26, 0.12, '#7f817e', 0, 2.08, 0, 18);
    cyl(g, 0.22, 0.22, 0.02, '#2c2c30', 0, 2.015, 0, 18);
    for (let i = 0; i < 3; i++) box(g, 0.36, 0.015, 0.07, '#cfc6b2', 0, 2.0, 0).rotation.y = i * Math.PI / 3;
    cyl(g, 0.32, 0.32, 0.02, '#a7a9a6', 0, 0.02, 0, 16);
  },
  growlamp(g) {
    cyl(g, 0.14, 0.16, 0.04, '#333', 0, 0.02, 0, 14);
    cyl(g, 0.02, 0.02, 1.5, '#444', 0, 0.77, 0, 8);
    box(g, 0.6, 0.08, 0.24, '#2c2c30', 0, 1.52, 0.12);
    box(g, 0.54, 0.02, 0.18, '#c77dff', 0, 1.475, 0.12);
  },
  sprinkler(g) {
    cyl(g, 0.16, 0.2, 0.05, '#3b7a57', 0, 0.025, 0, 14);
    cyl(g, 0.025, 0.025, 0.4, '#9aa0a6', 0, 0.22, 0, 8);
    box(g, 0.34, 0.04, 0.05, '#d8b24a', 0, 0.43, 0); for (const x of [-0.16, 0.16]) cyl(g, 0.02, 0.03, 0.08, '#d8b24a', x, 0.47, 0, 8);
  },
  mixtable(g) {
    box(g, 0.92, 0.06, 0.6, '#9aa0a6', 0, 0.78, 0);
    for (const x of [-0.4, 0.4]) for (const z of [-0.24, 0.24]) box(g, 0.05, 0.76, 0.05, '#6b7075', x, 0.38, z);
    cyl(g, 0.04, 0.12, 0.2, '#7fd6a0', -0.25, 0.91, 0.02, 12); cyl(g, 0.035, 0.035, 0.1, '#cfe8dc', -0.25, 1.05, 0.02, 10);
    cyl(g, 0.07, 0.07, 0.16, '#c77dff', 0, 0.89, -0.08, 12);
    cyl(g, 0.13, 0.1, 0.1, '#e8e2d6', 0.26, 0.86, 0.04, 14); box(g, 0.02, 0.2, 0.02, '#b07a4a', 0.3, 0.95, 0.04).rotation.z = -0.5;
  },
  bigmixer(g) { // a steel frame with a yellow drum on its side, a hopper on top, a chute out the front and a control box
    const steel = '#8d949a', dark = '#4a5056', yellow = '#e2b23a', red = '#c8402f';
    for (const x of [-0.38, 0.38]) for (const z of [-0.3, 0.3]) box(g, 0.06, 0.62, 0.06, dark, x, 0.31, z);
    for (const z of [-0.3, 0.3]) box(g, 0.82, 0.06, 0.06, dark, 0, 0.6, z);
    for (const x of [-0.38, 0.38]) box(g, 0.06, 0.06, 0.66, dark, x, 0.12, 0);
    const drum = cyl(g, 0.32, 0.32, 0.7, yellow, 0, 0.92, 0, 20); drum.rotation.z = Math.PI / 2;
    for (const x of [-0.36, 0.36]) { const r = cyl(g, 0.34, 0.34, 0.04, steel, x, 0.92, 0, 20); r.rotation.z = Math.PI / 2; }
    for (const x of [-0.12, 0.12]) { const b = cyl(g, 0.325, 0.325, 0.025, '#c79a2c', x, 0.92, 0, 20); b.rotation.z = Math.PI / 2; }
    const hop = cyl(g, 0.24, 0.1, 0.24, steel, 0, 1.36, 0, 4); hop.rotation.y = Math.PI / 4;
    box(g, 0.1, 0.08, 0.1, steel, 0, 1.22, 0);
    const chute = box(g, 0.18, 0.05, 0.3, steel, -0.1, 0.62, 0.3); chute.rotation.x = 0.45;
    box(g, 0.22, 0.24, 0.08, '#d9dcd8', 0.3, 0.42, 0.36);
    cyl(g, 0.04, 0.04, 0.04, red, 0.3, 0.47, 0.41, 12).rotation.x = Math.PI / 2;
    cyl(g, 0.022, 0.022, 0.03, '#3fae5a', 0.25, 0.37, 0.41, 10).rotation.x = Math.PI / 2;
    cyl(g, 0.022, 0.022, 0.03, '#f0d040', 0.35, 0.37, 0.41, 10).rotation.x = Math.PI / 2;
  },
  mashtub(g) { // a wooden tub with hoops and a lid, a paddle leaning in it
    const oak = '#9c6b43', edge = '#74502f', iron = '#34383a', mash = '#c9b99a';
    cyl(g, 0.36, 0.32, 0.52, oak, 0, 0.27, 0, 14);
    // Narrow stave gaps follow the taper, so they read as planks from above.
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI * 2 / 14;
      const stave = box(g, 0.008, 0.46, 0.009, edge, Math.sin(a) * 0.342, 0.28, Math.cos(a) * 0.342);
      stave.rotation.y = a;
    }
    for (const y of [0.13, 0.43]) cyl(g, 0.365, 0.365, 0.035, iron, 0, y, 0, 14);
    cyl(g, 0.365, 0.365, 0.035, edge, 0, 0.54, 0, 14);
    cyl(g, 0.325, 0.325, 0.012, mash, 0, 0.555, 0, 14);
    for (const [x, z, r] of [[-0.18, 0.12, 0.06], [0.03, 0.18, 0.045], [0.15, -0.1, 0.055]]) {
      const foam = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 5), mat(mash));
      foam.scale.y = 0.35; foam.position.set(x, 0.565, z); g.add(foam);
    }
    // A loose lid covers the back half; the handle makes its offset obvious.
    const lid = cyl(g, 0.28, 0.28, 0.035, oak, -0.16, 0.6, -0.2, 14);
    lid.rotation.z = -0.1;
    box(g, 0.13, 0.035, 0.035, edge, -0.16, 0.64, -0.2);
    const paddle = box(g, 0.045, 0.45, 0.04, oak, 0.2, 0.57, 0.12);
    paddle.rotation.z = -0.3;
    box(g, 0.11, 0.17, 0.035, oak, 0.13, 0.4, 0.12).rotation.z = -0.3;
    for (const [x, z] of [[-0.11, 0.17], [0.09, 0.23]]) cyl(g, 0.008, 0.008, 0.012, iron, x, 0.585, z, 6);
  },
  still(g) { // a copper pot on a brick hearth, a domed head, the swan neck over to the coil in its tub, and a jug under the tap
    const copper = '#ba7545', dark = '#80543c', coal = '#302a27', glow = '#d97938', wood = '#80633f', jug = '#c9b99a';
    box(g, 0.55, 0.23, 0.49, dark, -0.18, 0.115, -0.02);
    for (const x of [-0.38, -0.13, 0.07]) box(g, 0.015, 0.09, 0.012, coal, x, 0.18, 0.231);
    box(g, 0.27, 0.115, 0.012, coal, -0.18, 0.11, 0.233);
    box(g, 0.2, 0.055, 0.014, glow, -0.18, 0.09, 0.241);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 10), mat(copper));
    pot.scale.y = 0.78; pot.position.set(-0.18, 0.47, -0.02); pot.castShadow = true; g.add(pot);
    cyl(g, 0.274, 0.274, 0.028, dark, -0.18, 0.47, -0.02, 16);
    for (const a of [-0.8, -0.25, 0.3, 0.85]) {
      const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), mat(coal));
      rivet.position.set(-0.18 + Math.sin(a) * 0.276, 0.485, -0.02 + Math.cos(a) * 0.276); g.add(rivet);
    }
    cyl(g, 0.205, 0.25, 0.09, copper, -0.18, 0.72, -0.02, 16);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8), mat(copper));
    dome.scale.y = 0.55; dome.position.set(-0.18, 0.79, -0.02); dome.castShadow = true; g.add(dome);
    cyl(g, 0.045, 0.055, 0.12, copper, -0.18, 0.91, -0.02, 8);
    const pipe = (a, b, r = 0.027) => {
      const v = new THREE.Vector3(...a), w = new THREE.Vector3(...b), d = w.clone().sub(v);
      const m = cyl(g, r, r, d.length(), copper, (v.x + w.x) / 2, (v.y + w.y) / 2, (v.z + w.z) / 2, 8);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };
    pipe([-0.18, 0.96, -0.02], [-0.08, 1.035, -0.02]);
    pipe([-0.08, 1.035, -0.02], [0.1, 1.01, -0.02]);
    pipe([0.1, 1.01, -0.02], [0.31, 0.81, -0.02]);
    pipe([0.31, 0.81, -0.02], [0.31, 0.5, -0.02]);
    cyl(g, 0.145, 0.155, 0.39, wood, 0.31, 0.245, -0.02, 12);
    for (const y of [0.12, 0.39]) cyl(g, 0.158, 0.158, 0.025, coal, 0.31, y, -0.02, 12);
    cyl(g, 0.132, 0.132, 0.012, coal, 0.31, 0.445, -0.02, 12);
    for (let i = 0; i < 2; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.07 + i * 0.025, 0.012, 5, 12), mat(copper));
      coil.rotation.x = Math.PI / 2; coil.position.set(0.31, 0.457 + i * 0.018, -0.02); g.add(coil);
    }
    cyl(g, 0.016, 0.016, 0.13, copper, 0.31, 0.17, 0.17, 6).rotation.x = Math.PI / 2;
    box(g, 0.08, 0.018, 0.02, copper, 0.31, 0.19, 0.23);
    cyl(g, 0.055, 0.065, 0.12, jug, 0.31, 0.06, 0.31, 10);
    cyl(g, 0.045, 0.045, 0.01, coal, 0.31, 0.122, 0.31, 10);
  },
  cask(g) { // an oak barrel on its side on a cradle, with a tap
    const oak = '#9c6b43', end = '#74502f', iron = '#34383a', brass = '#c79b4d', chalk = '#c9b99a';
    for (const x of [-0.25, 0.25]) box(g, 0.11, 0.1, 0.72, end, x, 0.05, 0);
    for (const z of [-0.29, 0.29]) box(g, 0.62, 0.07, 0.075, oak, 0, 0.115, z);
    // Three tapered sections make the barrel swell in the middle.
    const back = cyl(g, 0.315, 0.265, 0.3, oak, 0, 0.4, -0.2, 16); back.rotation.x = Math.PI / 2;
    const belly = cyl(g, 0.315, 0.315, 0.18, oak, 0, 0.4, 0, 16); belly.rotation.x = Math.PI / 2;
    const front = cyl(g, 0.265, 0.315, 0.3, oak, 0, 0.4, 0.2, 16); front.rotation.x = Math.PI / 2;
    for (const z of [-0.29, 0.29]) {
      const hoop = cyl(g, 0.28, 0.28, 0.035, iron, 0, 0.4, z, 16);
      hoop.rotation.x = Math.PI / 2;
    }
    const face = cyl(g, 0.24, 0.24, 0.015, end, 0, 0.4, 0.357, 16); face.rotation.x = Math.PI / 2;
    for (const y of [0.3, 0.5]) box(g, 0.43, 0.008, 0.008, oak, 0, y, 0.369);
    // Chalk inventory scrawl, brass spigot and the stain below it.
    box(g, 0.09, 0.013, 0.009, chalk, -0.1, 0.54, 0.372).rotation.z = -0.13;
    box(g, 0.055, 0.013, 0.009, chalk, -0.11, 0.515, 0.372).rotation.z = 0.15;
    const tap = cyl(g, 0.025, 0.025, 0.105, brass, 0, 0.37, 0.414, 8); tap.rotation.x = Math.PI / 2;
    box(g, 0.09, 0.018, 0.025, brass, 0, 0.4, 0.456);
    cyl(g, 0.013, 0.013, 0.04, brass, 0, 0.337, 0.456, 6);
    box(g, 0.055, 0.008, 0.09, end, 0, 0.012, 0.43);
  },
  tree(g) { // like the first concept (trees.js), a bit smaller than the ones around the neighbourhood
    const [a, b] = LEAVES[SEASON], R = rngTree();
    for (const [geo, c] of treeGeometry(R, { colors: [a, b, a, b, a], clumps: 5 }).pieces) {
      const m = new THREE.Mesh(geo.deleteAttribute('color'), mat(c)); m.scale.setScalar(0.72); m.castShadow = m.receiveShadow = true; g.add(m);
    }
  },
  bush(g) { // a mound of lumpy leaf clumps (see trees.js)
    let a = 11; const R = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
    for (const [geo, c] of bushGeometry(R, BUSHES[SEASON]).pieces) {
      const m = new THREE.Mesh(geo.deleteAttribute('color'), mat(c)); m.scale.setScalar(0.85); m.castShadow = m.receiveShadow = true; g.add(m);
    }
  },
  bar(g) {
    box(g, 1.0, 0.94, 0.5, '#6b4226', 0, 0.47, 0); box(g, 1.02, 0.07, 0.72, '#8f5a34', 0, 0.98, 0.04);
    for (const x of [-0.25, 0.25]) box(g, 0.4, 0.6, 0.02, '#7d4e2d', x, 0.5, 0.26);
    cyl(g, 0.02, 0.02, 1.0, '#d8b24a', 0, 0.16, 0.36, 8).rotation.z = Math.PI / 2;
  },
  bartaps(g) {
    BUILDERS.bar(g);
    box(g, 0.7, 0.07, 0.1, '#d8b24a', 0, 1.3, -0.1); for (const x of [-0.24, 0.24]) cyl(g, 0.03, 0.04, 0.28, '#d8b24a', x, 1.14, -0.1, 10);
    for (const [x, c] of [[-0.24, '#b5302a'], [0, '#2f6b45'], [0.24, '#2b3f73']]) { cyl(g, 0.035, 0.025, 0.2, c, x, 1.44, -0.08, 10); cyl(g, 0.012, 0.012, 0.09, '#cfd3d6', x, 1.25, -0.02, 6); }
    cyl(g, 0.05, 0.04, 0.13, '#e0a030', 0.1, 1.08, 0.18, 10); cyl(g, 0.052, 0.05, 0.03, '#fff6e0', 0.1, 1.15, 0.18, 10);
  },
  barshelf(g) {
    box(g, 1.0, 1.75, 0.08, '#5a3820', 0, 0.88, -0.42); box(g, 1.0, 0.8, 0.34, '#6b4226', 0, 0.4, -0.28);
    const C = ['#2f6b45', '#b5302a', '#d8b24a', '#7a4a9c', '#2b6f86', '#c9742e'];
    [0.82, 1.2, 1.56].forEach((y, r) => {
      if (r) box(g, 1.0, 0.04, 0.24, '#8f5a34', 0, y, -0.28);
      for (let i = 0; i < 5; i++) { const x = -0.38 + i * 0.19, c = C[(i * 2 + r * 3) % 6]; cyl(g, 0.05, 0.05, 0.18, c, x, y + 0.11, -0.28, 8); cyl(g, 0.018, 0.03, 0.08, c, x, y + 0.24, -0.28, 6); }
    });
  },
  gnome(g) { // facing away from whoever's at the door, naturally
    cyl(g, 0.2, 0.22, 0.04, '#6b7075', 0, 0.02, 0, 12);
    for (const x of [-0.07, 0.07]) { cyl(g, 0.05, 0.06, 0.14, '#3d5a98', x, 0.1, 0, 8); blob(g, 0.095, '#f0b48c', x, 0.23, 0.07, 2); }
    cyl(g, 0.11, 0.15, 0.2, '#4f9d4a', 0, 0.38, -0.01, 12);
    blob(g, 0.1, '#f0b48c', 0, 0.54, 0, 1); blob(g, 0.1, '#f4f4f0', 0, 0.48, -0.06, 1);
    cyl(g, 0, 0.12, 0.28, '#d8392f', 0, 0.74, 0, 12);
  },
  parcel(g) {
    box(g, 0.42, 0.3, 0.36, '#d8392f', 0, 0.15, 0);
    box(g, 0.08, 0.31, 0.37, '#f7d774', 0, 0.155, 0); box(g, 0.43, 0.31, 0.08, '#f7d774', 0, 0.155, 0);
    for (const s of [-1, 1]) { const b = blob(g, 0.08, '#f7d774', s * 0.08, 0.35, 0, 1); b.scale.set(1.2, 0.7, 0.6); }
  },
  doornote(g) {
    cyl(g, 0.02, 0.02, 0.5, '#7a5236', 0, 0.25, 0, 6);
    box(g, 0.34, 0.26, 0.02, '#fff6d8', 0, 0.5, 0.02).rotation.z = 0.08;
    for (const y of [0.56, 0.5, 0.44]) box(g, 0.22, 0.015, 0.01, '#5a5a66', 0, y, 0.035).rotation.z = 0.08;
  },
  firebag(g) {
    box(g, 0.26, 0.26, 0.18, '#b98a56', 0, 0.13, 0);
    for (const [x, h, c, z] of [[0, 0.36, '#ff7a1a', 0], [-0.08, 0.24, '#ffb52e', 0.04], [0.08, 0.26, '#ffb52e', 0.03], [0, 0.18, '#fff0a0', 0.07]]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.075, h, 7), toon({ color: c, emissive: c, emissiveIntensity: 0.7 }));
      f.position.set(x, 0.24 + h / 2, z); f.userData.unique = true; g.add(f);
    }
  },
  bogroll(g) {
    const r = cyl(g, 0.1, 0.1, 0.16, '#fbfbf7', -0.22, 0.1, 0, 14); r.rotation.z = Math.PI / 2;
    const c = cyl(g, 0.035, 0.035, 0.165, '#b98a56', -0.22, 0.1, 0, 8); c.rotation.z = Math.PI / 2;
    for (let i = 0; i < 4; i++) box(g, 0.15, 0.012, 0.2, '#fbfbf7', -0.22 + i * 0.1, 0.012 + (i % 2) * 0.012, 0.15 + i * 0.13).rotation.y = i * 0.35;
  },
  barstool(g) {
    cyl(g, 0.21, 0.19, 0.08, '#8e2f2a', 0, 0.68, 0, 14); cyl(g, 0.035, 0.035, 0.62, '#9aa0a6', 0, 0.34, 0, 8); cyl(g, 0.2, 0.22, 0.04, '#6b7075', 0, 0.02, 0, 14);
  },
  fruit(g) {
    box(g, 0.78, 1.5, 0.6, '#8e2f2a', 0, 0.75, -0.12); box(g, 0.82, 0.24, 0.64, '#f1c232', 0, 1.6, -0.12);
    box(g, 0.64, 0.34, 0.04, '#fff6e0', 0, 1.18, 0.18); for (const [x, c] of [[-0.2, '#d8392f'], [0, '#5a5a66'], [0.2, '#f1c232']]) blob(g, 0.075, c, x, 1.18, 0.2);
    box(g, 0.66, 0.08, 0.2, '#f1c232', 0, 0.88, 0.22); for (const x of [-0.2, 0, 0.2]) cyl(g, 0.045, 0.045, 0.04, '#4cd964', x, 0.93, 0.24, 10);
    cyl(g, 0.02, 0.02, 0.36, '#cfd3d6', 0.44, 1.2, 0, 8); blob(g, 0.065, '#d8392f', 0.44, 1.4, 0);
  },
  workbench(g) {
    box(g, 1.9, 0.08, 0.62, '#b88a5a', 0, 0.88, -0.15);
    for (const x of [-0.88, 0.88]) for (const z of [-0.42, 0.12]) box(g, 0.07, 0.84, 0.07, DARKWOOD, x, 0.42, z);
    box(g, 1.8, 0.04, 0.5, WOOD, 0, 0.25, -0.15); // shelf underneath
    box(g, 0.4, 0.22, 0.3, '#3d6b8a', -0.5, 0.38, -0.2); box(g, 0.3, 0.16, 0.25, '#c9a24a', 0.4, 0.35, -0.15); // boxes on it
    // the vice
    box(g, 0.18, 0.12, 0.2, '#2f5e7a', 0.72, 0.98, 0.05); box(g, 0.04, 0.04, 0.28, '#9aa0a6', 0.72, 0.98, 0.2);
    // pegboard and tools
    box(g, 1.8, 0.9, 0.03, '#c9a074', 0, 1.5, -0.47);
    for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) box(g, 0.02, 0.02, 0.01, '#8a6a48', -0.75 + i * 0.25, 1.17 + j * 0.22, -0.45);
    box(g, 0.05, 0.32, 0.03, '#7a4f2e', -0.6, 1.5, -0.43); box(g, 0.16, 0.06, 0.04, '#55595e', -0.6, 1.66, -0.43); // hammer
    box(g, 0.04, 0.3, 0.02, '#9aa0a6', -0.3, 1.52, -0.43); box(g, 0.04, 0.26, 0.02, '#9aa0a6', -0.2, 1.5, -0.43); // spanners
    box(g, 0.44, 0.16, 0.02, '#b8bcc0', 0.2, 1.6, -0.43); box(g, 0.14, 0.12, 0.03, '#c0392b', 0.45, 1.6, -0.43); // saw
    box(g, 0.04, 0.22, 0.03, '#e0b040', 0.65, 1.45, -0.43); box(g, 0.04, 0.22, 0.03, '#c0392b', 0.75, 1.45, -0.43); // screwdrivers
    box(g, 0.24, 0.12, 0.1, '#e07a1f', -0.2, 0.98, -0.1); // a drill, on the bench
  },
  toolchest(g) {
    box(g, 0.72, 0.86, 0.48, '#c0392b', 0, 0.5, -0.15);
    box(g, 0.74, 0.04, 0.5, '#2f3237', 0, 0.95, -0.15);
    for (let i = 0; i < 6; i++) box(g, 0.6, 0.012, 0.01, '#8e2a20', 0, 0.2 + i * 0.13, 0.1);
    for (let i = 0; i < 6; i++) box(g, 0.24, 0.025, 0.03, '#b8bcc0', 0, 0.26 + i * 0.13, 0.11);
    for (const x of [-0.3, 0.3]) for (const z of [-0.33, 0.03]) cyl(g, 0.045, 0.045, 0.04, '#2a2a2e', x, 0.045, z, 10).rotation.z = Math.PI / 2;
    box(g, 0.04, 0.04, 0.4, '#b8bcc0', 0.4, 0.8, -0.15); // the handle on its side
  },
  garageshelf(g) {
    for (const x of [-0.92, 0.92]) for (const z of [-0.45, 0.0]) box(g, 0.04, 1.8, 0.04, '#7d8186', x, 0.9, z);
    for (const y of [0.12, 0.6, 1.08, 1.56]) box(g, 1.86, 0.03, 0.48, '#9a9ea3', 0, y, -0.22);
    const BOX = '#c4955e';
    [[-0.6, 0.12, 0.42], [0.05, 0.12, 0.36], [0.6, 0.12, 0.3], [-0.5, 1.08, 0.32], [0.45, 1.56, 0.26]].forEach(([x, y, h]) => { box(g, 0.48, h, 0.4, BOX, x, y + 0.02 + h / 2, -0.22); box(g, 0.48, 0.01, 0.02, '#a87d4b', x, y + 0.02 + h * 0.8, -0.01); });
    [['#e4572e', -0.75], ['#2e86ab', -0.55], ['#f3f4f2', -0.35]].forEach(([c, x]) => { cyl(g, 0.08, 0.08, 0.18, '#b8bcc0', x, 0.71, -0.2, 12); cyl(g, 0.081, 0.081, 0.06, c, x, 0.7, -0.2, 12); }); // paint tins
    box(g, 0.5, 0.3, 0.36, '#3d6b8a', 0.45, 0.77, -0.22); // a plastic box of cables
    cyl(g, 0.1, 0.1, 0.32, '#e0b040', 0.15, 1.27, -0.2, 12); // a can of something
  },
  projectcar(g) {
    const P = '#5f8f9a', T = '#222226';
    box(g, 1.6, 0.48, 2.8, P, 0, 0.66, 0);
    box(g, 1.4, 0.44, 1.4, P, 0, 1.1, -0.15);
    for (const s of [-1, 1]) box(g, 1.42, 0.3, 0.04, '#33404a', 0, 1.12, -0.15 + s * 0.69).rotation.x = s * -0.35; // windscreens
    for (const s of [-1, 1]) box(g, 0.02, 0.3, 1.2, '#33404a', s * 0.705, 1.12, -0.15); // side windows
    for (const s of [-1, 1]) { box(g, 1.62, 0.1, 0.06, '#b8bcc0', 0, 0.48, s * 1.42); } // bumpers
    for (const x of [-0.5, 0.5]) { blob(g, 0.08, '#f3e7b0', x, 0.72, 1.41); box(g, 0.24, 0.08, 0.02, '#c0392b', x, 0.72, -1.41); } // lights
    // three wheels, and one corner up on bricks
    for (const [x, z] of [[-0.78, 0.9], [0.78, 0.9], [-0.78, -0.9]]) { const w = cyl(g, 0.3, 0.3, 0.2, T, x, 0.3, z, 16); w.rotation.z = Math.PI / 2; const h = cyl(g, 0.14, 0.14, 0.21, '#9aa0a6', x, 0.3, z, 12); h.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 3; i++) box(g, 0.3, 0.1, 0.18, '#b0553a', 0.62, 0.05 + i * 0.1, -0.9 + (i % 2) * 0.03, { sharp: true });
    // the bonnet's up
    const hood = box(g, 1.5, 0.04, 0.8, P, 0, 1.15, 1.0); hood.rotation.x = -0.9;
    box(g, 0.9, 0.2, 0.5, '#4a4d52', 0, 0.9, 0.95); // the engine, such as it is
  },
  tyres(g) {
    for (let i = 0; i < 4; i++) { cyl(g, 0.32, 0.32, 0.2, '#26262a', (i % 2) * 0.03, 0.1 + i * 0.2, 0, 16); cyl(g, 0.16, 0.16, 0.205, '#3a3a40', (i % 2) * 0.03, 0.1 + i * 0.2, 0, 12); }
  },
  chestfreezer(g) {
    box(g, 1.6, 0.82, 0.68, WHITE, 0, 0.41, -0.12);
    box(g, 1.62, 0.07, 0.7, '#e2e4e2', 0, 0.85, -0.12);
    box(g, 0.4, 0.04, 0.04, '#9aa0a6', 0, 0.78, 0.23);
    box(g, 0.08, 0.04, 0.02, '#5cc46a', 0.6, 0.6, 0.23); // the little green light
    box(g, 0.3, 0.2, 0.22, '#d8392f', -0.45, 0.98, -0.15); // a pizza box on top
  },
  punchbag(g) {
    box(g, 0.08, 2.1, 0.08, '#2f3237', 0, 1.05, -0.42); box(g, 0.08, 0.08, 0.5, '#2f3237', 0, 2.06, -0.2);
    box(g, 0.6, 0.05, 0.5, '#2f3237', 0, 0.03, -0.25);
    cyl(g, 0.01, 0.01, 0.3, '#9aa0a6', 0, 1.88, 0.02, 4);
    cyl(g, 0.2, 0.2, 0.9, '#8e2a20', 0, 1.28, 0.02, 16);
    cyl(g, 0.205, 0.205, 0.06, '#2a2a2e', 0, 1.6, 0.02, 16); cyl(g, 0.205, 0.205, 0.06, '#2a2a2e', 0, 0.96, 0.02, 16);
  },
  oilstain(g) {
    for (const [x, z, r] of [[0, 0, 0.55], [0.35, 0.25, 0.35], [-0.3, -0.3, 0.3], [0.15, -0.45, 0.2], [-0.5, 0.35, 0.15]]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 18), mat('#2c2a28')); m.position.set(x, 0.007, z); m.scale.z = 0.8; m.receiveShadow = true; g.add(m);
    }
  },
  dartboard(g) {
    box(g, 0.8, 0.8, 0.05, '#5a3820', 0, 1.45, -0.45);
    [[0.34, '#222226'], [0.28, '#efe5d1'], [0.2, '#2f6b45'], [0.12, '#efe5d1'], [0.05, '#d8392f']].forEach(([r, c], i) => { cyl(g, r, r, 0.03, c, 0, 1.45, -0.42 + i * 0.012, 20).rotation.x = Math.PI / 2; });
  },
  karaoke(g) {
    box(g, 0.6, 0.9, 0.5, '#2c2c34', 0, 0.45, -0.15); box(g, 0.7, 0.5, 0.06, '#1a1a20', 0, 1.2, -0.15); box(g, 0.62, 0.42, 0.02, '#e05ab0', 0, 1.2, -0.11);
    for (const y of [0.28, 0.62]) cyl(g, 0.14, 0.14, 0.03, '#55555f', 0, y, 0.11, 14).rotation.x = Math.PI / 2;
    cyl(g, 0.015, 0.015, 1.1, '#9aa0a6', 0.38, 0.55, 0.2, 6); cyl(g, 0.12, 0.14, 0.03, '#44444c', 0.38, 0.02, 0.2, 12); blob(g, 0.06, '#d8b24a', 0.38, 1.14, 0.2);
  },
  pooltable(g) {
    box(g, 2.7, 0.2, 1.5, '#6b4226', 0, 0.72, 0); box(g, 2.46, 0.03, 1.26, '#2f7a52', 0, 0.83, 0);
    for (const s of [-1, 1]) { box(g, 2.7, 0.08, 0.12, '#8f5a34', 0, 0.86, s * 0.69); box(g, 0.12, 0.08, 1.5, '#8f5a34', s * 1.29, 0.86, 0); for (const t of [-1, 1]) box(g, 0.16, 0.64, 0.16, '#5a3820', s * 1.15, 0.32, t * 0.58); }
    [['#f3f4f2', -0.7, 0.1], ['#d8392f', 0.5, 0], ['#f1c232', 0.62, 0.1], ['#2b3f73', 0.62, -0.1], ['#222226', 0.74, 0], ['#c9742e', 0.1, -0.38]].forEach(([c, x, z]) => blob(g, 0.05, c, x, 0.89, z, 1));
    const cue = cyl(g, 0.012, 0.02, 1.3, '#d9b27c', -0.3, 0.92, 0.35, 6); cue.rotation.z = Math.PI / 2; cue.rotation.y = 0.3;
  },
  pubsign(g) {
    box(g, 0.12, 2.4, 0.12, '#4a3020', -0.4, 1.2, 0); box(g, 0.95, 0.08, 0.08, '#4a3020', 0.02, 2.32, 0);
    box(g, 0.74, 0.74, 0.06, '#2f5a45', 0.08, 1.82, 0); box(g, 0.82, 0.06, 0.08, '#d8b24a', 0.08, 2.2, 0); box(g, 0.82, 0.06, 0.08, '#d8b24a', 0.08, 1.44, 0);
    for (const s of [-1, 1]) { // a badger, soggy, on both sides
      blob(g, 0.17, '#e9e4da', 0.08, 1.8, s * 0.04, 1).scale.z = 0.3;
      for (const x of [-0.08, 0.08]) { box(g, 0.06, 0.26, 0.03, '#2a2a2e', 0.08 + x, 1.83, s * 0.09); blob(g, 0.045, '#2a2a2e', 0.08 + x * 1.6, 1.98, s * 0.05); }
      blob(g, 0.03, '#2a2a2e', 0.08, 1.68, s * 0.1);
    }
  },
  bench(g) {
    box(g, 1.8, 0.08, 0.45, '#b07a4a', 0, 0.43, 0);
    box(g, 1.8, 0.35, 0.06, '#b07a4a', 0, 0.72, -0.22);
    for (const x of [-0.75, 0.75]) { box(g, 0.06, 0.43, 0.45, '#444', x, 0.215, 0); box(g, 0.06, 0.4, 0.06, '#444', x, 0.6, -0.22); }
  },
  hottub(g) {
    box(g, 1.9, 0.6, 1.9, '#8a5a3a', 0, 0.3, 0);                          // wood cladding
    for (const s of [-1, 1]) { box(g, 1.96, 0.1, 0.18, '#d8d2c4', 0, 0.7, s * 0.89); box(g, 0.18, 0.1, 1.6, '#d8d2c4', s * 0.89, 0.7, 0); } // rim
    box(g, 1.6, 0.04, 1.6, '#5cc6e0', 0, 0.62, 0, { unique: true, mat: { emissive: '#1d6f86', emissiveIntensity: 0.35 } }); // water
    for (const [x, z] of [[-0.45, -0.3], [0.35, 0.25], [0.1, -0.5], [-0.2, 0.45]]) blob(g, 0.05, '#e9fbff', x, 0.66, z);   // bubbles
    for (const s of [-1, 1]) box(g, 0.28, 0.1, 0.12, '#f3f4f2', s * 0.55, 0.82, -0.88); // headrests
  },
  lounger(g) {
    for (const x of [-0.3, 0.3]) for (const z of [-0.75, 0.75]) box(g, 0.05, 0.2, 0.05, '#d8d2c4', x, 0.1, z);
    box(g, 0.7, 0.06, 1.25, '#f3f4f2', 0, 0.22, 0.2);
    box(g, 0.62, 0.05, 1.15, '#2e86ab', 0, 0.27, 0.22);                    // cushion
    const back = box(g, 0.7, 0.06, 0.65, '#f3f4f2', 0, 0.45, -0.62); back.rotation.x = 0.75;
    const cush = box(g, 0.62, 0.05, 0.58, '#2e86ab', 0, 0.48, -0.6); cush.rotation.x = 0.75;
    blob(g, 0.06, '#f3a712', 0.28, 0.32, 0.65);                           // a cocktail, obviously
  },
  telescope(g) {
    for (const a of [0, 2.1, 4.2]) { const l = box(g, 0.04, 1.05, 0.04, '#3a3a3a', Math.sin(a) * 0.16, 0.5, Math.cos(a) * 0.16); l.rotation.set(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3); }
    const tube = cyl(g, 0.09, 0.07, 0.95, '#f3f4f2', 0, 1.1, -0.05); tube.rotation.x = -0.9;
    cyl(g, 0.1, 0.1, 0.08, '#2b2d42', 0, 1.42, -0.42).rotation.x = -0.9;
    cyl(g, 0.03, 0.03, 0.12, '#2b2d42', 0, 0.84, 0.3).rotation.x = -0.9;  // eyepiece
  },
  bbq(g) {
    for (const [x, z] of [[-0.2, -0.15], [0.2, -0.15], [0, 0.2]]) box(g, 0.04, 0.7, 0.04, '#2b2d42', x, 0.35, z);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#2b2d42'));
    bowl.position.y = 0.88; bowl.castShadow = true; g.add(bowl);
    box(g, 0.56, 0.02, 0.56, '#7d8491', 0, 0.88, 0);                       // grill
    for (const [x, c] of [[-0.12, '#8b3a2a'], [0.1, '#a0522d']]) box(g, 0.16, 0.05, 0.1, c, x, 0.92, 0.02); // sausages, steak
    box(g, 0.5, 0.03, 0.2, WOOD, 0.4, 0.75, 0);                           // side shelf
  },
  easel(g) {
    for (const [x, rz] of [[-0.22, 0.12], [0.22, 0.12]]) { const l = box(g, 0.04, 1.5, 0.04, WOOD, x, 0.72, -0.05); l.rotation.x = -rz; }
    box(g, 0.04, 1.4, 0.04, WOOD, 0, 0.68, -0.3).rotation.x = 0.25;
    box(g, 0.62, 0.48, 0.03, '#fbf7ee', 0, 1.05, 0.0).rotation.x = -0.12;
    box(g, 0.2, 0.14, 0.005, '#e4572e', -0.1, 1.1, 0.02).rotation.x = -0.12;
    box(g, 0.16, 0.12, 0.005, '#2e86ab', 0.12, 0.98, 0.03).rotation.x = -0.12;
    box(g, 0.66, 0.03, 0.08, WOOD, 0, 0.8, 0.04);
  },
  treadmill(g) {
    box(g, 0.75, 0.12, 1.8, '#2b2d42', 0, 0.06, 0);
    box(g, 0.6, 0.02, 1.6, '#444', 0, 0.13, 0.05);
    for (const x of [-0.33, 0.33]) box(g, 0.05, 1.0, 0.05, '#7d8491', x, 0.6, -0.8);
    box(g, 0.72, 0.05, 0.05, '#7d8491', 0, 1.08, -0.78);
    box(g, 0.4, 0.22, 0.06, '#1d1d1f', 0, 1.15, -0.82).rotation.x = -0.4;
  },
  mailbox(g) {
    cyl(g, 0.04, 0.04, 0.9, '#6b4f3a', 0, 0.45, 0, 6);
    box(g, 0.25, 0.22, 0.4, '#2e86ab', 0, 0.98, 0);
    box(g, 0.03, 0.14, 0.06, '#e4572e', 0.14, 1.1, -0.05);
  },
};
// ----- junk -----
Object.assign(BUILDERS, {
  trash(g) {
    for (const [x, z, r] of [[-0.2, -0.1, 0.24], [0.18, -0.15, 0.22], [0.0, 0.18, 0.2], [0.12, 0.05, 0.17]]) {
      const b = blob(g, r, '#1f1f22', x, r * 0.85, z, 1); b.scale.y = 1.15;
      cyl(g, 0.03, 0.05, 0.08, '#f3c623', x, r * 1.9, z, 6);
    }
    box(g, 0.12, 0.02, 0.1, '#c9b38f', -0.3, 0.01, 0.3).rotation.y = 0.5;
  },
  pizzaboxes(g) {
    for (let i = 0; i < 7; i++) { const b = box(g, 0.5, 0.06, 0.5, i % 3 ? '#d9b27c' : '#c79d63', (i % 2) * 0.04 - 0.02, 0.03 + i * 0.065, (i % 3) * 0.03 - 0.03); b.rotation.y = (i * 0.37) % 0.5 - 0.25; }
    box(g, 0.5, 0.06, 0.5, '#d9b27c', 0.25, 0.03, 0.25).rotation.y = 0.9;
  },
  newspapers(g) {
    for (const [x, z, n] of [[-0.22, -0.2, 9], [0.2, -0.18, 12], [-0.15, 0.2, 6], [0.22, 0.2, 8]]) {
      for (let i = 0; i < n; i++) box(g, 0.34, 0.06, 0.26, i % 2 ? '#e8e4d8' : '#cfc9b8', x + ((i * 13) % 5 - 2) * 0.008, 0.03 + i * 0.062, z);
    }
  },
  bottles(g) {
    const cols = ['#2f6b2f', '#6b3e1f', '#2f6b2f', '#9bbf9b', '#6b3e1f', '#2f6b2f'];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = 0.1 + (i % 3) * 0.12;
      const c = cyl(g, 0.035, 0.045, 0.26, cols[i % cols.length], Math.sin(a) * r, i % 4 === 0 ? 0.045 : 0.13, Math.cos(a) * r, 7);
      if (i % 4 === 0) c.rotation.z = Math.PI / 2;
    }
  },
  stain(g) {
    for (const [x, z, r] of [[0, 0, 0.32], [0.2, 0.14, 0.18], [-0.18, -0.12, 0.15]]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 10), noOutline(mat('#5a4a2c', { transparent: true, opacity: 0.8 })));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); m.receiveShadow = true; g.add(m);
    }
  },
  hole(g) { // a dark pit in the lawn and the dirt from it, heaped up beside it
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.27, 12), noOutline(mat('#2e2418')));
    m.rotation.x = -Math.PI / 2; m.position.set(-0.06, 0.014, 0.04); g.add(m);
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.33, 12), noOutline(mat('#6b5233')));
    rim.rotation.x = -Math.PI / 2; rim.position.set(-0.06, 0.013, 0.04); g.add(rim);
    for (const [x, z, r, h] of [[0.27, -0.2, 0.15, 0.1], [0.17, -0.3, 0.1, 0.07], [0.33, -0.06, 0.08, 0.05]]) cyl(g, r * 0.5, r, h, '#7a5c37', x, h / 2, z, 9);
  },
  cups(g) {
    for (const [x, z, tip] of [[-0.2, 0.12, 0], [0.16, 0.22, 1.5], [0.24, -0.16, 0], [-0.14, -0.22, 1.5], [0.02, 0.02, 1.5]]) {
      const c = new THREE.Group(); c.position.set(x, tip ? 0.05 : 0, z); c.rotation.set(tip, 0, x * 9); g.add(c);
      cyl(c, 0.055, 0.04, 0.13, '#d8392f', 0, tip ? 0 : 0.065, 0, 10);
      cyl(c, 0.05, 0.05, 0.008, '#fff4e6', 0, tip ? 0.066 : 0.131, 0, 10);
    }
  },
  poop(g) {
    for (const [y, r] of [[0.03, 0.07], [0.08, 0.055], [0.12, 0.035]]) { const m = cyl(g, r, r * 1.15, 0.05, '#6b4a2b', 0, y, 0, 10); m.castShadow = false; }
    blob(g, 0.02, '#6b4a2b', 0.01, 0.155, 0, 0);
  },
  puke(g) {
    for (const [x, z, r, c] of [[0, 0, 0.3, '#a8b04a'], [0.22, 0.1, 0.16, '#a8b04a'], [-0.2, 0.14, 0.12, '#a8b04a'], [0.05, 0.05, 0.14, '#c9c46a']]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 12), noOutline(mat(c)));
      m.rotation.x = -Math.PI / 2; m.position.set(x, r === 0.14 ? 0.02 : 0.013, z); m.receiveShadow = true; g.add(m);
    }
    for (const [x, z] of [[0.08, -0.1], [-0.1, 0.05], [0.16, 0.12]]) box(g, 0.04, 0.03, 0.04, '#d9783a', x, 0.03, z);
  },
  raccoons(g) {
    for (let i = 0; i < 8; i++) box(g, 0.6, 0.04, 0.04, '#6b4f3a', 0, 0.05 + (i % 3) * 0.04, 0).rotation.y = i * 0.7;
    const body = blob(g, 0.17, '#7d7f86', 0.05, 0.25, 0.05, 1); body.scale.set(1.2, 0.9, 1);
    blob(g, 0.11, '#8d9097', 0.05, 0.42, 0.2, 1);
    box(g, 0.2, 0.05, 0.02, '#1d1d1f', 0.05, 0.44, 0.3);
    for (let i = 0; i < 4; i++) cyl(g, 0.05, 0.05, 0.07, i % 2 ? '#1d1d1f' : '#9a9da4', -0.18 - i * 0.05, 0.2 + i * 0.03, -0.05, 6).rotation.z = 1.1;
  },
  mattress(g) {
    box(g, 0.9, 0.16, 1.85, '#e6dcc0', 0, 0.08, 0);
    for (const [x, z, r] of [[-0.2, -0.4, 0.22], [0.25, 0.3, 0.16], [-0.1, 0.55, 0.12]]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 9), mat('#b39252'));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.165, z); g.add(m);
    }
  },
});
// Doors and windows: drawn on the item's back edge (z = -0.5), where the wall is. They replace that bit of wall.
const WALL_CREAM = '#efe2c6', CAP = '#b5743f';
// Door and window trim (frames, headers, sills, the wall-top trim over them): no ink outline, like the trim along
// the top of the walls. The outlines of these thin pieces showed as dark stubs and dashed lines next to the wall.
const TRIM = { userData: { outlineParameters: { visible: false } } }; // (box / vbox opts)
let pieceColor = WALL_CREAM; // the finish of the wall the door/window being built sits in (see buildModel)
function wallPiece(g, y0, y1, w = 1) {
  // a hair thicker than the wall either side, so where they overlap this one wins (no flicker). No ink of its
  // own: its ends tuck into the neighbouring walls, the frame, header and sill around the opening draw the outline
  // there, and an ink line along its edges showed as an extra stripe next to those.
  const m = new THREE.Mesh(unitBoxGeo, panelled(pieceColor, '-'));
  m.scale.set(w + WALL_T, y1 - y0, WALL_T + 0.006); m.position.set(0, (y0 + y1) / 2, -0.5);
  m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
// Anything above the cutaway line is tagged 'upper' and hides when the walls are cut down;
// the 'cutcap' trim only shows while they are.
/** Glass: no ink outline (seen through itself, half behind the frame, it only made stray lines). */
function glass(meshes) { for (const m of meshes) { noOutline(m.material); m.material.userData.lmGlass = true; m.castShadow = false; } return meshes; } // (glows when the room behind is lit; lets the sun through)
function vbox(g, w, d, color, x, z, y0, y1, opts) {
  const out = [];
  const lo = Math.min(y1, WALL_H), hi = Math.max(y0, WALL_H);
  if (lo > y0 + 0.001) out.push(box(g, w, lo - y0, d, color, x, (y0 + lo) / 2, z, opts));
  if (y1 > hi + 0.001) { const m = box(g, w, y1 - hi, d, color, x, (hi + y1) / 2, z, opts); m.userData.upper = true; out.push(m); }
  return out;
}
function wallSpan(g, y0, y1, w) {
  const lo = Math.min(y1, WALL_H), hi = Math.max(y0, WALL_H);
  if (lo > y0 + 0.001) wallPiece(g, y0, lo, w);
  if (y1 > hi + 0.001) wallPiece(g, hi, y1, w).userData.upper = true;
}
function openingCaps(g, w = 1) {
  box(g, w + WALL_T + 0.06, 0.06, WALL_T + 0.06, CAP, 0, WALL_H + 0.03, -0.5, TRIM).userData.cutcap = true;
  // (the wall-top trim over the opening is drawn with the walls' own, in _drawWalls: as a piece of its own its ink
  // outline came out as a thick dark bar on phones)
}
Object.assign(BUILDERS, {
  fencegate(g) {
    for (const x of [-0.46, 0.46]) { box(g, 0.1, 1.05, 0.1, '#7a4f2e', x, 0.52, -0.5); box(g, 0.13, 0.04, 0.13, '#6a4226', x, 1.06, -0.5); }
    const leaf = new THREE.Group(); leaf.position.set(-0.41, 0, -0.5); g.add(leaf);
    hinge(leaf, l => { l.rotation.y = -1.3; }); // (swings in when someone comes through, see World.tickDoors)
    box(leaf, 0.8, 0.06, 0.04, '#9a6a42', 0.4, 0.3, 0); box(leaf, 0.8, 0.06, 0.04, '#9a6a42', 0.4, 0.78, 0);
    for (let i = 0; i < 5; i++) box(leaf, 0.11, 0.85, 0.03, '#a8774f', 0.08 + i * 0.16, 0.54, 0.02);
    box(leaf, 0.06, 0.06, 0.04, '#2f3237', 0.76, 0.6, 0.04); // the latch
  },
  door(g) {
    for (const x of [-0.46, 0.46]) vbox(g, 0.08, WALL_T + 0.06, CAP, x, -0.5, 0, DOOR_H + 0.06, TRIM);
    box(g, 1, 0.08, WALL_T + 0.06, CAP, 0, DOOR_H + 0.04, -0.5, TRIM).userData.upper = true;
    wallSpan(g, DOOR_H + 0.08, WALL_FULL);
    // the door itself, left ajar into the room
    const leaf = new THREE.Group(); leaf.position.set(-0.42, 0, -0.5); g.add(leaf);
    hinge(leaf, l => { l.rotation.y = -1.25; }); // swings open into the room when someone comes by (World.tickDoors)
    vbox(leaf, 0.84, 0.05, '#9a6a44', 0.42, 0, 0, DOOR_H - 0.02);
    box(leaf, 0.7, 0.5, 0.015, '#8a5c3a', 0.42, 1.25, 0.03).userData.upper = true;
    box(leaf, 0.7, 0.5, 0.015, '#8a5c3a', 0.42, 0.4, 0.03);
    blob(leaf, 0.025, '#d9b45a', 0.76, 0.85, 0.05).userData.upper = true;
    openingCaps(g);
  },
  rollgate(g) {
    const GH = 2.0, n = 10, sh = GH / n;
    for (const x of [-1.46, 1.46]) vbox(g, 0.08, WALL_T + 0.06, CAP, x, -0.5, 0, GH + 0.06, TRIM);
    box(g, 3, 0.08, WALL_T + 0.06, CAP, 0, GH + 0.04, -0.5, TRIM).userData.upper = true;
    wallSpan(g, GH + 0.08, WALL_FULL, 3);
    box(g, 2.96, 0.24, 0.24, '#8d9196', 0, GH + 0.1, -0.3).userData.upper = true; // the roll's housing, inside over the opening
    for (const x of [-1.38, 1.38]) vbox(g, 0.06, 0.1, '#6d7176', x, -0.47, 0, GH); // the runners
    // the curtain: slats hanging from the top; rolling up squashes it into the housing (see hinge / World.tickDoors)
    const leaf = new THREE.Group(); leaf.position.set(0, GH, -0.5); g.add(leaf);
    hinge(leaf, l => { l.position.y = GH + 0.05; l.scale.y = 0.04; });
    for (let i = 0; i < n; i++) {
      const y = -(i + 0.5) * sh, m = box(leaf, 2.74, sh - 0.025, 0.05, i % 2 ? '#c9ccce' : '#bfc3c6', 0, y, 0, { sharp: true });
      if (GH + y > WALL_H) m.userData.upper = true;
    }
    box(leaf, 2.76, 0.06, 0.08, '#55595e', 0, -GH + 0.03, 0); // bottom bar
    box(leaf, 0.3, 0.05, 0.1, '#33363a', 0, -GH + 0.25, 0.04); // handle
    openingCaps(g, 3);
  },
  doubledoor(g) {
    for (const x of [-0.96, 0.96]) vbox(g, 0.08, WALL_T + 0.06, CAP, x, -0.5, 0, DOOR_H + 0.06, TRIM);
    box(g, 2, 0.08, WALL_T + 0.06, CAP, 0, DOOR_H + 0.04, -0.5, TRIM).userData.upper = true;
    wallSpan(g, DOOR_H + 0.08, WALL_FULL, 2);
    // a leaf each side, both left open into the room
    for (const s of [-1, 1]) {
      const leaf = new THREE.Group(); leaf.position.set(s * 0.92, 0, -0.5); g.add(leaf);
      hinge(leaf, l => { l.rotation.y = s * 1.25; });
      vbox(leaf, 0.9, 0.05, '#9a6a44', -s * 0.45, 0, 0, DOOR_H - 0.02);
      for (const z of [-0.03, 0.03]) {
        box(leaf, 0.72, 0.5, 0.015, '#8a5c3a', -s * 0.45, 1.25, z).userData.upper = true;
        box(leaf, 0.72, 0.5, 0.015, '#8a5c3a', -s * 0.45, 0.4, z);
        blob(leaf, 0.025, '#d9b45a', -s * 0.82, 0.85, z * 1.7).userData.upper = true;
      }
    }
    openingCaps(g, 2);
  },
  archway(g) {
    for (const x of [-0.46, 0.46]) vbox(g, 0.08, WALL_T + 0.06, CAP, x, -0.5, 0, DOOR_H + 0.06, TRIM);
    box(g, 1, 0.08, WALL_T + 0.06, CAP, 0, DOOR_H + 0.04, -0.5, TRIM).userData.upper = true;
    wallSpan(g, DOOR_H + 0.08, WALL_FULL);
    openingCaps(g);
  },
  window(g) { windowModel(g, 0.85, 1.75); },
  stairs(g) {
    // 12 steps rising toward the back (-z) by one floor and a stringer each side
    const n = 12, run = 3 / n, rise = LEVEL_H / n;
    for (let i = 0; i < n; i++) {
      const top = (i + 1) * rise;
      box(g, 0.86, 0.06, run + 0.02, i % 2 ? '#b98a5e' : '#c4956a', 0, top - 0.03, 1.5 - (i + 0.5) * run);
      box(g, 0.8, rise, 0.03, '#a8774f', 0, top - 0.03 - rise / 2, 1.5 - i * run - 0.015); // riser: just this step's height
    }
    // underneath: one sloping board from the floor to the top (open below, like real stairs, not a row of planks)
    const under = box(g, 0.84, 0.04, Math.hypot(3, LEVEL_H) - 0.1, DARKWOOD, 0, LEVEL_H / 2 - 0.2, 0);
    under.rotation.x = Math.atan2(LEVEL_H, 3);
    for (const x of [-0.45, 0.45]) {
      const s = box(g, 0.06, 0.3, Math.hypot(3, LEVEL_H), DARKWOOD, x, LEVEL_H / 2 - 0.1, 0);
      s.rotation.x = Math.atan2(LEVEL_H, 3);
    }
    // (the handrails depend on the walls beside it: see World._stairRails)
  },
  bigwindow(g) { windowModel(g, 0.3, 1.85); },
  tallwindow(g) { windowModel(g, 0.08, 2.12); },
  roundwindow(g) {
    windowModel(g, 1.0, 1.72);
    for (const z of [-0.5 + winD() / 2 + 0.03, -0.5 - winD() / 2 - 0.03]) { // a brass ring on each side (in front of the frame)
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 20), mat('#c9a24a')); r.position.set(0, 1.36, z); r.castShadow = true; r.userData.upper = true; g.add(r);
    }
  },
  frontdoor(g) {
    for (const x of [-0.46, 0.46]) vbox(g, 0.08, WALL_T + 0.06, '#f3f1ea', x, -0.5, 0, DOOR_H + 0.06);
    box(g, 1, 0.08, WALL_T + 0.06, '#f3f1ea', 0, DOOR_H + 0.04, -0.5).userData.upper = true;
    glass(vbox(g, 0.86, WALL_T + 0.02, '#cfe8f2', 0, -0.5, DOOR_H + 0.08, WALL_FULL - 0.08, { unique: true, mat: { transparent: true, opacity: 0.5 } })); // fanlight
    box(g, 1, 0.06, WALL_T + 0.06, '#f3f1ea', 0, WALL_FULL - 0.05, -0.5).userData.upper = true;
    const leaf = new THREE.Group(); leaf.position.set(-0.42, 0, -0.5); g.add(leaf);
    hinge(leaf, l => { l.rotation.y = -1.1; });
    vbox(leaf, 0.84, 0.06, '#2f4466', 0.42, 0, 0, DOOR_H - 0.02);
    for (const [y, h] of [[0.45, 0.55], [1.25, 0.6]]) for (const x of [0.22, 0.62]) { const p = box(leaf, 0.3, h, 0.02, '#3a5279', x, y, 0.04); if (y > 1) p.userData.upper = true; }
    blob(leaf, 0.04, '#d8b24a', 0.42, 1.45, 0.06).userData.upper = true; blob(leaf, 0.03, '#d8b24a', 0.76, 0.95, 0.06).userData.upper = true;
    openingCaps(g);
  },
  frenchdoors(g) { glazedPair(g, (leaf, s) => { leaf.rotation.y = s * 1.2; }); },
  glassdoor(g) { glazedPair(g, (leaf, s) => { if (s > 0) { leaf.rotation.y = 0; leaf.position.x -= 0.88; leaf.position.z += 0.06; } else leaf.rotation.y = 0; }, '#3b3a42'); },
});
/** Two glass leaves in a 2-wide opening; `hang` swings or slides each one. */
function glazedPair(g, hang, frame = '#f3f1ea') {
  for (const x of [-0.96, 0.96]) vbox(g, 0.08, WALL_T + 0.06, frame, x, -0.5, 0, DOOR_H + 0.06);
  box(g, 2, 0.08, WALL_T + 0.06, frame, 0, DOOR_H + 0.04, -0.5).userData.upper = true;
  wallSpan(g, DOOR_H + 0.08, WALL_FULL, 2);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group(); leaf.position.set(s * 0.92, 0, -0.5); g.add(leaf);
    const cx = -s * 0.45;
    for (const x of [cx - 0.42, cx + 0.42]) vbox(leaf, 0.06, 0.06, frame, x, 0, 0, DOOR_H - 0.02);
    for (const y of [0.05, DOOR_H - 0.05]) { const b = box(leaf, 0.9, 0.08, 0.06, frame, cx, y, 0); if (y > 1) b.userData.upper = true; }
    glass(vbox(leaf, 0.78, 0.02, '#cfe8f2', cx, 0, 0.1, DOOR_H - 0.1, { unique: true, mat: { transparent: true, opacity: 0.4 } }));
    hinge(leaf, l => hang(l, s));
  }
  openingCaps(g, 2);
}
function isAncestor(a, o) { for (let p = o.parent; p; p = p.parent) if (p === a) return true; return false; }
/** A door leaf that opens and shuts: `open` poses it open; it's built shut, and World.tickDoors moves it between the two. */
function hinge(leaf, open) {
  const pose = () => ({ r: leaf.rotation.y, x: leaf.position.x, y: leaf.position.y, z: leaf.position.z, sy: leaf.scale.y });
  const shut = pose();
  open(leaf);
  const wide = pose();
  if (Object.keys(shut).every(k => wide[k] === shut[k])) return; // (one that never moves, like the fixed half of a slider)
  leaf.userData.leaf = { shut, wide };
  leaf.rotation.y = shut.r; leaf.position.set(shut.x, shut.y, shut.z); leaf.scale.y = shut.sy;
}
// One even frame round the opening: the sides and the head the same width and depth, flush with the edges of the
// opening (so they meet the wall either side, not run into it) and standing a little proud of both faces of the
// wall; only the sill sticks out further, as a ledge. (The head and sill used to be long planks running into the
// wall past thin posts set back in the opening: the edges never lined up.)
const WIN_F = 0.08, winD = () => WALL_T + 0.05; // (a function: WALL_T is defined further down)
const FRAME = { sharp: true, rest: TRIM }; // (square-edged, so the corners meet cleanly; no ink, like all trim)
function windowModel(g, sill, top) {
  wallSpan(g, 0, sill - 0.02);
  box(g, 1 + 0.08, 0.05, winD() + 0.06, CAP, 0, sill, -0.5, TRIM).userData.upper = sill > WALL_H; // the sill: a ledge
  const y0 = sill + 0.025, y1 = top;
  for (const s of [-1, 1]) vbox(g, WIN_F, winD(), CAP, s * (0.5 - WIN_F / 2), -0.5, y0, y1, FRAME);
  box(g, 1, WIN_F, winD(), CAP, 0, top + WIN_F / 2, -0.5, FRAME).userData.upper = true; // the head
  vbox(g, 0.035, 0.05, CAP, 0, -0.5, y0, y1, FRAME); // the glazing bar
  glass(vbox(g, 1 - 2 * WIN_F + 0.01, 0.02, '#cfe8f2', 0, -0.5, y0, y1, { unique: true, mat: { transparent: true, opacity: 0.42 } }));
  wallSpan(g, top + WIN_F, WALL_FULL);
  openingCaps(g);
}
/** Broken furniture: the real model, grimy and slightly wonky. */
Object.assign(BUILDERS, furnitureModels({ box, cyl, blob, mat }));
const GRIME = new THREE.Color('#4a3b2a');
for (const type of Object.keys(CATALOG)) {
  const base = CATALOG[type].fixTo;
  if (!base) continue;
  BUILDERS[type] = (g) => {
    BUILDERS[base](g, CATALOG[base]);
    g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.lerp(GRIME, 0.5); if (o.material.emissive) o.material.emissive.set('#000'); } });
    g.rotation.z = 0.04; g.position.y = -0.01;
    BUILDERS.stain(g);
    delete g.userData.screen;
  };
}
{ // a boarded-up window: the grimy window, with planks nailed across it
  BUILDERS.broken_window = (g) => { // (not the usual wonky-and-stained treatment: it has to sit straight in its wall)
    BUILDERS.window(g);
    g.traverse(o => { if (o.isMesh && !o.material.transparent && o.geometry !== unitBoxGeo) { o.material = o.material.clone(); o.material.color.lerp(GRIME, 0.45); } }); // (its bit of wall stays the wall's)
    for (const z of [-0.5 + winD() / 2 + 0.02, -0.5 - winD() / 2 - 0.02]) for (const [y, r] of [[1.05, 0.12], [1.35, -0.08], [1.6, 0.18]]) {
      const p = box(g, 1.02, 0.14, 0.03, '#a8875f', 0, y, z); p.rotation.z = r; p.userData.upper = y > WALL_H;
    }
  };
}
BUILDERS.rug_blue = BUILDERS.rug;
BUILDERS.rug_lilac = BUILDERS.rug;

export const CEILING_LAYER = 1;
export const SHADOW_LAYER = 3; // seen only while the sun's shadow map is drawn (see main.js, and World._shadowHouse)
/** Does this piece get the ink outline? Only what you can tap and do something with (like in the concept art):
 *  decor (rugs, plants, doors, windows) stays soft. Trees are inked too (def.ink), as in the concept. */
export const inked = (def, p) => !!(def.ink || def.actions?.length || p?.b);

/** Build a bare model (front +z, centred) for a catalog type. */
/**
 * Merge a model's parts that look the same (same material, same shadows, same cutaway flag) into one
 * mesh each. A sofa is ~8 boxes but only 3 colours: 3 draw calls instead of 8, times every pass
 * (shadow, colour, outline). This is most of what makes the game smooth on phones.
 */
const MAT_KEYS = new Map();
/** Has its own shader code? (Not counting the light map every toon material reads, see lightmap.js.) */
const customShader = (m) => Object.hasOwn(m, 'onBeforeCompile') || m.userData.lmGlass === true;
function matKey(m) {
  if (customShader(m) || m.map) return m.uuid; // custom shaders/textures: only itself
  const k = [m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.opacity, m.transparent, m.side, m.vertexColors, m.flatShading, m.depthWrite,
    JSON.stringify(m.userData.outlineParameters || null)].join('|');
  if (!MAT_KEYS.has(k)) MAT_KEYS.set(k, m);
  return k;
}
/**
 * Plain-coloured materials that differ only in colour can share one material if each vertex carries its
 * colour (like a palette): the key says which ones can. Glowing, textured or custom-shaded ones can't
 * (and glowing ones change at night), so they keep their own material.
 */
function paletteKey(m) {
  if (customShader(m) || m.map || m.vertexColors) return null;
  if (m.emissive && m.emissive.getHex() !== 0) return null; // (even if it's off right now: windows light up at night)
  return [m.type, m.opacity, m.transparent, m.side, m.flatShading, m.depthWrite, JSON.stringify(m.userData.outlineParameters || null)].join('|');
}
const PALETTE_MATS = new Map();
function paletteMat(key, like) {
  if (!PALETTE_MATS.has(key)) {
    const m = like.clone(); m.color.set('#ffffff'); m.vertexColors = true;
    if (m.emissive) m.emissive.set('#000000');
    PALETTE_MATS.set(key, m);
  }
  return PALETTE_MATS.get(key);
}
/**
 * Merge meshes into as few as possible: [{ o: mesh, matrix }] → { meshes, left } (left = parts that had nothing
 * to merge with). With `palette`, plain colours all go into one mesh with per-vertex colours; everything else
 * is merged per material.
 */
function mergeMeshes(list, palette) {
  const buckets = new Map();
  for (const e of list) {
    const m = e.o.material, pk = palette ? paletteKey(m) : null;
    const key = (pk ? 'p:' + pk : 'm:' + matKey(m)) + '|' + e.o.castShadow + e.o.receiveShadow;
    if (!buckets.has(key)) buckets.set(key, { pk, mat: m, cast: e.o.castShadow, recv: e.o.receiveShadow, list: [] });
    buckets.get(key).list.push(e);
  }
  const meshes = [], left = [];
  for (const b of buckets.values()) {
    if (b.list.length < 2 && !b.pk) { left.push(...b.list.map(e => e.o)); continue; }
    const keepColor = !b.pk && b.mat.vertexColors;
    const geos = b.list.map(({ o, matrix }) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && !(a === 'uv' && b.mat.map) && !(a === 'color' && keepColor)) g.deleteAttribute(a);
      g.applyMatrix4(matrix);
      if (b.pk) { // this part's colour on every vertex
        const c = o.material.color, n = g.attributes.position.count, arr = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      }
      return g;
    });
    const merged = mergeGeometries(geos);
    geos.forEach(g => g.dispose());
    if (!merged) { left.push(...b.list.map(e => e.o)); continue; }
    const mesh = new THREE.Mesh(merged, b.pk ? paletteMat(b.pk, b.mat) : (MAT_KEYS.get(matKey(b.mat)) || b.mat));
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    mesh.userData.merged = b.list.map(e => e.o);
    meshes.push(mesh);
  }
  return { meshes, left };
}

/**
 * Merge a model's parts that look the same (same material, same shadows, same cutaway flag) into one
 * mesh each. A sofa is ~8 boxes but only 3 colours: 3 draw calls instead of 8, times every pass
 * (shadow, colour, outline). With `palette`, all the plain colours become a single mesh.
 */
export function mergeStatic(g, palette = false) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const byFlag = new Map();
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || o.children.length || Array.isArray(o.material)) return;
    const flags = Object.keys(o.userData);
    if (flags.some(f => f !== 'upper' && f !== 'cutcap')) return;
    for (let p = o.parent; p && p !== g; p = p.parent) if (Object.keys(p.userData).length) return;
    const flag = o.userData.upper ? 'upper' : o.userData.cutcap ? 'cutcap' : flags.length ? 'x' : '';
    if (flag === 'x') return; // (e.g. upper: false)
    if (!byFlag.has(flag)) byFlag.set(flag, []);
    byFlag.get(flag).push({ o, matrix: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) });
  });
  for (const [flag, list] of byFlag) {
    for (const m of mergeMeshes(list, palette).meshes) {
      for (const o of m.userData.merged) o.parent.remove(o);
      delete m.userData.merged;
      if (flag) m.userData[flag] = true;
      g.add(m);
    }
  }
  return g;
}

/** Draw everything directly in a group as one mesh (per shadow setting), colours and all. For things that move as one: a head, a paw. */
export function fuse(g) {
  const parts = g.children.filter(o => o.isMesh && o.visible && !o.isSkinnedMesh);
  const { meshes, left } = mergeMeshes(parts.map(o => { o.updateMatrix(); return { o, matrix: o.matrix }; }), true);
  for (const o of parts) if (!left.includes(o)) g.remove(o);
  for (const m of meshes) { delete m.userData.merged; g.add(m); }
}

/** A fully grown plant: its leaves, and the bits that only show when it's ready. */
function plantModel(crop) {
  const c = CROPS[crop], leaves = new THREE.Group(), fruit = new THREE.Group();
  if (crop === 'moon') {
    for (const [x, z, h, r] of [[0, 0, 0.42, 0.17], [0.16, 0.1, 0.26, 0.11], [-0.15, 0.08, 0.31, 0.12], [0.02, -0.17, 0.2, 0.1]]) {
      cyl(leaves, r * 0.3, r * 0.4, h, c.leaf, x, h / 2, z, 8);
      const cap = blob(leaves, r, '#6f5aa8', x, h, z, 1); cap.scale.y = 0.6;
      blob(fruit, r * 0.35, c.fruit, x + r * 0.5, h + r * 0.45, z + r * 0.3);
    }
  } else if (crop === 'cactus') {
    cyl(leaves, 0.09, 0.11, 0.55, c.leaf, 0, 0.28, 0, 8); blob(leaves, 0.09, c.leaf, 0, 0.55, 0);
    for (const s of [-1, 1]) { cyl(leaves, 0.05, 0.05, 0.16, c.leaf, s * 0.13, 0.3, 0, 6).rotation.z = s * 1.57; cyl(leaves, 0.05, 0.05, 0.2, c.leaf, s * 0.2, 0.4, 0, 6); }
    for (const [x, y] of [[0, 0.64], [-0.2, 0.52], [0.2, 0.52], [0.05, 0.45]]) blob(fruit, 0.05, c.fruit, x, y, 0.03);
  } else if (crop === 'sunflower') {
    for (const [x, z, h] of [[0, 0, 0.7], [0.14, 0.08, 0.55], [-0.13, 0.06, 0.6]]) {
      cyl(leaves, 0.02, 0.025, h, '#5a7a35', x, h / 2, z, 6); const l = blob(leaves, 0.07, c.leaf, x + 0.06, h * 0.5, z); l.scale.y = 0.4;
      const d = cyl(fruit, 0.11, 0.11, 0.03, c.fruit, x, h, z + 0.02, 12); d.rotation.x = 1.3; const m = cyl(fruit, 0.05, 0.05, 0.035, '#6b4423', x, h + 0.005, z + 0.035, 10); m.rotation.x = 1.3;
    }
  } else if (crop === 'giggle') { // (cannabis: tiers of seven-fingered fan leaves round a stalk, fat clumpy buds)
    cyl(leaves, 0.015, 0.032, 0.72, '#5a7a35', 0, 0.36, 0, 6);
    const fan = (h, a, len, tilt) => {
      const f = new THREE.Group(); f.rotation.order = 'YXZ'; f.position.set(Math.sin(a) * 0.03, h, Math.cos(a) * 0.03); f.rotation.set(tilt, a, 0); leaves.add(f);
      for (let k = -3; k <= 3; k++) {
        const l = new THREE.Group(); l.rotation.order = 'YXZ'; l.rotation.set(Math.abs(k) * 0.1, k * 0.4, 0); f.add(l);
        const n = len * (1 - Math.abs(k) * 0.16), m = blob(l, 1, k % 2 ? c.leaf : '#5f9e35', 0, 0, n * 0.55); m.scale.set(n * 0.2, 0.01, n * 0.52);
      }
    };
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) fan(0.1 + i * 0.12, i * 1.05 + j * 2.09, 0.27 - i * 0.04, -0.15 - i * 0.12);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const bud = (x, y, z, s, tall) => { // (a clump of little nuggets, fat at the bottom, with orange hairs)
      for (let i = 0; i < 14; i++) {
        const t = i / 13, r = s * (1 - t * 0.6), a = rnd() * 6.3;
        blob(fruit, s * (0.62 - t * 0.25), i % 3 ? c.fruit : '#a9c95a', x + Math.sin(a) * r * 0.55, y + t * s * tall, z + Math.cos(a) * r * 0.55, 1);
      }
      for (let i = 0; i < 8; i++) { const a = rnd() * 6.3, t = rnd(); blob(fruit, s * 0.14, '#d9893a', x + Math.sin(a) * s * 0.75, y + t * s * tall * 0.9, z + Math.cos(a) * s * 0.75); }
    };
    bud(0, 0.66, 0, 0.06, 2.6);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; bud(Math.sin(a) * 0.11, 0.34 + (i % 2) * 0.12, Math.cos(a) * 0.11, 0.04, 2); }
  } else if (crop === 'pumpkin') {
    for (let i = 0; i < 5; i++) { const a = i * 1.26; const l = blob(leaves, 0.15, c.leaf, Math.sin(a) * 0.22, 0.12, Math.cos(a) * 0.22); l.scale.y = 0.5; }
    const p = blob(fruit, 0.22, c.fruit, 0, 0.2, 0.05, 1); p.scale.y = 0.8;
    cyl(fruit, 0.025, 0.035, 0.1, '#5a6b2a', 0, 0.4, 0.05, 6);
  } else {
    cyl(leaves, 0.02, 0.03, 0.6, '#5a7a35', 0, 0.3, 0, 6);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.2 - i * 0.02; const l = blob(leaves, 0.13 - i * 0.008, c.leaf, Math.sin(a) * r, 0.14 + i * 0.09, Math.cos(a) * r); l.scale.y = 0.6; }
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + 1; blob(fruit, c.legal ? 0.05 : 0.065, c.fruit, Math.sin(a) * 0.2, 0.2 + i * 0.09, Math.cos(a) * 0.2); }
  }
  return { leaves: mergeStatic(leaves), fruit: mergeStatic(fruit) };
}
/** Deluxe furniture: a gold band round its foot. */
const GOLD = toon({ color: '#d9a93b' });
function goldTrim(g) {
  const bb = new THREE.Box3().setFromObject(g); if (bb.isEmpty()) return;
  const sx = bb.max.x - bb.min.x, sz = bb.max.z - bb.min.z, cx = (bb.max.x + bb.min.x) / 2, cz = (bb.max.z + bb.min.z) / 2, t = 0.035;
  for (const [y, hgt] of [[bb.min.y + 0.04, 0.07]]) {
    for (const [w, d, x, z] of [[sx + t, t, cx, bb.min.z], [sx + t, t, cx, bb.max.z], [t, sz + t, bb.min.x, cz], [t, sz + t, bb.max.x, cz]]) {
      const m = new THREE.Mesh(unitBox, GOLD); m.scale.set(w, hgt, d); m.position.set(x, y, z); g.add(m);
    }
  }
}
export function buildModel(type, fin = 1, paint = '', under = '') {
  const g = new THREE.Group();
  pieceColor = (WALL_FINISHES[fin] || WALL_FINISHES[1]).color;
  try { BUILDERS[type]?.(g, CATALOG[type]); } finally { pieceColor = WALL_CREAM; }
  const tintBy = CATALOG[type].tintBy;
  if (tintBy) { // parts in the colour of what it's in (userData.tint: how much lighter or darker): the wall (fin), or the floor under it
    const base = new THREE.Color(tintBy === 'wall' ? (WALL_FINISHES[fin] || WALL_FINISHES[1]).color : (FLOOR_COLORS[under] || FLOOR_COLORS.f)[0]);
    if (tintBy === 'floor') base.lerp(new THREE.Color('#6e6253'), 0.3); // (gone grey and dull with rot)
    g.traverse(o => { if (!o.isMesh || !o.userData.tint) return; o.material = mat('#' + base.clone().multiplyScalar(o.userData.tint).getHexString()); delete o.userData.tint; });
  }
  if (paint && paintable(CATALOG[type])) repaint(g, paint);
  if (CATALOG[type].hung && !CATALOG[type].lowhung) g.traverse(o => { if (o.isMesh) o.userData.upper = true; }); // comes and goes with the wall it's on (lowhung: below the cut, so it stays)
  standOffWall(g, CATALOG[type]);
  if (CATALOG[type].row) g.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) o.material = rowMat(o.material); });
  return g;
}
/**
 * Things made to stand in a row (counters, the bar): their outline isn't smoothed round the corners. Smoothed, each
 * one's end pushed its line up past the top of the next, a line across the worktop at every join; unsmoothed, the
 * row reads as one worktop (see outline.js).
 */
const rowMats = new Map();
function rowMat(m) {
  if (m.userData.outlineParameters?.smooth === false || m.userData.outlineParameters?.visible === false) return m;
  if (!rowMats.has(m)) {
    const c = m.clone();
    if (Object.hasOwn(m, 'onBeforeCompile')) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; }
    c.userData.outlineParameters = { ...m.userData.outlineParameters, smooth: false };
    rowMats.set(m, c);
  }
  return rowMats.get(m);
}
/** Can you pick its colour? Furniture and things, not doors and windows (they take the wall's), trees, plants or junk. */
export const paintable = (def) => !!def && !def.opening && !def.spin && !def.grow && !def.left && !def.junk && !def.stairs && def.cat !== 'retired';
/** The colours on offer (muted, like the rest of the house); any other colour can be picked too. */
export const PAINTS = ['#b8473a', '#d9823b', '#e2b84a', '#8a9a4a', '#4f7a5a', '#3f7a86', '#3d5a8a', '#6b4f8a', '#c46b8a', '#e9d9bd', '#f4f1ea', '#8a6a4a', '#5a5a60', '#2a2a2e'];
const PAINT_RE = /^#[0-9a-f]{6}$/;
const paintMats = new Map();
/**
 * Paint a model: its main colour (the one covering the most of it) becomes `hex`, and the shades of that colour
 * (a sofa's darker arms, lighter cushions) the same shades of the new one. Wood legs, metal, glass and anything
 * that glows keep theirs.
 */
function repaint(g, hex) {
  const plain = (m) => m && !Array.isArray(m) && m.color && !m.map && !customShader(m) && !(m.transparent || m.opacity < 1) && !(m.emissive && m.emissive.getHex() !== 0);
  const area = new Map(), bb = new THREE.Box3(), sz = new THREE.Vector3();
  g.updateMatrixWorld(true);
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !plain(o.material)) return;
    bb.setFromObject(o).getSize(sz);
    const k = o.material.color.getHex();
    area.set(k, (area.get(k) || 0) + sz.x * sz.y + sz.y * sz.z + sz.x * sz.z);
  });
  if (!area.size) return;
  const main = [...area].sort((a, b) => b[1] - a[1])[0][0];
  const m0 = new THREE.Color(main).getHSL({}), to = new THREE.Color(hex).getHSL({}), c = new THREE.Color();
  const near = (h) => { const d = Math.abs(h.h - m0.h); return Math.min(d, 1 - d); };
  const family = (h) => m0.s < 0.15 ? h.s < 0.15 && Math.abs(h.l - m0.l) < 0.2 : h.s >= 0.15 && near(h) < 0.04 && Math.abs(h.s - m0.s) < 0.3;
  const clamp = (v) => Math.min(0.97, Math.max(0.03, v));
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !plain(o.material)) return;
    const k = o.material.color.getHex(), h = o.material.color.getHSL({});
    if (k !== main && !family(h)) return;
    c.setHSL(to.h, clamp(to.s + (h.s - m0.s) * (to.s > 0.1 ? 1 : 0)), clamp(to.l + (h.l - m0.l)));
    const key = o.material.uuid + c.getHex();
    if (!paintMats.has(key)) { const m = o.material.clone(); m.color.copy(c); paintMats.set(key, m); }
    o.material = paintMats.get(key);
  });
}
/** Things go against the wall, not into it: whatever stands taller than a cut-down wall (or hangs on one) and reaches
 *  back past the wall's face is moved forward, just clear of it (never past the front of its own tiles). */
function standOffWall(g, def) {
  if (def.opening || def.ceiling || def.spin || def.stairs || def.lowhung) return; // (lowhung: drawn right on the wall, both faces)
  const face = -def.d / 2 + WALL_T / 2, bb = new THREE.Box3();
  let back = Infinity, front = -Infinity;
  g.updateMatrixWorld(true);
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    bb.setFromObject(o); front = Math.max(front, bb.max.z);
    if (def.hung || bb.max.y > WALL_H + 0.04) back = Math.min(back, bb.min.z);
  });
  const shift = Math.min(face + 0.01 - back, 0.09, def.d / 2 + 0.02 - front);
  if (shift > 0.002) for (const c of g.children) c.position.z += shift;
}

/** The wall edge a door/window sits in: the edge behind its tile (it faces out of the wall, like furniture against one). */
export function openingEdge(x, z, face) {
  return { S: ['h', x, z], N: ['h', x, z + 1], E: ['v', x, z], W: ['v', x + 1, z] }[face];
}

/** Every wall edge it takes up (a double door is two wide). */
function openingEdges(type, x, z, face) {
  const { w, d } = footprint(type, face), out = [];
  for (let i = 0; i < Math.max(w, d); i++) out.push(openingEdge(x + (w > 1 ? i : 0), z + (d > 1 ? i : 0), face));
  return out;
}
/** The edges where a wall would run into the middle of a double door. */
function acrossOpening(edges) {
  return edges.slice(1).flatMap(([o, x, z]) => (o === 'h' ? [['v', x, z - 1], ['v', x, z]] : [['h', x - 1, z], ['h', x, z]]));
}

/** World footprint size of a type for a facing. */
export function footprint(type, face) {
  const def = CATALOG[type];
  const sideways = face === 'E' || face === 'W';
  return sideways ? { w: def.d, d: def.w } : { w: def.w, d: def.d };
}

// ---------------------------------------------------------------------------
// The live world: floor tiles, walls and placed items
// ---------------------------------------------------------------------------
const FLOOR_COLORS = {
  g: ['#8fa556', '#93a95a', '#8aa052'],
  p: ['#d6c6a4', '#cfbf9c'],
  f: ['#c47b45', '#bd7440'],
  t: ['#efe5d1', '#9c8a7a'],
  w: ['#9b8fbf', '#958ab9'],
  x: ['#7a6048', '#6b5440', '#836852'],
  o: ['#83984d', '#879c51', '#7f944a'], // (land you could buy: a shade darker than your own, lighter than the neighbourhood: see scenery.js GROUND)
  l: ['#d9cf9f', '#d3c998'],
  c: ['#b4b4ae', '#aeaea8'],
  k: ['#f2efe8'],
  h: ['#b5733f', '#ad6c3a'],
  m: ['#f1ede6', '#ebe7df', '#f4f1ec'],
  a: ['#e3c99c', '#dcc294'], d: ['#6b4430', '#644029'], r: ['#9c3f27', '#953a23'], e: ['#a9a196', '#a39b90'], n: ['#8a6a4c', '#7f6247'], b: ['#b9794a'],
};
// Tints for painted textures (they carry their own colour): mostly white, with a little variation
const PLANKS = new Set(['a', 'd', 'r', 'e', 'n']); // (boards: every other row a touch different)
const PAINT_TEX = { g: 'grass', o: 'grass', f: 'wood', x: 'wood', t: 'tile', p: 'path', w: 'carpet',
  a: 'oak', d: 'walnut', r: 'cherry', e: 'driftwood', n: 'reclaimed', b: 'herringbone' };
const PAINT_TINT = {
  g: ['#fbfdf0'], o: ['#ece6c4'], f: ['#f2e6dc', '#ebdfd4'],
  x: ['#8f7d6c', '#7d6d5f', '#988573'], t: ['#ffffff', '#a89a8d'], p: ['#ffffff', '#f6f2ea'], w: ['#ffffff', '#f7f4fa'],
  a: ['#f6eee6', '#efe6dd'], d: ['#f2e6dc', '#ebdfd4'], r: ['#f2e6dc', '#ebdfd4'], e: ['#f4f0ec', '#ece8e3'], n: ['#f2eae2', '#e9e0d7'], b: ['#f4ece4'],
};
/** What a wall can be finished in: the value stored on its edge (1-9, then a-z). price = per metre to paint it; wreck = only
 *  turns up in run-down houses (counts as something to fix, and isn't in the build menu). */
export const WALL_FINISHES = [null,
  { name: 'Plaster', color: '#efe2c6', price: 5 },
  { name: 'Brick', color: '#b8664a', price: 14 },
  { name: 'Wood panelling', color: '#a8774f', price: 16 },
  { name: 'Sage paint', color: '#a3b894', price: 8 },
  { name: 'Navy paint', color: '#4f6188', price: 8 },
  { name: 'Blush paint', color: '#e8b4a6', price: 8 },
  { name: 'Marble', color: '#f4f1ea', price: 34 },
  { name: 'Black lacquer', color: '#3b3a42', price: 24 },
  { name: 'Damp and mould', color: '#9d9a72', price: 0, wreck: true },
  // garden ones: drawn with the wall tool like any wall, but low (low = their height), and nothing hangs on them
  { name: 'Garden fence', color: '#9a6a42', price: 6, low: 0.95, model: 'fence' },
  { name: 'Low brick wall', color: '#a85a42', price: 12, low: 0.6, model: 'gardenwall' },
];
/** Is this finish a low garden one (a fence or a low wall)? */
export const isLow = (fin) => !!WALL_FINISHES[fin]?.low;
export const DAMP = 9;
// Walls are full height (WALL_FULL) seen from outside; inside, the ones in the way drop to the cutaway height (WALL_H)
const WALL_H = 0.8, WALL_T = 0.16, WALL_FULL = 2.3, DOOR_H = 1.8;
const ROOF_SLOPE = 0.62, ROOF_MAX = 3.4, EAVE = 0.35, ROOF_LIFT = 0.25; // (lifted clear of the wall caps)
/** Roof choices, picked in build mode (🏠 Roof) and saved with the house as layout.roof = { s, c }. */
export const ROOF_STYLES = [
  { id: 'hip', name: 'Hip', icon: '🏠' },
  { id: 'gable', name: 'Gable', icon: '⛺' },
  { id: 'flat', name: 'Flat', icon: '🏢' },
];
export const ROOF_COLORS = [['#a9584a', 'Terracotta'], ['#5d6673', 'Slate'], ['#4f6b47', 'Moss'], ['#3b3838', 'Charcoal'], ['#8c6a48', 'Cedar'], ['#3f6b8f', 'Blue']];
export function sanitizeRoof(r) {
  if (!r || typeof r !== 'object') return null;
  const s = ROOF_STYLES.some(t => t.id === r.s) ? r.s : 'hip', c = Math.min(ROOF_COLORS.length - 1, Math.max(0, r.c | 0));
  return s === 'hip' && !c ? null : { s, c };
}
/** Roof tiles: rows of shingles along the slope (they follow the height, so they run parallel to the eaves), staggered joints. */
function roofMaterial() {
  const m = toon({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoofPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRoofPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoofPos;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float row = vRoofPos.y * 4.2;
        float edge = smoothstep(0.78, 0.9, fract(row));                     // the shadow line under each course
        float joint = step(0.93, fract((vRoofPos.x + vRoofPos.z) * 1.6 + floor(row) * 0.5)) * step(fract(row), 0.78);
        float wobble = fract(sin(dot(floor(vec2(row, (vRoofPos.x + vRoofPos.z) * 1.6 + floor(row) * 0.5)), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= (1.0 - edge * 0.22) * (1.0 - joint * 0.12) * (0.94 + wobble * 0.1);`);
  };
  return m;
}
const FLOOR_SHADE = 0.3; // how dark the soft shadows on indoor floors get (see _floorShade)
const INDOOR = new Set(['f', 't', 'w', 'x', 'l', 'c', 'k', 'h', 'm', 'a', 'd', 'r', 'e', 'n', 'b']); // floors get a roof; grass, paths and unowned land don't
const floorGeo = new THREE.BoxGeometry(1, 0.1, 1);
// Ground-floor tiles only ever show their top (the sides sit against the next tile or the ground): just that face,
// 2 triangles instead of 12 (there are ~2500 of them)
const floorTopGeo = (() => {
  const g = floorGeo.clone(), top = g.groups[2]; // (a box's faces: +x, -x, +y, -y, +z, -z)
  g.setIndex(Array.from(g.index.array.slice(top.start, top.start + top.count))); g.clearGroups();
  return g;
})();
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const hitMat = noOutline(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));

export class World {
  constructor(scene) {
    this.scene = scene;
    // One entry per floor (0 = ground). tiles/walls/openings/blocked below always mean the floor in
    // this.lv, so everything that walks, places or builds works on whichever floor it's set to.
    this.levels = [this._newLevel(BASE_LAYOUT.tiles.map(r => r.split('')))];
    this.lv = 0;
    this.items = new Map();          // uid -> resolved item
    this.tileGroup = this.levels[0].group;
    this.roofGroup = new THREE.Group();
    scene.add(this.roofGroup);
    // All furniture on a floor, drawn as one mesh per material (see _rebatch); one group per floor
    this.batches = [];
    this.batchQueued = false;
    this.view = { cut: false, sx: 0, sz: 0, level: 0 }; // walls/roof state (see setView)
    this.rev = 0;
    this.meta = null;
    this.roof = null; // { s: style, c: colour index }, null = terracotta hip
    this.isFree = (x, z) => x >= 0 && z >= 0 && x < W && z < H && !this.blocked[z * W + x]; // (a whole tile: nothing on any of it)
    // Walking goes on a grid of half tiles, so you can squeeze past something that's been nudged half a tile over
    this.isFreeFine = (x, z) => x >= 0 && z >= 0 && x < W * 2 && z < H * 2 && !this.levels[this.lv].fine?.[z * W * 2 + x];
    this.canStepFine = (ax, az, bx, bz) => {
      const [tax, taz, tbx, tbz] = [ax >> 1, az >> 1, bx >> 1, bz >> 1];
      return (tax === tbx && taz === tbz) || this.canStep(tax, taz, tbx, tbz);
    };
    /** Can you step from one tile to a neighbouring one (incl. diagonals) without going through a wall? */
    this.canStep = (ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az;
      if (!dx || !dz) return !this.wallBetween(ax, az, bx, bz);
      // diagonal: every wall around the shared corner blocks it
      return !this.wallBetween(ax, az, bx, az) && !this.wallBetween(ax, az, ax, bz)
        && !this.wallBetween(bx, az, bx, bz) && !this.wallBetween(ax, bz, bx, bz);
    };
  }

  // ----- floors -----
  get tiles() { return this.levels[this.lv].tiles; }
  set tiles(v) { this.levels[this.lv].tiles = v; }
  get walls() { return this.levels[this.lv].walls; }
  set walls(v) { this.levels[this.lv].walls = v; }
  get openings() { return this.levels[this.lv].openings; }
  get blocked() { return this.levels[this.lv].blocked; }
  _newLevel(tiles, walls) {
    const group = new THREE.Group();
    this.scene.add(group);
    return { tiles: tiles || Array.from({ length: H }, () => Array(W).fill('.')), walls: walls || emptyWalls(W, H),
      openings: new Map(), blocked: new Uint8Array(W * H), fine: new Uint8Array(W * H * 4), group, wallParts: [] };
  }
  /** Make sure floor l exists (an empty one: no floor tiles, no walls). */
  ensureLevel(l) {
    if (l < 0 || l >= MAX_LEVELS) return false;
    while (this.levels.length <= l) this.levels.push(this._newLevel());
    return true;
  }
  /** Run fn with this.lv set to floor l, then put it back. */
  onLevel(l, fn) {
    const prev = this.lv;
    this.lv = Math.min(Math.max(0, l | 0), this.levels.length - 1);
    try { return fn(); } finally { this.lv = prev; }
  }
  /** Which floor a world height is on. */
  levelAt(y) { return Math.min(this.levels.length - 1, Math.max(0, Math.round(y / LEVEL_H))); }
  /** Tiles above stairs on floor l - 1 have no floor (you'd hit your head). */
  isHole(l, x, z) {
    if (!l) return false;
    for (const it of this.items.values()) if (it.def.stairs && (it.l || 0) === l - 1 && x >= it.x && x < it.x + it.w && z >= it.z && z < it.z + it.d) return true;
    return false;
  }
  /** Is there floor to stand on at (x, z) on floor l? */
  hasFloor(l, x, z) {
    const c = this.levels[l]?.tiles[z]?.[x];
    return c !== undefined && (l === 0 || (c !== '.' && !this.isHole(l, x, z)));
  }

  // ----- layout -----
  setLayout(layout) {
    this.lightChanged(); // (rooms, windows and lamps: see updateLight)
    for (const uid of [...this.items.keys()]) this._removeGroup(uid);
    this.items.clear();
    for (const lvl of this.levels.slice(1)) { this.scene.remove(lvl.group); }
    this.levels.length = 1; this.lv = 0;
    this.tiles = layout.tiles.map(r => r.split(''));
    this.walls = wallsFromStrings(layout.walls, W, H) || emptyWalls(W, H);
    for (const f of layout.floors || []) this.levels.push(this._newLevel(f.tiles.map(r => r.split('')), wallsFromStrings(f.walls, W, H) || emptyWalls(W, H)));
    this.rev = layout.rev || 0;
    this.meta = layout.meta || null;
    this.roof = sanitizeRoof(layout.roof);
    for (const p of layout.items) this._add(p);
    this._rebuildOpenings();
    this.rebuildBlocking();
    this.rebuildTiles();
  }
  getLayout() {
    // trailing floors with nothing on them aren't worth saving
    let top = this.levels.length - 1;
    while (top > 0 && !this.levels[top].tiles.some(r => r.some(c => c !== '.')) && ![...this.levels[top].walls.h, ...this.levels[top].walls.v].some(Boolean)
      && ![...this.items.values()].some(it => (it.l || 0) === top)) top--;
    const g = this.levels[0];
    return {
      v: 2, rev: this.rev, meta: this.meta,
      tiles: g.tiles.map(r => r.join('')),
      walls: wallsToStrings(g.walls, W, H),
      items: [...this.items.values()].map(({ uid, type, x, z, face, l, g, b, h, k, lk, dx }) => ({ uid, type, x, z, face, ...(dx ? { dx } : {}), ...(h ? { h } : {}), ...(k ? { k } : {}), ...(lk ? { lk } : {}), ...(l ? { l } : {}), ...(g ? { g } : {}), ...(b ? { b } : {}) })),
      ...(top > 0 ? { floors: this.levels.slice(1, top + 1).map(f => ({ tiles: f.tiles.map(r => r.join('')), walls: wallsToStrings(f.walls, W, H) })) } : {}),
      ...(this.roof ? { roof: this.roof } : {}),
    };
  }
  /** Change the roof's style and/or colour. False if nothing changed. */
  setRoof(r) {
    const next = sanitizeRoof({ ...(this.roof || { s: 'hip', c: 0 }), ...r });
    if (JSON.stringify(next) === JSON.stringify(this.roof)) return false;
    this.roof = next; this._buildRoofs();
    return true;
  }

  /** Add or replace an item. */
  /** Plants get bigger (and show their fruit when they're ready). */
  growPlants(now = Date.now()) {
    for (const it of this.items.values()) {
      if (!it.g) continue;
      const f = grown(it.g, now);
      it.plant.scale.setScalar(0.2 + 0.8 * f);
      it.plant.userData.fruit.visible = f >= 1;
    }
  }
  putItem(p) {
    const old = this.items.get(p.uid), was = old?.def.opening;
    if (p.g === undefined && old?.g && old.type === p.type) p.g = old.g; // moving a pot moves the plant
    if (!p.b && old?.b && old.type === p.type) p.b = old.b;
    if (p.k === undefined && old?.k && old.type === p.type) p.k = old.k; // (moving it doesn't change its colour; k: '' does)
    if (p.lk === undefined && old?.lk && old.type === p.type) p.lk = old.lk; // (nor its lock; lk: 0 takes it off)
    if (this.items.has(p.uid)) this._removeGroup(p.uid);
    this._add(p);
    this.rebuildBlocking();
    if (was || CATALOG[p.type].opening || CATALOG[p.type].stairs) { this._rebuildOpenings(); this.rebuildTiles(); }
  }
  removeItem(uid) {
    const it = this.items.get(uid);
    if (!it) return;
    this._removeGroup(uid);
    this.items.delete(uid);
    this.rebuildBlocking();
    if (it.def.opening || it.def.stairs) { this._rebuildOpenings(); this.rebuildTiles(); }
  }
  _rebuildOpenings() {
    for (const lvl of this.levels) lvl.openings.clear();
    for (const it of this.items.values()) {
      if (!it.def.opening) continue;
      for (const [o, x, z] of openingEdges(it.type, it.x, it.z, it.face)) this.levels[it.l || 0]?.openings.set(`${o}:${x}:${z}`, { kind: it.def.opening, uid: it.uid });
    }
  }
  openingAt(o, x, z) { return this.openings.get(`${o}:${x}:${z}`) || null; }
  tileAt(x, z) { return this.tiles[z]?.[x]; }
  setTile(x, z, c) {
    this.lightChanged(); // (rooms, windows and lamps: see updateLight)
    if (!this.tiles[z] || this.tiles[z][x] === undefined) return;
    this.tiles[z][x] = c;
    this.rebuildTiles();
    this.rebuildBlocking();
  }

  // ----- walls (on grid lines, see walls.js) -----
  /** 'h' = along the top edge of tile (x, z); 'v' = along the left edge of tile (x, z). */
  hasWall(o, x, z) {
    if (o === 'h') return x >= 0 && x < W && z >= 0 && z <= H && !!this.walls.h[z * W + x];
    return x >= 0 && x <= W && z >= 0 && z < H && !!this.walls.v[z * (W + 1) + x];
  }
  /** Is there a wall in the way between two neighbouring tiles? (A door isn't in the way.) */
  wallBetween(ax, az, bx, bz) {
    if (!wallBetween(this.walls, W, H, ax, az, bx, bz)) return false;
    if (!this.openings.size) return true;
    const e = ax === bx ? ['h', ax, Math.max(az, bz)] : ['v', Math.max(ax, bx), az];
    const op = this.openingAt(...e);
    if (op?.kind !== 'door') return true;
    const lk = this.items.get(op.uid)?.lk; // a locked door is a wall to anyone without a key (see lockedOut)
    return !!lk && !!this.lockedOut?.(lk);
  }
  /** The two tiles a wall segment separates. */
  wallSides(o, x, z) { return o === 'h' ? [[x, z - 1], [x, z]] : [[x - 1, z], [x, z]]; }
  /** You can build a wall next to land you own, but not through the middle of a piece of furniture. */
  canSetWall(o, x, z) {
    if (o === 'h' ? (x < 0 || x >= W || z < 0 || z > H) : (x < 0 || x > W || z < 0 || z >= H)) return false;
    const [a, b] = this.wallSides(o, x, z);
    if (!this.owns(...a) && !this.owns(...b)) return false;
    for (const it of this.items.values()) {
      if ((it.l || 0) !== this.lv) continue;
      const [x0, z0, x1, z1] = halfSpan(it.x, it.z, it.w, it.d, it.h);
      if (o === 'v' ? x0 < x * 2 && x1 > x * 2 && z0 < z * 2 + 2 && z1 > z * 2 : z0 < z * 2 && z1 > z * 2 && x0 < x * 2 + 2 && x1 > x * 2) return false;
      if (it.def.opening && acrossOpening(openingEdges(it.type, it.x, it.z, it.face)).some(e => e[0] === o && e[1] === x && e[2] === z)) return false;
    }
    return true;
  }
  /** on: a finish (see WALL_FINISHES; true = plain plaster) or falsy to knock it down. */
  setWall(o, x, z, on) {
    this.lightChanged(); // (rooms, windows and lamps: see updateLight)
    const v = on ? Math.min(WALL_FINISHES.length - 1, Math.max(1, on === true ? 1 : on | 0)) : 0;
    if (o === 'h') this.walls.h[z * W + x] = v; else this.walls.v[z * (W + 1) + x] = v;
  }
  /** The finish of the wall on an edge (0 = no wall). */
  wallFinish(o, x, z) {
    if (o === 'h') return x >= 0 && x < W && z >= 0 && z <= H ? this.walls.h[z * W + x] : 0;
    return x >= 0 && x <= W && z >= 0 && z < H ? this.walls.v[z * (W + 1) + x] : 0;
  }
  /** Is a point (world coords) closer than r to any wall? */
  nearWall(wx, wz, r) {
    const fx = wx + W / 2, fz = wz + H / 2, cx = Math.floor(fx), cz = Math.floor(fz), rr = r + WALL_T / 2;
    for (let z = cz - 1; z <= cz + 2; z++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (this.hasWall('h', x, z) && this.openingAt('h', x, z)?.kind !== 'door' && Math.abs(fz - z) < rr && fx > x - rr && fx < x + 1 + rr) return true;
    }
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 2; x++) {
      if (this.hasWall('v', x, z) && this.openingAt('v', x, z)?.kind !== 'door' && Math.abs(fx - x) < rr && fz > z - rr && fz < z + 1 + rr) return true;
    }
    return false;
  }
  /** Can the avatar use this item from that tile? (not if there's a wall in between) */
  canUseFrom(it, tx, tz) {
    const cx = Math.min(Math.max(tx, it.x), it.x + it.w - 1), cz = Math.min(Math.max(tz, it.z), it.z + it.d - 1);
    return Math.abs(tx - cx) + Math.abs(tz - cz) !== 1 || !this.wallBetween(tx, tz, cx, cz);
  }

  // ----- queries -----
  /** Half tiles covered by blocking items (optionally ignoring one uid): (W * 2) x (H * 2). */
  _occupied(ignoreUid) {
    const occ = new Uint8Array(W * H * 4), W2 = W * 2;
    for (const it of this.items.values()) {
      if (it.uid === ignoreUid || !it.def.block || (it.l || 0) !== this.lv) continue;
      const [x0, z0, x1, z1] = halfSpan(it.x, it.z, it.w, it.d, it.h);
      for (let z = z0; z < Math.min(z1, H * 2); z++) for (let x = x0; x < Math.min(x1, W2); x++) occ[z * W2 + x] = 1;
    }
    return occ;
  }
  /** Where along its wall something hung covers, in half tiles: [wall line, from, to]. */
  _hungSpan(it) {
    const [o, ex, ez] = openingEdge(it.x, it.z, it.face), h = it.h | 0;
    return o === 'h' ? [`h${ez}`, ex * 2 + (h & 1), ex * 2 + (h & 1) + it.w * 2] : [`v${ex}`, ez * 2 + ((h >> 1) & 1), ez * 2 + ((h >> 1) & 1) + it.d * 2];
  }
  /** Whatever's hanging on this bit of wall (a picture, a dartboard), if anything. */
  hungAt(l, o, ex, ez, ignoreUid, span = null) {
    const [key, a, b] = span || (o === 'h' ? [`h${ez}`, ex * 2, ex * 2 + 2] : [`v${ex}`, ez * 2, ez * 2 + 2]);
    for (const it of this.items.values()) {
      if (!it.def.hung || it.uid === ignoreUid || (it.l || 0) !== l) continue;
      const [k2, a2, b2] = this._hungSpan(it);
      if (k2 === key && a2 < b && b2 > a) return it;
    }
    return null;
  }
  canPlace(type, x, z, face, ignoreUid, h = 0) {
    const { w, d } = footprint(type, face);
    const def = CATALOG[type];
    h &= halfMask(type, face);
    const hx = h & 1, hz = (h >> 1) & 1, tw = w + hx, td = d + hz; // (the tiles it touches: one more where it's nudged half over)
    if (x < 0 || z < 0 || x + tw > W || z + td > H) return false;
    if (def.opening) {
      // needs a wall behind it that doesn't already have a door or window in it
      const edges = openingEdges(type, x, z, face);
      return this.owns(x, z) && this.owns(x + w - 1, z + d - 1) && !acrossOpening(edges).some(e => this.hasWall(...e)) && edges.every(e => {
        const there = this.openingAt(...e);
        return this.hasWall(...e) && isLow(this.wallFinish(...e)) === !!def.gate && (!there || there.uid === ignoreUid); // (gates go in fences, doors and windows in walls)
      });
    }
    if (def.hung) {
      const [o, ex, ez] = openingEdge(x, z, face);
      for (let k = 0; k < (o === 'h' ? tw : td); k++) { // needs a wall all along where it hangs
        const e = o === 'h' ? ['h', ex + k, ez] : ['v', ex, ez + k];
        if (!this.hasWall(...e) || isLow(this.wallFinish(...e)) || this.openingAt(...e)) return false;
      }
      if (this.hungAt(this.lv, o, ex, ez, ignoreUid, this._hungSpan({ x, z, face, w, d, h }))) return false; // and one picture per bit of wall, not a stack of them
    }
    if (def.stairs && this.lv >= MAX_LEVELS - 1) return false; // nowhere left to go up to
    if (def.block) {
      const occ = this._occupied(ignoreUid), [x0, z0, x1, z1] = halfSpan(x, z, w, d, h);
      for (let zz = z0; zz < z1; zz++) for (let xx = x0; xx < x1; xx++) if (occ[zz * W * 2 + xx]) return false;
    }
    for (let zz = z; zz < z + td; zz++) for (let xx = x; xx < x + tw; xx++) {
      if (this.tiles[zz][xx] === 'o' || !this.hasFloor(this.lv, xx, zz)) return false;
      // no walls running through the middle of it
      if (xx > x && this.wallBetween(xx - 1, zz, xx, zz)) return false;
      if (zz > z && this.wallBetween(xx, zz - 1, xx, zz)) return false;
    }
    return true;
  }

  // ----- land -----
  buyChunk(x, z) {
    const c = this.chunkAt(x, z);
    if (!c.tiles.length) return false;
    const path = this.frontPath();
    for (const [xx, zz] of c.tiles) this.levels[0].tiles[zz][xx] = path.has(zz * W + xx) ? 'p' : 'g'; // (the path to the street stays a path)
    this.rebuildTiles(); this.rebuildBlocking();
    return true;
  }
  owns(x, z) { const c = this.levels[0].tiles[z]?.[x]; return c !== undefined && c !== 'o'; }
  /** The public land between your front path and the street: where the front of your lot is path, it carries on down
   *  to the pavement. A set of z * W + x. */
  frontPath() {
    const t = this.levels[0].tiles, out = new Set();
    for (let x = 0; x < W; x++) {
      let z = H - 1; while (z >= 0 && t[z][x] === 'o') z--;
      if (z < 0 || z === H - 1 || t[z][x] !== 'p') continue;
      for (let zz = z + 1; zz < H; zz++) out.add(zz * W + x);
    }
    return out;
  }
  /** The 4x4 chunk containing a tile, if you could buy it now: { x0, z0, tiles: [[x,z]…], price }. */
  chunkAt(x, z) {
    const x0 = Math.floor(x / CHUNK) * CHUNK, z0 = Math.floor(z / CHUNK) * CHUNK;
    const tiles = [];
    let touches = false;
    for (let zz = z0; zz < Math.min(H, z0 + CHUNK); zz++) for (let xx = x0; xx < Math.min(W, x0 + CHUNK); xx++) {
      if (this.levels[0].tiles[zz][xx] !== 'o') continue;
      tiles.push([xx, zz]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.owns(xx + dx, zz + dz)) touches = true;
    }
    return { x0, z0, tiles, price: tiles.length * LAND_PRICE, buyable: tiles.length > 0 && touches };
  }

  nearestFree(x, z, fromX, fromZ) {
    let best = null, bd = Infinity;
    for (let r = 1; r <= 3 && !best; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx, nz = z + dz;
        if (!this.isFree(nx, nz)) continue;
        const dd = Math.hypot(nx - fromX, nz - fromZ) + Math.hypot(dx, dz) * 0.5;
        if (dd < bd) { bd = dd; best = [nx, nz]; }
      }
    }
    return best;
  }
  nearestOfType(type, pos, maxDist = 7) {
    let best = null, bd = maxDist;
    for (const it of this.items.values()) {
      if (it.type !== type && it.def.like !== type) continue;
      const dd = it.center.distanceTo(pos);
      if (dd < bd) { bd = dd; best = it; }
    }
    return best;
  }
  get groups() { return [...this.items.values()].map(it => it.group); }
  /** Furniture you can tap right now: what's on the floor you're looking at. */
  get tapGroups() { return [...this.items.values()].filter(it => (it.l || 0) === this.view.level && (!it.def.ceiling || this.ceilingShown)).map(it => it.group); }
  /** Ceiling lights show (and can be picked) only while building. */
  showCeiling(camera, on) { this.ceilingShown = on; camera.layers[on ? 'enable' : 'disable'](CEILING_LAYER); }
  /** Stairs between floor l and the one above. */
  stairsFrom(l) { return [...this.items.values()].filter(it => it.def.stairs && (it.l || 0) === l); }
  /** Lamps glow at night. Every real light makes every pixel dearer, so at most 4 are shared out between the lamps nearest to `near`. */
  // ----- light: inside and outside (see lightmap.js) -----
  /** Is this spot (world x, z) indoors on the ground floor? (Rain and snow don't fall there.) */
  indoorAt(x, z) {
    const tx = Math.floor(x + W / 2), tz = Math.floor(z + H / 2);
    return INDOOR.has(this.levels[0].tiles[tz]?.[tx]);
  }
  /** The light map: the rooms and what's lit only change with the house (cached until then); which windows the sun
   *  can shine through onto which spots moves with the sun, so that's redone as it goes (a few times a game hour). */
  updateLight(sunDir, allLit = false) {
    const TW = W * LM_RES, TH = H * LM_RES;
    if (!this.lmTex) {
      this.lmData = new Uint8Array(TW * TH * LM_LEVELS * 4);
      this.lmTex = new THREE.DataTexture(this.lmData, TW, TH * LM_LEVELS, THREE.RGBAFormat);
      this.lmTex.magFilter = this.lmTex.minFilter = THREE.LinearFilter;
      this.lmIdx = new Uint8Array(TW * TH * LM_LEVELS * 4);
      this.lmIdxTex = new THREE.DataTexture(this.lmIdx, TW, TH * LM_LEVELS, THREE.RGBAFormat);
      this.lmIdxTex.magFilter = this.lmIdxTex.minFilter = THREE.NearestFilter;
      LM.map.value = this.lmTex; LM.idx.value = this.lmIdxTex; LM.dims.value.set(W, H, LM_LEVELS, LEVEL_H);
    }
    const key = `${this.lightRev}|${allLit}`;
    if (this.lmKey !== key) { this.lmKey = key; this._lightRooms(allLit); this.lmData.set(this.lmStatic); this.lmTex.needsUpdate = true; this.lmSun = null; }
    // the sun moves a degree or so between redraws: not worth redoing for less
    const sd = this.lmSun;
    if (sd && Math.abs(sd.x - sunDir.x) + Math.abs(sd.y - sunDir.y) + Math.abs(sd.z - sunDir.z) < 0.02) return;
    this.lmSun = sunDir.clone();
    LM.sun.value.copy(sunDir);
    this._sunPatches(sunDir);
    this.lmIdxTex.needsUpdate = true;
  }
  /**
   * Soft shadows on the floors indoors, as if lit from straight above: under and around each piece of furniture
   * and along the foot of the walls. Into the light map's 4th channel (lmPatch darkens surfaces at floor height by
   * it). Indoors the sun's own shadows hardly show (no sun under a roof), so furniture there isn't drawn into the
   * shadow map at all (see _rebatch); this is worked out once when the house changes, and costs nothing per frame.
   */
  _floorShade(l, room, out) {
    const R = LM_RES, TW = W * R, TH = H * R, y0 = l * LEVEL_H, occ = new Float32Array(TW * TH), tmp = new Float32Array(TW * TH);
    const fill = (x0, z0, x1, z1, v) => { // a world-space rectangle, v = how dark
      const i0 = Math.max(0, Math.floor((x0 + W / 2) * R)), i1 = Math.min(TW, Math.ceil((x1 + W / 2) * R));
      const j0 = Math.max(0, Math.floor((z0 + H / 2) * R)), j1 = Math.min(TH, Math.ceil((z1 + H / 2) * R));
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const k = j * TW + i; if (v > occ[k]) occ[k] = v; }
    };
    const box = new THREE.Box3();
    for (const it of this.items.values()) {
      if ((it.l || 0) !== l || it.def.opening || it.def.hung || it.def.ceiling || it.group.userData.moving || !this.isIndoor(it.x, it.z, l)) continue;
      it.group.updateMatrixWorld(true);
      it.group.traverse(o => {
        if (!o.isMesh || !o.geometry?.attributes.position || (!o.visible && !o.userData.batch)) return; // (not tap boxes)
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        const lo = box.min.y - y0, hi = box.max.y - y0;
        if (hi < 0.06 || lo > 1.6) return; // (rugs and stains flat on the floor; things up high)
        fill(box.min.x, box.min.z, box.max.x, box.max.z, lo < 0.4 ? 1 : 0.55); // (up off the floor, like a table top: lighter)
      });
    }
    const T = 0.1; // (a wall's half thickness, and a bit)
    for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) {
      if (x < W && this.hasWall('h', x, z) && this.openingAt('h', x, z)?.kind !== 'door') fill(x - W / 2, z - H / 2 - T, x + 1 - W / 2, z - H / 2 + T, 1);
      if (z < H && this.hasWall('v', x, z) && this.openingAt('v', x, z)?.kind !== 'door') fill(x - W / 2 - T, z - H / 2, x - W / 2 + T, z + 1 - H / 2, 1);
    }
    // blurred (two box blurs each way, about a gaussian), spreading about a quarter of a metre past each piece
    const r = 2, n = 2 * r + 1;
    const blur = (src, dst, len, lines, step, stride) => {
      for (let a = 0; a < lines; a++) {
        const b = a * stride; let acc = 0;
        for (let k = 0; k < r; k++) acc += src[b + k * step];
        for (let k = 0; k < len; k++) {
          if (k + r < len) acc += src[b + (k + r) * step];
          dst[b + k * step] = acc / n;
          if (k - r >= 0) acc -= src[b + (k - r) * step];
        }
      }
    };
    for (let p = 0; p < 2; p++) { blur(occ, tmp, TW, TH, 1, TW); blur(tmp, occ, TH, TW, TW, 1); }
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
      if (room[Math.floor(j / R) * W + Math.floor(i / R)] < 0) continue; // (outdoors: the sun's own shadows)
      out[((l * TH + j) * TW + i) * 4 + 3] = Math.round(255 * (1 - FLOOR_SHADE * Math.min(1, occ[j * TW + i] * 2.5)));
    }
  }
  /** The house as rooms and the ways between them (for smell and Officer Dunk's search, see grow.js).
   *  rooms[i] = { l, tiles: [[x, z]...], windows }; roomAt(l, x, z) = its index or -1; links = { a, b, lk, open }
   *  where b = -1 is outside, lk the lock on the door between them (0: none) and open = no door to shut (an open
   *  doorway, a gap with no wall, stairs). */
  houseMap() {
    const rooms = [], maps = [], links = [], seen = new Set();
    const link = (a, b, lk, open, key) => { if (seen.has(key)) return; seen.add(key); links.push({ a, b, lk, open }); };
    this.levels.forEach((lvl, l) => this.onLevel(l, () => {
      const map = new Int16Array(W * H).fill(-1); maps[l] = map;
      const indoor = (x, z) => x >= 0 && z >= 0 && x < W && z < H && INDOOR.has(lvl.tiles[z]?.[x]) && (l === 0 || this.hasFloor(l, x, z));
      const steps = (x, z) => [[x, z - 1, 'h', x, z], [x, z + 1, 'h', x, z + 1], [x - 1, z, 'v', x, z], [x + 1, z, 'v', x + 1, z]];
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        if (!indoor(x, z) || map[z * W + x] >= 0) continue;
        const id = rooms.length, r = { l, tiles: [], windows: 0 }, stack = [[x, z]];
        rooms.push(r); map[z * W + x] = id;
        while (stack.length) {
          const [cx, cz] = stack.pop(); r.tiles.push([cx, cz]);
          for (const [nx, nz, o, ex, ez] of steps(cx, cz)) if (indoor(nx, nz) && map[nz * W + nx] < 0 && !this.hasWall(o, ex, ez)) { map[nz * W + nx] = id; stack.push([nx, nz]); }
        }
      }
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        const a = map[z * W + x]; if (a < 0) continue;
        for (const [nx, nz, o, ex, ez] of steps(x, z)) {
          const b = indoor(nx, nz) ? map[nz * W + nx] : -1;
          if (b === a) continue;
          const key = `${l}:${o}:${ex}:${ez}`;
          if (!this.hasWall(o, ex, ez)) { link(a, b, 0, true, key); continue; } // (a gap: open to the garden, or a drop)
          const op = this.openingAt(o, ex, ez), it = op && this.items.get(op.uid);
          if (!it) continue;
          if (op.kind === 'door') link(a, b, it.def.open ? 0 : it.lk | 0, !!it.def.open, key);
          else if (b < 0) rooms[a].windows++;
        }
      }
    }));
    const roomAt = (l, x, z) => maps[l]?.[z * W + x] ?? -1;
    for (const it of this.items.values()) { // stairs join a room to the one above
      if (!it.stairs) continue;
      const l = it.l || 0, [bx, bz] = it.stairs.bottom, [tx, tz] = it.stairs.top;
      const a = roomAt(l, bx, bz), b = roomAt(l + 1, tx, tz);
      if (a >= 0 && b >= 0) link(a, b, 0, true, 'stairs:' + it.uid);
    }
    return { rooms, links, roomAt };
  }
  /** Something about the house changed: work the rooms out again next time. */
  lightChanged() { this.lightRev = (this.lightRev || 0) + 1; }
  _lightRooms(allLit) {
    const TW = W * LM_RES, TH = H * LM_RES, out = new Uint8Array(TW * TH * LM_LEVELS * 4);
    const put = (l, i, j, r, g, b) => { const k = ((l * TH + j) * TW + i) * 4; out[k] = r; out[k + 1] = g; out[k + 2] = b; out[k + 3] = 255; };
    const glowAt = (l, i, j, v) => { const k = ((l * TH + j) * TW + i) * 4 + 2; if (v > out[k]) out[k] = v; };
    const LIGHT = { window: [0.85, 1.75], bigwindow: [0.3, 1.85], tallwindow: [0.08, 2.12], roundwindow: [1.0, 1.6], archway: [0, DOOR_H], frenchdoors: [0, DOOR_H], glassdoor: [0, DOOR_H] };
    this.lmOpenings = [];
    this.lmRooms = [];
    for (let l = 0; l < LM_LEVELS; l++) {
      const lvl = this.levels[l], room = new Int16Array(W * H).fill(-1);
      const indoor = (x, z) => !!lvl && INDOOR.has(lvl.tiles[z]?.[x]);
      const rooms = [];
      if (lvl) this.onLevel(l, () => {
        // rooms: indoor tiles joined up where there's no wall between them
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          if (!indoor(x, z) || room[z * W + x] >= 0) continue;
          const id = rooms.length, info = { level: l, sky: 0, lit: allLit, tiles: 0 }, stack = [[x, z]];
          rooms.push(info); room[z * W + x] = id;
          while (stack.length) {
            const [cx, cz] = stack.pop(); info.tiles++;
            for (const [nx, nz, o, ex, ez] of [[cx, cz - 1, 'h', cx, cz], [cx, cz + 1, 'h', cx, cz + 1], [cx - 1, cz, 'v', cx, cz], [cx + 1, cz, 'v', cx + 1, cz]]) {
              if (!indoor(nx, nz) || room[nz * W + nx] >= 0 || this.hasWall(o, ex, ez)) continue;
              room[nz * W + nx] = id; stack.push([nx, nz]);
            }
          }
        }
        // openings to outside: windows, glazed or open doors, and gaps with no wall at all
        for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
          const id = room[z * W + x]; if (id < 0) continue;
          for (const [nx, nz, o, ex, ez] of [[x, z - 1, 'h', x, z], [x, z + 1, 'h', x, z + 1], [x - 1, z, 'v', x, z], [x + 1, z, 'v', x + 1, z]]) {
            if (indoor(nx, nz)) continue;
            let ys = null;
            if (!this.hasWall(o, ex, ez)) ys = [0, WALL_FULL];
            else { const op = this.openingAt(o, ex, ez), it = op && this.items.get(op.uid); ys = it ? LIGHT[it.type] : null; }
            if (!ys) continue;
            const e0 = o === 'h' ? [ex, ez] : [ex, ez], e1 = o === 'h' ? [ex + 1, ez] : [ex, ez + 1];
            this.lmOpenings.push({ l, room: id, e0, e1, n: [nx - x, nz - z], y0: ys[0], y1: ys[1] });
            rooms[id].sky++;
          }
        }
      });
      // lamps: their own room, or a pool of light around them outdoors
      for (const it of this.items.values()) {
        if ((it.l || 0) !== l || !it.def.light) continue;
        const tx = Math.floor(it.center.x + W / 2), tz = Math.floor(it.center.z + H / 2), id = room[tz * W + tx];
        if (id >= 0) rooms[id].lit = true;
        else for (let j = Math.max(0, (tz - 3) * LM_RES); j < Math.min(TH, (tz + 4) * LM_RES); j++) for (let i = Math.max(0, (tx - 3) * LM_RES); i < Math.min(TW, (tx + 4) * LM_RES); i++) {
          const d = Math.hypot((i + 0.5) / LM_RES - (it.center.x + W / 2), (j + 0.5) / LM_RES - (it.center.z + H / 2));
          if (d < 2.8 && room[Math.floor(j / LM_RES) * W + Math.floor(i / LM_RES)] < 0) glowAt(l, i, j, 255 * Math.min(1, 1.3 * (1 - d / 2.8)));
        }
      }
      for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
        const id = room[Math.floor(j / LM_RES) * W + Math.floor(i / LM_RES)];
        if (id < 0) { const k = ((l * TH + j) * TW + i) * 4; put(l, i, j, 255, 255, out[k + 2]); continue; }
        const r = rooms[id];
        put(l, i, j, 0, 255 * Math.min(0.92, 0.52 + 0.1 * r.sky), r.lit ? 255 : 0); // (the shader adds a hint of bounced sun); windowless rooms are gloomy
      }
      // lit rooms spill a little light out of their windows and doors
      for (const op of this.lmOpenings) {
        if (op.l !== l || !rooms[op.room].lit) continue;
        const cx = (op.e0[0] + op.e1[0]) / 2, cz = (op.e0[1] + op.e1[1]) / 2;
        for (let j = Math.max(0, Math.floor((cz - 2) * LM_RES)); j < Math.min(TH, (cz + 2) * LM_RES); j++) for (let i = Math.max(0, Math.floor((cx - 2) * LM_RES)); i < Math.min(TW, (cx + 2) * LM_RES); i++) {
          const px = (i + 0.5) / LM_RES - cx, pz = (j + 0.5) / LM_RES - cz, ahead = px * op.n[0] + pz * op.n[1], d = Math.hypot(px, pz);
          if (ahead > 0 && d < 1.8 && room[Math.floor(j / LM_RES) * W + Math.floor(i / LM_RES)] < 0) glowAt(l, i, j, 150 * (1 - d / 1.8));
        }
      }
      if (lvl) this.onLevel(l, () => this._floorShade(l, room, out));
      this.lmRooms[l] = { room, rooms };
    }
    this.lmStatic = out;
    // the sun's openings: neighbouring bits of one window, door or gap (same room, wall, heights) as one, up to 255
    const beams = [];
    for (const op of [...this.lmOpenings].sort((a, b) => a.l - b.l || a.room - b.room || a.n[0] - b.n[0] || a.n[1] - b.n[1] || a.y0 - b.y0 || a.y1 - b.y1
      || (a.n[0] ? a.e0[0] - b.e0[0] || a.e0[1] - b.e0[1] : a.e0[1] - b.e0[1] || a.e0[0] - b.e0[0]))) {
      const last = beams[beams.length - 1];
      if (last && last.l === op.l && last.room === op.room && last.n[0] === op.n[0] && last.n[1] === op.n[1] && last.y0 === op.y0 && last.y1 === op.y1
        && last.e1[0] === op.e0[0] && last.e1[1] === op.e0[1]) { last.e1 = op.e1; continue; }
      if (beams.length < 255) beams.push({ ...op, e0: [...op.e0], e1: [...op.e1] });
    }
    const ops = new Float32Array(Math.max(1, beams.length) * 8), n = Math.max(1, beams.length);
    beams.forEach((b, k) => {
      ops.set([b.e0[0] - W / 2, b.e0[1] - H / 2, b.e1[0] - W / 2, b.e1[1] - H / 2], k * 4);
      ops.set([b.l * LEVEL_H + b.y0, b.l * LEVEL_H + b.y1, 0, 0], (n + k) * 4);
    });
    LM.ops.value.dispose(); LM.ops.value = opsTexture(ops, n);
    this.lmBeams = beams;
  }
  /** Sunlight through windows and doors: marks, for each opening, every spot in its room its beam can reach (on the
   *  floor, up the walls and on furniture). The shader then works out exactly which of those are lit. */
  _sunPatches(sun) {
    const TW = W * LM_RES, TH = H * LM_RES, idx = this.lmIdx;
    idx.fill(0);
    if (sun.y < 0.06) return;
    const hl = Math.hypot(sun.x, sun.z); if (hl < 1e-3) return;
    const hx = sun.x / hl, hz = sun.z / hl, cot = Math.min(6, hl / sun.y), Dx = -hx * cot, Dz = -hz * cot, M = 0.15; // (M: a little spare round the edges)
    this.lmBeams.forEach((op, k) => {
      if (hx * op.n[0] + hz * op.n[1] < 0.05) return; // the sun's behind this wall
      const Ex = op.e1[0] - op.e0[0], Ez = op.e1[1] - op.e0[1], det = Ex * Dz - Ez * Dx, len = Math.hypot(Ex, Ez);
      if (Math.abs(det) < 1e-4) return;
      // a spot at height h is lit through it if it's (y - h) back along the sun from the opening's y: the reach is
      // the opening slid 0 to its top height back along the sun
      const tm = M / len, s0 = -M, s1 = op.y1 + M;
      const pts = [[-tm, s0], [1 + tm, s0], [-tm, s1], [1 + tm, s1]].map(([t, y]) => [op.e0[0] + t * Ex + y * Dx, op.e0[1] + t * Ez + y * Dz]);
      const i0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])) * LM_RES)), i1 = Math.min(TW - 1, Math.ceil(Math.max(...pts.map(p => p[0])) * LM_RES));
      const j0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])) * LM_RES)), j1 = Math.min(TH - 1, Math.ceil(Math.max(...pts.map(p => p[1])) * LM_RES));
      const { room } = this.lmRooms[op.l], id = k + 1, pad = 0.75 / LM_RES; // (a texel's half-diagonal and a bit)
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        if (room[Math.floor(j / LM_RES) * W + Math.floor(i / LM_RES)] !== op.room) continue;
        const px = (i + 0.5) / LM_RES - op.e0[0], pz = (j + 0.5) / LM_RES - op.e0[1];
        const t = (px * Dz - pz * Dx) / det, y = (Ex * pz - Ez * px) / det;
        if (t < -tm - pad / len || t > 1 + tm + pad / len || y < s0 - pad * (1 + cot) || y > s1 + pad) continue;
        const kk = ((op.l * TH + j) * TW + i) * 4;
        for (let c = 0; c < 4; c++) if (!idx[kk + c]) { idx[kk + c] = id; break; }
      }
    });
  }
  get tvScreens() { return [...this.items.values()].map(it => it.group.userData.screen).filter(Boolean); }

  // ----- internals -----
  _add(p) {
    const def = CATALOG[p.type];
    const l = p.l || 0, y0 = l * LEVEL_H;
    const { w, d } = footprint(p.type, p.face);
    const yaw = FACE_YAW[p.face], h = (p.h | 0) & halfMask(p.type, p.face);
    const center = tileToWorld(p.x + w / 2 + (h & 1) / 2, p.z + d / 2 + ((h >> 1) & 1) / 2, y0);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const toWorld = (lx, lz, y = 0) => new THREE.Vector3(center.x + lx * c + lz * s, y0 + y, center.z - lx * s + lz * c);
    const [sx0, sz0, sx1, sz1] = halfSpan(p.x, p.z, w, d, h);
    const useTiles = def.use.map(([ux, uz]) => {
      const v = toWorld(ux + 0.5 - def.w / 2, uz + 0.5 - def.d / 2);
      if (h) { // (nudged: the spot in front can end up half on it; step out to the next tile)
        const [tx, tz] = worldToTile(v);
        if (tx * 2 + 2 > sx0 && tx * 2 < sx1 && tz * 2 + 2 > sz0 && tz * 2 < sz1) {
          const dx = v.x - center.x, dz = v.z - center.z;
          if (Math.abs(dx) > Math.abs(dz)) v.x += Math.sign(dx) * 0.5; else v.z += Math.sign(dz) * 0.5;
        }
      }
      return worldToTile(v);
    });
    // seat.xs: more than one place to sit, this far along from p (one per cushion); `seat` is the first
    const seats = def.seat ? (def.seat.xs || [0]).map(dx => ({
      pos: toWorld(def.seat.p[0] + dx, def.seat.p[1], def.seat.y || 0),
      yaw: def.seat.face === 'back' ? yaw + Math.PI : yaw,
      lounge: !!def.seat.lounge, // (a sofa: sit back in it)
    })) : null;
    const seat = seats?.[0] || null;
    // Stairs: on at the front tile, off at the tile behind the top step one floor up, and the way between
    const stairs = def.stairs ? {
      bottom: worldToTile(toWorld(0, def.d / 2 + 0.5)), top: worldToTile(toWorld(0, -def.d / 2 - 0.5)),
      climb: [toWorld(0, def.d / 2 + 0.5), toWorld(0, def.d / 2 - 0.1), toWorld(0, -def.d / 2 + 0.1, LEVEL_H), toWorld(0, -def.d / 2 - 0.5, LEVEL_H)],
    } : null;

    const model = buildModel(p.type, def.opening || def.tintBy === 'wall' ? this.onLevel(p.l || 0, () => this.wallFinish(...openingEdge(p.x, p.z, p.face))) || 1 : 1, p.k,
      def.tintBy === 'floor' ? this.levels[p.l || 0]?.tiles[p.z]?.[p.x] || '' : ''); // (in the colours of the wall it's in, or the floor it's on)
    if (p.dx) goldTrim(model);
    const g = mergeStatic(model);
    const bb = def.opening ? null : new THREE.Box3().setFromObject(g); // (its own size, before it's turned and put in place)
    // static parts go into the floor's batch (anything flagged — TV screens, cutaway bits — stays live)
    if (!def.ceiling) g.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || Object.keys(o.userData).length || Array.isArray(o.material)) return;
      for (let a = o.parent; a && a !== g; a = a.parent) if (Object.keys(a.userData).length) return;
      o.userData.batch = true;
    });
    if (p.lk && lockable(def) && LOCKS[p.lk]) { // the lock: on both sides, by the handle (a steel plate too for the keypad one)
      const L = LOCKS[p.lk], lm = toon({ color: L.color }), hx = def.w / 2 - 0.22, hy = def.gate ? 0.75 : 1.02;
      for (const sz of [-0.5 - 0.1, -0.5 + 0.1]) {
        const m = new THREE.Mesh(unitBox, lm); m.scale.set(p.lk === 4 ? 0.13 : 0.08, p.lk === 4 ? 0.18 : 0.12, 0.05); m.position.set(hx, hy, sz); m.userData.upper = true; g.add(m); // (hidden when the walls are cut down, like the handle)
        if (p.lk === 4) { const pl = new THREE.Mesh(unitBox, lm); pl.scale.set(def.w * 0.78, 1.7, 0.02); pl.position.set(0, 0.95, sz + Math.sign(sz + 0.5) * -0.035); pl.userData.upper = true; g.add(pl); }
      }
    }
    g.position.copy(center);
    g.rotation.y = yaw;
    if (def.spin) { // (trees: each turned its own way and a touch bigger or smaller, the same every time for that spot)
      const h = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233 + (p.l || 0) * 37.719) * 43758.5453) % 1;
      g.rotation.y = yaw + h * Math.PI * 2; g.scale.setScalar(0.9 + ((h * 7) % 1) * 0.2);
    }
    let hit;
    if (def.opening) { hit = new THREE.Mesh(new THREE.BoxGeometry(def.w - 0.05, WALL_H, 0.3), hitMat); hit.position.set(0, WALL_H / 2, -0.5); } // tap target stays low: works cut or not
    else { // the size of the thing itself (a little pot isn't a whole tile), but never too small to hit with a finger
      const size = bb.getSize(new THREE.Vector3()), mid = bb.getCenter(new THREE.Vector3());
      const fit = (v, most) => Math.min(most, Math.max(0.4, v || 0));
      const sy = Math.max(0.1, Math.min(def.block ? 2.2 : 1, size.y || 0.1));
      hit = new THREE.Mesh(new THREE.BoxGeometry(fit(size.x, def.w * 0.95), sy, fit(size.z, def.d * 0.95)), hitMat);
      const c = THREE.MathUtils.clamp; hit.position.set(c(mid.x || 0, -def.w / 2, def.w / 2), Math.max(0, bb.min.y || 0) + sy / 2, c(mid.z || 0, -def.d / 2, def.d / 2));
    }
    hit.visible = false; // tap target only: still raycastable, never drawn (or shaded by AO)
    g.add(hit);
    g.userData.objId = p.uid;
    g.userData.ink = inked(def, p); // (only things you can tap get the ink outline)
    if (def.ceiling) g.traverse(o => o.layers.set(CEILING_LAYER));
    if (def.opening) g.traverse(o => { o.castShadow = false; }); // (the shadow house's wall is whole there: see _shadowHouse) // (only the camera in build mode sees this layer)
    let plant = null;
    if (p.g) { // (added after the batching above: plants grow, so they draw themselves)
      const { leaves, fruit } = plantModel(p.g.c);
      plant = new THREE.Group(); plant.add(leaves, fruit); plant.position.y = def.grow;
      plant.userData.fruit = fruit; fruit.visible = false;
      g.add(plant);
    }
    if (def.light) {
      g.userData.lamp = def.light; // how high up it glows (see setNight)
    }
    this.scene.add(g);

    const leaves = []; g.traverse(o => { if (o.userData.leaf) leaves.push(o); });
    this.items.set(p.uid, {
      uid: p.uid, type: p.type, x: p.x, z: p.z, face: p.face, w, d, l, h, k: p.k || '', lk: p.lk | 0, dx: p.dx ? 1 : 0,
      def, name: p.dx ? `Deluxe ${def.name.toLowerCase()}` : def.name, actions: def.actions, center, useTiles, seat, seats, stairs, group: g, g: p.g || null, b: p.b || null, plant,
      door: leaves.length ? { leaves, at: toWorld(0, -0.5), t: 0 } : null,
    });
    if (p.g) this.growPlants();
    g.visible = !this.view.cut || l <= this.view.level;
    this.rebatch();
  }
  /**
   * Doors open when someone (a person or the cat) comes near and shut again behind them. `walkers` are the
   * root groups of everyone who walks about; each door eases between shut and open.
   */
  tickDoors(dt, walkers) {
    for (const it of this.items.values()) {
      const dr = it.door; if (!dr) continue;
      const y0 = (it.l || 0) * LEVEL_H, R = it.w / 2 + 0.85;
      let near = false;
      for (const w of walkers) {
        const p = w.position, dx = p.x - dr.at.x, dz = p.z - dr.at.z, dy = p.y - y0;
        if (dy > -0.6 && dy < 1.6 && dx * dx + dz * dz < R * R) { near = true; break; }
      }
      const t = Math.max(0, Math.min(1, dr.t + (near ? 3.5 : -2) * dt));
      if (t === dr.t) continue;
      dr.t = t;
      const k = t * t * (3 - 2 * t);
      for (const lf of dr.leaves) {
        const { shut, wide } = lf.userData.leaf;
        lf.rotation.y = shut.r + (wide.r - shut.r) * k;
        lf.position.x = shut.x + (wide.x - shut.x) * k;
        lf.position.z = shut.z + (wide.z - shut.z) * k;
        if (wide.sy !== shut.sy) { lf.position.y = shut.y + (wide.y - shut.y) * k; lf.scale.y = shut.sy + (wide.sy - shut.sy) * k; lf.visible = k < 0.98; } // (a roll-up door: all the way up, it's in its housing)
      }
    }
  }
  _removeGroup(uid) {
    const it = this.items.get(uid);
    if (!it) return;
    this.scene.remove(it.group);
    it.group.traverse(o => { if (o.isMesh && o.geometry !== floorGeo) o.geometry.dispose(); });
    this.rebatch();
  }

  /**
   * Furniture batching: every piece's static parts are hidden and drawn instead as part of one big
   * mesh per material per floor (a few dozen draw calls for the whole house instead of hundreds).
   * The pieces keep their own (hidden) meshes for tapping, moving and rebuilding. Parts that change
   * at runtime (TV screens, the cutaway bits of doors and windows) stay as they are.
   */
  rebatch() {
    if (this.batchQueued) return;
    this.batchQueued = true;
    queueMicrotask(() => { this.batchQueued = false; this._rebatch(); });
  }
  _rebatch() {
    const leaks = [...this.items.values()].filter(it => it.def.leak).map(it => it.uid + it.x + ',' + it.z).join();
    if (leaks !== this.leakKey) { this.leakKey = leaks; this._roofExtras(); this._shadowHouse(); } // (a tarp over each leak: see roofExtras)
    this.lightChanged(); // (rooms, windows and lamps: see updateLight)
    for (const b of this.batches) { this.scene.remove(b); b.traverse(o => o.geometry?.dispose()); }
    this.batches = [];
    const perLevel = [];
    for (const it of this.items.values()) {
      const moving = it.group.userData.moving, l = it.l || 0, ink = it.group.userData.ink ? 1 : 0;
      it.group.updateMatrixWorld(true);
      // Indoors, furniture throws no sun shadow (the sun hardly gets in under the roof: soft shadows from above are
      // drawn into the light map instead, see _floorShade), so it isn't drawn into the shadow map every frame
      const shade = !this.isIndoor(it.x, it.z, l); // (doors and windows never: see _shadowHouse)
      it.group.traverse(o => {
        if (!o.userData.batch) return;
        if (o.__cast === undefined) o.__cast = o.castShadow; // (as made: moved back outdoors, it casts again)
        o.castShadow = o.__cast && shade;
        o.visible = !!moving; // the piece being moved draws itself (hidden with its group anyway)
        if (!moving) ((perLevel[l] ||= [[], []])[ink]).push({ o, matrix: o.matrixWorld });
      });
    }
    perLevel.forEach((lists, l) => {
      if (!lists) return;
      const g = this.batches[l] = new THREE.Group();
      lists.forEach((list, ink) => { // tappable things and the rest apart: only the tappable ones get outlined
        if (!list.length) return;
        const part = new THREE.Group(); part.userData.ink = !!ink; g.add(part);
        const { meshes, left } = mergeMeshes(list, true);
        for (const m of meshes) { delete m.userData.merged; m.raycast = () => {}; part.add(m); }
        for (const o of left) o.visible = true; // a lone part with a one-off material draws itself
      });
    });
    this.batches = Array.from(this.batches, g => g || new THREE.Group()); // (no gaps, for floors with nothing on them)
    this.batches.forEach(g => this.scene.add(g)); // (shown or shadow-only in _drawWalls)
    this._drawWalls(); // (doors and windows have their own batch, which also leaves out one being moved)
  }

  rebuildBlocking() {
    for (let l = 0; l < this.levels.length; l++) this.onLevel(l, () => {
      const b = this.blocked, lvl = this.levels[l], W2 = W * 2;
      if (!lvl.fine) lvl.fine = new Uint8Array(W * H * 4);
      const f = lvl.fine;
      f.set(this._occupied());
      if (l) for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (!this.hasFloor(l, x, z)) { const i = z * 2 * W2 + x * 2; f[i] = f[i + 1] = f[i + W2] = f[i + W2 + 1] = 1; }
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const i = z * 2 * W2 + x * 2; b[z * W + x] = f[i] | f[i + 1] | f[i + W2] | f[i + W2 + 1]; }
    });
  }

  /** Handrails for the stairs on floor l, made to fit what's beside them: a banister with balusters along each open
   *  side, and nothing against a wall (it would stick through it, or float over it when the walls are cut down). */
  _stairRails(l, grp) {
    const lvl = this.levels[l], parts = [];
    const pitch = Math.atan2(LEVEL_H, 3), len = Math.hypot(3, LEVEL_H);
    for (const it of this.items.values()) {
      if (!it.def.stairs || (it.l || 0) !== l || !it.group) continue;
      const yaw = it.group.rotation.y, c = Math.cos(yaw), sn = Math.sin(yaw), cx = it.center.x, cz = it.center.z;
      const toWorld = (lx, lz) => [cx + lx * c + lz * sn, cz - lx * sn + lz * c];
      const tileOf = (lx, lz) => { const [wx, wz] = toWorld(lx, lz); return [Math.floor(wx + W / 2), Math.floor(wz + H / 2)]; };
      // is there a wall along this side (sd = -1 / +1 in the stairs' own x)? Most of its three tiles have to have one
      const walled = (sd) => [1, 0, -1].filter(lz => wallBetween(lvl.walls, W, H, ...tileOf(sd * 0.25, lz), ...tileOf(sd * 0.75, lz))).length >= 2;
      const sides = [-1, 1].map(sd => ({ sd, wall: walled(sd) })), mine = [];
      const open = sides.filter(x => !x.wall);
      const hy = (lz) => (1.5 - lz) / 3 * LEVEL_H; // the height of the steps at lz
      for (const { sd } of open) { // banister: a sloping rail on posts, from the bottom step to the top
        const lx = sd * 0.45;
        mine.push({ p: [lx, LEVEL_H / 2 + 0.88, 0], s: [0.06, 0.06, len], pitch });
        for (let i = 0; i <= 6; i++) { const lz = 1.5 - i * 0.5; mine.push({ p: [lx, hy(lz) + 0.44, lz], s: [i % 6 ? 0.035 : 0.06, 0.88, i % 6 ? 0.035 : 0.06] }); }
      }
      for (const pt of mine) {
        const [wx, wz] = toWorld(pt.p[0], pt.p[2]);
        parts.push({ pos: new THREE.Vector3(wx, l * LEVEL_H + pt.p[1], wz), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(pt.pitch || 0, yaw, 0, 'YXZ')), s: new THREE.Vector3(...pt.s) });
      }
    }
    if (!parts.length) return;
    const m = new THREE.InstancedMesh(unitBox, toon({ color: WOOD }), parts.length), mtx = new THREE.Matrix4();
    parts.forEach((pt, i) => m.setMatrixAt(i, mtx.compose(pt.pos, pt.q, pt.s)));
    m.castShadow = true; grp.add(m);
  }
  rebuildTiles() {
    for (let l = 0; l < this.levels.length; l++) this._buildLevel(l);
    this._drawWalls();
    this._buildRoofs();
  }
  _buildLevel(l) {
    this.lightChanged();
    const lvl = this.levels[l], grp = lvl.group, y0 = l * LEVEL_H;
    for (const m of grp.children) { m.material.dispose(); m.dispose?.(); if (m === lvl.wallMesh) m.geometry.dispose(); }
    grp.clear();

    // Floor: one instanced mesh per floor type (upper floors are thicker slabs, and only where there is floor)
    const path = l ? null : this.frontPath(), tile = (x, z) => path?.has(z * W + x) ? 'p' : lvl.tiles[z][x];
    const counts = {};
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (this.hasFloor(l, x, z)) { const c = tile(x, z); counts[c] = (counts[c] || 0) + 1; }
    const meshes = {};
    for (const [c, n] of Object.entries(counts)) {
      const m = new THREE.InstancedMesh(l ? floorGeo : floorTopGeo, noOutline(toon({ map: FLOOR_TEX[c] || null, ...(c === 'g' || c === 'o' ? { color: GRASS[SEASON] } : {}) })), n);
      m.receiveShadow = true; m.userData.i = 0; meshes[c] = m; grp.add(m); // (upper floors' shadow: see _shadowHouse)
    }
    const mtx = new THREE.Matrix4(), col = new THREE.Color(), q0 = new THREE.Quaternion(), slab = new THREE.Vector3(1, l ? 2 : 1, 1);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      if (!this.hasFloor(l, x, z)) continue;
      const c = tile(x, z);
      const m = meshes[c];
      const p = tileCenter(x, z);
      mtx.compose(p.set(p.x, y0 - (l ? 0.1 : 0.05), p.z), q0, slab);
      m.setMatrixAt(m.userData.i, mtx);
      const pal = (painted[PAINT_TEX[c]] ? PAINT_TINT[c] : FLOOR_COLORS[c]) || ['#888'];
      const ci = c === 't' ? (x + z) % 2 : c === 'f' || PLANKS.has(c) ? x % 2 : (x * 7 + z * 13) % pal.length;
      m.setColorAt(m.userData.i, col.set(pal[ci % pal.length]));
      m.userData.i++;
    }

    // Grass tufts: a painted one here and there on the lawn (more where it's overgrown), the same spots every time
    if (!l) {
      const spots = [];
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        if (!this.hasFloor(l, x, z)) continue; const c = tile(x, z); if (c !== 'g' && c !== 'o') continue;
        let h = (x * 73856093) ^ (z * 19349663); const rnd = () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
        rnd(); if (rnd() > (c === 'o' ? 0.3 : 0.07)) continue;
        const p = tileToWorld(x + 0.15 + rnd() * 0.7, z + 0.15 + rnd() * 0.7);
        const pal = (painted.grass ? PAINT_TINT[c] : FLOOR_COLORS[c]) || ['#ffffff']; // (the tile's own colour, as the floor sets it above)
        spots.push([p.x, y0, p.z, 0.4 + rnd() * 0.18, Math.floor(rnd() * 4), new THREE.Color(pal[(x * 7 + z * 13) % pal.length])]);
      }
      // coloured by the tile under each one (the tiles' uv: x + W/2 across, -(z + H/2) down, one texture a tile)
      if (spots.length) grp.add(tuftMesh(spots, tuftMaterial(TUFT[SEASON], { map: FLOOR_TEX.g, scale: [1, -1], offset: [W / 2, -H / 2] })));
    }

    // Walls: one segment per grid line edge, a bit longer so corners close up (heights set in _drawWalls)
    const parts = lvl.wallParts = [];
    for (let z = 0; z <= H; z++) for (let x = 0; x < W; x++) if (lvl.walls.h[z * W + x] && !lvl.openings.get(`h:${x}:${z}`)) {
      const c = tileToWorld(x + 0.5, z); parts.push({ x: c.x, z: c.z, sx: 1 + WALL_T, sz: WALL_T, o: 'h', ex: x, ez: z, fin: lvl.walls.h[z * W + x] });
    }
    for (let x = 0; x <= W; x++) for (let z = 0; z < H; z++) if (lvl.walls.v[z * (W + 1) + x] && !lvl.openings.get(`v:${x}:${z}`)) { // along each line, so runs are next to each other
      const c = tileToWorld(x, z + 0.5); parts.push({ x: c.x, z: c.z, sx: WALL_T, sz: 1 + WALL_T, o: 'v', ex: x, ez: z, fin: lvl.walls.v[z * (W + 1) + x] });
    }
    // Fences and low garden walls: not wall boxes, the real thing (pickets, bricks) along each edge, batched
    const low = parts.filter(p => isLow(p.fin));
    if (low.length) {
      const list = [];
      // The rails go on the inside, the plank faces out: inside is your side of a fence on the edge of the lot, else
      // the side towards the house (the middle of the indoor tiles)
      let hx = 0, hz = 0, hn = 0;
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (INDOOR.has(this.levels[0].tiles[z][x])) { hx += x; hz += z; hn++; }
      hx = hn ? hx / hn : W / 2; hz = hn ? hz / hn : H / 2;
      const inside = (a, b, toB) => { const oa = this.owns(...a), ob = this.owns(...b); return oa !== ob ? ob : toB; };
      for (const p of low) {
        const m = buildModel(WALL_FINISHES[p.fin].model); m.position.set(p.x, y0, p.z);
        // (the model's rails are on its -z side)
        if (p.o === 'h') { if (inside([p.ex, p.ez - 1], [p.ex, p.ez], hz + 0.5 > p.ez)) m.rotation.y = Math.PI; }
        else m.rotation.y = inside([p.ex - 1, p.ez], [p.ex, p.ez], hx + 0.5 > p.ex) ? -Math.PI / 2 : Math.PI / 2;
        let h = (p.ex * 73856093) ^ (p.ez * 19349663) ^ (p.o === 'v' ? 83492791 : 0); // each plank leans a little, the same way every time
        m.traverse(o => { if (o.userData.plank) { h = (h * 1103515245 + 12345) & 0x7fffffff; o.rotation.z = (h / 0x7fffffff - 0.5) * 0.12; } });
        m.updateMatrixWorld(true); m.traverse(o => { if (o.isMesh) list.push({ o, matrix: o.matrixWorld }); });
      }
      const { meshes, left } = mergeMeshes(list, true);
      for (const m of meshes) { delete m.userData.merged; m.castShadow = true; grp.add(m); }
      for (const o of left) grp.attach(o);
    }
    // a painted band round the edge of an upper floor's slab, so the floors read from outside
    if (l) {
      const band = [];
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        if (!this.hasFloor(l, x, z)) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (this.hasFloor(l, x + dx, z + dz) || this.isHole(l, x + dx, z + dz)) continue;
          const c = tileCenter(x, z);
          band.push([c.x + dx * 0.5, c.z + dz * 0.5, dx ? 0.08 : 1.08, dz ? 0.08 : 1.08]);
        }
      }
      if (band.length) {
        const bm = new THREE.InstancedMesh(unitBox, toon({ color: '#b5743f' }), band.length);
        band.forEach(([bx, bz, sx, sz], i) => bm.setMatrixAt(i, mtx.compose(new THREE.Vector3(bx, y0 - 0.11, bz), q0, new THREE.Vector3(sx, 0.24, sz))));
        grp.add(bm);
      }
      // a railing along every edge of this floor that has no wall and a drop on the other side (balconies, landings)
      const rails = [];
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        if (!this.hasFloor(l, x, z)) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (this.hasFloor(l, x + dx, z + dz) || this.isHole(l, x + dx, z + dz)) continue;
          const wall = dx ? lvl.walls.v[z * (W + 1) + x + (dx > 0 ? 1 : 0)] : lvl.walls.h[(z + (dz > 0 ? 1 : 0)) * W + x];
          if (wall) continue;
          const c = tileCenter(x, z), ex = c.x + dx * 0.44, ez = c.z + dz * 0.44;
          const along = (t) => [ex + (dx ? 0 : t), ez + (dz ? 0 : t)];
          rails.push([...along(0), dx ? 0.05 : 1.0, 0.05, dz ? 0.05 : 1.0, 0.95]);       // handrail
          rails.push([...along(0), dx ? 0.03 : 1.0, 0.03, dz ? 0.03 : 1.0, 0.12]);       // bottom rail
          for (const t of [-0.375, -0.125, 0.125, 0.375]) rails.push([...along(t), 0.035, 0.83, 0.035, 0.535]); // balusters
        }
      }
      if (rails.length) {
        const rm = new THREE.InstancedMesh(unitBox, toon({ color: '#f3f4f2' }), rails.length);
        rails.forEach(([rx, rz, sx, sy, sz, cy], i) => rm.setMatrixAt(i, mtx.compose(new THREE.Vector3(rx, y0 + cy, rz), q0, new THREE.Vector3(sx, sy, sz))));
        rm.castShadow = true; grp.add(rm);
      }
    }
    this._stairRails(l, grp);
    lvl.wallMesh = lvl.capMesh = null;
    // the doors and windows in walls: they get the same wall-top trim as the wall either side (see _drawWalls)
    lvl.openCaps = [...lvl.openings.keys()].map(k => k.split(':')).map(([o, x, z]) => [o, +x, +z])
      .filter(([o, x, z]) => { const f = o === 'h' ? lvl.walls.h[z * W + x] : lvl.walls.v[z * (W + 1) + x]; return f && !isLow(f); });
    if (parts.length) {
      const geo = unitBox.clone(); // (its own copy: it carries which corners of each run get ink)
      geo.setAttribute('aInk', new THREE.InstancedBufferAttribute(new Float32Array(parts.length * 4), 4));
      lvl.wallMesh = new THREE.InstancedMesh(geo, panelled('#ffffff', 'xz', true), parts.length); // (coloured per run: its finish)
      // (the trim's boxes meet end to end, over doors and windows too: smoothed outline normals made a tick at each join)
      const capMat = toon({ color: '#b5743f' }); capMat.userData.outlineParameters = { smooth: false };
      lvl.capMesh = new THREE.InstancedMesh(unitBox, capMat, parts.length + lvl.openCaps.length);
      lvl.wallMesh.receiveShadow = true; // (the house's shadow comes from _shadowHouse)
      grp.add(lvl.wallMesh, lvl.capMesh);
    }
  }

  /** Is this tile inside a house (gets a roof, and walls in front of it drop when you're in)? */
  isIndoor(x, z, l = this.lv) { return this.hasFloor(l, x, z) && INDOOR.has(this.levels[l].tiles[z][x]); }

  /**
   * Walls up and roof on (seen from outside), or the cutaway view of floor `level`: roof off, floors
   * above it hidden, and every wall on it with indoor floor behind it (from the camera) down to knee height.
   */
  setView(camPos, target, cut, level = 0, hung = false) {
    const v = this.view, dx = camPos.x - target.x, dz = camPos.z - target.z;
    level = Math.min(level, this.levels.length - 1);
    // only flip sides once the camera is clearly round the other side (no flicker when it's overhead)
    const sx = Math.abs(dx) < 1.5 && v.sx ? v.sx : Math.sign(dx) || 1, sz = Math.abs(dz) < 1.5 && v.sz ? v.sz : Math.sign(dz) || 1;
    if (v.cut === cut && v.level === level && v.hung === hung && (!cut || (v.sx === sx && v.sz === sz))) return;
    v.cut = cut; v.sx = sx; v.sz = sz; v.level = level; v.hung = hung; // hung: pictures etc. stay up on cut-away walls (build mode)
    this._drawWalls();
  }
  _wallCut(l, o, x, z) {
    const v = this.view;
    if (!v.cut || l !== v.level) return false; // (floors below the one you're on keep all their walls up)
    // the tile on the far side of this wall, looking from the camera: a room (the hole over the stairs counts), or no
    // floor at all with a room below it (you're looking down into it)
    const inside = (tx, tz) => this.isIndoor(tx, tz, l) || (this.isHole(l, tx, tz) && INDOOR.has(this.levels[l].tiles[tz][tx]))
      || (l > 0 && (this.levels[l].tiles[tz]?.[tx] ?? '.') === '.' && this.isIndoor(tx, tz, l - 1));
    if (o === 'h') return inside(x, v.sz > 0 ? z - 1 : z);
    return inside(v.sx > 0 ? x - 1 : x, z);
  }
  _drawWalls() {
    const view = this.view;
    this.roofGroup.visible = !view.cut;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), finCol = new THREE.Color();
    this.levels.forEach((lvl, l) => {
      lvl.group.visible = !view.cut || l <= view.level;
      if (!lvl.wallMesh) return;
      const y0 = l * LEVEL_H;
      // Straight runs of the same height become one long box, so the outline only shows at real corners
      // and ends, not at every tile. Instances left over are squashed to nothing.
      const parts = lvl.wallParts, hs = parts.map(p => isLow(p.fin) ? WALL_FINISHES[p.fin].low : this._wallCut(l, p.o, p.ex, p.ez) ? WALL_H : WALL_FULL);
      let n = 0, nc = 0; // (walls cut down for the cutaway get no top trim: they just end)
      const { h: wh, v: wv } = lvl.walls, inkAttr = lvl.wallMesh.geometry.attributes.aInk;
      const hAt = (x, z) => x >= 0 && x < W && z >= 0 && z <= H && !!wh[z * W + x];
      const vAt = (x, z) => x >= 0 && x <= W && z >= 0 && z < H && !!wv[z * (W + 1) + x];
      const hIdx = new Map(parts.map((p, i) => [`${p.o}:${p.ex}:${p.ez}`, i]));
      // One end of a run, at grid point (gx, gz): how far it reaches past the grid line, and whether to ink its
      // two vertical corners (on the - and + side across the run). A corner with a wall going off that way is
      // inside the join, so no ink (it would flicker against the other wall's face). A straight neighbour
      // of a different height (or a door/window) carries on in line: the two meet at the grid line.
      const end = (o, gx, gz, beyondKey, beyondWall, h) => {
        const side = o === 'h' ? [vAt(gx, gz - 1), vAt(gx, gz)] : [hAt(gx - 1, gz), hAt(gx, gz)];
        let ext = WALL_T / 2 - 0.002, ink = [!side[0], !side[1]];
        if (beyondWall) {
          const k = hIdx.get(beyondKey);
          if (k === undefined) ink = [false, false]; // a door or window: its wall piece overlaps this end
          else { ext = 0; if (hs[k] >= h) ink = [false, false]; }
        }
        return { ext, ink };
      };
      for (let i = 0; i < parts.length;) {
        const a = parts[i], h = hs[i];
        if (isLow(a.fin)) { i++; continue; } // (fences and low walls are models, see _buildLevel)
        let j = i + 1;
        while (j < parts.length && hs[j] === h && parts[j].o === a.o && parts[j].fin === a.fin &&
          (a.o === 'h' ? parts[j].ez === a.ez && parts[j].ex === a.ex + (j - i) : parts[j].ex === a.ex && parts[j].ez === a.ez + (j - i))) j++;
        const b = parts[j - 1], len = j - i, isH = a.o === 'h';
        const s = isH ? end('h', a.ex, a.ez, `h:${a.ex - 1}:${a.ez}`, hAt(a.ex - 1, a.ez), h)
                      : end('v', a.ex, a.ez, `v:${a.ex}:${a.ez - 1}`, vAt(a.ex, a.ez - 1), h);
        const e = isH ? end('h', b.ex + 1, b.ez, `h:${b.ex + 1}:${b.ez}`, hAt(b.ex + 1, b.ez), h)
                      : end('v', b.ex, b.ez + 1, `v:${b.ex}:${b.ez + 1}`, vAt(b.ex, b.ez + 1), h);
        // along the run: from the start grid line minus its reach to the end grid line plus its reach
        const off = (e.ext - s.ext) / 2, run = len + s.ext + e.ext;
        const cx = (a.x + b.x) / 2 + (isH ? off : 0), cz = (a.z + b.z) / 2 + (isH ? 0 : off);
        const sx = isH ? run : WALL_T, sz = isH ? WALL_T : run;
        // x-runs stand 1mm taller, so where two cut-down walls cross, one top is on top (no flicker)
        const ht = h + (isH && h !== WALL_FULL ? 0.001 : 0);
        lvl.wallMesh.setMatrixAt(n, mtx.compose(v.set(cx, y0 + ht / 2, cz), q, sc.set(sx, ht, sz)));
        lvl.wallMesh.setColorAt(n, finCol.set((WALL_FINISHES[a.fin] || WALL_FINISHES[1]).color));
        // corners, in box order -x-z, +x-z, -x+z, +x+z (start/end run along x for 'h', along z for 'v')
        const c = isH ? [s.ink[0], e.ink[0], s.ink[1], e.ink[1]] : [s.ink[0], s.ink[1], e.ink[0], e.ink[1]];
        inkAttr.setXYZW(n, ...c.map(Number));
        if (h === WALL_FULL) lvl.capMesh.setMatrixAt(nc++, mtx.compose(v.set(cx, y0 + h + 0.03, cz), q, sc.set(sx + 0.06, 0.06, sz + 0.06)));
        n++; i = j;
      }
      for (const [o, x, z] of lvl.openCaps) { // (over doors and windows, unless their wall's cut down)
        const c = o === 'h' ? tileToWorld(x + 0.5, z) : tileToWorld(x, z + 0.5), len = 1 + WALL_T + 0.06, th = WALL_T + 0.06;
        if (this._wallCut(l, o, x, z)) continue;
        lvl.capMesh.setMatrixAt(nc++, mtx.compose(v.set(c.x, y0 + WALL_FULL + 0.03, c.z), q, sc.set(o === 'h' ? len : th, 0.06, o === 'h' ? th : len)));
      }
      lvl.wallMesh.count = n; lvl.capMesh.count = nc; 
      lvl.wallMesh.instanceMatrix.needsUpdate = lvl.capMesh.instanceMatrix.needsUpdate = inkAttr.needsUpdate = true;
      if (lvl.wallMesh.instanceColor) lvl.wallMesh.instanceColor.needsUpdate = true;
      lvl.wallMesh.computeBoundingSphere(); lvl.capMesh.computeBoundingSphere();
    });
    this.batches.forEach((g, l) => { g.visible = !view.cut || l <= view.level; });
    // Doors and windows: the bits above the cutaway line show when the wall's up, the trim at the cut line
    // when it's down. Whichever are showing get batched like the furniture (rebuilt only when the view changes).
    for (const g of this.openBatches || []) { this.scene.remove(g); g.traverse(o => o.geometry?.dispose()); }
    const perLevel = [];
    for (const it of this.items.values()) {
      const l = it.l || 0, moving = it.group.userData.moving;
      it.group.visible = moving ? false : !view.cut || l <= view.level;
      if (!it.def.opening && !it.def.hung) continue;
      const cut = !(it.def.hung && view.hung) && (it.def.opening ? openingEdges(it.type, it.x, it.z, it.face) : [openingEdge(it.x, it.z, it.face)]).some(e => this._wallCut(l, ...e));
      it.group.updateMatrixWorld(true);
      it.group.traverse(m => {
        if (!m.userData.upper && !m.userData.cutcap) return;
        const on = m.userData.upper ? !cut : false; // (no trim along the cut line either)
        if (it.door?.leaves.some(lf => lf !== m && isAncestor(lf, m))) { m.visible = on; return; } // (door leaves move: drawn live)
        m.visible = on && !!moving;
        if (on && !moving) (perLevel[l] ||= []).push({ o: m, matrix: m.matrixWorld });
      });
    }
    this.openBatches = Array.from(perLevel, (list, l) => {
      const g = new THREE.Group();
      if (list) {
        const { meshes, left } = mergeMeshes(list, true);
        for (const m of meshes) { delete m.userData.merged; m.raycast = () => {}; g.add(m); }
        for (const o of left) o.visible = true;
      }
      g.visible = !view.cut || l <= view.level;
      this.scene.add(g);
      return g;
    });
  }

  /**
   * The house's shadow comes from one plain mesh of all of it, never seen by the camera: every wall at full height
   * (whole over doors and windows), the upper floors' slabs and the roof with its chimney. The walls, floors and roof
   * you see throw none, so the shadow on the garden is the whole house's whatever you look into (the cutaway hides
   * the roof and floors above and cuts walls down), and the sun draws the house in one go instead of dozens.
   */
  _shadowHouse() {
    if (this.shadowMesh) { this.shadowMesh.geometry.dispose(); this.shadowMesh.removeFromParent(); }
    const out = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const box = unitBox.toNonIndexed().attributes.position, v = new THREE.Vector3();
    const addGeo = (pos, mtx) => { for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mtx); out.push(v.x, v.y, v.z); } };
    const addBox = (x, y, z, sx, sy, sz) => addGeo(box, m.compose(p.set(x, y, z), q, sc.set(sx, sy, sz)));
    this.levels.forEach((lvl, l) => {
      const y0 = l * LEVEL_H;
      for (const w of lvl.wallParts || []) if (!isLow(w.fin)) addBox(w.x, y0 + WALL_FULL / 2, w.z, w.sx, WALL_FULL, w.sz);
      for (const [o, x, z] of lvl.openCaps || []) { const c = o === 'h' ? tileToWorld(x + 0.5, z) : tileToWorld(x, z + 0.5); addBox(c.x, y0 + WALL_FULL / 2, c.z, o === 'h' ? 1 + WALL_T : WALL_T, WALL_FULL, o === 'h' ? WALL_T : 1 + WALL_T); }
      if (l) for (let z = 0; z < H; z++) { // the slab, a row of floor at a time
        for (let x = 0; x < W;) {
          if (!this.hasFloor(l, x, z)) { x++; continue; }
          let e = x; while (e < W && this.hasFloor(l, e, z)) e++;
          const c = tileToWorld((x + e) / 2, z + 0.5); addBox(c.x, y0 - 0.1, c.z, e - x, 0.2, 1); x = e;
        }
      }
    });
    this.roofGroup.updateMatrixWorld(true);
    this.roofGroup.traverse(o => { if (o.isMesh && o.geometry.attributes.position) addGeo(o.geometry.index ? o.geometry.toNonIndexed().attributes.position : o.geometry.attributes.position, o.matrixWorld); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeBoundingSphere();
    const mesh = this.shadowMesh = new THREE.Mesh(g, this.shadowMat ||= new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    mesh.castShadow = true; mesh.raycast = () => {}; mesh.layers.set(SHADOW_LAYER); mesh.matrixAutoUpdate = false;
    this.scene.add(mesh);
  }

  /** Roofs: on every floor, over the indoor tiles that don't have another floor above them. */
  _buildRoofs() {
    for (const m of this.roofGroup.children) m.geometry?.dispose(); // (the chimney and tarps go in roofExtras)
    this.roofGroup.clear();
    // Which tiles each storey takes up: its floor (a stairwell's hole too: go by the floor tiles, holes and all), and
    // upstairs also whatever its walls close in over the storey below, floor or not (a double-height room, or walls
    // put up before the floor): the roof goes on top of those walls, not down at the lower storey's height inside them
    const part = this.levels.map((lvl, l) => {
      const t = new Uint8Array(W * H);
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (INDOOR.has(lvl.tiles[z]?.[x]) || (l > 0 && lvl.tiles[z]?.[x] !== undefined && lvl.tiles[z][x] !== '.')) t[z * W + x] = 1;
      return t;
    });
    for (let l = 1; l < this.levels.length; l++) this.onLevel(l, () => {
      const out = new Uint8Array(W * H), q = []; // (reached from the edge of the lot without crossing a wall on this floor)
      const go = (x, z) => { if (x < 0 || z < 0 || x >= W || z >= H || out[z * W + x]) return; out[z * W + x] = 1; q.push(x, z); };
      for (let x = 0; x < W; x++) { go(x, 0); go(x, H - 1); } for (let z = 0; z < H; z++) { go(0, z); go(W - 1, z); }
      while (q.length) {
        const z = q.pop(), x = q.pop();
        if (!this.hasWall('v', x + 1, z)) go(x + 1, z); if (!this.hasWall('v', x, z)) go(x - 1, z);
        if (!this.hasWall('h', x, z + 1)) go(x, z + 1); if (!this.hasWall('h', x, z)) go(x, z - 1);
      }
      for (let i = 0; i < W * H; i++) if (!out[i] && part[l - 1][i]) part[l][i] = 1;
    });
    this.levels.forEach((_, l) => {
      const here = (x, z) => x >= 0 && z >= 0 && x < W && z < H && !!part[l][z * W + x];
      const over = (x, z) => !!part[l + 1] && x >= 0 && z >= 0 && x < W && z < H && !!part[l + 1][z * W + x];
      this._buildRoof(l, (x, z) => here(x, z) && !over(x, z), (x, z) => here(x, z) && over(x, z));
    });
    this._roofExtras();
    this._shadowHouse();
  }
  /** What sits on the roof: a chimney with a TV aerial up at the top, and over each leaky roof (see FURNITURE.roofleak)
   *  a tarp tied down over the hole, with moss round it. Found by dropping a line onto the roof from the sky. */
  _roofExtras() {
    if (this.roofExtra) { this.roofExtra.traverse(o => o.geometry?.dispose()); this.roofExtra.removeFromParent(); }
    const roofs = this.roofGroup.children.filter(m => m.isMesh && m.material !== this.gableMat);
    const g = this.roofExtra = new THREE.Group(); this.roofGroup.add(g);
    if (!roofs.length) return;
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
    const onRoof = (x, z) => {
      const hits = []; ray.set(from.set(x, 60, z), down);
      for (const m of roofs) THREE.Mesh.prototype.raycast.call(m, ray, hits); // (roofs can't be tapped: theirs is switched off)
      hits.sort((a, b) => a.distance - b.distance);
      const h = hits[0]; if (!h) return null;
      const n = h.face.normal.clone(); if (n.y < 0) n.negate();
      return { p: h.point, n };
    };
    const ink = (geo, color, opts) => { const m = new THREE.Mesh(geo, mat(color, opts)); m.raycast = () => {}; g.add(m); return m; };
    // the chimney, at the highest point (not on a flat roof)
    if (this.roof?.s !== 'flat') {
      // (the highest corners of the roof are along the ridge: the one nearest the middle of them)
      let y = -1, ridge = [];
      for (const m of roofs) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const v = a.getY(i); if (v > y + 0.01) { y = v; ridge = []; } if (v > y - 0.01) ridge.push([a.getX(i), a.getZ(i)]); } }
      if (ridge.length) {
        const mx = ridge.reduce((t, r) => t + r[0], 0) / ridge.length, mz = ridge.reduce((t, r) => t + r[1], 0) / ridge.length;
        const [x, z] = ridge.reduce((b, r) => Math.hypot(r[0] - mx, r[1] - mz) < Math.hypot(b[0] - mx, b[1] - mz) ? r : b);
        const cx = x + 0.6, cz = z;
        ink(new THREE.BoxGeometry(0.55, 1.5, 0.55), '#a0533d').position.set(cx, y + 0.2, cz);
        ink(new THREE.BoxGeometry(0.65, 0.1, 0.65), '#7a3b2a').position.set(cx, y + 0.98, cz);
        for (const dx of [-0.12, 0.12]) ink(new THREE.CylinderGeometry(0.06, 0.07, 0.2, 10), '#b8643a').position.set(cx + dx, y + 1.13, cz);
        // the TV aerial, strapped to the side
        ink(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 6), '#3a3d42').position.set(cx + 0.3, y + 1.25, cz);
        ink(new THREE.BoxGeometry(0.03, 0.03, 0.9), '#3a3d42').position.set(cx + 0.3, y + 1.72, cz);
        for (let i = 0; i < 5; i++) ink(new THREE.BoxGeometry(0.34 - i * 0.04, 0.02, 0.02), '#3a3d42').position.set(cx + 0.3, y + 1.72, cz - 0.38 + i * 0.19);
      }
    }
    // tarps over the leaks
    let k = 0;
    for (const it of this.items.values()) {
      if (!it.def.leak) continue;
      const r = onRoof(it.center.x, it.center.z); if (!r) continue;
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), r.n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.3 + (k++ % 3) * 0.5));
      const geo = new THREE.PlaneGeometry(1.6, 1.25, 4, 3), pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 5 + pos.getY(i) * 3) * 0.035); // (lumpy: it's flapping a bit)
      geo.computeVertexNormals();
      const tarp = ink(geo, '#2f7d70', { side: THREE.DoubleSide });
      tarp.quaternion.copy(q); tarp.position.copy(r.p).addScaledVector(r.n, 0.06);
      for (const [cx, cy] of [[-0.74, -0.56], [0.74, -0.56], [-0.74, 0.56], [0.74, 0.56]]) { // tied down at the corners
        const tie = ink(new THREE.SphereGeometry(0.05, 6, 4), '#c9b18a'); tie.position.set(cx, cy, 0.02).applyQuaternion(q).add(tarp.position);
      }
      // moss on the tiles round it
      for (const [dx, dz, s] of [[1.2, 0.5, 0.32], [-1.1, -0.6, 0.26], [0.4, -1.3, 0.22], [-0.6, 1.1, 0.3], [1.6, -0.9, 0.2]]) {
        const m2 = onRoof(it.center.x + dx, it.center.z + dz); if (!m2) continue;
        const moss = ink(new THREE.SphereGeometry(s, 8, 4), '#7a8a3e'); moss.scale.y = 0.18;
        moss.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), m2.n); moss.position.copy(m2.p).addScaledVector(m2.n, 0.02);
      }
    }
  }
  /**
   * A hip roof over the tiles `inside` says, worked out from how far each corner is from the edge
   * (so any shape of house gets a sensible roof), with a little overhang at the eaves.
   */
  _buildRoof(l, inside, covered = () => false) {
    // `covered` = indoor tiles with the next floor on top: the roof stops against that floor instead of
    // dropping to gutter height there (which let the walls below poke through it)
    const base = l * LEVEL_H + WALL_FULL + ROOF_LIFT;
    const style = this.roof?.s || 'hip', color = ROOF_COLORS[this.roof?.c || 0][0];
    let x0 = W, z0 = H, x1 = -1, z1 = -1;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (inside(x, z)) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    if (x1 < 0) return;
    // A gable's ridge runs along the long side of the house; it only slopes across it
    const alongX = x1 - x0 >= z1 - z0;
    const cw = x1 - x0 + 2, ch = z1 - z0 + 2, dist = new Float32Array(cw * ch);
    if (style === 'gable') {
      // per corner: how many indoor tiles to the nearest outdoor one across the ridge (the deeper of the two
      // columns it touches, so the gable ends keep their full height)
      const ins = (a, b) => alongX ? inside(a, b) : inside(b, a);
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const [pa, pb] = alongX ? [x0 + i, z0 + j] : [z0 + j, x0 + i];
        let d = 0;
        for (const c of [pa - 1, pa]) {
          if (!ins(c, pb - 1) && !ins(c, pb)) continue;
          let up = 0, down = 0;
          while (ins(c, pb + up)) up++;
          while (ins(c, pb - 1 - down)) down++;
          d = Math.max(d, Math.min(up, down));
        }
        dist[j * cw + i] = d;
      }
    } else if (style === 'hip') {
      // distance from each tile corner to the nearest outdoor tile (chebyshev: gives hips on rectangles)
      const outs = [];
      for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) if (!inside(x, z)) outs.push(x, z);
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
        const px = x0 + i, pz = z0 + j;
        let d = 1e9;
        for (let k = 0; k < outs.length; k += 2) {
          const dx = Math.max(0, outs[k] - px, px - outs[k] - 1), dz = Math.max(0, outs[k + 1] - pz, pz - outs[k + 1] - 1);
          const c = Math.max(dx, dz); if (c < d) d = c;
        }
        dist[j * cw + i] = d;
      }
    }
    const isEdge = (px, pz) => { let n = 0; for (const [ax, az] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) n += inside(px + ax, pz + az) ? 1 : 0; return n > 0 && n < 4; };
    const height = (i, j) => style === 'flat' ? base + 0.02 : base + Math.min(ROOF_MAX, dist[j * cw + i] * ROOF_SLOPE);
    const touchesCovered = (px, pz) => [[-1, -1], [0, -1], [-1, 0], [0, 0]].some(([ax, az]) => covered(px + ax, pz + az));
    const corner = (i, j) => {
      const px = x0 + i, pz = z0 + j, d = dist[j * cw + i];
      let ox = 0, oz = 0, drop = 0;
      if ((style === 'flat' ? isEdge(px, pz) : d === 0) && !touchesCovered(px, pz)) { // on the edge: push out for the overhang, away from the indoor tiles around it
        let sx = 0, sz = 0, n = 0;
        for (const [ax, az] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (inside(px + ax, pz + az)) { sx += ax ? -1 : 1; sz += az ? -1 : 1; n++; }
        if (n) { ox = -Math.sign(sx) * EAVE; oz = -Math.sign(sz) * EAVE; }
        if (style === 'gable') { if (alongX) ox = 0; else oz = 0; } // gable ends sit flush with the wall
        if (style !== 'flat') drop = EAVE * ROOF_SLOPE;
      }
      // against the floor above: meet it at its floor level (flush with a balcony, tucked under its walls)
      if (d === 0 && style !== 'flat' && touchesCovered(px, pz)) return tileToWorld(px, pz, (l + 1) * LEVEL_H);
      return tileToWorld(px + ox, pz + oz, height(i, j) - drop);
    };
    const pos = [];
    const quad = (a, b, c, d) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (!inside(x, z)) continue;
      const i = x - x0, j = z - z0;
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1);
      // split the square along the diagonal that follows the hip
      const tris = Math.abs(a.y - c.y) >= Math.abs(b.y - d.y) ? [a, c, b, a, d, c] : [a, d, b, b, d, c];
      for (const v of tris) pos.push(v.x, v.y, v.z);
      // a flat roof gets a deep fascia round its edge, so it reads as a slab and not a sheet of paper
      if (style === 'flat') for (const [dx, dz, p, q] of [[1, 0, b, c], [-1, 0, d, a], [0, 1, c, d], [0, -1, a, b]]) {
        if (inside(x + dx, z + dz) || covered(x + dx, z + dz)) continue;
        const lo = (v) => v.clone().setY(v.y - 0.3);
        quad(p, q, lo(q), lo(p));
      }
    }
    // Gable ends: the triangles of wall under the roof at each end of the ridge
    const gab = [];
    if (style === 'gable') for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (!inside(x, z)) continue;
      for (const s of [-1, 1]) {
        const nx = alongX ? x + s : x, nz = alongX ? z : z + s;
        if (inside(nx, nz) || covered(nx, nz)) continue;
        const [pi, pj, qi, qj] = alongX ? [x - x0 + (s > 0 ? 1 : 0), z - z0, x - x0 + (s > 0 ? 1 : 0), z - z0 + 1] : [x - x0, z - z0 + (s > 0 ? 1 : 0), x - x0 + 1, z - z0 + (s > 0 ? 1 : 0)];
        const hp = height(pi, pj), hq = height(qi, qj);
        if (hp <= base + 0.01 && hq <= base + 0.01) continue;
        const P = tileToWorld(x0 + pi, z0 + pj, base), Q = tileToWorld(x0 + qi, z0 + qj, base);
        gab.push(P.x, base - ROOF_LIFT - 0.02, P.z, Q.x, base - ROOF_LIFT - 0.02, Q.z, Q.x, hq, Q.z, P.x, base - ROOF_LIFT - 0.02, P.z, Q.x, hq, Q.z, P.x, hp, P.z);
      }
    }
    if (gab.length) {
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(gab, 3)); gg.computeVertexNormals();
      const gm = new THREE.Mesh(gg, this.gableMat ||= noOutline(toon({ color: WALL_CREAM, side: THREE.DoubleSide })));
      gm.receiveShadow = true; gm.raycast = () => {};
      this.roofGroup.add(gm);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    // each slope a slightly different shade, so the hips read even in flat light; the flat top darkest
    const nrm = geo.attributes.normal, cols = [], col = new THREE.Color();
    for (let i = 0; i < nrm.count; i += 3) {
      const nx = nrm.getX(i), ny = Math.abs(nrm.getY(i)), nz = nrm.getZ(i);
      const k = ny > 0.99 ? (style === 'flat' ? 1 : 0.82) : ny < 0.01 ? 0.75 : Math.abs(nz) > Math.abs(nx) ? (nz > 0 ? 1.08 : 0.9) : (nx > 0 ? 1 : 0.95);
      col.set(color).multiplyScalar(k);
      for (let j = 0; j < 3; j++) cols.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const roof = new THREE.Mesh(geo, style === 'flat' ? (this.flatRoofMat ||= toon({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide })) : (this.roofMat ||= roofMaterial()));
    roof.receiveShadow = true; roof.raycast = () => {};
    this.roofGroup.add(roof);
  }
}
