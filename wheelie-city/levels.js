'use strict';
// Inside the big buildings. A high-rise has a lobby with elevators; each floor is a corridor of apartment (or office)
// doors you can break into. A mall is a two-storey concourse with shops along both sides, each one a walk-in interior.
// Rooms are built one at a time (foot.js); walking out of one takes you back a level (ROOM.back).

// Swap the room you're in for another, standing at spawn (or just inside its door)
function goLevel(build, spawn, back) {
  clearRoom(); build();
  ROOM.door.z = ROOM.box.z0 + 0.4; ROOM.back = back || null;
  FOOT.x = spawn ? spawn.x : 0; FOOT.z = spawn ? spawn.z : ROOM.door.z + 0.8; FOOT.yaw = spawn ? spawn.yaw : 0; FOOT.camYaw = FOOT.yaw; FOOT.v = 0; if (spawn && spawn.y) FOOT.ry = spawn.y;
  camSnap = true;
}
const lvPick = (r, a) => a[Math.floor(r() * a.length)];

// ---------------------------------------------------------------- high-rises
function buildLobby(b) {
  ROOM.kind = 'lobby'; ROOM.box = { x0: -8, x1: 8, z0: -5, z1: 8 };
  const r = mulberry(b.bi * 7 + 3), { x1, z1 } = ROOM.box;
  const dark = r() < 0.35;
  roomShell(b.bi, dark ? '#2a2a2e' : lvPick(r, ['#e4e0d8', '#d8d4cc', '#c8c0b0']), dark ? '#3a3a40' : lvPick(r, ['#e8e2d2', '#d8dce0', '#efe8dc']), { floor: 'marble', power: dark ? 0.9 : 0.62, H: 4.6, lights: lvPick(r, ['#fffaf0', '#ffe8c8']) });
  // the front desk, a concierge (or a security guard in an office tower)
  serviceDesk(4.2, 2.4, 3.2, 0.8, { body: lvPick(r, ['walnut', 'black', 'wood']), h: 1.1 }); laptopAt(4.9, 1.12, 2.5, Math.PI); RP('stone').box(3.4, 2.6, 0.05, 4.2, 1.5, z1 - 0.04);
  addRoomPerson(7000 + b.bi, 4.2, 3.2, Math.PI, b.offices ? 'guard' : 'concierge');
  if (b.offices) { const g = ROOM.people[ROOM.people.length - 1]; g.hp = 140; ixArmGuard(g); }
  // seating, plants, a rug
  const sc = lvPick(r, ['#4a5a6e', '#6e4a3a', '#3a3a3e', '#8a7a62']); hmRug(3.6, 3.2, '#6a6258', -5.4, 0.4); hmSofa(-7.3, 0.4, Math.PI / 2, 2.2, sc); hmSofa(-5.2, 2.0, Math.PI, 2.2, sc); prop('modern_coffee_table_01', -5.3, 0, 0.4, 0, { solid: true, alt: () => ixBox(1.1, 0.4, 0.6, '#5a3a24', -5.3, 0.2, 0.4) });
  for (const [px, pc] of [[-6.6, '#7a4a38'], [-1.8, '#38546a']]) { RP('black').box(0.05, 1.1, 1.5, px < -3 ? -7.96 : 7.96, 2.0, px < -3 ? 0.4 : -1.4); RP(pc).box(0.052, 0.96, 1.36, px < -3 ? -7.955 : 7.955, 2.0, px < -3 ? 0.4 : -1.4); }
  ixPlant(-7.3, -4.3); ixPlant(7.3, -4.3); if (r() < 0.6) ixPlant(-7.3, z1 - 0.6);
  // two elevators on the back wall, with the floor counter over each
  for (const ex of [-3.2, -0.4]) {
    ixBox(1.6, 2.5, 0.1, '#5a5e64', ex, 1.25, z1 - 0.06, false);
    ixBox(1.42, 2.25, 0.02, '#e4e0d6', ex, 1.13, z1 - 0.115, false, 0.9);          // (the lit car, seen when the doors part)
    const leaves = [-1, 1].map((s) => { const g = new THREE.BoxGeometry(0.7, 2.25, 0.05).translate(-s * 0.35, 0, 0), m = roomAdd(g, rmSteel('#a8adb4', 0.3), ex + s * 0.71, 1.13, z1 - 0.155); return m; });
    ixSign([String(1 + Math.floor(r() * b.floors))], 0.5, 0.25, '#0a0a0a', '#ff8a3a', ex, 2.75, z1 - 0.03);
    addSpot(ex, z1 - 1.2, 'Elevator', () => elevatorMenu(b, 0, leaves));
  }
  stairDoor(1.3, z1, Math.PI, () => stairFlight(b, 1, 0));
  ixSign([b.name], 4.2, 0.6, '#14151a', '#f2efe6', 4.2, 3.6, z1 - 0.03);
}
// choose a floor
function elevatorMenu(b, cur, leaves) {
  FOOT.menu = true;
  storeMenu.innerHTML = `<h3>Elevator</h3><p>${b.name} · ${cur ? 'floor ' + cur : 'lobby'} · ${b.offices ? 'offices' : 'apartments'} on every floor</p>`;
  const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(6,1fr);gap:6px;max-height:46vh;overflow:auto;margin-bottom:8px';
  const btn = (label, f) => {
    const e = document.createElement('button'); e.type = 'button'; e.textContent = label; e.disabled = f === cur;
    e.style.cssText = 'justify-content:center;margin:0;padding:8px 0';
    e.onclick = () => { closeStoreMenu(); rideElevator(b, f, cur, leaves); }; grid.appendChild(e);
  };
  btn('L', 0); for (let f = 2; f <= b.floors; f++) btn(String(f), f);
  if (towerHelipad(b)) btn('Roof', 'roof');
  storeMenu.appendChild(grid);
  const c = document.createElement('button'); c.type = 'button'; c.innerHTML = `<span>Stay here</span><span>${PAD.on ? 'B' : 'E'}</span>`; c.onclick = closeStoreMenu; storeMenu.appendChild(c);
  storeMenu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
// some of the taller towers have a helipad on the roof, with a helicopter on it (air.js)
// (only where the map really has a helipad on this building's roof; a guess if the city has no aviation data)
function towerHelipad(b) { return AIRDATA ? !!roofPadOf(b.bi) : b.floors >= 10 && mulberry(b.bi * 53 + 7)() < 0.45; }
function goRoof(b) {
  const keep = FOOT.store;
  clearRoom(); FOOT.store = null;
  const rec = (AIRDATA && roofPadOf(b.bi)) || roofHeli(b.bi);
  // out of the roof access, a few metres from the pad
  const ok = (x, z) => [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, c]) => insideBuilding(b.bi, x + a, z + c, 0));
  let x = rec.x, z = rec.z + 0.1;
  for (let r = 10; r >= 4; r -= 1) { let found = false; for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2, px = rec.x + Math.sin(an) * r, pz = rec.z + Math.cos(an) * r; if (ok(px, pz)) { x = px; z = pz; found = true; break; } } if (found) break; }
  FOOT.x = x; FOOT.z = z; FOOT.y = rec.y; FOOT.roof = { bi: b.bi, h: rec.y, tower: b, store: keep };
  FOOT.yaw = Math.atan2(rec.x - x, rec.z - z); FOOT.camYaw = FOOT.yaw; FOOT.v = 0; camSnap = true;
  sfx.pop && sfx.pop();
  popup(`${b.name} · roof · F by the helicopter to take it, E for the elevator`);
}
function roofToElevator() {
  const R = FOOT.roof; FOOT.roof = null; FOOT.store = R.store;
  rideElevator(R.tower, 0, 'roof');
}
const toHall = (b, f, spawn) => goLevel(() => buildHall(b, f), spawn || null, () => { FOOT.z = ROOM.box.z0 + 1.1; FOOT.yaw = 0; elevatorMenu(b, f); });
const toLobby = (b, spawn) => goLevel(() => buildLobby(b), spawn || { x: -1.8, z: 6.4, yaw: Math.PI });
// into the car, and you wait while it goes: its doors close, the floors count past, it slows, a bell, they open
function rideElevator(b, f, cur = 0, leaves = null) {
  const go = () => {
    if (!FOOT.store && cur !== 'roof') return;
    goLevel(() => buildCab(b, cur, f), { x: 0, z: 0.35, yaw: Math.PI }, () => {
      if (f === 'roof') { goRoof(b); return; } if (f) toHall(b, f); else toLobby(b); FOOT.walkIn = f ? 0.4 : 0; });
    ROOM.shut = true;
  };
  sfx.lift && sfx.lift('bell');
  if (!leaves) { go(); return; }
  // (the lobby's doors part first, and you step in)
  let t = 0; const visit = ROOM.visit, ex = (leaves[0].position.x + leaves[1].position.x) / 2; ROOM.anim.push((d) => { t += d; const e = clamp(t / 0.7, 0, 1), k = 1 - 0.94 * e * e * (3 - 2 * e); for (const l of leaves) l.scale.x = k;
    if (t > 0.45) { FOOT.x += (ex - FOOT.x) * Math.min(1, d * 6); FOOT.yaw = 0; FOOT.walkIn = 0.1; } if (t > 1.15 && ROOM.visit === visit) { t = -1e9; setTimeout(() => ROOM.visit === visit && go(), 0); } });
}
function buildCab(b, from, to) {
  ROOM.kind = 'cab'; ROOM.lv = 'c' + from + '-' + to; ROOM.box = { x0: -1.5, x1: 1.5, z0: -1.35, z1: 1.35 }; ROOM.openCam = true;
  const top = b.floors + 1, n = (f) => f === 'roof' ? top : f || 1, A = n(from), B = n(to), N = Math.abs(A - B), T = Math.min(16, 2.2 + N * 0.55), H = 2.6, { x0, x1, z0, z1 } = ROOM.box, r = mulberry(b.bi * 7 + 5), warm = r() < 0.5;
  roomShell(b.bi + 3, '#4a4744', warm ? '#8a6a48' : '#b4b8ba', { front: 'wall', door: 'steel', H, floor: 'marble', lights: '#fff4e2', fit: 'down', power: 1.1, trim: '#5a5e64' });
  const out = new THREE.MeshBasicMaterial({ color: '#0b0a09', side: THREE.BackSide, fog: false }); ROOM.disp.push(out); roomAdd(new THREE.BoxGeometry(9, 7, 9), out, 0, 1.5, 0);          // (the shaft: nothing of the city shows past the car)
  // panels, a mirror at the back, handrails, the buttons, the floor counter over the doors
  const st = RP('steel'); for (const s of [-1, 1]) { for (const z of [-0.88, 0, 0.88]) (warm ? RP('walnut') : st).box(0.02, 1.35, 0.82, s * 1.485, 1.72, z); st.box(0.02, 0.78, 2.6, s * 1.488, 0.5, 0); st.cyl(0.02, 0.02, 2.3, s * 1.42, 0.98, 0, Math.PI / 2); for (const z of [-0.9, 0.9]) st.box(0.07, 0.03, 0.03, s * 1.455, 0.98, z); }
  st.cyl(0.02, 0.02, 2.6, 0, 0.98, z1 - 0.08, 0, Math.PI / 2);
  st.box(0.02, 1.2, 0.3, x1 - 0.03, 1.35, z0 + 0.4); const k0 = Math.min(b.floors, 24), lit = rmGlow('#ffb054', 1.4); for (let i = 0; i < k0; i++) RP('black').cyl(0.018, 0.018, 0.012, x1 - 0.044, 0.95 + (i % 12) * 0.062, z0 + 0.33 + Math.floor(i / 12) * 0.12, 0, Math.PI / 2, 12);
  roomAdd(new THREE.TorusGeometry(0.02, 0.004, 6, 16).rotateY(Math.PI / 2), lit, x1 - 0.052, 0.95 + ((B - 1) % 12) * 0.062, z0 + 0.33 + (Math.floor((B - 1) / 12) % 2) * 0.12);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const c = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); ROOM.disp.push(tx);
  const name = (f) => f >= top && (from === 'roof' || to === 'roof') ? 'R' : f <= 1 ? 'L' : String(f), show = (f, on) => { c.fillStyle = '#0a0a0b'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#ff9a42'; c.font = '700 66px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name(f), 150, 52); if (on) { c.beginPath(); const u = B > A; c.moveTo(52, u ? 24 : 72); c.lineTo(76, u ? 66 : 30); c.lineTo(28, u ? 66 : 30); c.fill(); } tx.needsUpdate = true; };
  show(A, true); const sm = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }); ROOM.disp.push(sm); RP('black').box(0.62, 0.26, 0.04, 0, H - 0.15, z0 + 0.03); roomAdd(new THREE.PlaneGeometry(0.56, 0.21), sm, 0, H - 0.15, z0 + 0.055);
  // what's outside when they open: the corridor (or the lobby) you're going to
  const hr = mulberry(b.bi * 131 + (to === 'roof' ? 99 : to)), fc = to ? lvPick(hr, ['#5a4a5a', '#3a4a5a', '#6a5a4a', '#4a3a3a']) : '#d8d4cc', wc = to ? lvPick(hr, ['#e8e2d4', '#d8d4c8', '#c8ccc8', '#e0d4c0']) : '#e8e2d2', wm = scanMat('in_wall', { s: 2.6, col: wc, keep: 0.02, n: 0.5, wear: 0.4 });
  roomAdd(new THREE.PlaneGeometry(6, 2.8).rotateX(-Math.PI / 2), scanMat(to ? 'in_carpet' : 'in_marble', { s: 2, col: fc, keep: 0.12 }), 0, 0, z0 - 1.44); roomAdd(new THREE.PlaneGeometry(6, 2.8).rotateX(Math.PI / 2), wm, 0, 2.7, z0 - 1.44); roomAdd(new THREE.PlaneGeometry(6, 2.7), wm, 0, 1.35, z0 - 2.8);
  RP('white').box(6, 0.11, 0.02, 0, 0.055, z0 - 2.79); RP('black').box(1.1, 0.8, 0.03, 0.2, 1.6, z0 - 2.78); RP('#7a6a4a').box(1.0, 0.7, 0.032, 0.2, 1.6, z0 - 2.777); rmLamp(0, 2.5, z0 - 1.4, '#fff4e0', 7);
  if (to !== 'roof') ixSign([name(B)], 0.36, 0.3, '#14151a', '#f2efe6', 1.0, 1.75, z0 - 2.77, 0);
  // someone going the same way, now and then
  if (Math.random() < 0.35 && to !== 'roof') { const p = addRoomPerson(7100 + Math.floor(Math.random() * 9e5), Math.random() < 0.5 ? -0.95 : 0.95, 0.85, Math.PI, 'resident'); p.calm = true; }
  let t = 0, at = A, done = false, hum = null; popup(`${to === 'roof' ? 'Roof' : to ? 'Floor ' + to : 'Lobby'} · ${B > A ? 'going up' : 'going down'}`, '');
  ROOM.anim.push((d) => {
    t += d; const q = clamp((t - 1.0) / T, 0, 1), e = q * q * (3 - 2 * q) * 0.35 + q * 0.65, f = Math.round(A + (B - A) * e);
    if (t > 1 && !hum && !done) hum = sfx.lift && sfx.lift('hum', T);
    if (f !== at) { at = f; show(at, true); sfx.lift && sfx.lift('tick'); }
    // (the car sways a little on its rails, and you feel it start and stop)
    if (q > 0 && q < 1) { const j = Math.exp(-Math.pow((t - 1.15) / 0.18, 2)) + Math.exp(-Math.pow((t - 0.85 - T) / 0.18, 2)); ROOM.sway = Math.sin(t * 31) * 0.0018 + Math.sin(t * 7.3) * 0.0022 + (B > A ? -1 : 1) * 0.02 * j; } else ROOM.sway = 0;
    if (q >= 1 && !done && t > T + 1.3) { done = true; show(B, false); ROOM.shut = false; ROOM.doorT = 60; sfx.lift && sfx.lift('bell'); popup(to === 'roof' ? 'Roof' : to ? `Floor ${to}` : 'Lobby', ''); }
  });
}
// ---------------------------------------------------------------- the stairs: a door by the lifts, a flight to each floor
function stairDoor(x, z, ry, act) {
  const s = Math.cos(ry) > 0 ? 1 : -1, w = '#6a7076'; ixBox(1.0, 2.15, 0.06, w, x, 1.08, z + s * 0.04, false, 0.35); RP('steel').box(0.7, 0.05, 0.05, x, 1.02, z + s * 0.1); ixSign(['STAIRS'], 0.5, 0.16, '#1c5a34', '#ffffff', x, 2.32, z + s * 0.03, ry);
  addSpot(x, z + s * 0.95, 'Stairs', act);
}
// one flight, floor f to f + 1 (floor 1 is the lobby); you come in at its foot (up) or its head (down)
function stairFlight(b, f, down) {
  const below = () => { if (f <= 1) toLobby(b, { x: 1.3, z: 6.6, yaw: Math.PI }); else toHall(b, f, { x: -1.3, z: -3.6, yaw: 0 }); }, above = () => { toHall(b, f + 1, { x: -1.3, z: -3.6, yaw: 0 }); };
  goLevel(() => {
    ROOM.kind = 'stairs'; ROOM.lv = 's' + f; ROOM.box = { x0: -1.5, x1: 1.5, z0: -4.2, z1: 4.2 }; const H = 3.2, r = mulberry(b.bi + f);
    roomShell(b.bi * 3 + f, '#8a8a86', '#c8c8c0', { front: 'wall', door: 'steel', H: 6.2, floor: 'concrete', lights: false, trim: '#5a5e64' });
    addSteps(0, -1.9, 0, 1, 5.0, 2.9, H, '#9a9a96'); addFlight(0, -1.9, 0, 1, 5.0, 2.98, H, above); ixBox(3, 0.02, 1.2, '#9a9a96', 0, H, 3.65, false);
    // a door at the head, lights, pipes, the floor painted on the wall
    ixBox(1.0, 2.1, 0.05, '#6a7076', 0, H + 1.05, 4.17, false, 0.35); RP('steel').box(0.7, 0.05, 0.05, 0, H + 1.0, 4.1); ixSign([String(f + 1)], 0.5, 0.5, '#c8c8c0', '#2a5a8a', 1.0, H + 1.7, 4.17); ixSign([f <= 1 ? 'L' : String(f)], 0.6, 0.6, '#c8c8c0', '#2a5a8a', -1.48, 1.9, -3.0, Math.PI / 2);
    for (const [y, z, x] of [[2.9, -3, -1.45], [5.4, 2, 1.45]]) { roomAdd(new THREE.BoxGeometry(0.06, 0.12, 1.1), rmGlow('#eaf2ff', composer ? 2.6 : 1), x, y, z); rmLamp(x * 0.8, y - 0.1, z, '#e8f0ff', 6); }
    for (const x of [-1.42, -1.3]) RP('steel').cyl(0.035, 0.035, 6.2, x, 3.1, 4.1); for (const s of [-1, 1]) { RP('dark')(new THREE.BoxGeometry(0.045, 0.045, Math.hypot(5, H)).rotateX(-Math.atan2(H, 5)).toNonIndexed(), s * 1.42, H / 2 + 0.95, 0.6); } void r;
  }, null, below);
  if (down) { const F = ROOM.flights[0]; FOOT.z = F.z + F.len - 0.7; FOOT.ry = (F.len - 0.7) / F.len * F.H; FOOT.yaw = FOOT.camYaw = Math.PI; }
  sfx.thump && sfx.thump(0.3); popup(down ? `Stairs down to ${f <= 1 ? 'the lobby' : 'floor ' + f}` : `Stairs up to floor ${f + 1}`, '');
}
// a floor: a corridor from the elevator, doors down both sides
function buildHall(b, f) {
  ROOM.kind = 'hall'; ROOM.lv = 'h' + f; ROOM.box = { x0: -2.4, x1: 2.4, z0: -5, z1: 19 };
  const r = mulberry(b.bi * 131 + f), { x0, x1, z0, z1 } = ROOM.box;
  roomShell(b.bi * 100 + f, lvPick(r, ['#5a4a5a', '#3a4a5a', '#6a5a4a', '#4a3a3a']), lvPick(r, ['#e8e2d4', '#d8d4c8', '#c8ccc8', '#e0d4c0']), { front: 'wall', door: 'steel', H: 2.9, floor: 'carpet', glow: 0.4, lights: '#fff4e0', fit: 'down' });
  ixSign([`${f}`], 0.6, 0.4, '#14151a', '#f2efe6', 1.9, 2.2, z0 + 0.03, 0);
  // the window at the far end
  const win = new THREE.MeshBasicMaterial({ color: '#9ec4dc', toneMapped: false }); ROOM.disp.push(win);
  roomAdd(new THREE.PlaneGeometry(3.2, 1.6), win, 0, 1.6, z1 - 0.02).rotation.y = Math.PI;
  const doorCol = lvPick(r, ['#5a3e28', '#2a2a2e', '#e8e4dc', '#3a2a20', '#6a2a2a']);
  const letters = 'ABCDEF'; let i = 0;
  for (const z of [1.5, 8, 14.5]) for (const side of [-1, 1]) {
    const L = letters[i], idx = i++, wx = side * (x1 - 0.03);
    ixBox(0.06, 2.2, 1.0, doorCol, wx, 1.1, z, false, 0.35);
    ixBox(0.08, 0.05, 0.05, '#c8b060', wx - side * 0.05, 1.0, z - 0.35, false, 0.5);
    ixSign([`${f}${L}`], 0.32, 0.16, '#c8b060', '#1a1a1a', wx - side * 0.04, 1.75, z + 0.7, side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const label = b.offices ? `Office ${f}${L}` : `Apartment ${f}${L}: break in`;
    addSpot(side * (x1 - 0.9), z, label, () => enterUnit(b, f, idx, side, z, L));
  }
  ixPlant(x0 + 0.4, z1 - 0.5);
  addSpot(0, z0 + 1.1, 'Elevator', () => elevatorMenu(b, f));
  // the stairwell doors at this end: up, and down
  const sd = (x, label, act) => { ixBox(0.06, 2.1, 0.95, '#6a7076', x, 1.05, z0 + 1.5, false, 0.35); ixSign([label], 0.5, 0.14, '#1c5a34', '#ffffff', x - Math.sign(x) * 0.04, 2.28, z0 + 1.5, x > 0 ? -Math.PI / 2 : Math.PI / 2); addSpot(x - Math.sign(x) * 0.6, z0 + 1.7, label.toLowerCase().replace('s', 'S'), act); };
  sd(x0 + 0.03, 'STAIRS DOWN', () => stairFlight(b, f <= 2 ? 1 : f - 1, 1)); if (f < b.floors) sd(x1 - 0.03, 'STAIRS UP', () => stairFlight(b, f, 0));
  // a neighbour in the corridor now and then
  if (r() < 0.4) addRoomPerson(7100 + b.bi + f, (r() - 0.5) * 2, 4 + r() * 10, r() * 6, 'resident', r() < 0.5 ? 'Idle_Loop' : 'Idle_Talking_Loop');
}
// through an apartment or office door: a home with a family (or an office with staff), their things to take
function enterUnit(b, f, idx, side, z, L) {
  const seed = (b.bi * 997 + f * 13 + idx * 7) % 1e7;
  sfx.thump && sfx.thump(0.6);
  const back = () => goLevel(() => buildHall(b, f), { x: side * 1.2, z, yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => { FOOT.z = ROOM.box.z0 + 1.1; elevatorMenu(b, f); });
  goLevel(() => {
    // (an apartment's as well off as its building's area, and the top floors are the penthouses)
    const tier = clamp((typeof homeWealth === 'function' ? homeWealth(b.bi) : 1) + (f >= b.floors - 1 ? 2 : f > b.floors * 0.7 ? 1 : 0), 0, 3);
    if (b.offices) buildOffice(seed); else if (typeof buildHouse === 'function') buildHouse({ bi: seed, shell: { front: 'wall' } }, tier); else buildHomeRoom({ bi: seed, shell: { front: 'wall' } });
    if (mulberry(seed)() < 0.5) mirrorRoom();  ROOM.lv = 'a' + seed;
  }, null, back);
  if (b.offices) {
    popup(`Office ${f}${L} · E to take things, a weapon out to rob people`, 'bad');
    for (const p of ROOM.people) if (Math.random() < 0.6) { p.cower = true; say(p, pick(Math.random, ['Security!', 'Who let you in?!', 'Call the police!', 'Oh no…']), false); }
    ROOM.called = 10;
  } else homeArrive(`apartment ${f}${L}`);
}
// an office: rows of desks with screens, people at work, things worth taking
function buildOffice(seed) {
  ROOM.kind = 'home';
  const r = mulberry(seed * 3 + 1);
  roomShell(seed, lvPick(r, ['#5a5e64', '#4a4e5a', '#6a6a62']), lvPick(r, ['#eef0f2', '#e8e4dc', '#dfe6ea']), { front: 'wall', door: 'glass', floor: 'carpet', glow: 0.45, lights: '#ffffff' });
  const deskC = lvPick(r, ['#e8e4dc', '#6a4a30', '#2a2a2e', '#c8b090']);
  let k = 0;
  for (const dx of [-4.6, -1.4, 2.2, 5.0]) for (const dz of [-1.6, 1.8]) {
    if (r() < 0.15) continue;
    ixBox(1.5, 0.05, 0.75, deskC, dx, 0.74, dz, false); ixBox(0.05, 0.72, 0.7, '#2a2a2e', dx - 0.7, 0.36, dz, false); ixBox(0.05, 0.72, 0.7, '#2a2a2e', dx + 0.7, 0.36, dz, false);
    ROOM.solids.push({ x0: dx - 0.78, x1: dx + 0.78, z0: dz - 0.4, z1: dz + 0.4 });
    const scr = ixBox(0.55, 0.34, 0.03, '#101216', dx, 1.0, dz + 0.22, false, 0.2);
    roomAdd(new THREE.PlaneGeometry(0.5, 0.29), ixGlowMat(lvPick(r, ['#3a6ad8', '#e8eef2', '#2a2a40'])), dx, 1.0, dz + 0.2).rotation.y = Math.PI; void scr;
    ixBox(0.45, 0.06, 0.45, '#1a1a1e', dx, 0.46, dz - 0.65, false);
    if (r() < 0.6) addRoomPerson(seed + 50 + k, dx, dz - 0.7, 0, 'family', 'Sitting_Idle_Loop');
    if (r() < 0.5) {
      const nm = r() < 0.7 ? 'Laptop' : 'Tablet', key = seed + nm + k;
      if (!lootedHomes.has(key)) { const value = Math.round(150 + r() * 300); const mesh = ixBox(0.34, 0.03, 0.24, '#141518', dx + 0.45, 0.78, dz - 0.1, false, 0.3); ROOM.loot.push({ name: nm, value, mesh, x: dx + 0.45, z: dz - 0.4, key }); }
    }
    k++;
  }
  // the boss's office corner: a safe with petty cash
  const z1 = ROOM.box.z1, key = seed + 'safe';
  ixBox(0.7, 0.8, 0.6, '#3a3e44', 6.3, 0.4, z1 - 0.5);
  if (!lootedHomes.has(key)) { const value = Math.round(400 + r() * 1200); const mesh = ixBox(0.3, 0.12, 0.2, '#3a7a3a', 6.3, 0.86, z1 - 0.5, false, 0.4); ROOM.loot.push({ name: 'Petty cash', value, mesh, x: 6.3, z: z1 - 1.0, key }); }
  ixPlant(-6.4, z1 - 0.5); ixPlant(-6.4, -4.3);
  addRoomPerson(seed + 90, 3.6, z1 - 1.2, Math.PI, 'family', 'Idle_Talking_Loop');
}

// ---------------------------------------------------------------- malls
const mallShopCache = new Map();
function shopsInBuilding(bi) {
  if (mallShopCache.has(bi)) return mallShopCache.get(bi);
  const m = MAP, bb = bi * 4, out = [];
  for (const sh of m.shops) {
    if (sh[2] < m.bBox[bb] - 3 || sh[2] > m.bBox[bb + 2] + 3 || sh[3] < m.bBox[bb + 1] - 3 || sh[3] > m.bBox[bb + 3] + 3) continue;
    if (buildingAt(sh[2], sh[3], 3) === bi && sh[1] !== 'mall') out.push({ name: sh[0], kind: sh[1] });
  }
  mallShopCache.set(bi, out);
  return out;
}
const MALL_FILL = [['Urban Threads', 'clothes'], ['Burger Spot', 'fast_food'], ['Bean There', 'cafe'], ['Quick Mart', 'convenience'], ['Sole Mates', 'shoes'], ['Gold & Co', 'jewelry'], ['Pixel Planet', 'electronics'], ['Noodle House', 'restaurant'], ['Style Lab', 'clothes'], ['Sweet Scoops', 'ice_cream'], ['First City Bank', 'bank'], ['Sports Depot', 'sports']];
function buildMall(b) {
  ROOM.kind = 'mall'; ROOM.box = { x0: -15, x1: 15, z0: -5, z1: 31 };
  const r = mulberry(b.bi * 17 + 9), { x0, x1, z1 } = ROOM.box;
  roomShell(b.bi, lvPick(r, ['#e8e4dc', '#d8d0c4', '#c8ccd0', '#ece6da']), lvPick(r, ['#f2efe8', '#e8e4dc', '#dfe4e8']), { floor: lvPick(r, ['marble', 'tiles']), power: 0.8, H: 9, lights: '#fff6e8', fit: 'down' });
  // the upper level: walkways along both sides with glass rails, columns, shops up there too
  for (const s of [-1, 1]) {
    ixBox(4.2, 0.35, 36, '#d8d4ca', s * 12.9, 4.6, 13, false, 0.45); for (const [z0, z1] of [[-5, 18.2], [21.4, 31]]) { RP('steel').cyl(0.025, 0.025, z1 - z0, s * 10.8, 5.85, (z0 + z1) / 2, Math.PI / 2); for (let q = z0 + 0.03; q <= z1 + 0.01; q += (z1 - z0 - 0.06) / Math.round((z1 - z0) / 1.8)) RP('steel').box(0.03, 1.05, 0.05, s * 10.8, 5.3, q); }
    const rail = new THREE.MeshBasicMaterial({ color: '#cfe4ee', transparent: true, opacity: 0.25 }); ROOM.disp.push(rail);
    for (const [z0, z1] of [[-5, 18.2], [21.4, 31]]) roomAdd(new THREE.PlaneGeometry(z1 - z0, 1.0), rail, s * 10.8, 5.3, (z0 + z1) / 2).rotation.y = Math.PI / 2;          // (open where the bridge comes in)
    for (let z = -2; z <= 28; z += 7.5) ixCyl(0.3, 0.3, 4.6, '#f2efe8', s * 10.8, 2.3, z, true, 0.45, 14);
  }
  // escalators up the middle, planters and benches
  const rise = 4.775, run = 8.2, sl = Math.hypot(rise, run), an = -Math.atan2(rise, run), slab = (w, h, x, up, P) => P(new THREE.BoxGeometry(w, h, sl + 0.3).rotateX(an).toNonIndexed(), x, rise / 2 + up, 10 + run / 2);
  for (const ex of [-2.2, 2.2]) {
    slab(1.5, 0.5, ex, -0.42, RP('steel')); slab(1.1, 0.1, ex, -0.12, RP('dark')); for (const q of [-0.62, 0.62]) { slab(0.2, 0.12, ex + q, -0.08, RP('steel')); slab(0.02, 1.0, ex + q, 0.4, RP('glass')); slab(0.09, 0.07, ex + q, 0.92, RP('black')); }
    // the steps, going round: up on the right as you come in, down on the left
    const way = ex < 0 ? 1 : -1, N = 27, treads = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 0.19, 0.31), roomMat('#24262a', 0, { rough: 0.42, metal: 0.35 }), N), lips = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.012, 0.03), roomMat('#d8b23a', 0, { rough: 0.5 }), N), mt = new THREE.Matrix4(); let q = 0;
    for (const m of [treads, lips]) { m.frustumCulled = false; m.receiveShadow = true; ROOM.g.add(m); ROOM.disp.push(m.geometry); }
    const move = (d) => { q = (q + way * 0.8 * d / run + 1) % 1; for (let n = 0; n < N; n++) { const f = (n / N + q) % 1, h = clamp((f - 0.02) / 0.96, 0, 1) * rise; treads.setMatrixAt(n, mt.makeTranslation(ex, h - 0.06, 10 + f * run)); lips.setMatrixAt(n, mt.makeTranslation(ex, h + 0.04, 10 + f * run - 0.14)); } treads.instanceMatrix.needsUpdate = lips.instanceMatrix.needsUpdate = true; }; move(0); ROOM.anim.push(move);
    addFlight(ex, 10, 0, 1, run, 1.04, rise, null).ride = way; ixSign([way > 0 ? 'UP' : 'DOWN'], 0.6, 0.2, way > 0 ? '#1c5a34' : '#6a2420', '#ffffff', ex + 0.95, 1.25, 9.9);
    RP('steel').box(1.5, 0.03, 1.0, ex, 0.015, 9.5); }
  ROOM.decks = [{ x0: -11.2, x1: 11.2, z0: 18.5, z1: 21.05, y: rise }, { x0: 11.1, x1: 14.68, z0: -4.5, z1: 30.68, y: rise }, { x0: -14.68, x1: -11.1, z0: -4.5, z1: 30.68, y: rise }];
  // the bridge they climb to
  ixBox(21.6, 0.35, 3.2, '#d8d4ca', 0, 4.6, 19.8, false, 0.45); for (const [q, gap] of [[18.24, 1], [21.36, 0]]) for (const [a, e] of gap ? [[-10.8, -3], [-1.4, 1.4], [3, 10.8]] : [[-10.8, 10.8]]) { RP('glass').box(e - a, 0.95, 0.02, (a + e) / 2, 5.28, q); RP('steel').box(e - a, 0.05, 0.06, (a + e) / 2, 5.82, q); for (let x = a; x <= e + 0.01; x += (e - a) / Math.max(1, Math.round((e - a) / 1.8))) RP('steel').box(0.05, 1.05, 0.04, x, 5.3, q); }
  for (const z of [3, 24]) { RP('stone')(latheG([[0, 0], [1.5, 0], [1.52, 0.05], [1.52, 0.5], [1.46, 0.56], [1.3, 0.56], [1.3, 0.48], [0, 0.48]], 48), 0, 0, z); ROOM.solids.push({ x0: -1.5, x1: 1.5, z0: z - 1.5, z1: z + 1.5 }); for (let q = 0; q < 7; q++) prop(q % 2 ? 'potted_plant_02' : 'potted_plant_01', Math.sin(q * 0.9) * (q ? 0.8 : 0), 0.2, z + Math.cos(q * 0.9) * (q ? 0.8 : 0), q * 2, { s: 1.1 + (q % 3) * 0.3 }); }
  for (const [bx, bz] of [[-5, 6], [5, 6], [-5, 21], [5, 21]]) ixBox(2.0, 0.45, 0.6, '#6a4a30', bx, 0.25, bz);
  // the shops: real ones from the map in this building where there are, made-up ones to fill the rest
  const seen = new Set(), real = shopsInBuilding(b.bi).filter((s) => !seen.has(s.name) && seen.add(s.name)).slice(0, 16), fill = MALL_FILL.filter((f) => !seen.has(f[0])).sort(() => r() - 0.5);
  const shops = []; for (let i = 0; i < 16; i++) { const f = fill[i % fill.length]; shops.push(real[i] || { name: f[0], kind: f[1] }); }
  let i = 0;
  for (const side of [-1, 1]) for (const z of [1.5, 9, 16.5, 24]) {
    const sh = shops[i], si = i++, wx = side * (x1 - 0.04),
      // (each front has its real shop behind it: windows.js)
      front = (s, pane, y, n) => { const L = ROOM.mallUnits || (ROOM.mallUnits = []), key = `mall${b.bi}|${n}`; let u = L.find((q) => q.key === key); if (!u) L.push(u = { key, mall: true, b: { type: 'store', name: s.name, kind: s.kind, bi: s.bi }, bi: s.bi, x: wx, z, nx: -side, nz: 0, X: [0, -side], lo: -2.8, hi: 2.8, y: STORE_Y + y, pane }); return u; }, col = lvPick(r, ['#ffd24a', '#ff3d7f', '#3de0ff', '#3dff8a', '#ffffff', '#ff8a3a']);
    // a lit shop interior behind glass, its sign over the front
    const pane0 = shopPane(5.6, 3.1, shopRoomOf(sh.kind, si)); roomAdd(new THREE.PlaneGeometry(5.6, 3.1), pane0, wx, 1.65, z).rotation.y = -side * Math.PI / 2; inGroup(wx, 0, z, -side * Math.PI / 2, (P) => { const D = P(si % 3 === 1 ? 'walnut' : 'dark'); D.box(5.9, 0.1, 0.14, 0, 0.05, 0.05); D.box(5.9, 0.9, 0.16, 0, 3.66, 0.06); for (const q of [-2.88, -1.0, 1.0, 2.88]) D.box(0.09, 3.2, 0.12, q, 1.6, 0.05); D.box(5.8, 0.05, 0.1, 0, 2.42, 0.05); for (const q of [-0.12, 0.12]) P('steel').cyl(0.012, 0.012, 0.5, q, 1.1, 0.13); });
    const gl = new THREE.MeshBasicMaterial({ color: '#cfe4ee', transparent: true, opacity: 0.18 }); ROOM.disp.push(gl);
    roomAdd(new THREE.PlaneGeometry(5.6, 3.1), gl, wx - side * 0.05, 1.65, z).rotation.y = -side * Math.PI / 2;
    ixSign([sh.name], 4.6, 0.7, '#14151a', col, wx - side * 0.16, 3.66, z, -side * Math.PI / 2);
    // and another one upstairs
    const up = shops[si + 8], c2 = lvPick(r, ['#ffd24a', '#ff3d7f', '#3de0ff', '#3dff8a', '#ffffff', '#ff8a3a']); const pane1 = shopPane(5.6, 3.1, shopRoomOf(up.kind, si + 5)); roomAdd(new THREE.PlaneGeometry(5.6, 3.1), pane1, wx, 6.45, z).rotation.y = -side * Math.PI / 2;
    inGroup(wx, 4.775, z, -side * Math.PI / 2, (P) => { const D = P(si % 3 ? 'dark' : 'walnut'); D.box(5.9, 0.1, 0.14, 0, 0.05, 0.05); D.box(5.9, 0.7, 0.16, 0, 3.58, 0.06); for (const q of [-2.88, -1.0, 1.0, 2.88]) D.box(0.09, 3.2, 0.12, q, 1.6, 0.05); });
    ixSign([up.name], 4.2, 0.6, '#14151a', c2, wx - side * 0.16, 8.36, z, -side * Math.PI / 2);
    const upShop = { name: up.name, kind: up.kind, bi: (b.bi * 31 + (si + 8) * 7) % 1e7 }; addSpot(side * (x1 - 1.4), z, `Enter ${up.name}`, () => enterMallShop(b, front(upShop, pane1, rise, si + 8), side, z, rise), null, rise); front(upShop, pane1, rise, si + 8);
    const shop = { name: sh.name, kind: sh.kind, bi: (b.bi * 31 + si * 7) % 1e7 };
    addSpot(side * (x1 - 1.4), z, `Enter ${sh.name}`, () => enterMallShop(b, front(shop, pane0, 0, si), side, z)); front(shop, pane0, 0, si);
  }
  ixSign([b.name], 7, 1.1, '#14151a', '#f2efe6', 0, 6.4, z1 - 0.03);
  // shoppers about, a security guard by the doors
  for (let n = 0; n < 9; n++) {
    const sit = n < 2, [bx, bz] = [[-5, 6], [5, 21]][n % 2] || [0, 0];
    if (sit) addRoomPerson(7200 + b.bi + n, bx + 0.3, bz + 0.05, Math.PI, 'shopper', 'Sitting_Idle_Loop');
    else addRoomPerson(7200 + b.bi + n, (r() - 0.5) * 16, 1 + r() * 26, r() * 6.3, 'shopper', r() < 0.5 ? 'Idle_Loop' : 'Idle_Talking_Loop');
  }
  for (let n = 0; n < 4; n++) addRoomPerson(7250 + b.bi + n, (n % 2 ? 1 : -1) * (11.7 + r() * 1.2), [-1, 6, 14, 27][n] + r() * 2, r() * 6.3, 'shopper', r() < 0.5 ? 'Idle_Loop' : 'Idle_Talking_Loop', rise).calm = true;          // (some upstairs)
  const g = addRoomPerson(7300 + b.bi, 4, -3.4, Math.PI * 0.85, 'guard'); g.hp = 140; ixArmGuard(g);
  void x0;
}
function enterMallShop(b, u, side, z, y = 0) {
  const at = { x: side * 12.6, y, z, yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2 };
  const back = () => { if (mallShopOut(u)) { Object.assign(FOOT, { x: at.x, z: at.z, yaw: at.yaw, camYaw: at.yaw, ry: y }); } else goLevel(() => buildMall(b), at); };
  mallShopIn(u); goLevel(() => { mallShopBuild(u); ROOM.lv = 'm' + u.bi; }, null, back); sfx.ding && sfx.ding();
  popup(`${u.b.name} · walk out the door to go back to the mall`, '');
}
