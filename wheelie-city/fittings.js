'use strict';
// Wheelie City — what's fixed to buildings: air conditioners under windows, cornices,
// front doors, roller shutters, power boxes, downpipes and graffiti on the walls nobody looks at. Scanned models (Poly
// Haven, CC0; tools/fittings.py), all drawn instanced, only round you. Medium and up.
//   each tile says what goes where as it's built (fitBuilding); fitFrame() lists what's near you, fitView() draws what's in view of that
const FITS = { got: {}, mesh: {}, set: {}, on: false, x: 1e9, z: 1e9, dirty: true, tag: null };
const FIT_KINDS = { ac: 90, ac_rust: 90, duct: 110, duct_turn: 110, fan: 60, pipe: 80, crown: 130, door: 90, shutter: 90, shutter_tag: 90, win_shutter: 80, win_shutter_tag: 80, power: 45, utility: 55, downpipe: 60 };          // how far each is drawn (High), in metres
const FIT_Q = { low: 0, med: 0.6, high: 1, ultra: 1.5 }, FIT_MAX = { med: 260, high: 900, ultra: 1600 };
function fitLoad() {
  if (FITS.on || !facOn()) return; FITS.on = true;
  for (const k of Object.keys(FIT_KINDS)) if (!PARASOLS[k] && !ROUGH_KINDS[k]) propFetch(FIT_FROM[k] || k, FIT_FROM[k] ? 'props' : STREET_KINDS[k] ? 'street' : 'fittings', true).then((P) => { if (P) { FITS.got[k] = P; FITS.dirty = true; } }).catch(() => {});
  new THREE.TextureLoader().load('wheelie-city/assets/fittings/graffiti.webp?v=1', (t) => { t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; fitTagMat().map = t; FITS.tag.visible = true; FITS.tag.needsUpdate = true; });
}
function fitTagMat() { if (!FITS.tag) { FITS.tag = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9 }); FITS.tag.visible = false; } return FITS.tag; }
// I: the building (see buildParts in modular.js); out: the tile's list; tags: a GeoBuf for graffiti
const _fitW = new THREE.Color();
// a piece of graffiti w metres wide, its middle s along the wall
function fitTag(tags, P, s, w, y, h1, h2, nx, nz, sgn, tall = 0.72) {
  const hh = w * tall, u = h1 < 0.5 ? 0 : 0.5, [ax, az] = P(s - w / 2, 0.045), [bx, bz] = P(s + w / 2, 0.045), fl = sgn > 0;
  _fitW.setScalar(0.75 + 0.25 * h2); tags.wall(ax, az, bx, bz, y, y + hh, nx, nz, _fitW, fl ? u + 0.5 : u, fl ? u : u + 0.5, 0, 1);
}
function fitBuilding(out, tags, I) {
  if (I.lift || I.dome) return; let { xs, zs, h } = I; h = I.h0 ?? h; const { b, n, sgn, style, shop, col, runs, base, fronts, area } = I, F = FAC[style], H = (...k) => hash2(b, ...k), put = (k, x, y, z, yaw, s = 1, c = null) => out.push([k, x, y, z, yaw, s, c]);
  let poor = -1; const worn = () => (poor < 0 ? (poor = [0.62, 0.22, 0.07, 0.02][clamp(Math.round(homeWealth(b)), 0, 3)]) : poor), masonry = style === 'brick' || style === 'stone' || style === 'brickt', homes = masonry || style === 'mid' || (style === 'tower' && h < 60);
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, x0 = xs[k], z0 = zs[k], dx = xs[k2] - x0, dz = zs[k2] - z0, L = Math.hypot(dx, dz) || 1e-3; if (L < 3.2) continue;
    const ux = dx / L, uz = dz / L, nx = uz * sgn, nz = -ux * sgn, mx = x0 + dx / 2, mz = z0 + dz / 2; if (buildingAt(mx + nx * 1.6, mz + nz * 1.6, 0.2) >= 0) continue;
    const yaw = Math.atan2(nx, nz), P = (s, o) => [x0 + ux * s + nx * o, z0 + uz * s + nz * o], bw = facBay(style, runs.len[k]), at = runs.at[k], nF = Math.floor((h - base - 0.55) / F.flr + 0.02);
    // a cornice along the top of brick and stone
    if (masonry && !I.pitched && h > 6.5 && h < 70) { const plain = H(302) < 0.35, c = Math.max(1, Math.round(L / 3)), w = L / c; if (w > 2 && w < 4.2) for (let i = 0; i < c; i++) { const [x, z] = P((i + 0.5) * w, 0.2); put(plain ? 'coping' : 'crown', x, h - (plain ? 0.24 : 0.62), z, yaw, [w / 3, plain ? 1.6 : 1, plain ? 1.8 : 1], col); } }
    // air conditioners under some of the windows, the first few floors up
    if (homes && F.kind === 0 && !I.pitched && H(301) < 0.75) for (let i = Math.ceil(at / bw - 0.01), c = 0; (i + 1) * bw <= at + L + 0.05 && c < 24; i++, c++) for (let f = 1; f < Math.min(nF, 7); f++) { if (H(i, f, k + 311) > 0.05 + worn() * 0.16) continue; const [x, z] = P((i + 0.5) * bw - at + (H(i, f) - 0.5) * 0.5, 0.21); put(H(f, i) < 0.35 + worn() ? 'ac_rust' : 'ac', x, base + f * F.flr - 0.32, z, yaw); }
    if (onRoadway(mx + nx * 0.8, mz + nz * 0.8)) continue;
    const front = !fronts || fronts[k];
    if (I.obs) { if (front && shop && style !== 'house') streetFront(put, I.obs, H, P, k, L, yaw, worn()); else if (!front) streetBack(put, I.obs, H, P, k, L, yaw, worn(), style === 'house', mx, mz, nx, nz); }
    // the front door, where the wall has its way in
    if (!shop && masonry && L > 5 && base < 0.5) { const nb = Math.max(1, Math.floor(runs.len[k] / F.bay + 0.5)), s = (Math.floor(nb * 0.5) + 0.5) * bw - at; if (s > 1.2 && s < L - 1.2) { const [x, z] = P(s, 0.1); put('door', x, 0, z, yaw, 1); } }
    // (where it's poor, what's written on the walls isn't only round the back, and some of the shops have closed for good)
    const bad = front && !I.pitched ? hoodBad(incomeAt(mx, mz)) : 0;
    if (bad > 0 && shop && h > 5) for (let s = 0.7; s + 2.9 < L; s += 2.95) if (H(k, Math.floor(s / 5.9), 351) < bad * 0.3) { const [x, z] = P(s + 1.48, 0.3); put(H(k, Math.floor(s / 5.9), 352) < 0.55 !== Math.round(s / 2.95) % 2 > 0 ? 'shutter_tag' : 'shutter', x, 0, z, yaw, [2.62, 1.34, 1]); }
    if (bad > 0 && !shop && h > 5 && style !== 'house') for (let s = 1.8 + H(k, 353) * 3, i = 0; s < L - 2 && i < 5; s += 6.5, i++) if (H(k, i, 354) < bad * 0.4) fitTag(tags, P, s, 1.1 + H(k, i, 355) * 0.7, 0.1 + H(k, i, 356) * 0.12, H(k, i, 357), H(k, i, 358), nx, nz, sgn, 0.5);          // (below the windows)
    if (front || I.pitched) continue;
    // the back: shutters, boxes, pipes, and what the neighbourhood has written on it
    let s = 1.2 + H(k, 321) * 1.6; if (shop) while (s < L - 1.6) { const r = H(k, Math.floor(s * 10), 322); if (r < 0.34) { const [x, z] = P(s, 0.16); put(H(k, Math.floor(s), 5) < worn() * 1.4 ? 'shutter_tag' : 'shutter', x, 0, z, yaw); s += 3; } else if (r < 0.52 && s < L - 2.4) { const [x, z] = P(s + 0.6, 0.16); put(H(k, Math.floor(s), 6) < worn() * 1.4 ? 'win_shutter_tag' : 'win_shutter', x, 0.9, z, yaw); s += 4; } else if (r < 0.62) { const [x, z] = P(s, 0.22); put('utility', x, 0, z, yaw); s += 2; } else if (r < 0.75) { const [x, z] = P(s, 0.2); put('power', x, 1.3, z, yaw); s += 1.6; } else s += 1.9; }
    if (h > 5 && h < 22 && style !== 'house') { const [x, z] = P(H(k, 331) < 0.5 ? 0.35 : L - 0.35, 0.1); for (let y = 0.1; y < h - 1; y += 1) put('downpipe', x, y, z, yaw); }
    for (let s1 = 1.8 + H(k, 341) * 2, i = 0; s1 < L - 2 && i < 8; s1 += 4.4, i++) if (H(k, i, 342) < worn()) {
      fitTag(tags, P, s1, 1.5 + H(k, i, 343) * 1.6, 0.35 + H(k, i, 345) * 0.8, H(k, i, 346), H(k, i, 347), nx, nz, sgn, 0.62 + 0.25 * H(k, i, 344));
    }
  }
}
// what's near is listed again each time you've moved a bit, or a tile has come or gone. Out of that list, only what's in view
// goes into the picture: up close whole, further off as a third and then a tenth of its triangles (assets/lods.bin,
// tools/build_lods.mjs), when it's too small to tell. The shadows have lists of their own, always of the lighter ones
const FIT_LOD = { med: [15, 48], high: [22, 68], ultra: [28, 88] };          // from how far each lighter version is used, in metres, for a piece a metre across
const _fiM = new THREE.Matrix4(), _fiF = new THREE.Frustum();
const FITV = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, fov: 0, asp: 0, new: true, sun: new THREE.Vector3(), at: new THREE.Vector3(1e9, 0, 0) };
function fitFrame() {
  if (!facOn()) { for (const k in FITS.mesh) FITS.mesh[k].visible = false; FITS.dirty = true; return; } if (!FITS.on) fitLoad();
  const cx = camera.position.x, cz = camera.position.z; if (!FITS.dirty && Math.hypot(cx - FITS.x, cz - FITS.z) < 9) return; FITS.x = cx; FITS.z = cz; FITS.dirty = false;
  const q = FIT_Q[quality], max = FIT_MAX[quality], up = 1 + clamp((camera.position.y - GH(cx, cz)) / 60, 0, 1), at = {}, R = {}; for (const k in FITS.got) { at[k] = []; R[k] = FIT_KINDS[k] * q * up; }
  const take = (list) => { for (const f of list) { const r = R[f[0]]; if (r === undefined) continue; const dx = f[1] - cx, dz = f[3] - cz, d = dx * dx + dz * dz; if (d < r * r) { f.d = d; at[f[0]].push(f); } } };
  for (const t of tiles.values()) { if (t.fits) take(t.fits); if (t.street) take(t.street); }
  for (const k in at) {
    const P = FITS.got[k], L = at[k]; if (L.length > max) { L.sort((a, b) => a.d - b.d); L.length = max; }
    let S = FITS.set[k]; const n = L.length; if (!S || S.max < n) S = FITS.set[k] = { max: Math.ceil(n * 1.3 + 8), M: null, C: null, X: null }; if (!S.M) { S.M = new Float32Array(S.max * 16); S.C = new Float32Array(S.max * 3); S.X = new Float32Array(S.max * 4); }
    const { M, C, X } = S, b = P.geo.boundingSphere, by = b.center.y, bh = Math.hypot(b.center.x, b.center.z) + b.radius; S.n = n; S.big = false;
    for (let i = 0; i < n; i++) {
      const f = L[i], s = f[5], a = Array.isArray(s), sx = a ? s[0] : s, sy = a ? s[1] : s, sz = a ? s[2] : s, c = Math.cos(f[4]), w = Math.sin(f[4]), o = i * 16, y = f[2] + (f.g ?? (f.g = GH(f[1], f[3])));
      M[o] = c * sx; M[o + 1] = 0; M[o + 2] = -w * sx; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = w * sz; M[o + 9] = 0; M[o + 10] = c * sz; M[o + 11] = 0; M[o + 12] = f[1]; M[o + 13] = y; M[o + 14] = f[3]; M[o + 15] = 1;
      const r = bh * Math.max(sx, sy, sz); X[i * 4] = f[1]; X[i * 4 + 1] = y + by * sy; X[i * 4 + 2] = f[3]; X[i * 4 + 3] = r; if (r > 0.9) S.big = true;
      if (k === 'crown' || k === 'coping') { C[i * 3] = f[6].r * 9 + 0.6; C[i * 3 + 1] = f[6].g * 9 + 0.6; C[i * 3 + 2] = f[6].b * 9 + 0.6; } else if (f[6]) { C[i * 3] = f[6].r; C[i * 3 + 1] = f[6].g; C[i * 3 + 2] = f[6].b; } else C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = k === 'door' ? 1.6 : k === 'downpipe' ? 4 : 1;
    }
    // in the wide layer of the shadows (lighting.js), what's big enough to show there
    if (sunFar.castShadow) { const m = fitMesh(k, 4, S.big ? n : 0); if (m) { let j = 0; for (let i = 0; i < n; i++) if (X[i * 4 + 3] > 0.9) fitPut(m, j++, S, i); fitDone(m, j); } }
  }
  FITV.new = true;
}
// (level 0, 1, 2: the picture; 3: the near shadows; 4: the wide ones)
function fitMesh(k, lv, n) {
  const key = k + '|' + lv; let m = FITS.mesh[key]; if (!n && !m) return null;
  if (!m || m.userData.max < n) {
    if (m) { scene.remove(m); m.dispose(); } const P = FITS.got[k], G = P.lod || [P.geo, P.geo, P.geo], max = Math.ceil(n * 1.5 + 6), sh = lv > 2;
    m = FITS.mesh[key] = new THREE.InstancedMesh(G[[0, 1, 2, 1, 2][lv]], P.mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData = { max, baked: true }; m.matrixAutoUpdate = false;
    if (sh) { m.castShadow = m.shadowOnly = m.frustumCulled = true; m.wideOnly = lv === 4; m.nearOnly = lv === 3; m.worldSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); }
    else { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.receiveShadow = true; m.frustumCulled = false; }
    scene.add(m);
  }
  return m;
}
function fitPut(m, j, S, i) { const a = m.instanceMatrix.array, b = S.M; for (let k = 0, o = j * 16, p = i * 16; k < 16; k++) a[o + k] = b[p + k]; if (m.instanceColor) { const c = m.instanceColor.array; c[j * 3] = S.C[i * 3]; c[j * 3 + 1] = S.C[i * 3 + 1]; c[j * 3 + 2] = S.C[i * 3 + 2]; } }
function fitDone(m, n) { m.count = n; m.visible = n > 0; if (!n) return; m.instanceMatrix.updateRange.count = n * 16; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) { m.instanceColor.updateRange.count = n * 3; m.instanceColor.needsUpdate = true; } }
// just before the picture (core.js renderScene), once the camera and the sun are where they'll be: again when either has moved
// or turned enough to matter (both lists reach a little past the edges)
const _fiI = [[], [], []];
function fitView() {
  if (!facOn() || camera.position.y < -400) return; const V = FITV, c = camera.position, e = camera.matrixWorld.elements, l = dirL.target.position, fresh = V.new; V.new = false;
  if (fresh || Math.abs(c.x - V.x) + Math.abs(c.y - V.y) + Math.abs(c.z - V.z) > 2 || e[8] * V.dx + e[9] * V.dy + e[10] * V.dz < 0.9976 || Math.abs(camera.fov - V.fov) > 2 || camera.aspect !== V.asp) {
    V.x = c.x; V.y = c.y; V.z = c.z; V.dx = e[8]; V.dy = e[9]; V.dz = e[10]; V.fov = camera.fov; V.asp = camera.aspect;
    camera.updateMatrixWorld(); _fiF.setFromProjectionMatrix(_fiM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const pl = _fiF.planes, [d1, d2] = FIT_LOD[quality] || FIT_LOD.high;
    for (const k in FITS.set) {
      const S = FITS.set[k], X = S.X, I = _fiI; I[0].length = I[1].length = I[2].length = 0;
      for (let i = 0; i < S.n; i++) {
        const o = i * 4, x = X[o], y = X[o + 1], z = X[o + 2], r = X[o + 3], d = Math.hypot(x - c.x, y - c.y, z - c.z), far = -(r + 2.2 + d * 0.075); let p = 0;
        while (p < 4) { const q = pl[p], w = q.normal; if (w.x * x + w.y * y + w.z * z + q.constant < far) break; p++; } if (p < 4) continue;
        const s = d / Math.min(1.6, Math.max(0.7, r)); I[s < d1 ? 0 : s < d2 ? 1 : 2].push(i);
      }
      for (let v = 0; v < 3; v++) { const L = I[v], m = fitMesh(k, v, L.length); if (!m) continue; for (let j = 0; j < L.length; j++) fitPut(m, j, S, L[j]); fitDone(m, L.length); }
    }
  }
  if (dirL.castShadow && (fresh || V.at.distanceToSquared(l) > 25 || V.sun.dot(_sz) < 0.9995)) {
    V.at.copy(l); V.sun.copy(_sz); const E = SUNSH.near + 8, lx = l.dot(_sx), ly = l.dot(_sy);
    for (const k in FITS.set) { const S = FITS.set[k], X = S.X, L = _fiI[0]; L.length = 0; for (let i = 0; i < S.n; i++) { const o = i * 4, x = X[o], y = X[o + 1], z = X[o + 2], r = X[o + 3] + E; if (Math.abs(x * _sx.x + y * _sx.y + z * _sx.z - lx) < r && Math.abs(x * _sy.x + y * _sy.y + z * _sy.z - ly) < r) L.push(i); } const m = fitMesh(k, 3, L.length); if (!m) continue; for (let j = 0; j < L.length; j++) fitPut(m, j, S, L[j]); fitDone(m, L.length); }
  }
}
