// Wheelie City — airframes: a twin-engined airliner, a high-wing light plane and a light helicopter.
// Built from the same things a real one is drawn from: cross-sections down the fuselage (acLoft), aerofoil wings with
// taper, sweep and dihedral (acWing), and turned parts (acTurn). Each type is made once, in two levels of detail, one mesh
// a material; only paint differs from plane to plane. Body space: +x left, y up, z to the nose.
//   jetModel(col, seed) · planeModel(col, seed) · heliModel(col, o)   →  { g, body, rotor, tail, prop }
'use strict';
const AC = { geo: {}, mat: {}, names: ['Pacific Crest', 'Solana Air', 'Northwind', 'Vela', 'Meridian', 'Coastline', 'Tradewind'] };
const acCurve = (S) => {       // a smooth curve through stations [z, ...values] that never overshoots
  const n = S.length, K = S[0].length, M = S.map(() => new Array(K).fill(0));
  for (let k = 1; k < K; k++) for (let i = 1; i < n - 1; i++) { const a = (S[i][k] - S[i - 1][k]) / (S[i][0] - S[i - 1][0]), b = (S[i + 1][k] - S[i][k]) / (S[i + 1][0] - S[i][0]); M[i][k] = a * b > 0 ? 2 * a * b / (a + b) : 0; }
  for (let k = 1; k < K; k++) { M[0][k] = (S[1][k] - S[0][k]) / (S[1][0] - S[0][0]) * 1.5; M[n - 1][k] = (S[n - 1][k] - S[n - 2][k]) / (S[n - 1][0] - S[n - 2][0]); }
  return (z) => { let i = 0; while (i < n - 2 && (S[0][0] > S[1][0] ? z < S[i + 1][0] : z > S[i + 1][0])) i++; const h = S[i + 1][0] - S[i][0], t = clamp((z - S[i][0]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return S[i].map((v, k) => k ? (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * M[i][k] + (3 * t2 - 2 * t3) * S[i + 1][k] + (t3 - t2) * h * M[i + 1][k] : z); };
};
// fuselage: stations nose to tail [z, half-width, top, bottom, squareness]
function acLoft(S, per, segs) {
  const cv = acCurve(S), z0 = S[0][0], z1 = S[S.length - 1][0], zs = [z0]; for (let i = 1; i < S.length; i++) for (let k = 1; k <= per; k++) zs.push(lerp(S[i - 1][0], S[i][0], i === 1 ? Math.pow(k / per, 1.8) : k / per));
  const at = (z, a, out = 0) => { const [, w, t, b, n] = cv(z), s = Math.sin(a), c = Math.cos(a), e = 2 / n, m = (t + b) / 2, h = (t - b) / 2; return [(w + out) * Math.sign(s) * Math.pow(Math.abs(s), e), m + (h + out) * Math.sign(c) * Math.pow(Math.abs(c), e), z]; };
  const P = [], U = [], I = [], R = segs + 1; for (const z of zs) for (let j = 0; j <= segs; j++) { P.push(...at(z, j / segs * TAU)); U.push((z - z1) / (z0 - z1), j / segs); }
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < segs; j++) { const a = i * R + j; I.push(a, a + R, a + 1, a + 1, a + R, a + R + 1); }
  const g = acGeo(P, U, I), N = g.attributes.normal; for (let i = 0; i < zs.length; i++) { const a = i * R, b = a + segs; const v = [N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)], l = Math.hypot(...v) || 1; for (const q of [a, b]) N.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); }
  acOut(g, 0, (z) => { const c = cv(z); return (c[2] + c[3]) / 2; }); g.at = at; g.mid = (z) => { const c = cv(z); return (c[2] + c[3]) / 2; }; return g;
}
function acGeo(P, U, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
// facing the right way out: turned round if its faces point toward (cx(z), cy(z)), the line it's wrapped round
function acOut(g, cx = 0, cy = null) {
  const P = g.attributes.position, N = g.attributes.normal; let q = 0, y = 0; for (let i = 0; i < P.count; i++) y += P.getY(i) / P.count; if (cy === null) cy = y;
  for (let i = 0; i < P.count; i++) { const dx = P.getX(i) - cx, dy = P.getY(i) - (typeof cy === 'function' ? cy(P.getZ(i)) : cy); q += dx * N.getX(i) + dy * N.getY(i); } if (q < 0) acTurnRound(g); return g;
}
function acTurnRound(g) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } const N = g.attributes.normal; for (let i = 0; i < N.array.length; i++) N.array[i] = -N.array[i]; }
// (a closed shape: by its volume)
function acSolid(g) { const P = g.attributes.position.array, I = g.index.array; let v = 0; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); } if (v < 0) acTurnRound(g); return g; }
// a pane let into a loft: z from one end to the other, a round it (0 = top, + = left), corners rounded, just proud of the skin.
// a0/a1 may be [at z0, at z1], for a slanting edge
function acPane(L, z0, z1, a0, a1, nz = 8, na = 8, out = 0.012, round = 5) {
  const P = [], U = [], I = [], e = (x, t) => Array.isArray(x) ? lerp(x[0], x[1], t) : x;
  nz += 6; for (let i = 0; i <= nz; i++) { const s = 0.5 - 0.5 * Math.cos(i / nz * Math.PI), k = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * s - 1), round)), 1 / round); for (let j = 0; j <= na; j++) { const A = e(a0, s), B = e(a1, s), m = (A + B) / 2; P.push(...L.at(lerp(z0, z1, s), m + (B - A) * (j / na - 0.5) * k, out)); U.push(s, j / na); } }
  const flip = (e(a1, 0) - e(a0, 0)) * (z1 - z0) > 0; for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; if (flip) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); }
  return L.mid ? acOut(acGeo(P, U, I), 0, L.mid) : acGeo(P, U, I);
}
// wings, tails, blades, struts: sections { p: leading edge, c: chord, t: thickness, up: which way is up, tw: twist, cam: camber }
function acWing(secs, n = 9, mirror = false, caps = true) {
  const P = [], U = [], I = [], ring = 2 * n + 1, X = []; for (let i = 0; i <= n; i++) X.push(0.5 - 0.5 * Math.cos(i / n * Math.PI));
  const th = (x) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x); let acc = 0; const sp = secs.map((s, i) => (acc += i ? Math.hypot(...s.p.map((v, k) => v - secs[i - 1].p[k])) : 0));
  secs.forEach((s, q) => { const up = s.up || [0, 1, 0], tw = s.tw || 0; for (let i = 0; i < ring; i++) { const top = i <= n, x = top ? X[n - i] : X[i - n], y = (top ? 1 : -1) * th(x) * s.t + (s.cam || 0) * 4 * x * (1 - x), dz = -(x * Math.cos(tw) + y * Math.sin(tw)) * s.c, dy = (y * Math.cos(tw) - x * Math.sin(tw)) * s.c; P.push((s.p[0] + up[0] * dy) * (mirror ? -1 : 1), s.p[1] + up[1] * dy, s.p[2] + dz + up[2] * dy); U.push(sp[q] / (acc || 1), top ? 0.5 - x * 0.5 : 0.5 + x * 0.5); } });
  const tri = (a, b, c) => mirror ? I.push(a, c, b) : I.push(a, b, c); for (let q = 0; q < secs.length - 1; q++) for (let i = 0; i < ring - 1; i++) { const a = q * ring + i, b = a + ring; tri(a, a + 1, b); tri(a + 1, b + 1, b); }
  if (caps) for (const [q, f] of [[0, 1], [secs.length - 1, 0]]) { const o = P.length / 3; for (let i = 0; i < ring; i++) { P.push(P[(q * ring + i) * 3], P[(q * ring + i) * 3 + 1], P[(q * ring + i) * 3 + 2]); U.push(q ? 1 : 0, 0.5); } for (let i = 1; i < ring - 1; i++) if (f) tri(o, o + i + 1, o + i); else tri(o, o + i, o + i + 1); }
  return acSolid(acGeo(P, U, I));
}
// a turned part along z: profile [radius, z]
const acTurn = (prof, seg) => new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(Math.max(0.0001, r), z)), seg).rotateX(Math.PI / 2);
const acTurnO = (prof, seg) => acOut(acTurn(prof, seg), 0, 0);
const acTube = (pts, r, seg = 7, n = 20) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n, r, seg);
// a tyre and its hub, axle along x
function acWheel(b, x, y, z, r, w, seg) {
  const T = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI, k = Math.pow(Math.sin(a), 0.45); T.push(new THREE.Vector2(r * (0.6 + 0.4 * k), -Math.cos(a) * w / 2)); }
  b.add('tyre', new THREE.LatheGeometry(T, seg).rotateZ(Math.PI / 2), x, y, z); b.add('metal', new THREE.LatheGeometry([[0.001, -0.3], [0.2, -0.32], [0.42, -0.42], [0.62, -0.3], [0.62, 0.3], [0.42, 0.42], [0.2, 0.32], [0.001, 0.3]].map(([a, c]) => new THREE.Vector2(a * r, c * w)), seg).rotateZ(Math.PI / 2), x, y, z);
}
// collects parts, then makes one geometry a material
class AcBuild {
  constructor() { this.parts = {}; }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)); (this.parts[mat] || (this.parts[mat] = [])).push([geo, m]); return this; }
  done() {
    const out = {}; for (const [mat, list] of Object.entries(this.parts)) {
      let nv = 0, ni = 0; for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let o = 0, q = 0;
      for (const [g, m] of list) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; nm.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (o + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3); if (u) { U[(o + i) * 2] = u.getX(i); U[(o + i) * 2 + 1] = u.getY(i); } } if (g.index) for (let i = 0; i < g.index.count; i++) I[q++] = g.index.getX(i) + o; else for (let i = 0; i < p.count; i++) I[q++] = i + o; o += p.count; g.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); out[mat] = g;
    } return out;
  }
}

// ---------------------------------------------------------------- the airliner
const AC_JET = [[18.9, 0.03, -0.42, -0.5, 2], [18.62, 0.56, 0.1, -1.02, 2], [17.95, 1.04, 0.6, -1.44, 2], [17.1, 1.38, 1.1, -1.67, 2], [16.0, 1.61, 1.62, -1.84, 2], [14.8, 1.75, 1.84, -1.92, 2], [13.2, 1.87, 1.98, -2.0, 2], [11, 1.88, 2.0, -2.0, 2], [-7, 1.88, 2.0, -2.0, 2], [-10.5, 1.8, 2.0, -1.62, 2], [-14, 1.45, 1.97, -0.72, 2], [-17, 0.98, 1.88, 0.18, 2], [-19.5, 0.52, 1.74, 0.78, 2], [-20.8, 0.24, 1.6, 1.12, 2], [-21.2, 0.12, 1.5, 1.26, 2]];
function acJetGeo(k) {
  const b = new AcBuild(), hi = k > 0.7, seg = Math.round(44 * k), L = acLoft(AC_JET, hi ? 5 : 2, seg), wn = hi ? 11 : 5; b.add('skin', L);
  // flight-deck windows: two flat fronts and two sides each way
  for (const s of [1, -1]) { b.add('glass', acPane(L, 17.12, 16.3, [s * 0.05, s * 0.05], [s * 0.72, s * 0.62], 6, 6, 0.014, 9)); b.add('glass', acPane(L, 16.75, 15.95, [s * 0.8, s * 0.7], [s * 1.2, s * 1.16], 6, 5, 0.014, 9)); b.add('glass', acPane(L, 15.85, 15.25, [s * 0.78, s * 0.86], [s * 1.16, s * 1.1], 5, 5, 0.014, 7)); }
  // the belly fairing the wings join at
  b.add('white', acLoft([[7.6, 0.05, -1.7, -1.8, 2], [6.0, 1.5, -1.1, -2.1, 2.4], [2.5, 2.1, -0.7, -2.32, 2.8], [-2.5, 2.1, -0.75, -2.3, 2.8], [-5.8, 1.4, -1.1, -2.05, 2.4], [-7.6, 0.05, -1.6, -1.7, 2]], hi ? 4 : 2, Math.round(28 * k)));
  for (const m of [false, true]) {
    const s = m ? -1 : 1, up = (a) => [-Math.sin(a), Math.cos(a), 0];
    // wing: a deep root, the kink at the engine, then a long thin panel curling up into the winglet
    const W = [[1.2, -1.45, 5.2, 8.4, 0.15, 0.02], [3.4, -1.2, 3.9, 6.5, 0.135, 0], [5.9, -0.92, 2.45, 4.55, 0.12, 0], [10.5, -0.38, -0.1, 3.05, 0.11, -0.01], [15.6, 0.24, -2.95, 1.75, 0.1, -0.03]];
    b.add('wing', acWing(W.map(([x, y, z, c, t, tw]) => ({ p: [x, y, z], c, t, tw, cam: 0.015, up: up(0.1) })), wn, m));
    b.add('fin', acWing([[15.6, 0.24, -2.95, 1.75, 0.1], [16.2, 0.36, -3.35, 1.55, 0.3], [16.62, 0.72, -3.8, 1.35, 0.85], [16.86, 1.35, -4.35, 1.1, 1.25], [17.1, 2.55, -5.3, 0.62, 1.38]].map(([x, y, z, c, a]) => ({ p: [x, y, z], c, t: 0.09, up: up(a) })), wn, m));
    for (const [x, y, z, l] of [[3.9, -1.5, -1.0, 2.6], [7.8, -1.0, -1.7, 2.3], [11.4, -0.52, -2.4, 1.9]]) b.add('wing', acTurnO([[0.001, l * 0.5], [0.12, l * 0.36], [0.2, 0.1], [0.16, -l * 0.3], [0.001, -l * 0.5]], hi ? 10 : 6), s * x, y, z);
    // tailplane
    b.add('wing', acWing([{ p: [0.55, 1.15, -15.8], c: 3.9, t: 0.1, up: up(0.12) }, { p: [7.1, 2.0, -19.7], c: 1.35, t: 0.09, up: up(0.12) }], wn, m));
    // engine: polished lip, cowl, fan with its spinner, the hot core and its cone, on a pylon
    const ex = s * 5.45, ey = -2.15, ez = 4.4, es = Math.round(36 * k);
    b.add('chrome', acTurn([[0.8, 1.7], [0.84, 1.86], [0.93, 1.96], [1.01, 1.9], [1.06, 1.72]], es), ex, ey, ez); b.add('paint', acTurnO([[1.06, 1.72], [1.14, 1.2], [1.17, 0.5], [1.14, -0.4], [1.0, -1.35], [0.9, -1.75]], es), ex, ey, ez);
    b.add('dark', acTurn([[0.9, -1.75], [0.84, -1.4], [0.8, -0.2]], es), ex, ey, ez); b.add('dark', acTurn([[0.78, 0.4], [0.76, 1.1], [0.8, 1.7]], es), ex, ey, ez); b.add('dark', acTurn([[0.001, 0.62], [0.78, 0.62]], es), ex, ey, ez);
    if (hi) for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, c = Math.cos(a), sn = Math.sin(a), g = acWing([{ p: [0.2, 0, 0.1], c: 0.2, t: 0.12, tw: 0.5 }, { p: [0.5, 0, 0.14], c: 0.27, t: 0.08, tw: 0.85 }, { p: [0.76, 0.02, 0.1], c: 0.28, t: 0.06, tw: 1.1 }], 3, false, false); g.rotateZ(a); void c; void sn; b.add('blade', g, ex, ey, ez + 0.95); }
    b.add('dark', acTurn([[0.24, 0.9], [0.19, 1.15], [0.1, 1.32], [0.001, 1.4]], 16), ex, ey, ez); if (hi) b.add('white', acTube([[0.02, 0.1, 1.34], [-0.1, 0.04, 1.26], [-0.12, -0.12, 1.14], [0.05, -0.2, 1.03]], 0.018, 5, 12), ex, ey, ez);
    b.add('metal', acTurn([[0.72, -0.6], [0.66, -1.5], [0.54, -2.3], [0.46, -2.55]], es), ex, ey, ez); b.add('dark', acTurn([[0.44, -2.5], [0.3, -2.45]], es), ex, ey, ez); b.add('metal', acTurn([[0.32, -2.3], [0.26, -2.7], [0.1, -3.15], [0.001, -3.25]], 18), ex, ey, ez);
    b.add('white', acWing([{ p: [0, 0, 5.4], c: 4.9, t: 0.09, up: [1, 0, 0] }, { p: [0, 1.15, 3.5], c: 4.8, t: 0.08, up: [1, 0, 0] }], 6), ex, ey + 0.95, 0);
    // main gear: leg, side brace, a pair of wheels
    b.add('metal', acTube([[s * 2.75, -1.5, -0.8], [s * 2.85, -2.78, -0.8]], 0.12, 8, 2)); b.add('metal', acTube([[s * 1.5, -1.75, -0.8], [s * 2.8, -2.35, -0.8]], 0.06, 6, 2)); b.add('white', acWing([{ p: [s * 3.05, -2.55, -0.35], c: 0.9, t: 0.04, up: [1, 0, 0] }, { p: [s * 3.0, -1.4, -0.35], c: 0.95, t: 0.04, up: [1, 0, 0] }], 4)); b.add('metal', acTube([[s * 2.4, -2.72, -0.8], [s * 3.3, -2.72, -0.8]], 0.07, 6, 2));
    for (const dx of [-0.38, 0.38]) acWheel(b, s * 2.85 + dx, -2.64, -0.8, 0.56, 0.4, Math.round(26 * k));
    b.add(m ? 'green' : 'red', new THREE.SphereGeometry(0.09, 8, 6), s * 15.9, 0.34, -3.3); b.add('metal', new THREE.BoxGeometry(0.02, 0.28, 0.5), s * 0.001, -2.12, 9 - (m ? 6 : 0));
  }
  // fin with the fairing in front of it
  const fin = [{ p: [0, 1.75, -11.4], c: 7.4, t: 0.05, up: [1, 0, 0] }, { p: [0, 2.5, -13.6], c: 6.0, t: 0.09, up: [1, 0, 0] }, { p: [0, 8.1, -17.6], c: 2.5, t: 0.09, up: [1, 0, 0] }, { p: [0, 8.35, -18.1], c: 1.9, t: 0.05, up: [1, 0, 0] }]; b.add('fin', acWing(fin, wn));
  b.add('metal', acTube([[0, -1.7, 12.6], [0, -2.9, 12.85]], 0.09, 8, 2)); b.add('metal', acTube([[0, -1.8, 13.5], [0, -2.4, 12.75]], 0.05, 6, 2)); for (const s of [1, -1]) { acWheel(b, s * 0.24, -2.84, 12.85, 0.36, 0.24, Math.round(22 * k)); b.add('white', new THREE.BoxGeometry(0.04, 0.55, 1.5), s * 0.5, -2.15, 13.1, 0, 0, s * 0.2); }
  b.add('dark', acTurn([[0.11, -21.2], [0.08, -21.05]], 12)); b.add('white', acWing([{ p: [0, 1.95, 6.6], c: 0.5, t: 0.12, up: [1, 0, 0] }, { p: [0, 2.35, 6.4], c: 0.28, t: 0.1, up: [1, 0, 0] }], 4)); b.add('red', new THREE.SphereGeometry(0.1, 8, 6), 0, 2.02, 1.5); b.add('white', new THREE.SphereGeometry(0.06, 6, 5), 0, 1.42, -21.25);
  return b.done();
}
function acCanvas(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t; }
// the airliner's skin: cabin windows and doors, seams, the airline's name, its colour sweeping up to the tail
function acJetSkin(col, name, reg) {
  const Z0 = 18.9, Z1 = -21.2, W = quality === 'low' ? 1024 : quality === 'ultra' ? 4096 : 2048, H = W / 4;
  return acCanvas(W, H, (g) => {
    const px = W / (Z0 - Z1), py = H / 12.3, X = (z) => (z - Z1) * px; g.fillStyle = '#eceef0'; g.fillRect(0, 0, W, H);
    // (v runs round from the top: the canvas's middle is the belly)
    g.fillStyle = '#b9bfc6'; g.fillRect(0, H * 0.355, W, H * 0.29);
    for (const s of [1, -1]) {
      g.save(); g.translate(0, s > 0 ? H * 0.75 : H * 0.25); g.scale(1, s > 0 ? -1 : 1);       // now y is down the side of the plane, 0 at its middle
      const Y = (h) => -h * py; g.fillStyle = col; g.beginPath(); g.moveTo(X(-21.3), Y(3.3)); g.lineTo(X(-6.2), Y(3.3)); g.bezierCurveTo(X(-9.5), Y(1.2), X(-10.5), Y(-0.6), X(-14.5), Y(-3.2)); g.lineTo(X(-21.3), Y(-3.2)); g.fill();
      g.globalAlpha = 0.45; g.beginPath(); g.moveTo(X(-5.6), Y(3.3)); g.lineTo(X(-4.9), Y(3.3)); g.bezierCurveTo(X(-8.4), Y(1.2), X(-9.4), Y(-0.6), X(-13.6), Y(-3.2)); g.lineTo(X(-14.1), Y(-3.2)); g.bezierCurveTo(X(-10), Y(-0.6), X(-9), Y(1.2), X(-5.6), Y(3.3)); g.fill(); g.globalAlpha = 1;
      // seams and rivet lines
      g.strokeStyle = 'rgba(70,80,92,0.28)'; g.lineWidth = Math.max(1, W / 3000); for (let z = 14.5; z > -20; z -= 2.05) { g.beginPath(); g.moveTo(X(z), Y(3.2)); g.lineTo(X(z), Y(-3.2)); g.stroke(); } for (const h of [1.35, -0.55, -1.5]) { g.beginPath(); g.moveTo(X(16), Y(h)); g.lineTo(X(-19), Y(h)); g.stroke(); }
      // doors: two big ones, two over the wing
      const door = (z, w, h0, h1) => { g.strokeStyle = 'rgba(60,68,78,0.75)'; g.lineWidth = W / 1500; const r = 0.16 * px; g.beginPath(); g.moveTo(X(z) + r, Y(h1)); g.arcTo(X(z + w), Y(h1), X(z + w), Y(h0), r); g.arcTo(X(z + w), Y(h0), X(z), Y(h0), r); g.arcTo(X(z), Y(h0), X(z), Y(h1), r); g.arcTo(X(z), Y(h1), X(z + w), Y(h1), r); g.stroke(); g.fillStyle = 'rgba(60,68,78,0.8)'; g.fillRect(X(z + w * 0.72), Y(0.12), 0.16 * px, 0.05 * py); };
      door(13.2, 0.9, -0.95, 1.05); door(-13.4, 0.8, -0.85, 1.05); door(1.4, 0.55, -0.35, 0.95); door(0.1, 0.55, -0.35, 0.95);
      // windows, each in its frame
      for (let z = 11.9; z > -12.6; z -= 0.53) { const x = X(z), w = 0.25 * px, h = 0.36 * py, y = Y(0.72); g.fillStyle = 'rgba(150,158,168,0.9)'; g.beginPath(); g.ellipse(x, y + h / 2, w * 0.74, h * 0.68, 0, 0, TAU); g.fill(); g.fillStyle = '#10151b'; g.beginPath(); g.ellipse(x, y + h / 2, w * 0.5, h * 0.5, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(150,175,200,0.35)'; g.beginPath(); g.ellipse(x, y + h * 0.3, w * 0.34, h * 0.18, 0, 0, TAU); g.fill(); }
      const text = (t, z, h, size, c, w = '800') => { g.save(); g.translate(X(z), Y(h)); if (s > 0) g.scale(-1, 1); g.fillStyle = c; g.font = `${w} ${size * py}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); };
      text(name, 7.6, 1.42, 1.0, col); text(reg, -15.6, 0.62, 0.5, '#ffffff', '700');
      g.restore();
    }
    // grime streaking back along the belly
    for (let i = 0; i < 150; i++) { const x = Math.random() * W, y = H * (0.38 + Math.random() * 0.24), l = W * (0.01 + Math.random() * 0.05), G = g.createLinearGradient(x, 0, x - l, 0); G.addColorStop(0, 'rgba(50,48,44,0.12)'); G.addColorStop(1, 'rgba(50,48,44,0)'); g.fillStyle = G; g.fillRect(x - l, y, l, 1 + Math.random() * H / 260); }
  });
}
// wing skin: seams, the slats, flaps and ailerons, a walkway line, stains behind the flaps
const acWingSkin = () => AC.wingT || (AC.wingT = acCanvas(1024, 512, (g, W, H) => {
  g.fillStyle = '#c3c8cd'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9dcdf'; g.fillRect(0, H * 0.44, W, H * 0.12);
  g.strokeStyle = 'rgba(50,58,68,0.5)'; g.lineWidth = 1.6; const L = (a, b, c, d) => { g.beginPath(); g.moveTo(a * W, b * H); g.lineTo(c * W, d * H); g.stroke(); };
  for (const y of [0.44, 0.56, 0.16, 0.84]) L(0, y, 1, y); g.lineWidth = 2.4; for (const x of [0.02, 0.3, 0.33, 0.62, 0.66, 0.93]) { L(x, 0, x, 0.16); L(x, 0.84, x, 1); } g.lineWidth = 1; for (let i = 1; i < 14; i++) L(i / 14, 0.16, i / 14, 0.84); for (const y of [0.3, 0.7]) L(0, y, 1, y);
  g.fillStyle = 'rgba(40,40,44,0.10)'; for (let i = 0; i < 70; i++) { const x = Math.random() * W; g.fillRect(x, 0, 2 + Math.random() * 5, H * (0.05 + Math.random() * 0.13)); g.fillRect(x + 9, H * 0.86, 2, H * 0.14); }
}));
const acFinSkin = (col) => acCanvas(256, 512, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); const c = new THREE.Color(col); g.globalAlpha = 0.9; g.fillStyle = (c.r + c.g + c.b) / 3 > 0.45 ? '#20303c' : '#ffffff'; for (const s of [0, 1]) { g.save(); g.translate(0, s ? H : 0); g.scale(1, s ? -1 : 1); g.beginPath(); g.moveTo(W * 0.3, H * 0.5); g.quadraticCurveTo(W * 0.6, H * 0.3, W * 0.98, H * 0.34); g.quadraticCurveTo(W * 0.62, H * 0.2, W * 0.3, H * 0.4); g.fill(); g.globalAlpha = 0.4; g.beginPath(); g.moveTo(W * 0.3, H * 0.36); g.quadraticCurveTo(W * 0.6, H * 0.16, W * 0.98, H * 0.2); g.quadraticCurveTo(W * 0.62, H * 0.1, W * 0.3, H * 0.3); g.fill(); g.restore(); g.globalAlpha = 0.9; } g.globalAlpha = 1; g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2; for (const y of [0.16, 0.84]) { g.beginPath(); g.moveTo(0, y * H); g.lineTo(W, y * H); g.stroke(); } });

// ---------------------------------------------------------------- the light plane
const AC_CUB = [[2.86, 0.3, 0.2, -0.3, 2.2], [2.74, 0.45, 0.31, -0.45, 2.5], [2.3, 0.53, 0.38, -0.56, 2.8], [1.6, 0.56, 0.45, -0.66, 3], [1.34, 0.57, 0.52, -0.68, 3], [1.0, 0.575, 0.8, -0.69, 3.1], [0.66, 0.58, 1.0, -0.7, 3.3], [0, 0.58, 1.02, -0.7, 3.3], [-0.55, 0.56, 0.98, -0.67, 3], [-1.25, 0.48, 0.74, -0.57, 2.6], [-2.1, 0.36, 0.54, -0.4, 2.3], [-3.3, 0.23, 0.42, -0.18, 2.1], [-4.6, 0.1, 0.34, 0.04, 2], [-5.05, 0.03, 0.3, 0.12, 2]];
function acCubGeo(k) {
  const b = new AcBuild(), hi = k > 0.7, L = acLoft(AC_CUB, hi ? 5 : 2, Math.round(40 * k)), wn = hi ? 10 : 5; b.add('skin', L);
  for (const s of [1, -1]) {
    b.add('glass', acPane(L, 1.3, 0.72, [s * 0.03, s * 0.03], [s * 0.93, s * 0.78], 8, 8, 0.01, 8)); b.add('glass', acPane(L, 0.62, -0.42, [s * 0.86, s * 0.86], [s * 1.38, s * 1.38], 8, 5, 0.01, 7)); b.add('glass', acPane(L, 1.12, 0.68, [s * 1.12, s * 0.88], [s * 1.36, s * 1.38], 6, 5, 0.01, 6));
    b.add('glass', acPane(L, -0.5, -1.02, [s * 0.88, s * 1.0], [s * 1.36, s * 1.3], 6, 5, 0.01, 6)); b.add('glass', acPane(L, -0.66, -1.24, [s * 0.05, s * 0.05], [s * 0.66, s * 0.6], 6, 6, 0.01, 7)); b.add('dark', acPane(L, 2.755, 2.72, s * 0.7, s * 1.35, 4, 5, 0.006, 3));
    // door: a seam and a handle
    b.add('metal', new THREE.BoxGeometry(0.015, 0.025, 0.12), s * 0.585, 0.02, -0.28);
  }
  for (const m of [false, true]) {
    const s = m ? -1 : 1, up = [-0.03, 1, 0]; b.add('wing', acWing([{ p: [0, 1.06, 1.12], c: 1.66, t: 0.13, cam: 0.025, up }, { p: [2.9, 1.13, 1.12], c: 1.66, t: 0.13, cam: 0.025, up }, { p: [5.2, 1.2, 0.98], c: 1.2, t: 0.12, cam: 0.02, tw: -0.03, up }], wn, m)); b.add('paint', acWing([{ p: [5.2, 1.2, 0.98], c: 1.2, t: 0.12, cam: 0.02, tw: -0.03, up }, { p: [5.45, 1.23, 0.94], c: 1.08, t: 0.1, tw: -0.03, up }, { p: [5.52, 1.27, 0.8], c: 0.75, t: 0.05, up }], wn, m));
    b.add('white', acWing([{ p: [0.55, -0.6, 0.62], c: 0.17, t: 0.3, up: [-0.55, 0.83, 0] }, { p: [2.55, 1.06, 0.55], c: 0.17, t: 0.3, up: [-0.55, 0.83, 0] }], 5, m));
    b.add('wing', acWing([{ p: [0.04, 0.3, -3.95], c: 1.2, t: 0.09 }, { p: [1.72, 0.32, -4.2], c: 0.72, t: 0.08 }, { p: [1.8, 0.33, -4.36], c: 0.45, t: 0.05 }], wn, m));
    // spring-steel leg, wheel in its spat
    b.add('white', acWing([{ p: [0.42, -0.62, 0.12], c: 0.18, t: 0.16, up: [0.4, 0.9, 0] }, { p: [0.95, -0.88, 0.1], c: 0.15, t: 0.16, up: [0.4, 0.9, 0] }, { p: [1.2, -1.04, 0.08], c: 0.12, t: 0.16, up: [0.4, 0.9, 0] }], 4, m)); acWheel(b, s * 1.28, -1.08, 0, 0.22, 0.15, Math.round(22 * k));
    b.add('skin2', acLoft([[0.44, 0.02, -0.98, -1.02, 2], [0.3, 0.1, -0.86, -1.14, 2.2], [0.02, 0.125, -0.82, -1.18, 2.4], [-0.35, 0.08, -0.9, -1.12, 2.1], [-0.72, 0.01, -1.0, -1.04, 2]], hi ? 4 : 2, Math.round(18 * k)), s * 1.28, 0, 0); b.add(m ? 'green' : 'red', new THREE.SphereGeometry(0.05, 8, 6), s * 5.5, 1.26, 0.72);
  }
  b.add('fin', acWing([{ p: [0, 0.36, -2.6], c: 2.1, t: 0.03, up: [1, 0, 0] }, { p: [0, 0.6, -3.55], c: 1.5, t: 0.08, up: [1, 0, 0] }, { p: [0, 1.62, -4.35], c: 0.88, t: 0.08, up: [1, 0, 0] }, { p: [0, 1.72, -4.5], c: 0.62, t: 0.05, up: [1, 0, 0] }], wn));
  b.add('metal', acTube([[0, -0.5, 1.95], [0, -0.92, 2.02]], 0.045, 8, 2)); acWheel(b, 0, -1.12, 2.04, 0.18, 0.13, Math.round(20 * k)); b.add('skin2', acLoft([[2.42, 0.02, -1.0, -1.04, 2], [2.3, 0.09, -0.9, -1.14, 2.2], [2.04, 0.105, -0.88, -1.2, 2.4], [1.75, 0.06, -0.95, -1.12, 2.1], [1.5, 0.01, -1.02, -1.05, 2]], hi ? 4 : 2, Math.round(16 * k)));
  b.add('metal', acTube([[0.22, -0.58, 1.75], [0.22, -0.78, 1.66]], 0.035, 8, 2)); b.add('white', acTube([[0.12, 1.08, 0], [0.12, 1.42, -0.14]], 0.008, 4, 2)); b.add('red', new THREE.SphereGeometry(0.05, 8, 6), 0, 1.74, -4.7); b.add('metal', acTube([[2.2, 1.0, 0.95], [2.2, 0.86, 0.98], [2.2, 0.85, 1.12]], 0.012, 5, 6));
  return b.done();
}
function acPropGeo(r) { const b = new AcBuild(); b.add('paint', acTurnO([[0.001, 0.32], [0.08, 0.26], [0.14, 0.14], [0.17, 0], [0.17, -0.04]], 20)); for (const s of [0, 1]) { const g = acWing([{ p: [0.1, 0, 0.05], c: 0.1, t: 0.4, tw: 1.0 }, { p: [r * 0.35, 0, 0.09], c: 0.17, t: 0.14, tw: 0.75 }, { p: [r * 0.75, 0, 0.08], c: 0.15, t: 0.1, tw: 0.42 }, { p: [r * 0.97, 0, 0.05], c: 0.1, t: 0.08, tw: 0.3 }, { p: [r, 0, 0.02], c: 0.04, t: 0.08, tw: 0.3 }], 6); g.rotateZ(s * Math.PI); b.add('black', g); } return b.done(); }
function acCubSkin(col, reg) {
  return acCanvas(quality === 'low' ? 512 : 1024, quality === 'low' ? 256 : 512, (g, W, H) => {
    const Z0 = 2.86, Z1 = -5.05, X = (z) => (z - Z1) / (Z0 - Z1) * W; g.fillStyle = '#eef0f1'; g.fillRect(0, 0, W, H);
    for (const s of [1, -1]) {
      g.save(); g.translate(0, s > 0 ? H * 0.75 : H * 0.25); g.scale(1, s > 0 ? -1 : 1); const q = H / 512;        // (y down the side)
      g.fillStyle = col; g.beginPath(); g.moveTo(X(2.9), 6 * q); g.bezierCurveTo(X(1.2), 14 * q, X(-0.8), 30 * q, X(-5.1), -28 * q); g.lineTo(X(-5.1), 128 * q); g.lineTo(X(2.9), 128 * q); g.fill(); g.lineWidth = 5 * q; g.strokeStyle = col; g.globalAlpha = 0.65; g.beginPath(); g.moveTo(X(2.9), -8 * q); g.bezierCurveTo(X(1.2), 0, X(-0.8), 14 * q, X(-5.1), -48 * q); g.stroke(); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(40,46,54,0.45)'; g.lineWidth = 1.4 * q; for (const z of [2.45, 1.55, 0.7, -0.45, -1.35, -2.4, -3.4]) { g.beginPath(); g.moveTo(X(z), -128 * q); g.lineTo(X(z), 128 * q); g.stroke(); } g.strokeRect(X(-0.45), -26 * q, X(0.7) - X(-0.45), 78 * q);
      g.save(); g.translate(X(-2.3), 4 * q); if (s > 0) g.scale(-1, 1); g.fillStyle = '#ffffff'; g.strokeStyle = '#1a2026'; g.lineWidth = 3 * q; g.font = `800 ${32 * q}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(reg, 0, 0); g.fillText(reg, 0, 0); g.restore(); g.restore();
    }
  });
}

// ---------------------------------------------------------------- the helicopter
const AC_HELI = [[2.62, 0.04, -0.3, -0.4, 2], [2.5, 0.34, -0.02, -0.66, 2.1], [2.15, 0.62, 0.26, -0.86, 2.2], [1.6, 0.84, 0.56, -0.97, 2.4], [0.95, 0.95, 0.8, -1.02, 2.6], [0.2, 0.98, 0.88, -1.03, 2.8], [-0.7, 0.96, 0.86, -1.0, 2.8], [-1.4, 0.82, 0.78, -0.86, 2.5], [-2.1, 0.52, 0.66, -0.4, 2.2], [-2.8, 0.29, 0.58, 0.04, 2], [-4.4, 0.21, 0.54, 0.14, 2], [-6.3, 0.14, 0.52, 0.26, 2], [-6.5, 0.05, 0.44, 0.34, 2]];
function acHeliGeo(k) {
  const b = new AcBuild(), hi = k > 0.7, L = acLoft(AC_HELI, hi ? 5 : 2, Math.round(44 * k)), wn = hi ? 8 : 4; b.add('skin', L);
  for (const s of [1, -1]) {
    b.add('glass', acPane(L, 2.5, 1.02, [s * 0.05, s * 0.04], [s * 1.5, s * 1.08], 18, 12, 0.02, 9)); b.add('glass', acPane(L, 2.38, 1.75, [s * 1.85, s * 1.88], [s * 2.6, s * 2.5], 7, 6, 0.012, 5));      // the bubble, the chin windows
    b.add('glass', acPane(L, 0.94, 0.04, [s * 0.78, s * 0.74], [s * 1.62, s * 1.6], 9, 8, 0.012, 7)); b.add('glass', acPane(L, -0.08, -0.98, [s * 0.76, s * 0.82], [s * 1.58, s * 1.5], 9, 8, 0.012, 7)); b.add('glass', acPane(L, 0.7, 0.05, [s * 0.08, s * 0.08], [s * 0.5, s * 0.5], 5, 5, 0.012, 6));
    for (const z of [0.12, -0.9]) b.add('metal', new THREE.BoxGeometry(0.02, 0.03, 0.14), s * 0.99, -0.2, z);
    // skids: tubes turned up at the front, on two bowed legs, with a step
    b.add('metal', acTube([[s * 1.12, -1.18, 2.15], [s * 1.12, -1.38, 1.86], [s * 1.12, -1.45, 1.4], [s * 1.12, -1.45, -0.4], [s * 1.12, -1.45, -1.55]], 0.045, 8, 26)); for (const z of [1.05, -0.95]) b.add('metal', acTube([[0, -1.0, z], [s * 0.5, -1.03, z], [s * 0.94, -1.2, z], [s * 1.12, -1.43, z]], 0.04, 7, 12)); b.add('dark', new THREE.BoxGeometry(0.16, 0.025, 0.7), s * 1.06, -1.12, 0.45);
    b.add('fin', acWing([{ p: [0.12, 0.42, -4.75], c: 0.5, t: 0.12, tw: -0.05 }, { p: [1.12, 0.42, -4.82], c: 0.42, t: 0.12, tw: -0.05 }], wn, s < 0)); b.add('fin', acWing([{ p: [1.12, 0.1, -4.85], c: 0.42, t: 0.08, up: [1, 0, 0] }, { p: [1.12, 0.74, -4.92], c: 0.36, t: 0.08, up: [1, 0, 0] }], 4, s < 0)); b.add(s > 0 ? 'red' : 'green', new THREE.SphereGeometry(0.05, 8, 6), s * 1.16, 0.42, -4.95);
    b.add('dark', acPane({ at: (z, a, o) => [s * (0.47 + o), 1.06 + a, z] }, 0.36, -0.12, -0.1, 0.1, 4, 4, 0.02, 4));      // intakes
  }
  // engine deck, exhaust, mast
  b.add('skin2', acLoft([[1.1, 0.05, 0.8, 0.72, 2], [0.75, 0.36, 1.05, 0.7, 2.4], [0.2, 0.48, 1.28, 0.65, 2.8], [-0.8, 0.5, 1.3, 0.6, 2.8], [-1.6, 0.42, 1.12, 0.55, 2.5], [-2.3, 0.22, 0.86, 0.5, 2.2], [-2.7, 0.05, 0.7, 0.55, 2]], hi ? 4 : 2, Math.round(26 * k)));
  b.add('metal', acTube([[0, 1.05, -1.45], [0, 1.22, -1.85], [0, 1.34, -2.15]], 0.15, 12, 8)); b.add('dark', new THREE.CircleGeometry(0.13, 12).rotateY(Math.PI), 0, 1.33, -2.13, -0.4); b.add('metal', new THREE.CylinderGeometry(0.075, 0.1, 0.75, 12), 0, 1.5, 0); b.add('dark', new THREE.CylinderGeometry(0.24, 0.3, 0.12, 16), 0, 1.33, 0); for (const a of [0.5, 2.6, 4.7]) b.add('metal', acTube([[Math.sin(a) * 0.2, 1.3, Math.cos(a) * 0.2], [Math.sin(a) * 0.15, 1.74, Math.cos(a) * 0.15]], 0.014, 5, 2));
  // fin above and below, tail skid, tail gearbox
  b.add('fin', acWing([{ p: [0, 0.4, -5.55], c: 0.95, t: 0.1, up: [1, 0, 0] }, { p: [0, 1.62, -6.25], c: 0.55, t: 0.1, up: [1, 0, 0] }], wn)); b.add('fin', acWing([{ p: [0, 0.38, -5.6], c: 0.85, t: 0.1, up: [1, 0, 0] }, { p: [0, -0.42, -6.05], c: 0.45, t: 0.1, up: [1, 0, 0] }], wn)); b.add('metal', acTube([[0, -0.35, -6.2], [0, -0.62, -6.5]], 0.02, 5, 3)); b.add('metal', new THREE.CylinderGeometry(0.08, 0.1, 0.24, 10).rotateZ(Math.PI / 2), 0.12, 0.46, -6.05); b.add('red', new THREE.SphereGeometry(0.06, 8, 6), 0, 1.68, -6.55); b.add('white', acTube([[0.18, -1.02, 0.4], [0.18, -1.24, 0.3]], 0.01, 4, 2));
  return b.done();
}
function acRotorGeo(R, n) { const b = new AcBuild(); b.add('metal', new THREE.CylinderGeometry(0.14, 0.17, 0.16, 14)); for (let i = 0; i < n; i++) { const a = i / n * TAU, add = (m, g) => b.add(m, g, 0, 0, 0, 0, a); add('dark', acWing([{ p: [0.08, 0.02, 0.1], c: 0.2, t: 0.3 }, { p: [0.62, 0.03, 0.09], c: 0.18, t: 0.2 }], 4)); add('black', acWing([{ p: [0.6, 0.03, 0.12], c: 0.3, t: 0.12, tw: 0.14 }, { p: [R * 0.55, -0.02, 0.12], c: 0.32, t: 0.12, tw: 0.08 }, { p: [R * 0.92, -0.14, 0.12], c: 0.32, t: 0.1, tw: 0.03 }], 5)); add('tip', acWing([{ p: [R * 0.92, -0.14, 0.12], c: 0.32, t: 0.1, tw: 0.03 }, { p: [R, -0.18, 0.1], c: 0.3, t: 0.08 }], 5)); } return b.done(); }
function acTailRotorGeo() { const b = new AcBuild(); b.add('metal', new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10).rotateZ(Math.PI / 2)); for (const s of [0, 1]) { const g = acWing([{ p: [0.06, 0, 0.05], c: 0.12, t: 0.14, tw: 0.2 }, { p: [0.84, 0, 0.05], c: 0.14, t: 0.1, tw: 0.12 }], 4); g.rotateZ(Math.PI / 2 + s * Math.PI); b.add('black', g); } return b.done(); }

// ---------------------------------------------------------------- materials, and putting one together
function acMat(k, col, o = {}) {
  const id = quality + '|' + k + '|' + (['skin', 'fin', 'paint', 'skin2'].includes(k) ? col + (o.id || '') : ''); if (AC.mat[id]) return AC.mat[id];
  const low = quality === 'low', hi = quality === 'high' || quality === 'ultra', std = (c, r, m, x = {}) => low ? new THREE.MeshLambertMaterial({ color: c, map: x.map || null }) : shiny(hi && x.coat ? new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, map: x.map || null, clearcoat: x.coat, clearcoatRoughness: 0.12, side: x.side || THREE.FrontSide }) : new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, map: x.map || null, side: x.side || THREE.FrontSide }));
  const lampM = (c) => { const q = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); return q; };
  const m = k === 'skin' ? std('#cfd2d6', 0.4, 0.05, { map: o.map, coat: 0.5 }) : k === 'fin' ? std('#ffffff', 0.34, 0.1, { map: o.fin || null, coat: 0.7 }) : k === 'paint' || k === 'skin2' ? std(col, 0.34, 0.15, { coat: 0.7 }) : k === 'wing' ? std('#ffffff', 0.42, 0.3, { map: acWingSkin() }) : k === 'white' ? std('#cdd0d4', 0.4, 0.1) : k === 'glass' ? std('#0b1016', 0.05, 0.85) : k === 'chrome' ? std('#d5d9dd', 0.16, 1, { side: THREE.DoubleSide }) : k === 'metal' ? std('#9da2a8', 0.36, 0.85, { side: THREE.DoubleSide }) : k === 'blade' ? std('#5b6169', 0.3, 0.9, { side: THREE.DoubleSide }) : k === 'tyre' ? std('#17181a', 0.9, 0) : k === 'black' ? std('#1c1e21', 0.55, 0.2) : k === 'tip' ? std('#f0c53a', 0.5, 0.1) : k === 'red' ? lampM('#ff2a1c') : k === 'green' ? lampM('#22e06a') : std('#121316', 0.7, 0.3, { side: THREE.DoubleSide });
  if (k === 'fin' && !o.fin) m.color.set(col); return (AC.mat[id] = m);
}
function acParts(geo, col, o) { const g = new THREE.Group(); for (const k in geo) { const m = new THREE.Mesh(geo[k], acMat(k, col, o)); m.castShadow = k !== 'red' && k !== 'green'; m.receiveShadow = true; g.add(m); } return g; }
function acShape(type, col, o) {
  const make = { jet: acJetGeo, cub: acCubGeo, heli: acHeliGeo }[type], L = new THREE.LOD(), dist = { jet: 190, cub: 70, heli: 80 }[type], q = quality === 'low' ? 0.55 : 1;
  const at = (k) => AC.geo[type + k] || (AC.geo[type + k] = make(k)); L.addLevel(acParts(at(q), col, o), 0); L.addLevel(acParts(at(0.42), col, o), dist); return L;
}
// a spinning propeller or rotor turns to a faint disc
function acBlur(node, R, axis, k) {
  const disc = new THREE.Mesh(AC.geo['d' + R] || (AC.geo['d' + R] = axis === 'y' ? new THREE.RingGeometry(R * 0.1, R, 48, 3).rotateX(-Math.PI / 2) : axis === 'x' ? new THREE.RingGeometry(R * 0.1, R, 32, 2).rotateY(Math.PI / 2) : new THREE.RingGeometry(R * 0.12, R, 32, 2)), new THREE.MeshBasicMaterial({ color: '#23272c', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  disc.frustumCulled = false; disc.renderOrder = 3; node.add(disc); let last = node.rotation[axis], lt = 0; disc.onBeforeRender = () => { const t = performance.now(); if (t - lt < 5) return; const w = Math.abs(node.rotation[axis] - last) / Math.min(0.1, (t - lt) / 1000); last = node.rotation[axis]; lt = t; disc.material.opacity += (clamp((w - 8) / 30, 0, 1) * k - disc.material.opacity) * 0.2; };
}
const acSeed = (rec, k) => { const v = Math.abs(Math.sin((rec ? rec.x * 5.3 + rec.z * 2.9 : 1) + k * 17.7)) * 1e4; return v - Math.floor(v); };
const acReg = (rec) => 'N' + (100 + Math.floor(acSeed(rec, 1) * 899)) + 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(acSeed(rec, 2) * 23)] + 'ABCDEFGHJKLMNPRSTUVWXYZ'[Math.floor(acSeed(rec, 3) * 23)];
function acSkins(type, col, make) { const id = type + col + quality; return AC['s' + id] || (AC['s' + id] = make()); }
function jetModel(col, rec) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 3.2; const i = Math.max(0, JET_LIVERY.indexOf(col));
  const s = acSkins('jet', col, () => ({ map: acJetSkin(col, AC.names[i % AC.names.length], acReg({ x: i * 91, z: 7 })), fin: acFinSkin(col), id: 'jet' })); body.add(acShape('jet', col, s)); void rec; return { g, body, prop: null };
}
function planeModel(col) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 1.3;
  const s = acSkins('cub', col, () => ({ map: acCubSkin(col, acReg({ x: col.charCodeAt(2) * 3.1, z: col.charCodeAt(4) })), fin: null, id: 'cub' })); body.add(acShape('cub', col, s));
  const prop = new THREE.Group(); prop.position.set(0, -0.02, 2.88); prop.add(acParts(AC.geo.prop || (AC.geo.prop = acPropGeo(0.95)), col, { id: 'cub' })); body.add(prop); acBlur(prop, 0.95, 'z', 0.3); return { g, body, prop };
}
function heliModel(col, o = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 1.5; body.add(acShape('heli', col, { id: 'heli' + (o.id || ''), map: o.map || null }));
  const m = acMat('skin', col, { id: 'heli' + (o.id || '') }); if (!m.map) m.color.set(col);
  const rotor = new THREE.Group(); rotor.position.set(0, 1.86, 0); rotor.add(acParts(AC.geo.rotor || (AC.geo.rotor = acRotorGeo(5.2, 3)), col, { id: 'heli' })); body.add(rotor); acBlur(rotor, 5.2, 'y', 0.16);
  const tail = new THREE.Group(); tail.position.set(0.28, 0.46, -6.05); tail.add(acParts(AC.geo.trotor || (AC.geo.trotor = acTailRotorGeo()), col, { id: 'heli' })); body.add(tail); acBlur(tail, 0.86, 'x', 0.25); return { g, body, rotor, tail };
}
