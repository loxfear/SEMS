// Walls live on the grid lines between tiles (Sims-style), not on tiles.
//
//   h[line * w + x]       wall along the top edge of tile (x, line): between (x, line - 1) and (x, line).  line = 0..h
//   v[z * (w + 1) + line] wall along the left edge of tile (line, z): between (line - 1, z) and (line, z). line = 0..w
//
// Saved as strings of one character per edge: h has h+1 rows of w chars, v has h rows of w+1 chars. 0 = no wall,
// anything else is a wall in that finish: '1'-'9', then 'a' = 10, 'b' = 11... (1 = plain plaster; see WALL_FINISHES
// in world.js; the garden fence and low wall are 10 and 11).
export const wallChar = (v) => v < 10 ? String(v) : String.fromCharCode(87 + Math.min(v, 35));
export const wallValue = (c) => /[0-9]/.test(c) ? +c : /[a-z]/.test(c) ? c.charCodeAt(0) - 87 : 0;

export function emptyWalls(w, h) {
  return { h: new Uint8Array((h + 1) * w), v: new Uint8Array(h * (w + 1)) };
}

export function wallsToStrings(walls, w, h) {
  const hs = [], vs = [];
  for (let l = 0; l <= h; l++) { let r = ''; for (let x = 0; x < w; x++) r += wallChar(walls.h[l * w + x]); hs.push(r); }
  for (let z = 0; z < h; z++) { let r = ''; for (let l = 0; l <= w; l++) r += wallChar(walls.v[z * (w + 1) + l]); vs.push(r); }
  return { h: hs, v: vs };
}

/** Parse (and validate) saved wall strings. Returns null if they don't fit a w×h map. */
export function wallsFromStrings(s, w, h) {
  if (!s || !Array.isArray(s.h) || !Array.isArray(s.v) || s.h.length !== h + 1 || s.v.length !== h) return null;
  const out = emptyWalls(w, h);
  for (let l = 0; l <= h; l++) {
    const r = String(s.h[l]); if (r.length !== w || /[^0-9a-z]/.test(r)) return null;
    for (let x = 0; x < w; x++) out.h[l * w + x] = wallValue(r[x]);
  }
  for (let z = 0; z < h; z++) {
    const r = String(s.v[z]); if (r.length !== w + 1 || /[^0-9a-z]/.test(r)) return null;
    for (let l = 0; l <= w; l++) out.v[z * (w + 1) + l] = wallValue(r[l]);
  }
  return out;
}

/** Is there a wall between two orthogonally neighbouring tiles? */
export function wallBetween(walls, w, h, ax, az, bx, bz) {
  if (bx === ax + 1 && bz === az) return !!walls.v[az * (w + 1) + bx];
  if (bx === ax - 1 && bz === az) return !!walls.v[az * (w + 1) + ax];
  if (bz === az + 1 && bx === ax) return !!walls.h[bz * w + ax];
  if (bz === az - 1 && bx === ax) return !!walls.h[az * w + ax];
  return false;
}

const OUTDOOR = new Set(['g', 'p', 'o']);

/**
 * Houses from before: walls were whole tiles ('#') with the wall drawn through the middle.
 * Each wall moves onto the grid line next to it — towards the outside for outer walls (so the
 * rooms keep their size and furniture stays against the wall), towards +x/+z for inner walls —
 * and the tile it stood on becomes floor of whatever is on its side of the new wall.
 */
export function convertWallTiles(tileRows, w, h) {
  const t = tileRows.map(r => String(r).split(''));
  const isW = (x, z) => x >= 0 && z >= 0 && x < w && z < h && t[z][x] === '#';
  const out = (x, z) => x < 0 || z < 0 || x >= w || z >= h || OUTDOOR.has(t[z][x]);
  const walls = emptyWalls(w, h);
  const sx = new Int8Array(w * h), sz = new Int8Array(w * h);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (!isW(x, z)) continue;
    // which grid line this tile's wall moves to: its left/top edge (0) or right/bottom edge (1)
    sx[z * w + x] = out(x + 1, z) && !out(x - 1, z) ? 0 : 1;
    sz[z * w + x] = out(x, z + 1) && !out(x, z - 1) ? 0 : 1;
  }
  const X = (x, z) => x + sx[z * w + x], Z = (x, z) => z + sz[z * w + x];
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (!isW(x, z)) continue;
    if (isW(x + 1, z)) {
      const line = Z(x, z), a = X(x, z), b = X(x + 1, z);
      for (let c = Math.min(a, b); c < Math.max(a, b); c++) if (c >= 0 && c < w && line <= h) walls.h[line * w + c] = 1;
    }
    if (isW(x, z + 1)) {
      const line = X(x, z), a = Z(x, z), b = Z(x, z + 1);
      for (let c = Math.min(a, b); c < Math.max(a, b); c++) if (c >= 0 && c < h && line <= w) walls.v[c * (w + 1) + line] = 1;
    }
  }
  // The tiles the walls stood on become floor from their side of the new wall
  const floors = t.map(r => r.slice());
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (!isW(x, z)) continue;
    const horiz = isW(x - 1, z) || isW(x + 1, z), vert = isW(x, z - 1) || isW(x, z + 1);
    let fx = x + (vert ? (sx[z * w + x] ? -1 : 1) : 0), fz = z + (horiz ? (sz[z * w + x] ? -1 : 1) : 0);
    if (!horiz && !vert) { // a lone bit of wall: outside if it touches outside, else the room above
      const o = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(([dx, dz]) => out(x + dx, z + dz) && t[z + dz]?.[x + dx]);
      if (o) { fx = x + o[0]; fz = z + o[1]; } else fz = z - 1;
    }
    let c = t[fz]?.[fx];
    if (!c || c === '#') {
      const count = {};
      for (const [dx, dz] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const n = t[z + dz]?.[x + dx]; if (n && n !== '#') count[n] = (count[n] || 0) + 1; }
      c = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || 'g';
    }
    floors[z][x] = c;
  }
  // Doorways and holes (gaps in a wall run) that end up on the outside of the new wall become outside
  const GAP = 3;
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (isW(x, z) || OUTDOOR.has(t[z][x])) continue;
    const scan = (dx, dz) => { for (let i = 1; i <= GAP; i++) { const nx = x + dx * i, nz = z + dz * i; if (isW(nx, nz)) return [nx, nz]; if (out(nx, nz)) return null; } return null; };
    const l = scan(-1, 0), r = scan(1, 0), u = scan(0, -1), d = scan(0, 1);
    let side = null;
    if (l && r) side = [0, sz[l[1] * w + l[0]] ? -1 : 1];      // gap in a horizontal wall: which side of the line is it on?
    else if (u && d) side = [sx[u[1] * w + u[0]] ? -1 : 1, 0]; // gap in a vertical wall
    if (!side) continue;
    const n = t[z + side[1]]?.[x + side[0]];
    if (n && OUTDOOR.has(n)) floors[z][x] = n;
  }
  return { tiles: floors.map(r => r.join('')), walls };
}
