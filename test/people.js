// How other players move: the drawn body must match the place where it can be hit, and feet must not slide.
const fs = require('fs'), path = require('path'), vm = require('vm'), pub = path.join(__dirname, '..', 'public');
let bad = 0; const ok = (name, pass, more = '') => { process.stdout.write(`${pass ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}\n`); if (!pass) bad++; };
const warn = console.warn; console.warn = () => {}; const T = require(path.join(pub, 'three.min.js')); console.warn = warn;

// ---- the real scripts with a small stand-in for the renderer ----
const ctx = vm.createContext({ THREE: T, atob, performance, Float32Array, Uint32Array, Int32Array, Int16Array, Int8Array, Uint16Array, Uint8Array });
for (const f of ['guns.js', 'moves.js', 'gait.js', 'models.js']) vm.runInContext(fs.readFileSync(path.join(pub, f), 'utf8'), ctx, { filename: f });
const mat = (mode, uniforms) => ({ uniforms, dispose() {} }), E = { cam: new T.PerspectiveCamera(72), scene: new T.Scene(), dyn: new T.Group(), low: true, CU: { uAim: { value: 0 } }, mkMat: mat, shMat: () => mat(), P: { a: [] } };
const read = f => JSON.parse(fs.readFileSync(path.join(pub, f), 'utf8')), M = vm.runInContext('createModels', ctx)(E, read('chars.json'));

const HEAD = .13, ANKLE = .405, DT = 1 / 240, at = (m, y) => new T.Vector3(0, y, 0).applyMatrix4(m), player = o => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, alive: true, ...o });
const finite = B => B.every(m => m.elements.every(Number.isFinite)), start = (o, w = 'carbine') => { const s = M.soldier(0, w), p = player(o); for (let i = 0; i < 120; i++) s.pose(p, 1 / 60); return { s, p, B: s.mat.uniforms.uB.value }; };

// ---- alive: head in its hit zone (sim.js: 1.655 m standing, 1.27 m crouched, 16 cm wide), feet still while they carry ----
const STATES = { stand: {}, run: { vz: -5.7 }, 'run back': { vz: 5 }, sideways: { vx: 5.7 }, walk: { vz: -2 }, crouch: { crouch: 1 }, 'crouched walk': { crouch: 1, vz: -2.5 }, jump: { air: 1, vz: -4 }, reload: { reload: 1 }, plant: { use: 1, crouch: 1 }, 'look up': { pitch: 1.2 } };
for (const [name, o] of Object.entries(STATES)) {
  const { s, p, B } = start(o); let off = 0, slide = 0, n = 0, prev = null, fine = true;
  for (let i = 0; i < 480; i++) {
    p.x += p.vx * DT; p.z += p.vz * DT; if (name == 'stand') p.yaw += 1.5 * DT; s.pose(p, DT); const h = new T.Vector3().setFromMatrixPosition(B[1]); off = Math.max(off, Math.hypot(h.x, h.y + HEAD - (o.crouch ? 1.27 : 1.655), h.z)); fine = fine && finite(B);
    const f = at(B[9], -ANKLE).add(s.mesh.position); if (prev && f.y < .1 && prev.y < .1) { slide += Math.hypot(f.x - prev.x, f.z - prev.z) / DT; n++; } prev = f;
  }
  ok(`${name}: head stays in its hit zone`, fine && off < .055, `${(off * 100).toFixed(1)} cm`);
  if (p.vx || p.vz) ok(`${name}: feet do not slide`, !n || slide / n < .5, `${(n ? slide / n : 0).toFixed(2)} m/s on the floor`);
  s.free();
}

// ---- the left hand holds a long gun in every stance, and stays at the end of the arm in a reload, at the bomb and in a fall ----
for (const w of ['carbine', 'shotgun', 'sniper']) {
  const { WRIST, TO_WRIST } = vm.runInContext('GAIT', ctx), pos = m => new T.Vector3().setFromMatrixPosition(m), gap = B => new T.Vector3(...WRIST).applyMatrix4(B[12]).distanceTo(at(B[5], -TO_WRIST)); let miss = 0, open = 0, jump = 0, where = '';
  for (const [name, o] of Object.entries({ ...STATES, 'look down': { pitch: -.8 } })) {
    const { s, p, B } = start(o, w); let last = null;
    for (let i = 0; i < 480; i++) { s.pose(p, DT); open = Math.max(open, gap(B)); const h = pos(B[12]); if (last) jump = Math.max(jump, h.distanceTo(last)); last = h; if (!o.reload && !o.use) { const d = h.distanceTo(new T.Vector3(...M.GI[w].hold).applyMatrix4(B[10])); if (d > miss) { miss = d; where = name; } } }
    p.alive = false; p.fall = [1, 0]; for (let i = 0; i < 160; i++) { s.pose(p, 1 / 120); open = Math.max(open, gap(B)); } s.free();
  }
  ok(`${w}: the left hand is on the gun`, miss < .01, `${(miss * 100).toFixed(1)} cm${miss > .001 ? ', ' + where : ''}`); ok(`${w}: hand and arm stay together, without a jump`, open < .002 && jump < .06, `gap ${(open * 1000).toFixed(1)} mm, step ${(jump * 100).toFixed(1)} cm`);
}

// ---- desktop only: players close to you hold a more detailed gun, which fills the same space as the light one ----
{ const createGuns = vm.runInContext('createGuns', ctx), phone = createGuns(T), desk = createGuns(T, true), tris = g => g.i.length / 3;
  ok('phones do not build the detailed guns', !Object.keys(phone.mid).length);
  const box = g => { const o = [9, 9, 9, -9, -9, -9]; g.p.forEach((v, i) => { const a = i % 3; o[a] = Math.min(o[a], v); o[a + 3] = Math.max(o[a + 3], v); }); return o; };
  for (const w in desk.info) { const a = box(desk.mid[w]), b = box(desk.lo[w]), d = Math.max(...a.map((v, i) => Math.abs(v - b[i]))); ok(`${w}: more detail close up, same size`, tris(desk.mid[w]) > tris(desk.lo[w]) * 1.8 && tris(desk.mid[w]) < tris(desk.hi[w]) * .6 && d < .004, `${tris(desk.lo[w])}, ${tris(desk.mid[w])}, own ${tris(desk.hi[w])} triangles, ${(d * 1000).toFixed(1)} mm`); }
  const full = vm.runInContext('createModels', ctx)({ ...E, low: false }, { ...read('chars.json'), ...read('chars_near.json') }), s = full.soldier(0, 'carbine', 2), n = () => s.mesh.geometry.index.count; s.pose(player({ z: -3 }), .1); const near = n(); s.pose(player({ z: -30 }), .1); ok('a player far away uses the light mesh', near > n() * 3, `${near / 3} and ${n() / 3} triangles`); }

// ---- dead: the body ends flat on the floor, on the side away from the shot, and away from a wall ----
for (const w of ['carbine', 'shotgun', 'sniper', 'pistol']) for (const [name, o] of Object.entries({ standing: {}, running: { vz: -5 }, crouched: { crouch: 1 } })) {
  let low = 9, high = 0, fine = true, away = true, jump = 0;
  for (let k = 0; k < 12; k++) {
    const { s, p, B } = start({ ...o, yaw: k }, w); Object.assign(p, { alive: false, fall: [1, 0] }); let last = null;
    for (let i = 0; i < 160; i++) { s.pose(p, 1 / 120); fine = fine && finite(B); const pts = [at(B[0], .3), at(B[1], HEAD), at(B[8], -ANKLE), at(B[9], -ANKLE), at(B[4], -.28), at(B[10], 0)]; if (last) pts.forEach((v, j) => { jump = Math.max(jump, v.distanceTo(last[j])); }); last = pts; }
    for (const v of last) { low = Math.min(low, v.y); high = Math.max(high, v.y); } away = away && last[1].x > .2; s.free();
  }
  ok(`${w}, ${name}: falls flat, away from the shot, without a jump`, fine && away && low > .02 && high < .42 && jump < .14, `lowest ${low.toFixed(2)}, highest ${high.toFixed(2)}, step ${jump.toFixed(2)}`);
}
{ let inWall = 0; for (let k = 0; k < 20; k++) { const { s, p, B } = start({}); Object.assign(p, { alive: false, fall: [1, 0], room: (x, y, z, dx) => dx > .2 ? .4 / dx : 1.8 }); for (let i = 0; i < 160; i++) s.pose(p, 1 / 120); if (at(B[1], HEAD).x > .45) inWall++; s.free(); } ok('a body does not fall into a wall', !inWall, `${inWall} of 20`); }
process.exit(bad ? 1 : 0);
