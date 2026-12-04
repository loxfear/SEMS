// The work itself: one daft little game per career, drawn on a 2D canvas. A shift is a few rounds of it (main.js, goToWork).
// Each game is (o) => { step(dt), draw(g), down(x, y), move(x, y, dx, dy), up(x, y) } and calls o.good() / o.bad();
// `par` points in a round is a perfect score (`more`: how much more there is to get when it's hard). `o.hard` goes from 0 to 1 (higher up the career, later rounds).
import { fresh, fill } from './lines.js';

const W = 360, H = 440;
export const ROUND_SECS = 20;
const rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), near = (ax, ay, bx, by, r) => Math.hypot(ax - bx, ay - by) < r;
const line = (list) => fill(fresh(list));

// ----- drawing -----
const sprites = new Map(); // emoji are slow to draw as text, so each is drawn once
let px = 2;
function emoji(g, e, x, y, size, rot = 0, flip = false) {
  const key = e + size + '@' + px; let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(size * 1.5 * px);
    const s = c.getContext('2d'); s.scale(px, px); s.textAlign = 'center'; s.textBaseline = 'middle';
    s.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; s.fillStyle = '#23303b';
    s.fillText(e, size * 0.75, size * 0.8); sprites.set(key, c);
  }
  g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1);
  g.drawImage(c, -size * 0.75, -size * 0.75, size * 1.5, size * 1.5); g.restore();
}
function text(g, s, x, y, size = 16, color = '#23303b', align = 'center', width = 330, outline = 0) {
  g.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  const rows = ['']; // (wrapped, and centred on y)
  for (const w of s.split(' ')) { const r = rows.length - 1, t = rows[r] ? rows[r] + ' ' + w : w; if (rows[r] && g.measureText(t).width > width) rows.push(w); else rows[r] = t; }
  const put = (f) => rows.forEach((r, i) => g[f](r, x, y + (i - (rows.length - 1) / 2) * size * 1.25));
  if (outline) { g.lineWidth = outline; g.lineJoin = 'round'; g.strokeStyle = '#fff'; put('strokeText'); }
  put('fillText');
}
function box(g, x, y, w, h, color, r = 10) { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function limb(g, color, width, ...pts) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
/** Somebody with nothing on (hips at x, y), tastefully pixelated. `t` makes them dance. */
function nude(g, x, y, s, t, skin = '#e9b48d', bits = true) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const a = Math.sin(t * 6), b = Math.cos(t * 5);
  limb(g, skin, 13, [-7, 0], [-14 - a * 5, 28], [-12 - a * 12, 54]); limb(g, skin, 13, [7, 0], [14 - a * 5, 28], [12 + a * 8, 54]);
  limb(g, skin, 11, [-13, -46], [-32, -36 - b * 16], [-38, -58 - a * 18]); limb(g, skin, 11, [13, -46], [32, -36 + b * 16], [38, -58 + a * 18]);
  limb(g, skin, 30, [0, -40], [0, -6]);
  g.fillStyle = skin; g.beginPath(); g.arc(0, -74, 15, 0, 7); g.fill();
  g.fillStyle = '#23303b'; g.fillRect(-7, -78, 3, 4); g.fillRect(4, -78, 3, 4); g.beginPath(); g.arc(0, -71, 5, 0, 3.2); g.fill();
  g.fillStyle = '#c58a66'; g.fillRect(-9, -42, 3, 3); g.fillRect(6, -42, 3, 3);
  if (bits) for (let i = 0; i < 12; i++) { g.fillStyle = ['#e0a27b', '#b97a58', '#f2c7a6', '#d18f6b'][(i * 7 + Math.floor(t * 5)) % 4]; g.fillRect(-14 + (i % 4) * 7, -6 + Math.floor(i / 4) * 7, 7.5, 7.5); }
  g.restore();
}

// ----- the games -----
const LAYERS = [['a burger', '#7a4a2b'], ['cheese', '#f7c331'], ['lettuce', '#6dbb4a'], ['tomato', '#e0533d'], ['bacon', '#b8473a'], ['an egg', '#fff3d6'], ['a flip-flop', '#3aa6c9'], ['a sponge', '#e8d24a'], ['a wallet', '#5b3b2a'], ['a cardigan', '#a07bc0'], ['the menu', '#f4f4f4'], ["somebody's plaster", '#e9b48d']];
function burger(o) {
  let stack = [], drop = null, next = any(LAYERS), served = null, n = 0;
  const top = () => 392 - stack.length * 17, hand = () => 180 + Math.sin(o.t * (2 + o.hard * 1.8)) * 125;
  const layer = (g, x, y, color) => box(g, x - 48, y - 15, 96, 15, color, 6);
  return {
    down() { if (!drop && !served) { drop = { x: hand(), y: 92, v: 0, what: next }; next = any(LAYERS); } },
    step(dt) {
      if (served && (served.x += dt * 620) > 480) served = null;
      if (!drop) return;
      drop.v += dt * 2200; drop.y += drop.v * dt;
      if (drop.y < top()) return;
      const on = stack.length ? stack[stack.length - 1].x : 180, off = Math.abs(drop.x - on);
      if (off < 48) {
        stack.push({ x: drop.x, color: drop.what[1] });
        if (off < 11) o.good(2, 'PERFECT', drop.x, top()); else o.good(1, drop.what[0], drop.x, top());
        if (stack.length >= 6) { served = { x: 0, stack }; stack = []; n++; o.good(2, line(['"My compliments!"', '"It moved."', '"Is this a vegetable?"', '"Just how Mum dropped it."', '"I asked for soup."', '"Worth the lawsuit."']), 180, 200); o.sound('cash'); }
      } else { o.bad(1, 'SPLAT', drop.x, 400); if (stack.length > 2 && off < 80) { stack.pop(); } }
      drop = null;
    },
    draw(g) {
      box(g, 0, 0, W, H, '#ffe9c9', 0); box(g, 0, 405, W, 35, '#b98a5e', 0);
      const burg = (s, dx) => { box(g, 120 + dx, 392, 120, 14, '#d99a4e', 7); s.forEach((l, i) => layer(g, l.x + dx, 392 - i * 17, l.color)); };
      if (served) { burg(served.stack, served.x); box(g, served.stack[5].x - 50 + served.x, 264, 100, 28, '#d99a4e', 14); } else burg(stack, 0);
      const x = hand(); if (!drop && !served) layer(g, x, 92, next[1]); emoji(g, '🫳', x, 58, 46);
      if (drop) layer(g, drop.x, drop.y, drop.what[1]);
      text(g, `Served: ${n}`, 350, 20, 14, '#8a6a45', 'right');
    },
  };
}

function lookBusy(o) {
  let state = 'away', left = 1.5, hold = false, told = 0, clip = '😹', tick = 0, fake = false;
  const warn = () => 0.75 - o.hard * 0.3;
  return {
    down() { if (told <= 0) { hold = true; clip = any(['😹', '🙀', '🦆', '🐹', '💃', '🍑', '🥒', '🐐']); } }, up() { hold = false; },
    step(dt) {
      told -= dt; left -= dt;
      if (left <= 0) {
        if (state === 'away') { state = 'warn'; left = warn(); fake = Math.random() < 0.25; o.sound('step'); }
        else if (state === 'warn') { state = fake ? 'cleaner' : 'look'; left = rnd(0.8, 1.5); }
        else { state = 'away'; left = rnd(1, 2.8 - o.hard); }
      }
      if (hold && state === 'look') { hold = false; told = 1.1; o.bad(2, line(['"Is that a CAT?"', '"MY OFFICE."', '"We can see your screen. It\'s on the projector."', '"Is that what we pay you for?"', '"...Send me the link."']), 180, 150); o.sound('grumble'); }
      if (hold) { o.add(dt); if ((tick += dt) > 0.9) { tick = 0; o.pop('heh', rnd(120, 240), 250); } }
    },
    draw(g) {
      box(g, 0, 0, W, H, '#cfd8e3', 0); box(g, 120, 20, 120, 150, '#8b6b4d', 6); box(g, 130, 30, 100, 140, state === 'away' ? '#a78360' : '#2b3340', 4);
      if (state === 'warn') { text(g, '👣', 180, 110, 30); text(g, 'step... step...', 180, 66, 13, '#fff'); }
      if (state === 'look') emoji(g, told > 0 ? '🤬' : '🤨', 180, 100, 84);
      if (state === 'cleaner') emoji(g, '🧹', 180, 100, 70, 0.3);
      box(g, 0, 350, W, 90, '#9a7a58', 0); box(g, 60, 190, 240, 160, '#23303b', 12); box(g, 70, 200, 220, 140, hold ? '#ff8fb5' : '#f7fbff', 6); box(g, 150, 350, 60, 16, '#23303b', 4);
      if (hold) emoji(g, clip, 180 + Math.sin(o.t * 9) * 16, 268 + Math.abs(Math.sin(o.t * 12)) * -14, 80, Math.sin(o.t * 8) * 0.3);
      else { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) box(g, 80 + j * 52, 212 + i * 24, 46, 17, (i + j) % 3 ? '#dfe7ef' : '#b6dcc0', 2); }
      text(g, hold ? 'WATCHING VIDEOS' : told > 0 ? 'IN TROUBLE' : 'looking busy', 180, 400, 18, '#fff');
    },
  };
}

function figLeaf(o) {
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

function run(o) {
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

const POSTS = [
  { rule: 'POST nonsense. BIN anything sensible.', yes: ['Water is just boneless ice.', 'Rate my elbow out of ten.', "I've married {thing}. Be kind.", 'Doctors hate my one weird leg.', 'Dogs are spies. Thread below.', 'I only eat food that starts with Q.', 'Day 40 of wearing {thing}.', 'The sun is a subscription service.', 'Licking {thing} for charity!', "Sleep is for people who can't afford me."],
    no: ['Remember to drink some water.', 'Read the instructions first.', 'Both sides have a point.', 'Save a little money each month.', 'Check your smoke alarm.', 'A light jacket might be wise.', 'I was wrong, and I apologise.', 'Library books are due on {day}.'] },
  { rule: 'Legal is watching. BIN any crimes.', yes: ['My {bit} looks nice today.', 'Soup for tea again!', 'Look at this pigeon.', 'New haircut. It was an accident.', 'I cried at an advert for gravel.', 'Who wants to see my bath?', 'I think my cat is disappointed.', 'I love {food}.'],
    no: ["Selling {person}'s car. {person} doesn't know.", 'Tax? Never met her.', 'How deep should a hole be? For a friend.', 'Free telly! Bring a brick.', "I've got {person} in {room}.", 'This passport is nearly dry.', 'Who needs a kidney? Mine or not.', "Nobody guards {place} on {day}s."] },
  { rule: "The boss reads these. BIN anything about the boss.", yes: ['My gran can burp the alphabet.', "I've got {thing} stuck on my {bit}.", "{person} smells of {smell}.", 'I hate this chair.', 'I peed in {place}.', 'Unboxing {food}!', 'Is it normal to have this many teeth?'],
    no: ["The boss's wig has fleas.", 'Guess who sleeps at their desk? Rhymes with sauce.', "I'd put my manager in {room}.", 'My boss kissed {animal}.', "The person who pays me can't spell 'invoice'.", 'The big office smells of {smell}.', 'Boss? More like LOSS.'] },
];
function postIt(o) {
  const set = fresh(POSTS, p => p.rule); let cur, gone = null, fans = Math.floor(rnd(3, 90)), lastText = '', wait = 0;
  const deal = () => { const yes = Math.random() < 0.5; let t; do t = line(yes ? set.yes : set.no); while (t === lastText); lastText = t; cur = { yes, t, c: any(['#ffe1ec', '#e1f0ff', '#e8ffe1', '#fff4d6']) }; }; deal();
  return {
    down(x, y) {
      if (wait > 0) return; // (no mashing: you do have to read them)
      const post = x > 180; wait = 0.35;
      if (post === cur.yes) { o.good(1, post ? any(['+9,000 fans', 'VIRAL!', 'So brave', '❤️❤️❤️']) : any(['Phew', 'Gone', 'Good shout']), x, 300); fans += post ? 9000 : 100; }
      else { wait = 1; o.bad(2, post ? any(['CANCELLED', 'Delete it!', 'HR is typing...']) : 'That was GOLD!', x, 300); fans = Math.floor(fans / 2); }
      gone = { ...cur, dir: post ? 1 : -1, age: 0 }; deal();
    },
    step(dt) { wait -= dt; if (gone && (gone.age += dt) > 0.3) gone = null; },
    draw(g) {
      box(g, 0, 0, W, H, '#33284d', 0); text(g, set.rule, 180, 42, 18, '#ffe27a'); text(g, `👥 ${fans.toLocaleString('en')} fans`, 180, 88, 14, '#cfc3ea');
      const card = (c, dx) => { box(g, 35 + dx, 115, 290, 190, c.c, 18); emoji(g, '🤳', 64 + dx, 146, 28); text(g, c.t, 180 + dx, 216, 21, '#23303b', 'center', 250); };
      card(cur, 0); if (gone) card(gone, gone.dir * gone.age * 1500);
      box(g, 20, 330, 152, 90, '#d9534f', 18); box(g, 188, 330, 152, 90, '#3aa76d', 18); text(g, '🗑️ BIN', 96, 375, 24, '#fff'); text(g, '📣 POST', 264, 375, 24, '#fff');
    },
  };
}

const STUCK = [['🎺', 'A trumpet!'], ['🦆', 'A duck! Alive!'], ['👖', "Somebody's trousers!"], ['📱', "It's still ringing!"], ['🧸', 'Mr. Snuggles!'], ['🍗', 'Still warm!'], ['👑', 'Your Majesty?!'], ['🐟', 'He was happy there!'], ['🧦', 'The other sock!'], ['🎂', 'Happy birthday?'], ['🦷', 'Teeth!'], ['💍', 'She said no, then!'], ['🪀', 'Wheee!'], ['🥾', 'A boot! With a foot smell!'], ['🐙', 'It waved!']];
function plunger(o) {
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
function surgery(o) {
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

const FUNERAL = ['The organist has farted. In key.', "The widow's wig has fallen in.", 'The coffin is playing a ringtone.', 'The vicar called him "Deborah".', 'A dog has joined the pallbearers.', 'His last words were "watch this".', "They've spelled it 'Beloved Husbant'.", "Somebody's stomach said 'hello'.", 'The flowers say HAPPY RETIREMENT.', 'The vicar has sat on a hymn book. It squeaked.', "Uncle {person} is waving at the coffin.", "He's being buried with {thing}.", 'The coffin will not fit. They are pushing.', 'A child asked if he is "done yet".', '{animal} has walked in and sat at the front.'];
function straightFace(o) {
  let v = 0.5, s = 0, hold = false, next = 1.6, msg = 'Dearly beloved...', lo = 0.3 + o.hard * 0.05, hi = 0.7 - o.hard * 0.05;
  return {
    down() { hold = true; }, up() { hold = false; },
    step(dt) {
      if ((next -= dt) < 0) { next = rnd(2.2, 3.6) - o.hard; msg = line(FUNERAL); s += 0.3 + o.hard * 0.2; o.sound(any(['fart', 'tick', 'burp']), 0.6); }
      s += (hold ? -1.5 : 1.05 + o.hard * 0.3) * dt; s *= 1 - dt * 0.9; v += s * dt;
      if (v >= 1) { v = 0.5; s = 0; o.bad(2, 'BWAHAHAHA', 180, 170); o.sound('laugh'); } else if (v <= 0) { v = 0.5; s = 0; o.bad(1, 'You howled. The WIDOW told you to calm down.', 180, 170); o.sound('cry'); }
      if (v > lo && v < hi) o.add(dt);
    },
    draw(g) {
      box(g, 0, 0, W, H, '#4b4a5e', 0); text(g, '⚰️', 180, 60, 60); emoji(g, '💐', 100, 80, 36); emoji(g, '💐', 260, 80, 36); text(g, msg, 180, 128, 17, '#fff', 'center', 310);
      emoji(g, v > 0.85 ? '🤣' : v > hi ? '🤭' : v > lo ? '😐' : v > 0.15 ? '😢' : '😭', 180 + (v > hi ? Math.sin(o.t * 50) * 4 : 0), 250, 130);
      box(g, 30, 350, 300, 30, '#2e2d3b', 15); box(g, 30 + lo * 300, 350, (hi - lo) * 300, 30, '#5cc46b', 4); box(g, 24 + v * 300, 342, 12, 46, '#fff', 6);
      text(g, 'sobbing', 34, 404, 13, '#cfcfe0', 'left'); text(g, 'giggling', 326, 404, 13, '#cfcfe0', 'right'); text(g, hold ? 'biting your lip' : 'HOLD to bite your lip', 180, 424, 14, '#ffe27a');
    },
  };
}

const SAFE = [['🛁', 'Left in the bath.'], ['🪟', 'Left in the window. All of it.'], ['🐕', 'Signed for by the dog.'], ['👵', 'Signed for by her face.'], ['🗑️', 'Left in a safe place.'], ['🚽', 'Left with a neighbour. Sitting.'], ['🏊', 'Left in the pool.'], ['🌵', 'Left with Spike.'], ['👶', 'Signed for: "goo".'], ['🍲', 'Left in the soup.']];
function parcels(o) {
  let aim = null, flying = [], dest; const X = 70, Y = 350;
  const next = () => { const [e, t] = fresh(SAFE, s => s[1]); dest = { e, t, x: rnd(190, 320), y: rnd(110, 350), p: rnd(0, 6) }; }; next();
  const v = () => { const l = Math.hypot(aim.dx, aim.dy), k = Math.min(1, 150 / (l || 1)) * 5.6; return [-aim.dx * k, -aim.dy * k]; };
  return {
    down() { aim = { dx: 0, dy: 0 }; }, move(x, y, dx, dy) { if (aim) { aim.dx += dx; aim.dy += dy; } },
    up() { if (aim && Math.hypot(aim.dx, aim.dy) > 15) { const [vx, vy] = v(); flying.push({ x: X, y: Y, vx, vy }); o.sound('slap', 0.5); } aim = null; },
    step(dt) {
      const wob = 12 + o.hard * 38; dest.sx = dest.x + Math.sin(o.t * 1.6 + dest.p) * wob * 0.5; dest.sy = dest.y + Math.cos(o.t * 1.9 + dest.p) * wob;
      for (const f of flying) {
        f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (near(f.x, f.y, dest.sx, dest.sy, 38)) { f.y = 999; o.good(1, dest.t, 190, 60); o.sound('crack'); next(); dest.sx = dest.x; dest.sy = dest.y; } else if (f.y > 410 && f.y < 900) { f.y = 999; o.pop(any(['FRAGILE', '*tinkle*', 'It was a vase', 'Sorry!', 'Was that an urn?']), clamp(f.x, 60, 300), 390, '#8a4b2f'); }
      }
      flying = flying.filter(f => f.y < 900 && f.x < 420 && f.x > -60);
    },
    draw(g) {
      box(g, 0, 0, W, H, '#a9dcf5', 0); box(g, 165, 80, 195, 330, '#e9cfa4', 4); g.fillStyle = '#b5553c'; g.beginPath(); g.moveTo(150, 84); g.lineTo(262, 14); g.lineTo(375, 84); g.fill(); box(g, 0, 405, W, 35, '#7dbb62', 0);
      emoji(g, dest.e, dest.sx ?? dest.x, dest.sy ?? dest.y, 60); emoji(g, '🚚', 52, 384, 66, 0, true);
      if (aim) { const [vx, vy] = v(); for (let i = 1; i < 9; i++) { const t = i * 0.055; g.fillStyle = 'rgba(35,48,59,.5)'; g.beginPath(); g.arc(X + vx * t, Y + vy * t + 450 * t * t, 5 - i * 0.35, 0, 7); g.fill(); } emoji(g, '📦', X + clamp(aim.dx * 0.25, -40, 40), Y + clamp(aim.dy * 0.25, -40, 40), 40); } else emoji(g, '📦', X, Y, 40);
      for (const f of flying) emoji(g, '📦', f.x, f.y, 36, f.x / 30);
      if (o.t < 4 && !aim) text(g, 'Pull back, let go', 84, 300, 15, '#23303b', 'center', 120);
    },
  };
}

function streakers(o) {
  const spots = Array.from({ length: 9 }, (_, i) => ({ x: 65 + (i % 3) * 115, y: 150 + Math.floor(i / 3) * 122, up: 0 })); let next = 0.4;
  return {
    down(x, y) {
      const s = spots.filter(s => s.up > 0 && !s.hit).find(s => Math.abs(x - s.x) < 52 && y > s.y - 92 && y < s.y + 34); if (!s) return;
      s.hit = true; s.up = Math.min(s.up, 0.25);
      if (s.who) { o.bad(1, { '👵': '"I have a KNIFE, officer!"', '🤵': '"It\'s my WEDDING!"', '👮': "That's your boss", '🤡': 'He liked it', '⛄': "That's a snowman" }[s.who], s.x, s.y - 60); o.sound('slap'); }
      else { o.good(1, any(['NICKED!', 'Cold hands!', 'Got a cheek!', '"It\'s medicinal!"', 'Slippery!', "\"I'm a vicar!\"", 'Cuffed!']), s.x, s.y - 60); o.sound('slap'); }
    },
    step(dt) {
      for (const s of spots) s.up = Math.max(0, s.up - dt);
      if ((next -= dt) < 0) { next = rnd(0.42, 0.75) - o.hard * 0.15; const f = spots.filter(s => !s.up); if (f.length) { const s = any(f); s.len = s.up = 1.35 - o.hard * 0.45; s.hit = false; s.who = Math.random() < 0.3 ? any(['👵', '🤵', '👮', '🤡', '⛄']) : null; s.skin = any(['#e9b48d', '#8d5a3b', '#f4cdb0', '#c4875d']); } }
    },
    draw(g) {
      box(g, 0, 0, W, H, '#8ccf7e', 0); box(g, 0, 0, W, 46, '#a9dcf5', 0); text(g, 'Arrest the naked ones!', 180, 24, 17);
      for (const s of spots) {
        if (s.up > 0) { const h = Math.min(1, s.up * 7, (s.len - s.up) * 7) * 66; g.save(); g.beginPath(); g.rect(s.x - 56, s.y - 112, 112, 118); g.clip(); if (s.who) emoji(g, s.who, s.x, s.y + 36 - h, 62); else nude(g, s.x, s.y + 60 - h, 0.85, o.t + s.x, s.skin); g.restore(); }
        emoji(g, '🌿', s.x - 24, s.y + 12, 44); emoji(g, '🌿', s.x + 24, s.y + 12, 44, 0, true); emoji(g, '🌳', s.x, s.y + 24, 40);
      }
    },
  };
}

function elephant(o) {
  let ex = 180, to = 90, bx = 180, next = 0.8, drops = [], caught = 0;
  return {
    down(x) { bx = clamp(x, 34, 326); }, move(x) { bx = clamp(x, 34, 326); },
    step(dt) {
      if (Math.abs(to - ex) < 6) to = rnd(50, 310); ex += Math.sign(to - ex) * dt * (110 + o.hard * 110);
      if ((next -= dt) < 0) { next = rnd(0.42, 0.7) - o.hard * 0.14; const r = Math.random(); drops.push({ x: ex, y: 138, v: 90, e: r < 0.14 ? '🔥' : r < 0.2 ? '💎' : '💩' }); o.sound('fart', 0.5); }
      for (const d of drops) {
        d.v += dt * 260; d.y += d.v * dt;
        if (!d.done && d.y > 352 && d.y < 392 && Math.abs(d.x - bx) < 40) { d.done = true; if (d.e === '🔥') { o.bad(2, 'CURRY NIGHT!', bx, 320); o.sound('scream', 0.4); } else { caught++; o.good(d.e === '💎' ? 3 : 1, d.e === '💎' ? "So that's where the necklace went!" : caught % 4 ? '' : any(['Plop', 'Still warm', 'Corn!', 'Lovely', 'Good girl, Susan']), bx, 320); } }
        else if (!d.done && d.y > 420) { d.done = true; if (d.e !== '🔥') o.bad(0.5, any(['My shoe!', 'Squelch', 'Not the sandals!']), clamp(d.x, 50, 310), 400, true); }
      }
      drops = drops.filter(d => !d.done);
    },
    draw(g) {
      box(g, 0, 0, W, H, '#f6dfae', 0); box(g, 0, 405, W, 35, '#c9a35f', 0); emoji(g, '🌴', 30, 90, 70); emoji(g, '🌴', 335, 100, 60);
      emoji(g, '🐘', ex, 90 + Math.abs(Math.sin(o.t * 8)) * -5, 110, 0, to > ex); for (const d of drops) emoji(g, d.e, d.x, d.y, 38); emoji(g, '🪣', bx, 378, 72);
      text(g, "Don't catch the hot ones 🔥", 180, 426, 13, '#6d5220');
    },
  };
}

function bus(o) {
  let lane = 1, x = 135, next = 0.3, things = [], road = 0, full = 0, hurt = 0; const at = (l) => 45 + l * 90;
  const speed = () => 250 + o.hard * 170, go = (px) => { lane = clamp(Math.floor(px / 90), 0, 3); };
  return {
    down: go, move(px) { if (o.held) go(px); },
    step(dt) {
      road += dt * speed(); hurt = Math.max(0, hurt - dt); x += (at(lane) - x) * Math.min(1, dt * 16);
      if ((next -= dt) < 0) { next = 130 / speed(); const ls = [0, 1, 2, 3].sort(() => Math.random() - 0.5); things.push({ l: ls[0], y: -40, e: any(['🧍', '🧍‍♀️', '👵', '🧑‍🦯', '🤵', '🧟']), in: true }); const n = Math.random() < 0.35 + o.hard * 0.4 ? 2 : 1; for (let i = 1; i <= n; i++) things.push({ l: ls[i], y: -40 - rnd(0, 30), e: any(['🐄', '🚧', '🚴', '🛋️', '🦆', '👮', '🧱']) }); }
      for (const t of things) {
        t.y += dt * speed();
        if (!t.done && t.y > 330 && t.y < 410 && Math.abs(at(t.l) - x) < 44) { t.done = true; if (t.in) { full++; o.good(1, full % 3 ? '' : line(['"Single to {place}!"', '"You hit my hat!"', '"Does this stop?"', '"I was just standing there!"', '"Where are the seats?"', '"My bag\'s still out there!"']), clamp(x, 90, 270), 300); } else { hurt = 0.3; o.bad(1, { '🐄': 'MOO!', '🚴': 'DING DING', '🛋️': 'Free sofa!', '🦆': 'QUACK', '👮': '"Licence, please."' }[t.e] || 'CRUNCH', clamp(x, 60, 300), 300); } }
      }
      things = things.filter(t => !t.done && t.y < 480);
    },
    draw(g) {
      box(g, 0, 0, W, H, '#5d6570', 0); for (let l = 1; l < 4; l++) for (let i = -1; i < 7; i++) box(g, l * 90 - 3, i * 80 + (road % 80), 6, 42, '#e8e8e8', 2);
      for (const t of things) { if (t.in) { g.fillStyle = 'rgba(110,220,130,.45)'; g.beginPath(); g.arc(at(t.l), t.y, 34, 0, 7); g.fill(); } emoji(g, t.e, at(t.l), t.y, 48); }
      emoji(g, '🚌', x + (hurt ? Math.sin(o.t * 70) * 5 : 0), 370, 80); text(g, `On board: ${full}`, 350, 18, 14, '#fff', 'right');
    },
  };
}

export const GAMES = {
  chef: { name: 'Burger, more or less', how: 'Tap to drop the next layer on the burger. Whatever it is.', par: 23, more: 0.5, make: burger, end: ['The health inspector is crying in the freezer.', 'Edible, legally.', 'They licked the plate. And the table.'] },
  tech: { name: 'Look busy', how: 'Hold to watch videos. Let go before the boss looks in.', par: 13, make: lookBusy, end: ['Your search history was read out in a meeting.', 'A solid day of nothing.', "Nine hours of cats. You've been nominated for an award."] },
  art: { name: 'Hide the bits', how: 'The life model will not keep still. Drag to keep them covered.', par: 16, make: figLeaf, end: ['Everybody saw everything. Twice.', 'Mostly art.', 'So tasteful that nobody knows what it was.'] },
  sport: { name: 'Left, right, left', how: 'Tap left or right to match the next footprint. Sometimes you hop.', par: 62, make: run, end: ['You were overtaken by the grass.', 'You finished. So did your knees.', 'Gold! Your legs have filed a complaint.'] },
  media: { name: 'Post or bin', how: 'Read the rule at the top. Tap POST or BIN, quickly.', par: 12, make: postIt, end: ['You have apologised in a grey hoodie.', 'Your mum liked all of them.', "You're trending in a country that doesn't exist."] },
  plumber: { name: "What's down there?", how: 'Rub up and down to pump. Let go when it reaches the green.', par: 10, make: plunger, end: ['You need a tetanus jab and a hug.', 'It flushes. It also whistles.', 'You could drink out of it. You did.'] },
  doctor: { name: 'Better out than in', how: "Drag what they've swallowed up to the tray. Don't touch the organs.", par: 6, make: surgery, end: ['He left with more in him than he came in with.', 'Alive! Ish!', 'He weighs half as much and you own a saxophone.'] },
  funeral: { name: 'Keep a straight face', how: 'Hold to bite your lip, let go to breathe. Stay in the green.', par: 17, make: straightFace, end: ['You have been asked not to come to your own.', 'Only one snort. People thought it was grief.', 'So solemn that they nearly buried you.'] },
  post: { name: 'Safe place', how: 'Pull back, aim and let go. Anywhere it lands is delivered.', par: 9, make: parcels, end: ['"Sorry we missed you." You missed everybody.', 'Delivered, in several pieces.', 'Every parcel arrived. At speed.'] },
  police: { name: 'Streakers!', how: 'Tap the naked ones. Leave everybody else alone.', par: 22, more: 0.5, make: streakers, end: ['You arrested a wedding.', 'The cells are full. And chilly.', 'Not a bum left on the streets.'] },
  zoo: { name: "Susan's had a curry", how: 'Drag the bucket under the elephant. Dodge the hot ones.', par: 31, more: 0.4, make: elephant, end: ['You are mostly poo now.', 'One clean sock. A triumph.', 'Susan has never felt so understood.'] },
  bus: { name: 'This bus does not stop', how: 'Tap a lane to steer. Hit passengers to pick them up. Dodge the rest.', par: 23, more: 0.4, make: bus, end: ['There is a cow in the luggage rack.', 'Most of them got off alive.', 'On time! Nobody knows how. Nobody asks.'] },
};

/** Play one round. opts: { hard 0-1, help (how much easier your skill makes it, 0-1), sound(name, vol), onTick(secsLeft, score), done(score 0-1) }. Returns stop(). */
export function playRound(canvas, id, { hard = 0, help = 0, sound = () => {}, onTick = () => {}, done }) {
  const game = GAMES[id], g = canvas.getContext('2d'), pops = []; let raf = 0, last = 0, shake = 0, over = false, pts = 0, at = null;
  const o = {
    t: 0, hard, par: game.par * (1 + (game.more || 0) * hard) * (1 - help * 0.25), held: false, sound,
    add(n) { pts = Math.max(0, pts + n); },
    pop(t, x, y, c = '#23303b') { if (t) { pops.push({ t, x, y, c, a: 0 }); if (pops.length > 5) pops.shift(); } },
    good(n, t, x, y) { o.add(n); o.pop(t, x, y, '#1d7a46'); sound('blip'); },
    bad(n, t, x, y, quiet) { o.add(-n); o.pop(t, x, y, '#c0392b'); if (!quiet) shake = 0.3; sound('grumble', 0.6); },
  };
  const play = game.make(o), score = () => clamp(pts / o.par, 0, 1);
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const on = {
    pointerdown(e) { e.preventDefault(); if (at && !e.isPrimary && id !== 'sport' && id !== 'police') return; const [x, y] = pos(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ } at = { id: e.pointerId, x, y }; o.held = true; play.down?.(x, y); },
    pointermove(e) { const [x, y] = pos(e); if (at && at.id !== e.pointerId) return; const dx = at ? x - at.x : 0, dy = at ? y - at.y : 0; if (at) { at.x = x; at.y = y; } play.move?.(x, y, dx, dy); },
    pointerup(e) { if (at?.id !== e.pointerId) return; const [x, y] = pos(e); at = null; o.held = false; play.up?.(x, y); },
    contextmenu(e) { e.preventDefault(); },
  };
  on.pointercancel = on.pointerup;
  for (const k in on) canvas.addEventListener(k, on[k]);
  const stop = () => { over = true; cancelAnimationFrame(raf); for (const k in on) canvas.removeEventListener(k, on[k]); };
  px = Math.min(3, (canvas.clientWidth || W) / W * (devicePixelRatio || 1)); canvas.width = W * px; canvas.height = H * px;
  const frame = (now) => {
    if (over) return;
    raf = requestAnimationFrame(frame);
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
