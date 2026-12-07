// Doing the growing and mixing by hand: little hands-on jobs drawn on the same 360 x 440 canvas as the work games
// (see jobkit.js). Each is (o, c) => { step(dt), draw(g), down(x, y), move(x, y), up(x, y) }; it tells you what to do
// next with o.hint(text) and ends with o.finish(clean): clean = done well (a little bonus), false = done anyway.
import { W, H, clamp, rnd, emoji, text, box, scene } from './jobkit.js';
import { CROPS } from './farm.js';

// Painted bits (assets/games/farm_*.webp, painted by Codex): until they've loaded (or if they're missing) the games
// draw their own stand-ins. The greyscale ones are tinted to whatever's being made.
const art = new Map();
const pic = (id) => {
  let im = art.get(id);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = new URL(`../assets/games/farm_${id}.webp`, import.meta.url).href; art.set(id, im); }
  return im.complete && im.naturalWidth ? im : null;
};
const ART = ['pot', 'trowel', 'glove', 'seeds', 'can', 'secateurs', 'stalk', 'leaf', 'fanleaf', 'bud', 'branch', 'bowlin', 'mush', 'growkit', 'shroom', 'pin', 'spray', 'bowl', 'jar', 'board', 'knife', 'spoon', 'portion', 'baggie', 'sealed', 'pad', 'pear', 'tongs_open', 'tongs_shut'];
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
const ell = (g, x, y, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, 7); g.fill(); };
const mixColor = (a, b, t) => { const p = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/** The flowerpot, its soil centred on (180, 262), darker the wetter it is (0-1). */
function pot(g, wet = 0) {
  if (pic('pot')) { // (painted: its soil's an ellipse 85% across, 16% down)
    const w = 280, h = w * 380 / 560; put(g, pic('pot'), 180, 262 - 0.16 * h + h / 2, w);
    if (wet > 0) { g.globalAlpha = wet * 0.45; ell(g, 180, 262, 116, 21, '#1e120a'); g.globalAlpha = 1; }
    return;
  }
  const soil = mixColor('#5a3d2b', '#3a2619', wet);
  g.fillStyle = '#b8643a'; g.beginPath(); g.moveTo(60, 256); g.lineTo(300, 256); g.lineTo(272, 410); g.lineTo(88, 410); g.closePath(); g.fill();
  g.fillStyle = '#a3552f'; g.fillRect(84, 396, 192, 14);
  box(g, 46, 232, 268, 30, '#c97447', 8);
  ell(g, 180, 262, 118, 22, soil);
}

// ----- planting: dig, drop the seeds in, cover them, water -----
export function plantGame(o, c) {
  let stage = 'dig', dig = 0, seeds = [], missed = 0, cover = 0, water = 0, held = false, perfect = false, wait = 0, prev = null, px = 180, py = 170, drops = [];
  const LO = 0.58, HI = 0.78;
  const inSoil = (x, y) => ((x - 180) / 125) ** 2 + ((y - 262) / 48) ** 2 < 1;
  const next = (s, hint) => { stage = s; o.hint(hint); o.sound('ding', 0.5); };
  o.hint('Dig a hole: scrub the trowel back and forth in the soil');
  o.scene('farm_grow');
  const doneWater = () => {
    held = false;
    perfect = water >= LO && water <= HI;
    o.pop(perfect ? 'PERFECT' : water < LO ? 'A bit dry' : 'Drowned it a bit', 180, 150, perfect ? GOOD : BAD);
    stage = 'end'; wait = 0.9;
  };
  return {
    down(x, y) {
      px = x; py = y; prev = [x, y];
      if (stage === 'seed') {
        const ok = Math.abs(x - 180) < 44 && y < 270; // (anywhere above the hole: they fall in)
        seeds.push({ x, y: y - 30, v: 0, ok, tx: 180 + (seeds.filter(s => s.ok).length - 1) * 9 });
        if (!ok) { missed++; o.pop('Missed the hole', x, y - 40, BAD); }
      }
      if (stage === 'water') held = true;
    },
    move(x, y) {
      if (prev && (stage === 'dig' || stage === 'cover') && inSoil(x, y)) {
        const d = Math.hypot(x - prev[0], y - prev[1]);
        if (stage === 'dig' && (dig += d / 700) >= 1) { dig = 1; next('seed', `Tap over the hole to drop in 3 ${c.crop.name.toLowerCase()} seeds`); }
        if (stage === 'cover' && (cover += d / 550) >= 1) { cover = 1; next('water', 'Hold to water it. Let go in the green'); }
      }
      px = x; py = y; if (prev) prev = [x, y];
    },
    up() { prev = null; if (stage === 'water' && held) doneWater(); },
    step(dt) {
      for (const s of seeds) if (s.y < 262) { s.v += dt * 900; s.y = Math.min(262, s.y + s.v * dt); if (s.ok) s.x += (s.tx - s.x) * Math.min(1, dt * 8); }
      if (stage === 'seed' && seeds.filter(s => s.ok).length >= 3 && seeds.every(s => s.y >= 262)) next('cover', 'Cover them up: scrub the soil back over');
      if (stage === 'water' && held) {
        water += dt * 0.42;
        if (Math.random() < dt * 30) drops.push({ x: 160 + Math.random() * 14, y: 132, v: 120 });
        if (water > 1) { water = 1; doneWater(); }
      }
      for (const d of drops) { d.v += dt * 800; d.y += d.v * dt; }
      drops = drops.filter(d => d.y < 262);
      if (stage === 'end' && (wait -= dt) <= 0) { stage = 'over'; o.finish(perfect && !missed); }
    },
    draw(g) {
      backdrop(g, '#e8dcc0', () => box(g, 0, 330, W, 110, '#cdb58e', 0));
      pot(g, clamp(water * 1.4, 0, 1));
      const open = dig * (1 - cover);
      ell(g, 180, 264, 14 + open * 30, 5 + open * 10, '#2e1e14');
      for (let i = 0; i < 6; i++) if (dig > i / 6) ell(g, 120 + i * 24 + (i % 2) * 6, 252 - (i % 3) * 3, 9, 5, '#6b4a33'); // the dug-up pile
      for (const s of seeds) if (!(s.ok && s.y >= 262 && cover > 0.6)) ell(g, s.x, s.y, 5, 3.5, s.ok ? '#e8d6a0' : '#bba070');
      for (const d of drops) ell(g, d.x, d.y, 2.5, 5, '#6fb7e8');
      if (stage === 'over' || stage === 'end') { g.strokeStyle = '#4f9d4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(180, 262); g.lineTo(180, 238); g.stroke(); ell(g, 172, 236, 9, 4, '#6fbf4a', -0.4); ell(g, 188, 236, 9, 4, '#6fbf4a', 0.4); }
      if (stage === 'dig' && !put(g, pic('trowel'), px + 18, py - 22, 66, Math.sin(o.t * 12) * (prev ? 0.15 : 0))) emoji(g, '🥄', px + 14, py - 18, 46, 0.6 + Math.sin(o.t * 12) * (prev ? 0.15 : 0));
      if (stage === 'cover' && !put(g, pic('glove'), px + 14, py - 18, 68, Math.sin(o.t * 10) * (prev ? 0.2 : 0))) emoji(g, '🧤', px, py - 14, 46, Math.sin(o.t * 10) * (prev ? 0.2 : 0));
      if (stage === 'seed') { if (!put(g, pic('seeds'), px, py - 38, 48)) box(g, px - 20, py - 60, 40, 50, '#f4e7c8', 6); emoji(g, c.crop.icon, px, py - 37, pic('seeds') ? 20 : 26); text(g, `${Math.min(3, seeds.filter(s => s.ok).length)}/3`, px, py - 74, 13); }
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
  o.scene('farm_grow');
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
      backdrop(g, '#e8dcc0', () => box(g, 0, 330, W, 110, '#cdb58e', 0));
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
      pot(g, clamp(water * 1.4, 0, 1));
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
        for (const m of shrooms) if (!m.cut && seg(prev, [x, y], [m.x, m.y - 3], [m.x, m.y - m.h * 0.55])) {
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

// ----- harvesting: snip each bud off at its stalk (hack away: the leaves can go too) -----
export function harvestGame(o, c) {
  if (c.crop === CROPS.moon) return mushGame(o, c); // (they come off a grow kit)
  if (c.crop === CROPS.cactus) return cactusGame(o, c); // (prickly pears: twisted off with tongs)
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
      if (prev && !over) for (const p of parts) if (!p.cut && seg(prev, [x, y], p.a, [(p.a[0] + p.b[0]) / 2 + (p.b[0] - p.a[0]) * 0.25, (p.a[1] + p.b[1]) / 2 + (p.b[1] - p.a[1]) * 0.25])) {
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
  const frame = (now) => {
    if (over) return;
    raf = requestAnimationFrame(frame);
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
