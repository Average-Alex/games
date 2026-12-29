'use strict';
// Wheelie City — modular buildings. The map gives every building's real footprint and height; a wall with windows painted on
// it still looks like a box. These are the pieces a street front is put together from, chosen per building and lined up with
// the painted bays and floors: awnings and hanging signs over the shops, ledges and cornices, balconies, iron fire escapes,
// rooftop water tanks. They only go on walls that face open ground, and are drawn on the tiles near you.
const PARTS_MAX = { low: 0, med: 9000, high: 26000, ultra: 42000 };          // quads per tile at most
const _pc = (h) => new THREE.Color(h);
const PART_COL = { slab: _pc('#b9b6ae'), rail: _pc('#6f7a80'), glassRail: _pc('#9fb6bf'), iron: _pc('#23262a'), wood: _pc('#7a5a3c'), woodD: _pc('#54402c'), white: _pc('#e6e2d8') };
const AWNING_COL = ['#a8322c', '#1f5a46', '#23407a', '#c98a2a', '#2c2e33', '#7a2a4a', '#3a7a8a'].map(_pc);
// floor height and window bay of each painted wall (world.js: FACADE_SIZE is 8 bays by 8 floors)
const bayOf = (st) => facOn() && FAC[st] ? [FAC[st].bay, FAC[st].flr] : [FACADE_SIZE[st][0] / 8, FACADE_SIZE[st][1] / 8];
class PartKit {
  constructor() { this.b = new GeoBuf(true); this.neon = new GeoBuf(true); this.n = 0; }
  // a flat four-cornered piece, facing (nx, ny, nz)
  q(a, b, c, d, nx, ny, nz, col, buf = this.b) { for (const p of [a, b, c, a, c, d]) buf.v(p[0], p[1], p[2], nx, ny, nz, col); this.n++; }
  // a box standing out from a wall: F maps (along, out) to the ground; s0..s1 along the wall, o0..o1 out from it, y0..y1 up
  box(F, s0, s1, o0, o1, y0, y1, col, ends = true) {
    const [ux, uz, nx, nz] = F.d, P = (s, o, y) => { const [x, z] = F(s, o); return [x, y, z]; };
    this.q(P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), nx, 0, nz, col); this.q(P(s0, o0, y1), P(s1, o0, y1), P(s1, o1, y1), P(s0, o1, y1), 0, 1, 0, col); this.q(P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), 0, -1, 0, col);
    if (ends) { this.q(P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), -ux, 0, -uz, col); this.q(P(s1, o0, y0), P(s1, o1, y0), P(s1, o1, y1), P(s1, o0, y1), ux, 0, uz, col); }
  }
}
// I: everything buildBase knows about the building it has just put up
function buildParts(K, I) {
  roofAd(K, I.ads, I);
  const max = PARTS_MAX[quality] || 0; if (K.n > max || I.pitched || I.lift || I.dome) return;
  const { b, xs, zs, n, sgn, style, shop, col } = I, h = I.h0 ?? I.h, rich = quality !== 'med', H = (k) => hash2(b, k), [bay0, flr] = bayOf(style), base = I.runs ? I.base : 0, masonry = style === 'brick' || style === 'stone' || style === 'mid' || style === 'brickt';
  const trim = col.clone().lerp(PART_COL.white, 0.45), awn = AWNING_COL[Math.floor(H(201) * AWNING_COL.length)], aw2 = H(202) < 0.5 ? PART_COL.white : awn, neonC = NEON_COL[Math.floor(H(203) * NEON_COL.length)];
  const deco = isDeco(b, h, style), decoC = deco && _pc(DECO_TRIM[Math.floor(H(413) * DECO_TRIM.length)]);
  const balconies = !deco && rich && h > 9 && h < 70 && ((style === 'mid' && H(204) < 0.55) || (style === 'glass' && (cityKey === 'van' || cityKey === 'miami') && H(204) < 0.5) || (style === 'tower' && H(204) < 0.4));
  const escape_ = rich && (style === 'brick' || style === 'brickt') && h > 9 && h < 40 && H(205) < (cityKey === 'nyc' ? 0.8 : 0.3); let escaped = false;
  let per = 0;
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, x0 = xs[k], z0 = zs[k], dx = xs[k2] - x0, dz = zs[k2] - z0, L = Math.hypot(dx, dz) || 1e-3, ux = dx / L, uz = dz / L, nx = uz * sgn, nz = -ux * sgn, p0 = I.runs ? I.runs.at[k] : per, bay = I.runs ? facBay(style, I.runs.len[k]) : bay0, ps = per; per += L;
    if (L < 3.4) continue;
    const mx = x0 + dx / 2, mz = z0 + dz / 2; if (buildingAt(mx + nx * 2.4, mz + nz * 2.4, 0.3) >= 0) continue;
    const F = (s, o) => [x0 + ux * s + nx * o, z0 + uz * s + nz * o]; F.d = [ux, uz, nx, nz];
    const clearOf = (o) => !onRoadway(mx + nx * o, mz + nz * o);
    if (shop && clearOf(1.6) && !(I.fronts && !I.fronts[k])) {
      // over each shop bay (6 m of the painted front): an awning on brackets, here and there a sign hanging out over the pavement
      for (let i = Math.ceil(ps / 6 - 0.01); (i + 1) * 6 <= ps + L + 0.3; i++) {
        const s0 = i * 6 - ps + 0.35, s1 = s0 + 5.3, r = hash2(b, i, 211); if (s0 < 0 || s1 > L) continue;
        if (r < 0.62) {
          const yT = 3.3, yB = 2.72, o = 1.25, N = rich ? 6 : 1, P = (s, q, y) => { const [x, z] = F(s, q); return [x, y, z]; };
          for (let j = 0; j < N; j++) { const a = lerp(s0, s1, j / N), c = lerp(s0, s1, (j + 1) / N), cc = j % 2 ? aw2 : awn; K.q(P(a, 0.02, yT), P(c, 0.02, yT), P(c, o, yB), P(a, o, yB), nx * 0.42, 0.9, nz * 0.42, cc); K.q(P(a, o, yB - 0.24), P(c, o, yB - 0.24), P(c, o, yB), P(a, o, yB), nx, 0, nz, cc); }
          for (const s of [s0, s1]) K.q(P(s, 0.02, yT), P(s, o, yB), P(s, o, yB - 0.24), P(s, 0.02, yB - 0.24), s === s0 ? -ux : ux, 0, s === s0 ? -uz : uz, awn);
        } else if (r > 0.8) {
          const s = s0 + 2.6, up = 3.5; K.box(F, s - 0.07, s + 0.07, 0.22, 1.05, up, up + 1.5, awn); K.box(F, s - 0.025, s + 0.025, 0, 0.3, up + 1.2, up + 1.26, PART_COL.iron, false);
          if (MM.neon) for (const e of [-0.1, 0.1]) { const P = (q, y) => { const [x, z] = F(s + e, q); return [x, y, z]; }, sx = Math.sign(e); K.q(P(0.3, up + 0.12), P(0.97, up + 0.12), P(0.97, up + 0.2), P(0.3, up + 0.2), ux * sx, 0, uz * sx, neonC, K.neon); K.q(P(0.3, up + 1.3), P(0.97, up + 1.3), P(0.97, up + 1.38), P(0.3, up + 1.38), ux * sx, 0, uz * sx, neonC, K.neon); K.q(P(0.42, up + 0.36), P(0.85, up + 0.36), P(0.85, up + 1.14), P(0.42, up + 1.14), ux * sx, 0, uz * sx, neonC, K.neon); }
        }
      }
      K.box(F, 0, L, 0, 0.22, 4.12, 4.34, trim, false);
      if (false) { const P = (s, y) => { const [x, z] = F(s, 0.24); return [x, y, z]; }; K.q(P(0.2, 4.0), P(L - 0.2, 4.0), P(L - 0.2, 4.07), P(0.2, 4.07), nx, 0, nz, neonC, K.neon); }
    }
    if (K.n > max) return;
    // ledges: a heavy one under the roof line, a thin one every few floors
    if (masonry && h > 6.5) {
      const fine = facOn() && style !== 'mid' && h < 70;          // (those have a real cornice: fittings.js)
      if (!fine) K.box(F, -0.25, L + 0.25, 0, 0.42, h - 0.62, h - 0.3, trim, false); if (!fine) K.box(F, -0.15, L + 0.15, 0, 0.24, h - 0.95, h - 0.62, trim, false);
      if (rich && style === 'stone' || style === 'brick') for (let y = base + flr * 3; y < h - 3; y += flr * 3) K.box(F, 0, L, 0, 0.13, y - 0.1, y + 0.08, trim, false);
      if (!fine && rich && (style === 'brick' || style === 'stone') && L < 40) for (let s = 0.5; s < L - 0.3; s += 1.1) K.box(F, s, s + 0.26, 0.2, 0.38, h - 0.92, h - 0.62, trim, true);          // (dentils)
    }
    if (deco) {
      // the old hotels of the beach: a ledge like an eyebrow over each row of windows, stripes of colour, and a stepped fin up the front
      const M = FAC.mid, front = !I.fronts || I.fronts[k];
      for (let f = 0; base + (f + 1) * flr < h - 0.6; f++) { const y = base + f * flr + M.sill + M.h + 0.14; if (y < 2.2 || (shop && y < 4.6)) continue; K.box(F, 0, L, 0, front ? 0.5 : 0.16, y, y + 0.13, trim, true); if (front) K.box(F, 0, L, 0, 0.03, y + 0.42, y + 0.56, decoC, false); }
      if (front && L > 9 && L < 60 && clearOf(1)) { const c = L > 24 && H(414) < 0.5 ? [L * 0.25, L * 0.75] : [Math.round((L / 2 + p0) / bay) * bay - p0], up = 1.4 + H(415) * 1.4; for (const s of c) { if (s < 2 || s > L - 2) continue; for (const [w, o, e] of [[0.66, 0.36, 0], [0.4, 0.56, 0.5], [0.15, 0.78, 1]]) K.box(F, s - w, s + w, -0.3, o, 4.4, h + up + e, w < 0.2 ? decoC : trim, true); } }
    }
    if (escape_ && !escaped && L > 6.5 && clearOf(1.8)) {
      // an iron fire escape: a landing at each floor, stairs zigzagging between them, the last ladder stopping short of the street
      escaped = true; const i = Math.max(0, Math.round(L / 2 / bay) - 1), s0 = clamp(Math.ceil(p0 / bay) * bay - p0 + i * bay + 0.2, 0.3, L - 5.4), s1 = s0 + 4.8, top = Math.min(h - 2.4, base + flr * 10);
      if (I.fits) { const ys = []; for (let y = base ? base : flr; y < top; y += flr) ys.push(y + 0.12); if (ys.length) fireEscape((kk, x, y, z, yaw, s = 1) => I.fits.push([kk, x, y, z, yaw, s, null]), F, s0, ys, flr); }          // (rooftops.js)
      else for (let y = base ? base : flr, f = 0; y < top; y += flr, f++) {
        const Y = y + 0.1, P = (s, o, yy) => { const [x, z] = F(s, o); return [x, yy, z]; }, I0 = PART_COL.iron;
        K.box(F, s0, s1, 0, 1.15, Y, Y + 0.07, I0);
        for (const r of [0.5, 0.98]) K.box(F, s0, s1, 1.11, 1.15, Y + r, Y + r + 0.04, I0, false);
        for (let s = s0; s <= s1 + 0.01; s += 0.6) K.q(P(s, 1.13, Y), P(s + 0.035, 1.13, Y), P(s + 0.035, 1.13, Y + 1), P(s, 1.13, Y + 1), nx, 0, nz, I0);
        for (const s of [s0, s1]) K.q(P(s, 0, Y + 0.96), P(s, 1.15, Y + 0.96), P(s, 1.15, Y + 1.0), P(s, 0, Y + 1.0), ux, 0, uz, I0);
        if (y + flr < top) { const a = f % 2 ? s1 - 0.4 : s0 + 0.4, c = f % 2 ? s0 + 0.9 : s1 - 0.9; for (const o of [0.35, 0.85]) K.q(P(a, o, Y), P(a, o, Y + 0.18), P(c, o, Y + flr + 0.18), P(c, o, Y + flr), nx, 0, nz, I0); for (let j = 1; j < 11; j++) { const s = lerp(a, c, j / 11), yy = Y + flr * j / 11; K.q(P(s - 0.13, 0.35, yy), P(s + 0.13, 0.35, yy), P(s + 0.13, 0.85, yy), P(s - 0.13, 0.85, yy), 0, 1, 0, I0); } }
      }
    }
    if (balconies && L > bay * 1.5) {
      const glassR = style !== 'mid', rail = glassR ? PART_COL.glassRail : H(214) < 0.6 ? trim : PART_COL.rail, w = Math.min(bay - 0.5, 3.1), d = 1.15, step = H(207) < 0.4 ? 1 : 2, top = Math.min(h - 2, flr * 18);
      for (let i = Math.ceil(p0 / bay - 0.01), c = 0; (i + 1) * bay <= p0 + L + 0.05; i++, c++) {
        if ((i + Math.floor(H(208) * 2)) % step || c > 14) continue; const s0 = i * bay - p0 + (bay - w) / 2, s1 = s0 + w; if (s0 < 0.1 || s1 > L - 0.1) continue;
        for (let y = base ? base : flr; y < top; y += flr) {
          const Y = y + 0.05, P = (s, o, yy) => { const [x, z] = F(s, o); return [x, yy, z]; };
          K.box(F, s0, s1, 0, d, Y, Y + 0.16, PART_COL.slab); K.q(P(s0, d - 0.04, Y + 0.24), P(s1, d - 0.04, Y + 0.24), P(s1, d - 0.04, Y + 1.12), P(s0, d - 0.04, Y + 1.12), nx, 0, nz, rail);
          for (const s of [s0 + 0.03, s1 - 0.03]) K.q(P(s, 0, Y + 0.24), P(s, d - 0.04, Y + 0.24), P(s, d - 0.04, Y + 1.12), P(s, 0, Y + 1.12), ux, 0, uz, rail);
          if (K.n > max) return;
        }
      }
    }
  }
  // rooftop water tank: a stave barrel with a pointed lid, on legs
  if (I.flatTop !== false) buildTank(K, I, H);
}
function buildTank(K, I, H) {
  const { b, h } = I;
  if (cityKey === 'nyc' && I.area > 130 && I.area < 4000 && h > 13 && h < 95 && H(209) < 0.5) {
    const a = H(210) * TAU, off = Math.min(5, Math.sqrt(I.area) * 0.22), cx = I.cx + Math.cos(a) * off, cz = I.cz + Math.sin(a) * off, R = 1.5 + H(212) * 0.6, y0 = h + 2.6, y1 = y0 + R * 1.9, N = 10; if (solidBuildingAt(cx, cz, -R - 0.3) !== b || (I.crown && !inOutline(I.crown.xs, I.crown.zs, cx, cz))) return;
    for (let i = 0; i < N; i++) { const p = i / N * TAU, q = (i + 1) / N * TAU, m = (p + q) / 2, A = [cx + Math.cos(p) * R, cz + Math.sin(p) * R], B = [cx + Math.cos(q) * R, cz + Math.sin(q) * R], c = i % 2 ? PART_COL.wood : PART_COL.woodD.clone().lerp(PART_COL.wood, 0.6);
      K.q([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], Math.cos(m), 0, Math.sin(m), c); K.q([A[0], y1, A[1]], [B[0], y1, B[1]], [cx, y1 + R * 0.8, cz], [cx, y1 + R * 0.8, cz], Math.cos(m) * 0.6, 0.8, Math.sin(m) * 0.6, PART_COL.woodD); K.q([A[0], y0, A[1]], [B[0], y0, B[1]], [cx, y0, cz], [cx, y0, cz], 0, -1, 0, PART_COL.woodD); }
    for (let i = 0; i < 4; i++) { const p = (i + 0.5) / 4 * TAU, F = (s, o) => [cx + Math.cos(p) * R * 0.72 + s, cz + Math.sin(p) * R * 0.72 + o]; F.d = [1, 0, 0, 1]; K.box(F, -0.09, 0.09, -0.09, 0.09, h, y0, PART_COL.iron); }
  }
}
