// The larger things in the rooms, up close: sofas, seats, plants, server racks, piles of boxes and drink machines.
// Only the full version has these. A phone adds only their number (ROOMS_POINTS in map.js), because it finds its baked light by number.
// Nothing here blocks movement or bullets, so no shape may stand out more than a few centimetres from the thing it belongs to.
function dressRooms({ marks, props, box, cyl, leaf, M, C, R, rr, pick }) {
  const furnish = typeof module !== 'undefined' ? require('./furniture.js') : dressFurniture;
  const TAU = Math.PI * 2, sub = (a, b) => a.map((e, k) => e - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.sqrt(dot(v, v)) || 1; return v.map(e => e / l); };

  // which faces of a small box nobody can see: BACK for a box that sits on a front, ONLY for a mark on it. `f` is the side that shows
  const BACK = { px: 'nx', nx: 'px', pz: 'nz', nz: 'pz' }, ONLY = f => ['px', 'nx', 'py', 'ny', 'pz', 'nz'].filter(e => e != f).join(' ');

  // a grid of points as one smooth surface. at(i, j) gives the place, its normal and how dark it is; i runs round, j along
  function sheet(ni, nj, at, { mat, col }) {
    const b = props.pos.length / 3, P = [];
    for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) { const { p, n, uv, k = 1 } = at(i, j); P.push([p, n]); props.pos.push(...p); props.nor.push(...n); props.col.push(...col.map(e => e * k)); props.mat.push(mat); props.uv.push(...uv); props.bake.push(...p.map((e, a) => e + n[a] * .015)); }
    const tri = (i, j, k) => { const n = cross(sub(P[j][0], P[i][0]), sub(P[k][0], P[i][0])), way = [0, 1, 2].map(a => P[i][1][a] + P[j][1][a] + P[k][1][a]); dot(n, way) >= 0 ? props.idx.push(b + i, b + j, b + k) : props.idx.push(b + i, b + k, b + j); };
    for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const a = j * (ni + 1) + i, d = a + ni + 1; tri(a, a + 1, d + 1); tri(a, d + 1, d); }
  }
  // something turned on a lathe: rings [radius, height] round the axis from p towards q. `flat` squeezes it towards that direction
  function lathe(p, q, rings, { n = 14, flat, fold = 0, ...o }) {
    const w = unit(sub(q, p)), u = unit(cross(Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0], w)), v = cross(w, u), t = R() * 9, squeeze = d => flat ? sub(d, flat.map(e => e * dot(d, flat) * .45)) : d;
    sheet(n, rings.length - 1, (i, j) => {
      const a = (i % n) / n * TAU, c = Math.cos(a), s = Math.sin(a), k = fold ? 1 + fold * Math.sin(a * 9 + j) : 1, [r, h] = rings[j], [r0, h0] = rings[Math.max(0, j - 1)], [r1, h1] = rings[Math.min(rings.length - 1, j + 1)], out = squeeze(u.map((e, x) => (e * c + v[x] * s))), N = unit(out.map((e, x) => e * (h1 - h0) - w[x] * (r1 - r0)));
      return { p: p.map((e, x) => e + out[x] * r * k + w[x] * h), n: N, uv: [t + i / n * TAU * .2, t + h + r] };
    }, o);
  }
  // a thin round cord through the given points
  function cord(pts, r, { closed, n = 5, ...o }) {
    const L = pts.length, t = R() * 9; let last = [0, 1, 0];
    sheet(n, closed ? L : L - 1, (i, j) => {
      const c = pts[j % L], d = unit(sub(closed ? pts[(j + 1) % L] : pts[Math.min(L - 1, j + 1)], closed ? pts[(j + L - 1) % L] : pts[Math.max(0, j - 1)])); if (!i) last = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
      const u = unit(cross(last, d)), v = cross(d, u), a = (i % n) / n * TAU, N = u.map((e, k) => e * Math.cos(a) + v[k] * Math.sin(a)); return { p: c.map((e, k) => e + N[k] * r), n: N, uv: [t + i * .01, t + j * .05] };
    }, o);
  }
  const arc = (x, y, r, a0, a1, n) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  const roundRect = (w, h, r) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([x, y, q]) => arc(x * (w / 2 - r), y * (h / 2 - r), r, q * Math.PI / 2, (q + 1) * Math.PI / 2, 4));

  // ---- piles of archive boxes, where the plain blocks are. These are large, so they show at any distance ----
  function piles() {
    const HOLE = { mat: M.card, col: [.02, .015, .01] }, seen = (d, f) => d < .004 ? ONLY(f) : BACK[f];
    for (const { b, sx, sy, sz } of marks.piles) {
      const rows = 3, h = (sy - .02) / rows, stain = [[.34, .25, .15], [.30, .22, .13], [.38, .30, .20], [.44, .41, .35]];
      const wall = (len, put) => { const n = Math.max(1, Math.round(len / .42)), w = len / n; put(0, sy / 2, .001, len - .02, sy - .02, .006, HOLE);
        for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
          const x = (i + .5) * w - len / 2, y = j * h, col = pick(stain).map(e => e * rr(.75, 1.05)), P = { mat: M.card, col }, out = rr(-.002, .006);
          put(x, y + h * .40, out, w - .014, h * .78, .040, P); put(x, y + h * .87, out + .006, w - .004, h * .22, .044, { ...P, col: col.map(e => e * 1.1) });
          put(x, y + h * .60, out + .021, .095, .028, .002, HOLE); if (R() < .75) put(x + rr(-.02, .02), y + h * .32, out + .021, .15, .085, .002, { mat: M.card, col: C.paper.map(e => e * rr(.6, .95)), tilt: rr(-.05, .05) }); if (R() < .5) for (let k = 0; k < 2; k++) put(x - .01, y + h * .32 + .012 - k * .022, out + .0225, rr(.05, .11), .006, .001, { mat: M.card, col: [.05, .05, .09] });
        } };
      for (const s of [-1, 1]) { wall(sx, (x, y, o, l, t, d, { tilt = 0, ...q }) => b(x, y, s * (sz / 2 + o - .004), l, t, d, { ...q, rz: tilt, skip: seen(d, s > 0 ? 'pz' : 'nz') })); wall(sz, (x, y, o, l, t, d, { tilt = 0, ...q }) => b(s * (sx / 2 + o - .004), y, x, d, t, l, { ...q, rx: tilt, skip: seen(d, s > 0 ? 'px' : 'nx') })); }
      const n = Math.round(sx / .42), w = sx / n; for (let i = 0; i < n; i++) { const x = (i + .5) * w - sx / 2, col = pick(stain).map(e => e * rr(.8, 1.1)); b(x, sy + .002, 0, w - .008, .036, sz - .006, { mat: M.card, col, ry: rr(-.012, .012) }); if (R() < .6) b(x + rr(-.05, .05), sy + .0215, rr(-.12, .12), .21, .002, .297, { mat: M.card, col: C.paper.map(e => e * rr(.6, 1)), ry: rr(-1, 1) }); }
    }
  }

  // ---- sofas: padded panels at the back and the sides, cords along the edges, and studs below ----
  function sofas() {
    const CORD = { mat: M.fabric, col: [.15, .09, .08] }, PAD = { mat: M.fabric, col: [.235, .145, .125], rad: .016, n: 3 }, STUD = { mat: M.metal, col: [.34, .26, .14] };
    for (const b of marks.sofas) {
      for (let i = -1; i <= 1; i++) { b(i * .575, .605, .458, .565, .34, .034, PAD); for (const [x, y] of [[-.14, .06], [.14, .06], [0, -.06]]) lathe(b.p(i * .575 + x, .605 + y, .474), b.p(i * .575 + x, .605 + y, 1), [[.013, 0], [.001, .007]], { n: 7, ...CORD }); }
      cord([-.86, -.4, 0, .4, .86].map(x => b.p(x, .795, .455)), .006, CORD); cord([-.86, 0, .86].map(x => b.p(x, .425, .462)), .006, CORD);
      for (const s of [-1, 1]) {
        b(s * 1.0, .43, -.01, .030, .36, .66, PAD);
        cord(roundRect(.853, .503, .08).map(([z, y]) => b.p(s * .92, .42 + y, z)), .006, { ...CORD, closed: 1 }); // round the arm: the arm is a rounded bar, so its middle line is the only flat place
      }
      cord([-.83, 0, .83].map(x => b.p(x, .395, -.418)), .006, CORD); for (let i = -9; i <= 9; i++) lathe(b.p(i * .095, .075, .424), b.p(i * .095, .075, 1), [[.007, 0], [.001, .005]], { n: 6, ...STUD });
      for (let i = -1; i <= 1; i++) cord([.10, .25, .38].map(y => b.p(i * .31, y, -.426)), .004, CORD);
      if (R() < .6) { const x = rr(-.5, .5), n = 9; sheet(n, 1, (i, j) => { const a = i / n * TAU, r = j ? .035 + .03 * Math.sin(i * 2.4 + x * 9) : 0; return { p: b.p(x + Math.cos(a) * r * 1.6, .803, .36 + Math.sin(a) * r), n: [0, 1, 0], uv: [r, a], k: j ? .7 : 1 }; }, { mat: M.fabric, col: [.46, .36, .16] }); } // a tear with the foam in it
    }
  }

  // ---- round seats: a rounded top, sewn seams, a button and a handle ----
  function poufs() {
    for (const { p, q, col } of marks.poufs) {
      const F = { mat: M.fabric, col }, dark = { mat: M.fabric, col: col.map(e => e * .55) }, w = unit(sub(q, p)), u = unit(cross(Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0], w)), v = cross(w, u), L = Math.sqrt(dot(sub(q, p), sub(q, p))), on = (a, r, h) => p.map((e, k) => e + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * r + w[k] * h), ring = (r, h) => [...Array(24)].map((_, i) => on(i / 24 * TAU, r, h));
      const top = arc(.205, L - .012, .030, 0, Math.PI / 2, 4).map(([r, h]) => [r, h]);
      lathe(p, q, [[.228, .004], [.236, .03], [.2385, .12], [.2375, .24], [.236, L - .05], ...top, [.13, L + .026], [.05, L + .024], [.004, L + .016]], { n: 24, fold: .004, ...F });
      cord(ring(.2365, L - .012), .0055, { ...dark, closed: 1, n: 4 }); cord(ring(.237, .035), .0055, { ...dark, closed: 1, n: 4 });
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; cord([[.2385, .04], [.2405, .15], [.2395, .28], [.2375, L - .02]].map(([r, h]) => on(a, r, h)), .003, dark); cord([[.215, L + .015], [.13, L + .027], [.02, L + .019]].map(([r, h]) => on(a, r, h)), .003, dark); }
      lathe(on(0, 0, L + .014), on(0, 0, L + 1), [[.021, 0], [.019, .007], [.001, .011]], { n: 9, ...dark }); cord([[-.24, .24, .30], [-.16, .256, .285], [0, .262, .275], [.16, .256, .285], [.24, .24, .30]].map(([a, r, h]) => on(a + 1.1, r, h)), .008, dark);
    }
  }

  // ---- plants: a rim, lumps of earth, more twigs and more dry leaves, also on the floor ----
  function plants() {
    const DRY = [[.16, .12, .05], [.12, .13, .06], [.2, .13, .06], [.24, .17, .08]], TWIG = { n: 4, seg: 2, mat: M.leaf, col: [.14, .10, .06] };
    for (const { p, s, stems } of marks.plants) {
      const up = [p[0], p[1] + 1, p[2]], y = .5 * s, r = .26 * s, POT = { n: 18, mat: M.conc, col: [.24, .23, .215] };
      lathe(p, up, [[r - .004, y - .075], [r + .011, y - .07], [r + .014, y - .01], [r + .004, y + .006], [r - .018, y + .004], [r - .024, y - .02]], POT); lathe(p, up, [[.2 * s + .045, .002], [.2 * s + .06, .028], [.2 * s + .048, .030], [.2 * s, .014]], POT);
      for (let i = 0; i < 7; i++) { const a = rr(0, TAU), d = rr(0, .19) * s, k = rr(.016, .034); lathe([p[0] + Math.cos(a) * d, y - .006, p[2] + Math.sin(a) * d], [p[0] + Math.cos(a) * d + .2, y + 1, p[2]], [[k, 0], [k * .7, k * .6], [.001, k * .8]], { n: 5, mat: M.conc, col: [.07, .05, .035] }); }
      const root = [p[0], .45 * s, p[2]], on = (e, t) => root.map((q, k) => q * (1 - t) + e[k] * t), hang = q => leaf(q, rr(.16, .30), rr(.05, .095), pick(DRY), [rr(-.9, .9), rr(0, 6), rr(-.7, .7)]);
      for (const e of stems) for (let i = 0, n = R() < .4 ? 2 : 1; i < n; i++) { const a = on(e, rr(.45, .9)), t = rr(0, TAU), l = rr(.10, .26) * s, q = [a[0] + Math.cos(t) * l * .7, a[1] + l * .7, a[2] + Math.sin(t) * l * .7]; cyl(a, q, .005, { ...TWIG, r2: .002 }); hang(q); if (R() < .6) hang(a.map((c, k) => (c + q[k]) / 2)); }
      for (let i = 0; i < 6; i++) { const a = rr(0, TAU), d = rr(.3, .75); leaf([p[0] + Math.cos(a) * d, .014, p[2] + Math.sin(a) * d], rr(.13, .22), rr(.05, .08), pick(DRY), [-1.57 + rr(-.06, .06), rr(0, 6), 0]); }
    }
  }

  // ---- server racks: posts, machines with drives and handles, patch panels with loose cables ----
  function racks() {
    const K = { mat: M.lam, col: [.10, .105, .115] }, FACE = { mat: M.lam, col: [.27, .28, .29] }, BAY = { mat: M.lam, col: [.12, .125, .135] }, S = { mat: M.metal, col: C.steel }, HOLE = { mat: M.lam, col: [.008, .008, .009] }, WIRE = [[.05, .12, .26], [.34, .28, .08], [.30, .06, .05], [.30, .30, .29]];
    for (const b of marks.racks) {
      const f = .372, put = (z, y, o, l, h, d, q) => b(f + o + d / 2, y, z, d, h, l, { ...q, skip: d < .004 ? ONLY('px') : BACK.px });
      for (const s of [-1, 1]) { put(s * .445, 1.05, -.02, .05, 2.06, .036, K); for (let y = .2; y < 2; y += .13) put(s * .436, y, .016, .010, .010, .001, HOLE); } put(0, 2.055, -.02, .84, .07, .036, K); put(0, .05, -.02, .84, .08, .036, K);
      put(0, 1.05, -.012, .84, 1.94, .003, HOLE); const plugs = []; for (let i = 0; i < 7; i++) {
        const y = .30 + i * .26, kind = R();
        if (kind < .55) { // two machines
          for (const e of [-1, 1]) { const Y = y + e * .058; put(0, Y, 0, .83, .108, .012, FACE); for (const s of [-1, 1]) { put(s * .385, Y, .012, .016, .075, .014, S); put(s * .385, Y + .03, .012, .05, .008, .004, S); } const n = 7; for (let k = 0; k < n; k++) { const z = -.27 + k * .078; if (R() < .1) { put(z, Y, .012, .070, .086, .001, HOLE); continue; } put(z, Y, .012, .070, .086, .006, BAY); put(z, Y - .031, .018, .052, .008, .005, S); for (let q = 0; q < 3; q++) put(z, Y + .028 - q * .013, .018, .050, .005, .0008, HOLE); } put(.315, Y + .02, .012, .05, .03, .001, HOLE); if (R() < .4) put(.315, Y - .025, .012, .007, .007, .002, { mat: M.glow, col: pick([[.01, .10, .03], [.12, .06, .005]]) }); }
        } else if (kind < .85) { // sockets for the network
          put(0, y, 0, .83, .12, .010, FACE); for (const e of [-1, 1]) for (let k = 0; k < 12; k++) { const z = -.36 + k * .065; put(z, y + e * .024, .010, .024, .020, .001, HOLE); if (R() < .42) plugs.push([z, y + e * .024]); } put(0, y - .10, 0, .83, .05, .008, BAY); put(0, y + .10, 0, .83, .05, .008, BAY);
        } else { put(0, y, -.004, .80, .20, .003, HOLE); if (R() < .6) put(rr(-.1, .1), y - .08, 0, .7, .012, .014, S); } // taken out
      }
      for (const [z, y] of plugs) { const c = pick(WIRE), o = { mat: M.lam, col: c, n: 5 }, side = R() < .5 ? -1 : 1, end = Math.max(.06, y - rr(.25, .8)), x = f + .012; put(z, y, .010, .014, .012, .016, o); cord(R() < .75 ? [[z, y, .02], [z + side * .02, y - .03, .040], [z + side * .10, y - .10, .046], [side * .40, y - .17, .038], [side * .425, (y + end) / 2, .034], [side * .425, end, .030]].map(([u, v, d]) => b.p(x + d, v, u)) : [[z, y, .02], [z, y - .05, .042], [z + side * .03, end, .034], [z + side * .05, end - .04, .030]].map(([u, v, d]) => b.p(x + d, v, u)), .0045, o); }
      for (const s of [-1, 1]) { b(0, 1.05, s * .477, .60, 1.94, .008, K); for (let k = 0; k < 9; k++) b(0, 1.66 + k * .035, s * .4815, .40, .012, .002, { ...HOLE, skip: ONLY(s > 0 ? 'pz' : 'nz') }); b(.24, 1.0, s * .483, .025, .09, .008, S); }
      for (const z of [-.22, .22]) { for (const r of [.13, .095, .06, .025]) cord([...Array(18)].map((_, i) => b.p(Math.cos(i / 18 * TAU) * r, 2.106, z + Math.sin(i / 18 * TAU) * r)), .003, { ...S, closed: 1, n: 4 }); }
    }
  }

  // ---- drink machines. face(u, v, w): u across, v up the machine, w out of its front; so the one that fell over uses the same shapes ----
  function machines() {
    const RED = { mat: M.metal, col: C.red.map(e => e * .8) }, S = { mat: M.metal, col: C.steel }, DARK = { mat: M.lam, col: [.02, .02, .022] }, CANS = [[.40, .05, .04], [.06, .22, .10], [.07, .14, .34], [.42, .30, .05], [.45, .44, .42]];
    const front = (P, put, u0, u1, v0, v1, loose) => {
      const w = u1 - u0, h = v1 - v0, um = (u0 + u1) / 2, vm = (v0 + v1) / 2; for (const u of [u0, u1]) put(u, vm, .018, .05, h + .05, .054, RED); for (const v of [v0, v1]) put(um, v, .018, w + .05, .05, .054, RED); put(um, vm, 0, w, h, .003, DARK);
      const rows = 5, cols = 6; for (let j = 0; j < rows; j++) { const v = v0 + .06 + j * (h - .06) / rows; put(um, v - .006, .012, w - .05, .008, .030, S); put(um, v - .016, .030, w - .05, .018, .004, { mat: M.card, col: [.34, .32, .27] });
        for (let i = 0; i < cols; i++) { const u = u0 + (i + .7) * w / (cols + .4), c = pick(CANS), out = P(u, v, 1), o = P(u, v, 0), flat = sub(out, o); if (R() < loose) continue; const tall = j % 2; lathe(P(u, v, .018), P(u, v + 1, .018), tall ? [[.028, 0], [.033, .008], [.033, .105], [.027, .125], [.012, .155], [.012, .175], [.001, .176]] : [[.026, 0], [.031, .006], [.031, .100], [.026, .110], [.001, .108]], { n: 9, flat, mat: M.lam, col: c }); }
        for (let k = 0; k < cols; k++) put(u0 + (k + .7) * w / (cols + .4), v - .016, .0325, .028, .012, .002, { mat: M.card, col: C.paper }); }
    };
    for (const b of marks.vends) {
      const P = (u, v, w) => b.p(u, v, -.42 - w), put = (u, v, w, l, h, d, o) => b(u, v, -.42 - w, l, h, d, { ...o, skip: d < .004 ? ONLY('nz') : BACK.nz }); front(P, put, -.41, .21, .44, 1.76, .35);
      put(-.02, 1.845, .010, .86, .07, .03, { mat: M.lam, col: [.46, .43, .36] }); put(-.08, .30, .008, .60, .24, .02, DARK); put(-.08, .33, .022, .54, .14, .008, S); put(.35, .80, .004, .13, .20, .02, DARK); put(.35, .74, .016, .10, .05, .012, S); for (let i = 0; i < 5; i++) put(0, .06 + i * .022, -.008, .80, .009, .010, DARK);
      for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) b(s * .477, 1.45 + i * .03, .1, .004, .012, .42, DARK); b(s * .477, 1.0, -.36, .006, 1.8, .012, DARK); }
      b(0, .45, .403, .80, .70, .008, DARK); for (let i = 0; i < 22; i++) b(0, .13 + i * .03, .409, .78, .006, .006, S); b(0, 1.35, .403, .84, .96, .006, RED);
    }
    for (const b of marks.fallen) {
      const P = (u, v, w) => b.p(v - .95, .86 + w, u), put = (u, v, w, l, h, d, o) => b(v - .95, .86 + w, u, h, d, l, { ...o, skip: d < .004 ? ONLY('py') : 'ny' }); front(P, put, -.35, .35, .42, 1.72, .5);
      for (const s of [-1, 1]) for (let i = 0; i < 10; i++) b(-.45 + i * .03, .5, s * .452, .012, .42, .004, DARK);
      for (const x of [-1, 1]) for (const z of [-1, 1]) lathe(b.p(-.95, .42 + x * .32, z * .36), b.p(-2, .42 + x * .32, z * .36), [[.03, 0], [.03, .025], [.022, .032], [.001, .032]], { n: 9, ...DARK }); b(-.952, .42, 0, .006, .5, .6, DARK); b(.952, .42, 0, .006, .74, .8, RED);
    }
  }

  piles();
  // everything else is small: one group, which the engine draws only near the camera (box() added groups of its own inside it)
  const from = props.idx.length, groups = props.fine.length; sofas(); poufs(); plants(); racks(); machines(); furnish({ marks, M, C, R, rr, pick, sheet, lathe, cord, arc, ONLY, BACK }); props.fine.length = groups; props.fine.push([from, props.idx.length]);
}
if (typeof module !== 'undefined') module.exports = dressRooms;
