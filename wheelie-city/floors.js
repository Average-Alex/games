'use strict';
// Wheelie City — upstairs. Houses (yours too) have a staircase: walk up to the bottom step and press E to go up to the
// bedroom floor: a landing, then the main bedroom, a bathroom, a kid's room or an office (a safe in it, in the better
// off homes), a guest room. Things worth taking up there, sometimes someone at home. Walk back out through the doorway
// you came up by (the stairs) to go down. Whatever was going on downstairs (a call to the police, an alarm) carries on.
// (Apartment and office blocks go up by their lobby's stairs and elevators: levels.js)

// a staircase rising from (x, z) along (dx, dz) to the ceiling at height H; E at its foot goes up
function addStairs(x, z, dx, dz, len, w, H, col) {
  const n = Math.max(10, Math.round(H / 0.19)), sl = len / n;
  for (let i = 0; i < n; i++) {
    const cx = x + dx * (i + 0.5) * sl, cz = z + dz * (i + 0.5) * sl, h = (i + 1) * H / n;
    ixBox(dx ? sl + 0.01 : w, h, dz ? sl + 0.01 : w, col, cx, h / 2, cz, false, 0.42);
    ixBox(dx ? sl : w, 0.03, dz ? sl : w, '#2a2a2e', cx + dx * sl * 0.45, h + 0.015, cz + dz * sl * 0.45, false, 0.3);     // (the nosing)
  }
  // a handrail up the open side
  const ox = dz * (w / 2 + 0.05), oz = -dx * (w / 2 + 0.05), ang = Math.atan2(H, len), L = Math.hypot(len, H);
  const rail = roomAdd(new THREE.BoxGeometry(0.06, 0.06, L), roomMat('#3a2a20', 0.3), x + dx * len / 2 + ox, H / 2 + 0.9, z + dz * len / 2 + oz);
  rail.rotation.order = 'YXZ'; rail.rotation.set(-ang, Math.atan2(dx, dz), 0);
  const ex = x + dx * len, ez = z + dz * len, hw = w / 2;
  ROOM.solids.push({ x0: Math.min(x, ex) - (dz ? hw : 0), x1: Math.max(x, ex) + (dz ? hw : 0), z0: Math.min(z, ez) - (dx ? hw : 0), z1: Math.max(z, ez) + (dx ? hw : 0) });
  registerStairs(x - dx * 0.8, z - dz * 0.8, dx, dz);
}
// the foot of a staircase (also for one built another way, like the mansion's)
function registerStairs(x, z, dx, dz) {
  ROOM.stairs = { x, z, dx, dz };
  addSpot(x, z, 'Upstairs', goUpstairs);
}
const floorState = () => ({ called: ROOM.called, reported: ROOM.reported, alarm: ROOM.alarm, wealth: ROOM.wealth, raided: ROOM.raided, raidT: ROOM.raidT });
function setFloorState(k) { Object.assign(ROOM, { called: k.called, reported: k.reported, alarm: k.alarm, raided: k.raided, raidT: k.raidT }); if (k.wealth != null) ROOM.wealth = k.wealth; }
function goUpstairs() {
  const st = FOOT.store; if (!st || !st.b) return;
  const k = floorState();
  sfx.thump && sfx.thump(0.25); setTimeout(() => sfx.thump && sfx.thump(0.2), 220);
  goLevel(() => buildUpstairs(st, k), { x: 0, z: -3.7, yaw: 0 }, () => goDownstairs(st));
  setFloorState(k);
  popup('Upstairs · the stairs back down are the doorway behind you', '');
  if (st.type !== 'myhome') upstairsArrive();
}
function goDownstairs(st) {
  const k = floorState();
  sfx.thump && sfx.thump(0.25);
  goLevel(() => buildBuildingRoom(st.b), null, null);
  setFloorState(k);
  const s = ROOM.stairs;
  if (s) { FOOT.x = s.x - s.dx * 0.4; FOOT.z = s.z - s.dz * 0.4; FOOT.yaw = Math.atan2(-s.dx, -s.dz); FOOT.camYaw = FOOT.yaw; }
  // the family down here is as scared as when you left them
  if (st.disturbed) for (const p of ROOM.people) if (p.role !== 'guard') p.cower = true;
  popup('Downstairs', '');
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
  ROOM.kind = mine ? 'myhome' : 'home'; ROOM.wealth = tier;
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
    loot('watch', tier >= 2 ? 'Rolex' : 'Watch', tier >= 2 ? 2500 : 80, tier >= 2 ? 9000 : 400, w, rx0 + 1.0, zp + 1.3);
    loot('jewels', 'Jewellery', 150 * (tier + 1), 900 * (tier + 1), j, rx0 + 1.0, zp + 1.9);
    ixBox(0.6, 2.2, 1.6, wood, rx1 - 0.32, 1.1, zp + 1.5);
    if (mine) { addSpot(cx + 1.2, z1 - 2.8, 'Bed: sleep (heal, lie low)', homeSleep); addSpot(rx1 - 1.2, zp + 1.5, 'Wardrobe: change clothes', () => openWardrobe({ fromGame: true })); }
  } else if (type === 'bath') {
    ixBox(Math.min(1.7, rx1 - rx0 - 0.4), 0.55, 0.8, '#f4f4f2', cx, 0.28, z1 - 0.45);
    roomAdd(new THREE.PlaneGeometry(Math.min(1.5, rx1 - rx0 - 0.6), 0.6).rotateX(-Math.PI / 2), ixGlowMat('#9ad4e8'), cx, 0.5, z1 - 0.45);
    ixBox(0.4, 0.42, 0.6, '#f4f4f2', rx0 + 0.35, 0.21, zp + 1.4); ixBox(0.4, 0.4, 0.18, '#f4f4f2', rx0 + 0.2, 0.62, zp + 1.4, false);
    ixBox(0.5, 0.85, 1.1, wood, rx1 - 0.3, 0.43, zp + 1.6); ixBox(0.52, 0.04, 0.5, '#f4f4f2', rx1 - 0.3, 0.88, zp + 1.6, false, 0.5);
    roomAdd(new THREE.PlaneGeometry(1.0, 0.8), ixGlowMat('#c8d8e0'), rx1 - 0.03, 1.6, zp + 1.6).rotation.y = -Math.PI / 2;
    roomAdd(new THREE.PlaneGeometry(0.9, 0.6).rotateX(-Math.PI / 2), roomMat(P(['#3a6a9a', '#e8e4dc', '#8a3a4a']), 0.3), cx, 0.012, z1 - 1.3);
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
    const lap = roomAdd(new THREE.PlaneGeometry(0.34, 0.22), ixGlowMat('#9ac8ff'), cx, 0.9, z1 - 0.6); lap.rotation.x = -0.25;
    ixCyl(0.25, 0.25, 0.5, '#2a2a2e', cx, 0.25, z1 - 1.2, false);
    ixBox(0.4, 2.0, 1.6, wood, rx0 + 0.25, 1.0, zp + 1.5);
    for (let i = 0; i < 30; i++) ixBox(0.2, 0.25, 0.05 + r() * 0.04, P(['#8a2a2a', '#2a4a6a', '#2a5a3a', '#c8a040', '#e8e4dc']), rx0 + 0.3, 0.3 + Math.floor(i / 10) * 0.6, zp + 0.9 + (i % 10) * 0.12, false, 0.4);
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
