// More things to fill a house with: what they are, what you can do with them, and what they're built from.
// (The catalog's older pieces live in world.js, which adds these to it.)
//   like  works like that piece for anything that looks for one (somewhere to sleep, somewhere to watch TV from)
//   hung  hangs on the wall behind its tile, and goes when that wall's cut away
const ROUND = [[0, 1], [-1, 0], [1, 0], [0, -1]], WIDE = [[0, 1], [1, 1]];
const act = (id, label, icon, anim, dur, gain, more) => ({ id, label, icon, anim, dur, gain, ...more });
const sit = (id, label, icon, gain, more) => act(id, label, icon, 'sit', 15, gain, { seat: true, ...more });
const TV = act('tv_watch', 'Watch trashy TV', '📺', 'sit', 20, { fun: 5 }, { seat: true });
const BED = (w) => ({
  like: 'bed', w, d: 2, use: w > 1 ? [[0, 2], [1, 2], [-1, 1], [2, 1], [-1, 0], [2, 0]] : [[0, 2], [-1, 1], [1, 1], [-1, 0], [1, 0]], seat: { p: [0, 0.8], y: 0.72, face: 'front' },
});

export const FURNITURE = {
  // ----- kitchen -----
  island: { name: 'Kitchen island', icon: '🔪', cat: 'kitchen', price: 220, w: 2, use: [[0, 1], [1, 1], [0, -1], [1, -1]], actions: [
    act('chop', 'Chop things aggressively', '🔪', 'use', 10, { hunger: 3, fun: 2 }, { skill: { cooking: 0.07 } })] },
  microwave: { name: 'Microwave', icon: '📟', cat: 'kitchen', price: 130, actions: [
    act('nuke', 'Nuke a mystery burrito', '🌯', 'use', 6, { hunger: 6, hygiene: -0.5 })] },
  pantry: { name: 'Pantry', icon: '🥫', cat: 'kitchen', price: 190, actions: [
    act('cereal', 'Eat cereal out of the box', '🥣', 'use', 6, { hunger: 5, fun: 1 })] },
  pedalbin: { name: 'Kitchen bin', icon: '🗑️', cat: 'kitchen', price: 35, use: ROUND, actions: [
    act('binsnack', "Eat something off the top (it's fine)", '🍗', 'use', 4, { hunger: 5, hygiene: -5 })] },
  bistro: { name: 'Breakfast table', icon: '🥐', cat: 'kitchen', price: 90 },
  // ----- bathroom -----
  bathtub: { name: 'Bathtub', icon: '🛁', cat: 'bath', price: 420, d: 2, use: [[1, 0], [1, 1], [-1, 0], [-1, 1], [0, 2]], seat: { p: [0, -0.35], y: -0.08, face: 'front' }, actions: [
    sit('bathsoak', 'Have a bubble bath', '🛁', { hygiene: 8, fun: 2, energy: 1 }, { untilFull: 'hygiene' }),
    sit('bathfart', 'Make your own jacuzzi', '🫧', { fun: 6, hygiene: 1 }, { dur: 6 })] },
  washer: { name: 'Washing machine', icon: '🧺', cat: 'bath', price: 260, actions: [
    act('laundry', 'Wash the one good shirt', '👕', 'use', 8, { hygiene: 4 }),
    act('washersit', 'Lean on it during the spin cycle', '😳', 'twerk', 8, { fun: 7 })] },
  bidet: { name: 'Bidet', icon: '⛲', cat: 'bath', price: 170, seat: { p: [0, 0.1], y: 0, face: 'front' }, actions: [
    sit('bidet', 'Blast off', '⛲', { hygiene: 9, fun: 3 }, { dur: 6 })] },
  towels: { name: 'Towel shelf', icon: '🧻', cat: 'bath', price: 60 },
  // ----- living room -----
  armchair: { name: 'Armchair', icon: '💺', cat: 'living', price: 180, like: 'sofa', use: ROUND, seat: { p: [0, 0.02], y: 0, face: 'front' }, actions: [TV,
    sit('throne', 'Sit like a Bond villain', '😼', { fun: 3, energy: 1 })] },
  loveseat: { name: 'Loveseat', icon: '❤️', cat: 'living', price: 260, like: 'sofa', w: 2, use: WIDE, seat: { p: [0, -0.02], y: 0, face: 'front' }, actions: [TV,
    sit('relax', 'Rot on the couch', '🛋️', { energy: 2, fun: 2 })] },
  beanbag: { name: 'Beanbag', icon: '🫘', cat: 'living', price: 70, like: 'sofa', use: ROUND, seat: { p: [0, 0], y: -0.12, face: 'front' }, actions: [TV,
    sit('beanbag', 'Sink in and never get up', '🫠', { energy: 2, fun: 2 })] },
  bigtv: { name: 'Stupidly big TV', icon: '📺', cat: 'living', price: 900, w: 2, use: WIDE, actions: [{ ...TV, via: 'sofa', gain: { fun: 7 } }] },
  fireplace: { name: 'Fireplace', icon: '🔥', cat: 'living', price: 480, w: 2, light: 0.7, use: WIDE, actions: [
    act('fire', 'Stare into the flames', '🔥', 'idle', 12, { fun: 3, energy: 1 }),
    act('burnmail', 'Burn the junk mail', '📨', 'use', 5, { fun: 5 })] },
  aquarium: { name: 'Aquarium', icon: '🐠', cat: 'living', price: 320, w: 2, use: WIDE, actions: [
    act('fish', 'Tell the fish your secrets', '🐟', 'chat', 10, { social: 4, fun: 2 })] },
  sidetable: { name: 'Side table and lamp', icon: '🛎️', cat: 'living', price: 75, light: 1.05 },
  mediaunit: { name: 'Sideboard', icon: '🗄️', cat: 'living', price: 160, w: 2, use: WIDE },
  // ----- bedroom -----
  singlebed: { name: 'Single bed', icon: '🛌', cat: 'bedroom', price: 220, ...BED(1), actions: [
    act('sleep', 'Sleep like the dead', '😴', 'sleep', 45, { energy: 5 }, { seat: true, untilFull: 'energy' })] },
  waterbed: { name: 'Heart-shaped waterbed', icon: '💘', cat: 'bedroom', price: 950, ...BED(2), actions: [
    act('sleep', 'Sleep like the dead', '😴', 'sleep', 45, { energy: 7, fun: 0.3 }, { seat: true, untilFull: 'energy' }),
    act('slosh', 'Slosh about', '🌊', 'sleep', 8, { fun: 6 }, { seat: true })] },
  dresser: { name: 'Chest of drawers', icon: '🧦', cat: 'bedroom', price: 140, actions: [
    act('outfit', 'Change outfit', '👕', 'idle', 0, {}, { outfit: 'clothes' })] },
  vanity: { name: 'Dressing table', icon: '💄', cat: 'bedroom', price: 210, actions: [
    act('mirror', 'Hype yourself up in the mirror', '🗣️', 'chat', 12, { fun: 0.5 }, { skill: { charisma: 0.09 } }),
    act('look', 'Change your look', '🪞', 'idle', 0, {}, { outfit: 'body' })] },
  hamper: { name: 'Laundry mountain', icon: '🧦', cat: 'bedroom', price: 15, use: ROUND, actions: [
    act('sniff', 'Do the sniff test', '👃', 'use', 4, { fun: 3, hygiene: -1 })] },
  // ----- hobbies -----
  piano: { name: 'Piano', icon: '🎹', cat: 'hobby', price: 750, w: 2, use: WIDE, seat: { p: [0, 0.95], y: 0.04, face: 'back' }, actions: [
    act('piano', 'Play the only song you know', '🎹', 'sitwork', 18, { fun: 5 }, { seat: true, skill: { creativity: 0.09 } })] },
  arcade: { name: 'Arcade machine', icon: '🕹️', cat: 'hobby', price: 520, actions: [
    act('arcade', 'Chase the high score', '🕹️', 'use', 15, { fun: 8, energy: -0.5 }, { skill: { logic: 0.03 } })] },
  guitar: { name: 'Electric guitar', icon: '🎸', cat: 'hobby', price: 240, use: ROUND, actions: [
    act('guitar', 'Play that one riff again', '🎸', 'use', 14, { fun: 6, social: -0.5 }, { skill: { creativity: 0.07 } })] },
  punchbag: { name: 'Punchbag', icon: '🥊', cat: 'hobby', price: 190, use: ROUND, actions: [
    act('punch', 'Punch it and name names', '🥊', 'slap', 12, { fun: 4, energy: -1.5, hygiene: -1 }, { skill: { fitness: 0.09 } })] },
  // ----- decor -----
  monstera: { name: 'Big leafy plant', icon: '🌿', cat: 'decor', price: 55 },
  cactus: { name: 'Cactus', icon: '🌵', cat: 'decor', price: 25, use: ROUND, actions: [
    act('cactus', 'Hug it', '🤗', 'hug', 3, { social: 4, fun: -3 })] },
  statue: { name: 'Tasteful nude statue', icon: '🗿', cat: 'decor', price: 380, use: ROUND, actions: [
    act('statue', 'Appreciate the art', '🧐', 'idle', 6, { fun: 4 })] },
  grandclock: { name: 'Grandfather clock', icon: '🕰️', cat: 'decor', price: 270 },
  lavalamp: { name: 'Lava lamp', icon: '🫠', cat: 'decor', price: 65, light: 0.95 },
  screen: { name: 'Folding screen', icon: '🪭', cat: 'decor', price: 110, w: 2 },
  rug_round: { name: 'Round rug', icon: '🔴', cat: 'decor', price: 70, w: 2, d: 2, block: false },
  painting: { name: 'Landscape painting', icon: '🖼️', cat: 'decor', price: 90, hung: true, block: false },
  portrait: { name: 'Portrait of your own arse', icon: '🍑', cat: 'decor', price: 140, hung: true, block: false },
  wallshelf: { name: 'Wall shelf', icon: '📚', cat: 'decor', price: 45, hung: true, block: false },
};

const OAK = '#b98a5a', WALNUT = '#6f4a32', CREAM = '#f1e6d0', STEEL = '#b8c0c8', INK = '#2b2d35', GOLD = '#d8b24a', PORCELAIN = '#f5f5f0';
const TEAL = '#3f8f8a', MUSTARD = '#e0a63c', RUST = '#c9623f', NAVY = '#39527d', SAGE = '#86a17a', BLUSH = '#e3a59b';

/** The models, from the same building blocks as the rest of the furniture: front faces +z, centred on the footprint. */
export function furnitureModels({ box, cyl, blob, mat }) {
  const lit = (m, c) => { m.material = mat(c, { emissive: c, emissiveIntensity: 0.5 }); m.castShadow = false; return m; }; // it glows
  const glow = (g, w, h, d, c, x, y, z) => lit(box(g, w, h, d, c, x, y, z), c);
  const disc = (g, r, c, x, y, z, t = 0.03, seg = 20) => { const m = cyl(g, r, r, t, c, x, y, z, seg); m.rotation.x = Math.PI / 2; return m; }; // facing you
  const legs = (g, w, d, h, c = WALNUT, t = 0.06) => { for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) box(g, t, h, t, c, x, h / 2, z); };
  const blobs = (g, c, list) => { for (const [x, y, z, r] of list) blob(g, r, c, x, y, z, 1); };
  const counter = (g) => { box(g, 0.98, 0.82, 0.75, '#c99566', 0, 0.41, -0.1); box(g, 1.0, 0.06, 0.8, '#e9e4da', 0, 0.85, -0.1); box(g, 0.3, 0.03, 0.02, '#7a5236', 0, 0.66, 0.28); }; // (same as the plain one)
  const frame = (g, w, h, c) => { box(g, w, h, 0.05, c, 0, 1.5, -0.39); box(g, w - 0.1, h - 0.1, 0.02, CREAM, 0, 1.5, -0.36); };
  /** Something with arms to sit on: w metres wide, n cushions. */
  const couch = (g, w, n, c, dark, light) => {
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.3, 0.3]) box(g, 0.06, 0.1, 0.06, WALNUT, x, 0.05, z);
    box(g, w, 0.26, 0.8, c, 0, 0.22, 0); box(g, w, 0.56, 0.2, dark, 0, 0.62, -0.32);
    for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) box(g, 0.18, 0.36, 0.82, dark, x, 0.46, 0);
    const cw = (w - 0.34) / n;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * cw; box(g, cw - 0.02, 0.12, 0.6, light, x, 0.4, 0.08); box(g, cw - 0.04, 0.34, 0.14, light, x, 0.62, -0.18).rotation.x = -0.12; }
  };
  return {
    island(g) {
      box(g, 1.8, 0.72, 0.66, NAVY, 0, 0.45, 0); box(g, 1.72, 0.08, 0.58, INK, 0, 0.04, 0); box(g, 1.94, 0.07, 0.86, OAK, 0, 0.85, 0);
      for (const x of [-0.6, 0, 0.6]) { box(g, 0.54, 0.6, 0.02, '#45618f', x, 0.46, 0.34); box(g, 0.2, 0.025, 0.03, GOLD, x, 0.68, 0.36); }
      box(g, 0.42, 0.03, 0.28, WALNUT, -0.45, 0.9, 0.05); box(g, 0.2, 0.012, 0.05, STEEL, -0.45, 0.92, 0.08); box(g, 0.1, 0.02, 0.035, INK, -0.3, 0.925, 0.08);
      blobs(g, '#d8392f', [[-0.52, 0.94, -0.02, 0.045]]);
      cyl(g, 0.16, 0.1, 0.1, CREAM, 0.5, 0.93, 0, 12); blobs(g, '#e58a2a', [[0.44, 0.99, 0.02, 0.06], [0.55, 0.99, 0.04, 0.06]]); blobs(g, '#7fb04a', [[0.5, 1.0, -0.06, 0.06]]);
    },
    microwave(g) {
      counter(g); box(g, 0.64, 0.36, 0.42, '#d9dde0', 0, 1.07, -0.18); box(g, 0.42, 0.26, 0.02, INK, -0.08, 1.07, 0.035);
      glow(g, 0.1, 0.05, 0.01, '#6fe07a', 0.22, 1.17, 0.035); for (const y of [1.08, 1.02, 0.96]) box(g, 0.1, 0.03, 0.01, '#8d949b', 0.22, y, 0.035);
    },
    pantry(g) {
      box(g, 0.96, 1.95, 0.62, SAGE, 0, 0.99, -0.16);
      for (const x of [-0.235, 0.235]) { box(g, 0.43, 1.1, 0.02, '#97b18b', x, 1.32, 0.155); box(g, 0.43, 0.6, 0.02, '#97b18b', x, 0.4, 0.155); }
      for (const x of [-0.06, 0.06]) for (const y of [1.1, 0.55]) box(g, 0.025, 0.16, 0.03, GOLD, x, y, 0.18);
      box(g, 1.0, 0.05, 0.66, CREAM, 0, 1.98, -0.16); box(g, 0.24, 0.2, 0.2, OAK, -0.24, 2.1, -0.15); cyl(g, 0.08, 0.08, 0.18, RUST, 0.2, 2.09, -0.15, 10);
    },
    pedalbin(g) {
      cyl(g, 0.2, 0.18, 0.52, STEEL, 0, 0.28, 0, 14); cyl(g, 0.21, 0.21, 0.05, INK, 0, 0.56, 0, 14); cyl(g, 0.19, 0.19, 0.04, INK, 0, 0.02, 0, 14);
      box(g, 0.1, 0.03, 0.1, INK, 0, 0.04, 0.2); box(g, 0.16, 0.05, 0.1, '#e8c15a', 0.05, 0.6, 0.02).rotation.z = 0.4;
    },
    bistro(g) {
      cyl(g, 0.42, 0.42, 0.05, CREAM, 0, 0.74, 0, 20); cyl(g, 0.04, 0.05, 0.7, INK, 0, 0.37, 0, 8); cyl(g, 0.22, 0.25, 0.04, INK, 0, 0.02, 0, 14);
      cyl(g, 0.12, 0.09, 0.02, '#ffffff', -0.1, 0.78, 0.08, 12); blobs(g, '#d9a14e', [[-0.1, 0.81, 0.08, 0.05]]); cyl(g, 0.045, 0.035, 0.08, RUST, 0.14, 0.81, -0.04, 10);
    },
    bathtub(g) {
      blobs(g, GOLD, [[-0.3, 0.06, -0.7, 0.07], [0.3, 0.06, -0.7, 0.07], [-0.3, 0.06, 0.7, 0.07], [0.3, 0.06, 0.7, 0.07]]);
      box(g, 0.8, 0.14, 1.7, PORCELAIN, 0, 0.16, 0); // the bottom, then the four sides (higher behind your back)
      for (const s of [-1, 1]) { box(g, 0.1, 0.46, 1.82, PORCELAIN, s * 0.41, 0.36, 0); const h = s < 0 ? 0.62 : 0.46; box(g, 0.8, h, 0.1, PORCELAIN, 0, 0.13 + h / 2, s * 0.87); }
      box(g, 0.74, 0.03, 1.66, '#8ed3e6', 0, 0.46, 0);
      blobs(g, '#ffffff', [[-0.2, 0.5, 0.5, 0.12], [0.1, 0.5, 0.62, 0.14], [0.24, 0.49, 0.36, 0.1], [-0.05, 0.49, 0.4, 0.09], [-0.26, 0.49, 0.2, 0.08]]);
      cyl(g, 0.025, 0.025, 0.3, GOLD, 0, 0.72, 0.88, 8); box(g, 0.04, 0.04, 0.16, GOLD, 0, 0.86, 0.82);
      box(g, 0.1, 0.07, 0.07, '#f3c623', 0.26, 0.52, 0.06); blobs(g, '#f3c623', [[0.29, 0.59, 0.06, 0.04]]); // a duck
    },
    washer(g) {
      box(g, 0.86, 0.9, 0.7, PORCELAIN, 0, 0.45, -0.1); box(g, 0.84, 0.14, 0.02, '#cfd6da', 0, 0.8, 0.255);
      disc(g, 0.27, STEEL, 0, 0.42, 0.26, 0.04); disc(g, 0.21, NAVY, 0, 0.42, 0.275, 0.04); blobs(g, RUST, [[-0.06, 0.36, 0.27, 0.07]]); blobs(g, CREAM, [[0.07, 0.34, 0.27, 0.07]]);
      disc(g, 0.045, INK, 0.28, 0.8, 0.28, 0.03, 10); glow(g, 0.1, 0.03, 0.01, '#6fe07a', 0.1, 0.8, 0.27);
      box(g, 0.2, 0.26, 0.14, '#3aa0ff', -0.24, 1.03, -0.2); box(g, 0.08, 0.05, 0.08, '#ffffff', -0.24, 1.18, -0.2);
    },
    bidet(g) {
      cyl(g, 0.15, 0.13, 0.34, PORCELAIN, 0, 0.17, 0, 12); cyl(g, 0.24, 0.19, 0.1, PORCELAIN, 0, 0.39, 0.03, 16); cyl(g, 0.16, 0.16, 0.02, '#8ed3e6', 0, 0.445, 0.06, 14);
      cyl(g, 0.02, 0.02, 0.14, GOLD, 0, 0.5, -0.16, 8); blobs(g, GOLD, [[-0.09, 0.47, -0.16, 0.03], [0.09, 0.47, -0.16, 0.03]]);
    },
    towels(g) {
      for (const x of [-0.36, 0.36]) box(g, 0.05, 1.3, 0.3, OAK, x, 0.65, -0.3);
      [0.12, 0.5, 0.88, 1.26].forEach((y, i) => {
        box(g, 0.72, 0.04, 0.3, OAK, 0, y, -0.3);
        if (i < 3) for (let k = 0; k < 3; k++) box(g, 0.5, 0.07, 0.24, [CREAM, MUSTARD, TEAL][(i + k) % 3], -0.06, y + 0.06 + k * 0.075, -0.29);
      });
      cyl(g, 0.07, 0.07, 0.12, '#ffffff', -0.2, 1.34, -0.3, 12); cyl(g, 0.05, 0.05, 0.2, SAGE, 0.1, 1.38, -0.3, 10);
    },
    armchair(g) { couch(g, 0.92, 1, MUSTARD, '#c78f2c', '#ecb855'); },
    loveseat(g) {
      couch(g, 1.84, 2, BLUSH, '#cb8a80', '#efbab1');
      box(g, 0.3, 0.28, 0.1, CREAM, -0.6, 0.62, -0.02).rotation.set(-0.2, 0, 0.3); box(g, 0.3, 0.28, 0.1, RUST, 0.6, 0.62, -0.02).rotation.set(-0.2, 0, -0.35);
    },
    beanbag(g) { blob(g, 0.42, NAVY, 0, 0.2, 0.02, 2).scale.set(1, 0.62, 1); blob(g, 0.3, '#45618f', 0, 0.42, -0.22, 2).scale.set(1.1, 0.9, 0.6); },
    bigtv(g) {
      box(g, 1.7, 0.34, 0.42, WALNUT, 0, 0.23, -0.22); for (const x of [-0.42, 0.42]) box(g, 0.78, 0.24, 0.02, '#83583c', x, 0.23, 0);
      box(g, 1.5, 0.08, 0.3, INK, 0, 0.04, -0.22); box(g, 0.5, 0.04, 0.24, INK, 0, 0.42, -0.25); box(g, 1.86, 1.06, 0.06, '#1d1d1f', 0, 0.98, -0.28);
      g.userData.screen = box(g, 1.76, 0.96, 0.01, '#0d1117', 0, 0.98, -0.245, { unique: true, mat: { emissive: '#000000' } }).material;
    },
    fireplace(g) {
      const brick = '#b5654a';
      for (const x of [-0.72, 0.72]) box(g, 0.4, 1.0, 0.5, brick, x, 0.5, -0.22);
      box(g, 1.84, 0.28, 0.5, brick, 0, 1.0, -0.22); box(g, 1.1, 0.9, 0.06, INK, 0, 0.45, -0.44); box(g, 1.84, 0.06, 0.78, '#8d949b', 0, 0.03, -0.08); box(g, 1.96, 0.08, 0.6, WALNUT, 0, 1.18, -0.18);
      for (const [x, y] of [[-0.8, 0.3], [-0.64, 0.6], [0.66, 0.4], [0.8, 0.75], [-0.4, 1.02], [0.3, 0.95]]) box(g, 0.2, 0.08, 0.02, '#9d533b', x, y, 0.035);
      for (const s of [-1, 1]) cyl(g, 0.07, 0.07, 0.6, '#5a3820', 0, 0.13, -0.2, 8).rotation.set(0, s * 0.3, Math.PI / 2);
      for (const [x, h, c, z] of [[-0.16, 0.34, '#ff7a1a', -0.2], [0.14, 0.42, '#ff7a1a', -0.22], [0, 0.3, '#ffd05a', -0.14]]) glow(g, 0.16, h, 0.1, c, x, 0.2 + h / 2, z).rotation.z = x * 0.8;
      cyl(g, 0.07, 0.05, 0.2, TEAL, -0.7, 1.32, -0.2, 10); box(g, 0.2, 0.26, 0.03, GOLD, 0.6, 1.35, -0.2).rotation.x = -0.15; box(g, 0.14, 0.2, 0.02, CREAM, 0.6, 1.35, -0.18).rotation.x = -0.15;
    },
    aquarium(g) {
      box(g, 1.5, 0.6, 0.5, WALNUT, 0, 0.3, -0.15); for (const x of [-0.36, 0.36]) { box(g, 0.66, 0.48, 0.02, '#83583c', x, 0.3, 0.11); blob(g, 0.025, GOLD, x * 0.2, 0.34, 0.13, 1); }
      glow(g, 1.4, 0.56, 0.36, '#4fb5d8', 0, 0.92, -0.17); box(g, 1.46, 0.06, 0.48, INK, 0, 1.23, -0.15); box(g, 1.42, 0.07, 0.42, '#e6cf96', 0, 0.65, -0.15);
      for (const [x, y, c] of [[-0.4, 1.0, '#ff8a2a'], [0.1, 0.85, '#f3c623'], [0.42, 1.04, '#ff8a2a']]) { box(g, 0.15, 0.09, 0.03, c, x, y, 0.03); box(g, 0.06, 0.12, 0.02, c, x - 0.1, y, 0.03); }
      for (const [x, h] of [[-0.58, 0.3], [-0.5, 0.2], [0.58, 0.26]]) box(g, 0.05, h, 0.02, '#4f9d4a', x, 0.68 + h / 2, 0.03);
    },
    sidetable(g) {
      cyl(g, 0.28, 0.28, 0.04, OAK, 0, 0.54, 0, 16); for (let i = 0; i < 3; i++) { const a = i * 2.1; box(g, 0.045, 0.52, 0.045, WALNUT, Math.sin(a) * 0.17, 0.26, Math.cos(a) * 0.17); }
      blob(g, 0.11, TEAL, 0, 0.66, 0, 2); cyl(g, 0.015, 0.015, 0.12, GOLD, 0, 0.8, 0, 6); lit(cyl(g, 0.12, 0.19, 0.22, CREAM, 0, 0.94, 0, 14), '#ffe2a0');
    },
    mediaunit(g) {
      box(g, 1.84, 0.56, 0.46, OAK, 0, 0.46, -0.2); for (const x of [-0.8, 0.8]) for (const z of [-0.36, -0.04]) box(g, 0.06, 0.2, 0.06, WALNUT, x, 0.1, z);
      for (const x of [-0.6, 0, 0.6]) { box(g, 0.56, 0.46, 0.02, x ? '#a67849' : CREAM, x, 0.46, 0.04); blob(g, 0.022, GOLD, x + 0.18, 0.5, 0.06, 1); }
      cyl(g, 0.09, 0.06, 0.2, RUST, -0.6, 0.84, -0.2, 12); for (const [x, h] of [[-0.64, 0.2], [-0.57, 0.26], [-0.6, 0.16]]) box(g, 0.02, h, 0.02, SAGE, x, 0.92 + h / 2, -0.2);
      [NAVY, MUSTARD, SAGE].forEach((c, i) => box(g, 0.3 - i * 0.03, 0.04, 0.2, c, 0.5, 0.76 + i * 0.042, -0.2));
    },
    singlebed(g) {
      box(g, 0.9, 0.26, 1.9, OAK, 0, 0.17, 0); box(g, 0.84, 0.2, 1.82, '#f5f1e8', 0, 0.4, 0); box(g, 0.6, 0.12, 0.32, '#ffffff', 0, 0.55, -0.7);
      box(g, 0.9, 0.08, 1.2, TEAL, 0, 0.5, 0.32); box(g, 0.91, 0.085, 0.16, CREAM, 0, 0.502, -0.22); box(g, 0.94, 0.85, 0.08, OAK, 0, 0.43, -0.95);
    },
    waterbed(g) { // two round lobes at the pillow end, coming to a point at the foot
      const red = '#a8324a', pink = '#e0526c';
      for (const x of [-0.45, 0.45]) { cyl(g, 0.5, 0.5, 0.36, red, x, 0.18, -0.42, 22); cyl(g, 0.46, 0.46, 0.2, pink, x, 0.44, -0.42, 22); cyl(g, 0.18, 0.2, 0.12, '#ffd6dc', x, 0.58, -0.55, 14); }
      box(g, 1.27, 0.35, 1.27, red, 0, 0.176, 0.02).rotation.y = Math.PI / 4; box(g, 1.2, 0.19, 1.2, pink, 0, 0.438, 0.02).rotation.y = Math.PI / 4;
    },
    dresser(g) {
      box(g, 0.94, 0.9, 0.5, '#c99566', 0, 0.53, -0.2); box(g, 0.86, 0.08, 0.42, WALNUT, 0, 0.04, -0.2);
      for (const y of [0.26, 0.53, 0.8]) { box(g, 0.84, 0.23, 0.02, '#dbab7d', 0, y, 0.06); blobs(g, WALNUT, [[-0.22, y, 0.08, 0.025], [0.22, y, 0.08, 0.025]]); }
      box(g, 0.2, 0.04, 0.1, BLUSH, 0.02, 0.9, 0.04).rotation.z = 0.1; cyl(g, 0.05, 0.05, 0.14, TEAL, -0.28, 1.05, -0.2, 10); box(g, 0.2, 0.22, 0.03, GOLD, 0.25, 1.08, -0.25).rotation.x = -0.15;
    },
    vanity(g) {
      box(g, 0.94, 0.14, 0.48, '#f7efe4', 0, 0.7, -0.2); for (const x of [-0.41, 0.41]) for (const z of [-0.38, -0.02]) box(g, 0.05, 0.64, 0.05, '#f7efe4', x, 0.32, z);
      blobs(g, GOLD, [[-0.23, 0.7, 0.05, 0.022], [0.23, 0.7, 0.05, 0.022]]); disc(g, 0.36, GOLD, 0, 1.18, -0.4, 0.03, 24); disc(g, 0.32, '#cfe8f5', 0, 1.18, -0.38, 0.03, 24);
      for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; glow(g, 0.06, 0.06, 0.06, '#fff0b8', Math.sin(a) * 0.36, 1.18 + Math.cos(a) * 0.36, -0.36); }
      box(g, 0.04, 0.12, 0.04, '#d8392f', -0.3, 0.83, -0.15); cyl(g, 0.04, 0.05, 0.1, BLUSH, 0.3, 0.82, -0.15, 8); box(g, 0.14, 0.03, 0.1, INK, 0.12, 0.785, -0.08);
    },
    hamper(g) {
      cyl(g, 0.32, 0.25, 0.46, '#d9b98a', 0, 0.23, 0, 14); cyl(g, 0.33, 0.33, 0.05, OAK, 0, 0.44, 0, 14);
      for (const [x, y, z, r, c] of [[0, 0.52, 0, 0.22, NAVY], [0.14, 0.6, 0.06, 0.15, RUST], [-0.12, 0.62, -0.04, 0.15, CREAM], [0.02, 0.72, 0, 0.13, MUSTARD]]) blob(g, r, c, x, y, z, 1).scale.y = 0.7;
      box(g, 0.09, 0.2, 0.03, '#ffffff', 0.28, 0.42, 0.14).rotation.z = 0.2; box(g, 0.3, 0.05, 0.14, SAGE, -0.3, 0.03, 0.3).rotation.y = 0.5;
    },
    piano(g) {
      box(g, 1.7, 1.1, 0.36, WALNUT, 0, 0.6, -0.28); box(g, 1.76, 0.06, 0.42, '#5a3a26', 0, 1.18, -0.28); box(g, 1.64, 0.12, 0.3, WALNUT, 0, 0.66, 0.02);
      box(g, 1.5, 0.03, 0.2, '#fffaf0', 0, 0.735, 0.05); for (let i = 0; i < 15; i++) if (i % 7 !== 2 && i % 7 !== 6) box(g, 0.045, 0.03, 0.11, INK, -0.7 + i * 0.1, 0.76, 0);
      for (const x of [-0.76, 0.76]) box(g, 0.08, 0.62, 0.08, WALNUT, x, 0.31, 0.1); box(g, 0.5, 0.3, 0.02, CREAM, 0, 0.98, -0.07).rotation.x = -0.15;
      box(g, 0.7, 0.08, 0.34, RUST, 0, 0.46, 0.95); for (const x of [-0.28, 0.28]) box(g, 0.06, 0.42, 0.28, WALNUT, x, 0.21, 0.95); // the stool's on the tile in front
    },
    arcade(g) {
      box(g, 0.76, 0.86, 0.66, '#5b3f8f', 0, 0.43, -0.1); box(g, 0.76, 1.0, 0.4, '#5b3f8f', 0, 1.32, -0.24); box(g, 0.76, 0.1, 0.36, INK, 0, 0.92, 0.1).rotation.x = 0.18;
      glow(g, 0.6, 0.48, 0.02, '#35c4d8', 0, 1.3, -0.03); glow(g, 0.7, 0.18, 0.04, '#ff5fa2', 0, 1.72, -0.03);
      for (const [x, y, c] of [[-0.16, 1.42, '#f3c623'], [0.02, 1.42, '#f3c623'], [0.2, 1.42, '#f3c623'], [-0.07, 1.32, '#d8392f'], [0.11, 1.32, '#d8392f'], [0.02, 1.14, '#ffffff']]) box(g, 0.08, 0.06, 0.01, c, x, y, -0.012);
      cyl(g, 0.015, 0.015, 0.12, STEEL, -0.18, 1.02, 0.14, 6); blob(g, 0.04, '#d8392f', -0.18, 1.1, 0.14, 1); for (const [x, c] of [[0.06, '#f3c623'], [0.18, '#6fe07a']]) cyl(g, 0.035, 0.035, 0.04, c, x, 0.98, 0.12, 10);
      box(g, 0.24, 0.2, 0.02, INK, 0, 0.4, 0.235);
    },
    guitar(g) {
      box(g, 0.3, 0.04, 0.3, INK, -0.12, 0.02, -0.02); box(g, 0.04, 0.5, 0.04, INK, -0.12, 0.25, -0.14);
      disc(g, 0.2, '#d8392f', -0.12, 0.36, 0.02, 0.07, 16); disc(g, 0.15, '#d8392f', -0.12, 0.58, 0, 0.07, 16); box(g, 0.13, 0.24, 0.02, CREAM, -0.1, 0.44, 0.06);
      box(g, 0.06, 0.66, 0.04, OAK, -0.12, 0.98, -0.02); box(g, 0.1, 0.16, 0.04, WALNUT, -0.12, 1.37, -0.02);
      box(g, 0.36, 0.36, 0.24, INK, 0.27, 0.18, -0.2); box(g, 0.3, 0.24, 0.02, '#6b6055', 0.27, 0.15, -0.07); box(g, 0.1, 0.03, 0.01, GOLD, 0.27, 0.32, -0.075); // and the amp
    },
    punchbag(g) {
      cyl(g, 0.3, 0.36, 0.12, INK, 0, 0.06, 0, 16); cyl(g, 0.05, 0.05, 0.3, STEEL, 0, 0.26, 0, 8);
      cyl(g, 0.2, 0.18, 0.95, '#b5302a', 0, 0.88, 0, 16); for (const y of [0.5, 1.26]) cyl(g, 0.205, 0.205, 0.07, CREAM, 0, y, 0, 16); blob(g, 0.2, '#b5302a', 0, 1.35, 0, 2).scale.y = 0.5;
      for (const x of [-0.07, 0.07]) box(g, 0.05, 0.05, 0.02, '#ffffff', x, 1.08, 0.19); box(g, 0.14, 0.025, 0.02, '#ffffff', 0, 0.95, 0.195); // somebody drew a face on it
    },
    monstera(g) {
      cyl(g, 0.22, 0.16, 0.34, CREAM, 0, 0.17, 0, 12); cyl(g, 0.19, 0.19, 0.02, '#4a3325', 0, 0.335, 0, 12);
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4, h = 0.7 + (i % 4) * 0.2, r = 0.16 + (i % 3) * 0.07, x = Math.sin(a) * r, z = Math.cos(a) * r, tilt = Math.atan2(r * 1.3, h - 0.3);
        box(g, 0.02, h - 0.3, 0.02, '#3f7d3a', x * 0.65, 0.3 + (h - 0.3) / 2, z * 0.65).rotation.set(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt);
        const l = blob(g, 0.19, i % 2 ? '#4f9d4a' : '#3f8a44', x * 1.3, h, z * 1.3, 1); l.scale.set(1, 0.16, 1.25); l.rotation.set(0.4 * Math.cos(a), a, -0.4 * Math.sin(a));
      }
    },
    cactus(g) {
      cyl(g, 0.17, 0.12, 0.24, RUST, 0, 0.12, 0, 12); cyl(g, 0.11, 0.11, 0.6, '#5c9a52', 0, 0.52, 0, 10); blob(g, 0.11, '#5c9a52', 0, 0.82, 0, 1);
      for (const [s, y] of [[-1, 0.5], [1, 0.6]]) { box(g, 0.16, 0.09, 0.09, '#5c9a52', s * 0.16, y, 0); box(g, 0.09, 0.26, 0.09, '#5c9a52', s * 0.24, y + 0.1, 0); } blob(g, 0.05, '#ff7aa2', 0.03, 0.94, 0.02, 1);
    },
    statue(g) {
      const M = '#e9e7e0';
      box(g, 0.56, 0.5, 0.56, '#cfcabf', 0, 0.25, 0); box(g, 0.64, 0.06, 0.64, M, 0, 0.52, 0);
      for (const x of [-0.07, 0.07]) { cyl(g, 0.07, 0.055, 0.44, M, x, 0.76, 0, 10); blob(g, 0.1, M, x, 1.0, -0.03, 2); }
      cyl(g, 0.15, 0.11, 0.36, M, 0, 1.22, 0, 12); blob(g, 0.11, M, 0, 1.56, 0, 2);
      box(g, 0.06, 0.34, 0.06, M, 0.2, 1.24, 0).rotation.z = 0.35; box(g, 0.06, 0.34, 0.06, M, -0.21, 1.5, 0).rotation.z = 0.5;
      box(g, 0.13, 0.1, 0.02, '#6fae5a', 0, 0.97, 0.1); // (the council insisted on the leaf)
    },
    grandclock(g) {
      box(g, 0.5, 0.3, 0.34, WALNUT, 0, 0.15, -0.28); box(g, 0.38, 1.1, 0.26, '#83583c', 0, 0.85, -0.3); box(g, 0.5, 0.5, 0.34, WALNUT, 0, 1.62, -0.28); box(g, 0.58, 0.06, 0.4, WALNUT, 0, 1.9, -0.28);
      disc(g, 0.19, '#fffaf0', 0, 1.62, -0.1, 0.02); box(g, 0.025, 0.14, 0.01, INK, 0, 1.68, -0.085); box(g, 0.1, 0.025, 0.01, INK, 0.04, 1.62, -0.085);
      box(g, 0.24, 0.8, 0.01, INK, 0, 0.85, -0.165); box(g, 0.02, 0.5, 0.02, GOLD, 0, 0.95, -0.155); disc(g, 0.07, GOLD, 0, 0.66, -0.15, 0.02, 14);
    },
    lavalamp(g) {
      box(g, 0.5, 0.05, 0.44, WALNUT, 0, 0.5, 0); legs(g, 0.4, 0.34, 0.48); cyl(g, 0.07, 0.11, 0.14, STEEL, 0, 0.6, 0, 12);
      lit(cyl(g, 0.06, 0.1, 0.34, CREAM, 0, 0.84, 0, 14), '#ff5fa2'); blobs(g, '#ffd05a', [[0, 0.76, 0.065, 0.05], [0.02, 0.9, 0.055, 0.035]]); cyl(g, 0.03, 0.07, 0.1, STEEL, 0, 1.06, 0, 12);
    },
    screen(g) {
      [-0.6, 0, 0.6].forEach((x, i) => {
        const r = i % 2 ? -0.3 : 0.3;
        for (const [w, h, d, c, y] of [[0.62, 1.6, 0.04, WALNUT, 0.82], [0.52, 1.46, 0.05, CREAM, 0.82], [0.2, 0.2, 0.06, [RUST, TEAL, MUSTARD][i], 1.1 - i * 0.12]]) box(g, w, h, d, c, x, y, 0).rotation.y = r;
      });
    },
    rug_round(g) { [[0.94, RUST], [0.76, CREAM], [0.58, TEAL], [0.3, MUSTARD]].forEach(([r, c], i) => { cyl(g, r, r, 0.012, c, 0, 0.008 + i * 0.004, 0, 32).castShadow = false; }); },
    painting(g) {
      frame(g, 0.86, 0.62, GOLD); box(g, 0.74, 0.5, 0.01, '#9fd3ee', 0, 1.5, -0.345);
      for (const [x, s] of [[-0.16, 0.2], [0.12, 0.24]]) box(g, s, s, 0.008, '#7d8ba0', x, 1.43, -0.34).rotation.z = Math.PI / 4;
      box(g, 0.74, 0.18, 0.01, '#6aa84f', 0, 1.34, -0.334); disc(g, 0.05, '#f7d774', 0.26, 1.66, -0.338, 0.01, 12);
    },
    portrait(g) {
      frame(g, 0.66, 0.8, WALNUT); box(g, 0.54, 0.68, 0.01, NAVY, 0, 1.5, -0.345);
      for (const x of [-0.095, 0.095]) { blob(g, 0.13, '#f0b48c', x, 1.46, -0.335, 2).scale.set(0.9, 1.1, 0.25); box(g, 0.11, 0.2, 0.01, '#f0b48c', x, 1.26, -0.338); } box(g, 0.3, 0.12, 0.01, '#d8392f', 0, 1.66, -0.338);
    },
    wallshelf(g) {
      for (const y of [1.25, 1.65]) box(g, 0.86, 0.04, 0.22, OAK, 0, y, -0.31);
      [NAVY, RUST, SAGE, MUSTARD, CREAM].forEach((c, i) => { const h = 0.2 + (i % 3) * 0.03; box(g, 0.06, h, 0.14, c, -0.34 + i * 0.07, 1.27 + h / 2, -0.31); });
      cyl(g, 0.07, 0.05, 0.1, RUST, 0.26, 1.32, -0.3, 10); blob(g, 0.11, '#4f9d4a', 0.26, 1.43, -0.3, 1); cyl(g, 0.05, 0.05, 0.12, TEAL, -0.2, 1.73, -0.3, 10); box(g, 0.14, 0.16, 0.03, GOLD, 0.16, 1.75, -0.3);
    },
  };
}
