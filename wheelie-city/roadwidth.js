'use strict';
// Wheelie City — how wide the streets are.
//
// The map gives every street its centre line and, often, its number of lanes, but not how wide it is. RC (map.js) holds the
// narrowest each kind of street may be; ROOMY is what it gets where there's space for it: full-width lanes, a parking lane
// a car really fits in, a shoulder on the freeway. The buildings stand where they stand in the real city, so each street is
// measured against the walls along it (leaving a pavement) and against the other carriageway beside it, and widened only as
// far as that allows. On the way out come m.eLW (lane width), m.ePark (parking lane) and m.eHW (half the whole road).
const ROOMY = {          // by road class: lane, parking lane, shoulder
  0: [4.1, 0, 3.0], 1: [4.0, 0, 2.4], 2: [3.9, 2.7, 0], 3: [3.9, 2.7, 0], 4: [3.9, 2.7, 0], 5: [3.8, 2.4, 0], 6: [3.7, 2.4, 0], 7: [3.2, 1.0, 0],
  8: [5.6, 0, 0], 9: [4.4, 0, 2.0], 10: [4.3, 0, 1.6], 11: [4.4, 0, 1.0], 12: [4.4, 0, 1.0], 13: [4.2, 0, 0.9],
};
const PAVE = 2.6, ROOM_MAX = 26;          // (the pavement beside every street; the furthest a wall is looked for)
const laneCount = (m, e) => { const R = RC[m.eCls[e]]; return m.eLanes[e] || (m.eFlag[e] & F_ONEWAY && R.lanes > 2 && !R.hwy ? R.lanes / 2 : R.lanes); };
function setWidth(m, e, k) {
  const c = m.eCls[e], R = RC[c], G = ROOMY[c], one = m.eFlag[e] & F_ONEWAY, n = laneCount(m, e), mix = (a, b) => (G ? a + (b - a) * k : a);
  const lw = mix(R.lw, G && G[0]), side = one && m.eDiv[e] ? 0.5 : 1, park = mix(one ? R.park * 0.5 : R.park, G && G[1] * side), sh = mix(R.sh, G && G[2]);
  m.eLW[e] = lw; m.ePark[e] = park; m.eHW[e] = n * lw / 2 + park + sh;
}
// (first pass: the narrowest, so there is a width to begin with; m.eHWx is the widest it could ever become)
function roadWidths(m) {
  const n = m.E; m.eLW = new Float32Array(n); m.ePark = new Float32Array(n); m.eHWx = new Float32Array(n); m.eDiv = new Uint8Array(n);
  for (let e = 0; e < n; e++) { setWidth(m, e, 1); m.eHWx[e] = m.eHW[e]; setWidth(m, e, 0); }
}
// Which one-way streets are one half of a divided avenue (the other half beside it, same name)? A one-way street on its own
// has parked cars down both sides; half an avenue has a median on its left.
function findHalves(m) {
  const S = m.segGrid;
  for (let e = 0; e < m.E; e++) {
    if (!(m.eFlag[e] & F_ONEWAY) || !RC[m.eCls[e]].park) continue;
    const i = (m.eOff[e] + m.eOff[e + 1] - 1) >> 1, x = (m.px[i] + m.px[i + 1]) / 2, z = (m.pz[i] + m.pz[i + 1]) / 2, tx = m.px[i + 1] - m.px[i], tz = m.pz[i + 1] - m.pz[i], tl = Math.hypot(tx, tz) || 1; let hit = false;
    for (const o of [0, 11, -11, 22, -22]) {
      const g = m.cellIz(z + tx / tl * o) * m.GW + m.cellIx(x - tz / tl * o);
      for (let k = S.start[g]; k < S.start[g + 1] && !hit; k++) {
        const j = S.items[k], q = m.pE[j]; if (q === e || m.eName[q] !== m.eName[e] || !(m.eFlag[q] & F_ONEWAY)) continue;
        const ax = m.px[j], az = m.pz[j], ex = m.px[j + 1] - ax, ez = m.pz[j + 1] - az, l2 = ex * ex + ez * ez; if (l2 < 1 || ex * tx + ez * tz > -0.85 * Math.sqrt(l2) * tl) continue;
        const t = ((x - ax) * ex + (z - az) * ez) / l2; if (t > -0.1 && t < 1.1 && Math.hypot(x - ax - ex * t, z - az - ez * t) < 32) hit = true;
      }
      if (hit) break;
    }
    if (hit) { m.eDiv[e] = 1; setWidth(m, e, 1); m.eHWx[e] = m.eHW[e]; setWidth(m, e, 0); }
  }
}
// how far from a point to the nearest wall of any building (ROOM_MAX when there is none near)
function wallDist(m, x, z, best) {
  const G = m.bGrid, a0 = m.cellIx(x - best), a1 = m.cellIx(x + best), c0 = m.cellIz(z - best), c1 = m.cellIz(z + best); let b2 = best * best;
  for (let c = c0; c <= c1; c++) for (let a = a0; a <= a1; a++) {
    const g = c * m.GW + a;
    for (let q = G.start[g]; q < G.start[g + 1]; q++) {
      const b = G.items[q], B = 4 * b, dx = Math.max(m.bBox[B] - x, 0, x - m.bBox[B + 2]), dz = Math.max(m.bBox[B + 1] - z, 0, z - m.bBox[B + 3]); if (dx * dx + dz * dz >= b2) continue;
      for (let i = m.bOff[b], j = m.bOff[b + 1] - 1, k = j; i <= j; k = i++) {
        const ax = m.bx[k], az = m.bz[k], ex = m.bx[i] - ax, ez = m.bz[i] - az, L2 = ex * ex + ez * ez || 1e-6, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / L2)), px = x - ax - ex * t, pz = z - az - ez * t, d = px * px + pz * pz;
        if (d < b2) b2 = d;
      }
    }
  }
  return Math.sqrt(b2);
}
// Old street fronts stand right at a narrow kerb. Where a street needs the room, the fronts along it are set back, by up to
// SETBACK metres: the point of a footprint nearest the road moves most, ones further in less and less, so a building keeps
// its shape, neighbours keep touching, and nothing past BACK metres behind the pavement moves at all. (Done on the
// footprints themselves, before anything is built from them: walls, doors, windows and rooms all follow.)
const SETBACK = 2.6, BACK = 7;
async function moveFronts(m, pause) {
  const S = m.segGrid, near = []; let t0 = performance.now();
  for (let b = 0; b < m.B; b++) {
    if ((b & 1023) === 0 && performance.now() - t0 > 40) { await pause(); t0 = performance.now(); }
    const o0 = m.bOff[b], o1 = m.bOff[b + 1]; let moved = false;
    for (let i = o0; i < o1; i++) {
      const x = m.bx[i], z = m.bz[i], g = m.cellIz(z) * m.GW + m.cellIx(x); near.length = 0;
      for (let k = S.start[g]; k < S.start[g + 1]; k++) {
        const j = S.items[k], e = m.pE[j], c = m.eCls[e]; if (c < 2 || c > 6 || m.eFlag[e] & (F_TUNNEL | F_BRIDGE)) continue;
        const ax = m.px[j], az = m.pz[j], ex = m.px[j + 1] - ax, ez = m.pz[j + 1] - az, l2 = ex * ex + ez * ez || 1e-6, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / l2));
        const dx = x - ax - ex * t, dz = z - az - ez * t, d = Math.hypot(dx, dz), D = m.eHWx[e] + PAVE + 0.25; if (d >= D + BACK || d < 1) continue;
        const s = Math.min(SETBACK, D - m.eHW[e] - PAVE, D + (d - D + SETBACK) * (BACK / (BACK + SETBACK)) - d); if (s > 0.02) near.push([s, dx / d, dz / d]);
      }
      if (!near.length) continue;
      near.sort((a, b2) => b2[0] - a[0]); let vx = 0, vz = 0;          // (two streets at a corner: both; two pieces of one street: once)
      for (const [s, nx, nz] of near) { const q = s - (vx * nx + vz * nz); if (q > 0.02 && vx * nx + vz * nz > -0.01) { vx += nx * q; vz += nz * q; } }
      const L = Math.hypot(vx, vz), f = L > SETBACK * 1.45 ? SETBACK * 1.45 / L : 1; m.bx[i] = x + vx * f; m.bz[i] = z + vz * f; moved = true;
    }
    if (!moved) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = o0; i < o1; i++) { x0 = Math.min(x0, m.bx[i]); x1 = Math.max(x1, m.bx[i]); z0 = Math.min(z0, m.bz[i]); z1 = Math.max(z1, m.bz[i]); }
    m.bBox.set([x0, z0, x1, z1], b * 4);
  }
}
async function widenRoads(m, pause) {
  const n = m.E, K = new Float32Array(n), base = m.eHW.slice(); let t0 = performance.now();
  const S = m.segGrid;
  for (let e = 0; e < n; e++) {
    if ((e & 255) === 0 && performance.now() - t0 > 40) { await pause(); t0 = performance.now(); }
    const c = m.eCls[e]; if (!ROOMY[c] || m.eFlag[e] & F_TUNNEL) continue;
    const hw = base[e], hx = m.eHWx[e]; if (hx <= hw + 0.05) continue;
    const pave = RC[c].walk ? PAVE + 0.2 : 0.8, L = m.eLen[e], N = Math.min(24, Math.max(1, Math.round(L / 11))); let free = hx, i = m.eOff[e];
    for (let q = 0; q < N && free > hw + 0.05; q++) {
      const s = L * (q + 0.5) / N; while (i < m.eOff[e + 1] - 2 && m.pc[i + 1] < s) i++;
      const sl = m.pc[i + 1] - m.pc[i] || 1e-6, f = Math.min(1, Math.max(0, (s - m.pc[i]) / sl)), tx = (m.px[i + 1] - m.px[i]) / sl, tz = (m.pz[i + 1] - m.pz[i]) / sl, x = m.px[i] + tx * sl * f, z = m.pz[i] + tz * sl * f;
      const w = wallDist(m, x, z, Math.min(ROOM_MAX, free + pave)); if (w - pave < free) free = w - pave;
      // the road beside it, going the same way (the other carriageway, a frontage road): each may take half the gap
      const g = m.cellIz(z) * m.GW + m.cellIx(x);
      for (let k = S.start[g]; k < S.start[g + 1]; k++) {
        const j = S.items[k], o = m.pE[j]; if (o === e || RC[m.eCls[o]].path) continue;
        // (a ramp or a fork leaving this road at one of its ends runs over it for a while: that's how it should be)
        if ((RC[c].hwy || c > 8) && (m.eCls[o] > 8 || m.eA[o] === m.eA[e] || m.eB[o] === m.eB[e] || m.eA[o] === m.eB[e] || m.eB[o] === m.eA[e])) continue;
        const ax = m.px[j], az = m.pz[j], ex = m.px[j + 1] - ax, ez = m.pz[j + 1] - az, l2 = ex * ex + ez * ez; if (l2 < 1) continue;
        if (Math.abs(ex * tx + ez * tz) < 0.88 * Math.sqrt(l2)) continue;
        const t = ((x - ax) * ex + (z - az) * ez) / l2; if (t <= 0 || t >= 1) continue;
        const d = Math.hypot(x - ax - ex * t, z - az - ez * t), v = hw + Math.max(0, d - hw - base[o] - (RC[c].hwy ? 0.9 : 0.4)) / 2; if (v < free) free = v;
      }
    }
    K[e] = Math.min(1, Math.max(0, (free - hw) / (hx - hw)));
  }
  // a street doesn't jump from narrow to wide from one block to the next
  for (let r = 0; r < 4; r++) for (let v = 0; v < m.N; v++) {
    const a = m.adjS[v], b = m.adjS[v + 1]; if (b - a < 2) continue;
    for (let i = a; i < b; i++) for (let j = a; j < b; j++) { const p = m.adj[i] >> 1, q = m.adj[j] >> 1; if (p === q || m.eCls[p] !== m.eCls[q] || m.eName[p] !== m.eName[q]) continue; if (K[p] > K[q] + 0.3) K[p] = K[q] + 0.3; }
  }
  for (let e = 0; e < n; e++) if (K[e] > 0) setWidth(m, e, K[e]);
  m.eRoom = K;
}
