// Wheelie City — the garage: an app on your phone (and a button in the menu) where you go through your bikes, paint them
// and fit parts (mods.js). It's a small room of its own with its own camera: while you're in it, it's drawn instead of the
// city (garageFrame, called from the main loop), which waits as if paused. A picture is only drawn when something changed.
//   garageApp() goes in, or says why not · garageLeave() · garageShuffle(±1) the next bike · garageBack() out of a slot, or out
'use strict';
const GAR = {
  on: false, was: '', key: '', cat: 'all', tab: 'mods', slot: '', zone: 'body', over: '', note: '', noteT: 0, redone: new Set(),
  scene: null, cam: null, turn: null, bike: null, old: [], env: null, spin: 0, vel: 0, pitch: 0.2, zoom: 1, wait: 0, dirty: true, size: '', build: false, paint: null, paintT: 0, hsv: [0, 0, 0], tick: 0,
};
const GAR_CATS = { all: 'All', e: 'Electric', gas: 'Dirt', street: 'Street' };
const GAR_COLS = ['#f2f2f0', '#9aa1a8', '#5d6770', '#2b2e33', '#0f1013', '#7a0f1c', '#c8102e', '#ff3b30', '#ff6a00', '#ffb000', '#ffe14a', '#a8e01e', '#2a9d4a', '#0f5a3c', '#19c3c9', '#38c2ff', '#1f5fbf', '#1a2a6c', '#5b2fd0', '#a64dff', '#ff3d9a', '#e9a6c0', '#c9a24a', '#6e4c30'];
const GAR_GLOW = [GLOW_STD, '#2f7bff', '#7a4dff', '#d44dff', '#ff3d7f', '#ff2a2a', '#ff7a1a', '#ffd23a', '#7dff3a', '#2affa0', '#ffffff'];
const garKeys = (cat = GAR.cat) => ['e', 'gas', 'street'].flatMap((c) => Object.keys(BIKES).filter((k) => k !== 'scooter' && k !== 'police' && bikeCat(BIKES[k]) === c && (cat === 'all' || cat === c)));

// ---------------------------------------------------------------- can you go in, can you take that bike
function garageWhyNot() {
  if (state === 'menu') return mapReady ? '' : 'The garage opens once the city has loaded';
  if (stars() >= 1) return 'Not while the police are after you';
  if (S.riding || WALK.on) return 'Not in the station or on the train';
  if (FOOT.on) {
    if (FOOT.downT > 0) return 'Get back on your feet first';
    if (FOOT.pass) return 'Not from the passenger seat';
    if (FOOT.air && !FOOT.air.ground || FOOT.vb && FOOT.vb.air || FOOT.chute) return 'Get back on the ground first';
    if (FOOT.car && Math.abs(DRIVE.v) >= 5) return 'Slow down first';
    return '';
  }
  return S.crashed ? 'Get back on the bike first' : bikeAirborne() ? 'Land first' : S.v >= 5 ? 'Slow down first' : S.theta > 0.35 ? 'Put the front wheel down first' : '';
}
function garageRideWhyNot() {
  if (state === 'menu' || !FOOT.on) return '';
  if (FOOT.car || FOOT.air) return 'Get out and go to your bike to swap it';
  if (FOOT.store) return 'Go outside to your bike to swap it';
  const P = FOOT.park, d = P ? Math.hypot(P.x - FOOT.x, P.z - FOOT.z) + 2 * Math.abs((P.y || 0) - FOOT.y) : 1e9;
  return d > 8 ? `Your bike is ${fmtDist(d)} away: go to it to swap it` : '';
}
function garageApp() {
  if (GAR.on || !renderer) return; const no = garageWhyNot();
  if (no) { if (state === 'menu') mapStatus(no); else phoneScreen('Garage', no); return; }
  const mine = garKeys('all').includes(bikeKey);
  Object.assign(GAR, { on: true, was: state, key: mine ? bikeKey : garKeys('all')[0], cat: 'all', tab: 'mods', slot: '', zone: 'body', over: '', note: '', spin: 2.5, vel: -1.5, pitch: 0.2, zoom: 1, size: '', paint: null });
  GAR.redone.clear(); storeMenu.hidden = true; keys.clear(); if (state === 'play') state = 'pause';          // (everything that waits while you're paused waits now)
  if (document.pointerLockElement) document.exitPointerLock();
  stage.classList.add('in-garage'); garPanel.hidden = false; garPanel.classList.add('wait'); renderer.domElement.style.filter = ''; LIGHT.css = null;
  garageRoom(); garageShow(GAR.key);
}
function garageLeave() {
  if (!GAR.on) return; garagePaintNow(); GAR.on = false;
  garageClear(); garPanel.hidden = true; garPanel.innerHTML = ''; stage.classList.remove('in-garage'); padMark(null);
  state = GAR.was; if (state === 'play') { if (FOOT.menu) closeStoreMenu(); camSnap = true; }
  if (GAR.redone.has(bikeKey)) garageRealChange(bikeKey);
  last = performance.now();
}
// the bike you ride is built again once, when you leave: not for every colour you try
const garageRealChange = modChanged;
modChanged = (key) => { if (!GAR.on) { garageRealChange(key); return; } GAR.redone.add(key); if (key === GAR.key) GAR.build = true; };
// that one's yours to ride now, in place of the one you were on (or the one parked next to you)
function garageRide() {
  const why = garageRideWhyNot(); if (why || GAR.key === bikeKey) return;
  bikeKey = GAR.key; store.set('wc-bike2', bikeKey); bikeTab = bikeCat(BIKES[bikeKey]); buildCards(); GAR.redone.delete(bikeKey);
  const v = rig.rider.visible, w = rig.root.visible; buildBike(); rig.rider.visible = v; rig.root.visible = w; sfx.setBike(); if (MAP) placeRig(0);
  garageLeave(); if (state === 'play') popup(`${BIKES[bikeKey].brand} ${BIKES[bikeKey].name}`, 'good');
}
function garageShuffle(d) { const L = garKeys(), i = L.indexOf(GAR.key); sfx.tap && sfx.tap(); garageShow(L[(i + d + L.length) % L.length]); }
function garageBack() { if (GAR.tab === 'mods' && GAR.slot) { GAR.slot = ''; garageDraw(); } else garageLeave(); }
function garageShow(key) {
  garagePaintNow(); GAR.key = key; GAR.over = ''; if (GAR.slot && !slotsFor(key).includes(GAR.slot)) GAR.slot = ''; if (GAR.zone === 'glow' && !garGlow(key)) GAR.zone = 'body';
  garageDraw(); loadBike(key).then(() => { if (GAR.on && GAR.key === key) { GAR.build = true; const L = garKeys(); loadBike(L[(L.indexOf(key) + 1) % L.length]); } });
}

// ---------------------------------------------------------------- the bike on the turntable
// built the way the one you ride is, with its parts and paint, but without a rider
function garageBuild() {
  GAR.build = false; const were = new Set(SHINY.set), keep = [rig, bikeKey, attachRiderModel, modelHelmet, fullFaceHelmet]; let r = null;
  rig = null; bikeKey = GAR.key; attachRiderModel = () => {}; modelHelmet = fullFaceHelmet = () => null;
  try { buildBike(); r = rig; } finally { [rig, bikeKey, attachRiderModel, modelHelmet, fullFaceHelmet] = keep; }
  for (const m of SHINY.set) if (!were.has(m)) SHINY.set.delete(m);          // (it mirrors the garage, not the city)
  if (!r) return; r.rider.visible = false; r.root.userData.tilt = false;
  const B = r.B, D = r.detailed; if (D) { D.pose(0, 0, 0, 0, 0.26); D.U.bHead.value = 0; D.U.bStop.value = 0.12; if (D.U.bDirt) D.U.bDirt.value = Math.min(D.U.bDirt.value, 0.05); }
  r.root.rotation.set(0, 0, 0); r.root.position.set(0, B.R + 0.075, -B.L / 2);
  r.root.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial) m.envMap = GAR.env ? GAR.env.texture : null; });
  if (GAR.bike) GAR.old.push(GAR.bike); GAR.bike = r; GAR.turn.add(r.root); r.root.visible = !GAR.old.length; GAR.stand.position.set(0, 0.075, -B.L / 2); GAR.stand.scale.set(1, B.R / 0.33, B.R / 0.33);
  const f = modsOf(GAR.key), lit = f.parts.glow; GAR.halo.visible = !!lit; if (lit) GAR.halo.material.color.set(f.glow || GAR_GLOW[0]);
  if (r.glow) { r.glow.pool.visible = false; r.glow.line.material.color.copy(r.glow.c).multiplyScalar(2); }          // (the turntable has a glow of its own)
  GAR.dirty = true;
}
// (what the city shares stays: pictures, and the riders' models)
function garageScrap(r) {
  if (r.root.parent) r.root.parent.remove(r.root); const ms = new Set();
  r.root.traverse((o) => { if (o.geometry && !o.isSkinnedMesh) o.geometry.dispose(); for (const m of [].concat(o.material || [])) ms.add(m); });
  r.dashTex.dispose(); for (const m of ms) m.dispose();
}

// (the stand a bike's back wheel rests on, for a wheel of 33 cm)
function garStand() {
  const gs = [], bar = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 10); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()))); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); gs.push(g); };
    for (const x of [-1, 1]) { bar(V3(x * 0.155, 0.33, 0), V3(x * 0.2, 0.015, 0.09), 0.013); bar(V3(x * 0.155, 0.33, 0), V3(x * 0.2, 0.03, -0.36), 0.013); bar(V3(x * 0.2, 0.015, 0.09), V3(x * 0.2, 0.03, -0.36), 0.013); } bar(V3(-0.2, 0.03, -0.36), V3(0.2, 0.03, -0.36), 0.015);
  const g = merge(gs); for (const o of gs) o.dispose(); return g;
}

// ---------------------------------------------------------------- the room
function garCanvas(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }
function garageRoom() {
  const s = GAR.scene = new THREE.Scene(), low = quality === 'low', rnd = mulberry(77), bag = {}; GAR.cam = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 60);
  s.background = new THREE.Color('#08090b');
  // what shines on the bike: long strips of light over a dark room, and the two colours of the neon
  if (!low) {
    const e = new THREE.Scene(), glow = (c, k, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide, toneMapped: false })); m.position.set(x, y, z); e.add(m); };
    glow('#23262b', 1, 12, 5, 12, 0, 1.6, 0); glow('#15161a', 1, 11.8, 0.1, 11.8, 0, -0.8, 0);
    for (const x of [-1.6, 0, 1.6]) glow('#eef4ff', 9, 0.28, 0.08, 6, x, 3.1, 0.2); glow('#dfe8f5', 1.5, 0.1, 2.2, 3.2, -5, 1.6, 1.5); glow('#ff2f86', 3, 5, 0.12, 0.1, -1, 2.4, -4); glow('#2fd4ff', 4, 0.1, 0.12, 5, 5, 2.3, -1);
    GAR.env = pmrem.fromScene(e, 0.015, 0.1, 40); e.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    s.environment = GAR.env.texture;
  }
  const mat = (color, roughness = 0.7, metalness = 0, extra = {}) => (low ? new THREE.MeshLambertMaterial({ color, map: extra.map || null }) : new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.55, ...extra }));
  const lit = (c, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false, ...o });
  const put = (g, m, x = 0, y = 0, z = 0, into = s) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = !low; into.add(o); return o; };
  // (small plain things of one material become one shape)
  const M = { steel: mat('#8b9096', 0.35, 0.9), dark: mat('#1c1e22', 0.55, 0.3), red: mat('#7e1a1c', 0.35, 0.2), wood: mat('#6b4a2e', 0.6), rubber: mat('#141415', 0.9), card: mat('#7d6342', 0.9), blue: mat('#24405e', 0.5, 0.2), white: mat('#b9bcbe', 0.6) };
  const piece = (k, g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); (bag[k] ||= []).push(g); }, box = (k, w, h, d, x, y, z, ry) => piece(k, new THREE.BoxGeometry(w, h, d), x, y, z, ry), rod = (k, r, h, x, y, z, seg = 16) => piece(k, new THREE.CylinderGeometry(r, r, h, seg), x, y, z);
  // concrete, poured in slabs, stained and patched
  const floor = garCanvas(1024, 1024, (g, w) => {
    g.fillStyle = '#6d6e6f'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * w, r = 30 + rnd() * 150, d = rnd() < 0.5, a = g.createRadialGradient(x, y, 0, x, y, r); a.addColorStop(0, d ? 'rgba(40,41,44,.10)' : 'rgba(150,150,148,.09)'); a.addColorStop(1, 'rgba(90,90,90,0)'); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(25,25,27,.16)' : 'rgba(200,200,195,.10)'; g.fillRect(rnd() * w, rnd() * w, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
    for (let i = 0; i < 9; i++) { const x = rnd() * w, y = rnd() * w, r = 10 + rnd() * 34, a = g.createRadialGradient(x, y, r * 0.2, x, y, r); a.addColorStop(0, 'rgba(18,17,16,.5)'); a.addColorStop(1, 'rgba(18,17,16,0)'); g.fillStyle = a; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.fillStyle = 'rgba(20,20,22,.75)'; for (const q of [0.25, 0.75]) { g.fillRect(q * w, 0, 3, w); g.fillRect(0, q * w, w, 3); }
  });
  const F = put(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), mat('#8f9194', 0.42, 0, { map: floor, envMapIntensity: 0.35 }), 0, 0, 1); F.frustumCulled = false;
  // painted blockwork, darker below a line
  const wall = garCanvas(1024, 512, (g, w, h) => {
    g.fillStyle = '#4a4d52'; g.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let c = -1; c < 13; c++) { const k = 66 + rnd() * 14; g.fillStyle = `rgb(${k},${k + 3},${k + 8})`; g.fillRect(c * 82 + (r % 2) * 41 + 1.5, r * 32 + 1.5, 79, 29); }
    g.fillStyle = 'rgba(16,17,20,.62)'; g.fillRect(0, h * 0.66, w, h); g.fillStyle = 'rgba(210,212,215,.35)'; g.fillRect(0, h * 0.655, w, 3);
    const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, 'rgba(0,0,0,.5)'); a.addColorStop(0.35, 'rgba(0,0,0,0)'); a.addColorStop(0.85, 'rgba(0,0,0,0)'); a.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = a; g.fillRect(0, 0, w, h);
  });
  const wm = mat('#7f838a', 0.85, 0, { map: wall }); put(new THREE.PlaneGeometry(11, 3.6), wm, 0, 1.8, -3.4); put(new THREE.PlaneGeometry(12, 3.6).rotateY(Math.PI / 2), wm, -5.5, 1.8, 2); put(new THREE.PlaneGeometry(12, 3.6).rotateY(-Math.PI / 2), wm, 5.5, 1.8, 2); put(new THREE.PlaneGeometry(12, 13).rotateX(Math.PI / 2), mat('#141518', 0.95), 0, 3.6, 2);
  // a roller door on the left
  { const t = garCanvas(64, 512, (g, w, h) => { for (let i = 0; i < 26; i++) { const y = i * h / 26, a = g.createLinearGradient(0, y, 0, y + h / 26); a.addColorStop(0, '#5a5f66'); a.addColorStop(0.7, '#3b3f45'); a.addColorStop(1, '#15171a'); g.fillStyle = a; g.fillRect(0, y, w, h / 26 + 1); } }); put(new THREE.PlaneGeometry(3.6, 2.9).rotateY(Math.PI / 2), mat('#b8bcc2', 0.5, 0.4, { map: t }), -5.46, 1.45, 0.2); }
  // the wall of tools over the bench
  const tools = garCanvas(1024, 512, (g, w, h) => {
    g.fillStyle = '#2f3237'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181b'; for (let y = 16; y < h; y += 22) for (let x = 16; x < w; x += 22) { g.beginPath(); g.arc(x, y, 2.3, 0, TAU); g.fill(); }
    const hang = (f) => { g.save(); g.translate(7, 8); g.globalAlpha = 0.5; f('#000', '#000', '#000'); g.restore(); f('#b4b9bf', '#a02a26', '#caa04a'); }, bar = (c, x, y, ww, hh, r = 3) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.fill(); };
    for (let i = 0; i < 9; i++) { const L = 250 - i * 19, x = 42 + i * 34, q = 15 - i * 0.8; hang((c) => { bar(c, x - 4, 40, 8, L); g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.arc(x, 40, q * 0.75, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, 44 + L, q * 0.75, 0.9, Math.PI - 0.9, true); g.stroke(); }); }
    for (let i = 0; i < 7; i++) { const x = 380 + i * 32; hang((c, r, y) => { bar(i % 2 ? r : y, x - 8, 40, 16, 62, 7); bar(c, x - 2.5, 100, 5, 74 + (i % 3) * 20, 1); }); }
    for (let i = 0; i < 3; i++) { const x = 650 + i * 62; hang((c, r) => { bar(i === 1 ? '#6b4a2e' : r, x - 6, 70, 12, 150, 5); bar(c, x - 26, 42, 52, 26, 5); }); }
    for (let i = 0; i < 3; i++) { const x = 850 + i * 58; hang((c, r) => { g.strokeStyle = r; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 14, 210); g.quadraticCurveTo(x - 18, 130, x, 105); g.quadraticCurveTo(x + 18, 130, x + 14, 210); g.stroke(); g.fillStyle = c; g.beginPath(); g.moveTo(x - 11, 104); g.lineTo(x - 5, 48); g.lineTo(x + 5, 48); g.lineTo(x + 11, 104); g.fill(); }); }
    hang((c, r) => { bar(c, 380, 300, 210, 14, 5); bar(r, 545, 294, 66, 26, 9); }); hang((c) => { g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.arc(735, 360, 62, 0, TAU); g.stroke(); g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(735, 360); g.lineTo(735 + Math.cos(i * TAU / 6) * 60, 360 + Math.sin(i * TAU / 6) * 60); g.stroke(); } });
    hang((c, r) => { g.strokeStyle = r; g.lineWidth = 12; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(915, 372, 58 - k * 7, 74 - k * 8, 0, 0, TAU); g.stroke(); } });
  });
  put(new THREE.PlaneGeometry(3.4, 1.35), mat('#ffffff', 0.7, 0.1, { map: tools }), 2.35, 1.7, -3.36);
  // bench, drawers and what's on them
  box('wood', 3.5, 0.07, 0.72, 2.35, 0.93, -3.0); for (const x of [0.68, 4.02]) for (const z of [-3.28, -2.72]) box('dark', 0.07, 0.9, 0.07, x, 0.45, z); box('dark', 3.3, 0.04, 0.6, 2.35, 0.26, -3.0);
  box('red', 0.95, 0.82, 0.6, 3.35, 0.49, -2.98); for (let i = 0; i < 4; i++) { box('dark', 0.89, 0.012, 0.01, 3.35, 0.2 + i * 0.2, -2.675); box('steel', 0.6, 0.022, 0.03, 3.35, 0.27 + i * 0.2, -2.665); }
  box('blue', 0.2, 0.12, 0.17, 1.0, 1.03, -2.85); box('steel', 0.3, 0.05, 0.12, 1.0, 1.115, -2.85); box('steel', 0.05, 0.1, 0.14, 0.93, 1.17, -2.85); box('steel', 0.05, 0.1, 0.14, 1.08, 1.17, -2.85); piece('steel', new THREE.CylinderGeometry(0.011, 0.011, 0.26, 8).rotateX(Math.PI / 2), 1.18, 1.12, -2.8);
  box('red', 0.46, 0.2, 0.24, 1.85, 1.065, -3.05, 0.2); box('steel', 0.3, 0.02, 0.03, 1.85, 1.2, -3.05, 0.2);
  for (const [x, h, k] of [[2.4, 0.22, 'blue'], [2.52, 0.26, 'dark'], [2.65, 0.2, 'white'], [2.78, 0.25, 'red']]) { rod(k, 0.042, h, x, 0.965 + h / 2, -3.16); rod('dark', 0.016, 0.05, x, 0.985 + h, -3.16); }
  for (const [x, w, k] of [[1.2, 0.5, 'card'], [1.85, 0.44, 'dark'], [2.45, 0.4, 'card']]) box(k, w, 0.3, 0.42, x, 0.43, -3.0, 0.05);
  // tyres stacked in the corner, one leaning, and a shelf over them
  for (let i = 0; i < 4; i++) piece('rubber', new THREE.TorusGeometry(0.25, 0.075, 10, 28).rotateX(Math.PI / 2), -4.7 + (i % 2) * 0.03, 0.075 + i * 0.145, -2.75); piece('rubber', new THREE.TorusGeometry(0.27, 0.07, 10, 28).rotateX(-0.2), -4.0, 0.335, -3.18);
  box('dark', 2.3, 0.04, 0.4, -4.2, 2.62, -3.18); for (const [x, w, h, k] of [[-5.0, 0.42, 0.26, 'card'], [-4.5, 0.36, 0.34, 'blue'], [-4.0, 0.46, 0.22, 'card'], [-3.45, 0.34, 0.3, 'dark']]) box(k, w, h, 0.32, x, 2.64 + h / 2, -3.18, 0.06);
  // a gas bottle and a jerry can by the bench, conduit on the wall
  rod('blue', 0.11, 0.95, 4.75, 0.475, -3.1); rod('steel', 0.03, 0.12, 4.75, 1.0, -3.1); box('red', 0.3, 0.36, 0.15, 0.22, 0.18, -3.1, 0.15); rod('steel', 0.016, 1.6, 0.35, 2.8, -3.37, 8);
  for (const k in bag) { const m = put(merge(bag[k]), M[k]); m.castShadow = !low; for (const g of bag[k]) g.dispose(); }
  // strip lights
  const tube = lit('#f4f8ff', low ? 1 : 1.25); for (const x of [-2.5, 0, 2.5]) { put(new THREE.BoxGeometry(0.16, 0.06, 3), M.dark, x, 3.42, -0.8); put(new THREE.BoxGeometry(0.07, 0.03, 2.9), tube, x, 3.38, -0.8); }
  // neon: a motorbike in two colours on the wall, and what it throws on the wall and the floor
  const NEON = [['#ff3d8f', [[-0.50, 1.14, 0.2], [0.36, 1.14, 0.2]], [[-0.50, 1.14], [-0.20, 1.21], [0.06, 1.20], [0.22, 1.56], [0.36, 1.14]]], ['#3de0ff', [], [[-0.69, 1.56], [-0.42, 1.48], [-0.20, 1.47], [-0.05, 1.57], [0.16, 1.51], [0.25, 1.65], [0.12, 1.70]]]];
  const soft = garCanvas(128, 128, (g) => { const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(0.3, 'rgba(255,255,255,.42)'); a.addColorStop(0.65, 'rgba(255,255,255,.1)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
  const shine = (c, k, w, h, x, y, z, flat, into) => { const m = put(new THREE.PlaneGeometry(w, h), lit(c, k, { map: soft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), x, y, z, into); if (flat) m.rotation.x = -Math.PI / 2; m.receiveShadow = false; m.renderOrder = 4; return m; };
  for (const [c, rings, line] of NEON) {
    const gs = rings.map(([x, y, r]) => new THREE.TorusGeometry(r, 0.014, 8, 40).translate(x, y, -3.3)); { const P = line.map(([x, y]) => V3(x, y, -3.3)), path = new THREE.CurvePath(); for (let i = 1; i < P.length; i++) path.add(new THREE.LineCurve3(P[i - 1], P[i])); gs.push(new THREE.TubeGeometry(path, line.length * 10, 0.014, 8)); }
    put(merge(gs), lit(new THREE.Color(c).lerp(new THREE.Color('#fff'), 0.35), 1.1)); for (const g of gs) g.dispose();
  }
  shine('#ff3d8f', 0.3, 2.4, 1.5, -0.07, 1.22, -3.35); shine('#3de0ff', 0.24, 2.2, 1.2, -0.2, 1.6, -3.34); shine('#ff3d8f', 0.1, 4, 2.2, -0.1, 0.012, -2.5, true); for (const x of [-2.5, 0, 2.5]) shine('#e8f0ff', 0.16, 0.9, 5, x, 0.013, -0.6, true);
  // the turntable, its lit edge, the stand under the back axle, and the shade under the bike
  const T = GAR.turn = new THREE.Group(); s.add(T); put(new THREE.CylinderGeometry(1.22, 1.25, 0.07, 72), mat('#24262a', 0.55, 0.35), 0, 0.037, 0, T); put(new THREE.TorusGeometry(1.255, 0.009, 6, 96).rotateX(Math.PI / 2), lit('#e2a65a', 1.1), 0, 0.03, 0, T);
  shine('#e2a65a', 0.12, 3.9, 3.9, 0, 0.014, 0, true); GAR.halo = shine('#ff3d7f', 0.85, 2.5, 1.9, 0, 0.082, 0, true, T); GAR.halo.rotation.z = Math.PI / 2; GAR.halo.visible = false;
  const shade = put(new THREE.PlaneGeometry(0.85, 2.3), new THREE.MeshBasicMaterial({ color: '#000', map: soft, transparent: true, opacity: 0.85, depthWrite: false }), 0, 0.078, 0, T); shade.rotation.x = -Math.PI / 2; shade.renderOrder = 1;
  GAR.stand = put(garStand(), M.red, 0, 0.075, 0, T); GAR.stand.castShadow = !low;
  // light: the strips from above (with a shadow), the bench lamp, and the neon from behind
  s.add(new THREE.HemisphereLight('#cfd8e6', '#3a3530', low ? 1.05 : 0.6)); const sun = new THREE.DirectionalLight('#f2f6ff', low ? 1.2 : 2.1); sun.position.set(0.9, 4.2, 1.9); s.add(sun, sun.target);
  if (!low) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const c = sun.shadow.camera; c.left = c.bottom = -2.6; c.right = c.top = 2.6; c.near = 1; c.far = 1 + SUNSH.range; c.updateProjectionMatrix(); sun.shadow.radius = 0.5 / 2.6; sun.shadow.bias = -0.000006; sun.shadow.normalBias = 0.012; }
  const p1 = new THREE.PointLight('#ff3d8f', 0.7, 6, 2), p2 = new THREE.PointLight('#3dc8ff', 1.1, 8, 2), p3 = new THREE.PointLight('#ffd9a8', 0.8, 5, 2); p1.position.set(-0.6, 1.5, -2.5); p2.position.set(3.4, 2.2, 1.6); p3.position.set(2.4, 2.5, -2.4); s.add(p1, p2, p3);
  GAR.sun = sun;
}
function garageClear() {
  for (const r of GAR.old) garageScrap(r); GAR.old.length = 0; if (GAR.bike) garageScrap(GAR.bike); GAR.bike = null;
  const ms = new Set(); GAR.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) ms.add(m); });
  for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
  if (GAR.sun.shadow.map) GAR.sun.shadow.map.dispose(); if (GAR.env) GAR.env.dispose(); if (composer) screenFree();          // (Ultra draws the city another way)
  renderer.renderLists.dispose(); GAR.scene = GAR.cam = GAR.turn = GAR.halo = GAR.stand = GAR.sun = GAR.env = null;
}

// ---------------------------------------------------------------- each frame, in place of the city's
const _garV = new THREE.Vector2();
function garageFrame(dt) {
  sfx.update(dt); netFrame(dt);
  if (GAR.paint && performance.now() - GAR.paintT > 160) garagePaintNow();
  if (GAR.build) garageBuild(); if (!GAR.on) return;
  const el = PAD.on ? PAD.sel : null, over = PAD.on ? el && el.dataset.part || '' : GAR.over; if (over !== GAR.shown) garageStats(over);
  if (GAR.noteT > 0 && (GAR.noteT -= dt) <= 0) { const n = garPanel.querySelector('.gr-note'); if (n) n.textContent = ''; }
  if (Math.abs(GAR.vel) > 0.004 || GAR.held) { GAR.spin += GAR.vel * dt; if (!GAR.held) GAR.vel *= Math.exp(-dt * 2.6); GAR.dirty = true; }
  const c = renderer.domElement, w = c.clientWidth, h = c.clientHeight; renderer.getDrawingBufferSize(_garV); const size = `${w} ${h} ${_garV.x} ${_garV.y}`; if (size !== GAR.size) { GAR.size = size; GAR.dirty = true; }
  if (!GAR.dirty && !GAR.wait || !GAR.bike) return; GAR.dirty = false;
  // the bike sits in the middle of what the panel leaves free
  const cam = GAR.cam, L = GAR.bike.B.L, panel = garPanel.querySelector('.gr-side'), pw = panel ? panel.offsetWidth : 0, d = (4.0 + (L - 1.2) * 1.5) / GAR.zoom, p = GAR.pitch;
  cam.aspect = w / h; cam.setViewOffset(w, h, pw / 2, h * 0.045, w, h); GAR.turn.rotation.y = GAR.spin; cam.position.set(0, 0.55 + Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(0, 0.52, 0);
  const R = renderer, tm = R.toneMapping, ex = R.toneMappingExposure, wet = WET.value, day = SRF.day.value; R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = quality === 'low' ? 1.05 : 1.15; WET.value = 0; SRF.day.value = 0; R.waiting = 0; R.skipUnready = 1;
  drawCity(GAR.scene, cam);
  GAR.wait = R.waiting; R.skipUnready = 0; R.toneMapping = tm; R.toneMappingExposure = ex; WET.value = wet; SRF.day.value = day;
  // (a new colour or part takes the old bike's place once the card can draw it)
  if (!GAR.wait) { if (GAR.old.length) { for (const r of GAR.old) garageScrap(r); GAR.old.length = 0; GAR.bike.root.visible = true; GAR.dirty = true; } garPanel.classList.remove('wait'); }
}

// ---------------------------------------------------------------- the panel
const garPanel = document.createElement('section'); garPanel.id = 'garage'; garPanel.hidden = true; garPanel.setAttribute('aria-label', 'Garage'); stage.append(garPanel);
const garGlow = (key) => modsFor(key, 'glow').some((m) => modOwned(key, m.id));
const garHp = (b) => Math.round(b.power / 1000 * 1.341 * 10) / 10, garKmh = (b) => Math.round(b.vmax * 3.6), garNum = (v) => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10);
const garPct = (v) => `${v > 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`;
// the six bars: [name, how full, what it says, the number itself, is less better]. (Scaled so the fastest bike with every part on still fits)
const GAR_BARS = [['Power', (b) => Math.log(b.power / 3500) / Math.log(50), (b) => `${garNum(garHp(b))} hp`, (b) => b.power], ['Top speed', (b) => (b.vmax - 12) / 80, (b) => `${garKmh(b)} km/h`, (b) => b.vmax], ['Weight', (b) => (b.mass - 35) / 190, (b) => `${Math.round(b.mass)} kg`, (b) => b.mass, true],
  ['Easy lift', (b) => b.bars.ease, (b) => `${Math.round(b.bars.ease * 100)}`, (b) => b.bars.ease], ['Brakes', (b) => clamp((b.brake || 1) / 2, 0.05, 1), (b) => `${Math.round((b.brake || 1) * 100)}%`, (b) => b.brake || 1], ['Grip', (b) => clamp((b.grip - 0.6) / 0.8, 0.05, 1), (b) => `${Math.round(b.grip * 100)}`, (b) => b.grip]];
const garFit = (key) => ({ parts: modsOf(key).parts });
function garWith(key, m) { const parts = { ...modsOf(key).parts }; if (m) parts[m.slot] = m.id; return bikeSpec(key, { parts }); }
// what a part changes, next to the same bike with nothing in that place
function garDoes(key, m) {
  const parts = { ...modsOf(key).parts }; delete parts[m.slot]; const a = bikeSpec(key, { parts }), b = bikeSpec(key, { parts: { ...parts, [m.slot]: m.id } }), out = [];
  const say = (good, t) => out.push(`<b class="${good ? 'up' : 'dn'}">${t}</b>`), sg = (v, u) => `${v > 0 ? '+' : '−'}${Math.abs(v)} ${u}`, hp = garNum(Math.abs(garHp(b) - garHp(a))) * Math.sign(b.power - a.power), kmh = garKmh(b) - garKmh(a), kg = Math.round((b.mass - a.mass) * 10) / 10;
  if (hp) say(hp > 0, sg(hp, 'hp')); if (kmh) say(kmh > 0, sg(kmh, 'km/h')); if (kg) say(kg < 0, sg(kg, 'kg'));
  for (const [q, t] of [['ka', 'pull'], ['brake', 'brakes'], ['grip', 'grip'], ['soft', 'softer landings'], ['traction', 'drive']]) { const v = (b[q] ?? 1) / (a[q] ?? 1) - 1; if (Math.abs(v) >= 0.005) say(v > 0, `${garPct(v)} ${t}`); }
  { const v = b.inertia / a.inertia - 1; if (Math.abs(v) >= 0.005) say(v < 0, v < 0 ? 'easier to balance' : 'slower to lift'); }
  if (b.knobby !== a.knobby) say(true, b.knobby ? 'off-road tread' : 'road tread'); return out.join('');
}
function garageStats(over = '') {
  GAR.shown = over; const box = garPanel.querySelector('.gr-bars'); if (!box) return; const key = GAR.key, a = bikeSpec(key, garFit(key)), m = MOD_BY_ID[over], b = m ? garWith(key, m) : a;
  box.innerHTML = GAR_BARS.map(([n, f, say, num, less]) => { const x = clamp(f(a), 0.04, 1), y = clamp(f(b), 0.04, 1), p = say(a), q = say(b), up = less ? num(b) < num(a) : num(b) > num(a), d = p !== q; return `<div><span>${n}</span><em${d ? ` class="${up ? 'up' : 'dn'}"` : ''}>${d ? `${p} → ${q}` : p}</em><i><u style="width:${Math.min(x, y) * 100}%"></u>${d ? `<u class="${up ? 'up' : 'dn'}" style="width:${Math.abs(y - x) * 100}%"></u>` : ''}</i></div>`; }).join('');
}
const garSay = (t) => { GAR.note = t; GAR.noteT = 3; const n = garPanel.querySelector('.gr-note'); if (n) n.textContent = t; };
function garageDraw() {
  const P = garPanel, key = GAR.key, B = BIKES[key], L = garKeys(), F = modsOf(key), had = document.activeElement && P.contains(document.activeElement) ? document.activeElement.dataset.id : '', top = P.querySelector('.gr-list'), at = top && P.dataset.key === `${GAR.tab}${GAR.slot}${GAR.zone}` ? top.scrollTop : 0;
  P.dataset.key = `${GAR.tab}${GAR.slot}${GAR.zone}`; const why = garageRideWhyNot(), here = key === bikeKey, btn = (id, html, cls = '', more = '') => `<button type="button" data-id="${id}" class="${cls}" ${more}>${html}</button>`, on = (v) => `aria-pressed="${!!v}"`;
  let list = '';
  if (GAR.tab === 'paint') {
    const zones = Object.entries(BIKE_ZONES).concat(garGlow(key) ? [['glow', 'Underglow']] : []), z = GAR.zone, cur = garColour(key, z), stock = z === 'glow' ? !F.glow : !F.paint[z] && !(z === 'body' && riderLook.bike !== 'stock');
    list = `<div class="gr-zones">${zones.map(([k, n], i) => btn('z-' + k, `<s style="background:${garColour(key, k)}"></s>${n}`, i ? '' : 'main', on(k === z))).join('')}</div>
      <div class="gr-sws">${(z === 'glow' ? GAR_GLOW : GAR_COLS).map((c) => btn('c-' + c, '', 'sw', `style="background:${c}" aria-label="Colour ${c}" ${on(!stock && c === cur.toLowerCase())}`)).join('')}</div>
      <h4>Your own colour <s class="gr-cur" style="background:${cur}"></s></h4>
      ${['Colour', 'Strength', 'Brightness'].map((n, i) => `<label class="gr-sl">${n}<input type="range" data-id="h${i}" min="0" max="${i ? 100 : 360}" step="${i ? 2 : 4}"></label>`).join('')}
      ${btn('stock', z === 'glow' ? 'Standard colour' : 'Factory colour', 'gr-wide', stock ? 'disabled' : '')}${z === 'body' || z === 'accent' ? `<h4>Finish</h4><div class="gr-seg">${Object.entries({ gloss: 'Gloss', matte: 'Matte', metal: 'Metallic' }).map(([k, n]) => btn('f-' + k, n, '', on((F.paint.finish || 'gloss') === k))).join('')}</div>` : ''}`;
  } else if (!GAR.slot) {
    list = slotsFor(key).map((s, i) => { const m = MOD_BY_ID[F.parts[s]], own = modsFor(key, s).filter((q) => modOwned(key, q.id)).length; return btn('s-' + s, `<span>${MOD_SLOTS[s]}<small>${m ? `${esc(m.brand)} ${esc(m.name)}` : own ? `Standard · ${own} in the drawer` : 'Standard'}</small></span><em>${m ? '<b class="gr-dot"></b>' : ''}›</em>`, `gr-row${i ? '' : ' main'}`); }).join('');
  } else {
    list = btn('back', `‹ All parts`, 'gr-back ph-back') + `<h4>${MOD_SLOTS[GAR.slot]}</h4>` + modsFor(key, GAR.slot).map((m, i) => {
      const own = modOwned(key, m.id), fit = F.parts[m.slot] === m.id, short = m.price - cash - bank, act = fit ? 'Remove' : own ? 'Fit' : short > 0 ? `${money(Math.ceil(short))} short` : 'Buy';
      return btn('p-' + m.id, `<span class="gr-top"><span>${esc(m.brand)} ${esc(m.name)}<small>${fit ? 'Fitted' : own ? 'Yours' : money(m.price)}</small></span><em class="${fit ? 'fit' : own || short <= 0 ? 'go' : 'no'}">${act}</em></span><small>${esc(m.blurb)}</small><span class="gr-does">${garDoes(key, m)}</span>`, `gr-part${i ? '' : ' main'}`, `data-part="${m.id}"${!own && short > 0 ? ' aria-disabled="true"' : ''}`);
    }).join('');
  }
  P.innerHTML = `<div class="gr-name"><small>${esc(B.brand)}</small><h2>${esc(B.name)}</h2><p>${esc(B.blurb)}</p>
      <div class="gr-seg">${Object.entries(GAR_CATS).map(([k, n]) => btn('k-' + k, n, '', on(k === GAR.cat))).join('')}</div></div>
    ${btn('prev', ic('left'), 'gr-arrow l', 'aria-label="Previous bike"')}${btn('next', ic('right'), 'gr-arrow r', 'aria-label="Next bike"')}
    <div class="gr-foot2"><div class="gr-count">${L.indexOf(key) + 1} / ${L.length}</div><div class="gr-bars"></div></div>
    <aside class="gr-side"><div class="gr-money"><span>${ic('cash')} ${money(cash)}</span><span>${ic('bank')} ${money(bank)}</span></div>
      <div class="gr-tabs">${btn('t-mods', 'Mods', '', on(GAR.tab === 'mods'))}${btn('t-paint', 'Paint', '', on(GAR.tab === 'paint'))}</div>
      <div class="gr-list">${list}</div><div class="gr-note" role="status"></div>
      <div class="gr-foot">${why && !here ? `<p>${why}</p>` : ''}${btn('ride', here ? (GAR.was === 'menu' ? 'Your bike' : 'You\'re on this one') : 'Ride this one', 'gr-go', here || why ? 'disabled' : '')}${btn('leave', 'Leave', 'gr-out')}</div></aside>`;
  P.querySelector('.gr-list').scrollTop = at; if (GAR.tab === 'paint') garageSliders(true); GAR.over = ''; garageStats(); GAR.dirty = true;
  if (GAR.noteT > 0) garSay(GAR.note); if (had) { const e = P.querySelector(`[data-id="${had}"]`); if (e && !e.disabled) e.focus({ preventScroll: true }); }
  const h = P.querySelector('button:hover[data-part]'); if (h && !PAD.on) GAR.over = h.dataset.part;
}
// the colour something is now
function garColour(key, z) {
  const B = BIKES[key], F = modsOf(key); if (z === 'glow') return F.glow || GAR_GLOW[0]; if (F.paint[z]) return F.paint[z];
  return z === 'body' ? (riderLook.bike === 'stock' ? B.color : riderLook.bike) : z === 'accent' ? B.accent : z === 'frame' ? B.frame : z === 'rim' ? B.rim || '#1b1c1f' : B.type === 'gas' ? '#c9b32a' : B.accent;
}
function garHsv(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, v = Math.max(r, g, b), d = v - Math.min(r, g, b), h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, v ? d / v * 100 : 0, v * 100]; }
function garHex([h, s, v]) { const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * v / 100 * (1 - s / 100 * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(5)}${f(3)}${f(1)}`; }
function garageSliders(read) {
  const E = garPanel.querySelectorAll('.gr-sl input'); if (!E.length) return; if (read) { GAR.hsv = garHsv(garColour(GAR.key, GAR.zone)); E.forEach((e, i) => { e.value = GAR.hsv[i]; }); }
  const [h, s, v] = GAR.hsv, bg = ['linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)', `linear-gradient(90deg,${garHex([h, 0, v])},${garHex([h, 100, v])})`, `linear-gradient(90deg,#000,${garHex([h, s, 100])})`]; E.forEach((e, i) => { e.style.background = bg[i]; }); garPanel.querySelector('.gr-cur').style.background = garHex(GAR.hsv);
}
// (dragging a slider paints the bike a few times a second, not for every step)
function garagePaintNow() { const p = GAR.paint; if (!p) return; GAR.paint = null; GAR.paintT = performance.now(); modPaint(p.key, p.zone, p.col); }
garPanel.addEventListener('input', (e) => {
  const i = +e.target.dataset.id.slice(1); GAR.hsv[i] = +e.target.value; if (i === 0 && GAR.hsv[1] < 5) GAR.hsv[1] = 80; if (i === 0 && GAR.hsv[2] < 12) GAR.hsv[2] = 80;          // (a hue on black or white would show nothing)
  garageSliders(false); garPanel.querySelectorAll('.gr-sl input').forEach((q, k) => { if (k !== i) q.value = GAR.hsv[k]; }); GAR.paint = { key: GAR.key, zone: GAR.zone, col: garHex(GAR.hsv) };
});
garPanel.addEventListener('change', () => { garagePaintNow(); const id = document.activeElement && document.activeElement.dataset.id; garageDraw(); if (id) { const e = garPanel.querySelector(`[data-id="${id}"]`); if (e) e.focus({ preventScroll: true }); } });
garPanel.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const id = b.dataset.id, k = id.slice(2), key = GAR.key; if (id !== 'prev' && id !== 'next') sfx.tap && sfx.tap();
  if (id === 'prev' || id === 'next') { garageShuffle(id === 'next' ? 1 : -1); return; }
  if (id === 'leave') { garageLeave(); return; } if (id === 'ride') { garageRide(); return; }
  if (id === 'back') GAR.slot = '';
  else if (id === 'stock') { if (GAR.zone === 'body' && riderLook.bike !== 'stock') { riderLook.bike = 'stock'; store.set('wc-rider', riderLook); buildRiderOpts(); GAR.redone.add(bikeKey); } modPaint(key, GAR.zone, ''); }
  else if (id.startsWith('t-')) { GAR.tab = k; GAR.slot = ''; } else if (id.startsWith('z-')) GAR.zone = k; else if (id.startsWith('s-')) GAR.slot = k; else if (id.startsWith('c-')) modPaint(key, GAR.zone, k); else if (id.startsWith('f-')) modPaint(key, 'finish', k === 'gloss' ? '' : k);
  else if (id.startsWith('k-')) { GAR.cat = k; if (!garKeys().includes(key)) { garageShow(garKeys()[0]); return; } }
  else if (id.startsWith('p-')) {
    const m = MOD_BY_ID[k], F = modsOf(key), short = m.price - cash - bank;
    if (F.parts[m.slot] === k) { modFit(key, m.slot, ''); garSay('Taken off: it\'s in the drawer, still yours'); } else if (modOwned(key, k)) { modFit(key, m.slot, k); garSay('Fitted'); }
    else if (short > 0) { garSay(`Not enough money: you need ${money(Math.ceil(short))} more`); return; } else if (modBuy(key, k)) garSay(`Bought and fitted: ${m.brand} ${m.name}`);
  }
  garageDraw();
});
garPanel.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-part]'); GAR.over = b ? b.dataset.part : ''; });
garPanel.addEventListener('focusin', (e) => { const b = e.target.closest('[data-part]'); if (b && b.matches(':focus-visible')) GAR.over = b.dataset.part; });
// turn it by dragging, the wheel comes closer
garPanel.addEventListener('pointerdown', (e) => { if (e.target !== garPanel && !e.target.closest('.gr-name, .gr-foot2') || e.target.closest('button')) return; GAR.held = true; GAR.vel = 0; garPanel.setPointerCapture(e.pointerId); });
garPanel.addEventListener('pointermove', (e) => { if (!GAR.held) return; GAR.spin += e.movementX * 0.008; GAR.vel = 0; GAR.fling = clamp(e.movementX * 0.35, -4, 4); GAR.flingT = performance.now(); GAR.pitch = clamp(GAR.pitch + e.movementY * 0.003, 0.02, 0.62); GAR.dirty = true; });
for (const t of ['pointerup', 'pointercancel']) garPanel.addEventListener(t, () => { if (!GAR.held) return; GAR.held = false; GAR.vel = performance.now() - (GAR.flingT || 0) < 60 ? GAR.fling || 0 : 0; });
const garageZoom = (k) => { GAR.zoom = clamp(GAR.zoom * k, 0.85, 1.7); GAR.dirty = true; };
garPanel.addEventListener('wheel', (e) => { if (e.target.closest('.gr-side')) return; e.preventDefault(); garageZoom(Math.exp(-e.deltaY * 0.0008)); }, { passive: false });
// the keyboard is the garage's while you're in it: left and right change bikes, up and down go through the panel
addEventListener('keydown', (e) => {
  if (!GAR.on) return; e.stopImmediatePropagation(); if (PAD.on && !PAD.synth) { padUse(false); padHints(); } const k = e.code, f = document.activeElement, mine = f && garPanel.contains(f) ? f : null;
  if (k === 'Escape' || k === 'KeyT') { e.preventDefault(); if (!e.repeat) garageLeave(); return; } if (k === 'Backspace') { e.preventDefault(); if (GAR.slot) garageBack(); return; }
  if (!/^Arrow/.test(k)) return; const dir = k.slice(5).toLowerCase(), side = dir === 'left' || dir === 'right'; if (side && mine && mine.tagName === 'INPUT') return; e.preventDefault();
  if (side && !(mine && mine.closest('.gr-sws, .gr-zones, .gr-seg, .gr-tabs'))) { garageShuffle(dir === 'right' ? 1 : -1); return; }
  const list = padItems(garPanel); let n = garPanel.querySelector('.main'); if (mine) { PAD.sel = mine; n = padStep(list, dir); PAD.sel = null; } if (n) { n.focus({ preventScroll: true, focusVisible: true }); n.scrollIntoView({ block: 'nearest' }); if (!n.dataset.part) GAR.over = ''; }
}, true);
if ($('#garageBtn')) $('#garageBtn').addEventListener('click', garageApp);
