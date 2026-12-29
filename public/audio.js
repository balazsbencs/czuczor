// All sound. The recordings and the calculated sounds come from tools/sounds.py: a few files with many sounds in each, and snd.json says where each one starts.
// lite: the version for phones, with fewer takes, one echo and simple left-right panning.
function createAudio(lite, AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext), dir = '') {
  const A = { ok: false, vol: .8, lite }, clips = {}, voices = new Set(), keyed = new Map(), waiting = [], last = {}, ear = [0, 0, 0], MAX = lite ? 28 : 44, SOUND = 343,
    RANK = { beep: 20, step: 5, soft: 5, wet: 5, whiz: 4, mag_out: 3, mag_in: 3 }; // when too many sounds play, the quietest one goes. These tell you where danger is, so they count as louder than they are
  let ac, master, world, send, amb, dull, rooms = [], bytes = null, wind = [], again = 0;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const node = (kind, set, to) => { const n = ac['create' + kind](); for (const k in set) if (n[k] instanceof Object && 'value' in n[k]) n[k].value = set[k]; else n[k] = set[k]; if (to) n.connect(to); return n; };

  // ---- files ----
  A.load = () => bytes = bytes || fetchAll().catch(e => { bytes = null; throw e; });
  async function fetchAll() {
    const get = async f => { const r = await fetch(dir + f); if (!r.ok) throw Error(`${f}: ${r.status}`); return r; };
    const table = await (await get('snd.json')).json(), set = table[lite ? 'lite' : 'full']; return Promise.all(Object.keys(set).map(async f => ({ mark: table.mark, list: set[f], data: await (await get(f)).arrayBuffer() })));
  }
  // browsers put a different short silence before an mp3, so the click at the start of the file gives the true zero
  const zero = (buf, mark) => { const d = buf.getChannelData(0), n = Math.min(d.length, buf.sampleRate * .4); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > .35) return i / buf.sampleRate; return mark; };
  async function decode() { for (const f of await A.load()) { const buf = await new Promise((yes, no) => { const p = ac.decodeAudioData(f.data, yes, no); if (p && p.catch) p.catch(no); }), t0 = zero(buf, f.mark); for (const n in f.list) clips[n] = f.list[n].map(([at, len, g]) => ({ buf, at: at + t0, len, g })); f.data = null; } }

  // ---- the chain: sounds -> world (dull after a near explosion) -> volume -> two compressors. Echoes and wind have their own way in ----
  const echo = (sec, decay, tone, early, spread) => { // a room as noise that dies away, with the first walls as single knocks
    const sr = ac.sampleRate, b = ac.createBuffer(2, sr * sec | 0, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let a = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, k = tone * (.25 + .75 * Math.exp(-t / decay)); a += (rnd(-1, 1) - a) * k; d[i] = a * Math.exp(-t / decay) * Math.min(1, t / spread) / Math.sqrt(k); } for (const [t, g] of early) d[(t * (1 + c * .11) * sr) | 0] += g * (c ? -1 : 1); } return b;
  };
  function build() {
    const out = node('DynamicsCompressor', { threshold: -5, knee: 2, ratio: 18, attack: .001, release: .09 }, ac.destination), glue = node('DynamicsCompressor', { threshold: -16, ratio: 4, attack: .004, release: .16 }, out);
    master = node('Gain', { gain: A.vol }, glue); dull = node('BiquadFilter', { type: 'lowpass', frequency: 2e4, Q: .3 }, master); world = node('Gain', { gain: 1 }, dull); amb = node('Gain', { gain: 1 }, dull); send = node('Gain', { gain: 1 });
    const small = [.55, .10, .55, [[.004, .5], [.009, .45], [.014, .35], [.021, .28]], .004], hall = [1.7, .36, .38, [[.017, .5], [.031, .4], [.052, .3], [.083, .22]], .02], open = [1.3, .30, .16, [[.09, .55], [.17, .4], [.29, .26], [.41, .15]], .12];
    for (const [r, g] of lite ? [[[1, .24, .4, hall[3], .015], .5]] : [[small, .42], [hall, .5], [open, .5]]) { const gain = node('Gain', { gain: 0 }), conv = node('Convolver', { buffer: echo(...r) }), level = node('Gain', { gain: g }, world); send.connect(gain); gain.connect(conv); conv.connect(level); rooms.push(gain); }
    A.room(8, 0);
  }
  // size: metres to the walls around you; open: 0 under a roof, 1 below the sky
  A.room = (size, open) => { if (!ac) return; const t = ac.currentTime, big = smooth((size - 2.5) / 9), k = lite ? [.6 + .4 * big] : [(1 - big) * (1 - open), big * (1 - open) + .15 * open, open]; rooms.forEach((r, i) => r.gain.setTargetAtTime(k[i], t, .25)); wind.forEach(w => w.gain.setTargetAtTime(.13 + .2 * open, t, .8)); };

  function begin() { // the wind: the same loop two times, half a loop apart, left and right
    for (const side of [-1, 1]) { const g = node('Gain', { gain: 0 }, amb), c = clips.wind[0], s = node('BufferSource', { buffer: c.buf, loop: true, loopStart: c.at, loopEnd: c.at + c.len }); if (ac.createStereoPanner) s.connect(node('StereoPanner', { pan: side * .8 }, g)); else s.connect(g); s.start(0, c.at + (side > 0 ? c.len / 2 : 0)); wind.push({ gain: { setTargetAtTime: (v, t, d) => g.gain.setTargetAtTime(v * c.g, t, d) } }); }
    A.ok = true; A.room(8, 0); for (const w of waiting.splice(0)) A.loopAt(...w);
  }
  // Call it from a tap or a click: browsers allow sound only then. Gives a promise that fails when the files do not arrive; the next call tries again
  // a call, a locked screen or a lost headset stops the clock of the sound system. Sounds that start then would all play at the same moment later, so they are dropped, and the clock is asked to go on
  const asleep = () => ac.state === 'suspended' || ac.state === 'interrupted', wake = () => { if (ac.resume) Promise.resolve(ac.resume()).catch(() => { /* not allowed without a tap: the next try comes soon */ }); };
  A.start = () => { if (!AC) return Promise.reject(Error('no sound here')); if (!ac) { ac = new AC(); build(); } wake(); const s = node('BufferSource', { buffer: ac.createBuffer(1, 1, ac.sampleRate) }, ac.destination); s.start(0); /* iOS opens the sound only when something starts inside the tap; the files are ready later */ return A.starting = A.starting || decode().then(begin).catch(e => { A.starting = bytes = null; throw e; }); };
  if (typeof addEventListener === 'function') for (const e of ['touchend', 'pointerup']) addEventListener(e, () => { if (ac && asleep()) wake(); }, { passive: true }); // after a call the next touch brings the sound back
  A.volume = v => { A.vol = v; if (master) master.gain.value = v; };
  A.listener = (p, f) => { ear[0] = p.x; ear[1] = p.y; ear[2] = p.z; if (!A.ok) return; if (asleep() && Date.now() > again) { again = Date.now() + 2000; wake(); } const l = ac.listener, t = ac.currentTime; if (l.positionX) { for (const [k, v] of [['positionX', p.x], ['positionY', p.y], ['positionZ', p.z], ['forwardX', f.x], ['forwardY', f.y], ['forwardZ', f.z]]) l[k].setTargetAtTime(v, t, .01); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } };

  // ---- one sound ----
  const ROLL = 1.1, far = p => Math.hypot(p[0] - ear[0], p[1] - ear[1], p[2] - ear[2]), fade = (d, ref) => ref / (ref + ROLL * Math.max(0, d - ref));
  const take = n => { const c = clips[n]; if (!c) return null; let i = (Math.random() * c.length) | 0; if (c.length > 1 && i === last[n]) i = (i + 1) % c.length; last[n] = i; return c[i]; }; // never the same take two times in a row
  const end = (v, soft, t = ac.currentTime) => { v.g.gain.setTargetAtTime(0, t, soft); for (const s of v.s) try { s.stop(t + soft * 6); } catch (e) { /* it already ended */ } voices.delete(v); };
  const panner = (pos, ref, plain) => { const p = node('Panner', { panningModel: plain || lite ? 'equalpower' : 'HRTF', distanceModel: 'inverse', refDistance: ref, rolloffFactor: ROLL, maxDistance: 400 }); if (p.positionX) { p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; } else p.setPosition(...pos); return p; };
  // layers: [[name, volume]]. o: {pos:[x,y,z], v: volume, r: rate, wall: muffled, ref: distance, wet: echo, at: seconds from now, key: a new sound with the same key ends the old one, late: travels at the speed of sound}
  function voice(layers, o) {
    if (asleep()) return;
    const d = o.pos ? far(o.pos) : 0, ref = o.ref || 3, loud = (o.v ?? 1) * (o.pos ? fade(d, ref) : 2); if (loud < .004) return;
    const rank = loud * (RANK[layers[0][0]] || 1); if (voices.size >= MAX) { let low = null; for (const v of voices) if (!low || v.rank < low.rank) low = v; if (low.rank > rank) return; end(low, .008); }
    const when = ac.currentTime + (o.at || 0) + (o.late ? Math.min(.4, d / SOUND) : 0), old = o.key !== undefined && keyed.get(o.key), g = node('Gain', { gain: o.v ?? 1 }), v = { g, s: [], rank }, rate = (o.r || 1) * rnd(.97, 1.03); let left = 0, out = g;
    for (const [n, k] of layers) { const c = take(n); if (!c || k < .02) continue; const s = node('BufferSource', { buffer: c.buf, playbackRate: rate }), q = node('Gain', { gain: c.g * k }, g); s.connect(q); s.start(when, c.at, c.len); left++; v.s.push(s); s.onended = () => { if (!--left) { voices.delete(v); out.disconnect(); } }; }
    if (!v.s.length) return; if (old && voices.has(old)) end(old, .018, when); // not before the new shot arrives: a far one is still on its way
    const cut = o.wall ? 850 : 24e3 * Math.exp(-d / 48); if (cut < 15e3) { const f = node('BiquadFilter', { type: 'lowpass', frequency: Math.max(700, cut), Q: .5 }); out.connect(f); out = f; } // walls and far air take the high tones
    if (o.pos) { const p = panner(o.pos, ref); out.connect(p); out = p; } out.connect(world); if (o.wet) out.connect(node('Gain', { gain: o.wet }, send)); voices.add(v); if (o.key !== undefined) keyed.set(o.key, v);
  }
  A.play = (n, o = {}) => { if (A.ok) voice([[n, 1]], o); };
  // a shot of somebody else: the recording from near and the one from far, mixed by distance
  A.shot = (w, o) => { if (!A.ok) return; const k = smooth((far(o.pos) - 12) / 40); voice(lite ? [[w, 1.1]] : [[w + '_near', Math.sqrt(1 - k)], [w + '_far', Math.sqrt(k)]], { ...o, late: true }); };
  // your own shot: the background steps back for a moment
  A.own = w => { if (!A.ok) return; voice([[w, 1]], { v: .75, wet: .42, key: 'own' }); const t = ac.currentTime; amb.gain.cancelScheduledValues(t); amb.gain.setTargetAtTime(.3, t, .01); amb.gain.setTargetAtTime(1, t + .25, .5); };
  // the bomb near you: for some seconds everything sounds as if through a pillow. near: 0 to 1
  A.deaf = near => { if (!A.ok || near <= 0) return; const t = ac.currentTime, f = dull.frequency; f.cancelScheduledValues(t); f.setValueAtTime(2e4, t); f.setTargetAtTime(2e4 * Math.pow(.03, near), t + .12, .05); f.setTargetAtTime(2e4, t + .6 + near, .9); };
  A.loopAt = (n, pos, v) => { if (!A.ok) { waiting.push([n, pos, v]); return; } const c = clips[n][0], s = node('BufferSource', { buffer: c.buf, loop: true, loopStart: c.at, loopEnd: c.at + c.len, playbackRate: rnd(.92, 1.08) }), g = node('Gain', { gain: v * c.g }), p = panner(pos, 1.2, true); p.rolloffFactor = 1.8; s.connect(g); g.connect(p); p.connect(amb); s.start(0, c.at + Math.random() * c.len); };
  A.dbg = () => ({ ac, clips, voices, rooms });
  return A;
}
if (typeof module !== 'undefined') module.exports = createAudio;
