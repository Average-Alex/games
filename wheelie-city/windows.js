'use strict';
// Shop windows you really see through. Every stretch of shop front belongs to one real room: the one you walk into there.
// When you come near, that room is built (the same builders as indoors), its people start moving, and it's drawn each frame
// from where you stand, only inside the outline of its own glass. Walk in and you're in that very room, with those people;
// walk out and it carries on behind the window. Further off, and on Low, the glass keeps its pictures (shopfront.js).
//   WIN.live   the rooms that are standing, by the key of their stretch of wall
const WIN = { live: new Map(), show: [], t: 0, rt: null, cam: null, mask: null, last: 0, bad: new Set(), stepping: null, u: { winT: { value: null }, winRes: { value: new THREE.Vector2(1, 1) }, winN: { value: 0 }, winG: { value: 1 }, winA: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, winB: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, winC: { value: Array.from({ length: 5 }, () => new THREE.Vector2()) } } };
const WIN_MAX = { low: 0, med: 2, high: 4, ultra: 5 }, WIN_FAR = { low: 0, med: 30, high: 42, ultra: 52 }, WIN_RES = { med: 0.6, high: 0.85, ultra: 1 };
const winOn = () => !!(renderer && WIN_MAX[quality] && renderer.capabilities.isWebGL2);

// ---------------------------------------------------------------- which room is behind which stretch of wall
// (a tile notes its shop fronts and the signs on them as it's built: map.js. They're shared out the first time they're wanted)
const WIN_FILL = [['Corner Store', 'convenience'], ['Coffee Bar', 'cafe'], ['Clothing', 'clothes'], ['Bookshop', 'books'], ['Pharmacy', 'pharmacy'], ['Phones & Repairs', 'electronics'], ['Gifts', 'gift'], ['Hardware', 'hardware']];
const winBase = new Map();
function winInside(bi) {          // what the building is, apart from its signs (foot.js), always something with a front a street would have
  if (winBase.has(bi)) return winBase.get(bi);
  let b = buildingIs(bi); if (!b || b.type === 'home') { const [name, kind] = WIN_FILL[Math.floor(hash2(bi, 83) * WIN_FILL.length)]; b = { type: 'store', name, kind, bi }; }
  winBase.set(bi, b); return b;
}
function winUnits(t) {
  if (t.winUnits) return t.winUnits; const out = t.winUnits = [];
  for (const f of t.fronts || []) {
    const base = winInside(f.b), big = base.type === 'tower' || base.type === 'mall', X = [-f.nz, f.nx], back = (f.x1 - f.x0) * X[0] + (f.z1 - f.z0) * X[1] < 0, ux = (f.x1 - f.x0) / f.L, uz = (f.z1 - f.z0) / f.L;
    const list = base.type === 'shops' ? base.shops : base.type === 'tower' ? shopsInBuilding(f.b) : [], shopOf = (name) => { const i = list.findIndex((s) => s.name === name); return i < 0 ? null : { type: 'store', name: list[i].name, kind: list[i].kind, bi: i || base.type === 'tower' ? (f.b * 31 + i * 7 + 5e6) % 1e7 : f.b }; };
    let signs = (t.frontSigns || []).filter((s) => s.b === f.b && s.k === f.k).map((s) => ({ at: s.along, b: shopOf(s.name) })).filter((s) => s.b).sort((p, q) => p.at - q.at);
    // (a tower with nothing but shops along its one front keeps its lobby)
    if (big && signs.length && f.L < signs.length * 9 + 4 && t.fronts.filter((q) => q.b === f.b).length < 2) signs = [];
    const segs = []; let from = 0;
    signs.forEach((s, i) => { let a = i ? (signs[i - 1].at + s.at) / 2 : 0, e = i < signs.length - 1 ? (s.at + signs[i + 1].at) / 2 : f.L; if (big) { a = Math.max(a, s.at - 4.5); e = Math.min(e, s.at + 4.5); if (a - from < 3) a = from; if (i === signs.length - 1 && f.L - e < 3) e = f.L; if (a > from) segs.push([from, a, base]); } segs.push([a, e, s.b]); from = e; });
    if (!signs.length || (big && f.L - from > 0.1)) segs.push([signs.length ? from : 0, f.L, base.type === 'shops' ? shopOf(base.shops[f.k % base.shops.length].name) : base]);
    const wide = base.type === 'mall' ? 26 : 13.4;
    for (const [a, e, b] of segs) {
      const n = Math.max(1, Math.ceil((e - a) / wide)), h = (e - a) / n / 2; if (h < 0.7) continue;
      for (let i = 0; i < n; i++) {
        // it stands with its door behind one of the doors in the wall, as long as it still fills the glass
        let c = a + h * (2 * i + 1), best = c, bd = Math.max(0, wide / 2 + 0.1 - h);
        for (let bay = Math.floor((f.per + c) / 6) - 2; bay <= (f.per + c) / 6 + 2; bay++) { const q = ((bay % 4) + 4) % 4, s = bay * 6 + [3.3, 0.96, 4.84, 0.96][q] - f.per; if (Math.abs(s - c) < bd && s > a + 0.5 && s < e - 0.5) { bd = Math.abs(s - c); best = s; } }
        const sg = back ? -1 : 1, l = (c - h - best) * sg, r = (c + h - best) * sg;
        const mx = f.x0 + ux * c + f.nx * 1.2, mz = f.z0 + uz * c + f.nz * 1.2; if (buildingAt(mx, mz, 0) >= 0) continue;          // (built over: nobody sees this one)
        out.push({ key: `${f.b}|${f.k}|${out.length}|${t.key}`, b, bi: f.b, x: f.x0 + ux * best, z: f.z0 + uz * best, nx: f.nx, nz: f.nz, X, lo: Math.min(l, r), hi: Math.max(l, r) });
      }
    }
  }
  return out;
}
// the stretch of shop front you're standing at (foot.js asks: what you see is what you walk into)
function winUnitAt(bi, x, z) {
  let best = null, bd = 3.2;
  for (const t of tiles.values()) if (t.fronts && t.fronts.some((f) => f.b === bi)) for (const u of winUnits(t)) {
    if (u.bi !== bi) continue; const dx = x - u.x, dz = z - u.z, out = dx * u.nx + dz * u.nz, s = dx * u.X[0] + dz * u.X[1], d = Math.abs(out) + Math.max(0, u.lo - s, s - u.hi) * 2; if (out > -0.6 && d < bd) { bd = d; best = u; }
  }
  return best && best.b ? { ...best.b, unit: best } : null;
}

// ---------------------------------------------------------------- more than one room at a time
// All the room code works on ROOM. A room that's standing behind a window is put aside whole, and taken up again to be moved on,
// drawn, or walked into.
const WIN_FRESH = () => ({ g: null, kind: '', solids: [], people: [], loot: [], shelves: [], spots: [], anim: [], disp: [], called: 0, alarm: false, box: { ...ROOM_BOX }, hold: null, guardT: 0, door: { x: 0, z: -4.6 }, counter: { x: 4.2, z: 2.8 }, raidT: 0, raidNext: 0, raided: false, back: null, items: null, reported: false, stairs: null, flights: [], sway: 0, shut: false, openCam: false, ceil: null, props: null, rp: null, st: null, shade: null });
function winPut() { const c = { room: { ...ROOM }, lamps: RM.lamps, mask: RM.mask, power: RM.power }; delete c.room.visit; return c; }
function winGet(c) { const v = ROOM.visit; for (const k of Object.keys(ROOM)) delete ROOM[k]; Object.assign(ROOM, c.room); ROOM.visit = v; RM.lamps = c.lamps; RM.mask = c.mask; RM.power = c.power; }
const winClear = () => winGet({ room: WIN_FRESH(), lamps: [], mask: null, power: 1 });
// do something in the room c, whichever one is up now
function winIn(c, fn) { const was = winPut(); winGet(c); try { return fn(); } finally { Object.assign(c, winPut()); winGet(was); } }
// (things fetched for a room arrive when they arrive: into the room that asked, if it's still standing. goods.js, props.js)
function roomWith(g, fn) {
  if (ROOM.g === g) { fn(); return; }
  for (const c of WIN.live.values()) if (c.room.g === g) { const old = new Set(scene.children); winIn(c, () => { fn(); roomSettle(); c.fresh = true; }); for (const o of scene.children.slice()) if (!old.has(o)) scene.remove(o); return; }
}
function winBuild(u) {
  const was = winPut(), old = new Set(scene.children), look = RM.viewOk, person = addRoomPerson; let c = null; winClear();
  // (its people come in one a frame: ten at once is a stutter. A guard's needed whole, to put his gun in his hand)
  addRoomPerson = (seed, x, z, yaw, role, anim = 'Idle_Loop', y = 0) => {
    if (role === 'guard') return person(seed, x, z, yaw, role, anim, y); const g = new THREE.Group(); g.position.set(x, STORE_Y + y, z); g.rotation.y = yaw; scene.add(g);
    const p = { on: true, x, z, yaw, hp: 100, dead: false, robbed: false, cower: false, role, model: { actions: {}, cur: null, root: g, mixer: { update() {}, stopAllAction() {} } }, g, body: g, idleAnim: anim, kid: false, later: seed }; ROOM.people.push(p); return p;
  };
  try { RM.viewOk = false; buildBuildingRoom(u.b); ROOM.door.z = ROOM.box.z0 + 0.4; ROOM.winKey = u.key; if (u.mall) dayOut(); roomSettle(); ROOM.stale = 0; c = Object.assign(winPut(), { u, k: 0, seen: performance.now(), fresh: true }); }
  catch (e) { console.warn('window', u.b, e); WIN.bad.add(u.key); }
  finally { addRoomPerson = person; RM.viewOk = look; for (const o of scene.children.slice()) if (!old.has(o)) scene.remove(o); if (!c && ROOM.g) winScrap(); winGet(was); }
  if (c) WIN.live.set(u.key, c); return c;
}
function winFill(p) { const m = makePed(mulberry(p.later), { kids: p.role === 'family' }); p.later = undefined; p.model = m; p.kid = m.kid; p.g.add(m.root); p.g.scale.setScalar(m.size); personPlay(m, p.idleAnim || 'Idle_Loop', 0.1); }
// the room that's up is taken down for good
function winScrap() {
  if (ROOM.g) ROOM.g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); propClear(); for (const d of ROOM.disp) d.dispose && d.dispose();
  for (const p of ROOM.people) { p.model && p.model.mixer && p.model.mixer.stopAllAction(); if (p.model && p.model.folk) folkDrop(p.model); }
}
function winDrop(c) { WIN.live.delete(c.u.key); const was = winPut(); winGet(c); winScrap(); winGet(was); }
function winReset() { for (const c of [...WIN.live.values()]) winDrop(c); WIN.show.length = 0; WIN.bad.clear(); winBase.clear(); WIN.u.winN.value = 0; if (WIN.rt) { WIN.rt.dispose(); WIN.rt = null; } }
// walking in: true if the room behind this window was standing, and is now the one you're in
function winEnter(b) {
  const c = b.unit && WIN.live.get(b.unit.key); if (!c) return false;
  WIN.live.delete(c.u.key); winGet(c); scene.add(ROOM.g); for (const p of ROOM.people) scene.add(p.g);
  for (const p of ROOM.people) if (p.later !== undefined) winFill(p); ROOM.stale = 2; ROOM.doorOpen = 1; ROOM.doorT = 1.2; ROOM.walk = null; if (c.u.mall) dayOut(); else streetLook(); return true;
}
// walking out: it stays standing
function winLeave() {
  viewBack();
  if (!winOn() || !ROOM.winKey || !ROOM.g) return; let u = null; for (const t of tiles.values()) if (t.winUnits) u = u || t.winUnits.find((q) => q.key === ROOM.winKey); if (!u) return;
  bloodRoomClear(); for (const p of FCOPS.slice()) if (p.inRoom) removeFootCop(p);
  Object.assign(ROOM, { hold: null, called: 0, raidT: 0, raidNext: 0, raided: false, reported: false });
  scene.remove(ROOM.g); for (const p of ROOM.people) scene.remove(p.g);
  WIN.live.set(u.key, Object.assign(winPut(), { u, k: 1, seen: performance.now() })); winClear();
}

// ---------------------------------------------------------------- moving them on
// how near and how much in view a stretch of glass is; 0: not to be seen
const _wf = new THREE.Frustum(), _wm = new THREE.Matrix4(), _wv = new THREE.Vector3(), _ws = new THREE.Sphere(new THREE.Vector3(), 1);
function winDist(u, x, z) { const dx = x - u.x, dz = z - u.z, out = dx * u.nx + dz * u.nz, s = dx * u.X[0] + dz * u.X[1]; return out < 0.05 ? 1e9 : Math.hypot(out, Math.max(0, u.lo - s, s - u.hi)); }
function winStep(d) {
  if (!winOn() || !MAP || state !== 'play' || (FOOT.store && !ROOM.mallUnits) || !PEOPLE.ready) return; const M = FOOT.store && ROOM.mallUnits;          // (in a mall: its shops)
  const cx = camera.position.x, cz = camera.position.z, now = performance.now(), far = WIN_FAR[quality]; WIN.t -= d;
  if (WIN.t <= 0) {
    WIN.t = 0.22; const L = [], high = !M && camera.position.y > 45; camera.getWorldDirection(_wv);
    if (!high) for (const t of M ? [M] : tiles.values()) if (M || t.fronts && t.fronts.length) for (const u of M || winUnits(t)) {
      if (WIN.bad.has(u.key) || !u.b) continue; const D = winDist(u, cx, cz); if (D > far) continue; const mx = (u.lo + u.hi) / 2, ax = u.x + u.X[0] * mx - cx, az = u.z + u.X[1] * mx - cz, ahead = (ax * _wv.x + az * _wv.z) / (Math.hypot(ax, az) || 1), out = (cx - u.x) * u.nx + (cz - u.z) * u.nz;
      L.push([D * (ahead < 0.1 ? 2.2 : 1) * (1 + 0.35 * clamp(D / Math.max(out, 0.5) - 3, 0, 4)) * (WIN.live.has(u.key) ? 0.85 : 1), u]);
    }
    L.sort((p, q) => p[0] - q[0]); WIN.show = L.slice(0, WIN_MAX[quality]).map((q) => q[1]);
    for (const u of WIN.show) { const c = WIN.live.get(u.key); if (c) { c.seen = now; c.u = u; } }
    // one new room at a time, and not while you're tearing past
    const want = WIN.show.find((u) => !WIN.live.has(u.key)), v = FOOT.on && FOOT.car ? Math.abs(DRIVE.v || 0) : FOOT.on ? 0 : Math.abs(S.v);
    if (want && v < 24 && !PERF.loading) { if (WIN.live.size >= WIN_MAX[quality] + 2) { const old = [...WIN.live.values()].filter((c) => !WIN.show.includes(c.u)).sort((p, q) => p.seen - q.seen)[0]; if (old) winDrop(old); } winBuild(want); }
    else for (const c of WIN.live.values()) if (now - c.seen > 25000) { winDrop(c); break; }
  }
  // the people in them get on with it
  const near = WIN.show.map((u) => WIN.live.get(u.key)).filter((c) => c); for (const c of near) { const p = c.room.people.find((q) => q.later !== undefined); if (p) { winFill(p); break; } }
  const list = near.filter((c) => c.k > 0); if (!list.length) return;
  const P = camera.position.clone(), F = [FOOT.x, FOOT.z], ding = sfx.ding; WIN.stepping = true; sfx.ding = null; FOOT.x = FOOT.z = 1e6;
  try { for (const c of list) { winEye(c.u, c.room.box, P, camera.position); const old = scene.children.length; winIn(c, () => winPeople(Math.min(0.05, d))); while (scene.children.length > old) scene.remove(scene.children[scene.children.length - 1]); } }
  finally { camera.position.copy(P); FOOT.x = F[0]; FOOT.z = F[1]; sfx.ding = ding; WIN.stepping = false; }
}
function winPeople(d) {
  for (const p of ROOM.people.slice()) {
    if (p.later !== undefined) continue; const m = p.model, busy = m.cur && /Hit|Death|Interact/.test(m.cur) && m.actions[m.cur] && m.actions[m.cur].isRunning();
    if (p.wander && !p.dead && !p.cower) shopperStep(p, d);
    else if (!p.dead && !busy) personPlay(m, p.cower ? 'Crouch_Idle_Loop' in m.actions ? 'Crouch_Idle_Loop' : 'Idle_Loop' : p.idleAnim || 'Idle_Loop', 0.3);
    m.mixer.update(d);
  }
  for (const f of ROOM.anim) f(d);
}
// a point on the street, as the room has it
function winEye(u, box, p, out) { const dx = p.x - u.x, dz = p.z - u.z; return out.set(dx * u.X[0] + dz * u.X[1], p.y - (u.mall ? u.y : WIN.ground ?? 0) + STORE_Y, box.z0 - (dx * u.nx + dz * u.nz)); }

// ---------------------------------------------------------------- drawing them
// just before the picture itself (core.js renderScene; the camera is already up on its hill): each room into one picture the size
// of the screen, inside the outline of its glass, the nearest last. The glass then shows what's behind each of its points.
// what's in the room but can't be seen from here through its glass is left out: past the lines from your eye to the edges of the
// window, or out of view altogether
const _wpl = [0, 1, 2, 3].map(() => new THREE.Plane()), _wc4 = [0, 1, 2, 3].map(() => new THREE.Vector3()), _wsp = new THREE.Sphere(), _wsm = new THREE.Sphere();
function winPortal(u, b, eye) {
  const y0 = STORE_Y - 0.6, y1 = STORE_Y + 4.8, x0 = u.lo - 0.1, x1 = u.hi + 0.1, z = b.z0; [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], i) => _wc4[i].set(x, y, z));
  for (let i = 0; i < 4; i++) { const P = _wpl[i].setFromCoplanarPoints(eye, _wc4[i], _wc4[(i + 1) % 4]); if (P.distanceToPoint(_wv.set((x0 + x1) / 2, (y0 + y1) / 2, z)) < 0) P.negate(); }
}
function winHide(o, s, out) { if (!o.visible) return; let see = _wf.intersectsSphere(s); for (let i = 0; see && i < 4; i++) see = _wpl[i].distanceToPoint(s.center) > -s.radius; if (!see) { o.visible = false; out.push(o); } }
function winReach(o) {          // how far a thing goes, or a whole set of copies (worked out once: they don't move)
  const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!o.isInstancedMesh) return _wsp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
  const v = o.instanceMatrix.version + o.count * 1e4; if (o._reach && o._reachV === v) return o._reach; const B = new THREE.Box3(); let r = 0;
  for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _wm); _wsm.copy(g.boundingSphere).applyMatrix4(_wm); B.expandByPoint(_wsm.center); r = Math.max(r, _wsm.radius); }
  o._reachV = v; o._reach = B.getBoundingSphere(new THREE.Sphere()); o._reach.radius += r; o._reach.applyMatrix4(o.matrixWorld); return o._reach;
}
const _wc = new THREE.Color(), _wp = new THREE.Plane(), _wq = new THREE.Vector4(), _we = new THREE.Matrix4(), _wz = new THREE.Vector2(), _wold = new THREE.Color();
function winFrame() {
  const U = WIN.u; U.winN.value = 0; if (!WIN.show.length || !winOn() || (camera.position.y < -400) !== !!ROOM.mallUnits || !MAP) return; const mall = ROOM.mallUnits; if (mall) for (const u of mall) u.pane.uniforms.lk.value = 0;
  camera.updateMatrixWorld(); _wf.setFromProjectionMatrix(_wm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const L = []; for (const u of WIN.show) {
    const c = WIN.live.get(u.key); if (!c) continue; const D = winDist(u, camera.position.x, camera.position.z); if (D > WIN_FAR[quality] + 8) continue;
    u.y = u.y ?? GH(u.x, u.z); const mx = (u.lo + u.hi) / 2; _ws.center.set(u.x + u.X[0] * mx, u.y + 2, u.z + u.X[1] * mx); _ws.radius = Math.hypot((u.hi - u.lo) / 2, 2.4); if (_wf.intersectsSphere(_ws)) L.push([D, c]);
  }
  if (!L.length) return; L.sort((p, q) => q[0] - p[0]);
  renderer.getDrawingBufferSize(_wz); const k = WIN_RES[quality] || 1, w = Math.max(2, Math.floor(_wz.x * k)), h = Math.max(2, Math.floor(_wz.y * k)), hdr = !!composer;
  if (!WIN.rt || WIN.hdr !== hdr) { if (WIN.rt) WIN.rt.dispose(); WIN.hdr = hdr; WIN.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, encoding: hdr ? THREE.LinearEncoding : THREE.sRGBEncoding, depthBuffer: true, stencilBuffer: true }); U.winT.value = WIN.rt.texture; }
  if (WIN.rt.width !== w || WIN.rt.height !== h) WIN.rt.setSize(w, h);
  if (!WIN.mask) {
    const g = new THREE.PlaneGeometry(1, 1), m = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 ); }', depthTest: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    WIN.mask = new THREE.Mesh(g, m); WIN.mask.frustumCulled = false; WIN.sc = new THREE.Scene(); WIN.sc.add(WIN.mask); WIN.cam = new THREE.PerspectiveCamera(); WIN.cam.matrixAutoUpdate = false; WIN.cam.userData.baked = true;
  }
  const R = renderer, C = WIN.cam, st = R.state.buffers.stencil, kids = scene.children, lights = kids.filter((o) => o.isLight || (o.children.length === 0 && !o.isMesh && !o.isPoints && !o.isSprite && !o.isLine)), rt = R.getRenderTarget(), auto = R.shadowMap.autoUpdate, need = R.shadowMap.needsUpdate, clr = R.autoClear, exp = R.toneMappingExposure, skip = R.skipUnready, a0 = R.getClearAlpha(), room = winPut(), O = SRF.o.value.clone(), day = LIGHT.day; R.getClearColor(_wold);
  R.shadowMap.autoUpdate = R.shadowMap.needsUpdate = false; R.autoClear = false; R.skipUnready = 1; R.toneMappingExposure = 0.8; SRF.o.value.set(0, 0);
  const now = performance.now(), dt = Math.min(0.1, (now - WIN.last) / 1000); WIN.last = now; let n = 0;
  try {
    R.setRenderTarget(WIN.rt); U.winT.value = null; st.setMask(255); R.setClearColor(0, 0); R.clear(true, true, true);
    for (const [D, c] of L) {
      const u = c.u, waiting = R.waiting; winGet(c); const b = ROOM.box;
      // the street's camera, carried into the room: its door at (0, z0), into the shop along z
      _we.set(u.X[0], 0, u.X[1], -(u.X[0] * u.x + u.X[1] * u.z), 0, 1, 0, STORE_Y - u.y, -u.nx, 0, -u.nz, u.nx * u.x + u.nz * u.z + b.z0, 0, 0, 0, 1);
      C.matrixWorld.multiplyMatrices(_we, camera.matrixWorld); C.matrix.copy(C.matrixWorld); C.matrixWorldInverse.copy(C.matrixWorld).invert(); C.position.setFromMatrixPosition(C.matrixWorld); C.near = camera.near; C.far = camera.far; C.projectionMatrix.copy(camera.projectionMatrix); C.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      const M = WIN.mask; M.scale.set(u.hi - u.lo, 5.4, 1); M.position.set((u.lo + u.hi) / 2, STORE_Y + 2.1, b.z0); M.material.stencilRef = ++n;
      R.render(WIN.sc, C); R.clearDepth(); winPortal(u, b, C.position); _wf.setFromProjectionMatrix(_wm.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse)); const gone = [];
      if (c.k > 0) { for (const o of ROOM.g.children) if (o.isMesh && !o.isSkinnedMesh) winHide(o, winReach(o), gone); for (const p of ROOM.people) winHide(p.g, _wsp.set(_wv.copy(p.g.position).setY(p.g.position.y + 0.9), 1.5), gone); }
      // nothing this side of the glass: the near edge of the view is laid along it
      _wp.setComponents(0, 0, 1, -(b.z0 + 0.14)).applyMatrix4(C.matrixWorldInverse); const P = C.projectionMatrix.elements; _wq.set((Math.sign(_wp.normal.x) + P[8]) / P[0], (Math.sign(_wp.normal.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
      const s = 2 / (_wp.normal.x * _wq.x + _wp.normal.y * _wq.y + _wp.normal.z * _wq.z + _wp.constant * _wq.w); P[2] = _wp.normal.x * s; P[6] = _wp.normal.y * s; P[10] = _wp.normal.z * s + 1; P[14] = _wp.constant * s;
      // the room, by its own light
      scene.children = lights.concat(ROOM.g, ROOM.people.map((p) => p.g)); RM.probe.value.set((b.x0 + b.x1) / 2, STORE_Y + 1.6, (b.z0 + b.z1) / 2 - 0.6); roomOn(); LIGHT.day = 0; SRF.day.value = 0;
      const lite = []; if (D > 5) for (const o of ROOM.g.children) if (o.userData.lite) { o.geometry = o.userData.lite[1]; lite.push(o); }          // (from out here the goods can be plainer)
      st.setTest(true); st.setFunc(514, n, 255); st.setOp(7680, 7680, 7680); st.setLocked(true);
      try { if (mall) noShade(() => R.render(scene, C)); else R.render(scene, C); } finally { for (const o of gone) o.visible = true; for (const o of lite) o.geometry = o.userData.lite[0]; st.setLocked(false); st.setTest(false); scene.children = kids; roomAfter(); LIGHT.day = day; SRF.day.value = day; }
      // (it comes up once everything in it has its shader)
      const ready = R.waiting === waiting; R.waiting = waiting; if (ready || c.late > 4) c.k = Math.min(1, (c.k || 0) + dt * 2.5); else c.late = (c.late || 0) + dt; if (u.pane) u.pane.uniforms.lk.value = c.k;
      U.winA.value[n - 1].set(u.x, u.z, u.nx, u.nz); U.winB.value[n - 1].set(u.lo, u.hi, c.k, 0); if (u.top === undefined) { const at = (s) => GH(u.x + u.X[0] * s, u.z + u.X[1] * s) + 4.16; u.top = [at(u.lo), at(u.hi)]; } U.winC.value[n - 1].set(...u.top);
    }
  } finally {
    scene.children = kids; winGet(room); R.setRenderTarget(rt); U.winT.value = WIN.rt.texture; R.shadowMap.autoUpdate = auto; R.shadowMap.needsUpdate = need; R.autoClear = clr; R.toneMappingExposure = exp; R.skipUnready = skip; R.setClearColor(_wold, a0); SRF.o.value.copy(O);
  }
  U.winRes.value.set(_wz.x, _wz.y); U.winG.value = lerp(1, 1.08, day) * (hdr ? 0.8 / LIGHT.exp : 1); U.winN.value = n;
}
// for the glass (shopfront.js) and a door being opened (doors.js): how much of a live room is behind this point of the wall
const WIN_GLSL = `
uniform sampler2D winT; uniform vec2 winRes; uniform int winN; uniform float winG; uniform vec4 winA[ 5 ], winB[ 5 ];
float winAt( vec2 p ) { float k = 0.0; for ( int i = 0; i < 5; i ++ ) { if ( i >= winN ) break; vec2 d = p - winA[ i ].xy, N = winA[ i ].zw; float s = dot( d, vec2( - N.y, N.x ) ); if ( abs( dot( d, N ) ) < 0.4 && s > winB[ i ].x - 0.02 && s < winB[ i ].y + 0.02 ) k = max( k, winB[ i ].z ); } return k; }
vec3 winSee() { return texture2D( winT, gl_FragCoord.xy / winRes ).rgb * winG; }`;

// The map has some buildings twice, one a hair in front of the other, and its plain wall hides the shop front behind it. Where a
// live room stands, that skin is cut away up to the top of the shop front (world.js puts this on every wall but the shops').
const WIN_CUT = `
varying vec3 vWinc; uniform int winN; uniform vec4 winA[ 5 ], winB[ 5 ]; uniform vec2 winC[ 5 ];
void winCut() { for ( int i = 0; i < 5; i ++ ) { if ( i >= winN ) break; vec2 d = vWinc.xz - winA[ i ].xy, N = winA[ i ].zw; float f = dot( d, N ), s = dot( d, vec2( - N.y, N.x ) ), t = clamp( ( s - winB[ i ].x ) / ( winB[ i ].y - winB[ i ].x ), 0.0, 1.0 );
  if ( f > - 0.06 && f < 0.6 && s > winB[ i ].x && s < winB[ i ].y && vWinc.y < mix( winC[ i ].x, winC[ i ].y, t ) && winB[ i ].z > fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 0.98 ) discard; } }`;
function winCuts(m) {
  if (!winOn()) return m; const was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => { was(sh, r); Object.assign(sh.uniforms, WIN.u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWinc;').replace('#include <project_vertex>', '#include <project_vertex>\nvWinc = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', WIN_CUT + '\nvoid main() {\nwinCut();'); };
  m.customProgramCacheKey = () => key.call(m) + '|cut'; return m;
}
