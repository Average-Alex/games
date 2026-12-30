'use strict';
// Wheelie City — the railway as a road: up a ramp, along the rails, and away from the police.
//
//   raiseDips()        the map's data drops an elevated line to the street (or under it) for a few metres round some
//                      stations: those stretches stay up on the pillars with the rest
//   planTrackRamps()   beside every elevated station, where there's room, a concrete service ramp from the street up to the
//                      deck. It runs alongside the track (r.side of it), climbs for r.L metres, and merges over the last r.M
//   trackRampMesh()    what one looks like; trackCuts() the gap in the deck's parapet where it joins
//   trackOn() / trackWall() / trackSlope() / trackKeep()   the deck under your wheels, for the bike and the car (physics.js deckAt)
//   TRK, trackStep()   where you are on the railway: the police on the street can't see you, and trains look out for you
//   tracksApp()        the phone: stations and ramps near you, with GPS
//
// A place on a line is (at: metres along it, s: metres across it, + on the platform side).

const RAMP_IN = 1.95, RAMP_W = 4.3, RAMP_L = 40, RAMP_M = 26, RAMP_OPEN = 3;          // width, climb, merge; the parapet opens this far before the top
// the climb: gentle in, steady (1 in 4), gentle out
const rampProf = (t) => { const b = 0.2, k = 1 / (1 - b); t = clamp(t, 0, 1); return t < b ? t * t * k / (2 * b) : t > 1 - b ? 1 - (1 - t) * (1 - t) * k / (2 * b) : (t - b / 2) * k; };
// how far out from the middle of the track it reaches, a metres up it: the last part narrows and steers you onto the rails
const rampOuter = (r, a) => a < r.L + 8 ? RAMP_IN + RAMP_W : RAMP_IN + RAMP_W * clamp(1 - (a - r.L - 8) / (r.M - 8), 0, 1);

function raiseDips(m) {
  const was = MAP; MAP = m;
  try {
    for (const ln of m.lines) for (let i = 0; i < ln.fl.length;) {
      if (ln.fl[i] === 1) { i++; continue; }
      let j = i; while (j < ln.fl.length && ln.fl[j] !== 1) j++;
      const a = ln.cs[Math.max(0, i - 1)], b = ln.cs[Math.min(j, ln.fl.length - 1)], len = b - a;
      if (i > 0 && j < ln.fl.length && len < 2600) {
        let n = 0, hit = 0; if (len > 700) for (let s = a; s < b; s += 8) { linePoint(ln, s, _tp); n++; if (buildingAt(_tp.px, _tp.pz, 1) >= 0) hit++; }
        if (!n || hit / n < 0.12) ln.fl.fill(1, i, j);          // (a real tunnel, under a block of buildings, stays one)
      }
      i = j;
    }
  } finally { MAP = was; }
}
const _tp = { px: 0, pz: 0, h: 0, dx: 0, dz: 1 };

// ---------------------------------------------------------------- where the ramps go
async function planTrackRamps(m) {
  m.trackRamps = m.lines.map(() => []); m.allRamps = []; m.tRamp = new Map();
  const stations = m.lines.flatMap((l) => l.stations), P = {}, treeNear = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of m.tTree.get(m.tkey(x + i * r, z + j * r)) || []) if (Math.abs(m.tx[t] - x) < r && Math.abs(m.tz[t] - z) < r) return true; return false; };
  // is this spot free, a metres along the ramp?  y: how high its deck is there
  const bad = (ln, x, z, a, y) => {
    if (buildingAt(x, z, 0.5) >= 0) return true;
    const lc = landAt(x, z); if (lc === 1 || (lc === 6 && y < 4)) return true;
    if (y < 4.6) { const q = roadQuery(x, z, 14, drivable, RQP); if (q.e >= 0 && q.d < q.hw + (a < 0 ? -1 : 2.6)) return a >= 0; }
    if (deckAt(x, z) > -1 && DECK.li !== ln.id) return true;
    return treeNear(x, z, a < 0 ? 1.4 : 2.4);
  };
  const fits = (ln, s0, dir, side) => {
    for (const a of [RAMP_L, 0, RAMP_L + RAMP_M, 20, -8, 10, 30, 52, 5, 15, 25, 35, 45, 60, -4, -14]) {
      const s = s0 + dir * a; if (s < 5 || s > ln.len - 5) return false; linePoint(ln, s, P); if (a >= 0 && P.h < 5.5) return false;
      for (const st of ln.stations) if (Math.abs(st.s - s) < 47 && a >= 0) return false;
      if (Math.abs(P.dx * D0.dx + P.dz * D0.dz) < 0.975) return false;                       // (too tight a bend)
      if (a >= 0) for (const st of stations) if (st.line !== ln.id && Math.hypot(st.px - P.px, st.pz - P.pz) < 47) return false;
      const y = a < 0 ? 0 : P.h * rampProf(a / RAMP_L), w1 = Math.max(RAMP_IN + 0.6, rampOuter({ L: RAMP_L, M: RAMP_M }, a) + 0.3);
      for (const w of [RAMP_IN + 0.3, (RAMP_IN + w1) / 2, w1]) if (bad(ln, P.px - P.dz * side * w, P.pz + P.dx * side * w, a, y)) return false;
    }
    // and there's a street to reach it from
    linePoint(ln, s0 - dir * 8, P); const x = P.px - P.dz * side * 4, z = P.pz + P.dx * side * 4, q = roadQuery(x, z, 70, drivable, RQP); if (q.e < 0) return false;
    const i = q.i, rx = m.px[i] + (m.px[i + 1] - m.px[i]) * q.t, rz = m.pz[i] + (m.pz[i + 1] - m.pz[i]) * q.t, n = Math.ceil(Math.hypot(rx - x, rz - z) / 3);
    for (let k = 1; k < n; k++) { const px = x + (rx - x) * k / n, pz = z + (rz - z) * k / n; if (buildingAt(px, pz, 1) >= 0 || landAt(px, pz) === 1) return false; }
    return true;
  }, D0 = {};
  let work = 0;
  for (const ln of m.lines) for (const st of ln.stations) {
    if (linePoint(ln, st.s, P).h < 5) continue;
    let r = null;
    find: for (let off = 116; off < 760; off += 12) for (const k of [1, -1]) for (const dir of [-k, k]) {
      const s0 = st.s + k * off + (dir === k ? -66 : 0); if (++work % 60 === 0) await yieldUI(); if (MAP !== m) return;
      if (s0 < 5 || s0 > ln.len - 5) continue; linePoint(ln, s0, D0); if (m.allRamps.some((q) => Math.hypot(q.x - D0.px, q.z - D0.pz) < 90)) continue;
      for (const side of [1, -1]) if (fits(ln, s0, dir, side)) { r = { li: ln.id, s0, dir, side, L: RAMP_L, M: RAMP_M, st }; break find; }
    }
    if (!r) continue;
    linePoint(ln, s0At(r, 0), P); r.x = P.px - P.dz * r.side * 4.1; r.z = P.pz + P.dx * r.side * 4.1; r.name = `${st.name} track ramp`;
    m.trackRamps[ln.id].push(r); m.allRamps.push(r);
    linePoint(ln, s0At(r, 30), P); const key = m.tkey(P.px, P.pz); if (!m.tRamp.has(key)) m.tRamp.set(key, []); m.tRamp.get(key).push(r);
  }
}
const s0At = (r, a) => r.s0 + r.dir * a;

// ---------------------------------------------------------------- what they look like
// the parts of a piece of track (from metre sA to metre sB) and the side whose parapet is open on each: [from 0..1, to 0..1, side or 0]
function trackCuts(m, li, sA, sB) {
  let P = [[0, 1, 0]]; const L = sB - sA; if (L <= 0) return P;
  for (const r of (m.trackRamps && m.trackRamps[li]) || []) {
    const a = s0At(r, r.L - RAMP_OPEN), b = s0At(r, r.L + r.M), f0 = clamp((Math.min(a, b) - sA) / L, 0, 1), f1 = clamp((Math.max(a, b) - sA) / L, 0, 1); if (f1 - f0 < 1e-4) continue;
    P = P.flatMap(([p, q, o]) => { const x = Math.max(p, f0), y = Math.min(q, f1); return y - x < 1e-4 ? [[p, q, o]] : [[p, x, o], [x, y, r.side], [y, q, o]].filter((c) => c[1] - c[0] > 1e-4); });
  }
  return P;
}
const TRC = { top: new THREE.Color('#5c5d5f'), yel: new THREE.Color('#d9a514'), dark: new THREE.Color('#1f2023'), white: new THREE.Color('#dcdad2'), wall: new THREE.Color('#a8a49c') };
let rampSign = null;
function rampSignMat() {
  if (rampSign) return rampSign;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const g = cv.getContext('2d');
  g.fillStyle = '#f0b51c'; g.fillRect(0, 0, 512, 320); g.strokeStyle = '#17181b'; g.lineWidth = 12; g.strokeRect(14, 14, 484, 292);
  g.fillStyle = '#17181b'; g.textAlign = 'center'; g.font = '900 74px "Archivo", sans-serif'; g.fillText('TRACK', 256, 104); g.fillText('ACCESS', 256, 178);
  g.font = '700 30px "Archivo", sans-serif'; g.fillText('RAIL SERVICE VEHICLES', 256, 232); g.fillText('ONLY · LIVE TRAINS', 256, 272);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return (rampSign = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.28, side: THREE.DoubleSide }));
}
// rail: plain concrete; track: coloured; lamp: glowing; obs: what you can hit
function trackRampMesh(m, r, rail, track, lamp, obs, g, disp) {
  const ln = m.lines[r.li], st = [], DA = 2, end = r.L + r.M;
  for (let a = 0; a <= end + 1e-3; a += DA) { const P = linePoint(ln, s0At(r, a), {}); st.push({ a, x: P.px, z: P.pz, nx: -P.dz * r.side, nz: P.dx * r.side, ux: P.dx * r.dir, uz: P.dz * r.dir, h: P.h, y: P.h * rampProf(a / r.L) + (a < r.L ? 0.02 : 0.035), o: rampOuter(r, a) }); }
  const V = (gb, p, w, y, n, c) => gb.v(p.x + p.nx * w, y, p.z + p.nz * w, n[0], n[1], n[2], c);
  const quad = (gb, p, q, wp0, yp0, wp1, yp1, wq0, yq0, wq1, yq1, n, c) => { V(gb, p, wp0, yp0, n, c); V(gb, q, wq0, yq0, n, c); V(gb, q, wq1, yq1, n, c); V(gb, p, wp0, yp0, n, c); V(gb, q, wq1, yq1, n, c); V(gb, p, wp1, yp1, n, c); };
  // (what faces up has to be wound that way round, whichever side of the track and whichever way it climbs)
  const flip = r.side * r.dir > 0, up = (p, q, w0, w1, v0, v1, dy, c) => flip ? quad(track, p, q, w0, p.y + dy, w1, p.y + dy, v0, q.y + dy, v1, q.y + dy, [0, 1, 0], c) : quad(track, p, q, w1, p.y + dy, w0, p.y + dy, v1, q.y + dy, v0, q.y + dy, [0, 1, 0], c);
  const SOLID = 3.4; let closed = false;
  for (let i = 0; i + 1 < st.length; i++) {
    const p = st[i], q = st[i + 1], N = [p.nx, 0, p.nz], I = [-p.nx, 0, -p.nz], inn = p.a >= r.L - RAMP_OPEN ? 1.5 : RAMP_IN + 0.02;
    up(p, q, inn, p.o, inn, q.o, 0, TRC.top);
    // edge lines, and a stripe that leads you over
    up(p, q, p.o - 0.42, p.o - 0.27, q.o - 0.42, q.o - 0.27, 0.012, TRC.yel); if (p.a < r.L - RAMP_OPEN) up(p, q, inn + 0.4, inn + 0.55, inn + 0.4, inn + 0.55, 0.012, TRC.yel);
    // walls: solid down to the ground while it's low, a slab on columns above that
    const solid = q.y < SOLID, b0 = solid ? -0.4 : p.y - 0.55, b1 = solid ? -0.4 : q.y - 0.55, haz = p.a < 6 ? (i % 2 ? TRC.dark : TRC.yel) : TRC.wall;
    quad(rail, p, q, p.o + 0.2, b0, p.o + 0.2, p.y, q.o + 0.2, b1, q.o + 0.2, q.y, N); if (q.y < q.h - 0.5) quad(rail, p, q, inn, b0, inn, p.y, inn, b1, inn, q.y, I);
    if (!solid) { quad(rail, p, q, inn, b0, p.o + 0.2, b0, inn, b1, q.o + 0.2, b1, [0, -1, 0]); if (!closed) { closed = true; V(rail, p, inn, -0.4, [p.ux, 0, p.uz]); V(rail, p, p.o + 0.2, -0.4, [p.ux, 0, p.uz]); V(rail, p, p.o + 0.2, p.y, [p.ux, 0, p.uz]); V(rail, p, inn, -0.4, [p.ux, 0, p.uz]); V(rail, p, p.o + 0.2, p.y, [p.ux, 0, p.uz]); V(rail, p, inn, p.y, [p.ux, 0, p.uz]); } }
    // the parapets: outside all the way, inside until it's level with the deck
    const para = (w0, w1, v0, v1, H) => { quad(track, p, q, w0, p.y, w0, p.y + H, v0, q.y, v0, q.y + H, I, haz); quad(track, p, q, w1, p.y - 0.1, w1, p.y + H, v1, q.y - 0.1, v1, q.y + H, N, haz); up(p, q, w0, w1, v0, v1, H, haz); };
    if (i > 0) para(p.o, p.o + 0.2, q.o, q.o + 0.2, 0.75); if (i > 0 && p.a < r.L - RAMP_OPEN - 2 && p.y < p.h - 0.8) para(inn, inn + 0.16, inn, inn + 0.16, 0.55);
    if (i % 3 === 1) { const w = p.o + 0.1, e = 0.09, y0 = p.y + 0.76, y1 = y0 + 0.14, C = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([u, v]) => [p.x + p.nx * (w + u) + p.ux * v, p.z + p.nz * (w + u) + p.uz * v]); for (let k = 0; k < 4; k++) { const A = C[k], B = C[(k + 1) % 4]; lamp.wall(A[0], A[1], B[0], B[1], y0, y1, 0, 1); } lamp.flat(C[0][0], C[0][1], C[1][0], C[1][1], C[2][0], C[2][1], C[3][0], C[3][1], y1); }
    // chevrons pointing the way up
    if (p.a >= 4 && p.a < r.L + 8 && i % 4 === 2) { const mid = (inn + p.o) / 2; for (const s of [-1, 1]) { const w0 = mid, w1 = mid + s * 1.1, A = [w0, q.y, q], B = [w1, p.y, p]; const T = [[A[0], q], [w1, p], [w1 - s * 0.45, p], [A[0], q], [w1 - s * 0.45, p], [w0, st[i].a === p.a ? { ...p, x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, y: (p.y + q.y) / 2 } : p]]; const tri = (a, b, c) => { for (const t of [a, b, c]) V(track, t[1], t[0], t[1].y + 0.014, [0, 1, 0], TRC.white); }; if ((s > 0) === flip) { tri(T[0], T[2], T[1]); tri(T[3], T[5], T[4]); } else { tri(T[0], T[1], T[2]); tri(T[3], T[4], T[5]); } void B; } }
    // columns under the high part
    if (!solid && i % 5 === 0 && p.o > 3.6) { const w = Math.min(4.7, p.o - 0.7), x = p.x + p.nx * w, z = p.z + p.nz * w; if (!onRoadway(x, z)) { const e = 0.36, C = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([u, v]) => [x + p.nx * u + p.ux * v, z + p.nz * u + p.uz * v]); for (let k = 0; k < 4; k++) { const A = C[k], B = C[(k + 1) % 4], l = 2 * e; rail.wall(A[0], A[1], B[0], B[1], -0.4, p.y - 0.5, (B[1] - A[1]) / l, -(B[0] - A[0]) / l); } obs.push([x, z, 0.5, 'Hit a pillar']); } }
  }
  // the sign at the bottom
  const p = st[0], w = p.o + 1.0, x = p.x + p.nx * w, z = p.z + p.nz * w, post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), MM.concrete), sg = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06), rampSignMat());
  post.position.set(x, 1.25, z); sg.position.set(x - p.ux * 0.07, 2.2, z - p.uz * 0.07); sg.rotation.y = Math.atan2(-p.ux, -p.uz); g.add(post, sg); disp.push(post.geometry, sg.geometry); obs.push([x, z, 0.12, 'Hit a sign post']);
}

// a lit T on a tall post by the entrance, so you can pick a station out from down the street
let pylonMats = null;
function stationPylon(F, grp, h0, su) {
  if (!pylonMats) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#1746c4'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(12, 12, 232, 232); g.fillStyle = '#ffffff'; g.fillRect(58, 62, 140, 36); g.fillRect(110, 62, 36, 136);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; const post = new THREE.BoxGeometry(0.26, 5.6, 0.26).translate(0, 2.8, 0), head = new THREE.BoxGeometry(1.7, 1.7, 0.34).translate(0, 6.4, 0); pylonMats = { t: new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.4 }), post, head };
  }
  const spot = [HALL_V1 + 1, HALL_V0 - 1].map((v) => { const p = F.W(h0 - su * 1.2, v, 0), q = roadQuery(p.x, p.z, 14, drivable, RQP); return [v, q.e >= 0 && q.d < q.hw + 0.4 ? 1 : 0]; }).sort((a, b) => a[1] - b[1])[0];
  for (const [geo, mat] of [[pylonMats.post, MM.stationMetal], [pylonMats.head, pylonMats.t]]) { const me = new THREE.Mesh(geo, mat); me.position.set(-spot[0], 0, h0 - su * 1.2); me.castShadow = true; grp.add(me); }
}

// ---------------------------------------------------------------- under your wheels
// the deck (or a ramp) that's holding you up at height h above the ground: its height, or 0
function trackOn(x, z, h) { if (!MAP || !MAP.lines || h < 0) return 0; const k = deckAt(x, z, h + 0.9); return k > 0.02 && h > k - 1 ? k : 0; }
// the side of a ramp, or of the deck where it comes down low: solid from the street
function trackWall(x, z, h) { if (h > 1.8 || !MAP || !MAP.lines || !MAP.lines.length) return false; const k = deckAt(x, z); return k > h + 0.55 && k < (DECK.ramp ? 3.4 : 2.9) && !DECK.plat && !onRoadway(x, z); }
// how steep the deck is that way (metres up per metre along), or null if you're not on it
function trackSlope(x, z, fx, fz, h) {
  const k = trackOn(x, z, h); if (!k) return null; const c = 1.6, a = deckAt(x + fx * c, z + fz * c, h + 1.3), b = deckAt(x - fx * c, z - fz * c, h + 1.3), g = GH(x, z), A = a > 0 ? GH(x + fx * c, z + fz * c) + a : null, B = b > 0 ? GH(x - fx * c, z - fz * c) + b : null;
  return A !== null && B !== null ? clamp((A - B) / (2 * c), -0.5, 0.5) : A !== null ? clamp((A - g - k) / c, -0.5, 0.5) : B !== null ? clamp((g + k - B) / c, -0.5, 0.5) : 0;
}
// the parapets keep you on it. half: half your width. Returns null, or { over: metres pushed back, into: how squarely you
// ran at it, to: the heading along the track nearest yours }
const _tk = { over: 0, into: 0, to: 0, dx: 0, dz: 0 };
function trackKeep(x, z, psi, h, half) {
  const k = trackOn(x, z, h); if (k < 0.9 || DECK.plat) return null;
  const lo = DECK.lo + half, hi = DECK.hi - half, mid = (DECK.lo + DECK.hi) / 2, want = lo < hi ? clamp(DECK.s, lo, hi) : mid, ds = want - DECK.s; if (Math.abs(ds) < 1e-4) return null;
  const out = -Math.sign(ds), into = (Math.sin(psi) * -DECK.tz + Math.cos(psi) * DECK.tx) * out, a = Math.atan2(DECK.tx, DECK.tz);
  _tk.over = Math.abs(ds); _tk.into = into; _tk.to = Math.abs(wrapPi(a - psi)) < Math.PI / 2 ? a : a + Math.PI; _tk.dx = -DECK.tz * ds; _tk.dz = DECK.tx * ds; return _tk;
}
// a kerb's worth of step onto it is a step, not a launch
function trackLift(o, g, v, d) { const st = g - o.Y; if (!o.air && st > 0.1 + Math.abs(v) * d * 0.6 && st < 1) { o.Y += st; o.g = o.Y; o.vy = 0; } }

// ---------------------------------------------------------------- you, on the railway
const TRK = { on: false, hid: false, li: -1, at: 0, y: 0, saidT: -1e9, hornT: 0 };
function trackStep(d) {
  const car = FOOT.on && FOOT.car, inside = S.riding || S.crashed || (FOOT.on && (FOOT.store || FOOT.air)), x = car ? car.x : FOOT.on ? FOOT.x : S.x, z = car ? car.z : FOOT.on ? FOOT.z : S.z, y = car ? carUp(car) : FOOT.on ? FOOT.y || 0 : S.vb ? S.vb.Y - GH(S.x, S.z) : 0;
  const k = inside ? 0 : trackOn(x, z, y); TRK.on = k > 0 && !DECK.plat; TRK.y = y; TRK.hornT -= d;
  if (TRK.on) { TRK.li = DECK.li; TRK.at = DECK.at; }
  const was = TRK.hid; TRK.hid = k > 3; if (TRK.hid && heli && heli.on && Math.hypot(heli.x - x, heli.z - z) < 110) TRK.hid = false;          // (the helicopter still sees you)
  if (TRK.hid && !was && !(FOOT.on && !car) && performance.now() - TRK.saidT > 20000) { TRK.saidT = performance.now(); popup(stars() ? `Up on the ${TRANSIT[cityKey] || 'tracks'} · the cops can't follow you here` : `On the ${TRANSIT[cityKey] || 'tracks'} rails · watch for trains`, 'good'); }
}
// how far in front of this train you are, along its own track (null: you're not on it)
const trackAhead = (t) => TRK.on && TRK.li === t.line && TRK.y > t.h - 1.5 && TRK.y < t.h + 3 ? (TRK.at - t.s) * t.dir : null;
// a train that has stopped for you goes back the way it came
function backTrain(t) { t.s -= t.dir * (t.cars.length - 1) * CAR_PITCH; t.dir = -t.dir; t.v = 0; t.nextSt = null; t.atSt = null; t.dwell = 0; t.waitT = 0; placeTrain(t); }
function trainHitsYou(t) {
  const car = FOOT.on && FOOT.car; if (t.v < 2 || t.h < -0.6 || S.riding || S.crashed) return;
  const x = car ? car.x : S.x, z = car ? car.z : S.z, y = car ? carUp(car) : S.y || 0; if ((FOOT.on && !car) || y < t.h - 1.2 || y > t.h + 3.4) return;
  const hw = car ? 2.3 : 1.6, hl = CAR_LEN / 2 + (car ? 1.8 : 0);
  for (const cg of t.cars) {
    const dx = x - cg.position.x, dz = z - cg.position.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue; const a = cg.rotation.y, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a);
    if (Math.abs(lx) > hw || Math.abs(lz) > hl) continue;
    if (!car) { crash('Hit by a train', 'car', null, t.v + S.v); return; }
    if ((car.trainCd || 0) > performance.now()) return; car.trainCd = performance.now() + 1200;
    // shunted along the line in front of it
    const fx = Math.sin(a), fz = Math.cos(a), rel = Math.abs(t.v - (Math.sin(DRIVE.yaw) * fx + Math.cos(DRIVE.yaw) * fz) * DRIVE.v); car.x += fx * 1.2; car.z += fz * 1.2; DRIVE.v = (Math.cos(DRIVE.yaw - a) >= 0 ? 1 : -1) * t.v * 1.15; DRIVE.hp -= rel * 2.2; dentCar(car, -fx, -fz, rel); sfx.metal(Math.min(1, rel / 14)); S.shake = Math.max(S.shake, 0.5); popup('Hit by a train', 'bad'); t.v *= 0.6; return;
  }
}

// ---------------------------------------------------------------- finding it: the maps and the phone
const TRACK_BLUE = '#5f93ff';
// the lines, stations (a T on a blue disc) and ramps on the round map; the nearest station stays on its rim when it's out of view
function drawTrackBlips(g, P, W = 170) {
  const m = MAP; if (!m || !m.lines || !m.lines.length) return; const c = W / 2, near = (x, y, r) => Math.hypot(x - c, y - c) < c + r;
  g.save(); g.lineJoin = 'round';
  for (const ln of m.lines) {
    let on = false; g.beginPath(); for (let i = 0; i + 1 < ln.xs.length; i++) { if (Math.min(ln.hs[i], ln.hs[i + 1]) < -4) { on = false; continue; } const [x0, y0] = P(ln.xs[i], ln.zs[i]), [x1, y1] = P(ln.xs[i + 1], ln.zs[i + 1]); if (Math.max(x0, x1) < -9 || Math.min(x0, x1) > W + 9 || Math.max(y0, y1) < -9 || Math.min(y0, y1) > W + 9) { on = false; continue; } if (!on) g.moveTo(x0, y0); g.lineTo(x1, y1); on = true; }
    g.strokeStyle = 'rgba(8,12,24,.85)'; g.lineWidth = 5; g.stroke(); g.strokeStyle = TRACK_BLUE; g.lineWidth = 2.6; g.stroke();
  }
  const seen = []; let best = null, bd = 1e9;
  for (const ln of m.lines) for (const st of ln.stations) { const [x, y] = P(st.px, st.pz), d = Math.hypot(x - c, y - c); if (d < bd) { bd = d; best = [x, y, d]; } if (near(x, y, -6) && !seen.some((q) => Math.hypot(q[0] - x, q[1] - y) < 9)) { seen.push([x, y]); stationBlip(g, x, y, 6.5); } }
  if (best && !near(best[0], best[1], -6)) stationBlip(g, c + (best[0] - c) / best[2] * (c - 9), c + (best[1] - c) / best[2] * (c - 9), 5.5);
  for (const r of m.allRamps || []) { const [x, y] = P(r.x, r.z); if (near(x, y, -5)) trackRampBlip(g, x, y, 6); }
  g.restore();
}
function stationBlip(g, x, y, r) { g.fillStyle = '#1f55d6'; g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - r * 0.52, y - r * 0.55, r * 1.04, r * 0.3); g.fillRect(x - r * 0.16, y - r * 0.55, r * 0.32, r * 1.15); }
function trackRampBlip(g, x, y, r) { g.fillStyle = '#ffc021'; g.strokeStyle = '#17120a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - r, y + r * 0.7); g.lineTo(x + r, y + r * 0.7); g.lineTo(x + r, y - r * 0.8); g.closePath(); g.fill(); g.stroke(); }
function nearRamps(x, z, n = 1) { return ((MAP && MAP.allRamps) || []).map((r) => ({ r, d: Math.hypot(r.x - x, r.z - z) })).sort((a, b) => a.d - b.d).slice(0, n); }
function nearStations(x, z, n) {
  const L = []; for (const ln of MAP.lines) for (const st of ln.stations) { const d = Math.hypot(st.px - x, st.pz - z), o = L.find((q) => q.st.name === st.name); if (!o) L.push({ st, d }); else if (d < o.d) { o.st = st; o.d = d; } } return L.sort((a, b) => a.d - b.d).slice(0, n);
}
function tracksApp() {
  const nm = TRANSIT[cityKey] || 'Trains', any = MAP && MAP.lines && MAP.lines.length;
  phoneScreen(esc(nm), any ? 'Trains, and the way up onto the tracks. The police can\'t follow you up there: stay on the rails and they lose you.' : `No trains near you in ${esc(C.name)}.`); if (!any) return;
  const go = (x, z, name) => () => { closeStoreMenu(); if (setDestination(x, z, name)) popup(`GPS: ${name}`, 'place'); };
  const R = nearRamps(S.x, S.z, 4); if (R.length) storeMenu.insertAdjacentHTML('beforeend', '<p>Ramps up to the tracks (bike or car)</p>');
  for (const { r, d } of R) phoneBtn(esc(r.st.name), 'GPS', { sub: `${fmtDist(d)} away`, fn: go(r.x, r.z, r.name) });
  storeMenu.insertAdjacentHTML('beforeend', '<p>Stations</p>');
  for (const { st, d } of nearStations(S.x, S.z, 8)) { const F = stationFrame(st), p = F.W(F.hallStart - F.su * 2, (HALL_V0 + HALL_V1) / 2, 0); phoneBtn(esc(st.name), 'GPS', { sub: `${fmtDist(d)} away · ${F.under ? 'underground' : F.h > 3 ? 'elevated' : 'street level'}`, fn: go(p.x, p.z, `${st.name} station`) }); }
}
