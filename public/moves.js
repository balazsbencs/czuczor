// How your own hands and the loose parts of a gun move while you reload and shoot. Only for show: the reload time itself belongs to sim.js.
// All numbers are metres and radians in gun space: x right, y up, z back. t runs from 0 to 1 over the whole reload.
const MOVES = (() => {
  const ease = x => x * x * (3 - 2 * x);
  // keys: [[t, ...numbers]]; gives the numbers at time t, moving softly from key to key
  function key(keys, t) {
    if (t <= keys[0][0]) return keys[0].slice(1);
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i], k = ease((t - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k); }
    return keys[keys.length - 1].slice(1);
  }
  const add = (a, b) => a.map((v, i) => v + b[i]), REST = [0, 0, 0], AWAY = [-.10, -.36, .12]; // AWAY: below the edge of the screen
  // a gun with a magazine. g: how far the left hand travels to the magazine. out: the way the magazine leaves the gun
  const swap = (g, out, gun, slide = [[0, 0]]) => ({
    gun, slide,
    hand: [[0, ...REST], [.15, ...g], [.23, ...g], [.27, ...add(g, out)], [.40, ...add(g, AWAY)], [.52, ...add(g, AWAY)], [.67, ...add(g, out)], [.73, ...g], [.79, ...g], [.92, ...REST]],
    mag: [[0, ...REST], [.23, ...REST], [.27, ...out], [.40, ...AWAY], [.52, ...AWAY], [.67, ...out], [.73, ...REST]]
  });
  // gun poses: [t, x, y, z, pitch, yaw, roll]
  const LONG = [[0, 0, 0, 0, 0, 0, 0], [.14, -.020, .030, .020, .20, .10, -.34], [.23, -.020, .032, .020, .21, .10, -.36], [.27, -.020, .022, .020, .17, .10, -.33], [.52, -.022, .026, .022, .23, .08, -.40], [.70, -.020, .030, .020, .20, .10, -.34], [.735, -.020, .046, .020, .24, .10, -.35], [.79, -.018, .028, .020, .18, .08, -.28], [.84, -.010, .012, .030, .10, .05, -.12], [1, 0, 0, 0, 0, 0, 0]];
  const PISTOL = [[0, 0, 0, 0, 0, 0, 0], [.14, -.030, .036, .030, .30, .12, -.30], [.27, -.030, .030, .030, .26, .12, -.30], [.52, -.034, .034, .034, .32, .10, -.36], [.70, -.030, .036, .030, .28, .12, -.30], [.735, -.030, .050, .030, .34, .12, -.31], [.82, -.020, .026, .020, .16, .08, -.16], [1, 0, 0, 0, 0, 0, 0]];
  const RELOAD = {
    carbine: swap([.004, -.118, .118], [-.004, -.085, .010], LONG),
    sniper: swap([.004, -.052, .150], [0, -.070, .004], LONG.map(k => [k[0], ...k.slice(1).map(v => v * .8)])),
    pistol: swap([-.004, -.078, .010], [-.004, -.090, .020], PISTOL, [[0, 0], [.02, .028], [.82, .028], [.86, 0]])
  };
  const SHELLS = 5, PORT = [.026, -.012, .212], BELT = [-.09, -.22, .28], TILT = [-.010, .034, .010, .16, .10, -.52];
  function shells(t) { // the shotgun takes one shell after another through the port below
    const from = .11, to = .86, up = Math.min(1, Math.max(0, Math.min(t / from, (1 - t) / (1 - to)))), k = ease(up), out = { gun: TILT.map(v => v * k), hand: REST, mag: null, slide: 0 };
    if (t < from || t > to) return { ...out, hand: BELT.map(v => v * k) };
    const u = (t - from) / (to - from) * SHELLS % 1, push = ease(Math.max(0, 1 - Math.abs(u - .62) / .12)); out.gun[1] += push * .007; out.gun[3] += push * .02;
    return { ...out, hand: key([[0, ...BELT], [.45, ...add(PORT, [0, -.05, 0])], [.60, ...PORT], [.72, ...PORT], [1, ...BELT]], u), mag: key([[0, ...add(BELT, PORT.map(v => -v))], [.45, 0, -.05, 0], [.60, 0, 0, 0]], u) };
  }
  // shot: seconds since the last shot. Gives how far the slide, bolt or pump is back, and how far the hand on it went along
  const CYCLE = {
    carbine: () => ({ slide: 0, left: REST, right: REST, gun: 0 }),
    pistol: s => ({ slide: .030 * Math.max(0, 1 - Math.abs(s - .03) / .045), left: REST, right: REST, gun: 0 }),
    shotgun: s => { const b = key([[.16, 0], [.29, 1], [.36, 1], [.50, 0]], s)[0]; return { slide: b * .082, left: [0, 0, b * .082], right: REST, gun: b }; },
    sniper: s => { const near = key([[.22, 0], [.36, 1], [.82, 1], [.98, 0]], s)[0], b = key([[.42, 0], [.54, 1], [.62, 1], [.76, 0]], s)[0]; return { slide: b * .070, lift: key([[.36, 0], [.43, 1], [.75, 1], [.82, 0]], s)[0] * .9, left: REST, right: [near * .030, near * .062, near * -.030 + b * .070], gun: near * .8 }; }
  };
  // Which sound starts when. reload: part of the reload time; shot: seconds after a shot. Each recording has its loudest knock a little after its start, so it starts that much before the movement ends
  const CUES = {
    carbine: { reload: [[.16, 'mag_out'], [.59, 'mag_in'], [.82, 'bolt']], shot: [] },
    pistol: { reload: [[.225, 'pmag_out'], [.67, 'pmag_in'], [.84, 'slide']], shot: [] },
    sniper: { reload: [[.235, 'smag_out'], [.655, 'smag_in']], shot: [[.39, 'bolt_up'], [.42, 'bolt_back'], [.66, 'bolt_fwd']] },
    shotgun: { reload: Array.from({ length: SHELLS }, (_, i) => [.11 + .75 * (i + .53) / SHELLS, 'shell_in']), shot: [[.13, 'pump_back'], [.33, 'pump_fwd']] }
  };
  // the sounds between two moments of a reload or after a shot
  const cues = (weapon, kind, from, to) => CUES[weapon][kind].filter(([t]) => t > from && t <= to).map(c => c[1]);
  // t: reload 0 to 1, or 0 for none. Offsets of each part from its place on the gun; mag null: do not show the loose shell
  function pose(weapon, t, shot) {
    const c = CYCLE[weapon](shot), idle = { gun: [0, 0, 0, 0, 0, 0], left: c.left, right: c.right, mag: weapon == 'shotgun' ? null : REST, slide: c.slide, lift: c.lift || 0, work: c.gun };
    if (!(t > 0) || t >= 1) return idle; if (weapon == 'shotgun') { const r = shells(t); return { ...idle, ...r, left: r.hand }; }
    const r = RELOAD[weapon]; return { ...idle, gun: key(r.gun, t), left: key(r.hand, t), mag: key(r.mag, t), slide: Math.max(c.slide, key(r.slide, t)[0]) };
  }
  return { pose, key, cues, CUES };
})();
if (typeof module !== 'undefined') module.exports = MOVES;
