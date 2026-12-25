// de_czuczor: the whole office, generated from the floor plan.
// Plan coordinates (px,py) are pixels of the second floor-plan screenshot; 1 px = 0.077 m along the building and
// 0.098 m across it: the real office is 40% narrower, which was too tight for 10v10.
// Runs unchanged in the browser and in Node (the light baker reads the same geometry).
const dress = typeof module !== 'undefined' ? require('./dress.js') : dressMap, rooms = typeof module !== 'undefined' ? require('./rooms.js') : dressRooms;
// opt.solidOnly: for the server. Builds the same walls, cover and places, but keeps no visible props, which are about 100 MB of numbers
// opt.compact: for the browser. Keeps the points as 32-bit numbers and leaves out `bake`, which only the light baker needs. Phones stop a page that needs too much memory
// opt.bare: with coarse. Also leaves out what dress.js adds, for a phone that could not load the rest
// opt.coarse: compact, and without the soft edges of props. `vid` then holds the number that each kept point has in the full map, to find its baked light
const growList = (Type, room = 1 << 16) => { // a typed array that grows; it can only be written with push() until done(). While `off`, it counts numbers but does not keep them
  let a = new Type(room), n = 0; const L = { length: 0, off: false, push(...v) { L.length += v.length; if (L.off) return L.length; if (n + v.length > a.length) { const b = new Type(Math.max(Math.ceil(a.length * 1.5), n + v.length)); b.set(a); a = b; } for (const e of v) a[n++] = e; return L.length; }, kept: () => n, done: () => n > a.length * .8 ? a.subarray(0, n) : a.slice(0, n) }; // a second copy only if much room is left over
  return L;
};
function closeGaps(props, runs) { // runs: [number in the full map, number here] at the start of each kept part
  const n = props.mat.length, vid = new Float32Array(n), here = new Uint32Array(props.count);
  runs.forEach(([v, k], r) => { const end = r + 1 < runs.length ? runs[r + 1][1] : n; for (let i = k; i < end; i++) { vid[i] = v + i - k; here[v + i - k] = i; } });
  return { ...props, idx: props.idx.map(v => here[v]), vid, fine: [] };
}
const ROOMS_POINTS = 257188; // how many points rooms.js and furniture.js add. A phone does not build them, but the light of smoke and players comes after them in vtx.png. test/assets.js finds a wrong number
function buildMap(opt = {}) {
  const SX = 0.077, SZ = 0.098, OX = 1150, OY = 380, H = 3.5;
  const X = p => (p - OX) * SX, Z = p => (p - OY) * SZ;
  let seed = 20261223;
  const R = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * R(), pick = a => a[(R() * a.length) | 0];
  const M = { plaster: 0, carpet: 1, ceil: 2, metal: 3, glow: 4, lam: 5, conc: 6, corr: 7, fabric: 8, card: 9, leaf: 10, brick: 11, tile: 12, tray: 13, screen: 14, trim: 16 }; // trim: metal without rust (15, 17 and 18 are only for people)
  const C = { wall: [.70, .68, .65], pink: [.64, .425, .39], frame: [.035, .042, .05], black: [.03, .03, .033], lam: [.62, .60, .56], conc: [.36, .34, .32], brick: [.42, .22, .16], carpet: [.42, .36, .30], red: [.42, .045, .05], grey: [.40, .40, .38], card: [.42, .29, .17], paper: [.68, .65, .58], steel: [.32, .33, .34], sage: [.24, .30, .25], rust: [.30, .14, .07], teal: [.10, .20, .24] };

  // ---------- geometry sinks ----------
  const mk = () => ({ pos: [], nor: [], uv: [], col: [], mat: [], bake: [], idx: [] });
  const world = Object.assign(mk(), { charts: [], luv: [] }), props = Object.assign(mk(), { fine: [] }), glass = { pos: [], nor: [], uv: [], idx: [] };
  const marks = { street: [], blocks: [], windows: [], conts: [], tops: [], breaches: [], walls: [], desks: [], tables: [], cabinets: [], vends: [], screens: [], flips: [], tilts: [], cartons: [], sofas: [], counters: [], plants: [], poufs: [], racks: [], piles: [], fallen: [], chairs: [], monitors: [], keyboards: [] }; // places that dress.js adds detail to
  const panes = [], colliders = [], lights = [], shafts = [], smoke = [], fires = [], decals = [], sites = [];

  const POINTS = ['pos', 'nor', 'uv', 'col', 'mat', 'idx'];
  let muted = false; const compact = opt.compact || opt.coarse, runs = [[0, 0]], PER = { pos: 3, nor: 3, uv: 2, col: 3, mat: 1, idx: 2.7 }, ROOM = 95e4 /* points on a phone: with enough room at once, no old copies are left behind as garbage */, keepEdges = on => { if (!opt.coarse || muted) return; for (const k of POINTS) props[k].off = !on; if (on) runs.push([props.mat.length, props.mat.kept()]); },
    keepNoMore = () => { keepEdges(false); muted = true; }; // from here on a phone only counts. box() switches keepEdges on again after its edges, so keepEdges(false) alone is not enough
  if (compact) for (const s of [world, props]) { for (const k of POINTS) s[k] = growList(k == 'idx' ? Uint32Array : Float32Array, opt.coarse && !opt.bare && s === props ? ROOM * PER[k] | 0 : undefined); s.bake.push = () => 0; }
  if (opt.solidOnly) for (const k in props) props[k].push = () => 0;
  // how many pieces of length seg fill L. The small margin matters: Math.hypot differs in the last digit between Node and browsers, and one
  // extra piece moves every later point away from its baked light
  const parts = (L, seg) => Math.max(1, Math.ceil(L / seg - 1e-6));
  const rot = (rx, ry, rz) => { // Y * X * Z
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
    return [c * e + d * b * f, d * b * e - c * f, d * a, a * f, a * e, -b, c * b * f - d * e, d * f + c * b * e, c * a];
  };
  const ap = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
  const FACES = [ // normal axis, u axis, v axis
    ['px', [1, 0, 0], [0, 0, -1], [0, 1, 0]], ['nx', [-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    ['py', [0, 1, 0], [1, 0, 0], [0, 0, -1]], ['ny', [0, -1, 0], [1, 0, 0], [0, 0, 1]],
    ['pz', [0, 0, 1], [1, 0, 0], [0, 1, 0]], ['nz', [0, 0, -1], [-1, 0, 0], [0, 1, 0]]];

  function quad(sink, o, U, V, n, col, mat, seg, lm, uo) {
    const lu = Math.hypot(...U), lv = Math.hypot(...V);
    const nu = seg ? parts(lu, seg) : 1, nv = seg ? parts(lv, seg) : 1;
    const b = sink.pos.length / 3, c = [o[0] + (U[0] + V[0]) / 2, o[1] + (U[1] + V[1]) / 2, o[2] + (U[2] + V[2]) / 2];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = i / nu, t = j / nv, p = [0, 1, 2].map(k => o[k] + U[k] * s + V[k] * t);
      sink.pos.push(...p); sink.nor.push(...n); sink.col.push(...col); sink.mat.push(mat);
      sink.uv.push(uo[0] + s * lu, uo[1] + t * lv);
      sink.bake.push(...p.map((q, k) => q + (c[k] - q) * .12 + n[k] * .012));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; sink.idx.push(a, a + 1, d + 1, a, d + 1, d); }
    if (lm) world.charts.push({ o, U, V, n, lu, lv, d: lm, vb: b });
  }
  // props have softened edges: a strip along each edge and a small face on each corner, shaded from one side round to the other
  const bevelOf = (...size) => { const t = Math.min(...size); return t < .035 ? 0 : Math.min(.011, t * .2); };
  function bevels(c, h, b, m, skip, o, uo) {
    const name = (k, s) => (s > 0 ? 'p' : 'n') + 'xyz'[k], has = (k, s) => !skip.includes(name(k, s)), unit = (k, s) => [0, 1, 2].map(i => i == k ? s : 0), turn = q => m ? ap(m, ...q) : q;
    const vert = (q, n, u, v) => { const N = turn(n), w = turn(q).map((e, k) => e + c[k]); props.pos.push(...w); props.nor.push(...N); props.col.push(...(o.col || C.conc)); props.mat.push(o.mat ?? M.conc); props.uv.push(uo[0] + u, uo[1] + v); props.bake.push(...w.map((e, k) => e + N[k] * .014)); return props.pos.length / 3 - 1; };
    const face = (ids, pts, out) => { const [p, q, r] = pts, d = [0, 1, 2].map(k => q[k] - p[k]), e = [0, 1, 2].map(k => r[k] - p[k]), x = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]; x[0] * out[0] + x[1] * out[1] + x[2] * out[2] > 0 ? props.idx.push(...ids) : props.idx.push(ids[0], ids[2], ids[1]); };
    for (let k = 0; k < 3; k++) for (const si of [-1, 1]) for (const sj of [-1, 1]) {
      const i = (k + 1) % 3, j = (k + 2) % 3; if (!has(i, si) || !has(j, sj)) continue; const L = 2 * (h[k] - b), n = o.seg ? parts(L, o.seg) : 1, ni = unit(i, si), nj = unit(j, sj), out = [0, 1, 2].map(a => ni[a] + nj[a]); let last;
      for (let t = 0; t <= n; t++) { const z = -h[k] + b + L * t / n, A = [], B = []; A[k] = B[k] = z; A[i] = si * h[i]; A[j] = sj * (h[j] - b); B[i] = si * (h[i] - b); B[j] = sj * h[j]; const row = [vert(A, ni, z, 0), vert(B, nj, z, b), A, B]; if (last) { face([last[0], row[0], row[1]], [last[2], A, B], out); face([last[0], row[1], last[1]], [last[2], B, last[3]], out); } last = row; }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; if (![0, 1, 2].every(k => has(k, s[k]))) continue; const P = [0, 1, 2].map(k => [0, 1, 2].map(a => s[a] * (h[a] - (a == k ? 0 : b)))); face(P.map((q, k) => vert(q, unit(k, s[k]), k * b, 0)), P, s); }
  }
  // a filled sack: soft corners, gathered ends, a seam and a few creases. Takes the same options as rbox
  function sack(cx, cy, cz, sx, sy, sz, o) {
    const m = rot(...o.r), u0 = R() * 7, NU = 22, NV = 10, pw = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e), b = props.pos.length / 3, wr = u0 * 9;
    const at = (u, v) => { const cv = Math.max(0, Math.cos(v)), sv = Math.sin(v), x = pw(cv, .42) * pw(Math.cos(u), .55), z = pw(cv, .42) * pw(Math.sin(u), .62), end = Math.max(0, Math.abs(x) - .72) / .28, crease = (.5 + .5 * Math.sin(x * 9 + wr + Math.sin(z * 3 + wr) * 1.4)) * .006 + end * .007 * Math.sin(z * 15 + wr); return [x * sx * .515, (pw(sv, .72) * (1 - end * end * .42) - .06 * (1 - x * x)) * sy * .56 + crease * sv, z * sz * (.52 - .05 * end * end)]; };
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const u = i / NU * Math.PI * 2, v = (j / NV - .5) * Math.PI * .995, e = .03, P = j == 0 || j == NV ? at(u, Math.sign(j - 1) * Math.PI / 2) : at(u, v), [a, c, d, f] = [at(u + e, v), at(u - e, v), at(u, v + e), at(u, v - e)], U = [0, 1, 2].map(k => a[k] - c[k]), V = [0, 1, 2].map(k => d[k] - f[k]); let N = [V[1] * U[2] - V[2] * U[1], V[2] * U[0] - V[0] * U[2], V[0] * U[1] - V[1] * U[0]]; const l = Math.hypot(...N); N = j == 0 || j == NV || l < 1e-9 ? [0, j ? 1 : -1, 0] : N.map(q => q / l);
      const p = ap(m, ...P), n = ap(m, ...N), w = [p[0] + cx, p[1] + cy, p[2] + cz], seam = Math.abs(j - NV / 2) < .5 ? .78 : 1; props.pos.push(...w); props.nor.push(...n); props.col.push(...o.col.map(q => q * seam)); props.mat.push(o.mat); props.uv.push(u0 + P[0] + (Math.abs(N[0]) > .7 ? P[2] : 0), u0 + P[2] + P[1]); props.bake.push(...w.map((q, k) => q + n[k] * .016));
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = b + j * (NU + 1) + i, d = a + NU + 1; props.idx.push(a, d + 1, a + 1, a, d, d + 1); }
  }
  // centre, size, options {mat,col,r:[rx,ry,rz],w:world?,d:lightmap density,skip:'ny py',seg,solid}
  function box(cx, cy, cz, sx, sy, sz, o = {}) {
    const m = o.r ? rot(...o.r) : null, sink = o.w ? world : props, h = [sx / 2, sy / 2, sz / 2], sk = o.skip || '', bv = o.w ? 0 : bevelOf(sx, sy, sz);
    const uo = o.w ? null : [R() * 7, R() * 7];
    for (const [nm, n, u, v] of FACES) {
      if (sk.includes(nm)) continue;
      const f = (a) => { let p = [a[0], a[1], a[2]]; return m ? ap(m, ...p) : p; };
      const L = [n, u, v].map((e, i) => e.map((c, k) => c * (h[k] - (i ? bv : 0))));
      const co = [0, 1, 2].map(k => L[0][k] - L[1][k] - L[2][k]);
      const oo = f(co), c0 = [cx + oo[0], cy + oo[1], cz + oo[2]];
      const U = f(L[1].map(e => e * 2)), V = f(L[2].map(e => e * 2)), N = f(n);
      let uvo = uo; if (o.w) uvo = nm[1] == 'y' ? [c0[0] + 100, 100 - c0[2]] : [(nm[1] == 'x' ? c0[2] * (nm[0] == 'p' ? -1 : 1) : c0[0] * (nm[0] == 'p' ? 1 : -1)) + 100, c0[1]];
      quad(sink, c0, U, V, N, o.col || C.conc, o.mat ?? M.conc, o.w ? 0 : o.seg || 0, o.w ? (o.d || 12) : 0, uvo);
    }
    if (bv) { const from = props.idx.length; keepEdges(false); bevels([cx, cy, cz], h, bv, m, sk, o, uo); keepEdges(true); props.fine.push([from, props.idx.length]); } // too small to see from far away, so the engine can leave them out there
    if (o.solid) colliders.push({ x: cx, z: cz, hx: sx / 2, hz: sz / 2, r: o.r ? o.r[1] : 0, y0: cy - sy / 2, y1: cy + sy / 2 });
  }
  function cyl(p, q, rad, o = {}) { // tube from p to q, n sides, lit per vertex, segmented
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), n = Math.round((o.n || 10) * (rad > .015 ? 1.8 : 1.25)), sg = parts(L, (o.seg || 1));
    const w = d.map(e => e / L), t = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let u = cr(t, w); const lu = Math.hypot(...u); u = u.map(e => e / lu); const v = cr(w, u), b = props.pos.length / 3;
    for (let j = 0; j <= sg; j++) for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nn = [0, 1, 2].map(k => u[k] * c + v[k] * s), rd = o.r2 !== undefined ? rad + (o.r2 - rad) * j / sg : rad;
      const pp = [0, 1, 2].map(k => p[k] + d[k] * j / sg + nn[k] * rd);
      props.pos.push(...pp); props.nor.push(...nn); props.col.push(...(o.col || C.pink)); props.mat.push(o.mat ?? M.ceil); props.uv.push(i / n * rad * 6.28, j / sg * L); props.bake.push(...pp.map((e, k) => e + nn[k] * .015));
    }
    for (let j = 0; j < sg; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i, e = a + n + 1; props.idx.push(a, a + 1, e + 1, a, e + 1, e); }
    if (o.cap) for (const [c, s] of [[q, 1], [p, -1]]) {
      const b2 = props.pos.length / 3, nn = w.map(e => e * s), rd = s > 0 && o.r2 !== undefined ? o.r2 : rad;
      for (let i = 0; i <= n; i++) {
        const a = i / n * Math.PI * 2, pp = i == n ? c.slice() : [0, 1, 2].map(k => c[k] + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * rd);
        props.pos.push(...pp); props.nor.push(...nn); props.col.push(...(o.capCol || o.col || C.pink)); props.mat.push(o.capMat ?? o.mat ?? M.ceil); props.uv.push(pp[0], pp[2]); props.bake.push(...pp.map((e, k) => e + (c[k] - e) * .1 + nn[k] * .015));
      }
      for (let i = 0; i < n; i++) s > 0 ? props.idx.push(b2 + n, b2 + i, b2 + (i + 1) % n) : props.idx.push(b2 + n, b2 + (i + 1) % n, b2 + i);
    }
  }
  function rbox(cx, cy, cz, sx, sy, sz, o = {}) {
    const m = o.r ? rot(...o.r) : null, n = Math.ceil((o.n || 3) * 1.4), rd = Math.min(o.rad || .08, sx / 2, sy / 2, sz / 2), h = [sx / 2 - rd, sy / 2 - rd, sz / 2 - rd], col = o.col, mat = o.mat ?? M.fabric, bd = o.bend || 0, u0 = R() * 7;
    for (const [, nn, u, v] of FACES) { const b = props.pos.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const s = i / n * 2 - 1, t = j / n * 2 - 1, e = [0, 1, 2].map(k => nn[k] + u[k] * s + v[k] * t), q = e.map((c, k) => Math.abs(nn[k]) > .5 ? c : Math.sign(c) * Math.max(0, Math.abs(c) * (h[k] + rd) - h[k]) / rd), l = Math.hypot(...q), N = q.map(c => c / l); let P = e.map((c, k) => (Math.abs(nn[k]) > .5 ? Math.sign(c) * h[k] : Math.max(-h[k], Math.min(h[k], c * (h[k] + rd)))) + N[k] * rd);
        if (bd) { P[2] += bd * P[0] * P[0]; N[0] -= 2 * bd * P[0] * N[2]; const w = Math.hypot(...N); N[0] /= w; N[1] /= w; N[2] /= w; }
        if (o.puff) { const k = Math.max(0, 1 - s * s) * Math.max(0, 1 - t * t); P = P.map((c, i) => c + nn[i] * o.puff * k); const q2 = [P[0] / (sx * sx), P[1] / (sy * sy), P[2] / (sz * sz)], w = Math.hypot(...q2); for (let i = 0; i < 3; i++) N[i] = N[i] * .35 + q2[i] / w * .65; const w2 = Math.hypot(...N); N[0] /= w2; N[1] /= w2; N[2] /= w2; }
        const p = m ? ap(m, ...P) : P, N2 = m ? ap(m, ...N) : N; const w = [p[0] + cx, p[1] + cy, p[2] + cz]; props.pos.push(...w); props.nor.push(...N2); props.col.push(...col); props.mat.push(mat); props.uv.push(u0 + (s + 1) / 2 * Math.hypot(u[0] * sx, u[1] * sy, u[2] * sz), u0 + (t + 1) / 2 * Math.hypot(v[0] * sx, v[1] * sy, v[2] * sz)); props.bake.push(...w.map((c, k) => c + N2[k] * (o.bo || .02))); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i, d = a + n + 1; props.idx.push(a, a + 1, d + 1, a, d + 1, d); } } }
  const pane = (o, U, V, n) => { const b = glass.pos.length / 3; for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { glass.pos.push(o[0] + U[0] * s + V[0] * t, o[1] + U[1] * s + V[1] * t, o[2] + U[2] * s + V[2] * t); glass.nor.push(...n); glass.uv.push(s * Math.hypot(...U) + o[0], t * Math.hypot(...V)); } glass.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const tri = (a, b, c, n) => { const k = glass.pos.length / 3; for (const p of [a, b, c]) { glass.pos.push(...p); glass.nor.push(...n); glass.uv.push(p[0] + p[2], p[1]); } glass.idx.push(k, k + 1, k + 2); };

  // ---------- walls ----------
  // wall along an axis in plan px. holes: [{a,b,y0,y1}] in px along it, or {a,b,breach:1}
  const T = .2;
  function wall(x1, y1, x2, y2, holes = [], o = {}) {
    const ax = x1 != x2, t = o.t || T, h = o.h || H, y0 = o.y0 || 0, mat = o.mat ?? M.plaster, col = o.col || C.wall;
    const f = ax ? X : Z, a0 = f(ax ? Math.min(x1, x2) : Math.min(y1, y2)), a1 = f(ax ? Math.max(x1, x2) : Math.max(y1, y2)), k = ax ? Z(y1) : X(x1);
    const put = (a, b, lo, hi, m2, c2, sk) => { if (b - a < .01 || hi - lo < .01) return; ax ? box((a + b) / 2, (lo + hi) / 2, k, b - a, hi - lo, t, { w: 1, mat: m2 ?? mat, col: c2 || col, solid: 1, skip: sk }) : box(k, (lo + hi) / 2, (a + b) / 2, t, hi - lo, b - a, { w: 1, mat: m2 ?? mat, col: c2 || col, solid: 1, skip: sk }); };
    const sk = (lo, hi) => (lo <= .001 ? 'ny ' : '') + (hi >= h - .001 ? 'py' : '');
    marks.walls.push({ ax, k, t, a0, a1, h, y0, mat, bare: !!o.bare, holes: holes.map(q => ({ a: f(q.a), b: f(q.b), low: !q.y0, door: !q.y0 && !q.breach && !q.raw })).sort((m, n) => m.a - n.a) });
    let cur = a0;
    for (const q of holes.map(q => ({ ...q, a: f(q.a), b: f(q.b) })).sort((m, n) => m.a - n.a)) {
      put(cur, q.a, y0, h, null, null, sk(y0, h));
      if (q.breach) { const cols = []; breach(q, put, h, ax, k, t, sk, cols); marks.breaches.push({ ax, k, t, h, a: q.a, b: q.b, mat, col, cols }); }
      else { put(q.a, q.b, q.y1 ?? 2.3, h, null, null, sk(1, h)); if (q.y0) put(q.a, q.b, y0, q.y0, null, null, sk(y0, 1)); if (!q.y0 && !q.raw) doorFrame(ax, k, q.a, q.b, q.y1 ?? 2.3, t); }
      cur = q.b;
    }
    put(cur, a1, y0, h, null, null, sk(y0, h));
    if (!o.bare && y0 == 0) for (const s of [-1, 1]) { let c = a0; for (const q of [...holes.map(q => ({ a: f(q.a), b: f(q.b), y0: q.y0 })).sort((m, n) => m.a - n.a), { a: a1, b: a1 }]) { if (q.y0) continue; const L = q.a - c; if (L > .3) { const m = (c + q.a) / 2; ax ? box(m, .05, k + s * (t / 2 + .008), L, .1, .016, { mat: M.metal, col: [.16, .14, .13], seg: 1.5, skip: 'ny' }) : box(k + s * (t / 2 + .008), .05, m, .016, .1, L, { mat: M.metal, col: [.16, .14, .13], seg: 1.5, skip: 'ny' }); } c = q.b; } }
  }
  function doorFrame(ax, k, a, b, h, t) { const F = { mat: M.metal, col: C.frame, seg: 1 }; const g = (m, y, l, hh) => ax ? box(m, y, k, l, hh, t + .06, F) : box(k, y, m, t + .06, hh, l, F); g(a + .03, h / 2, .06, h); g(b - .03, h / 2, .06, h); g((a + b) / 2, h - .03, b - a, .06); }
  function breach(q, put, h, ax, k, t, sk, cols) {
    const n = Math.max(6, Math.round((q.b - q.a) / .19)), w = (q.b - q.a) / n, top = q.y1 || 2.7;
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n * 2 - 1, e = Math.sqrt(1 - s * s * .96), hi = Math.min(h, .5 + (top - .5) * e + rr(-.22, .22)), lo = Math.max(0, (1 - e) * .8 + rr(-.35, .16)), a = q.a + i * w; cols.push({ a, hi, lo: lo > .06 ? lo : 0 });
      put(a, a + w + .001, hi, h, M.brick, C.brick, sk(1, h)); if (lo > .06) put(a, a + w + .001, 0, lo, M.brick, C.brick, sk(0, 1));
      if (R() < .35) { const y = hi - rr(.1, .3), l = rr(.2, .55), p = ax ? [a, y + .2, k + rr(-.05, .05)] : [k + rr(-.05, .05), y + .2, a]; cyl(p, [p[0] + rr(-.15, .15), p[1] - l, p[2] + rr(-.15, .15)], .008, { n: 4, mat: M.metal, col: C.rust }); }
    }
    const c = (q.a + q.b) / 2, cx = ax ? c : k, cz = ax ? k : c, W = q.b - q.a;
    for (let i = 0; i < 26; i++) { const u = rr(-.7, .7) * W, v = (R() + R() - 1) * 1.7, s = rr(.05, .2); chunk(ax ? cx + u : cx + v, s * .3, ax ? cz + v : cz + u, s, R() < .55 ? M.brick : M.conc); }
    smoke.push({ p: [cx, .8, cz], s: 2.2, a: .22 });
  }
  const shade = (c, a, b) => { const k = rr(a, b); return c.map(e => e * k); };
  function chunk(x, y, z, s, mat = M.conc, col) { // broken lump: a box with every corner knocked about
    const m = rot(rr(-.5, .5), rr(0, 6.28), rr(-.5, .5)), h = [s * rr(.35, .8), s * rr(.18, .42), s * rr(.3, .6)], P = [];
    for (let i = 0; i < 8; i++) P.push(ap(m, h[0] * (i & 1 ? 1 : -1) * rr(.45, 1.1), h[1] * (i & 2 ? 1 : -1) * rr(.5, 1.15), h[2] * (i & 4 ? 1 : -1) * rr(.45, 1.1)).map((e, k) => e + [x, y, z][k]));
    const cc = shade(col || (mat == M.brick ? C.brick : mat == M.ceil ? C.pink : C.conc), .65, 1.15), u0 = R() * 7;
    for (const f of [[1, 5, 7, 3], [4, 0, 2, 6], [2, 3, 7, 6], [0, 4, 5, 1], [4, 6, 7, 5], [0, 1, 3, 2]]) { const q = f.map(i => P[i]), d = (a, b) => [0, 1, 2].map(k => a[k] - b[k]), a = d(q[2], q[0]), b = d(q[3], q[1]); let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...n) || 1, c = [0, 1, 2].map(k => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4); n = n.map(e => e / l); if ((c[0] - x) * n[0] + (c[1] - y) * n[1] + (c[2] - z) * n[2] < 0) { n = n.map(e => -e); q.reverse(); }
      const v = props.pos.length / 3; q.forEach((p, i) => { props.pos.push(...p); props.nor.push(...n); props.col.push(...cc); props.mat.push(mat); props.uv.push(u0 + (i == 1 || i == 2 ? s : 0), u0 + (i > 1 ? s : 0)); props.bake.push(...p.map((e, k) => e + (c[k] - e) * .15 + n[k] * .015)); }); props.idx.push(v, v + 1, v + 2, v, v + 2, v + 3); } }
  function chunkOld(x, y, z, s, mat = M.conc, col) { box(x, y, z, s * rr(.7, 1.5), s * rr(.35, .8), s * rr(.6, 1.1), { mat, col: col || (mat == M.brick ? C.brick : C.conc).map(e => e * rr(.7, 1.15)), r: [rr(-.5, .5), rr(0, 6.28), rr(-.5, .5)] }); }

  // glass partition with dark frames; state per bay: whole, broken, gone
  function glazed(x1, y1, x2, y2, o = {}) {
    const ax = x1 != x2, f = ax ? X : Z, a0 = f(ax ? x1 : y1), a1 = f(ax ? x2 : y2), k = ax ? Z(y1) : X(x1), n = Math.max(1, Math.round((a1 - a0) / 1.25)), w = (a1 - a0) / n, top = 2.75, F = { mat: M.metal, col: C.frame, seg: .9 };
    const g = (m, y, l, hh) => ax ? box(m, y, k, l, hh, .09, F) : box(k, y, m, .09, hh, l, F), P = (a, y) => ax ? [a, y, k] : [k, y, a], N = ax ? [0, 0, 1] : [1, 0, 0];
    g((a0 + a1) / 2, top, a1 - a0, .09); g((a0 + a1) / 2, .04, a1 - a0, .08);
    ax ? box((a0 + a1) / 2, (top + H) / 2, k, a1 - a0, H - top, .16, { w: 1, mat: M.ceil, col: C.pink, skip: 'py', d: 7 }) : box(k, (top + H) / 2, (a0 + a1) / 2, .16, H - top, a1 - a0, { w: 1, mat: M.ceil, col: C.pink, skip: 'py', d: 7 });
    for (let i = 0; i <= n; i++) g(a0 + i * w, top / 2, .07, top);
    for (let i = 0; i < n; i++) {
      const a = a0 + i * w + .035, b = a + w - .07, i0 = glass.idx.length, st = (o.open || []).includes(i) ? 'gone' : R() < (o.whole ?? .42) ? 'whole' : 'broken';
      if (st == 'whole') { pane(P(a, .08), ax ? [b - a, 0, 0] : [0, 0, b - a], [0, top - .13, 0], N); }
      else {
        const e = [[a, .08, b, .08, 0, 1], [a, top - .05, b, top - .05, 0, -1], [a, .08, a, top - .05, 1, 0], [b, .08, b, top - .05, -1, 0]];
        for (const [p, y, p2, y2, da, dy] of e) { const m = 5; for (let j = 0; j < m; j++) { if (R() < (st == 'gone' ? .75 : .2)) continue; const s0 = j / m, s1 = (j + 1) / m, sm = rr(s0, s1), l = rr(.06, st == 'gone' ? .16 : .62); tri(P(p + (p2 - p) * s0, y + (y2 - y) * s0), P(p + (p2 - p) * s1, y + (y2 - y) * s1), P(p + (p2 - p) * sm + da * l, y + (y2 - y) * sm + dy * l), N); } }
        for (let j = 0; j < 9; j++) { const q = P(rr(a, b), .012), dx = rr(-.7, .7), dz = rr(-.7, .7), u = rr(.05, .2); q[0] += ax ? 0 : dx; q[2] += ax ? dz : 0; tri(q, [q[0] + u, .012, q[2] + rr(-.1, .1)], [q[0] + rr(-.05, .1), .014, q[2] + u], [0, 1, 0]); }
      }
      if (st == 'whole') { panes.push({ i0, i1: glass.idx.length, x: ax ? (a + b) / 2 : k, z: ax ? k : (a + b) / 2, w, ax }); colliders.push({ x: ax ? (a + b) / 2 : k, z: ax ? k : (a + b) / 2, hx: ax ? w / 2 : .04, hz: ax ? .04 : w / 2, r: 0, y0: 0, y1: top, glass: panes.length }); }
    }
  }

  // ---------- slabs with holes ----------
  function slab(x1, y1, x2, y2, y, th, holes, o) {
    const xs = [x1, x2], ys = [y1, y2]; for (let x = Math.ceil((x1 + 1) / 130) * 130; x < x2; x += 130) xs.push(x);
    for (const h of holes) { for (const v of [h[0], h[2]]) if (v > x1 && v < x2) xs.push(v); for (const v of [h[1], h[3]]) if (v > y1 && v < y2) ys.push(v); }
    xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const a = xs[i], b = xs[i + 1], c = ys[j], d = ys[j + 1]; if (b - a < .01 || d - c < .01) continue; const mx = (a + b) / 2, my = (c + d) / 2;
      const inH = (p, q) => holes.some(h => p > h[0] && p < h[2] && q > h[1] && q < h[3]); if (inH(mx, my)) continue;
      const near = holes.some(h => a <= h[2] && b >= h[0] && c <= h[3] && d >= h[1]);
      box(X(mx), y + th / 2, Z(my), (b - a) * SX, th, (d - c) * SZ, { w: 1, ...o, skip: o.down ? (near ? 'py' : 'py px nx pz nz') : 'ny px nx pz nz' });
    }
  }
  const jag = (x1, y1, x2, y2) => { const o = []; const n = Math.max(5, Math.round((x2 - x1) / 6)); for (let i = 0; i < n; i++) { const a = x1 + (x2 - x1) * i / n, b = x1 + (x2 - x1) * (i + 1) / n, e = Math.sin((i + .5) / n * Math.PI), m = (y1 + y2) / 2, h = (y2 - y1) / 2 * (.35 + .65 * e); o.push([a, Math.round((m - h - rr(0, 6)) * 2) / 2, b, Math.round((m + h + rr(0, 6)) * 2) / 2]); } return o; };
  const roofHoles = [...jag(755, 243, 860, 300), ...jag(1205, 425, 1300, 482), ...jag(1478, 330, 1500, 372), ...jag(1905, 268, 1985, 340), ...jag(1035, 432, 1085, 480), ...jag(225, 300, 290, 380)];
  const rebar = () => { for (const h of roofHoles) for (const s of [0, 1]) for (let i = 0; i < 2; i++) { const x = X(rr(h[0], h[2])), z = Z(h[s ? 3 : 1]), d = s ? -1 : 1; const m = [x + rr(-.1, .1), H + .1 - rr(.05, .3), z + d * rr(.3, .7)]; cyl([x, H + .2, z - d * .1], m, .009, { n: 4, seg: 3, mat: M.metal, col: C.rust }); cyl(m, [m[0] + rr(-.1, .1), m[1] - rr(.1, .5), m[2] + d * rr(.05, .3)], .009, { n: 4, seg: 3, mat: M.metal, col: C.rust }); if (R() < .4) chunk(m[0], m[1] - .05, z + d * .15, rr(.15, .35)); } };
  const areas = [[118, 90, 490, 511], [490, 225, 1059, 320], [490, 320, 2180, 511], [1405, 272, 1725, 320], [1418, 153, 1560, 272], [1725, 224, 2180, 320]];
  for (const a of areas) { const tile = a[1] == 225 || a[1] == 153; slab(...a, -.3, .3, [], { mat: tile ? M.tile : M.carpet, col: tile ? [.40, .39, .37] : C.carpet, d: 14 }); slab(...a, H, .4, roofHoles, { mat: M.ceil, col: C.pink, d: 8, down: 1 }); }
  // terrace (north) - an old roof terrace behind the office becomes the third lane
  for (const a of [[490, 90, 1059, 225], [1059, 90, 1405, 320], [1405, 90, 1418, 272], [1418, 90, 1560, 153], [1560, 90, 1725, 272], [1725, 90, 2180, 224]]) slab(...a, -.3, .3, [], { mat: M.conc, col: [.19, .18, .17], d: 8 });

  // ---------- facades ----------
  const piers = [172, 263, 328, 343, 401, 416, 473, 496, 551, 568, 640, 655, 685, 702, 745, 762, 795, 808, 868, 885, 935, 957, 1020, 1037, 1095, 1112, 1143, 1160, 1202, 1219, 1241, 1266, 1326, 1343, 1403, 1419, 1478, 1494, 1555, 1583, 1605, 1622, 1665, 1683, 1723, 1766, 1802, 1819, 1870, 1887, 1946, 1963, 2022, 2039, 2060, 2077, 2098, 2115, 2136, 2180];
  const sunD = (() => { const v = [.62, .43, 1], l = Math.hypot(...v); return v.map(e => e / l); })();
  function facade(x1, x2, y, ps, side, upper, open = []) {
    const win = []; for (let i = 1; i + 1 < ps.length; i += 2) if (ps[i + 1] - ps[i] > 8) win.push(open.includes(i) ? { a: ps[i], b: ps[i + 1], breach: 1, y1: 3 } : { a: ps[i], b: ps[i + 1], y0: .85, y1: 2.95 });
    wall(x1, y, x2, y, win, { t: .36, bare: 1 });
    for (const w of win) { if (w.breach) continue; marks.windows.push({ a: X(w.a), b: X(w.b), z: Z(y), side });
      const a = X(w.a), b = X(w.b), z = Z(y), F = { mat: M.metal, col: C.frame, seg: 1 }, n = Math.max(1, Math.round((b - a) / 1.2));
      for (let i = 0; i <= n; i++) box(a + (b - a) * i / n, 1.9, z, .06, 2.1, .08, F); box((a + b) / 2, .87, z, b - a, .05, .3, { ...F, col: [.3, .29, .28], mat: M.conc });
      for (let i = 0; i < n; i++) { const p = a + (b - a) * i / n + .03, q = a + (b - a) * (i + 1) / n - .03, st = R(); if (st < .22) pane([p, .9, z], [q - p, 0, 0], [0, 2.05, 0], [0, 0, 1]); else for (let j = 0; j < 9; j++) { const l = rr(.08, .55), s = rr(p, q - .2), up = R() < .5; tri([s, up ? .9 : 2.94, z], [s + rr(.12, .35), up ? .9 : 2.94, z], [s + rr(0, .3), up ? .9 + l : 2.94 - l, z], [0, 0, 1]); } }
      if (R() < .30) for (let i = 0; i < 3; i++) box((a + b) / 2 + rr(-.2, .2), 1.15 + i * .62 + rr(-.1, .1), z - side * .24, b - a + .5, rr(.16, .24), .035, { mat: M.card, col: [.30, .21, .13], r: [0, 0, rr(-.13, .13)], seg: .8 });
      if (side > 0) shafts.push({ o: [a, .9, z], U: [b - a, 0, 0], V: [0, 2.05, 0], D: sunD.map(e => -e), L: 9.5, k: 1 });
    }
    if (upper) wall(x1, y, x2, y, win.filter((_, i) => i % 2 == 0).map(w => ({ ...w, y0: 4.7, y1: 6.4 })), { t: .36, y0: 3.9, h: upper, bare: 1, mat: M.conc, col: [.40, .37, .34] });
  }
  facade(172, 2180, 511, piers, 1);
  // slanted west facade (Közraktár street side)
  { const A = [120, 90], B = [172, 511], dx = (B[0] - A[0]) * SX, dz = (B[1] - A[1]) * SZ, L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), n = 6; for (let i = 0; i < n; i++) { const at = (s, y, l, h, o) => { const u = (i + s) / n; box(X(A[0]) + dx * u, y, Z(A[1]) + dz * u, .36, h, l, { w: 1, mat: M.plaster, col: C.wall, solid: 1, r: [0, ry, 0], ...o }); }; at(.12, H / 2, L / n * .24, H); at(.62, .42, L / n * .76, .85); at(.62, 3.22, L / n * .76, .55); } }
  const up = (x1, y1, x2, y2, h, o = {}) => { marks.tops.push([x1, y1, x2, y2, h]); const n = Math.max(1, Math.round((x2 - x1) / 60)), hs = []; if (y1 == y2) for (let i = 0; i < n; i++) if (R() < .62) { const w = (x2 - x1) / n; hs.push({ a: x1 + w * (i + .28), b: x1 + w * (i + .74), y0: 4.8, y1: 6.5, raw: 1 }); } wall(x1, y1, x2, y2, hs, { y0: 3.9, h, bare: 1, t: .36, mat: M.conc, col: [.33, .30, .28], ...o }); };
  up(950, 247, 1059, 247, 7.1); up(1059, 320, 1200, 320, 7.4); up(1200, 320, 1300, 320, 6.2); up(1300, 320, 1405, 320, 7.6); up(1560, 272, 1725, 272, 7.2); up(1418, 153, 1560, 153, 6.8); up(1418, 153, 1418, 272, 6.4); up(1560, 153, 1560, 272, 6.8); up(490, 90, 490, 225, 7); up(490, 225, 950, 225, 8.2, { y0: 6.6 }); up(1725, 224, 2180, 224, 7.8, { y0: 6.2 });
  wall(118, 90, 490, 90, [], { t: .36, bare: 1 }); wall(2180, 224, 2180, 511, [], { t: .36 });
  facade(490, 950, 225, [490, 520, 563, 582, 627, 660, 682, 698, 726, 742, 760, 850, 870, 915, 950], -1, 6.6, [13]); // canteen, north side
  facade(1725, 2180, 224, [1725, 1782, 1826, 1842, 1870, 1886, 1916, 1932, 1960, 2030, 2056, 2072, 2100, 2116, 2180], -1, 6.2, [5]);

  // ---------- inner walls, west to east ----------
  wall(120, 163, 327, 163); wall(327, 90, 327, 318, [{ a: 226, b: 262 }]); wall(327, 215, 413, 215); wall(413, 90, 413, 270); wall(327, 270, 413, 270, [{ a: 346, b: 366, y1: 2.2 }, { a: 376, b: 396, y1: 2.2 }]);
  wall(413, 240, 460, 240); wall(490, 90, 490, 306);
  wall(490, 306, 662, 306, [{ a: 506, b: 524 }, { a: 556, b: 574 }, { a: 610, b: 628 }], {}); wall(542, 268, 542, 306); wall(584, 268, 584, 306); wall(490, 266, 575, 266, [{ a: 520, b: 540 }]); wall(575, 225, 575, 266);
  wall(662, 225, 662, 339, [{ a: 246, b: 284, breach: 1 }], { mat: M.plaster });
  glazed(662, 338, 805, 338, { open: [3, 4], whole: .3 }); wall(827, 320, 1028, 320, [{ a: 880, b: 915, breach: 1, y1: 2.5 }]); wall(1050, 320, 1410, 320, [{ a: 1206, b: 1250, breach: 1 }]);
  wall(950, 225, 950, 320, [{ a: 274, b: 294 }]); wall(950, 247, 1059, 247, [{ a: 985, b: 1020, breach: 1, y1: 2.5 }]); wall(1059, 247, 1059, 320);
  for (const x of [1094, 1184, 1274, 1364, 1404]) wall(x, 320, x, 376); wall(1463, 320, 1463, 376, [{ a: 338, b: 356 }]);
  glazed(1094, 375, 1184, 375, { whole: .7 }); glazed(1184, 375, 1274, 375, { open: [2, 3] }); glazed(1274, 375, 1364, 375, { whole: .8 }); glazed(1364, 375, 1404, 375, { open: [1] }); wall(1404, 376, 1463, 376);
  wall(1405, 272, 1405, 320); wall(1405, 272, 1418, 272, [], { bare: 1 }); wall(1418, 153, 1418, 272, [{ a: 195, b: 232, breach: 1 }]); wall(1418, 153, 1560, 153); wall(1560, 153, 1560, 272, [{ a: 186, b: 224, breach: 1 }]);
  wall(1418, 214, 1560, 214, [{ a: 1428, b: 1455, y1: 2.3 }, { a: 1520, b: 1546 }], { mat: M.tile, col: [.5, .52, .5] }); wall(1487, 153, 1487, 214, [{ a: 172, b: 194, breach: 1, y1: 2.3 }], { mat: M.tile, col: [.5, .52, .5] }); wall(1418, 272, 1690, 272, [{ a: 1440, b: 1462 }, { a: 1512, b: 1532 }, { a: 1582, b: 1604, y1: 2.2 }, { a: 1626, b: 1648, y1: 2.2 }]); wall(1690, 272, 1725, 272, [{ a: 1694, b: 1722, breach: 1 }]);
  wall(1508, 320, 1725, 320); for (const x of [1508, 1597, 1637]) wall(x, 320, x, 378); glazed(1508, 378, 1597, 378, { open: [2] }); glazed(1597, 378, 1637, 378, { open: [0] }); glazed(1637, 378, 1725, 378, { open: [3] });
  wall(1725, 224, 1725, 380, [{ a: 240, b: 262, breach: 1 }]);
  wall(2125, 224, 2125, 357, [{ a: 232, b: 250 }, { a: 288, b: 306 }]); wall(2125, 272, 2180, 272); wall(2125, 322, 2180, 322);
  // south rooms
  wall(328, 411, 402, 411); wall(328, 411, 328, 511); wall(402, 411, 402, 511); wall(480, 411, 480, 511, [{ a: 450, b: 480, breach: 1 }]); glazed(480, 411, 568, 411, { open: [1] }); wall(568, 411, 568, 511, [{ a: 455, b: 490, breach: 1 }]); glazed(568, 411, 642, 411, { open: [2] }); wall(642, 411, 642, 511, [{ a: 440, b: 476, breach: 1 }]);
  wall(883, 410, 1022, 410, [], {}); wall(883, 460, 948, 460); wall(948, 460, 1022, 460); wall(948, 364, 948, 511, [{ a: 478, b: 505, breach: 1 }]); glazed(883, 412, 883, 459, { open: [1] }); glazed(883, 461, 883, 508, { open: [1] }); glazed(1022, 412, 1022, 459, { open: [1] }); glazed(1022, 461, 1022, 508, { open: [1] });
  wall(1407, 411, 1407, 511, [{ a: 438, b: 474, breach: 1 }]); glazed(1414, 411, 1560, 411, { open: [3, 6] }); wall(1563, 411, 1563, 511, [{ a: 462, b: 500, breach: 1 }]); glazed(1566, 411, 1726, 411, { open: [2, 7] }); wall(1729, 411, 1729, 511, [{ a: 434, b: 468, breach: 1 }]); glazed(1732, 411, 1808, 411, { open: [2] }); wall(1810, 420, 1810, 511, [{ a: 476, b: 504, breach: 1 }]);
  wall(1810, 420, 1880, 420, [{ a: 1846, b: 1864 }]); wall(1810, 473, 1880, 473); wall(1880, 420, 1880, 511, [{ a: 446, b: 464 }, { a: 480, b: 504, breach: 1 }]);
  // corridor baffles: they cut the 100 m corridor into fair ranges
  wall(1086, 376, 1086, 387, [], {}); wall(1470, 400, 1470, 411, [], {}); wall(1725, 380, 1725, 389, [], {});

  // columns (white, pink head) as in the photos
  const cols = [[800, 420], [1105, 420], [1257, 420], [1407, 420], [1562, 418], [1720, 418], [1880, 418], [1880, 262], [2030, 262], [2030, 420], [799, 262], [178, 256], [642, 420]];
  for (const [x, y] of cols) { box(X(x), 1.45, Z(y), .72, 2.9, .72, { w: 1, mat: M.plaster, col: [.74, .73, .69], solid: 1, skip: 'ny py' }); box(X(x), 3.2, Z(y), .72, .6, .72, { w: 1, mat: M.ceil, col: C.pink, skip: 'py' }); box(X(x), .05, Z(y), .75, .1, .75, { mat: M.metal, col: [.16, .14, .13], skip: 'ny' }); }
  // ceiling beams
  for (let x = 540; x < 2170; x += 152) if (![1300].includes(x)) box(X(x), 3.36, Z(415), .35, .28, 191 * SZ, { w: 1, mat: M.ceil, col: C.pink, d: 7, skip: 'py' });

  // ---------- neighbours & street, only seen through windows ----------
  const far = (cx, cy, cz, sx, sy, sz, c) => box(cx, cy, cz, sx, sy, sz, { mat: M.conc, col: c, seg: 4 });
  for (let i = 0; i < 17; i++) { const x = -92 + i * 11, h = rr(2.5, 6.4); far(x, h / 2 - 6, 30 + rr(0, 3), 10.4, h + 12, 6, [.20, .17, .15]); }
  far(0, -9, 20, 230, 1, 16, [.12, .11, .10]);
  { let x = 480; while (x < 2190) { const w = rr(46, 90), h = rr(4.5, 9); box(X(x + w / 2), h / 2, Z(86), w * SX, h, .5, { w: 1, d: 5, mat: M.brick, col: [.17, .115, .095], solid: 1, skip: 'ny nz' }); marks.blocks.push({ x: X(x + w / 2), w: w * SX, h }); for (let k = 0; k < 3; k++) for (let f = 0; f < 2; f++) if (R() < .8) marks.street.push([X(x + w * (k + .5) / 3), 1.7 + f * 3]) && box(X(x + w * (k + .5) / 3), 1.7 + f * 3, Z(86) + .26, .95, 1.5, .05, { mat: R() < .6 ? M.screen : M.card, col: R() < .6 ? [.012, .012, .015] : [.10, .065, .04], seg: .8, r: [0, 0, rr(-.03, .03)] }); x += w; } }
  wall(2180, 90, 2180, 224, [], { t: .36, h: 5, mat: M.brick, col: [.36, .24, .19] });

  // ---------- services under the ceiling ----------
  const duct = (x1, y1, x2, y2, h, r, o) => cyl([X(x1), h, Z(y1)], [X(x2), h, Z(y2)], r, { n: 12, seg: .8, ...o });
  duct(500, 402, 940, 402, 3.05, .24); duct(955, 402, 1200, 402, 3.05, .24); cyl([X(1200), 3.05, Z(402)], [X(1236), .5, Z(407)], .24, { n: 12, seg: .5, cap: 1, capCol: C.black }); duct(1330, 402, 1720, 402, 3.05, .24); duct(1735, 402, 2170, 402, 3.05, .24);
  for (let x = 560; x < 2150; x += 58) if (!(x > 1190 && x < 1330)) { duct(x, 402, x, x % 116 < 58 ? 470 : 366, 3.05, .13, { n: 8 }); const y = x % 116 < 58 ? 470 : 366; box(X(x), 2.98, Z(y), .62, .3, .62, { mat: M.ceil, col: C.pink, seg: .7 }); box(X(x), 2.82, Z(y), .78, .03, .78, { mat: M.metal, col: [.13, .15, .16], r: R() < .3 ? [rr(-.4, .4), 0, rr(-.4, .4)] : 0 }); }
  duct(1735, 285, 1890, 285, 2.95, .26); duct(2000, 285, 2120, 285, 2.95, .26); cyl([X(1890), 2.95, Z(285)], [X(1925), 1.0, Z(290)], .26, { n: 12, seg: .5, cap: 1, capCol: C.black });
  duct(670, 300, 750, 300, 2.95, .26); duct(868, 262, 945, 262, 2.95, .26);
  for (const [a, b] of [[500, 1190], [1330, 2170]]) for (let i = 0; i < 2; i++) duct(a, 391 - i * 3, b, 391 - i * 3, 3.32, .045, { n: 6, seg: 1.4 });
  const tray = (x1, x2, y, h) => { for (let x = x1; x < x2; x += 30) if (R() > .06) box(X(x + 15), h, Z(y), 30 * SX - .01, .07, .26, { mat: M.tray, col: C.pink, seg: 1.1, r: R() < .07 ? [0, 0, rr(-.2, .2)] : 0 }); };
  tray(495, 1200, 381, 3.12); tray(1320, 2165, 381, 3.12); tray(1735, 2115, 306, 3.12);
  // hanging cables
  const cable = (p, q, sag, r = .012) => { let a = p; for (let i = 1; i <= 7; i++) { const t = i / 7, b = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t]; cyl(a, b, r, { n: 4, seg: 3, mat: M.metal, col: C.black }); a = b; } };
  for (let i = 0; i < 95; i++) { const x = rr(500, 2150), y = rr(345, 480), h = 3.2; if (R() < .45) { const l = rr(.5, 1.9), ex = rr(-.3, .3), ez = rr(-.3, .3); let p = [X(x), h, Z(y)]; for (let j = 1; j <= 4; j++) { const q = [X(x) + ex * j * j / 16, h - l * j / 4, Z(y) + ez * j * j / 16]; cyl(p, q, .011, { n: 4, seg: 3, mat: M.metal, col: C.black }); p = q; } } else cable([X(x), h, Z(y)], [X(x + rr(20, 60)), h, Z(y + rr(-14, 14))], rr(.25, 1.1)); }

  // ---------- lamps ----------
  const lampKind = {}; let li = 0;
  for (let x = 520; x < 2150; x += 42) { // black cylinder pendants down the corridor
    const st = R(), alive = [0, 5, 9, 14, 19, 23, 28, 33, 37].includes(li), y = 372 + (x > 1094 && x < 1470 ? 16 : x > 1500 && x < 1725 ? 14 : 2); li++;
    if (st < .16 && !alive) { cyl([X(x), .12, Z(y + 6)], [X(x) + .3, .12, Z(y + 9)], .12, { n: 12, col: C.black, mat: M.metal, cap: 1 }); continue; }
    const h = alive ? 2.62 : rr(2.2, 2.65); cable([X(x), 3.12, Z(y)], [X(x), h + .3, Z(y)], 0, .006); cyl([X(x), h, Z(y)], [X(x), h + .3, Z(y)], .12, { n: 14, col: C.black, mat: M.metal, cap: 1, capCol: alive ? [1, .74, .42] : C.black, capMat: alive ? M.glow : M.metal });
    if (alive) { const f = li % 3 == 0; lights.push({ p: [X(x), h - .08, Z(y)], c: [1, .66, .34], i: 5, r: .1, g: f ? 'flick' : 'elec', spot: 1 }); }
  }
  const bar = (x, y, on, tilt = 0, len = 1.6) => { const h = 2.72; box(X(x), h - (tilt ? .35 : 0), Z(y), len, .07, .06, { mat: M.metal, col: C.black, r: [0, 0, tilt], seg: .6 }); box(X(x), h - .042 - (tilt ? .35 : 0), Z(y), len - .06, .012, .045, { mat: on ? M.glow : M.lam, col: on ? [.75, .95, 1] : [.3, .3, .3], r: [0, 0, tilt] }); cable([X(x) - len * .45, 3.4, Z(y)], [X(x) - len * .45, h + (tilt ? -.35 - Math.sin(tilt) * len * .45 : 0), Z(y)], 0, .005); if (!tilt) cable([X(x) + len * .45, 3.4, Z(y)], [X(x) + len * .45, h, Z(y)], 0, .005); if (on) lights.push({ p: [X(x), h - .12, Z(y)], c: [.62, .86, 1], i: 4.2, r: .3, g: on == 2 ? 'flick' : 'elec', spot: 1 }); };
  for (const [x, y, on, t] of [[690, 440, 0, 0], [750, 470, 0, .5], [1150, 445, 0, .42], [1185, 470, 0, 0], [1345, 440, 2, 0], [1370, 480, 0, -.45], [1460, 450, 0, 0], [1520, 470, 1, 0], [1640, 450, 0, .5], [1930, 450, 0, 0], [2040, 470, 2, 0], [1790, 270, 0, 0], [1850, 250, 0, .4], [2060, 250, 1, 0], [2060, 290, 0, -.5], [1760, 340, 0, 0], [700, 260, 0, .4], [900, 290, 2, 0], [1005, 290, 1, 0], [210, 250, 0, .4], [250, 440, 1, 0], [525, 460, 0, .4]]) bar(x, y, on, t);
  // red emergency beacons
  const beacon = (x, y, h, i = 2.4) => { cyl([X(x), h, Z(y)], [X(x), h + .12, Z(y)], .07, { n: 10, mat: M.glow, col: [1, .06, .03], cap: 1 }); lights.push({ p: [X(x), h - .06, Z(y)], c: [1, .07, .035], i, r: .08, g: 'elec' }); };
  beacon(1432, 398, 2.9); beacon(1590, 296, 2.9, 3); beacon(1229, 340, 2.9, 2.6); beacon(1450, 190, 2.8, 2.2); beacon(2150, 380, 2.9, 2.2); beacon(365, 330, 2.9, 2.6); beacon(985, 430, 2.9, 2.2); beacon(1002, 262, 2.8);

  // ---------- fires ----------
  const fire = (x, y, s, i) => { fires.push({ p: [X(x), 0, Z(y)], s }); lights.push({ p: [X(x), .45 * s + .2, Z(y)], c: [1, .42, .12], i, r: .25, g: 'fire' }); smoke.push({ p: [X(x), 1.7, Z(y)], s: 2.2, a: .5, up: 1 }, { p: [X(x) + .4, 2.8, Z(y) - .3], s: 3, a: .45, up: 1 }); };
  const barrel = (x, y) => { cyl([X(x), 0, Z(y)], [X(x), .88, Z(y)], .29, { n: 14, seg: .3, mat: M.metal, col: C.rust }); cyl([X(x), .1, Z(y)], [X(x), .8, Z(y)], .27, { n: 10, seg: .3, mat: M.metal, col: [.05, .03, .02] }); colliders.push({ x: X(x), z: Z(y), hx: .3, hz: .3, r: 0, y0: 0, y1: .9 }); fires.push({ p: [X(x), .72, Z(y)], s: .75 }); lights.push({ p: [X(x), 1.22, Z(y)], c: [1, .42, .12], i: 6, r: .16, g: 'fire' }); smoke.push({ p: [X(x), 2.4, Z(y)], s: 1.8, a: .4, up: 1 }); };
  barrel(842, 356); barrel(1700, 200); barrel(1262, 292); barrel(2150, 440); barrel(455, 385);
  fire(905, 246, 1.1, 8); fire(1650, 484, 1, 7); fire(1190, 300, .9, 6);

  // ---------- furniture ----------
  const solid = (x, z, hx, hz, r, h) => colliders.push({ x, z, hx, hz, r, y0: 0, y1: h });
  function at(x, y, z, a) { const c = Math.cos(a), s = Math.sin(a), p = (dx, dy, dz) => [x + c * dx + s * dz, y + dy, z - s * dx + c * dz]; return Object.assign((dx, dy, dz, sx, sy, sz, o = {}) => (o.rad ? rbox : box)(...p(dx, dy, dz), sx, sy, sz, { ...o, r: [o.rx || 0, a + (o.ry || 0), o.rz || 0] }), { p }); } // p: the same place as a world point, for round things
  function monitor(b, dx, dz, back) { if (R() < .25) return; const t = R() < .3, y = .74, show = (at, turn) => { marks.monitors.push({ b, at, turn, up: !t }); b(...at, .58, .34, .03, { mat: M.screen, col: C.black, ...turn }); }; b(dx, y + .01, dz, .22, .02, .18, { mat: M.trim, col: C.black }); if (t) show([dx, y + .05, dz + .1 * back], { rx: 1.45 * back, ry: rr(-.4, .4) }); else { b(dx, y + .14, dz + .03 * back, .04, .26, .03, { mat: M.trim, col: C.black }); show([dx, y + .33, dz], { ry: rr(-.35, .35), rz: R() < .2 ? rr(-.15, .15) : 0 }); } }
  function desk(px, py, a, o = {}) { // one 1.6 x 0.8 desk, long side along local x
    const x = X(px), z = Z(py);
    if (o.flip) { const b = at(x, 0, z, a), t = rr(-.08, .08); marks.flips.push({ b, t }); b(0, .41, 0, 1.6, .8, .035, { mat: M.lam, col: C.lam, seg: .45, rx: t }); for (const s of [-1, 1]) { b(s * .68, .42, .36, .05, .05, .7, { mat: M.trim, col: C.black }); b(s * .68, .42, .7, .05, .74, .05, { mat: M.trim, col: C.black }); } solid(x, z, .8, .12, a, .85); return; }
    const b = at(x, 0, z, a), tilt = o.tilt || 0; b(0, .72 - Math.abs(tilt) * .6, 0, 1.6, .03, .8, { mat: M.lam, col: C.lam, seg: .4, rz: tilt });
    for (const s of [-1, 1]) if (!(tilt && s * tilt < 0)) { b(s * .68, .35, 0, .06, .7, .05, { mat: M.trim, col: C.black, seg: .4 }); b(s * .68, .025, 0, .06, .04, .7, { mat: M.trim, col: C.black }); }
    b(0, .6, .3, 1.3, .06, .04, { mat: M.trim, col: C.black });
    if (tilt) marks.tilts.push({ b, tilt }); if (!tilt) marks.desks.push(b); if (!tilt) { monitor(b, -.35 + rr(-.1, .1), .12, 1); if (R() < .5) monitor(b, .38, .12, 1); if (R() < .6) { const kx = rr(-.5, .5), ry = rr(-.5, .5); marks.keyboards.push({ b, x: kx, ry }); b(kx, .75, -.2, .42, .02, .14, { mat: M.lam, col: [.08, .08, .08], ry }); } for (let i = 0; i < 3; i++) if (R() < .7) b(rr(-.7, .7), .742, rr(-.3, .3), .21, .003, .29, { mat: M.card, col: shade(C.paper, .6, 1), ry: rr(0, 3) }); if (R() < .4) { const mx = rr(-.6, .6), mz = rr(-.2, .1); cyl(b.p(mx, .736, mz), b.p(mx, .836, mz), .036, { n: 7, r2: .042, cap: 1, mat: M.lam, col: pick([C.red, C.lam, C.teal]) }); R(); R(); /* the box that was here took two */ } }
    if (R() < .8) { const c = R() < .4; chunk(x + rr(-.6, .6), .76, z + rr(-.3, .3), c ? .16 : .07); } solid(x, z, .8, .4, a, .75);
  }
  function chair(px, py, a, down) {
    const x = X(px), z = Z(py), F = { mat: M.fabric, col: [.075, .075, .082] }, K = { mat: M.trim, col: C.black };
    const base = (b, y, tip) => { for (let i = 0; i < 5; i++) { const t = i * 1.257 + .3, X1 = Math.cos(t), Z1 = Math.sin(t); if (tip) { b(X1 * .15, .3 + Z1 * .15, .52, .32, .035, .045, { ...K, rz: t }); b(X1 * .3, .3 + Z1 * .3, .55, .06, .06, .03, { ...K, rad: .025, n: 2 }); } else { b(X1 * .15, y, Z1 * .15, .32, .03, .045, { ...K, ry: -t, rz: -.12 }); b(X1 * .3, .032, Z1 * .3, .03, .06, .06, { ...K, rad: .014, n: 2, ry: -t }); } } };
    if (down) { const b = at(x, 0, z, a); marks.chairs.push({ b, down }); b(0, .28, 0, .5, .5, .09, { ...F, rx: .1, rad: .04 }); b(0, .1, -.38, .47, .06, .62, { ...F, rx: -.1, rad: .028 }); b(0, .3, .28, .055, .055, .5, K); base(b, 0, 1); return; }
    const b = at(x, 0, z, a); marks.chairs.push({ b }); b(0, .48, 0, .5, .09, .49, { ...F, rad: .042 }); b(0, .875, .25, .46, .6, .055, { ...F, rx: .12, rad: .026, bend: -.5, n: 4 }); b(0, 1.26, .285, .29, .14, .06, { ...F, rad: .028, bend: -.4 }); b(0, .62, .275, .07, .36, .03, { ...K, rx: .12 }); b(0, .27, 0, .05, .36, .05, K); for (const s of [-1, 1]) { b(s * .29, .67, .03, .06, .03, .27, { ...K, rad: .014, n: 2 }); b(s * .285, .57, .07, .025, .2, .04, K); b(s * .24, .47, .07, .1, .02, .04, K); } base(b, .1);
  }
  // desk clusters laid out as on the plan: columns of back-to-back desks
  function cluster(px, ys, o = {}) { for (const y of ys) for (const s of [-1, 1]) { const u = R(), g = o.keep && o.keep(px + s * 6, y); if (g) continue; if (u < .1) { desk(px + s * (8 + rr(0, 5)), y + rr(-4, 4), rr(0, 6.28), { flip: 1 }); } else if (u < .2) desk(px + s * 6, y, Math.PI / 2 * -s, { tilt: pick([-.42, .42]) }); else if (u < .93) desk(px + s * 6 + rr(-.6, .6), y + rr(-1, 1), Math.PI / 2 * -s + (R() < .25 ? rr(-.25, .25) : 0)); if (R() < .82) chair(px + s * rr(17, 23), y + rr(-5, 5), Math.PI / 2 * s + rr(-1, 1), R() < .3); } for (let i = 0; i + 1 < ys.length; i++) if (R() < .6) { const z = Z((ys[i] + ys[i + 1]) / 2), t = rr(-.08, .08); marks.screens.push(Object.assign(at(X(px), 0, z, 0), { t })); box(X(px), .98, z, .04, .42, 1.5, { mat: M.fabric, col: C.sage, seg: .5, r: [0, 0, t] }); } }
  cluster(691, [430, 480]); cluster(757, [441, 487]);
  cluster(1147, [440, 480]); cluster(1215, [433, 480], { keep: (x, y) => y > 470 && x > 1215 }); cluster(1299, [440, 484]); cluster(1367, [440, 480]);
  cluster(1449, [441, 487]); cluster(1523, [444, 485]);
  cluster(1929, [440, 480]); cluster(1995, [434, 464]); cluster(2055, [433, 480]);
  cluster(1770, [252, 290]); cluster(1837, [262, 300]); cluster(1995, [262, 296]); cluster(2070, [252, 290]);
  // meeting rooms: table + chairs, some thrown about
  function meeting(x, y, w, d, n) { marks.tables.push({ b: at(X(x), 0, Z(y), 0), w, d, y: .75, meet: 1 }); box(X(x), .73, Z(y), w, .04, d, { mat: M.lam, col: C.lam, seg: .4 }); for (const s of [-1, 1]) { box(X(x) + s * (w / 2 - .1), .36, Z(y), .06, .7, d * .8, { mat: M.trim, col: C.black, seg: .4 }); } solid(X(x), Z(y), w / 2, d / 2, 0, .75); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; chair(x + ((i / 2 | 0) - n / 4 + .5) * 14, y + s * (d / 2 / SZ + 6 + rr(0, 5)), s > 0 ? rr(-.5, .5) : Math.PI + rr(-.5, .5), R() < .35); } }
  meeting(1640, 442, 4.2, 1.3, 10); meeting(1770, 446, 1.8, 1.1, 4); meeting(524, 446, 2, 1, 4); meeting(605, 440, 1.8, 1, 4); meeting(1552, 346, 2.4, .9, 4); meeting(1684, 346, 2.4, .9, 4); meeting(916, 432, 1.3, .8, 2); meeting(990, 432, 1.3, .8, 2); meeting(1318, 346, 2.4, .9, 4);
  // canteen: long tables, counter, fridges
  for (const [x, y, a] of [[700, 285, 0], [740, 258, .15], [900, 300, .1], [770, 322, -.1]]) { const b = at(X(x), 0, Z(y), a); marks.tables.push({ b, w: 1.8, d: .8, y: .75 }); b(0, .73, 0, 1.8, .04, .8, { mat: M.lam, col: C.lam, seg: .4 }); b(0, .36, 0, .1, .7, .5, { mat: M.metal, col: C.black }); solid(X(x), Z(y), .9, .4, a, .75); for (let i = 0; i < 3; i++) chair(x + rr(-14, 14), y + pick([-11, 11]), rr(0, 6), R() < .5); }
  marks.counters.push(at(X(930), 0, Z(262), 0)); box(X(930), .55, Z(262), .8, 1.1, 2.4, { mat: M.lam, col: [.45, .44, .42], solid: 1, seg: .5 }); box(X(1040), .5, Z(268), 1.2, 1, .7, { mat: M.metal, col: C.steel, solid: 1, seg: .5 }); marks.cabinets.push({ b: at(X(1040), 0, Z(268), 0), sx: 1.2, sy: 1, sz: .7, col: C.steel, bare: 1 }); for (let i = 0; i < 3; i++) marks.cabinets.push({ b: at(X(965 + i * 13), 0, Z(312), i == 2 ? .3 : 0), sx: .85, sy: 2, sz: .75, col: C.steel, n: 1, bare: 1, faces: [-1] }); for (let i = 0; i < 3; i++) box(X(965 + i * 13), 1, Z(312), .85, 2, .75, { mat: M.metal, col: C.steel.map(e => e * 1.2), solid: 1, seg: .5, r: i == 2 ? [0, .3, 0] : 0 });
  const vend = (x, y, a, fall) => { const b = at(X(x), 0, Z(y), a); if (fall) { marks.fallen.push(b); b(0, .42, 0, 1.9, .84, .9, { mat: M.metal, col: C.red, seg: .5 }); b(.1, .85, 0, 1.4, .02, .7, { mat: M.screen, col: C.black, seg: .5 }); solid(X(x), Z(y), .95, .45, a, .85); } else { marks.vends.push(b); b(0, .95, 0, .95, 1.9, .8, { mat: M.metal, col: C.red, seg: .5 }); b(-.1, 1.1, -.41, .6, 1.3, .02, { mat: M.screen, col: C.black, seg: .5 }); solid(X(x), Z(y), .48, .4, a, 1.9); } };
  vend(1046, 338, 0); vend(1008, 372, .5, 1);
  // poufs (red and grey, from the photos)
  for (const [x, y, c] of [[1118, 398, 'red'], [1132, 403, 'grey'], [1392, 402, 'grey'], [812, 402, 'red'], [668, 392, 'grey'], [1900, 398, 'red'], [1745, 398, 'grey'], [830, 440, 'red'], [1050, 420, 'grey'], [470, 398, 'red'], [220, 230, 'red'], [240, 215, 'grey'], [1610, 398, 'red'], [2130, 398, 'grey']]) { const down = R() < .3; marks.poufs.push({ p: down ? [X(x), .23, Z(y)] : [X(x), 0, Z(y)], q: down ? [X(x) + .4, .23, Z(y) + .12] : [X(x), .45, Z(y)], col: C[c] }); if (down) cyl([X(x), .23, Z(y)], [X(x) + .4, .23, Z(y) + .12], .23, { n: 18, mat: M.fabric, col: C[c], cap: 1 }); else { cyl([X(x), 0, Z(y)], [X(x), .45, Z(y)], .23, { n: 18, seg: .2, mat: M.fabric, col: C[c], cap: 1 }); solid(X(x), Z(y), .2, .2, 0, .45); } }
  const sofa = (x, y, a) => { const b = at(X(x), 0, Z(y), a), F = { mat: M.fabric, col: [.24, .15, .13], rad: .09, n: 4 }; marks.sofas.push(b); b(0, .22, 0, 1.9, .4, .85, F); b(0, .55, .36, 1.9, .5, .2, F); for (const s of [-1, 1]) b(s * .92, .42, 0, .16, .5, .85, F); solid(X(x), Z(y), .95, .45, a, .8); };
  sofa(838, 433, Math.PI); sofa(828, 484, 0); sofa(858, 465, -1.5); sofa(1072, 450, .9); sofa(1062, 484, 2.6); sofa(2140, 420, Math.PI); sofa(2130, 485, 0); sofa(195, 222, .1); sofa(165, 208, 1.5);
  // plants, long dead
  // a dry leaf that hangs from p: bent along its length and folded along the middle. As many points as a box, and like box() it takes two random numbers
  function leaf(p, len, wide, col, r) {
    const m = rot(...r), u0 = R() * 7, v0 = R() * 7, W = [.22, 1, .72, .06], D = [0, .05, .16, .34], at = (i, j) => [(i - 1) * wide / 2 * W[j], -len * j / 3 * (1 - D[j] * .3), len * D[j] + Math.abs(i - 1) * wide * W[j] * .22];
    for (const s of [1, -1]) {
      const b = props.pos.length / 3;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
        const q = at(i, j), a = at(i, Math.max(0, j - 1)), c = at(i, Math.min(3, j + 1)), T = [0, 1, 2].map(k => a[k] - c[k]), side = (i - 1) * .4, n = [-side, -T[2], T[1]], l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]), N = ap(m, ...n.map(e => e / l * s)), w = ap(m, ...q).map((e, k) => e + p[k] + N[k] * .0008);
        props.pos.push(...w); props.nor.push(...N); props.col.push(...col.map(e => e * (i == 1 ? 1.25 : 1) * (1 - j * .1))); props.mat.push(M.leaf); props.uv.push(u0 + q[0], v0 + q[1]); props.bake.push(...w.map((e, k) => e + N[k] * .014));
      }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const a = b + j * 3 + i, d = a + 3; s > 0 ? props.idx.push(a, d, d + 1, a, d + 1, a + 1) : props.idx.push(a, d + 1, d, a, a + 1, d + 1); }
    }
  }
  const plant = (x, y, s = 1) => { const stems = []; marks.plants.push({ p: [X(x), 0, Z(y)], s, stems }); cyl([X(x), 0, Z(y)], [X(x), .5 * s, Z(y)], .2 * s, { r2: .26 * s, n: 12, mat: M.conc, col: [.22, .21, .2], cap: 1, capCol: [.05, .04, .03] }); solid(X(x), Z(y), .22, .22, 0, .5); for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), l = rr(.6, 1.5) * s, e = [X(x) + Math.cos(a) * l * .45, .5 * s + l * .8, Z(y) + Math.sin(a) * l * .45]; cyl([X(x), .45 * s, Z(y)], e, .012, { n: 4, seg: 2, mat: M.leaf, col: [.14, .10, .06], r2: .004 }); stems.push(e); for (let j = 0; j < 4; j++) if (R() < .7) { const t = rr(.5, 1), p = [0, 1, 2].map(k => [X(x), .45 * s, Z(y)][k] * (1 - t) + e[k] * t); leaf(p, .27, .085, pick([[.16, .12, .05], [.12, .13, .06], [.2, .13, .06]]), [rr(-.8, .8), rr(0, 6), rr(-.8, .8)]); } } };
  for (const [x, y] of [[875, 380], [872, 394], [1090, 432], [345, 398], [394, 402], [445, 442], [690, 392], [1808, 402], [2168, 395], [1101, 455], [1101, 470], [1101, 485], [800, 445], [800, 470], [560, 190], [680, 180], [1100, 270], [1640, 170], [1900, 180], [2100, 190]]) plant(x, y, rr(.8, 1.25));
  // lockers, racks, shelves as full-height cover
  const block = (x, y, sx, sy, sz, a, col, mat = M.metal) => { if (mat == M.card) marks.piles.push({ b: at(X(x), 0, Z(y), a), sx, sy, sz }); if (mat == M.metal && sz < .6) marks.cabinets.push({ b: at(X(x), 0, Z(y), a), sx, sy, sz, col }); box(X(x), sy / 2, Z(y), sx, sy, sz, { mat, col, solid: 1, seg: .5, r: [0, a, 0] }); };
  for (const [x, y, a] of [[1424, 334, 0], [1424, 350, 0], [1444, 364, .3]]) { marks.racks.push(at(X(x), 0, Z(y), a)); block(x, y, .7, 2.1, .95, a, [.05, .055, .06]); for (let i = 0; i < 7; i++) box(X(x) + .36, .3 + i * .26, Z(y), .02, .16, .8, { mat: M.screen, col: [.07, .075, .08], r: [0, a, 0] }); }
  block(1540, 404, 1.8, 1.9, .45, 0, [.10, .12, .13]); block(1672, 383, 1.6, 1.7, .45, 0, [.28, .27, .25]); block(1856, 392, 1.5, 1.9, .5, .3, [.12, .15, .15]); block(740, 366, 1.7, 1.25, .6, -.1, [.3, .28, .25], M.card); block(610, 378, 1.5, 1.8, .5, .35, [.12, .14, .14]); block(1310, 381, 1.5, 1.8, .5, 0, [.13, .15, .15]); block(1970, 352, 1.8, 1.2, .7, .4, [.3, .28, .26], M.card); block(1850, 340, 1.3, 1.9, .5, -.2, [.12, .14, .15]);
  // sandbags and overturned desks at the sites
  const bags = (x, y, a, n, h) => { const c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < h; j++) for (let i = 0; i < n - (j % 2); i++) { const u = (i - (n - 1) / 2 + (j % 2) * .5) * .52; sack(X(x) + c * u, .1 + j * .182, Z(y) - s * u, .50, .172, .33, { rad: .085, n: 4, bo: .06, puff: .028, mat: M.fabric, col: shade([.46, .39, .28], .75, 1.1), r: [rr(-.06, .06), a + rr(-.12, .12), rr(-.06, .06)] }); } solid(X(x), Z(y), n * .26, .17, a, h * .19); };
  bags(765, 292, .3, 5, 5); bags(868, 288, -1.2, 5, 5); bags(1240, 432, .1, 5, 5); bags(1275, 494, .5, 4, 4); bags(1180, 452, 1.4, 4, 5); bags(1085, 352, 1.5, 4, 5); bags(545, 366, 1.3, 5, 5); bags(1780, 366, 1.5, 5, 5); bags(2064, 356, 1.4, 5, 5); bags(1330, 250, .4, 6, 5); bags(1200, 220, 1.2, 5, 5); bags(840, 170, 1.4, 6, 5); bags(1650, 130, 1.5, 5, 5); bags(1900, 160, 1.3, 6, 5); bags(1010, 180, .2, 5, 5);
  for (const [x, y, a] of [[815, 312, .5], [1205, 452, 1.2], [1322, 455, 1.7], [905, 350, 1.4], [1930, 360, 1.8], [720, 386, 1.7], [2010, 325, .4]]) desk(x, y, a, { flip: 1 });
  // containers dropped on the terrace: they break the long sightline into three fights
  const cont = (x, y, a, col) => { const b = at(X(x), 0, Z(y), a); marks.conts.push({ b, col }); b(0, 1.32, 0, 2.4, 2.5, 6, { mat: M.corr, col, seg: .55 }); for (const s of [-1, 1]) for (const t of [-1, 1]) b(s * 1.17, 1.32, t * 2.97, .12, 2.6, .12, { mat: M.corr, col: col.map(e => e * .7), seg: .9 }); for (let i = 0; i < 4; i++) b(-.9 + i * .6, 1.3, 3.03, .04, 2.3, .04, { mat: M.metal, col: C.steel }); solid(X(x), Z(y), 1.22, 3.02, a, 2.6); };
  cont(600, 121, .05, [.20, .055, .04]); cont(760, 181, -.04, [.06, .12, .14]); cont(935, 121, .08, [.22, .15, .05]); cont(1120, 275, 0, [.06, .12, .14]); cont(1155, 121, -.1, [.20, .055, .04]); cont(1290, 215, .5, [.16, .16, .15]); cont(1395, 121, .04, [.06, .12, .14]); cont(1600, 120, -.05, [.22, .15, .05]); cont(1742, 180, .03, [.20, .055, .04]); cont(1880, 121, .06, [.16, .16, .15]); cont(2010, 180, -.03, [.06, .12, .14]);
  // boxes and crates
  for (const [x, y] of [[665, 372], [980, 344], [1070, 330], [1194, 330], [1713, 300], [2100, 350], [450, 480], [430, 470], [1760, 480], [960, 285], [580, 350], [2150, 250], [1225, 170], [1480, 125], [2040, 130], [690, 130]]) for (let i = 0; i < 4; i++) { const s = rr(.35, .6), xx = X(x) + (i % 2) * .62 + rr(-.08, .08), zz = Z(y) + (i > 1 ? 0 : .55) * (i < 3 ? 1 : 0), up = i == 3; const col = shade(C.card, .7, 1.1), ry = rr(-.3, .3); marks.cartons.push({ b: at(xx, s * .4 + (up ? .5 : 0), zz, ry), s, col }); box(xx, s * .4 + (up ? .5 : 0), zz, s * 1.15, s * .8, s, { mat: M.card, col, r: [0, ry, 0], seg: .4 }); if (!up) solid(xx, zz, s * .55, s * .5, 0, s * .8); }
  // stepladder in the corridor, as on the day of the photo
  { const b = at(X(690), 0, Z(360), .5), w = { mat: M.card, col: [.40, .27, .13], seg: .6 }; for (const s of [-1, 1]) { b(s * .27, .95, .32, .05, 2, .04, { ...w, rx: -.3, rz: s * .05 }); b(s * .27, .95, -.32, .05, 2, .04, { ...w, rx: .3, rz: s * .05 }); } for (let i = 1; i < 7; i++) b(0, i * .27, .6 - i * .085, .54 - i * .01, .03, .06, w); solid(X(690), Z(360), .3, .5, .5, 1.9); }
  // the logo wall by the west lifts: corrugated steel with a lit ring
  { const x0 = 412, y0 = 330, z = Z(318) + .0; box(X(450), 1.45, Z(300), 4.6, 2.9, .12, { w: 1, mat: M.plaster, col: C.wall, skip: 'ny', solid: 1 }); box(X(450), 1.42, Z(300) + .17, 4.4, 2.6, .06, { mat: M.corr, col: [.25, .27, .29], seg: .4 }); decals.push({ t: 'logo', o: [X(450) - 1.15, .27, Z(300) + .215], U: [2.3, 0, 0], V: [0, 2.3, 0], n: [0, 0, 1] }); lights.push({ p: [X(450) - 2.2, 1.4, Z(300) + .5], c: [1, .75, .48], i: 1.6, r: .2, g: 'flick' }); }

  // ---------- collapse: slabs, rubble, rebar ----------
  function rubble(px, py, r, h, n, core = 0) { if (!core) { h *= .45; r *= .85; n = Math.round(n * .6); } const x = X(px), z = Z(py); for (let i = 0; i < n; i++) { const a = rr(0, 6.28), d = Math.sqrt(R()) * r, top = h * Math.max(0, 1 - d / r), s = rr(.08, .5) * (1 - .4 * d / r); chunk(x + Math.cos(a) * d, top * rr(.5, 1) + s * .15, z + Math.sin(a) * d, s, R() < .22 ? M.brick : R() < .1 ? M.ceil : M.conc); } for (let i = 0; i < 6; i++) { const a = rr(0, 6.28), p = [x + rr(-.5, .5) * r, h * .5, z + rr(-.5, .5) * r]; cyl(p, [p[0] + Math.cos(a) * .6, p[1] + rr(.3, .9), p[2] + Math.sin(a) * .6], .009, { n: 4, seg: 2, mat: M.metal, col: C.rust }); } if (core) solid(x, z, core, core, .4, .95); }
  const lean = (px, py, sx, sz, h, r) => { box(X(px), h, Z(py), sx, .24, sz, { mat: M.conc, col: C.conc, r, seg: .5 }); box(X(px), h - .14, Z(py), sx * .98, .03, sz * .98, { mat: M.ceil, col: C.pink, r, seg: .5 }); };
  rubble(808, 272, 2.1, 1.1, 130, 1); lean(822, 262, 3.2, 2.2, 1.65, [.1, .3, .62]); rubble(1250, 455, 2, 1, 120, 1); lean(1266, 446, 2.6, 2.8, 1.5, [.75, .2, .1]); rubble(1945, 304, 2, 1, 110, 1); lean(1958, 290, 2.6, 2.2, 1.6, [.2, .5, -.7]); rubble(1062, 456, 1.7, .6, 80); rubble(1489, 352, 1.1, .3, 60); rubble(258, 340, 2.2, .7, 110);
  rubble(1138, 350, 1.8, 1.5, 110); rubble(1000, 215, 2.2, 1, 110); rubble(1335, 130, 1.8, .9, 90); rubble(1610, 235, 2, .9, 90); rubble(690, 130, 2, .9, 90); rubble(1800, 140, 2.2, 1, 100); rubble(2090, 150, 2, .8, 90); rubble(445, 130, 2.4, 1.6, 120); rubble(300, 480, 1.8, .7, 80); rubble(1365, 292, 1.6, .8, 70);
  for (const [x, y, q, h, n] of [[520, 330, 1, .3, 40], [650, 398, 1.1, .35, 45], [880, 330, 1.2, .4, 50], [1010, 398, 1, .3, 40], [1175, 384, .9, .3, 40], [1240, 392, 1, .25, 35], [1350, 386, .9, .3, 40], [1530, 386, .9, .3, 40], [1700, 390, 1, .35, 45], [1830, 330, 1.3, .45, 55], [2020, 395, 1.2, .35, 45], [2105, 340, 1.1, .4, 45], [1160, 500, 1.2, .35, 45], [1395, 495, 1, .4, 45], [1580, 425, 1, .35, 40], [1720, 500, 1.1, .4, 45], [690, 325, 1, .3, 40], [930, 320, .8, .3, 30], [1200, 230, 1.6, .5, 60], [900, 120, 1.7, .5, 60], [1500, 130, 1.4, .5, 50], [1950, 120, 1.8, .5, 60]]) rubble(x, y, q, h, n);
  smoke.push({ p: [X(808), 1.4, Z(272)], s: 3.4, a: .14 }, { p: [X(1250), 1.4, Z(455)], s: 3.2, a: .14 }, { p: [X(1945), 1.4, Z(304)], s: 3.2, a: .14 });

  rebar();
  // litter everywhere: chips, panels, paper, cans, glass
  const zones = [[330, 320, 2175, 405, 1.7], [405, 415, 2175, 505, 1.15], [180, 170, 322, 505, .8], [665, 230, 945, 335, 1.3], [952, 250, 1055, 316, 1.2], [1420, 156, 1556, 316, 1.1], [1560, 275, 1722, 316, 1.3], [1728, 228, 2120, 330, 1.1], [495, 100, 2175, 222, .55], [1062, 225, 1400, 316, 1]];
  for (const [x1, y1, x2, y2, d] of zones) { const n = Math.round((x2 - x1) * (y2 - y1) * SX * SZ * d * .72); for (let i = 0; i < n; i++) { const x = X(rr(x1, x2)), z = Z(rr(y1, y2)), k = R(); if (k < .46) { const s = .03 + R() * R() * R() * .42; chunk(x, s * .22, z, s, pick([M.conc, M.conc, M.plaster, M.brick])); } else if (k < .78) box(x, .006 + R() * .012, z, .21, .002, .297, { mat: M.card, col: shade(C.paper, .55, 1), r: [rr(-.05, .05), rr(0, 6.28), rr(-.05, .05)], skip: 'ny px nx pz nz' }); else if (k < .86) box(x, .03 + R() * .03, z, rr(.3, .7), .02, rr(.25, .6), { mat: M.ceil, col: shade(C.pink, .8, 1.1), r: [rr(-.12, .12), rr(0, 6), rr(-.12, .12)] }); else if (k < .93) { const a = rr(0, 6.28); cyl([x, .035, z], [x + Math.cos(a) * .12, .035, z + Math.sin(a) * .12], .033, { n: 7, mat: M.metal, col: pick([C.red, C.steel, C.teal]), cap: 1 }); } else box(x, .03, z, rr(.5, 1.4), .03, rr(.05, .12), { mat: M.card, col: [.25, .17, .10], r: [0, rr(0, 6), rr(-.03, .03)] }); } }

  // ---------- signs, stencils ----------
  const sign = (t, x, y, z, w, h, face, o = {}) => { const e = .012; const q = { e: [[0, 0, -w], [1, 0, 0]], w: [[0, 0, w], [-1, 0, 0]], s: [[w, 0, 0], [0, 0, 1]], n: [[-w, 0, 0], [0, 0, -1]] }[face]; const U = q[0], n = q[1]; decals.push({ t, o: [x - U[0] / 2 + n[0] * e, y - h / 2, z - U[2] / 2 + n[2] * e], U, V: [0, h, 0], n, ...o }); };
  const names = [['HELIX', 1192, 'n'], ['FLUX', 0], ['CURIE', 0]];
  sign('NEUMANN', X(1573), 3.1, Z(411) - .08, 1.5, .34, 'n'); sign('ATTENBOROUGH', X(1770), 3.1, Z(411) - .08, 2.1, .34, 'n'); sign('SEMMELWEIS', X(1552), 3.1, Z(378) + .08, 1.9, .34, 's'); sign('SCHRÖDINGER', X(1682), 3.1, Z(378) + .08, 1.9, .34, 's'); sign('HAWKING', X(1617), 3.1, Z(378) + .08, 1.3, .34, 's'); sign('EMPIRE', X(1139), 3.1, Z(375) + .08, 1.3, .34, 's'); sign('HELIX', X(1229), 3.1, Z(375) + .08, 1.3, .34, 's'); sign('FLUX', X(1319), 3.1, Z(375) + .08, 1.1, .34, 's'); sign('CURIE', X(1384), 3.1, Z(375) + .08, 1.1, .34, 's'); sign('RUBIK', X(915), 2.2, Z(410) - .1, 1.4, .38, 'n'); sign('DIJKSTRA', X(985), 2.2, Z(410) - .1, 1.7, .38, 'n'); sign('TURING', X(605), 3.1, Z(411) - .08, 1.3, .34, 'n'); sign('SERVER', X(1433), 2.2, Z(376) + .1, 1.4, .38, 's'); sign('CANTEEN', X(845), 2.6, Z(320) + .1, 1.7, .42, 's');
  sign('siteA', X(935), 1.75, Z(320) - .1, 1.5, 1.5, 'n'); sign('siteB', X(1407) - .1, 2.1, Z(422) + .35, 1.3, 1.3, 'w'); sign('arrowA', X(948) + .1, 1.9, Z(386), 1.3, .9, 'e'); sign('arrowB', X(1463) + .1, 2, Z(328), .9, .7, 'e'); sign('graf1', X(1086) + .1, 1.6, Z(381.5), 1, .7, 'e'); sign('graf2', X(1665), 1.7, Z(320) - .1, 2.6, 1.3, 'n'); sign('graf3', X(985), 1.2, Z(410) - .1, 2.6, .8, 'n');
  decals.push({ t: 'floorA', o: [X(765), .006, Z(330)], U: [2, 0, 0], V: [0, 0, -2], n: [0, 1, 0] }, { t: 'floorB', o: [X(1218), .006, Z(505)], U: [2, 0, 0], V: [0, 0, -2], n: [0, 1, 0] });
  const exit = (x, y, face) => { const ns = face == 'e' || face == 'w'; box(X(x), 2.62, Z(y), ns ? .05 : .5, .24, ns ? .5 : .05, { mat: M.metal, col: [.2, .2, .2] }); for (const f of ns ? ['e', 'w'] : ['n', 's']) sign('exit', X(x) + (f == 'e' ? .025 : f == 'w' ? -.025 : 0), 2.62, Z(y) + (f == 's' ? .025 : f == 'n' ? -.025 : 0), .48, .22, f, { glow: 1 }); lights.push({ p: [X(x) + (ns ? .18 : 0), 2.5, Z(y) + (ns ? 0 : .18)], c: [.10, 1, .38], i: .75, r: .1, g: 'elec' }, { p: [X(x) - (ns ? .18 : 0), 2.5, Z(y) - (ns ? 0 : .18)], c: [.10, 1, .38], i: .75, r: .1, g: 'elec' }); };
  exit(1100, 390, 'e'); exit(1486, 384, 'e'); exit(1742, 386, 'e'); exit(660, 372, 'e'); exit(2108, 372, 'e'); exit(960, 345, 'e');
  // elevator doors
  for (const [x, y] of [[356, 270], [386, 270], [1593, 272], [1637, 272]]) for (const s of [-1, 1]) box(X(x) + s * .4 + (x == 1637 ? s * .24 : 0), 1.1, Z(y) - .06, .74, 2.2, .05, { mat: M.metal, col: C.steel, seg: .5, r: x == 1637 && s > 0 ? [0, 0, .05] : 0, solid: 1 });
  for (const [x1, y1, x2, y2] of [[1570, 250, 1660, 250]]) wall(x1, y1, x2, y2, [], { mat: M.conc, col: [.12, .12, .12], bare: 1 });
  // toilets stalls
  for (const x of [1430, 1452, 1474, 1505, 1530]) { box(X(x), 1.05, Z(168), .03, 1.9, 1.5, { mat: M.lam, col: [.36, .38, .36], seg: .6, solid: 1, r: [0, 0, R() < .4 ? .12 : 0] }); }

  // roof light wells: cold sky falling through each hole
  for (const [x1, y1, x2, y2] of [[765, 248, 850, 295], [1212, 430, 1292, 476], [1912, 275, 1978, 332], [1040, 436, 1080, 474], [232, 306, 284, 374], [1480, 334, 1498, 368]]) { shafts.push({ o: [X(x1), 3.6, Z(y1)], U: [(x2 - x1) * SX, 0, 0], V: [0, 0, (y2 - y1) * SZ], D: [.06, -1, -.12], L: 3.7, k: 2 }); }
  // drifting haze through the corridor and rooms
  for (let i = 0; i < 70; i++) { const c = R() < .6; smoke.push({ p: [X(rr(500, 2150)), rr(.3, 1.9), Z(c ? rr(345, 402) : rr(415, 500))], s: rr(2, 3.8), a: rr(.10, .24) }); }
  for (let i = 0; i < 22; i++) smoke.push({ p: [X(rr(520, 2150)), rr(.4, 2.2), Z(rr(110, 220))], s: rr(3, 5), a: rr(.12, .26) });

  const pools = [[808, 296, 4.2], [1228, 440, 4.6], [1945, 335, 4.4], [1060, 440, 2.8], [1489, 352, 2], [258, 340, 4], [700, 385, 3.4], [1390, 396, 3.6], [1590, 398, 3], [1150, 392, 2.6], [1800, 385, 4], [2040, 380, 3], [520, 372, 3], [905, 385, 3], [1640, 480, 2.6], [1000, 180, 5], [700, 190, 4.5], [1290, 160, 5], [1660, 210, 4.5], [1830, 180, 5], [2090, 190, 4]].map(p => [X(p[0]), Z(p[1]), p[2] * 1.32]);
  const rain = [[755, 243, 860, 300], [1205, 425, 1300, 482], [1905, 268, 1985, 340], [1035, 432, 1085, 480], [225, 300, 290, 380], [1478, 330, 1500, 372]].map(q => [X(q[0]) + .3, Z(q[1]) + .3, X(q[2]) - .3, Z(q[3]) - .3]);
  const drips = [[700, 385], [1390, 396], [1590, 398], [1150, 392], [1800, 385], [2040, 380], [520, 372], [905, 385], [1640, 480], [1330, 398], [780, 395]].map(p => [X(p[0]) + rr(-.8, .8), Z(p[1]) + rr(-.6, .6)]);
  if (opt.bare) keepNoMore();
  if (!opt.solidOnly) dress({ marks, props, decals, roofHoles, H, box, cyl, chunk, cable, M, C, X, Z, R, rr, pick }); // last, so the random numbers above stay the same
  props.fullFrom = props.idx.length; if (!opt.solidOnly && !opt.coarse) rooms({ marks, props, box, cyl, leaf, M, C, R, rr, pick }); // full version only. The light baker leaves these triangles (from `fullFrom` on) out of the shadows, or phones would show the shadow of things that they do not draw
  props.count = props.pos.length / 3 + (opt.coarse ? ROOMS_POINTS : 0); if (compact) for (const s of [world, props]) for (const k of POINTS) s[k] = s[k].done();
  // sites and spawns, plan px rectangles
  sites.push({ id: 'A', r: [745, 235, 890, 330] }, { id: 'B', r: [1180, 420, 1330, 505] });
  const spawns = { def: [445, 366], att: [2130, 400], defR: [408, 326, 482, 406], attR: [2092, 345, 2172, 500] };
  // X and Z keep everything in this function alive, so the lists of the phone must not stay in `props`: that was 54 MB for the whole visit
  const seen = opt.coarse ? closeGaps(props, runs) : props; if (opt.coarse) for (const k of POINTS) props[k] = null;
  return { SX, SZ, OX, OY, H, X, Z, world, props: seen, glass, panes, colliders, lights, shafts, smoke, fires, decals, sites, spawns, sunD, M, areas, roofHoles, pools, rain, drips };
}
if (typeof module !== 'undefined') module.exports = buildMap;
