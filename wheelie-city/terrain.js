'use strict';
// Wheelie City — the ground under the streets. The city used to be flat (y = 0 everywhere); now it sits on its real
// hills: Vancouver climbs from the water to Little Mountain and up the North Shore, LA rolls into the Hollywood Hills,
// Vegas slopes up to the west, Manhattan has its ridges. (Miami really is flat.)
//
// How: tools/build_heights.py samples the real elevation (AWS Terrain Tiles) every 40 m under each map. Here it's
// eased down to the water level near every shore (so bridges, which are drawn at street level, stay level, and the
// seawall meets the sea), and sampled smoothly (bicubic) as GH(x, z).
//
// The game itself still works on the flat map: every position's y is height above the local ground. Only the picture
// is lifted: street tiles are baked onto the ground as they're built (long triangles split so roads bend over the
// hills), and the moving things (you, cars, people, aircraft, the camera) are raised by GH where they stand just for
// the time it takes to draw the frame. Riding and driving feel the slope: uphill slows you, downhill speeds you up.

const HGT = { h: null, nx: 0, nz: 0, x0: 0, z0: 0, inv: 1 / 40, key: '' };
const HRAW = {}, hWait = {};
window.WC_HEIGHT = (key, meta, b64) => { const w = hWait[key]; if (w) { delete hWait[key]; w(meta, b64); } };
function loadHeights(key) {
  if (key in HRAW) return Promise.resolve(HRAW[key]);
  return new Promise((resolve) => {
    const done = (v) => { HRAW[key] = v; resolve(v); };
    hWait[key] = async (meta, b64) => {
      try {
        if (!b64) { done(null); return; }
        const bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        const h = new Int16Array(buf), N = meta.nx * meta.nz;
        let any = false; for (let i = 0; i < N; i += 97) if (h[i]) { any = true; break; }
        done(any ? { meta, h } : null);                       // (an all-zero grid: a flat city, nothing to do)
      } catch (e) { console.warn('heights', e); done(null); }
    };
    const s = document.createElement('script'); s.src = `wheelie-city/terrain/${key}_h.js?v=1213a`;
    s.onerror = () => { delete hWait[key]; done(null); }; s.onload = () => s.remove();
    document.head.appendChild(s);
  });
}
// (after the map has loaded: it knows where the water is)
const SHORE_RAMP = 300;           // metres over which land eases down to the water's level
function prepHeights() {
  HGT.h = null; if (ECO.map.value) { ECO.map.value.dispose(); ECO.map.value = null; } CREST.head = null; CREST.n = 0; HGT.key = MAP ? MAP.key : '';
  const R = MAP && HRAW[MAP.key]; if (!R) return;
  const { nx, nz, x0, z0, step } = R.meta, N = nx * nz, H = new Float32Array(N);
  // (the real relief, made a bit more dramatic: city hills read as hills from the saddle, the way a game city's do)
  let base = 1e9; for (let i = 0; i < N; i++) base = Math.min(base, R.h[i] / 10);
  // (easing back to the real heights over the last 1.5 km to the grid's edge, where the far terrain takes over)
  const fade = Math.max(1, Math.round(1500 / step));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const t = Math.min(1, Math.min(i, j, nx - 1 - i, nz - 1 - j) / fade), k = 1 + (RELIEF - 1) * t * t * (3 - 2 * t), q = j * nx + i;
    H[q] = base + (R.h[q] / 10 - base) * k;
  }
  // water: any of five samples in the cell (narrow rivers and creeks count too)
  const D = new Float32Array(N).fill(1e9), WL = new Float32Array(N), o = step * 0.3, inMap = (x, z) => x > MAP.gx0 && z > MAP.gz0 && x < MAP.gx0 + MAP.W * MAP.res && z < MAP.gz0 + MAP.H * MAP.res;
  let water = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * step, z = z0 + j * step; if (!inMap(x, z)) continue;
    if (landAt(x, z) === 1 || landAt(x + o, z + o) === 1 || landAt(x - o, z + o) === 1 || landAt(x + o, z - o) === 1 || landAt(x - o, z - o) === 1) { const k = j * nx + i; D[k] = 0; WL[k] = H[k]; water++; }
  }
  if (water) {
    // distance to the nearest water (two-pass chamfer), carrying that water's level along
    const d1 = 1, d2 = Math.SQRT2;
    const relax = (k, n, c) => { if (D[n] + c < D[k]) { D[k] = D[n] + c; WL[k] = WL[n]; } };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (i > 0) relax(k, k - 1, d1); if (j > 0) { relax(k, k - nx, d1); if (i > 0) relax(k, k - nx - 1, d2); if (i < nx - 1) relax(k, k - nx + 1, d2); } }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (i < nx - 1) relax(k, k + 1, d1); if (j < nz - 1) { relax(k, k + nx, d1); if (i < nx - 1) relax(k, k + nx + 1, d2); if (i > 0) relax(k, k + nx - 1, d2); } }
    for (let k = 0; k < N; k++) {
      if (D[k] >= 1e8) continue;
      const t = Math.min(1, D[k] * step / SHORE_RAMP), s = t * t * (3 - 2 * t);
      H[k] = WL[k] + Math.max(0, H[k] - WL[k]) * s;
    }
  }
  // no street steeper than ~20%: cut down anything sharper, from both directions
  const md = MAX_GRADE * step, mdd = md * Math.SQRT2;
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let v = H[k]; if (i > 0) v = Math.min(v, H[k - 1] + md); if (j > 0) { v = Math.min(v, H[k - nx] + md); if (i > 0) v = Math.min(v, H[k - nx - 1] + mdd); if (i < nx - 1) v = Math.min(v, H[k - nx + 1] + mdd); } H[k] = v; }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let v = H[k]; if (i < nx - 1) v = Math.min(v, H[k + 1] + md); if (j < nz - 1) { v = Math.min(v, H[k + nx] + md); if (i < nx - 1) v = Math.min(v, H[k + nx + 1] + mdd); if (i > 0) v = Math.min(v, H[k + nx - 1] + mdd); } H[k] = v; }
  }
  erodeCity(H, nx, nz, x0, z0, step);          // rain on the wild hills (erosion.js)
  Object.assign(HGT, { h: H, nx, nz, x0, z0, inv: 1 / step });
  buildCrests();
}
const MAX_GRADE = 0.2, RELIEF = 1.7;
// Steep streets are cut level where they cross another street, as they are in real hilly cities: the hill comes up at you,
// flattens for the intersection, then drops away again. Those lips are what launches you (physics.js).
const CREST = { n: 0, head: null, next: null, node: null, d: null, w: 0, hgt: 0, inv: 1 / 40 };
function buildCrests() {
  const m = MAP, H = HGT; CREST.head = null; CREST.n = 0;
  if (!m || !H.h) return;
  const cand = [];
  for (let n = 0; n < m.N; n++) {
    if (m.nodeDeg[n] < 3) continue;
    let ok = 0, bad = false, rank = 0;
    for (let k = m.adjS[n]; k < m.adjS[n + 1]; k++) { const e = m.adj[k] >> 1, R = RC[m.eCls[e]]; if (m.eFlag[e] & (F_BRIDGE | F_TUNNEL) || R.hwy) { bad = true; break; } if (R.drive) { ok++; rank = Math.max(rank, R.rank); } }
    if (bad || ok < 3) continue;
    const x = m.nx[n], z = m.nz[n], gx = (GH(x + 8, z) - GH(x - 8, z)) / 16, gz = (GH(x, z + 8) - GH(x, z - 8)) / 16, g = Math.hypot(gx, gz);
    if (g > 0.04) cand.push([x, z, gx, gz, g, m.nodeHW[n], g + rank * 0.02]);
  }
  cand.sort((a, b) => b[6] - a[6]);
  const w = CREST.w = Math.ceil((H.nx - 1) / 1) + 1, hh = CREST.hgt = H.nz + 1, head = new Int32Array(w * hh).fill(-1), taken = new Map(), out = [], next = [], node = [];
  const SP = 50, cell = (x, z) => Math.floor(x / SP) * 65536 + Math.floor(z / SP);
  for (const c of cand) {
    const [x, z, gx, gz, g, hw] = c; let near = false;
    for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1 && !near; b++) for (const o of taken.get(cell(x + a * SP, z + b * SP)) || []) if (Math.hypot(o[0] - x, o[1] - z) < SP) near = true;
    if (near) continue;
    const key = cell(x, z); let L = taken.get(key); if (!L) taken.set(key, L = []); L.push(c);
    const r0 = clamp(hw + 1.5, 5, 9), r1 = r0 + 16, i = out.length / 8, k = Math.min(0.92, 0.36 / (1.9 * g));      // (never a ramp steeper than about 20 degrees)
    out.push(x, z, GH(x, z), gx * 0.12, gz * 0.12, r0, r1, k);
    const i0 = Math.max(0, Math.floor((x - r1 - 20 - H.x0) * H.inv)), i1 = Math.min(w - 1, Math.floor((x + r1 + 20 - H.x0) * H.inv)), j0 = Math.max(0, Math.floor((z - r1 - 20 - H.z0) * H.inv)), j1 = Math.min(hh - 1, Math.floor((z + r1 + 20 - H.z0) * H.inv));
    for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const ce = j * w + q; node.push(i); next.push(head[ce]); head[ce] = node.length - 1; }
  }
  if (!out.length) return;
  CREST.d = new Float64Array(out); CREST.next = new Int32Array(next); CREST.node = new Int32Array(node); CREST.n = out.length / 8; CREST.head = head;
}
function crestCell(x, z) { const i = Math.floor((x - HGT.x0) * HGT.inv), j = Math.floor((z - HGT.z0) * HGT.inv); return i < 0 || j < 0 || i >= CREST.w || j >= CREST.hgt ? -1 : CREST.head[j * CREST.w + i]; }
// how far (up to 20 m) from the nearest of those intersections: streets are drawn with finer triangles on them
function crestDist(x, z) {
  let m = 20; if (!CREST.head) return m;
  for (let k = crestCell(x, z); k >= 0; k = CREST.next[k]) { const o = CREST.node[k] * 8, D = CREST.d, d = Math.hypot(x - D[o], z - D[o + 1]) - D[o + 6]; if (d < m) m = d; }
  return m;
}
function GH(x, z) {
  const y = GH0(x, z); if (!CREST.head) return y;
  let out = y;
  for (let k = crestCell(x, z); k >= 0; k = CREST.next[k]) {
    const o = CREST.node[k] * 8, D = CREST.d, dx = x - D[o], dz = z - D[o + 1], r1 = D[o + 6], q = dx * dx + dz * dz; if (q >= r1 * r1) continue;
    const r0 = D[o + 5], t = clamp((r1 - Math.sqrt(q)) / (r1 - r0), 0, 1), w = t * t * (3 - 2 * t) * D[o + 7]; out += (D[o + 2] + D[o + 3] * dx + D[o + 4] * dz - out) * w;
  }
  return out;
}
// the ground's height at (x, z): Catmull-Rom across the grid (smooth, no creases), clamped at the edges
function GH0(x, z) {
  const h = HGT.h; if (!h) return 0;
  const nx = HGT.nx, nz = HGT.nz;
  let fx = (x - HGT.x0) * HGT.inv, fz = (z - HGT.z0) * HGT.inv;
  fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j;
  const wx0 = ((-0.5 * tx + 1) * tx - 0.5) * tx, wx1 = (1.5 * tx - 2.5) * tx * tx + 1, wx2 = ((-1.5 * tx + 2) * tx + 0.5) * tx, wx3 = (0.5 * tx - 0.5) * tx * tx;
  const wz0 = ((-0.5 * tz + 1) * tz - 0.5) * tz, wz1 = (1.5 * tz - 2.5) * tz * tz + 1, wz2 = ((-1.5 * tz + 2) * tz + 0.5) * tz, wz3 = (0.5 * tz - 0.5) * tz * tz;
  const i0 = i > 0 ? i - 1 : 0, i2 = i + 1, i3 = i + 2 < nx ? i + 2 : nx - 1;
  const r0 = (j > 0 ? j - 1 : 0) * nx, r1 = j * nx, r2 = (j + 1) * nx, r3 = (j + 2 < nz ? j + 2 : nz - 1) * nx;
  return (h[r0 + i0] * wx0 + h[r0 + i] * wx1 + h[r0 + i2] * wx2 + h[r0 + i3] * wx3) * wz0 + (h[r1 + i0] * wx0 + h[r1 + i] * wx1 + h[r1 + i2] * wx2 + h[r1 + i3] * wx3) * wz1
    + (h[r2 + i0] * wx0 + h[r2 + i] * wx1 + h[r2 + i2] * wx2 + h[r2 + i3] * wx3) * wz2 + (h[r3 + i0] * wx0 + h[r3 + i] * wx1 + h[r3 + i2] * wx2 + h[r3 + i3] * wx3) * wz3;
}
// rise over run along a heading (positive: uphill)
function groundSlope(x, z, yaw) {
  if (!HGT.h) return 0;
  const fx = Math.sin(yaw) * 3, fz = Math.cos(yaw) * 3;
  return (GH(x + fx, z + fz) - GH(x - fx, z - fz)) / 6;
}

// ---------------------------------------------------------------- baking a street tile onto the ground
const BAKE_L = 20, BAKE_L_GROUND = 12;     // longest a triangle edge may run across the ground (m) before it's split: walls, and things on the ground
// split triangles with an edge longer than maxL (measured across the ground) at the midpoint of their longest
// edge, until none is (every edge gets the same midpoints whichever triangle it's in: no cracks)
function subdivideGeo(geo, maxL, ox = 0, oz = 0) {
  const src = geo.index ? geo.toNonIndexed() : geo, pos = src.attributes.position.array, n = src.attributes.position.count, L2 = maxL * maxL;
  const fine = CREST.head ? Math.min(maxL, maxL > 14 ? 8 : 3) : maxL, F2 = fine * fine, grade = (maxL - fine) / 18,
    // (it eases off with distance: were it to change at a line, a triangle lying across that line would never be done)
    lim = (x, z) => { if (fine >= maxL) return L2; const d = crestDist(x + ox, z + oz), q = fine + Math.max(0, d) * grade; return d >= 18 ? L2 : q * q; };
  let need = false;
  for (let t = 0; t < n && !need; t += 3) for (let e = 0; e < 3; e++) { const a = (t + e) * 3, b = (t + (e + 1) % 3) * 3, dx = pos[a] - pos[b], dz = pos[a + 2] - pos[b + 2]; const q = dx * dx + dz * dz; if (q > F2 && (q > L2 || q > lim((pos[a] + pos[b]) / 2, (pos[a + 2] + pos[b + 2]) / 2))) { need = true; break; } }
  if (!need) return src;
  // (typed arrays throughout: a pool of vertices that grows as midpoints are added, triangles as index triples)
  const names = Object.keys(src.attributes), A = names.map((nm) => src.attributes[nm]), sz = A.map((a) => a.itemSize), K = names.length;
  const sc = A.map((a) => (a.normalized ? (a.array instanceof Uint8Array ? 1 / 255 : a.array instanceof Uint16Array ? 1 / 65535 : 1) : 1));
  const pi = names.indexOf('position');
  let cap = n * 2, cnt = n;
  const pool = A.map((a, k) => { const f = new Float32Array(cap * sz[k]), s = sc[k], src2 = a.array; for (let i = 0, L = n * sz[k]; i < L; i++) f[i] = src2[i] * s; return f; });
  const grow = () => { cap *= 2; for (let k = 0; k < K; k++) { const f = new Float32Array(cap * sz[k]); f.set(pool[k]); pool[k] = f; } };
  const mid = (a, b) => { if (cnt >= cap) grow(); const v = cnt++; for (let k = 0; k < K; k++) { const s = sz[k], f = pool[k]; for (let c = 0; c < s; c++) f[v * s + c] = (f[a * s + c] + f[b * s + c]) * 0.5; } return v; };
  // (an edge is split when it's too long for where it is, whichever triangle asks: neighbours always agree, so no cracks. Of those, the longest first)
  const len2 = (a, b) => { const f = pool[pi], dx = f[a * 3] - f[b * 3], dz = f[a * 3 + 2] - f[b * 3 + 2], q = dx * dx + dz * dz; return q <= F2 || (q <= L2 && q <= lim((f[a * 3] + f[b * 3]) / 2, (f[a * 3 + 2] + f[b * 3 + 2]) / 2)) ? 0 : q; };
  let tris = new Uint32Array(n * 2), nt = 0;
  const put = (a, b, c) => { if (nt + 3 > tris.length) { const t2 = new Uint32Array(tris.length * 2); t2.set(tris); tris = t2; } tris[nt++] = a; tris[nt++] = b; tris[nt++] = c; };
  const st = [];
  for (let t = 0; t < n; t += 3) {
    st.push(t, t + 1, t + 2);
    while (st.length) {
      const c = st.pop(), b = st.pop(), a = st.pop(), e0 = len2(a, b), e1 = len2(b, c), e2 = len2(c, a), mx = e0 > e1 ? (e0 > e2 ? e0 : e2) : (e1 > e2 ? e1 : e2);
      if (!(mx > 0) || st.length > 12000 || cnt > 900000) { put(a, b, c); continue; }
      if (mx === e0) { const m = mid(a, b); st.push(a, m, c, m, b, c); }
      else if (mx === e1) { const m = mid(b, c); st.push(a, b, m, a, m, c); }
      else { const m = mid(c, a); st.push(a, b, m, m, b, c); }
    }
  }
  const g = new THREE.BufferGeometry();
  for (let k = 0; k < K; k++) {
    const s = sz[k], f = pool[k], o = new Float32Array(nt * s);
    for (let i = 0; i < nt; i++) { const v = tris[i] * s; for (let c = 0; c < s; c++) o[i * s + c] = f[v + c]; }
    g.setAttribute(names[k], new THREE.BufferAttribute(o, s));
  }
  if (src !== geo) src.dispose();
  return g;
}
// everything in a freshly built tile group onto the ground (disp: what the tile owns; shared geometry is lifted whole)
function* bakeSteps(root, disp) {
  if (!HGT.h) return;
  root.updateMatrixWorld(true);
  const own = new Set(disp), v = new THREE.Vector3(), m3 = new THREE.Matrix3(), dv = new THREE.Vector3(), m4 = new THREE.Matrix4(), done = new Set();
  const list = []; root.traverse((o) => { if (o !== root) list.push(o); });
  for (const o of list) {
    if (done.has(o)) continue;
    yield;
    if (o.isInstancedMesh) {
      // (parked cars, flagged tilt, sit along the slope; trees and poles stay upright)
      const tq = new THREE.Quaternion(), tp = new THREE.Vector3(), ts = new THREE.Vector3(), tilt = o.userData.tilt;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m4); const e = m4.elements;
        if (tilt && e[0] + e[5] + e[10] !== 0) { m4.decompose(tp, tq, ts); tq.premultiply(groundTilt(tp.x, tp.z)); tp.y += GH(tp.x, tp.z); m4.compose(tp, tq, ts); }
        else e[13] += GH(e[12], e[14]);
        o.setMatrixAt(i, m4);
      }
      o.instanceMatrix.needsUpdate = true; o.frustumCulled = false; done.add(o);
      continue;
    }
    if (!(o.isMesh || o.isSprite || o.isLine || o.isPoints)) continue;
    if (o.geometry && own.has(o.geometry) && !o.isSprite) {
      let geo = o.geometry;
      if (o.isMesh && !geo.groups.length) {
        // things lying on the ground (roads, sidewalks, the ground, markings) bend finely so they never cross over each
        // other on a crest; walls and roofs can run longer
        if (!geo.boundingBox) geo.computeBoundingBox();
        const flat = geo.boundingBox.max.y + o.matrixWorld.elements[13] < 0.6;
        const ng = subdivideGeo(geo, flat ? BAKE_L_GROUND : BAKE_L, o.matrixWorld.elements[12], o.matrixWorld.elements[14]); if (ng !== geo) { o.geometry = ng; disp.push(ng); geo.dispose(); geo = ng; }
      }
      const pos = geo.attributes.position, mw = o.matrixWorld, me = mw.elements;
      const plain = me[0] === 1 && me[5] === 1 && me[10] === 1 && !me[1] && !me[2] && !me[4] && !me[6] && !me[8] && !me[9];
      if (plain && pos.array instanceof Float32Array && pos.itemSize === 3 && !pos.isInterleavedBufferAttribute) {
        // (most of a tile: merged meshes sitting at the tile's origin, just translated)
        const a = pos.array, tx = me[12], tz = me[14];
        for (let i = 0; i < a.length; i += 3) a[i + 1] += GH(a[i] + tx, a[i + 2] + tz);
      } else {
        m3.setFromMatrix4(mw).invert();
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mw); dv.set(0, GH(v.x, v.z), 0).applyMatrix3(m3); pos.setXYZ(i, pos.getX(i) + dv.x, pos.getY(i) + dv.y, pos.getZ(i) + dv.z); }
      }
      pos.needsUpdate = true; geo.computeBoundingSphere(); geo.boundingBox = null;
      done.add(o);
    } else {
      // shared geometry (poles, signs, labels): the whole object, by where it stands
      v.setFromMatrixPosition(o.matrixWorld);
      const ps = o.parent ? o.parent.getWorldScale(dv).y || 1 : 1;
      o.position.y += GH(v.x, v.z) / ps;
      o.traverse((c) => done.add(c));
    }
  }
  root.userData.baked = true;
}
// a far-skyline block, or anything else built in world coordinates, vertex by vertex (no splitting)
function bakeVerts(geo) {
  if (!HGT.h) { geo.computeBoundingSphere(); return; }      // (a flat city, Miami: the skyline still needs its bounds)
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + GH(p.getX(i), p.getZ(i)));
  p.needsUpdate = true; geo.computeBoundingSphere();
}

// the landmark models: each lifted whole (by where it stands, or the middle of its shape when it's built in world
// coordinates), so turning wheels and the like still turn true
function bakeLandmarks() {
  if (typeof LMK === 'undefined') return;
  LMK.group.userData.baked = true;
  if (!HGT.h) return;
  const v = new THREE.Vector3();
  for (const c of LMK.group.children) {
    if (c.position.x || c.position.z) { c.position.y += GH(c.position.x, c.position.z); continue; }
    const b = new THREE.Box3().setFromObject(c); if (b.isEmpty()) continue;
    b.getCenter(v); c.position.y += GH(v.x, v.z);
  }
}

// the ground's tilt at (x, z), as the turn that takes "up" to the ground's normal
const _gn = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _tq = new THREE.Quaternion();
function groundTilt(x, z, out = _tq) {
  const gx = (GH(x + 1.5, z) - GH(x - 1.5, z)) / 3, gz = (GH(x, z + 1.5) - GH(x, z - 1.5)) / 3;
  return out.setFromUnitVectors(_up, _gn.set(-gx, 1, -gz).normalize());
}

// ---------------------------------------------------------------- lifting the moving things for the frame
// (vehicles, flagged userData.tilt, also lean with the slope they're on while near the ground)
const LIFT = { list: [], rot: [], cam: 0, focus: new Set() };
function liftTilt(o) {
  // (a train car, at any height: the deck under it follows the ground, so it tips along its length by the ground's fall between its ends)
  if (o.userData.railLen) {
    const h = o.userData.railLen / 2, x = o.position.x, z = o.position.z, sx = Math.sin(o.rotation.y) * h, sz = Math.cos(o.rotation.y) * h, a = GH(x + sx, z + sz), b = GH(x - sx, z - sz);
    LIFT.rot.push(o, o.rotation.x, o.rotation.y, o.rotation.z); o.rotation.x -= Math.atan2(a - b, h * 2); return;
  }
  if (o.position.y > 3) return;
  LIFT.rot.push(o, o.rotation.x, o.rotation.y, o.rotation.z);
  o.quaternion.premultiply(groundTilt(o.position.x, o.position.z));
}
function terrainLift() {
  LIFT.cam = 0;
  if (!HGT.h || state === 'wardrobe' || (typeof FOOT !== 'undefined' && FOOT.on && FOOT.store && !OUT.now)) return;
  if (LIFT.focus.size === 0) { LIFT.focus.add(headlight.target); }
  const gp = GH(S.x, S.z), L = LIFT.list;
  for (const o of scene.children) {
    if (o.userData.baked || o === WORLD.group) continue;
    if (o.userData.liftKids) { for (const c of o.children) { if (o.userData.tilt) liftTilt(c); const d = GH(c.position.x, c.position.z); c.position.y += d; L.push(c, d); } continue; }
    if (o.userData.tilt && o.visible) liftTilt(o);
    let d;
    if (o.isDirectionalLight || o.isHemisphereLight || LIFT.focus.has(o)) d = gp;
    else if (o.position.y < -400) continue;                        // (the rooms built far below the city)
    else if (o.position.x === 0 && o.position.z === 0) d = gp;      // (particles and the like, in world coordinates)
    else d = GH(o.position.x, o.position.z);
    o.position.y += d; L.push(o, d);
  }
  LIFT.cam = GH(camera.position.x, camera.position.z);
  camera.position.y += LIFT.cam;
}
function terrainDrop() {
  const L = LIFT.list;
  for (let i = 0; i < L.length; i += 2) L[i].position.y -= L[i + 1];
  L.length = 0;
  // (back to the exact angles the game set: it reads rotation.y back)
  const R = LIFT.rot; for (let i = 0; i < R.length; i += 4) R[i].rotation.set(R[i + 1], R[i + 2], R[i + 3]);
  R.length = 0;
  if (LIFT.cam) { camera.position.y -= LIFT.cam; LIFT.cam = 0; camera.updateMatrixWorld(); }
}
