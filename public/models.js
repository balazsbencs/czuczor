// Weapons, first-person hands and animated players. Shapes are built here or come from chars.json (sculpted by tools/sculpt.py).
const TEAM = [{ name: 'On-call', col: [.03, .36, .62], css: '#3fb6c6' }, { name: 'Contractors', col: [1.05, .40, .03], css: '#ff8a2b' }];
const LOD_FAR = 9; // metres; past this players use the light mesh. There a player is about 150 pixels tall
function createModels(E, data) {
  const T = THREE;
  // ---- mesh collector: everything ends as one geometry with colour, material and bone attributes ----
  const KEYS = { p: ['position', 3], n: ['normal', 3], u: ['uv', 2], c: ['color', 3], m: ['mat', 1], b: ['bone', 1] };
  const col = () => ({ p: [], n: [], u: [], c: [], m: [], b: [], i: [] }), pack = k => { const o = {}; for (const a in KEYS) o[a] = new Float32Array(k[a]); o.i = new Uint32Array(k.i); return o; };
  const boned = (k, bone) => pack({ ...k, b: Array(k.m.length).fill(bone) });
  const drop = function () { this.array = null; }; // the graphics card has its own copy
  function join(...ks) { // several packed meshes -> one geometry
    const g = new T.BufferGeometry(), nv = ks.reduce((s, k) => s + k.m.length, 0);
    for (const a in KEYS) { const [name, size] = KEYS[a], A = new Float32Array(nv * size); let o = 0; for (const k of ks) { A.set(k[a], o); o += k[a].length; } g.setAttribute(name, new T.BufferAttribute(A, size)); }
    g.setAttribute('luv', new T.BufferAttribute(new Float32Array(nv * 2), 2)); const I = new Uint32Array(ks.reduce((s, k) => s + k.i.length, 0)); let o = 0, b = 0; for (const k of ks) { for (let i = 0; i < k.i.length; i++) I[o + i] = k.i[i] + b; o += k.i.length; b += k.m.length; }
    g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); /* three.js asks for it later, when the points are gone */ for (const a of [g.index, ...Object.values(g.attributes)]) a.onUpload(drop); return g;
  }
  // ---- sculpted parts ----
  const b64 = (s, C) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new C(a.buffer); };
  const dec = q => q.d || (q.d = { p: b64(q.p, Int16Array), n: b64(q.n, Int8Array), i: b64(q.i, Uint16Array), c: b64(q.c, Uint8Array), a: b64(q.a, Uint8Array) });
  function part(k, q, bone, mx = 1, M = null) { // texture runs along the axis each triangle faces most, so a point on a border is stored once per axis
    const d = dec(q), v = new T.Vector3(), n = new T.Vector3(), N3 = M && new T.Matrix3().getNormalMatrix(M), at = new Int32Array(q.nv * 3).fill(-1), I = d.i;
    const vert = (i, ax) => { const h = at[i * 3 + ax]; if (h >= 0) return h; v.set(d.p[i * 3] / 25000 * mx, d.p[i * 3 + 1] / 25000, d.p[i * 3 + 2] / 25000); n.set(d.n[i * 3] / 127 * mx, d.n[i * 3 + 1] / 127, d.n[i * 3 + 2] / 127); ax == 0 ? k.u.push(v.z, v.y) : ax == 1 ? k.u.push(v.x, v.z) : k.u.push(v.x, v.y); if (M) { v.applyMatrix4(M); n.applyMatrix3(N3); } n.normalize(); const c = data.pal[d.c[i]], ao = d.a[i] / 255, b = k.m.length; k.p.push(v.x, v.y, v.z); k.n.push(n.x, n.y, n.z); k.c.push(c[0] * ao, c[1] * ao, c[2] * ao); k.m.push(c[3]); k.b.push(bone); return at[i * 3 + ax] = b; };
    for (let t = 0; t < I.length; t += 3) { const s = [0, 1, 2].map(j => Math.abs(d.n[I[t] * 3 + j] + d.n[I[t + 1] * 3 + j] + d.n[I[t + 2] * 3 + j])), ax = s[0] > s[1] && s[0] > s[2] ? 0 : s[1] > s[2] ? 1 : 2, a = vert(I[t], ax), b = vert(I[t + 1], ax), c = vert(I[t + 2], ax); mx > 0 ? k.i.push(a, b, c) : k.i.push(a, c, b); }
  }
  // ---- players: one mesh, thirteen bones: 0 torso 1 head 2/3 upper arm R/L 4/5 forearm R/L 6/7 thigh R/L 8/9 shin R/L 10 gun 11 its magazine 12 left hand on a long gun. gait.js moves them ----
  const NEAR = E.low ? 'far' : 'teams'; // Light shows only the light mesh, so it never builds the other one
  const GUNS3 = createGuns(T, !E.low), GI = GUNS3.info, bodies = {}, soldGeo = {}, LIMBS = [['torso', 0], ['head', 1], ['uarm', 2], ['uarm', 3, -1], ['farm', 4], ['farm', 5, -1], ['thigh', 6], ['thigh', 7, -1], ['shin', 8], ['shin', 9, -1]];
  const LOOKS = data.far2 ? 2 : 1; // heads per team
  const shape = (t, far, n, look) => n == 'head' && look ? (far == 'far' ? data.far2 : data.teams)[t].head2 : data[far][t][n];
  const body = (t, far, look) => bodies[t + far + look] || (bodies[t + far + look] = (k => { for (const [n, b, s] of LIMBS) part(k, shape(t, far, n, look), b, s); return pack(k); })(col()));
  const held = {}, GRIP = { far: data.gloves, teams: data.gloves2 };
  for (const w in GI) for (const far of NEAR == 'far' ? ['far'] : ['teams', 'far']) { // a gun with the hands on it
    const k = col(), g = GUNS3[far == 'far' ? 'lo' : 'mid'][w]; part(k, GRIP[far].fist, 4); if (GI[w].hold) part(k, GRIP[far].hold, 12); else part(k, GRIP[far].fist, 5, -1);
    held[w + far] = [pack(k), pack({ ...g, b: Array.from(g.b, b => b == 2 ? 11 : 10) })];
  }
  function soldierGeo(t, w, far, look = 0) { const id = t + w + far + look; if (!soldGeo[id]) { soldGeo[id] = join(body(t, far, look), ...held[w + far]); soldGeo[id].boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 1.5); } return soldGeo[id]; }
  for (const t of [0, 1]) for (const w in GI) for (const far of NEAR == 'far' ? ['far'] : ['teams', 'far']) for (let look = 0; look < LOOKS; look++) soldierGeo(t, w, far, look); // all at load, none in the middle of a fight
  for (const L of [bodies, held]) for (const k in L) delete L[k]; // they are inside the finished meshes now
  const v = () => new T.Vector3(), q4 = () => new T.Quaternion(), DOWN = new T.Vector3(0, -1, 0), tmp = { a: v(), b: v(), c: v(), d: v(), e: v(), f: v(), q: q4(), q2: q4(), m: new T.Matrix4(), one: new T.Vector3(1, 1, 1) };
  const basis = new T.Matrix4();
  function soldier(team, weapon, id = 0) {
    const look = (id >> 1) % LOOKS;
    const uB = { value: [...Array(13)].map(() => new T.Matrix4()) }, mat = E.mkMat(2, { uB, uTint: { value: new T.Vector3(...TEAM[team].col) } }), sm = E.shMat(uB), mesh = new T.Mesh(soldierGeo(team, weapon, NEAR, look), mat); E.dyn.add(mesh);
    const S = { mesh, mat, sm, team, weapon, far: NEAR }, B = uB.value, body = GAIT.animator(T, B, GI, w => typeof GUNS === 'undefined' ? 2 : GUNS[w].reload); S.motion = body.st; S.shoot = () => { body.st.kick = 1; };
    const dress = (w, far) => { if (w == S.weapon && far == S.far) return; S.weapon = w; S.far = far; mesh.geometry = soldierGeo(team, w, far, look); };
    S.set = w => dress(w, S.far);
    S.lite = on => { mesh.geometry = soldierGeo(team, S.weapon, on ? 'far' : S.far, look); }; // for shadows and reflections, which are too coarse to show more
    S.pose = (p, dt) => { // p: see gait.js
      const away = Math.hypot(p.x - E.cam.position.x, p.z - E.cam.position.z) * E.cam.fov / 72; dress(S.weapon, E.low || away > LOD_FAR + (S.far == 'far' ? -1 : 1) ? 'far' : 'teams'); // zoomed in counts as close
      mesh.position.set(p.x, p.y, p.z); mesh.updateMatrixWorld(true); body.pose(p, dt, S.weapon);
    };
    S.muzzle = o => { const g = GI[S.weapon]; return o.set(0, g.y, -g.tip).applyMatrix4(B[10]).add(mesh.position); };
    S.free = () => { E.dyn.remove(mesh); mat.dispose(); sm.dispose(); }; mesh.userData.s = S; return S;
  }
  E.shadowPass = on => { for (const m of E.dyn.children) { const s = m.userData.s; if (s) { m.material = on ? s.sm : s.mat; s.lite(on); } } };
  E.mirrorPass = on => { for (const m of E.dyn.children) { const s = m.userData.s; if (s) s.lite(on); } };
  // ---- first person ----
  const view = new T.Group(); view.frustumCulled = false; E.scene.add(view); E.view = view; const VM = {}, vmB = { value: [...Array(13)].map(() => new T.Matrix4()) } /* parts of the gun in your hands: 0 gun 1 left hand 2 magazine 3 slide 4 right hand */, vmMat = [0, 1].map(t => E.mkMat(3, { uB: vmB, uTint: { value: new T.Vector3(...TEAM[t].col) } })), uAim = { value: new T.Vector3(0, 0, -1) }, dotMat = new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide, uniforms: { uAim },
    // The mark is drawn by direction, not by place on the glass: it stays on the aim line like a real holographic sight and is cut off by the window.
    vertexShader: `out vec2 q; out vec3 r; void main(){ q=uv-.5; vec3 c=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; r=position-c; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.z*.08-gl_Position.w*.92; }`,
    fragmentShader: `precision highp float; layout(location=0) out highp vec4 oC; in vec2 q; in vec3 r; uniform vec3 uAim;
      float line(float d, float w, float a){ return 1.-smoothstep(w-a,w+a,abs(d)); }
      void main(){ vec3 d=normalize(r), f=normalize(uAim), x=normalize(cross(f,vec3(0.,1.,0.))), y=cross(x,f); vec2 p=vec2(dot(d,x),dot(d,y))/max(dot(d,f),.01); float l=length(p), a=max(fwidth(l),1e-5);
        float dot1=1.-smoothstep(.00135-a*.5,.00135+a,l), ring=line(l-.0125,.00050,a), tick=line(min(abs(p.x),abs(p.y)),.00050,a)*step(.0125,l)*step(l,.0160);
        vec2 e=abs(q)*2.; float win=1.-smoothstep(.90,1.,pow(pow(e.x,8.)+pow(e.y,8.),.125));
        vec3 c=vec3(3.4,.07,.03)*dot1+vec3(1.15,.03,.015)*max(ring,tick); c+=vec3(.010,.004,.012)*(.3+.7*smoothstep(-.5,.5,q.y)); oC=vec4(c*win,1.); }` });
  for (const w in GI) { const k = col();
    const L = GI[w].L, M = new T.Matrix4(), e = new T.Euler(); M.makeRotationFromEuler(e.set(.42, .16, -1.42, 'YXZ')).setPosition(.030, -.046, .052); part(k, data.hands.grip, 4, -1, M);
    if (w == 'pistol') M.makeRotationFromEuler(e.set(.42, -.42, 1.75, 'YXZ')).setPosition(-.038, -.052, .050); else M.makeRotationFromEuler(e.set(.50, -.62, 2.55, 'YXZ')).setPosition(L[0] - .030, L[1] - .030, L[2] + .055); part(k, data.hands.hold, 1, 1, M);
    const m = new T.Mesh(join(pack(GUNS3.hi[w]), pack(k)), vmMat[0]); m.frustumCulled = false; m.renderOrder = -1; const h = new T.Group(); h.add(m); if (w == 'carbine') { const d = new T.Mesh(new T.PlaneGeometry(.0352, .0344), dotMat); d.position.set(0, .0864, -.040); d.renderOrder = 9; h.add(d); } h.visible = false; view.add(h); VM[w] = { h, m }; }
  for (const L of [data, GUNS3.hi, GUNS3.mid, GUNS3.lo]) for (const k in L) delete L[k]; // about 60 MB of raw lists that are inside the finished meshes now
  const HIP = { carbine: [.112, -.142, -.300], shotgun: [.112, -.136, -.310], sniper: [.118, -.172, -.315], pistol: [.092, -.112, -.400] };
  let cur = 'carbine', bobT = 0; const st = { ads: 0, kick: 0, rise: 0, sway: [0, 0], draw: 1, shot: 9, land: 0, air: false };
  function placeView(o, dt) { // o: {weapon, team, ads, speed, reload 0..1, dYaw, dPitch, air}
    if (o.weapon != cur) { cur = o.weapon; st.draw = 0; } for (const w in VM) { VM[w].h.visible = w == cur; VM[w].m.material = vmMat[o.team]; }
    st.draw = Math.min(1, st.draw + dt * 3.2); st.ads += ((o.ads ? 1 : 0) - st.ads) * Math.min(1, dt * 13); st.kick *= Math.exp(-dt * 16); st.rise *= Math.exp(-dt * 11); const sw = st.sway; sw[0] += (Math.max(-.05, Math.min(.05, o.dYaw * .5)) - sw[0]) * Math.min(1, dt * 9); sw[1] += (Math.max(-.05, Math.min(.05, o.dPitch * .5)) - sw[1]) * Math.min(1, dt * 9); bobT += dt * (2.2 + o.speed * 1.35);
    const run = Math.min(1, o.speed / 5) * (o.air ? .2 : 1), a = st.ads, hp = HIP[cur], g = GI[cur], C = E.cam, por = E.asp < 1 ? .74 : 1, bx = Math.sin(bobT) * .006 * run * (1 - a * .8), by = -Math.abs(Math.cos(bobT)) * .007 * run * (1 - a * .8) + Math.sin(bobT * .23) * .0012, dr = 1 - st.draw, d3 = dr * dr * (3 - 2 * dr), mv = MOVES.pose(cur, o.reload, st.shot), G = mv.gun, W = mv.work;
    if (st.air && !o.air) st.land = 1; st.air = !!o.air; st.land *= Math.exp(-dt * 9); st.shot += dt; const dip = st.land * (1 - st.land) * 4 * (1 - a * .6);
    const place = (i, p, turn = 0) => { const m = vmB.value[i]; if (!p) return m.makeScale(0, 0, 0); m.makeRotationZ(turn); return m.setPosition(p[0], p[1], p[2]); }; place(1, mv.left); place(2, mv.mag); place(4, mv.right);
    if (mv.lift) { tmp.m.makeTranslation(0, -.038, 0); place(3, [0, .038, mv.slide], mv.lift).multiply(tmp.m); } else place(3, [0, 0, mv.slide]); // the bolt handle turns about the bolt
    const x = hp[0] * por * (1 - a), y = hp[1] * (1 - a) - (g.sight[0]) * a, z = hp[2] * (1 - a) - (.20 + g.sight[1]) * a; view.position.copy(C.position); view.quaternion.copy(C.quaternion); view.updateMatrixWorld(true);
    const h = VM[cur].h; h.position.set(x + bx + sw[0] * .5 + G[0], y + by - sw[1] * .4 - d3 * .22 - dip * .022 + G[1] - W * .012, z + st.kick * .045 * (1 - a * .4) + G[2]); h.rotation.set(st.rise * .10 * (1 - a * .6) + sw[1] * .8 - d3 * .9 - dip * .05 + G[3] + W * .03, .045 * (1 - a) + sw[0] * 1.2 + G[4], -.03 * (1 - a) + sw[0] * 1.4 + bx * 2.5 + G[5] - W * .10, 'YXZ'); h.updateMatrixWorld(true);
    const am = Math.max(0, a * 4 - 3); E.CU.uAim.value = cur == 'sniper' ? 0 : am; uAim.value.set(0, 0, -1).applyQuaternion(tmp.q.copy(h.quaternion).invert()).multiplyScalar(am).add(tmp.a.set(0, 0, am - 1)); // aiming: the dot marks where the bullet goes, whatever the gun sways
  }
  const muzzle = o => { const g = GI[cur]; return o.set(0, g.y, -g.tip).applyMatrix4(VM[cur].h.matrixWorld); }, port = o => { const g = GI[cur]; return o.set(.022, g.eject[1], -g.eject[0]).applyMatrix4(VM[cur].h.matrixWorld); };
  return { soldier, placeView, muzzle, port, st, GI, view, shoot: () => { st.shot = 0; st.kick = Math.min(1.6, st.kick + 1); st.rise = Math.min(1.8, st.rise + 1); }, ads: () => st.ads };
}
