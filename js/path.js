// A* pathfinding on the tile grid (8 directions, no corner cutting, no walking through walls).
const DIRS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

export function findPath(isFree, w, h, sx, sz, gx, gz, canStep = () => true) {
  if (!isFree(gx, gz)) return null;
  if (sx === gx && sz === gz) return [];
  const n = w * h;
  const idx = (x, z) => z * w + x;
  const g = new Float32Array(n).fill(Infinity);
  const f = new Float32Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heur = (x, z) => {
    const dx = Math.abs(x - gx), dz = Math.abs(z - gz);
    return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
  };
  const s = idx(sx, sz);
  g[s] = 0; f[s] = heur(sx, sz);
  const open = [s];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
    const cur = open[bi];
    open[bi] = open[open.length - 1]; open.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % w, cz = (cur / w) | 0;
    if (cx === gx && cz === gz) {
      const out = [];
      let c = cur;
      while (c !== s) { out.push([c % w, (c / w) | 0]); c = came[c]; }
      return out.reverse();
    }
    for (const [dx, dz] of DIRS) {
      const nx = cx + dx, nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h || !isFree(nx, nz)) continue;
      if (dx && dz && (!isFree(cx + dx, cz) || !isFree(cx, cz + dz))) continue;
      if (!canStep(cx, cz, nx, nz)) continue;
      const ni = idx(nx, nz);
      if (closed[ni]) continue;
      const ng = g[cur] + (dx && dz ? 1.414 : 1);
      if (ng < g[ni]) { g[ni] = ng; f[ni] = ng + heur(nx, nz); came[ni] = cur; open.push(ni); }
    }
  }
  return null;
}
