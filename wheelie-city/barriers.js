'use strict';
// Wheelie City — the edges of the road: cast concrete barriers down the middle of freeways, and the parapets and railings
// of bridges. Each is a solid shape: its true cross-section (measured in metres) run along the road.
//   median   the standard "F-shape" highway barrier: an upright toe, a 55 degree foot, a nearly upright face, a flat top.
//            Precast in 6.1 m lengths, so there's an open joint between one and the next
//   parapet  the same face on the road side of a bridge, upright on the outside; many cities put a steel tube along the top
//   railed   a lower wall with posts and two tubes, on ordinary street bridges
//   path     a kerb, posts, a handrail and thin bars, on footbridges
const EDGE = {
  median: [[-0.3, 0], [-0.3, 0.075], [-0.175, 0.255], [-0.115, 0.79], [-0.09, 0.815], [0.09, 0.815], [0.115, 0.79], [0.175, 0.255], [0.3, 0.075], [0.3, 0]],
  medianLow: [[-0.3, 0], [-0.175, 0.255], [-0.105, 0.815], [0.105, 0.815], [0.175, 0.255], [0.3, 0]],
  parapet: [[0, 0], [0, 0.075], [0.125, 0.255], [0.18, 0.83], [0.205, 0.86], [0.385, 0.86], [0.41, 0.835], [0.41, -0.3]],
  railed: [[0.03, 0], [0.05, 0.56], [0.075, 0.585], [0.385, 0.585], [0.41, 0.56], [0.41, -0.3]],
  path: [[0.05, 0], [0.05, 0.12], [0.07, 0.14], [0.27, 0.14], [0.29, 0.12], [0.29, -0.3]],
  unit: 6.1, joint: 0.018,
};
// how far out a bridge's side wall stands, from the edge of its road
const edgeOut = (path) => (path ? 0.29 : 0.41);
// A and B: [x, z, rightX, rightZ] on the road's middle line. sd: which side. o0: where the profile's 0 is, from the middle
function edgeRun(b, A, B, sd, o0, prof, y, cap0, cap1) {
  const at = (P, q) => [P[0] + P[2] * (o0 + q[0]) * sd, y + q[1], P[1] + P[3] * (o0 + q[0]) * sd], n = prof.length;
  for (let i = 0; i < n - 1; i++) {
    const p = prof[i], q = prof[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, no = -(q[1] - p[1]) / L * sd, ny = (q[0] - p[0]) / L;
    const a0 = at(A, p), a1 = at(A, q), b0 = at(B, p), b1 = at(B, q);
    for (const [v, P] of [[a0, A], [b0, B], [b1, B], [a0, A], [b1, B], [a1, A]]) b.v(v[0], v[1], v[2], P[2] * no, ny, P[3] * no);
  }
  const dx = B[0] - A[0], dz = B[1] - A[1], D = Math.hypot(dx, dz) || 1;
  for (const [P, s, on] of [[A, -1, cap0], [B, 1, cap1]]) if (on) for (let i = 1; i < n - 1; i++) for (const q of [prof[0], prof[i], prof[i + 1]]) { const v = at(P, q); b.v(v[0], v[1], v[2], dx / D * s, 0, dz / D * s); }
}
// a round tube along the road, and an upright square post
function edgeTube(b, A, B, sd, o, y, r, n) {
  for (let i = 0; i < n; i++) {
    const w = [i, i + 1].map((k) => { const a = (k + 0.5) / n * TAU; return [Math.cos(a), Math.sin(a)]; });
    const v = (P, c) => b.v(P[0] + P[2] * (o + c[0] * r) * sd, y + c[1] * r, P[1] + P[3] * (o + c[0] * r) * sd, P[2] * c[0] * sd, c[1], P[3] * c[0] * sd);
    v(A, w[0]); v(B, w[0]); v(B, w[1]); v(A, w[0]); v(B, w[1]); v(A, w[1]);
  }
}
function edgePost(b, P, sd, o, y0, y1, h) {
  const x = P[0] + P[2] * o * sd, z = P[1] + P[3] * o * sd, L = Math.hypot(P[2], P[3]) || 1, rx = P[2] / L, rz = P[3] / L, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => [x + (rx * u - rz * w) * h, z + (rz * u + rx * w) * h]);
  for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], nx = (p[0] + q[0]) / 2 - x, nz = (p[1] + q[1]) / 2 - z; b.wall(p[0], p[1], q[0], q[1], y0, y1, nx / h, nz / h); }
}
// one side of a stretch of bridge. con: concrete, met: steel. first, last: nothing joins on at that end
function bridgeEdge(con, met, A, B, sd, hw, y, kind, first, last) {
  const low = quality === 'low', n = low ? 4 : quality === 'med' ? 6 : 8, prof = EDGE[kind]; edgeRun(con, A, B, sd, hw, prof, y, first, last);
  if (kind === 'path') {
    const o = hw + 0.17; edgeTube(met, A, B, sd, o, y + 1.12, 0.03, n); for (const h of low ? [0.62] : [0.3, 0.5, 0.7, 0.9]) edgeTube(met, A, B, sd, o, y + h, low ? 0.02 : 0.01, 4);
    edgePost(met, A, sd, o, y + 0.1, y + 1.1, 0.026); if (last) edgePost(met, B, sd, o, y + 0.1, y + 1.1, 0.026); return;
  }
  const wall = kind === 'parapet', o = hw + (wall ? 0.295 : 0.23), top = wall ? 0.86 : 0.585; if (wall && (cityKey === 'la' || cityKey === 'vegas')) return;
  for (const h of wall ? [1.12] : [0.84, 1.1]) edgeTube(met, A, B, sd, o, y + h, wall ? 0.05 : 0.04, n);
  for (const P of last ? [A, B] : [A]) { edgePost(met, P, sd, o, y + top - 0.02, y + (wall ? 1.1 : 1.08), 0.035); if (!low) edgePost(met, P, sd, o, y + top, y + top + 0.018, 0.085); }
}
// a stretch of freeway barrier from A to B, s0 to s1 metres along the road (joints fall at the same places whatever the stretch)
function medianRun(con, A, B, sd, o, s0, s1) {
  const low = quality === 'low', prof = low ? EDGE.medianLow : EDGE.median, L = s1 - s0; if (L < 0.05) return;
  const at = (s) => { const f = clamp((s - s0) / L, 0, 1); return A.map((v, i) => v + (B[i] - v) * f); };
  for (let k = Math.floor(s0 / EDGE.unit); k * EDGE.unit < s1; k++) {
    const g = low ? 0 : EDGE.joint / 2, a = Math.max(s0, k * EDGE.unit + g), b = Math.min(s1, (k + 1) * EDGE.unit - g); if (b - a > 0.02) edgeRun(con, at(a), at(b), sd, o, prof, 0, !low || a === s0, !low || b === s1);
  }
}
