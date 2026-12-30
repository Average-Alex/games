// Wheelie City — transit you actually use: trains with doors, seats and windows on the real lines, stations with a
// street-level hall, fare gates and an escalator up to the platform (or down to it underground), and riding inside.
'use strict';

// ---------------------------------------------------------------- trains
const CAR_LEN = 17.2, CAR_GAP = 0.6, CAR_PITCH = CAR_LEN + CAR_GAP;
const LIVERY = {
  van: { body: '#f2f4f5', band: '#0057b8', band2: '#ffd200', seat: '#24529b', pole: '#d8dcdf', cars: 4, v: 22, card: 'Compass Card' },
  la: { body: '#c9ccd0', band: '#c9a227', band2: '#0072bc', seat: '#3a4a6a', pole: '#c9a227', cars: 3, v: 20, card: 'TAP card' },
  vegas: { body: '#2b6cb0', band: '#f2f2f2', band2: '#ffcc00', seat: '#2a3a7a', pole: '#d8dcdf', cars: 4, v: 18, card: 'Monorail pass' },
  miami: { body: '#d9dcdf', band: '#f47b20', band2: '#2a9d4a', seat: '#3a6a4a', pole: '#d8dcdf', cars: 4, v: 20, card: 'EASY Card' },
  nyc: { body: '#b8bcc0', band: '#2a2d33', band2: '#e04040', seat: '#6a7480', pole: '#d8dcdf', cars: 6, v: 17, card: 'OMNY' },
};
const trains = [];
const trainHalf = (t) => (t.cars.length - 1) * CAR_PITCH / 2;
// Trains stop with their middle at the station, so every car is beside the platform
const stopAt = (t, st) => clamp(st.s + t.dir * trainHalf(t), 5, MAP.lines[t.line].len - 5);
// Door centres along a car (local z) and the size of the opening
const DOOR_Z = [-4.3, 4.3], DOOR_W = 1.4, DOOR_TOP = 2.95, FLOOR_Y = 1.0;

// (what a car looks like, and the people in it: trains.js)
const trainMats = {};
// far off, a car is one piece (and its windows another): no inside, no small parts
function farCar(parts, tiny) {          // [geometry, z, turned round]
  const P = [], N = [], K = [];
  for (const [src, z, back] of parts) {
    const g = src.index ? src.toNonIndexed() : src, p = g.attributes.position.array, n = g.attributes.normal.array, k = g.attributes.color && g.attributes.color.array, s = back ? -1 : 1;
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]; if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < tiny * 2) continue;
      for (let j = i; j < i + 9; j += 3) { P.push(p[j] * s, p[j + 1], p[j + 2] * s + z); N.push(n[j] * s, n[j + 1], n[j + 2] * s); K.push(...(k ? [k[j], k[j + 1], k[j + 2]] : [1, 1, 1])); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeBoundingSphere(); return g;
}
const TRAIN_FAR = 150;
function buildTrains() {
  for (const t of trains) scene.remove(t.g);
  trains.length = 0;
  const L = LIVERY[cityKey] || LIVERY.van, geo = carGeometry(L);
  trainMats.shell = surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.45 }), 'hull', { own: 1, dust: 0.25, scr: 0.25 });
  trainMats.glass = new THREE.MeshStandardMaterial({ color: '#1c2a33', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  trainMats.inside = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#c4c6c9', roughness: 0.55, emissive: '#2b2e34', envMapIntensity: 0.2 });   // (moulded plastic, evenly lit by the strips in the ceiling)
  trainMats.lights = new THREE.MeshBasicMaterial({ vertexColors: true }); trainMats.lamps = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1, 1, 1).multiplyScalar(composer ? 3 : 1), toneMapped: false });
  trainMats.screen = shiny(new THREE.MeshStandardMaterial({ color: '#0b1014', roughness: 0.05, metalness: 0.5, envMapIntensity: 1.4 }));
  const farOf = {}, farParts = (a, z) => { const q = a + '|' + z, E = CAR_LEN / 2; return farOf[q] || (farOf[q] = farCar([[geo.shell, 0], [geo.minus, 0], [geo.plus, 0], [a ? geo.nose : geo.end, E], [z ? geo.nose : geo.end, -E, true]], 0.004)); };
  const farPane = farCar([[geo.glass, 0], [geo.minusG, 0], [geo.plusG, 0]], 0.004), farScreen = [farCar([[geo.screen, CAR_LEN / 2]], 0), farCar([[geo.screen, -CAR_LEN / 2, true]], 0)];
  trainMats.pane = new THREE.MeshStandardMaterial({ color: '#2a3238', roughness: 0.08, metalness: 0.4, emissive: '#15171a', side: THREE.DoubleSide });
  for (let k = 0; k < 6; k++) {
    const g = new THREE.Group(), cars = [];
    for (let c = 0; c < L.cars; c++) {
      const cg = new THREE.Group();
      const shell = new THREE.Mesh(geo.shell, trainMats.shell); shell.castShadow = true; cg.add(shell);
      const ins = new THREE.Mesh(geo.inside, trainMats.inside); cg.add(ins);
      cg.add(new THREE.Mesh(geo.lights, trainMats.lights));
      const gl = new THREE.Mesh(geo.glass, trainMats.glass); gl.renderOrder = 2; cg.add(gl);
      const minus = new THREE.Mesh(geo.minus, trainMats.shell), plus = new THREE.Mesh(geo.plus, trainMats.shell); cg.add(minus, plus);
      for (const [q, m] of [[geo.minusG, minus], [geo.plusG, plus]]) { const w = new THREE.Mesh(q, trainMats.glass); w.renderOrder = 2; m.add(w); }
      cg.userData = { minus, plus, open: 0 };
      // a cab at each end of the train, bellows between the cars (white lamps lead, red ones trail)
      for (const e of [1, -1]) {
        const cab = (e > 0 && c === 0) || (e < 0 && c === L.cars - 1), q = new THREE.Group(); q.position.z = e * CAR_LEN / 2; if (e < 0) q.rotation.y = Math.PI; cg.add(q);
        if (!cab) { q.add(new THREE.Mesh(geo.end, trainMats.shell)); continue; }
        const n = new THREE.Mesh(geo.nose, trainMats.shell); n.castShadow = true; q.add(n, new THREE.Mesh(geo.screen, trainMats.screen), new THREE.Mesh(e > 0 ? geo.lampF : geo.lampR, trainMats.lamps));
      }
      // (the lamps stay as they are)
      const near = cg.children.filter((o) => o.isMesh); for (const q of cg.children) if (!q.isMesh) for (const o of q.children) if (o.material !== trainMats.lamps) near.push(o);
      const far = [new THREE.Mesh(farParts(c === 0, c === L.cars - 1), trainMats.shell), new THREE.Mesh(farPane, trainMats.pane)]; if (c === 0) far.push(new THREE.Mesh(farScreen[0], trainMats.screen)); if (c === L.cars - 1) far.push(new THREE.Mesh(farScreen[1], trainMats.screen));
      far[0].castShadow = true; for (const o of far) { o.visible = false; cg.add(o); } cg.userData.nearSet = near; cg.userData.farSet = far; cg.userData.isFar = false;
      g.add(cg); cars.push(cg);
    }
    g.visible = false; g.userData.liftKids = true; g.userData.tilt = true; for (const c of cars) c.userData.railLen = CAR_LEN; scene.add(g);      // (each car onto the hills where it is: terrain.js)
    trains.push({ g, cars, on: false, line: -1, s: 0, dir: 1, v: 0, dwell: 0, nextSt: null, mine: false, hold: false });
  }
}
const TP = { px: 0, pz: 0, h: 0, dx: 0, dz: 1 };
function placeTrain(t) {
  const ln = MAP.lines[t.line];
  for (let c = 0; c < t.cars.length; c++) {
    const sc = t.s - t.dir * c * CAR_PITCH;
    linePoint(ln, sc, TP);
    // aim along the chord from the car's rear to its front so it follows curves
    const f = linePoint(ln, sc + t.dir * CAR_LEN / 2, {}), b = linePoint(ln, sc - t.dir * CAR_LEN / 2, {});
    const cg = t.cars[c];
    // (turned first, then tipped along its own length; the slope of the ground itself is added in terrain.js)
    cg.position.set((f.px + b.px) / 2, Math.max((f.h + b.h) / 2, TP.h - 0.1) + 0.05, (f.pz + b.pz) / 2);
    { const u = cg.userData, D = Math.hypot(cg.position.x - camera.position.x, cg.position.z - camera.position.z), far = D > TRAIN_FAR + (u.isFar ? 0 : 12); if (far !== u.isFar) { u.isFar = far; for (const o of u.nearSet) o.visible = !far; for (const o of u.farSet) o.visible = far; } }
    cg.rotation.set(-Math.atan2(f.h - b.h, CAR_LEN), Math.atan2(f.px - b.px, f.pz - b.pz), 0, 'YXZ');
  }
  linePoint(ln, t.s, TP); t.x = TP.px; t.z = TP.pz; t.h = TP.h;
}
// Doors slide open about a second after the train stops and close a couple of seconds before it leaves
function updateDoors(t, d) {
  const want = t.atSt && t.dwell > 0 && (t.hold || t.dwell > 2) && t.stopT > 0.9 ? 1 : 0;
  for (const cg of t.cars) {
    const u = cg.userData;
    const was = u.open;
    u.open = want ? Math.min(1, u.open + d * 1.4) : Math.max(0, u.open - d * 1.2);
    if (u.open !== was) { u.minus.position.z = -u.open * (DOOR_W / 2 - 0.04); u.plus.position.z = u.open * (DOOR_W / 2 - 0.04); }
  }
  if (t.mine && want && !t.chimed) { t.chimed = true; sfx.chime(); }
  if (!want) t.chimed = false;
}
// Next station ahead of the train in its direction of travel
function nextStation(t) {
  const st = MAP.lines[t.line].stations;
  return t.dir > 0 ? st.find((s) => stopAt(t, s) > t.s + 1) : [...st].reverse().find((s) => stopAt(t, s) < t.s - 1);
}
function updateTrains(d) {
  if (!MAP || !MAP.lines.length) { TRK.on = TRK.hid = false; return; }
  trackStep(d);          // (are you on the rails yourself? tracks.js)
  const L = LIVERY[cityKey] || LIVERY.van;
  // keep a train running on each line that passes near you
  for (const ln of MAP.lines) {
    if (trains.some((t) => t.on && t.line === ln.id)) continue;
    let near = 1e9; for (let i = 0; i < ln.xs.length; i += 3) near = Math.min(near, Math.hypot(ln.xs[i] - S.x, ln.zs[i] - S.z));
    if (near > 700) continue;
    const t = trains.find((x) => !x.on); if (!t) break;
    // start it a little way off so you see it pull in
    let s0 = 0, bd = 1e9; for (let i = 0; i < ln.xs.length; i++) { const dd = Math.hypot(ln.xs[i] - S.x, ln.zs[i] - S.z); if (dd < bd) { bd = dd; s0 = ln.cs[i]; } }
    const dir = Math.random() < 0.5 ? 1 : -1;
    Object.assign(t, { on: true, line: ln.id, dir, s: clamp(s0 - dir * (300 + Math.random() * 300), 40, ln.len - 40), v: L.v * 0.8, dwell: 0, mine: false, hold: false, atSt: null, nextSt: null });
    t.g.visible = true;
  }
  for (const t of trains) {
    if (!t.on) continue;
    const ln = MAP.lines[t.line];
    if (!t.mine && Math.hypot(t.x - S.x, t.z - S.z) > 1100) { t.on = false; t.g.visible = false; continue; }
    // somebody on the line: it sounds its horn and brakes, and once it has stopped it backs away. Right behind it, it gets going
    const gap = t.mine ? null : trackAhead(t);
    if (t.dwell > 0) {
      if (gap !== null && gap < 40 && gap > -150) t.dwell = Math.min(t.dwell, 0.5);
      t.stopT = (t.stopT || 0) + d;
      if (!t.hold) { t.dwell -= d; if (t.dwell <= 0) t.nextSt = null; }
      updateDoors(t, d); placeTrain(t); continue;
    }
    t.stopT = 0;
    if (t.nextSt && t.dir * (stopAt(t, t.nextSt) - t.s) < -1) t.nextSt = null;     // went past it (teleport or line change)
    // the train you called runs straight to your station
    if (!t.nextSt) t.nextSt = t.call && t.dir * (stopAt(t, t.call) - t.s) > 0 ? t.call : nextStation(t);
    const ns = t.nextSt;
    let target = L.v;
    if (ns) {
      const rem = Math.abs(stopAt(t, ns) - t.s);
      target = Math.min(target, Math.sqrt(2 * 1.1 * Math.max(0, rem - 1)) + 0.3);
      if (rem < 1.2) { t.s = stopAt(t, ns); t.v = 0; t.dwell = t.mine ? 9 : 12; t.atSt = ns; t.nextSt = null; placeTrain(t); continue; }
    }
    const blocked = gap !== null && gap > 0 && gap < 170;
    if (blocked) {
      target = Math.min(target, Math.sqrt(2 * 2.6 * Math.max(0, gap - CAR_LEN / 2 - 9))); if (TRK.hornT <= 0 && gap < 130) { TRK.hornT = 2.6; sfx.horn({ x: t.x, z: t.z }); }
      t.waitT = t.v < 0.6 && gap < 50 ? (t.waitT || 0) + d : 0; if (t.waitT > 1.2) { backTrain(t); continue; }
    }
    // end of the line: reverse
    if (!ns && ((t.dir > 0 && t.s > ln.len - 30) || (t.dir < 0 && t.s < 30))) { t.dir = -t.dir; t.v = 0; t.dwell = 8; t.nextSt = null; t.atSt = null; }
    t.v += clamp(target - t.v, (blocked ? -3.4 : -1.4) * d, 1.0 * d);
    t.s = clamp(t.s + t.v * t.dir * d, 0, ln.len);
    t.atSt = null;
    updateDoors(t, d);
    placeTrain(t);
    trainHitsYou(t);          // at a level crossing, or up on its own tracks, on a bike or in a car (tracks.js)
  }
}

// ---------------------------------------------------------------- stations
// Each station is laid out in its own frame: u along the track (direction of increasing distance), v across it towards
// the platform. The platform runs beside the track; an escalator lane outside it climbs (or drops) from the street hall,
// where the fare gates are, to a landing at platform level.
const PLAT_V0 = 1.9, PLAT_V1 = 5.5, PLAT_LEN = 76, LANE_V0 = 7.9, LANE_V1 = 9.2, ESC_V = (LANE_V0 + LANE_V1) / 2, HALL_V0 = 6.2, HALL_V1 = 11.4, GATE_LANE_V = 8.0;
const GATE_V = [6.5, 7.4, 8.6, 9.8, 11.0];
function stationFrame(st, su) {
  const ln = MAP.lines[st.line], P = linePoint(ln, st.s, {});
  const ux = P.dx, uz = P.dz, vx = -P.dz, vz = P.dx, h = P.h, yP = h + FLOOR_Y, flat = Math.abs(yP) < 2.2;
  const W = (u, v, y) => new THREE.Vector3(P.px + ux * u + vx * v, y, P.pz + uz * u + vz * v);
  // su: which way along the track the escalator and street hall go (+1 or -1). Chosen once per station: the way with
  // fewer streets and buildings in the hall's footprint.
  if (su === undefined) {
    if (st._su === undefined) {
      const score = (k) => { let n = 0; for (let u = 12; u <= 48; u += 4) for (let v = HALL_V0; v <= HALL_V1; v += 1.3) { const p = W(-k * u, v, 0); if (buildingAt(p.x, p.z, 0) >= 0) n += 2; else { const q = roadQuery(p.x, p.z, 10, drivable, RQB); if (q.e >= 0 && q.in) n++; } } return n; };
      st._su = score(-1) < score(1) ? -1 : 1;
    }
    su = st._su;
  }
  const run = flat ? 8 : Math.abs(yP) * 1.73;          // escalators climb at 30 degrees; a short ramp at ground-level stations
  const eTop = -12 * su, eBot = eTop - su * run, hallEnd = eBot - su * 1.5, gateU = hallEnd - su * 7, hallStart = hallEnd - su * 15;
  // height of the escalator floor at u
  const escY = (u) => yP * clamp((u - eBot) * su / run, 0, 1);
  return { st, P, su, ux, uz, vx, vz, h, yP, flat, under: h < -1, run, eTop, eBot, hallEnd, gateU, hallStart, W, escY, ang: Math.atan2(ux, uz) };
}
const stationKey = (st) => `${st.line}|${st.name}`;
const STATION_GATES = new Map();      // station key -> the paddles of the lane you walk through, while its tile is loaded

// Built with the station's tile. Group-local coordinates: z = u, x = -v (the group is turned to face along the track).
function buildStationHall(st, g, disp, lineObs) {
  const F = stationFrame(st), grp = new THREE.Group();
  grp.position.set(F.P.px, 0, F.P.pz); grp.rotation.y = F.ang; g.add(grp);
  const meshes = { floor: new GeoBuf(true), metal: new GeoBuf(true), glass: new GeoBuf(), roof: new GeoBuf(true), steps: new GeoBuf(true), dark: new GeoBuf(true) };
  const C_ = (hex) => new THREE.Color(hex);
  const colFloor = C_('#b9b6ae'), colMetal = C_('#9aa1a8'), colDark = C_('#24272b'), colRoof = C_('#d8dbdf'), colStep = C_('#5b6066'), colBlue = C_('#1f5fbf'), colYel = C_('#ffd200');
  // axis-aligned box in group space from u0..u1, v0..v1, y0..y1
  const boxUV = (gb, u0, u1, v0, v1, y0, y1, col) => {
    const x0 = -v1, x1 = -v0;
    gb.flat(x0, u0, x1, u0, x1, u1, x0, u1, y1, col, 0);
    gb.flat(x0, u1, x1, u1, x1, u0, x0, u0, y0, col, 0);
    gb.wall(x0, u0, x1, u0, y0, y1, 0, -1, col); gb.wall(x1, u1, x0, u1, y0, y1, 0, 1, col);
    gb.wall(x1, u0, x1, u1, y0, y1, 1, 0, col); gb.wall(x0, u1, x0, u0, y0, y1, -1, 0, col);
  };
  // a slab that slopes along u: top surface from (u0, ya) to (u1, yb), thickness th, across v0..v1
  const slope = (gb, u0, u1, v0, v1, ya, yb, th, col) => {
    const x0 = -v1, x1 = -v0;
    gb.v(x0, ya, u0, 0, 1, 0, col); gb.v(x1, yb, u1, 0, 1, 0, col); gb.v(x1, ya, u0, 0, 1, 0, col);
    gb.v(x0, ya, u0, 0, 1, 0, col); gb.v(x0, yb, u1, 0, 1, 0, col); gb.v(x1, yb, u1, 0, 1, 0, col);
    gb.v(x0, ya - th, u0, 0, -1, 0, col); gb.v(x1, ya - th, u0, 0, -1, 0, col); gb.v(x1, yb - th, u1, 0, -1, 0, col);
    gb.v(x0, ya - th, u0, 0, -1, 0, col); gb.v(x1, yb - th, u1, 0, -1, 0, col); gb.v(x0, yb - th, u1, 0, -1, 0, col);
  };
  // sloped side wall at v from (u0, ya0..ya1) to (u1, yb0..yb1)
  const sideWall = (gb, v, u0, u1, ya0, ya1, yb0, yb1, col) => {
    const x = -v;
    gb.v(x, ya0, u0, 1, 0, 0, col); gb.v(x, yb0, u1, 1, 0, 0, col); gb.v(x, yb1, u1, 1, 0, 0, col);
    gb.v(x, ya0, u0, 1, 0, 0, col); gb.v(x, yb1, u1, 1, 0, 0, col); gb.v(x, ya1, u0, 1, 0, 0, col);
  };

  // street hall: floor, glass side walls on posts, roof, and a sign over the entrance
  const { hallStart: h0, hallEnd: h1, eBot, eTop, yP, run, su } = F;
  boxUV(meshes.floor, h0, eBot + su * 0.2, HALL_V0, HALL_V1, -0.05, 0.03, colFloor);
  const roofEnd = F.under ? eBot + su * 3 : h1;
  boxUV(meshes.roof, h0 - su, roofEnd, HALL_V0 - 0.4, HALL_V1 + 0.4, 3.4, 3.65, colRoof);
  for (const v of [HALL_V0, HALL_V1]) {
    const nP = Math.max(1, Math.round(Math.abs(roofEnd - h0) / 3.5));
    for (let k = 0; k <= nP; k++) { const u = h0 + (roofEnd - h0) * k / nP; boxUV(meshes.metal, u - 0.07, u + 0.07, v - 0.07, v + 0.07, 0, 3.4, colMetal); }
    boxUV(meshes.glass, h0, roofEnd, v - 0.02, v + 0.02, 0.05, 3.35, null);
    // (no hitbox: the hall can stand across a sidewalk, and see-through glass you snag on reads as an invisible wall)
  }
  boxUV(meshes.dark, h0 - su * 1.05, h0 - su * 0.95, HALL_V0 - 0.4, HALL_V1 + 0.4, 3.0, 3.4, colBlue);
  // fare gates: cabinets with a blue light on top; the paddles of the walk-through lane swing open when you tap
  for (const v of GATE_V) { boxUV(meshes.metal, F.gateU - 0.75, F.gateU + 0.75, v - 0.14, v + 0.14, 0, 1.02, C_('#c9ced3')); boxUV(meshes.dark, F.gateU - 0.6, F.gateU + 0.6, v - 0.1, v + 0.1, 1.02, 1.06, colBlue); boxUV(meshes.dark, F.gateU - su * 0.6, F.gateU - su * 0.55, v - 0.08, v + 0.08, 0.8, 1.0, colYel); }
  const paddleMat = new THREE.MeshStandardMaterial({ color: '#bfe0f0', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide }); disp.push(paddleMat);
  const padGeo = new THREE.BoxGeometry(0.5, 0.75, 0.03).translate(0.25, 0.85, 0); disp.push(padGeo);
  const pads = [];
  for (let k = 0; k < GATE_V.length - 1; k++) {
    const vA = GATE_V[k] + 0.14, vB = GATE_V[k + 1] - 0.14, mine = Math.abs((vA + vB) / 2 - GATE_LANE_V) < 0.3;
    for (const [v, sgn] of [[vA, -1], [vB, 1]]) {
      // hinge on the cabinet face; the panel reaches into the lane
      const piv = new THREE.Group(); piv.position.set(-v, 0, F.gateU); piv.rotation.y = sgn > 0 ? 0 : Math.PI;
      const m = new THREE.Mesh(padGeo, paddleMat); m.scale.x = (vB - vA) / 2 / 0.5; piv.add(m); grp.add(piv);
      if (mine) pads.push({ piv, closed: piv.rotation.y, sgn });
    }
  }
  STATION_GATES.set(stationKey(st), { pads, open: 0, want: 0 });

  // escalator (or a ramp at ground-level stations): steps, sloped truss sides, handrails on glass balustrades
  if (F.flat) slope(meshes.floor, eBot, eTop, LANE_V0, LANE_V1, 0.03, yP, 0.3, colFloor);
  else {
    const n = Math.ceil(run / 0.4), dy = yP / n, du = su * run / n;
    for (let k = 0; k < n; k++) {
      const ua = eBot + k * du, ub = ua + du, y = (k + 1) * dy;
      boxUV(meshes.steps, ua, ub, LANE_V0 + 0.12, LANE_V1 - 0.12, Math.min(y, y - dy) - 0.02, Math.max(y, y - dy), colStep);
    }
    for (const v of [LANE_V0, LANE_V1]) {
      sideWall(meshes.metal, v, eBot, eTop, -0.6, 0.15, yP - 0.6, yP + 0.15, colMetal);
      sideWall(meshes.glass, v, eBot, eTop, 0.15, 1.0, yP + 0.15, yP + 1.0, null);
      slope(meshes.dark, eBot - su * 0.4, eTop + su * 0.4, v - 0.05, v + 0.05, 1.05, yP + 1.05, 0.08, colDark);    // handrail
    }
    if (!F.under) {
      // the escalator truss underneath, on two legs
      slope(meshes.metal, eBot, eTop, LANE_V0, LANE_V1, -0.1, yP - 0.1, 0.8, colMetal);
      for (const f of [0.35, 0.75]) { const u = eBot + su * run * f; boxUV(meshes.metal, u - 0.25, u + 0.25, ESC_V - 0.25, ESC_V + 0.25, 0, F.escY(u) - 0.9, colMetal); }
      const a = F.W(eBot, LANE_V0, 0), b = F.W(eBot + su * run * 0.45, LANE_V0, 0), c = F.W(eBot, LANE_V1, 0), dd = F.W(eBot + su * run * 0.45, LANE_V1, 0);
      lineObs.push([a.x, a.z, b.x, b.z, 'Hit the escalator', 0.2], [c.x, c.z, dd.x, dd.z, 'Hit the escalator', 0.2]);
    }
  }
  // landing at platform level joining the escalator to the platform, with a railing round its outer edge
  boxUV(meshes.floor, eTop - su * 0.2, eTop + su * 4.5, PLAT_V1 - 0.1, LANE_V1, yP - 0.6, yP, colFloor);
  if (!F.under) boxUV(meshes.metal, eTop + su * 4.4, eTop + su * 4.5, PLAT_V1, LANE_V1, yP, yP + 1.05, colMetal);
  if (!F.under) boxUV(meshes.metal, eTop - su * 0.2, eTop + su * 4.5, LANE_V1 - 0.05, LANE_V1 + 0.05, yP, yP + 1.05, colMetal);

  // underground: a shaft round the escalator (walls and a sloping ceiling), and the station box's roof over the lane
  if (F.under) {
    const shaft = new GeoBuf(true), colT = C_('#4a4d52');
    for (const v of [LANE_V0 - 0.05, LANE_V1 + 0.05]) sideWall(shaft, v, eBot, eTop, -0.7, 3.1, yP - 0.7, yP + 3.1, colT);
    slope(shaft, eBot, eTop, LANE_V0 - 0.05, LANE_V1 + 0.05, 3.15, yP + 3.15, 0.1, colT);
    const cTop = F.h + 5.4;
    boxUV(shaft, eTop - 0.05, eTop + 0.05, LANE_V0, LANE_V1, yP + 3.1, cTop, colT);
    boxUV(shaft, -45, Math.min(eBot, eTop), LANE_V0 - 0.05, LANE_V1 + 0.05, cTop - 0.1, cTop, colT);
    boxUV(shaft, Math.max(eBot, eTop), 45, LANE_V0 - 0.05, LANE_V1 + 0.05, cTop - 0.1, cTop, colT);
    // strip lights down the shaft ceiling
    const lamp = new GeoBuf(); slope(lamp, eBot + su * 0.5, eTop - su * 0.5, ESC_V - 0.12, ESC_V + 0.12, 3.03, yP + 3.03, 0.02, null);
    const lm = new THREE.Mesh(lamp.build(), MM.tunnelLamp); grp.add(lm); disp.push(lm.geometry);
    const sm = new THREE.Mesh(shaft.build(), MM.tunnel); grp.add(sm); disp.push(sm.geometry);
  }
  if (!MM.hallGlass) MM.hallGlass = new THREE.MeshLambertMaterial({ color: '#5a8aa8', transparent: true, opacity: 0.55, side: THREE.DoubleSide });   // (tinted: you can see it's there)
  const mats = { floor: MM.stationFloor, metal: MM.stationMetal, glass: MM.hallGlass, roof: MM.stationFloor, steps: MM.stationMetal, dark: MM.stationDark };
  for (const [k, gb] of Object.entries(meshes)) {
    if (gb.empty) continue;
    const me = new THREE.Mesh(gb.build(), mats[k]); me.receiveShadow = true; if (k !== 'glass') me.castShadow = k !== 'floor'; grp.add(me); disp.push(me.geometry);
  }
  // name board over the entrance
  const tex = shopSignTexture(`${TRANSIT[cityKey] || 'Transit'} · ${st.name}`, '#0d3b8c'), sm = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(HALL_V1 - HALL_V0 + 0.6, 0.38), sm);
  sign.position.set(-(HALL_V0 + HALL_V1) / 2, 3.2, h0 - su * 1.07); sign.rotation.y = su > 0 ? Math.PI : 0; grp.add(sign); disp.push(tex, sm, sign.geometry);

  stationPylon(F, grp, h0, su);          // (tracks.js)

  // the platform itself: a screen along its back edge (glass up top, a tiled wall underground) with the station's name
  // on it every 18 m, strip lights overhead, and benches
  const lo = Math.min(eTop - su * 0.2, eTop + su * 4.5), hi = Math.max(eTop - su * 0.2, eTop + su * 4.5), half = PLAT_LEN / 2 - 1;
  const nameTex = shopSignTexture(st.name, '#0d3b8c'), nameMat = new THREE.MeshBasicMaterial({ map: nameTex, side: THREE.DoubleSide }), nameGeo = new THREE.PlaneGeometry(3.2, 0.6);
  disp.push(nameTex, nameMat, nameGeo);
  const back = new GeoBuf(true), lamps = new GeoBuf(), glass2 = new GeoBuf(), colWall = C_(F.under ? '#c9ccc4' : '#9aa1a8');
  for (const [u0, u1] of [[-half, lo], [hi, half]]) {
    if (u1 - u0 < 1) continue;
    if (F.under) boxUV(back, u0, u1, PLAT_V1 - 0.02, PLAT_V1 + 0.08, yP - 0.2, F.h + 5.4, colWall);
    else {
      boxUV(back, u0, u1, PLAT_V1 - 0.08, PLAT_V1, yP, yP + 0.25, colWall);
      boxUV(glass2, u0, u1, PLAT_V1 - 0.06, PLAT_V1 - 0.02, yP + 0.25, yP + 2.3, null);
      boxUV(back, u0, u1, PLAT_V1 - 0.08, PLAT_V1, yP + 2.3, yP + 2.42, colWall);
    }
  }
  for (let u = -30; u <= 30; u += 18) {
    if (u > lo - 2 && u < hi + 2) continue;
    const n1 = new THREE.Mesh(nameGeo, nameMat); n1.position.set(-(PLAT_V1 - 0.12), yP + 1.7, u); n1.rotation.y = Math.PI / 2; grp.add(n1);
    if (F.under) { const n2 = new THREE.Mesh(nameGeo, nameMat); n2.position.set(2.5, yP + 1.7, u + 9); n2.rotation.y = -Math.PI / 2; grp.add(n2); }
    boxUV(back, u + 5, u + 7.4, 4.85, 5.3, yP, yP + 0.45, C_('#5d6670'));      // bench
  }
  const lampY = F.under ? F.h + 5.3 : yP + 4.1;
  boxUV(lamps, -half, half, 3.55, 3.85, lampY - 0.04, lampY, null);
  if (!back.empty) { const me = new THREE.Mesh(back.build(), MM.stationFloor); me.receiveShadow = true; grp.add(me); disp.push(me.geometry); }
  const lm2 = new THREE.Mesh(lamps.build(), MM.tunnelLamp); grp.add(lm2); disp.push(lm2.geometry);
  if (!glass2.empty) { const gm = new THREE.Mesh(glass2.build(), MM.glass); grp.add(gm); disp.push(gm.geometry); }
}

// ---------------------------------------------------------------- riding: walking through the station, then the train
const RIDE = { on: false, train: null, car: 0, seat: null, view: 'seat', yaw: 0, pitch: 0, near: null, screenT: 0 };
// Walking on a set path through a station (in to the train, or out to the street)
const WALK = { on: false, pts: [], i: 0, f: 0, yaw: 0, pitch: 0, bob: 0, st: null, F: null, dir: 1, stage: '', train: null, lookT: 0 };
function stationNear(x, z, r) {
  let best = null, bd = r;
  for (const ln of MAP.lines) for (const st of ln.stations) {
    const F = stationFrame(st), door = F.W(F.hallStart - 3, GATE_LANE_V, 0);
    const d = Math.min(Math.hypot(st.x - x, st.z - z), Math.hypot(st.px - x, st.pz - z), Math.hypot(door.x - x, door.z - z));
    if (d < bd) { bd = d; best = st; }
  }
  return best;
}
// Ends of the line a station's trains run to: +1 towards the last station, -1 towards the first
function lineEnds(st) {
  const ln = MAP.lines[st.line], first = ln.stations[0], last = ln.stations[ln.stations.length - 1];
  return { plus: st === last || st.s > ln.len - 120 ? null : last, minus: st === first || st.s < 120 ? null : first };
}
const canLeave = (t) => t.atSt && t.dwell > 0 && (t.departed || t.atSt !== t.boardSt) && t.stopT > 1.2;

// The door you use: the one closest to the escalator landing. Returns the car, which door, and its u on the platform.
// (dz is the door's place along its car, in the car's own frame where +z is the front)
function pickDoor(F, dir, cars) {
  let best = null; const target = F.eTop + F.su * 1.5;
  for (let c = 0; c < cars; c++) {
    const uc = dir * ((cars - 1) * CAR_PITCH / 2 - c * CAR_PITCH);
    for (const dz of DOOR_Z) { const u = uc + dir * dz; if (!best || Math.abs(u - target) < Math.abs(best.u - target)) best = { car: c, dz, u }; }
  }
  return best;
}
// A forward-facing window seat by that door, on the given side of the car (local x sign)
// (each one looks down the length of the car, not at the end wall)
const pickSeat = (dz, side) => ({ x: side * 1.04, z: dz < 0 ? -3.0 : 1.4, f: 1 });
const node = (p, tag, extra) => ({ p, tag: tag || '', ...extra });
// Street -> gate -> escalator -> landing -> platform spot by the door
function pathIn(F, door) {
  const y = F.yP, su = F.su;
  return [
    node(F.W(F.hallStart - su * 4, GATE_LANE_V, 0)), node(F.W(F.hallStart + su * 1, GATE_LANE_V, 0)),
    node(F.W(F.gateU - su * 1.1, GATE_LANE_V, 0), 'gate'), node(F.W(F.gateU + su * 1.6, GATE_LANE_V, 0), 'gated'),
    node(F.W(F.eBot - su * 1.2, ESC_V, 0)), node(F.W(F.eBot, ESC_V, 0), 'esc'), node(F.W(F.eTop, ESC_V, y)),
    node(F.W(F.eTop + su * 1.6, ESC_V, y)), node(F.W(F.eTop + su * 1.6, 4.2, y)), node(F.W(door.u, 2.6, y), 'wait'),
  ];
}
// Platform spot by the door -> landing -> escalator -> gate (tap out) -> street
function pathOut(F, u) {
  const y = F.yP, su = F.su;
  return [
    node(F.W(u, 2.6, y), 'off'), node(F.W(F.eTop + su * 1.6, 4.2, y)), node(F.W(F.eTop + su * 1.6, ESC_V, y)), node(F.W(F.eTop, ESC_V, y), 'esc'),
    node(F.W(F.eBot, ESC_V, 0)), node(F.W(F.eBot - su * 1.2, ESC_V, 0)), node(F.W(F.gateU + su * 1.6, GATE_LANE_V, 0), 'gate'),
    node(F.W(F.gateU - su * 1.1, GATE_LANE_V, 0), 'gated'), node(F.W(F.hallStart + su * 1, GATE_LANE_V, 0)), node(F.W(F.hallStart - su * 4, GATE_LANE_V, 0)),
  ];
}
function carWorld(cg, x, y, z) { cg.updateMatrixWorld(true); return cg.localToWorld(new THREE.Vector3(x, y, z)); }

function enterStation(st, dir) {
  const ends = lineEnds(st);
  if (dir > 0 && !ends.plus) dir = -1;
  if (dir < 0 && !ends.minus) dir = 1;
  const F = stationFrame(st), L = LIVERY[cityKey] || LIVERY.van, door = pickDoor(F, dir, L.cars);
  Object.assign(WALK, { on: true, pts: pathIn(F, door), i: 0, f: 0, st, F, dir, door, stage: 'in', train: null, bob: 0 });
  const a = WALK.pts[0].p, b = WALK.pts[1].p; WALK.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); WALK.pitch = -0.05;
  S.riding = true; S.v = 0; S.thr = 0; rig.root.visible = false;
  fillPlatform(F);
  if (W.active) W = { active: false };
  popup(`${st.name} · ${TRANSIT[cityKey] || 'Train'} to ${(dir > 0 ? ends.plus : ends.minus).name}`, 'place');
  if (stars()) popup('Cops can’t follow you in here', 'good');
  camSnap = true;
}
// The train for you: pulls in from up the line and waits with its doors open until you're on
function callTrain(st, dir) {
  const ln = MAP.lines[st.line], L = LIVERY[cityKey] || LIVERY.van;
  let t = trains.find((x) => x.on && x.line === ln.id && !x.mine && x.dir === dir && x.dwell <= 0 && x.dir * (stopAt(x, st) - x.s) > 60 && x.dir * (stopAt(x, st) - x.s) < 500);
  if (!t) {
    t = trains.find((x) => !x.on) || trains.find((x) => !x.mine && Math.hypot(x.x - S.x, x.z - S.z) > 300) || trains[0];
    Object.assign(t, { on: true, line: ln.id, dir, dwell: 0, nextSt: null, atSt: null, v: L.v * 0.7 });
    t.s = clamp(stopAt(t, st) - dir * 150, 5, ln.len - 5);
    t.g.visible = true;
  }
  Object.assign(t, { mine: true, hold: false, call: st, boardSt: st, departed: false });
  placeTrain(t);
  return t;
}
function startTrainRide() {
  const t = WALK.train, cg = t.cars[WALK.door.car];
  RIDE.on = true; RIDE.train = t; RIDE.car = WALK.door.car; RIDE.seat = WALK.seat; RIDE.view = 'seat';
  RIDE.yaw = WALK.seat.x > 0 ? 0.45 : -0.45; RIDE.pitch = -0.06;      // facing forward, turned a little to the window
  WALK.on = false;
  t.hold = false; t.dwell = Math.min(t.dwell, 3.5); t.call = null; t.boardSt = WALK.st; t.departed = false;
  attachScreens(cg); fillCar(cg, WALK.seat);
  camSnap = true;
  if (carPeople && carPeople.children.length) setTimeout(() => RIDE.on && popup('Look at a passenger and press E to rob them', ''), 2500);
}
function leaveTrain() {
  const t = RIDE.train, st = t && t.atSt;
  if (!st || !canLeave(t)) return;
  const F = stationFrame(st), cg = t.cars[RIDE.car], seat = RIDE.seat;
  // the door by your seat, then out across the platform and back to the street
  const dz = seat.z < 0 ? DOOR_Z[0] : DOOR_Z[1];
  const sidePlat = Math.sign(-t.dir) || 1;     // the platform is on this side of the car (local x)
  const seatP = carWorld(cg, seat.x * 0.75, 0, seat.z), aisle = carWorld(cg, 0, 0, dz + (seat.z > dz ? 0.9 : -0.9)), row = carWorld(cg, 0, 0, seat.z), doorIn = carWorld(cg, sidePlat * 0.5, 0, dz), doorOut = carWorld(cg, sidePlat * 1.9, 0, dz);
  const uDoor = (doorOut.x - F.P.px) * F.ux + (doorOut.z - F.P.pz) * F.uz;
  seatP.y = row.y = aisle.y = doorIn.y = F.yP;
  WALK.pts = [node(seatP, 'auto'), node(row, 'auto'), node(aisle, 'auto'), node(doorIn, 'auto'), ...pathOut(F, uDoor)];
  Object.assign(WALK, { on: true, i: 0, f: 0, st, F, dir: t.dir, stage: 'out', train: t, bob: 0 });
  const a = WALK.pts[0].p, b = WALK.pts[1].p; WALK.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); WALK.pitch = -0.05;
  t.hold = true;
  detachScreens(); fillPlatform(F);
  RIDE.on = false; RIDE.train = null;
  popup(st.name, 'place'); camSnap = true;
}
// At a stop: stay on and ride back the other way
function reverseTrain() {
  const t = RIDE.train; if (!t || !t.atSt || t.dwell <= 0) return;
  const ends = lineEnds(t.atSt), dir = -t.dir, to = dir > 0 ? ends.plus : ends.minus;
  if (!to) { popup('End of the line'); return; }
  t.dir = dir; t.nextSt = null; t.dwell = Math.max(t.dwell, 3); t.boardSt = t.atSt; t.departed = false;
  popup(`Now heading to ${to.name}`, 'place'); camSnap = true;
}
// Back on the street with your bike
function finishWalkOut() {
  if (WALK.fromFoot) { WALK.free = { u: F_u(WALK.F, WALK.F.W(WALK.F.hallStart - WALK.F.su * 3, GATE_LANE_V, 0)), v: GATE_LANE_V }; leaveStationOnFoot(); return; }
  const F = WALK.F, p = F.W(F.hallStart - 6, GATE_LANE_V, 0);
  WALK.on = false; S.riding = false; rig.root.visible = true;
  disposePeople(platPeople); platPeople = null;
  if (WALK.train) { WALK.train.hold = false; WALK.train.mine = false; }
  placeOnRoad(p.x, p.z, F.ang + Math.PI, 0, false);
  camSnap = true;
}
// Leave everything (respawn, reset, back to the menu)
function endTransit() {
  if (RIDE.train) { RIDE.train.mine = false; RIDE.train.hold = false; }
  if (WALK.train) { WALK.train.mine = false; WALK.train.hold = false; }
  detachScreens(); disposePeople(carPeople); disposePeople(platPeople); carPeople = platPeople = null;
  RIDE.on = false; RIDE.train = null; WALK.on = false; WALK.train = null;
}

// Other passengers: people seated in your car, a couple standing at the poles, and a few waiting on the platform
function makePerson(seed, pose) {
  const real = transitPerson(seed, pose); if (real) return real;          // (trains.js; the simple shapes below are only for when the people haven't loaded)
  const r = mulberry(seed), skin = pick(r, PED_SKIN), top = pick(r, PED_TOP), legs = pick(r, PED_LEGS), hair = pick(r, PED_HAIR);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  body.add(new THREE.Mesh(mergeColored([[PED.torso, top], [PED.hips, legs], [PED.neck, skin], [PED.head, skin], [PED.hair, hair]]), pedMat));
  const limb = (geo, hand, hex, x, y) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); pv.add(new THREE.Mesh(mergeColored([[geo, hex], [hand, hand === PED.shoe ? '#222' : skin]]), pedMat)); body.add(pv); return pv; };
  const legL = limb(PED.leg, PED.shoe, legs, 0.1, 0.9), legR = limb(PED.leg, PED.shoe, legs, -0.1, 0.9);
  const armL = limb(PED.arm, PED.hand, top, 0.245, 1.5), armR = limb(PED.arm, PED.hand, top, -0.245, 1.5);
  const P = IDLE_ARMS[pose === 'seat' ? pick(r, ['text', 'stand', 'phone', 'stand']) : pose] || IDLE_ARMS.stand;
  armL.rotation.set(P[0], 0, P[1]); armR.rotation.set(P[2], 0, P[3]);
  if (pose === 'seat') { body.position.y = -0.4; legL.rotation.x = legR.rotation.x = -1.45; }
  if (pose === 'hold') armR.rotation.set(-2.9, 0, 0.1);      // holding the overhead rail
  g.scale.setScalar(0.9 + r() * 0.18);
  g.userData.arms = [armL, armR];
  return g;
}
// Robbing a passenger: look at someone near your seat and press E. They hand over their wallet or phone (hands up),
// the car panics, and someone calls it in: you'll have a wanted level when you get off.
const TRAIN_ROB_LINES = ['"Take it, just take it!"', '"Please, I don\'t want any trouble"', '"OK, OK! Here!"', '"Seriously?! On the train?"'];
function passengerInView(group = carPeople, maxD = 3.8) {
  if (!group || (group === carPeople && RIDE.view !== 'seat' && RIDE.view !== 'walk')) return null;
  const dir = camera.getWorldDirection(new THREE.Vector3()), w = new THREE.Vector3();
  let best = null, bd = 0.9;
  for (const p of group.children) {
    if (p.userData.robbed) continue;
    p.getWorldPosition(w); w.y += 0.9; w.sub(camera.position);
    const L = w.length(); if (L > maxD) continue;
    const dot = w.dot(dir) / L; if (dot > bd) { bd = dot; best = p; }
  }
  return best;
}
function robPassenger(p, group = carPeople) {
  p.userData.robbed = true;
  if (p.userData.m) handsUp(p); else { const [aL, aR] = p.userData.arms; aL.rotation.set(-2.8, 0, -0.35); aR.rotation.set(-2.8, 0, 0.35); }    // hands up
  const amt = 15 + Math.floor(Math.random() * 140), what = Math.random() < 0.35 ? 'phone' : 'wallet';
  if (what === 'phone' && typeof takeItem === 'function' && takeItem('Phone', 60 + Math.floor(Math.random() * 160))) popup(pick(Math.random, TRAIN_ROB_LINES), '');
  else { addCash(amt); popup(`Robbed a passenger +$${amt} · ${pick(Math.random, TRAIN_ROB_LINES)}`, 'good'); sfx.cash && sfx.cash(); }
  // the rest of the car: some put their hands up too, and somebody's on the phone to transit police
  for (const q of group.children) if (q !== p && !q.userData.robbed && Math.random() < 0.3) { if (q.userData.m) { handsUp(q); continue; } const [l, r2] = q.userData.arms; l.rotation.set(-2.6, 0, -0.4); r2.rotation.set(-2.6, 0, 0.4); }
  // (somebody in the car makes the call; it takes a few stops' worth of seconds)
  reportCrime(S.x, S.z, 0.9, false, { caller: 'anyone', t: 10, outside: true });
}
function disposePeople(grp) { if (!grp) return; if (grp.parent) grp.parent.remove(grp); for (const p of grp.children.slice()) if (transitPersonDrop(p)) grp.remove(p); grp.traverse((o) => o.geometry && o.geometry.dispose()); }
let carPeople = null, platPeople = null;
function fillCar(cg, mySeat) {
  disposePeople(carPeople); carPeople = new THREE.Group();
  const SEATS = [[-3.0, 1], [-1.4, -1], [1.4, 1], [3.0, -1], [-8.15, 1], [-5.65, -1], [5.65, 1], [8.15, -1]], r = mulberry(Math.floor(Math.random() * 1e6));
  for (const [z, f] of SEATS) for (const s of [-1, 1]) for (const x of [0.6, 1.04]) {
    if (Math.abs(z - mySeat.z) < 0.1 && Math.sign(mySeat.x) === s) continue;      // your seat and the one beside you stay free
    if (r() > 0.32) continue;
    const p = makePerson(Math.floor(r() * 1e6), 'seat'); p.position.set(s * x, FLOOR_Y, z + f * 0.28); p.rotation.y = f > 0 ? 0 : Math.PI; carPeople.add(p);
  }
  for (const z of [-6.6, 0.4, 6.6]) {
    if (r() > 0.6) continue;
    const p = makePerson(Math.floor(r() * 1e6), r() < 0.5 ? 'hold' : 'phone'); p.position.set((r() - 0.5) * 0.6, FLOOR_Y, z); p.rotation.y = r() * TAU; carPeople.add(p);
  }
  cg.add(carPeople);
}
function fillPlatform(F) {
  disposePeople(platPeople); platPeople = new THREE.Group(); platPeople.userData.liftKids = true;
  const n = 4 + Math.floor(Math.random() * 5);
  for (let k = 0; k < n; k++) {
    const u = (Math.random() - 0.5) * 60, v = 2.9 + Math.random() * 1.6;
    if (Math.abs(u - (F.eTop + F.su * 2)) < 4) continue;          // keep the landing clear
    const p = makePerson(Math.floor(Math.random() * 1e6), pick(Math.random, ['phone', 'text', 'stand', 'fold', 'text']));
    const w = F.W(u, v, F.yP); p.position.copy(w);
    p.rotation.y = Math.atan2(-F.vx, -F.vz) + (Math.random() - 0.5) * 1.2;     // facing the track, more or less
    platPeople.add(p);
  }
  scene.add(platPeople);
}

// Next-stop screens above the doors inside your car
let screenMesh = null, screenCv = null, screenTex = null, screenText = '';
function attachScreens(cg) {
  if (!screenMesh) {
    screenCv = document.createElement('canvas'); screenCv.width = 512; screenCv.height = 64;
    screenTex = new THREE.CanvasTexture(screenCv);
    const mat = new THREE.MeshBasicMaterial({ map: screenTex }), geo = new THREE.PlaneGeometry(1.3, 0.16);
    screenMesh = new THREE.Group();
    for (const s of [-1, 1]) for (const dz of DOOR_Z) { const m = new THREE.Mesh(geo, mat); m.position.set(s * 1.2, DOOR_TOP + 0.13, dz); m.rotation.y = -s * Math.PI / 2; screenMesh.add(m); }
  }
  cg.add(screenMesh); screenText = '';
}
function detachScreens() { if (screenMesh && screenMesh.parent) screenMesh.parent.remove(screenMesh); }
function drawScreen(text) {
  if (!screenCv || text === screenText) return;
  screenText = text;
  const g = screenCv.getContext('2d');
  g.fillStyle = '#05070a'; g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#ffb000'; g.font = '700 34px "Chakra Petch", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 34, 496);
  screenTex.needsUpdate = true;
}

// ---------------------------------------------------------------- walking freely (past the gates, and on the train)
// In the station, past the fare gates, you walk where you like: the paid side of the hall, up (or down) the
// escalator, the landing and the whole platform, among the people waiting. Walk into an open train door to get on.
// Back at the gates, E taps out and you walk out to the street. On the train you can stand up (W), walk the aisle and
// the doorways, sit down again (E by a seat), rob anyone, and walk out of an open door at a stop.
const between = (x, a, b) => x >= Math.min(a, b) && x <= Math.max(a, b);
// where the doors of a train standing at this station are along the platform: [{ car, dz, u }] (open ones only)
function openDoorsAt(F, t) {
  if (!t || t.atSt !== F.st || t.dwell <= 0) return [];
  const out = [];
  for (let c = 0; c < t.cars.length; c++) {
    // (where the car really is: at the end of a line the train can't pull up with its middle at the station)
    const cg = t.cars[c], p = cg.position; if ((cg.userData.open || 0) < 0.9) continue;
    const uc = (p.x - F.P.px) * F.ux + (p.z - F.P.pz) * F.uz, k = Math.sin(cg.rotation.y) * F.ux + Math.cos(cg.rotation.y) * F.uz;
    for (const dz of DOOR_Z) { const u = uc + k * dz; if (Math.abs(u) < PLAT_LEN / 2 - 1) out.push({ car: c, dz, u }); }
  }
  return out;
}
// the floor height at (u, v) in the station, or null if that's not somewhere you can stand
function stationFloorY(F, u, v, doors, gateOpen) {
  if (between(u, F.gateU + F.su * 0.9, F.eBot) && v >= HALL_V0 + 0.3 && v <= HALL_V1 - 0.3) return 0;
  // the street end of the hall, and through the gates once they've opened for you
  if (between(u, F.hallStart - F.su * 3, F.gateU - F.su * 0.9) && v >= HALL_V0 + 0.3 && v <= HALL_V1 - 0.3) return 0;
  if (gateOpen && between(u, F.gateU - F.su * 0.95, F.gateU + F.su * 0.95) && v >= HALL_V0 + 0.3 && v <= HALL_V1 - 0.3) return 0;
  if (between(u, F.eBot, F.eTop) && v >= LANE_V0 + 0.2 && v <= LANE_V1 - 0.2) return F.escY(u);
  if (between(u, F.eTop - F.su * 0.2, F.eTop + F.su * 4.3) && v >= PLAT_V1 - 0.1 && v <= LANE_V1 - 0.2) return F.yP;
  // (the landing opens straight onto the platform; everywhere else the screen along its back edge stops you)
  if (Math.abs(u) <= PLAT_LEN / 2 - 1 && v >= PLAT_V0 + 0.25 && v <= PLAT_V1 - (between(u, F.eTop - F.su * 0.2, F.eTop + F.su * 4.3) ? 0 : 0.25)) return F.yP;
  if (doors && v < PLAT_V0 + 0.4 && v > PLAT_V0 - 1.4 && doors.some((dd) => Math.abs(u - dd.u) < DOOR_W / 2)) return F.yP;
  return null;
}
function enterFreeWalk(p) {
  const F = WALK.F, dx = p.x - F.P.px, dz = p.z - F.P.pz;
  // (a moment before E does anything here: the E you tapped in with mustn't tap you straight back out)
  WALK.free = { u: dx * F.ux + dz * F.uz, v: dx * F.vx + dz * F.vz, y: p.y, escDir: F.su, eCd: 1.2 };
  keys.delete('KeyE');
  WALK.stage = 'free';
  if (!platPeople) fillPlatform(F);
  popup('Walk anywhere · E at the gates to tap out · walk into an open train door to get on', '');
}
// the camera's forward and right on the ground, as (u, v) in the station frame
function walkAxes(F, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return { fu: fx * F.ux + fz * F.uz, fv: fx * F.vx + fz * F.vz, ru: rx * F.ux + rz * F.uz, rv: rx * F.vx + rz * F.vz };
}
function freeStationStep(d) {
  const F = WALK.F, W2 = WALK.free, prompt = $('#prompt'), L = LIVERY[cityKey] || LIVERY.van;
  const gate = STATION_GATES.get(stationKey(WALK.st));
  if (gate) { gate.open += clamp(gate.want - gate.open, -d * 2.2, d * 3.2); for (const p of gate.pads) p.piv.rotation.y = p.closed + p.sgn * gate.open * 1.45; }
  // the train: called once you're up on the platform; it waits with its doors open
  const onPlatform = Math.abs(W2.y - F.yP) < 0.3 && W2.v < PLAT_V1;
  if (onPlatform && !WALK.train) WALK.train = callTrain(WALK.st, WALK.dir);
  // (or whichever one is standing here with its doors open: you can get on any train)
  if (onPlatform && !(WALK.train && WALK.train.atSt === WALK.st)) { const here = trains.find((x) => x.on && x.atSt === WALK.st && x.dwell > 1.5 && x.cars[0].userData.open > 0.5); if (here && here !== WALK.train) { if (WALK.train) { WALK.train.mine = WALK.train.hold = false; WALK.train.call = null; } WALK.train = here; here.mine = true; WALK.dir = here.dir; } }
  const t = WALK.train;
  if (t && t.atSt === WALK.st && t.dwell > 0) t.hold = true;
  const doors = openDoorsAt(F, t);
  // walk (Shift to hurry); the escalator carries you the way you're going
  const fw = padAx('KeyW', 'KeyS', -PAD.ly), st = padAx('KeyD', 'KeyA', PAD.lx);
  const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.8 : 1.5, A = walkAxes(F, WALK.yaw);
  let du = (A.fu * fw + A.ru * st) * speed * d, dv = (A.fv * fw + A.rv * st) * speed * d;
  const onEsc = between(W2.u, F.eBot, F.eTop) && W2.v >= LANE_V0 && W2.v <= LANE_V1;
  if (Math.abs(du) > 1e-4 && onEsc) W2.escDir = Math.sign(du);
  if (onEsc) du += W2.escDir * 0.75 * d;
  // the gates: they read your card as you walk up (in or out) and open; they close behind you
  const nearGate = Math.abs(W2.u - F.gateU) < 2.6 && W2.v > HALL_V0 && W2.v < HALL_V1;
  if (gate) { if (nearGate && gate.want < 1) { gate.want = 1; sfx.beep && sfx.beep(); popup((W2.u - F.gateU) * F.su < 0 ? 'Tapped in' : 'Tapped out', 'good'); } else if (!nearGate && gate.want > 0) gate.want = 0; }
  const gateOpen = !gate || gate.open > 0.55;
  const tryMove = (nu, nv) => { const y = stationFloorY(F, nu, nv, doors, gateOpen); if (y === null) return false; W2.u = nu; W2.v = nv; W2.y = y; return true; };
  if (!tryMove(W2.u + du, W2.v + dv)) {
    // (walking at the escalator a bit to one side: you line up with it, instead of standing against its side)
    const end = Math.min(Math.abs(W2.u - F.eBot), Math.abs(W2.u - F.eTop)) < 1.4 || onEsc, toEsc = ESC_V - W2.v; if (end && Math.abs(du) > Math.abs(dv) && Math.abs(toEsc) > 0.05 && tryMove(W2.u, W2.v + clamp(toEsc, -d * 2.4, d * 2.4))) tryMove(W2.u + du, W2.v);
    else if (!tryMove(W2.u + du, W2.v)) tryMove(W2.u, W2.v + dv);
  }
  WALK.bob += (fw || st) ? d * (speed / 1.5) : 0;
  W2.spd = (fw || st) ? speed : 0;
  // out of the street end of the hall: back outside, on foot
  if ((W2.u - F.hallStart) * F.su < -1.2) { leaveStationOnFoot(); prompt.hidden = true; return; }
  // into an open door (or E when you're by one): you're on the train
  const byDoor = onPlatform && W2.v < PLAT_V0 + 1.6 ? doors.reduce((a, b) => { const k = Math.abs(W2.u - b.u); return k < 2.2 && (!a || k < Math.abs(W2.u - a.u)) ? b : a; }, null) : null;
  // walking at the edge near a door steers you through it
  if (byDoor && dv < 0 && W2.v < PLAT_V0 + 0.9) { const off = byDoor.u - W2.u; W2.u += clamp(off, -d * 1.8, d * 1.8); }
  const inDoor = W2.v < PLAT_V0 - 0.5 && byDoor || (byDoor && keys.has('KeyE') && W2.eCd <= 0 ? byDoor : null);
  if (inDoor) keys.delete('KeyE');
  if (inDoor) { boardFree(t, inDoor); prompt.hidden = true; return; }
  // prompts, and E: tap out at the gates, or rob someone waiting
  prompt.hidden = false;
  const victim = passengerInView(platPeople, 2.6);
  const ends = lineEnds(WALK.st), to = (WALK.dir > 0 ? ends.plus : ends.minus) || { name: 'end of the line' };
  let msg = esc(WALK.st.name);
  if (byDoor) msg = `<kbd>E</kbd> or walk in: board the train to <b>${esc(to.name)}</b>`;
  else if (victim) msg = `<kbd>E</kbd> Rob them`;
  else if (!t && W2.v < PLAT_V1 + 0.5 && Math.abs(W2.y - F.yP) < 0.3) msg = `Waiting for the train to <b>${esc(to.name)}</b>`;
  else if (t) msg = t.atSt === WALK.st && t.dwell > 0 ? `Train to <b>${esc(to.name)}</b> · doors open: walk on` : `Train to <b>${esc(to.name)}</b> · ${Math.abs(stopAt(t, WALK.st) - t.s) > 30 ? `arriving in ${Math.max(1, Math.round(Math.abs(stopAt(t, WALK.st) - t.s) / Math.max(4, t.v || 8)))} s` : 'now arriving'}`;
  const other = WALK.dir > 0 ? ends.minus : ends.plus;
  prompt.innerHTML = padHtml(msg + (onPlatform && other ? ` &nbsp; <kbd>F</kbd> other way (${esc(other.name)})` : '') + ` &nbsp; <span style="opacity:.6">WASD walk · Shift run · walk out the hall to leave</span>`);
  if (keys.has('KeyF') && onPlatform && other) { keys.delete('KeyF'); if (WALK.train && WALK.train.atSt !== WALK.st) { WALK.train.mine = false; WALK.train.hold = false; } else if (WALK.train) WALK.train.hold = false; WALK.train = null; WALK.dir = -WALK.dir; popup(`Now waiting for the train to ${other.name}`, 'place'); }
  W2.eCd = Math.max(0, (W2.eCd || 0) - d);
  if (keys.has('KeyE') && W2.eCd <= 0) {
    keys.delete('KeyE');
    if (victim) robPassenger(victim, platPeople);
  }
}
function boardFree(t, door) {
  const cg = t.cars[door.car], side = Math.sign(-t.dir) || 1;
  RIDE.on = true; RIDE.train = t; RIDE.car = door.car; RIDE.view = 'walk';
  RIDE.walk = { x: side * 0.95, z: door.dz }; RIDE.seat = pickSeat(door.dz, side);
  // face into the car
  RIDE.yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2; RIDE.pitch = -0.05;
  WALK.on = false; WALK.free = null;
  t.hold = false; t.dwell = Math.max(Math.min(t.dwell, 6), 4); t.call = null; t.boardSt = WALK.st; t.departed = false; t.mine = true;
  attachScreens(cg); fillCar(cg, { x: 99, z: 99 });
  camSnap = true;
  popup('On the train · walk about, E by a seat to sit, E at someone to rob them', '');
}
// on the train, on your feet: the aisle and the doorways; out of an open door at a stop
const CAR_SEAT_Z = [-8.15, -5.65, -3.0, -1.4, 1.4, 3.0, 5.65, 8.15];
function trainWalkStep(d) {
  const t = RIDE.train, w = RIDE.walk, prompt = $('#prompt');
  const fw = padAx('KeyW', 'KeyS', -PAD.ly), st = padAx('KeyD', 'KeyA', PAD.lx);
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.4 : 1.3) * d;
  const fx = Math.sin(RIDE.yaw), fz = Math.cos(RIDE.yaw), rx = -Math.cos(RIDE.yaw), rz = Math.sin(RIDE.yaw);
  const side = Math.sign(-t.dir) || 1, cg = t.cars[RIDE.car];
  const doorOpen = t.atSt && t.dwell > 0 && (cg.userData.open || 0) > 0.9;
  const ok = (x, z) => {
    if (Math.abs(z) > CAR_LEN / 2 - 0.9) return false;
    if (Math.abs(x) <= 0.42) return true;                                                     // the aisle
    const atDoor = DOOR_Z.some((dz) => Math.abs(z - dz) < DOOR_W / 2 + 0.15);
    if (atDoor && Math.abs(x) <= 1.25) return true;                                          // the doorways
    return atDoor && doorOpen && Math.sign(x) === side && Math.abs(x) <= 2.2;                // out through the door
  };
  const nx = w.x + (fx * fw + rx * st) * sp, nz = w.z + (fz * fw + rz * st) * sp;
  if (ok(nx, nz)) { w.x = nx; w.z = nz; } else if (ok(nx, w.z)) w.x = nx; else if (ok(w.x, nz)) w.z = nz;
  RIDE.bob = (RIDE.bob || 0) + ((fw || st) ? d : 0);
  // stepped out onto the platform
  if (Math.abs(w.x) > 1.6 && t.atSt) { stepOffFree(t); prompt.hidden = true; return; }
  const victim = passengerInView(carPeople, 3);
  const seatZ = CAR_SEAT_Z.reduce((a, b) => Math.abs(b - w.z) < Math.abs(a - w.z) ? b : a), nearSeat = Math.abs(seatZ - w.z) < 0.7 && Math.abs(w.x) < 0.6;
  prompt.hidden = false;
  prompt.innerHTML = padHtml(victim ? '<kbd>E</kbd> Rob them' : doorOpen ? `Doors open at <b>${esc(t.atSt.name)}</b>: walk out` : nearSeat ? '<kbd>E</kbd> Sit down' : 'WASD walk · mouse look');
  if (keys.has('KeyE')) {
    keys.delete('KeyE');
    if (victim) robPassenger(victim);
    else if (nearSeat) {
      // the seat on the side you're facing
      const s = Math.sign(-Math.sin(RIDE.yaw)) || 1;
      RIDE.seat = { x: s * 1.04, z: seatZ, f: 1 }; RIDE.view = 'seat'; RIDE.yaw = s > 0 ? 0.45 : -0.45; camSnap = true;
    }
  }
}
function stepOffFree(t) {
  const st = t.atSt, F = stationFrame(st), cg = t.cars[RIDE.car], side = Math.sign(-t.dir) || 1;
  const p = carWorld(cg, side * 1.9, 0, RIDE.walk.z), dx = p.x - F.P.px, dz = p.z - F.P.pz;
  detachScreens(); disposePeople(carPeople); carPeople = null;
  t.hold = false; t.mine = false;
  RIDE.on = false; RIDE.train = null; RIDE.view = 'seat';
  Object.assign(WALK, { on: true, pts: [node(p)], i: 0, f: 0, st, F, dir: t.dir, stage: 'free', train: null, bob: 0, pitch: -0.05 });
  WALK.free = { u: dx * F.ux + dz * F.uz, v: Math.max(PLAT_V0 + 0.5, dx * F.vx + dz * F.vz), y: F.yP, escDir: -F.su, eCd: 1.2 };
  WALK.yaw = Math.atan2(-F.vx, -F.vz);                       // facing away from the track
  fillPlatform(F);
  popup(st.name, 'place'); camSnap = true;
}

// Moving along the walking path. W walks (Shift to hurry); the escalator carries you; gates need a tap.
function updateWalk(d) {
  if (WALK.free) { freeStationStep(d); return; }
  const pts = WALK.pts, prompt = $('#prompt'), L = LIVERY[cityKey] || LIVERY.van;
  const gate = STATION_GATES.get(stationKey(WALK.st));
  if (gate) {
    gate.open += clamp(gate.want - gate.open, -d * 2.2, d * 3.2);
    for (const p of gate.pads) p.piv.rotation.y = p.closed + p.sgn * gate.open * 1.45;
  }
  const cur = pts[WALK.i], nxt = pts[WALK.i + 1];
  if (!nxt) {
    if (WALK.stage === 'out') { finishWalkOut(); prompt.hidden = true; return; }
    // on the platform: wait for your train, then step on
    const t = WALK.train || (WALK.train = callTrain(WALK.st, WALK.dir));
    const ends = lineEnds(WALK.st), to = (WALK.dir > 0 ? ends.plus : ends.minus) || { name: 'end of the line' };
    prompt.hidden = false;
    if (t.atSt === WALK.st && t.dwell > 0) {
      t.hold = true;
      const cg = t.cars[WALK.door.car];
      if (cg.userData.open > 0.95) {
        prompt.innerHTML = padHtml(`<kbd>E</kbd> Step on · to <b>${esc(to.name)}</b>`);
        if (keys.has('KeyE') || keys.has('KeyW')) {
          // through the door and into a seat
          // (the platform is on the car's -dir side)
          const side = Math.sign(-t.dir) || 1, dz = WALK.door.dz, seat = pickSeat(dz, side);
          WALK.seat = seat;
          const y = WALK.F.yP;
          const inDoor = carWorld(cg, side * 0.5, 0, dz), aisle = carWorld(cg, 0, 0, dz + (seat.z > dz ? 0.9 : -0.9)), row = carWorld(cg, 0, 0, seat.z), sit = carWorld(cg, seat.x * 0.75, 0, seat.z);
          inDoor.y = row.y = aisle.y = sit.y = y;
          cur.tag = 'auto';
          WALK.pts.push(node(inDoor, 'auto'), node(aisle, 'auto'), node(row, 'auto'), node(sit, 'sit'));
          keys.delete('KeyE');
        }
      } else prompt.innerHTML = padHtml(`Doors opening…`);
    } else {
      const dist = Math.abs(stopAt(t, WALK.st) - t.s);
      prompt.innerHTML = padHtml(`${esc(TRANSIT[cityKey] || 'Train')} to <b>${esc(to.name)}</b> · ${dist > 30 ? `arriving in ${Math.max(1, Math.round(dist / Math.max(4, t.v || 8)))} s` : 'now arriving'}`);
    }
    return;
  }
  // gate: stop in front until you tap your card
  if (cur.tag === 'gate' && WALK.f < 0.02 && gate && gate.want < 1) {
    prompt.hidden = false; prompt.innerHTML = padHtml(`<kbd>E</kbd> Tap your ${esc(L.card)}`);
    if (keys.has('KeyE')) { keys.delete('KeyE'); gate.want = 1; sfx.beep(); popup(WALK.stage === 'out' ? 'Tapped out' : 'Tapped in', 'good'); }
    return;
  }
  const a = cur.p, b = nxt.p, segL = a.distanceTo(b) || 1e-3;
  const onEsc = cur.tag === 'esc', auto = cur.tag === 'auto';
  const walk = auto ? 1.3 : keys.has('KeyW') ? (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.6 : 1.45) : keys.has('KeyS') ? -1.0 : 0;
  let v = walk + (onEsc ? 0.75 : 0);
  if (WALK.i === 0 && WALK.f <= 0 && v < 0) v = 0;
  WALK.f += v * d / segL;
  if (WALK.f < 0) { if (WALK.i > 0) { WALK.i--; WALK.f = 1 + WALK.f; } else WALK.f = 0; }
  WALK.bob += Math.abs(walk) * d * (onEsc ? 0 : 1);
  if (WALK.f >= 1) {
    WALK.f -= 1; WALK.i++;
    const n = pts[WALK.i];
    if (n.tag === 'gated' && gate) gate.want = 0;
    // through the gates on the way in: from here you walk where you like
    if (n.tag === 'gated' && WALK.stage === 'in') { enterFreeWalk(n.p); return; }
    if (n.tag === 'off') { disposePeople(carPeople); carPeople = null; }
    if (n.tag === 'off' && WALK.train) { WALK.train.hold = false; WALK.train.mine = false; WALK.train = null; }
    if (n.tag === 'sit') { startTrainRide(); prompt.hidden = true; return; }
    if (WALK.i >= pts.length - 1) WALK.f = 0;
  }
  // gently turn to face where the path goes while walking (you can still look around with the mouse)
  WALK.lookT -= d;
  if (walk > 0 && WALK.lookT <= 0) {
    const want = Math.atan2(-(b.x - a.x), -(b.z - a.z));
    let dd = want - WALK.yaw; while (dd > Math.PI) dd -= TAU; while (dd < -Math.PI) dd += TAU;
    WALK.yaw += dd * Math.min(1, d * 2.5);
  }
  if (keys.has('KeyA')) WALK.yaw += d * 1.8;
  if (keys.has('KeyD')) WALK.yaw -= d * 1.8;
  prompt.hidden = false;
  prompt.innerHTML = padHtml(onEsc ? 'Riding the escalator…' : walk ? esc(WALK.st.name) : `Hold <kbd>W</kbd> to walk · mouse to look`);
}
function walkPos(out) {
  if (WALK.free) { const F = WALK.F; return out.set(F.P.px + F.ux * WALK.free.u + F.vx * WALK.free.v, WALK.free.y, F.P.pz + F.uz * WALK.free.u + F.vz * WALK.free.v); }
  const a = WALK.pts[WALK.i].p, b = (WALK.pts[WALK.i + 1] || WALK.pts[WALK.i]).p;
  return out.copy(a).lerp(b, clamp(WALK.f, 0, 1));
}

function updateTransit(d) {
  transitPeopleStep(d); if (trainMats.inside) trainMats.inside.emissiveIntensity = 2 - SRF.day.value;
  const prompt = $('#prompt');
  if (WALK.on) {
    updateWalk(d);
    if (WALK.on) { const p = walkPos(tmp); S.x = p.x; S.z = p.z; S.v = 0; }
    stationFigure(d);
    unseenT += d * 2;
    return;
  }
  if (S.riding && RIDE.train) {
    const t = RIDE.train;
    if (t.v > 1) t.departed = true;
    // the people left on the platform go once you're well down the line
    if (platPeople && t.departed && platPeople.children.length && platPeople.children[0].position.distanceTo(tmp.set(t.x, t.h, t.z)) > 250) { disposePeople(platPeople); platPeople = null; }
    linePoint(MAP.lines[t.line], t.s, TP);
    S.x = t.x; S.z = t.z; S.v = t.v; S.psi = Math.atan2(TP.dx * t.dir, TP.dz * t.dir);
    unseenT += d * 2;     // nobody can see you on the train
    // on your feet in the car; or W in your seat stands you up
    if (RIDE.view === 'walk') { trainWalkStep(d); return; }
    if (RIDE.view === 'seat' && keys.has('KeyW')) { RIDE.walk = { x: 0, z: RIDE.seat.z }; RIDE.view = 'walk'; RIDE.yaw = 0; camSnap = true; return; }
    const ends = lineEnds(t.atSt || nextStation(t) || MAP.lines[t.line].stations[0]), to = (t.dir > 0 ? ends.plus : ends.minus) || { name: 'end of the line' };
    const ns = nextStation(t);
    prompt.hidden = false;
    if (t.atSt && t.dwell > 0 && !canLeave(t)) { prompt.innerHTML = padHtml(`Departing to <b>${esc(to.name)}</b>…`); drawScreen(`${t.atSt.name}`); }
    else if (t.atSt && t.dwell > 0) {
      const back = t.dir > 0 ? ends.minus : ends.plus;
      prompt.innerHTML = padHtml(`<kbd>E</kbd> Get off at <b>${esc(t.atSt.name)}</b>${back ? ` &nbsp; <kbd>F</kbd> Ride back to <b>${esc(back.name)}</b>` : ''} &nbsp; <kbd>V</kbd> View`);
      drawScreen(`${t.atSt.name}`);
    } else { prompt.innerHTML = padHtml(`To <b>${esc(to.name)}</b> · next stop <b>${esc(ns ? ns.name : 'end of the line')}</b> &nbsp; <kbd>V</kbd> View`); drawScreen(`Next: ${ns ? ns.name : to.name}`); }
    return;
  }
  const st = !S.crashed && S.v < 4 ? stationNear(S.x, S.z, 40) : null;
  RIDE.near = st;
  if (st) {
    const ends = lineEnds(st), opts = [];
    if (ends.plus) opts.push(`<kbd>E</kbd> to <b>${esc(ends.plus.name)}</b>`);
    if (ends.minus) opts.push(`<kbd>${ends.plus ? 'F' : 'E'}</kbd> to <b>${esc(ends.minus.name)}</b>`);
    prompt.hidden = false; prompt.innerHTML = padHtml(FOOT.on ? `${esc(st.name)} station · walk in through the entrance` : `${esc(st.name)} station · <kbd>E</kbd> hop off and walk in`);
    void opts;
  } else prompt.hidden = true;
}
// E / F / V while near a station, walking or riding. Returns true if the key was used.
function transitKey(code) {
  if (WALK.on) return code === 'KeyE';      // handled in updateWalk (taps, stepping on)
  const t = RIDE.train;
  if (S.riding && t) {
    if (RIDE.view === 'walk') return code === 'KeyE' || code === 'KeyV';     // (E handled as you walk: trainWalkStep)
    if (code === 'KeyV') { RIDE.view = RIDE.view === 'seat' ? 'front' : RIDE.view === 'front' ? 'outside' : 'seat'; popup(RIDE.view === 'seat' ? 'Your seat' : RIDE.view === 'front' ? 'Front window' : 'Outside'); camSnap = true; return true; }
    if (code === 'KeyF') { reverseTrain(); return true; }
    // E: rob whoever you're looking at; at a stop, stand up by the door and walk off
    if (code === 'KeyE') { const victim = passengerInView(); if (victim) { robPassenger(victim); return true; } if (canLeave(t) && RIDE.view === 'seat') { const dz = DOOR_Z.reduce((a, b) => Math.abs(b - RIDE.seat.z) < Math.abs(a - RIDE.seat.z) ? b : a); RIDE.walk = { x: 0, z: dz }; RIDE.view = 'walk'; RIDE.yaw = (Math.sign(-t.dir) || 1) > 0 ? -Math.PI / 2 : Math.PI / 2; RIDE.yaw = -RIDE.yaw; camSnap = true; popup('Walk out through the open door', ''); return true; } if (canLeave(t)) leaveTrain(); else popup(t.atSt ? 'Departing…' : 'Wait for the next stop'); return true; }
    return false;
  }
  if ((code === 'KeyE' || code === 'KeyF') && RIDE.near && !S.crashed) {
    // off the bike at the entrance, and in you walk
    if (!FOOT.on && typeof hopOff === 'function') { hopOff(); if (!FOOT.on) return true; }
    const F = stationFrame(RIDE.near), p = F.W(F.hallStart + F.su * 1, GATE_LANE_V, 0);
    enterStationOnFoot(RIDE.near, p.x, p.z, F.ang + (F.su > 0 ? 0 : Math.PI));
    return true;
  }
  return false;
}
function transitLook(dx, dy) {
  const k = 0.0024 * sens;
  if (WALK.on) { WALK.yaw -= dx * k; WALK.pitch = clamp(WALK.pitch - dy * k, -1.2, 1.2); WALK.lookT = 1.2; }
  else if (RIDE.on) { RIDE.yaw -= dx * k; RIDE.pitch = clamp(RIDE.pitch - dy * k, -1.1, 1.1); }
}
const camE = new THREE.Euler(0, 0, 0, 'YXZ'), camQ = new THREE.Quaternion();
function transitCamera(dt) {
  if (WALK.on) {
    // over your shoulder: a little behind and above, looking where you look
    const p = walkPos(tmp), fx = -Math.sin(WALK.yaw), fz = -Math.cos(WALK.yaw), cp = Math.cos(WALK.pitch), back = 2.7;
    const want = tmp2.set(p.x - fx * back * cp + Math.cos(WALK.yaw) * 0.35, p.y + 1.75 - Math.sin(WALK.pitch) * back, p.z - fz * back * cp - Math.sin(WALK.yaw) * 0.35);
    if (camSnap) camPos.copy(want); else camPos.lerp(want, 1 - Math.exp(-dt * 12));
    camera.position.copy(camPos); camera.up.set(0, 1, 0);
    camera.lookAt(p.x + fx * 6, p.y + 1.5 + Math.sin(WALK.pitch) * 6, p.z + fz * 6);
    camera.fov += (68 - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); camSnap = false;
    return;
  }
  const t = RIDE.train, ln = MAP.lines[t.line];
  if (RIDE.view === 'walk') {
    // standing in the car, eye height, a little sway as you walk
    const cg = t.cars[RIDE.car], w = RIDE.walk, bob = Math.sin((RIDE.bob || 0) * 9) * 0.03;
    cg.updateMatrixWorld(true);
    camera.position.copy(cg.localToWorld(tmp.set(w.x, FLOOR_Y + 1.62 + bob, w.z)));
    cg.getWorldQuaternion(camQ);
    camE.set(RIDE.pitch, Math.PI + RIDE.yaw, 0); camera.quaternion.copy(camQ).multiply(tmpQ.setFromEuler(camE)); camera.up.set(0, 1, 0);
    camera.fov += (74 - camera.fov) * Math.min(1, dt * 3);
  } else if (RIDE.view === 'seat') {
    const cg = t.cars[RIDE.car], s = RIDE.seat;
    cg.updateMatrixWorld(true);
    camera.position.copy(cg.localToWorld(tmp.set(s.x * 0.8, FLOOR_Y + 1.22, s.z + s.f * 0.08)));
    cg.getWorldQuaternion(camQ);
    camE.set(RIDE.pitch, Math.PI + RIDE.yaw, 0); camera.quaternion.copy(camQ).multiply(tmpQ.setFromEuler(camE)); camera.up.set(0, 1, 0);
    camera.fov += (74 - camera.fov) * Math.min(1, dt * 3);
  } else if (RIDE.view === 'front') {
    // driverless trains: sit right up at the front window
    const f = linePoint(ln, t.s + t.dir * (CAR_LEN / 2 - 0.6), {}), a = linePoint(ln, t.s + t.dir * (CAR_LEN / 2 + 45), {});
    camera.position.set(f.px, f.h + 2.35, f.pz); camera.up.set(0, 1, 0); camera.lookAt(a.px, a.h + 2.0, a.pz);
    camera.fov += (80 - camera.fov) * Math.min(1, dt * 3);
  } else {
    // behind the last car
    const back = t.cars.length * CAR_PITCH - CAR_LEN / 2 + 18;
    const b = linePoint(ln, t.s - t.dir * back, {});
    const under = b.h < -2;
    tmp.set(b.px, b.h + (under ? 3.4 : 5.2), b.pz);
    camPos.lerp(tmp, camSnap ? 1 : 1 - Math.exp(-dt * 3));
    lookAt.lerp(tmp2.set(t.x, t.h + 2, t.z), camSnap ? 1 : 1 - Math.exp(-dt * 5));
    camera.position.copy(camPos); camera.up.set(0, 1, 0); camera.lookAt(lookAt);
    camera.fov += (64 - camera.fov) * Math.min(1, dt * 3);
  }
  camera.updateProjectionMatrix(); camSnap = false;
}

// ---------------------------------------------------------------- walking in and out on your own two feet
// (as yourself, seen from behind; the gates, the escalator, the platform and the trains as above)
const F_u = (F, p) => (p.x - F.P.px) * F.ux + (p.z - F.P.pz) * F.uz;
function enterStationOnFoot(st, x, z, yaw) {
  if (WALK.on || RIDE.on || !FOOT.on || !FOOT.fig) return false;
  const ends = lineEnds(st), dir = ends.plus ? 1 : -1, F = stationFrame(st), L = LIVERY[cityKey] || LIVERY.van;
  const dx = x - F.P.px, dz = z - F.P.pz, u = dx * F.ux + dz * F.uz, v = clamp(dx * F.vx + dz * F.vz, HALL_V0 + 0.5, HALL_V1 - 0.5);
  Object.assign(WALK, { on: true, pts: [node(new THREE.Vector3(x, 0, z))], i: 0, f: 0, st, F, dir, door: pickDoor(F, dir, L.cars), stage: 'free', train: null, bob: 0, pitch: -0.08, fromFoot: true });
  WALK.free = { u, v, y: 0, escDir: F.su, eCd: 0.6 };
  WALK.yaw = (yaw ?? FOOT.yaw) + Math.PI;
  FOOT.on = false; FOOT.aiming = false; S.riding = true; S.v = 0; rig.root.visible = false;
  fillPlatform(F);
  popup(`${st.name} · ${TRANSIT[cityKey] || 'Train'}${stars() ? ' · the cops can’t follow you in here' : ''}`, 'place');
  camSnap = true;
  return true;
}
function leaveStationOnFoot() {
  const F = WALK.F, W2 = WALK.free, p = F.W(Math.min(W2.u, F.hallStart) * 0 + F.hallStart - F.su * 3.5, W2.v || GATE_LANE_V, 0);
  if (WALK.train) { WALK.train.hold = false; WALK.train.mine = false; }
  disposePeople(platPeople); platPeople = null;
  WALK.on = false; WALK.free = null; WALK.train = null; WALK.fromFoot = false;
  S.riding = false; rig.root.visible = true;
  Object.assign(FOOT, { on: true, x: p.x, z: p.z, y: 0, yaw: WALK.yaw + Math.PI, camYaw: WALK.yaw + Math.PI, camPitch: 0.15, v: 0, store: null, car: null, air: null });
  if (FOOT.fig) { FOOT.fig.g.visible = true; personPlay(FOOT.fig, 'Idle_Loop', 0.2); }
  camSnap = true;
}
// you, in the station: walking where the station says you are
function stationFigure(d) {
  const fig = FOOT.fig; if (!fig) return;
  if (!WALK.on) { if (RIDE.on) fig.g.visible = false; return; }
  const p = walkPos(tmp2);
  fig.g.visible = true; fig.g.position.set(p.x, p.y, p.z); fig.g.rotation.set(0, WALK.yaw + Math.PI, 0);
  const sp = WALK.free ? WALK.free.spd || 0 : (keys.has('KeyW') ? 1.4 : 0);
  personPlay(fig, sp > 2 ? 'Jog_Fwd_Loop' : sp > 0 ? 'Walk_Loop' : 'Idle_Loop', 0.2, sp > 2 ? sp / 3.2 : sp > 0 ? sp / 1.3 : 1);
  fig.mixer.update(d);
}
// on foot outside: walk into a station's entrance hall and you're in (checked a few times a second)
let walkInT = 0;
function stationWalkIn(dt) {
  walkInT -= dt; if (walkInT > 0) return; walkInT = 0.2;
  if (!MAP || !MAP.lines || !FOOT.on || FOOT.store || FOOT.car || FOOT.air || FOOT.pass || FOOT.roof || FOOT.busy || WALK.on || RIDE.on) return;
  const st = stationNear(FOOT.x, FOOT.z, 70); if (!st) return;
  const F = stationFrame(st), dx = FOOT.x - F.P.px, dz = FOOT.z - F.P.pz, u = dx * F.ux + dz * F.uz, v = dx * F.vx + dz * F.vz;
  // (only walking in: well inside the entrance, moving, and heading for the gates; passing by on the sidewalk does nothing)
  const fu = Math.sin(FOOT.yaw) * F.ux + Math.cos(FOOT.yaw) * F.uz;
  if (FOOT.v > 0.5 && fu * F.su > 0.6 && between(u, F.hallStart + F.su * 2.5, F.gateU - F.su * 1.2) && v > HALL_V0 + 0.6 && v < HALL_V1 - 0.6) enterStationOnFoot(st, FOOT.x, FOOT.z, FOOT.yaw);
}
