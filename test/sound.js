// Checks the sound files, their list, and how audio.js picks and limits sounds. The sound system of the browser is a stand-in here: nothing can be heard.
const fs = require('fs'), path = require('path'), pub = path.join(__dirname, '../public'), createAudio = require('../public/audio.js'), MOVES = require('../public/moves.js'), { GUNS } = require('../public/sim.js');
let bad = 0; const ok = (name, pass, more = '') => { process.stdout.write(`${pass ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}\n`); if (!pass) bad++; };
const text = f => fs.readFileSync(path.join(pub, f), 'utf8'), table = JSON.parse(text('snd.json')), all = v => Object.assign({}, ...Object.values(table[v])), full = all('full'), lite = all('lite');

// ---- files ----
const seconds = f => { // the length of an mp3 with a fixed bit rate: count its frames
  const b = fs.readFileSync(path.join(pub, f)), RATE = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]; let i = b.toString('latin1', 0, 3) === 'ID3' ? 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) : 0, n = 0;
  while (i + 4 < b.length && b[i] === 0xff && (b[i + 1] & 0xfe) === 0xfa) { i += Math.floor(144 * RATE[b[i + 2] >> 4] / 48) + (b[i + 2] >> 1 & 1); n++; } return n * 1152 / 48000;
};
for (const v of ['full', 'lite']) for (const [f, list] of Object.entries(table[v])) { const len = seconds(f), last = Math.max(...Object.values(list).flat().map(c => c[0] + c[1])) + table.mark; ok(`${f} holds every sound of its list`, len >= last && len < last + .3, `${len.toFixed(1)} s, last sound ends at ${last.toFixed(1)} s`); }
ok('every sound has a place, a length and a volume', [full, lite].every(l => Object.values(l).flat().every(([at, len, g]) => at >= 0 && len > .03 && g > 0 && g * .89 < 1.61)));
const memory = v => Object.keys(table[v]).reduce((a, f) => a + seconds(f) * (f.includes('own') ? 2 : 1), 0) * 48000 * 4 / 1e6;
ok('the phone files need less memory than the old sounds did (6.6 MB)', memory('lite') < 6.6, `${memory('lite').toFixed(1)} MB, full version ${memory('full').toFixed(1)} MB`);
ok('the server knows the type of the sound files', /mp3: 'audio\/mpeg'/.test(fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8')));

// ---- names ----
const client = text('client.js'), used = new Set([...client.matchAll(/A\.play\(([^{]*?), \{/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(q => q[1]))), cues = Object.values(MOVES.CUES).flatMap(c => [...c.reload, ...c.shot].map(q => q[1])), DESKTOP = ['gear', 'far_away'];
for (const n of [...cues, 'soft', 'step', 'wind', 'fire']) used.add(n);
ok('every sound that the game plays is in the full version', used.size > 25 && [...used].every(n => full[n]), [...used].filter(n => !full[n]).join(' ') || `${used.size} names`);
ok('phones have them too, except the two extras', [...used].every(n => lite[n] || DESKTOP.includes(n)), [...used].filter(n => !lite[n]).join(' '));
ok('every gun has its own shot, and a near and a far one for the others', Object.keys(GUNS).every(w => full[w] && full[w + '_near'] && full[w + '_far'] && lite[w]));

// ---- hands and sounds ----
const SEAT = { carbine: .73, pistol: .73, sniper: .73 };
ok('a reload sound starts and ends inside the reload', Object.entries(MOVES.CUES).every(([w, c]) => c.reload.every(([t, n]) => t > 0 && t * GUNS[w].reload + full[n][0][1] < GUNS[w].reload + .3)));
ok('the new magazine clicks in when the hand pushes it in', Object.entries(SEAT).every(([w, t]) => { const [at, n] = MOVES.CUES[w].reload.find(c => /mag_in/.test(c[1])); return at < t && at + full[n][0][1] / GUNS[w].reload > t; }));
ok('the shotgun takes five shells, the pump and the bolt move before the next shot', MOVES.CUES.shotgun.reload.length === 5 && ['shotgun', 'sniper'].every(w => MOVES.CUES[w].shot.every(([t, n]) => t + full[n][0][1] < GUNS[w].rate)));
{ const heard = []; let at = 0; for (const dt of [.016, .033, .1, .016, .3, .02, .4, .05, .2]) { heard.push(...MOVES.cues('carbine', 'reload', at, at + dt)); at += dt; } ok('each reload sound comes one time, at every frame rate', heard.join() === 'mag_out,mag_in,bolt', heard.join(' ')); }

// ---- the player of the sounds ----
function world() { // a browser without ears: remembers what was started and stopped
  const log = [], ctx = { currentTime: 0, sampleRate: 48000, destination: {}, listener: { setPosition() { }, setOrientation() { } }, resume: () => Promise.resolve() }, param = v => ({ value: v, setTargetAtTime() { }, setValueAtTime() { }, cancelScheduledValues() { } }), node = more => ({ connect() { }, disconnect() { }, ...more });
  Object.assign(ctx, { createGain: () => node({ gain: param(1) }), createDynamicsCompressor: () => node({ threshold: param(0), knee: param(0), ratio: param(1), attack: param(0), release: param(0) }), createBiquadFilter: () => node({ frequency: param(0), Q: param(0) }), createConvolver: () => node({}), createStereoPanner: () => node({ pan: param(0) }), createPanner: () => node({ positionX: param(0), positionY: param(0), positionZ: param(0) }),
    createBuffer: (c, n, sampleRate) => { const d = Array.from({ length: c }, () => new Float32Array(n)); return { sampleRate, getChannelData: i => d[i] }; }, decodeAudioData: (_, yes) => { const d = new Float32Array(48000); d[4000] = .9; yes({ sampleRate: 48000, getChannelData: () => d }); }, // the click comes later than the list says, as in a real browser
    createBufferSource: () => { const s = node({ playbackRate: param(1), start: (when, at, len) => { log.push(Object.assign(s, { when, at, len })); }, stop: t => { s.ends = t; } }); return s; } });
  return { ctx, log, AC: function () { return ctx; } };
}
const files = fails => { let left = fails; global.fetch = async f => { if (left-- > 0) throw Error('offline'); return { ok: true, json: async () => table, arrayBuffer: async () => new ArrayBuffer(8) }; }; };
(async () => {
  for (const phone of [false, true]) {
    const who = phone ? 'phone' : 'desktop', w = world(), A = createAudio(phone, w.AC), list = phone ? lite : full; files(1); let failed = false; const first = A.start(), tapped = w.log.length; await first.catch(() => { failed = true; }); ok(`${who}: tells when the files do not arrive, and the next tap tries again`, failed && !A.ok && (await A.start(), A.ok));
    A.listener({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: -1 }); ok(`${who}: something starts inside the tap itself, before the files are there (iOS needs that)`, tapped === 1); w.log.length = 0; A.play('land', {}); ok(`${who}: finds the true start of a sound by the click`, Math.abs(w.log[0].at - (list.land.map(c => c[0] + 4000 / 48000).find(t => Math.abs(t - w.log[0].at) < 1e-6) ?? 9)) < 1e-6);
    w.log.length = 0; A.shot('carbine', { pos: [80, 1.6, 0], v: 1.25, ref: 7, key: 3 }); w.ctx.currentTime = .1; A.shot('carbine', { pos: [80, 1.6, 0], v: 1.25, ref: 7, key: 3 }); const [a, b] = [w.log[0], w.log[w.log.length - 1]];
    ok(`${who}: a far shot arrives later, and the next one does not cut it off on its way`, a.when > .2 && a.when < .26 && a.ends > b.when && b.when > a.when);
    w.log.length = 0; for (let i = 0; i < 300; i++) A.shot('carbine', { pos: [5 + i % 60, 1.6, 9], v: 1.25, ref: 7, key: 100 + i }); ok(`${who}: a big fight stays below the limit`, A.dbg().voices.size <= (phone ? 28 : 44), `${A.dbg().voices.size} at the same time`);
    A.own('sniper'); const v = [...A.dbg().voices].pop(); ok(`${who}: your own shot always gets a place`, v.rank > 1); w.log.length = 0; A.play('beep', { pos: [20, .3, 0], v: .8, ref: 5 }); A.play('step', { pos: [0, .1, 12], v: .8, ref: 2.4 }); ok(`${who}: in the biggest fight you still hear the bomb at 20 m and a step at 12 m`, w.log.length === 2); w.log.length = 0; A.play('no_such_sound', {}); A.play('step', { pos: [9000, 0, 0], v: .8 }); ok(`${who}: unknown sounds and sounds from too far away do nothing`, !w.log.length);
  }
  { const w = world(), A = createAudio(false, w.AC); files(0); await A.start(); let woken = 0; w.ctx.resume = () => { woken++; return Promise.reject(Error('no tap')); }; w.log.length = 0; w.ctx.state = 'interrupted'; A.listener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }); A.play('land', {}); A.own('pistol'); const silent = !w.log.length; w.ctx.state = 'running'; A.play('land', {}); ok('while the sound system sleeps, sounds are dropped and not kept for later, and the game wakes it', silent && woken === 1 && w.log.length === 1); }
  { const w = world(), A = createAudio(false, w.AC); files(0); await A.start(); let twice = 0, was = null; for (let i = 0; i < 60; i++) { w.log.length = 0; A.play('step', {}); if (w.log[0].at === was) twice++; was = w.log[0].at; } ok('the same step never comes two times in a row', twice === 0); }
  process.exit(bad ? 1 : 0);
})();
