'use strict';
// Looking out of a window. Rooms are built far below the city, so what's outside the glass is drawn from where your eye would be if
// the room really stood behind its front: the street as it is right now, with its traffic and people; or, from a shop in a mall,
// the mall. Drawn only while a window's in view, into a picture the size of the screen, which the pane then shows (as windows.js
// does the other way round). On Low, the photo taken at the door stays (streetSnap in rooms.js).
//   outFrame()     draws it; first thing in renderScene (core.js)
//   outEye(fn)     do fn as if the camera were out there (whoever is near it moves and is drawn in full)
//   OUT.mall       the mall you came from, put aside whole while you're in one of its shops
const OUT = { live: false, drew: false, now: false, u: null, rt: null, hdr: false, mat: null, mall: null, pos: new THREE.Vector3(), q: new THREE.Quaternion() };
const _oq = new THREE.Quaternion(), _oP = new THREE.Vector3(), _oQ = new THREE.Quaternion(), _oM = new THREE.Matrix4(), _oB = new THREE.Box3(), _oF = new THREE.Frustum();
// where this room's front stands: x, z of its door, the way it faces (n), along it (X), the ground there
function outUnit() {
  const s = FOOT.store, v = ROOM.view; if (!s || !v || !v.me || !winOn() || !MAP) return null;
  if (ROOM.mallOf) return OUT.mall && ROOM.mallOf === OUT.mall.u ? OUT.mall.u : null;
  if (OUT.u && OUT.u.of === s) return OUT.u;
  let u = s.b.unit; if (!u) { const W = s.wall || s.door; if (!W) return null; const nx = Math.sin(W.yaw), nz = Math.cos(W.yaw); u = { x: W.x, z: W.z, nx, nz, X: [-nz, nx] }; }
  return OUT.u = { x: u.x, z: u.z, nx: u.nx, nz: u.nz, X: u.X, y: GH(u.x, u.z), of: s };
}
function outPose(u) {          // the eye, carried out there
  const c = camera.position, out = ROOM.box.z0 - c.z; OUT.pos.set(u.x + u.X[0] * c.x + u.nx * out, u.y + c.y - STORE_Y, u.z + u.X[1] * c.x + u.nz * out);
  OUT.q.copy(camera.quaternion).premultiply(_oq.setFromAxisAngle(Yv, Math.atan2(-u.nx, -u.nz)));
}
function outEye(fn) {
  if (!OUT.live || OUT.mall || camera.position.y > -400) { fn(); return; } _oP.copy(camera.position); _oQ.copy(camera.quaternion);
  camera.position.copy(OUT.pos); camera.position.y -= HGT.h ? GH(OUT.pos.x, OUT.pos.z) : 0; camera.quaternion.copy(OUT.q); camera.updateMatrixWorld();
  try { fn(); } finally { camera.position.copy(_oP); camera.quaternion.copy(_oQ); camera.updateMatrixWorld(); }
}
function outMat() {
  return OUT.mat || (OUT.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: null }, res: { value: new THREE.Vector2(1, 1) }, k: { value: 1 } },
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform sampler2D t; uniform vec2 res; uniform float k;\nvoid main() {\n#include <logdepthbuf_fragment>\ngl_FragColor = vec4( texture2D( t, gl_FragCoord.xy / res ).rgb * k, 1.0 ); }' }));
}
// nothing this side of the front: the near edge of the view is laid along it (d in front of the wall)
function outClip(u, d) {
  _wp.setComponents(u.nx, 0, u.nz, -(u.nx * u.x + u.nz * u.z + d)).applyMatrix4(camera.matrixWorldInverse); const P = camera.projectionMatrix.elements;
  _wq.set((Math.sign(_wp.normal.x) + P[8]) / P[0], (Math.sign(_wp.normal.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); const s = 2 / (_wp.normal.x * _wq.x + _wp.normal.y * _wq.y + _wp.normal.z * _wq.z + _wp.constant * _wq.w);
  P[2] = _wp.normal.x * s; P[6] = _wp.normal.y * s; P[10] = _wp.normal.z * s + 1; P[14] = _wp.constant * s;
}
function outFrame() {
  OUT.drew = false; const u = camera.position.y < -400 && state === 'play' && ROOM.g ? outUnit() : null; OUT.live = !!u; if (!u) return;
  const b = ROOM.box, me = ROOM.view.me; outPose(u); camera.updateMatrixWorld();
  _oB.min.set(b.x0, STORE_Y, b.z0 - 0.1); _oB.max.set(b.x1, STORE_Y + 3.2, b.z0 + 0.1); _oF.setFromProjectionMatrix(_oM.multiplyMatrices(camera.projectionMatrix, _oM.copy(camera.matrixWorld).invert()));
  if (camera.position.z < b.z0 + 0.2 || !_oF.intersectsBox(_oB)) return;
  const R = renderer, hdr = !!composer, k = WIN_RES[quality] || 1; R.getDrawingBufferSize(_wz); const w = Math.max(2, Math.floor(_wz.x * k)), h = Math.max(2, Math.floor(_wz.y * k));
  if (!OUT.rt || OUT.hdr !== hdr) { if (OUT.rt) OUT.rt.dispose(); OUT.hdr = hdr; OUT.rt = new THREE.WebGLMultisampleRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, encoding: hdr ? THREE.LinearEncoding : THREE.sRGBEncoding }); OUT.rt.samples = 4; }
  if (OUT.rt.width !== w || OUT.rt.height !== h) OUT.rt.setSize(w, h);
  const P0 = camera.position.clone(), Q0 = camera.quaternion.clone(), J0 = camera.projectionMatrix.clone(), rt0 = R.getRenderTarget(), skip = R.skipUnready, wait = R.waiting, kids = scene.children;
  try {
    camera.position.copy(OUT.pos); camera.quaternion.copy(OUT.q); R.skipUnready = 1;
    if (OUT.mall) outMall(u, kids); else outStreet(u, kids);
  } finally {
    scene.children = kids; OUT.now = false; R.setRenderTarget(rt0); R.skipUnready = skip; R.waiting = wait;
    camera.position.copy(P0); camera.quaternion.copy(Q0); camera.projectionMatrix.copy(J0); camera.updateMatrixWorld();
  }
  const m = outMat(), street = !OUT.mall; m.uniforms.t.value = OUT.rt.texture; m.uniforms.res.value.copy(_wz); m.uniforms.k.value = hdr ? (street ? OUT.exp / 0.82 : 1) : 1; me.visible = false; ROOM.view.pane.visible = true; OUT.drew = true;
}
// the street: a whole frame of it, set up as renderScene would (core.js)
function outStreet(u, kids) {
  const c = camera, own = new Set([ROOM.g, ...ROOM.people.map((p) => p.g)]); if (FOOT.fig) own.add(FOOT.fig.g); for (const p of FCOPS) if (p.inRoom && p.g) own.add(p.g);
  if (HGT.h) c.position.y -= GH(c.position.x, c.position.z); c.updateMatrixWorld(); OUT.now = true;
  sky.position.copy(c.position); backdrop.position.set(c.position.x, 0, c.position.z); clouds.grp.position.set(c.position.x, 0, c.position.z);
  balance(); OUT.exp = LIGHT.exp; srfFrame(); terrainLift();
  try {
    c.updateMatrixWorld(); carsFrame(); crowdSleep(); aimSun(); underFrame(); fitView(); cityLights(); updateForest(); outClip(u, 0.32);
    scene.children = kids.filter((o) => !own.has(o)); renderer.setRenderTarget(OUT.rt); renderer.clear(); renderer.render(scene, c);
  } finally { scene.children = kids; terrainDrop(); }
}
// the mall, by its own light
function outMall(u, kids) {
  const R = renderer, room = winPut(), lights = kids.filter((o) => o.isLight || (o.children.length === 0 && !o.isMesh && !o.isPoints && !o.isSprite && !o.isLine)), auto = R.shadowMap.autoUpdate, need = R.shadowMap.needsUpdate; camera.updateMatrixWorld(); balance(); srfFrame();
  try {
    R.shadowMap.autoUpdate = R.shadowMap.needsUpdate = false; winGet(OUT.mall.c); const b = ROOM.box; scene.children = lights.concat(ROOM.g, ROOM.people.map((p) => p.g)); RM.probe.value.set((b.x0 + b.x1) / 2, STORE_Y + 4, (b.z0 + b.z1) / 2);
    roomOn(); outClip(u, 0.2); R.setRenderTarget(OUT.rt); R.clear(); noShade(() => R.render(scene, camera));
  } finally { roomAfter(); winGet(room); scene.children = kids; R.shadowMap.autoUpdate = auto; R.shadowMap.needsUpdate = need; }
}
// (a room drawn in the same spot as another isn't to stand in its shadows: they're looked up where there are none)
function noShade(fn) { const M = dirL.shadow.matrix, was = M.clone(); M.set(0, 0, 0, 9, 0, 0, 0, 9, 0, 0, 0, 9, 0, 0, 0, 1); try { fn(); } finally { M.copy(was); } }

// ---------------------------------------------------------------- in and out of a mall's shops
// its people get on with it while you're in a shop
function outStep(d) {
  const M = OUT.mall; if (!M) return; if (!FOOT.store || ROOM.mallOf !== M.u) { outDrop(); return; }
  const F = [FOOT.x, FOOT.z], ding = sfx.ding, P = camera.position.clone(); FOOT.x = FOOT.z = 1e6; sfx.ding = null; WIN.stepping = true; outPose(M.u); camera.position.copy(OUT.pos);
  try { winIn(M.c, () => winPeople(Math.min(0.05, d))); } finally { FOOT.x = F[0]; FOOT.z = F[1]; sfx.ding = ding; WIN.stepping = false; camera.position.copy(P); }
}
function outDrop() { const M = OUT.mall; OUT.mall = null; if (!M) return; const was = winPut(); winGet(M.c); winScrap(); winGet(was); }
function dayOut() { const v = ROOM.view; if (v) { RM.lamps = RM.lamps.filter((l) => !v.lamps.includes(l)); v.lamps = []; } }          // (no daylight comes into a shop in a mall)
const _quiet = () => ({ hold: null, called: 0, raidT: 0, raidNext: 0, raided: false, reported: false });
function mallShopIn(u) {
  outDrop(); Object.assign(ROOM, _quiet()); bloodRoomClear(); for (const p of FCOPS.slice()) if (p.inRoom) removeFootCop(p); for (const o of [ROOM.g, ...ROOM.people.map((p) => p.g)]) scene.remove(o); for (const q of ROOM.mallUnits || []) q.pane.uniforms.lk.value = 0;
  OUT.mall = { u, c: winPut() }; winClear();
}
function mallShopBuild(u) {
  if (!winEnter({ ...u.b, unit: u })) { buildBuildingRoom(u.b); dayOut(); } ROOM.mallOf = u; ROOM.winKey = u.key;
}
function mallShopOut(u) {          // the shop stays standing behind its window, and the mall is as you left it
  const M = OUT.mall; if (!M) return false; bloodRoomClear(); for (const p of FCOPS.slice()) if (p.inRoom) removeFootCop(p); Object.assign(ROOM, _quiet(), { mallOf: null, back: null }); viewBack(); scene.remove(ROOM.g); for (const p of ROOM.people) scene.remove(p.g);
  WIN.live.set(u.key, Object.assign(winPut(), { u, k: 1, seen: performance.now() })); winClear(); OUT.mall = null;
  goLevel(() => { const v = ROOM.visit; winGet(M.c); ROOM.visit = v; scene.add(ROOM.g); for (const p of ROOM.people) scene.add(p.g); ROOM.stale = 1; }, null, null); return true;
}
function viewBack() { const v = ROOM.view; if (v && v.me) { v.me.visible = true; v.pane.visible = false; } }
