// How heavy is the picture? In the running game's browser console:
//   (await import('./tools/measure.js')).measure()
/** How long a frame takes to draw, start to finish, whatever the screen's refresh rate: { ms, draws, tris }. */
export function measure(frames = 80) {
  const { gfx } = window.__game, r = gfx.renderer, gl = r.getContext(), px = new Uint8Array(4), t = [];
  r.info.autoReset = false;
  for (let i = 0; i < frames + 20; i++) {
    const a = performance.now(); r.info.reset();
    gfx.render(0.016); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // (reading a pixel back waits for the GPU)
    if (i >= 20) t.push(performance.now() - a);
  }
  const out = { ms: +t.sort((a, b) => a - b)[frames >> 1].toFixed(2), draws: r.info.render.calls, tris: r.info.render.triangles };
  r.info.autoReset = true;
  return out;
}
