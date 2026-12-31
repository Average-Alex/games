'use strict';
// Wheelie City — how well off an area is, and what that does to its streets. Real household incomes, one figure for every
// 250 m (income.js, tools/build_income.py), decide how much litter, graffiti and wear there is, which cars are parked and
// driving, whether yards have hedges or wire fences, how many street trees, who's out walking, and where people without a
// home live. Who somebody is (their looks) never depends on it.
//   streetIncome(e)      0 the poorest streets in town, 1 the richest
//   roughStreets(...)    tents, tarps and bedding along the walls of one tile; called at the end of dressStreets (clutter.js)
//   roughFolk/roughFrame/roughStep   the people living there; called by life.js
// Medium and up: Low draws nothing that stands in the street.
const HOOD = { key: '', inc: new Map() };
function streetIncome(e) {
  if (HOOD.key !== cityKey) { HOOD.key = cityKey; HOOD.inc.clear(); }
  let v = HOOD.inc.get(e); if (v === undefined) { edgePoint(e, MAP.eLen[e] / 2, EP); v = incomeAt(EP.x, EP.z); HOOD.inc.set(e, v); } return v;
}
const hoodBad = (v) => clamp((0.45 - v) / 0.35, 0, 1), hoodGood = (v) => clamp((v - 0.6) / 0.3, 0, 1);
// years of weather on the walls where nobody pays for paint; a fresh coat where they do
const _hdC = new THREE.Color();
function hoodWall(b, col) {
  const m = MAP, bb = b * 4, v = incomeAt((m.bBox[bb] + m.bBox[bb + 2]) / 2, (m.bBox[bb + 1] + m.bBox[bb + 3]) / 2), k = hoodBad(v) * (0.55 + 0.45 * hash2(b, 981)); if (k <= 0) return col.multiplyScalar(1 + 0.05 * hoodGood(v));
  const g = col.r * 0.3 + col.g * 0.59 + col.b * 0.11; return col.lerp(_hdC.setRGB(g * 1.04, g * 0.98, g * 0.88), 0.38 * k).multiplyScalar(1 - 0.3 * k);
}
// homes with bare yards behind a wire fence, instead of hedges and garden walls (map.js, street.js)
const hoodBare = (e, side) => hash2(e, side + 5, 982) < hoodBad(streetIncome(e)) * 0.9;
// which cars belong here
const HOOD_RICH = ['carter', 'roadster', 'urban', 'saba', 'carter', 'phoenix', 'urban', 'trinity', 'roadster', 'carter'], HOOD_POOR = ['kiri', 'ace', 'sigil', 'conquer', 'kiri', 'shvan', 'ace', 'trinity'];
function hoodCar(v, h, model) { const g = hoodGood(v) * 0.7, b = hoodBad(v) * 0.75; return h < g ? HOOD_RICH[Math.floor(h / g * HOOD_RICH.length)] : h < b ? HOOD_POOR[Math.floor(h / b * HOOD_POOR.length)] : model; }
// one of the cars waiting their turn in traffic: likelier one that belongs here
function hoodTraffic() {
  const L = units.filter((x) => !x.on && x.kind === 'car' && !x.own); if (L.length < 2) return L[0]; const v = incomeAt(S.x, S.z), want = Math.random() < hoodGood(v) * 0.5 ? HOOD_RICH : Math.random() < hoodBad(v) * 0.5 ? HOOD_POOR : null;
  const Q = want && L.filter((u) => u.g.userData.car && want.includes(u.g.userData.car.model)); return pick(Math.random, Q && Q.length ? Q : L);
}
// one of the people waiting to turn up: more suits where the money is, more people in work clothes where it isn't
const hoodRole = () => { const v = incomeAt(S.x, S.z), r = Math.random(); return r < 0.08 + 0.4 * v ? 'office' : r > 0.72 + 0.24 * v ? 'worker' : 'street'; };
function hoodPed() {
  const L = peds.filter((x) => !x.on && !x.reg && !x.mine), A = L.filter((x) => !x.kid); if (!A.length) return L[0]; const want = hoodRole();
  const Q = A.filter((x) => x.model && x.model.folk && x.model.folk.W.role === want); return pick(Math.random, Q.length ? Q : A);
}

// ---------------------------------------------------------------- what people live in, made here
// tents, tarps, bedding and cardboard, all in one material: the cloth is white and each one is dyed as it's put down
const ROUGH_KINDS = { tent: 120, tarp: 110, bedroll: 70, sleepbag: 70, blankets: 60, cardmat: 55, asksign: 45 }, ROUGH = { mat: null, pool: [], t: 0, x: 0, z: 0, fresh: 0 };
Object.assign(FIT_KINDS, ROUGH_KINDS);
const ROUGH_DYE = { tent: ['#5f7f9c', '#7d8a5c', '#b9683a', '#8d9196', '#4f6b5c', '#a88f4e', '#6d5a78'], tarp: ['#3b6ea8', '#3b6ea8', '#3b6ea8', '#6a7a58', '#8d9196'], bedroll: ['#3e5570', '#6b3a3a', '#4c5c46', '#4a4a52', '#7a5a34'], sleepbag: ['#3e5570', '#7a3434', '#4c5c46', '#4a4a52', '#8a5a2c'], blankets: ['#6e6a62', '#7c5648', '#566070', '#8a7c60', '#4d5a50'] };
const roughDye = (k, h) => { const L = ROUGH_DYE[k]; return L ? _pc(L[Math.floor(h * L.length) % L.length]) : null; };
// the sheet: tent cloth, woven tarp and blanket, quilting, cardboard
function roughMat() {
  if (ROUGH.mat) return ROUGH.mat; const Z = 512, cv = document.createElement('canvas'); cv.width = cv.height = Z * 2; const c = cv.getContext('2d'), r = mulberry(4242);
  const cell = (x, y, f) => { c.save(); c.translate(x * Z, y * Z); c.beginPath(); c.rect(0, 0, Z, Z); c.clip(); f(); c.restore(); }, dirt = (n, a) => { for (let i = 0; i < n; i++) { const x = r() * Z, y = r() * Z, s = 12 + r() * 90, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(66,54,38,${a * r()})`); g.addColorStop(1, 'rgba(66,54,38,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); } };
  const wrinkle = (n) => { for (let i = 0; i < n; i++) { const x = r() * Z, y = r() * Z, a = r() * TAU, l = 20 + r() * 80; for (const [o, k] of [[0, 'rgba(0,0,0,.10)'], [2, 'rgba(255,255,255,.14)']]) { c.strokeStyle = k; c.lineWidth = 2; c.beginPath(); c.moveTo(x + o, y + o); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 9, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l + o, y + Math.sin(a) * l + o); c.stroke(); } } };
  // the tent, seen from above and laid out flat: its front is the bottom edge
  cell(0, 0, () => {
    c.fillStyle = '#e9e9e6'; c.fillRect(0, 0, Z, Z); c.fillStyle = '#b9bab8'; for (const q of [[0, 0, Z, 26], [0, Z - 26, Z, 26], [0, 0, 26, Z], [Z - 26, 0, 26, Z]]) c.fillRect(...q); wrinkle(46);
    c.lineWidth = 13; c.strokeStyle = '#6f7274'; c.beginPath(); c.moveTo(0, 0); c.lineTo(Z, Z); c.moveTo(Z, 0); c.lineTo(0, Z); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#d8d9d6'; c.beginPath(); c.moveTo(3, -3); c.lineTo(Z + 3, Z - 3); c.moveTo(Z + 3, 3); c.lineTo(3, Z + 3); c.stroke();
    // the way in: half unzipped, dark inside, the flap tied back
    const door = () => { c.beginPath(); c.moveTo(160, Z - 16); c.quadraticCurveTo(178, 338, 256, 318); c.quadraticCurveTo(334, 338, 352, Z - 16); c.closePath(); }; door(); c.fillStyle = '#d6d6d2'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#3b3d3f'; c.stroke();
    c.save(); door(); c.clip(); c.fillStyle = '#17181a'; c.beginPath(); c.moveTo(196, Z); c.lineTo(250, 322); c.lineTo(362, 380); c.lineTo(362, Z); c.fill(); c.fillStyle = '#c4c4bf'; c.beginPath(); c.moveTo(336, Z); c.quadraticCurveTo(306, 420, 262, 316); c.lineTo(372, 330); c.lineTo(372, Z); c.fill(); c.restore();
    c.fillStyle = '#3c4043'; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(206, 96); c.lineTo(306, 96); c.lineTo(288, 156); c.lineTo(224, 156); c.fill(); c.globalAlpha = 1; dirt(60, 0.28); const g = c.createLinearGradient(0, Z - 90, 0, Z); g.addColorStop(0, 'rgba(60,48,34,0)'); g.addColorStop(1, 'rgba(60,48,34,.45)'); c.fillStyle = g; c.fillRect(0, Z - 90, Z, 90);
  });
  cell(1, 0, () => { c.fillStyle = '#e4e4e0'; c.fillRect(0, 0, Z, Z); for (let i = 0; i < Z; i += 4) { c.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.07})`; c.fillRect(i, 0, 2, Z); c.fillRect(0, i, Z, 2); } for (const k of [Z / 4, Z / 2, Z * 0.75]) { c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(k, 0, 3, Z); c.fillRect(0, k, Z, 3); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(k + 3, 0, 3, Z); c.fillRect(0, k + 3, Z, 3); } wrinkle(90); dirt(50, 0.3); });
  cell(0, 1, () => { c.fillStyle = '#e2e2df'; c.fillRect(0, 0, Z, Z); for (let y = 0; y < Z; y += 42) { const g = c.createLinearGradient(0, y, 0, y + 42); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.16, 'rgba(0,0,0,.05)'); g.addColorStop(0.5, 'rgba(255,255,255,.25)'); g.addColorStop(0.9, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); c.fillStyle = g; c.fillRect(0, y, Z, 42); } wrinkle(70); dirt(40, 0.26); });
  cell(1, 1, () => {
    c.fillStyle = '#a98357'; c.fillRect(0, 0, Z, Z); for (let i = 0; i < Z; i += 5) { c.fillStyle = `rgba(70,45,20,${0.03 + r() * 0.06})`; c.fillRect(i, 0, 2, Z); } c.fillStyle = 'rgba(60,38,16,.4)'; c.fillRect(0, 148, Z, 4); c.fillRect(0, 236, Z, 3); c.fillStyle = 'rgba(214,190,150,.5)'; c.fillRect(0, 60, Z, 26); dirt(40, 0.35);
    // (a sign, on the lower half)
    c.fillStyle = '#b08a5c'; c.fillRect(0, 256, Z, 256); c.fillStyle = '#1b1713'; c.textAlign = 'center'; c.font = 'bold 74px "Comic Sans MS", "Segoe Print", cursive'; c.save(); c.translate(256, 356); c.rotate(-0.03); c.fillText('ANYTHING', 0, 0); c.restore(); c.save(); c.translate(256, 440); c.rotate(0.02); c.fillText('HELPS', 0, 0); c.font = 'bold 34px "Comic Sans MS", "Segoe Print", cursive'; c.fillText('thank you', 4, 48); c.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return (ROUGH.mat = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.93, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6 }));
}
const ROUGH_UV = { tent: [0, 0.5], weave: [0.5, 0.5], quilt: [0, 0], card: [0.5, 0.25, 0.5, 0.25], sign: [0.5, 0, 0.5, 0.25] };
// a sheet of N by M pieces: f(u, v) says where each corner is, smooth all over
function roughSheet(b, N, M, f, cell, col, su = 1, sv = 1) {
  const [u0, v0, w = 0.5, h = 0.5] = ROUGH_UV[cell], P = [], E = 1e-3, at = (u, v) => { const p = f(u, v), a = f(Math.min(1, u + E), v), a0 = f(Math.max(0, u - E), v), c = f(u, Math.min(1, v + E)), c0 = f(u, Math.max(0, v - E)), x = a.map((q, i) => q - a0[i]), y = c.map((q, i) => q - c0[i]); const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1, s = n[1] < 0 ? -1 : 1; return [p, n.map((q) => q / l * s), u0 + 0.004 + (w - 0.008) * (su > 1 ? Math.abs((u * su) % 2 - 1) : u), v0 + 0.004 + (h - 0.008) * (sv > 1 ? Math.abs((v * sv) % 2 - 1) : v)]; };
  for (let i = 0; i <= N; i++) { P.push([]); for (let j = 0; j <= M; j++) P[i].push(at(i / N, j / M)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) for (const [q, w2] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [p, n, u, v] = P[i + q][j + w2]; b.v(p[0], p[1], p[2], n[0], n[1], n[2], col, u, v); }
}
function roughBuild(k) {
  const b = new GeoBuf(true, true), wh = _pc('#ffffff'), nz = (x, y, s) => { const a = Math.floor(x), c = Math.floor(y), f = x - a, g = y - c, q = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g), h = (i, j) => hash2(i, j, s); return lerp(lerp(h(a, c), h(a + 1, c), q), lerp(h(a, c + 1), h(a + 1, c + 1), q), w); };
  const tube = (p, q, r, col, n = 6) => { const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), a = new THREE.Vector3(0, 1, 0.01).cross(d).normalize(), c = d.clone().cross(a); for (let i = 0; i < n; i++) { const A = [i, i + 1].map((j) => a.clone().multiplyScalar(Math.cos(j * TAU / n)).addScaledVector(c, Math.sin(j * TAU / n))); for (const [e, j] of [[p, 0], [q, 0], [q, 1], [p, 0], [q, 1], [p, 1]]) b.v(e[0] + A[j].x * r, e[1] + A[j].y * r, e[2] + A[j].z * r, A[j].x, A[j].y, A[j].z, col, 0.55, 0.9); } };
  // a dome on two crossed poles: high along the diagonals, the cloth drawn in between them
  if (k === 'tent') roughSheet(b, 26, 26, (u, v) => { const X = u * 2 - 1, Z = 1 - v * 2, r = Math.max(Math.abs(X), Math.abs(Z)), f = r < 1e-6 ? 0 : 1 - Math.min(Math.abs(X), Math.abs(Z)) / r, e = Math.sin(Math.min(1, r) * Math.PI / 2), in_ = 1 - 0.1 * f * f * Math.sin(e * Math.PI) - 0.035 * f * e, w = (nz(u * 7, v * 7, 3) - 0.5) * 0.02; return [X / (r || 1) * e * 1.05 * in_, 1.18 * Math.pow(Math.max(0, Math.cos(r * Math.PI / 2)), 0.86) * (1 - 0.07 * f * Math.sin(r * Math.PI)) + w * (1 - r) + 0.01, Z / (r || 1) * e * 0.78 * in_]; }, 'tent', wh);
  // a tarp tied to the wall, held up in front by two poles, hanging down on one side
  else if (k === 'tarp') {
    const top = (u, v) => { const e = Math.sin(u * Math.PI), h = Math.sin(v * Math.PI); return [(u - 0.5) * 2.6 * (1 - 0.07 * h), 1.62 - v * 0.5 - h * (0.1 + 0.2 * e) - v * v * 0.17 * e + (u - 0.5) * 0.12 + (nz(u * 7, v * 5, 5) - 0.5) * 0.06, -0.74 + v * (1.66 - 0.16 * e)]; };
    roughSheet(b, 22, 14, top, 'weave', wh, 2, 1); roughSheet(b, 12, 12, (u, v) => { const [x, y, z] = top(0, u); return [x - 0.12 * v + 0.05 * Math.sin(u * 9 + 1) * v, y * (1 - v) + 0.02, z + 0.04 * Math.sin(v * 5) * v]; }, 'weave', _pc('#e2e2e2'), 1, 1);
    for (const s of [-1, 1]) { const p = top(s < 0 ? 0 : 1, 0.97); tube([p[0], 0, p[2] + 0.02], [p[0], p[1] + 0.07, p[2]], 0.017, _pc('#5a4a38')); tube([p[0], p[1] + 0.03, p[2]], [p[0] + s * 0.16, 0, p[2] + 0.5], 0.005, _pc('#c9c4b4'), 4); }
  }
  // a sleeping bag: 'sleepbag' has somebody in it (feet at 0, neck at -1.42), 'bedroll' lies flat and open at the top
  else if (k === 'sleepbag' || k === 'bedroll') {
    const full = k === 'sleepbag', L = full ? 1.46 : 1.8, W = (t) => lerp(full ? 0.3 : 0.24, full ? 0.41 : 0.36, Math.min(1, t * 1.5)) * Math.sqrt(Math.sin(Math.min(1, t * 9 + 0.12) * Math.PI / 2)), H = (t) => full ? lerp(0.33, 0.31, t) : 0.075;
    roughSheet(b, 14, 36, (u, v) => { const a = u * Math.PI, w = W(v), c = Math.cos(a), s = Math.sin(a), q = 1 + 0.045 * Math.sin(v * 12 * TAU) + (nz(u * 5, v * 9, 7) - 0.5) * 0.14; return [c * w * (1 + 0.12 * s) * (0.97 + q * 0.03) + (full ? 0.03 * Math.sin(v * 4) : 0.05 * Math.sin(v * 3)), 0.015 + Math.pow(s, 0.62) * H(v) * q, (full ? 0.05 : 0.12) - v * L]; }, 'quilt', wh);
    roughSheet(b, 10, 8, (u, v) => { const X = u * 2 - 1, Z = v * 2 - 1, r = Math.min(1, Math.hypot(X, Z) * 0.86); return [X * 0.27, 0.015 + Math.pow(Math.max(0, 1 - r * r), 0.5) * (full ? 0.075 : 0.11) * (0.8 + 0.4 * nz(u * 4, v * 4, 9)), (full ? -1.62 : -1.72) + Z * 0.19]; }, 'weave', _pc(full ? '#8c857a' : '#9a9a9a'));
  } else if (k === 'blankets') roughSheet(b, 22, 18, (u, v) => { const X = u * 2 - 1, Z = v * 2 - 1, r = Math.hypot(X, Z), e = Math.max(0, 1 - r * r * 0.82), n = nz(u * 4.5, v * 4, 11), m = nz(u * 11, v * 10, 13); return [X * 0.56 * (0.9 + n * 0.2), 0.012 + Math.pow(e, 0.7) * (0.12 + 0.2 * n) + e * m * 0.05, Z * 0.42 * (0.9 + m * 0.2)]; }, 'weave', wh, 2, 2);
  else if (k === 'cardmat') { for (const [x, z, w, d, y, a] of [[0, 0, 1.75, 0.78, 0.012, 0.02], [0.42, 0.1, 0.9, 0.66, 0.024, 0.24]]) { const c = Math.cos(a), s = Math.sin(a), F = (u, v) => { const X = (u - 0.5) * w, Z = (0.5 - v) * d, up = 0.02 * Math.pow(Math.abs(u * 2 - 1), 6) + 0.006 * Math.sin(u * 9 + v * 4); return [x + X * c + Z * s, y + up, z - X * s + Z * c]; }; roughSheet(b, 10, 4, F, 'card', wh); } }
  else if (k === 'asksign') {
    roughSheet(b, 4, 2, (u, v) => [(u - 0.5) * 0.44, 0.01 + v * 0.27, 0.05 - v * 0.09 + 0.008 * Math.sin(u * 5)], 'sign', wh);
    const cup = _pc('#e6e2d8'), n = 12; for (let i = 0; i < n; i++) { const a0 = i * TAU / n, a1 = (i + 1) * TAU / n, P = (a, y, r) => [0.36 + Math.cos(a) * r, y, 0.08 + Math.sin(a) * r]; for (const [a, y, r] of [[a0, 0, 0.03], [a0, 0.1, 0.041], [a1, 0.1, 0.041], [a0, 0, 0.03], [a1, 0.1, 0.041], [a1, 0, 0.03]]) b.v(...P(a, y, r), Math.cos(a), 0, Math.sin(a), cup, 0.6, 0.7); }
  }
  const geo = b.build(); geo.computeBoundingSphere(); return { geo, mat: roughMat(), size: [2, 1.2, 2] };
}
function roughLoad() { for (const k in ROUGH_KINDS) if (!FITS.got[k]) FITS.got[k] = roughBuild(k); }

// ---------------------------------------------------------------- where
// how likely somebody is living by any one stretch of wall: mostly the poorest streets, now and then the busy ones
const roughChance = (v, busy) => 0.62 * Math.pow(clamp((0.42 - v) / 0.36, 0, 1), 1.3) + (busy ? 0.045 * (1 - hoodGood(v)) : 0);
function roughStreets(t, segs, out, claim, obs) {
  const m = MAP; t.rough = [];
  for (const i of segs) {
    const e = m.pE[i], cls = m.eCls[e], R = RC[cls]; if (!R.walk || m.eFlag[e] & (F_BRIDGE | F_TUNNEL)) continue; const good = hoodGood(streetIncome(e));
    // where there's money for it, clipped bushes in planters along the kerb of the shopping streets
    if (good > 0.2 && cls <= 5) for (const side of [-1, 1]) for (let s = Math.ceil(m.pc[i] / 13) * 13 + 4; s < m.pc[i + 1]; s += 13) {
      if (hash2(e, Math.round(s), side + 985) > good * 0.62 || s < m.nodeHW[m.eA[e]] + 7 || s > m.eLen[e] - m.nodeHW[m.eB[e]] - 7) continue; const p = streetPoint(e, s, side, 0.58); if (!streetFree(p, e, 0.4) || !claim(p.x, p.z, 0.75)) continue;
      const yaw = Math.atan2(p.nx, p.nz), low = hash2(e, 986) < 0.6; out.push([low ? 'planter_low' : 'planter', p.x, CURB, p.z, yaw, 1.15, null]); for (const o of low ? [-0.4, 0, 0.4] : [-0.22, 0.2]) for (const q of [0, 1.57]) out.push(['shrub', p.x + p.tx * o, CURB + 0.38, p.z + p.tz * o, yaw + q + o, [0.62, 1.5 + hash2(e, Math.round(s + o * 9), 987) * 0.5, 2.6], null]); obs.push([p.x, p.z, 0.4, 'Hit a planter']);
    }
    const ch = roughChance(streetIncome(e), cls <= 4); if (ch < 0.01) continue;
    const s0 = m.pc[i], s1 = m.pc[i + 1], L = m.eLen[e], a = m.nodeHW[m.eA[e]] + 5, z = L - m.nodeHW[m.eB[e]] - 5;
    for (const side of [-1, 1]) for (let s = Math.ceil((s0 - 7) / 26) * 26 + 7 + side * 5; s < s1; s += 26) { if (s < s0 || s < a || s > z) continue; const H = (k) => hash2(e * 2 + (side > 0 ? 1 : 0), Math.round(s), k + 990); if (H(1) < ch) roughSite(t, e, s, side, H, out, claim, obs, ch); }
  }
}
// one place: against the wall if there's one, or at the back of the pavement on open ground
function roughSite(t, e, s, side, H, out, claim, obs, ch) {
  let w = 0; for (let o = 2; o < 7.6; o += 0.2) { const p = streetPoint(e, s, side, o); if (buildingAt(p.x, p.z, 0.02) >= 0) { w = o; break; } } const open = !w; if (open) w = 4.3; if (w < 2.55) return;
  const c = streetPoint(e, s, side, w), back = Math.atan2(-c.nx, -c.nz), at = (al, o) => ({ x: c.x + c.tx * al - c.nx * o, z: c.z + c.tz * al - c.nz * o });          // (al along the wall, o out from it)
  const free = (al, o, r) => { const p = at(al, o); return buildingAt(p.x, p.z, r * 0.5) < 0 && landAt(p.x, p.z) !== 1 && !roadQuery(p.x, p.z, 7).in && claim(p.x, p.z, r) ? p : null; }, cls = MAP.eCls[e], paved = !open && w - 2.6 < (cls <= 4 ? (C.lively ? 17 : 7) : C.lively ? 5 : 3), y = (o) => { const r = w - o - 2.6; return r <= 0 ? CURB : paved ? lerp(CURB, 0.035, Math.min(1, r / (w - 2.6))) : 0.01; };          // (the paving falls to the doors: map.js)
  const put = (k, p, o, yaw, sc = 1, h = 0) => out.push([k, p.x, y(o + (k === 'cardmat' ? 0.24 : 0)), p.z, yaw, sc, roughDye(k, h)]), spot = (kind, p, o, yaw, up = 0.02) => t.rough.push({ kind, x: p.x, y: y(o) + up, z: p.z, yaw, e, s, side, h: H(30 + t.rough.length % 7), who: null, off: w - o });
  const stuff = (al) => { for (let j = 0; j < 3; j++) { const h = H(40 + j), p = h < 0.8 && free(al + (al < 0 ? -1 : 1) * j * 0.55, 0.42, 0.26); if (p) out.push([['bag', 'box', 'bag', 'crate', 'milk'][Math.floor(h / 0.8 * 5)], p.x, y(0.42), p.z, h * 17, 0.9, null]); } };
  const h = H(2), room = w >= 3.5, along = Math.atan2(c.tx, c.tz);
  if (room && h < 0.46) {          // a tent, or a few together where a lot of people have nowhere else
    const n = 1 + (ch > 0.35 ? Math.floor(H(3) * 3) : 0); for (let j = 0; j < n; j++) {
      const al = j * 3.5, p = free(al, 0.98, 1.05); if (!p) continue; put('tent', p, 0.98, back + (H(4 + j) - 0.5) * 0.24, 0.96 + H(8 + j) * 0.12, H(12 + j)); obs.push([p.x - c.tx * 0.45, p.z - c.tz * 0.45, p.x + c.tx * 0.45, p.z + c.tz * 0.45, 'Hit a tent', 0.55]);
      const q = free(al + 1.62, 0.5, 0.42); if (q) { if (H(16 + j) < 0.62) { put('cardmat', q, 0.5, back, 0.62); spot('sit', q, 0.42, back + (H(20 + j) - 0.5) * 0.5); } else put('blankets', q, 0.5, back + H(20 + j), 0.95, H(24 + j)); }
    } const k = free(-1.75, 0.62, 0.5); if (k) { if (H(5) < 0.6) out.push(['trolley', k.x, y(0.62), k.z, along + (H(6) - 0.5), 1, null]); else spot('stand', k, 0.7, back); }
  } else if (room && h < 0.6 && !open) {          // under a tarp, bedding inside
    const p = free(0, 0.86, 1.2); if (!p) return; put('tarp', at(0, 0.78), 0.78, back, 1, H(12)); const b = at(-0.85, 0.42); put('cardmat', at(0, 0.45), 0.45, back, 1); if (H(13) < 0.5) { const f = at(-0.8, 0.45); put('sleepbag', f, 0.45, along - Math.PI, 1, H(14)); spot('sleep', f, 0.45, along - Math.PI, 0.09); } else { put('blankets', b, 0.42, back + 0.4, 1, H(15)); spot('sit', at(0.35, 0.36), 0.36, back); } stuff(1.75);
  } else if (h < 0.76) {          // asleep in a bag on cardboard, along the wall
    const p = free(0, 0.5, 0.95); if (!p) return; const f = at(0.82, 0.48); put('cardmat', p, 0.5, back, 1.08); const way = along; put(H(13) < 0.75 ? 'sleepbag' : 'bedroll', f, 0.48, way, 1, H(14)); if (H(13) < 0.75) spot('sleep', f, 0.48, way, 0.09); stuff(-1.25);
  } else if (h < 0.93) {          // sitting with a sign and a cup
    const p = free(0, 0.36, 0.5); if (!p) return; put('cardmat', at(0, 0.42), 0.42, back, 0.62); spot('sit', at(0, 0.32), 0.32, back + (H(21) - 0.5) * 0.3); if (H(22) < 0.7) put('asksign', at(-0.45, 0.78), 0.78, back + (H(23) - 0.5) * 0.4); if (H(24) < 0.6) put('blankets', at(0.75, 0.42), 0.42, back + H(25), 0.8, H(26)); stuff(1.3);
  } else { const p = free(0, 0.75, 0.55); if (!p) return; out.push(['trolley', p.x, y(0.75), p.z, along + (H(6) - 0.5) * 0.5, 1, null]); spot(H(27) < 0.4 ? 'crouch' : 'stand', at(0.95, 0.7), 0.7, back + (H(28) - 0.5)); }
}

// ---------------------------------------------------------------- who
// people of every kind, in clothes that have been worn a long time. They keep to their spots, get up and out of the way if
// you ride at them, and you can give them something (E on foot)
const ROUGH_TOPS = ['#4a4a44', '#5c5246', '#3b4438', '#6a5f50', '#454b55', '#2f3238', '#6b4a3a', '#59604c'], ROUGH_LEGS = ['#3a3a3a', '#4a4438', '#38404a', '#55503f', '#2c2e30'];
const ROUGH_WHO = ['m006', 'm009', 'm011', 'm007', 'm019', 'm023', 'm027', 'm017', 'm112', 'm110', 'm001', 'm106', 'm010', 'f004', 'f007', 'f012', 'f013', 'f001', 'f018', 'f009', 'f017', 'f014'];
function roughFolk() {
  for (const p of ROUGH.pool) if (!peds.includes(p)) { scene.remove(p.g); if (p.model) p.model.mixer.stopAllAction(); } ROUGH.pool = []; ROUGH.fresh = 3;
  if (!FOLK.ok || !facOn()) return; const n = quality === 'ultra' ? 11 : quality === 'high' ? 8 : 5;
  for (let i = 0; i < n; i++) ROUGH.pool.push({ mine: true, on: false, model: null });
}
function roughMake(q) {
  const r = Math.random, L = ROUGH_WHO.filter((id) => FOLK.who[id] && FOLK.who[id].loaded), used = (id) => ROUGH.pool.filter((p) => p.model && p.model.folk.W.H.id === id).length, few = Math.min(...L.map(used)), id = pick(r, L.filter((k) => used(k) === few)); if (!id) return null;
  const m = folkPed(r, { id, paint: { top: pick(r, ROUGH_TOPS), legs: FOLK_BARE.has(id) ? null : pick(r, ROUGH_LEGS), shoes: '#3a342c' } }), g = new THREE.Group(), body = new THREE.Group(), o = () => new THREE.Object3D(); g.add(body); body.add(m.root); g.scale.setScalar(m.size); g.visible = false; scene.add(g);
  return Object.assign(q, { g, body, model: m, legL: o(), legR: o(), armL: o(), armR: o(), on: false, x: 0, z: 0, yaw: 0, phase: r() * TAU, knock: null, dodge: 0, hitCd: 0 });
}
function roughSit(p, s) {
  const q = roadQuery(s.x, s.z, 30, pedEdge); if (q.e < 0) return false; if (p.model.folk.rag) { p.model.folk.rag = null; p.model.cur = p.model.curA = null; }
  Object.assign(p, { on: true, rough: s, seat: null, e: q.e, s: q.s, dir: 1, side: q.side || 1, off: s.off, knock: null, dodge: 0, idle: 0, pose: 'stand', watch: null, busy: '', dance: false, hp: 100, bleedT: 0, hits: 0, dead: false, flee: null, fight: null, robbed: false, stagger: 0, mate: null, chat: null, child: null, parent: null, jx: 0, jz: 0, want: 0, slow: 1, lat: 0, leapT: 0, run: false, kid: false, gave: false, has: null, v: 0.95, x: s.x, z: s.z, yaw: s.yaw, act: '', poseT: 0, animT: 9 });
  if (typeof rollTemper === 'function') rollTemper(p); const F = p.model.folk; F.hold = null; F.asleep = s.kind === 'sleep'; s.who = p; p.model.mixer.stopAllAction(); p.model.cur = null; p.g.visible = true; p.g.position.set(p.x, s.y, p.z); p.g.rotation.set(0, p.yaw, 0); p.body.rotation.set(F.asleep ? -Math.PI / 2 : 0, 0, 0); if (!peds.includes(p)) peds.push(p); return true;
}
// up on their feet, and from then on like anybody else in the street
function roughUp(p) { const s = p.rough, ox = p.x, oz = p.z; p.rough = null; if (s) s.who = null; if (p.model.folk) p.model.folk.asleep = false; p.body.rotation.set(0, 0, 0); if (p.knock || p.flee || p.dead) return; snapPed(p); if (!p.on) return; pedPlace(p); p.jx = ox - p.x; p.jz = oz - p.z; p.idle = 0; }
function roughStep(p, d, dist) {
  const s = p.rough, T = COMING; p.watch = null; p.chat = null;
  if (T.v > 3 && dist < 26) { const ux = T.vx / T.v, uz = T.vz / T.v, rx = p.x - T.x, rz = p.z - T.z, ah = rx * ux + rz * uz; if (ah > -0.5 && ah < T.v * 1.5 + 1 && Math.abs(rx * uz - rz * ux) < T.w + 0.75) { roughUp(p); return; } }
  p.poseT -= d; if (p.poseT <= 0) { const r = Math.random(); p.poseT = 9 + r * 16; if (s.kind === 'sit') { p.act = 'Ground_Loop'; if (r < 0.3) p.model.cur = null; } else p.act = s.kind === 'sleep' ? 'Idle_Loop' : s.kind === 'crouch' ? 'Crouch_Loop' : r < 0.12 ? 'Cough_Loop' : r < 0.4 ? 'Idle_Loop' : 'Wait_Loop'; }
  personPlay(p.model, p.act, 0.6, s.kind === 'sleep' ? 0.6 : 1); p.animT += d; if (p.animT > (s.kind === 'sleep' ? 0.4 : dist < 26 ? 0 : dist < 50 ? 0.08 : 0.2)) { p.model.mixer.update(Math.min(p.animT, 0.5)); p.animT = 0; }
  p.g.position.set(p.x, s.y, p.z); p.g.rotation.y = s.yaw;
  if (!S.crashed && !S.riding && p.hitCd <= 0 && S.v > 1.5 && bikeAbove(p.x, p.z) < 1) { const L = BIKES[bikeKey].L * 0.5; if (Math.hypot(p.x - S.x - Math.sin(S.psi) * L, p.z - S.z - Math.cos(S.psi) * L) < 0.7) hitPed(p); }
}
// who's where: the nearest empty spots first, never appearing or going while you're looking at them from close by
function roughFrame(d) {
  const R = ROUGH; if (!R.pool.length) return; for (const p of R.pool) if (p.g && !p.on && peds.includes(p)) { if (p.rough) { p.rough.who = null; p.rough = null; } p.g.visible = false; peds.splice(peds.indexOf(p), 1); }
  const X = FOOT.on ? FOOT.x : S.x, Z = FOOT.on ? FOOT.z : S.z; if (Math.hypot(X - R.x, Z - R.z) > 60) R.fresh = 3; R.x = X; R.z = Z; R.fresh -= d; R.t -= d; if (R.t > 0) return; R.t = 0.2; if (FITS.on && !FITS.got.tent) { roughLoad(); FITS.dirty = true; }
  let b = null, bd = 92, far = null, fd = 0; for (const t of tiles.values()) if (t.rough) for (const s of t.rough) { if (s.who && s.who.rough === s) continue; const l = Math.hypot(s.x - X, s.z - Z); if (l < bd && (R.fresh > 0 || l > 45 || !cafeSeen(s.x, s.z))) { b = s; bd = l; } }
  for (const p of R.pool) if (p.on && p.rough) { const l = Math.hypot(p.x - X, p.z - Z); if (l > 125) { p.on = false; continue; } if (l > fd) { fd = l; far = p; } } if (!b) return;
  let q = R.pool.find((p) => !p.on); if (!q) { if (!far || fd < bd + 25 || fd < 60 && cafeSeen(far.x, far.z)) return; far.rough.who = null; q = far; q.on = false; } if (!q.model && !roughMake(q)) return; if (!roughSit(q, b)) b.who = { rough: b };
}
// something for them (E, on foot)
function roughGive(p) {
  if (p.gave) { popup('You already helped them out'); return; } if (p.model.folk.asleep) { popup("They're asleep: let them be"); return; } if (cash < 5) { popup("You haven't got $5 on you"); return; }
  addCash(-5); p.gave = true; say(p, 'Thank you.', false); popup('Gave them $5', 'good');
}
