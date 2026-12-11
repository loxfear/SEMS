// Keeping a grow-op quiet: smell and Officer Dunk's search. Both work on the house as rooms and the ways between
// them (World.houseMap). Pure helpers: main.js turns what they find into heat, toasts and raid outcomes.
import { LOCKS } from './world.js';
import { CROPS } from './farm.js';

/** Plants that give you away: anything not legal, growing or ready to pick. */
export const smelly = (it) => !!it.g && !!CROPS[it.g.c] && !CROPS[it.g.c].legal;
export const FAN_HIDES = 4; // plants one extractor fan covers

/** Which room each item is in (-1: outside, or not in a room at all). */
const roomOfItem = (map, it) => map.roomAt(it.l || 0, it.x, it.z);

/** Rooms that share their air: joined by an open doorway, a gap or stairs (doors are kept shut). leak[z] = the
 *  zone has a window or an open way to the outside. */
function zones(map) {
  const up = map.rooms.map((_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  for (const k of map.links) if (k.open && k.b >= 0) up[find(k.a)] = find(k.b);
  const leak = new Set();
  map.rooms.forEach((r, i) => { if (r.windows) leak.add(find(i)); });
  for (const k of map.links) if (k.open && k.b < 0) leak.add(find(k.a));
  return { zoneOf: find, leak };
}

/** How many plants' smell gets out of the house (plants outdoors always count), and how many are kept in. */
export function smellReport(world) {
  const map = world.houseMap(), { zoneOf, leak } = zones(map), plants = new Map(), fans = new Map();
  let outside = 0;
  for (const it of world.items.values()) {
    const r = roomOfItem(map, it);
    if (smelly(it)) { if (r < 0) outside++; else plants.set(zoneOf(r), (plants.get(zoneOf(r)) || 0) + 1); }
    else if (it.type === 'extractor' && r >= 0) fans.set(zoneOf(r), (fans.get(zoneOf(r)) || 0) + 1);
  }
  let leaking = outside, hidden = 0;
  for (const [z, n] of plants) {
    const left = Math.max(0, n - (fans.get(z) || 0) * FAN_HIDES);
    if (leak.has(z)) { leaking += left; hidden += n - left; } else hidden += n;
  }
  return { leaking, hidden, outside };
}

/** Is there one of these (by type) in the same room as `it`? (Ceiling grow lights, drip lines.) */
export function sameRoomHas(world, it, type, map = world.houseMap()) {
  const r = roomOfItem(map, it);
  if (r < 0) return false;
  for (const o of world.items.values()) if (o.type === type && roomOfItem(map, o) === r) return true;
  return false;
}

/** Officer Dunk has a look round. He starts outside (anything growing out there he finds straight away), and goes
 *  room by room, the cheapest way in first: every room costs him 1 of his patience, every lock what it says in
 *  LOCKS (a steel door stops him, unless your heat is sky-high). The hotter you are, the longer he keeps going.
 *  `hot`: what he's after (plants, unless it's Customs: see still.js). Returns { found: items he found, rooms: how many he searched, stopped: the lock that stopped him, if one did }. */
export function search(world, heat, hot = smelly) {
  const map = world.houseMap(), patience = 1 + heat / 15, n = map.rooms.length; // (heat 45: 4 · 75: 6 · 100: 7.7)
  const lockCost = (lk) => { const c = LOCKS[lk]?.cost || 0; return c === Infinity ? (heat >= 95 ? 5 : Infinity) : c; };
  const dist = new Array(n).fill(Infinity), done = new Array(n).fill(false);
  const next = (from, d) => { // relax the links out of `from` (-1: outside)
    for (const k of map.links) {
      const to = k.a === from ? k.b : k.b === from ? k.a : null;
      if (to === null || to < 0 || done[to]) continue;
      const c = d + 1 + lockCost(k.lk);
      if (c < dist[to]) dist[to] = c;
    }
  };
  next(-1, 0);
  const order = []; // (the rooms in the order he goes through them)
  for (;;) {
    let best = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] <= patience && (best < 0 || dist[i] < dist[best])) best = i;
    if (best < 0) break;
    done[best] = true; order.push(best); next(best, dist[best]);
  }
  // what stopped him: the lock on the cheapest way into a room he didn't get to
  let stopped = null, cheapest = Infinity;
  for (const k of map.links) {
    if (!k.lk) continue;
    const inA = k.a >= 0 && done[k.a], inB = k.b < 0 || done[k.b];
    if (inA === inB) continue;
    const from = k.b < 0 ? 0 : inA ? dist[k.a] : dist[k.b];
    if (from < cheapest) { cheapest = from; stopped = LOCKS[k.lk]; }
  }
  const found = [...world.items.values()].filter(it => { if (!hot(it)) return false; const r = roomOfItem(map, it); return r < 0 || done[r]; });
  return { found, rooms: done.filter(Boolean).length, stopped, order, map };
}
