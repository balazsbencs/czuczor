// Detail that only the eye notices: window frames, ledges, pipes, broken wall tops, container fittings, radiators, cables.
// Nothing here blocks movement or bullets, and it runs after the map is complete, so walls, cover and baked walls stay as they are.
function dressMap({ marks, props, decals, roofHoles, H, box, cyl, chunk, cable, M, C, X, Z, R, rr, pick }) {
  const STONE = [.25, .225, .20], DARK = [.07, .07, .075], WHITE = [.42, .41, .38];
  const stone = { mat: M.conc, col: STONE, seg: 1.5 }, iron = { mat: M.metal, col: DARK, seg: 1.5 };

  // ---- houses across the street: frames, sills, ledges and rain pipes ----
  function street() {
    const z = Z(86) + .25;
    for (const [x, y] of marks.street) {
      const F = { mat: M.plaster, col: [.27, .25, .22], seg: 1 }, f = z + .05; // painted wood, not metal: metal glitters from far away
      for (const s of [-1, 1]) { box(x + s * .50, y, f, .07, 1.60, .12, F); box(x, y + s * .77, f, 1.07, .07, .12, F); box(x + s * .63, y, f - .02, .17, 1.72, .08, stone); }
      box(x, y, f - .01, .045, 1.5, .07, F); box(x, y + .28, f - .01, .95, .045, .07, F); box(x, y - .90, f + .04, 1.50, .09, .26, stone); box(x, y + .94, f + .02, 1.50, .16, .18, stone); box(x, y + 1.04, f + .05, 1.62, .05, .25, stone);
      if (R() < .22) aircon(x + .95, y - .55, z);
    }
    for (const { x, w, h } of marks.blocks) {
      box(x, .28, z + .05, w - .02, .56, .10, stone); box(x, 3.28, z + .05, w - .02, .10, .12, stone); box(x, 3.37, z + .08, w - .02, .06, .20, stone);
      box(x, h - .12, z + .10, w + .06, .22, .22, stone); box(x, h + .02, z + .14, w + .12, .08, .34, stone); for (let q = -w / 2 + .3; q < w / 2; q += .55) box(x + q, h - .30, z + .08, .12, .16, .18, stone);
      const p = x + w / 2 - .22; cyl([p, .1, z + .10], [p, h - .2, z + .10], .05, { n: 8, seg: 1.4, mat: M.metal, col: C.steel }); for (let y = 1; y < h - .6; y += 1.6) box(p, y, z + .07, .15, .04, .12, iron);
    }
  }
  function aircon(x, y, z) {
    box(x, y, z + .20, .80, .55, .32, { mat: M.metal, col: [.36, .36, .34], seg: .6 }); for (let i = 0; i < 6; i++) box(x - .12, y - .18 + i * .072, z + .37, .44, .014, .012, iron); cyl([x - .12, y, z + .355], [x - .12, y, z + .372], .20, { n: 14, mat: M.metal, col: DARK, cap: 1 });
    for (const s of [-1, 1]) box(x + s * .28, y - .30, z + .16, .04, .04, .34, iron); cyl([x + .32, y + .2, z + .05], [x + .32, y + 1.1, z + .03], .018, { n: 6, mat: M.metal, col: DARK });
  }

  // ---- broken tops: a straight edge against the sky is what gives a box away ----
  function wallTops() {
    for (const [x1, y1, x2, y2, h] of marks.tops) {
      const a = [X(x1), Z(y1)], b = [X(x2), Z(y2)], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (s, o) => [a[0] + d[0] * s - d[1] * o, a[1] + d[1] * s + d[0] * o], along = Math.abs(d[0]) > .5;
      const strip = (y, hh, t) => { const m = at(L / 2, 0); box(m[0], y, m[1], along ? L : t, hh, along ? t : L, stone); }; strip(4.06, .16, .50); strip(4.17, .06, .58);
      for (let s = .2; s < L; s += rr(.25, .75)) { const p = at(s, rr(-.08, .08)), z = rr(.22, .62); chunk(p[0], h + z * .04, p[1], z, R() < .25 ? M.brick : M.conc); }
      for (let s = rr(.3, 1); s < L; s += rr(.5, 1.7)) { const p = at(s, rr(-.1, .1)), k = rr(.35, .95), l1 = rr(-.22, .22), l2 = rr(-.22, .22), m = [p[0] + l1 * .4, h + k * .6, p[1] + l2 * .4], o = { n: 5, mat: M.metal, col: C.rust }; cyl([p[0], h - .1, p[1]], m, .010, o); cyl(m, [p[0] + l1 * 1.9, h + k, p[1] + l2 * 1.9], .010, o); }
    }
  }

  // ---- containers: rails, corner castings, two doors with hinges, lock bars and handles ----
  function containers() {
    for (const { b, col } of marks.conts) {
      const rail = { mat: M.metal, col: col.map(e => e * .75), seg: 1 }, door = { mat: M.metal, col, seg: .8 }, bar = { mat: M.metal, col: C.steel };
      for (const s of [-1, 1]) { b(s * 1.205, 2.55, 0, .07, .12, 5.9, rail); b(s * 1.205, .12, 0, .08, .18, 5.9, rail); b(0, 2.55, s * 3.0, 2.36, .13, .10, rail); b(0, .12, s * 3.0, 2.36, .18, .10, rail); for (const t of [-1, 1]) for (const y of [.10, 2.58]) { b(s * 1.17, y, t * 2.97, .19, .14, .20, rail); b(s * 1.268, y, t * 2.97, .006, .055, .09, iron); } for (const t of [-.95, .95]) b(s * 1.247, .12, t, .008, .10, .34, iron); }
      for (const s of [-1, 1]) { b(s * .575, 1.33, 3.012, 1.10, 2.26, .035, door); for (const y of [.55, 1.33, 2.1]) b(s * .575, y, 3.036, 1.02, .62, .016, door); for (const y of [.42, 1.0, 1.65, 2.25]) b(s * 1.12, y, 3.05, .13, .09, .05, bar); }
      b(0, 1.33, 3.035, .03, 2.26, .03, iron); for (let i = 0; i < 4; i++) { const x = -.9 + i * .6; for (const y of [.28, .95, 1.75, 2.38]) b(x, y, 3.045, .10, .07, .06, bar); b(x + .13, 1.12, 3.07, .30, .035, .022, bar); b(x + .26, 1.12, 3.055, .05, .10, .04, bar); }
      b(.62, 1.95, 3.048, .42, .30, .006, { mat: M.card, col: [.42, .40, .35] }); for (let i = 0; i < 9; i++) b(0, 2.585, -2.6 + i * .65, 2.25, .025, .09, rail);
    }
  }

  // ---- ribbed radiators below the office windows, with their pipes ----
  function radiators() {
    for (const { a, b, z, side } of marks.windows) {
      const w = Math.min(1.5, b - a - .3); if (w < .5 || R() < .15) continue; const x = (a + b) / 2, f = z - side * .30, P = { mat: M.metal, col: WHITE }, tilt = R() < .2 ? rr(-.12, .12) : 0;
      for (let q = -w / 2; q <= w / 2 + .001; q += .085) box(x + q, .46 + q * tilt, f, .055, .56, .10, P);
      for (const y of [.22, .70]) box(x, y, f, w, .035, .05, { ...P, r: [0, 0, tilt] });
      cyl([x + w / 2 + .03, .24, f], [x + w / 2 + .16, .24, f], .014, { n: 6, ...P }); cyl([x + w / 2 + .16, .02, f], [x + w / 2 + .16, .74, f], .014, { n: 6, ...P });
    }
  }

  // ---- cables over the terrace: they give the empty sky a scale ----
  function cables() {
    for (let i = 0; i < 13; i++) { const x = 540 + i * 126 + rr(-30, 30); cable([X(x), rr(4.6, 6.2), Z(86) + .3], [X(x + rr(-60, 60)), rr(5, 6), Z(x < 950 || x > 1725 ? 224 : 247)], rr(.5, 1.1), pick([.012, .016, .02])); }
  }

  // ---- holes in walls ----
  // a flat polygon straight into the prop mesh; uv follows the wall behind it, so the paint pattern runs on without a seam
  function poly(pts, n, uv, mat, col) {
    const v = props.pos.length / 3; pts.forEach((p, i) => { props.pos.push(...p); props.nor.push(...n); props.col.push(...col); props.mat.push(mat); props.uv.push(...uv(p, i)); const w = p.map((e, k) => e + n[k] * .03); if (w[1] > H - .08 && w[1] < H + .02) w[1] = H - .08; props.bake.push(...w); }); // light is read just below the ceiling, not inside it
    const d = (a, b) => [0, 1, 2].map(k => a[k] - b[k]), a = d(pts[1], pts[0]), b = d(pts[2], pts[0]), way = (a[1] * b[2] - a[2] * b[1]) * n[0] + (a[2] * b[0] - a[0] * b[2]) * n[1] + (a[0] * b[1] - a[1] * b[0]) * n[2];
    for (let i = 1; i + 1 < pts.length; i++) way > 0 ? props.idx.push(v, v + i, v + i + 1) : props.idx.push(v, v + i + 1, v + i);
  }
  function brick(ax, k, u, y, lu, ly, lz) { // a worn brick: a box with each corner a little off
    const col = [.40, .215, .155].map(e => e * rr(.55, 1.1)), P = [], j = () => rr(-.006, .006), off = rr(-.012, .012), t0 = R() * 7;
    for (let i = 0; i < 8; i++) { const a = u + (i & 1 ? 1 : -1) * lu / 2 + j(), b = y + (i & 2 ? 1 : -1) * ly / 2 + j() * .6, c = k + off + (i & 4 ? 1 : -1) * lz / 2 + j(); P.push(ax ? [a, b, c] : [c, b, a]); }
    const N = ax ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [[0, 0, 1], [0, 1, 0], [1, 0, 0]], F = [[[1, 3, 7, 5], 0, 1], [[0, 2, 6, 4], 0, -1], [[2, 3, 7, 6], 1, 1], [[0, 1, 5, 4], 1, -1], [[4, 5, 7, 6], 2, 1], [[0, 1, 3, 2], 2, -1]];
    for (const [q, m, s] of F) poly(q.map(i => P[i]), N[m].map(e => e * s), (p, i) => [t0 + (i == 1 || i == 2 ? .2 : 0), t0 + (i > 1 ? .1 : 0)], M.conc, col);
  }
  const COURSE = .075;
  function bricks({ ax, k, t, cols, a, b }) {
    const w = (b - a) / cols.length, lay = (u, y, l) => { if (l > .025) brick(ax, k, u, y, l, .064, t * rr(.8, 1.02)); };
    // teeth: from the edge at x, going dir, between y0 and y1. grow > 0 makes them longer towards the top
    const teeth = (x, dir, y0, y1, grow) => { const n = Math.floor((y1 - y0) / COURSE); for (let j = 0; j < n; j++) { const f = grow > 0 ? (j + 1) / n : grow < 0 ? (n - j) / n : (j % 2 ? .75 : .2), l = w * f * rr(.45, 1.05); lay(x + dir * l / 2, y0 + (j + .5) * COURSE, l); } };
    cols.forEach((c, i) => {
      const d = cols[i + 1], x = c.a + w; if (d) { c.hi < d.hi ? teeth(x, 1, c.hi, d.hi, 1) : teeth(x, -1, d.hi, c.hi, 1); c.lo > d.lo ? teeth(x, 1, d.lo, c.lo, -1) : teeth(x, -1, c.lo, d.lo, -1); }
      if (R() < .65) { const l = rr(.09, w * 1.1); lay(c.a + rr(.3, .7) * w, c.hi - .034, l); if (R() < .3) lay(c.a + rr(.3, .7) * w, c.hi - .1, l * .6); }
      if (c.lo && R() < .6) lay(c.a + rr(.3, .7) * w, c.lo + .034, rr(.1, w * 1.1));
    });
    const c0 = cols[0], c1 = cols[cols.length - 1]; teeth(a, 1, c0.lo, c0.hi, 0); teeth(b, -1, c1.lo, c1.hi, 0);
  }
  function plasterEdge({ ax, k, t, h, cols, a, b, mat, col }, s) { // what is left of the plaster round the bricks, with a torn edge
    const w = (b - a) / cols.length, STEP = .08, THICK = .014, ph = [0, 1, 2, 3, 4, 5].map(() => R() * 6.28), nx = Math.ceil((b - a) / STEP - 1e-6), ny = Math.ceil(h / STEP - 1e-6), dx = (b - a) / nx, dy = h / ny;
    const lim = (x, fn, g) => { const i = Math.min(cols.length - 1, Math.max(0, Math.floor((x - a) / w))); return g([i - 1, i, i + 1].filter(j => cols[j]).map(j => fn(cols[j]))); };
    const field = (x, y) => { const n = Math.sin(x * 3.1 + ph[0] + Math.sin(y * 2.3 + ph[1])) * .5 + Math.sin(y * 4.7 + ph[2] + Math.sin(x * 5.3 + ph[3])) * .32 + Math.sin(x * 13 + y * 11 + ph[4]) * .18 + Math.sin(y * 19 - x * 7 + ph[5]) * .10, wide = .22 + .24 * n, top = Math.min(...[lim(x, c => c.hi, q => Math.max(...q))]), low = lim(x, c => c.lo, q => Math.min(...q)); return Math.min(wide - Math.min(x - a, b - x, h - y), Math.max(y - top - .05, low - .05 - y)); };
    const lift = (x, y) => .0015 + (THICK - .0015) * Math.min(1, Math.min(x - a, b - x, h - y) / .12), at = (x, y, o) => { const z = k + s * (t / 2 + o); return ax ? [x, y, z] : [z, y, x]; }, n = ax ? [0, 0, s] : [s, 0, 0], uv = p => [100 + (ax ? p[0] * s : -p[2] * s), p[1]];
    const F = []; for (let j = 0; j <= ny; j++) F.push([...Array(nx + 1)].map((_, i) => field(a + i * dx, j * dy)));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], V = Q.map(([p, q]) => F[q][p]); if (V.every(e => e <= 0)) continue; const P = [], cut = [];
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, A = [a + Q[e][0] * dx, Q[e][1] * dy], B = [a + Q[f][0] * dx, Q[f][1] * dy]; if (V[e] > 0) P.push(A); if (V[e] > 0 != V[f] > 0) { const m = V[e] / (V[e] - V[f]), c = [A[0] + (B[0] - A[0]) * m, A[1] + (B[1] - A[1]) * m]; P.push(c); cut.push(c); } }
      if (P.length > 2) poly(P.map(p => at(...p, lift(...p))), n, uv, mat, col);
      if (cut.length == 2) { const [c, d] = cut, l = Math.hypot(d[0] - c[0], d[1] - c[1]); if (l < .004) continue; const mx = (c[0] + d[0]) / 2, my = (c[1] + d[1]) / 2; let g = [(d[1] - c[1]) / l, -(d[0] - c[0]) / l]; if (field(mx + g[0] * .01, my + g[1] * .01) > field(mx - g[0] * .01, my - g[1] * .01)) g = g.map(e => -e); poly([at(...c, lift(...c)), at(...d, lift(...d)), at(...d, 0), at(...c, 0)], ax ? [g[0], g[1], 0] : [0, g[1], g[0]], uv, M.conc, [.34, .32, .29]); }
    }
  }

  // ---- what people screw to walls: cable pipes, sockets, switches, vents, fuse boxes, notes ----
  function fittings() {
    const PLATE = { mat: M.lam, col: [.52, .50, .45] }, PIPE = { n: 6, seg: 1.2, mat: M.metal, col: [.26, .26, .25] }, free = (p, d) => decals.every(q => Math.hypot(q.o[0] + q.U[0] / 2 - p[0], q.o[2] + q.U[2] / 2 - p[2]) > d);
    for (const { ax, k, t, a0, a1, h, y0, mat, bare, holes } of marks.walls) {
      if (bare || y0 || h != H || (mat != M.plaster && mat != M.tile)) continue;
      for (const s of [-1, 1]) {
        const at = (u, y, o) => ax ? [u, y, k + s * (t / 2 + o)] : [k + s * (t / 2 + o), y, u], put = (u, y, o, l, hh, d, q) => { const p = at(u, y, o + d / 2); ax ? box(...p, l, hh, d, q) : box(...p, d, hh, l, q); }, pipe = (u1, y1, u2, y2, r = .011) => cyl(at(u1, y1, .02), at(u2, y2, .02), r, PIPE);
        let c = a0; for (const q of [...holes, { a: a1, b: a1, end: 1 }]) {
          const u1 = c + .15, u2 = q.a - .15, L = u2 - u1; c = q.b; if (L < .6) continue;
          if (R() < .6) { const y = rr(2.78, 2.95), n = R() < .5 ? 2 : 1; for (let i = 0; i < n; i++) pipe(u1, y + i * .035, u2, y + i * .035); for (let u = u1 + .2; u < u2; u += 1.1) put(u, y + (n - 1) * .0175, 0, .022, .035 * n + .02, .036, { mat: M.metal, col: C.steel }); if (L > 1.5) { const u = rr(u1 + .3, u2 - .3); put(u, y, 0, .11, .11, .05, PLATE); if (R() < .6) { const e = rr(.3, 1.2); pipe(u, y - .05, u, e + .05, .009); put(u, e, 0, .085, .085, .035, PLATE); } } }
          if (q.door) { put(u2 - .02, 1.12, 0, .085, .085, .012, PLATE); put(u2 - .02, 1.12, .012, .05, .055, .006, { mat: M.lam, col: [.60, .58, .53] }); }
          for (let u = u1 + rr(.3, 1.4); u < u2 - .1; u += rr(1.8, 3.6)) if (R() < .75) { put(u, .33, 0, .16, .085, .012, PLATE); for (const e of [-.038, .038]) put(u + e, .33, .0125, .042, .042, .002, { mat: M.lam, col: [.05, .05, .05] }); }
          if (L > 1.6 && R() < .28) { const u = rr(u1 + .4, u2 - .4), I = { mat: M.metal, col: [.30, .30, .28] }; put(u, 2.42, 0, .56, .30, .015, { mat: M.metal, col: [.02, .02, .02] }); for (const e of [-1, 1]) { put(u + e * .285, 2.42, 0, .035, .36, .03, I); put(u, 2.42 + e * .165, 0, .56, .035, .03, I); } for (let i = 0; i < 6; i++) put(u, 2.31 + i * .044, .008, .54, .02, .014, I); }
          if (L > 1.4 && R() < .16) { const u = rr(u1 + .4, u2 - .4); put(u, 1.55, 0, .42, .58, .11, { mat: M.metal, col: [.27, .28, .27] }); put(u, 1.55, .11, .38, .54, .008, { mat: M.metal, col: [.31, .32, .31] }); put(u + .15, 1.55, .118, .02, .07, .02, { mat: M.metal, col: C.black }); pipe(u - .1, 1.84, u - .1, 2.8, .014); pipe(u + .05, 1.84, u + .05, 2.8, .009); }
          if (L > 1.2 && R() < .34) { const u = rr(u1 + .4, u2 - .4), n = 2 + Math.floor(R() * 5); if (free(at(u, 1.5, 0), 1.7)) for (let i = 0; i < n; i++) { const o = { mat: M.card, col: C.paper.map(e => e * rr(.6, 1)), r: ax ? [0, 0, rr(-.12, .12)] : [rr(-.12, .12), 0, 0] }; put(u + (i % 3 - 1) * .25 + rr(-.03, .03), 1.68 - Math.floor(i / 3) * .34 + rr(-.04, .04), .001 + i * .0012, .21, .297, .001, o); } }
        }
      }
    }
  }

  // ---- fire water pipes and smoke detectors below the bare ceiling ----
  function ceiling() {
    const open = (px, py, m) => roofHoles.some(q => px > q[0] - m && px < q[2] + m && py > q[1] - m && py < q[3] + m), RED = { n: 7, seg: 1.3, mat: M.metal, col: [.27, .05, .04] }, y = 3.195;
    for (const py of [346, 447]) for (let px = 500; px < 2150; px += 38) {
      if (open(px, py, 5) || open(px + 38, py, 5) || open(px + 19, py, 5)) continue; const x = X(px), z = Z(py), x2 = X(px + 38), m = (x + x2) / 2; cyl([x, y, z], [x2, y, z], .019, RED); cyl([x + .12, y, z], [x + .17, y, z], .027, RED);
      cyl([m, y - .02, z], [m, y - .085, z], .010, { n: 6, mat: M.metal, col: C.steel }); cyl([m, y - .088, z], [m, y - .092, z], .024, { n: 10, mat: M.metal, col: C.steel, cap: 1 }); cyl([x + .6, y + .02, z], [x + .6, H - .012, z], .005, { n: 4, mat: M.metal, col: C.steel });
    }
    for (const py of [372, 466]) for (let px = 520; px < 2140; px += 84) if (!open(px, py, 6)) { cyl([X(px), H - .035, Z(py)], [X(px), H - .012, Z(py)], .058, { n: 12, mat: M.lam, col: [.50, .48, .43], cap: 1 }); cyl([X(px), H - .055, Z(py)], [X(px), H - .035, Z(py)], .034, { n: 10, mat: M.lam, col: [.40, .38, .34], cap: 1 }); }
  }

  // ---- office things: on desks and tables, under them, and the fronts of cabinets. b places a box relative to the piece of furniture ----
  function office() {
    const LAM = { mat: M.lam, seg: 0 }, DARK = { ...LAM, col: [.055, .055, .06] }, GREY = { ...LAM, col: [.30, .30, .29] }, STEEL = { mat: M.metal, col: C.steel }, BIND = [[.10, .16, .26], [.30, .07, .05], [.07, .07, .08], [.14, .22, .14], [.36, .30, .16]];
    const paper = (b, x, y, z) => b(x, y, z, .21, .002, .297, { mat: M.card, col: C.paper.map(e => e * rr(.6, 1)), ry: rr(0, 3) });
    const rod = (b, p, q, r, o) => cyl(b.p(...p), b.p(...q), r, { n: 7, ...o });
    const mug = (b, x, y, z) => { const c = pick([[.42, .40, .36], [.34, .08, .06], [.08, .20, .24], [.10, .10, .11]]), t = rr(0, 6); rod(b, [x, y, z], [x, y + .092, z], .034, { r2: .039, cap: 1, mat: M.lam, col: c }); rod(b, [x, y + .0925, z], [x, y + .0935, z], .033, { cap: 1, mat: M.lam, col: [.05, .03, .02] }); b(x + Math.cos(t) * .052, y + .048, z - Math.sin(t) * .052, .032, .052, .010, { ...LAM, col: c, ry: t }); };
    const phone = (b, x, y, z, s) => { const t = rr(-.4, .4); b(x, y + .022, z, .17, .034, .21, { ...DARK, rx: .12, ry: t }); b(x + .03, y + .045, z + .035, .085, .006, .045, { mat: M.screen, col: [.05, .07, .06], rx: .12, ry: t }); for (let i = 0; i < 3; i++) b(x + .03, y + .040, z - .015 - i * .024, .08, .006, .014, { ...GREY, rx: .12, ry: t }); R() < .35 ? b(x + s * .16, y + .02, z - .10, .19, .034, .045, { ...DARK, ry: rr(0, 3) }) : b(x - .055, y + .060, z, .044, .032, .20, { ...DARK, rx: .12, ry: t }); };
    const lamp = (b, x, y, z) => { const s = x > 0 ? 1 : -1, c = pick([[.30, .06, .04], [.08, .08, .09], [.10, .18, .20]]), P = { mat: M.metal, col: c }, S = { mat: M.metal, col: C.steel, n: 5 }; rod(b, [x, y, z], [x, y + .022, z], .080, { n: 9, r2: .070, cap: 1, ...P }); rod(b, [x, y + .02, z], [x + s * .07, y + .34, z], .008, S); rod(b, [x + s * .07, y + .34, z], [x - s * .20, y + .42, z], .008, S); rod(b, [x - s * .19, y + .44, z], [x - s * .25, y + .33, z], .024, { n: 9, r2: .078, cap: 1, ...P }); };
    const binders = (b, x, y, z, n, turn = 0) => { let u = x; for (let i = 0; i < n; i++) { const w = rr(.045, .075), lean = i == n - 1 && R() < .5 ? -.22 : rr(-.02, .02), c = pick(BIND); b(u + w / 2, y + .157, z, w, .314, .27, { ...LAM, col: c, rz: lean, ry: turn }); b(u + w / 2, y + .20, z - .1358, w * .62, .10, .002, { mat: M.card, col: C.paper, rz: lean, ry: turn }); u += w + .004; } };
    for (const b of marks.desks) {
      const s = R() < .5 ? -1 : 1, top = .735;
      if (R() < .72) { b(s * .52, .335, .03, .40, .56, .60, { ...GREY, col: [.24, .24, .235] }); for (let i = 0; i < 3; i++) { const open = R() < .16 ? rr(.08, .24) : 0, y = .16 + i * .175; b(s * .52, y, -.278 - open, .37, .160, .018, { ...GREY, col: [.29, .29, .28] }); b(s * .52, y + .035, -.292 - open, .12, .014, .012, STEEL); if (open) b(s * .52, y - .03, -.27 - open / 2, .33, .08, open, { ...DARK }); } }
      if (R() < .55) { b(-s * .56, .24, .08, .19, .43, .42, DARK); b(-s * .56, .38, -.132, .15, .035, .004, STEEL); b(-s * .56, .30, -.132, .15, .004, .004, GREY); b(-s * .61, .20, -.132, .02, .02, .004, { mat: M.lam, col: [.2, .22, .2] }); }
      if (R() < .5) phone(b, s * .66, top, rr(-.16, -.05), -s); if (R() < .45) lamp(b, -s * .68, top, .28); if (R() < .5) mug(b, rr(-.2, .2), top, rr(-.34, -.24)); if (R() < .3) binders(b, s * .52, top, .24, 2 + Math.floor(R() * 2));
      if (R() < .6) { const x = rr(.24, .34) * s, t = rr(-.6, .6); b(x, top + .012, -.22, .058, .024, .100, { ...DARK, ry: t }); b(x, top + .002, -.21, .23, .003, .19, { mat: M.fabric, col: [.05, .05, .055], ry: t * .3 }); }
      if (R() < .4) b(s * .30, top + .02, .30, .26, .035, .34, { ...GREY, col: [.16, .16, .16] }); for (let i = 0; i < 2; i++) if (R() < .6) paper(b, rr(-.65, .65), top + .004 + i * .002, rr(-.28, .1));
    }
    for (const { b, w, d, y, meet } of marks.tables) {
      for (let i = 0, n = Math.round(w * 2.2); i < n; i++) { const x = rr(-.45, .45) * w, z = (R() < .5 ? -1 : 1) * d * rr(.18, .38), q = R();
        if (q < .34) paper(b, x, y + .002 + i * .001, z); else if (q < .55) mug(b, x, y, z);
        else if (q < .72) { if (meet) { const t = rr(-.4, .4) + (z > 0 ? Math.PI : 0); b(x, y + .010, z, .33, .018, .23, { mat: M.metal, col: [.30, .30, .31], ry: t }); b(x + Math.sin(t) * .13, y + .115, z + Math.cos(t) * .13, .33, .21, .010, { mat: M.screen, col: C.black, ry: t, rx: .25 }); b(x - Math.sin(t) * .02, y + .0205, z - Math.cos(t) * .02, .28, .003, .10, { ...DARK, ry: t }); } else { b(x, y + .010, z, .36, .014, .26, { ...LAM, col: [.30, .13, .05], ry: rr(-.3, .3) }); rod(b, [x, y + .018, z], [x, y + .032, z], .065, { n: 10, r2: .098, cap: 1, mat: M.lam, col: [.52, .50, .46] }); } }
        else { const c = pick([[.05, .13, .06], [.30, .32, .33], [.35, .05, .04]]), down = R() < .4; const B = { mat: M.lam, col: c, cap: 1 }; if (down) { const t = rr(0, 6), e = (q, h = .032) => [x + Math.cos(t) * q, y + h, z + Math.sin(t) * q]; rod(b, e(-.11), e(.05), .031, B); rod(b, e(.05), e(.09), .031, { ...B, r2: .012 }); rod(b, e(.09), e(.13), .012, B); } else { rod(b, [x, y, z], [x, y + .15, z], .031, B); rod(b, [x, y + .15, z], [x, y + .19, z], .031, { ...B, r2: .012 }); rod(b, [x, y + .19, z], [x, y + .235, z], .012, B); } } }
    }
    for (const b of marks.screens) for (const s of [-1, 1]) { b(0, .47, s * .62, .03, .92, .03, STEEL); b(0, .015, s * .62, .42, .025, .05, STEEL); } // posts and feet of the desk screens
    for (const { b, sx, sy, sz, col, n: doors, bare, faces = [-1, 1] } of marks.cabinets) for (const f of faces) {
      const n = doors || Math.max(2, Math.round(sx / .75)), w = (sx - .06) / n, z = f * (sz / 2 + .007), face = { mat: M.metal, col: col.map(e => e * 1.25 + .01) };
      for (let i = 0; i < n; i++) { const x = -sx / 2 + .03 + (i + .5) * w, ajar = R() < .12 ? f * rr(.03, .09) : 0; b(x, sy / 2 + .03, z + ajar * .5, w - .016, sy - .14, .014, { ...face, ry: ajar * 2 }); b(x + (i % 2 ? -1 : 1) * (w / 2 - .06), sy * .52, z + f * .018 + ajar, .018, .15, .022, STEEL); if (bare) b(x, sy * .62, z + f * .006 + ajar * .5, w - .016, .010, .004, { mat: M.metal, col: [.02, .02, .02] }); else for (let j = 0; j < 4; j++) b(x, sy - .16 - j * .022, z + f * .008 + ajar * .5, w * .45, .008, .003, { mat: M.metal, col: [.02, .02, .02] }); if (R() < .6) b(x, sy * .70, z + f * .009 + ajar * .5, .09, .05, .002, { mat: M.card, col: C.paper }); }
      if (!bare && f > 0 && R() < .7) binders(b, -sx * .4, sy, 0, 3 + Math.floor(R() * 4));
    }
    for (const { b, t } of marks.flips) { // the underside of a desk on its edge: frame, cable tray, and what slid off it
      const K = { mat: M.metal, col: C.black, seg: 0 }, c = Math.cos(t), s = Math.sin(t), on = (x, d, off, sx, sy, sz, o) => b(x, .41 + d * c - off * s, d * s + off * c, sx, sy, sz, { ...o, rx: t });
      for (const d of [-.26, .26]) on(0, d, .034, 1.36, .05, .030, K); for (const x of [-.68, 0, .68]) on(x, 0, .034, .05, .50, .030, K); on(0, .08, .075, 1.0, .10, .06, { ...STEEL, col: [.16, .16, .165] }); for (const d of [-.401, .401]) on(0, d, 0, 1.6, .003, .036, DARK); for (const x of [-.45, .5]) on(x, -.12, .024, .07, .05, .012, GREY);
      const side = R() < .5 ? -1 : 1, x = rr(-.5, .3), a = rr(-.8, .8); b(x, .030, -.42, .58, .030, .34, { mat: M.screen, col: C.black, ry: a, rx: .05 }); b(x + side * .1, .062, -.42, .10, .035, .10, { ...K, ry: a }); b(x + .55, .014, -.34, .42, .022, .14, { ...DARK, ry: rr(-1, 1) }); if (R() < .6) paper(b, rr(-.8, .8), .008, -.6); if (R() < .5) { const u = rr(-.7, .7); rod(b, [u, .036, -.7], [u + .08, .036, -.65], .036, { cap: 1, mat: M.lam, col: [.34, .08, .06] }); }
      cable(b.p(.4, .5, .07), b.p(x + .3, .02, -.30), .10, .006);
    }
    for (const { b, tilt } of marks.tilts) { const s = tilt < 0 ? 1 : -1; b(s * 1.02, .030, .1, .58, .030, .34, { mat: M.screen, col: C.black, ry: rr(-1, 1) }); b(s * .98, .014, -.32, .42, .022, .14, { ...DARK, ry: rr(-1, 1) }); for (let i = 0; i < 3; i++) paper(b, s * rr(.7, 1.3), .006 + i * .003, rr(-.5, .5)); } // everything slid to the low end
    for (const { b, s, col } of marks.cartons) { // tape, a label, and some lie open
      const h = s * .4, w = s * 1.15, P = { mat: M.card, seg: 0 }, TAPE = { mat: M.lam, seg: 0, col: [.30, .19, .09] }, c = col.map(e => e * 1.12);
      if (R() < .38) { b(0, h + .002, 0, w - .03, .003, s - .03, { ...P, col: [.025, .018, .012] }); for (const e of [-1, 1]) { const f = rr(.3, 1.1); b(0, h + Math.sin(f) * s * .22, e * (s / 2 + Math.cos(f) * s * .22), w, .005, s * .44, { ...P, col: c, rx: -e * f }); const g = rr(.2, .9); b(e * (w / 2 + Math.cos(g) * s * .22), h + Math.sin(g) * s * .22, 0, s * .44, .005, s, { ...P, col: c, rz: e * g }); } }
      else { b(0, h + .002, 0, w, .003, .052, TAPE); b(0, h + .0015, 0, w, .003, .008, { ...P, col: [.05, .03, .02] }); for (const e of [-1, 1]) b(e * (w / 2 + .002), h - s * .10, 0, .003, s * .20, .052, TAPE); }
      for (const e of [-1, 1]) if (R() < .6) b(rr(-.2, .2) * w, rr(-.1, .1) * s, e * (s / 2 + .002), .13, .09, .002, { mat: M.card, col: C.paper });
    }
    for (const b of marks.sofas) for (const s of [-1, 1]) { if (R() < .85) b(s * .41, .455, -.06, .80, .13, .66, { mat: M.fabric, col: [.27, .17, .145], rad: .045, n: 2, ry: rr(-.05, .05) }); if (R() < .6) b(s * .42 + rr(-.1, .1), .69, .20, .42, .40, .13, { mat: M.fabric, col: pick([[.20, .22, .17], [.34, .24, .12], [.14, .15, .18]]), rad: .055, n: 2, rx: .28, rz: rr(-.3, .3) }); } // seat and loose cushions
    for (const b of marks.counters) { const W = { ...LAM, col: [.26, .15, .08] }; b(0, 1.112, 0, .90, .034, 2.50, { mat: M.lam, col: [.16, .16, .165], seg: .6 }); b(0, .05, 0, .812, .10, 2.412, DARK); for (const f of [-1, 1]) { for (let i = 0; i < 5; i++) b(f * .404, .59, (i - 2) * .478, .010, .94, .462, { ...W, seg: .5 }); } for (let i = 0; i < 6; i++) mug(b, rr(-.32, .32), 1.129, rr(-1.1, 1.1)); for (let i = 0; i < 4; i++) { const z = rr(-1, 1), x = rr(-.25, .25); rod(b, [x, 1.129, z], [x, 1.143, z], .065, { n: 10, r2: .098, cap: 1, mat: M.lam, col: [.52, .50, .46] }); } b(.05, 1.145, .3, .30, .03, .44, { ...STEEL }); } // canteen counter: panels, top, crockery
    for (const b of marks.vends) { b(.35, 1.25, -.408, .14, .30, .012, { mat: M.metal, col: [.10, .10, .11] }); for (let i = 0; i < 8; i++) b(.32 + i % 2 * .06, 1.16 + (i >> 1) * .055, -.417, .036, .034, .008, GREY); b(.35, 1.47, -.415, .12, .05, .006, { mat: M.screen, col: [.05, .08, .06] }); b(.35, .98, -.410, .03, .06, .012, STEEL); b(-.08, .30, -.408, .56, .20, .012, { mat: M.screen, col: C.black }); }
  }

  street(); wallTops(); containers(); radiators(); cables();
  for (const b of marks.breaches) { bricks(b); for (const s of [-1, 1]) plasterEdge(b, s); }
  fittings(); ceiling(); office();
}
if (typeof module !== 'undefined') module.exports = dressMap;
