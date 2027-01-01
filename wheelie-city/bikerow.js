'use strict';
// Wheelie City — your bikes, on show in your home base (base.js): the one you ride on a podium in the middle, the others in a
// row on both sides, each with its own paint and parts. Walk up to one to ride it out, or to paint it and fit parts (garage.js).
//   bikeRow() lays it out with the room · bikeRowFrame() builds them one at a time, and again when one has changed
const BIKE_ROW = { deep: 6.5, z: 15.1, L: [], g: null, n: 0, mat: null, stand: null };
// (bikes in the row are as you left them: the one you're on changes places with the podium)
function bikeRowAt(key) {
  if (key === bikeKey) return { x: 0, y: 0.13, z: BIKE_ROW.z, yaw: Math.PI, sx: 0, sz: BIKE_ROW.z - 1.75 };
  const i = garKeys('all').filter((k) => k !== bikeKey).indexOf(key), s = i % 2 ? 1 : -1, x = s * (2.05 + Math.floor(i / 2) * 1.04); return { x, y: 0.06, z: BIKE_ROW.z, yaw: Math.PI - s * 0.36, sx: x, sz: BIKE_ROW.z - 1.65 };
}
const bikeRowSig = (key) => JSON.stringify([modsOf(key), riderLook.bike]);
function bikeRow() {
  bikeRowClear(); const R = BIKE_ROW, z = R.z; R.g = ROOM.g; R.n = 0;
  for (const s of [-1, 1]) { RP('dark').box(8.3, 0.06, 2.5, s * 5.75, 0.03, z, 0, 0.012); ROOM.solids.push({ x0: s > 0 ? 1.6 : -9.9, x1: s > 0 ? 9.9 : -1.6, z0: z - 1.25, z1: z + 1.25 }); }
  const edge = rmParts(rmGlow('#ff3d9a', composer ? 2.2 : 1), false); for (const s of [-1, 1]) edge.box(8.3, 0.018, 0.018, s * 5.75, 0.05, z - 1.26, 0, 0); edge.done();
  roomAdd(new THREE.BoxGeometry(1.0, 0.13, 2.5), roomMat('#25282d', 0.3, { rough: 0.45, metal: 0.5 }), 0, 0.065, z, { x0: -0.48, x1: 0.48, z0: z - 1.25, z1: z + 1.25 });
  const ring = rmParts(rmGlow('#2affd0', composer ? 2.2 : 1), false); for (const s of [-1, 1]) { ring.box(0.018, 0.018, 2.5, s * 0.51, 0.11, z, 0, 0); ring.box(1.04, 0.018, 0.018, 0, 0.11, z + s * 1.26, 0, 0); } ring.done();
  for (const x of [-7.4, -3.4, 0, 3.4, 7.4]) rmLamp(x, 3.5, z - 1.1, '#f4f7ff', 6, true);
  for (const key of garKeys('all')) { const b = { key, r: null, g: new THREE.Group(), sig: '', ready: false, spot: null }; R.L.push(b); ROOM.g.add(b.g); addSpot(0, 0, '', () => bikeRowMenu(key)); b.spot = ROOM.spots[ROOM.spots.length - 1]; loadBike(key).then(() => { b.ready = true; }); }
  bikeRowPlace();
}
function bikeRowPlace() {
  BIKE_ROW.on = bikeKey; for (const b of BIKE_ROW.L) { const p = bikeRowAt(b.key), B = BIKES[b.key]; b.g.position.set(p.x, p.y, p.z); b.g.rotation.y = p.yaw; Object.assign(b.spot, { x: p.sx, z: p.sz, label: `${B.brand} ${B.name}: ${b.key === bikeKey ? 'the one you ride' : 'ride'}, paint, mods` }); }
}
function bikeRowBuild(b) {
  const keep = [rig, bikeKey, attachRiderModel, modelHelmet, fullFaceHelmet]; let r = null; b.sig = bikeRowSig(b.key);
  rig = null; bikeKey = b.key; attachRiderModel = () => {}; modelHelmet = fullFaceHelmet = () => null;
  try { buildBike(); r = rig; } finally { [rig, bikeKey, attachRiderModel, modelHelmet, fullFaceHelmet] = keep; }
  if (!r) return; if (b.r) garageScrap(b.r); b.r = r; const B = r.B, D = r.detailed; r.rider.visible = false; r.root.userData.tilt = false;
  if (D) { D.pose(0, 0, 0, 0, 0.3); D.U.bHead.value = 0; D.U.bStop.value = 0.12; if (D.U.bDirt) D.U.bDirt.value = Math.min(D.U.bDirt.value, 0.05); }
  if (r.glow) { r.glow.pool.visible = false; r.glow.line.material.color.copy(r.glow.c).multiplyScalar(composer ? 2 : 1); }
  r.root.rotation.set(0, 0, 0); r.root.position.set(0, B.R, -B.L / 2); b.g.add(r.root);          // (buildBike put it in the city: this takes it out again)
  if (!b.stand) { const R = BIKE_ROW; R.stand ||= garStand(); R.mat ||= M('#8f1a1f', 0.4, 0.4); b.stand = new THREE.Mesh(R.stand, R.mat); b.stand.castShadow = true; b.g.add(b.stand); } b.stand.position.z = -B.L / 2; b.stand.scale.set(1, B.R / 0.33, B.R / 0.33);
}
function bikeRowClear() { const R = BIKE_ROW; for (const b of R.L) { if (b.r) garageScrap(b.r); if (b.g.parent) b.g.parent.remove(b.g); } R.L = []; R.g = null; }
function bikeRowFrame() {
  const R = BIKE_ROW; if (!R.g) return; if (ROOM.g !== R.g) { bikeRowClear(); return; } if (GAR.on) return;
  if (R.on !== bikeKey) bikeRowPlace();
  // one a frame: those still to come first, then a look whether one was painted or got a part
  const b = R.L.find((q) => q.ready && !q.r) || R.L[R.n = (R.n + 1) % R.L.length]; if (b && b.ready && (!b.r || b.sig !== bikeRowSig(b.key))) bikeRowBuild(b);
}
function bikeRowMenu(key) {
  const B = BIKES[key], s = bikeSpec(key), n = Object.keys(modsOf(key).parts).length; phoneScreen(`${B.brand} ${B.name}`, `${garKmh(s)} km/h · ${garHp(s)} hp · ${n ? n + (n > 1 ? ' parts' : ' part') + ' fitted' : 'no mods'}`, false);
  phoneBtn('Ride it out', '', { fn: () => bikeRowRide(key) });
  phoneBtn('Paint and mods', '', { sub: 'On the turntable', fn: () => { closeStoreMenu(); garageApp(); if (GAR.on) garageShow(key); } });
  phoneBtn('Close', PAD.on ? 'B' : 'E', { fn: closeStoreMenu });
}
// out of the door on that one: the one you came on goes back in the row
function bikeRowRide(key) {
  const B = BASE.at; if (!B || !FOOT.store || FOOT.store.type !== 'base') return; closeStoreMenu(); leaveStore(); bikeRowClear();
  if (key !== bikeKey) { bikeKey = key; store.set('wc-bike2', bikeKey); bikeTab = bikeCat(BIKES[bikeKey]); buildCards(); buildBike(); sfx.setBike(); }
  FOOT.park = { x: B.x + B.nx * 1.6, z: B.z + B.nz * 1.6, y: 0, psi: B.yaw + Math.PI / 2 }; rig.root.visible = true; hopOn(); placeRig(0); popup(`${BIKES[key].brand} ${BIKES[key].name}`, 'good');
}
