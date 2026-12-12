// Doing the growing and mixing by hand: little hands-on jobs drawn on the same 360 x 440 canvas as the work games
// (see jobkit.js). Each is (o, c) => { step(dt), draw(g), down(x, y), move(x, y), up(x, y) }; it tells you what to do
// next with o.hint(text) and ends with o.finish(clean): clean = done well (a little bonus), false = done anyway.
import { W, H, clamp, rnd, any, emoji, text, box, scene, stillLoading } from './jobkit.js';
import { CROPS } from './farm.js';

// Painted bits (assets/games/farm_*.webp, painted by Codex): until they've loaded (or if they're missing) the games
// draw their own stand-ins. The greyscale ones are tinted to whatever's being made.
const art = new Map();
const pic = (id) => {
  let im = art.get(id);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = new URL(`../assets/games/farm_${id}.webp`, import.meta.url).href; art.set(id, im); }
  return im.complete && im.naturalWidth ? im : null;
};
const ART = ['pot', 'trowel', 'glove', 'seeds', 'can', 'secateurs', 'stalk', 'leaf', 'fanleaf', 'bud', 'branch', 'bowlin', 'mush', 'growkit', 'shroom', 'pin', 'spray', 'bowl', 'jar', 'board', 'knife', 'spoon', 'portion', 'baggie', 'sealed', 'pad', 'pear', 'tongs_open', 'tongs_shut', 'onion', 'pumpkin', 'barrow', 'saw', 'sunhead', 'tomato_red', 'tomato_green', 'cucumber', 'cucleaf', 'chilli', 'gloves', 'rubberglove', 'patch'];
setTimeout(() => ART.forEach(pic), 8000); // (fetched quietly a little after the game starts, so they're there by the first minigame)
const tints = new Map();
function tinted(id, color) {
  const im = pic(id); if (!im) return null;
  const key = id + color; let c = tints.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const t = c.getContext('2d'); t.drawImage(im, 0, 0);
    t.globalCompositeOperation = 'multiply'; t.fillStyle = mixColor(color, '#ffffff', 0.3); t.fillRect(0, 0, c.width, c.height); // (a bit lighter: multiplying darkens)
    t.globalCompositeOperation = 'destination-in'; t.drawImage(im, 0, 0);
    tints.set(key, c);
  }
  return c;
}
/** The painted backdrop as it is (no wash over it, unlike the work games), or plain colours (and `floor`) till it's loaded. */
const backdrop = (g, color, floor) => {
  const sc = g.scene;
  if (sc?.complete && sc.naturalWidth) { g.drawImage(sc, 0, 0, W, H); return; }
  box(g, 0, 0, W, H, color, 0); floor();
};
/** Draw a picture centred on (x, y), `w` wide (keeping its shape). False if it isn't there. */
const put = (g, im, x, y, w, rot = 0) => {
  if (!im) return false;
  const h = w * im.height / im.width; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore(); return true;
};

const GOOD = '#1d7a46', BAD = '#c0392b', INK = '#23303b';
const seg = (a, b, c, d) => { // do the lines a-b and c-d cross?
  const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
};
const ptSeg = (p, a, b) => { // how far point p is from the line a-b
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
/** Does a swipe a-b come within r of the line c-d? (crossing it, or close enough: fingers aren't exact) */
const near = (a, b, c, d, r) => seg(a, b, c, d) || Math.min(ptSeg(a, c, d), ptSeg(b, c, d), ptSeg(c, a, b), ptSeg(d, a, b)) < r;
const ell = (g, x, y, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, 7); g.fill(); };
const mixColor = (a, b, t) => { const p = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/** The flowerpot, its soil centred on (180, 262), darker the wetter it is (0-1). */
function pot(g, wet = 0) {
  if (pic('pot')) { // (painted: its soil's an ellipse 85% across, 16% down)
    const w = 280, h = w * 380 / 560; put(g, pic('pot'), 180, 262 - 0.16 * h + h / 2, w);
    if (wet > 0) { g.globalAlpha = wet * 0.45; ell(g, 179, 270, 123, 23, '#1e120a'); g.globalAlpha = 1; } // (over the painted soil exactly: measured off the picture)
    return;
  }
  const soil = mixColor('#5a3d2b', '#3a2619', wet);
  g.fillStyle = '#b8643a'; g.beginPath(); g.moveTo(60, 256); g.lineTo(300, 256); g.lineTo(272, 410); g.lineTo(88, 410); g.closePath(); g.fill();
  g.fillStyle = '#a3552f'; g.fillRect(84, 396, 192, 14);
  box(g, 46, 232, 268, 30, '#c97447', 8);
  ell(g, 180, 262, 118, 22, soil);
}

/** A veg patch outdoors: a low wooden frame of soil with three rows, its soil centred on (180, 262) like the pot's. */
function bed(g, wet = 0) {
  if (pic('patch')) { // (painted: see farm_patch.webp; its soil's middle is at 50% across, 42% down)
    const w = 360, h = w * 300 / 560; put(g, pic('patch'), 180, 262 - 0.42 * h + h / 2, w);
    if (wet > 0) { g.globalAlpha = wet * 0.4; ell(g, 180, 262, 138, 24, '#1e120a'); g.globalAlpha = 1; } // (over the painted soil)
    return;
  }
  const soil = mixColor('#5a3d2b', '#3a2619', wet);
  g.fillStyle = '#8a5a3a'; g.beginPath(); g.moveTo(14, 238); g.lineTo(346, 238); g.lineTo(356, 312); g.lineTo(4, 312); g.closePath(); g.fill(); // (the frame, seen from in front and above)
  g.fillStyle = '#6e4529'; g.fillRect(4, 296, 352, 16);
  g.fillStyle = soil; g.beginPath(); g.moveTo(26, 244); g.lineTo(334, 244); g.lineTo(342, 294); g.lineTo(18, 294); g.closePath(); g.fill();
  for (const y of [252, 270, 288]) { g.fillStyle = mixColor('#6a4a35', '#3a2619', wet); g.fillRect(30 - (y - 244) * 0.2, y - 3, 300 + (y - 244) * 0.4, 4); } // (the rows)
  g.strokeStyle = '#3a2a20'; g.lineWidth = 2; g.strokeRect(4, 238, 352, 74);
}
/** The backdrop: the shed, or the back garden if it's outdoors (plain colours till it's painted/loaded). */
const ground = (g, c) => c.out ? backdrop(g, '#bfe0ef', () => { box(g, 0, 150, W, 120, '#9a7a55', 0); box(g, 0, 230, W, 210, '#7fae5a', 0); }) : backdrop(g, '#e8dcc0', () => box(g, 0, 330, W, 110, '#cdb58e', 0));

// ----- planting: dig, drop the seeds in, cover them, water -----
// Nothing to fail: every scoop, tap and swipe moves it on. Dig = scoop and fling clods onto a pile, seeds = each one
// snaps into a little dimple in the hole, cover = swipe the pile back in. Only the watering's judged (see doneWater).
// The soil (the hole's colours, light to dark) and a ragged blob of it: an ellipse with a seeded wobble round its edge
const SOIL = ['#5d2b1b', '#3f1d12', '#2b140d', '#522618']; // (the painted pot's soil is #522618: these are it lighter and darker, the same hue and saturation)
function lumpy(g, x, y, rx, ry, color, seed, jag = 0.2, ink = null) {
  const n = 22; g.beginPath();
  for (let i = 0; i <= n; i++) { // (a few soft bumps round it, not spikes)
    const a = (i % n) / n * Math.PI * 2, k = 1 + jag * (Math.sin(a * 2 + seed) * 0.45 + Math.sin(a * 3 + seed * 1.7) * 0.35 + Math.sin(a * 5 + seed * 2.3) * 0.2);
    const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath(); g.fillStyle = color; g.fill();
  if (ink) { g.strokeStyle = ink; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke(); }
}
export function plantGame(o, c) {
  if (c.crop === CROPS.moon) return kitGame(o, c); // (mushrooms go in a grow kit, not soil)
  const SCOOPS = 4, HX = 180, HY = 264;
  const PILE = [[96, 262], [122, 263], [146, 261], [108, 251], [134, 251], [84, 256], [121, 241], [158, 256]]; // (where the clods land)
  const DIMPLES = [[HX - 15, HY + 1], [HX, HY + 3], [HX + 15, HY + 1]];
  let stage = 'dig', grip = false, inHole = false, pour = 0, scoops = 0, lift = 0, cover = 0, water = 0, held = false, perfect = false, wait = 0, prev = null, px = 180, py = 170, drops = [], pat = 0, dig = 0, dug = false;
  const clods = [], bits = [], seeds = [], glows = [];
  const next = (st, hint) => { stage = st; grip = false; inHole = false; o.hint(hint); o.sound('ding', 0.5); }; // (the next tool waits where it is till you press again)
  const REST = [292, 168]; // (where a tool hovers till you pick it up)
  const inZone = (x, y) => ((x - HX) / 115) ** 2 + ((y - HY - 2) / 50) ** 2 < 1; // (the trowel's in the soil)
  const burst = (x, y, color, n, sp = 120) => { for (let i = 0; i < n; i++) { const a = -Math.PI * Math.random(); bits.push({ x, y, vx: Math.cos(a) * sp * (0.4 + Math.random()), vy: Math.sin(a) * sp * (0.5 + Math.random()), r: 1.5 + Math.random() * 2.5, c: color, life: 0.6 + Math.random() * 0.3 }); } };
  o.hint('Dig a hole: hold the trowel in the soil (or push it in and pull it out)');
  o.scene(c.out ? 'farm_garden' : 'farm_grow');
  const scoop = () => { // (one scoop: two clods fly out onto the pile)
    scoops++; lift = 1; o.sound('step', 3);
    burst(HX, HY - 4, SOIL[1], 8, 150);
    for (let i = 0; i < 2; i++) {
      const [tx, ty] = PILE[clods.length % PILE.length], t = 0.45 + Math.random() * 0.1;
      clods.push({ x: HX + rnd(-10, 10), y: HY - 6, sx: HX, sy: HY - 6, tx, ty, t: -i * 0.07, dur: t, state: 'fly', r: 11 + Math.random() * 4, rot: Math.random() * 6, spin: rnd(-8, 8), seed: Math.random() * 100 });
    }
    if (scoops === 3 && Math.random() < 0.5) o.pop('🪱 ' + any(['"Oi! I live here!"', '"I was NAPPING"', '"Rude."']), HX - 20, HY - 110, INK); // (a worm, unseen, objects)
    else o.pop(['Scoop!', 'Deeper!', 'Nearly!', 'Lovely hole'][scoops - 1], HX + 50, HY - 60 - scoops * 4, GOOD);
    if (scoops >= SCOOPS) next('seed', 'Hold the packet and give it a shake');
  };
  const sow = (x, y) => { // (the seed goes to whichever dimple's free and nearest: it can't miss)
    const free = DIMPLES.map((d, i) => i).filter(i => !seeds.some(s => s.i === i));
    if (!free.length) return;
    const i = free.sort((a, b) => Math.abs(DIMPLES[a][0] - x) - Math.abs(DIMPLES[b][0] - x))[0];
    seeds.push({ i, x, y: y - 34, sx: x, sy: y - 34, t: 0, in: false });
    o.sound('tick', 1.2);
  };
  const doneWater = () => {
    held = false;
    perfect = water >= LO && water <= HI;
    o.pop(perfect ? 'PERFECT' : water < LO ? 'A bit dry' : 'Drowned it a bit', 180, 150, perfect ? GOOD : BAD);
    stage = 'end'; wait = 0.9;
  };
  const LO = 0.58, HI = 0.78;
  return {
    down(x, y) {
      px = x; py = y; prev = [x, y]; grip = true;
      if (stage === 'dig' && inZone(x, y)) { inHole = true; dig = 0; dug = false; o.sound('tick', 0.8); }
      if (stage === 'seed') pour = 0.15; // (picked up the packet: the first one falls out almost straight away)
      if (stage === 'water') held = true;
    },
    move(x, y) {
      if (prev) {
        const d = Math.hypot(x - prev[0], y - prev[1]);
        if (stage === 'seed') pour -= d / 500; // (shaking it pours them quicker)
        if (stage === 'dig' && grip) { // in, then out again: one scoop
          const z = inZone(x, y);
          if (!inHole && z) { inHole = true; dig = 0; dug = false; o.sound('tick', 0.8); burst(x, HY - 2, SOIL[1], 3, 60); }
          else if (inHole && !z) { inHole = false; if (!dug) scoop(); } // (pulled out before it dug one by itself)
        }
        if (stage === 'cover' && grip) {
          cover += d / 420;
          const due = Math.min(clods.length, Math.floor(cover * clods.length + 0.001)); // (each bit of swiping sends a clod home)
          for (const k of clods) if (k.state === 'pile' && clods.filter(q => q.state !== 'pile').length < due) { k.state = 'back'; k.sx = k.x; k.sy = k.y; k.tx = HX + rnd(-6, 6); k.ty = HY; k.t = 0; k.dur = 0.3; o.sound('step', 1.6); }
        }
        prev = [x, y];
      }
      px = x; py = y;
    },
    up() {
      if (stage === 'dig' && grip && inHole && !dug) scoop(); // (lifting it straight out counts too)
      prev = null; grip = false; inHole = false; if (stage === 'water' && held) doneWater();
    },
    step(dt) {
      lift = Math.max(0, lift - dt * 4); pat = Math.max(0, pat - dt * 3);
      if (stage === 'dig' && grip && inHole && (dig += dt) >= 0.5) { dig = 0; dug = true; scoop(); } // (or just hold it in the soil: a scoop every half second)
      for (const k of clods) {
        if (k.state === 'fly' || k.state === 'back') {
          k.t += dt; const t = clamp(k.t / k.dur, 0, 1), tx = k.tx, ty = k.ty;
          k.x = k.sx + (tx - k.sx) * t; k.y = k.sy + (ty - k.sy) * t - Math.sin(t * Math.PI) * (k.state === 'fly' ? 70 : 40); k.rot += k.spin * dt;
          if (t >= 1 && k.state === 'fly') { k.state = 'pile'; k.x = tx; k.y = ty; burst(tx, ty + 4, SOIL[0], 4, 60); o.sound('step', 1.5); }
          else if (t >= 1) { k.state = 'gone'; burst(HX, HY - 2, SOIL[1], 5, 70); }
        }
      }
      if (stage === 'cover' && cover >= 1 && clods.every(k => k.state === 'gone')) { pat = 1; o.sound('slap', 0.7); burst(HX, HY - 2, SOIL[0], 10, 90); o.pop('Tucked in', HX, HY - 70, GOOD); next('water', 'Hold to water it. Let go in the green'); }
      if (stage === 'seed' && grip && seeds.length < 3 && (pour -= dt) <= 0) { sow(px, py); pour = 0.38; } // (while you hold it, one at a time)
      for (const sd of seeds) if (!sd.in) {
        sd.t += dt; const t = clamp(sd.t / 0.32, 0, 1), [tx, ty] = DIMPLES[sd.i];
        sd.x = sd.sx + (tx - sd.sx) * t; sd.y = sd.sy + (ty - sd.sy) * t * t;
        if (t >= 1) { sd.in = true; o.sound('pop', 1); burst(tx, ty, '#7a5538', 5, 60); glows.push({ x: tx, y: ty, a: 0 }); const n = seeds.filter(s => s.in).length; o.pop(['One!', 'Two!', 'Three!'][n - 1], HX, ty - 40 - n * 22, GOOD); }
      }
      for (const gl of glows) gl.a += dt;
      while (glows[0]?.a > 0.6) glows.shift();
      if (stage === 'seed' && seeds.length >= 3 && seeds.every(s => s.in) && !glows.length) next('cover', 'Cover them up: swipe the soil back in');
      for (const bt of bits) { bt.vy += dt * 500; bt.x += bt.vx * dt; bt.y += bt.vy * dt; bt.life -= dt; }
      for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0) bits.splice(i, 1);
      if (stage === 'water' && held) {
        water += dt * 0.42;
        if (Math.random() < dt * 30) drops.push({ x: 160 + Math.random() * 14, y: 132, v: 120 });
        if (water > 1) { water = 1; doneWater(); }
      }
      for (const d of drops) { d.v += dt * 800; d.y += d.v * dt; }
      drops = drops.filter(d => d.y < 262);
      if (stage === 'end' && (wait -= dt) <= 0) { stage = 'over'; o.finish(perfect); }
    },
    draw(g) {
      ground(g, c);
      (c.bed ? bed : pot)(g, clamp(water * 1.4, 0, 1));
      const open = (scoops / SCOOPS) * (1 - cover);
      if (open > 0) { // the hole: a ragged rim of loose soil, then darker the deeper it goes (the same lumps every time)
        lumpy(g, HX, HY, 10 + open * 30, 4 + open * 9, SOIL[0], 3, 0.16);
        lumpy(g, HX, HY + 1, 7 + open * 26, 3 + open * 7.5, SOIL[1], 7, 0.2);
        lumpy(g, HX + 1, HY + 2, 4 + open * 18, 2 + open * 5, SOIL[2], 11, 0.24);
        for (let i = 0; i < 9; i++) { const a = i * 2.39 + 0.5, w = 13 + open * 30; if (open * 9 > i) ell(g, HX + Math.cos(a) * w, HY + Math.sin(a) * (5 + open * 9) * 0.9, 1.6 + (i % 3), 1.2 + (i % 2), SOIL[0]); } // (crumbs kicked up round it)
      }
      if (stage === 'seed') for (const [i, [x, y]] of DIMPLES.entries()) if (!seeds.some(s => s.i === i && s.in)) ell(g, x, y, 6 + Math.sin(o.t * 6 + i) * 1, 3, '#ffe68a66'); // (where they go)
      for (const gl of glows) { g.globalAlpha = 1 - gl.a / 0.6; g.strokeStyle = '#ffe68a'; g.lineWidth = 3; g.beginPath(); g.ellipse(gl.x, gl.y, 6 + gl.a * 30, 3 + gl.a * 12, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
      for (const sd of seeds) if (!(sd.in && cover > 0.5)) { ell(g, sd.x, sd.y, 5, 3.5, '#e8d6a0', 0.3); ell(g, sd.x - 1.5, sd.y - 1, 1.8, 1, '#fff8'); }
      for (const k of clods) if (k.state !== 'gone') { // (a crumbly lump of the same soil: ragged, inked, a lighter broken top and a few crumbs)
        g.save(); g.translate(k.x, k.y); g.rotate(k.rot);
        const r = k.r, sd = k.seed, lumps = [[0, 0, 0.8], [r * 0.5, -r * 0.15, 0.6], [-r * 0.5, r * 0.05, 0.55], [r * 0.1, -r * 0.4, 0.5]]; // (a few lumps stuck together)
        for (const [lx, ly, f] of lumps) lumpy(g, lx, ly + 2.5, r * f, r * f * 0.8, SOIL[2], sd + lx, 0.22); // (a darker underside, like the bottom of the hole)
        for (const [lx, ly, f] of lumps) lumpy(g, lx, ly, r * f, r * f * 0.8, SOIL[1], sd + lx, 0.22); // (flat, the dug-up colour of the hole's inside)
        lumpy(g, -r * 0.1, -r * 0.3, r * 0.5, r * 0.25, SOIL[0], sd, 0.2); // (and the hole's rim colour on top)
        g.restore();
        if (k.state === 'pile') for (let i = 0; i < 2; i++) ell(g, k.x + Math.cos(sd * 3 + i * 2) * r * 1.3, k.y + r * 0.6 + Math.sin(sd + i) * 2, 1.5, 1.2, SOIL[1]);
      }
      for (const bt of bits) { g.globalAlpha = clamp(bt.life * 2, 0, 1); ell(g, bt.x, bt.y, bt.r, bt.r, bt.c); }
      g.globalAlpha = 1;
      for (const d of drops) ell(g, d.x, d.y, 2.5, 5, '#6fb7e8');
      if (stage === 'over' || stage === 'end') { g.strokeStyle = '#4f9d4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(180, 262); g.lineTo(180, 238); g.stroke(); ell(g, 172, 236, 9, 4, '#6fbf4a', -0.4); ell(g, 188, 236, 9, 4, '#6fbf4a', 0.4); }
      if (stage === 'dig') { // the trowel: sunk in while you push, swung up as a clod flies
        const [tx, ty] = grip ? [px, py + (inHole ? 10 : 0)] : [REST[0], REST[1] + Math.sin(o.t * 3) * 4], rot = inHole ? 0.55 + Math.sin(o.t * 14) * 0.06 : -0.7 * lift;
        if (!put(g, pic('trowel'), tx + 18, ty - 22 - lift * 30, 66, rot)) emoji(g, '🥄', tx + 14, ty - 18 - lift * 30, 46, 0.6 + rot);
      }
      if (stage === 'cover' || (stage === 'water' && pat)) {
        const [gx, gy] = stage !== 'cover' ? [HX, HY - 26 - pat * 20] : grip ? [px, py] : [REST[0], REST[1] + Math.sin(o.t * 3) * 4];
        if (!put(g, pic('glove'), gx + 14, gy - 18, 68, Math.sin(o.t * 10) * (grip ? 0.2 : 0))) emoji(g, '🧤', gx, gy - 14, 46);
      }
      if (stage === 'seed') {
        const [sx, sy] = grip ? [px, py] : [REST[0], REST[1] + 38 + Math.sin(o.t * 3) * 4], tip = grip ? 2.3 + Math.sin(o.t * 22) * 0.18 : 0;
        if (!put(g, pic('seeds'), sx, sy - 38, 48, tip)) box(g, sx - 20, sy - 60, 40, 50, '#f4e7c8', 6);
        if (!grip) emoji(g, c.crop.icon, sx, sy - 37, pic('seeds') ? 20 : 26);
        text(g, `${seeds.filter(s => s.in).length}/3`, sx, sy - 74, 13);
      }
      if (stage === 'water' || stage === 'end') {
        if (!put(g, pic('can'), 214, 118, 120, held ? -0.55 : -0.1)) emoji(g, '🪣', 150, 120, 60, held ? -0.7 : -0.2);
        box(g, 40, 26, 280, 22, '#fff9', 9); box(g, 40 + 280 * LO, 26, 280 * (HI - LO), 22, '#7ccf7c', 6); // (how wet: let go in the green)
        box(g, 44, 30, Math.max(0, 272 * water), 14, '#3f8fd0', 6);
      }
    },
  };
}

// ----- watering: hold the can over it, let go when the bar's in the green -----
export function waterGame(o, c) {
  const LO = 0.58, HI = 0.78;
  let water = 0, held = false, drops = [], stage = 'water', wait = 0, perfect = false;
  const mist = c.crop === CROPS.moon; // (a grow kit gets misted, not watered)
  o.hint(mist ? 'Hold to mist it. Let go in the green' : 'Hold to water it. Let go in the green');
  o.scene(c.out ? 'farm_garden' : 'farm_grow');
  const done = () => {
    held = false; perfect = water >= LO && water <= HI;
    o.pop(perfect ? 'PERFECT' : water < LO ? 'A bit dry' : 'Drowned it a bit', 180, 150, perfect ? GOOD : BAD);
    o.sound(perfect ? 'ding' : 'grumble', 0.5); stage = 'end'; wait = 0.8;
  };
  return {
    down() { if (stage === 'water') held = true; },
    up() { if (stage === 'water' && held) done(); },
    step(dt) {
      if (stage === 'water' && held) {
        water += dt * 0.42;
        if (mist) { for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) drops.push({ x: 199, y: 112, vx: -rnd(50, 120), v: rnd(70, 150), a: 1 }); }
        else if (Math.random() < dt * 30) drops.push({ x: 160 + Math.random() * 14, y: 132, v: 120 });
        if (water > 1) { water = 1; done(); }
      }
      for (const d of drops) { if (mist) { d.x += d.vx * dt; d.y += d.v * dt; d.a -= dt * 1.1; } else { d.v += dt * 800; d.y += d.v * dt; } }
      drops = drops.filter(d => mist ? d.a > 0 : d.y < 262);
      if (stage === 'end' && (wait -= dt) <= 0) { stage = 'over'; o.finish(perfect); }
    },
    draw(g) {
      ground(g, c);
      g.save(); g.translate(o.dx || 0, 0);
      const k = 0.4 + c.grown * 0.6; // (the plant, as far as it's got)
      if (mist) { // the grow kit, with what's come up so far
        growKit(g); const top = kitTop();
        if (water > 0) { g.globalAlpha = clamp(water * 1.4, 0, 1) * 0.3; ell(g, KIT.x, top - 16, 96, 18, '#5a7da0'); g.globalAlpha = 1; }
        for (let i = 0; i < 4; i++) { const x = KIT.x - 72 + i * 48; if (c.grown > 0.4 + i * 0.12) shroom(g, x, top + (i % 2 ? 6 : -3), 40 + c.grown * 40); else pin(g, x, top + 6, 0.8 + c.grown); }
        for (const d of drops) { g.globalAlpha = clamp(d.a, 0, 1) * 0.7; ell(g, d.x, d.y, 3, 3, '#cfe8f7'); } g.globalAlpha = 1;
        g.restore();
        if (!put(g, pic('spray'), 252, 156, 112, held ? -0.15 : 0)) emoji(g, '🧴', 240, 150, 56);
        box(g, 40, 26, 280, 22, '#fff9', 9); box(g, 40 + 280 * LO, 26, 280 * (HI - LO), 22, '#7ccf7c', 6);
        box(g, 44, 30, Math.max(0, 272 * water), 14, '#3f8fd0', 6);
        return;
      }
      (c.bed ? bed : pot)(g, clamp(water * 1.4, 0, 1));
      const stalk = pic('stalk'), leaf = pic(c.crop === CROPS.giggle ? 'fanleaf' : 'leaf');
      if (stalk && leaf) { // (painted: a little version of the plant you'll harvest)
        const h = 165 * k, lw = 72 * k, lh = lw * leaf.height / leaf.width;
        for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
          const y = 262 - h * (0.3 + i * 0.25) - (s > 0 ? 8 : 0), a = s > 0 ? -0.35 : Math.PI + 0.35;
          g.save(); g.translate(180, y); g.rotate(a); if (s < 0) g.scale(1, -1); g.drawImage(leaf, 0, -lh / 2, lw, lh); g.restore();
        }
        g.drawImage(stalk, 180 - h * 120 / 640 / 2, 262 - h, h * 120 / 640, h);
      } else {
        g.strokeStyle = '#4f9d4a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(180, 262); g.lineTo(180, 262 - 70 * k); g.stroke();
        for (let i = 0; i < 3; i++) { const y = 262 - (24 + i * 20) * k; ell(g, 166, y, 14 * k, 6 * k, c.crop.leaf, -0.4); ell(g, 194, y - 6, 14 * k, 6 * k, c.crop.leaf, 0.4); }
      }
      for (const d of drops) ell(g, d.x, d.y, 2.5, 5, '#6fb7e8');
      g.restore();
      if (!put(g, pic('can'), 214, 118, 120, held ? -0.55 : -0.1)) emoji(g, '🪣', 150, 120, 60, held ? -0.7 : -0.2);
      box(g, 40, 26, 280, 22, '#fff9', 9); box(g, 40 + 280 * LO, 26, 280 * (HI - LO), 22, '#7ccf7c', 6);
      box(g, 44, 30, Math.max(0, 272 * water), 14, '#3f8fd0', 6);
    },
  };
}

// ----- mushrooms: a grow kit, not a pot. Slice each grown one off at the stem; the little pins are left to grow -----
const KIT = { x: 160, top: 168, w: 290 }; // (its white top: 66% across, its front edge 38% down)
const kitTop = () => KIT.top + 0.38 * KIT.w * 400 / 520; // (where things stand on it)
function growKit(g) {
  if (put(g, pic('growkit'), KIT.x, KIT.top + KIT.w * 400 / 520 / 2, KIT.w)) return;
  box(g, KIT.x - 120, KIT.top + 30, 240, 170, '#b98a57', 10); ell(g, KIT.x, kitTop(), 104, 16, '#f4f1ea');
}
function shroom(g, x, y, h, rot = 0) { // standing on (x, y), h tall
  const im = pic('shroom');
  if (im) { const w = h * im.width / im.height; g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(im, -w / 2, -h, w, h); g.restore(); return; }
  g.save(); g.translate(x, y); g.rotate(rot); box(g, -4, -h * 0.5, 8, h * 0.5, '#efe6d2', 3); ell(g, 0, -h * 0.62, h * 0.3, h * 0.2, '#6f5aa8'); g.restore();
}
function pin(g, x, y, s = 1) {
  if (!put(g, pic('pin'), x, y - 14 * s, 22 * s)) { box(g, x - 2, y - 10 * s, 4, 10 * s, '#efe6d2', 2); ell(g, x, y - 11 * s, 6 * s, 4 * s, '#6f5aa8'); }
}
// ----- starting a grow kit (planting mushrooms): squirt spores into it, mist it, then lights off -----
// The spots are where they'll come up (the harvest's mushrooms stand along the same white top). Only the misting's judged.
export function kitGame(o, c) {
  const top = kitTop(), SPOTS = [[96, top - 8], [138, top], [182, top - 8], [224, top]].map(([x, y]) => ({ x, y, fill: 0, in: false, a: 0 }));
  const LO = 0.58, HI = 0.78, REST = [300, 170];
  let stage = 'spore', grip = false, px = 180, py = 170, water = 0, held = false, perfect = false, wait = 0, dark = 0, drops = [], pull = 0;
  const next = (st, hint) => { stage = st; grip = false; o.hint(hint); o.sound('ding', 0.5); };
  const at = () => SPOTS.find(s => !s.in && Math.hypot(px - s.x, py + 6 - s.y) < 30); // (the needle's tip is just below your finger)
  o.hint('Squirt the spores in: hold the syringe on each spot');
  o.scene('farm_grow');
  const doneMist = () => {
    held = false; perfect = water >= LO && water <= HI;
    o.pop(perfect ? 'PERFECT' : water < LO ? 'A bit dry' : 'Soggy', 180, 150, perfect ? GOOD : BAD);
    o.sound(perfect ? 'ding' : 'grumble', 0.5);
    stage = 'pause'; wait = 0.8;
  };
  return {
    down(x, y) { px = x; py = y; grip = true; if (stage === 'mist') held = true; if (stage === 'lights') { pull = 1; o.sound('tick', 0.6); stage = 'dark'; o.hint('Shh. They grow in the dark.'); } },
    move(x, y) { px = x; py = y; },
    up() { grip = false; if (stage === 'mist' && held) doneMist(); },
    step(dt) {
      if (stage === 'spore' && grip) {
        const s = at();
        if (s && (s.fill += dt * 2.2) >= 1) {
          s.in = true; s.fill = 1; o.sound('pop', 1.1);
          const n = SPOTS.filter(q => q.in).length;
          o.pop(['One', 'Two', 'Three', 'Four!'][n - 1], s.x, s.y - 50, GOOD);
          if (n === SPOTS.length) next('mist', 'Hold to mist it. Let go in the green');
        }
      }
      for (const s of SPOTS) if (s.in) s.a = Math.min(1, s.a + dt * 1.5); // (the white threads creep out from it)
      if (stage === 'mist' && held) {
        water += dt * 0.42;
        for (let i = 0; i < 2; i++) if (Math.random() < dt * 40) drops.push({ x: 199, y: 112, vx: -rnd(50, 120), v: rnd(70, 150), a: 1 });
        if (water > 1) { water = 1; doneMist(); }
      }
      for (const d of drops) { d.x += d.vx * dt; d.y += d.v * dt; d.a -= dt * 1.1; }
      drops = drops.filter(d => d.a > 0);
      if (stage === 'pause' && (wait -= dt) <= 0) next('lights', 'Moon Caps like it dark: pull the light off');
      pull = Math.max(0, pull - dt * 3);
      if (stage === 'dark') { dark = Math.min(1, dark + dt * 1.6); if (dark >= 1 && (wait += dt) > 0.9) { stage = 'over'; o.finish(perfect); } }
    },
    draw(g) {
      backdrop(g, '#dfe9d2', () => box(g, 0, 360, W, 80, '#cdb58e', 0));
      growKit(g);
      if (water > 0) { g.globalAlpha = clamp(water * 1.4, 0, 1) * 0.3; ell(g, KIT.x, top - 16, 96, 18, '#5a7da0'); g.globalAlpha = 1; }
      for (const [i, s] of SPOTS.entries()) {
        if (!s.in && stage === 'spore') { // (where to put it: a soft pulsing ring, filling as you squirt)
          g.strokeStyle = '#7a5aa8aa'; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, s.y, 13 + Math.sin(o.t * 5 + i) * 1.5, 5, 0, 0, 7); g.stroke();
          if (s.fill > 0) ell(g, s.x, s.y, 11 * s.fill, 4 * s.fill, '#5b4a7a');
        }
        if (s.in) { // a dark spore dot with fine white threads spreading round it
          g.strokeStyle = (c.crop.fruit || '#7fd6e0') + 'cc'; g.lineWidth = 1.6; g.beginPath();
          for (let k = 0; k < 9; k++) { const a = k * 0.7 + i, r = (10 + (k % 3) * 6) * s.a; g.moveTo(s.x, s.y); g.quadraticCurveTo(s.x + Math.cos(a) * r * 0.6 + 3, s.y + Math.sin(a) * r * 0.25, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.38); }
          g.stroke(); ell(g, s.x, s.y, 5, 2.5, '#4b3d63');
        }
      }
      for (const d of drops) { g.globalAlpha = clamp(d.a, 0, 1) * 0.7; ell(g, d.x, d.y, 3, 3, '#cfe8f7'); } g.globalAlpha = 1;
      if (stage === 'spore') { // the spore syringe, its needle pointing down at your finger
        const [sx, sy] = grip ? [px, py] : [REST[0], REST[1] + Math.sin(o.t * 3) * 4], s = at(), squeeze = grip && s ? Math.sin(o.t * 18) * 2 : 0;
        emoji(g, '💉', sx, sy - 30 + squeeze, 58, -0.785);
        text(g, `${SPOTS.filter(q => q.in).length}/4`, sx, sy - 72, 13);
      }
      if (stage === 'mist' || stage === 'pause') {
        if (!put(g, pic('spray'), 252, 156, 112, held ? -0.15 : 0)) emoji(g, '🧴', 240, 150, 56);
        box(g, 40, 26, 280, 22, '#fff9', 9); box(g, 40 + 280 * LO, 26, 280 * (HI - LO), 22, '#7ccf7c', 6);
        box(g, 44, 30, Math.max(0, 272 * water), 14, '#3f8fd0', 6);
      }
      if (dark > 0) { // lights off: dark, with the spots glowing faintly (they're Moon Caps)
        g.globalAlpha = dark * 0.78; g.fillStyle = '#0d1020'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; // (not box(): a full-screen one is the backdrop)
        for (const [i, s] of SPOTS.entries()) { g.globalAlpha = dark * (0.5 + Math.sin(o.t * 3 + i * 1.7) * 0.25); ell(g, s.x, s.y, 9, 3.5, c.crop.fruit || '#7fd6e0'); } g.globalAlpha = 1;
        if (dark >= 1) text(g, 'Shh. Growing.', 180, 150, 20, '#cfe8f7');
      }
      if (stage === 'lights' || stage === 'dark') { // the pull cord, hanging from the top: tap it
        const y = 150 + pull * 26 + (stage === 'lights' ? Math.sin(o.t * 4) * 3 : 0);
        g.strokeStyle = '#d8d2c0'; g.lineWidth = 2; g.beginPath(); g.moveTo(300, 0); g.lineTo(300, y); g.stroke();
        ell(g, 300, y + 8, 7, 10, '#e9e2cc'); g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.ellipse(300, y + 8, 7, 10, 0, 0, 7); g.stroke();
        if (stage === 'lights') text(g, 'pull', 300, y + 34, 13, INK);
      }
    },
  };
}
export function mushGame(o, c) {
  const n = c.n, basket = { x: 318, y: 402 }, top = kitTop(), shrooms = [], pins = [];
  for (let i = 0; i < n; i++) { // (spread along the white top, the back ones a bit higher)
    const x = KIT.x - 88 + (i + 0.5) * 176 / n + rnd(-5, 5), y = top + (i % 2 ? 2 : -8), h = rnd(74, 96);
    shrooms.push({ x, y, h, cut: false, home: false, fx: x, fy: y, r: 0 });
  }
  for (let i = 0; i < Math.min(3, n - 1); i++) pins.push({ x: (shrooms[i].x + shrooms[i + 1].x) / 2, y: top + 10 }); // (in front, between them)
  let prev = null, px = 180, py = 200, got = 0, wait = 0, over = false;
  o.hint('Slice each mushroom off at the stem. Swipe away: the little ones are too small to catch.');
  o.scene('farm_grow');
  return {
    down(x, y) { prev = [x, y]; px = x; py = y; },
    move(x, y) {
      if (prev && !over) {
        for (const m of shrooms) if (!m.cut && near(prev, [x, y], [m.x, m.y - 3], [m.x, m.y - m.h * 0.55], 10)) {
          m.cut = true; o.sound('pop', 0.5); o.pop(['Snip!', 'Lovely', 'Clean cut'][got % 3], m.x, m.y - m.h - 10, GOOD);
        }
      }
      px = x; py = y; if (prev) prev = [x, y];
    },
    up() { prev = null; },
    step(dt) {
      for (const m of shrooms) if (m.cut && !m.home) {
        m.fx += (basket.x - m.fx) * Math.min(1, dt * 4); m.fy += (basket.y - 6 - m.fy) * Math.min(1, dt * 4); m.r += dt * 5;
        if (Math.hypot(m.fx - basket.x, m.fy - basket.y + 6) < 6) { m.home = true; got++; }
      }
      if (!over && got >= n) { over = true; wait = 0.7; o.hint('Every one, and the little ones left to grow.'); }
      if (over && (wait -= dt) <= 0 && wait > -1) { wait = -2; o.finish(true); }
    },
    draw(g) {
      backdrop(g, '#dfe9d2', () => box(g, 0, 360, W, 80, '#cdb58e', 0));
      g.save(); g.translate(o.dx || 0, 0);
      growKit(g);
      for (const m of [...shrooms].sort((a, b) => a.y - b.y)) if (!m.cut) shroom(g, m.x, m.y, m.h); else ell(g, m.x, m.y - 1, 5, 2.5, '#e8dcc0'); // (a little cut stump left)
      for (const q of pins) pin(g, q.x, q.y); // (too small to catch: the knife goes over them)
      for (const m of shrooms) if (m.cut && !m.home) shroom(g, m.fx, m.fy, m.h * 0.8, m.r);
      g.restore();
      emoji(g, '🧺', basket.x, basket.y, 58); text(g, `${got}/${n}`, basket.x, basket.y - 44, 15, INK, 'center', 200, 4);
      if (!put(g, pic('knife'), px + 16, py - 16, 64)) emoji(g, '🔪', px + 12, py - 12, 40, -0.6);
    },
  };
}

// ----- cactus: grab each prickly pear with tongs and hold till it twists off the pad -----
const CACTUS_PADS = [[180, 238, 34, 64, 0], [127, 206, 24, 40, -0.55], [234, 192, 24, 42, 0.5], [190, 150, 19, 30, 0.22]]; // x, y, rx, ry, tilt
const FRUIT_SPOTS = [[164, 178], [200, 176], [108, 170], [254, 154], [196, 120], [146, 232], [216, 230], [126, 206]];
function cactusPad(g, x, y, rx, ry, rot) {
  const im = pic('pad'); if (im) { g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(im, -rx * 1.05, -ry * 1.05, rx * 2.1, ry * 2.1); g.restore(); return; }
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#4f8a5a'; g.strokeStyle = '#26331f'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.stroke();
  ell(g, -rx * 0.32, -ry * 0.18, rx * 0.32, ry * 0.58, '#62a06b'); // (the light side)
  g.strokeStyle = '#f3ead2'; g.lineWidth = 1.5; g.lineCap = 'round';
  for (let i = -2; i <= 2; i++) for (let j = -3; j <= 3; j++) {
    if ((i + j) % 2) continue;
    const sx = i * rx * 0.34, sy = j * ry * 0.25; if ((sx / rx) ** 2 + (sy / ry) ** 2 > 0.62) continue;
    g.beginPath(); g.moveTo(sx - 3, sy - 3); g.lineTo(sx + 3, sy + 3); g.moveTo(sx + 3, sy - 3); g.lineTo(sx - 3, sy + 3); g.stroke(); // (a little tuft of spines)
  }
  g.restore();
}
function pricklyPear(g, x, y, s = 1, rot = 0) {
  if (put(g, pic('pear'), x, y - 3 * s, 34 * s, rot)) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.fillStyle = '#ff7aa2'; g.strokeStyle = '#4a1f2c'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 0, 11, 15, 0, 0, 7); g.fill(); g.stroke();
  ell(g, -4, -5, 3, 5, '#ffb8cb');
  g.fillStyle = '#7a2e45'; for (const [a, b] of [[-4, 4], [4, -2], [2, 8], [-3, -7], [5, 5]]) { g.beginPath(); g.arc(a, b, 1.2, 0, 7); g.fill(); }
  g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-6, -13); g.lineTo(-3, -19); g.lineTo(0, -14); g.lineTo(3, -19); g.lineTo(6, -13); g.stroke(); // (its little crown)
  g.restore();
}
function tongs(g, x, y, shut) { // the jaws at (x, y), the handles off up and to the right
  if (put(g, pic(shut > 0.7 ? 'tongs_shut' : 'tongs_open'), x + 48, y - 59, 150)) return; // (the jaws meet near the bottom-left corner)
  g.save(); g.translate(x, y); g.rotate(-0.8);
  const gap = 4 + (1 - shut) * 9;
  for (const side of [-1, 1]) {
    const jaw = [4, side * gap], hinge = [92, side * 3];
    for (const [w, col] of [[9, '#26331f'], [5, '#c9ced3']]) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...jaw); g.lineTo(...hinge); g.stroke(); }
    g.fillStyle = '#26331f'; g.beginPath(); g.ellipse(jaw[0], jaw[1], 7, 4, 0, 0, 7); g.fill(); ell(g, jaw[0], jaw[1], 5, 2.5, '#c9ced3');
  }
  box(g, 84, -8, 22, 16, '#b5562f', 6); // (the grip)
  g.restore();
}
export function cactusGame(o, c) {
  const n = c.n, basket = { x: 300, y: 402 }, fruits = [];
  for (let i = 0; i < n; i++) { const [x, y] = FRUIT_SPOTS[i % FRUIT_SPOTS.length], more = i >= FRUIT_SPOTS.length; fruits.push({ x: x + (more ? rnd(-8, 8) : 0), y: y + (more ? rnd(-8, 8) : 0), t: 0, off: false, home: false, fx: 0, fy: 0, r: 0 }); }
  let px = 230, py = 120, pressed = false, held = null, got = 0, wait = 0, over = false;
  const near = (x, y) => fruits.find(f => !f.off && Math.hypot(f.x - x, f.y - y) < 28) || null;
  o.hint('Grab a prickly pear with the tongs and hold on till it twists off.');
  o.scene('farm_grow');
  return {
    down(x, y) { pressed = true; px = x; py = y; held = near(x, y); },
    move(x, y) { px = x; py = y; if (pressed && (!held || Math.hypot(held.x - x, held.y - y) > 36)) held = near(x, y); },
    up() { pressed = false; held = null; },
    step(dt) {
      for (const f of fruits) if (!f.off && f !== held) f.t = Math.max(0, f.t - dt * 2); // (let go and it settles back)
      if (held && !over) {
        held.t += dt / 0.7;
        if (held.t >= 1) { const f = held; f.off = true; f.fx = f.x; f.fy = f.y; held = null; o.sound('pop', 0.6); o.pop(['Twist!', 'Got it', 'Ow-free'][got % 3], f.x, f.y - 28, GOOD); }
      }
      for (const f of fruits) if (f.off && !f.home) {
        f.fx += (basket.x - f.fx) * Math.min(1, dt * 4); f.fy += (basket.y - 14 - f.fy) * Math.min(1, dt * 4); f.r += dt * 6;
        if (Math.hypot(f.fx - basket.x, f.fy - basket.y + 14) < 6) { f.home = true; got++; }
      }
      if (!over && got >= n) { over = true; wait = 0.7; o.hint('Every one, and not a single spine in you.'); }
      if (over && (wait -= dt) <= 0 && wait > -1) { wait = -2; o.finish(true); }
    },
    draw(g) {
      backdrop(g, '#dfe9d2', () => box(g, 0, 360, W, 80, '#cdb58e', 0));
      g.save(); g.translate(o.dx || 0, 0);
      g.save(); g.translate(180, 330); g.scale(0.45, 0.45); g.translate(-180, -330); pot(g); g.restore();
      for (const p of CACTUS_PADS) cactusPad(g, ...p);
      for (const f of fruits) if (!f.off) {
        pricklyPear(g, f.x, f.y, 1 + f.t * 0.12, Math.sin(o.t * 38) * 0.4 * f.t);
        if (f.t > 0) { g.strokeStyle = '#ffffffcc'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(f.x, f.y, 22, -Math.PI / 2, -Math.PI / 2 + f.t * Math.PI * 2); g.stroke(); } // (how close it is to coming off)
      }
      for (const f of fruits) if (f.off && !f.home) pricklyPear(g, f.fx, f.fy, 0.85, f.r);
      g.restore();
      emoji(g, '🧺', basket.x, basket.y, 58); text(g, `${got}/${n}`, basket.x, basket.y - 44, 15, INK, 'center', 200, 4);
      tongs(g, px, py, held ? 1 : pressed ? 0.5 : 0);
    },
  };
}

// ----- the other crops, each picked its own way. picking() is the shared part: the basket, things flying into it, bits of
// dirt and seed bursting off, and finishing once everything's in -----
const POT_Y = (s) => 330 + (262 - 330) * s; // (the soil's middle, with the pot drawn at scale s)
function smallPot(g, s) { g.save(); g.translate(180, 330); g.scale(s, s); g.translate(-180, -330); pot(g); g.restore(); }
function picking(o, n, hint, done, { at = { x: 300, y: 402 }, basket = true } = {}) {
  const flying = [], bits = [];
  let over = false, wait = 0;
  o.hint(hint); o.scene('farm_grow');
  const k = {
    got: 0, sent: 0, at, // (sent: picked so far, counting ones still on their way to the basket)
    send(x, y, draw, s = 1, count = true) { flying.push({ x, y, draw, s, r: 0, count }); if (count) k.sent++; },
    burst(x, y, color, num = 8, up = 160, size = 3) { for (let i = 0; i < num; i++) bits.push({ x, y, vx: rnd(-0.8, 0.8) * up, vy: -rnd(0.3, 1) * up, c: color, s: size * rnd(0.6, 1.3), a: 1 }); },
    step(dt) {
      for (const f of flying) {
        const e = Math.min(1, dt * (f.count ? 4 : 6)); f.x += (at.x - f.x) * e; f.y += (at.y - 14 - f.y) * e; f.r += dt * 6;
        if (Math.hypot(f.x - at.x, f.y - at.y + 14) < 6) { f.home = true; if (f.count) k.got++; }
      }
      for (let i = flying.length; i--;) if (flying[i].home) flying.splice(i, 1);
      for (const b of bits) { b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a -= dt * 1.1; }
      for (let i = bits.length; i--;) if (bits[i].a <= 0) bits.splice(i, 1);
      if (!over && k.got >= n) { over = true; wait = 0.7; o.hint(done); }
      if (over && (wait -= dt) <= 0 && wait > -1) { wait = -2; o.finish(true); }
    },
    back(g) { backdrop(g, '#dfe9d2', () => box(g, 0, 360, W, 80, '#cdb58e', 0)); g.save(); g.translate(o.dx || 0, 0); },
    front(g) {
      for (const b of bits) { g.globalAlpha = clamp(b.a, 0, 1); ell(g, b.x, b.y, b.s, b.s * 0.8, b.c); }
      g.globalAlpha = 1;
      for (const f of flying) f.draw(g, f.x, f.y, f.s * (f.count ? 0.8 : 1), f.r);
      g.restore();
      if (basket) emoji(g, '🧺', at.x, at.y, 58);
      text(g, `${k.got}/${n}`, at.x, at.y - 44, 15, INK, 'center', 200, 4);
    },
  };
  return k;
}
const hand = (g, x, y) => { if (!put(g, pic('glove'), x + 22, y - 18, 70)) emoji(g, '🧤', x + 12, y - 10, 40); };
function leafAt(g, ax, ay, ang, w = 92) { // (one of the painted leaves, from where it joins out to its tip)
  const leaf = pic('leaf');
  if (!leaf) { ell(g, ax + Math.cos(ang) * w * 0.45, ay + Math.sin(ang) * w * 0.45, w * 0.4, w * 0.15, '#5f9e48', ang); return; }
  const h = w * leaf.height / leaf.width, left = Math.abs(ang) > Math.PI / 2;
  g.save(); g.translate(ax, ay); g.rotate(ang); if (left) g.scale(1, -1); g.drawImage(leaf, 0, -h / 2, w, h); g.restore();
}
const plantStalk = (g) => { if (!put(g, pic('stalk'), 180, 196, 40)) { g.strokeStyle = '#4f7a35'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(180, 300); g.lineTo(180, 90); g.stroke(); } };
const twig = (g, a, b, w = 5, col = '#3f6a2b') => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 10, ...b); g.stroke(); };

// onions: they're under the soil. Grab the green tops and pull up till the bulb pops out
function onion(g, x, y, s = 1, rot = 0, sway = 0) { // (x, y): the bulb's middle
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const im = pic('onion'); if (im) { g.rotate(sway * 0.5); g.drawImage(im, -42, -0.72 * 126, 84, 126); g.restore(); return; }
  g.lineCap = 'round';
  for (const [a, l] of [[-0.32, 64], [-0.08, 82], [0.16, 74], [0.4, 56]]) { // (the green tops, from the bulb's neck)
    const ang = a + sway, ex = Math.sin(ang) * l, ey = -22 - Math.cos(ang) * l;
    for (const [w, col] of [[9, '#26331f'], [5.5, '#6fa35a']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(Math.sin(ang * 0.4) * l * 0.5, -22 - l * 0.55, ex, ey); g.stroke(); }
  }
  g.strokeStyle = '#d9c9a8'; g.lineWidth = 1.5; for (const a of [-6, -2, 2, 6]) { g.beginPath(); g.moveTo(a * 0.6, 18); g.lineTo(a, 28); g.stroke(); }
  g.fillStyle = '#c98fb0'; g.strokeStyle = '#4a2236'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, -24); g.bezierCurveTo(20, -12, 28, 10, 0, 20); g.bezierCurveTo(-28, 10, -20, -12, 0, -24); g.fill(); g.stroke();
  g.strokeStyle = '#a8668a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(11, 0, 0, 18); g.moveTo(0, -20); g.quadraticCurveTo(-11, 0, 0, 18); g.stroke();
  ell(g, -8, -3, 3, 7, '#ecc6da');
  g.restore();
}
export function onionGame(o, c) {
  const n = c.n, k = picking(o, n, 'Grab the green tops and pull them straight up.', 'All up, roots and all.'), S = POT_Y(0.7);
  const gap = Math.min(54, 170 / Math.max(1, n - 1));
  const ons = Array.from({ length: n }, (_, i) => ({ x: 180 + (i - (n - 1) / 2) * gap, lift: 0, pull: 0, out: false }));
  let held = null, y0 = 0, px = 230, py = 150, crumbT = 0;
  return {
    down(x, y) {
      px = x; py = y;
      held = ons.filter(q => !q.out && Math.abs(q.x - x) < 50 && y > S - 150 - q.lift * 70 && y < S + 40).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] || null;
      if (held) { y0 = y + held.lift * 30; held.pull = held.lift; }
    },
    move(x, y) { px = x; py = y; if (held) held.pull = clamp((y0 - y) / 30, 0, 1.3); },
    up() { if (held && held.pull >= 0.8) held.lift = 1; held = null; }, // (a quick tug's enough: let go and out it pops)
    step(dt) {
      for (const q of ons) if (!q.out) {
        if (q === held) q.lift += (Math.min(q.pull, 1.05) - q.lift) * Math.min(1, dt * 7);
        if (q === held && q.lift > 0.15 && (crumbT -= dt) <= 0) { crumbT = 0.07; k.burst(q.x + rnd(-12, 12), S, '#4a3222', 1, 90, 2.5); }
        if (q.lift >= 1) {
          q.out = true; held = null; k.burst(q.x, S, '#4a3222', 16, 230, 3.5); o.sound('pop', 0.7);
          o.pop(['Pop!', 'Out it comes', 'Lovely bulb'][k.sent % 3], q.x, S - 140, GOOD);
          k.send(q.x, S - 58, (g, x, y, s, r) => onion(g, x, y, s * 0.7, r));
        }
      }
      k.step(dt);
    },
    draw(g) {
      k.back(g);
      smallPot(g, 0.7);
      for (const q of ons) if (!q.out) {
        const tug = q === held ? q.lift : 0, sh = tug > 0.1 ? Math.sin(o.t * 55) * 2.2 * tug : 0, by = S + 12 - q.lift * 70;
        const sway = q === held ? clamp((px - q.x) * 0.004, -0.3, 0.3) : Math.sin(o.t * 2 + q.x) * 0.04;
        g.save(); g.beginPath(); g.rect(-50, 0, W + 100, S + 3); g.clip(); onion(g, q.x + sh, by, 1, 0, sway); g.restore(); // (only what's above the soil)
        ell(g, q.x, S + 3, 17 + q.lift * 6, 4.5, '#2f2016'); // (the hole it's coming up out of)
      }
      k.front(g);
      hand(g, px, py);
    },
  };
}

// pumpkins: too big for a pot, they lie in the patch. Saw through the stalk, then drag it (or tap it) into the wheelbarrow
function pumpkin(g, x, y, r, rot = 0) { // (x, y): its middle
  if (put(g, pic('pumpkin'), x, y - r * 0.14, r * 2.35, rot)) return;
  g.save(); g.translate(x, y); g.rotate(rot);
  g.strokeStyle = '#4a2a12'; g.lineWidth = 3;
  for (const [dx, w, col] of [[-0.5, 0.5, '#d9771f'], [0.5, 0.5, '#d9771f'], [-0.24, 0.5, '#ec9a3a'], [0.24, 0.5, '#ec9a3a'], [0, 0.4, '#f0a443']]) { g.fillStyle = col; g.beginPath(); g.ellipse(dx * r, 0, w * r, r * 0.78, 0, 0, 7); g.fill(); g.stroke(); }
  ell(g, -0.24 * r, -0.36 * r, 0.1 * r, 0.22 * r, '#ffd08a');
  g.fillStyle = '#5b6b2a'; g.strokeStyle = '#26331f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-6, -r * 0.7); g.lineTo(-4, -r * 0.7 - 16); g.lineTo(6, -r * 0.7 - 18); g.lineTo(6, -r * 0.7); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
function barrow(g, x, y, load, r) {
  g.strokeStyle = '#26331f'; g.lineCap = 'round';
  if (pic('barrow')) { load.forEach((_, i) => pumpkin(g, x - 22 + (i % 2) * 30 + (i > 1 ? 12 : 0), y - 34 - (i > 1 ? 20 : 0), r * 0.6, (i % 2 ? 0.2 : -0.15))); put(g, pic('barrow'), x - 2, y - 4, 156); return; }
  g.lineWidth = 7; g.beginPath(); g.moveTo(x + 30, y - 4); g.lineTo(x + 78, y - 26); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#8a5a32'; g.stroke(); // (a handle)
  load.forEach((_, i) => pumpkin(g, x - 26 + (i % 2) * 34 + (i > 1 ? 14 : 0), y - 30 - (i > 1 ? 22 : 0), r * 0.62, (i % 2 ? 0.2 : -0.15)));
  g.fillStyle = '#6f7d3c'; g.strokeStyle = '#26331f'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x - 60, y - 26); g.lineTo(x + 52, y - 26); g.lineTo(x + 36, y + 12); g.lineTo(x - 46, y + 12); g.closePath(); g.fill(); g.stroke();
  box(g, x - 58, y - 26, 108, 6, '#8a9a4f', 3);
  g.lineWidth = 4; g.beginPath(); g.moveTo(x + 28, y + 12); g.lineTo(x + 30, y + 30); g.stroke();
  ell(g, x - 34, y + 22, 15, 15, '#26331f'); ell(g, x - 34, y + 22, 9, 9, '#5a5a5a'); ell(g, x - 34, y + 22, 3, 3, '#26331f');
}
export function pumpkinGame(o, c) {
  const n = c.n, at = { x: 270, y: 398 }, r = n > 2 ? 40 : 48, V = 226;
  const k = picking(o, n, 'Saw through each stalk. It rolls into the wheelbarrow by itself.', 'All in. Mind your back.', { at, basket: false });
  const span = Math.min(110, 200 / Math.max(1, n - 1));
  const pk = Array.from({ length: n }, (_, i) => { const x = 160 + (i - (n - 1) / 2) * span, y = 312 - (i % 2) * 18; return { x, y, tx: x, ty: y, saw: 0, wait: 0, cut: false, in: false, roll: false, tilt: 0, hop: 0 }; });
  const load = [];
  let px = 260, py = 150, sawing = null, held = null, off = [0, 0], lastX = 0, moved = 0, dustT = 0, sawWob = 0;
  const stemTop = (p) => [p.x, p.y - r * 0.7 - 16];
  const into = (p) => { p.in = true; load.push(p); k.got++; o.sound('pop', 0.8); k.burst(at.x - 10, at.y - 30, '#5a3d2b', 10, 160, 3); o.pop(['Thud!', 'Heavy one', 'In she goes'][(k.got - 1) % 3], at.x - 40, at.y - 90, GOOD); };
  return {
    down(x, y) {
      px = x; py = y; moved = 0; lastX = x;
      sawing = pk.find(p => !p.cut && Math.hypot(stemTop(p)[0] - x, stemTop(p)[1] + 10 - y) < 52) || null;
    },
    move(x, y) {
      moved += Math.hypot(x - px, y - py); px = x; py = y;
      if (held) { held.tx = x + off[0]; held.ty = y + off[1]; return; }
      if (sawing) {
        const [sx, sy] = stemTop(sawing);
        if (Math.hypot(sx - x, sy + 10 - y) > 80) { sawing = null; return; }
        sawing.saw += Math.abs(x - lastX) / 220; sawWob = 1;
        if ((dustT -= Math.abs(x - lastX)) < 0) { dustT = 18; k.burst(sx, sy + 4, '#d9c08a', 2, 110, 2); }
        if (sawing.saw >= 1) { const p = sawing; p.cut = true; p.hop = 1; p.wait = 0.4; sawing = null; o.sound('pop', 0.6); k.burst(sx, sy, '#5b6b2a', 8, 150, 3); o.pop('Free!', sx, sy - 30, GOOD); }
      }
      lastX = x;
    },
    up() {
      sawing = null;
      if (held) {
        const p = held; held = null;
        if (moved < 12 || Math.hypot(p.x - at.x, p.y - (at.y - 30)) < 90) p.roll = true; // (a tap, or dropped near enough: it goes in)
        else p.ty = Math.max(p.ty, 250);
      }
    },
    step(dt) {
      sawWob = Math.max(0, sawWob - dt * 4);
      for (const p of pk) if (!p.in) {
        if (p.roll) { p.x += (at.x - 10 - p.x) * Math.min(1, dt * 4); p.y += (at.y - 40 - p.y) * Math.min(1, dt * 4); p.tilt += dt * 8; if (Math.hypot(p.x - at.x + 10, p.y - at.y + 40) < 12) into(p); continue; }
        if (p.cut && (p.wait -= dt) <= 0) { p.roll = true; continue; } // (a hop, then off it rolls)
        if (p.cut) { const e = Math.min(1, dt * (p === held ? 6 : 8)), vx = (p.tx - p.x) * e; p.x += vx; p.y += (p.ty - p.y) * e; p.tilt = p.tilt * 0.85 + vx * 0.02; } // (heavy: it lags behind your finger)
        p.hop = Math.max(0, p.hop - dt * 3);
      }
      k.step(dt);
    },
    draw(g) {
      k.back(g);
      ell(g, 170, 318, 178, 46, '#5a3d2b'); ell(g, 170, 312, 168, 38, '#654633'); // (the patch)
      g.strokeStyle = '#26331f'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, V + 10); g.bezierCurveTo(90, V - 30, 200, V + 30, 370, V - 6); g.stroke();
      g.strokeStyle = '#5d8f3a'; g.lineWidth = 5; g.stroke(); // (the vine along the back)
      for (const [x, a] of [[40, -2.4], [120, -0.6], [205, -2.7], [300, -0.5]]) leafAt(g, x, V + (x === 120 ? -6 : 2), a, 80);
      for (const p of pk) if (!p.in && !p.cut) { const [sx, sy] = stemTop(p); twig(g, [sx, sy + 2], [sx + 14, V + 4], 5, '#5d8f3a'); } // (each one's stalk up to the vine)
      for (const p of [...pk].sort((a, b) => a.y - b.y)) if (!p.in) {
        pumpkin(g, p.x, p.y - Math.sin(p.hop * Math.PI) * 10, r, p.tilt + (p === sawing ? Math.sin(o.t * 40) * 0.02 : 0));
        if (!p.cut && p.saw > 0) { const [sx, sy] = stemTop(p); g.strokeStyle = '#ffffffcc'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(sx, sy + 4, 18, -Math.PI / 2, -Math.PI / 2 + p.saw * Math.PI * 2); g.stroke(); }
      }
      barrow(g, at.x, at.y, load, r);
      k.front(g);
      if (held) hand(g, px, py); else if (!put(g, pic('saw'), px + 30, py - 4, 96, Math.sin(o.t * 30) * 0.12 * sawWob)) emoji(g, '🪚', px + 16, py - 8, 46, Math.sin(o.t * 30) * 0.15 * sawWob);
    },
  };
}

// sunflowers: one big head. Snip it off, it lands in front of you, then rub the seeds out with your hand
function sunHead(g, x, y, R, rot, seeds) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const im = pic('sunhead');
  if (im) g.drawImage(im, -R, -R, R * 2, R * 2);
  else {
  g.strokeStyle = '#5a3a10'; g.lineWidth = 2.5;
  for (let i = 0; i < 18; i++) { g.save(); g.rotate(i / 18 * Math.PI * 2); g.fillStyle = i % 2 ? '#f2c12e' : '#e8ad1c'; g.beginPath(); g.ellipse(0, -R * 0.8, R * 0.14, R * 0.3, 0, 0, 7); g.fill(); g.stroke(); g.restore(); }
  g.fillStyle = '#5b3418'; g.beginPath(); g.arc(0, 0, R * 0.6, 0, 7); g.fill(); g.stroke();
  }
  for (const sd of seeds) {
    const sx = sd.x * R, sy = sd.y * R;
    if (sd.out) ell(g, sx, sy, R * 0.022, R * 0.022, '#8a5a32');
    else { ell(g, sx, sy, R * 0.028, R * 0.045, '#2a1a0e', sd.a); ell(g, sx, sy, R * 0.01, R * 0.03, '#d9cdb0', sd.a); }
  }
  g.restore();
}
const seedPile = (g, x, y, s, r) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); for (const [a, b, t] of [[-8, 2, 0.4], [0, -4, -0.3], [8, 3, 1], [-3, 7, 2], [5, -9, 0.8], [-10, -6, 1.6]]) { ell(g, a, b, 3.5, 6, '#2a1a0e', t); ell(g, a, b, 1.2, 4, '#d9cdb0', t); } g.restore(); };
export function sunflowerGame(o, c) {
  const n = c.n, k = picking(o, n, 'Snip the head off its stalk.', 'Every last seed. The birds will be furious.'), S = POT_Y(0.45);
  const seeds = []; for (let i = 0; i < 130; i++) { const rr = 0.54 * Math.sqrt((i + 0.5) / 130), a = i * 2.39996; seeds.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr, a, out: false }); }
  const HEAD = { x: 182, y: 96, R: 62, rot: -0.12 }, END = { x: 175, y: 222, R: 122, rot: 0.25 };
  let stage = 'cut', fall = 0, prev = null, px = 250, py = 170, gone = 0, handfuls = 0;
  const headNow = () => { const t = 1 - (1 - fall) ** 3, l = (a, b) => a + (b - a) * t; return { x: l(HEAD.x, END.x), y: l(HEAD.y, END.y) - Math.sin(fall * Math.PI) * 40, R: l(HEAD.R, END.R), rot: l(HEAD.rot, END.rot) + Math.sin(fall * Math.PI) * 0.6 }; };
  const rub = (x, y) => {
    const c0 = Math.cos(END.rot), s0 = Math.sin(END.rot);
    for (const sd of seeds) if (!sd.out) {
      const sx = END.x + (sd.x * c0 - sd.y * s0) * END.R, sy = END.y + (sd.x * s0 + sd.y * c0) * END.R;
      if (Math.hypot(sx - x, sy - y) < 24) { sd.out = true; gone++; k.burst(sx, sy, '#2a1a0e', 1, 120, 2.2); if (gone % 4 === 0) k.send(sx, sy, (g, X, Y) => ell(g, X, Y, 2.5, 4, '#2a1a0e'), 1, false); }
    }
    while (handfuls < n && gone / seeds.length >= (handfuls + 1) / n * 0.85) { handfuls++; o.sound('pop', 0.4); k.send(x, y, seedPile); if (handfuls < n) o.pop(['Lovely', 'Keep rubbing', 'Nearly'][handfuls - 1] || 'More', x, y - 30, GOOD); }
    if (handfuls >= n && stage === 'rub') { stage = 'done'; for (const sd of seeds) sd.out = true; o.pop('Bald!', END.x, END.y - 90, GOOD); }
  };
  return {
    down(x, y) { prev = [x, y]; px = x; py = y; if (stage === 'rub') rub(x, y); },
    move(x, y) {
      if (prev && stage === 'cut' && seg(prev, [x, y], [180, 210], [181, 138])) { stage = 'fall'; o.sound('pop', 0.6); o.pop('Snip!', 180, 150, GOOD); k.burst(181, 160, '#5d9a3e', 7, 130); }
      if (prev && stage === 'rub') { const d = Math.hypot(x - prev[0], y - prev[1]), steps = Math.max(1, Math.ceil(d / 8)); for (let i = 1; i <= steps; i++) rub(prev[0] + (x - prev[0]) * i / steps, prev[1] + (y - prev[1]) * i / steps); }
      px = x; py = y; if (prev) prev = [x, y];
    },
    up() { prev = null; },
    step(dt) {
      if (stage === 'fall' && (fall += dt / 0.65) >= 1) { fall = 1; stage = 'rub'; o.sound('pop', 0.8); k.burst(END.x, END.y + 60, '#e8ad1c', 10, 160, 3); o.hint('Now rub the seeds out of it with your hand.'); }
      k.step(dt);
    },
    draw(g) {
      k.back(g);
      if (fall < 1) {
        g.globalAlpha = 1 - fall;
        smallPot(g, 0.45);
        g.strokeStyle = '#26331f'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(180, S); g.quadraticCurveTo(176, 220, 181, 138); g.stroke(); g.strokeStyle = '#5d9a3e'; g.lineWidth = 8; g.stroke();
        leafAt(g, 179, 250, -2.6, 84); leafAt(g, 179, 214, -0.45, 84);
        if (stage === 'cut') { g.strokeStyle = '#26331f'; g.lineWidth = 10; g.beginPath(); g.moveTo(181, 140); g.lineTo(182, 110); g.stroke(); g.strokeStyle = '#5d9a3e'; g.lineWidth = 6; g.stroke(); }
        g.globalAlpha = 1;
      }
      const h = stage === 'cut' ? { ...HEAD, rot: HEAD.rot + Math.sin(o.t * 1.6) * 0.04 } : headNow();
      sunHead(g, h.x, h.y, h.R, h.rot, seeds);
      k.front(g);
      if (stage === 'cut') { if (!put(g, pic('secateurs'), px + 12, py - 12, 60, prev ? Math.sin(o.t * 30) * 0.2 : 0)) emoji(g, '✂️', px + 10, py - 10, 40); }
      else hand(g, px, py);
    },
  };
}

// tomatoes: pick the red ones (tap them, or sweep over them). The green ones aren't ready and just wobble
function tomato(g, x, y, s, rot, ripe) {
  if (put(g, pic(ripe ? 'tomato_red' : 'tomato_green'), x, y - 3 * s, 42 * s, rot)) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.fillStyle = ripe ? '#d8392f' : '#8cbf4e'; g.strokeStyle = ripe ? '#4a1410' : '#26331f'; g.lineWidth = 2.5;
  g.beginPath(); g.ellipse(0, 0, 17, 15, 0, 0, 7); g.fill(); g.stroke();
  ell(g, -6, -5, 4.5, 3, ripe ? '#ff8f80' : '#cde89a');
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; ell(g, Math.cos(a) * 5, -13 + Math.sin(a) * 2.5, 5.5, 2, '#2f6a2a', a); }
  g.restore();
}
export function tomatoGame(o, c) {
  const n = c.n, k = picking(o, n, 'Pick the red ones off. Tap or swipe over them.', 'All the ripe ones. The green lot can wait.');
  const spots = [[124, 150], [238, 136], [144, 214], [222, 206], [114, 262], [248, 254], [172, 108], [204, 262]].sort(() => Math.random() - 0.5);
  const ts = spots.slice(0, n + 2).map(([x, y], i) => ({ x: x + rnd(-5, 5), y: y + rnd(-5, 5), ripe: i < n, off: false, wob: 0 }));
  let pressed = false, px = 250, py = 160;
  const pick = (x, y, tap) => {
    // (a ripe one anywhere near your finger comes off, even with a green one closer: no wrong answers, the green ones just jiggle)
    const near = (r) => ts.filter(t => !t.off && Math.hypot(t.x - x, t.y - y) < r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const t = near(38).find(t => t.ripe) || near(28)[0];
    if (!t) return;
    if (t.ripe) { t.off = true; o.sound('pop', 0.6); k.burst(t.x, t.y, '#3f7d33', 4, 110, 2.5); o.pop(['Plip!', 'Juicy', 'Ripe one'][k.sent % 3], t.x, t.y - 30, GOOD); k.send(t.x, t.y, (g, X, Y, s, r) => tomato(g, X, Y, s, r, true)); }
    else if (t.wob < 0.4) t.wob = 0.6;
  };
  return {
    down(x, y) { pressed = true; px = x; py = y; pick(x, y, true); },
    move(x, y) { px = x; py = y; if (pressed) pick(x, y, false); },
    up() { pressed = false; },
    step(dt) { for (const t of ts) t.wob = Math.max(0, t.wob - dt * 1.6); k.step(dt); },
    draw(g) {
      k.back(g);
      smallPot(g, 0.45);
      for (const [y, a] of [[262, -2.75], [236, -0.35], [176, -2.55], [150, -0.5], [112, -2.9]]) leafAt(g, 180, y, a, 84);
      plantStalk(g);
      for (const t of ts) if (!t.off) twig(g, [180, t.y - 30], [t.x, t.y - 13], 4);
      for (const t of ts) if (!t.off) tomato(g, t.x, t.y, 1, Math.sin(o.t * 30) * 0.3 * t.wob, t.ripe);
      k.front(g);
      hand(g, px, py);
    },
  };
}

// cucumbers: hiding under big floppy leaves. Brush the leaves aside, then grab what's underneath
function cucumber(g, x, y, s = 1, rot = 0) { // (x, y): its middle; it hangs down
  if (put(g, pic('cucumber'), x, y + 2 * s, 34 * s, rot)) return;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  g.fillStyle = '#3f7d33'; g.strokeStyle = '#1e3318'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(0, 0, 11, 32, 0, 0, 7); g.fill(); g.stroke();
  ell(g, -4, -4, 3, 20, '#6fae5a');
  g.fillStyle = '#d9e8b0'; for (const [a, b] of [[4, -18], [-5, 8], [5, 14], [-3, -14], [3, 0], [-6, 22]]) { g.beginPath(); g.arc(a, b, 1.3, 0, 7); g.fill(); }
  ell(g, 0, 32, 4, 3, '#f2c12e'); // (the old flower)
  g.restore();
}
function bigLeaf(g, x, y, r, rot) { // a big scalloped leaf centred on (x, y), its stalk end off to the left (-x)
  const im = pic('cucleaf');
  if (im) { const w = r * 2.45, h = w * im.height / im.width; g.save(); g.translate(x, y); g.rotate(rot); if (Math.abs(rot) > Math.PI / 2) g.scale(1, -1); g.drawImage(im, -r * 1.2, -h / 2, w, h); g.restore(); return; }
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, 0.86);
  g.fillStyle = '#4a8f3f'; g.strokeStyle = '#1e3318'; g.lineWidth = 3;
  const L = 7, at = (a, rr) => [Math.cos(a) * rr, Math.sin(a) * rr];
  g.beginPath(); g.moveTo(...at(Math.PI, r * 0.7));
  for (let i = 1; i <= L; i++) { const a0 = Math.PI + (i - 1) / L * Math.PI * 2, a1 = Math.PI + i / L * Math.PI * 2; g.quadraticCurveTo(...at((a0 + a1) / 2, r * 1.18), ...at(a1, i === L ? r * 0.7 : r * 0.86)); }
  g.closePath(); g.fill(); g.stroke();
  ell(g, r * 0.1, -r * 0.3, r * 0.45, r * 0.25, '#5fa64f');
  g.strokeStyle = '#2f6a2a'; g.lineWidth = 2; for (const a of [-1.2, -0.5, 0, 0.5, 1.2]) { g.beginPath(); g.moveTo(-r * 0.62, 0); g.lineTo(...at(a, r * 0.8)); g.stroke(); }
  g.restore();
}
export function cucumberGame(o, c) {
  const n = c.n, k = picking(o, n, 'Brush the big leaves aside to find the cucumbers, then grab them.', 'Found every one.');
  const m = n + 2, hide = Array.from({ length: m }, (_, i) => i).sort(() => Math.random() - 0.5).slice(0, n);
  const lv = Array.from({ length: m }, (_, i) => {
    const side = i % 2 ? 1 : -1, y = 116 + i * (168 / (m - 1)), ang = side > 0 ? 0.3 : Math.PI - 0.3;
    return { side, a: [180, y], ang, open: 0, to: 0, cu: hide.includes(i) ? { off: false } : null };
  });
  const centre = (l) => { const ang = l.ang - l.side * 1.45 * l.open; return [l.a[0] + Math.cos(ang) * 66, l.a[1] + Math.sin(ang) * 66, ang]; };
  const cuAt = (l) => [l.a[0] + Math.cos(l.ang) * 64, l.a[1] + Math.sin(l.ang) * 64 + 12];
  let prev = null, px = 250, py = 160;
  const touch = (x, y, tap) => {
    for (const l of lv) if (l.cu && !l.cu.off && l.open > 0.8) { const [cx, cy] = cuAt(l); if (Math.hypot(cx - x, cy - y) < 30) { l.cu.off = true; o.sound('pop', 0.6); o.pop(['Got one', 'Whopper', 'Crunchy'][k.sent % 3], cx, cy - 40, GOOD); k.send(cx, cy, cucumber, 0.9); return; } }
    for (const l of [...lv].reverse()) if (l.to < 1) { const [lx, ly] = centre(l); if (Math.hypot(lx - x, ly - y) < 46) { l.to = 1; o.sound('pop', 0.15); k.burst(lx, ly, '#4a8f3f', 3, 90, 3); if (tap) return; } }
  };
  return {
    down(x, y) { prev = [x, y]; px = x; py = y; touch(x, y, true); },
    move(x, y) { px = x; py = y; if (prev) { touch(x, y, false); prev = [x, y]; } },
    up() { prev = null; },
    step(dt) { for (const l of lv) l.open += (l.to - l.open) * Math.min(1, dt * 7); k.step(dt); },
    draw(g) {
      k.back(g);
      smallPot(g, 0.45);
      g.strokeStyle = '#c9a66b'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(170, 300); g.lineTo(166, 70); g.moveTo(192, 300); g.lineTo(196, 70); g.stroke(); // (canes it climbs)
      plantStalk(g);
      for (const l of lv) if (l.cu && !l.cu.off) { const [cx, cy] = cuAt(l); twig(g, l.a, [cx, cy - 30], 4); cucumber(g, cx, cy, 1, l.side * 0.12); }
      for (const l of lv) { const [lx, ly, ang] = centre(l); twig(g, l.a, [l.a[0] + Math.cos(ang) * 26, l.a[1] + Math.sin(ang) * 26], 4); bigLeaf(g, lx, ly, 44, ang); }
      k.front(g);
      hand(g, px, py);
    },
  };
}

// chillies: gloves on first (they burn), then grab the plant and give it a good shake till they drop off
function chilli(g, x, y, s = 1, rot = 0) { // hanging from (x, y)
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const im = pic('chilli'); if (im) { g.drawImage(im, -13, -9, 26, 26 * im.height / im.width); g.restore(); return; }
  g.fillStyle = '#e0532a'; g.strokeStyle = '#4a1410'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(-7, 4); g.quadraticCurveTo(-10, 28, 5, 42); g.quadraticCurveTo(1, 24, 7, 4); g.closePath(); g.fill(); g.stroke();
  ell(g, -3.5, 15, 1.8, 8, '#ff9a72');
  g.fillStyle = '#3f8a3f'; g.beginPath(); g.ellipse(0, 3, 8.5, 4, 0, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = '#3f8a3f'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(-1, -7); g.stroke();
  g.restore();
}
export function chilliGame(o, c) {
  const n = c.n, k = picking(o, n, 'These burn. Tap the rubber gloves to put them on first.', 'All off, and your fingers are fine.'), S = POT_Y(0.5), P = [180, S], G = { x: 64, y: 388 };
  const spots = [[122, 160], [240, 146], [134, 214], [230, 204], [156, 120], [208, 108]].slice(0, n);
  const ch = spots.map(([x, y]) => ({ x, y, on: true, fx: 0, fy: 0, vx: 0, vy: 0, falling: false, r: 0 }));
  let gloves = false, grab = null, ang = 0, av = 0, shake = 0, cool = 0, px = 250, py = 160, toldOff = -9;
  const world = (x, y) => { const dx = x - P[0], dy = y - P[1], cs = Math.cos(ang), sn = Math.sin(ang); return [P[0] + dx * cs - dy * sn, P[1] + dx * sn + dy * cs]; };
  const onPlant = (x, y) => y < S + 10 && y > 70 && Math.abs(x - 180) < 130;
  return {
    down(x, y) {
      px = x; py = y;
      if (!gloves) {
        if (Math.hypot(x - G.x, y - G.y) < 46) { gloves = true; o.sound('pop', 0.7); o.pop('Snap! Gloves on', G.x + 40, G.y - 50, GOOD); o.hint('Grab the plant and give it a good shake.'); }
        else if (onPlant(x, y) && o.t - toldOff > 1) { toldOff = o.t; o.sound('blip', 0.3); o.pop('Gloves first!', x, y - 30, INK); }
        return;
      }
      if (onPlant(x, y)) grab = { x0: x - ang / 0.45 * 80, tgt: ang };
    },
    move(x, y) { px = x; py = y; if (grab) grab.tgt = clamp((x - grab.x0) / 80, -1, 1) * 0.45; },
    up() { grab = null; },
    step(dt) {
      av += ((grab ? grab.tgt : 0) - ang) * 70 * dt; av *= Math.exp(-dt * 3); ang += av * dt;
      shake += Math.abs(av) * dt; cool -= dt;
      const left = ch.filter(q => q.on);
      if (grab && left.length && shake > 0.45 && cool <= 0) { // (enough shaking: one drops off)
        const q = left.sort((a, b) => Math.abs(b.x - 180) - Math.abs(a.x - 180))[Math.floor(Math.random() * Math.min(2, left.length))];
        const [wx, wy] = world(q.x, q.y + 20), dx = wx - P[0], dy = wy - P[1];
        Object.assign(q, { on: false, falling: true, fx: wx, fy: wy, vx: -av * dy * 0.6, vy: av * dx * 0.6 - 60, r: 0 });
        shake = 0; cool = 0.2; o.sound('pop', 0.45); o.pop(['Plop!', 'Ooh, hot one', 'Down it comes', 'Spicy'][(n - left.length) % 4], wx, wy - 30, GOOD);
      }
      for (const q of ch) if (q.falling) {
        q.vy += 900 * dt; q.fx += q.vx * dt; q.fy += q.vy * dt; q.r += dt * 8;
        if (q.fy > 392) { q.falling = false; k.burst(q.fx, 392, '#5a3d2b', 4, 100, 2.5); k.send(q.fx, 392, (g, X, Y, s, r) => chilli(g, X, Y - 20, s, r)); }
      }
      k.step(dt);
    },
    draw(g) {
      k.back(g);
      smallPot(g, 0.5);
      g.save(); g.translate(...P); g.rotate(ang); g.translate(-P[0], -P[1]);
      g.strokeStyle = '#26331f'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(180, S); g.quadraticCurveTo(184, 200, 180, 96); g.stroke(); g.strokeStyle = '#4f7a35'; g.lineWidth = 6; g.stroke();
      for (const [x, y] of spots) twig(g, [180, y + 40], [x, y], 5, '#4f7a35');
      for (const [y, a] of [[250, -2.7], [226, -0.4], [176, -2.4], [150, -0.6], [110, -2.9], [100, -0.3]]) leafAt(g, 180, y, a, 70);
      ch.forEach((q, i) => { if (q.on) chilli(g, q.x, q.y, 1, -ang * 0.8 + Math.sin(o.t * 3 + i) * 0.06 - av * 0.03); });
      g.restore();
      for (const q of ch) if (q.falling) chilli(g, q.fx, q.fy - 20, 1, q.r);
      if (!gloves) { if (!put(g, pic('gloves'), G.x, G.y + Math.sin(o.t * 4) * 3, 84)) emoji(g, '🧤', G.x, G.y + Math.sin(o.t * 4) * 3, 58); g.strokeStyle = '#ffffffaa'; g.lineWidth = 3; g.beginPath(); g.arc(G.x, G.y, 36 + Math.sin(o.t * 5) * 3, 0, 7); g.stroke(); }
      k.front(g);
      if (gloves && !put(g, pic('rubberglove'), px + 22, py - 18, 70, grab ? Math.sin(o.t * 20) * 0.1 : 0)) emoji(g, '🧤', px + 12, py - 10, 42, grab ? Math.sin(o.t * 20) * 0.1 : 0);
    },
  };
}

// ----- harvesting: snip each bud off at its stalk (hack away: the leaves can go too) -----
export function harvestGame(o, c) {
  if (c.crop === CROPS.moon) return mushGame(o, c); // (they come off a grow kit)
  if (c.crop === CROPS.cactus) return cactusGame(o, c); // (prickly pears: twisted off with tongs)
  const own = { onion: onionGame, pumpkin: pumpkinGame, sunflower: sunflowerGame, tomato: tomatoGame, cucumber: cucumberGame, chilli: chilliGame };
  for (const key in own) if (c.crop === CROPS[key]) return own[key](o, c); // (each picked its own way)
  const n = c.n, parts = [], basket = { x: 300, y: 402 }, order = [];
  for (let b = 0, l = 0; b < n || l < 3;) if (b < n && (order.length % 2 === 0 || l >= 3)) { order.push(true); b++; } else { order.push(false); l++; } // (buds and leaves, taking turns)
  let nb = 0, nl = 0;
  order.forEach((bud, i) => {
    const k = bud ? nb++ : nl++, side = (k % 2 ? 1 : -1) * (bud ? 1 : -1); // (buds left, right, left...; the leaves the other way)
    const y = 300 - i * (200 / order.length), tip = [180 + side * (bud ? 48 : 62), y - (bud ? 26 : 14)];
    parts.push({ bud, a: [180, y], b: tip, cut: false, x: tip[0], y: tip[1], v: 0, vx: 0, home: false });
  });
  let prev = null, px = 180, py = 200, got = 0, wait = 0, over = false;
  const weed = c.crop === CROPS.giggle; // (it gets its own painted buds and fan leaves)
  o.hint('Swipe across the stalks to snip the buds off. Hack away: the leaves can go too.');
  o.scene('farm_grow');
  return {
    down(x, y) { prev = [x, y]; px = x; py = y; },
    move(x, y) {
      // (anywhere along its stalk, the bud included, from just off the main stem: a swipe right down the stem still gets them)
      const dx = o.dx || 0, a = [prev?.[0] - dx, prev?.[1]], b = [x - dx, y]; // (where the plant's drawn, if it's sliding in)
      if (prev && !over) for (const p of parts) if (!p.cut && (near(a, b, [p.a[0] + (p.b[0] - p.a[0]) * 0.1, p.a[1] + (p.b[1] - p.a[1]) * 0.1], p.b, 16)
        || (p.bud && ptSeg([p.x, p.y - 20], a, b) < 22))) { // (or through the bud itself: the painted ones sit up above the tip)
        p.cut = true; p.vx = (x - prev[0]) * 4; o.sound('pop', p.bud ? 0.5 : 0.25);
        if (p.bud) o.pop(['Snip!', 'Lovely', 'Clean cut'][got % 3], p.x, p.y - 20, GOOD); // (leaves just drop: cutting everything is fine)
      }
      px = x; py = y; if (prev) prev = [x, y];
    },
    up() { prev = null; },
    step(dt) {
      for (const p of parts) if (p.cut && !p.home) {
        if (p.bud) { p.x += (basket.x - p.x) * Math.min(1, dt * 4); p.y += (basket.y - 20 - p.y) * Math.min(1, dt * 4); if (Math.hypot(p.x - basket.x, p.y - basket.y + 20) < 6) { p.home = true; got++; } }
        else { p.v += dt * 900; p.y += p.v * dt; p.x += p.vx * dt; if (p.y > 460) p.home = true; }
      }
      if (!over && got >= n) { over = true; wait = 0.7; o.hint('Got them all.'); }
      if (over && (wait -= dt) <= 0 && wait > -1) { wait = -2; o.finish(true); }
    },
    draw(g) {
      backdrop(g, '#dfe9d2', () => box(g, 0, 360, W, 80, '#cdb58e', 0));
      g.save(); g.translate(o.dx || 0, 0); // (sliding in or out, when there are several)
      g.save(); g.translate(180, 330); g.scale(0.45, 0.45); g.translate(-180, -330); pot(g); g.restore();
      const branch = pic('branch');
      if (branch) for (const p of parts) if (!p.cut) { // (painted side stems, behind the main one)
        const len = Math.hypot(p.x - p.a[0], p.y - p.a[1]) + 4, ang = Math.atan2(p.y - p.a[1], p.x - p.a[0]), left = Math.abs(ang) > Math.PI / 2;
        g.save(); g.translate(...p.a); g.rotate(ang); if (left) g.scale(1, -1); g.drawImage(branch, -4, -9, len, 18); g.restore();
      }
      if (!put(g, pic('stalk'), 180, 196, 40)) { g.strokeStyle = '#4f7a35'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(180, 330); g.lineTo(180, 90); g.stroke(); }
      for (const p of parts) {
        if (p.cut && p.home && !p.bud) continue;
        if (!p.cut && !branch) { g.strokeStyle = '#3f6a2b'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(...p.a); g.lineTo(p.x, p.y); g.stroke(); }
        if (p.bud) { if (!p.home && !(weed && put(g, pic('bud'), p.x, p.y - 20, 40))) emoji(g, c.crop.icon, p.x, p.y, 34); }
        else { // (a leaf on its own stalk: drawn from where it joins, pointing out to its tip; once cut it falls as one)
          const ang = Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]), ax = p.a[0] + p.x - p.b[0], ay = p.a[1] + p.y - p.b[1], leaf = pic(weed ? 'fanleaf' : 'leaf');
          if (leaf) { const w = 92, h = w * leaf.height / leaf.width, left = Math.abs(ang) > Math.PI / 2; g.save(); g.translate(ax, ay); g.rotate(ang); if (left) g.scale(1, -1); g.drawImage(leaf, 0, -h / 2, w, h); g.restore(); }
          else ell(g, p.x, p.y, 30, 12, '#5f9e48', ang);
        }
      }
      g.restore();
      emoji(g, '🧺', basket.x, basket.y, 58); text(g, `${got}/${n}`, basket.x, basket.y - 44, 15, INK, 'center', 200, 4);
      if (!put(g, pic('secateurs'), px + 12, py - 12, 60, prev ? Math.sin(o.t * 30) * 0.2 : 0)) emoji(g, '✂️', px + 10, py - 10, 40, prev ? Math.sin(o.t * 30) * 0.3 : 0);
    },
  };
}

function lump(g, l, k = 1) {
  const w = 52 * l.s * k;
  if (!put(g, tinted('portion', l.color || '#888'), l.x, l.y, w)) { ell(g, l.x, l.y + 3, w * 0.42, w * 0.3, l.color || '#888'); ell(g, l.x - w * 0.1, l.y, w * 0.2, w * 0.13, '#fff5'); }
}

// ----- mixing: tip it in, add the other thing (chop it first if you grew it), stir, bag it up -----
export function mixGame(o, c) {
  const bowl = { x: 180, y: 250, rx: 96, ry: 30 }, from = { x: 70, y: 96 }, add = { x: 290, y: 96 }, spoon = { x: 270, y: 385 }; // (the spoon, lying on the table till you pick it up)
  let stage = 'pour', held = null, px = 180, py = 200, fill = 0, color = c.from, chops = 0, drops = [], dropped = 0, emitted = 0, emitT = 0, pourT = 0, entered = false, turns = 0, ang = null, spill = false, spillAt = 0, wait = 0, pieces = [];
  // once it's mixed it sets into portions (one a dose): drag each into a baggie, then zip it shut
  const bags = Array(c.n).fill(0), zips = Array(c.n).fill(0), lumps = []; // (bags: 0 empty, 1 filled and open, 2 zipped)
  let zipping = null, zipHint = false;
  const lumpHome = (i) => [bowl.x + (i - (c.n - 1) / 2) * Math.min(30, 160 / c.n), bowl.y + 4 + (i % 2) * 7];
  const over = (x, y) => Math.abs(x - bowl.x) < bowl.rx * 0.85 && y < bowl.y + 10; // (held above the bowl: it pours in)
  const inBowl = (x, y, k = 1) => ((x - bowl.x) / (bowl.rx * k)) ** 2 + ((y - bowl.y - 20) / (bowl.ry * 2.2 * k)) ** 2 < 1;
  const next = (s, hint) => { stage = s; o.hint(hint); o.sound('ding', 0.5); };
  o.hint(`Drag the ${c.what} over the bowl to tip it in`);
  o.scene('farm_mix');
  const bowlW = bowl.rx * 2.2, bowlH = bowlW * 330 / 560, bowlTop = bowl.y - 0.3 * bowlH, bowlLeft = bowl.x - bowlW / 2; // (its opening: 90% across, 30% down)
  const oc = document.createElement('canvas'); oc.width = Math.ceil(bowlW * 3); oc.height = Math.ceil(bowlH * 3);
  const inside = (g, draw) => { // draw(m) in the canvas's own coordinates, then keep only what's inside the bowl
    const mask = pic('bowlin');
    if (!mask) { draw(g); return; }
    const m = oc.getContext('2d'); m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, oc.width, oc.height);
    m.setTransform(3, 0, 0, 3, -bowlLeft * 3, -bowlTop * 3); draw(m);
    m.globalCompositeOperation = 'destination-in'; m.drawImage(mask, bowlLeft, bowlTop, bowlW, bowlH); m.globalCompositeOperation = 'source-over';
    g.drawImage(oc, bowlLeft, bowlTop, bowlW, bowlH);
  };
  const bw = Math.min(58, 310 / c.n), bh = bw * 1.25, bagAt = (i) => [180 + (i - (c.n - 1) / 2) * bw, 396];
  const zipY = (y) => y - bh * 0.38; // (the zip strip along the top)
  return {
    down(x, y) {
      px = x; py = y;
      if (stage === 'pour' && Math.hypot(x - from.x, y - from.y) < 50) held = 'from';
      if (stage === 'add' && Math.hypot(x - add.x, y - add.y) < 55) held = 'add';
      if (stage === 'chop' && Math.hypot(x - 280, y - 390) < 60) {
        chops++; o.sound('pop', 0.5); pieces.push({ x: 262 + Math.random() * 40, y: 380 + Math.random() * 16 });
        if (chops >= 4) { pieces = []; add.x = 280; add.y = 388; next('add', `Drag the chopped ${c.addName.toLowerCase()} over the bowl`); }
      }
      if (stage === 'stir' && Math.hypot(x - spoon.x, y - spoon.y) < 50) { held = 'spoon'; ang = null; entered = false; }
      if (stage === 'bag') { // pick up the nearest portion, or start zipping a full baggie
        let best = null, bd = 32;
        for (const l of lumps) { const d = Math.hypot(x - l.x, y - l.y); if (!l.in && d < bd) { bd = d; best = l; } }
        if (best) { held = best; o.sound('blip', 0.4); return; }
        const i = bags.findIndex((b, k) => b === 1 && Math.abs(x - bagAt(k)[0]) < bw * 0.6 && y > zipY(bagAt(k)[1]) - 24 && y < bagAt(k)[1]);
        if (i >= 0) zipping = { i, x0: x };
      }
    },
    move(x, y) {
      if (held?.home) { held.x = x; held.y = y - 10; }
      if (zipping) {
        const { i, x0 } = zipping; zips[i] = Math.max(zips[i], clamp(Math.abs(x - x0) / (bw * 0.7), 0, 1));
        if (zips[i] >= 1) {
          bags[i] = 2; zipping = null; o.sound('blip', 0.6); o.pop(['Zip!', 'Sealed', 'Lovely'][i % 3], bagAt(i)[0], bagAt(i)[1] - bh * 0.6, GOOD);
          if (bags.every(b => b === 2)) { stage = 'end'; wait = 0.7; o.hint(spill ? 'Bagged and sealed. The table is sticky now.' : 'All bagged and sealed. Neat job.'); }
        }
      }
      if (held === 'spoon') {
        if (!inBowl(x, y, 1.1)) { // (carrying it over's fine; taking it out mid-stir splashes)
          if (entered && performance.now() > spillAt) { spill = true; spillAt = performance.now() + 900; o.pop('Splosh! Spilled some', x, y - 20, BAD); o.sound('grumble', 0.5); }
          entered = false; ang = null;
        } else if (ang === null) { entered = true; ang = Math.atan2(y - bowl.y - 10, x - bowl.x); }
        else { const a = Math.atan2(y - bowl.y - 10, x - bowl.x); let d = a - ang; d = Math.atan2(Math.sin(d), Math.cos(d)); turns += Math.abs(d) / (Math.PI * 2); ang = a; color = mixColor(c.from, c.blend, clamp(turns / 4, 0, 1)); if (turns >= 4) { // it sets into portions
          held = null; next('bag', `It's set. Drag each lump into a baggie (${c.n})`);
          for (let i = 0; i < c.n; i++) { const [hx, hy] = lumpHome(i); lumps.push({ x: hx, y: hy, home: [hx, hy], in: false, s: 0, at: i * 0.08, color }); }
        } }
      }
      px = x; py = y;
    },
    up(x, y) {
      if (held?.home) { // dropped on an empty baggie: in it goes. Anywhere else: back it slides
        const l = held, i = bags.findIndex((b, k) => !b && Math.abs(x - bagAt(k)[0]) < bw * 0.6 && Math.abs(y - bagAt(k)[1]) < bh * 0.6);
        if (i >= 0) {
          bags[i] = 1; l.in = true; o.sound('pop', 0.5);
          if (!zipHint) { zipHint = true; o.hint('Now zip it shut: swipe along the top of the baggie'); }
        }
        held = null; return;
      }
      if (zipping) { // (let go halfway: it springs open again)
        if (bags[zipping.i] === 1) zips[zipping.i] = 0;
        zipping = null; return;
      }
      held = null; pourT = 0; // (let go: it goes back where it was)
    },
    step(dt) {
      if (held === 'from' && over(px, py)) { // tipping the jar: crumbs fall till it's empty
        pourT += dt;
        if (Math.random() < dt * 25) drops.push({ x: px - 22 + Math.random() * 10, y: py + 6, v: 0, ok: true, vx: (bowl.x - px) * 0.3, crumb: true });
        if (pourT >= 0.9) { held = null; pourT = 0; fill = 0.5; next(c.grown ? 'chop' : 'add', c.grown ? `Chop the ${c.addName.toLowerCase()}: tap it 4 times` : `Drag the ${c.addName.toLowerCase()} over the bowl`); }
      }
      if (held === 'add' && over(px, py) && emitted < 3 && (emitT -= dt) <= 0) { // a piece at a time
        emitted++; emitT = 0.35; drops.push({ x: px - 6 + Math.random() * 12, y: py + 4, v: 0, ok: true, vx: (bowl.x - px) * 0.3 });
      }
      for (const d of drops) if (!d.done) { // (falling in: into the mix, or onto the table)
        d.v += dt * 900; d.y += d.v * dt; if (d.ok) d.x += d.vx * dt;
        const floor = d.ok ? bowl.y + 2 : bowl.y + 70;
        if (d.y >= floor) { d.y = floor; d.done = true; if (d.ok && !d.crumb) { dropped++; fill = Math.min(0.8, fill + 0.1); o.sound('pop', 0.4); } }
      }
      drops = drops.filter(d => !(d.crumb && d.done));
      if (stage === 'add' && dropped >= 3) { held = null; fill = 0.8; pieces = []; drops = drops.filter(d => !d.ok); next('stir', 'Pick up the spoon and stir: round and round in the bowl'); }
      for (const l of lumps) {
        if (l.at > 0) { l.at -= dt; continue; }
        l.s = Math.min(1, l.s + dt * 5);
        if (l !== held && !l.in) { l.x += (l.home[0] - l.x) * Math.min(1, dt * 10); l.y += (l.home[1] - l.y) * Math.min(1, dt * 10); }
      }
      if (stage === 'end' && (wait -= dt) <= 0) { stage = 'over'; o.finish(!spill); }
    },
    draw(g) {
      backdrop(g, '#efe4d0', () => box(g, 0, 150, W, 290, '#c9a77c', 0));
      // the bowl
      if (pic('bowl')) put(g, pic('bowl'), bowl.x, bowlTop + bowlH / 2, bowlW);
      else {
        ell(g, bowl.x, bowl.y + 58, bowl.rx * 0.8, 14, '#0002');
        g.fillStyle = '#e8e2d6'; g.beginPath(); g.ellipse(bowl.x, bowl.y, bowl.rx, bowl.ry * 2.6, 0, 0, Math.PI); g.fill();
        ell(g, bowl.x, bowl.y, bowl.rx, bowl.ry, '#f7f3ea'); ell(g, bowl.x, bowl.y + 3, bowl.rx - 10, bowl.ry - 6, '#d8d0c0');
      }
      const set = lumps.length ? 0.35 : 1; // (once it's set, what's left is a smear)
      if (fill) inside(g, (m) => { // (the mixture, kept inside the bowl's rim)
        const rx = 92 * (0.6 + fill * 0.35) * set, ry = 20 * (0.6 + fill * 0.35) * set, cy = bowl.y + 10 - fill * 8;
        const mush = tinted('mush', color);
        m.save(); m.beginPath(); m.ellipse(bowl.x, cy, rx, ry, 0, 0, 7); m.clip();
        if (mush) m.drawImage(mush, bowl.x - rx, cy - ry, rx * 2, ry * 2); else { m.fillStyle = color; m.fill(); }
        m.restore();
        if (stage === 'stir') for (let i = 0; i < 3; i++) { m.strokeStyle = '#fff6'; m.lineWidth = 3; m.beginPath(); m.ellipse(bowl.x, cy, 20 + i * 18, 5 + i * 4, 0, turns * 6 + i, turns * 6 + i + 2); m.stroke(); }
        for (const d of drops) if (d.ok && d.done && stage === 'add') ell(m, d.x, d.y, 7, 5, c.addColor);
      });
      for (const d of drops) if (!d.done) { if (d.crumb) ell(g, d.x, d.y, 3, 2.5, c.from); else ell(g, d.x, d.y, 7, 5, c.addColor); } // (falling in)
      // what's waiting to go in
      if (stage === 'pour') { const [x, y] = held === 'from' ? [px, py] : [from.x, from.y]; if (put(g, pic('jar'), x, y - 2, 64, held === 'from' && over(px, py) ? 1.9 : 0)) { if (held !== 'from') emoji(g, c.icon, x, y + 8, 22); } else { box(g, x - 28, y - 34, 56, 64, '#f4e7c8', 8); emoji(g, c.icon, x, y - 4, 34); } }
      if (stage === 'pour' || stage === 'add' || stage === 'chop') {
        if (c.grown && stage === 'chop') { if (!put(g, pic('board'), 280, 390, 136)) box(g, 220, 360, 120, 60, '#b98a57', 10); if (chops < 4) emoji(g, c.addIcon, 280, 388, 44 - chops * 6); if (!put(g, pic('knife'), px + 16, py - 16, 64)) emoji(g, '🔪', px + 12, py - 12, 40, -0.6); }
        else if (stage === 'add') {
          if (c.grown) put(g, pic('board'), 280, 390, 136);
          const [x, y] = held === 'add' ? [px, py - 10] : [add.x, add.y], tip = held === 'add' && over(px, py);
          if (c.grown) { emoji(g, c.addIcon, x, y - 6, 30, tip ? 0.5 : 0); for (let i = 0; i < 3 - emitted; i++) ell(g, x - 10 + i * 10, y + 12, 6, 4, c.addColor); }
          else emoji(g, c.addIcon, x, y, 52, tip ? 2.6 + Math.sin(o.t * 20) * 0.15 : 0);
        }
        else emoji(g, c.addIcon, add.x, add.y, 52);
        for (const p of pieces) ell(g, p.x, p.y, 7, 5, c.addColor);
      }
      if (stage === 'stir') { const up = held === 'spoon', [sx, sy] = up ? [px + 6, py - 34] : [spoon.x, spoon.y]; if (!put(g, pic('spoon'), sx, sy, up ? 58 : 84, up ? 0.25 : 1.25)) emoji(g, '🥄', sx, sy + 14, 50, 0.4); }
      if (stage === 'bag' || stage === 'end' || stage === 'over') {
        for (let i = 0; i < c.n; i++) {
          const [x, y] = bagAt(i), b = bags[i];
          if (b === 2) { if (!put(g, tinted('sealed', color), x, y, bw)) { box(g, x - bw * 0.42, y - bh * 0.42, bw * 0.84, bh * 0.84, '#f7f3ea', 8); ell(g, x, y + 6, bw * 0.26, bw * 0.24, color); } continue; }
          if (b === 1) lump(g, { x, y: y + bh * 0.12, s: 0.85, color }); // (in the open bag, behind the plastic)
          if (!put(g, pic('baggie'), x, y, bw)) { g.globalAlpha = 0.45; box(g, x - bw * 0.42, y - bh * 0.42, bw * 0.84, bh * 0.84, '#fff', 8); g.globalAlpha = 1; box(g, x - bw * 0.42, zipY(y) - 3, bw * 0.84, 6, '#c0392b', 3); }
          if (b === 1) { // the zip: closed as far as you've swiped, with the slider where you've got to
            const zx = x - bw * 0.4, zw = bw * 0.8 * zips[i];
            if (zw > 0) box(g, zx, zipY(y) - 3, zw, 6, '#7a1f16', 3);
            box(g, zx + zw - 5, zipY(y) - 8, 10, 16, '#f2f2f2', 3);
            if (!zips[i]) { g.globalAlpha = 0.5 + Math.sin(o.t * 6) * 0.3; text(g, '↔', x, zipY(y) - 18, 16, INK, 'center'); g.globalAlpha = 1; }
          }
        }
        for (const l of lumps) if (!l.in && l.s > 0 && l !== held) lump(g, l);
        if (held?.home) lump(g, held, 1.15);
      }
    },
  };
}

// ----- the industrial mixer: load the hopper in recipe order, keep the motor in the green, then bring the press down
// on each pack as the belt carries it past. c = { n, packs, steps: [{ name, icon, color }] (the crop, then each mix-in), from, blend }
export function bigMixGame(o, c) {
  const drum = { x: 180, y: 212, r: 80 }, n = c.steps.length, beltY = 372, BELT = 105, PX = 284; // (PX: where the press comes down)
  const slot = (i) => [180 + (i - (n - 1) / 2) * Math.min(74, 320 / n), 392];
  const overHopper = (x, y) => Math.abs(x - 180) < 75 && y < 150;
  let stage = 'load', next = 0, held = false, px = 0, py = 0, fill = 0, color = c.from, wait = 0, falls = [];
  let speed = 0, hold = false, prog = 0, red = 0, jams = 0, spin = 0;
  const packs = [], sizes = Array.from({ length: c.packs }, (_, i) => Math.floor(c.n / c.packs) + (i < c.n % c.packs ? 1 : 0));
  let queue = [...sizes], sealed = 0, misses = 0, thunks = 0, spawnT = 0, pressT = 0;
  const go = (s, hint) => { stage = s; o.hint(hint); o.sound('ding', 0.5); };
  o.hint(`Load the hopper: drag the ${c.steps[0].name.toLowerCase()} in first`);
  const band = () => 0.55 + 0.17 * Math.sin(o.t * 0.8); // (the sweet spot drifts as the load shifts about)
  return {
    down(x, y) {
      px = x; py = y;
      if (stage === 'load') {
        const i = c.steps.findIndex((_, k) => k >= next && Math.hypot(x - slot(k)[0], y - slot(k)[1]) < 36);
        if (i === next) held = true;
        else if (i > next) o.pop(`${c.steps[next].name} goes in first`, x, y - 30, BAD);
      }
      if (stage === 'run' && Math.hypot(x - 180, y - 388) < 64) hold = true;
      if (stage === 'bag' && pressT <= 0) {
        pressT = 0.3; o.sound('pop', 0.5);
        const p = packs.find(p => !p.done && Math.abs(p.x - PX) < 26);
        if (p) { p.done = true; sealed++; o.sound('blip', 0.6); o.pop(sealed >= c.packs ? 'All sealed!' : `×${p.k} sealed`, 220, 250, GOOD); }
        else { thunks++; o.pop('Thunk. Nothing there', 220, 250, BAD); } // (banging away at it regardless isn't a smooth run)
      }
    },
    move(x, y) { px = x; py = y; },
    up(x, y) {
      if (held) {
        held = false;
        if (overHopper(x, y)) {
          const s = c.steps[next];
          for (let k = 0; k < 14; k++) falls.push({ x: x + (Math.random() - 0.5) * 30, y: y + Math.random() * 10, v: Math.random() * 60, vx: (180 - x) * 1.2, color: s.color });
          next++; fill = next / n; o.sound('pop', 0.6);
          if (next >= n) { stage = 'loaded'; wait = 0.7; o.hint('Loaded. Starting up…'); }
          else o.hint(`Now the ${c.steps[next].name.toLowerCase()}`);
        }
      }
      hold = false;
    },
    step(dt) {
      for (const f of falls) { f.v += dt * 900; f.y += f.v * dt; f.x += (180 - f.x) * Math.min(1, dt * 4); if (f.y > 128) f.gone = true; }
      falls = falls.filter(f => !f.gone);
      if (stage === 'loaded' && (wait -= dt) <= 0) go('run', 'Hold the button to run the motor. Keep the needle in the green');
      if (stage === 'run') {
        speed = clamp(speed + (hold ? 0.8 : -0.65) * dt + Math.sin(o.t * 5.3) * 0.05 * dt, 0, 1);
        spin += speed * dt * 14;
        if (Math.abs(speed - band()) < 0.11) { prog = Math.min(1, prog + dt / 6); color = mixColor(c.from, c.blend, prog); }
        if (speed > 0.9) {
          if ((red += dt) > 0.6) { jams++; red = 0; speed = 0.15; prog = Math.max(0, prog - 0.12); o.pop('CLUNK! It jammed', 180, 150, BAD); o.sound('grumble', 0.6); }
        } else red = Math.max(0, red - dt);
        if (prog >= 1) { hold = false; go('bag', `Tap to bring the press down on each pack as it passes (${c.packs})`); }
      }
      if (stage === 'bag' || stage === 'end') {
        spin += dt * 2; pressT = Math.max(0, pressT - dt);
        if (queue.length && (spawnT -= dt) <= 0) { packs.push({ x: -30, k: queue.shift(), done: false }); spawnT = 1.2; }
        for (const p of packs) p.x += BELT * dt;
        for (const p of packs) if (p.x > 395) {
          p.gone = true;
          if (!p.done) { misses++; queue.push(p.k); o.pop('Missed one: round it goes again', 250, 330, BAD); }
        }
        for (let i = packs.length - 1; i >= 0; i--) if (packs[i].gone) packs.splice(i, 1);
        if (stage === 'bag' && sealed >= c.packs) { stage = 'end'; wait = 1.2; o.hint(jams || misses > 1 || thunks > 2 ? 'Done. Bit of a racket, but done.' : 'Done. Ran like clockwork.'); }
        if (stage === 'end' && (wait -= dt) <= 0) { stage = 'over'; o.finish(!jams && misses <= 1 && thunks <= 2); }
      }
    },
    draw(g) {
      box(g, 0, 0, W, H, '#d6d1c7', 0); box(g, 0, 318, W, H - 318, '#8f8a80', 0);
      for (let x = -20; x < W; x += 40) { g.fillStyle = '#e8c440'; g.beginPath(); g.moveTo(x, 318); g.lineTo(x + 20, 318); g.lineTo(x + 32, 330); g.lineTo(x + 12, 330); g.fill(); }
      box(g, 0, 318, W, 2, '#5c5850', 0);
      // the hopper on top, filling up as things go in
      g.fillStyle = '#9aa1a7'; g.strokeStyle = '#4a5056'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(112, 60); g.lineTo(248, 60); g.lineTo(200, 132); g.lineTo(160, 132); g.closePath(); g.fill(); g.stroke();
      if (fill && stage === 'load') { const top = 128 - fill * 60, w = (y) => 20 + (128 - y) * 0.94; g.fillStyle = color; g.beginPath(); g.moveTo(180 - w(top), top); g.lineTo(180 + w(top), top); g.lineTo(180 + 20, 128); g.lineTo(180 - 20, 128); g.fill(); }
      for (const f of falls) ell(g, f.x, f.y, 4, 3, f.color);
      // the drum, with a window: what's in it, and the paddles going round
      ell(g, drum.x, drum.y + drum.r + 8, drum.r * 0.9, 10, '#0003');
      ell(g, drum.x, drum.y, drum.r, drum.r, '#e2b23a'); g.strokeStyle = '#4a5056'; g.lineWidth = 4; g.beginPath(); g.arc(drum.x, drum.y, drum.r, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ell(g, drum.x + Math.cos(a) * (drum.r - 10), drum.y + Math.sin(a) * (drum.r - 10), 3.5, 3.5, '#6b6f73'); }
      ell(g, drum.x, drum.y, 54, 54, '#2b3035');
      const lvl = stage === 'load' || stage === 'loaded' ? fill * 0.7 : stage === 'run' ? 0.7 : Math.max(0.12, 0.7 * (1 - sealed / c.packs));
      if (lvl > 0) { g.save(); g.beginPath(); g.arc(drum.x, drum.y, 52, 0, 7); g.clip(); const tilt = stage === 'run' ? speed * 0.5 : 0; g.translate(drum.x, drum.y); g.rotate(tilt); box(g, -60, 52 - lvl * 104, 120, 120, color, 0); g.restore(); }
      g.save(); g.translate(drum.x, drum.y); g.rotate(spin); g.strokeStyle = '#cfd4d8'; g.lineWidth = 5; for (let i = 0; i < 3; i++) { g.rotate(Math.PI * 2 / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(46, 0); g.stroke(); } g.restore();
      ell(g, drum.x, drum.y, 7, 7, '#cfd4d8'); g.strokeStyle = '#9aa1a7'; g.lineWidth = 4; g.beginPath(); g.arc(drum.x, drum.y, 54, 0, 7); g.stroke();
      g.globalAlpha = 0.25; ell(g, drum.x - 20, drum.y - 22, 14, 8, '#fff', -0.6); g.globalAlpha = 1;
      if (stage === 'load' || stage === 'loaded') {
        for (let i = 0; i < n; i++) {
          if (i < next || (i === next && held)) continue;
          const [x, y] = slot(i), s = c.steps[i];
          if (i === next) { g.globalAlpha = 0.45 + Math.sin(o.t * 6) * 0.3; ell(g, x, y, 34, 34, '#fff'); g.globalAlpha = 1; }
          box(g, x - 25, y - 28, 50, 54, '#d8c7a0', 10); box(g, x - 25, y + 6, 50, 9, s.color, 0); emoji(g, s.icon, x, y - 4, 26);
          text(g, String(i + 1), x + 19, y - 22, 13, INK, 'center', 30, 3);
        }
        if (held) { const s = c.steps[next]; box(g, px - 25, py - 38, 50, 54, '#d8c7a0', 10); box(g, px - 25, py - 4, 50, 9, s.color, 0); emoji(g, s.icon, px, py - 14, 26, overHopper(px, py) ? 0.5 : 0); }
      }
      if (stage === 'run') {
        // the gauge: the green band drifts; past the red line too long and it jams
        const gx = 312, gy = 120, gh = 180, at = (v) => gy + gh * (1 - v);
        box(g, gx, gy, 28, gh, '#f3f1ea', 6); box(g, gx, at(1), 28, gh * 0.1, '#e07060', 0);
        box(g, gx + 2, at(band() + 0.11), 24, gh * 0.22, '#5fbf72', 3);
        box(g, gx - 6, at(speed) - 2, 40, 4, red > 0 ? BAD : INK, 2);
        // how mixed it is
        box(g, 60, 300, 240, 12, '#0003', 6); box(g, 60, 300, 240 * prog, 12, GOOD, 6);
        ell(g, 180, 392, 44, 14, '#0003'); ell(g, 180, hold ? 390 : 384, 40, 40, hold ? '#9c2f22' : '#c8402f');
        text(g, 'HOLD', 180, (hold ? 390 : 384) + 6, 18, '#fff', 'center', 80, 0);
      }
      if (stage === 'bag' || stage === 'end' || stage === 'over') {
        g.fillStyle = '#9aa1a7'; g.beginPath(); g.moveTo(120, 280); g.lineTo(150, 280); g.lineTo(40, 356); g.lineTo(10, 356); g.fill(); // (the chute down to the belt)
        box(g, 0, beltY - 10, W, 24, '#3a3e42', 4);
        for (let x = (o.t * BELT) % 30 - 30; x < W; x += 30) box(g, x, beltY - 6, 14, 3, '#55595e', 1);
        for (const p of packs) {
          const y = beltY - 22;
          if (p.done) { if (!put(g, tinted('sealed', color), p.x, y, 44)) { box(g, p.x - 18, y - 22, 36, 44, '#f7f3ea', 6); ell(g, p.x, y + 4, 10, 9, color); } text(g, `×${p.k}`, p.x, y - 26, 12, INK, 'center', 50, 3); }
          else { lump(g, { x: p.x, y: y + 6, s: 0.8, color }); if (!put(g, pic('baggie'), p.x, y, 44)) { g.globalAlpha = 0.45; box(g, p.x - 18, y - 22, 36, 44, '#fff', 6); g.globalAlpha = 1; } }
        }
        // the press
        const drop = pressT > 0 ? Math.sin((1 - pressT / 0.3) * Math.PI) * 34 : 0;
        box(g, PX - 18, 198, 352 - PX + 18, 14, '#4a5056', 4); box(g, 336, 210, 10, 108, '#4a5056', 2); // (its arm, off a post at the side)
        box(g, PX - 8, 210, 16, 82 + drop, '#6b6f73', 2); box(g, PX - 30, 292 + drop, 60, 18, '#4a5056', 4); box(g, PX - 30, 306 + drop, 60, 4, '#e8c440', 0);
        g.globalAlpha = 0.3; box(g, PX - 26, beltY - 12, 52, 4, GOOD, 2); g.globalAlpha = 1;
        text(g, `Sealed ${sealed}/${c.packs}`, 60, 160, 14, INK, 'center', 110, 4);
      }
    },
  };
}

/** Run one: opts { hint(text), sound(name, vol), done(clean) }. Returns stop(). */
// ----- one after another: the same game for several pots without walking between them. Each plant slides out and
// the next one slides in; c = { list: [about...], each(i, clean) }. Games that draw a plant shift it by o.dx.
export function seriesGame(make) {
  return (o, c) => {
    let i = 0, cur = null, dx = 0, phase = 'play', all = true;
    const sub = Object.create(o); // (o.t, hint, sound, pop come from the real one)
    sub.dx = 0;
    sub.finish = (clean) => { if (phase !== 'play') return; c.each(i, clean); all = all && !!clean; phase = 'out'; };
    const start = () => { cur = make(sub, c.list[i]); };
    start();
    return {
      down(x, y) { if (phase === 'play') cur.down?.(x, y); },
      move(x, y) { if (phase === 'play') cur.move?.(x, y); },
      up(x, y) { if (phase === 'play') cur.up?.(x, y); },
      step(dt) {
        cur.step(dt);
        if (phase === 'out') { dx -= dt * 1300; if (dx < -W) { if (++i >= c.list.length) { phase = 'over'; o.finish(all); return; } dx = W; phase = 'in'; start(); } }
        else if (phase === 'in') { dx = Math.max(0, dx - dt * 1300); if (!dx) phase = 'play'; }
        sub.dx = dx;
      },
      draw(g) { if (phase !== 'over') cur.draw(g); text(g, `${Math.min(i + 1, c.list.length)}/${c.list.length}`, 330, 66, 15, INK, 'center', 100, 4); },
    };
  };
}

export function runFarmGame(canvas, make, about, { hint = () => {}, sound = () => {}, done }) {
  const g = canvas.getContext('2d'), pops = [];
  g.scene = null;
  ART.forEach(pic); // (start them all loading now, so none pops in halfway)
  let raf = 0, last = 0, over = false;
  const o = {
    t: 0, sound, hint,
    scene(id) { g.scene = scene(id); }, // (a painted backdrop: see box() in jobkit.js)
    pop(t, x, y, c = INK) { pops.push({ t, x, y, c, a: 0 }); if (pops.length > 4) pops.shift(); },
    finish(clean) { if (over) return; stop(); done(clean); },
  };
  const play = make(o, about);
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  let at = null;
  const on = {
    pointerdown(e) { e.preventDefault(); if (at) return; const [x, y] = pos(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ } at = e.pointerId; play.down?.(x, y); },
    pointermove(e) { if (at !== null && at !== e.pointerId) return; const [x, y] = pos(e); play.move?.(x, y); },
    pointerup(e) { if (at !== e.pointerId) return; at = null; const [x, y] = pos(e); play.up?.(x, y); },
    contextmenu(e) { e.preventDefault(); }, touchstart(e) { e.preventDefault(); }, selectstart(e) { e.preventDefault(); },
  };
  on.pointercancel = on.pointerup;
  for (const k in on) canvas.addEventListener(k, on[k]);
  const stop = () => { over = true; cancelAnimationFrame(raf); for (const k in on) canvas.removeEventListener(k, on[k]); };
  const px = Math.min(3, (canvas.clientWidth || W) / W * (devicePixelRatio || 1)); canvas.width = W * px; canvas.height = H * px;
  // Hold the first frame till its pictures are in (a second at most), so nothing starts as a stand-in and flips to
  // the painted one: a practice draw off screen asks for whatever this game shows
  const warm = document.createElement('canvas').getContext('2d'); warm.scene = null;
  let waiting = performance.now();
  const frame = (now) => {
    if (over) return;
    raf = requestAnimationFrame(frame);
    if (waiting) {
      warm.scene = g.scene; play.draw(warm);
      if ((ART.some(id => !art.get(id)?.complete) || stillLoading() || (g.scene && !g.scene.complete)) && now - waiting < 1000) return;
      waiting = 0; last = now;
    }
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; o.t += dt;
    play.step(dt);
    if (over) return;
    g.setTransform(px, 0, 0, px, 0, 0); play.draw(g);
    for (const p of pops) { p.a += dt; g.globalAlpha = clamp(2.6 - p.a * 2, 0, 1); text(g, p.t, clamp(p.x, 100, 260), p.y - p.a * 34, 17, p.c, 'center', 230, 6); }
    g.globalAlpha = 1; while (pops[0]?.a > 1.3) pops.shift();
  };
  raf = requestAnimationFrame(frame);
  return stop;
}
