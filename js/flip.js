// House flipping: every new lot starts as a randomly wrecked house. The wreck is
// generated from the lot code (+ how many times it was flipped), so everyone who
// visits the same lot sees the same mess without having to send it around.
import { CATALOG, DEFAULT_TILES, DEFAULT_ITEMS, footprint, padLayout, LAND_PRICE, BASE_W as W, BASE_H as H } from './world.js';
// The wreck is built on the starting lot (22x20) and then placed in the middle of the map.

export const THEMES = {
  crack: {
    name: 'a former crackhouse', icon: '🏚️',
    intro: 'It smells like regret and burnt spoons. Clean it up, fix it up, flip it for profit.',
    junk: { trash: 5, stain: 6, mattress: 2, bottles: 2, raccoons: 1 }, broken: 0.7, remove: 0.55, rot: 0.25, holes: 6,
  },
  hoarder: {
    name: "a hoarder's paradise", icon: '📰',
    intro: 'Someone kept EVERY newspaper since 1987. Haul it all out and make it livable.',
    junk: { newspapers: 9, trash: 4, stain: 2 }, broken: 0.4, remove: 0.2, rot: 0.1, holes: 2,
  },
  frat: {
    name: 'an abandoned frat house', icon: '🍺',
    intro: 'The party ended in 2011. Nobody cleaned up. Ever.',
    junk: { pizzaboxes: 5, bottles: 5, stain: 5, mattress: 1, trash: 2 }, broken: 0.6, remove: 0.4, rot: 0.15, holes: 4,
  },
  foreclosed: {
    name: 'a foreclosed money pit', icon: '💸',
    intro: 'The bank took everything worth taking. Including the toilet seat.',
    junk: { trash: 3, stain: 3 }, broken: 0.5, remove: 0.75, rot: 0.3, holes: 3,
  },
  raccoon: {
    name: 'a raccoon-infested dump', icon: '🦝',
    intro: 'The raccoons think this is THEIR house. Evict the little bastards.',
    junk: { raccoons: 4, trash: 4, stain: 3 }, broken: 0.6, remove: 0.45, rot: 0.2, holes: 5,
  },
};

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

const KEEP = new Set(['mailbox', 'tree', 'bush']);
const FLOORS = new Set(['f', 't', 'w']);

export function generateWreck(code, flips = 0) {
  const seed = `${code}:${flips}`;
  const R = rng(seed);
  const keys = Object.keys(THEMES);
  const themeId = keys[Math.floor(R() * keys.length)];
  const T = THEMES[themeId];
  const tiles = DEFAULT_TILES.map(r => r.split(''));

  // Furniture: some broken, some gone
  const items = [];
  DEFAULT_ITEMS.forEach(([type, x, z, face], i) => {
    if (KEEP.has(type)) { items.push({ uid: 'd' + i, type, x, z, face }); return; }
    const broken = 'broken_' + type;
    if (CATALOG[broken] && R() < T.broken) items.push({ uid: 'd' + i, type: broken, x, z, face });
    else if (R() >= T.remove) items.push({ uid: 'd' + i, type, x, z, face });
  });

  // Holes in straight wall segments (never the outer corners)
  const wallAt = (x, z) => tiles[z]?.[x] === '#';
  const straight = [];
  for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) {
    if (!wallAt(x, z)) continue;
    const h = wallAt(x - 1, z) && wallAt(x + 1, z) && !wallAt(x, z - 1) && !wallAt(x, z + 1);
    const v = wallAt(x, z - 1) && wallAt(x, z + 1) && !wallAt(x - 1, z) && !wallAt(x + 1, z);
    if (h || v) straight.push([x, z, h]);
  }
  for (let i = 0; i < T.holes && straight.length; i++) {
    const [x, z, h] = straight.splice(Math.floor(R() * straight.length), 1)[0];
    const n = h ? [tiles[z - 1][x], tiles[z + 1][x]] : [tiles[z][x - 1], tiles[z][x + 1]];
    tiles[z][x] = FLOORS.has(n[0]) ? n[0] : FLOORS.has(n[1]) ? n[1] : 'g';
  }

  // Rotten floorboards
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (FLOORS.has(tiles[z][x]) && R() < T.rot) tiles[z][x] = 'x';

  // Junk, placed so every room stays reachable
  const occ = () => {
    const o = new Uint8Array(W * H);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (tiles[z][x] === '#') o[z * W + x] = 1;
    for (const it of items) {
      const d = CATALOG[it.type]; if (!d.block) continue;
      const f = footprint(it.type, it.face);
      for (let zz = it.z; zz < it.z + f.d; zz++) for (let xx = it.x; xx < it.x + f.w; xx++) o[zz * W + xx] = 1;
    }
    return o;
  };
  const reach = (o) => {
    const seen = new Uint8Array(W * H), q = [[6, H - 1]];
    seen[(H - 1) * W + 6] = 1; let n = 0;
    while (q.length) {
      const [x, z] = q.pop(); n++;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz, k = nz * W + nx;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H || seen[k] || o[k]) continue;
        seen[k] = 1; q.push([nx, nz]);
      }
    }
    return { seen, n };
  };
  let uid = 0;
  for (const [type, count] of Object.entries(T.junk)) {
    for (let c = 0; c < count; c++) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const inside = R() < 0.8;
        const x = inside ? 3 + Math.floor(R() * 16) : Math.floor(R() * W);
        const z = inside ? 3 + Math.floor(R() * 12) : 16 + Math.floor(R() * 4);
        const face = ['S', 'E', 'N', 'W'][Math.floor(R() * 4)];
        const f = footprint(type, face);
        if (x + f.w > W || z + f.d > H) continue;
        const o = occ();
        let ok = true;
        for (let zz = z; zz < z + f.d && ok; zz++) for (let xx = x; xx < x + f.w && ok; xx++) {
          if (o[zz * W + xx] || tiles[zz][xx] === 'p' || tiles[zz][xx] === '#') ok = false;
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

  const layout = padLayout({ v: 1, rev: 0, tiles: tiles.map(r => r.join('')), items, meta: { theme: themeId, seed: code, flips, bought: 0 } });
  layout.meta.bought = houseValue(layout);
  return layout;
}

/** What a buyer would pay: furniture + nice floors + walls, minus every mess. */
export function houseValue(layout) {
  let v = 3000;
  for (const it of layout.items) {
    const d = CATALOG[it.type]; if (!d) continue;
    if (d.fixTo) v -= Math.round(CATALOG[d.fixTo].price * 0.4);
    else if (d.junk) v -= 80;
    else v += d.price;
  }
  for (const row of layout.tiles) for (const c of row) {
    if (c === 'o') continue;
    v += Math.round(LAND_PRICE * 0.8); // land you own
    if (c === 'x') v -= 15;
    else if (c === '#') v += 5;
    else if (c === 'w' || c === 't') v += 4;
    else if (c === 'f') v += 3;
  }
  return Math.max(500, v);
}

/** What's still left to do before anyone will buy it. */
export function todo(layout) {
  let junk = 0, broken = 0, rot = 0;
  for (const it of layout.items) { const d = CATALOG[it.type]; if (d?.fixTo) broken++; else if (d?.junk) junk++; }
  for (const row of layout.tiles) for (const c of row) if (c === 'x') rot++;
  return { junk, broken, rot, done: !junk && !broken && !rot };
}
