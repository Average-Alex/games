'use strict';
// The trains themselves (how they run: transit.js), the people in them, and the concrete they run on.
// A car is one continuous curved skin, drawn from its real cross-section: the side leans in a little towards the roof,
// the shoulder is round, the window band is let into it with rounded panes, a cab with a raked windscreen closes each end
// of the train, bellows join the cars, and there are wheels, motors and boxes under the floor.

// half the cross-section, from the skirt up over the roof: x, y (metres from the rail)
const TR_SIDE = [[1.2, 0.5], [1.29, 0.62], [1.325, 0.9], [1.335, 1.3], [1.33, 1.72]], TR_UP = [[1.312, 2.76], [1.29, 2.92], [1.23, 3.08], [1.1, 3.22], [0.86, 3.33], [0.5, 3.4], [0, 3.42]], TR_ALL = [...TR_SIDE, ...TR_UP];
// a strip of skin along the car between two lengths, following part of the section; normals from the whole curve
function trSkin(pts, z0, z1, s, all = pts.every((p) => TR_ALL.includes(p)) ? TR_ALL : pts) {
  const g = new GeoBuf(), nrm = (p) => { const i = all.indexOf(p), a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l * s, y / l]; };
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], na = nrm(a), nb = nrm(b), v = (p, n, z) => g.v(p[0] * s, p[1], z, n[0], n[1], 0); v(a, na, z0); v(b, nb, z0); v(b, nb, z1); v(a, na, z0); v(b, nb, z1); v(a, na, z1); }
  return g.face().build();
}
// a flat panel in the side of the car with rounded holes in it: outline and holes as [z0, z1, y0, y1, r]
function trPanel(z0, z1, y0, y1, holes, th, x, s, lean = 0.018) {
  const rr = (S, a, b, c, d, r) => { S.moveTo(a + r, c); S.lineTo(b - r, c); S.absarc(b - r, c + r, r, -Math.PI / 2, 0); S.lineTo(b, d - r); S.absarc(b - r, d - r, r, 0, Math.PI / 2); S.lineTo(a + r, d); S.absarc(a + r, d - r, r, Math.PI / 2, Math.PI); S.lineTo(a, c + r); S.absarc(a + r, c + r, r, Math.PI, Math.PI * 1.5); return S; };
  const S = new THREE.Shape(); S.moveTo(z0, y0); S.lineTo(z1, y0); S.lineTo(z1, y1); S.lineTo(z0, y1); for (const h of holes) S.holes.push(rr(new THREE.Path(), ...h));
  const g = new THREE.ExtrudeGeometry(S, { depth: th, bevelEnabled: false, curveSegments: 5 }).rotateY(-Math.PI / 2 * -1); // (drawn in z and y; its thickness goes across the car)
  g.translate(0, 0, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), zz = -p.getZ(i), yy = p.getY(i); p.setXYZ(i, s * (x - th + a - lean * (yy - y0) / (y1 - y0)), yy, zz); }
  g.computeVertexNormals(); const o = g.index ? g.toNonIndexed() : g; if (s > 0) return trOut(o, s); return trOut(o, s);
}
// (after a mirror, turn the triangles to face the way they should: away from the panel's middle)
function trOut(g, s) {
  const p = g.attributes.position.array, n = p.length / 9, nn = new Float32Array(p.length); g.computeBoundingBox(); const cx = (g.boundingBox.min.x + g.boundingBox.max.x) / 2; void s;
  for (let i = 0; i < n; i++) { const o = i * 9, ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2]; let a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    if (Math.abs(a) > 0.7 && a * ((p[o] + p[o + 3] + p[o + 6]) / 3 - cx) < 0) { for (let k = 0; k < 3; k++) { const t = p[o + 3 + k]; p[o + 3 + k] = p[o + 6 + k]; p[o + 6 + k] = t; } a = -a; b = -b; c = -c; } for (let k = 0; k < 3; k++) { nn[o + k * 3] = a; nn[o + k * 3 + 1] = b; nn[o + k * 3 + 2] = c; } }
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); return g;
}
// the cab: how far the nose stands out in front of the car's end at a point across and up
const TR_MID = 1.75;
function trNose(x, y) {
  const dx = Math.abs(x), dy = y - TR_MID, a = Math.atan2(dy, dx + 1e-6); let R = 1e9;          // (out from the middle to the skin, along this line)
  for (let i = 0; i + 1 < TR_ALL.length; i++) { const [ax, ay] = TR_ALL[i], [bx, by] = TR_ALL[i + 1], ex = bx - ax, ey = by - ay, c = Math.cos(a), s = Math.sin(a), den = c * ey - s * ex; if (Math.abs(den) < 1e-9) continue; const t = (ax * ey - (ay - TR_MID) * ex) / den, u = Math.abs(ex) > Math.abs(ey) ? (t * c - ax) / ex : (t * s - (ay - TR_MID)) / ey; if (t > 0 && u >= -0.001 && u <= 1.001) R = Math.min(R, t); }
  if (R > 9) R = 1.25 / Math.max(0.2, Math.abs(Math.sin(a))); const q = clamp(Math.hypot(dx, dy) / R, 0, 1), rake = 1 - 0.62 * Math.pow(clamp((y - 1.35) / 2.05, 0, 1), 1.35), chin = 1 - 0.25 * Math.pow(clamp((1.0 - y) / 0.5, 0, 1), 1.5);
  return 1.25 * rake * chin * Math.pow(1 - Math.pow(q, 3.4), 0.55);
}
// a patch of the cab's skin, standing e off it: f(a, b) -> [x, y] for a, b in 0..1
function trPatch(f, e, nu = 14, nv = 10) {
  const g = new GeoBuf(), P = [], h = 0.01, N = (x, y) => { const zx = (trNose(x + h, y) - trNose(x - h, y)) / (2 * h), zy = (trNose(x, y + h) - trNose(x, y - h)) / (2 * h), l = Math.hypot(clamp(zx, -6, 6), clamp(zy, -6, 6), 1); return [-clamp(zx, -6, 6) / l, -clamp(zy, -6, 6) / l, 1 / l]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y] = f(i / nu, j / nv), n = N(x, y); P.push([x + n[0] * e, y + n[1] * e, trNose(x, y) + n[2] * e, ...n]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, q = [P[a], P[a + 1], P[a + nu + 2], P[a], P[a + nu + 2], P[a + nu + 1]]; for (const p of q) g.v(...p); }
  return g.face().build();
}
const trRound = (x0, x1, y0, y1, k = 0.16) => (a, b) => { const u = a * 2 - 1, v = b * 2 - 1; return [(x0 + x1) / 2 + (x1 - x0) / 2 * u * (1 - k * v * v * u * u), (y0 + y1) / 2 + (y1 - y0) / 2 * v * (1 - k * u * u * v * v)]; };

function carGeometry(L) {
  const box = (w, h, d, x, y, z, e) => (e ? bevelBox(w, h, d, e) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z), cyl = (r, h, x, y, z, ax, n = 14, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, h, n); if (ax === 'x') g.rotateZ(Math.PI / 2); else if (ax === 'z') g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
  const shell = [], glass = [], inside = [], lights = [], leaves = { minus: [], plus: [] }, leafGlass = { minus: [], plus: [] }, under = [], X = 1.33, ZE = CAR_LEN / 2, DK = '#17191c', D2 = DOOR_W / 2;
  const solid = [[-ZE, DOOR_Z[0] - D2], [DOOR_Z[0] + D2, DOOR_Z[1] - D2], [DOOR_Z[1] + D2, ZE]];
  for (const s of [-1, 1]) {
    for (const [z0, z1] of solid) {
      const len = z1 - z0, zc = (z0 + z1) / 2, n = Math.max(1, Math.round(len / 1.75)), pw = len / n, H = [];
      shell.push([trSkin(TR_SIDE, z0, z1, s), L.body]);
      for (let k = 0; k < n; k++) H.push([z0 + k * pw + 0.13, z0 + (k + 1) * pw - 0.13, 1.84, 2.66, 0.1]);
      shell.push([trPanel(z0, z1, 1.72, 2.76, H, 0.035, X, s), DK]);
      for (const h of H) { glass.push([box(0.012, h[3] - h[2] + 0.06, h[1] - h[0] + 0.06, s * (X - 0.03), 2.25, (h[0] + h[1]) / 2), '#ffffff']); shell.push([box(0.012, 0.012, h[1] - h[0] - 0.12, s * (X - 0.008), 2.44, (h[0] + h[1]) / 2), '#3a3d42']); }
      // the stripes, a seam or two, a grab rail
      shell.push([trSkin([[1.3385, 1.44], [1.3355, 1.7]], z0, z1, s), L.band]); shell.push([trSkin([[1.34, 1.36], [1.339, 1.42]], z0, z1, s), L.band2]);
      inside.push([box(0.02, 0.76, len, s * 1.27, 1.38, zc), '#d9dde0']); inside.push([box(0.02, 0.5, len, s * 1.24, 3.0, zc), '#e6e8ea']); for (let k = 0; k <= n; k++) inside.push([box(0.03, 0.96, 0.22, s * 1.272, 2.25, clamp(z0 + k * pw, z0 + 0.11, z1 - 0.11), 0.01), '#d9dde0']);
      // adverts over the windows
      for (let k = 0; k < n; k++) if ((k + (s > 0 ? 1 : 0)) % 2) inside.push([box(0.01, 0.26, 0.9, s * 1.222, 2.94, z0 + (k + 0.5) * pw), ['#b04a3a', '#2f5a7a', '#c79a3a', '#3f6a4c'][(k + (s > 0 ? 2 : 0) + Math.round(z0)) & 3]]);
    }
    shell.push([trSkin(TR_UP, -ZE, ZE, s), L.body]);
    for (const zc of DOOR_Z) {
      shell.push([trSkin(TR_SIDE.slice(0, 2).concat([[1.325, 0.9], [1.33, 0.97]]), zc - D2, zc + D2, s), L.body]); shell.push([box(0.05, 0.03, DOOR_W, s * 1.325, FLOOR_Y - 0.015, zc), '#8d9296']);
      inside.push([box(0.12, 0.012, DOOR_W, s * 1.24, FLOOR_Y + 0.006, zc), '#ffd200']);
      // the door's frame, a warning light over it, and two leaves that slide in behind the side
      for (const e of [-1, 1]) shell.push([box(0.05, 1.85, 0.05, s * 1.315, 1.9, zc + e * (D2 - 0.01), 0.008), DK]); shell.push([box(0.05, 0.06, DOOR_W, s * 1.31, DOOR_TOP - 0.13, zc, 0.008), DK]);
      inside.push([box(0.05, 0.12, DOOR_W + 0.2, s * 1.235, 2.98, zc, 0.01), '#c9cdd1']);
      for (const [side, zl, e] of [['minus', zc - DOOR_W / 4, -1], ['plus', zc + DOOR_W / 4, 1]]) {
        const w = D2 - 0.012, h = [zl - w / 2 + 0.09, zl + w / 2 - 0.09, 1.72, 2.62, 0.09];
        leaves[side].push([trPanel(zl - w / 2, zl + w / 2, FLOOR_Y, 2.8, [h], 0.04, X - 0.04, s, 0.008), L.body]); leafGlass[side].push([box(0.012, 0.94, h[1] - h[0] + 0.04, s * (X - 0.062), 2.17, zl), '#ffffff']);
        leaves[side].push([box(0.05, 1.78, 0.022, s * (X - 0.058), 1.9, zc + e * 0.012), DK]); leaves[side].push([box(0.012, 0.24, w, s * (X - 0.036), 1.57, zl), L.band]);
      }
    }
    // a gutter along the roof, vents low on the skirt
    shell.push([box(0.025, 0.03, CAR_LEN, s * 1.285, 2.94, 0), '#9aa0a5']); for (const z of [-6.4, -2.2, 2.2, 6.4]) { shell.push([box(0.012, 0.22, 0.9, s * 1.318, 0.8, z, 0.004), '#5a5e62']); for (let k = 0; k < 5; k++) shell.push([box(0.02, 0.012, 0.84, s * 1.322, 0.725 + k * 0.037, z), '#2c2e31']); }
  }
  // the roof: ribs, two cooling units with their fans
  for (const x of [-0.72, -0.36, 0.36, 0.72]) shell.push([box(0.03, 0.02, CAR_LEN - 1.2, x, x * x > 0.3 ? 3.375 : 3.415, 0), L.body]);
  for (const z of [-4.6, 4.6]) { shell.push([box(1.5, 0.2, 2.6, 0, 3.49, z, 0.05), '#a3a8ac']); for (const o of [-0.65, 0.65]) { under.push([cyl(0.42, 0.02, 0, 3.6, z + o, 'y', 24), '#202225']); for (let k = 0; k < 3; k++) under.push([new THREE.TorusGeometry(0.12 + k * 0.13, 0.008, 4, 24).rotateX(Math.PI / 2).translate(0, 3.613, z + o), '#8d9296']); } }
  // under the floor: bogies (frames, wheels, axles, springs), motor cases, cable trays
  shell.push([box(2.3, 0.1, CAR_LEN - 0.3, 0, 0.88, 0), '#2a2c30']);
  for (const zb of [-5.7, 5.7]) {
    for (const s of [-1, 1]) { under.push([box(0.13, 0.17, 2.4, s * 0.98, 0.47, zb, 0.03), '#33363a']); under.push([box(0.15, 0.1, 0.7, s * 0.98, 0.36, zb, 0.02), '#26282b']); for (const o of [-0.95, 0.95]) { under.push([cyl(0.34, 0.12, s * 0.74, 0.34, zb + o, 'x', 26), '#4a4d51']); under.push([cyl(0.37, 0.03, s * 0.67, 0.34, zb + o, 'x', 26), '#6b6f73']); under.push([cyl(0.11, 0.2, s * 0.96, 0.34, zb + o, 'x', 14), '#5b5f63']); under.push([cyl(0.075, 0.24, s * 0.98, 0.66, zb + o * 0.42, 'y', 12), '#17181a']); } }
    for (const o of [-0.95, 0.95]) under.push([cyl(0.075, 1.5, 0, 0.34, zb + o, 'x', 10), '#5b5f63']); under.push([box(1.8, 0.16, 0.5, 0, 0.52, zb, 0.03), '#2c2e31']); under.push([box(0.5, 0.14, 1.6, 0, 0.24, zb, 0.02), '#3a3126']);
  }
  for (const [z, w, d, c] of [[-2.6, 1.9, 1.7, '#55595d'], [-0.4, 1.7, 1.5, '#3f4347'], [1.9, 1.95, 2.1, '#4c5054']]) { under.push([box(w, 0.42, d, 0, 0.62, z, 0.03), c]); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) under.push([box(0.012, 0.03, d - 0.3, s * (w / 2 + 0.003), 0.48 + k * 0.05, z), '#24262a']); }
  // floor, ceiling, light strips, heaters under the seats
  inside.push([box(2.52, 0.08, CAR_LEN - 0.06, 0, FLOOR_Y - 0.04, 0), '#3d4752']); inside.push([box(1.5, 0.03, CAR_LEN - 0.1, 0, 3.29, 0), '#eceef0']); for (const s of [-1, 1]) inside.push([new THREE.BoxGeometry(0.56, 0.02, CAR_LEN - 0.1).rotateZ(-s * 0.24).translate(s * 1.0, 3.225, 0), '#e4e6e8']);
  for (const x of [-0.62, 0.62]) { lights.push([box(0.16, 0.02, CAR_LEN - 1.2, x, 3.27, 0), '#ffffff']); for (const e of [-0.1, 0.1]) inside.push([box(0.02, 0.035, CAR_LEN - 1.2, x + e, 3.262, 0), '#b9bdc1']); }
  // seats: moulded shells with a pad, on one leg; a loop handle on the aisle corner of each back
  const SEATS = [[-3.0, 1], [-1.4, -1], [1.4, 1], [3.0, -1], [-8.05, 1], [-5.65, -1], [5.65, 1], [8.05, -1]];
  for (const s of [-1, 1]) for (const [zc, f] of SEATS) {
    for (const x of [0.6, 1.04]) { inside.push([box(0.42, 0.07, 0.44, s * x, FLOOR_Y + 0.42, zc, 0.03), '#c4c8cc']); inside.push([box(0.37, 0.05, 0.38, s * x, FLOOR_Y + 0.47, zc, 0.022), L.seat]); inside.push([bevelBox(0.42, 0.66, 0.06, 0.028).rotateX(-f * 0.12).translate(s * x, FLOOR_Y + 0.8, zc - f * 0.25), '#c4c8cc']); inside.push([bevelBox(0.35, 0.46, 0.04, 0.018).rotateX(-f * 0.12).translate(s * x, FLOOR_Y + 0.84, zc - f * 0.213), L.seat]); }
    inside.push([new THREE.TorusGeometry(0.07, 0.013, 6, 16).translate(s * 0.44, FLOOR_Y + 1.16, zc - f * 0.29), L.pole]); inside.push([box(0.1, 0.4, 0.3, s * 0.82, FLOOR_Y + 0.2, zc, 0.01), '#2a2c30']);
  }
  const pole = (x, z) => { inside.push([cyl(0.017, 3.27 - FLOOR_Y, x, (FLOOR_Y + 3.27) / 2, z, 'y', 12), L.pole]); for (const y of [FLOOR_Y + 0.02, 3.25]) inside.push([cyl(0.035, 0.03, x, y, z, 'y', 14), L.pole]); };
  for (const s of [-1, 1]) for (const zc of DOOR_Z) for (const e of [-1, 1]) { pole(s * 0.95, zc + e * (D2 + 0.15)); inside.push([box(0.5, 0.85, 0.025, s * 1.05, FLOOR_Y + 0.75, zc + e * (D2 + 0.17), 0.006), '#b9c4cb']); }
  pole(0, 0); pole(0, -6.9); pole(0, 6.9);
  for (const x of [-0.5, 0.5]) { inside.push([cyl(0.016, CAR_LEN - 1, x, 2.92, 0, 'z', 10), L.pole]); for (let z = -7.2; z <= 7.3; z += 1.2) { inside.push([cyl(0.01, 0.34, x, 3.1, z, 'y', 8), L.pole]); inside.push([box(0.03, 0.15, 0.012, x, 2.83, z + 0.4), '#1c1e21']); inside.push([new THREE.TorusGeometry(0.055, 0.009, 6, 14).rotateY(Math.PI / 2).translate(x, 2.71, z + 0.4), '#d8dcdf']); } }
  // the end you walk past inside, whichever end it is
  for (const s of [-1, 1]) { inside.push([box(2.5, 2.3, 0.03, 0, 2.15, s * (ZE - 0.05)), '#d3d7da']); inside.push([box(0.86, 2.0, 0.02, 0, 2.02, s * (ZE - 0.075), 0.008), '#59626b']); inside.push([box(0.5, 0.8, 0.02, 0, 2.35, s * (ZE - 0.085), 0.008), '#12161a']); }
  // an end in the middle of the train: flat, its corner posts, and the bellows to the next car
  const end = [], F = new GeoBuf(); for (let i = 0; i + 1 < TR_ALL.length; i++) for (const s of [-1, 1]) { const a = TR_ALL[i], b = TR_ALL[i + 1]; F.v(0, 1.9, 0, 0, 0, 1); F.v(a[0] * s, a[1], 0, 0, 0, 1); F.v(b[0] * s, b[1], 0, 0, 0, 1); } F.v(0, 1.9, 0, 0, 0, 1); F.v(-1.2, 0.5, 0, 0, 0, 1); F.v(1.2, 0.5, 0, 0, 0, 1);
  end.push([F.face().build(), L.body]); for (let k = 0; k < 5; k++) { const w = k % 2 ? 1.02 : 1.14; end.push([box(w, 2.2, 0.034, 0, 1.98, 0.03 + k * 0.062, 0.012), k % 2 ? '#1d1f22' : '#2d3034']); } end.push([cyl(0.06, 0.36, 0, 0.62, 0.16, 'z'), '#3a3d41']); for (const x of [-0.8, 0.8]) end.push([cyl(0.022, 0.4, x, 0.8, 0.15, 'z', 8), '#141517']);
  // a cab
  const N = new GeoBuf(), nose = [], screen = [], lampF = [], lampR = [], rows = 16, cols = 60, ring = []; for (let i = 0; i < TR_ALL.length; i++) ring.push([TR_ALL[i][0], TR_ALL[i][1]]); const loop = [...ring.map(([x, y]) => [x, y]), ...ring.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; loop.push([-0.8, 0.44], [0, 0.42], [0.8, 0.44], loop[0]);
  const per = []; { let L0 = 0; const cs = [0]; for (let i = 1; i < loop.length; i++) cs.push(L0 += Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1])); for (let k = 0; k <= cols; k++) { const t = L0 * k / cols; let i = 1; while (i < cs.length - 1 && cs[i] < t) i++; const f = (t - cs[i - 1]) / (cs[i] - cs[i - 1] || 1); per.push([loop[i - 1][0] + (loop[i][0] - loop[i - 1][0]) * f, loop[i - 1][1] + (loop[i][1] - loop[i - 1][1]) * f]); } }
  const pt = (k, j) => { const q = 1 - Math.pow(1 - j / rows, 2), x = per[k][0] * q, y = TR_MID + (per[k][1] - TR_MID) * q; return [x, y, j === rows ? -0.01 : trNose(x * 0.9995, TR_MID + (y - TR_MID) * 0.9995)]; };
  const norm = (k, j) => { const a = pt((k + 1) % cols, j), b = pt((k + cols - 1) % cols, j), c = pt(k % cols, Math.min(rows, j + 1)), d = pt(k % cols, Math.max(0, j - 1)); if (j === 0) return [0, 0, 1]; const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, s = n[2] < 0 || (Math.abs(n[2]) < 0.05 * l && n[0] * a[0] + n[1] * (a[1] - TR_MID) < 0) ? -1 : 1; return n.map((q) => q / l * s); };
  for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) { const q = [[k, j], [k + 1, j], [k + 1, j + 1], [k, j], [k + 1, j + 1], [k, j + 1]]; for (const [a, b] of q) N.v(...pt(a, b), ...norm(a, b)); }
  nose.push([N.face().build(), L.body]);
  nose.push([trPatch(trRound(-1.22, 1.22, 1.74, 3.04, 0.1), 0.006, 22, 16), DK]); screen.push([trPatch(trRound(-1.1, 1.1, 1.84, 2.72, 0.12), 0.014, 22, 14), '#ffffff']); lights.push([box(0.001, 0.001, 0.001, 0, 3, 0), '#ffffff']);
  nose.push([trPatch(trRound(-1.24, 1.24, 1.44, 1.7, 0.02), 0.008, 26, 4), L.band]); nose.push([trPatch(trRound(-1.24, 1.24, 1.36, 1.42, 0), 0.009, 26, 2), L.band2]);
  for (const s of [-1, 1]) { const at = (x0, x1, y0, y1) => trRound(Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), y0, y1, 0.2); nose.push([trPatch(at(0.58, 1.12, 1.02, 1.28), 0.007, 8, 5), DK]); lampF.push([trPatch(at(0.62, 0.84, 1.06, 1.24), 0.016, 6, 4), '#fff6e4']); lampR.push([trPatch(at(0.88, 1.06, 1.08, 1.22), 0.016, 5, 4), '#ff2a20']); }
  { const w = [[-0.5, 1.9, 0.32, 0.72], [0.5, 1.9, -0.18, 0.72]]; for (const [x, y, dx, dy] of w) { nose.push([trPatch((a, b) => [x + dx * b + (a - 0.5) * 0.035, y + dy * b], 0.035, 2, 12), '#26282b']); nose.push([trPatch((a, b) => [x + dx * (0.3 + b * 0.7) + (a - 0.5) * 0.06, y + dy * (0.3 + b * 0.7)], 0.025, 2, 10), '#050506']); } }
  nose.push([box(1.9, 0.3, 0.5, 0, 0.42, 0.72, 0.08), '#2c2f33']); nose.push([cyl(0.09, 0.5, 0, 0.55, 1.1, 'z'), '#3f4246']); nose.push([box(0.3, 0.26, 0.16, 0, 0.55, 1.36, 0.03), '#4c5054']);
  const mg = (a) => mergeColored(a);
  return { shell: mg(shell.concat(under)), glass: mg(glass), inside: mg(inside), lights: mg(lights), minus: mg(leaves.minus), plus: mg(leaves.plus), minusG: mg(leafGlass.minus), plusG: mg(leafGlass.plus), nose: mg(nose), screen: mg(screen), lampF: mg(lampF), lampR: mg(lampR), end: mg(end) };
}

// ---------------------------------------------------------------- the people on board and on the platforms: the same ones as on the streets
const riders3 = new Set(), _tpA = new THREE.Vector3(), _tpB = new THREE.Vector3(), _tpC = new THREE.Vector3();
function transitPerson(seed, pose) {
  if (!PEOPLE.ready) return null; const r = mulberry(seed), m = makePed(r, {}); if (!m) return null;
  const g = new THREE.Group(); g.add(m.root); g.scale.setScalar(m.size); const f = m.folk, name = (n) => m.root.getObjectByName(n);
  const clip = pose === 'seat' ? (r() < 0.25 ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop') : pose === 'phone' && f ? 'Phone_Loop' : pose === 'text' && f ? 'Text_Loop' : r() < 0.2 ? 'Idle_Talking_Loop' : 'Idle_Loop';
  personPlay(m, m.actions[clip] ? clip : pose === 'seat' ? 'Sitting_Idle_Loop' : 'Idle_Loop', 0); m.mixer.update(r() * 6);
  Object.assign(g.userData, { m, pose, arms: null, hold: pose === 'hold', up: 0, B: { ua: [name('upperarm_l'), name('upperarm_r')], la: [name('lowerarm_l'), name('lowerarm_r')], hand: [name('hand_l'), name('hand_r')] } }); riders3.add(g); return g;
}
function transitPeopleStep(d) {
  for (const g of riders3) {
    if (!g.parent) continue; const u = g.userData, dist = g.getWorldPosition(_tpA).distanceTo(camera.position); if (dist > 60) continue; u.t = (u.t || 0) + d; if (dist > 14 && u.t < 0.06) continue; u.m.mixer.update(u.t); u.t = 0;
    const B = u.B; if (!B.ua[0] || !(u.hold || u.up)) continue; g.updateWorldMatrix(true, true);
    // a hand on the rail, or both of them up
    for (const s of u.up ? [0, 1] : [1]) { const k = s ? -1 : 1, hand = u.up ? _tpB.set(k * 0.34, 1.92, 0.14) : _tpB.set(-0.18, 1.86, 0.16), pole = _tpC.set(k * 0.55, 1.45, 0.05); if (u.up) hand.y = 1.55 + 0.37 * Math.min(1, (u.up += d) * 1.5); g.localToWorld(hand); g.localToWorld(pole); twoBoneIK(B.ua[s], B.la[s], B.hand[s], hand, pole); }
  }
}
function handsUp(p) { const u = p.userData; if (u.m) { u.up = 0.01; if (u.pose !== 'seat') personPlay(u.m, 'Idle_Loop', 0.2); } }
function transitPersonDrop(g) { riders3.delete(g); const m = g.userData.m; if (!m) return false; m.mixer.stopAllAction(); if (m.folk) folkDrop(m); return true; }

// ---------------------------------------------------------------- the guideway: a concrete girder on shaped piers
// one length of it, from (x0, z0) at deck height a0 to (x1, z1) at a1; (nx, nz) is across
// (open: the side, 1 or -1, whose parapet is left out where a ramp joins: tracks.js)
function guideway(rail, track, x0, z0, x1, z1, nx, nz, a0, a1, open = 0) {
  { const l = Math.hypot(x1 - x0, z1 - z0) || 1, e = 0.09, ex = (x1 - x0) / l * e, ez = (z1 - z0) / l * e; x0 -= ex; z0 -= ez; x1 += ex; z1 += ez; }   // (lengths overlap a touch, or daylight shows at the joints on a bend)
  const G = [[1.0, -1.7], [1.18, -0.62], [1.86, -0.34], [1.95, -0.24], [1.95, 0.5], [1.92, 0.55], [1.72, 0.55], [1.7, 0.5], [1.7, 0.03]], quad = (gb, a, b, c0, c1, only) => {
    const ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; for (const s of [-1, 1]) { if (only && s !== only) continue; const ox = nx * s, oz = nz * s, n = [ox * ey / l, -ex / l, oz * ey / l], v = (p, e, c) => gb.v((e ? x1 : x0) + ox * p[0], (e ? a1 : a0) + p[1], (e ? z1 : z0) + oz * p[0], n[0], n[1], n[2], c); v(a, 0, c0); v(b, 0, c1); v(b, 1, c1); v(a, 0, c0); v(b, 1, c1); v(a, 1, c0); } };
  for (let i = 0; i + 1 < G.length; i++) quad(rail, G[i], G[i + 1], undefined, undefined, open && i > 2 ? -open : 0); if (open) { quad(rail, [1.95, -0.24], [1.95, 0.03], undefined, undefined, open); quad(rail, [1.95, 0.03], [1.45, 0.03], undefined, undefined, open); } quad(rail, [0, -1.7], [1.0, -1.7]);
  // rails standing on their pads, the power rail along one side, a cable tray along the other
  const steel = GW.steel, rust = GW.rust, run = (x, w, y, h, top, side) => { for (const s of [-1, 1]) { const v = (o, yy, e, nn, c) => track.v((e ? x1 : x0) + nx * (x + o), (e ? a1 : a0) + yy, (e ? z1 : z0) + nz * (x + o), ...nn, c), q = [[s * w, y, 0], [s * w, y + h, 0], [s * w, y + h, 1], [s * w, y, 0], [s * w, y + h, 1], [s * w, y, 1]]; for (const [o, yy, e] of q) v(o, yy, e, [nx * s, 0, nz * s], side); } for (const [o, e] of [[-w, 0], [w, 0], [w, 1], [-w, 0], [w, 1], [-w, 1]]) track.v((e ? x1 : x0) + nx * (x + o), (e ? a1 : a0) + y + h, (e ? z1 : z0) + nz * (x + o), 0, 1, 0, top); };
  for (const s of [-1, 1]) { run(s * 0.72, 0.17, 0.03, 0.07, GW.pad, GW.pad); run(s * 0.72, 0.036, 0.1, 0.07, steel, rust); } run(0, 0.14, 0.03, 0.05, GW.alu, GW.rust); run(-1.36, 0.05, 0.03, 0.26, GW.cover, GW.cover); run(1.42, 0.13, 0.03, 0.14, GW.tray, GW.tray);
}
const GW = { steel: new THREE.Color('#c3c7ca'), rust: new THREE.Color('#5a4030'), pad: new THREE.Color('#7d7a74'), alu: new THREE.Color('#9da2a6'), cover: new THREE.Color('#b8a24a'), tray: new THREE.Color('#6c6f72') };
// a pier under it at (px, pz), deck height hh: a foot, a column with rounded corners and a groove down each face, opening out
// into the head the girder's bearings sit on. (ux, uz) along the track, (nx, nz) across
function guidePier(rail, px, pz, ux, uz, nx, nz, hh) {
  const top = hh - 1.7 - 0.16, ring = (a, c, r, g) => { const o = []; for (const [sx, sz, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 3; k++) { const t = (q + k / 3) * Math.PI / 2; o.push([sx * (a - r) + Math.cos(t) * r, sz * (c - r) + Math.sin(t) * r, Math.cos(t), Math.sin(t)]); } if (g) { const G2 = []; o.forEach((p, i) => { G2.push(p); if (i % 4 === 3) { const n = o[(i + 1) % 16], mx = (p[0] + n[0]) / 2, mz = (p[1] + n[1]) / 2, l = Math.hypot(mx, mz) || 1, w = 0.17, tx = -mz / l, tz = mx / l, dx = mx / l, dz = mz / l; for (const [e, dd] of [[-w, 0], [-w * 0.72, g], [w * 0.72, g], [w, 0]]) G2.push([mx + tx * e - dx * dd, mz + tz * e - dz * dd, dx, dz]); } }); return G2; } return o; };
  const tall = clamp(top - 1.4, 0.3, 2.2), H = [], add = (y, a, c, r, g) => H.push([y, ring(a, c, r, g)]);
  add(-0.8, 1.12, 0.98, 0.12, 0.001); add(0.34, 1.12, 0.98, 0.12, 0.001); add(0.42, 1.04, 0.9, 0.12, 0.001); add(0.42, 0.9, 0.74, 0.2, 0.001); add(0.8, 0.88, 0.72, 0.2, 0.055); add(Math.max(0.9, top - tall - 0.1), 0.8, 0.64, 0.2, 0.055); add(Math.max(0.95, top - tall), 0.8, 0.64, 0.2, 0.001);
  for (let k = 1; k <= 6; k++) { const f = k / 6; add(Math.max(1, top - tall) + (top - 0.55 - Math.max(1, top - tall)) * f, 0.8 + 0.92 * (1 - Math.cos(f * Math.PI / 2)), 0.64 + 0.1 * f * f, 0.2 - 0.06 * f, 0.001); } add(top, 1.74, 0.76, 0.12, 0.001);
  if (top < 1.6) { H.length = 0; add(-0.8, 1.5, 0.8, 0.12, 0.001); add(top, 1.5, 0.8, 0.12, 0.001); }
  const P = (p, y) => [px + nx * p[0] + ux * p[1], y, pz + nz * p[0] + uz * p[1]], V = (p, y, ny) => { const q = P(p, y), l = Math.hypot(1, ny); rail.v(q[0], q[1], q[2], (nx * p[2] + ux * p[3]) / l, ny / l, (nz * p[2] + uz * p[3]) / l); };
  for (let i = 0; i + 1 < H.length; i++) { const [y0, A] = H[i], [y1, B] = H[i + 1], n = A.length; if (y1 < y0) continue; for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, a = A[k], b = A[k2], c = B[k2], d = B[k], ny = (Math.hypot(a[0], a[1]) - Math.hypot(d[0], d[1])) / Math.max(0.05, y1 - y0) * (Math.abs(y1 - y0) < 0.01 ? 9 : 1); V(a, y0, ny); V(b, y0, ny); V(c, y1, ny); V(a, y0, ny); V(c, y1, ny); V(d, y1, ny); } }
  const T = H[H.length - 1][1]; for (let k = 1; k + 1 < T.length; k++) for (const p of [T[0], T[k], T[k + 1]]) { const q = P(p, top); rail.v(q[0], top, q[2], 0, 1, 0); }
  // the bearings
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const w = 0.24, C4 = [[s * 0.72 - w, e * 0.36 - w * 0.7], [s * 0.72 + w, e * 0.36 - w * 0.7], [s * 0.72 + w, e * 0.36 + w * 0.7], [s * 0.72 - w, e * 0.36 + w * 0.7]].map((p) => P(p, 0)); for (let k = 0; k < 4; k++) { const a = C4[k], b = C4[(k + 1) % 4], l = Math.hypot(b[0] - a[0], b[2] - a[2]); rail.wall(a[0], a[2], b[0], b[2], top, top + 0.17, (b[2] - a[2]) / l, -(b[0] - a[0]) / l); } }
}
