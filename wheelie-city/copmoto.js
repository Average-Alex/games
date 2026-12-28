'use strict';
// Police motorcycles: one of the detailed bikes (bikemodels.js) in the city's police colours, with what the police bolt
// on: a tall screen, hard cases, crash bars, light pods and a beacon on a pole, and an officer sitting on it, posed by the
// game's own riding code. Built once, then copied for each unit; the simple shape (vehicles.js) stands in until then.
const COPM = { key: 'police', master: null, R: 0.31, L: 1.5, U: null };
Object.defineProperty(BIKES, 'police', { value: { ...BIKES.z900, name: 'Police', L: 1.5, seat: 0.82, color: '#f4f4f2', accent: '#1a3f8a', frame: '#1b1c20', rim: '#1a1b1e' }, enumerable: false });      // (not one you can buy)
BIKE_MODELS.police = 'cbr';
function copMotoBuild() {
  if (COPM.master || !PEOPLE.ready || !BMODEL.got[BIKE_MODELS.police] || state === 'wardrobe') return;
  const p = { rig: null, meta: { bike: 'police', rl: { ...riderLook, bike: 'stock', helmet: '#f2f2ee', gear: '#1a3f8a' }, lk: { ...copLook(), sex: 'male' } } }, keep = {}; for (const k of NET_S) keep[k] = S[k];
  try {
    netAs(p, () => { buildBike(); p.rig = rig; }); if (!p.rig || !p.rig.detailed) return;
    const rnd = Math.random; Math.random = () => 0.5; try { netAs(p, () => attachRiderModel(p.rig)); } finally { Math.random = rnd; }        // (the officer in the police vest)
    Object.assign(S, { x: 0, z: 0, y: 0, psi: 0, v: 9, theta: 0, gp: 0, roll: 0, lean: 0, thr: 0.2, omega: 0, nose: 0, pitch: 0, burnSpin: 0, popCd: 0, vis: freshVis(), crashed: false, cb: null, cr: null, vb: { air: false, airT: 0, load: 1 }, hv: { p: 0, v: 0 }, susp: 0, surface: 'road', shiftT: 0, pitchV: 0 });
    for (let i = 0; i < 40; i++) netAs(p, () => placeRig(0.05));
  } finally { Object.assign(S, keep); if (p.rig) scene.remove(p.rig.root); }
  const r = p.rig, B = r.B, R = B.R, L = B.L, root = r.root; root.position.set(0, R, -L / 2); root.rotation.set(0, 0, 0); root.userData.tilt = false;
  r.wheels[0].name = 'cmR'; r.wheels[1].name = 'cmF'; r.rider.name = 'cmRider'; r.detailed.steer.name = 'cmSteer'; COPM.U = r.detailed.U; COPM.R = R; COPM.L = L;
  // the kit (measured from the back axle: x across, y up, z forward)
  const white = shiny(new THREE.MeshStandardMaterial({ color: '#eeeeea', roughness: 0.28, metalness: 0.1 })), black = M('#17181a', 0.55, 0.2), chrome = shiny(new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.16, metalness: 1 })), bar = M(C.cop.stripe, 0.4, 0.1), kit = new THREE.Group(); root.children[0].add(kit);
  const put = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, to = kit) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; to.add(m); return m; };
  const tube = (pts, rad, mat) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v))), 28, rad, 8), mat, 0, 0, 0);
  const decal = copMats.decalMat;
  for (const s of [-1, 1]) {
    put(bevelBox(0.2, 0.36, 0.5, 0.045), white, s * 0.29, 0.33, -0.1, 0, 0, s * -0.07); put(bevelBox(0.206, 0.018, 0.506, 0.004), black, s * 0.29, 0.415, -0.1, 0, 0, s * -0.07); put(bevelBox(0.21, 0.05, 0.4, 0.004), bar, s * 0.292, 0.235, -0.1, 0, 0, s * -0.07);
    const d = put(new THREE.PlaneGeometry(0.4, 0.13), decal, s * 0.398, 0.335, -0.1, 0, s * Math.PI / 2, 0); d.castShadow = false;
    tube([[s * 0.13, 0.42, L * 0.62], [s * 0.3, 0.3, L * 0.66], [s * 0.35, 0.12, L * 0.6], [s * 0.3, -0.03, L * 0.52], [s * 0.12, -0.06, L * 0.5]], 0.014, chrome); tube([[s * 0.12, 0.42, -0.36], [s * 0.36, 0.44, -0.34], [s * 0.41, 0.3, -0.36], [s * 0.36, 0.14, -0.33], [s * 0.12, 0.14, -0.3]], 0.011, chrome);
  }
  put(bevelBox(0.32, 0.2, 0.3, 0.04), white, 0, 0.66, -0.32); put(bevelBox(0.326, 0.016, 0.306, 0.004), black, 0, 0.7, -0.32); put(new THREE.CylinderGeometry(0.004, 0.003, 0.8, 6), black, -0.13, 1.1, -0.4, -0.12);
  // the screen: clear, curved, laid back, on the bars' front
  const sg = new THREE.CylinderGeometry(0.3, 0.33, 0.46, 20, 6, true, -0.95, 1.9), q = sg.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i) + 0.23, a = Math.atan2(q.getX(i), q.getZ(i)); if (y > 0.2) q.setY(i, q.getY(i) - (y - 0.2) * 0.55 * Math.pow(Math.abs(a) / 0.95, 2.4)); q.setZ(i, q.getZ(i) * 0.75); } sg.computeVertexNormals();
  const glass = shiny(new THREE.MeshStandardMaterial({ color: '#dfe8ec', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 })), sc = put(sg, glass, 0, 0.98, L * 0.72, -0.5); sc.castShadow = false; sc.renderOrder = 4;
  // the lamps: two pods on the front, a pair either side of the back, a beacon on its pole (left red, right blue)
  const pod = (x, y, z, w = 0.1) => new THREE.SphereGeometry(w / 2, 16, 10).scale(1, 0.8, 0.55).translate(x, y, z), both = (s) => merge([pod(s * 0.21, 0.6, L * 0.93), pod(s * 0.1, 0.62, -0.472, 0.085), new THREE.CylinderGeometry(0.036, 0.036, 0.05, 14).translate(s * 0.0005, 1.27 + (s > 0 ? 0.026 : -0.026), -0.47)]);
  for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.056, 0.05, 0.05, 16).rotateX(Math.PI / 2), black, s * 0.21, 0.6, L * 0.93 - 0.03); }
  put(new THREE.CylinderGeometry(0.009, 0.009, 0.66, 8), chrome, 0, 0.92, -0.47); put(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 14), black, 0, 1.325, -0.47);
  put(both(1), carMats.off, 0, 0, 0).name = 'cmL'; put(both(-1), carMats.off, 0, 0, 0).name = 'cmRt';
  root.traverse((o) => { o.userData = {}; });          // (a copy goes through JSON, and there are whole shapes in some of these)
  COPM.master = root;
}
// each police bike takes a copy as soon as there is one; then its wheels, steering, lean and rider, every frame
function copMotoFrame(u, d) {
  if (!u.rig) {
    if (!COPM.master) { if (!COPM.asked) { COPM.asked = true; loadBike('police'); } copMotoBuild(); if (!COPM.master) return; }
    const m = THREE.SkeletonUtils.clone(COPM.master), at = (n) => m.getObjectByName(n); for (const c of u.body.children.slice()) u.body.remove(c); u.body.add(m);
    u.rig = { m, R: at('cmR'), F: at('cmF'), steer: at('cmSteer'), rider: at('cmRider'), spin: 0, lean: 0, yaw: u.yaw }; u.lights = [at('cmL'), at('cmRt')]; m.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  }
  const r = u.rig; r.spin = (r.spin + u.v / COPM.R * d) % 6.2832; r.R.rotation.x = r.F.rotation.x = r.spin;
  const w = d > 0 ? wrapPi(u.yaw - r.yaw) / d : 0; r.yaw = u.yaw; r.w = (r.w || 0) + (w - (r.w || 0)) * Math.min(1, d * 6);
  const off = u.parkT > 0 && u.droppedAt && performance.now() - u.droppedAt < 60000; r.rider.visible = !off;
  r.lean += ((off ? 0.2 : -clamp(Math.atan2(r.w * u.v, 9.8), -0.6, 0.6)) - r.lean) * Math.min(1, d * 5); u.body.rotation.z += r.lean;
  if (COPM.U) { const n = Math.max(DAY.lit || 0, WX.rain * 0.8, WX.fog * 0.8); COPM.U.bHead.value = 1.4 + 3.4 * n; COPM.U.bStop.value = 0.35 + 1.1 * n; }
}
function copMotoReset() { COPM.master = null; COPM.asked = false; for (const u of units) u.rig = null; }
