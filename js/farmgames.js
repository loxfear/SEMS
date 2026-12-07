// Doing the growing and mixing by hand: little hands-on jobs drawn on the same 360 x 440 canvas as the work games
// (see jobkit.js). Each is (o, c) => { step(dt), draw(g), down(x, y), move(x, y), up(x, y) }; it tells you what to do
// next with o.hint(text) and ends with o.finish(clean): clean = done well (a little bonus), false = done anyway.
import { W, H, clamp, emoji, text, box } from './jobkit.js';

const GOOD = '#1d7a46', BAD = '#c0392b', INK = '#23303b';
const seg = (a, b, c, d) => { // do the lines a-b and c-d cross?
  const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
};
const ell = (g, x, y, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, 7); g.fill(); };
const mixColor = (a, b, t) => { const p = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

function pot(g, soil = '#5a3d2b') {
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
        const ok = Math.hypot(x - 180, (y - 262) * 2) < 46;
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
        if (Math.random() < dt * 30) drops.push({ x: 150 + Math.random() * 50, y: 140, v: 120 });
        if (water > 1) { water = 1; doneWater(); }
      }
      for (const d of drops) { d.v += dt * 800; d.y += d.v * dt; }
      drops = drops.filter(d => d.y < 262);
      if (stage === 'end' && (wait -= dt) <= 0) { stage = 'over'; o.finish(perfect && !missed); }
    },
    draw(g) {
      box(g, 0, 0, W, H, '#e8dcc0', 0); box(g, 0, 330, W, 110, '#cdb58e', 0);
      pot(g, mixColor('#5a3d2b', '#3a2619', clamp(water * 1.4, 0, 1)));
      const open = dig * (1 - cover);
      ell(g, 180, 264, 14 + open * 30, 5 + open * 10, '#2e1e14');
      for (let i = 0; i < 6; i++) if (dig > i / 6) ell(g, 120 + i * 24 + (i % 2) * 6, 252 - (i % 3) * 3, 9, 5, '#6b4a33'); // the dug-up pile
      for (const s of seeds) if (!(s.ok && s.y >= 262 && cover > 0.6)) ell(g, s.x, s.y, 5, 3.5, s.ok ? '#e8d6a0' : '#bba070');
      for (const d of drops) ell(g, d.x, d.y, 2.5, 5, '#6fb7e8');
      if (stage === 'over' || stage === 'end') { g.strokeStyle = '#4f9d4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(180, 262); g.lineTo(180, 238); g.stroke(); ell(g, 172, 236, 9, 4, '#6fbf4a', -0.4); ell(g, 188, 236, 9, 4, '#6fbf4a', 0.4); }
      if (stage === 'dig') emoji(g, '🥄', px + 14, py - 18, 46, 0.6 + Math.sin(o.t * 12) * (prev ? 0.15 : 0));
      if (stage === 'cover') emoji(g, '🧤', px, py - 14, 46, Math.sin(o.t * 10) * (prev ? 0.2 : 0));
      if (stage === 'seed') { box(g, px - 20, py - 60, 40, 50, '#f4e7c8', 6); emoji(g, c.crop.icon, px, py - 38, 26); text(g, `${Math.min(3, seeds.filter(s => s.ok).length)}/3`, px, py - 74, 13); }
      if (stage === 'water' || stage === 'end') {
        emoji(g, '🪣', 150, 120, 60, held ? -0.7 : -0.2);
        box(g, 326, 120, 20, 200, '#fff8', 8); box(g, 326, 120 + 200 * (1 - HI), 20, 200 * (HI - LO), '#7ccf7c', 4);
        box(g, 330, 120 + 200 * (1 - water), 12, 200 * water, '#3f8fd0', 4);
      }
    },
  };
}

// ----- harvesting: snip each bud off at its stalk, and leave the leaves alone -----
export function harvestGame(o, c) {
  const n = c.n, parts = [], basket = { x: 300, y: 402 }, order = [];
  for (let b = 0, l = 0; b < n || l < 3;) if (b < n && (order.length % 2 === 0 || l >= 3)) { order.push(true); b++; } else { order.push(false); l++; } // (buds and leaves, taking turns)
  let nb = 0, nl = 0;
  order.forEach((bud, i) => {
    const k = bud ? nb++ : nl++, side = (k % 2 ? 1 : -1) * (bud ? 1 : -1); // (buds left, right, left...; the leaves the other way)
    const y = 300 - i * (200 / order.length), tip = [180 + side * (bud ? 48 : 62), y - (bud ? 26 : 14)];
    parts.push({ bud, a: [180, y], b: tip, cut: false, x: tip[0], y: tip[1], v: 0, vx: 0, home: false });
  });
  let prev = null, px = 180, py = 200, got = 0, oops = 0, wait = 0, over = false;
  o.hint('Swipe across each stalk to snip the buds off. Not the leaves!');
  return {
    down(x, y) { prev = [x, y]; px = x; py = y; },
    move(x, y) {
      if (prev && !over) for (const p of parts) if (!p.cut && seg(prev, [x, y], p.a, [(p.a[0] + p.b[0]) / 2 + (p.b[0] - p.a[0]) * 0.25, (p.a[1] + p.b[1]) / 2 + (p.b[1] - p.a[1]) * 0.25])) {
        p.cut = true; p.vx = (x - prev[0]) * 4; o.sound(p.bud ? 'pop' : 'grumble', 0.5);
        if (p.bud) o.pop(['Snip!', 'Lovely', 'Clean cut'][got % 3], p.x, p.y - 20, GOOD); else { oops++; o.pop('Not the leaves!', p.x, p.y - 20, BAD); }
      }
      px = x; py = y; if (prev) prev = [x, y];
    },
    up() { prev = null; },
    step(dt) {
      for (const p of parts) if (p.cut && !p.home) {
        if (p.bud) { p.x += (basket.x - p.x) * Math.min(1, dt * 4); p.y += (basket.y - 20 - p.y) * Math.min(1, dt * 4); if (Math.hypot(p.x - basket.x, p.y - basket.y + 20) < 6) { p.home = true; got++; } }
        else { p.v += dt * 900; p.y += p.v * dt; p.x += p.vx * dt; if (p.y > 460) p.home = true; }
      }
      if (!over && got >= n) { over = true; wait = 0.7; o.hint(oops ? 'Got them all. The plant looks a bit bald.' : 'Every bud, not a leaf touched.'); }
      if (over && (wait -= dt) <= 0 && wait > -1) { wait = -2; o.finish(!oops); }
    },
    draw(g) {
      box(g, 0, 0, W, H, '#dfe9d2', 0); box(g, 0, 360, W, 80, '#cdb58e', 0);
      g.save(); g.translate(180, 330); g.scale(0.45, 0.45); g.translate(-180, -330); pot(g); g.restore();
      g.strokeStyle = '#4f7a35'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(180, 330); g.lineTo(180, 90); g.stroke();
      for (const p of parts) {
        if (p.cut && p.home && !p.bud) continue;
        if (!p.cut) { g.strokeStyle = '#4f7a35'; g.lineWidth = 4; g.beginPath(); g.moveTo(...p.a); g.lineTo(p.x, p.y); g.stroke(); }
        if (p.bud) { if (!p.home) emoji(g, c.crop.icon, p.x, p.y, 34); }
        else ell(g, p.x, p.y, 30, 12, '#5f9e48', Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]));
      }
      emoji(g, '🧺', basket.x, basket.y, 58); text(g, `${got}/${n}`, basket.x, basket.y - 44, 15, INK, 'center', 200, 4);
      emoji(g, '✂️', px + 10, py - 10, 40, prev ? Math.sin(o.t * 30) * 0.3 : 0);
    },
  };
}

// ----- mixing: tip it in, add the other thing (chop it first if you grew it), stir, bag it up -----
export function mixGame(o, c) {
  const bowl = { x: 180, y: 250, rx: 96, ry: 30 }, from = { x: 70, y: 96 }, add = { x: 290, y: 96 };
  let stage = 'pour', held = null, px = 180, py = 200, fill = 0, color = c.from, chops = 0, shake = 0, turns = 0, ang = null, spill = false, spillAt = 0, bags = 0, wait = 0, pieces = [];
  const inBowl = (x, y, k = 1) => ((x - bowl.x) / (bowl.rx * k)) ** 2 + ((y - bowl.y - 20) / (bowl.ry * 2.2 * k)) ** 2 < 1;
  const next = (s, hint) => { stage = s; o.hint(hint); o.sound('ding', 0.5); };
  o.hint(`Drag the ${c.what} into the bowl`);
  const bagAt = (i) => [180 + (i - (c.n - 1) / 2) * Math.min(52, 300 / c.n), 400];
  return {
    down(x, y) {
      px = x; py = y;
      if (stage === 'pour' && Math.hypot(x - from.x, y - from.y) < 50) held = 'from';
      if (stage === 'add' && Math.hypot(x - add.x, y - add.y) < 50) held = 'add';
      if (stage === 'chop' && Math.hypot(x - 280, y - 390) < 60) {
        chops++; o.sound('pop', 0.5); pieces.push({ x: 262 + Math.random() * 40, y: 380 + Math.random() * 16 });
        if (chops >= 4) { add.x = 280; add.y = 388; next('add', `Now drag the chopped ${c.addName.toLowerCase()} into the bowl`); }
      }
      if (stage === 'stir' && inBowl(x, y)) { held = 'spoon'; ang = Math.atan2(y - bowl.y - 10, x - bowl.x); }
      if (stage === 'bag') for (let i = bags; i < c.n; i++) { const [bx, by] = bagAt(i); if (Math.abs(x - bx) < 26 && Math.abs(y - by) < 34 && i === bags) { bags++; o.sound('blip'); if (bags >= c.n) { stage = 'end'; wait = 0.6; o.hint(spill ? 'Done. The table is sticky now.' : 'Neat job.'); } } }
    },
    move(x, y) {
      if (held === 'add' && !c.grown && inBowl(x, y, 1.2)) { shake += Math.hypot(x - px, y - py) / 900; if (shake >= 1) { held = null; fill = 0.8; next('stir', 'Stir it: hold the spoon in the bowl and go round and round'); } }
      if (held === 'spoon') {
        if (!inBowl(x, y, 1.1)) { if (performance.now() > spillAt) { spill = true; spillAt = performance.now() + 900; o.pop('Splosh! Spilled some', x, y - 20, BAD); o.sound('grumble', 0.5); } }
        else { const a = Math.atan2(y - bowl.y - 10, x - bowl.x); let d = a - ang; d = Math.atan2(Math.sin(d), Math.cos(d)); turns += Math.abs(d) / (Math.PI * 2); ang = a; color = mixColor(c.from, c.blend, clamp(turns / 4, 0, 1)); if (turns >= 4) { held = null; next('bag', `Bag it up: tap each baggie (${c.n})`); } }
      }
      px = x; py = y;
    },
    up(x, y) {
      if (held === 'from') { if (inBowl(x, y, 1.2)) { fill = 0.5; next(c.grown ? 'chop' : 'add', c.grown ? `Chop the ${c.addName.toLowerCase()}: tap it 4 times` : `Drag the ${c.addName.toLowerCase()} over the bowl and shake it in`); } }
      else if (held === 'add' && c.grown && inBowl(x, y, 1.2)) { fill = 0.8; pieces = []; next('stir', 'Stir it: hold the spoon in the bowl and go round and round'); }
      held = null;
    },
    step(dt) { if (stage === 'end' && (wait -= dt) <= 0) { stage = 'over'; o.finish(!spill); } },
    draw(g) {
      box(g, 0, 0, W, H, '#efe4d0', 0); box(g, 0, 150, W, 290, '#c9a77c', 0);
      // the bowl
      ell(g, bowl.x, bowl.y + 58, bowl.rx * 0.8, 14, '#0002');
      g.fillStyle = '#e8e2d6'; g.beginPath(); g.ellipse(bowl.x, bowl.y, bowl.rx, bowl.ry * 2.6, 0, 0, Math.PI); g.fill();
      ell(g, bowl.x, bowl.y, bowl.rx, bowl.ry, '#f7f3ea'); ell(g, bowl.x, bowl.y + 3, bowl.rx - 10, bowl.ry - 6, '#d8d0c0');
      if (fill) { ell(g, bowl.x, bowl.y + 6, (bowl.rx - 14) * (0.6 + fill * 0.4), (bowl.ry - 9) * (0.6 + fill * 0.4), color); if (stage === 'stir' || stage === 'bag') for (let i = 0; i < 3; i++) { g.strokeStyle = '#fff6'; g.lineWidth = 3; g.beginPath(); g.ellipse(bowl.x, bowl.y + 6, 20 + i * 18, 6 + i * 5, 0, turns * 6 + i, turns * 6 + i + 2); g.stroke(); } }
      // what's waiting to go in
      if (stage === 'pour') { const [x, y] = held === 'from' ? [px, py] : [from.x, from.y]; box(g, x - 28, y - 34, 56, 64, '#f4e7c8', 8); emoji(g, c.icon, x, y - 4, 34); }
      if (stage === 'pour' || stage === 'add' || stage === 'chop') {
        if (c.grown && stage === 'chop') { box(g, 220, 360, 120, 60, '#b98a57', 10); if (chops < 4) emoji(g, c.addIcon, 280, 388, 44 - chops * 6); emoji(g, '🔪', px + 12, py - 12, 40, -0.6); }
        else if (!(c.grown && stage === 'pour')) { const [x, y] = held === 'add' ? [px, py] : [add.x, add.y]; emoji(g, c.addIcon, x, y, 52, held === 'add' && !c.grown ? 2.4 + Math.sin(o.t * 20) * 0.3 : 0); }
        else emoji(g, c.addIcon, add.x, add.y, 52);
        for (const p of pieces) ell(g, p.x, p.y, 7, 5, c.addColor);
      }
      if (stage === 'stir') emoji(g, '🥄', held === 'spoon' ? px : bowl.x + 60, held === 'spoon' ? py - 20 : bowl.y - 40, 50, 0.4);
      if (stage === 'bag' || stage === 'end' || stage === 'over') for (let i = 0; i < c.n; i++) { const [x, y] = bagAt(i); box(g, x - 20, y - 26, 40, 52, i < bags ? '#f7f3ea' : '#fff9', 8); if (i < bags) { ell(g, x, y + 6, 13, 12, color); emoji(g, c.icon, x, y - 12, 16); } }
    },
  };
}

/** Run one: opts { hint(text), sound(name, vol), done(clean) }. Returns stop(). */
export function runFarmGame(canvas, make, about, { hint = () => {}, sound = () => {}, done }) {
  const g = canvas.getContext('2d'), pops = [];
  let raf = 0, last = 0, over = false;
  const o = {
    t: 0, sound, hint,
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
