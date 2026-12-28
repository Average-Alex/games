'use strict';
// Wheelie City — what moving things do to the air and the ground (stage 9).
//   1. Dust and dirt    tyres on sand, earth and grass; clods off a spinning wheel; a ring of it when you land
//   2. Tyre smoke       burnouts, locked brakes, handbrake turns, with the rubber they leave on the road
//   3. Road spray       wet roads: mist and drops off every wheel, yours and the traffic's
//   4. Exhaust          petrol bikes and cars: thin in the warm, white in the cold, blue off a two-stroke, a pop off the throttle
//   5. Hot air          the shimmer over a hot road, engines and jet nozzles (Ultra; drawn by the motion blur pass in gfx.js)
//   6. High quality     bloom and a rush at the edges of the picture at speed, made from the finished frame
// All the bits are gfx.js's particles: born here, moved and lit on the graphics card.

const EFX_Q = { low: 0.35, med: 0.7, high: 1, ultra: 1.25 };
// how cold the air is (you can see a car's breath in it), how hot the road gets, how dusty the streets are
const EFX_AIR = { van: [0.65, 0.12, 0.1], la: [0.18, 0.8, 0.7], vegas: [0.12, 1, 1], miami: [0.05, 0.6, 0.35], nyc: [0.7, 0.35, 0.3] };
const EFX = { t: -1, d: 0, k: 1, cold: 0, hot: 0, speed: 0, src: [], pick: 0 };
const EARTH = { sand: [0.46, 0.4, 0.315], grass: [0.29, 0.245, 0.185], pave: [0.42, 0.39, 0.34] };
// a whole number of things out of so many a second
const efxRoll = (n) => { const f = Math.floor(n); return f + (Math.random() < n - f ? 1 : 0); };

// one puff each. dens: how thick. (kinds 5 and 6 carry it in their fraction: gfx.js)
function puffDust(x, y, z, vx, vy, vz, size, dens, c, ago = 0) {
  const l = 0.85 + Math.random() * 0.3; emit(5 + clamp(dens, 0.02, 0.9), x, y, z, vx, vy, vz, 1.5 + Math.random() * 1.9, size * 0.34, size * (0.75 + Math.random() * 0.6), c[0] * l, c[1] * l, c[2] * l, 2.1, ago);
}
function puffSpray(x, y, z, vx, vy, vz, size, dens, ago = 0) {
  emit(6 + clamp(dens, 0.02, 0.9), x, y, z, vx, vy, vz, 0.7 + Math.random() * 0.9, size * 0.3, size * (0.8 + Math.random() * 0.7), 1.0, 1.05, 1.1, 1.7, ago);
}
// a solid bit: a clod of earth, a drop of water. It flies, falls and is gone
function flingBit(x, y, z, vx, vy, vz, size, c, ago = 0) { emit(4, x, y, z, vx, vy, vz, Math.min(1.6, (vy + Math.sqrt(vy * vy + 19.6 * Math.max(0.02, y))) / 9.8), size, size, c[0], c[1], c[2], 0.35, ago); }
// rubber smoke: heavy and white at the tyre, spreading low before it lifts
function tyreSmoke(x, y, z, vx, vz, k = 1, ago = 0, wide = 0.7) {
  const g = 0.74 + Math.random() * 0.14; emit(5 + clamp(0.4 * k, 0.03, 0.85), x + rnd(0.08), y, z + rnd(0.08), vx + rnd(wide), 0.25 + Math.random() * 0.7, vz + rnd(wide), 2.2 + Math.random() * 2.4, 0.16 + 0.12 * k, (1.1 + Math.random() * 1.3) * (0.6 + 0.4 * k), g, g, g * 1.03, 1.5, ago);
}
// what the wheels are on, for whoever hasn't been told: road, pave, grass or sand
function efxGround(x, z) { const q = roadQuery(x, z, 12, null, _efq); if (q.in) return 'road'; const l = landAt(x, z); return l === 4 ? 'sand' : l === 2 || l === 3 || l === 6 ? 'grass' : 'pave'; }
const _efq = { e: -1, i: -1, t: 0, d: 1e9, s: 0, side: 0, hw: 0, in: false };

// ---------------------------------------------------------------- a bike: yours, or another player's (then S is theirs for the moment)
// where the silencer ends, in the model's own size: [across, up, along]
const PIPE_END = { two: [-0.055, 0.5, 0.02], ktm: [-0.082, 0.59, -0.1], smc: [-0.082, 0.59, -0.1], naked: [-0.1, 0.03, -0.05], r3: [-0.13, 0.12, 0.02], cbr: [-0.13, 0.08, 0.0], z1000: [-0.13, 0.04, -0.02] };
const _efp = new THREE.Vector3(), _efb = new THREE.Vector3();
function bikeEffects(r, mine) {
  const d = EFX.d; if (!(d > 0) || !r || !r.root.visible) return;
  const B = r.B || BIKES[bikeKey], st = r.fx || (r.fx = { thr: 0, gt: 0, g: 'road' }), v = Math.abs(S.v), fx = Math.sin(S.psi), fz = Math.cos(S.psi), air = bikeAirborne(), K = EFX.k, wet = WX.wet || 0, x = S.x, z = S.z, y = S.y || 0;
  if (mine) st.g = S.surface; else if ((st.gt -= d) < 0) { st.gt = 0.25; st.g = efxGround(x, z); }
  const soft = st.g === 'sand' || st.g === 'grass', paved = !soft && st.g !== 'water', c = EARTH[st.g] || EARTH.pave, burn = S.burnSpin || 0, near = Math.hypot(camera.position.x - x, camera.position.z - z); if (near > 140) return;
  const back = (q) => -v * d * q;                         // (spread along the way it came since the last frame)
  if (!air) {
    const spin = Math.max(burn > 2 ? burn : 0, soft ? S.thr * (6 + 6 * (1 - Math.min(1, v / 22))) : 0);
    if (soft) {
      const dry = 1 - wet, dusty = (st.g === 'sand' ? 1 : 0.45) * dry;
      for (let i = efxRoll((v * 0.45 + spin * 1.6) * dusty * K * d * (v > 1.5 || spin > 4 ? 1 : 0)); i > 0; i--) {
        const q = Math.random(), b = back(q) - 0.15; puffDust(x + fx * b + rnd(0.12), y + 0.12, z + fz * b + rnd(0.12), fx * (v * 0.22 - spin * 0.25) + rnd(0.9), 0.5 + Math.random() * 1.1, fz * (v * 0.22 - spin * 0.25) + rnd(0.9), 0.7 + Math.min(1.5, v * 0.05 + spin * 0.05), 0.2 + 0.012 * v + 0.012 * spin, c, q * d);
      }
      // the back wheel digs: earth thrown up and back in an arc
      if (spin > 3) for (let i = efxRoll(spin * 5 * K * d); i > 0; i--) { const s = 2 + Math.random() * spin * 0.7, l = 0.55 + Math.random() * 0.4; flingBit(x - fx * 0.2 + rnd(0.06), y + 0.1, z - fz * 0.2 + rnd(0.06), fx * (v * 0.6 - s) + rnd(0.9), 1.4 + Math.random() * 3.2, fz * (v * 0.6 - s) + rnd(0.9), 0.007 + Math.random() ** 3 * 0.022, [c[0] * l * (1 - 0.45 * wet), c[1] * l * (1 - 0.45 * wet), c[2] * l * (1 - 0.45 * wet)]); }
    }
    if (paved) {
      const slip = burn > 2 ? Math.min(1, burn / 18) : mine && S.skid > 0.12 && v > 7 ? Math.min(1, S.skid * 1.8) : 0, front = S.nose > 0.05 ? B.L : 0;
      if (slip) for (let i = efxRoll((burn > 2 ? 20 : 6 + v * 0.7) * slip * (1 - 0.75 * wet) * K * d); i > 0; i--) { const q = Math.random(), b = back(q) - 0.12 + front, o = burn > 2 ? 0.6 + Math.random() * 3.4 : 0; tyreSmoke(x + fx * b, y + 0.1, z + fz * b, fx * (v * 0.25 - o), fz * (v * 0.25 - o), burn > 2 ? 0.28 + 0.3 * slip : 0.22 + 0.4 * slip, q * d, burn > 2 ? 2.6 : 0.6); }
      if (wet > 0.25 && v > 4) wheelSpray(x, y, z, fx, fz, v, 0.05, wet * (burn > 2 ? 1.5 : 1), K, d, S.theta > 0.12 ? 0 : B.L);
    }
  }
  if (B.type !== 'gas') return;
  // the exhaust
  const E = B.engine, rv = mine ? S.rpm / E.redline : 0.2 + 0.7 * S.thr, two = E.curve === 'two' || B.stroke === 2, P = PIPE_END[BIKE_MODELS[bikeKey]], s = r.detailed ? B.L / r.detailed.H.L : 1;
  r.body.updateWorldMatrix(true, false); if (r.detailed && P) _efp.set(P[0] * s, P[1] * s, P[2] * s); else _efp.set(0.2, 0.2, -0.1); _efp.applyMatrix4(r.body.matrixWorld); _efb.set(0, 0, 1).transformDirection(r.body.matrixWorld);
  const thin = 1 / (1 + v / 7), dens = two ? 0.32 + 0.25 * S.thr : 0.04 + 0.22 * EFX.cold + 0.03 * S.thr;
  for (let i = efxRoll((5 + 9 * rv) * (two ? 0.8 : 0.2 + 0.7 * EFX.cold) * (v > 9 && !two ? 0 : 0.15 + 0.85 * thin * thin) * K * d); i > 0; i--) {
    const q = Math.random(), b = back(q), o = 1.2 + 3.5 * rv, w = two ? [0.5, 0.54, 0.6] : [0.6, 0.61, 0.63];
    emit(5 + clamp(dens, 0.02, 0.8), _efp.x + fx * b, _efp.y, _efp.z + fz * b, fx * v * 0.7 - _efb.x * o + rnd(0.2), 0.25 - _efb.y * o + rnd(0.15), fz * v * 0.7 - _efb.z * o + rnd(0.2), 0.7 + Math.random() * 1.1, 0.045, 0.32 + Math.random() * 0.45, w[0], w[1], w[2], 2.6, q * d);
  }
  // shut the throttle at high revs and what's left goes off in the pipe
  if (st.thr > 0.75 && S.thr < 0.55 && rv > 0.62) { if (Math.random() < 0.5) { emit(3, _efp.x - _efb.x * 0.1, _efp.y, _efp.z - _efb.z * 0.1, fx * v, 0, fz * v, 0.09, 0.1, 0.34, 3.4, 1.7, 0.5, 0.1); for (let i = 0; i < 4; i++) emit(2, _efp.x, _efp.y, _efp.z, fx * v - _efb.x * 5 + rnd(1.4), rnd(1) - _efb.y * 5, fz * v - _efb.z * 5 + rnd(1.4), 0.12 + Math.random() * 0.18, 0.008, 0.004, 3, 1.5, 0.4, 0.4); } st.thr = 0; } else if (S.thr > st.thr) st.thr = S.thr; else if (rv < 0.5) st.thr = S.thr;
}
// a wheel (or a pair, `half` apart from the middle) on a wet road. ahead: where the front one is, if it throws any
function wheelSpray(x, y, z, fx, fz, v, half, wet, K, d, ahead = 0) {
  const rate = Math.min(1.6, v / 16) * wet * K, car = half > 0.3;
  for (let i = efxRoll(rate * (car ? 30 : 48) * d); i > 0; i--) {
    const q = Math.random(), s = (Math.random() < 0.5 ? -1 : 1) * half, b = -v * d * q - 0.2 + (ahead && Math.random() < 0.3 ? ahead : 0);
    puffSpray(x + fx * b + fz * s + rnd(0.1), y + 0.14, z + fz * b - fx * s + rnd(0.1), fx * v * 0.5 + rnd(0.7), 0.5 + Math.random() * (0.6 + v * 0.05), fz * v * 0.5 + rnd(0.7), (car ? 1.0 : 0.6) + v * 0.035, 0.13 + v * 0.0075, q * d);
  }
  if (EFX.k < 0.6) return;
  for (let i = efxRoll(rate * (car ? 26 : 60) * d); i > 0; i--) { const s = (Math.random() < 0.5 ? -1 : 1) * half, t = 0.4 + Math.random() * 0.5; flingBit(x - fx * 0.2 + fz * s + rnd(0.05), y + 0.12, z - fz * 0.2 - fx * s + rnd(0.05), fx * v * t + rnd(0.8), 0.8 + Math.random() * (0.6 + v * 0.13), fz * v * t + rnd(0.8), 0.0035 + Math.random() * 0.005, [0.95, 0.8, 0.85]); }
}
// coming down from a jump: a ring of dust, or a chirp of rubber (physics.js). hard: 0 to 1
function landingDust(x, y, z, fx, fz, v, hard, ground) {
  const wet = WX.wet || 0, soft = ground === 'sand' || ground === 'grass', c = EARTH[ground] || EARTH.pave, n = Math.round((3 + 11 * Math.min(1, hard)) * EFX_Q[quality]);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rnd(0.3), o = 1.2 + hard * 3.2, dx = Math.cos(a) * o, dz = Math.sin(a) * o;
    if (!soft && wet > 0.4) { puffSpray(x, y + 0.1, z, fx * v * 0.4 + dx * 1.4, 1 + Math.random() * 2 * hard, fz * v * 0.4 + dz * 1.4, 1, 0.25); for (let k = 0; k < 3; k++) flingBit(x, y + 0.1, z, fx * v * 0.5 + dx * 1.5 + rnd(1), 1.5 + Math.random() * 3, fz * v * 0.5 + dz * 1.5 + rnd(1), 0.007, [0.75, 0.8, 0.85]); continue; }
    puffDust(x + dx * 0.08, y + 0.12, z + dz * 0.08, fx * v * 0.3 + dx, 0.3 + Math.random() * 0.8, fz * v * 0.3 + dz, soft ? 1.1 + hard : 0.8 + hard * 0.5, (soft ? 0.34 : 0.16) * (1 - 0.7 * wet), c);
    if (soft && i % 2) { const l = 0.6 + Math.random() * 0.4; flingBit(x, y + 0.08, z, fx * v * 0.5 + dx * 1.2, 1 + Math.random() * 3 * hard + 0.6, fz * v * 0.5 + dz * 1.2, 0.008 + Math.random() * 0.018, [c[0] * l, c[1] * l, c[2] * l]); }
  }
  if (!soft && wet < 0.4) for (let i = 0; i < 1 + hard * 3; i++) tyreSmoke(x + rnd(0.15), y + 0.08, z + rnd(0.15), fx * v * 0.35, fz * v * 0.35, 0.3 + hard * 0.25);
}

// ---------------------------------------------------------------- cars: the one you drive, and those near enough to see it
function carEffects(d) {
  const wet = WX.wet || 0, K = EFX.k, cx = camera.position.x, cz = camera.position.z, R = quality === 'low' ? 32 : quality === 'med' ? 50 : 75, air = EFX_AIR[cityKey] || EFX_AIR.la;
  for (const u of units) {
    if (!u.on || !u.g || !u.g.visible || (u.parked && !u.player)) continue; const p = u.g.position, D = Math.hypot(p.x - cx, p.z - cz); if (D > R && !u.player) continue;
    const mine = !!u.player, raw = mine ? DRIVE.v : u.v || 0, v = Math.abs(raw), yaw = mine ? DRIVE.yaw : u.g.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), L = u.T.L || 4.4, W = u.T.W || 1.8, y = Math.max(0, u.vb && u.vb.air ? 9 : (u.y || 0)), k = K * (1 - smooth(R * 0.6, R, D) * (mine ? 0 : 1)), big = L > 6;
    if (u.vb && u.vb.air) continue;
    const st = u.fx || (u.fx = { m: 0, g: 'road', t: 0 }), rx = p.x - fx * L * 0.31, rz = p.z - fz * L * 0.31, half = W * 0.42;
    if (mine && (st.t -= d) < 0) { st.t = 0.12; st.g = efxGround(p.x, p.z); }
    const soft = mine && (st.g === 'sand' || st.g === 'grass');
    if (soft) {
      const c = EARTH[st.g], push = DRIVE.thr * Math.max(0, 1 - v / 12);
      for (let i = efxRoll((v * 0.8 + push * 11) * (st.g === 'sand' ? 1 : 0.4) * (1 - wet) * k * d * (v > 1 || push > 0.3 ? 1 : 0)); i > 0; i--) { const q = Math.random(), s = (Math.random() < 0.5 ? -1 : 1) * half, b = -raw * d * q; puffDust(rx + fx * b + fz * s, y + 0.18, rz + fz * b - fx * s, fx * raw * 0.25 + rnd(1.3), 0.5 + Math.random() * 1.2, fz * raw * 0.25 + rnd(1.3), 1.5 + Math.min(1.8, v * 0.08), 0.24 + v * 0.009, c, q * d); }
      for (let i = efxRoll((push * 50 + (v > 4 ? v : 0)) * k * d); i > 0; i--) { const s = (Math.random() < 0.5 ? -1 : 1) * half, l = 0.55 + Math.random() * 0.4 - 0.25 * wet; flingBit(rx + fz * s, y + 0.15, rz - fx * s, fx * (raw * 0.5 - push * 6 * Math.random()) + rnd(1.2), 0.9 + Math.random() * 3, fz * (raw * 0.5 - push * 6 * Math.random()) + rnd(1.2), 0.008 + Math.random() ** 3 * 0.025, [c[0] * l, c[1] * l, c[2] * l]); }
    } else {
      if (wet > 0.25 && v > 4) wheelSpray(rx, y, rz, fx, fz, v, half, wet * (big ? 1.5 : 1), k, d);
      // a dry street: what lies along the gutter lifts behind the fast and the big ones
      else if (wet < 0.1 && v > 9) for (let i = efxRoll(v * (big ? 0.22 : 0.05) * air[2] * k * d); i > 0; i--) puffDust(rx + fz * rnd(half), y + 0.15, rz - fx * rnd(half), fx * raw * 0.3 + rnd(0.8), 0.3 + Math.random() * 0.5, fz * raw * 0.3 + rnd(0.8), big ? 2.4 : 1.5, big ? 0.09 : 0.055, EARTH.pave);
      if (mine) {
        // tyres let go: smoke and two black lines
        const slip = DRIVE.slip > 0.2 && v > 7 ? Math.min(1, DRIVE.slip * 2.2) : 0;
        if (slip) for (let i = efxRoll((9 + v * 0.9) * slip * (1 - 0.8 * wet) * k * d); i > 0; i--) { const q = Math.random(), s = (Math.random() < 0.5 ? -1 : 1) * half, b = -raw * d * q; tyreSmoke(rx + fx * b + fz * s, y + 0.12, rz + fz * b - fx * s, fx * raw * 0.3, fz * raw * 0.3, 0.25 + 0.4 * slip, q * d); }
        if (slip > 0.3) { st.m += v * d; if (st.m > 0.36) { for (const s of [-half, half]) addSkid(rx - fx * st.m * 0.5 + fz * s, rz - fz * st.m * 0.5 - fx * s, yaw, y + 0.004, st.m, 1.5); st.m = 0; } }
      }
    }
    // the tailpipe
    const seed = u.g.userData.car ? u.g.userData.car.seed : 0.4; if (u.kind === 'moto' || v > 14 || D > 45 || (mine && DRIVE.hp <= 0)) continue;
    const pull = mine ? DRIVE.thr : u.fxv !== undefined && v > u.fxv + 0.01 ? 0.7 : 0; u.fxv = v; const dens = (0.035 + 0.3 * EFX.cold) * (1 + pull) * (big ? 1.8 : 1);
    if (dens > 0.05) for (let i = efxRoll((3 + 4 * pull) * (1 - v / 16) * k * d); i > 0; i--) { const s = seed > 0.5 ? W * 0.3 : -W * 0.3, g = big && pull ? 0.2 : 0.62, b = L * 0.49; emit(5 + clamp(dens, 0.02, 0.6), p.x - fx * b + fz * s, y + 0.27, p.z - fz * b - fx * s, fx * (raw * 0.7 - 1.3) + rnd(0.2), 0.12 + Math.random() * 0.2, fz * (raw * 0.7 - 1.3) + rnd(0.2), 1 + Math.random() * 1.5, 0.05, 0.5 + Math.random() * 0.6, g, g, g * 1.03, 2.2); }
  }
}

// ---------------------------------------------------------------- once a frame (play.js, before the picture is drawn)
function effectsFrame() {
  const E = EFX, d = E.t < 0 ? 0 : clamp(PART.t - E.t, 0, 0.1); E.t = PART.t; E.d = d; E.k = EFX_Q[quality] || 1;
  const air = EFX_AIR[cityKey] || EFX_AIR.la, day = DAY.dyn ? smooth(6, 34, DAY.el) : C.night || C.dusk ? 0 : 1;
  E.cold = clamp(air[0] * (1.15 - 0.5 * day) + 0.25 * WX.rain + 0.15 * WX.fog, 0, 1); E.hot = air[1] * day * clamp(1 - WX.cloud * 0.9 - WX.rain * 3 - WX.fog * 3 - (WX.wet || 0) * 2, 0, 1);
  const A = FOOT.on && FOOT.air, car = FOOT.on && FOOT.car; E.speed = state !== 'play' ? 0 : A ? Math.hypot(A.vx || 0, A.vz || 0) * 0.45 : car ? Math.abs(DRIVE.v) : FOOT.on ? 0 : Math.abs(S.v);
  if (state !== 'play' || mapOpen || !(d > 0) || camera.position.y < -400) return;
  if (!FOOT.on && !WALK.on && !S.crashed && rig && !rig.root.userData.net) bikeEffects(rig, true);
  carEffects(d);
}

// ---------------------------------------------------------------- hot air (Ultra): what bends the picture, for the pass in gfx.js
const HOT_U = { hotK: { value: 0 }, hotY: { value: 0 }, hotT: { value: 0 }, hotS: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0)) }, hotZ: { value: new Float32Array(4) } };
const _hv = new THREE.Vector3(), _hc = [];
function hotFrame(inRoom) {
  const U = HOT_U, cam = camera.position, up = cam.y - GH(cam.x, cam.z); U.hotT.value = simTime % 997; U.hotY.value = GH(S.x, S.z);
  U.hotK.value = inRoom ? 0 : EFX.hot * (1 - smooth(5, 16, up)) * (reduceMotion ? 0 : 1);
  _hc.length = 0;
  if (!inRoom && !reduceMotion && state !== 'menu') {
    const add = (x, y, z, r, k) => { const D = Math.hypot(x - cam.x, y - cam.y, z - cam.z); if (D < 60 * r + 14) _hc.push([D, x, y, z, r, k]); };
    const A = FOOT.on && FOOT.air; if (A && A.fighter && A.thr > 0.3 && A.g) { A.g.updateWorldMatrix(true, false); _hv.set(0, 0, -11).applyMatrix4((A.body || A.g).matrixWorld); add(_hv.x, _hv.y, _hv.z, 3.6, 0.4 + 0.6 * A.thr); }
    if (!FOOT.on && !S.crashed && rig && BIKES[bikeKey].type === 'gas' && S.v < 9) add(S.x - Math.sin(S.psi) * 0.35, S.y + 0.95 + GH(S.x, S.z), S.z - Math.cos(S.psi) * 0.35, 0.4, 0.55 * (1 - S.v / 9));
    if (EFX.hot > 0.1) for (const u of units) if (u.on && u.g && u.g.visible && !u.parked && (u.v || 0) < 3 && Math.hypot(u.x - cam.x, u.z - cam.z) < 30) { const y = u.g.rotation.y, L = (u.T.L || 4.4) * 0.33; add(u.x + Math.sin(y) * L, 1.35 + GH(u.x, u.z), u.z + Math.cos(y) * L, 0.75, 0.5 * EFX.hot); }
    _hc.sort((a, b) => a[0] - b[0]);
  }
  const f = 0.5 / Math.tan(camera.fov * Math.PI / 360);
  for (let i = 0; i < 4; i++) { const h = _hc[i], s = U.hotS.value[i]; if (!h) { s.w = 0; continue; } _hv.set(h[1], h[2], h[3]).applyMatrix4(camera.matrixWorldInverse); const z = -_hv.z; if (z < 0.4) { s.w = 0; continue; } _hv.applyMatrix4(camera.projectionMatrix); s.set(_hv.x * 0.5 + 0.5, _hv.y * 0.5 + 0.5, h[4] * f / z, h[5]); U.hotZ.value[i] = z - h[4] * 0.3; }
}
const GLSL_HOT = `uniform float hotK, hotY, hotT; uniform vec4 hotS[4]; uniform float hotZ[4];
float hN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y) - 0.5; }
// how far the hot air moves this bit of the picture; far: how much of a mirage lies on the road here
vec2 hotAir(vec2 uv, float z, vec3 ray, out float far) {
  vec2 o = vec2(0.0); far = 0.0; float asp = tanH.x / tanH.y;
  if (hotK > 0.01 && z > 25.0) {
    float e = normalize(ray).y, y = camPos.y + ray.y * z - hotY, low = (1.0 - smoothstep(2.0, 14.0, y)) * (1.0 - smoothstep(0.012, 0.05, abs(e))) * smoothstep(25.0, 170.0, z);
    vec2 p = vec2(uv.x * asp * 46.0, uv.y * 190.0 - hotT * 3.4);
    o += vec2(hN(p) + 0.5 * hN(p * 2.3 + 7.0), hN(p + 31.0)) * vec2(0.0025, 0.0017) * low * hotK * (0.42 / max(tanH.y, 0.1));
    far = hotK * smoothstep(-0.021, -0.009, e) * (1.0 - smoothstep(-0.0035, -0.001, e)) * (1.0 - smoothstep(0.35, 1.1, abs(y))) * smoothstep(60.0, 160.0, z) * clamp(0.75 + 1.3 * hN(vec2(uv.x * asp * 18.0, hotT * 0.5)), 0.0, 1.0);
  }
  for (int i = 0; i < 4; i++) if (hotS[i].w > 0.0 && z > hotZ[i]) {
    vec2 d = (uv - hotS[i].xy) * vec2(asp, 1.0) / hotS[i].z; float k = hotS[i].w * (1.0 - smoothstep(0.25, 1.0, length(d * vec2(1.0, 0.8)))); if (k <= 0.0) continue;
    vec2 p = vec2(d.x * 3.4, d.y * 2.6 - hotT * 4.5) + float(i) * 9.0; o += vec2(hN(p) + 0.6 * hN(p * 2.1), 0.7 * hN(p + 17.0)) * k * hotS[i].z * 0.085;
  }
  return o;
}`;

// ---------------------------------------------------------------- Medium and High: the colour grade, shafts of sunlight, and on High bloom and speed too
// (these draw straight to the screen with their own smooth edges; this takes a copy of that, puts it through the same
// colour grade as Ultra by day, and lays light back over it. Night comes through untouched)
const HIGLOW = { tex: null, w: 0, h: 0, glow: null, u: null, ray: null };
const GLSL_LOOK = `uniform vec3 gLift, gGamma, gGain, gShade, gSun; uniform vec4 gMix;
vec3 look(vec3 c, vec2 uv) {
  c = max(c, 0.0) * gGain; c = pow(c + gLift * (1.0 - min(c, vec3(1.0))), 1.0 / gGamma); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, gMix.x); vec3 s = clamp(c, 0.0, 1.0); c = mix(c, s * s * (3.0 - 2.0 * s), gMix.y);
  c = mix(c, c * gShade * 2.2, gMix.z * (1.0 - smoothstep(0.0, 0.45, l))); c = mix(c, c * gSun * 1.12, 0.45 * gMix.z * smoothstep(0.45, 1.0, l));
  return clamp(c * (1.0 - gMix.w * smoothstep(0.25, 0.85, length((uv - 0.5) * vec2(1.25, 1.0)))), 0.0, 1.0);
}
`;
// where the sun is in the picture, and how strongly its light shows in the air
const _hs = new THREE.Vector3();
function shaftSun() {
  _hs.copy(SUN).multiplyScalar(5000).add(camera.position).project(camera); camera.getWorldDirection(_hv); const facing = _hv.dot(SUN); if (facing < 0.15 || SUN.y < -0.03) return 0;
  const el = DAY.dyn ? DAY.el : C.night ? -30 : C.dusk ? 3 : 45, low = 1 - smooth(8, 40, el), off = Math.max(Math.abs(_hs.x), Math.abs(_hs.y)) - 1;
  return (0.16 + 0.6 * low) * smooth(-1, 5, el) * (1 - WX.cloud * 0.9) * (1 - WX.rain) * (1 - 0.5 * WX.fog) * (1 - smooth(0, 0.7, off)) * smooth(0.15, 0.5, facing);
}
function highPost() {
  const rich = quality === 'high', any = rich || quality === 'med'; if ((!any || composer) && HIGLOW.tex) highPostFree();
  if (!any || composer || !renderer.capabilities.isWebGL2 || camera.position.y < -400) return;
  const H = HIGLOW, sz = renderer.getDrawingBufferSize(_efs), w = Math.floor(sz.x), h = Math.floor(sz.y); if (w < 8 || h < 8) return;
  if (!H.u) {
    H.u = { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0 }, c: { value: new THREE.Vector2(0.5, 0.5) }, asp: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) }, gLift: { value: new THREE.Vector3() }, gGamma: { value: new THREE.Vector3(1, 1, 1) }, gGain: { value: new THREE.Vector3(1, 1, 1) }, gShade: { value: new THREE.Color() }, gSun: { value: new THREE.Color() }, gMix: { value: new THREE.Vector4(1, 0, 0, 0) } };
    const head = 'uniform sampler2D t; uniform vec2 px, c; uniform vec3 tint; uniform float k, asp; varying vec2 vUv;\n' + GLSL_LOOK;
    H.grade = fsMat(H.u, head + 'void main() { gl_FragColor = vec4(look(texture2D(t, vUv).rgb, vUv), 1.0); }');
    // shafts: from each point look along the picture toward the sun; the more bright sky on the way, the more light hangs in the air there
    H.shaft = fsMat(H.u, head + `void main() { vec2 d = (c - vUv) / 44.0, uv = vUv; float s = 0.0, ws = 0.0, w = 1.0; for (int i = 0; i < 44; i++) { uv += d; vec2 q = (uv - c) * vec2(asp, 1.0); vec3 p = texture2D(t, clamp(uv, 0.002, 0.998)).rgb; s += smoothstep(0.7, 0.95, dot(p, vec3(0.3, 0.5, 0.2))) * exp(-dot(q, q) * 5.0) * w; ws += w; w *= 0.978; }
      vec2 q = (vUv - c) * vec2(asp, 1.0); gl_FragColor = vec4(vec3(s / ws * exp(-length(q) * 2.0)), 1.0); }`);
    H.pick = fsMat(H.u, head + 'vec3 P(vec2 o) { vec3 s = texture2D(t, vUv + o * px).rgb; s *= s; float m = max(s.r, max(s.g, s.b)); return s * smoothstep(k, k + 0.45, m); } void main() { gl_FragColor = vec4((P(vec2(0.0)) * 2.0 + P(vec2(-1.0, -1.0)) + P(vec2(1.0, -1.0)) + P(vec2(-1.0, 1.0)) + P(vec2(1.0, 1.0))) / 6.0, 1.0); }');
    const over = (frag, src, dst) => { const m = fsMat(H.u, head + frag); m.transparent = true; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = src; m.blendDst = dst; return m; };
    H.lay = over('void main() { vec3 s = texture2D(t, vUv).rgb * k; gl_FragColor = vec4(1.0 - exp(-s), 1.0); }', THREE.OneFactor, THREE.OneMinusSrcColorFactor);
    H.beam = over('void main() { gl_FragColor = vec4(1.0 - exp(-texture2D(t, vUv).r * k * tint), 1.0); }', THREE.OneFactor, THREE.OneMinusSrcColorFactor);
    H.rush = over(`void main() { vec2 d = vUv - c; float r = length(d * vec2(asp, 1.0) / max(asp, 1.0)), m = smoothstep(0.24, 0.62, r) * k * (1.0 - 0.85 * smoothstep(0.05, 0.3, d.y)); if (m < 0.01) discard;
      float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 s = vec3(0.0); for (int i = 0; i < 9; i++) s += texture2D(t, vUv - d * 0.075 * k * r * 1.6 * (float(i) + j) / 9.0).rgb; gl_FragColor = vec4(look(s / 9.0, vUv), min(1.0, m * 1.6)); }`, THREE.SrcAlphaFactor, THREE.OneMinusSrcAlphaFactor);
  }
  if (!H.tex || H.w !== w || H.h !== h) { highPostFree(); H.w = w; H.h = h; H.tex = new THREE.DataTexture(null, w, h, THREE.RGBFormat); H.tex.minFilter = H.tex.magFilter = THREE.LinearFilter; H.tex.needsUpdate = true; H.ray = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.HalfFloatType, depthBuffer: false }); }
  if (rich && !H.glow) { H.glow = new GlowPass(); H.glow.setSize(w, h); }
  const night = DAY.dyn ? DAY.lit : C.night ? 1 : C.dusk ? 0.6 : 0, u = H.u, G = H.glow, L = G && G.levels, g = G && G.u, ac = renderer.autoClear;
  renderer.copyFramebufferToTexture(_efz, H.tex); u.asp.value = w / h;
  const go = (m, src, src2, dst) => { g.t.value = src.texture; g.t2.value = src2 ? src2.texture : null; g.px.value.set(1 / src.width, 1 / src.height); drawFull(m, dst); };
  u.t.value = H.tex; u.px.value.set(1 / w, 1 / h); u.k.value = lerp(0.86, 0.42, night); let up = null;
  if (rich) {
    drawFull(H.pick, L[0][0]); for (let i = 1; i < BLOOM_N; i++) go(G.down, L[i - 1][0], null, L[i][0]);
    up = L[BLOOM_N - 1][0]; for (let i = BLOOM_N - 2; i >= 0; i--) { g.k.value = 0.86; go(G.up, up, L[i][0], L[i][1]); up = L[i][1]; }
  }
  const beam = shaftSun(); if (beam > 0.02) { u.t.value = H.tex; u.c.value.set(_hs.x * 0.5 + 0.5, _hs.y * 0.5 + 0.5); drawFull(H.shaft, H.ray); }
  renderer.autoClear = false;
  // the colour grade (the same settings as Ultra's: core.js, atmos.js), as far as there's daylight
  const day = LIGHT.day; if (day > 0.02) { const c = GRADE[cityKey] || GRADE.van; gradeFrame(u); u.gShade.value.set(c.shadowTint).convertLinearToSRGB(); u.gSun.value.set(c.lightTint).convertLinearToSRGB(); u.gMix.value.set(lerp(1, c.saturation + 0.13, day), ((c.contrast - 1) * 2.4 + 0.12) * day, (c.split + 0.03) * day, 0.16 * day); u.t.value = H.tex; drawFull(H.grade, null); }
  else { u.gLift.value.set(0, 0, 0); u.gGamma.value.set(1, 1, 1); u.gGain.value.set(1, 1, 1); u.gMix.value.set(1, 0, 0, 0); }
  const rush = rich && GFX.blur && !reduceMotion && state === 'play' && !mapOpen ? speedBlur() : 0;
  if (rush > 0.02) { const yaw = FOOT.on && FOOT.car ? DRIVE.yaw : S.psi; _hv.set(camera.position.x + Math.sin(yaw) * 400, camera.position.y, camera.position.z + Math.cos(yaw) * 400).project(camera); if (_hv.z < 1 && Math.abs(_hv.x) < 1.2) { u.c.value.set(_hv.x * 0.5 + 0.5, _hv.y * 0.5 + 0.5); u.t.value = H.tex; u.k.value = rush; drawFull(H.rush, null); } }
  if (beam > 0.02) { u.t.value = H.ray.texture; u.k.value = beam * 1.5; u.tint.value.copy(DAY.dyn ? DAY.disc : dirL.color); const m = Math.max(u.tint.value.r, u.tint.value.g, u.tint.value.b, 1e-3); u.tint.value.multiplyScalar(1 / m).lerp(_efc, 0.15); drawFull(H.beam, null); }
  if (rich) { u.t.value = up.texture; u.k.value = lerp(0.12, 1.25, night) + 0.25 * (WX.wet || 0) * night; drawFull(H.lay, null); }
  renderer.autoClear = ac;
}
const _efc = new THREE.Color(1, 0.86, 0.62), _efs = new THREE.Vector2(), _efz = new THREE.Vector2(0, 0);
function highPostFree() { const H = HIGLOW; if (H.tex) H.tex.dispose(); if (H.glow) H.glow.dispose(); if (H.ray) H.ray.dispose(); H.tex = H.glow = H.ray = null; }
// blur belongs to speed: none in town traffic, coming in from about 60 km/h, all of it by 125
function speedBlur() { return smooth(16, 35, EFX.speed); }
