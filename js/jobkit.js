// Drawing and odds and ends shared by the work minigames (jobgames.js, jobtiers.js). Everything's drawn on a 360 x 440 canvas.
import { fresh, fill } from './lines.js';
import { ICON_OF, PNG, FEM } from './iconmap.js';

export const W = 360, H = 440;
export const rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), near = (ax, ay, bx, by, r) => Math.hypot(ax - bx, ay - by) < r;
export const line = (list) => fill(fresh(list));

// ----- drawing -----
const sprites = new Map(); // emoji are slow to draw as text, so each is drawn once
let px = 2;
export const setPx = (n) => { px = n; };
// The painted icons (assets/icons/png, the same ones the page shows) in place of emojis, once they've loaded.
const OF = Object.fromEntries(Object.entries(ICON_OF).map(([k, v]) => [k.replace(/️/g, ''), v]));
const DIR = new URL('../assets/icons/png/', import.meta.url).href, pics = new Map();
function painted(e) {
  const id = OF[e.replace(/️/g, '')]; if (!id || !PNG.has(id)) return null;
  const f = document.documentElement.dataset.form === 'f' && FEM.has(id) ? '_f' : '', key = id + f; // (faces: your character's)
  let im = pics.get(key);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = DIR + key + '.webp'; pics.set(key, im); }
  return im.complete && im.naturalWidth ? im : null;
}
/** Start loading the painted icon of every emoji that turns up in src (a game's settings and code), so none of them
 *  shows as a plain emoji first and then flips to its picture mid-game. */
export function fetchIcons(src) { for (const e in OF) if (src.includes(e)) painted(e); }
export function emoji(g, e, x, y, size, rot = 0, flip = false) {
  const im = painted(e);
  if (im) {
    const s = size * 1.18;
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (flip) g.scale(-1, 1);
    g.drawImage(im, -s / 2, -s / 2, s, s); g.restore(); return;
  }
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
export function text(g, s, x, y, size = 16, color = '#23303b', align = 'center', width = 330, outline = 0) {
  g.font = `800 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  const rows = ['']; // (wrapped, and centred on y)
  for (const w of s.split(' ')) { const r = rows.length - 1, t = rows[r] ? rows[r] + ' ' + w : w; if (rows[r] && g.measureText(t).width > width) rows.push(w); else rows[r] = t; }
  const put = (f) => rows.forEach((r, i) => g[f](r, x, y + (i - (rows.length - 1) / 2) * size * 1.25));
  if (outline) { g.lineWidth = outline; g.lineJoin = 'round'; g.strokeStyle = '#fff'; put('strokeText'); }
  put('fillText');
}
// Each career has a painted backdrop (assets/games/<career>.webp, set by playRound as g.scene). A game's full-canvas
// background shows it through a wash of the game's own colour, and its full-width floor strips go see-through too,
// so the games keep their colours (and their text stays readable) with a real place behind them.
const scenes = new Map();
/** Is any picture (an icon or a backdrop) still on its way? */
export const stillLoading = () => [...pics.values(), ...scenes.values()].some(im => !im.complete);
export function scene(career) {
  let im = scenes.get(career);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = new URL(`../assets/games/${career}.webp`, import.meta.url).href; scenes.set(career, im); }
  return im;
}
export function box(g, x, y, w, h, color, r = 10) {
  const sc = g.scene, ready = sc?.complete && sc.naturalWidth;
  if (ready && x === 0 && w === W && y === 0 && h === H) { g.drawImage(sc, 0, 0, W, H); g.globalAlpha = 0.5; g.fillStyle = color; g.fillRect(0, 0, W, H); g.globalAlpha = 1; return; }
  const floor = ready && x === 0 && w === W && y + h >= H && y > H / 2;
  if (floor) g.globalAlpha = 0.6;
  g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  if (floor) g.globalAlpha = 1;
}
export function limb(g, color, width, ...pts) { g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
/** Somebody with nothing on (hips at x, y), tastefully pixelated. `t` makes them dance. */
export function nude(g, x, y, s, t, skin = '#e9b48d', bits = true) {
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
