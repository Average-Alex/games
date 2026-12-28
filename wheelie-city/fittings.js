'use strict';
// Wheelie City — what's fixed to buildings: air conditioners under windows and in rows on roofs, ducts and fans, cornices,
// front doors, roller shutters, power boxes, downpipes and graffiti on the walls nobody looks at. Scanned models (Poly
// Haven, CC0; tools/fittings.py), all drawn instanced, only round you. Medium and up.
//   each tile says what goes where as it's built (fitBuilding); fitFrame() fills one instanced mesh per piece from the tiles near you
const FITS = { got: {}, mesh: {}, on: false, x: 1e9, z: 1e9, dirty: true, tag: null };
const FIT_KINDS = { ac: 90, ac_rust: 90, duct: 110, duct_turn: 110, fan: 60, pipe: 80, crown: 130, door: 90, shutter: 90, shutter_tag: 90, win_shutter: 80, win_shutter_tag: 80, power: 45, utility: 55, downpipe: 60 };          // how far each is drawn (High), in metres
const FIT_Q = { low: 0, med: 0.6, high: 1, ultra: 1.5 }, FIT_MAX = { med: 260, high: 900, ultra: 1600 };
function fitLoad() {
  if (FITS.on || !facOn()) return; FITS.on = true;
  for (const k of Object.keys(FIT_KINDS)) propFetch(k, STREET_KINDS[k] ? 'street' : 'fittings').then((P) => { if (P) { FITS.got[k] = P; FITS.dirty = true; } }).catch(() => {});
  new THREE.TextureLoader().load('wheelie-city/assets/fittings/graffiti.webp?v=1', (t) => { t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; fitTagMat().map = t; FITS.tag.visible = true; FITS.tag.needsUpdate = true; });
}
function fitTagMat() { if (!FITS.tag) { FITS.tag = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.9 }); FITS.tag.visible = false; } return FITS.tag; }
// I: the building (see buildParts in modular.js); out: the tile's list; tags: a GeoBuf for graffiti
const _fitW = new THREE.Color();
function fitBuilding(out, tags, I) {
  if (I.lift || I.dome) return; let { xs, zs, h } = I; const roofH = h; h = I.h0 ?? h; const { b, n, sgn, style, shop, col, runs, base, fronts, area } = I, F = FAC[style], H = (...k) => hash2(b, ...k), put = (k, x, y, z, yaw, s = 1, c = null) => out.push([k, x, y, z, yaw, s, c]);
  let poor = -1; const worn = () => (poor < 0 ? (poor = [0.62, 0.22, 0.07, 0.02][clamp(Math.round(homeWealth(b)), 0, 3)]) : poor), masonry = style === 'brick' || style === 'stone' || style === 'brickt', homes = masonry || style === 'mid' || (style === 'tower' && h < 60);
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, x0 = xs[k], z0 = zs[k], dx = xs[k2] - x0, dz = zs[k2] - z0, L = Math.hypot(dx, dz) || 1e-3; if (L < 3.2) continue;
    const ux = dx / L, uz = dz / L, nx = uz * sgn, nz = -ux * sgn, mx = x0 + dx / 2, mz = z0 + dz / 2; if (buildingAt(mx + nx * 1.6, mz + nz * 1.6, 0.2) >= 0) continue;
    const yaw = Math.atan2(nx, nz), P = (s, o) => [x0 + ux * s + nx * o, z0 + uz * s + nz * o], bw = facBay(style, runs.len[k]), at = runs.at[k], nF = Math.floor((h - base - 0.55) / F.flr + 0.02);
    // a cornice along the top of brick and stone
    if (masonry && !I.pitched && h > 6.5 && h < 70) { const c = Math.max(1, Math.round(L / 3)), w = L / c; if (w > 2 && w < 4.2) for (let i = 0; i < c; i++) { const [x, z] = P((i + 0.5) * w, 0.2); put('crown', x, h - 0.62, z, yaw, [w / 3, 1, 1], col); } }
    // air conditioners under some of the windows, the first few floors up
    if (homes && F.kind === 0 && !I.pitched && H(301) < 0.75) for (let i = Math.ceil(at / bw - 0.01), c = 0; (i + 1) * bw <= at + L + 0.05 && c < 24; i++, c++) for (let f = 1; f < Math.min(nF, 7); f++) { if (H(i, f, k + 311) > 0.05 + worn() * 0.16) continue; const [x, z] = P((i + 0.5) * bw - at + (H(i, f) - 0.5) * 0.5, 0.21); put(H(f, i) < 0.35 + worn() ? 'ac_rust' : 'ac', x, base + f * F.flr - 0.32, z, yaw); }
    if (onRoadway(mx + nx * 0.8, mz + nz * 0.8)) continue;
    const front = !fronts || fronts[k];
    if (I.obs) { if (front && shop && style !== 'house') streetFront(put, I.obs, H, P, k, L, yaw, worn()); else if (!front) streetBack(put, I.obs, H, P, k, L, yaw, worn(), style === 'house', mx, mz, nx, nz); }
    // the front door, where the wall has its way in
    if (!shop && masonry && L > 5 && base < 0.5) { const nb = Math.max(1, Math.floor(runs.len[k] / F.bay + 0.5)), s = (Math.floor(nb * 0.5) + 0.5) * bw - at; if (s > 1.2 && s < L - 1.2) { const [x, z] = P(s, 0.1); put('door', x, 0, z, yaw, 1); } }
    if (front || I.pitched) continue;
    // the back: shutters, boxes, pipes, and what the neighbourhood has written on it
    let s = 1.2 + H(k, 321) * 1.6; if (shop) while (s < L - 1.6) { const r = H(k, Math.floor(s * 10), 322); if (r < 0.34) { const [x, z] = P(s, 0.16); put(H(k, Math.floor(s), 5) < worn() * 1.4 ? 'shutter_tag' : 'shutter', x, 0, z, yaw); s += 3; } else if (r < 0.52 && s < L - 2.4) { const [x, z] = P(s + 0.6, 0.16); put(H(k, Math.floor(s), 6) < worn() * 1.4 ? 'win_shutter_tag' : 'win_shutter', x, 0.9, z, yaw); s += 4; } else if (r < 0.62) { const [x, z] = P(s, 0.22); put('utility', x, 0, z, yaw); s += 2; } else if (r < 0.75) { const [x, z] = P(s, 0.2); put('power', x, 1.3, z, yaw); s += 1.6; } else s += 1.9; }
    if (h > 5 && h < 22 && style !== 'house') { const [x, z] = P(H(k, 331) < 0.5 ? 0.35 : L - 0.35, 0.1); for (let y = 0.1; y < h - 1; y += 1) put('downpipe', x, y, z, yaw); }
    for (let s1 = 1.8 + H(k, 341) * 2, i = 0; s1 < L - 2 && i < 8; s1 += 4.4, i++) if (H(k, i, 342) < worn()) {
      const w = 1.5 + H(k, i, 343) * 1.6, hh = w * (0.62 + 0.25 * H(k, i, 344)), y = 0.35 + H(k, i, 345) * 0.8, u = H(k, i, 346) < 0.5 ? 0 : 0.5, [ax, az] = P(s1 - w / 2, 0.045), [bx, bz] = P(s1 + w / 2, 0.045), fl = sgn > 0;
      _fitW.setScalar(0.75 + 0.25 * H(k, i, 347)); tags.wall(ax, az, bx, bz, y, y + hh, nx, nz, _fitW, fl ? u + 0.5 : u, fl ? u : u + 0.5, 0, 1);
    }
  }
  // the roof: rows of units, a duct running between them, fans
  h = roofH; if (I.crown) { xs = I.crown.xs; zs = I.crown.zs; } if (I.pitched || area < 90 || h > 230 || I.flatTop === false) return;
  let li = 0, ll = 0; for (let k = 0; k < n; k++) { const L = Math.hypot(xs[(k + 1) % n] - xs[k], zs[(k + 1) % n] - zs[k]); if (L > ll) { ll = L; li = k; } }
  const ux = (xs[(li + 1) % n] - xs[li]) / ll, uz = (zs[(li + 1) % n] - zs[li]) / ll, vx = -uz * sgn, vz = ux * sgn, mx = (xs[li] + xs[(li + 1) % n]) / 2, mz = (zs[li] + zs[(li + 1) % n]) / 2, yaw = Math.atan2(ux, uz), big = clamp(Math.sqrt(area) / 26, 0.6, 1.5), inn = (x, z) => solidBuildingAt(x, z, -1.1) === b && (!I.crown || inOutline(xs, zs, x, z));
  const rows = area > 1200 ? 3 : area > 350 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const o = 2.6 + H(r, 351) * 2 + r * Math.min(9, Math.sqrt(area) * 0.3), c = 2 + Math.floor(H(r, 352) * (area > 500 ? 6 : 3)), s0 = (H(r, 353) - 0.5) * Math.max(0, ll - c * 1.7 - 4), sc = 1.15 + H(353) * 0.5 * big;
    for (let i = 0; i < c; i++) { const s = s0 + (i - c / 2) * 1.35 * sc, x = mx + ux * s + vx * o, z = mz + uz * s + vz * o; if (inn(x, z)) put(H(r, i, 354) < 0.3 ? 'ac_rust' : 'ac', x, h, z, yaw + Math.PI / 2 + (H(r, 355) < 0.5 ? Math.PI : 0), sc); }
    if (H(r, 356) < 0.7) for (let i = 0, k = 2 + Math.floor(H(r, 357) * 5); i < k; i++) { const s = s0 + (i - k / 2) * 1.8 * 1.2, x = mx + ux * s + vx * (o + 1.5), z = mz + uz * s + vz * (o + 1.5); if (inn(x, z)) put('duct', x, h + 0.12, z, yaw, 1.2); }
  }
}
// what's near goes into the instanced meshes: again each time you've moved a bit, or a tile has come or gone
const _fiM = new THREE.Matrix4(), _fiQ = new THREE.Quaternion(), _fiP = new THREE.Vector3(), _fiS = new THREE.Vector3(), _fiUp = new THREE.Vector3(0, 1, 0), _fiC = new THREE.Color();
function fitFrame() {
  if (!facOn()) { for (const k in FITS.mesh) FITS.mesh[k].visible = false; return; } if (!FITS.on) fitLoad();
  const cx = camera.position.x, cz = camera.position.z; if (!FITS.dirty && Math.hypot(cx - FITS.x, cz - FITS.z) < 9) return; FITS.x = cx; FITS.z = cz; FITS.dirty = false;
  const q = FIT_Q[quality], max = FIT_MAX[quality], up = clamp((camera.position.y - GH(cx, cz)) / 60, 0, 1), at = {}; for (const k in FITS.got) at[k] = [];
  for (const t of tiles.values()) for (const f of t.street && t.fits ? t.fits.concat(t.street) : t.street || t.fits || []) { const L = at[f[0]]; if (!L) continue; const d = Math.hypot(f[1] - cx, f[3] - cz); if (d < FIT_KINDS[f[0]] * q * (1 + up)) L.push([d, f]); }
  for (const k in at) {
    const P = FITS.got[k], L = at[k]; if (L.length > max) { L.sort((a, b) => a[0] - b[0]); L.length = max; } let m = FITS.mesh[k];
    if (!m || m.userData.max < max) { if (m) { scene.remove(m); m.dispose(); } m = FITS.mesh[k] = new THREE.InstancedMesh(P.geo, P.mat, max); m.setColorAt(0, _fiC.set(1, 1, 1)); m.userData = { max, baked: true }; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
    L.forEach(([, f], i) => { const s = f[5], a = Array.isArray(s); m.setMatrixAt(i, _fiM.compose(_fiP.set(f[1], f[2] + GH(f[1], f[3]), f[3]), _fiQ.setFromAxisAngle(_fiUp, f[4]), _fiS.set(a ? s[0] : s, a ? s[1] : s, a ? s[2] : s))); if (k === 'crown') _fiC.copy(f[6]).multiplyScalar(9).addScalar(0.6); else if (k === 'door') _fiC.setScalar(1.6); else if (k === 'downpipe') _fiC.setScalar(4); else _fiC.setScalar(1); m.setColorAt(i, _fiC); });
    m.count = L.length; m.visible = L.length > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}
