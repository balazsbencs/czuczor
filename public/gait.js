// How the other players move: steps, turns, landing, reload, planting and falls. Only for show: where a player can be hit belongs to sim.js,
// so the head of a living player always stays in its hit zone (test/assets.js checks this). Bones: see models.js.
const GAIT = (() => {
  const mix = (a, b, k) => a + (b - a) * k, unit = x => Math.max(0, Math.min(1, x)), ease = x => { const k = unit(x); return k * k * (3 - 2 * k); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ANKLE = .085, NECK = 1.490, NECK_RUN = 1.478, NECK_CROUCH = 1.14, SPINE = .55, THIGH = .43, SHIN = .405, UPPER = .29, FORE = .285;
  const WRIST = [-.034, -.040, .072], TO_WRIST = .252, BLADE = .36; // left hand on a long gun: its wrist (tools/sculpt_gloves.py), forearm length to there, and how far the chest turns so that the arm can reach
  // ---- steps. run: 0 slow walk, 1 full speed ----
  const front = run => mix(.20, .30, run), back = run => mix(.24, .46, run), hold = run => mix(.62, .36, run); // hold: part of a step in which the foot stays on the floor
  const cycle = run => (front(run) + back(run)) / hold(run); // metres for a left and a right step, so that a foot on the floor stands still
  function foot(u, run, out) { // u: 0 to 1 through the cycle. out.s metres ahead of the hip, out.y height of the ankle
    const a = front(run), b = back(run), h = hold(run), toe = mix(.03, .13, run);
    if (u < h) { const k = u / h; out.s = a - (a + b) * k; out.y = ANKLE + toe * ease((k - .55) / .45); return out; }
    const k = (u - h) / (1 - h); const m = -(a + b) * (1 - h) / h * .7, k2 = k * k, k3 = k2 * k; out.s = -b * (2 * k3 - 3 * k2 + 1) + a * (3 * k2 - 2 * k3) + m * (2 * k3 - 3 * k2 + k); /* the foot already moves back when it lands */ out.y = ANKLE + toe * (1 - k) * (1 - k) + mix(.05, .30, run) * Math.sin(Math.PI * Math.pow(k, .85)); return out;
  }
  // ---- falls. t: seconds since the hit ----
  const FALL = 1.15; // after this a body lies still
  const sink = t => ease(t / .30); // the knees give way
  const tip = t => { const x = unit((t - .08) / .60), k = x * x * (1.6 - .6 * x), r = unit((t - .68) / .30); return k - .045 * Math.sin(r * Math.PI) * (1 - r * .4); }; // topples faster and faster, then one small bounce

  function animator(T, B, info, reloadTime) {
    const v = () => new T.Vector3(), q = () => new T.Quaternion(), UP = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1);
    const hip = new T.Matrix4(), aim = new T.Matrix4(), basis = new T.Matrix4(), e = new T.Euler(), off = v(), pole = v(), S0 = v(), H = v(), keep = v(), ft = { s: 0, y: 0 };
    const hipP = v(), hipQ = q(), aimP = v(), aimQ = q(), handQ = q(), bend = q(), wrist = v(), F = [v(), v()], hands = [v(), v()], Q = q(), Q2 = q(), Q3 = q();
    const st = { blade: 0, ph: Math.random(), sp: 0, cr: 0, air: 0, land: 0, flew: false, way: Math.PI, tx: 0, tz: -1, back: false, wait: 0, fy: null, from: [0, 0], turn: 0, rel: 0, relW: 0, use: 0, kick: 0, t: Math.random() * 9, down: -1, dir: v(), flat: 1, roll: 0, rnd: [0, 0, 0, 0], done: false };
    const lD = v(), lP = v(), lE = v(), lY = v(), lZ = v(), lX = v(), lEnd = v();
    const seg = (o, A, C) => { lY.copy(A).sub(C).normalize(); lZ.copy(lP).addScaledVector(lY, -lP.dot(lY)).normalize(); lX.crossVectors(lY, lZ); basis.makeBasis(lX, lY, lZ); o.copy(basis).setPosition(A); };
    function limb(o1, o2, A, target, l1, l2) { // two bones from A to the target; the joint points along `pole`
      lD.copy(target).sub(A); const L = Math.min(lD.length(), l1 + l2 - .002); lD.normalize(); const a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      lP.copy(pole).addScaledVector(lD, -pole.dot(lD)).normalize(); lE.copy(A).addScaledVector(lD, a).addScaledVector(lP, h); lEnd.copy(A).addScaledVector(lD, L); seg(o1, A, lE); seg(o2, lE, lEnd);
    }
    const arm = (g, target, fore = FORE) => { if (fore == FORE) S0.set(g ? -.205 : .205, .455, 0); else S0.set(-.190, .445, -.045); /* the shoulder comes forward with the arm */ S0.applyMatrix4(hip); limb(B[g ? 3 : 2], B[g ? 5 : 4], S0, target, UPPER, fore); };
    // The left hand is always at the end of the forearm. `onGun` 1: turned like the gun, 0: bent at the wrist as it last was on the gun.
    function support(target, onGun) {
      arm(1, target, TO_WRIST); Q2.setFromRotationMatrix(B[5]); if (onGun == 1) bend.copy(Q2).invert().multiply(aimQ); handQ.copy(Q2).multiply(bend); if (onGun > 0 && onGun < 1) handQ.slerp(aimQ, onGun);
      B[12].makeRotationFromQuaternion(handQ); wrist.set(...WRIST).applyMatrix4(B[12]); B[12].setPosition(lEnd.x - wrist.x, lEnd.y - wrist.y, lEnd.z - wrist.z);
    }
    function leg(g) { S0.set(g ? -.098 : .098, -.035, 0).applyMatrix4(hip); const a = B[g ? 7 : 6], b = B[g ? 9 : 8]; limb(a, b, S0, F[g], THIGH, SHIN); for (const o of [a, b]) { const m = o.elements; for (const i of TURNED) m[i] *= -1; } } // legs are modelled with the knee on the other side
    const TURNED = [0, 1, 2, 8, 9, 10];

    function legs(p, dt, run, w, side) { // where the feet are, relative to the player
      const turning = w < .5 && !st.air, want = p.yaw - side * .8 * (st.back ? -1 : 1);
      if (!st.fy) st.fy = [p.yaw, p.yaw];
      if (!turning) { st.turn = 0; const k = Math.min(1, dt * 12); for (const g of [0, 1]) st.fy[g] += wrap(want - st.fy[g]) * k; }
      else if (st.turn > 0) { st.turn = Math.min(1, st.turn + dt / .36); for (const g of [0, 1]) st.fy[g] = st.from[g] + wrap(p.yaw - st.from[g]) * ease(st.turn * 2 - g); if (st.turn >= 1) st.turn = 0; }
      else { const far = Math.max(Math.abs(wrap(p.yaw - st.fy[0])), Math.abs(wrap(p.yaw - st.fy[1]))); st.wait = far > .25 ? st.wait + dt : 0; if (far > .75 || st.wait > .9) { st.turn = .001; st.wait = 0; st.from[0] = st.fy[0]; st.from[1] = st.fy[1]; } } // the feet stay, then step after the body
      const r = 1 - .2 * Math.abs(side) - (st.back ? .15 : 0); st.ph = (st.ph + st.sp * dt / (cycle(run) * r)) % 1;
      for (const g of [0, 1]) {
        const sg = g ? -1 : 1, c = Math.cos(st.fy[g]), s = Math.sin(st.fy[g]), x = sg * mix(.135, .095, w), z = (g ? -1 : 1) * mix(.12, .20, st.cr) * (1 - w); foot((st.ph + g * .5) % 1, run, ft);
        const lift = turning && st.turn > 0 ? Math.sin(Math.PI * unit(st.turn * 2 - g)) * .07 : 0, idleY = ANKLE + lift + (g ? 0 : .07 * st.cr);
        F[g].set(c * x + s * z + st.tx * ft.s * r * w, mix(idleY, ANKLE + (ft.y - ANKLE) * (1 - .45 * st.cr), w), -s * x + c * z + st.tz * ft.s * r * w);
        if (st.air) { F[g].y = mix(F[g].y, g ? .30 : .22, st.air); F[g].x = mix(F[g].x, c * x + st.tx * (g ? .20 : -.16), st.air); F[g].z = mix(F[g].z, -s * x + st.tz * (g ? .20 : -.16), st.air); }
      }
    }
    function hold2(p, dt, weapon) { // gun and hands
      const pst = weapon == 'pistol', { L, hold, cup } = info[weapon], pit = p.pitch; st.use += ((p.use ? 1 : 0) - st.use) * Math.min(1, dt * 9);
      if (p.reload) { if (st.relW <= 0) st.rel = 0; st.rel = Math.min(.985, st.rel + dt / reloadTime(weapon)); st.relW = Math.min(1, st.relW + dt * 8); } else st.relW = Math.max(0, st.relW - dt * 8);
      const mv = st.relW > 0 ? MOVES.pose(weapon, st.rel, 9) : null, k = st.relW, G = mv && mv.gun, breath = Math.sin(st.t * 1.7) * .006;
      S0.set(0, .43, 0).applyMatrix4(hip); aim.makeRotationFromEuler(e.set(pit * (1 - st.use * .6) + st.kick * .10 + breath - st.use * .75 + (G ? G[3] * k : 0), p.yaw + .06 + (G ? G[4] * k : 0), -.04 + (G ? G[5] * k * .8 : 0), 'YXZ'));
      off.set(pst ? .07 : .105, pst ? .02 : -.055 + st.cr * .02, pst ? -.40 : -.255 + st.kick * .035); if (G) { off.x += G[0] * k; off.y += G[1] * k; off.z += G[2] * k; } off.applyMatrix4(aim).add(S0); aim.setPosition(off); B[10].copy(aim);
      if (!mv) B[11].copy(aim); else if (mv.mag) { basis.makeTranslation(mv.mag[0] * k, mv.mag[1] * k, mv.mag[2] * k); B[11].multiplyMatrices(aim, basis); } else B[11].makeScale(0, 0, 0);
      hands[0].set(.012, -.045, .03).applyMatrix4(aim); pole.set(.75, -.9, .5).applyAxisAngle(UP, p.yaw); arm(0, hands[0]);
      aimP.setFromMatrixPosition(aim); aimQ.setFromRotationMatrix(aim);
      if (hold) H.set(hold[0] + WRIST[0], hold[1] + WRIST[1], hold[2] + WRIST[2]); else H.set(L[0], L[1] - .02, L[2] + .02);
      if (mv) { const c = hold ? unit(Math.hypot(...mv.left) / .12) * k : 0; H.x += mv.left[0] * k; H.y += mv.left[1] * k; H.z += mv.left[2] * k; if (c) { H.x += cup[0] * c; H.y += cup[1] * c; H.z += cup[2] * c; } } H.applyMatrix4(aim); if (st.use > .01) { off.set(-.05, .45, -.52).applyAxisAngle(UP, p.yaw); off.y += Math.sin(st.t * 11) * .02; H.lerp(off, st.use); } hands[1].copy(H); pole.set(-.55, -1, .25).applyAxisAngle(UP, p.yaw); if (hold) support(H, st.use > .01 ? 1 - st.use : 1); else arm(1, H); // planting: the left hand works at the floor
    }
    function living(p, dt, weapon) {
      const sp = Math.hypot(p.vx, p.vz), k = Math.min(1, dt * 10); st.down = -1; st.done = false; st.t += dt; st.sp += (sp - st.sp) * k; st.cr += ((p.crouch ? 1 : 0) - st.cr) * k; st.kick *= Math.exp(-dt * 14);
      if (st.flew && !p.air) st.land = 1; st.flew = !!p.air; st.land *= Math.exp(-dt * 7); st.air += ((p.air ? 1 : 0) - st.air) * Math.min(1, dt * 14); if (st.air < .01) st.air = 0;
      if (sp > .3) { const d = wrap(Math.atan2(p.vx, p.vz) - st.way); st.way += Math.abs(d) > 2 ? d : d * Math.min(1, dt * 14); st.tx = Math.sin(st.way); st.tz = Math.cos(st.way); }
      st.blade += ((info[weapon].hold ? BLADE : 0) - st.blade) * (st.fy ? k : 1); const run = unit(st.sp / 5), w = ease((st.sp - .2) / .7), c = Math.cos(p.yaw), s = Math.sin(p.yaw), fwd = -(st.tx * s + st.tz * c), side = (st.tx * c - st.tz * s) * w; if (fwd < -.35) st.back = true; else if (fwd > -.1) st.back = false;
      legs(p, dt, run, w, side); const lag = wrap((st.fy[0] + st.fy[1]) / 2 - p.yaw), swing = Math.sin(st.ph * Math.PI * 2);
      // the neck has a fixed place, the hip hangs below it: so the head never leaves its hit zone
      hip.makeRotationFromEuler(e.set(-.11 * run * fwd * w - st.cr * .36 - st.land * .10, p.yaw - st.blade + Math.max(-.8, Math.min(.8, lag)) * .35 + swing * .09 * run, -side * .06 * run + swing * .025 * run, 'YXZ')); off.set(0, SPINE, .005).applyMatrix4(hip);
      const y = mix(mix(NECK, NECK_RUN, run), NECK_CROUCH, st.cr) + .016 * run * (1 - Math.cos((st.ph - hold(run) / 2) * Math.PI * 4)) - st.land * .045; hipP.set(-off.x, y - off.y, -off.z); hip.setPosition(hipP); hipQ.setFromRotationMatrix(hip); B[0].copy(hip);
      B[1].makeRotationFromEuler(e.set(p.pitch * .75, p.yaw, swing * .02 * run, 'YXZ')).setPosition(0, y, 0);
      hold2(p, dt, weapon);
      for (const g of [0, 1]) { F[g].x += hipP.x * .6; F[g].z += hipP.z * .6; pole.set((g ? -1 : 1) * .12, .1, -1).applyAxisAngle(UP, st.fy[g]); leg(g); }
    }

    function start(p) { // choose how to fall: away from the shot, but not into a wall
      const r = Math.random, a0 = p.fall ? Math.atan2(p.fall[0], p.fall[1]) + (r() - .5) * .7 : r() * 6.28; let best = a0, most = -1;
      for (const d of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) { const a = a0 + d, free = p.room ? p.room(p.x, p.y, p.z, Math.sin(a), Math.cos(a)) : 9; if (free > most + .1) { most = free; best = a; } if (free > 1.4) break; }
      st.down = 0; st.done = false; st.dir.set(Math.sin(best), 0, Math.cos(best)); const face = Math.atan2(-Math.sin(p.yaw), -Math.cos(p.yaw)), rel = wrap(best - face); st.flat = Math.abs(rel) < Math.PI / 2 ? -1 : 1; // -1 on the face, 1 on the back
      const lie = st.flat < 0 ? 0 : Math.PI; st.roll = wrap(rel - lie) * .8; for (let i = 0; i < 4; i++) st.rnd[i] = r() * 2 - 1;
    }
    function falling(p, dt, weapon) {
      if (st.down < 0) { living({ ...p, crouch: p.crouch, reload: false, use: false }, 0, weapon); start(p); } if (st.done) return; st.down += dt; const t = st.down, g = tip(t), k = sink(t), D = st.dir, R = st.rnd; if (t > FALL) st.done = true;
      off.set(D.z, 0, -D.x); Q.setFromAxisAngle(off, 1.55 * g); Q2.setFromAxisAngle(UP, p.yaw + st.roll); Q3.copy(hipQ).slerp(Q2, unit(g)); Q.multiply(Q3);
      const y = mix(hipP.y - .30 * k * Math.min(1, hipP.y / .9), st.flat > 0 ? .235 : .175, unit(g)) + Math.max(0, g - 1) * .1; off.set(hipP.x, y, hipP.z).addScaledVector(D, .34 * g); hip.compose(off, Q, ONE); B[0].copy(hip);
      Q2.setFromEuler(e.set(st.flat * .16 * g - .25 * k * (1 - g), R[0] * .8 * g, R[1] * .25 * g, 'YXZ')); Q3.copy(Q).multiply(Q2); S0.set(0, SPINE, .005).applyMatrix4(hip); B[1].compose(S0, Q3, ONE);
      const h = ease((t - .08) / .5);
      for (const i of [0, 1]) { const sg = i ? -1 : 1; H.set(sg * (.42 + .12 * R[i]), .38 + .30 * R[i + 2], -.05).applyMatrix4(hip); H.y = Math.max(.05, mix(H.y, .055, g)); off.copy(hands[i]); off.y -= .30 * k; H.lerpVectors(off, H, h); pole.set(sg, -.4, 0).applyQuaternion(Q); pole.y += .7 * g; if (i && info[weapon].hold) support(H, 0); else arm(i, H); }
      for (const i of [0, 1]) { const sg = i ? -1 : 1, bent = R[3] * sg > 0 ? .56 : .76; H.set(sg * (.15 + .07 * R[i]), -.035 - bent, 0).applyMatrix4(hip); H.y = ANKLE + .015; keep.copy(F[i]); F[i].lerp(H, ease((g - .25) / .75)); off.set(sg * (st.flat > 0 ? .55 : 1), 0, st.flat > 0 ? -1 : -.1).applyQuaternion(Q); pole.set(sg * .2, .1, -1).applyAxisAngle(UP, p.yaw).lerp(off, unit(g * 1.3)); leg(i); F[i].copy(keep); }
      // the gun slips out of the hands and lands on its side
      const f = Math.max(0, t - .12), y0 = aimP.y - .30 * k, drop = Math.sqrt(Math.max(.01, aimP.y - .30 - .045) / 4.9), n = Math.min(1, f / drop); off.set(aimP.x, Math.max(.045, y0 - 4.9 * f * f), aimP.z).addScaledVector(D, .22 * n); off.x += R[2] * .18 * n; off.z += R[1] * .18 * n;
      Q2.setFromEuler(e.set(0, p.yaw + R[0] * 1.1, (R[3] > 0 ? 1 : -1) * Math.PI / 2, 'YXZ')); Q3.copy(aimQ).slerp(Q2, ease(n)); aim.compose(off, Q3, ONE); B[10].copy(aim); B[11].copy(aim);
    }
    // p: {x,y,z,yaw,pitch,vx,vz,crouch,alive,air,reload,use,fall,room}
    return { st, pose: (p, dt, weapon) => p.alive ? living(p, dt, weapon) : falling(p, dt, weapon) };
  }
  return { foot, cycle, hold, tip, sink, animator, WRIST, TO_WRIST };
})();
if (typeof module !== 'undefined') module.exports = GAIT;
