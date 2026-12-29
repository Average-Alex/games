'use strict';
// The shape of a building. The map gives an outline and a height, and a straight box pulled up from those is what every
// building used to be. Here each gets a form of its own, always the same one: towers that step in on their way up, slanted
// or pointed crowns, mansard roofs with dormers, a top floor set back behind a terrace, bay windows, piers between the
// windows, sun ledges and fins on glass, stepped parapets. Medium and up; the outline on the ground never changes.
//   MASS    the shapes in use, for whatever has to stand on them (roofTop): building -> [{ top, xs, zs }, ...], ground up
const MASS = new Map();
// how high the roof is at this spot: a terrace on the way up, or the top
function roofTop(b, x, z) {
  const T = MASS.get(b); if (!T) return MAP.bH[b];
  for (let i = T.length - 1; i > 0; i--) if (inOutline(T[i].xs, T[i].zs, x, z)) return T[i].top; return T[0].top;
}
function inOutline(xs, zs, x, z) { let c = false; for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) if ((zs[i] > z) !== (zs[j] > z) && x < (xs[j] - xs[i]) * (z - zs[i]) / (zs[j] - zs[i]) + xs[i]) c = !c; return c; }
const outlineArea = (xs, zs) => { let a = 0; for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) a += xs[j] * zs[i] - xs[i] * zs[j]; return a / 2; };
// the outline moved in by d metres all round; null if it doesn't fit
function insetOutline(xs, zs, sgn, d) {
  const n = xs.length, X = [], Z = [];
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n, ax = xs[i] - xs[p], az = zs[i] - zs[p], bx = xs[q] - xs[i], bz = zs[q] - zs[i], A = Math.hypot(ax, az) || 1e-3, B = Math.hypot(bx, bz) || 1e-3;
    const x = (az / A + bz / B) * sgn, z = -(ax / A + bx / B) * sgn, l = x * x + z * z, f = d * 2 / Math.max(l, 0.5); X.push(xs[i] - x * f); Z.push(zs[i] - z * f);
  }
  for (let i = 0; i < n; i++) { const q = (i + 1) % n, ax = xs[q] - xs[i], az = zs[q] - zs[i], bx = X[q] - X[i], bz = Z[q] - Z[i]; if (ax * bx + az * bz < 0 || (Math.hypot(ax, az) > 6 && Math.hypot(bx, bz) < 1.5)) return null; if (!inOutline(xs, zs, X[i], Z[i])) return null; }
  const a0 = Math.abs(outlineArea(xs, zs)), a1 = outlineArea(X, Z) * sgn; return a1 > a0 * 0.3 && a1 > 45 ? [X, Z] : null;
}
// what form this one takes. I: { b, xs, zs, n, sgn, h, style, area, base, cx, cz }
function massing(I) {
  const { b, xs, zs, n, sgn, h, style, area, base } = I, H = (k) => hash2(b, k, 5), F = FAC[style], ny = cityKey === 'nyc', M = { tiers: [{ top: h, xs: xs.slice(), zs: zs.slice() }], slant: 0, mansard: false, peak: 0 }, T = M.tiers;
  MASS.delete(b); if (n > 40 || style === 'house' || style === 'industrial' || area < 110 || PADS.some((p) => p.bi === b)) return M;
  const snap = (y) => base + Math.max(1, Math.round((y - base) / F.flr)) * F.flr + 0.75, masonry = style === 'stone' || style === 'brickt' || style === 'tower' || style === 'office', glass = F.kind === 1;
  const step = (y, d) => { const L = T[T.length - 1], q = insetOutline(L.xs, L.zs, sgn, d); y = snap(y); if (!q || y > h - 2.5 || y < (T.length > 1 ? T[T.length - 2].top : base) + F.flr * 2) return false; L.top = y; T.push({ top: h, xs: q[0], zs: q[1] }); return true; };
  const wide = Math.sqrt(area);
  if (h >= 30) {
    if (masonry && H(1) < (ny ? 0.8 : 0.5)) { const k = H(2) < 0.35 ? 1 : H(2) < 0.75 ? 2 : 3, a = 0.42 + H(3) * 0.25; for (let i = 0; i < k; i++) step(h * (a + (0.94 - a) * (i / k)), clamp(wide * (0.05 + 0.05 * H(4 + i)), 1.4, 4.5)); }
    else if (glass && H(1) < 0.42) { step(h * (H(2) < 0.5 ? 0.3 + 0.2 * H(3) : 0.7 + 0.18 * H(3)), clamp(wide * (0.05 + 0.07 * H(4)), 1.5, 5)); }
    if (glass && h > 45 && H(8) < 0.36) M.slant = Math.min(16, 4 + wide * (0.14 + 0.2 * H(9)));
    else if (masonry && h > 55 && H(8) < (ny ? 0.34 : 0.16)) M.peak = clamp(Math.sqrt(Math.abs(outlineArea(T[T.length - 1].xs, T[T.length - 1].zs))) * (0.35 + 0.4 * H(9)), 4, 16);
  } else if (h > 9.5) {
    if ((style === 'brick' || style === 'stone') && H(1) < (ny ? 0.3 : cityKey === 'van' ? 0.24 : 0.1)) { const y = h - 3.3, q = insetOutline(xs, zs, sgn, 1.5); if (q) { T[0].top = y; T.push({ top: h, xs: q[0], zs: q[1] }); M.mansard = true; } }
    else if (h > 12 && !isDeco(b, h, style) && H(1) > 0.62) step(h - F.flr * (H(2) < 0.7 ? 1 : 2), 1.8 + H(3) * 1.6);
  }
  if (T.length > 1) MASS.set(b, T); return M;
}
// everything above the first terrace, and the crown. W: the wall buffers, roof: the roof buffer, tiles: roof tiles
function buildMass(W, roof, tiles, I, M, seed, rc) {
  const { sgn, h, style, col, base, n } = I, T = M.tiers, par = col.clone().multiplyScalar(0.78), v2 = [], AX = roofAxes(I.xs, I.zs, n), lid = (xs, zs, yAt, c, buf = roof, nr = null) => { v2.length = 0; for (let k = 0; k < n; k++) v2.push(new THREE.Vector2(xs[k], zs[k])); try { for (const f of THREE.ShapeUtils.triangulateShape(v2, [])) for (const k of f) buf.v(v2[k].x, yAt(v2[k].x, v2[k].y), v2[k].y, nr ? nr[0] : 0, nr ? nr[1] : 1, nr ? nr[2] : 0, c, ...roofUV(AX, v2[k].x, v2[k].y)); } catch { /* an odd outline goes without */ } };
  const top = T[T.length - 1], a0 = hash2(I.b, 12, 5) * TAU, dx = Math.cos(a0), dz = Math.sin(a0); let lo = 1e9, hi = -1e9; if (M.slant) for (let k = 0; k < n; k++) { const t = top.xs[k] * dx + top.zs[k] * dz; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  const crown = (x, z) => (M.slant ? h + M.slant * clamp((x * dx + z * dz - lo) / Math.max(1, hi - lo), 0, 1) : h);
  for (let i = 1; i < T.length; i++) {
    const A = T[i - 1], B = T[i], last = i === T.length - 1;
    if (M.mansard) {
      // slate up a steep slope, with a dormer over every other window
      const slate = _facC.set(['#4a5057', '#5b4a44', '#3f4a48'][Math.floor(hash2(I.b, 13, 5) * 3)]).clone();
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n, ex = A.xs[k2] - A.xs[k], ez = A.zs[k2] - A.zs[k], L = Math.hypot(ex, ez) || 1e-3, ux = ex / L, uz = ez / L, nx = uz * sgn, nz = -ux * sgn, P = (x, y, z, u, v) => tiles.v(x, y, z, nx * 0.9, 0.42, nz * 0.9, slate, u, v);
        P(A.xs[k], A.top, A.zs[k], 0, 0); P(A.xs[k2], A.top, A.zs[k2], L / 2.2, 0); P(B.xs[k2], B.top, B.zs[k2], L / 2.2 - 0.6, 1.6); P(A.xs[k], A.top, A.zs[k], 0, 0); P(B.xs[k2], B.top, B.zs[k2], L / 2.2 - 0.6, 1.6); P(B.xs[k], B.top, B.zs[k], 0.6, 1.6);
        const bw = I.runs ? facBay(style, I.runs.len[k]) : 3, m = Math.floor(L / (bw * 2)); if (L < 5 || (I.fronts && !I.fronts[k])) continue;
        for (let j = 0; j < m; j++) { const s = (j + 0.5) * L / m; massDormer(W[style], tiles, (q, o) => [A.xs[k] + ux * q + nx * o, A.zs[k] + uz * q + nz * o], [ux, uz, nx, nz], s, A.top, col, slate, seed); }
      }
      for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, L = Math.hypot(B.xs[k2] - B.xs[k], B.zs[k2] - B.zs[k]) || 1e-3; roofEdge(roof, B.xs, B.zs, k, n, sgn, h - 0.55, par, (B.zs[k2] - B.zs[k]) / L * sgn, -(B.xs[k2] - B.xs[k]) / L * sgn); }
    } else massWalls(W[style], roof, B, A.top, B.top, base, seed, col, par, n, sgn, last && M.slant ? crown : null, last && M.peak ? false : true);
    if (!last) lid(B.xs, B.zs, () => B.top, rc);
  }
  if (T.length === 1 && M.slant) massWalls(W[style], roof, top, h, h, base, seed, col, par, n, sgn, crown, true);
  if (M.slant) { const g = M.slant / Math.max(1, hi - lo), l = Math.hypot(g, 1); lid(top.xs, top.zs, crown, col.clone().multiplyScalar(0.5).addScalar(0.1), roof, [-dx * g / l, 1 / l, -dz * g / l]); }
  if (M.peak) {
    // a pointed roof of old copper or slate, drawn in to a small flat top
    let x = 0, z = 0; for (let k = 0; k < n; k++) { x += top.xs[k] / n; z += top.zs[k] / n; } const c = new THREE.Color(['#5f8a78', '#4d5358', '#7d5a48', '#6f8f82'][Math.floor(hash2(I.b, 14, 5) * 4)]), e = 0.12, y1 = h + M.peak;
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, ex = top.xs[k2] - top.xs[k], ez = top.zs[k2] - top.zs[k], L = Math.hypot(ex, ez) || 1e-3, nx = ez / L * sgn, nz = -ex / L * sgn, r = Math.abs((x - top.xs[k]) * nx + (z - top.zs[k]) * nz) || 1, l = Math.hypot(M.peak, r), P = (px, y, pz, u, v) => tiles.v(px, y, pz, nx * M.peak / l, r / l, nz * M.peak / l, c, u, v), t = (a, o) => a + (o - a) * (1 - e);
      const A = [top.xs[k], h + 0.3, top.zs[k], 0, 0], B2 = [top.xs[k2], h + 0.3, top.zs[k2], L / 2.2, 0], C2 = [t(top.xs[k2], x), y1, t(top.zs[k2], z), L / 4.4, l / 2.2], D = [t(top.xs[k], x), y1, t(top.zs[k], z), L / 4.4, l / 2.2]; for (const p of [A, B2, C2, A, C2, D]) P(...p); }
    lid(top.xs.map((a) => a + (x - a) * (1 - e)), top.zs.map((a) => a + (z - a) * (1 - e)), () => y1, c); for (const [ax, az, bx, bz, nx, nz] of [[-0.14, -0.14, 0.14, -0.14, 0, -1], [0.14, -0.14, 0.14, 0.14, 1, 0], [0.14, 0.14, -0.14, 0.14, 0, 1], [-0.14, 0.14, -0.14, -0.14, -1, 0]]) roof.wall(x + ax, z + az, x + bx, z + bz, y1, y1 + 4 + M.peak * 0.5, nx, nz, _facC.setRGB(0.4, 0.4, 0.4), 0, 0.01, 0, 0.01);
  }
}
// one storey-block of walls, its windows in line with the ones below (yAt: a top edge that isn't level)
function massWalls(gb, roof, P, y0, y1, base, seed, col, par, n, sgn, yAt, edge) {
  const R = facRuns(P.xs, P.zs, n); let hi = y1; if (yAt) for (let k = 0; k < n; k++) hi = Math.max(hi, yAt(P.xs[k], P.zs[k]));
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, x0 = P.xs[k], z0 = P.zs[k], x1 = P.xs[k2], z1 = P.zs[k2], L = Math.hypot(x1 - x0, z1 - z0) || 1e-3, nx = (z1 - z0) / L * sgn, nz = -(x1 - x0) / L * sgn, a = R.at[k], lane = [R.len[k], hi, seed, base];
    if (!yAt) facWall(gb, x0, z0, x1, z1, y0, y1, nx, nz, col, a, a + L, lane);
    else { const ya = yAt(x0, z0) + 0.9, yb = yAt(x1, z1) + 0.9, v = (x, y, z, u) => gb.v(x, y, z, nx, 0, nz, col, u, y, lane); v(x0, y0, z0, a); v(x1, y0, z1, a + L); v(x1, yb, z1, a + L); v(x0, y0, z0, a); v(x1, yb, z1, a + L); v(x0, ya, z0, a); }
    if (edge && !yAt) roofEdge(roof, P.xs, P.zs, k, n, sgn, y1, par, nx, nz);
  }
}
// a window standing up out of a mansard: F(along, out)
function massDormer(gb, tiles, F, d, s, y, col, slate, seed) {
  const w = 0.95, o = -0.18, back = -1.25, yT = y + 2.15, [ux, uz, nx, nz] = d, q = (buf, pts, n, c, lane) => { for (const i of [0, 1, 2, 0, 2, 3]) { const [a, oo, yy, u] = pts[i], [x, z] = F(a, oo); buf.v(x, yy, z, n[0], n[1], n[2], c, u ?? a, yy, lane); } };
  const f0 = F(s - w, o), f1 = F(s + w, o); facWall(gb, f0[0], f0[1], f1[0], f1[1], y, yT, nx, nz, col, 0, w * 2, [w * 2, y + 6, seed, y - 0.35]);
  for (const e of [-1, 1]) q(gb, [[s + e * w, o, y], [s + e * w, back, y], [s + e * w, back, yT], [s + e * w, o, yT]], [ux * e, 0, uz * e], col, [1, 9, seed, 0]);
  for (const e of [-1, 1]) q(tiles, [[s + e * (w + 0.15), o + 0.2, yT - 0.08], [s, o + 0.2, yT + 0.55], [s, back - 0.4, yT + 0.55], [s + e * (w + 0.15), back, yT - 0.08]], [ux * e * 0.5, 0.86, uz * e * 0.5], slate);
  { const a = F(s - w, o), b = F(s + w, o), c = F(s, o); for (const [p, yy, u] of [[a, yT - 0.02, 0], [b, yT - 0.02, 1], [c, yT + 0.5, 0.5]]) gb.v(p[0], yy, p[1], nx, 0, nz, col, u, yy, [1, 9, seed, 0]); }
}
// what stands out from the walls of the lower block, in the wall's own brick or stone
function buildRelief(W, roof, I, M, seed) {
  const { b, xs, zs, n, sgn, style, col, base, runs, fronts, shop } = I, H = (k) => hash2(b, k, 6), F = FAC[style], h = M.tiers[0].top, gb = W[style], deco = isDeco(b, I.h, style); if (I.pitched || I.lift || I.dome || h < 6 || n > 60 || style === 'house' || style === 'industrial') return;
  const plain = [1, 9, seed, 0], strip = (P, s0, s1, o, y0, y1, c, cap) => {          // (a flat strip standing o out from the wall, with its sides and its top)
    const [ux, uz, nx, nz] = P.d, a = P(s0, o), e = P(s1, o), a0 = P(s0, 0), e0 = P(s1, 0); facWall(gb, a[0], a[1], e[0], e[1], y0, y1, nx, nz, c, s0, s1, plain); facWall(gb, a0[0], a0[1], a[0], a[1], y0, y1, -ux, -uz, c, 0, o, plain); facWall(gb, e[0], e[1], e0[0], e0[1], y0, y1, ux, uz, c, 0, o, plain);
    for (const [y, u] of cap === 2 ? [[y1, 1], [y0, -1]] : cap ? [[y1, 1]] : []) for (const p of [a0, e0, e, a0, e, a]) gb.v(p[0], y, p[1], 0, u, 0, c, p[0], p[1], plain); };
  const masonry = F.kind === 0, glass = F.kind === 1, piers = masonry ? (H(1) < (style === 'mid' ? 0.4 : 0.62) ? 1 + Math.floor(H(2) * 2) : 0) : 0, bays = masonry && !deco && h > 8 && h < 36 && style !== 'tower' && H(3) < (cityKey === 'nyc' || cityKey === 'van' ? 0.42 : 0.26);
  const fins = glass ? (H(1) < 0.34 ? 1 : H(1) < 0.6 ? 2 : 0) : F.kind === 2 ? (H(1) < 0.45 ? 2 : H(1) < 0.7 ? 1 : 0) : 0, cPier = col.clone().multiplyScalar(0.94 + H(4) * 0.16), y0 = Math.max(base, -0.3), yT = h - (style === 'mid' ? 0.9 : 0.62);
  let made = 0;
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, x0 = xs[k], z0 = zs[k], dx = xs[k2] - x0, dz = zs[k2] - z0, L = Math.hypot(dx, dz) || 1e-3; if (L < 3.4) continue;
    const ux = dx / L, uz = dz / L, nx = uz * sgn, nz = -ux * sgn, mx = x0 + dx / 2, mz = z0 + dz / 2, bw = facBay(style, runs.len[k]), at = runs.at[k]; if (buildingAt(mx + nx * 1.6, mz + nz * 1.6, 0.3) >= 0 || (y0 < 5 && onRoadway(mx + nx, mz + nz))) continue;
    const P = (s, o) => [x0 + ux * s + nx * o, z0 + uz * s + nz * o]; P.d = [ux, uz, nx, nz]; const front = !fronts || fronts[k] === 1;
    const from = Math.ceil(at / bw - 0.01), upTo = Math.floor((at + L) / bw + 0.01);
    if (bays && front && L > 7) {
      // bays: three sides of a six-sided room, floor after floor, over every second or third window
      const st = 2 + Math.floor(H(5) * 2), fw = 0.98, sp = 0.62, o = 0.78, yb = base > 0.5 ? base + 0.1 : F.flr + 0.05, yt = h - 1.1, c2 = H(6) < 0.4 ? col.clone().lerp(PART_COL.white, 0.55) : col, dark = c2.clone().multiplyScalar(0.7);
      for (let i = from + (Math.floor(H(7) * st)); i < upTo; i += st) {
        const s = (i + 0.5) * bw - at; if (s < fw + sp + 0.3 || s > L - fw - sp - 0.3 || yt - yb < F.flr || made > 40) continue; made++;
        const Q = [P(s - fw - sp, 0), P(s - fw, o), P(s + fw, o), P(s + fw + sp, 0)], sl = Math.hypot(sp, o), ax = o / sl, ao = sp / sl;
        facWall(gb, Q[1][0], Q[1][1], Q[2][0], Q[2][1], yb, yt, nx, nz, c2, 0, fw * 2, [fw * 2, yt + 0.9, seed, base > 0.5 ? base : 0.1]);
        facWall(gb, Q[0][0], Q[0][1], Q[1][0], Q[1][1], yb, yt, nx * ao - ux * ax, nz * ao - uz * ax, c2, 0, sl, plain); facWall(gb, Q[2][0], Q[2][1], Q[3][0], Q[3][1], yb, yt, nx * ao + ux * ax, nz * ao + uz * ax, c2, 0, sl, plain);
        for (const [y, u, c] of [[yt, 1, dark], [yb, -1, dark]]) for (const j of [0, 1, 2, 0, 2, 3]) roof.v(Q[j][0], y, Q[j][1], 0, u, 0, c, Q[j][0] / 6, Q[j][1] / 6);
      }
    }
    if (piers) for (let i = from; i <= upTo; i += piers) { const s = i * bw - at; if (s < 0.25 || s > L - 0.25) continue; strip(P, s - 0.22, s + 0.22, 0.2, y0, yT, cPier, 1); }
    if (piers || H(8) < 0.3) for (const s of [0.02, L - 0.5]) if (masonry) strip(P, s, s + 0.48, 0.24, y0, yT, cPier, 1);
    if (fins === 1) for (let i = from; i <= upTo; i += style === 'glass2' ? 2 : 1) { const s = i * bw - at; if (s < 0.1 || s > L - 0.1) continue; strip(P, s - 0.05, s + 0.05, 0.34, y0 + 0.4, h - 0.2, cPier, 1); }
    if (fins === 2 && L > 4) for (let y = base + F.flr; y < h - 1; y += F.flr) strip(P, 0.05, L - 0.05, glass ? 0.42 : 0.55, y - 0.09, y + 0.06, cPier, 2);
    // a raised middle to the parapet, over the front
    if (masonry && front && !M.mansard && M.tiers.length === 1 && h < 26 && L > 8 && L < 45 && H(9) < 0.4) for (const [w, up] of H(10) < 0.5 ? [[0.2, 1.7], [0.34, 1.25]] : [[0.24, 1.5]]) strip(P, L * (0.5 - w), L * (0.5 + w), 0.08, h - 0.3, h + up, cPier, 1);
  }
}
