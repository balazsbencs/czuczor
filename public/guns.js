// The four weapons, built from code. Three versions: hi for your own hands, mid for players close to you (desktop only), lo for all others.
function createGuns(T, withMid = false) {
  const POLY = [.040, .041, .044], STEEL = [.105, .108, .115], DARK = [.022, .022, .024], TAN = [.185, .145, .095], WOOD = [.26, .115, .048], BRASS = [.62, .42, .14], RUB = [.016, .016, .017], BARE = [.34, .34, .35], PAINT = [.62, .60, .55], SHELL = [.50, .045, .035], VOID = [.003, .003, .003], GLASS = [.03, .05, .09], RED = [.75, .05, .03];
  const METAL = 16, PLAST = 5, LENS = 14, LO = 0, MID = 1, HI = 2, TINY = .005; // TINY: longest side of the pieces that mid leaves out; from a few metres they only glitter
  // ---- mesh collector: position, normal, uv, colour, material, index ----
  const col = () => ({ p: [], n: [], u: [], c: [], m: [], b: [], i: [], part: 0 });
  const axisOf = (x, y, z) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); return a > b && a > c ? 0 : b > c ? 1 : 2; };
  // Normals are averaged over neighbours that meet at less than 42 degrees, weighted by size: bevels turn round, big faces stay flat.
  const CREASE = Math.cos(42 * Math.PI / 180);
  function put(k, geo, c, mat, M) {
    if (k.least) { geo.computeBoundingBox(); const s = geo.boundingBox.getSize(new T.Vector3()); if (Math.max(s.x, s.y, s.z) < k.least) return; }
    const pos = geo.attributes.position, ix = geo.index, n = ix ? ix.count : pos.count, P = new Float32Array(n * 3), id = new Int32Array(n), spot = new Map(), faces = [], v = new T.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, ix ? ix.getX(i) : i); if (M) v.applyMatrix4(M); v.toArray(P, i * 3);
      const key = Math.round(v.x * 5e4) + ',' + Math.round(v.y * 5e4) + ',' + Math.round(v.z * 5e4); let q = spot.get(key); if (q === undefined) { spot.set(key, q = faces.length); faces.push([]); } faces[q].push(i / 3 | 0); id[i] = q;
    }
    const N = new Float32Array(n), len = new Float32Array(n / 3); // one normal per face, as long as twice its area
    for (let f = 0; f < n; f += 3) { const o = f * 3, ax = P[o + 3] - P[o], ay = P[o + 4] - P[o + 1], az = P[o + 5] - P[o + 2], bx = P[o + 6] - P[o], by = P[o + 7] - P[o + 1], bz = P[o + 8] - P[o + 2]; N[f] = ay * bz - az * by; N[f + 1] = az * bx - ax * bz; N[f + 2] = ax * by - ay * bx; len[f / 3] = Math.hypot(N[f], N[f + 1], N[f + 2]); }
    const seen = new Map();
    for (let i = 0; i < n; i++) {
      const g0 = i / 3 | 0, f = g0 * 3; if (len[g0] < 1e-14) continue; let nx = 0, ny = 0, nz = 0;
      for (const g of faces[id[i]]) { const e = g * 3; if (len[g] > 1e-14 && N[e] * N[f] + N[e + 1] * N[f + 1] + N[e + 2] * N[f + 2] > CREASE * len[g] * len[g0]) { nx += N[e]; ny += N[e + 1]; nz += N[e + 2]; } }
      const w = Math.hypot(nx, ny, nz) || 1, ax = axisOf(N[f], N[f + 1], N[f + 2]); nx /= w; ny /= w; nz /= w;
      const key = id[i] + '|' + Math.round(nx * 60) + '|' + Math.round(ny * 60) + '|' + Math.round(nz * 60) + '|' + ax; let b = seen.get(key);
      if (b === undefined) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; seen.set(key, b = k.p.length / 3); k.p.push(x, y, z); k.n.push(nx, ny, nz); ax == 0 ? k.u.push(z, y) : ax == 1 ? k.u.push(x, z) : k.u.push(x, y); k.c.push(...c); k.m.push(mat); k.b.push(k.part); }
      k.i.push(b);
    }
  }
  const FONT = { A: 'eafaa', B: 'cacac', C: 'e888e', D: 'caaac', E: 'e8c8e', F: 'e8c88', G: 'e8aae', H: 'aaeaa', I: 'e444e', K: 'aacaa', L: '8888e', M: 'aeeaa', N: 'eaaaa', O: 'eaaae', R: 'cacaa', S: 'e8e2e', T: 'e4444', U: 'aaaae', V: 'aaaa4', X: 'aa4aa', 1: '4c44e', '-': '00e00', ' ': '00000' };
  // ---- gun kit. f = metres forward of the trigger, y = up, x = right ----
  function kit(k, level) {
    const hi = level > LO, by = (own, near, far) => level == HI ? own : level == MID ? near : far;
    const FR = new T.Matrix4().makeRotationY(Math.PI / 2), shape = (pts, holes) => { const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); for (const h of holes || []) s.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1])))); return s; };
    const solid = (pts, w, o) => { const b = Math.min(o.b ?? .0025, w * .45); const g = new T.ExtrudeGeometry(shape(pts, o.holes), { depth: Math.max(.0004, w - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: hi ? Math.min(o.seg || (b > .004 ? 5 : 3), by(9, b > .004 ? 3 : 2)) : b > .004 ? 2 : 1, curveSegments: 8 }); g.translate(0, 0, -(w - 2 * b) / 2); return g; };
    const ex = (pts, w, c, m = METAL, o = {}) => put(k, solid(pts, w, o).translate(0, 0, o.x || 0), c, m, FR); // side profile, w wide
    const pr = (f0, f1, sec, c, m = METAL, o = {}) => put(k, solid(sec, f1 - f0, o), c, m, new T.Matrix4().setPosition(0, 0, -(f0 + f1) / 2)); // cross-section (x, y) pushed forward
    const rc = (f0, f1, y0, y1, w, c, m, o = {}) => ex([[f0, y0], [f1, y0], [f1, y1], [f0, y1]], w, c, m, o);
    const bx = (f, y, x, lf, ly, lx, c, m = METAL) => put(k, new T.BoxGeometry(lx, ly, lf), c, m, new T.Matrix4().setPosition(x, y, -f));
    const la = (prof, y, c, m = METAL, o = {}) => put(k, new T.LatheGeometry(prof.map(p => new T.Vector2(Math.max(p[1], 1e-5), p[0])), o.n || by(32, 22, 12)), c, m, new T.Matrix4().makeRotationX(-Math.PI / 2).setPosition(o.x || 0, y, 0)); // turned part: [f, radius]
    const cy = (f0, f1, y, r, c, m = METAL, o = {}) => { const b = Math.min(o.b ?? .0012, r * .3, (f1 - f0) * .3), r1 = o.r1 ?? r; la([[f0, 0], [f0, r - b], [f0 + b, r], [f1 - b, r1], [f1, r1 - b], [f1, 0]], y, c, m, o); };
    const pin = (prof, M, c, m) => put(k, new T.LatheGeometry(prof.map(p => new T.Vector2(Math.max(p[1], 1e-5), p[0])), by(20, 12, 8)), c, m, M);
    const cx = (f, y, r, w, c, m = METAL, x = 0) => { const b = Math.min(.0008, r * .3), h = w / 2; pin([[-h, 0], [-h, r - b], [b - h, r], [h - b, r], [h, r - b], [h, 0]], new T.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x, y, -f), c, m); }; // cross pin
    const uy = (f, y0, y1, r, c, m = METAL, x = 0, r1 = r) => { const b = Math.min(.001, r * .3); pin([[y0, 0], [y0, r - b], [y0 + b, r], [y1 - b, r1], [y1, r1 - b], [y1, 0]], new T.Matrix4().setPosition(x, 0, -f), c, m); }; // upright pin
    const screw = (f, y, x, r = .0035) => { if (!hi) return; const s = Math.sign(x); cx(f, y, r, .003, BARE, METAL, x); cx(f, y, r * .5, .0034, VOID, PLAST, x + s * .0002); };
    const tube = (pts, r, c, m = PLAST) => { if (hi) put(k, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[2], p[1], -p[0]))), by(28, 16), r, by(8, 6)), c, m); };
    const rail = (f0, f1, y, w = .021) => { pr(f0, f1, [[-w * .36, y - .002], [w * .36, y - .002], [w * .36, y + .003], [-w * .36, y + .003]], STEEL, METAL, { b: .0006, seg: 1 }); const h = w / 2; for (let f = f0 + .002; f < f1 - .006; f += .0102) pr(f, f + .0054, [[-h * .74, y + .0025], [h * .74, y + .0025], [h, y + .0050], [h, y + .0062], [h * .76, y + .0086], [-h * .76, y + .0086], [-h, y + .0062], [-h, y + .0050]], STEEL, METAL, { b: .0005, seg: 1 }); };
    const slot = (f, y, l, h) => { const o = [], n = by(8, 5, 3); for (const [c, a0] of [[f + l / 2 - h / 2, -Math.PI / 2], [f - l / 2 + h / 2, Math.PI / 2]]) for (let i = 0; i <= n; i++) { const a = a0 + Math.PI * i / n; o.push([c + Math.cos(a) * h / 2, y + Math.sin(a) * h / 2]); } return o; };
    const arc = (cf, cyy, r, a0, a1, n) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [cf + Math.cos(a) * r, cyy + Math.sin(a) * r]; });
    const smooth = (pts, n = by(6, 4, 2)) => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), true, 'centripetal').getPoints(pts.length * n).slice(0, -1).map(p => [p.x, p.y]); // round off a hand-drawn outline
    const grip = (c = POLY) => {
      ex(smooth([[-.032, -.002], [.008, -.002], [.005, -.022], [-.005, -.034], [-.007, -.050], [-.018, -.070], [-.021, -.092], [-.034, -.101], [-.062, -.093], [-.057, -.070], [-.047, -.046], [-.044, -.022]]), .030, c, PLAST, { b: .010 });
      if (hi) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) bx(-.022 - i * .0034 - j * .0062 + .004, -.030 - i * .0062, s * .0149, .0036, .0036, .0010, DARK, PLAST); // stippled panels
      if (hi) for (let i = 0; i < 5; i++) rc(-.055 - i * .0022, -.049 - i * .0022, -.046 - i * .010, -.0425 - i * .010, .019, DARK, PLAST, { b: .001 });
    };
    const guard = (c = STEEL) => {
      ex([...arc(.022, -.010, .031, -Math.PI, 0, by(20, 14, 7)), [.050, -.004], ...arc(.022, -.010, .0265, 0, -Math.PI, by(20, 14, 7)), [-.008, -.004]], .012, c, METAL, { b: .0016 });
      ex(smooth([[.013, .000], [.023, .000], [.0215, -.010], [.0230, -.020], [.0205, -.030], [.0165, -.029], [.0175, -.020], [.0155, -.010]]), .0068, BARE, METAL, { b: .0018 });
    };
    const text = (str, f, y, h, x, c = PAINT) => { if (!hi) return; const u = h / 5, s = Math.sign(x); let q = f; for (const ch of str) { const g = FONT[ch] || FONT['-']; [...g].forEach((row, r) => { const bits = parseInt(row, 16); for (let b = 0; b < 3; b++) if (bits & (8 >> b)) bx(q + s * (b + .5) * u, y - (r + .5) * u, x, u * .92, u * .92, .0003, c, PLAST); }); q += s * 4 * u; } }; // s: which side it is read from
    const part = id => { k.part = id; }; // what follows moves as: 0 gun, 2 magazine or shell, 3 slide, bolt or pump (1 and 4 are the hands, see models.js)
    return { part, ex, pr, rc, bx, la, cy, cx, uy, screw, tube, rail, slot, arc, smooth, grip, guard, text, hi, by };
  }

  // holographic sight. The eye line runs at y = .086; the dot itself is drawn by the shader in models.js
  function holo({ ex, pr, rc, cx, uy, screw, hi, by }) {
    const rr = (w, y0, y1, r) => { const o = [], n = by(6, 4, 2); for (const [x, y, a0] of [[w - r, y1 - r, 0], [r - w, y1 - r, Math.PI / 2], [r - w, y0 + r, Math.PI], [w - r, y0 + r, -Math.PI / 2]]) for (let i = 0; i <= n; i++) { const a = a0 + Math.PI / 2 * i / n; o.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return o; };
    pr(-.014, .066, [[-.0125, .0575], [.0125, .0575], [.0155, .0615], [.0155, .0680], [-.0155, .0680], [-.0155, .0615]], DARK, METAL, { b: .0012 });
    pr(-.012, .028, rr(.0165, .0655, .0720, .003), POLY, PLAST, { b: .0016 }); // battery and electronics
    pr(.026, .058, rr(.0212, .0655, .1072, .0075), DARK, METAL, { b: .0014, holes: [rr(.0176, .0692, .1036, .0050).reverse()] }); // hood
    for (const s of [-1, 1]) { ex([[-.004, .066], [.028, .066], [.028, .098], [.020, .094], [.010, .078], [-.004, .073]], .0026, DARK, METAL, { b: .0009, x: s * .0198 }); screw(.034, .0705, s * .0214); screw(.050, .0705, s * .0214); }
    if (hi) { for (const x of [-.0070, .0070]) { rc(-.0136, -.0110, .0665, .0705, .009, RUB, PLAST, { b: .0008, x }); } for (let i = 0; i < 5; i++) rc(.031 + i * .0052, .0336 + i * .0052, .1064, .1080, .024, DARK, METAL, { b: .0004, seg: 1 }); }
    cx(.006, .0635, .0062, .010, STEEL, METAL, .0195); cx(.006, .0635, .0030, .012, BARE, METAL, .0195); rc(.044, .062, .0600, .0650, .005, STEEL, METAL, { b: .001, x: -.0178 }); // lock nut and lever
  }

  const GUN = {
    carbine(K) { const { ex, pr, rc, bx, la, cy, cx, uy, screw, tube, rail, slot, smooth, grip, guard, text, hi, by } = K;
      // lower and upper receiver
      ex([[-.044, -.004], [-.044, .016], [-.036, .023], [.150, .023], [.150, -.004], [.143, -.030], [.133, -.053], [.062, -.053], [.057, -.020], [.049, -.006]], .0290, POLY, METAL, { b: .0034 });
      ex([[.060, -.053], [.135, -.053], [.138, -.044], [.059, -.044]], .0325, POLY, METAL, { b: .002 }); // flared magwell
      pr(-.042, .160, [[-.0150, .0200], [.0150, .0200], [.0165, .0260], [.0165, .0400], [.0120, .0490], [.0085, .0520], [-.0085, .0520], [-.0120, .0490], [-.0165, .0400], [-.0165, .0260]], POLY, METAL, { b: .0022 }); rail(-.036, .158, .0515);
      rc(.040, .108, .0265, .0435, .0100, VOID, PLAST, { b: .0008, x: .0121 }); rc(.044, .100, .0295, .0405, .0100, BARE, METAL, { b: .0015, x: .0125 }); if (hi) { for (let i = 0; i < 3; i++) cx(.054 + i * .013, .0345, .0028, .0100, VOID, PLAST, .0127); rc(.040, .108, .0205, .0250, .0040, DARK, METAL, { b: .001, x: .0170 }); cx(.074, .0235, .0022, .003, STEEL, METAL, .0175); } // bolt and dust cover
      ex([[.014, .024], [.040, .024], [.030, .046], [.014, .044]], .0070, POLY, METAL, { b: .002, x: .0182 }); cx(.014, .036, .0062, .013, STEEL, METAL, .0215); cx(.014, .036, .0044, .015, BARE, METAL, .0215); // shell deflector, forward assist
      for (const f of [-.032, .134]) { cx(f, .010, .0040, .0322, STEEL); if (hi) cx(f, .010, .0018, .0328, VOID, PLAST); } for (const f of [.008, .030]) cx(f, .006, .0026, .0304, BARE);
      cx(-.012, .009, .0058, .0330, STEEL); ex(smooth([[-.012, .012], [-.004, .013], [.008, .011], [.010, .0085], [.006, .007], [-.008, .006], [-.016, .008]]), .004, BARE, METAL, { b: .0012, x: -.0180 }); if (hi) { rc(-.026, -.022, .0125, .0145, .0304, RED, PLAST, { b: .0003 }); rc(-.012, -.008, .0165, .0185, .0304, PAINT, PLAST, { b: .0003 }); } // selector
      rc(.056, .072, -.012, .000, .0335, STEEL, METAL, { b: .0018 }); ex(smooth([[.066, .022], [.074, .022], [.076, .010], [.084, .000], [.080, -.006], [.068, .002]]), .004, STEEL, METAL, { b: .0012, x: -.0170 }); // magazine and bolt catches
      rc(-.058, -.034, .0425, .0500, .018, STEEL, METAL, { b: .0018 }); ex([[-.056, .043], [-.044, .043], [-.044, .050], [-.056, .050]], .046, STEEL, METAL, { b: .0022 }); if (hi) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) bx(-.0565, .0465, s * (.013 + i * .0024), .0016, .006, .0010, DARK); // charging handle
      text('SEV-1', .126, .0140, .0062, -.01480); text('HOTFIX', .110, -.0290, .0038, -.01478); text('LGTM', .048, .0150, .0050, .01480);
      // handguard: slotted, core and barrel show through
      const hs = []; for (let i = 0; i < 6; i++) hs.push(slot(.192 + i * .036, .0350, .027, .0085)); if (hi) for (let i = 0; i < 6; i++) hs.push(slot(.192 + i * .036, .0180, .024, .0052));
      ex([[.158, .0125], [.158, .0570], [.396, .0570], [.404, .0480], [.396, .0180], [.386, .0080], [.170, .0060]], .0420, TAN, PLAST, { b: .0085, holes: hs }); la([[.160, .010], [.160, .0150], [.392, .0150], [.392, .009]], .034, DARK); rail(.164, .394, .0565);
      if (hi) { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) screw(.174 + i * .054, .0480, s * .0206, .0026); for (const f of [.205, .300]) { pr(f - .038, f + .038, [[-.0125, .0560], [.0125, .0560], [.0125, .0670], [.0090, .0705], [-.0090, .0705], [-.0125, .0670]], RUB, PLAST, { b: .0014 }); for (let i = 0; i < 9; i++) rc(f - .034 + i * .0080, f - .0305 + i * .0080, .0695, .0718, .019, RUB, PLAST, { b: .0006, seg: 1 }); } } // rail covers
      for (let i = 0; i < 6; i++) rc(.178 + i * .036, .201 + i * .036, .0035, .0110, .024, TAN, PLAST, { b: .003 });
      // barrel, gas block, compensator
      la([[.390, .0105], [.402, .0105], [.404, .0090], [.424, .0088], [.424, .0140], [.427, .0150], [.443, .0150], [.446, .0140], [.446, .0086], [.516, .0082], [.518, .0110], [.521, .0118], [.527, .0118], [.529, .0100]], .034, STEEL);
      la([[.527, .0106], [.530, .0124], [.558, .0128], [.566, .0140], [.573, .0136], [.575, .0122], [.575, .0062], [.556, .0050]], .034, DARK); for (let i = 0; i < 3; i++) { rc(.533 + i * .010, .5385 + i * .010, .0300, .0380, .0268, VOID, PLAST, { b: .0008 }); if (hi) rc(.533 + i * .010, .5385 + i * .010, .0420, .0474, .010, VOID, PLAST, { b: .0006 }); } uy(.435, .046, .053, .0046, STEEL);
      // magazine: curved, ribbed, with a round-count window
      K.part(2); { const n = by(16, 11, 6), q = [], r = [], P = t => [.0665 + t * t * .038 + t * .004, -.046 - t * .130]; for (let i = 0; i <= n; i++) { const t = i / n, [f, y] = P(t); q.push([f, y]); r.unshift([f + .056 - t * .003, y + t * .013]); } ex([...q, ...r], .0232, POLY, PLAST, { b: .0036 }); for (let i = 1; i < 10; i++) { if (!hi && i % 2) continue; const [f, y] = P(i / 10.6), t = i / 10.6; ex([[f + .012, y + t * .003], [f + .049, y + t * .011], [f + .049, y + .0052 + t * .011], [f + .012, y + .0052 + t * .003]], .0252, DARK, PLAST, { b: .0014 }); }
        const [f, y] = P(1); ex([[f - .003, y - .010], [f + .055, y + .004], [f + .057, y + .016], [f - .002, y + .002]], .0276, RUB, PLAST, { b: .003 }); if (hi) for (let i = 0; i < 5; i++) { const [a, b] = P(.25 + i * .11); bx(a + .0065, b, -.0117, .004, .007, .0006, BRASS); } }
      K.part(0); grip(); guard();
      // receiver extension and a slim stock
      la([[-.046, .0165], [-.048, .0182], [-.056, .0182], [-.058, .0150], [-.060, .0140], [-.196, .0140], [-.198, .0125], [-.198, 0]], .0255, STEEL); if (hi) { for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; bx(-.052, .0255 + Math.sin(t) * .0181, Math.cos(t) * .0181, .0050, .0032, .0032, VOID, PLAST); } for (let i = 0; i < 5; i++) uy(-.080 - i * .016, .0100, .0118, .0030, VOID, PLAST); }
      ex(smooth([[-.118, .0420], [-.228, .0425], [-.238, .036], [-.240, -.060], [-.226, -.070], [-.212, -.058], [-.186, -.018], [-.150, .002], [-.118, .008]], by(5, 3, 2)), .0310, POLY, PLAST, { b: .0075, holes: [slot(-.196, .006, .034, .012), [[-.216, -.006], [-.222, -.040], [-.216, -.044], [-.200, -.018], [-.198, -.008]]] });
      ex(smooth([[-.236, .042], [-.246, .040], [-.249, -.010], [-.246, -.064], [-.236, -.070]]), .0325, RUB, PLAST, { b: .004 }); if (hi) for (let i = 0; i < 9; i++) rc(-.2505, -.2465, -.058 + i * .0112, -.0525 + i * .0112, .027, RUB, PLAST, { b: .001 }); rc(-.148, -.126, -.004, .010, .011, STEEL, METAL, { b: .002 }); cx(-.176, .034, .0055, .0335, STEEL); cx(-.176, .034, .0030, .0340, VOID, PLAST);
      holo(K);
      // weapon light with its lead, folded sights
      la([[.292, 0], [.292, .0100], [.294, .0116], [.300, .0120], [.352, .0120], [.356, .0132], [.360, .0128], [.366, .0150], [.386, .0166], [.389, .0160], [.389, .0140], [.386, .0138]], .0350, DARK, METAL, { x: .0350 }); la([[.3862, 0], [.3862, .0138]], .0350, GLASS, LENS, { x: .0350 }); la([[.3866, 0], [.3866, .0040]], .0350, [.9, .88, .8], LENS, { x: .0350 }); if (hi) for (let i = 0; i < 5; i++) la([[.310 + i * .008, .0110], [.311 + i * .008, .0126], [.3135 + i * .008, .0126], [.3145 + i * .008, .0110]], .0350, DARK, METAL, { x: .0350 });
      rc(.318, .342, .0270, .0430, .0150, DARK, METAL, { b: .002, x: .0245 }); cx(.330, .0350, .0050, .004, BARE, METAL, .0480); tube([[.294, .036, .036], [.276, .046, .030], [.258, .060, .018], [.246, .068, .010]], .0019, RUB);
      rc(.372, .394, .0640, .0690, .0190, STEEL, METAL, { b: .0016 }); rc(.350, .374, .0650, .0690, .0110, STEEL, METAL, { b: .0014 }); rc(-.036, -.018, .0590, .0650, .0200, STEEL, METAL, { b: .0016 });
      return { tip: .575, y: .034, L: [-.012, -.014, -.255], hold: [0, .0035, -.235], cup: [0, -.067, -.018], sight: [.086, .02], eject: [.075, .036] }; },
    shotgun(K) { const { ex, pr, rc, bx, la, cy, cx, uy, screw, tube, rail, smooth, guard, text, hi, by } = K;
      ex(smooth([[-.052, .004], [-.058, .030], [-.046, .045], [-.020, .053], [.080, .054], [.168, .054], [.176, .044], [.177, .014], [.166, -.010], [.110, -.013], [.060, -.013], [.020, -.008], [-.030, -.006]], by(5, 3, 2)), .0385, STEEL, METAL, { b: .0085 });
      rc(.058, .134, .0205, .0430, .0100, VOID, PLAST, { b: .001, x: .0146 }); rc(.062, .128, .0240, .0395, .0100, BARE, METAL, { b: .003, x: .0152 }); if (hi) { cx(.074, .0320, .0040, .0100, STEEL, METAL, .0156); rc(.100, .124, .0275, .0360, .0100, STEEL, METAL, { b: .0015, x: .0156 }); }
      guard(); for (const f of [-.020, .030, .140]) { cx(f, .006, .0044, .0394, BARE); if (hi) cx(f, .006, .0018, .0400, VOID, PLAST); } uy(-.036, .049, .0565, .0056, BARE); if (hi) bx(-.028, .0540, 0, .003, .002, .005, RED, PLAST); ex(smooth([[.052, -.012], [.070, -.012], [.074, -.024], [.066, -.028], [.056, -.022]]), .006, STEEL, METAL, { b: .0016, x: -.012 });
      text('ROLLBACK', .136, .0125, .0072, -.01930); text('FORCE', -.004, .0400, .0050, -.01930); rail(-.018, .150, .0520, .0170);
      // barrel under a vented rib, magazine tube, clamp
      la([[.168, .0165], [.182, .0160], [.200, .0138], [.420, .0126], [.594, .0122], [.596, .0142], [.600, .0150], [.612, .0150], [.615, .0140], [.615, .0098], [.590, .0092]], .038, STEEL);
      la([[.168, .0130], [.560, .0130], [.562, .0148], [.564, .0154], [.580, .0154], [.583, .0146], [.584, .0080], [.584, 0]], .010, STEEL); if (hi) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; bx(.572, .010 + Math.sin(a) * .0152, Math.cos(a) * .0152, .012, .0018, .0018, DARK); }
      ex(smooth([[.532, .000], [.552, .000], [.554, .026], [.552, .052], [.532, .052], [.530, .026]]), .0180, STEEL, METAL, { b: .004 }); cx(.542, .025, .0036, .0240, BARE); rc(.180, .604, .0545, .0568, .0072, STEEL, METAL, { b: .0006, seg: 1 }); for (let i = 0; i < 17; i++) rc(.186 + i * .025, .192 + i * .025, .0480, .0552, .0050, STEEL, METAL, { b: .0004, seg: 1 }); if (hi) for (let i = 0; i < 70; i++) bx(.186 + i * .0059, .0571, 0, .0022, .0006, .0068, DARK); uy(.606, .0560, .0606, .0021, BRASS);
      // pump
      K.part(3); ex(smooth([[.262, -.010], [.262, .016], [.272, .028], [.300, .031], [.404, .031], [.430, .027], [.441, .014], [.441, -.008], [.428, -.019], [.400, -.023], [.300, -.023], [.272, -.019]], by(5, 3, 2)), .0470, WOOD, PLAST, { b: .0140 }); for (let i = 0; i < 10; i++) { if (!hi && i % 2) continue; pr(.290 + i * .0135, .2955 + i * .0135, [[-.0238, -.012], [-.0150, -.0236], [.0150, -.0236], [.0238, -.012], [.0238, .016], [.0160, .0290], [-.0160, .0290], [-.0238, .016]], [.115, .048, .020], PLAST, { b: .0014 }); } for (const s of [-1, 1]) rc(.170, .275, .0085, .0165, .0030, STEEL, METAL, { b: .0008, x: s * .0150 });
      K.part(2); cy(.064, .120, .018, .0100, SHELL, PLAST); cy(.052, .066, .018, .0104, BRASS); K.part(0); // the shell that goes in; it waits inside the receiver
      // stock with a comb, a checkered wrist and a recoil pad
      ex(smooth([[-.044, .040], [-.052, .008], [-.044, -.010], [-.040, -.030], [-.052, -.056], [-.074, -.070], [-.096, -.058], [-.112, -.044], [-.160, -.048], [-.250, -.074], [-.332, -.098], [-.338, -.040], [-.336, .012], [-.300, .026], [-.200, .030], [-.120, .026], [-.080, .034]], by(5, 3, 2)), .0370, WOOD, PLAST, { b: .0135 });
      if (hi) for (const s of [-1, 1]) for (let i = 0; i < 11; i++) for (let j = 0; j < 5; j++) bx(-.056 - i * .0040 - (j % 2) * .002, -.014 - j * .0050 - i * .0008, s * .0184, .0028, .0036, .0012, [.12, .05, .02], PLAST);
      ex(smooth([[-.334, .014], [-.350, .010], [-.356, -.040], [-.350, -.098], [-.334, -.100]]), .0390, RUB, PLAST, { b: .006 }); rc(-.3365, -.3335, -.098, .012, .0382, PAINT, PLAST, { b: .001 }); cx(-.285, -.078, .0050, .030, BARE);
      // spare shells on the left
      rc(-.004, .128, -.006, .044, .0050, RUB, PLAST, { b: .0016, x: -.0215 }); for (let i = 0; i < 5; i++) { const f = .012 + i * .0250, x = -.0325; uy(f, -.0140, -.0020, .0104, BRASS, METAL, x); uy(f, -.0150, -.0135, .0114, BRASS, METAL, x); uy(f, -.0025, .0440, .0100, SHELL, PLAST, x); if (hi) { uy(f, .0425, .0450, .0088, [.30, .02, .02], PLAST, x, .0060); uy(f, .0060, .0230, .0106, RUB, PLAST, x); } }
      return { tip: .615, y: .038, L: [-.012, -.030, -.330], hold: [0, -.023, -.302], cup: [-.020, .030, 0], sight: [.066, .10], eject: [.095, .034] }; },
    sniper(K) { const { ex, pr, rc, bx, la, cy, cx, uy, screw, tube, rail, slot, smooth, grip, guard, text, hi, by } = K;
      // chassis
      ex(smooth([[-.062, -.004], [-.064, .020], [-.052, .028], [.200, .028], [.405, .024], [.432, .016], [.430, .002], [.412, -.010], [.300, -.016], [.200, -.022], [.155, -.034], [.070, -.034], [.054, -.018], [.044, -.006]], by(5, 3, 2)), .0440, TAN, PLAST, { b: .0105, holes: [slot(.255, .003, .046, .010), slot(.315, .004, .046, .010), slot(.375, .005, .046, .010)] }); rc(.215, .412, -.006, .016, .024, DARK, METAL); if (hi) for (const f of [-.040, .190, .222, .404]) for (const s of [-1, 1]) screw(f, .010, s * .0218, .0036);
      la([[-.060, .0150], [-.056, .0180], [.186, .0180], [.192, .0165], [.192, .008]], .038, STEEL); rc(.058, .132, .0320, .0520, .0350, VOID, PLAST, { b: .002, x: .0025 }); la([[.050, .0100], [.050, .0122], [.140, .0122], [.140, .0100]], .038, BARE); if (hi) for (let i = 0; i < 4; i++) rc(.062 + i * .016, .066 + i * .016, .0480, .0508, .008, STEEL, METAL, { b: .0008 }); rail(-.048, .186, .0545);
      text('ROOT CAUSE', .176, .0170, .0066, -.02215); text('BIG-O', .050, .0110, .0052, .02215);
      // fluted heavy barrel and brake
      la([[.186, .0160], [.212, .0155], [.240, .0132], [.752, .0104], [.754, .0120], [.758, .0126], [.768, .0126]], .038, STEEL); if (hi) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; rc(.300, .700, .0364 + Math.sin(a) * .0112, .0396 + Math.sin(a) * .0112, .0032, VOID, METAL, { b: .0012, x: Math.cos(a) * .0112 }); }
      la([[.766, .0130], [.769, .0168], [.774, .0176], [.826, .0176], [.834, .0168], [.840, .0140], [.840, .0066], [.812, .0060]], .038, DARK); for (let i = 0; i < 4; i++) rc(.7760 + i * .0135, .7835 + i * .0135, .0290, .0470, .0360, VOID, PLAST, { b: .0014 });
      // bolt
      K.part(3); la([[-.114, 0], [-.114, .0110], [-.110, .0135], [-.066, .0135], [-.060, .0145]], .038, BARE); if (hi) for (let i = 0; i < 3; i++) la([[-.104 + i * .008, .0128], [-.103 + i * .008, .0142], [-.100 + i * .008, .0142], [-.099 + i * .008, .0128]], .038, STEEL); cx(-.022, .0370, .0056, .032, BARE, METAL, .0340); ex(smooth([[-.028, .040], [-.016, .040], [-.020, .020], [-.030, .012], [-.036, .018]]), .008, BARE, METAL, { b: .003, x: .0500 });
      { const g = [], n = by(14, 9, 6); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; g.push([-.030 + Math.sin(a) * .0135, Math.cos(a) * .0135]); } la(g, .0120, DARK, METAL, { x: .0560 }); }
      // magazine, grip, stock
      K.part(2); ex([[.074, -.082], [.150, -.074], [.152, -.024], [.074, -.024]], .0270, DARK, METAL, { b: .0034 }); if (hi) for (let i = 0; i < 3; i++) ex([[.084, -.070 + i * .013], [.142, -.064 + i * .013], [.142, -.059 + i * .013], [.084, -.065 + i * .013]], .0284, DARK, METAL, { b: .0012 }); ex([[.070, -.088], [.153, -.080], [.153, -.072], [.070, -.080]], .0300, RUB, PLAST, { b: .003 }); K.part(0); grip(TAN); guard();
      ex(smooth([[-.054, .022], [-.058, -.004], [-.112, -.010], [-.190, -.040], [-.250, -.070], [-.322, -.076], [-.330, -.060], [-.330, .012], [-.318, .024], [-.200, .024]], by(5, 3, 2)), .0350, TAN, PLAST, { b: .0095, holes: [smooth([[-.150, -.006], [-.215, -.034], [-.262, -.046], [-.276, -.036], [-.276, -.008], [-.262, .000]], 3)] });
      ex(smooth([[-.122, .026], [-.130, .046], [-.150, .054], [-.236, .054], [-.254, .046], [-.258, .026]]), .0330, RUB, PLAST, { b: .010 }); for (const f of [-.160, -.225]) uy(f, .010, .030, .0050, BARE); cx(-.192, .034, .0090, .0400, DARK); ex(smooth([[-.328, .030], [-.344, .028], [-.350, -.024], [-.344, -.080], [-.328, -.082]]), .0400, RUB, PLAST, { b: .006 }); if (hi) for (let i = 0; i < 8; i++) rc(-.3515, -.3470, -.070 + i * .0122, -.0640 + i * .0122, .033, RUB, PLAST, { b: .001 });
      // scope: turned body, lenses, turrets with knurling, rings
      la([[-.120, .0186], [-.121, .0204], [-.117, .0216], [-.088, .0216], [-.084, .0206], [-.080, .0200], [-.064, .0200], [-.052, .0152], [.108, .0152], [.140, .0200], [.196, .0262], [.200, .0272], [.246, .0272], [.250, .0262], [.250, .0240], [.244, .0236]], .098, DARK); la([[.2440, 0], [.2440, .0238]], .098, GLASS, LENS); la([[-.1180, .0190], [-.1180, 0]], .098, GLASS, LENS); if (hi) { for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; bx(-.0720, .098 + Math.sin(a) * .0202, Math.cos(a) * .0202, .014, .0022, .0022, RUB, PLAST); } la([[.204, .0270], [.2045, .0277], [.2075, .0277], [.208, .0270]], .098, [.45, .30, .08]); }
      uy(.050, .1100, .1210, .0135, DARK); uy(.050, .1200, .1340, .0118, DARK); cx(.050, .098, .0135, .010, DARK, METAL, .0185); cx(.050, .098, .0118, .016, DARK, METAL, .0280); cx(.050, .098, .0135, .010, DARK, METAL, -.0185); if (hi) { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; bx(.050 + Math.cos(a) * .0118, .1285, Math.sin(a) * .0118, .0014, .0090, .0014, STEEL); bx(.050 + Math.cos(a) * .0118, .098 + Math.sin(a) * .0118, .0300, .0014, .0014, .0100, STEEL); } for (let i = 0; i < 6; i++) bx(.0420 + i * .003, .1215, -.0122, .0006, i % 3 ? .0022 : .0040, .0004, PAINT, PLAST); }
      for (const f of [.000, .092]) { la([[f, .0156], [f, .0186], [f + .002, .0194], [f + .018, .0194], [f + .020, .0186], [f + .020, .0156]], .098, STEEL); rc(f, f + .020, .0580, .0860, .0240, STEEL, METAL, { b: .003 }); rc(f + .001, f + .019, .0940, .1020, .0480, STEEL, METAL, { b: .0024 }); for (const s of [-1, 1]) { screw(f + .010, .066, s * .0124, .0036); if (hi) for (const d of [.005, .015]) uy(f + d, .1012, .1030, .0020, VOID, PLAST, s * .0212); } }
      // folded bipod
      rc(.392, .418, -.026, -.006, .030, DARK, METAL, { b: .003 }); cx(.405, -.018, .0050, .0460, BARE); for (const s of [-1, 1]) { la([[.250, 0], [.250, .0062], [.254, .0072], [.268, .0072], [.270, .0048], [.318, .0048], [.320, .0066], [.398, .0066], [.400, .0050]], -.022, DARK, METAL, { x: s * .0200 }); if (hi) for (let i = 0; i < 4; i++) la([[.276 + i * .010, .0046], [.277 + i * .010, .0056], [.279 + i * .010, .0056], [.280 + i * .010, .0046]], -.022, BARE, METAL, { x: s * .0200 }); }
      return { tip: .84, y: .038, L: [-.012, -.030, -.300], hold: [0, -.021, -.205], cup: [0, -.007, -.057], sight: [.098, .06], eject: [.06, .04] }; },
    pistol(K) { const { ex, pr, rc, bx, la, cy, cx, uy, screw, slot, arc, smooth, guard, text, hi, by } = K;
      // slide with serrations, ejection port and barrel
      K.part(3); pr(-.043, .148, [[-.0120, .0125], [.0120, .0125], [.0132, .0170], [.0132, .0380], [.0095, .0480], [-.0095, .0480], [-.0132, .0380], [-.0132, .0170]], STEEL, METAL, { b: .0022 }); for (const [f0, n] of [[-.036, 8], [.106, 6]]) for (let i = 0; i < n; i++) { if (!hi && i % 2) continue; ex([[f0 + i * .0050, .0170], [f0 + .0024 + i * .0050, .0170], [f0 + .0044 + i * .0050, .0400], [f0 + .0020 + i * .0050, .0400]], .0274, DARK, METAL, { b: .0006, seg: 1 }); }
      rc(.028, .070, .0330, .0486, .0210, VOID, PLAST, { b: .0008, x: .0030 }); rc(.031, .067, .0340, .0478, .0190, BARE, METAL, { b: .0022, x: .0020 }); if (hi) { rc(.010, .030, .0400, .0425, .0274, BARE, METAL, { b: .0006 }); for (let i = 0; i < 3; i++) rc(.0820 + i * .0075, .0865 + i * .0075, .0440, .0484, .0120, VOID, PLAST, { b: .0008 }); }
      la([[.140, .0072], [.1520, .0072], [.1545, .0064], [.1550, .0058], [.1550, .0046], [.130, .0042]], .032, BARE); la([[.1440, .0056], [.1490, .0052], [.1490, .0022], [.146, 0]], .0190, STEEL);
      // sights with dots
      ex([[-.036, .0470], [-.024, .0470], [-.026, .0560], [-.035, .0560]], .0070, DARK, METAL, { b: .0008, x: -.0068 }); ex([[-.036, .0470], [-.024, .0470], [-.026, .0560], [-.035, .0560]], .0070, DARK, METAL, { b: .0008, x: .0068 }); rc(-.037, -.023, .0466, .0510, .0204, DARK, METAL, { b: .0008 }); rc(.128, .137, .0470, .0555, .0036, DARK, METAL, { b: .0006 }); for (const [f, x] of [[-.0362, -.0066], [-.0362, .0066], [.1278, 0]]) bx(f, .0533, x, .0006, .0022, .0022, [.05, .16, .05], 4);
      K.part(0);
      // frame, rail, controls
      ex(smooth([[-.052, .0140], [-.046, .0060], [-.034, -.0060], [.044, -.0060], [.056, -.0020], [.138, .0000], [.142, .0060], [.141, .0135], [.040, .0140]], by(5, 3, 2)), .0255, POLY, PLAST, { b: .0040 }); for (let i = 0; i < 3; i++) rc(.086 + i * .016, .0935 + i * .016, -.0030, .0030, .0236, DARK, PLAST, { b: .0008 });
      ex(smooth([[.004, .0085], [.030, .0095], [.034, .0070], [.026, .0050], [.006, .0050]]), .0030, STEEL, METAL, { b: .0010, x: -.0136 }); cx(.040, .0060, .0030, .0272, BARE); cx(.066, .0060, .0026, .0268, BARE); cx(-.012, -.0160, .0042, .0300, STEEL); rc(.050, .064, .0070, .0110, .0276, STEEL, METAL, { b: .0010 });
      ex(smooth([[-.040, .002], [.008, -.004], [.006, -.020], [-.002, -.034], [-.004, -.052], [-.014, -.070], [-.018, -.094], [-.036, -.099], [-.062, -.092], [-.060, -.070], [-.050, -.048], [-.050, -.024], [-.054, -.004]]), .0290, POLY, PLAST, { b: .0090 }); if (hi) for (const s of [-1, 1]) for (let i = 0; i < 11; i++) for (let j = 0; j < 6; j++) bx(-.012 - i * .0032 - j * .0055 + (j % 2) * .001, -.026 - i * .0056, s * .0144, .0034, .0034, .0010, DARK, PLAST);
      K.part(2); rc(-.064, -.016, -.1070, -.0960, .0268, RUB, PLAST, { b: .0036 }); ex([[-.050, -.098], [-.022, -.098], [-.016, -.010], [-.040, -.010]], .0190, STEEL, METAL, { b: .002 }); K.part(0); guard(POLY); text('OOM', .098, .0240, .0060, -.01325); text('LGTM', .096, .0240, .0052, .01325);
      return { tip: .155, y: .032, L: [-.010, -.050, -.012], sight: [.060, .10], eject: [.048, .044] }; }
  };
  // tip: muzzle. L: left hand in first person. hold: where a long gun rests on the left hand of another player; cup: how far from there to below the magazine, beyond moves.js
  const info = {}, hi = {}, mid = {}, lo = {};
  for (const w in GUN) { const a = col(), b = col(); info[w] = GUN[w](kit(a, HI)); GUN[w](kit(b, LO)); hi[w] = a; lo[w] = b; if (withMid) { mid[w] = { ...col(), least: TINY }; GUN[w](kit(mid[w], MID)); } }
  return { info, hi, mid, lo };
}
