// Shelf-packs the lightmap charts; shared by the baker and the page so both agree on every texel.
const DENS = 1.02; // lightmap texels per metre, relative to each surface
function packCharts(map, size) {
  const ch = map.world.charts.map((c, i) => ({ i, w: Math.max(2, Math.ceil(c.lu * c.d * DENS - 1e-4) + 1), h: Math.max(2, Math.ceil(c.lv * c.d * DENS - 1e-4) + 1) }));
  for (const c of ch) { c.t = c.h > c.w ? 1 : 0; if (c.t) [c.w, c.h] = [c.h, c.w]; }
  const ord = ch.slice().sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
  let x = 1, y = 1, row = 0;
  for (const c of ord) { if (x + c.w + 1 > size) { x = 1; y += row + 2; row = 0; } c.x = x; c.y = y; x += c.w + 2; row = Math.max(row, c.h); }
  const used = y + row + 1, luv = new Float32Array(map.world.pos.length / 3 * 2);
  for (const c of ch) { const b = map.world.charts[c.i].vb; for (let k = 0; k < 4; k++) { let s = k & 1, t = k >> 1; if (c.t) [s, t] = [t, s]; luv[(b + k) * 2] = (c.x + .5 + s * (c.w - 1)) / size; luv[(b + k) * 2 + 1] = (c.y + .5 + t * (c.h - 1)) / size; } }
  return { charts: ch, luv, used };
}
const growIndex = () => { let a = new Uint32Array(3 << 10), n = 0; return { add(i, j, k) { if (n + 3 > a.length) { const b = new Uint32Array(a.length * 2); b.set(a); a = b; } a[n] = i; a[n + 1] = j; a[n + 2] = k; n += 3; }, done: () => a.slice(0, n) }; };
// Cuts the triangles of one list into places of 15 x 13 m, so the graphics card can skip what is out of sight. Small edge triangles (`fine`) get parts of their own
function cutParts(s) {
  const bins = new Map(), fine = s.fine || [];
  for (let i = 0, f = 0; i < s.idx.length; i += 3) { while (f < fine.length && i >= fine[f][1]) f++; const v = s.idx[i] * 3, small = f < fine.length && i >= fine[f][0], k = (Math.floor(s.pos[v] / 15) + 500) * 2000 + (Math.floor(s.pos[v + 2] / 13) + 500) * 2 + (small ? 1 : 0); if (!bins.has(k)) bins.set(k, growIndex()); bins.get(k).add(s.idx[i], s.idx[i + 1], s.idx[i + 2]); }
  return [...bins].map(([k, bin]) => { const idx = bin.done(), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const i of idx) for (let c = 0; c < 3; c++) { const p = s.pos[i * 3 + c]; if (p < min[c]) min[c] = p; if (p > max[c]) max[c] = p; } return { idx, min, max, fine: k % 2 == 1 }; });
}
if (typeof module !== 'undefined') module.exports = Object.assign(packCharts, { cutParts });
