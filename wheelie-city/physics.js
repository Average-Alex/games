'use strict';
// Wheelie City — gravity. Nothing is glued to the road: every vehicle (and you on foot) has a real height and a real
// vertical speed. While the road pushes back you're on it; when it falls away faster than gravity can pull you down
// (over the crest of a hill, off the lip of a ramp, off a roof) you're flying, on whatever speed and angle you left with.
//
//   vstep()        the one rule for all of them: ride the ground, leave it, fall, land
//   bikeContact()  the bike on the ground: load over crests and dips, take-off; bikeAir(): flips, tricks, landings
//   carBody()      your car: springs, pitch and roll, jumps, landing damage;  unitBody(): the same for traffic and cops
//   shove()        momentum in crashes and explosions: a hit car slides, spins and can be thrown
//   footFall()     on foot: jump, step off roofs, fall damage, bail out of aircraft with a parachute
//   RAMPS          stunt ramps round the city (Miami has no hills): up either end, and a good run at one puts you on a roof
//   deckAt()       the elevated railway is solid: land on it, ride along it
//
// The rest of the game keeps y as "height above the local ground" (terrain.js); here heights are absolute: GH + y.

// ---------------------------------------------------------------- stunt ramps
const RAMPS = [], RAMP_BAD = new Map();
const rampK = (t) => 0.35 * t + 0.65 * t * t;             // a curved kicker: gentle in, steep off the lip
function rampFind(x, z) {
  for (const r of RAMPS) {
    const dx = x - r.x, dz = z - r.z, f = dx * r.fx + dz * r.fz; if (f < 0 || f > r.L * 2 + RAMP_TOP) continue;
    if (Math.abs(dx * r.fz - dz * r.fx) <= r.W / 2) return r;
  }
  return null;
}
// how far up it you are, 0 to 1, from whichever end: both ends go up, to a short flat top
const RAMP_TOP = 1.2, rampT01 = (r, f) => f <= r.L ? f / r.L : f <= r.L + RAMP_TOP ? 1 : Math.max(0, 2 - (f - RAMP_TOP) / r.L);
function RH(x, z) { if (!RAMPS.length) return 0; const r = rampFind(x, z); return r ? r.H * rampK(rampT01(r, (x - r.x) * r.fx + (z - r.z) * r.fz)) : 0; }
// the ramp's own slope along a heading
function RS(x, z, fx, fz) { if (!RAMPS.length) return 0; const r = rampFind(x, z); if (!r) return 0; const f = (x - r.x) * r.fx + (z - r.z) * r.fz; if (f > r.L && f < r.L + RAMP_TOP) return 0; return (f <= r.L ? 1 : -1) * r.H / r.L * (0.35 + 1.3 * rampT01(r, f)) * (r.fx * fx + r.fz * fz); }
let rampMats = null;
function rampMesh(r) {
  if (!rampMats) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const g = cv.getContext('2d'), rn = mulberry(77);
    g.fillStyle = '#b08a5c'; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rn() < 0.5 ? '70,42,18' : '225,190,140'},${0.05 + rn() * 0.12})`; g.fillRect(rn() * 256, 0, 1 + rn() * 2, 512); }
    g.fillStyle = 'rgba(40,25,12,.6)'; for (const y of [128, 256, 384]) g.fillRect(0, y - 1, 256, 3); g.fillRect(127, 0, 2, 512);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,18,18,${0.05 + rn() * 0.12})`; g.fillRect(40 + rn() * 170, rn() * 400, 5 + rn() * 9, 90 + rn() * 120); }        // tyre marks
    for (let k = 0; k < 3; k++) { g.strokeStyle = '#ff7a1a'; g.lineWidth = 16; g.beginPath(); g.moveTo(50, 200 + k * 90); g.lineTo(128, 140 + k * 90); g.lineTo(206, 200 + k * 90); g.stroke(); }
    for (let x = -32; x < 256; x += 48) { g.fillStyle = '#ffd200'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 24, 0); g.lineTo(x + 48, 36); g.lineTo(x + 24, 36); g.fill(); g.fillStyle = '#17181b'; g.beginPath(); g.moveTo(x + 24, 0); g.lineTo(x + 48, 0); g.lineTo(x + 72, 36); g.lineTo(x + 48, 36); g.fill(); }
    rampMats = [new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), roughness: 0.85, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ color: '#33363c', roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide })];
  }
  const N = 12, top = new GeoBuf(false, true), side = new GeoBuf(); let far = false;                  // (far: the other end, a mirror of this one)
  const at = (t, s, k) => { const f = far ? r.L * (2 - t) + RAMP_TOP : r.L * t, x = r.x + r.fx * f + r.fz * s, z = r.z + r.fz * f - r.fx * s, g = GH(x, z); return [x, g + 0.05 + (r.H * rampK(t) - 0.05) * k + (k ? 0.02 : 0), z]; };
  const tri = (b, A, B, C2, uv) => { const n = new THREE.Vector3().subVectors(new THREE.Vector3(...B), new THREE.Vector3(...A)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...C2), new THREE.Vector3(...A))).normalize(); if (uv && n.y < 0) n.negate(); [A, B, C2].forEach((p, i) => b.v(p[0], p[1], p[2], n.x, n.y, n.z, null, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0)); };
  for (far of [false, true]) for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N, h = r.W / 2, A = at(a, -h, 1), B = at(a, h, 1), C2 = at(b, h, 1), D = at(b, -h, 1);
    tri(top, A, B, C2, [[0, a], [1, a], [1, b]]); tri(top, A, C2, D, [[0, a], [1, b], [0, b]]);
    for (const s of [-h, h]) { const p = at(a, s, 1), q = at(b, s, 1), p0 = at(a, s, 0), q0 = at(b, s, 0); tri(side, p, q, q0); tri(side, p, q0, p0); }
  }
  // the flat top between them, with its posts and braces
  { const h = r.W / 2, two = (t, s, k) => { far = t > 0; return at(1, s, k); };
    for (const [k0, k1, s] of [[0.93, 1, -h], [0.93, 1, h], [0.4, 0.47, -h], [0.4, 0.47, h]]) { const A = two(0, s, k0), B = two(1, s, k0), C2 = two(1, s, k1), D = two(0, s, k1); tri(side, A, B, C2); tri(side, A, C2, D); }
    const A = two(0, -h, 1), B = two(0, h, 1), C2 = two(1, h, 1), D = two(1, -h, 1); tri(top, A, B, C2, [[0, 0.9], [1, 0.9], [1, 0.99]]); tri(top, A, C2, D, [[0, 0.9], [1, 0.99], [0, 0.99]]); }
  const g = new THREE.Group(); g.userData.baked = true;
  const m1 = new THREE.Mesh(top.build(), rampMats[0]), m2 = new THREE.Mesh(side.build(), rampMats[1]);
  for (const m of [m1, m2]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  scene.add(g); return g;
}
function dropRamp(i) { const r = RAMPS[i]; r.g.children.forEach((m) => m.geometry.dispose()); scene.remove(r.g); RAMPS.splice(i, 1); }
function clearRamps() { while (RAMPS.length) dropRamp(0); RAMP_BAD.clear(); }
// is there room here: open ground under the ramp, a clear run-up, and somewhere to come down
function rampFits(r, curbside) {
  const loaded = (x, z) => { const t = tiles.get(MAP.tkey(x, z)); return t && t.detail; };
  const at = (f, s) => [r.x + r.fx * f + r.fz * s, r.z + r.fz * f - r.fx * s];
  const TL = r.L * 2 + RAMP_TOP;
  for (const f of [-16, 0, TL, TL + 22]) { const [x, z] = at(f, 0); if (!loaded(x, z)) return null; }
  for (let f = -1; f <= TL + 1; f += 1.2) for (const s of [-r.W / 2, 0, r.W / 2]) { const [x, z] = at(f, s); if (hitAt(x, z, 0.35) || landAt(x, z) === 1 || (!curbside && onRoadway(x, z))) return false; }
  for (let f = -14; f < 0; f += 1.5) { const [x, z] = at(f, 0); if (hitAt(x, z, 0.5) || landAt(x, z) === 1) return false; }
  // past it: clear ground, or a building low enough to land on (that's what it's for)
  for (let f = TL; f < TL + 26; f += 1.5) { let roof = false; for (const s of [-1, 1]) { const [x, z] = at(f, s); if (landAt(x, z) === 1 && !onRoadway(x, z)) return false; const b = solidBuildingAt(x, z, 0.3); if (b >= 0) { if (f < TL + 7 || MAP.bH[b] > 15) return false; roof = true; continue; } const h = hitAt(x, z, 0.4); if (h && hitHeight(h) > 3) return false; } if (roof) break; }
  if (AIRCRAFT.some((a) => Math.hypot(a.x - r.x, a.z - r.z) < 22)) return false;
  return true;
}
let rampT = 0;
function updateRamps(dt) {
  if (!MAP || quality === undefined) return;
  rampT -= dt; if (rampT > 0) return; rampT = 0.4;
  for (let i = RAMPS.length - 1; i >= 0; i--) if (RAMPS[i].city !== cityKey || Math.hypot(RAMPS[i].x - S.x, RAMPS[i].z - S.z) > 330) dropRamp(i);
  const CS = 170, ci = Math.floor(S.x / CS), cj = Math.floor(S.z / CS);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const key = `${cityKey}|${i}|${j}`; if (RAMPS.some((r) => r.key === key)) continue;
    let k = RAMP_BAD.get(key) || 0; if (k >= 26) continue;
    for (let n = 0; n < 3 && k < 26; n++, k++) {
      const x = (i + 0.1 + hash2(i * 31 + k, j, 301) * 0.8) * CS, z = (j + 0.1 + hash2(i, j * 17 + k, 302) * 0.8) * CS; let r = null, curb = false;
      if (k % 2) {
        // in the curb lane of an ordinary street, pointing the way the traffic goes
        const q = roadQuery(x, z, 40, (e) => { const R = RC[MAP.eCls[e]]; return R.drive && !R.hwy && R.park > 0.9 && MAP.eLen[e] > 70 && !(MAP.eFlag[e] & (F_BRIDGE | F_TUNNEL)); }); if (q.e < 0) continue;
        const e = q.e, one = MAP.eFlag[e] & F_ONEWAY, L = MAP.eLen[e], dir = one || hash2(i, j, 303) < 0.5 ? 1 : -1; edgePoint(e, clamp(q.s, 30, Math.max(30, L - 34)), EP);
        const fx = EP.tx * dir, fz = EP.tz * dir, off = MAP.eHW[e] - 1.15; r = { x: EP.x - fz * off, z: EP.z + fx * off, fx, fz, L: 6.6, W: 2.5, H: 2.0 }; curb = true;
      } else {
        const lc = landAt(x, z); if (lc === 1 || lc === 3 || lc === 6) continue;
        const a = hash2(i + k, j, 304) * TAU; r = { x, z, fx: Math.sin(a), fz: Math.cos(a), L: 9.5, W: 4.6, H: 3.4 };
      }
      const ok = rampFits(r, curb); if (ok === null) { n = 9; k--; break; } if (!ok) continue;
      if (RAMPS.some((o) => Math.hypot(o.x - r.x, o.z - r.z) < 60)) continue;
      r.key = key; r.city = cityKey; r.g = rampMesh(r); RAMPS.push(r); break;
    }
    RAMP_BAD.set(key, Math.max(0, k));
    if (RAMPS.length > 10) return;
  }
}
function drawRampBlips(g, P) { g.fillStyle = '#ff7a1a'; g.strokeStyle = '#1a0c02'; g.lineWidth = 1.5; for (const r of RAMPS) { const [px, py] = P(r.x, r.z); g.beginPath(); g.moveTo(px, py - 5); g.lineTo(px + 5, py + 4); g.lineTo(px - 5, py + 4); g.closePath(); g.fill(); g.stroke(); } }

// ---------------------------------------------------------------- heights
// what holds you up at (x, z), above the local ground: a ramp, or a roof you're already above
function floorRel(x, z, yRel) {
  let f = RH(x, z);
  if (yRel > 1.8 && MAP) { const b = solidBuildingAt(x, z, 0); if (b >= 0) { const rt = roofTop(b, x, z); if (yRel >= rt - 0.7) f = Math.max(f, rt); } }
  if (MAP) { const k = deckAt(x, z, yRel + 0.9); if (k > 0.02) f = Math.max(f, k); }
  return f;
}
// the elevated railway's deck (or a station platform beside it) at (x, z), above the local ground; -1 if there's none.
// DECK then says which way it runs and how far across it you are
const DECK = { px: 0, pz: 0, tx: 0, tz: 1, s: 0, h: 0, plat: false, li: -1, at: 0, lo: -1.9, hi: 1.9, ramp: null }, DECK_C = 40, DECK_W = 1.9;
// (lo to hi: how far across you can drive there; ramp: you're on a service ramp up to it, tracks.js; yMax: nothing higher than this)
function deckAt(x, z, yMax = 1e9) {
  const m = MAP; if (!m || !m.lines) return -1;
  if (!m.deckG) {
    m.deckG = new Map(); const put = (cx, cz, v) => { const k = cx * 100003 + cz; let a = m.deckG.get(k); if (!a) m.deckG.set(k, a = []); if (!a.includes(v)) a.push(v); };
    m.lines.forEach((ln, li) => { for (let i = 0; i < ln.xs.length - 1; i++) { if (Math.max(ln.hs[i], ln.hs[i + 1]) < 0.05) continue; const x0 = ln.xs[i], z0 = ln.zs[i], dx = ln.xs[i + 1] - x0, dz = ln.zs[i + 1] - z0, n = Math.ceil(Math.hypot(dx, dz) / 12) || 1; for (let k = 0; k <= n; k++) for (const ox of [-8, 8]) for (const oz of [-8, 8]) put(Math.floor((x0 + dx * k / n + ox) / DECK_C), Math.floor((z0 + dz * k / n + oz) / DECK_C), li * 65536 + i); } });
  }
  const a = m.deckG.get(Math.floor(x / DECK_C) * 100003 + Math.floor(z / DECK_C)); if (!a) return -1;
  let best = -1;
  for (const code of a) {
    const li = code >> 16, ln = m.lines[li], i = code & 0xffff, x0 = ln.xs[i], z0 = ln.zs[i], dx = ln.xs[i + 1] - x0, dz = ln.zs[i + 1] - z0, L = Math.hypot(dx, dz); if (L < 0.01) continue;
    const s = ((x - x0) * -dz + (z - z0) * dx) / L; if (s > 6.4 || s < -6.4) continue; const t = ((x - x0) * dx + (z - z0) * dz) / (L * L), e = 0.02 + (0.2 + Math.abs(s) * 0.12) / L; if (t < -e || t > 1 + e) continue;
    const h = ln.hs[i] + (ln.hs[i + 1] - ln.hs[i]) * clamp(t, 0, 1), at = ln.cs[i] + clamp(t, 0, 1) * L; if (h < 0.02) continue;
    let y = -1, plat = false, ramp = null, lo = -DECK_W, hi = DECK_W;
    if (Math.abs(s) <= DECK_W) y = h; else if (s > 0 && s < 5.5 && ln.stations.some((q) => Math.abs(q.s - at) < PLAT_LEN / 2)) { plat = true; y = h + 1; }
    if (!plat && m.trackRamps) for (const r of m.trackRamps[li]) {
      const u = (at - r.s0) * r.dir; if (u < 0 || u > r.L + r.M) continue; const w = s * r.side, o = rampOuter(r, u), join = u >= r.L - RAMP_OPEN;
      if (y >= 0) { if (join) { if (r.side > 0) hi = Math.max(hi, o); else lo = Math.min(lo, -o); } }
      else if (w > DECK_W && w <= o) { ramp = r; y = h * rampProf(u / r.L); if (r.side > 0) { hi = o; lo = join ? -DECK_W : DECK_W; } else { lo = -o; hi = join ? DECK_W : -DECK_W; } }
    }
    if (y < 0 || y > yMax || y <= best) continue;
    best = y; DECK.px = x0 + dx * t; DECK.pz = z0 + dz * t; DECK.tx = dx / L; DECK.tz = dz / L; DECK.s = s; DECK.h = h; DECK.plat = plat; DECK.li = li; DECK.at = at; DECK.lo = lo; DECK.hi = hi; DECK.ramp = ramp;
  }
  return best;
}
// off the lip of a ramp: a good kick upwards, and if there's a roof or the railway up ahead that the bike could make,
// enough to clear its edge. (More than a real ramp would give you: that's the fun of it)
function rampLaunch(o, x, z, fx, fz, v) {
  if (v < 4) return; let vy = Math.max(o.vy, 0) * 1.3;
  for (let s = 4; s < 80; s += 1.5) {
    const px = x + fx * s, pz = z + fz * s, b = solidBuildingAt(px, pz, 0.3); let top = b >= 0 ? roofTop(b, px, pz) : -1; if (b < 0) { const k = deckAt(px, pz); if (k > 2.5) top = k + 0.6; } if (top < 0) continue;
    const t = Math.max(0.2, (s - 1) / v), need = (GH(px, pz) + top + 1.1 - o.Y) / t + 0.5 * G * t; if (need >= 21) break;
    // come down on it, a little way in, rather than sail right over
    let deep = 0; while (deep < 24 && (b >= 0 ? solidBuildingAt(px + fx * (deep + 2), pz + fz * (deep + 2), 0) === b : false)) deep += 2;
    const t2 = (s + (b >= 0 ? Math.min(9, deep * 0.45, v * 0.3) : 1.9)) / v, land = (GH(px, pz) + top - (b >= 0 ? 0 : 0.6) - o.Y) / t2 + 0.5 * G * t2; if (s < 50 || need > vy) vy = b >= 0 ? Math.max(need, land) : Math.max(land, need - 1.5); break;
  }
  o.vy = vy;
}
const HIT_H = { 'Hit the barrier': 0.85, 'Hit the railing': 1.15, 'Hit a hedge': 1.4, 'Hit a wall': 1.3, 'Hit a tree': 6, 'Hit a lamp post': 8, 'Hit a traffic light': 6.2, 'Hit a sign post': 2.8, 'Hit a bus shelter': 2.6, 'Hit a bus stop sign': 2.8, 'Hit a pillar': 9, 'Hit a hydrant': 0.85, 'Hit a bench': 0.9, 'Hit a power box': 1.15, 'Hit a power pole': 8, 'Hit a fence': 2.5, 'Hit a concrete block': 1.1, 'Hit a picnic table': 0.8, 'Hit a food truck': 3, 'Hit a coffee cart': 1.6, 'Hit a planter': 0.6, 'Hit a billboard pole': 9, 'Hit a mailbox': 1.3, 'Hit a phone booth': 2.3, 'Hit a bollard': 1, 'Hit a bike rack': 0.9, 'Hit an ice cream cart': 2.2, 'Hit a dumpster': 1.45, 'Hit scaffolding': 5.2 };
const hitHeight = (l) => HIT_H[l] ?? 1.45;
// hitAt for something h metres up: it clears whatever is lower than that
function hitAtH(x, z, pad, h) {
  if (trackOn(x, z, h)) return null; if (trackWall(x, z, h)) return 'Hit a wall';          // (up on the railway, or into the side of a ramp to it: tracks.js)
  if (h < 0.8) return hitAt(x, z, pad);
  const b = solidBuildingAt(x, z, pad); if (b >= 0 && !onRoadway(x, z)) return roofTop(b, x, z) > h + 0.7 ? 'Hit a wall' : null;
  const l = hitAt(x, z, pad); if (l === 'Hit a pillar') { const k = deckAt(x, z); if (k > 0 && h > k - 1) return null; } return l && h < hitHeight(l) ? l : null;
}
const waterAt = (x, z) => landAt(x, z) === 1 && !roadQuery(x, z, 8, null, RQP).in;

// ---------------------------------------------------------------- the rule
// o: { Y: height, vy, g: ground under it last step, air, airT, load }. g1: the ground's height under it now.
// load is how hard the ground pushes back: 1 at rest, under 1 over a crest, more in a dip, 0 in the air.
const vbody = (Y) => ({ Y, vy: 0, g: Y, air: false, airT: 0, load: 1, peak: 0 });
function vstep(o, g1, d) {
  if (!o.air) {
    const fall = o.Y + o.vy * d - 0.5 * G * d * d;
    if (g1 < fall - 1e-4) { o.air = true; o.airT = d; o.Y = fall; o.vy -= G * d; o.g = g1; o.load = 0; o.peak = o.Y - g1; return null; }
    const vg = clamp((g1 - o.Y) / d, -60, 60), acc = (vg - o.vy) / d;
    o.load += (clamp(1 + acc / G, 0, 3.5) - o.load) * Math.min(1, d * 22); o.vy = vg; o.Y = o.g = g1; return null;
  }
  o.vy -= G * d; o.Y += o.vy * d; o.airT += d; o.peak = Math.max(o.peak, o.Y - g1);
  const vg = Math.abs(g1 - o.g) > 0.6 ? 0 : (g1 - o.g) / d; o.g = g1;
  if (o.Y > g1) return null;
  const ev = { impact: Math.max(0, vg - o.vy), t: o.airT, vy: o.vy, peak: o.peak };
  o.Y = g1; o.vy = vg; o.air = false; o.airT = 0; o.load = 1 + Math.min(2, ev.impact * 0.25); return ev;
}
// a spring and damper (suspension): s.p position, s.v speed
function spring(s, target, k, c, d) { s.v += ((target - s.p) * k - s.v * c) * d; s.p += s.v * d; }

// ---------------------------------------------------------------- the bike
// how hard a landing each bike takes (m/s straight into the ground) and how far its suspension moves (m)
function bikeSusp(B) { return B.style === 'scooter' ? { max: 4.6, travel: 0.03 } : B.style === 'grom' ? { max: 8, travel: 0.09 } : B.knobby ? { max: 13.5, travel: 0.26 } : B.style === 'smc' ? { max: 11.5, travel: 0.2 } : { max: 9, travel: 0.11 }; }
// how far the wheels are above the ground at x, z (somebody standing there is about 1.7 m tall)
const bikeAbove = (x, z) => S.vb ? S.vb.Y - GH(x, z) : S.y || 0;
const bikeAirborne = () => !!(S.vb && S.vb.air && S.vb.airT > 0.1);
function bikeInit() { const f = floorRel(S.x, S.z, S.y || 0); S.vb = vbody(GH(S.x, S.z) + f); S.cy = Math.max(0, (S.y || 0) - f); if (S.cy > 0.4) S.cy = 0; S.hv = { p: 0, v: 0 }; S.gp = Math.atan(bikeSlope()); S.pitch = S.gp; S.pitchV = 0; }
function bikeSlope() {
  const fx = Math.sin(S.psi), fz = Math.cos(S.psi), L = BIKES[bikeKey].L;
  const up = S.vb ? S.vb.Y - GH(S.x, S.z) : 0, tr = S.vb && !rampFind(S.x, S.z) ? trackSlope(S.x, S.z, fx, fz, up) : null; if (tr !== null) return tr;
  return (S.y > 2 && up > 1.8 && !rampFind(S.x, S.z)) ? 0 : (GH(S.x + fx * L, S.z + fz * L) - GH(S.x - fx * 0.3, S.z - fz * 0.3)) / (L + 0.3) + RS(S.x, S.z, fx, fz);
}
// after the bike has moved along the ground: is it still on it? (true: it crashed)
function bikeContact(d, gy) {
  const o = S.vb, B = BIKES[bikeKey]; let g0 = GH(S.x, S.z), f = floorRel(S.x, S.z, o.Y - g0);
  S.cy += (gy - S.cy) * Math.min(1, d * 18);
  // into the side of a ramp: it turns you along it, and you lose some speed
  const R = RAMPS.length ? rampFind(S.x, S.z) : null;
  if (R && g0 + f - o.Y > 0.42 + Math.abs(S.v) * d * 1.3) {
    const dx = S.x - R.x, dz = S.z - R.z, s = dx * R.fz - dz * R.fx, w = (s < 0 ? -1 : 1) * (R.W / 2 + 0.12) - s, a = Math.atan2(R.fx, R.fz), to = Math.abs(wrapPi(a - S.psi)) < Math.PI / 2 ? a : a + Math.PI;
    S.x += R.fz * w; S.z -= R.fx * w; S.psi += wrapPi(to - S.psi) * 0.7; if (S.v > 5) sfx.plastic ? sfx.plastic(0.5) : sfx.thump(0.4); S.v *= 0.72; f = floorRel(S.x, S.z, o.Y - GH(S.x, S.z)); g0 = GH(S.x, S.z);
  }
  // on the railway: its parapets keep you on it, unless you mean to go over (keep steering at one)
  const tk = !R && trackOn(S.x, S.z, o.Y - g0) ? (trackLift(o, g0 + f, S.v, d), trackKeep(S.x, S.z, S.psi, o.Y - g0, 0.35)) : null;
  if (!tk) S.railT = 0; else {
    const { over, into, to } = tk, st = keys.has('KeyD') || keys.has('KeyA') || Math.abs(S.steerMouse) > 0.35 || Math.abs(PAD.steer) > 0.35;
    S.railT = over > 0 && into > 0.1 && st ? (S.railT || 0) + d : 0;
    if (S.railT < 0.7 || DECK.ramp) { S.x += tk.dx; S.z += tk.dz; if (into > 0) { S.psi += wrapPi(to - S.psi) * Math.min(1, d * 9); S.v *= 1 - Math.min(0.6, into * d * 2); } }
  }
  const was = o.air; vstep(o, g0 + f, d);
  if (R) { S.offRamp = 0.12; } else S.offRamp = Math.max(0, (S.offRamp || 0) - d);
  if (o.air && !was && (R || S.offRamp > 0)) { S.offRamp = 0; rampLaunch(o, S.x, S.z, Math.sin(S.psi), Math.cos(S.psi), S.v); }
  S.y = S.cy + o.Y - g0;
  // the springs: squashed in a dip and by bumps, stretched over a crest
  const T = bikeSusp(B), rough = (S.surface === 'grass' ? 0.5 : S.surface === 'sand' ? 0.35 : S.surface === 'pave' ? 0.14 : 0.05) * Math.min(1, S.v / 14);
  S.hv.v += (Math.random() - 0.5) * rough * 22 * T.travel * Math.sqrt(d * 120) * 0.25;
  spring(S.hv, clamp(1 - o.load, -2.2, 1) * T.travel * 0.45, 190, 15, d); S.hv.p = clamp(S.hv.p, -T.travel, T.travel * 0.5);
  if (o.air) {
    // off the ground: keep the angle you left at, and let go of the grip-dependent things
    S.pitch = S.gp + S.theta; S.pitchV = clamp(S.omega * 0.5, -1.5, 2.2); S.airRot = 0; S.airDir = S.psi; S.leanIn *= 0.35; S.airFrom = [S.x, S.z]; S.airPts = 0; S.overCars = new Set(); S.airTricks = new Set(); S.skid = 0; S.slideT = 0;
  }
  return false;
}
// in the air: gravity, your body, and the wheels. Lean back to bring the nose up (keep going for a backflip), forward to
// drop it, throttle lifts it a little and the brake drops it (the spinning wheel), steer to turn the bike
function bikeAir(d, B) {
  const o = S.vb, T = S.tricks, handsOff = T.nohand.on;
  const W_ = (keys.has('KeyW') || PAD.gas > 0.3) && !handsOff, brake = (keys.has('KeyS') || PAD.brk > 0.3) && !handsOff, key = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0) + PAD.lean;
  S.thr += ((W_ ? 1 : 0) - S.thr) * Math.min(1, d * 9); S.lean += (clamp(S.leanIn + key, -1, 1) - S.lean) * Math.min(1, d * 8); S.burnSpin = 0; if (S.burnT > 0) endBurnout();
  const red = B.type === 'gas' ? B.engine.redline : S.v / (TAU * B.R) * 60 * B.motor.ratio * 1.3 + 900;
  S.rpm += ((S.thr > 0.3 ? red * 0.97 : B.type === 'gas' ? B.engine.idle : red * 0.6) - S.rpm) * Math.min(1, d * 5);
  // rotation
  const lean = clamp(S.leanIn + key, -1, 1), ang = Math.atan2(o.vy, Math.max(4, S.v));
  let acc = lean * 8.5 / Math.sqrt(B.inertia) + (W_ ? 0.8 : 0) - (brake ? 2.4 : 0);
  if (Math.abs(lean) < 0.15) acc += wrapPi(ang * 0.75 - S.pitch) * 6 - S.pitchV * 2.6; else acc -= S.pitchV * 0.9;      // (hands still: the rider levels it out with the flight)
  S.pitchV = clamp(S.pitchV + acc * d, -6.5, 6.5); S.pitch += S.pitchV * d; S.airRot += S.pitchV * d;
  const st = handsOff ? 0 : clamp(S.steerMouse + (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + PAD.steer, -1, 1);
  S.psi -= st * 1.25 * d; S.roll += (st * 0.55 - (S.roll || 0)) * Math.min(1, d * 3.5);
  S.v = Math.max(0, S.v - (B.drag * S.v * S.v + 0.04) * d);
  const fx = Math.sin(S.airDir), fz = Math.cos(S.airDir); S.x += fx * S.v * d; S.z += fz * S.v * d;
  S.spawnGrace = Math.max(0, (S.spawnGrace || 0) - d); S.hv.p = 0; S.hv.v = 0; spring(S.hv, bikeSusp(B).travel * 0.4, 190, 15, d);
  const h = o.Y - GH(S.x, S.z);
  // what's in the way up here: walls that are higher than you, trees, poles, cars you didn't clear, people
  let hit = hitAtH(S.x + fx * B.L, S.z + fz * B.L, 0.2, h) || hitAtH(S.x, S.z, 0.15, h);
  // just short of the top of a wall: the bike hops up over the edge
  if (hit === 'Hit a wall') { let b = solidBuildingAt(S.x + fx * B.L, S.z + fz * B.L, 0.2); if (b < 0) b = solidBuildingAt(S.x, S.z, 0.15); const rt = b >= 0 ? roofTop(b, S.x + fx * B.L, S.z + fz * B.L) : 0; if (b >= 0 && rt - h < 1.7 && h > 2) { o.Y = GH(S.x, S.z) + rt + 0.1; o.vy = Math.max(o.vy, 1.2); sfx.thump(0.5); hit = null; } }
  if (hit && !(S.spawnGrace > 0 && hit !== 'Hit a wall')) { crash(hit, /pole|post|light|sign|pillar|tree/i.test(hit) ? 'pole' : 'wall'); return; }
  for (const u of units) {
    if (!u.on || h > 6) continue; const dx = S.x + fx * B.L * 0.5 - u.x, dz = S.z + fz * B.L * 0.5 - u.z; if (dx * dx + dz * dz > 30) continue;
    const c = Math.cos(u.yaw), s = Math.sin(u.yaw), ax = dx * c - dz * s, az = dx * s + dz * c; if (Math.abs(ax) > (u.T.W || 1.9) / 2 + 0.25 || Math.abs(az) > (u.T.L || 4.4) / 2 + 0.6) continue;
    if (h < 1.3) { if (u.kind === 'car') { offense(0.8); say(u, pick(Math.random, CURSES_HIT), false); sfx.horn(u); } else if (!u.chasing) addHeat(1); crash(h > 0.8 ? 'Landed on a car' : 'Hit a car', 'car', u, Math.hypot(fx * S.v - Math.sin(u.yaw) * u.v, fz * S.v - Math.cos(u.yaw) * u.v)); return; }
    S.overCars.add(u);
  }
  for (const p of peds) if (p.on && !p.dead && !p.knock && !p.kid && p.hitCd <= 0 && Math.hypot(p.x - S.x, p.z - S.z) < 0.7 && bikeAbove(p.x, p.z) < 1.5) { hitPed(p); if (S.crashed) return; }
  for (const t of TRICKS) if (T[t.key].on) { T[t.key].cur += d; S.airPts += t.rate * 1.6 * d; S.airTricks.add(t.name); }
  const ev = vstep(o, GH(S.x, S.z) + floorRel(S.x, S.z, h), d); S.y = o.Y - GH(S.x, S.z) + S.cy;
  S.gp = Math.atan(bikeSlope()); S.theta = clamp(wrapPi(S.pitch - S.gp), 0, 1.6); S.omega = 0;
  if (ev) bikeLand(ev, B);
}
function bikeLand(ev, B) {
  if (waterAt(S.x, S.z) && S.y < 1.5) { crash('Into the water', 'water'); return; }
  const sl = Math.tan(S.gp), n = Math.sqrt(1 + sl * sl), impact = ev.impact / n, T = bikeSusp(B), rel = wrapPi(S.pitch - S.gp), small = ev.t < 0.22;
  const yawOff = wrapPi(S.psi - S.airDir), flips = Math.round(Math.abs(S.airRot + (Math.sign(S.airRot) * 0.5)) / TAU - 0.12), stuck = TRICKS.find((t) => S.tricks[t.key].on);
  S.hv.v -= impact * 0.5; S.roll *= 0.4;
  if (small && impact < 3) { S.theta = Math.max(0, rel); S.omega = 0; return; }
  // coming down the way the slope goes keeps your speed; into it costs you
  S.v = Math.max(0, (S.v + ev.vy * sl) / (1 + sl * sl)) * Math.max(0.3, Math.cos(yawOff));
  if (stuck && rel < 0.25) { crash(stuck.hands ? 'Hands off the bars' : 'Feet off the pegs', 'loop'); return; }
  // (however high it was, the height doesn't throw you off: only coming down upside down does)
  if (rel > 1.75) { crash('Over-rotated', 'loop'); return; }
  if (rel < -1.25) { crash('Nosedived', 'nose'); return; }
  // down: the tyres bite, the springs take it, dust or rubber smoke
  const hard = Math.min(1.25, impact / T.max); S.theta = clamp(rel, 0, 0.55); S.omega = rel > 0.05 ? -Math.min(3.5, impact * 0.28) : 0; S.wob += (Math.random() - 0.5) * hard * 1.5; if (hard > 0.7) S.v *= 0.86; if (rel < -0.25) S.v *= 0.9;
  S.psi = S.psi - yawOff * 0.45; sfx.thump(Math.min(1, 0.25 + hard)); if (hard > 0.5 && sfx.plastic) sfx.plastic(hard * 0.6);
  S.shake = Math.max(S.shake, reduceMotion ? 0 : hard * 0.28);
  const fx = Math.sin(S.psi), fz = Math.cos(S.psi), soft = S.surface === 'grass' || S.surface === 'sand';
  landingDust(S.x, S.y, S.z, fx, fz, S.v, hard, S.surface);
  if (!soft) { addSkid(S.x, S.z, S.psi, S.cy); S.skid = 0.3; } if (hard > 0.75) spawnSparks(S.x + fx * 0.5, S.y + 0.1, S.z + fz * 0.5, fx * S.v * 0.6, fz * S.v * 0.6, 14);
  // the score
  const dist = Math.hypot(S.x - S.airFrom[0], S.z - S.airFrom[1]);
  if (ev.t < 0.45) return;
  let pts = ev.t * 350 + dist * 12 + S.airPts, tag = [];
  if (flips > 0) { pts += 2500 * flips * flips; tag.push(`${flips > 1 ? flips + '× ' : ''}${S.airRot > 0 ? 'backflip' : 'front flip'}`); }
  if (S.overCars.size) { pts += 400 * S.overCars.size; tag.push(`over ${S.overCars.size} car${S.overCars.size > 1 ? 's' : ''}`); }
  for (const t of S.airTricks) tag.push(t.toLowerCase());
  if (hard < 0.45 && rel > -0.15 && ev.t > 0.7) { pts *= 1.25; tag.push('clean landing'); }
  pts = Math.round(pts * heatMult()); banked += pts;
  popup(`Air ${ev.t.toFixed(1)}s · ${Math.round(dist)} m +${pts.toLocaleString()}`, 'bank'); if (tag.length) popup(tag.join(' + '), 'good');
  const best = store.get('wc-bestair', 0); if (dist > best) { store.set('wc-bestair', +dist.toFixed(1)); if (best > 5) popup(`Longest jump yet: ${Math.round(dist)} m`, 'good'); }
}

// ---------------------------------------------------------------- cars
const CAR_MASS = { hatch: 1200, sedan: 1500, suv: 2100, van: 2300, pickup: 2050, muscle: 1750, truck: 4200, bus: 11000, lux: 1900, coupe: 1550, super: 1450 };
const unitMass = (u) => (u.kind === 'moto' ? 330 : u.kind === 'cop' ? 1950 : CAR_MASS[u.T.type] || 1550);
// how the ground lies under a car: rise along it and across it
function carLie(x, z, yaw, T, out) {
  const s = Math.sin(yaw), c = Math.cos(yaw), a = (T.wb || 1.5) / 2, b = (T.W || 0.8) / 2;
  out.p = Math.atan((GH(x + s * a, z + c * a) - GH(x - s * a, z - c * a)) / (2 * a) + RS(x, z, s, c)); out.r = Math.atan((GH(x + c * b, z - s * b) - GH(x - c * b, z + s * b)) / (2 * b) + RS(x, z, c, -s)); return out;
}
const _lie = { p: 0, r: 0 };
const carUp = (u) => (u.vb ? u.vb.Y - GH(u.x, u.z) : 0);
// your car, once a step after it has moved
function carBody(u, D, d, a, yawRate, base) {
  const g0 = GH(u.x, u.z); if (!u.vb || !D.sp) { u.vb = vbody(g0 + floorRel(u.x, u.z, u.g.position.y > 1.8 ? u.g.position.y : 0)); D.sp = { p: 0, v: 0 }; D.sr = { p: 0, v: 0 }; D.sh = { p: 0, v: 0 }; carLie(u.x, u.z, D.yaw, u.T, _lie); D.pitch = _lie.p; D.roll = _lie.r; D.pitchV = 0; }
  const o = u.vb, was = o.air, h = o.Y - g0, f = floorRel(u.x, u.z, h), onT = !rampFind(u.x, u.z) && trackOn(u.x, u.z, h) > 0; if (onT) trackLift(o, g0 + f, D.v, d); const ev = vstep(o, g0 + f, d);
  if (rampFind(u.x, u.z)) D.offRamp = 0.15; else D.offRamp = Math.max(0, (D.offRamp || 0) - d);
  if (o.air && !was && D.offRamp > 0) { D.offRamp = 0; rampLaunch(o, u.x, u.z, Math.sin(D.yaw) * Math.sign(D.v), Math.cos(D.yaw) * Math.sign(D.v), Math.abs(D.v)); }
  const roof = f > 1.8 && !rampFind(u.x, u.z); if (onT) { _lie.p = Math.atan(trackSlope(u.x, u.z, Math.sin(D.yaw), Math.cos(D.yaw), o.Y - g0) || 0); _lie.r = 0; } else if (roof) _lie.p = _lie.r = 0; else carLie(u.x, u.z, D.yaw, u.T, _lie);
  if (o.air) {
    if (!was) { D.pitchV = -0.1; D.airFrom = [u.x, u.z]; D.rollV = 0; }
    // nose-heavy: it tips forward as it flies; gas and brake shift it a little
    D.pitchV += (-0.42 + (keys.has('KeyW') ? 0.3 : PAD.gas * 0.3) - (keys.has('KeyS') ? 0.5 : PAD.brk * 0.5) - D.pitchV * 0.5) * d; D.pitch += D.pitchV * d; D.roll += ((keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0) - PAD.steer) * -0.35 * d;
  } else { const k = Math.min(1, d * 14); D.pitch += (_lie.p - D.pitch) * k; D.roll += (_lie.r - D.roll) * k; }
  if (ev && ev.t > 0.12) {
    const rel = Math.max(Math.abs(D.pitch - _lie.p), Math.abs(D.roll - _lie.r)), hard = ev.impact; D.sh.v -= hard * 0.42; D.sp.v += (D.pitch - _lie.p) * 5;
    if (waterAt(u.x, u.z)) { D.hp = 0; D.v = 0; popup('Drove into the water', 'bad'); spawnSplash(u.x, u.z, 60); sfx.splash && sfx.splash(); }
    if (hard > 1.5) { sfx.thump(Math.min(1, hard / 9)); S.shake = Math.max(S.shake, Math.min(0.4, hard * 0.03)); for (let i = 0; i < Math.min(2, hard * 0.15); i++) spawnSmoke(u.x + (Math.random() - 0.5) * 2, o.Y - g0 + 0.2, u.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0.7); }
    if (hard > 11) { D.hp = Math.max(Math.min(D.hp, 25), D.hp - (hard - 11) * 2); sfx.metal(Math.min(1, hard / 14)); spawnSparks(u.x, o.Y - g0 + 0.2, u.z, Math.sin(D.yaw) * D.v * 0.6, Math.cos(D.yaw) * D.v * 0.6, 18); }
    if (rel > 0.75) { dentCar(u, Math.sin(D.yaw), Math.cos(D.yaw), 12); D.hp -= rel * 22; D.v *= 0.4; sfx.crash && sfx.crash('car', 0.7); popup('Nosed it in', 'bad'); }
    const dist = Math.hypot(u.x - D.airFrom[0], u.z - D.airFrom[1]); if (ev.t > 0.55) { const pts = Math.round((ev.t * 300 + dist * 8) * heatMult()); banked += pts; popup(`Car jump ${ev.t.toFixed(1)}s · ${Math.round(dist)} m +${pts}`, 'good'); }
  }
  // the body on its springs: squats under power, dives under braking, leans out of corners, floats and bounces
  const load = clamp(o.load, 0, 3); spring(D.sp, o.air ? 0 : clamp(a * 0.0062, -0.075, 0.05), 85, 8.5, d); spring(D.sr, o.air ? 0 : clamp(yawRate * D.v * 0.0085, -0.1, 0.1), 70, 7.5, d);
  spring(D.sh, o.air ? 0.09 : clamp((1 - load) * 0.05, -0.12, 0.06), 130, 10, d); D.sh.p = clamp(D.sh.p, -0.15, 0.13);
  u.g.userData.tilt = false; u.g.rotation.order = 'YXZ'; u.g.position.set(u.x, base + o.Y - g0, u.z); u.g.rotation.set(-D.pitch, D.yaw, D.roll);
  u.body.position.y = D.sh.p; u.body.rotation.set(-D.sp.p, 0, -D.sr.p);
}
// traffic, cops and parked cars
function unitBody(u, d) {
  const gp = u.g.position, g1 = GH(gp.x, gp.z) + (u.parked && u.vb && u.vb.Y - GH(gp.x, gp.z) > 0.6 ? floorRel(gp.x, gp.z, u.vb.Y - GH(gp.x, gp.z)) : 0), base = u.mode === 'graph' && u.e >= 0 && !u.parked ? roadY(RC[MAP.eCls[u.e]].rank) : 0.05; let o = u.vb;
  if (u.parked && o && !o.air && !u.push && o.still && Math.abs(o.g - g1) < 0.01) return;
  if (!o || (!o.air && Math.abs(g1 - o.Y) > 3) || Math.abs(g1 - o.Y) > 200) { o = u.vb = vbody(g1); o.pitch = null; u.hv = { p: 0, v: 0 }; u.dv = { p: 0, v: 0 }; u.lastV = u.v; }
  if (!u.hv || !u.dv) { u.hv = { p: 0, v: 0 }; u.dv = { p: 0, v: 0 }; u.lastV = u.v; }      // (a car you've driven, or one thrown in the air, has a body but no springs yet)
  const ev = vstep(o, g1, d); carLie(gp.x, gp.z, u.g.rotation.y, u.T, _lie);
  if (o.pitch == null) { o.pitch = _lie.p; o.roll = _lie.r; }
  if (o.air) o.pitch -= 0.3 * d; else { const k = Math.min(1, d * 10); o.pitch += (_lie.p - o.pitch) * k; o.roll += (_lie.r - o.roll) * k; }
  if (ev && ev.impact > 1.6 && ev.t > 0.12) { u.hv.v -= ev.impact * 0.4; if (Math.hypot(u.x - S.x, u.z - S.z) < 60) { sfx.thump(Math.min(0.7, ev.impact / 14)); for (let i = 0; i < (ev.impact > 6 ? 1 : 0); i++) spawnSmoke(gp.x + (Math.random() - 0.5) * 2, 0.2, gp.z + (Math.random() - 0.5) * 2, 0, 0, 0.7); } }
  const acc = clamp((u.v - (u.lastV ?? u.v)) / d, -10, 8); u.lastV = u.v;
  spring(u.dv, clamp(acc * 0.007, -0.06, 0.04), 80, 8, d); spring(u.hv, o.air ? 0.08 : clamp((1 - o.load) * 0.05, -0.1, 0.06), 120, 9, d); u.hv.p = clamp(u.hv.p, -0.14, 0.12);
  u.g.userData.tilt = false; u.g.rotation.order = 'YXZ'; u.g.rotation.x = -o.pitch; u.g.rotation.z = o.roll; gp.y = base + o.Y - GH(gp.x, gp.z); o.still = !!u.parked && !o.air && Math.abs(u.hv.v) < 0.01;
}
// traffic eases off for a crest it can't see over; cops in a chase don't
function crestLimit(u, d) {
  u.crT = (u.crT || 0) - d; if (u.crT > 0) return u.crV; u.crT = 0.25;
  if (!HGT.h) return (u.crV = 99);
  const s = Math.sin(u.yaw), c = Math.cos(u.yaw), at = (k) => GH(u.x + s * k, u.z + c * k); let worst = 0;
  for (const k of [2, 8, 14]) worst = Math.max(worst, -(at(k + 4) - 2 * at(k) + at(k - 4)) / 16);
  return (u.crV = worst > 0.004 ? Math.max(5, Math.sqrt(0.6 * G / worst)) : 99);
}
// ---- momentum: a hit car is thrown the way it was hit, slides on its tyres, spins, and drives back to its lane after
function shove(u, vx, vz, vy = 0, spin = 0) {
  if (u.player) { DRIVE.v += vx * Math.sin(DRIVE.yaw) + vz * Math.cos(DRIVE.yaw); return; }
  const p = u.push || (u.push = { x: 0, z: 0, a: 0, vx: 0, vz: 0, w: 0 }); p.vx += vx; p.vz += vz; p.w = clamp(p.w + spin, -5, 5); u.hitT = Math.max(u.hitT || 0, 3);
  if (vy > 1) { if (!u.vb) u.vb = vbody(GH(u.x, u.z)); u.vb.air = true; u.vb.vy = vy; u.vb.airT = 0; if (u.vb.pitch == null) u.vb.pitch = u.vb.roll = 0; }
}
function pushStep(u, d) {
  const p = u.push; if (!p) return; const graph = u.mode === 'graph' && !u.parked, sp = Math.hypot(p.vx, p.vz);
  const dx = p.vx * d, dz = p.vz * d, da = p.w * d;
  if (sp > 0.05) {
    if (buildingAt(u.x + (graph ? p.x : 0) + dx, u.z + (graph ? p.z : 0) + dz, 0.9) >= 0) { if (sp > 3) sfx.metal(Math.min(0.8, sp / 16)); p.vx *= -0.3; p.vz *= -0.3; }
    else if (graph) { p.x += dx; p.z += dz; p.a += da; } else { u.x += dx; u.z += dz; u.yaw += da; }
    if (!(u.vb && u.vb.air)) { const k = Math.max(0, sp - 7.5 * d) / sp; p.vx *= k; p.vz *= k; p.w *= Math.exp(-d * 2.2); if (sp > 9 && Math.random() < d) spawnSmoke(u.x + p.x, 0.2, u.z + p.z, 0, 0, 0.8); }
  } else { p.vx = p.vz = p.w = 0; if (!graph) u.push = null; else if (u.hitT <= 0) { const k = Math.exp(-d * 0.9); p.x *= k; p.z *= k; p.a = wrapPi(p.a) * k; if (Math.abs(p.x) + Math.abs(p.z) + Math.abs(p.a) < 0.06) u.push = null; } }
  if (graph && u.push) { u.x += p.x; u.z += p.z; u.yaw += p.a; }
}
// your car into another: momentum along the line between them, some of it into bending metal
function carHit(u, o, D, dx, dz) {
  const L = Math.hypot(dx, dz) || 1, nx = dx / L, nz = dz / L, fx = Math.sin(D.yaw), fz = Math.cos(D.yaw), op = o.push || { vx: 0, vz: 0 };
  const rel = (fx * D.v - Math.sin(o.yaw) * o.v - op.vx) * nx + (fz * D.v - Math.cos(o.yaw) * o.v - op.vz) * nz; if (rel <= 0.2) return 0; dentCar(u, dx, dz, rel * 0.7); dentCar(o, -dx, -dz, rel);
  const m1 = unitMass(u), m2 = unitMass(o), j = 1.22 * rel * m1 * m2 / (m1 + m2), side = nx * Math.cos(o.yaw) - nz * Math.sin(o.yaw), end = Math.sign(-(nx * Math.sin(o.yaw) + nz * Math.cos(o.yaw)));
  shove(o, nx * j / m2 + Math.sin(o.yaw) * o.v * 0.6, nz * j / m2 + Math.cos(o.yaw) * o.v * 0.6, rel > 17 ? (rel - 14) * 0.28 : 0, side * end * rel * 0.13); o.v = 0; o.rock = Math.min(0.12, rel * 0.008);
  D.v -= j / m1 * (nx * fx + nz * fz); return rel;
}
// an explosion throws cars and people
function blastShove(x, z, R = 26, k = 1) {
  for (const u of units) { if (!u.on || u.player) continue; const dx = u.x - x, dz = u.z - z, r = Math.hypot(dx, dz) || 1; if (r > R) continue; const f = (1 - r / R) * 11 * k * 1500 / unitMass(u); shove(u, dx / r * f, dz / r * f, f * 0.55, (Math.random() - 0.5) * f * 0.4); dentCar(u, -dx, -dz, f * 2.2); }
  for (const p of peds) { if (!p.on || p.dead || p.knock || p.kid) continue; const dx = p.x - x, dz = p.z - z, r = Math.hypot(dx, dz) || 1; if (r > R * 0.7) continue; const f = (1 - r / (R * 0.7)) * 11 * k; p.knock = { vx: dx / r * f, vz: dz / r * f, vy: 2 + f * 0.5, y: 0.1, rot: 0, spin: -5, down: 0 }; p.hitCd = 4; }
}

// ---------------------------------------------------------------- on foot
const CHUTE = { g: null };
function chuteMesh() {
  if (CHUTE.g) return CHUTE.g; const g = new THREE.Group(), n = 14, dome = new THREE.SphereGeometry(3.1, n, 7, 0, TAU, 0, 1.15), c = new Float32Array(dome.attributes.position.count * 3), a = new THREE.Color('#ff5a1f'), b = new THREE.Color('#f4efe4');
  for (let i = 0; i < dome.attributes.position.count; i++) { const k = (i % (n + 1)) % 2 ? a : b; c.set([k.r, k.g, k.b], i * 3); } dome.setAttribute('color', new THREE.BufferAttribute(c, 3)); dome.scale(1, 0.72, 1);
  const m = new THREE.Mesh(dome, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 })); m.position.y = 4.2; m.castShadow = true; g.add(m);
  const L = []; for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; L.push(Math.cos(t) * 2.8, 5.1, Math.sin(t) * 2.8, Math.cos(t) > 0 ? 0.2 : -0.2, 1.5, 0); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#d8d8d8' })));
  g.visible = false; scene.add(g); return (CHUTE.g = g);
}
const footAirborne = () => !!(FOOT.vb && FOOT.vb.air && FOOT.vb.airT > 0.12);
function footFall(d, gy) {
  const F = FOOT, g0 = GH(F.x, F.z); if (F.vb && !F.vb.air && Math.hypot(F.x - F.lx, F.z - F.lz) > 1) F.vb = null;      // (put somewhere new, not walked there)
  F.lx = F.x; F.lz = F.z; if (!F.vb) F.vb = vbody(g0 + floorRel(F.x, F.z, F.y)), F.cy = 0, F.fallV = null;
  const o = F.vb, sp = keys.has('Space'); let h = o.Y - g0;
  if (!sp) F.spUp = true;
  if (!o.air && sp && F.spUp && F.downT <= 0 && !F.menu) { o.air = true; o.vy = 4.7; o.airT = 0; o.peak = 0; F.spUp = false; F.jumpV = F.v; personPlay(F.fig, 'Jog_Fwd_Loop', 0.12, 0.35); }
  if (o.air && h - floorRel(F.x, F.z, h) > 12 && o.vy < -3 && sp && F.spUp && !F.chute) { F.chute = true; F.spUp = false; popup('Parachute open · W glide, A D turn', 'good'); }
  if (F.chute) { o.vy += (-5 - o.vy) * Math.min(1, d * 2.6) + G * d; F.fallV = F.fallV || { x: 0, z: 0 }; const gl = keys.has('KeyW') || PAD.mag > 0.4 ? 9 : 4; F.fallV.x += (Math.sin(F.yaw) * gl - F.fallV.x) * Math.min(1, d * 1.2); F.fallV.z += (Math.cos(F.yaw) * gl - F.fallV.z) * Math.min(1, d * 1.2); }
  else if (o.air) o.vy += o.vy * o.vy * 0.0033 * d;                 // (air drag: a fall tops out about 55 m/s)
  if (o.air && F.fallV) {
    const nx = F.x + F.fallV.x * d, nz = F.z + F.fallV.z * d, b = solidBuildingAt(nx, nz, 0.3);
    if (b >= 0 && roofTop(b, nx, nz) > h + 0.6) { if (Math.hypot(F.fallV.x, F.fallV.z) > 11) footHurt(30, 'Hit a building'); F.fallV.x *= -0.2; F.fallV.z *= -0.2; } else { F.x = nx; F.z = nz; }
  }
  h = o.Y - GH(F.x, F.z); const f = floorRel(F.x, F.z, h), ev = vstep(o, GH(F.x, F.z) + f, d);
  F.cy += (gy - F.cy) * Math.min(1, d * 14); F.y = o.Y - GH(F.x, F.z) + (f > 1.8 ? 0 : F.cy);
  // on a roof, or off it
  const b = f > 1.8 && !rampFind(F.x, F.z) ? solidBuildingAt(F.x, F.z, 0) : -1;
  if (!o.air && b >= 0) { if (!F.roof || F.roof.bi !== b) F.roof = F.wasRoof && F.wasRoof.bi === b ? F.wasRoof : { bi: b, h: MAP.bH[b] }; F.wasRoof = F.roof; } else if (b < 0) F.roof = null;
  const cg = F.chute || CHUTE.g ? chuteMesh() : null; if (cg) { cg.visible = !!F.chute && o.air; cg.position.set(F.x, F.y, F.z); cg.rotation.y = F.yaw; }
  if (!ev) return;
  const soft = F.chute, v = ev.impact; F.chute = false; F.fallV = null; if (cg) cg.visible = false; if (v > 1) sfx.thump(Math.min(0.8, v / 14)); if (!soft && v > 5 && v < 13 && F.fig.actions.Roll) { F.fig.cur = null; personPlay(F.fig, 'Roll', 0.08, 1.4); }
  if (waterAt(F.x, F.z)) { spawnSplash(F.x, F.z, 60); sfx.splash && sfx.splash(); footHurt(200, 'Went in the water'); return; }
  // (a fall hurts, but it never kills you)
  if (!soft && v > 9) { const dmg = Math.min((v - 9) * 4, F.hp - 12); if (dmg > 1) footHurt(dmg, `Fell ${ev.peak.toFixed(0)} m`); } else if (soft) popup('Touchdown', 'good');
}
// jumping out of an aircraft in the air: it flies on without you until it hits something
const DERELICT = [];
function bailOut() {
  const F = FOOT, a = F.air; if (typeof clearDogfight === 'function') clearDogfight();
  F.air = null; F.x = a.x + Math.cos(a.yaw) * 3; F.z = a.z - Math.sin(a.yaw) * 3; F.y = a.y; F.yaw = F.camYaw = a.yaw; F.roof = null; F.v = 0;
  F.vb = vbody(GH(F.x, F.z) + a.y); F.vb.air = true; F.vb.vy = (a.vy || 0) * 0.5 + 1; F.vb.airT = 0.2; F.cy = 0; F.chute = false; F.spUp = !keys.has('Space'); const k = Math.min(0.6, 30 / Math.max(1, Math.hypot(a.vx || 0, a.vz || 0))); F.fallV = { x: (a.vx || 0) * k, z: (a.vz || 0) * k };
  F.fig.g.visible = true; personPlay(F.fig, 'Jog_Fwd_Loop', 0.2, 0.3); speedo.hidden = true; camSnap = true;
  AIRCRAFT.splice(AIRCRAFT.indexOf(a), 1); DERELICT.push(a); a.t = 0; popup('Bailed out · Space opens your parachute', 'cop');
}
function stepDerelicts(d) {
  for (let i = DERELICT.length - 1; i >= 0; i--) {
    const a = DERELICT[i], g0 = GH(a.x, a.z); a.t += d; a.vy = (a.vy || 0) - G * 0.55 * d; a.x += (a.vx || 0) * d; a.z += (a.vz || 0) * d; a.y += a.vy * d - (GH(a.x, a.z) - g0);
    a.pitch = Math.max(-1.1, (a.pitch || 0) - 0.16 * d); a.roll = (a.roll || 0) + 0.25 * d; a.g.position.set(a.x, a.y, a.z); a.g.rotation.set(0, a.yaw, 0); a.body.rotation.set(-a.pitch, 0, a.roll);
    const b = buildingAt(a.x, a.z, 1), down = a.y <= 0 || (b >= 0 && a.y < MAP.bH[b]); if (!down && a.t < 60) continue;
    if (down) { gpuBlast(a.x, Math.max(1, a.y), a.z, a.jet || a.fighter ? 1.7 : 1.1, 0, 0, 0); sfx.boom && sfx.boom(Math.hypot(a.x - S.x, a.z - S.z)); blastShove(a.x, a.z); if (Math.hypot(a.x - FOOT.x, a.z - FOOT.z) < 9 && FOOT.on && FOOT.y < 6) footHurt(90, 'Caught in the explosion'); reportCrime(a.x, a.z, 1.5, true, { outside: true }); }
    if (a.pad) scene.remove(a.pad); dropModel(a); DERELICT.splice(i, 1);
  }
}

// ---------------------------------------------------------------- a following camera that works in real heights
// (the hill under the camera isn't the hill under you: aim and smooth in absolute heights, then hand back "above ground")
const CAMW = { y: 0, ly: 0, t: -1 };
function hillCamera(dt, ex, ey, ez, lx, ly, lz, kp, kl) {
  const now = performance.now(), fresh = camSnap || now - CAMW.t > 250; CAMW.t = now;
  ey = Math.max(ey, GH(ex, ez) + 0.9);
  if (fresh) { camPos.set(ex, 0, ez); CAMW.y = ey; lookAt.set(lx, 0, lz); CAMW.ly = ly; }
  else { const a = 1 - Math.exp(-dt * kp), b = 1 - Math.exp(-dt * kl); camPos.x += (ex - camPos.x) * a; camPos.z += (ez - camPos.z) * a; CAMW.y += (ey - CAMW.y) * (1 - Math.exp(-dt * kp * 1.5)); lookAt.x += (lx - lookAt.x) * b; lookAt.z += (lz - lookAt.z) * b; CAMW.ly += (ly - CAMW.ly) * b; }
  const g = GH(camPos.x, camPos.z); CAMW.y = Math.max(CAMW.y, g + 0.7); camPos.y = CAMW.y - g; lookAt.y = CAMW.ly - g;
  camera.position.copy(camPos); camera.up.set(0, 1, 0); camera.lookAt(lookAt);
}
