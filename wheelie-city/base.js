'use strict';
// Wheelie City — your home base: one in each city, yours from the start. A garage in a real building near where you first
// come into town (basePlace picks it from the map, always the same one).
//   Cars: drive one up to the shutter and press E, and it's kept inside (BASE_MAX in each city, saved on your machine).
//   Stolen ones too, once you've lost the police. Inside you walk round them: drive one out, repair it, sell it, or do it up on the lift (tune.js).
//   One you've taken out is still yours: it's back inside the next time you play, unless you wreck it.
//   Home: the Home base app on your phone takes you there from anywhere in town, with the car you're in, unless somebody's
//   after you (baseWhyNot).
const BASE_MAX = 8, BASE = { key: '', at: null, g: null, shut: null, open: 0, show: [], cars: store.get('wc-base', {}), hp: 100, hitT: 0, t: 0 };
const BASE_COLS = [...PAINTS, ['Hot pink', '#ff3d9a'], ['Gold', '#b98a2e'], ['Purple', '#5b2fd0'], ['Teal', '#1a8a8a']];
// (what's saved is checked: it comes from a file anyone can edit, and cars change between versions)
if (!BASE.cars || typeof BASE.cars !== 'object' || Array.isArray(BASE.cars)) BASE.cars = {};
for (const k of Object.keys(BASE.cars)) {
  const L = BASE.cars[k]; if (!CITIES[k] || !Array.isArray(L)) { delete BASE.cars[k]; continue; }
  const num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d), four = (v, d) => (Array.isArray(v) && v.length === 4 ? v.map((q) => num(q, 0, 1, 0)) : d);
  BASE.cars[k] = L.filter((c) => c && CAR_MODELS[c.model]).slice(0, BASE_MAX).map((c) => ({ model: c.model, seed: num(c.seed, 0, 1, 0.3), a: four(c.a, [0.3, 0.3, 0.3, 0.1]), dmg: four(c.dmg, [0, 0, 0, 0]), hp: num(c.hp, 0, 100, 100), tune: tuneClean(c.tune), parts: tuneParts(c.parts) }));
}
const baseCars = () => BASE.cars[cityKey] || (BASE.cars[cityKey] = []), baseSave = () => store.set('wc-base', BASE.cars);
const baseOut = (c) => units.find((u) => u.on && u.stored === c);
const BASE_CLASS = { hatch: 'hatchback', sedan: 'sedan', suv: 'SUV', pickup: 'pickup', van: 'van', muscle: 'muscle car', truck: 'truck', bus: 'bus', lux: 'luxury saloon', coupe: 'sports car', super: 'supercar' };
const baseName = (c) => ({ police: 'Police car', policesuv: 'Police SUV', taxi: 'Taxi', ambulance: 'Ambulance', postvan: 'Post van', towtruck: 'Tow truck', service: 'Service truck' }[c.model] || `${c.model[0].toUpperCase()}${c.model.slice(1)} ${BASE_CLASS[CAR_MODELS[c.model]]}`);
const baseCol = (c) => tuneHex(c.a);
const baseValue = (c) => Math.round((CHOP_PRICE[CAR_MODELS[c.model]] || 1500) * clamp(c.hp / 100, 0.2, 1) / 10) * 10 + Math.round(tuneWorth(c) * 0.35 / 10) * 10;

// ---------------------------------------------------------------- where it is
// a low building with no shop in it, one long wall along a street you can drive down, and nothing in between
function basePlace() {
  if (!MAP || BASE.key === cityKey) return BASE.at; const m = MAP, [sx, sz] = m.meta.spawn; let best = null, bs = 1e9;
  for (const loose of [false, true]) {
    if (best) break;
    for (let b = 0; b < m.B; b++) {
      const k = b * 4, cx = (m.bBox[k] + m.bBox[k + 2]) / 2, cz = (m.bBox[k + 1] + m.bBox[k + 3]) / 2, d = Math.hypot(cx - sx, cz - sz); if (d < 60 || d > (loose ? 3500 : 1600) || d > bs) continue;
      const kind = m.bKind[b], h = m.bH[b], area = (m.bBox[k + 2] - m.bBox[k]) * (m.bBox[k + 3] - m.bBox[k + 1]); if (h < 4.2 || h > (loose ? 40 : 16) || area < 150 || area > 9000 || m.bFlags[b] & 1 || kind === 1 && !loose || shopsInBuilding(b).length) continue;
      for (let i = m.bOff[b]; i + 1 < m.bOff[b + 1]; i++) {
        const x0 = m.bx[i], z0 = m.bz[i], ex = m.bx[i + 1] - x0, ez = m.bz[i + 1] - z0, L = Math.hypot(ex, ez); if (L < 8.5) continue;
        const x = x0 + ex / 2, z = z0 + ez / 2; let nx = ez / L, nz = -ex / L; if (buildingAt(x + nx * 0.4, z + nz * 0.4, 0) === b) { nx = -nx; nz = -nz; } if (buildingAt(x - nx * 0.4, z - nz * 0.4, 0) !== b || m.bHide && m.bHide[b] || onRoadway(cx, cz) || onRoadway(x, z)) continue;
        const q = roadQuery(x + nx * 5, z + nz * 5, 18, (e) => drivable(e) && !RC[m.eCls[e]].hwy && !(m.eFlag[e] & (F_BRIDGE | F_TUNNEL))); if (q.e < 0) continue; const e = q.e, s = clamp(q.s, 0, m.eLen[e]); if (s < m.nodeHW[m.eA[e]] + 9 || s > m.eLen[e] - m.nodeHW[m.eB[e]] - 9) continue;
        edgePoint(e, s, EP); const D = (x - EP.x) * -nx + (z - EP.z) * -nz, hw = m.eHW[e], gap = D - hw; if (gap < 1.4 || gap > 11 || Math.abs(EP.tx * nx + EP.tz * nz) > 0.25) continue;
        const px = EP.x - x, pz = EP.z - z, along = Math.abs(px * nz - pz * nx); if (along > 2) continue;
        let clear = true; for (const o of [-2.2, 0, 2.2]) for (let t = 0.6; t < D && clear; t += 0.8) { const ax = x + nx * t - nz * o, az = z + nz * t + nx * o; if (buildingAt(ax, az, 0.2) >= 0 || landAt(ax, az) === 1) clear = false; } if (!clear || Math.abs(GH(x + nx, z + nz) - GH(EP.x, EP.z)) > 0.7) continue;
        const score = d + gap * 12 + (kind === 0 || kind === 3 ? 0 : 160) + (m.eCls[e] <= 4 ? 80 : 0) + (L > 40 ? 40 : 0); if (score >= bs) continue; bs = score;
        // (the curb outside, on the side of the street it's on)
        const off = Math.max(1.2, hw - 1.25), side = Math.sign((x - EP.x) * -EP.tz + (z - EP.z) * EP.tx) || 1, one = m.eFlag[e] & F_ONEWAY;
        best = { bi: b, x: x + nx * 0.02, z: z + nz * 0.02, yaw: Math.atan2(nx, nz), nx, nz, w: 1.4, y: CURB, e, s, cx: EP.x - EP.tz * off * side, cz: EP.z + EP.tx * off * side, cyaw: Math.atan2(EP.tx, EP.tz) + (side < 0 && !one ? Math.PI : 0) };
      }
    }
  }
  baseTake(); BASE.key = cityKey; BASE.at = best; if (best) best.name = destName(best.cx, best.cz); return best;
}
// nobody else parks, or puts anything, in front of it
function baseClear(x, z, r) { const B = BASE.key === cityKey ? BASE.at : basePlace(); if (!B) return false; const dx = x - B.x, dz = z - B.z, o = dx * B.nx + dz * B.nz; return o > -1 && o < Math.hypot(B.cx - B.x, B.cz - B.z) + 2 + r && Math.abs(dx * B.nz - dz * B.nx) < 4.4 + r; }
const baseFar = (x, z) => (BASE.at && BASE.key === cityKey ? Math.hypot(x - BASE.at.x, z - BASE.at.z) : 1e9);

// ---------------------------------------------------------------- the front: a shutter, a lit frame, your sign
function baseTake() { const g = BASE.g; if (!g) return; scene.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const m of g.userData.mats) { if (m.map) m.map.dispose(); m.dispose(); } BASE.g = BASE.shut = null; }
function baseFront() {
  const B = BASE.at, g = new THREE.Group(), mats = [], W = 3.7, H = 2.72; g.position.set(B.x, B.y, B.z); g.rotation.y = B.yaw; BASE.g = g; g.userData.mats = mats;
  const mat = (m) => { mats.push(m); return m; }, std = (c, r, me) => mat(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me })), put = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (m.isMeshStandardMaterial) o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // behind the shutter: the light's on
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#0b0c10'); gr.addColorStop(0.16, '#f7e6c2'); gr.addColorStop(0.22, '#4a4238'); gr.addColorStop(0.72, '#2a2622'); gr.addColorStop(1, '#5a5248'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(0,0,0,.45)'; for (const x of [18, 84]) { c.beginPath(); c.ellipse(x + 13, 88, 22, 13, 0, 0, TAU); c.fill(); }
  const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; put(new THREE.PlaneGeometry(W, H), mat(new THREE.MeshBasicMaterial({ map: tx })), 0, H / 2, 0.05);
  // the shutter: ribbed steel, hung from the top so it can go up
  const N = 26, P = [], I = []; for (let i = 0; i <= N * 4; i++) { const t = i / (N * 4), z = 0.022 * Math.sin(i * Math.PI / 2); for (const x of [-W / 2, W / 2]) P.push(x, -t * H, z); if (i) { const a = i * 2; I.push(a - 2, a, a - 1, a - 1, a, a + 1); } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setIndex(I); sg.computeVertexNormals(); BASE.shut = put(sg, std('#59626c', 0.42, 0.75), 0, H, 0.13);
  const steel = std('#23262b', 0.5, 0.6); for (const s of [-1, 1]) put(bevelBox(0.2, H + 0.3, 0.3, 0.02), steel, s * (W / 2 + 0.1), H / 2 - 0.1, 0.12); put(bevelBox(W + 0.4, 0.42, 0.44, 0.03), steel, 0, H + 0.16, 0.18);
  put(new THREE.BoxGeometry(W + 0.4, 0.62, 0.5), std('#6d6b67', 0.95, 0), 0, -0.29, 0.2);
  const neon = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color('#2affd0').multiplyScalar(composer ? 2.4 : 1), toneMapped: false })); for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.035, H - 0.1, 0.035), neon, s * (W / 2 + 0.1), H / 2, 0.29); put(new THREE.BoxGeometry(W + 0.24, 0.035, 0.035), neon, 0, H - 0.09, 0.4);
  // the sign
  const sv = document.createElement('canvas'); sv.width = 512; sv.height = 96; const q = sv.getContext('2d'); q.fillStyle = '#0c0d11'; q.fillRect(0, 0, 512, 96); q.font = '800 58px system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.shadowColor = '#ff3d9a'; q.shadowBlur = 16; q.fillStyle = '#ffd9ec'; for (let i = 0; i < 2; i++) q.fillText('HOME BASE', 256, 50);
  const st = new THREE.CanvasTexture(sv); st.encoding = THREE.sRGBEncoding; st.anisotropy = 4; put(bevelBox(2.72, 0.52, 0.1, 0.02), steel, 0, H + 0.2, 0.44); put(new THREE.PlaneGeometry(2.56, 0.48), mat(new THREE.MeshBasicMaterial({ map: st, color: new THREE.Color(1, 1, 1).multiplyScalar(composer ? 1.5 : 1), toneMapped: false })), 0, H + 0.2, 0.497);
  scene.add(g);
}

// ---------------------------------------------------------------- putting a car away
const baseAtCurb = () => { const B = BASE.at, u = FOOT.car; return !!(B && u && BASE.key === cityKey && !FOOT.store && Math.min(Math.hypot(u.x - B.cx, u.z - B.cz), Math.hypot(u.x - B.x, u.z - B.z)) < 8.5); };
const baseAtDoor = () => { const B = BASE.at; if (!B || BASE.key !== cityKey || FOOT.store || FOOT.roof || FOOT.y > 1.5) return false; const dx = FOOT.x - B.x, dz = FOOT.z - B.z, o = dx * B.nx + dz * B.nz; return o > -0.3 && o < 2.4 && Math.abs(dx * B.nz - dz * B.nx) < 2.3; };
function baseCarNo(u) {
  if (stars() >= 1) return 'Lose the police first'; if (u.needsWire) return 'Get it started first'; if (Math.abs(DRIVE.v) > 5) return 'Slow down'; if (u.vb && u.vb.air) return 'Land first';
  if (MISSION.on && u.boost || JOB.on && JOB.car === u) return 'Somebody\'s waiting for this one'; if (DRIVE.hp <= 0) return 'It\'s wrecked'; if (u.owned || u.stored) return '';
  const c = u.g.userData.car; if (!c || !CAR_MODELS[c.model] || c.M.L > 7.2) return 'Too big for the garage'; return baseCars().length >= BASE_MAX ? 'The garage is full: sell one' : '';
}
function basePrompt() { const no = baseCarNo(FOOT.car); return no || 'Put it in the garage'; }
// (true: that's what E was for)
function baseKey() {
  if (!baseAtCurb()) return false; const u = FOOT.car, no = baseCarNo(u); if (no) { if (u.needsWire) return false; popup(no, 'bad'); return true; }
  const c = u.g.userData.car, hp = Math.round(DRIVE.hp); DRIVE.v = 0; leaveCar(); if (FOOT.car) return true;
  if (u.stored) { Object.assign(u.stored, { hp, a: c.a.slice(), dmg: c.dmg.slice() }); popup('Back in the garage', 'good'); } else if (u.owned) popup(`Your ${u.owned.name} is put away: My stuff brings it back`, 'good');
  else { const n = { model: c.model, seed: c.seed, a: c.a.slice(), dmg: c.dmg.slice(), hp, tune: {}, parts: [] }; baseCars().push(n); popup(`${baseName(n)} stored · ${baseCars().length} of ${BASE_MAX}`, 'good'); }
  baseSave(); baseGone(u); sfx.thump && sfx.thump(0.5); baseIn(); return true;
}
// a car off the street: one of its own goes for good, one from the traffic goes back to it
function baseGone(u) { u.stored = null; if (!u.own) { deactivate(u); return; } scene.remove(u.g); u.on = false; for (const L of [units, OWN_CARS]) { const i = L.indexOf(u); if (i >= 0) L.splice(i, 1); } }
function baseIn() { const B = BASE.at; if (!B) return; if (stars() >= 2 && copNear(60)) { popup('Not with the police right behind you', 'cop'); return; } FOOT.x = B.x + B.nx * 0.9; FOOT.z = B.z + B.nz * 0.9; FOOT.yaw = B.yaw + Math.PI; FOOT.v = 0; BASE.open = 1; enterRoom({ type: 'base', name: 'Home base', kind: 'base', bi: B.bi }, B); }
// and out again: at the curb, engine running
function baseDriveOut(c) {
  const B = BASE.at; if (!B || baseOut(c)) return; if (c.hp <= 0) { popup('Repair it first', 'bad'); return; } closeStoreMenu(); leaveStore();
  let x = B.cx, z = B.cz; const fx = Math.sin(B.cyaw), fz = Math.cos(B.cyaw); for (const o of [0, 6, -6, 12, -12, 18]) { const px = B.cx + fx * o, pz = B.cz + fz * o; if (hitAt(px, pz, 1.2) || units.some((u) => u.on && Math.hypot(u.x - px, u.z - pz) < 5.2)) continue; x = px; z = pz; break; }
  const type = CAR_MODELS[c.model], mdl = buildCarModel(type, ownPaint(baseCol(c)), { model: c.model, colour: baseCol(c), seed: c.seed }), k = mdl.g.userData.car; if (k) { k.a = c.a.slice(); k.dmg = c.dmg.slice(); }
  mdl.g.userData.tilt = true; scene.add(mdl.g); mdl.g.position.set(x, roadY(RC[MAP.eCls[B.e]].rank), z); mdl.g.rotation.set(0, B.cyaw, 0);
  const u = { g: mdl.g, body: mdl.body, T: mdl.T, kind: 'car', on: true, parked: true, own: true, stored: c, perf: tunePerf(c.model, type, c.tune), x, z, yaw: B.cyaw, v: 0, mode: 'free', e: -1, honkCd: 0, nearCd: 0, blockT: 0, chasing: false, bustT: 0, hitT: 0, rock: 0, carHp: c.hp };
  units.push(u); OWN_CARS.push(u); tuneUnit(u, c.tune); takeCar(u); popup(`${baseName(c)} · bring it back here to put it away`, 'good');
}

// ---------------------------------------------------------------- inside
const baseSlot = (i) => ({ x: i % 2 ? 6.6 : -6.6, z: -2.9 + Math.floor(i / 2) * 3.35, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2 });
function baseRoom() {
  ROOM.kind = 'base'; const B = ROOM.box = { x0: -10, x1: 10, z0: -5, z1: 17 + BIKE_ROW.deep }, K = BIKE_ROW.deep, bi = BASE.at ? BASE.at.bi : 1, H = 4.6;
  roomShell(bi, '#a5a49f', '#b4b9be', { H, power: 1.55, floor: 'concrete', front: 'wall', door: 'steel', ceil: 'open', ceiling: '#34373b', lights: '#fff3e0', fit: 'pendant', trim: '#2a2d31' });
  ROOM.counter = { x: 0, z: 8 };
  // the shutter you drive in through, seen from inside
  const sh = RP('steel'); for (let i = 0; i < 16; i++) sh.box(4.2, 0.17, 0.05, -5, 0.12 + i * 0.19, B.z0 + 0.05, 0, 0.012); for (const s of [-1, 1]) RP('dark').box(0.14, 3.3, 0.16, -5 + s * 2.17, 1.65, B.z0 + 0.08); RP('dark').box(4.5, 0.4, 0.4, -5, 3.3, B.z0 + 0.2);
  // bays painted on the floor, with their numbers
  const line = rmParts(roomMat('#d9b23a', 0.25, { rough: 0.8 }), false); for (const s of [-1, 1]) for (let i = 0; i <= 4; i++) line.box(5.4, 0.006, 0.07, s * 6.75, 0.004, -4.57 + i * 3.35, 0, 0); line.done();
  for (let i = 0; i < BASE_MAX; i++) { const q = baseSlot(i), n = ixSign([String(i + 1)], 0.42, 0.42, '#1d2024', '#d9b23a', i % 2 ? B.x1 - 0.02 : B.x0 + 0.02, 2.5, q.z, i % 2 ? -Math.PI / 2 : Math.PI / 2); n.material.color.setScalar(0.8); }
  // steel beams, and light in a colour along the walls
  for (const z of [-0.2, 5.2, 10.6, 16, 21]) { RP('dark').box(20, 0.24, 0.14, 0, H - 0.14, z); RP('dark').box(20, 0.03, 0.26, 0, H - 0.27, z); }
  const neon = rmParts(rmGlow('#2affd0', composer ? 2.2 : 1), false), pink = rmParts(rmGlow('#ff3d9a', composer ? 2.2 : 1), false); for (const s of [-1, 1]) { neon.box(0.03, 0.03, 13.6, s * 9.96, 3.15, 1.9, 0, 0); pink.box(0.03, 0.03, 5.6 + K, s * 9.96, 3.15, 13.9 + K / 2, 0, 0); } neon.done(); pink.done();
  for (const s of [-1, 1]) { rmLamp(s * 9, 3, 2, '#2affd0', 6, true); rmLamp(s * 9, 3, 14 + K, '#ff3d9a', 6, true); }
  // the workshop side
  hmRug(3.6, 2.8, '#3a3f4a', -4.4, 13.6 + K); hmSofa(-4.4, 15.6 + K, Math.PI, 2.9, '#3c4048'); prop('modern_coffee_table_01', -4.4, 0, 13.6 + K, Math.PI / 2, { solid: [0.62, 0.32] }); prop('gamepad', -4.3, 0.4, 13.6 + K, 0.4, { s: 0.42 });
  prop('modern_wooden_cabinet', -4.4, 0, 11.5 + K, 0, { w: 1.9, solid: [0.95, 0.25] }); prop('television_02', -4.4, 0.54, 11.5 + K, 0, { w: 0.66 }); prop('boombox', -8.9, 0, 12.2 + K, 1.2); prop('dartboard', -1.5, 1.75, B.z1 - 0.04, Math.PI);
  hmBed(-8.4, B.z1 - 1.25, Math.PI, 1.6, '#2f5d7a', '#4a3524'); hmLamp(-7.1, B.z1 - 0.4, '#ffe0b0');
  addSpot(-7.2, 14.6 + K, 'Bed: sleep (heal, lie low)', homeSleep); prop('worn_metal_rack', -9.6, 0, 13 + K, Math.PI / 2, { h: 2 }); addSpot(-8.7, 12.9 + K, 'Rack: change clothes', () => openWardrobe({ fromGame: true }));
  // the bench along the right: tools, tyres, your bike's garage
  const bx = 7.4, bz = B.z1 - 0.5; RP('steel').box(4.2, 0.05, 0.85, bx, 0.93, bz, 0, 0.01); for (const o of [-2, 0, 2]) RP('dark').box(0.08, 0.92, 0.78, bx + o, 0.46, bz); RP('dark').box(4, 0.03, 0.7, bx, 0.25, bz); ROOM.solids.push({ x0: bx - 2.1, x1: bx + 2.1, z0: bz - 0.45, z1: B.z1 });
  RP('#7d5a34').box(4.2, 1.2, 0.03, bx, 1.95, B.z1 - 0.03); for (const [k, o, y] of [['hatchet', -1.7, 2.1], ['handsaw_wood', -1.1, 2.1], ['crowbar_01', -0.5, 2.1], ['bolt_cutters_01', 0.2, 2.1], ['combination_wrench', 0.8, 2.1], ['cross_pein_hammer', 1.3, 2.1]]) prop(k, bx + o, 0.96, bz + 0.15, o * 2);
  prop('metal_toolbox', bx - 0.9, 0.96, bz + 0.1, 0.2); prop('Drill_01', bx - 0.2, 0.96, bz - 0.12, 0.8); prop('spray_paint_bottles', bx + 1.6, 0.96, bz, 0); prop('metal_tool_chest', 4.4, 0, B.z1 - 0.5, Math.PI, { solid: [0.4, 0.35] }); prop('tool_cart', 9.2, 0, 12.6 + K, -1.2, { solid: [0.4, 0.4] }); prop('plastic_jerrycan', 9.5, 0, 11.6 + K, 0.3); for (let i = 0; i < 3; i++) prop('old_tyre', 9.4, i * 0.2, 10.6 + K, i);
  prop('korean_fire_extinguisher_01', 2.2, 0, B.z0 + 0.25, 0); prop('steel_frame_shelves_01', 1.6, 0, B.z1 - 0.35, Math.PI, { w: 1.1, solid: [0.6, 0.3] });
  addSpot(6.6, B.z1 - 1.5, 'Workbench: your bikes, mods and paint', garageApp);
  // a desk with the laptop
  ixBox(1.5, 0.75, 0.75, '#4a3524', 5.4, 0.375, 11.6 + K); laptopAt(5.4, 0.755, 11.6 + K, Math.PI); shellChair(5.4, 12.4 + K, Math.PI, '#1a1b1d'); addSpot(5.4, 12.6 + K, 'Laptop: jobs, bank, homes, cars', openPhone);
  // the lift, where you do them up (tune.js)
  const pad = TUNE_AT, ring = rmParts(rmGlow('#2affd0', composer ? 2 : 1), false); roomAdd(new THREE.CylinderGeometry(3.05, 3.12, 0.06, 64), roomMat('#25282d', 0.3, { rough: 0.45, metal: 0.5 }), pad.x, 0.03, pad.z); ring(new THREE.TorusGeometry(3.08, 0.016, 6, 96).rotateX(Math.PI / 2).toNonIndexed(), pad.x, 0.062, pad.z); ring.done(); for (const s of [-1, 1]) RP('steel').box(0.42, 0.035, 4.1, pad.x + s * 0.74, 0.07, pad.z, 0, 0.01);
  for (const [x, z] of [[-1.7, 7.9], [1.7, 7.9], [-1.7, 11.5], [1.7, 11.5]]) rmLamp(x, 3.6, z, '#f4f7ff', 7, true); addSpot(pad.x, pad.z, 'Car lift: customize your cars', tunePick);
  ixSign(['HOME BASE', C.name.toUpperCase()], 4.6, 1.15, '#101216', '#ffd9ec', 0, 3.4, B.z1 - 0.06, Math.PI);
  bikeRow(); baseShow();
}
// the cars, each in its bay
function baseShow() {
  for (const g of BASE.parts || []) { ROOM.g.remove(g.g); for (const m of g.mats) m.dispose(); } BASE.parts = []; const put = (c, model, a, seed, t, x, y, z, yaw) => {
    const look = carLook(model, '#888888', { seed }); look.a = a; look.dmg = c.dmg || [0, 0, 0, 0]; tuneLook(look, t); BASE.show.push({ look, m: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, STORE_Y + y, z) });
    const D = tuneDress(model, t, a), g = new THREE.Group(); g.add(D.body, D.road); g.position.set(x, y, z); g.rotation.y = yaw; tuneGlow(D.glow, 0.5); ROOM.g.add(g); BASE.parts.push({ g, mats: D.mats }); };
  BASE.show = []; ROOM.solids = ROOM.solids.filter((s) => !s.car); ROOM.spots = ROOM.spots.filter((s) => !s.car); const L = baseCars();
  L.forEach((c, i) => {
    const q = baseSlot(i), inside = !baseOut(c) && TUNE.c !== c; if (!inside) return; const H = CARS.ok && CARS.H.models[c.model];
    if (H) put(c, c.model, c.a, c.seed, c.tune, q.x, 0.004, q.z, q.yaw);
    const l = (H ? H.L : 4.4) / 2, w = (H ? H.W : 1.9) / 2; ROOM.solids.push({ x0: q.x - l, x1: q.x + l, z0: q.z - w, z1: q.z + w, car: 1 });
    addSpot(q.x - Math.sign(q.x) * (l + 0.55), q.z, `${baseName(c)}: drive, customize, repair, sell`, () => baseMenu(c)); ROOM.spots[ROOM.spots.length - 1].car = 1;
  });
  if (TUNE.on && CARS.ok) { const c = TUNE.c, m = tuneModel(c), o = TUNE.over; put(c, m, o && o.k === 'paint' ? [...tunePaint(o.v), 0.02] : tuneA(c), tuneBought(c) ? 0.3 : c.seed, tuneNow(), TUNE_AT.x, 0.088, TUNE_AT.z, Math.PI); }
}
function baseMenu(c) {
  phoneScreen(baseName(c), `Condition ${Math.round(c.hp)}% · worth about ${money(baseValue(c))}`, false); const fix = Math.round((100 - c.hp) * 12 + c.dmg.reduce((a, b) => a + b, 0) * 350 + 40), bent = c.hp < 99.5 || c.dmg.some((d) => d > 0);
  phoneBtn('Drive it out', '', { fn: () => baseDriveOut(c), dis: c.hp <= 0 });
  phoneBtn('Customize it', '', { sub: 'On the lift: engine, paint, wheels, glow and more', fn: () => tuneOpen(c) });
  phoneBtn('Repair and wash it', bent || c.a[3] > 0.15 ? money(fix) : 'good as new', { dis: !(bent || c.a[3] > 0.15) || cash + bank < fix, fn: () => { if (!payFor(fix)) return; c.hp = 100; c.dmg.fill(0); c.a[3] = 0.02; baseSave(); popup('Good as new', 'good'); baseMenu(c); } });
  phoneBtn('Sell it to Rico', money(baseValue(c)), { cls: 'rob', fn: () => { const L = baseCars(), v = baseValue(c), i = L.indexOf(c); if (i < 0) return; L.splice(i, 1); baseSave(); addCash(v); sfx.cash && sfx.cash(); popup(`Sold · +${money(v)}`, 'good'); closeStoreMenu(); baseShow(); } });
  phoneBtn('Close', PAD.on ? 'B' : 'E', { fn: closeStoreMenu });
}

// ---------------------------------------------------------------- going home
function baseWhyNot() {
  if (state !== 'play') return 'Not right now'; if (stars() >= 1) return 'Lose the police first'; if (ROOM.called > 0 || ROOM.alarm) return 'Not now: they\'re calling the police';
  if (S.riding || WALK.on) return 'Not in the station or on the train'; if (MISSION.on || COOP.on || JOB.on) return 'Finish or drop the job first';
  if (FOOT.on ? FOOT.downT > 0 : S.crashed) return 'Get back up first'; if (BASE.hitT > 0 || peds.some((p) => p.on && !p.dead && p.fight && Math.hypot(p.x - S.x, p.z - S.z) < 45) || FOOT.store && ROOM.people.some((p) => !p.dead && (p.brawl || p.shootBack))) return 'You\'re under attack: get clear first';
  if (FOOT.air ? !FOOT.air.ground : FOOT.on ? FOOT.vb && FOOT.vb.air || FOOT.chute || FOOT.car && FOOT.car.vb && FOOT.car.vb.air : bikeAirborne()) return 'Land first'; if (FOOT.car && FOOT.car.needsWire) return 'Get it started first';
  return '';
}
function goHome(to) {
  const no = baseWhyNot(), B = to || basePlace(); if (no || !B) { popup(no || 'No base here', 'bad'); return false; }
  if (!storeMenu.hidden) closeStoreMenu(); if (FOOT.store) leaveStore(); FOOT.pass = null; clearRoute(); heat = 0; const u = to ? null : FOOT.car;
  if (u) {
    updateTiles(B.cx, B.cz, true); for (const o of units) if (o !== u && o.on && !o.own && !o.remote && Math.hypot(o.x - B.cx, o.z - B.cz) < 14) deactivate(o);
    const fx = Math.sin(B.cyaw), fz = Math.cos(B.cyaw), k = [0, 6, -6, 12, -12].find((q) => !units.some((o) => o !== u && o.on && Math.hypot(o.x - B.cx - fx * q, o.z - B.cz - fz * q) < 5.2)) || 0, x = B.cx + fx * k, z = B.cz + fz * k;
    Object.assign(u, { x, z, yaw: B.cyaw, v: 0, vb: null, push: null }); u.g.userData.tilt = true; u.g.position.set(x, roadY(RC[MAP.eCls[B.e]].rank), z); u.g.rotation.set(0, B.cyaw, 0); Object.assign(DRIVE, { v: 0, steer: 0, yaw: B.cyaw, sp: null });
    Object.assign(FOOT, { x, z, y: 0, yaw: B.cyaw, camYaw: B.cyaw, vb: null, roof: null }); Object.assign(S, { x, z, y: 0 });
    FOOT.park = { x: B.x + B.nx * 1.1 - B.nz * 3.1, z: B.z + B.nz * 1.1 + B.nx * 3.1, y: 0, psi: B.yaw + Math.PI / 2 };          // (your bike's waiting there)
  } else { netOutOfRide(); const x = to ? to.x : B.cx, z = to ? to.z : B.cz; placeOnRoad(x, z, to ? S.psi : B.cyaw, 0, false); S.vb = null; S.v = 0; S.spawnGrace = 2; FOOT.vb = null; FOOT.roof = null; }
  updateTiles(S.x, S.z, true); camSnap = true; last = performance.now(); popup(to ? `Home · ${to.name}` : `Home base · ${B.name}`, 'place'); return true;
}
function baseApp() {
  const B = basePlace(), no = baseWhyNot(), L = baseCars(); phoneScreen('Home base', B ? `Your garage on ${esc(B.name)}, ${C.name}` : 'There\'s none in this city'); if (!B) return;
  if (FOOT.store && FOOT.store.type === 'base') storeMenu.insertAdjacentHTML('beforeend', '<p>You\'re home</p>'); else {
    phoneBtn('Take me home', no ? '' : 'Go', { sub: no || (FOOT.car ? 'You and the car you\'re in' : 'You and your bike'), dis: !!no, fn: () => goHome() });
    phoneBtn('Show me the way', fmtDist(Math.hypot(B.x - S.x, B.z - S.z)), { sub: 'GPS', fn: () => { closeStoreMenu(); setDestination(B.cx, B.cz, 'Home base'); } });
  }
  storeMenu.insertAdjacentHTML('beforeend', `<p style="margin-top:8px"><b>In the garage</b> · ${L.length} of ${BASE_MAX}</p>`);
  if (!L.length) storeMenu.insertAdjacentHTML('beforeend', '<p>Empty. Steal a car, lose the police, drive it up to the shutter and press E</p>');
  for (const c of L) { const u = baseOut(c); phoneBtn(`<span class="ph-swatch" style="background:${baseCol(c)}"></span> ${baseName(c)}`, u ? 'GPS' : `${Math.round(c.hp)}%`, { sub: u ? 'Out: bring it back to put it away' : 'Walk up to it inside to drive it out', dis: !u || u.player, fn: () => { closeStoreMenu(); setDestination(u.x, u.z, baseName(c)); } }); }
  const homes = myProps(); if (homes.length) { storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:8px"><b>Homes you\'ve bought</b></p>'); for (const h of homes) phoneBtn(esc(h.name), no ? '' : 'Go', { sub: no || h.catName, dis: !!no, fn: () => goHome(h) }); }
}

// ---------------------------------------------------------------- once a frame
function baseFrame(dt) {
  bikeRowFrame(); if (!MAP || state !== 'play') return; const B = basePlace(); if (!B) return;
  // (hurt just now: you're under attack)
  if (FOOT.hp < BASE.hp - 0.4) BASE.hitT = 8; BASE.hp = FOOT.hp; BASE.hitT = Math.max(0, BASE.hitT - dt);
  const d = baseFar(S.x, S.z); if (d < 320 && !BASE.g) baseFront(); if (BASE.g) { BASE.g.visible = d < 340 && !FOOT.store; const want = !FOOT.store && stars() < 1 && (baseAtCurb() || baseAtDoor()) ? 1 : 0; BASE.open += clamp(want - BASE.open, -dt * 0.7, dt * 1.1); BASE.shut.scale.y = Math.max(0.06, 1 - 0.94 * BASE.open * BASE.open * (3 - 2 * BASE.open)); }
  // one you've wrecked is gone
  if ((BASE.t -= dt) > 0) return; BASE.t = 0.5; for (const u of units) if (u.on && u.stored && (u.player ? DRIVE.hp : u.carHp ?? 100) <= 0) { const L = baseCars(), i = L.indexOf(u.stored); if (i >= 0) { L.splice(i, 1); baseSave(); popup(`Your ${baseName(u.stored)} is a write-off`, 'bad'); } u.stored = null; }
}
