// Checks the shapes that the browser loads: players, guns and map props. No graphics card needed.
const fs = require('fs'), path = require('path'), pub = path.join(__dirname, '../public');
let bad = 0; const ok = (name, pass, more = '') => { process.stdout.write(`${pass ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}\n`); if (!pass) bad++; };

// ---- players and hands ----
const read = f => JSON.parse(fs.readFileSync(path.join(pub, f), 'utf8')), light = read('chars.json'), near = read('chars_near.json'), chars = { ...light, ...near }; // phones read only the first file
const PARTS = ['torso', 'head', 'uarm', 'farm', 'thigh', 'shin'];
const bytes = b64 => Buffer.from(b64, 'base64');
const indices = p => { const b = bytes(p.i); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const sound = p => p.nv > 0 && p.nv < 65536 && indices(p).length % 3 === 0 && indices(p).every(i => i < p.nv);
for (const set of ['teams', 'far']) for (const t of [0, 1]) ok(`${set} team ${t}: every part is there and every triangle is valid`, PARTS.every(n => chars[set][t][n] && sound(chars[set][t][n])));
const count = (set, t) => PARTS.reduce((a, n) => a + indices(chars[set][t][n]).length / 3, 0);
ok('the light player mesh is less than half of the near one', [0, 1].every(t => count('far', t) < count('teams', t) / 2), `${count('teams', 0)} and ${count('far', 0)} triangles`);
ok('hands are valid', Object.values(chars.hands).every(h => !h || !h.i || sound(h)));
ok('gloves are valid, and phones get only the light ones', ['fist', 'hold'].every(k => sound(chars.gloves[k]) && sound(chars.gloves2[k])) && !light.gloves2);

// ---- map props ----
const map = require('../public/map.js')(), P = map.props, nv = P.pos.length / 3;
ok('map props have valid numbers', [P.pos, P.nor, P.uv, P.col, P.bake].every(a => a.every(Number.isFinite)));
ok('map props have valid triangles', P.idx.length % 3 === 0 && P.idx.every(i => i >= 0 && i < nv), `${P.idx.length / 3} triangles`);
{ const dirt = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/export.js'), 'utf8').match(/dirt=(\[[^\]]+\])/)[1].replace(/([[,])\./g, '$10.')), known = new Set(Object.values(map.M)); ok('every material is known to the engine and to the light baker', [map.world, P].every(s => s.mat.every(m => known.has(m) && dirt[m] > 0)), `${known.size} materials`); }
ok('small edge groups are in order and inside the list', P.fine.every(([a, b], i) => a <= b && b <= P.idx.length && (!i || a >= P.fine[i - 1][1])));

// ---- baked light must match the map. The engine reads three blocks of rows, 2048 points in a row: props, then smoke, then 208 x 48 light probes ----
const png = fs.readFileSync(path.join(pub, 'vtx.png')), W = png.readUInt32BE(16), H = png.readUInt32BE(20);
const rows = Math.ceil((nv + map.smoke.length + 208 * 48) / 2048);
ok('baked light fits this map (if not, bake again: see README)', W === 2048 && H === rows * 3, `${H} rows, ${rows * 3} expected`);
ok('baked light fits graphics cards with a limit of 4096', H <= 4096, `${H} rows`);

// ---- browsers round the last digit of Math.hypot in different ways; the number of points must not depend on it ----
const buildMap = require(process.env.MAP_JS || '../public/map.js'), hypot = Math.hypot, sizes = [1 - 2e-16, 1, 1 + 3e-16].map(k => { Math.hypot = (...a) => hypot(...a) * k; const m = buildMap(); return [m.world.pos.length, m.props.pos.length, m.props.idx.length].join(); });
Math.hypot = hypot;
ok('the map has the same number of points on every computer', new Set(sizes).size === 1, [...new Set(sizes)].join(' or '));

// ---- browsers keep the points as 32-bit numbers; phones also leave out the soft edges, and must still find the light of each point ----
const LISTS = ['pos', 'nor', 'uv', 'col', 'mat', 'idx'], same = (a, b) => a.length === b.length && a.every((v, i) => Math.fround(v) === b[i]), slim = buildMap({ compact: true }), phone = buildMap({ coarse: true }).props;
ok('the browser map has the same points and triangles', ['world', 'props'].every(s => LISTS.every(k => same(map[s][k], slim[s][k]))) && slim.props.count === nv);
const inFine = new Uint8Array(P.idx.length); for (const [a, b] of P.fine) inFine.fill(1, a, b); inFine.fill(1, P.fullFrom); // from `fullFrom` on: rooms.js, only for the full version
ok('the phone map has all triangles except the soft edges and the detail of the full version', phone.count === nv && same(P.idx.filter((_, i) => !inFine[i]), phone.idx.map(i => phone.vid[i])), `${phone.vid.length} of ${nv} points`);
ok('the phone map fits in the room that map.js sets aside (ROOM)', phone.vid.length < 95e4, `${phone.vid.length} points`);
{ const first = P.idx.slice(P.fullFrom).reduce((a, b) => Math.min(a, b), Infinity); ok('ROOMS_POINTS in map.js is the number of points that rooms.js adds', phone.count === nv, `it must be ${nv - first}`); ok('phones get none of the detail of the full version', P.fullFrom < P.idx.length && P.idx.slice(0, P.fullFrom).every(i => i < first) && phone.vid.every(v => v < first), `${nv - first} points stay away`); }
ok('each point of the phone map knows its number in the full map', phone.vid.every((v, i) => [0, 1, 2].every(k => Math.fround(P.pos[v * 3 + k]) === phone.pos[i * 3 + k])));

{ const bare = buildMap({ coarse: true, bare: true }), full = buildMap({ coarse: true }), B = bare.props, n = B.vid.length;
  ok('the map with fewer objects is a part of the phone map', n < full.props.vid.length * .8 && B.count === nv && B.vid.every((v, i) => [0, 1, 2].every(k => Math.fround(P.pos[v * 3 + k]) === B.pos[i * 3 + k])) && B.idx.every(i => i < n), `${n} points`);
  ok('it has the same walls, cover and places', JSON.stringify({ ...bare, props: 0, world: 0, decals: 0 }) === JSON.stringify({ ...full, props: 0, world: 0, decals: 0 })); }

// ---- once the graphics card has the map, the page must be able to forget it: phones have little memory ----
{ require('v8').setFlagsFromString('--expose-gc'); const gc = require('vm').runInNewContext('gc'), used = () => { gc(); gc(); return process.memoryUsage().arrayBuffers / 1048576; };
  for (const o of [{ coarse: true }, { compact: true }]) { const before = used(), m = buildMap(o), full = used() - before; for (const s of [m.world, m.props]) for (const k of [...LISTS, 'bake', 'vid']) s[k] = null; const left = used() - before; ok(`${Object.keys(o)[0]} map: nothing stays after the engine lets go`, full > 30 && left < 5 && typeof m.X === 'function', `${full.toFixed(0)} MB, then ${left.toFixed(0)} MB`); } }

// ---- a page that the phone closed must say so, and must not start again by itself ----
{ const createBoot = require('../public/boot.js'), mem = {}, store = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } };
  const a = createBoot(store); a.step('pictures'); const b = createBoot(store); ok('a closed page is noticed, with its step', !a.failed && b.failed === 'pictures' && !!b.where);
  { const used = [...fs.readFileSync(path.join(pub, 'index.html'), 'utf8').matchAll(/(?:stage|boot\.step)\('(\w+)'\)/g), ...fs.readFileSync(path.join(pub, 'engine.js'), 'utf8').matchAll(/note\('(\w+)'\)/g)].map(m => m[1]), m2 = {}, st = { getItem: k => m2[k] ?? null, setItem: (k, v) => { m2[k] = v; }, removeItem: k => { delete m2[k]; } }; ok('every start step has a name for the crash note', used.length > 8 && used.every(n => { createBoot(st).step(n); return !!createBoot(st).where; })); }
  b.step('menu'); b.hidden(true); ok('a normal goodbye leaves no note', !createBoot(store).failed); b.hidden(false); ok('the note is back after a return to the page', createBoot(store).failed === 'menu');
  const c = createBoot(store); c.hidden(false); c.hidden(true); c.hidden(false); ok('the note stays until a new start, also when the page only shows', createBoot(store).failed === 'menu');
  { const wait = [], d = createBoot(store, 'czuczor-start', f => wait.push(f)); d.step('menu'); ok('a crash right after the menu opens is noticed', createBoot(store).failed === 'menu'); d.step('match'); wait[0](); ok('the menu timer does not clear the note of a match', createBoot(store).failed === 'match'); wait[1](); ok('no note after calm seconds, so a swipe is no crash', !createBoot(store).failed); }
  b.step('menu'); b.clear(); ok('no note after an error message', !createBoot(store).failed); ok('works without storage', !createBoot({ getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } }).failed); }

// ---- phones build the map in a worker; its answer must be the same map, and a message can carry no functions ----
{ const vm = require('vm'), src = f => fs.readFileSync(path.join(pub, f), 'utf8'); let got = null; const box = vm.createContext({ console, postMessage: (m, list) => { got = structuredClone(m); got.list = list.length; } }); box.importScripts = (...f) => vm.runInContext(f.map(src).join('\n'), box); vm.runInContext(src('mapworker.js'), box); box.onmessage({ data: { coarse: true } });
  const own = buildMap({ coarse: true }), { cutParts } = require('../public/pack.js'), same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  ok('the worker sends the same points', ['pos', 'nor', 'uv', 'col', 'mat', 'vid'].every(k => same(got.props[k], own.props[k])) && same(got.world.pos, own.world.pos) && got.list > 20);
  ok('the worker sends the same triangles', ['world', 'props'].every(g => { const p = cutParts(own[g]); return p.length === got[g].parts.length && p.every((q, i) => same(q.idx, got[g].parts[i].idx) && q.fine === got[g].parts[i].fine); }) && cutParts(own.props).reduce((n, q) => n + q.idx.length, 0) === own.props.idx.length);
  ok('the worker sends the places for the light', same(got.pack.luv, require('../public/pack.js')(own, 2048).luv)); }

// ---- the server skips the visible props; everything it plays with must be the same as in the browser ----
const lean = buildMap({ solidOnly: true }), rest = m => JSON.stringify({ ...m, props: 0 });
ok('the server map has the same walls, cover and places', rest(lean) === rest(map) && lean.colliders.length > 100);
ok('the server map keeps no props', lean.props.pos.length === 0 && lean.props.idx.length === 0);

// ---- hands and loose gun parts: start and end at rest, never jump from one picture to the next ----
{ const { pose } = require('../public/moves.js'), zero = v => !v || v.every(e => Math.abs(e) < 1e-6);
  for (const w of ['carbine', 'shotgun', 'sniper', 'pistol']) {
    const rest = p => zero(p.gun) && zero(p.left) && zero(p.right) && zero(p.mag) && Math.abs(p.slide) < 1e-6, flat = p => [...p.gun, ...p.left, ...p.right, p.slide];
    let jump = 0; const step = (a, b) => { flat(a).forEach((v, i) => { jump = Math.max(jump, Math.abs(v - flat(b)[i])); }); };
    for (let i = 0; i < 1000; i++) { step(pose(w, i / 1000, 9), pose(w, (i + 1) / 1000, 9)); step(pose(w, 0, i / 500), pose(w, 0, (i + 1) / 500)); }
    ok(`${w}: hands start and end at rest`, rest(pose(w, 0, 9)) && rest(pose(w, .00001, 9)) && rest(pose(w, .99999, 9)) && rest(pose(w, 1, 9)));
    ok(`${w}: no jump in a movement`, jump < .012, `largest step ${jump.toFixed(4)}`);
  } }

// ---- detailed players (desktop) must fill the same space as the light ones: an edge that you see but cannot hit is unfair ----
{ const pts = q => { const b = Buffer.from(q.p, 'base64'), a = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return Array.from(a, v => v / 25000); };
  const size = q => { const p = pts(q), o = [9, 9, 9, -9, -9, -9]; p.forEach((v, i) => { o[i % 3] = Math.min(o[i % 3], v); o[3 + i % 3] = Math.max(o[3 + i % 3], v); }); return o; }; let grow = 0, where = '';
  for (const t of [0, 1]) for (const [n, q] of [...Object.entries(near.teams[t]), ['head2', near.far2[t].head2]]) { const a = size(q), b = size(chars.far[t][n == 'head2' ? 'head' : n]); a.forEach((v, i) => { const g = i < 3 ? b[i] - v : v - b[i]; if (g > grow) { grow = g; where = `${n} of team ${t}`; } }); }
  ok('detailed players are not larger than the light ones', grow < .012, `${(grow * 1000).toFixed(1)} mm, ${where}`);
  ok('each team has a second head, near and far', [0, 1].every(t => near.teams[t].head2 && near.far2[t].head2)); ok('phones do not get the detailed players', !light.teams && !light.far2); }

// ---- the page loads each script it needs, in the right order ----
const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8'), order = ['boot.js', 'dress.js', 'furniture.js', 'rooms.js', 'map.js', 'pack.js', 'post.js', 'engine.js', 'guns.js', 'moves.js', 'gait.js', 'models.js'].map(f => html.indexOf(`src="${f}"`));
ok('page loads the scripts in order', order.every((p, i) => p > 0 && (!i || p > order[i - 1])));
process.exit(bad ? 1 : 0);
