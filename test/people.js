// How other players move: the drawn body must match the place where it can be hit, and feet must not slide.
const fs = require('fs'), path = require('path'), vm = require('vm'), pub = path.join(__dirname, '..', 'public');
let bad = 0; const ok = (name, pass, more = '') => { process.stdout.write(`${pass ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}\n`); if (!pass) bad++; };
const warn = console.warn; console.warn = () => {}; const T = require(path.join(pub, 'three.min.js')); console.warn = warn;

// ---- the real scripts with a small stand-in for the renderer ----
const ctx = vm.createContext({ THREE: T, atob, performance, Float32Array, Uint32Array, Int32Array, Int16Array, Int8Array, Uint16Array, Uint8Array });
for (const f of ['guns.js', 'moves.js', 'gait.js', 'models.js']) vm.runInContext(fs.readFileSync(path.join(pub, f), 'utf8'), ctx, { filename: f });
const mat = (mode, uniforms) => ({ uniforms, dispose() {} }), E = { cam: new T.PerspectiveCamera(72), scene: new T.Scene(), dyn: new T.Group(), low: true, CU: { uAim: { value: 0 } }, mkMat: mat, shMat: () => mat(), P: { a: [] } };
const M = vm.runInContext('createModels', ctx)(E, JSON.parse(fs.readFileSync(path.join(pub, 'chars.json'), 'utf8')));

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
