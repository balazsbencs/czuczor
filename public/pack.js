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
if (typeof module !== 'undefined') module.exports = packCharts;
