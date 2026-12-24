// Movement, collision, bullets, weapons and path-finding. The browser and the server run exactly this code,
// so what you predict on your own screen is what the server decides.
const BTN = { JUMP: 1, CROUCH: 2, WALK: 4, FIRE: 8, ADS: 16, USE: 32, RELOAD: 64, SLOT1: 128, SLOT2: 256 };
const GUNS = {
  carbine: { label: 'Carbine', dmg: 27, head: 3.8, rate: .098, mag: 30, reload: 2.2, spread: .0075, ads: .35, move: .030, heat: .0032, max: .030, rec: [.0125, .0052], speed: .96, auto: 1, pel: 1, fall: 45 },
  shotgun: { label: 'Shotgun', dmg: 13, head: 1.6, rate: .78, mag: 7, reload: 2.7, spread: .040, ads: .75, move: .012, heat: 0, max: 0, rec: [.045, .012], speed: .97, auto: 0, pel: 9, fall: 13 },
  sniper: { label: 'Sniper rifle', dmg: 92, head: 3, rate: 1.25, mag: 5, reload: 3, spread: .055, ads: .005, move: .06, heat: 0, max: 0, rec: [.050, .010], speed: .88, auto: 0, pel: 1, fall: 200, zoom: 1 },
  pistol: { label: 'Pistol', dmg: 25, head: 3.6, rate: .15, mag: 15, reload: 1.5, spread: .010, ads: .5, move: .018, heat: .006, max: .035, rec: [.020, .006], speed: 1, auto: 0, pel: 1, fall: 26 }
};
const PRIM = ['carbine', 'shotgun', 'sniper'];
const PH = { R: .30, H: 1.76, HC: 1.28, EYE: 1.62, EYEC: 1.16, STEP: .48, G: 17, JUMP: 5.85, SPEED: 5.7 };
const hash01 = (a, b) => { let t = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA77)) | 0; t = Math.imul(t ^ (t >>> 15), 0x2C1B3C6D); t = Math.imul(t ^ (t >>> 12), 0x297A2D39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };

function createWorld(map) {
  const W = { map, broken: new Set() }, CS = 3, grid = new Map(), key = (i, j) => (i + 500) * 2048 + j + 500, cols = map.colliders.map(c => ({ ...c, ca: Math.cos(c.r), sa: Math.sin(c.r) }));
  cols.forEach((c, n) => { c.i = n; const ex = Math.abs(c.hx * c.ca) + Math.abs(c.hz * c.sa) + .02, ez = Math.abs(c.hx * c.sa) + Math.abs(c.hz * c.ca) + .02; for (let i = Math.floor((c.x - ex) / CS); i <= Math.floor((c.x + ex) / CS); i++) for (let j = Math.floor((c.z - ez) / CS); j <= Math.floor((c.z + ez) / CS); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); } });
  const near = (x, z, r, f) => { const i0 = Math.floor((x - r) / CS), i1 = Math.floor((x + r) / CS), j0 = Math.floor((z - r) / CS), j1 = Math.floor((z + r) / CS); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const g = grid.get(key(i, j)); if (g) for (const c of g) if (!(c.glass && W.broken.has(c.glass))) f(c); } };
  const over = (c, x, z, r) => { const dx = x - c.x, dz = z - c.z, u = dx * c.ca - dz * c.sa, v = dx * c.sa + dz * c.ca, a = Math.max(0, Math.abs(u) - c.hx), b = Math.max(0, Math.abs(v) - c.hz); return a * a + b * b < r * r; };
  const zMin = map.Z(95), zMax = map.Z(504.5), xMax = map.X(2175), xA = map.X(127), xB = map.X(178);
  W.near = near; W.cols = cols;
  // p: {x,y,z,vx,vy,vz,crouch,ground}; mx,my in -1..1 (right, forward)
  W.move = (p, mx, my, yaw, btn, dt, sp) => {
    let want = !!(btn & BTN.CROUCH); if (!want && p.crouch) near(p.x, p.z, PH.R, c => { if (c.y0 > p.y + 1 && c.y0 < p.y + PH.H && over(c, p.x, p.z, PH.R * .9)) want = true; }); p.crouch = want; const h = want ? PH.HC : PH.H;
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } const s = PH.SPEED * sp * (want ? .45 : btn & BTN.WALK ? .5 : 1), sn = Math.sin(yaw), cs = Math.cos(yaw), tx = (mx * cs - my * sn) * s, tz = (-mx * sn - my * cs) * s, k = 1 - Math.exp(-dt * (p.ground ? 13 : 2.2));
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; if (btn & BTN.JUMP) { if (p.ground && !p.held) { p.vy = PH.JUMP; p.ground = false; } p.held = 1; } else p.held = 0;
    const px = p.x, pz = p.z; p.x += p.vx * dt; p.z += p.vz * dt; p.vy -= PH.G * dt; let ny = p.y + p.vy * dt;
    if (p.vy > 0) near(p.x, p.z, PH.R, c => { if (c.y0 > p.y + 1 && c.y0 < ny + h && over(c, p.x, p.z, PH.R * .8)) { ny = Math.max(p.y, c.y0 - h - .001); p.vy = 0; } });
    const R = PH.R; for (let it = 0; it < 3; it++) { let moved = false; near(p.x, p.z, R + .05, c => { if (c.y1 <= Math.min(p.y, ny) + PH.STEP || c.y0 >= ny + h) return; const dx = p.x - c.x, dz = p.z - c.z; let u = dx * c.ca - dz * c.sa, v = dx * c.sa + dz * c.ca; const cu = Math.max(-c.hx, Math.min(c.hx, u)), cv = Math.max(-c.hz, Math.min(c.hz, v)); let eu = u - cu, ev = v - cv, d = Math.hypot(eu, ev); if (d >= R) return; if (d < 1e-6) { if (c.hx - Math.abs(u) < c.hz - Math.abs(v)) { eu = u < 0 ? -1 : 1; ev = 0; u = eu * (c.hx + R); } else { ev = v < 0 ? -1 : 1; eu = 0; v = ev * (c.hz + R); } } else { eu /= d; ev /= d; u = cu + eu * R; v = cv + ev * R; } const nx = eu * c.ca + ev * c.sa, nz = -eu * c.sa + ev * c.ca, vn = p.vx * nx + p.vz * nz; if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; } p.x = c.x + u * c.ca + v * c.sa; p.z = c.z - u * c.sa + v * c.ca; moved = true; }); if (!moved) break; }
    { const dx = p.x - px, dz = p.z - pz, l = Math.hypot(dx, dz); if (l > .001 && W.ray(px, Math.max(p.y, ny) + .62, pz, dx / l, 0, dz / l, l).t < l - 1e-4) { p.x = px; p.z = pz; p.vx *= .5; p.vz *= .5; } }
    if (p.z < zMin) { p.z = zMin; p.vz = 0; } if (p.z > zMax) { p.z = zMax; p.vz = 0; } if (p.x > xMax) p.x = xMax; const xm = xA + (xB - xA) * (p.z - map.Z(90)) / (map.Z(511) - map.Z(90)) + .1; if (p.x < xm) p.x = xm;
    let g = 0; near(p.x, p.z, .24, c => { if (c.y1 > g && c.y1 <= p.y + PH.STEP + .001 && over(c, p.x, p.z, .20)) g = c.y1; });
    if (ny <= g || (p.ground && p.vy <= 0 && ny - g < .32)) { if (!p.ground && p.vy < -4) p.land = -p.vy; ny = g; p.vy = 0; p.ground = true; } else p.ground = false; p.y = ny;
  };
  W.eye = p => p.y + (p.crouch ? PH.EYEC : PH.EYE);
  const inRoof = (x, z) => { const px = x / map.SX + map.OX, py = z / map.SZ + map.OY; return map.areas.some(a => px > a[0] && px < a[2] && py > a[1] && py < a[3]) && !map.roofHoles.some(a => px > a[0] && px < a[2] && py > a[1] && py < a[3]); };
  // nearest hit along a ray; glass is reported through opt.glass(id) and does not stop it
  W.ray = (ox, oy, oz, dx, dy, dz, max, opt = {}) => {
    let best = max, n = null, kind = 0; const seen = new Set(), hits = []; if (dy < 0) { const t = -oy / dy; if (t < best) { best = t; n = [0, 1, 0]; kind = 1; } } else if (dy > 0 && oy < map.H) { const t = (map.H - oy) / dy; if (t < best && inRoof(ox + dx * t, oz + dz * t)) { best = t; n = [0, -1, 0]; kind = 2; } }
    let i = Math.floor(ox / CS), j = Math.floor(oz / CS); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, tdx = Math.abs(CS / (dx || 1e-9)), tdz = Math.abs(CS / (dz || 1e-9)); let tx = ((i + (dx > 0 ? 1 : 0)) * CS - ox) / (dx || 1e-9), tz = ((j + (dz > 0 ? 1 : 0)) * CS - oz) / (dz || 1e-9), t = 0;
    while (t <= best) { const g = grid.get(key(i, j)); if (g) for (const c of g) { if (seen.has(c.i)) continue; seen.add(c.i); if (c.glass && (W.broken.has(c.glass) || !opt.glass)) continue; const px = ox - c.x, pz = oz - c.z, u = px * c.ca - pz * c.sa, v = px * c.sa + pz * c.ca, du = dx * c.ca - dz * c.sa, dv = dx * c.sa + dz * c.ca; let t0 = 0, t1 = best, ax = -1; const sl = (o, d, lo, hi, a) => { if (Math.abs(d) < 1e-9) return o >= lo && o <= hi; let a0 = (lo - o) / d, a1 = (hi - o) / d; if (a0 > a1) [a0, a1] = [a1, a0]; if (a0 > t0) { t0 = a0; ax = a; } if (a1 < t1) t1 = a1; return t0 <= t1; }; if (!sl(u, du, -c.hx, c.hx, 0) || !sl(v, dv, -c.hz, c.hz, 1) || !sl(oy, dy, c.y0, c.y1, 2) || ax < 0) continue; if (c.glass) { hits.push([t0, c.glass]); continue; } if (t0 < best) { best = t0; kind = 0; n = ax == 2 ? [0, dy > 0 ? -1 : 1, 0] : ax == 0 ? [-Math.sign(du) * c.ca, 0, Math.sign(du) * c.sa] : [-Math.sign(dv) * c.sa, 0, -Math.sign(dv) * c.ca]; } }
      if (tx < tz) { t = tx; tx += tdx; i += si; } else { t = tz; tz += tdz; j += sj; } if (t > max) break; }
    if (opt.glass) for (const [q, id] of hits) if (q < best) opt.glass(id, q); return { t: best, n, kind };
  };
  W.sees = (ax, ay, az, bx, by, bz) => { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz); if (l < .01) return true; return W.ray(ax, ay, az, dx / l, dy / l, dz / l, l - .05).t >= l - .06; };
  // distance along the ray to a player's body, and which part: 2 head, 1 body, 0 legs
  W.hitPlayer = (o, d, q, max) => {
    const hy = q.crouch ? 1.27 : 1.655, top = q.crouch ? 1.02 : 1.42, mid = q.crouch ? .5 : .80; let best = max, part = -1; const cx = q.x - o[0], cz = q.z - o[2], tc = cx * d[0] + cz * d[2], hl = d[0] * d[0] + d[2] * d[2]; if (hl > 1e-6) { const m = tc / hl, ex = cx - d[0] * m, ez = cz - d[2] * m; if (ex * ex + ez * ez > .42) return null; }
    { const x = q.x - o[0], y = q.y + hy - o[1], z = q.z - o[2], b = x * d[0] + y * d[1] + z * d[2], c = x * x + y * y + z * z - .0256, D = b * b - c; if (D > 0) { const t = b - Math.sqrt(D); if (t > 0 && t < best) { best = t; part = 2; } } }
    for (const [y0, y1, r, k] of [[mid, top + .1, .27, 1], [.02, mid, .21, 0]]) { const x = o[0] - q.x, z = o[2] - q.z, b = x * d[0] + z * d[2], c = x * x + z * z - r * r, D = b * b - hl * c; if (D <= 0 || hl < 1e-6) continue; const t = (-b - Math.sqrt(D)) / hl, y = o[1] + d[1] * t - q.y; if (t > 0 && t < best && y >= y0 && y <= y1) { best = t; part = k; } }
    return part < 0 ? null : { t: best, part };
  };
  // ---- path-finding on a 0.4 m grid ----
  const C = .4, x0 = map.X(118), z0 = map.Z(90), GW = Math.ceil((xMax - x0) / C), GH = Math.ceil((zMax - z0) / C) + 1; let free = null, clear = null;
  // two grids: one respects whole glass panes, the other lets a path go through them (someone will break the pane)
  let shutG, openG; const mkGrid = glass => { const f = new Uint8Array(GW * GH), cl = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = x0 + (i + .5) * C, z = z0 + (j + .5) * C; let ok = z > zMin && z < zMax && x > xA + (xB - xA) * (z - z0) / (zMax - z0) + .3; if (ok) near(x, z, .4, c => { if (!(c.glass && !glass) && c.y1 > PH.STEP && c.y0 < 1.7 && over(c, x, z, .34)) ok = false; }); f[j * GW + i] = ok ? 1 : 0; }
    const q = [Math.floor((map.Z(392) - z0) / C) * GW + Math.floor((map.X(1229) - x0) / C)]; while (q.length) { const c = q.pop(); if (f[c] != 1) continue; f[c] = 2; q.push(c + 1, c - 1, c + GW, c - GW); } for (let i = 0; i < f.length; i++) f[i] = f[i] == 2 ? 1 : 0;
    for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) n += f[(j + b) * GW + i + a]; cl[j * GW + i] = n; } return [f, cl]; };
  W.nav = () => { if (free) return; const b = W.broken; W.broken = new Set(); shutG = mkGrid(true); openG = mkGrid(false); W.broken = b; [free, clear] = shutG; };
  const cell = (x, z) => { let i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); i = Math.max(1, Math.min(GW - 2, i)); j = Math.max(1, Math.min(GH - 2, j)); if (free[j * GW + i]) return j * GW + i; for (let r = 1; r < 12; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) != r) continue; const x = i + a, y = j + b; if (x > 0 && y > 0 && x < GW && y < GH && free[y * GW + x]) return y * GW + x; } return -1; };
  const cost = new Float64Array(GW * GH), shut = new Int32Array(GW * GH), from = new Int32Array(GW * GH), stamp = new Int32Array(GW * GH); let run = 0; const heap = [], hk = [];
  const push = (n, k) => { let i = heap.length; heap.push(n); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; }, pop = () => { const r = heap[0], n = heap.pop(), k = hk.pop(), L = heap.length; if (L) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; heap[i] = heap[c]; hk[i] = hk[c]; i = c; } heap[i] = n; hk[i] = k; } return r; };
  W.path = (ax, az, bx, bz, bias = 0) => { W.nav(); const at = (x, z) => shutG[0][Math.floor((z - z0) / C) * GW + Math.floor((x - x0) / C)]; [free, clear] = at(ax, az) ? shutG : openG; const s = cell(ax, az), e = cell(bx, bz); if (s < 0 || e < 0) return null; run++; heap.length = hk.length = 0; cost[s] = 0; stamp[s] = run; from[s] = -1; push(s, 0); const ei = e % GW, ej = (e / GW) | 0; let ok = false; while (heap.length) { const c = pop(); if (c == e) { ok = true; break; } if (shut[c] == run) continue; shut[c] = run; const ci = c % GW, cj = (c / GW) | 0, cc = cost[c]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b) continue; const n = c + a + b * GW; if (!free[n] || (a && b && (!free[c + a] || !free[c + b * GW]))) continue; const w = cc + (a && b ? 1.414 : 1) * (1 + (9 - clear[n]) * .16 + (bias ? .9 * hash01(((ci + a) >> 5) * 31 + ((cj + b) >> 4), bias) : 0)); if (shut[n] == run || (stamp[n] == run && w >= cost[n])) continue; stamp[n] = run; cost[n] = w; from[n] = c; const di = Math.abs(ci + a - ei), dj = Math.abs(cj + b - ej); push(n, w + Math.max(di, dj) + .414 * Math.min(di, dj)); } } if (!ok) return null;
    const P = []; for (let c = e; c >= 0; c = from[c]) P.push(c); P.reverse(); const line = (a, b) => { let x = a % GW, y = (a / GW) | 0; const X = b % GW, Y = (b / GW) | 0, n = Math.max(Math.abs(X - x), Math.abs(Y - y)) * 2; for (let k = 1; k < n; k++) { const i = Math.round(x + (X - x) * k / n), j = Math.round(y + (Y - y) * k / n); if (clear[j * GW + i] < 9) return false; } return true; }; const out = []; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 30); while (j > i + 1 && !line(P[i], P[j])) j--; i = j; out.push([x0 + (P[i] % GW + .5) * C, z0 + (((P[i] / GW) | 0) + .5) * C]); } return out; };
  W.snap = (x, z) => { W.nav(); [free, clear] = openG; const c = cell(x, z); return c < 0 ? null : [x0 + (c % GW + .5) * C, z0 + (((c / GW) | 0) + .5) * C]; };
  W.isFree = (x, z) => { W.nav(); [free, clear] = shutG; const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i > 0 && j > 0 && i < GW && j < GH && !!free[j * GW + i]; };
  return W;
}
// ---- weapon state machine: s = {w, prim, ammo:{}, cd, rel, heat, trig}; returns true when a shot leaves the barrel ----
const newArms = prim => ({ w: prim, prim, ammo: { [prim]: GUNS[prim].mag, pistol: GUNS.pistol.mag }, cd: .35, rel: 0, heat: 0, trig: 0 });
function stepArms(s, btn, dt) {
  const want = btn & BTN.SLOT1 ? s.prim : btn & BTN.SLOT2 ? 'pistol' : s.w; if (want != s.w) { s.w = want; s.cd = .42; s.rel = 0; s.heat = 0; }
  const g = GUNS[s.w]; s.cd = Math.max(0, s.cd - dt); s.heat = Math.max(0, s.heat - dt * .075); if (s.rel > 0) { s.rel -= dt; if (s.rel <= 0) { s.rel = 0; s.ammo[s.w] = g.mag; } }
  const f = !!(btn & BTN.FIRE), fresh = f && !s.trig; s.trig = f ? 1 : 0; if ((btn & BTN.RELOAD || (f && !s.ammo[s.w])) && !s.rel && s.ammo[s.w] < g.mag && s.cd <= .05) s.rel = g.reload;
  if (f && (g.auto || fresh || s.buf) && !s.rel && s.ammo[s.w] > 0) { if (s.cd > 0) { if (!g.auto && fresh && s.cd < .14) s.buf = 1; return false; } s.buf = 0; s.ammo[s.w]--; s.cd = g.rate; s.heat = Math.min(g.max, s.heat + g.heat); return true; } if (!f) s.buf = 0; return false;
}
// pellet directions for shot number n of player id: same on both ends
function pellets(id, n, s, p, yaw, pitch, btn) {
  const g = GUNS[s.w], ads = btn & BTN.ADS, sp = Math.hypot(p.vx, p.vz) / PH.SPEED, sd = (g.spread * (ads ? g.ads : 1) + g.move * Math.max(0, sp - .25) * (ads ? .6 : 1) + s.heat * (ads ? .6 : 1) + (p.ground ? 0 : .06)) * (p.crouch ? .75 : 1), o = [];
  for (let i = 0; i < g.pel; i++) { const a = hash01(id * 977 + i, n) * 6.2832, r = Math.sqrt(hash01(id * 313 + i, n + 7)) * sd, Y = yaw + Math.cos(a) * r, P = pitch + Math.sin(a) * r, c = Math.cos(P); o.push([-Math.sin(Y) * c, Math.sin(P), -Math.cos(Y) * c]); } return o;
}
const SIM = { BTN, GUNS, PRIM, PH, hash01, createWorld, newArms, stepArms, pellets };
if (typeof module !== 'undefined') module.exports = SIM;
