// Hand-painted-ish surface textures, drawn once on canvases at startup (no image files).
// They're mostly light greys so the per-tile colour still tints them.
import * as THREE from 'three';

const S = 256;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvas(base) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  return [c, g];
}
function finish(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

/** Wooden floorboards: 4 boards per tile, staggered joints, grain streaks. */
function wood() {
  const [c, g] = canvas('#f2f2f2');
  const B = S / 4;
  for (let b = 0; b < 4; b++) {
    const y = b * B;
    g.fillStyle = grey(225 + Math.floor(rnd() * 30)); g.fillRect(0, y, S, B);
    for (let i = 0; i < 14; i++) { // grain
      g.strokeStyle = grey(150 + rnd() * 60, 0.18 + rnd() * 0.2); g.lineWidth = 1 + rnd() * 1.5;
      const gy = y + 4 + rnd() * (B - 8);
      g.beginPath(); g.moveTo(0, gy);
      for (let x = 0; x <= S; x += 32) g.lineTo(x, gy + Math.sin(x * 0.03 + b + i) * 1.5);
      g.stroke();
    }
    g.fillStyle = grey(95, 0.75); g.fillRect(0, y, S, 2); // gap between boards
    const j = ((b * 97) % 4 + 0.5) * (S / 4) + rnd() * 20; // board end
    g.fillRect(j % S, y, 2, B);
  }
  return finish(c);
}

/** Ceramic tile: soft bevel and grout at the edges. */
function tile() {
  const [c, g] = canvas('#fafafa');
  for (let i = 0; i < 60; i++) { g.fillStyle = grey(225 + rnd() * 30, 0.25); g.fillRect(rnd() * S, rnd() * S, 6 + rnd() * 30, 4 + rnd() * 20); }
  g.strokeStyle = grey(255, 0.7); g.lineWidth = 4; g.strokeRect(8, 8, S - 16, S - 16);
  g.strokeStyle = grey(120, 0.9); g.lineWidth = 6; g.strokeRect(0, 0, S, S);
  return finish(c);
}

/** Grass: mottled base with little blade strokes (tileable). */
function grass() {
  const [c, g] = canvas('#e6e6e6');
  for (let i = 0; i < 90; i++) {
    const v = 200 + rnd() * 55, x = rnd() * S, y = rnd() * S, r = 12 + rnd() * 30;
    g.fillStyle = grey(v, 0.25);
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); }
  }
  for (let i = 0; i < 70; i++) { // tufts: small "v" strokes
    const x = rnd() * (S - 12) + 6, y = rnd() * (S - 12) + 6, h = 5 + rnd() * 5;
    g.strokeStyle = grey(110 + rnd() * 50, 0.55); g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x - 3, y - h); g.lineTo(x, y); g.lineTo(x + 3, y - h * 0.9); g.moveTo(x, y); g.lineTo(x + 0.5, y - h * 1.1); g.stroke();
  }
  return finish(c);
}

/** Paving slabs: 2×2 per tile. */
function path() {
  const [c, g] = canvas('#f0f0f0');
  for (let i = 0; i < 80; i++) { g.fillStyle = grey(200 + rnd() * 55, 0.3); g.fillRect(rnd() * S, rnd() * S, 3 + rnd() * 8, 3 + rnd() * 8); }
  g.strokeStyle = grey(140, 0.8); g.lineWidth = 4;
  g.strokeRect(0, 0, S, S); g.beginPath(); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke();
  return finish(c);
}

/** Carpet: fine fuzz. */
function carpet() {
  const [c, g] = canvas('#eeeeee');
  for (let i = 0; i < 3000; i++) { g.fillStyle = grey(200 + rnd() * 55, 0.5); g.fillRect(rnd() * S, rnd() * S, 2, 2); }
  return finish(c);
}

export const TEX = { wood: wood(), tile: tile(), grass: grass(), path: path(), carpet: carpet(), wall: finish(canvas('#ffffff')[0]) };
/** Which texture each floor character uses. */
export const FLOOR_TEX = { g: TEX.grass, o: TEX.grass, f: TEX.wood, x: TEX.wood, '#': TEX.wood, t: TEX.tile, p: TEX.path, w: TEX.carpet };
for (const [name, t] of Object.entries(TEX)) t.userData.name = name;

/** Painted textures (made by Codex, in assets/textures/) replace the canvas ones when present. They already carry
 *  their own colour, so `painted` tells the world to tint them (almost) white instead. */
export const painted = {};
export function loadPainted(onChange) {
  for (const name of Object.keys(TEX)) {
    const img = new Image();
    img.onload = () => {
      // A new texture rather than swapping the image: the GPU copy can't change size in place
      const t = finish(img);
      t.anisotropy = TEX[name].anisotropy;
      TEX[name] = t;
      for (const [c, tex] of Object.entries(FLOOR_TEX)) if (tex.userData.name === name) FLOOR_TEX[c] = t;
      t.userData.name = name;
      painted[name] = true; onChange?.(name);
    };
    img.src = `assets/textures/${name}.jpg`;
  }
}
