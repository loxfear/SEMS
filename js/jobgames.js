// The work itself: daft little games, drawn on a 2D canvas. Which job gets which one, and what's in it, is in jobtiers.js.
// Each game is (o, c) => { step(dt), draw(g), down(x, y), move(x, y, dx, dy), up(x, y) } and calls o.good() / o.bad(); `c` is what it's about this time.
// o.hard goes from 0 to 1 (higher up the career, later rounds).
import { fresh } from './lines.js';
import { W, H, rnd, any, clamp, near, line, emoji, text, box, limb, nude, setPx, scene, fetchIcons, stillLoading } from './jobkit.js';

export const ROUND_SECS = 20;

// ----- games that come in several flavours -----
/** Drop things in a pile. c: layers [[name, colour]], layer(g, x, y, colour), base(g, dx), lid(g, x, y), hand, tall, sky, floor, done, splat, count */
export function stack(o, c) {
  let pile = [], drop = null, next = any(c.layers), served = null, n = 0;
  const top = () => 392 - pile.length * c.tall, hand = () => 180 + Math.sin(o.t * (2 + o.hard * 1.8)) * 125;
  return {
    down() { if (!drop && !served) { drop = { x: hand(), y: 92, v: 0, what: next }; next = any(c.layers); } },
    step(dt) {
      if (served && (served.x += dt * 620) > 480) served = null;
      if (!drop) return;
      drop.v += dt * 2200; drop.y += drop.v * dt;
      if (drop.y < top()) return;
      const on = pile.length ? pile[pile.length - 1].x : 180, off = Math.abs(drop.x - on);
      if (off < 48) {
        pile.push({ x: drop.x, color: drop.what[1] });
        if (off < 11) o.good(2, 'PERFECT', drop.x, top()); else o.good(1, drop.what[0], drop.x, top());
        if (pile.length >= 6) { served = { x: 0, pile }; pile = []; n++; o.good(2, line(c.done), 180, 200); o.sound('cash'); }
      } else { o.bad(1, c.splat, drop.x, 400); if (pile.length > 2 && off < 80) pile.pop(); }
      drop = null;
    },
    draw(g) {
      box(g, 0, 0, W, H, c.sky, 0); box(g, 0, 405, W, 35, c.floor, 0);
      const all = (p, dx) => { c.base?.(g, dx); p.forEach((l, i) => c.layer(g, l.x + dx, 392 - i * c.tall, l.color)); };
      if (served) { all(served.pile, served.x); c.lid(g, served.pile[5].x + served.x, 392 - 6 * c.tall); } else all(pile, 0);
      const x = hand(); if (!drop && !served) c.layer(g, x, 92, next[1]); emoji(g, c.hand, x, c.handY || 58, 46);
      if (drop) c.layer(g, drop.x, drop.y, drop.what[1]);
      text(g, `${c.count}: ${n}`, 350, 20, 14, '#23303b', 'right');
    },
  };
}

/** Hold to do what you shouldn't, stop before somebody looks. c: boss [looking, furious], other, caught, clips, idle, heh, on, off, wall, noise, scene(g, hold, clip, t) */
export function sneak(o, c) {
  let state = 'away', left = 1.5, hold = false, told = 0, clip = c.clips[0], tick = 0, fake = false;
  const warn = () => 0.75 - o.hard * 0.3;
  return {
    down() { if (told <= 0) { hold = true; clip = any(c.clips); } }, up() { hold = false; },
    step(dt) {
      told -= dt; left -= dt;
      if (left <= 0) {
        if (state === 'away') { state = 'warn'; left = warn(); fake = Math.random() < 0.25; o.sound('step'); }
        else if (state === 'warn') { state = fake ? 'other' : 'look'; left = rnd(0.8, 1.5); }
        else { state = 'away'; left = rnd(1, 2.8 - o.hard); }
      }
      if (hold && state === 'look') { hold = false; told = 1.1; o.bad(2, line(c.caught), 180, 150); }
      if (hold) { o.add(dt); if ((tick += dt) > 0.9) { tick = 0; o.pop(any(c.heh), rnd(120, 240), 250); if (c.noise) o.sound(c.noise, 0.6); } }
    },
    draw(g) {
      box(g, 0, 0, W, H, c.wall || '#cfd8e3', 0); box(g, 120, 20, 120, 150, '#8b6b4d', 6); box(g, 130, 30, 100, 140, state === 'away' ? '#a78360' : '#2b3340', 4);
      if (state === 'warn') { text(g, '👣', 180, 110, 30); text(g, 'step... step...', 180, 66, 13, '#fff'); }
      if (state === 'look') emoji(g, c.boss[told > 0 ? 1 : 0], 180, 100, 84);
      if (state === 'other') emoji(g, c.other, 180, 100, 70, 0.3);
      box(g, 0, 350, W, 90, '#9a7a58', 0);
      if (c.scene) c.scene(g, hold, clip, o.t);
      else emoji(g, hold ? clip : c.idle, 180 + (hold ? Math.sin(o.t * 20) * 5 : 0), 275 + (hold ? Math.abs(Math.sin(o.t * 12)) * -12 : 0), 130);
      text(g, hold ? c.on : told > 0 ? 'IN TROUBLE' : c.off, 180, 400, 18, '#fff');
    },
  };
}

/** Left or right? c: sets [{ rule, yes, no }], labels [no, yes], good [no, yes], bad [no, yes], icon, count(n), bg */
export function sort(o, c) {
  const set = fresh(c.sets, p => p.rule); let cur, gone = null, n = 0, lastText = '', wait = 0;
  const deal = () => { const yes = Math.random() < 0.5; let t; do t = line(yes ? set.yes : set.no); while (t === lastText); lastText = t; cur = { yes, t, c: any(['#ffe1ec', '#e1f0ff', '#e8ffe1', '#fff4d6']) }; }; deal();
  return {
    down(x) {
      if (wait > 0) return; // (no mashing: you do have to read them)
      const yes = x > 180, i = yes ? 1 : 0; wait = 0.35;
      if (yes === cur.yes) { n++; o.good(1, any(c.good[i]), x, 300); } else { wait = 1; o.bad(2, any(c.bad[i]), x, 300); }
      gone = { ...cur, dir: yes ? 1 : -1, age: 0 }; deal();
    },
    step(dt) { wait -= dt; if (gone && (gone.age += dt) > 0.3) gone = null; },
    draw(g) {
      box(g, 0, 0, W, H, c.bg || '#33284d', 0); text(g, set.rule, 180, 42, 18, '#ffe27a'); text(g, c.count(n), 180, 88, 14, '#cfc3ea');
      const card = (k, dx) => { box(g, 35 + dx, 115, 290, 190, k.c, 18); emoji(g, c.icon, 64 + dx, 146, 28); text(g, k.t, 180 + dx, 216, 21, '#23303b', 'center', 250); };
      card(cur, 0); if (gone) card(gone, gone.dir * gone.age * 1500);
      box(g, 20, 330, 152, 90, '#d9534f', 18); box(g, 188, 330, 152, 90, '#3aa76d', 18); text(g, c.labels[0], 96, 375, 22, '#fff', 'center', 140); text(g, c.labels[1], 264, 375, 22, '#fff', 'center', 140);
    },
  };
}

/** Keep your face (or your dinner) in the green. c: msgs, first, faces [5, low to high], crash [[low], [high]], noise [low, high], ends [low, high], hold [held, not], bg, top(g) */
export function balance(o, c) {
  let v = 0.5, s = 0, hold = false, next = 1.6, msg = c.first; const lo = 0.3 + o.hard * 0.05, hi = 0.7 - o.hard * 0.05;
  return {
    down() { hold = true; }, up() { hold = false; },
    step(dt) {
      if ((next -= dt) < 0) { next = rnd(2.2, 3.6) - o.hard; msg = line(c.msgs); s += 0.3 + o.hard * 0.2; o.sound(any(['fart', 'tick', 'burp']), 0.6); }
      s += (hold ? -1.5 : 1.05 + o.hard * 0.3) * dt; s *= 1 - dt * 0.9; v += s * dt;
      if (v >= 1) { v = 0.5; s = 0; o.bad(2, any(c.crash[1]), 180, 170); o.sound(c.noise[1]); } else if (v <= 0) { v = 0.5; s = 0; o.bad(1, any(c.crash[0]), 180, 170); o.sound(c.noise[0]); }
      if (v > lo && v < hi) o.add(dt);
    },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); c.top(g); text(g, msg, 180, 128, 17, '#fff', 'center', 310);
      emoji(g, c.faces[v > 0.85 ? 4 : v > hi ? 3 : v > lo ? 2 : v > 0.15 ? 1 : 0], 180 + (v > hi ? Math.sin(o.t * 50) * 4 : 0), 250, 130);
      box(g, 30, 350, 300, 30, '#2e2d3b', 15); box(g, 30 + lo * 300, 350, (hi - lo) * 300, 30, '#5cc46b', 4); box(g, 24 + v * 300, 342, 12, 46, '#fff', 6);
      text(g, c.ends[0], 34, 404, 13, '#cfcfe0', 'left'); text(g, c.ends[1], 326, 404, 13, '#cfcfe0', 'right'); text(g, hold ? c.hold[0] : c.hold[1], 180, 424, 14, '#ffe27a');
    },
  };
}

/** Pull back and let go. c: ammo, me, flip, targets [[emoji, line]], miss, splat [colours], noise, sky, wall, roof, grass */
export function sling(o, c) {
  let aim = null, flying = [], dest; const X = 70, Y = 350, marks = [];
  const next = () => { const [e, t] = fresh(c.targets, s => s[1]); dest = { e, t, x: rnd(190, 320), y: rnd(110, 350), p: rnd(0, 6), a: any(c.ammo) }; }; next();
  const v = () => { const l = Math.hypot(aim.dx, aim.dy), k = Math.min(1, 150 / (l || 1)) * 5.6; return [-aim.dx * k, -aim.dy * k]; };
  return {
    down() { aim = { dx: 0, dy: 0 }; }, move(x, y, dx, dy) { if (aim) { aim.dx += dx; aim.dy += dy; } },
    up() { if (aim && Math.hypot(aim.dx, aim.dy) > 15) { const [vx, vy] = v(); flying.push({ x: X, y: Y, vx, vy, e: dest.a }); o.sound('slap', 0.5); } aim = null; },
    step(dt) {
      const wob = 12 + o.hard * 38; dest.sx = dest.x + Math.sin(o.t * 1.6 + dest.p) * wob * 0.5; dest.sy = dest.y + Math.cos(o.t * 1.9 + dest.p) * wob;
      for (const f of flying) {
        f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (near(f.x, f.y, dest.sx, dest.sy, 38)) {
          if (c.splat) { marks.push([f.x, f.y, any(c.splat)]); if (marks.length > 9) marks.shift(); }
          f.y = 999; o.good(1, dest.t, 190, 60); o.sound(c.noise || 'crack'); next(); dest.sx = dest.x; dest.sy = dest.y;
        } else if (f.y > 410 && f.y < 900) { f.y = 999; o.pop(any(c.miss), clamp(f.x, 60, 300), 390, '#8a4b2f'); }
      }
      flying = flying.filter(f => f.y < 900 && f.x < 420 && f.x > -60);
    },
    draw(g) {
      box(g, 0, 0, W, H, c.sky, 0); box(g, 165, c.roof ? 80 : 24, 195, c.roof ? 330 : 386, c.wall, 4);
      if (c.roof) { g.fillStyle = c.roof; g.beginPath(); g.moveTo(150, 84); g.lineTo(262, 14); g.lineTo(375, 84); g.fill(); }
      box(g, 0, 405, W, 35, c.grass, 0);
      for (const [x, y, col] of marks) { g.fillStyle = col; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + Math.cos(i * 2.1 + x) * 20, y + Math.sin(i * 2.1 + x) * 20, 5 + (i % 3) * 6, 0, 7); g.fill(); } }
      emoji(g, dest.e, dest.sx ?? dest.x, dest.sy ?? dest.y, 60); emoji(g, c.me, 52, 384, 66, 0, c.flip);
      if (aim) { const [vx, vy] = v(); for (let i = 1; i < 9; i++) { const t = i * 0.055; g.fillStyle = 'rgba(35,48,59,.5)'; g.beginPath(); g.arc(X + vx * t, Y + vy * t + 450 * t * t, 5 - i * 0.35, 0, 7); g.fill(); } emoji(g, dest.a, X + clamp(aim.dx * 0.25, -40, 40), Y + clamp(aim.dy * 0.25, -40, 40), 40); } else emoji(g, dest.a, X, Y, 40);
      for (const f of flying) emoji(g, f.e, f.x, f.y, 36, f.x / 30);
      if (o.t < 4 && !aim) text(g, 'Pull back, let go', 84, 300, 15, '#23303b', 'center', 120);
    },
  };
}

/** Tap the right ones as they pop up. c: hint, hit [emoji] (none = naked people), not { emoji: what they say }, good, noise, bg, sky, cover(g, spot) */
export function whack(o, c) {
  const spots = Array.from({ length: 9 }, (_, i) => ({ x: 65 + (i % 3) * 115, y: 150 + Math.floor(i / 3) * 122, up: 0 })), others = Object.keys(c.not); let next = 0.4;
  return {
    down(x, y) {
      const s = spots.filter(s => s.up > 0 && !s.hit).find(s => Math.abs(x - s.x) < 52 && y > s.y - 92 && y < s.y + 34); if (!s) return;
      s.hit = true; s.up = Math.min(s.up, 0.25);
      if (s.who) o.bad(1, c.not[s.who], s.x, s.y - 60); else o.good(1, any(c.good), s.x, s.y - 60);
      o.sound(c.noise || 'slap');
    },
    step(dt) {
      for (const s of spots) s.up = Math.max(0, s.up - dt);
      if ((next -= dt) < 0) {
        next = rnd(0.42, 0.75) - o.hard * 0.15; const f = spots.filter(s => !s.up); if (!f.length) return;
        Object.assign(any(f), { up: 1.35 - o.hard * 0.45, len: 1.35 - o.hard * 0.45, hit: false, who: Math.random() < 0.3 ? any(others) : null, e: c.hit && any(c.hit), skin: any(['#e9b48d', '#8d5a3b', '#f4cdb0', '#c4875d']) });
      }
    },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); box(g, 0, 0, W, 46, c.sky, 0); text(g, c.hint, 180, 24, 17);
      for (const s of spots) {
        if (s.up > 0) { const h = Math.min(1, s.up * 7, (s.len - s.up) * 7) * 66; g.save(); g.beginPath(); g.rect(s.x - 56, s.y - 112, 112, 118); g.clip(); if (s.who || s.e) emoji(g, s.who || s.e, s.x, s.y + 36 - h, 62); else nude(g, s.x, s.y + 60 - h, 0.85, o.t + s.x, s.skin); g.restore(); }
        c.cover(g, s);
      }
    },
  };
}

/** Catch what falls. c: who, bucket, drops [], hot, gem, hotSays, gemSays, good, miss, hint, sky, floor, deco, noise */
export function bucket(o, c) {
  let ex = 180, to = 90, bx = 180, next = 0.8, drops = [], caught = 0;
  return {
    down(x) { bx = clamp(x, 34, 326); }, move(x) { bx = clamp(x, 34, 326); },
    step(dt) {
      if (Math.abs(to - ex) < 6) to = rnd(50, 310); ex += Math.sign(to - ex) * dt * (110 + o.hard * 110);
      if ((next -= dt) < 0) { next = rnd(0.42, 0.7) - o.hard * 0.14; const r = Math.random(), kind = r < 0.14 ? 'hot' : r < 0.2 ? 'gem' : ''; drops.push({ x: ex, y: 138, v: 90, kind, e: kind ? c[kind] : any(c.drops) }); o.sound(c.noise, 0.5); }
      for (const d of drops) {
        d.v += dt * 260; d.y += d.v * dt;
        if (!d.done && d.y > 352 && d.y < 392 && Math.abs(d.x - bx) < 40) {
          d.done = true;
          if (d.kind === 'hot') { o.bad(2, any(c.hotSays), bx, 320); o.sound('scream', 0.4); } else { caught++; o.good(d.kind ? 3 : 1, d.kind ? c.gemSays : caught % 4 ? '' : any(c.good), bx, 320); }
        } else if (!d.done && d.y > 420) { d.done = true; if (d.kind !== 'hot') o.bad(0.5, any(c.miss), clamp(d.x, 50, 310), 400, true); }
      }
      drops = drops.filter(d => !d.done);
    },
    draw(g) {
      box(g, 0, 0, W, H, c.sky, 0); box(g, 0, 405, W, 35, c.floor, 0); emoji(g, c.deco, 30, 90, 70); emoji(g, c.deco, 335, 100, 60);
      emoji(g, c.who, ex, 90 + Math.abs(Math.sin(o.t * 8)) * -5, 110, 0, to > ex); for (const d of drops) emoji(g, d.e, d.x, d.y, 38); emoji(g, c.bucket, bx, 378, 72);
      text(g, c.hint, 180, 426, 13, '#3a2c10');
    },
  };
}

/** Four lanes: hit some things, dodge the others. c: me, flip, take [], dodge { emoji: noise }, says, road, dash, count */
export function lanes(o, c) {
  let lane = 1, x = 135, next = 0.3, things = [], road = 0, full = 0, hurt = 0; const at = (l) => 45 + l * 90, others = Object.keys(c.dodge);
  const speed = () => 250 + o.hard * 170, go = (px) => { lane = clamp(Math.floor(px / 90), 0, 3); };
  return {
    down: go, move(px) { if (o.held) go(px); },
    step(dt) {
      road += dt * speed(); hurt = Math.max(0, hurt - dt); x += (at(lane) - x) * Math.min(1, dt * 16);
      if ((next -= dt) < 0) { next = 130 / speed(); const ls = [0, 1, 2, 3].sort(() => Math.random() - 0.5); things.push({ l: ls[0], y: -40, e: any(c.take), in: true }); const n = Math.random() < 0.35 + o.hard * 0.4 ? 2 : 1; for (let i = 1; i <= n; i++) things.push({ l: ls[i], y: -40 - rnd(0, 30), e: any(others) }); }
      for (const t of things) {
        t.y += dt * speed();
        if (t.done || t.y < 330 || t.y > 410 || Math.abs(at(t.l) - x) > 44) continue;
        t.done = true;
        if (t.in) { full++; o.good(1, full % 3 ? '' : line(c.says), clamp(x, 90, 270), 300); } else { hurt = 0.3; o.bad(1, c.dodge[t.e], clamp(x, 60, 300), 300); }
      }
      things = things.filter(t => !t.done && t.y < 480);
    },
    draw(g) {
      box(g, 0, 0, W, H, c.road, 0); for (let l = 1; l < 4; l++) for (let i = -1; i < 7; i++) box(g, l * 90 - 3, i * 80 + (road % 80), 6, 42, c.dash, 2);
      for (const t of things) { if (t.in) { g.fillStyle = 'rgba(110,220,130,.45)'; g.beginPath(); g.arc(at(t.l), t.y, 34, 0, 7); g.fill(); } emoji(g, t.e, at(t.l), t.y, 48); }
      emoji(g, c.me, x + (hurt ? Math.sin(o.t * 70) * 5 : 0), 370, 80, 0, c.flip); text(g, `${c.count}: ${full}`, 350, 18, 14, c.ink || '#fff', 'right');
    },
  };
}

/** Rub it clean. c: thing(g, x, y), grime [colours], tool, done, bg, floor, flat; with c.snap: let go before it bites */
export function scrub(o, c) {
  let dirt, x = 180, tx = 180, ty = 300, held = false, out = 0, bite = 3, bitten = 0, rub = 0;
  const next = () => { x = -220; dirt = Array.from({ length: Math.round(9 + o.hard * 5) }, () => { const a = rnd(0, 6.3), r = Math.sqrt(Math.random()) * 98; return { x: Math.cos(a) * r, y: Math.sin(a) * r * (c.flat || 1), r: rnd(15, 27), hp: 1, c: any(c.grime) }; }); }; next();
  return {
    down(a, b) { held = bitten <= 0; tx = a; ty = b; }, up() { held = false; },
    move(a, b, dx, dy) {
      if (!held) return; tx = a; ty = b;
      if (out) return;
      const d = Math.min(30, Math.hypot(dx, dy)); rub += d; if (rub > 130) { rub = 0; o.sound('step'); }
      for (const s of dirt) if (s.hp > 0 && near(a - x, b - 225, s.x, s.y, s.r + 16) && (s.hp -= d / 230) <= 0) o.add(0.25);
      if (dirt.every(s => s.hp <= 0)) { out = 0.01; o.good(2, line(c.done), 180, 110); o.sound('ding'); }
    },
    step(dt) {
      bitten -= dt;
      if (out) { if ((out += dt) > 0.15) x += dt * 1500; if (x > 560) { out = 0; next(); } } else x += (180 - x) * Math.min(1, dt * 9);
      if (c.snap && (bite -= dt) < 0) { if (held) { held = false; bitten = 0.8; o.bad(2, any(c.snap), 180, 160); o.sound('scream', 0.5); } else o.pop('SNAP!', 180, 130, '#b5652c'); bite = rnd(2.2, 4) - o.hard * 0.6; }
    },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); box(g, 0, 370, W, 70, c.floor, 0);
      const angry = c.snap && bite < 0.8; c.thing(g, x + (angry ? Math.sin(o.t * 60) * 5 : 0), 225);
      for (const s of dirt) if (s.hp > 0) { g.globalAlpha = 0.25 + s.hp * 0.7; g.fillStyle = s.c; g.beginPath(); g.arc(x + s.x, 225 + s.y, s.r, 0, 7); g.arc(x + s.x + s.r * 0.7, 225 + s.y + 5, s.r * 0.55, 0, 7); g.fill(); }
      g.globalAlpha = 1; text(g, angry ? 'LET GO!' : bitten > 0 ? 'OW' : 'RUB!', 180, 46, 26, angry || bitten > 0 ? '#c0392b' : '#35566f');
      emoji(g, c.tool, held ? tx : 300, held ? ty : 400, 56, held ? Math.sin(tx / 12) * 0.3 : 0);
    },
  };
}

/** Somebody wants something: tap the right one of four. c: asks [[what they say, emoji]], who, good, bad, late, bg, desk */
export function serve(o, c) {
  let cur, opts, left, full, wait = 0, mood = ''; const all = [...new Set(c.asks.map(a => a[1]))];
  const next = () => { const a = fresh(c.asks, s => s[0]); cur = { t: a[0], e: a[1], who: any(c.who) }; opts = [a[1], ...all.filter(e => e !== a[1]).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5); left = full = 4.2 - o.hard * 1.5; mood = ''; }; next();
  return {
    down(x, y) {
      if (wait > 0 || y < 265) return; const i = (x > 180 ? 1 : 0) + (y > 350 ? 2 : 0);
      if (opts[i] === cur.e) { o.good(1, any(c.good), x, 250); wait = 0.25; mood = 'yes'; } else { o.bad(2, any(c.bad), x, 250); wait = 0.9; mood = 'no'; }
    },
    step(dt) { if (wait > 0) { if ((wait -= dt) <= 0) next(); return; } if ((left -= dt) < 0) { o.bad(1, any(c.late), 180, 200); wait = 0.6; mood = 'no'; } },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); box(g, 0, 235, W, 205, c.desk, 0);
      emoji(g, mood === 'yes' ? '😍' : mood === 'no' ? '🤬' : cur.who, 62, 185, 88); box(g, 112, 40, 232, 140, '#fff', 18); text(g, cur.t, 228, 110, 18, '#23303b', 'center', 205);
      box(g, 20, 246, 320, 10, 'rgba(0,0,0,.2)', 5); box(g, 20, 246, 320 * clamp(left / full, 0, 1), 10, left < 1.2 ? '#d9534f' : '#5cc46b', 5);
      opts.forEach((e, i) => { const x = 20 + (i % 2) * 164, y = 268 + Math.floor(i / 2) * 84; box(g, x, y, 156, 76, mood && e === cur.e ? '#bfe8c4' : '#fff8ea', 16); emoji(g, e, x + 78, y + 38, 50); });
    },
  };
}

/** Swipe through what flies up. c: cut [emoji], not { emoji: what happens }, good, miss, bg */
export function slice(o, c) {
  let things = [], bits = [], next = 0.4, trail = []; const others = Object.keys(c.not);
  return {
    down(x, y) { trail = [[x, y, 0.15]]; },
    move(x, y, dx, dy) {
      if (!o.held) return; trail.push([x, y, 0.15]);
      const l = Math.hypot(dx, dy); if (l < 4) return;
      for (const t of things) {
        if (t.done) continue; const k = clamp(((t.x - x + dx) * dx + (t.y - y + dy) * dy) / (l * l), 0, 1);
        if (!near(t.x, t.y, x - dx + dx * k, y - dy + dy * k, 32)) continue;
        t.done = true; o.sound('slap');
        if (t.no) o.bad(2, c.not[t.e], t.x, t.y); else { o.good(1, any(c.good), t.x, t.y); bits.push({ ...t, vx: -110 }, { ...t, vx: 110 }); }
      }
    },
    up() { trail = []; },
    step(dt) {
      if ((next -= dt) < 0) { next = rnd(0.5, 0.95) - o.hard * 0.2; const x = rnd(50, 310), no = Math.random() < 0.25; things.push({ x, y: 470, vx: (180 - x) * rnd(0.2, 0.8), vy: -rnd(640, 800), e: any(no ? others : c.cut), no }); }
      for (const t of [...things, ...bits]) { t.vy += 760 * dt; t.x += t.vx * dt; t.y += t.vy * dt; if (!t.done && !t.no && t.y > 480 && t.vy > 0) { t.done = true; o.bad(0.5, any(c.miss), clamp(t.x, 60, 300), 400, true); } }
      things = things.filter(t => !t.done && t.y < 490); bits = bits.filter(t => t.y < 490); for (const p of trail) p[2] -= dt; trail = trail.filter(p => p[2] > 0);
    },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); for (let i = 0; i < 6; i++) box(g, 0, i * 74, W, 3, 'rgba(0,0,0,.08)', 0);
      for (const t of things) emoji(g, t.e, t.x, t.y, 62, t.x / 40 + o.t * 2);
      for (const b of bits) { g.save(); g.beginPath(); g.rect(b.vx < 0 ? b.x - 60 : b.x, b.y - 60, 60, 120); g.clip(); emoji(g, b.e, b.x, b.y, 62); g.restore(); }
      if (trail.length > 1) limb(g, '#ffffff', 7, ...trail); text(g, `Not: ${others.join(' ')}`, 180, 22, 16);
    },
  };
}

/** Watch, then do it in the same order. c: pads [[emoji, colour, sound] x 4], watch, go, good, bad, bg */
export function copycat(o, c) {
  let len = 3, seq = [], i = -1, t = 0.6, lit = -1, glow = 0, mine = false;
  const next = () => { seq = []; while (seq.length < len) { const k = Math.floor(Math.random() * 4), l = seq.length; if (l < 2 || k !== seq[l - 1] || k !== seq[l - 2]) seq.push(k); } mine = false; i = -1; t = 0.65; }; next();
  const flash = (k) => { lit = k; glow = 0.3; o.sound(c.pads[k][2], 0.8); };
  return {
    down(x, y) {
      if (!mine || y < 140) return; const k = (x > 180 ? 1 : 0) + (y > 280 ? 2 : 0); flash(k);
      if (k !== seq[i]) { o.bad(1, any(c.bad), 180, 110); len = Math.max(3, len - 1); next(); } else if (++i >= seq.length) { o.good(seq.length, any(c.good), 180, 110); len++; next(); }
    },
    step(dt) { if ((glow -= dt) < 0) lit = -1; if (mine || (t -= dt) > 0) return; if (++i >= seq.length) { mine = true; i = 0; } else { t = 0.52 - o.hard * 0.16; flash(seq[i]); glow = t * 0.7; } },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); text(g, mine ? c.go : c.watch, 180, 52, 24, mine ? '#8ff0a4' : '#ffe27a'); text(g, seq.map((s, k) => (mine && k < i ? '●' : '○')).join(' '), 180, 100, 20, '#fff');
      c.pads.forEach(([e, col], k) => { const x = 20 + (k % 2) * 164, y = 140 + Math.floor(k / 2) * 146, on = lit === k; g.globalAlpha = on ? 1 : 0.55; box(g, x, y, 156, 138, on ? '#fff' : col, 22); g.globalAlpha = 1; emoji(g, e, x + 78, y + 69, on ? 92 : 68, on ? Math.sin(o.t * 30) * 0.15 : 0); });
    },
  };
}

/** Hold to go up, let go to come down. c: me, flip, tilt, get [], got, crash, sky, wall, edge, trail, count */
export function fly(o, c) {
  let y = 200, v = 0, held = false, walls = [], next = 0, ouch = 0, n = 0, trail = []; const X = 85, speed = () => 125 + o.hard * 65;
  return {
    down() { held = true; }, up() { held = false; },
    step(dt) {
      v = clamp(v + (held ? -1000 : 800) * dt, -270, 270); y += v * dt; if (y < 24 || y > 416) { y = clamp(y, 24, 416); v = 0; } ouch -= dt;
      if ((next -= dt) < 0) { next = 195 / speed(); const last = walls[walls.length - 1]?.gy ?? 200; walls.push({ x: 400, gy: clamp(last + rnd(-130, 130), 95, 345), gap: 150 - o.hard * 32, coin: rnd(-70, 70), e: any(c.get) }); }
      for (const w of walls) {
        w.x -= speed() * dt;
        if (!w.hit && Math.abs(w.x - X) < 40 && Math.abs(y - w.gy) > w.gap / 2 - 13) { w.hit = true; ouch = 0.4; o.bad(1, any(c.crash), 150, clamp(y, 80, 380)); }
        if (!w.past && w.x < X - 42) { w.past = true; if (!w.hit) o.good(1, '', X, y); }
        if (w.e && near(w.x + 97, clamp(w.gy + w.coin, 40, 400), X, y, 42)) { w.e = ''; n++; o.good(1, n % 3 ? '' : line(c.got), 190, clamp(y - 30, 60, 380)); }
      }
      walls = walls.filter(w => w.x > -140); trail.push([X - 20, y]); if (trail.length > 14) trail.shift(); for (const p of trail) p[0] -= speed() * dt;
    },
    draw(g) {
      box(g, 0, 0, W, H, c.sky, 0);
      for (const w of walls) {
        const a = w.gy - w.gap / 2, b = w.gy + w.gap / 2, col = w.hit ? '#d9534f' : c.wall;
        box(g, w.x - 26, -10, 52, a + 10, col, 8); box(g, w.x - 26, b, 52, H - b + 10, col, 8); box(g, w.x - 31, a - 16, 62, 16, c.edge, 5); box(g, w.x - 31, b, 62, 16, c.edge, 5);
        if (w.e) emoji(g, w.e, w.x + 97, clamp(w.gy + w.coin, 40, 400), 38);
      }
      if (c.trail) trail.forEach(([x, ty], i) => { g.globalAlpha = i / 22; g.fillStyle = c.trail; g.beginPath(); g.arc(x, ty, 4 + i / 2, 0, 7); g.fill(); });
      g.globalAlpha = 1; emoji(g, c.me, X, y, 56, (c.tilt || 0) + (ouch > 0 ? o.t * 20 : v / 700), c.flip); text(g, `${c.count}: ${n}`, 350, 20, 14, '#fff', 'right');
      if (o.t < 3) text(g, 'Hold to go up', 210, 300, 18, '#fff');
    },
  };
}

/** Drag something along a wiggly track without touching the sides. c: head, flag, bg, edge, track, done, good, bad */
export function trace(o, c) {
  let pts, x, y, at, held = false, ouch = 0; const r = () => 31 - o.hard * 8;
  const next = () => { let side = Math.random() < 0.5; pts = [[rnd(70, 290), 398]]; for (let i = 1; i < 7; i++) { side = !side; pts.push([side ? rnd(45, 150) : rnd(210, 315), 398 - i * 56]); } [x, y] = pts[0]; at = 0; held = false; }; next();
  const off = () => Math.min(...pts.slice(1).map(([bx, by], i) => { const [ax, ay] = pts[i], dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * k, y - ay - dy * k); }));
  return {
    down(a, b) { if (near(a, b, x, y, 65)) held = true; }, up() { held = false; },
    move(a, b, dx, dy) {
      if (!held) return; const n = Math.ceil(Math.hypot(dx, dy) / 8) || 1;
      for (let i = 0; i < n && held; i++) {
        x += dx / n; y += dy / n;
        if (off() > r()) { held = false; ouch = 0.4; [x, y] = pts[at]; o.bad(1, line(c.bad), 180, clamp(y, 90, 360)); return; }
        if (near(x, y, ...pts[at + 1], r())) { at++; o.good(1, '', x, y); if (at === pts.length - 1) { o.good(2, line(c.good), 180, 120); o.sound('ding'); next(); } }
      }
    },
    step(dt) { ouch -= dt; },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); limb(g, c.edge, r() * 2 + 14, ...pts); limb(g, c.track, r() * 2, ...pts); limb(g, c.done, 10, ...pts.slice(0, at + 1), [x, y]);
      emoji(g, c.flag, ...pts[pts.length - 1], 40); emoji(g, c.head, x, y, held ? 46 : 42, ouch > 0 ? Math.sin(o.t * 50) * 0.4 : 0); if (!held) text(g, 'drag', x, Math.min(430, y + 33), 14, '#fff');
    },
  };
}

/** Tap them back up before they land. c: things, me, good, drop, bg, floor, noise */
export function juggle(o, c) {
  const up = [], fresh1 = () => ({ x: rnd(70, 290), y: -45, vx: rnd(-50, 50), vy: 0, e: any(c.things), a: 0 }); let more = 0, n = 0; up.push(fresh1());
  return {
    down(x, y) {
      const b = up.filter(b => near(x, y, b.x, b.y, 58)).sort((a, b) => b.y - a.y)[0]; if (!b || b.vy < -40) return; // (it has to be on its way down)
      b.vy = -rnd(470, 560); b.vx = clamp((b.x - x) * 4 + rnd(-45, 45), -150, 150); n++; o.good(1, n % 6 ? '' : any(c.good), b.x, b.y - 30); o.sound(c.noise, 0.8);
    },
    step(dt) {
      more += dt; if (up.length < (o.hard > 0.45 ? 4 : 3) && more > 3.2) { more = 0; up.push(fresh1()); }
      for (const b of up) {
        b.vy += (470 + o.hard * 160) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / 30; if (b.x < 34 || b.x > 326) { b.vx = -b.vx; b.x = clamp(b.x, 34, 326); }
        if (b.y > 415) { o.bad(2, line(c.drop), clamp(b.x, 60, 300), 360); o.sound('crack'); Object.assign(b, fresh1()); }
      }
    },
    draw(g) { box(g, 0, 0, W, H, c.bg, 0); box(g, 0, 400, W, 40, c.floor, 0); text(g, `${n}`, 180, 60, 44, 'rgba(255,255,255,.75)'); emoji(g, c.me, 180, 385, 80); for (const b of up) emoji(g, b.e, b.x, b.y, 64, b.a); },
  };
}

/** Hold until it's in the green, then let go. c: scene(g, level, lo, hi), good, under, over, noise, word, bg */
export function pour(o, c) {
  let p = 0, held = false, rate, lo, hi, wait = 0; const next = () => { p = 0; rate = rnd(0.3, 0.7) + o.hard * 0.18; const w = 0.17 - o.hard * 0.05; lo = rnd(0.4, 0.93 - w); hi = lo + w; }; next();
  const up = () => {
    if (!held) return; held = false; wait = 0.65;
    if (p < lo || p > hi) { o.bad(1, any(p < lo ? c.under : c.over), 180, 110); return; }
    const mid = Math.abs(p - (lo + hi) / 2) < (hi - lo) * 0.22; o.good(mid ? 2 : 1, mid ? 'PERFECT' : line(c.good), 180, 110); o.sound('ding');
  };
  return {
    down() { if (wait <= 0) { held = true; o.sound(c.noise, 0.35); } }, up,
    step(dt) { if (wait > 0) { if ((wait -= dt) <= 0) next(); } else if (held) { p += rate * dt; rate += dt * 0.35; if (p > 1) up(); } },
    draw(g) { box(g, 0, 0, W, H, c.bg, 0); c.scene(g, Math.min(p, 1), lo, hi); text(g, held ? c.word : 'HOLD', 180, 46, 24, c.ink || '#23303b'); },
  };
}

/** A ring closes on each one: tap as it touches. c: hint, things, tool, good, early, late, bg, noise */
export function onTime(o, c) {
  let spots = [], next = 0.5, hand = null;
  return {
    down(x, y) {
      const s = spots.filter(s => near(x, y, s.x, s.y, 58)).sort((a, b) => b.t - a.t)[0]; if (!s) return; const f = s.t / s.len; s.done = true; hand = { x, y, t: 0.25 };
      if (f < 0.78) o.bad(1, any(c.early), s.x, s.y - 40); else { const mid = Math.abs(f - 1) < 0.09; o.good(mid ? 2 : 1, mid ? 'PERFECT' : any(c.good), s.x, s.y - 40); o.sound(c.noise); }
      spots = spots.filter(s => !s.done);
    },
    step(dt) {
      if (hand && (hand.t -= dt) < 0) hand = null;
      for (const s of spots) { s.t += dt; if (s.t > s.len * 1.22) { s.done = true; o.bad(0.5, any(c.late), s.x, s.y - 40, true); } }
      spots = spots.filter(s => !s.done);
      if ((next -= dt) < 0) { next = rnd(0.75, 1.15) - o.hard * 0.3; let x, y, k = 0; do { x = rnd(60, 300); y = rnd(110, 380); } while (k++ < 20 && spots.some(s => near(x, y, s.x, s.y, 115))); spots.push({ x, y, t: 0, len: 1.35 - o.hard * 0.35, e: any(c.things) }); }
    },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); text(g, c.hint, 180, 30, 17, '#fff');
      for (const s of spots) { const f = s.t / s.len; emoji(g, s.e, s.x, s.y, 62); g.lineWidth = 5; g.strokeStyle = f > 0.88 ? '#7dff9a' : '#fff'; g.beginPath(); g.arc(s.x, s.y, 40 + Math.max(-0.2, 1 - f) * 62, 0, 7); g.stroke(); }
      if (hand) emoji(g, c.tool, hand.x + 14, hand.y + 14, 50, hand.t * 3);
    },
  };
}

/** Find the one that's wanted: c.crowd [], says. Or the odd one out: c.odd [[everyone, the one, what they were up to]], hint. Also good, bad, bg */
export function find(o, c) {
  let who, all, ask, wait = 0, won = '', last = '';
  const next = () => {
    const n = Math.round(20 + o.hard * 12), odd = c.odd && any(c.odd.filter(a => a[1] !== last)); who = odd ? odd[1] : any(c.crowd.filter(e => e !== last)); last = who; won = odd ? odd[2] : any(c.good); ask = odd ? c.hint : line(c.says);
    const rest = odd ? [odd[0]] : c.crowd.filter(e => e !== who), at = Math.floor(Math.random() * n);
    all = Array.from({ length: n }, (_, i) => ({ e: i === at ? who : any(rest), x: 35 + (i % 6) * 58 + rnd(-9, 9), y: 138 + Math.floor(i / 6) * (n > 24 ? 53 : 68) + rnd(-7, 7), p: rnd(0, 6) }));
  }; next();
  const pos = (a) => [a.x + Math.sin(o.t * 1.3 + a.p) * (4 + o.hard * 10), a.y + Math.cos(o.t * 1.6 + a.p) * 6];
  return {
    down(x, y) {
      if (wait > 0) return; const far = (a) => { const [ax, ay] = pos(a); return Math.hypot(ax - x, ay - y); }, a = all.reduce((a, b) => (far(b) < far(a) ? b : a)); if (far(a) > 36) return;
      if (a.e === who) { o.good(1, won, x, y - 30); o.sound('ding'); next(); wait = 0.2; } else { wait = 0.8; o.bad(1, any(c.bad), x, y - 30); }
    },
    step(dt) { wait -= dt; },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); for (const a of all) emoji(g, a.e, ...pos(a), 42);
      if (wait > 0.2) { g.globalAlpha = 0.35; box(g, 0, 96, W, H, '#c0392b', 0); g.globalAlpha = 1; }
      box(g, 0, 0, W, 96, '#2e2d3b', 0); if (c.odd) text(g, ask, 180, 48, 19, '#ffe27a'); else { emoji(g, who, 52, 50, 62); text(g, ask, 220, 48, 17, '#fff', 'center', 240); }
    },
  };
}

/** How many went past? c: who, others [], ask, good, bad, bg, floor */
export function count(o, c) {
  let run, t, ask = false, n, opts, wait = 0, len;
  const next = () => {
    n = Math.round(rnd(3, 7 + o.hard * 4)); t = 0; ask = false; len = 1.7 + n * 0.1 - o.hard * 0.3;
    run = Array.from({ length: n + Math.round(o.hard * 3 + rnd(0, 2)) }, (_, i) => ({ e: i < n ? c.who : any(c.others), x: -40 - rnd(0, 300), y: rnd(90, 285), p: rnd(0, 6) })); for (const r of run) r.v = (430 - r.x) / len; // (they're all past by the time you're asked)
    const low = n - Math.floor(rnd(0, 3)); opts = [low, low + 1, low + 2];
  }; next();
  return {
    down(x, y) { if (!ask || wait > 0 || y < 320) return; const k = opts[clamp(Math.floor(x / 120), 0, 2)]; if (k === n) { o.good(3, any(c.good), x, 300); o.sound('ding'); wait = 0.35; } else { o.bad(2, `${any(c.bad)} It was ${n}.`, x, 300); wait = 1.1; } },
    step(dt) { if (wait > 0) { if ((wait -= dt) <= 0) next(); return; } t += dt; for (const r of run) r.x += r.v * dt; if (t > len) ask = true; },
    draw(g) {
      box(g, 0, 0, W, H, c.bg, 0); box(g, 0, 310, W, 130, c.floor, 0); text(g, ask ? c.ask : 'Count them...', 180, 40, 22);
      for (const r of run) emoji(g, r.e, r.x, r.y + Math.abs(Math.sin(o.t * 12 + r.p)) * -10, 50, Math.sin(o.t * 12 + r.p) * 0.2, true);
      if (ask) { emoji(g, c.who, 180, 180, 110); opts.forEach((k, i) => { box(g, 12 + i * 116, 332, 104, 88, wait > 0 && k === n ? '#bfe8c4' : '#fff', 18); text(g, String(k), 64 + i * 116, 378, 36); }); }
    },
  };
}

// ----- one-offs -----
export function figLeaf(o) {
  const cover = any(['🍁', '🎩', '🍕', '🐈', '🥬', '🪭', '🥧', '🦔']); let lx = 180, ly = 250, x = 180, y = 250, ok = true, ow = 0, held = false, jump = 0, jx = 0, jy = 0;
  return {
    down() { held = true; }, up() { held = false; },
    move(a, b, dx, dy) { if (held) { lx = clamp(lx + dx * 1.25, 10, 350); ly = clamp(ly + dy * 1.25, 60, 420); } },
    step(dt) {
      const s = 0.9 + o.hard * 0.5, t = o.t * s;
      if ((jump -= dt) < 0) { jump = rnd(1.8, 3.5) - o.hard; jx = rnd(-60, 60); jy = rnd(-45, 45); if (o.t > 1) o.pop(any(['SPLITS!', 'LUNGE!', 'THRUST!', 'JAZZ HANDS!', 'TWIRL!']), 180, 70, '#7b3fa0'); }
      x += (180 + Math.sin(t * 1.3) * 70 + jx - x) * Math.min(1, dt * 5); y += (255 + Math.sin(t * 1.9) * 35 + jy - y) * Math.min(1, dt * 5);
      ok = near(lx, ly, x, y + 6, 32);
      if (ok) o.add(dt); else if ((ow -= dt) < 0 && o.t > 1.2) { ow = 1.6; o.pop(line(['"MY EYES!"', '"Is that the discount one?"', '"I paid for LANDSCAPES!"', '"Grandma, look away!"', '"Ooh."', '"It\'s looking at me!"', '"Is it meant to bend?"']), rnd(100, 260), 396, '#c0392b'); o.sound('scream', 0.4); }
    },
    draw(g) {
      box(g, 0, 0, W, H, '#f3e9f7', 0); box(g, 40, 24, 280, 350, '#e4d3ec', 6); box(g, 0, 374, W, 66, '#8d6e9c', 0);
      nude(g, x, y, 1.5, o.t); emoji(g, cover, lx, ly, 62);
      for (let i = 0; i < 4; i++) emoji(g, ok ? ['🧐', '🤔', '🥸', '👵'][i] : ['😱', '🫣', '🤩', '👵'][i], 60 + i * 80, 420, 36);
    },
  };
}

export function run(o) {
  const step = () => { const last = feet[feet.length - 1]; return Math.random() < 0.2 + o.hard * 0.15 ? last : 1 - last; }; // (sometimes you have to hop)
  const feet = [0]; let trip = 0, n = 0, bob = 0; while (feet.length < 7) feet.push(step());
  const rival = any(['👵', '🦆', '🐌', '🤰', '🧟', '🐢', '🤴']);
  return {
    down(x) {
      if (trip > 0) return;
      if ((x > 180 ? 1 : 0) === feet[0]) { feet.shift(); feet.push(step()); n++; bob = 1; o.add(1); o.sound('step', 2); if (n % 15 === 0) o.pop(any(['My lungs!', 'Is that blood?', 'I can see Nan!', 'WHY', 'Sweaty bits!']), 180, 130, '#1d7a46'); }
      else { trip = 0.6; o.bad(1, any(['OOF', 'Wrong foot!', 'My ankle!', 'FACE FIRST']), 180, 300); }
    },
    step(dt) { trip -= dt; bob = Math.max(0, bob - dt * 7); },
    draw(g) {
      box(g, 0, 0, W, H, '#8fd3a0', 0); box(g, 60, 110, 240, 330, '#d9734e', 0); box(g, 179, 110, 2, 330, '#f3c4b0', 0);
      feet.forEach((f, i) => { g.globalAlpha = 1 - i * 0.12; emoji(g, '👣', f ? 240 : 120, 392 - (i - bob * 0.6) * 48, i ? 34 : 52); }); g.globalAlpha = 1;
      box(g, 20, 20, 320, 70, '#ffffff', 12); text(g, '🏁', 322, 55, 22);
      emoji(g, rival, 40 + Math.min(1, o.t / ROUND_SECS) * 255, 70, 28, 0, true); emoji(g, trip > 0 ? '🤕' : '🏃', 40 + Math.min(1, n / o.par) * 255, 40, 28, 0, trip <= 0);
      text(g, 'LEFT', 30, 420, 13, '#1d5a36'); text(g, 'RIGHT', 330, 420, 13, '#1d5a36');
    },
  };
}

const STUCK = [['🎺', 'A trumpet!'], ['🦆', 'A duck! Alive!'], ['👖', "Somebody's trousers!"], ['📱', "It's still ringing!"], ['🧸', 'Mr. Snuggles!'], ['🍗', 'Still warm!'], ['👑', 'Your Majesty?!'], ['🐟', 'He was happy there!'], ['🧦', 'The other sock!'], ['🎂', 'Happy birthday?'], ['🦷', 'Teeth!'], ['💍', 'She said no, then!'], ['🪀', 'Wheee!'], ['🥾', 'A boot! With a foot smell!'], ['🐙', 'It waved!']];
export function plunger(o) {
  let p = 0, held = false, up = 0, out = null, lo, hi, wet = 0;
  const zone = () => { const w = 0.26 - o.hard * 0.1; lo = rnd(0.45, 0.9 - w); hi = lo + w; }; zone();
  const burst = () => { p = 0; held = false; wet = 1; zone(); o.bad(2, any(['IT WENT IN MY MOUTH', 'BROWN ALERT', 'KABLOOEY']), 150, 180); o.sound('flush'); };
  return {
    down() { held = wet < 0.2; },
    move(x, y, dx, dy) { if (!held) return; up = clamp(up + dy, -45, 45); if (dy > 0) { p += Math.min(dy, 45) / 430; if (p >= 1) burst(); } },
    up() {
      if (!held) return; held = false;
      if (p > hi) { burst(); return; }
      if (p >= lo) { const [e, t] = fresh(STUCK, s => s[1]); out = { e, x: 150, y: 270, vx: rnd(-90, 90), vy: -560 }; o.good(1, t, 160, 150); o.sound('pop', 2); zone(); p = 0; }
      else { if (p > 0.12) o.pop('glug', 150, 230, '#4b6b8a'); p *= 0.3; } // (let go too soon and it all goes back down)
    },
    step(dt) { p = Math.max(0, p - dt * (held ? 0.06 : 0.25)); wet = Math.max(0, wet - dt); if (!held) up *= 1 - Math.min(1, dt * 8); if (out) { out.vy += 900 * dt; out.x += out.vx * dt; out.y += out.vy * dt; if (out.y > 500) out = null; } },
    draw(g) {
      box(g, 0, 0, W, H, '#cfeaf0', 0); for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) box(g, i * 41, j * 41, 39, 39, '#dff3f7', 3); box(g, 0, 340, W, 100, '#9fb7bd', 0);
      const oval = (y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(150, y, rx, ry, 0, 0, 7); g.fill(); };
      box(g, 112, 300, 76, 100, '#e3eaee', 14); box(g, 88, 130, 124, 110, '#f7fafb', 12); box(g, 88, 226, 124, 14, '#d5dfe4', 4); box(g, 104, 146, 22, 8, '#aebbc2', 4);
      oval(300, 84, 54, '#e3eaee'); oval(288, 84, 48, '#ffffff'); oval(288, 60, 31, '#8fb3c4'); oval(294, 52, 23, p > lo ? '#8a6a35' : '#a58a5a');
      limb(g, '#a9713c', 11, [150, 150 + up], [150, 270 + up]); g.fillStyle = '#c9412f'; g.beginPath(); g.ellipse(150, 292 + up, 34, 26, 0, Math.PI, 0); g.fill();
      if (out) emoji(g, out.e, out.x, out.y, 60, o.t * 6);
      box(g, 300, 40, 34, 360, '#fff', 12); box(g, 300, 400 - hi * 360, 34, (hi - lo) * 360, '#5cc46b', 4); box(g, 306, 400 - p * 360, 22, p * 360, p > hi ? '#d9332e' : p >= lo ? '#1e7c32' : '#8a6a45', 6);
      text(g, p >= lo && p <= hi ? 'LET GO!' : 'PUMP!', 150, 40, 24, p >= lo && p <= hi ? '#1e7c32' : '#4b6b8a');
      if (wet) { g.globalAlpha = wet * 0.8; box(g, 0, 0, W, H, '#7a5326', 0); g.globalAlpha = 1; }
    },
  };
}

const SWALLOWED = [['🔑', "So THAT's where I parked!"], ['🦆', 'Quack.'], ['📱', 'Nine missed calls!'], ['🧦', 'Not even his!'], ['🪀', 'It keeps going back in!'], ['🎷', 'That explains the burping!'], ['🍕', 'Finders keepers!'], ['⏰', 'It was set for six!'], ['🧲', 'And four forks!'], ['🎈', 'He was lighter before!'], ['🩴', 'Beach holiday!'], ['🐸', 'In his THROAT!'], ['🧊', 'Still cold!']];
export function surgery(o) {
  const organs = ['🫀', '🫁', '🧠'].map((e, i, a) => ({ e, y: 130 + i * (200 / (a.length - 1)), s: rnd(0.7, 1.1) * (0.9 + o.hard * 0.3), p: rnd(0, 6), x: 180 }));
  let it, held = false, ouch = 0; const next = () => { const [e, t] = fresh(SWALLOWED, s => s[1]); it = { e, t, x: rnd(90, 270), y: 398 }; held = false; }; next();
  return {
    down(x, y) { if (near(x, y, it.x, it.y, 60)) held = true; }, up() { held = false; },
    move(x, y, dx, dy) { if (held) { it.x = clamp(it.x + dx, 20, 340); it.y = clamp(it.y + dy, 20, 410); } },
    step(dt) {
      ouch = Math.max(0, ouch - dt);
      for (const r of organs) { r.x = 180 + Math.sin(o.t * r.s + r.p) * 125; if (it.y < 385 && near(r.x, r.y, it.x, it.y, 37)) { ouch = 0.5; o.bad(0.5, line(['"AAARGH!"', "\"I'm AWAKE, you know!\"", '"I was using that!"', '"Is he a real doctor?"', '"That tickles. No. It doesn\'t."', '"MUMMY!"']), 180, 220); o.sound('scream', 0.5); it.x = rnd(90, 270); it.y = 398; held = false; return; } }
      if (it.y < 70) { o.good(1, it.t, 180, 100); o.sound('pop', 2); next(); }
    },
    draw(g) {
      box(g, 0, 0, W, H, '#7fc4b8', 0); g.fillStyle = ouch ? '#f08a7a' : '#f0c3a2'; g.beginPath(); g.ellipse(180, 250, 172, 196, 0, 0, 7); g.fill(); g.fillStyle = '#a83c3c'; g.beginPath(); g.ellipse(180, 250, 156, 178, 0, 0, 7); g.fill();
      box(g, 40, 10, 280, 52, '#dfe6ea', 12); text(g, 'PUT IT HERE', 180, 36, 16, '#7c8c95');
      for (const r of organs) emoji(g, r.e, r.x, r.y, 56, Math.sin(o.t * 5 + r.p) * 0.15);
      emoji(g, it.e, it.x, it.y, held ? 54 : 46); if (!held && it.y > 380) text(g, 'drag', it.x, it.y - 36, 14, '#fff');
    },
  };
}

/** Play one round of a game (see jobtiers.js). opts: { hard 0-1, help (how much easier your skill makes it, 0-1), sound(name, vol), onTick(secsLeft, score), done(score 0-1) }. Returns stop(). */
export function playRound(canvas, game, { hard = 0, help = 0, sound = () => {}, onTick = () => {}, done, career }) {
  const g = canvas.getContext('2d'), pops = [];
  g.scene = career ? scene(career) : null; // (its painted backdrop: see box() in jobkit.js)
  let raf = 0, last = 0, shake = 0, over = false, pts = 0, at = null;
  const o = {
    t: 0, hard, par: game.par * (1 + (game.more || 0) * hard) * (1 - help * 0.25), held: false, sound,
    add(n) { pts = Math.max(0, pts + n); },
    pop(t, x, y, c = '#23303b') { if (t) { pops.push({ t, x, y, c, a: 0 }); if (pops.length > 5) pops.shift(); } },
    good(n, t, x, y) { o.add(n); o.pop(t, x, y, '#1d7a46'); sound('blip'); },
    bad(n, t, x, y, quiet) { o.add(-n); o.pop(t, x, y, '#c0392b'); if (!quiet) shake = 0.3; sound('grumble', 0.6); },
  };
  fetchIcons(game.make.toString() + JSON.stringify(game.about || {}) + Object.values(game.about || {}).filter(v => typeof v === 'function').join(''));
  const play = game.make(o, game.about), score = () => clamp(pts / o.par, 0, 1);
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const on = {
    pointerdown(e) { e.preventDefault(); if (at && !e.isPrimary && !game.multi) return; const [x, y] = pos(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ } at = { id: e.pointerId, x, y }; o.held = true; play.down?.(x, y); },
    pointermove(e) { const [x, y] = pos(e); if (at && at.id !== e.pointerId) return; const dx = at ? x - at.x : 0, dy = at ? y - at.y : 0; if (at) { at.x = x; at.y = y; } play.move?.(x, y, dx, dy); },
    pointerup(e) { if (at?.id !== e.pointerId) return; const [x, y] = pos(e); at = null; o.held = false; play.up?.(x, y); },
    contextmenu(e) { e.preventDefault(); },
    // iOS: a held finger would otherwise start a text selection or the magnifier (pointer events still fire)
    touchstart(e) { e.preventDefault(); },
    selectstart(e) { e.preventDefault(); },
  };
  on.pointercancel = on.pointerup;
  for (const k in on) canvas.addEventListener(k, on[k]);
  const stop = () => { over = true; cancelAnimationFrame(raf); for (const k in on) canvas.removeEventListener(k, on[k]); };
  const px = Math.min(3, (canvas.clientWidth || W) / W * (devicePixelRatio || 1)); setPx(px); canvas.width = W * px; canvas.height = H * px;
  // the first frame waits (up to a second) for the pictures, so nothing starts as an emoji and flips to its painting
  const warm = document.createElement('canvas').getContext('2d'); warm.scene = null;
  let waiting = performance.now();
  const frame = (now) => {
    if (over) return;
    raf = requestAnimationFrame(frame);
    if (waiting) {
      warm.scene = g.scene; play.draw(warm); // (an unseen draw, to ask for anything the first frame shows)
      if ((stillLoading() || (g.scene && !g.scene.complete)) && now - waiting < 1000) return;
      waiting = 0; last = now;
    }
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; o.t += dt; // (stops while you're in another app)
    play.step(dt); shake = Math.max(0, shake - dt);
    g.setTransform(px, 0, 0, px, 0, 0); if (shake) g.translate(Math.sin(now / 9) * shake * 22, 0);
    play.draw(g);
    for (const p of pops) { p.a += dt; g.globalAlpha = clamp(2.6 - p.a * 2, 0, 1); text(g, p.t, clamp(p.x, 115, 245), p.y - p.a * 34, 18, p.c, 'center', 215, 6); }
    g.globalAlpha = 1; while (pops[0]?.a > 1.3) pops.shift();
    onTick(Math.max(0, ROUND_SECS - o.t), score());
    if (o.t >= ROUND_SECS) { stop(); done(score()); }
  };
  raf = requestAnimationFrame(frame);
  return stop;
}
