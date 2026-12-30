'use strict';
// Wheelie City — upstairs. Houses (yours too) have a staircase: walk up to the bottom step and press E to go up to the
// bedroom floor: a landing, then the main bedroom, a bathroom, a kid's room or an office (a safe in it, in the better
// off homes), a guest room. Things worth taking up there, sometimes someone at home. Walk back out through the doorway
// you came up by (the stairs) to go down. Whatever was going on downstairs (a call to the police, an alarm) carries on.
// (Apartment and office blocks go up by their lobby's stairs and elevators: levels.js)

// a staircase rising from (x, z) along (dx, dz) to the ceiling at height H; E at its foot goes up
function addSteps(x, z, dx, dz, len, w, H, col) {
  const n = Math.max(10, Math.round(H / 0.19)), sl = len / n;
  for (let i = 0; i < n; i++) {
    const cx = x + dx * (i + 0.5) * sl, cz = z + dz * (i + 0.5) * sl, h = (i + 1) * H / n;
    ixBox(dx ? sl + 0.01 : w, h, dz ? sl + 0.01 : w, col, cx, h / 2, cz, false, 0.42);
    ixBox(dx ? sl : w, 0.03, dz ? sl : w, '#2a2a2e', cx + dx * sl * 0.45, h + 0.015, cz + dz * sl * 0.45, false, 0.3);     // (the nosing)
  }
}
function addStairs(x, z, dx, dz, len, w, H, col) {
  addSteps(x, z, dx, dz, len, w, H, col);
  // a handrail up the open side
  const ox = dz * (w / 2 + 0.05), oz = -dx * (w / 2 + 0.05), ang = Math.atan2(H, len), L = Math.hypot(len, H);
  const rail = roomAdd(new THREE.BoxGeometry(0.06, 0.06, L), roomMat('#3a2a20', 0.3), x + dx * len / 2 + ox, H / 2 + 0.9, z + dz * len / 2 + oz);
  rail.rotation.order = 'YXZ'; rail.rotation.set(-ang, Math.atan2(dx, dz), 0);
  stairWell(addFlight(x, z, dx, dz, len, w, H, goUpstairs), H);
}
// A flight you climb on foot: from its bottom step at (x, z), len metres along (dx, dz), rising H. top: at the top step
function addFlight(x, z, dx, dz, len, w, H, top) {
  const f = { x, z, dx, dz, len, w, H, top, hole: null }; ROOM.flights.push(f);
  if (!ROOM.stairs) ROOM.stairs = { x: x - dx * 0.8, z: z - dz * 0.8, dx, dz };
  return f;
}
// open the ceiling over a flight, and build the shaft up to the next floor's ceiling
function stairWell(f, H) {
  const c = ROOM.ceil; if (!c || Math.abs(ROOM.H - H) > 0.5) return; const b = ROOM.box, s0 = Math.max(0.3, (H - 2.15) / H * f.len), hw = f.w / 2 + 0.06, y0 = ROOM.H, up = 2.7;
  const ax = f.x + f.dx * s0, az = f.z + f.dz * s0, ex = f.x + f.dx * (f.len + 0.35), ez = f.z + f.dz * (f.len + 0.35), nx = f.dz ? hw : 0, nz = f.dx ? hw : 0;
  const h = f.hole = { x0: Math.max(b.x0, Math.min(ax, ex) - nx), x1: Math.min(b.x1, Math.max(ax, ex) + nx), z0: Math.max(b.z0, Math.min(az, ez) - nz), z1: Math.min(b.z1, Math.max(az, ez) + nz) };
  for (const [x0, x1, z0, z1] of [[b.x0, h.x0, b.z0, b.z1], [h.x1, b.x1, b.z0, b.z1], [h.x0, h.x1, b.z0, h.z0], [h.x0, h.x1, h.z1, b.z1]]) if (x1 - x0 > 0.01 && z1 - z0 > 0.01) roomAdd(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2), c.material, (x0 + x1) / 2, y0, (z0 + z1) / 2);
  c.visible = false;
  const wm = scanMat('in_wall', { s: 2.6, col: '#e6e0d4', keep: 0.02, n: 0.5, wear: 0.4 }), W = h.x1 - h.x0, D = h.z1 - h.z0, mx = (h.x0 + h.x1) / 2, mz = (h.z0 + h.z1) / 2, wall = (w, x, z, ry) => { roomAdd(new THREE.PlaneGeometry(w, up), wm, x, y0 + up / 2, z).rotation.y = ry; };
  wall(D, h.x0, mz, Math.PI / 2); wall(D, h.x1, mz, -Math.PI / 2); wall(W, mx, h.z0, 0); wall(W, mx, h.z1, Math.PI); roomAdd(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), wm, mx, y0 + up, mz);
  // the way through at the top: a doorway into the landing, lit
  const tx = f.dx > 0 ? h.x1 : h.x0, tz = f.dz > 0 ? h.z1 : h.z0, ry = f.dz ? (f.dz > 0 ? Math.PI : 0) : (f.dx > 0 ? -Math.PI / 2 : Math.PI / 2), px = f.dx ? tx - f.dx * 0.02 : mx, pz = f.dz ? tz - f.dz * 0.02 : mz;
  doorRooms(); const pane = new THREE.ShaderMaterial({ vertexShader: DOOR_VS, fragmentShader: DOOR_FS(), uniforms: { ...WIN.u, live: { value: 0 }, sz: { value: new THREE.Vector2(0.92, 2.1) }, grid: { value: new THREE.Vector2(4, 1) }, cell: { value: new THREE.Vector2(0, 0) }, open: { value: 0.98 }, day: { value: 0.35 }, style: { value: 1 }, pair: { value: 0 }, off: { value: 0.9 }, leafC: { value: new THREE.Color('#5a3a22').convertSRGBToLinear() }, room: DOORIN.tex } }); ROOM.disp.push(pane);
  roomAdd(new THREE.PlaneGeometry(0.92, 2.1), pane, px, y0 + 1.07, pz).rotation.y = ry; for (const s of [-0.5, 0.5]) RP('white').box(f.dx ? 0.05 : 0.08, 2.2, f.dz ? 0.05 : 0.08, px + (f.dz ? s : 0), y0 + 1.1, pz + (f.dx ? s : 0)); RP('white').box(f.dx ? 0.05 : 1.08, 0.08, f.dz ? 0.05 : 1.08, px, y0 + 2.2, pz);
  rmLamp(mx, y0 + up - 0.3, mz, '#fff0d8', 5);
}
// how high the floor is where you stand, indoors
function flightAt(x, z) {
  for (const f of ROOM.flights) { const s = (x - f.x) * f.dx + (z - f.z) * f.dz, c = Math.abs((x - f.x) * f.dz - (z - f.z) * f.dx); if (s > -0.05 && c < f.w / 2 + 0.04 && s < f.len + 0.4) return { f, s, h: clamp(s / f.len, 0, 1) * f.H }; }
  return null;
}
// (you can't step up or down more than a step and a half at a time: the rail and the wall side of the flight)
function stairBlocked(x, z) {
  if (!ROOM.flights.length) return false; const a = flightAt(x, z), y = a ? a.h : 0; if (ROOM.decks) return deckBlocked(a, x, z);
  if (Math.abs(y - (FOOT.ry || 0)) > 0.42) return true;
  if (!a) return ROOM.flights.some((f) => { const s = (x - f.x) * f.dx + (z - f.z) * f.dz, c = Math.abs((x - f.x) * f.dz - (z - f.z) * f.dx); return s > 0.3 && s < f.len && c < f.w / 2 + 0.25; });
  if (a.s > 0.5 && offLine(a.f, x, z) > Math.max(a.f.w / 2 - 0.18, offLine(a.f, FOOT.x, FOOT.z) - 0.001)) return true;          // (already over the side: only further over is stopped)
  return a.s > a.f.len + 0.32;
}
const offLine = (f, x, z) => Math.abs((x - f.x) * f.dz - (z - f.z) * f.dx);
// Rooms on two levels with escalators between them (the mall). ROOM.decks: upper floors, { x0, x1, z0, z1, y }. You're on
// whichever floor is at your feet; there's a rail round the edge of each
const atLevel = (y) => !ROOM.decks || Math.abs((y > 2 ? y : 0) - (FOOT.ry || 0)) < 1.6;
const onDeck = (x, z, y) => ROOM.decks.find((D) => x > D.x0 && x < D.x1 && z > D.z0 && z < D.z1 && Math.abs(D.y - y) < 0.5);
function deckBlocked(a, x, z) {
  const y = FOOT.ry || 0; if (a && Math.abs(a.h - y) < 0.5) return a.s > 0.3 && a.s < a.f.len && offLine(a.f, x, z) > Math.max(a.f.w / 2 - 0.2, offLine(a.f, FOOT.x, FOOT.z) - 0.001);
  if (onDeck(x, z, y)) return false; if (y > 0.5) return true;
  return ROOM.flights.some((f) => { const s = (x - f.x) * f.dx + (z - f.z) * f.dz; return s > 0.3 && s < f.len && s / f.len * f.H < 2.5 && offLine(f, x, z) < f.w / 2 + 0.55; });          // (you can walk under the high end)
}
// steps line you up with them: walking at a flight a bit to one side, or up it at a slant, doesn't leave you against its side
function stairLine(d) {
  const F = FOOT; if (F.v < 0.3) return; const m = F.back ? -1 : 1, vx = Math.sin(F.yaw) * m, vz = Math.cos(F.yaw) * m, y = F.ry || 0;
  for (const f of ROOM.flights) {
    const s = (F.x - f.x) * f.dx + (F.z - f.z) * f.dz, c = (F.x - f.x) * f.dz - (F.z - f.z) * f.dx, k = vx * f.dx + vz * f.dz, on = s > -0.05 && s < f.len + 0.05 && Math.abs(c) < f.w / 2 + 0.04 && Math.abs(clamp(s / f.len, 0, 1) * f.H - y) < 0.5;
    const foot = k > 0.6 && s > -1.3 && s < 0.4 && y < 0.5, head = ROOM.decks && k < -0.6 && s > f.len - 0.2 && s < f.len + 1.3 && y > f.H - 0.5, off = Math.abs(c) - (f.w / 2 - 0.24); if (off <= 0 || !(on || (foot || head) && off < 0.95)) continue;
    const q = Math.min(off, d * (on ? 1.4 : 2.2)) * -Math.sign(c), nx = F.x + f.dz * q, nz = F.z - f.dx * q; if (!footBlocked(nx, nz)) { F.x = nx; F.z = nz; } return;
  }
}
function stairStep(d) {
  if (!ROOM.flights.length) return 0; stairLine(d); const y = FOOT.ry || 0; let a = flightAt(FOOT.x, FOOT.z); if (ROOM.decks && a && Math.abs(a.h - y) > 0.6) a = null;
  // an escalator takes you along, whether you walk or stand
  if (a && a.f.ride && a.s > 0 && a.s < a.f.len) { const q = a.f.ride * 0.8 * d, nx = FOOT.x + a.f.dx * q, nz = FOOT.z + a.f.dz * q; if (!footBlocked(nx, nz)) { FOOT.x = nx; FOOT.z = nz; a = flightAt(nx, nz) || a; } }
  const D = !a && ROOM.decks && onDeck(FOOT.x, FOOT.z, y), want = a ? a.h : D ? D.y : 0;
  if (a && FOOT.v > 0.3) {         // climbing is slower than walking, and you hear each step
    FOOT.v = Math.min(FOOT.v, 2.6); const n = Math.floor(a.h / 0.19); if (n !== ROOM.stepN) { ROOM.stepN = n; sfx.thump && sfx.thump(0.07); }
    if (a.f.top && a.s > a.f.len - 0.12 && Math.sin(FOOT.yaw) * a.f.dx + Math.cos(FOOT.yaw) * a.f.dz > 0.2) { const f = a.f; setTimeout(() => { if (FOOT.store && ROOM.flights.includes(f)) f.top(); }, 0); }
  }
  return y + (want - y) * Math.min(1, d * 14);
}
// (the camera can't come up through the ceiling beside the stairwell)
function stairCamera(x, y, z) { if (y < STORE_Y + ROOM.H - 0.15) return false; const f = ROOM.flights.find((q) => q.hole); if (!f) return false; const h = f.hole; return x < h.x0 + 0.12 || x > h.x1 - 0.12 || z < h.z0 + 0.12 || z > h.z1 - 0.12; }
const floorState = () => ({ called: ROOM.called, reported: ROOM.reported, alarm: ROOM.alarm, wealth: ROOM.wealth, raided: ROOM.raided, raidT: ROOM.raidT });
function setFloorState(k) { Object.assign(ROOM, { called: k.called, reported: k.reported, alarm: k.alarm, raided: k.raided, raidT: k.raidT }); if (k.wealth != null) ROOM.wealth = k.wealth; }
function goUpstairs() {
  const st = FOOT.store; if (!st || !st.b || st.b.type === 'tower') return;
  const k = floorState();
  goLevel(() => buildUpstairs(st, k), { x: 0, z: -3.7, yaw: 0 }, () => goDownstairs(st));
  setFloorState(k);
  FOOT.walkIn = 0.4; popup('Upstairs · the stairs back down are the doorway behind you', '');
  if (st.type !== 'myhome') upstairsArrive();
}
function goDownstairs(st) {
  const k = floorState();
  sfx.thump && sfx.thump(0.25);
  goLevel(() => buildBuildingRoom(st.b), null, null);
  setFloorState(k);
  const s = ROOM.stairs;
  const f = ROOM.flights[0];
  if (f) { const s1 = f.len - 0.75; FOOT.x = f.x + f.dx * s1; FOOT.z = f.z + f.dz * s1; FOOT.ry = s1 / f.len * f.H; FOOT.yaw = FOOT.camYaw = Math.atan2(-f.dx, -f.dz); }
  else if (s) { FOOT.x = s.x - s.dx * 0.4; FOOT.z = s.z - s.dz * 0.4; FOOT.yaw = Math.atan2(-s.dx, -s.dz); FOOT.camYaw = FOOT.yaw; }
  // the family down here is as scared as when you left them
  if (st.disturbed) for (const p of ROOM.people) if (p.role !== 'guard') p.cower = true;
}
// someone up here hears you coming
function upstairsArrive() {
  const here = ROOM.people.filter((p) => !p.dead);
  if (!here.length) return;
  for (const p of here) { p.cower = true; say(p, pick(Math.random, ["Who's there?!", 'Mom?! Dad?!', 'Get out! GET OUT!', "I'm calling the police!"]), false); }
  if (!ROOM.reported && !(ROOM.called > 0)) roomCrime();
}

// ---------------------------------------------------------------- the bedroom floor
function buildUpstairs(st, k) {
  const mine = st.type === 'myhome', seed = st.bi * 7 + 11, r = mulberry(seed), P = (a) => a[Math.floor(r() * a.length)];
  const tier = mine ? ({ house: 1, villa: 2, mansion: 3 }[st.b.prop.cat] ?? 1) : (k.wealth ?? st.b.tier ?? 1);
  ROOM.lv = 'up'; ROOM.kind = mine ? 'myhome' : 'home'; ROOM.wealth = tier;
  const big = tier >= 3, x0 = big ? -12 : -8, x1 = -x0, z0 = -5, z1 = big ? 9 : 7, H = 2.8;
  ROOM.box = { x0, x1, z0, z1 };
  const sty = P(HM_STYLES), wallC = P(sty.wall), wood = sty.wood, acc = P(sty.accent), soft = P(sty.soft);
  roomShell(seed, P(sty.floorC), wallC, { floor: tier >= 2 ? P(['planks', 'carpet', 'marble']) : P(['carpet', 'planks']), glow: 0.45, H, lights: '#fff4e4', front: 'wall', door: 'wood', doorCol: wood });
  ixSign(['STAIRS ↓'], 1.2, 0.28, '#14151a', '#f2efe6', 0, 2.55, z0 + 0.05, 0);
  // the landing: a table with a lamp, a plant, art, the laundry
  ixBox(1.2, 0.8, 0.4, wood, x0 + 1.6, 0.4, z0 + 0.25); hmLamp(x0 + 1.2, z0 + 0.3);
  ixPlant(x1 - 0.6, z0 + 0.6); hmArt(x1 - 3, 1.6, z0 + 0.04, 1.2, 0.8, 0, seed + 3);
  ixBox(0.5, 0.45, 0.4, P(['#c8b090', '#8a9aa8']), x1 - 1.6, 0.23, z0 + 0.4);
  // the rooms off it, each with its door
  const types = mine ? ['master', 'bath', 'office', 'guest'] : ['master', 'bath', tier >= 1 && r() < 0.7 ? 'kid' : 'guest', 'office'];
  const n = big ? 4 : 3, rw = (x1 - x0) / n, zp = z0 + 3.4;
  for (let i = 0; i < n; i++) {
    const rx0 = x0 + i * rw, rx1 = rx0 + rw, cx = (rx0 + rx1) / 2;
    ixBox(cx - 0.65 - rx0, H, 0.12, wallC, (rx0 + cx - 0.65) / 2, H / 2, zp);
    ixBox(rx1 - (cx + 0.65), H, 0.12, wallC, (cx + 0.65 + rx1) / 2, H / 2, zp);
    ixBox(1.3, H - 2.2, 0.12, wallC, cx, 2.2 + (H - 2.2) / 2, zp, false);
    ixBox(0.06, 2.2, 0.16, wood, cx - 0.65, 1.1, zp, false); ixBox(0.06, 2.2, 0.16, wood, cx + 0.65, 1.1, zp, false);
    if (i > 0) ixBox(0.12, H, z1 - zp, wallC, rx0, H / 2, (zp + z1) / 2);
    upRoom(types[i], { rx0, rx1, cx, zp, z1, r, P, wood, acc, soft, mine, tier, key: st.bi + 'up' + i });
  }
  // someone at home up here (not in yours)
  if (!mine && r() < 0.45 + tier * 0.05) {
    const i = types.indexOf('kid') >= 0 && r() < 0.6 ? types.indexOf('kid') : 0, cx = x0 + (i + 0.5) * rw;
    addRoomPerson(seed * 3 + 1, cx + 1.0, zp + 2.2, Math.PI, 'family', r() < 0.5 ? 'Sitting_Idle_Loop' : 'Idle_Loop');
  }
}
function upRoom(type, o) {
  const { rx0, rx1, cx, zp, z1, r, P, wood, acc, soft, mine, tier, key } = o, loot = (k2, nm, lo, hi, mesh, x, z) => { if (!mine) hmLoot(key + k2, nm, lo, hi, mesh, x, z, r); };
  if (type === 'master') {
    hmBed(cx, z1 - 1.25, Math.PI, 1.8, acc, wood);
    for (const s of [-1, 1]) { ixBox(0.45, 0.5, 0.4, wood, cx + s * 1.35, 0.25, z1 - 0.3); }
    hmLamp(cx + 1.35, z1 - 0.3, '#ffe6c0');
    hmArt(cx, 1.95, z1 - 0.04, 1.3, 0.7, Math.PI, Math.floor(r() * 1e6));
    ixBox(0.5, 0.85, 1.4, wood, rx0 + 0.3, 0.43, zp + 1.6);
    const w = ixBox(0.1, 0.03, 0.1, '#c8a040', rx0 + 0.3, 0.88, zp + 1.3, false, 0.6), j = ixBox(0.26, 0.14, 0.18, '#6a2a2a', rx0 + 0.3, 0.92, zp + 1.9, false, 0.4);
    loot('watch', tier >= 2 ? 'Gold watch' : 'Watch', tier >= 2 ? 2500 : 80, tier >= 2 ? 9000 : 400, w, rx0 + 1.0, zp + 1.3);
    loot('jewels', 'Jewellery', 150 * (tier + 1), 900 * (tier + 1), j, rx0 + 1.0, zp + 1.9);
    ixBox(0.6, 2.2, 1.6, wood, rx1 - 0.32, 1.1, zp + 1.5);
    if (mine) { addSpot(cx + 1.2, z1 - 2.8, 'Bed: sleep (heal, lie low)', homeSleep); addSpot(rx1 - 1.2, zp + 1.5, 'Wardrobe: change clothes', () => openWardrobe({ fromGame: true })); }
  } else if (type === 'bath') {
    ixBox(Math.min(1.7, rx1 - rx0 - 0.4), 0.55, 0.8, '#f4f4f2', cx, 0.28, z1 - 0.45);
    roomAdd(new THREE.PlaneGeometry(Math.min(1.5, rx1 - rx0 - 0.6), 0.6).rotateX(-Math.PI / 2), rmWater(), cx, 0.5, z1 - 0.45);
    ixBox(0.4, 0.42, 0.6, '#f4f4f2', rx0 + 0.35, 0.21, zp + 1.4); ixBox(0.4, 0.4, 0.18, '#f4f4f2', rx0 + 0.2, 0.62, zp + 1.4, false);
    ixBox(0.5, 0.85, 1.1, wood, rx1 - 0.3, 0.43, zp + 1.6); ixBox(0.52, 0.04, 0.5, '#f4f4f2', rx1 - 0.3, 0.88, zp + 1.6, false, 0.5);
    roomAdd(new THREE.PlaneGeometry(1.0, 0.8), ixGlowMat('#c8d8e0'), rx1 - 0.03, 1.6, zp + 1.6).rotation.y = -Math.PI / 2;
    hmRug(0.9, 0.6, P(['#3a6a9a', '#e8e4dc', '#8a3a4a']), cx, z1 - 1.3);
    const pills = ixBox(0.06, 0.1, 0.06, '#e8a040', rx1 - 0.3, 0.95, zp + 1.3, false, 0.5);
    loot('pills', 'Prescription pills', 20, 90, pills, rx1 - 1.0, zp + 1.3);
  } else if (type === 'kid') {
    const kc = P(['#3a7ad8', '#e86a9a', '#2aa05a', '#f2c230']);
    hmBed(cx - 0.7, z1 - 1.15, Math.PI, 1.0, kc, wood);
    ixBox(0.9, 0.5, 0.5, P(['#d8312a', '#2a6ad8', '#f2c230']), rx1 - 0.6, 0.25, z1 - 0.35);
    for (let i = 0; i < 6; i++) ixBox(0.18, 0.18, 0.18, P(['#d8312a', '#2a6ad8', '#f2c230', '#2aa05a']), cx + 0.6 + (r() - 0.5) * 1.5, 0.09, zp + 2 + (r() - 0.5) * 1.2, false, 0.5);
    ixSign([P(['SPACE', 'DINOS', 'GO TEAM', 'STAR'])], 0.8, 0.5, kc, '#ffffff', rx0 + 0.04, 1.7, zp + 2.0, Math.PI / 2);
    roomAdd(new THREE.CircleGeometry(1.1, 20).rotateX(-Math.PI / 2), roomMat(P(['#f2c230', '#8ad0e8', '#e8a0c0']), 0.35), cx + 0.4, 0.012, zp + 2.2);
    ixBox(1.0, 0.7, 0.5, wood, rx0 + 0.55, 0.35, zp + 0.5);
    const cons = ixBox(0.3, 0.06, 0.22, '#141518', rx0 + 0.55, 0.73, zp + 0.5, false, 0.4);
    loot('console', 'Games console', 120, 380, cons, rx0 + 0.9, zp + 1.2);
  } else if (type === 'office') {
    ixBox(1.4, 0.75, 0.7, wood, cx, 0.375, z1 - 0.5);
    const lap = inGroup(cx, 0, 0, 0, () => 0); laptopAt(cx, 0.755, z1 - 0.5, Math.PI); prop('desk_lamp_arm_01', cx - 0.5, 0.75, z1 - 0.4, 2.6, { s: 0.6 }); void lap;
    shellChair(cx, z1 - 1.25, 0, '#1a1b1d');
    hmBooks(rx0 + 0.08, zp + 1.5, 1.7, 1, r);
      if (mine) addSpot(cx, z1 - 1.5, 'Laptop: homes, cars, jobs, bank', openPhone);
    else {
      loot('laptop', 'Laptop', 200, 900, lap, cx, z1 - 1.3);
      if (tier >= 1) {
        const sKey = key + 'safe', sx = rx1 - 0.45, sz = z1 - 0.4;
        ixBox(0.6, 0.75, 0.55, '#3a3e44', sx, 0.38, sz);
        addSpot(sx - 0.2, sz - 1.0, () => lootedHomes.has(sKey) ? 'The safe is empty' : 'Hold E: crack the safe', (s) => {
          if (lootedHomes.has(sKey) || ROOM.hold) return;
          ROOM.hold = { label: 'Cracking the safe', x: s.x, z: s.z, t: 0, T: 6, done: () => { lootedHomes.add(sKey); const amt = Math.round((300 + r() * 1500) * (tier + 1)); addCash(amt); sfx.cash && sfx.cash(); popup(`The safe +$${amt.toLocaleString()}`, 'good'); } };
        });
      }
    }
  } else {
    hmBed(cx, z1 - 1.2, Math.PI, 1.4, soft, wood);
    ixCyl(0.25, 0.25, 0.45, wood, rx1 - 0.6, 0.23, zp + 1.0, false); hmLamp(rx0 + 0.5, z1 - 0.4);
    ixPlant(rx1 - 0.5, z1 - 0.5);
  }
}
