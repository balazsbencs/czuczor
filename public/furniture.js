// Office furniture up close: chairs, desks, monitors, keyboards, desk screens, cabinets and fridges. rooms.js calls this and gives its shape helpers.
// Only the full version has these (see rooms.js). Nothing here blocks movement or bullets, so no shape may stand out more than a few centimetres.
function dressFurniture({ marks, M, C, R, rr, pick, sheet, lathe, cord, arc, ONLY, BACK }) {
  const TAU = Math.PI * 2, sub = (a, b) => a.map((e, k) => e - b[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return v.map(e => e / l); };
  const BLACK = { mat: M.trim, col: C.black }, PLASTIC = { mat: M.lam, col: [.05, .05, .055] }, STEEL = { mat: M.trim, col: C.steel }, DARK = { mat: M.lam, col: [.012, .012, .014] }, CLOTH = { mat: M.fabric, col: [.085, .085, .093] }, PIPING = { mat: M.fabric, col: [.15, .15, .16], n: 4 };

  // a part that is turned within a piece of furniture. It places boxes like the furniture itself, and `p` gives world points
  function part(b, at, { rx = 0, ry = 0, rz = 0 } = {}) {
    const [a, d, c, e, f, g] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
    const to = (x, y, z) => { const X = x * f - y * g, y1 = x * g + y * f, Y = y1 * a - z * d, Z = y1 * d + z * a; return [at[0] + X * c + Z * e, at[1] + Y, at[2] - X * e + Z * c]; };
    return Object.assign((x, y, z, sx, sy, sz, o) => b(...to(x, y, z), sx, sy, sz, { ...o, rx, ry, rz }), { to, p: (x, y, z) => b.p(...to(x, y, z)) });
  }
  // a smooth surface from a formula: at(s, t) with s and t from -1 to 1. `out` is a point on the side that shows
  function skin(at, out, { nu = 7, nv = 7, w = .4, h = .4, shade, ...o }) {
    const e = .02, t0 = R() * 9; sheet(nu, nv, (i, j) => { const s = i / nu * 2 - 1, t = j / nv * 2 - 1, p = at(s, t), n = unit(cross(sub(at(s + e, t), at(s - e, t)), sub(at(s, t + e), at(s, t - e)))), k = n.reduce((a, c, x) => a + c * (out[x] - p[x]), 0) < 0 ? -1 : 1; return { p, n: n.map(c => c * k), uv: [t0 + s * w / 2, t0 + t * h / 2], k: shade ? shade(s, t) : 1 }; }, o);
  }
  const dome = (s, t, e = 6) => (1 - Math.abs(s) ** e) * (1 - Math.abs(t) ** e), seam = (s, t) => .55 + .45 * Math.min(1, dome(s, t) * 2.5), outline = (w, h, r) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([x, y, q]) => arc(x * (w / 2 - r), y * (h / 2 - r), r, q * Math.PI / 2, (q + 1) * Math.PI / 2, 2));

  // ---- office chairs. A fallen one lies on its back, so each of its parts has a place of its own ----
  // seat(x, y, z): y up from the middle of the cushion, front at -z. rest(x, y, z): y up along the backrest, rear at +z
  function chairs() {
    for (const { b, down } of marks.chairs) {
      const bend = down ? 0 : -.5, s0 = down ? part(b, [0, .28, 0], { rx: .1 }) : part(b, [0, .48, 0]), r0 = down ? part(b, [0, .1, -.38], { rx: -.1 }) : part(b, [0, .875, .25], { rx: .12 });
      const seat = (x, y, z) => down ? s0.p(x, -z, -y) : s0.p(x, y, z), rest = (x, y, z) => down ? r0.p(x, -z, -y) : r0.p(x, y, z + bend * x * x), hr = down ? .30 : .29, thick = down ? .03 : .0275;
      // seat: a padded top with a sewn edge, and a plastic pan below
      cord(outline(.496, .486, .05).map(([x, z]) => seat(x, .004, z)), .0055, { ...PIPING, closed: 1 }); skin((s, t) => seat(s * .205, .040 + .017 * dome(s, t, 4) - .010 * s * s * t * t, t * .20), seat(0, 1, 0), { ...CLOTH, shade: seam });
      skin((s, t) => seat(s * .20, -.040 - .014 * dome(s, t), t * .19), seat(0, -1, 0), { ...PLASTIC, nu: 5, nv: 5 });
      // backrest: two pads in front, a ribbed shell behind
      cord(outline(.452, hr * 2, .05).map(([x, y]) => rest(x, y, 0)), .0055, { ...PIPING, closed: 1 });
      for (const [y, h] of [[-.135, .125], [.135, .125]]) skin((s, t) => rest(s * .195, y + t * h, -thick + .004 - .017 * dome(s, t, 4)), rest(0, y, -2), { ...CLOTH, nv: 5, w: .39, h: .25, shade: seam });
      if (!down) { // of a fallen one, this side lies on the floor
        skin((s, t) => rest(s * .19, t * .25, thick - .006 + .017 * dome(s, t)), rest(0, 0, 2), { ...PLASTIC, nu: 6, nv: 6, w: .38, h: .5 }); for (let i = 0; i < 5; i++) cord([-.15, -.07, 0, .07, .15].map(x => rest(x, -.13 + i * .075, thick + .0105)), .0045, { ...PLASTIC, col: [.075, .075, .08], n: 4 });
        cord([-.13, 0, .13].map(x => b.p(x, 1.262, .255 - .4 * x * x)), .003, { ...PIPING, col: [.03, .03, .033] });
        for (const s of [-1, 1]) { b(s * .29, .683, .03, .068, .024, .285, { ...PLASTIC, rad: .011, n: 2 }); lathe(b.p(s * .302, .60, .07), b.p(s * 2, .60, .07), [[.011, 0], [.010, .006], [.001, .007]], { n: 7, ...STEEL }); }
        b(0, .412, .02, .17, .045, .25, { ...BLACK, skip: 'py' }); cord([[.07, .41, -.03], [.20, .407, -.05], [.275, .398, -.055]].map(q => b.p(...q)), .0055, { ...STEEL, n: 5 }); lathe(b.p(.265, .399, -.055), b.p(1, .36, -.055), [[.010, 0], [.013, .02], [.001, .035]], { n: 7, ...PLASTIC });
        lathe(b.p(0, .62, .285), b.p(0, .62, 2), [[.030, 0], [.030, .016], [.022, .020], [.001, .020]], { n: 9, ...PLASTIC });
      }
      // foot: hub, gas spring, ridges on the arms and two wheels at each end
      const foot = down ? (x, z, up) => b.p(x, .3 + z, .52 - up) : (x, z, up) => b.p(x, .1 + up, z), drop = down ? -.03 : -.068, long = down ? .47 : .30;
      lathe(foot(0, 0, -.022), foot(0, 0, 1), [[.001, 0], [.045, 0], [.060, .012], [.058, .040], [.042, .055]], { n: 10, ...BLACK }); lathe(foot(0, 0, .02), foot(0, 0, 1), [[.042, 0], [.042, .11], [.037, .115], [.037, long * .72], [.036, long]], { n: 10, ...BLACK });
      for (let i = 0; i < 5; i++) {
        const t = i * 1.257 + .3, c = Math.cos(t), s = Math.sin(t), q = rr(-.9, .9), ax = [-Math.sin(t + q), Math.cos(t + q)], wheel = (e, up) => foot(c * .3 + ax[0] * e, s * .3 + ax[1] * e, drop + up);
        cord([[.05, .017], [.18, .010 + (down ? -.002 : -.010)], [.305, down ? 0 : -.012]].map(([r, up]) => foot(c * r, s * r, up + .006)), .011, { ...BLACK, n: 5 });
        for (const e of [-1, 1]) lathe(wheel(e * .010, 0), wheel(e, 0), [[.0285, 0], [.0285, .014], [.020, .020], [.001, .019]], { n: 8, ...PLASTIC, col: [.035, .035, .038] });
      }
    }
  }

  // ---- monitors: a frame round the screen, a housing with slots behind, a collar on the foot and a cable. Some screens are broken ----
  function monitors() {
    for (const { b, at, turn, up } of marks.monitors) {
      const m = part(b, at, turn), flat = (x, y, l, h, d, z, o) => m(x, y, z, l, h, d, { ...o, skip: BACK.nz });
      for (const s of [-1, 1]) { flat(s * .285, 0, .012, .34, .008, -.017, BLACK); flat(0, s * .165, .58, s < 0 ? .020 : .012, .008, -.017, BLACK); }
      flat(0, -.165, .035, .007, .001, -.0215, { mat: M.lam, col: [.30, .30, .30] }); if (R() < .15) flat(.255, -.165, .006, .003, .001, -.0215, { mat: M.glow, col: [.10, .05, .005] });
      skin((s, t) => m.p(s * .235, .01 + t * .135, .013 + .026 * dome(s, t, 8)), m.p(0, 0, 2), { ...PLASTIC, nu: 8, nv: 6, w: .47, h: .27 }); for (let i = 0; i < 6; i++) m(0, .085 - i * .012, .0395, .24, .004, .001, { ...DARK, skip: ONLY('pz') });
      if (R() < .4) { // broken glass: cracks that run out from one place
        const x = rr(-.16, .16), y = rr(-.08, .08), n = 6 + Math.floor(R() * 4), keep = ([u, v]) => [Math.max(-.276, Math.min(.276, u)), Math.max(-.152, Math.min(.158, v))], ends = [];
        for (let i = 0; i < n; i++) { let a = (i + rr(-.3, .3)) / n * TAU, q = [x, y]; const line = [q]; for (let k = 0; k < 3; k++) { a += rr(-.35, .35); const l = rr(.03, .10); q = keep([q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l]); line.push(q); } ends.push(line[1]); cord(line.map(([u, v]) => m.p(u, v, -.0152)), .0011, { mat: M.lam, col: [.34, .35, .36], n: 3 }); }
        cord(ends.map(([u, v]) => m.p(x + (u - x) * .5, y + (v - y) * .5, -.0152)), .0009, { mat: M.lam, col: [.30, .31, .32], n: 3, closed: 1 });
      }
      if (up) { lathe(b.p(at[0], .737, at[2] + .02), b.p(at[0], 2, at[2] + .02), [[.045, .010], [.043, .020], [.034, .024], [.028, .040]], { n: 12, ...PLASTIC, col: [.035, .035, .038] }); m(0, -.07, .040, .075, .075, .016, { ...PLASTIC, skip: 'nz' }); }
      const from = m.p(.05, -.09, .04), end = b.p(at[0] > 0 ? .52 : -.52, .738, .33), mid = from.map((e, k) => (e + end[k]) / 2); cord([from, [from[0], from[1] - .06, from[2]].map((e, k) => k == 1 ? Math.max(.76, e) : e), [mid[0], .748, mid[2]], end], .004, { ...PLASTIC, n: 4 });
    }
    for (const { b, x, ry } of marks.keyboards) {
      const k = part(b, [x, .75, -.2], { ry }), KEY = { mat: M.lam, skip: ONLY('py') }; for (let j = 0; j < 5; j++) { let u = -.200; const wide = j == 0 ? [.024, .018, .018, .11, .018, .018, .024] : null, n = wide ? wide.length : 14; for (let i = 0; i < n; i++) { const w = wide ? wide[i] : i == 0 ? .016 + j % 3 * .005 : .0165; if (R() > .03) k(u + w / 2, .0125, -.050 + j * .0215, w, .004, .0175, { ...KEY, col: [.15, .15, .155].map(e => e * rr(.85, 1.1)) }); u += w + .0032; } for (let i = 0; i < 4; i++) k(.100 + i * .0225 + (i ? .012 : 0), .0125, -.050 + j * .0215, .0185, .004, .0175, { ...KEY, col: [.13, .13, .135] }); }
    }
  }

  // ---- desks and tables: an edge strip, cable holes with cables below, and feet ----
  function desks() {
    const EDGE = { mat: M.lam, col: [.085, .08, .075] }, strip = (b, y, w, d, t) => { for (const s of [-1, 1]) { b(0, y, s * (d / 2 + .0008), w, t, .002, { ...EDGE, skip: ONLY(s > 0 ? 'pz' : 'nz') }); b(s * (w / 2 + .0008), y, 0, .002, t, d, { ...EDGE, skip: ONLY(s > 0 ? 'px' : 'nx') }); } };
    const hole = (b, x, y, z) => { lathe(b.p(x, y, z), b.p(x, y + 1, z), [[.040, 0], [.039, .003], [.029, .004], [.028, .001]], { n: 12, ...BLACK }); lathe(b.p(x, y, z), b.p(x, y + 1, z), [[.028, .0015], [.001, .0015]], { n: 12, ...DARK }); };
    const loose = (b, x, y, z) => { const a = rr(-.10, .10), e = rr(-.12, .12); cord([[x, y, z], [x + a * .5, y - .14, z + .02], [x + a, y - .36, z - .01], [x + a + e * .3, .03, z + e * .4], [x + a + e, .008, z + e]].map(q => b.p(...q)), .005, { ...PLASTIC, n: 4 }); };
    for (const b of marks.desks) {
      strip(b, .72, 1.6, .8, .022); for (const s of [-1, 1]) { hole(b, s * .55, .7352, .325); if (R() < .8) loose(b, s * .55, .70, .325); for (const z of [-.32, .32]) lathe(b.p(s * .68, 0, z), b.p(s * .68, 1, z), [[.026, 0], [.026, .008], [.010, .012]], { n: 8, ...PLASTIC }); b(s * .68, .69, 0, .09, .012, .62, { ...BLACK, skip: 'py' }); }
      for (let i = 0; i < 9; i++) b(-.52 + i * .13, .6, .2785, .075, .016, .002, { ...DARK, skip: ONLY('nz') }); // slots in the cable tray
    }
    for (const { b, w, d, y, meet } of marks.tables) { strip(b, y - .02, w, d, .03); if (meet) for (let i = 0, n = Math.max(1, Math.round(w / 1.6)); i < n; i++) { const x = ((i + .5) / n - .5) * w; b(x, y + .002, 0, .28, .004, .12, { ...STEEL, skip: 'ny' }); b(x, y + .0045, -.005, .25, .002, .085, { ...DARK, skip: ONLY('py') }); for (let k = 0; k < 3; k++) lathe(b.p(x - .08 + k * .08, y + .005, -.005), b.p(x - .08 + k * .08, y + 1, -.005), [[.024, 0], [.024, .004], [.018, .004], [.017, .001], [.001, .001]], { n: 10, ...PLASTIC, col: [.30, .30, .29] }); } }
    for (const b of marks.screens) { // cloth screens between desks: a rim, and notes pinned to them
      const s = part(b, [0, .98, 0], { rz: b.t }); cord(outline(1.5, .42, .03).map(([z, y]) => s.p(0, y, z)), .0225, { ...STEEL, n: 7, closed: 1 });
      for (const f of [-1, 1]) for (let i = 0; i < 4; i++) if (R() < .55) { const z = -.54 + i * .36 + rr(-.06, .06), y = rr(-.06, .06), big = R() < .5, tilt = rr(-.07, .07), q = part(b, s.to(f * .0225, y, z), { rx: tilt, rz: b.t }); q(0, 0, 0, .002, big ? .26 : .076, big ? .19 : .076, { mat: M.card, col: big ? C.paper.map(e => e * rr(.6, 1)) : pick([[.55, .47, .14], [.50, .25, .22], [.24, .40, .44]]), skip: ONLY(f > 0 ? 'px' : 'nx') }); lathe(q.p(f * .001, big ? .115 : .03, 0), q.p(f, big ? .115 : .03, 0), [[.006, 0], [.005, .006], [.001, .007]], { n: 6, mat: M.lam, col: pick([[.40, .05, .04], [.05, .14, .34], [.06, .06, .06]]) }); }
    }
  }

  // ---- cabinets and fridges: borders on the doors, hinges, a turning handle, a plinth ----
  function cabinets() {
    for (const { b, sx, sy, sz, col, n: doors, bare, faces = [-1, 1] } of marks.cabinets) for (const f of faces) {
      const n = doors || Math.max(2, Math.round(sx / .75)), w = (sx - .06) / n, z = f * (sz / 2 + .014), side = f > 0 ? 'pz' : 'nz', RIM = { mat: M.metal, col: col.map(e => e * 1.45 + .012), skip: BACK[side] }, on = (x, y, o, l, h, d, q) => b(x, y, z + f * (o + d / 2), l, h, d, q);
      on(0, .045, -.008, sx - .02, .07, .012, { ...DARK, skip: BACK[side] });
      for (let i = 0; i < n; i++) {
        const x = -sx / 2 + .03 + (i + .5) * w, W = w - .016, H = sy - .14, y = sy / 2 + .03, open = i % 2 ? -1 : 1;
        if (bare) { // fridge: a rubber line, a long bar as the handle, magnets with notes
          const hx = x + open * (W / 2 - .07); for (const [y0, y1] of doors ? [[sy * .30, sy * .56], [sy * .68, sy * .88]] : [[sy * .30, sy * .70]]) { cord([[0, y0], [.034, y0 + .015], [.036, (y0 + y1) / 2], [.034, y1 - .015], [0, y1]].map(([o, v]) => b.p(hx, v, z + f * o)), .010, { ...STEEL, n: 6 }); }
          for (let k = 0; k < 3; k++) if (R() < .7) { const u = x - open * rr(.02, W * .3), v = sy * rr(.45, .85); on(u, v, .002, .12, .16, .001, { mat: M.card, col: C.paper.map(e => e * rr(.6, 1)), rz: rr(-.12, .12), skip: ONLY(side) }); lathe(b.p(u, v + .06, z + f * .002), b.p(u, v + .06, z + f), [[.014, 0], [.013, .006], [.001, .008]], { n: 9, mat: M.lam, col: pick([[.42, .05, .04], [.05, .16, .34], [.42, .34, .06]]) }); }
          for (const s of [-1, 1]) on(x + s * (W / 2 + .004), y, -.006, .006, H, .010, { ...DARK, skip: BACK[side] }); continue;
        }
        for (const s of [-1, 1]) { on(x + s * (W / 2 - .028), y, 0, .014, H - .05, .007, RIM); on(x, y + s * (H / 2 - .028), 0, W - .05, .014, .007, RIM); } on(x, sy * .40, 0, W - .06, .012, .006, RIM);
        for (const v of [.16, .5, .86]) lathe(b.p(x - open * (W / 2 - .004), sy * v - .035, z + f * .004), b.p(x - open * (W / 2 - .004), sy * v + 1, z + f * .004), [[.001, 0], [.008, 0], [.008, .07], [.001, .07]], { n: 7, ...RIM });
        const hx = x + open * (W / 2 - .06); lathe(b.p(hx, sy * .52, z), b.p(hx, sy * .52, z + f), [[.024, 0], [.023, .008], [.013, .010], [.012, .024]], { n: 10, ...STEEL }); cord([[-.045, .024], [0, .030], [.045, .026]].map(([v, o]) => b.p(hx + v * .35, sy * .52 + v, z + f * o)), .008, { ...STEEL, n: 6 });
      }
    }
  }

  chairs(); monitors(); desks(); cabinets();
}
if (typeof module !== 'undefined') module.exports = dressFurniture;
