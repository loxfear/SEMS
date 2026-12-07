// A* pathfinding on a grid (8 directions, no corner cutting, no walking through walls). The player walks on half
// tiles (see World.isFreeFine), pets on whole ones: the open list is a binary heap, so the bigger grid stays quick.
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
  // the open list: a min-heap on f (an entry can be in it more than once; the stale ones get skipped as closed)
  const heap = [];
  const push = (i) => {
    heap.push(i);
    for (let k = heap.length - 1; k > 0;) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let k = 0; ;) {
        const l = k * 2 + 1, r = l + 1; let m = k;
        if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l;
        if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]]; k = m;
      }
    }
    return top;
  };
  const s = idx(sx, sz);
  g[s] = 0; f[s] = heur(sx, sz);
  push(s);
  while (heap.length) {
    const cur = pop();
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
      if (ng < g[ni]) { g[ni] = ng; f[ni] = ng + heur(nx, nz); came[ni] = cur; push(ni); }
    }
  }
  return null;
}
