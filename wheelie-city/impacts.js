'use strict';
// Wheelie City — what a hit leaves behind.
//   SHARDS   broken window glass (little cubes, as tempered glass breaks) and torn bits of bodywork: they fly, bounce, come
//            to rest and stay lying there
//   SHEETS   newspapers and wrappers: out of a knocked-over box or bin, and now and then one blowing down the street
//   MARKS    what stays on the ground: scorched road after an explosion, the wet patch round a broken hydrant
//   JETS     a hydrant hit hard comes off, and the water shoots up until the pressure drops
//   also the splash when something goes into the water, and explosions (the fire itself is drawn by gfx.js)
const _imM = new THREE.Matrix4(), _imP = new THREE.Vector3(), _imQ = new THREE.Quaternion(), _imE = new THREE.Euler(), _imS = new THREE.Vector3(), _imC = new THREE.Color();
// drawn a touch nearer than it is: on a hill the road isn't exactly where the ground is
function drawNearer(m, k) {
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>\n#ifdef USE_LOGDEPTHBUF_EXT\nvFragDepth *= ${k};\n#else\ngl_Position.z -= 0.002 * gl_Position.w;\n#endif`); };
  m.customProgramCacheKey = () => 'nearer' + k; return m;
}
// a torn plate: an uneven outline, slightly bent, with a real edge
function shardGeo(seed, n, bend, thick) {
  const r = mulberry(seed), P = [], pos = []; for (let i = 0; i < n; i++) { const a = (i + r() * 0.7) / n * TAU, q = 0.55 + r() * 0.5; P.push([Math.cos(a) * q, Math.sin(a) * q]); }
  const Y = (x, s) => bend * x * x + s * thick / 2, tri = (...v) => pos.push(...v.flat());
  for (let i = 0; i < n; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], A = (s) => [ax, Y(ax, s), az], B = (s) => [bx, Y(bx, s), bz], O = (s) => [0, Y(0, s), 0];
    tri(O(1), B(1), A(1)); tri(O(-1), A(-1), B(-1)); tri(A(1), B(1), B(-1)); tri(A(1), B(-1), A(-1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function shardPool(geo, mat, N, cast) {
  const im = new THREE.InstancedMesh(geo, mat, N); im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; im.userData.baked = true; im.setColorAt(0, _imC.setRGB(1, 1, 1)); im.setMatrixAt(0, _imM.makeScale(0, 0, 0)); im.count = 1; scene.add(im);          // (one that can't be seen, so the shader is ready before it's needed)
  return { im, N, next: 0, live: [], a: Array.from({ length: N }, () => ({ on: false })) };
}
const SHARDS = { glass: shardPool(shardGeo(3, 4, 0, 0.75), drawNearer(new THREE.MeshStandardMaterial({ color: '#e6f6f0', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.78, envMapIntensity: 2 }), 0.994), 640, false),
  bits: [[7, 5, 0.22, 0.09], [11, 6, -0.12, 0.07], [23, 4, 0.05, 0.16]].map((a) => shardPool(shardGeo(...a), drawNearer(new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.08 }), 0.994), 80, true)) };
function throwShard(P, x, y, z, vx, vy, vz, sx, sy, sz, col) {
  const i = P.next, p = P.a[i]; P.next = (i + 1) % P.N; P.im.count = Math.max(P.im.count, i + 1); if (!p.on) P.live.push(i);
  Object.assign(p, { on: true, x, y: y + GH(x, z), z, vx, vy, vz, sx, sy, sz, rx: Math.random() * TAU, ry: Math.random() * TAU, rz: Math.random() * TAU, wx: rnd(16), wy: rnd(10), wz: rnd(16), t: 0, f: surfY(x, z), ft: 0.1 + Math.random() * 0.1 }); P.im.setColorAt(i, _imC.setRGB(col[0], col[1], col[2])); P.im.instanceColor.needsUpdate = true;
}
function shardStep(P, d) {
  if (!P.live.length) return;
  for (let k = P.live.length - 1; k >= 0; k--) {
    const i = P.live[k], p = P.a[i]; p.t += d; p.vy -= 9.81 * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.rx += p.wx * d; p.ry += p.wy * d; p.rz += p.wz * d;
    if ((p.ft -= d) < 0) { p.ft = 0.15; p.f = surfY(p.x, p.z); } const g = GH(p.x, p.z) + p.f + p.sy * 0.4 + 0.004;
    if (p.y < g) {
      p.y = g; const hit = -p.vy; p.vy = hit > 0.9 ? hit * 0.3 : 0; const f = hit > 0.9 ? 0.6 : Math.exp(-7 * d); p.vx *= f; p.vz *= f; p.wx *= 0.5; p.wz *= 0.5; p.wy *= f;
      if (!p.vy) { const c = Math.min(1, d * 14); p.rx += (Math.round(p.rx / Math.PI) * Math.PI - p.rx) * c; p.rz += (Math.round(p.rz / Math.PI) * Math.PI - p.rz) * c; }          // (it ends up lying flat)
    }
    if (p.t > 9 || (!p.vy && p.t > 0.5 && Math.hypot(p.vx, p.vz) < 0.05 && p.y <= g + 0.001)) { p.on = false; P.live[k] = P.live[P.live.length - 1]; P.live.pop(); p.rx = Math.round(p.rx / Math.PI) * Math.PI; p.rz = Math.round(p.rz / Math.PI) * Math.PI; p.y = g; }
    P.im.setMatrixAt(i, _imM.compose(_imP.set(p.x, p.y, p.z), _imQ.setFromEuler(_imE.set(p.rx, p.ry, p.rz)), _imS.set(p.sx, p.sy, p.sz)));
  }
  P.im.instanceMatrix.needsUpdate = true;
}
const shardK = () => (quality === 'low' ? 0.4 : quality === 'med' ? 0.7 : 1);
function glassBurst(x, y, z, vx, vz, n) {
  for (let i = Math.round(n * shardK()); i > 0; i--) { const big = Math.random() < 0.07, s = big ? 0.018 + Math.random() * 0.022 : 0.006 + Math.random() * 0.009; throwShard(SHARDS.glass, x + rnd(0.35), y + rnd(0.2), z + rnd(0.35), vx * (0.3 + Math.random() * 0.8) + rnd(2.6), 0.4 + Math.random() * 3.2, vz * (0.3 + Math.random() * 0.8) + rnd(2.6), s, big ? 0.006 : s * 0.8, s * (0.7 + Math.random() * 0.6), [1, 1, 1]); }
}
// (play.js. at: [x, height above the ground, z], mats: what broke)
function spawnDebris(at, vel, n, mats, glass) {
  if (glass) return glassBurst(at[0], at[1], at[2], vel[0], vel[1], n * 6);
  for (let k = Math.round(n * shardK()); k > 0; k--) { const c = mats[k % mats.length], q = c.color || c, s = 0.018 + Math.random() ** 2 * 0.075, col = c.color ? [q.r, q.g, q.b] : q; throwShard(SHARDS.bits[k % 3], at[0] + rnd(0.3), at[1] + Math.random() * 0.3, at[2] + rnd(0.3), vel[0] + rnd(3.2), 1 + Math.random() * 3.4, vel[1] + rnd(3.2), s * (0.7 + Math.random() * 0.8), s * 0.5, s, col); }
}
// a car takes a knock (cars.js). i: front, back, right, left
function carBits(u, i, hard) {
  if (!(hard > 5) || camera.position.y < -400) return; const p = u.g.position, D = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); if (D > 90 || simTime - (u.bitT || -9) < 0.35) return; u.bitT = simTime;
  const yaw = u.player ? DRIVE.yaw : u.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), L = (u.T.L || 4.4) * 0.49, W = (u.T.W || 1.8) * 0.48, a = i === 0 ? L : i === 1 ? -L : rnd(L * 0.4), b = i === 2 ? W : i === 3 ? -W : rnd(W * 0.7), x = p.x + fx * a + fz * b, z = p.z + fz * a - fx * b, y = u.y || 0, c = u.g.userData.car.a, v = (u.v || 0) * 0.35, ox = (i < 2 ? fx * Math.sign(a) : fz * Math.sign(b)) * 1.6 + fx * v, oz = (i < 2 ? fz * Math.sign(a) : -fx * Math.sign(b)) * 1.6 + fz * v, k = Math.min(1.6, hard / 11);
  spawnDebris([x, y + 0.45, z], [ox, oz], 5 + 9 * k, [[c[0], c[1], c[2]], [0.03, 0.03, 0.032], [0.045, 0.045, 0.05]]);
  if (i < 2) spawnDebris([x, y + 0.6, z], [ox, oz], 3 + 4 * k, i ? [[0.42, 0.015, 0.012], [0.4, 0.02, 0.015]] : [[0.75, 0.78, 0.8], [0.75, 0.32, 0.04]]);          // (what's left of the lamps)
  glassBurst(x, y + (i < 2 ? 0.62 : 1.05), z, ox, oz, (i < 2 ? 34 : 70) * k);
}

// ---------------------------------------------------------------- paper
const SHEETS = (() => {
  const g = new THREE.PlaneGeometry(0.3, 0.4, 4, 3).rotateX(-Math.PI / 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, 0.05 * Math.sin(x * 9 + z * 5) + 0.35 * x * z); } g.computeVertexNormals();
  const cv = document.createElement('canvas'); cv.width = 96; cv.height = 128; const q = cv.getContext('2d'), r = mulberry(77); q.fillStyle = '#e4e1d8'; q.fillRect(0, 0, 96, 128); q.fillStyle = '#3c3a38'; q.fillRect(8, 7, 80, 9); q.globalAlpha = 0.55; q.fillRect(8, 22, 38, 30);
  q.globalAlpha = 0.42; for (const [x, y0, w] of [[8, 57, 24], [36, 57, 24], [64, 22, 24], [50, 22, 10]]) for (let y = y0; y < 122; y += 3) q.fillRect(x, y, w * (r() < 0.15 ? 0.5 : 0.92 + r() * 0.08), 1.3);
  const map = new THREE.CanvasTexture(cv); map.encoding = THREE.sRGBEncoding; const P = shardPool(g, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 }), 90, true); P.drift = 5; return P;
})();
function throwSheet(x, y, z, vx, vy, vz, size, col, life) {
  const P = SHEETS, i = P.next, p = P.a[i]; P.next = (i + 1) % P.N; P.im.count = Math.max(P.im.count, i + 1); if (!p.on) P.live.push(i);
  Object.assign(p, { on: true, x, y: y + GH(x, z), z, vx, vy, vz, s: size, t: 0, life, rx: Math.random() * 6, ry: Math.random() * 6, rz: 0, h: Math.random() * 100, lie: 0, f: surfY(x, z), ft: Math.random() * 0.2 }); P.im.setColorAt(i, _imC.setRGB(col[0], col[1], col[2])); P.im.instanceColor.needsUpdate = true;
}
function sheetStep(d) {
  const P = SHEETS, W = FLW.wind.value, wx = W.x * W.z * 3.2, wz = W.y * W.z * 3.2, wet = WX.wet > 0.4;
  // one on its own now and then, down the street from you
  if (state === 'play' && quality !== 'low' && !mapOpen && camera.position.y > -400 && !wet && (P.drift -= d) < 0) {
    P.drift = (cityKey === 'nyc' || cityKey === 'la' || cityKey === 'vegas' ? 5 : 12) * (0.6 + Math.random()); const a = Math.atan2(wx, wz), r = 9 + Math.random() * 16, x = S.x - Math.sin(a) * r + rnd(9) + Math.sin(S.psi) * Math.abs(S.v) * 1.6, z = S.z - Math.cos(a) * r + rnd(9) + Math.cos(S.psi) * Math.abs(S.v) * 1.6;
    if (P.live.length < 14 && buildingAt(x, z, 0.5) < 0) { const w = Math.random(); throwSheet(x, 0.1, z, wx, 0.8, wz, w < 0.5 ? 0.9 : 0.42, w < 0.5 ? [0.95, 0.94, 0.9] : w < 0.75 ? [0.62, 0.45, 0.3] : [1, 1, 1], 16); }
  }
  if (!P.live.length) return;
  for (let k = P.live.length - 1; k >= 0; k--) {
    const i = P.live[k], p = P.a[i]; p.t += d; if ((p.ft -= d) < 0) { p.ft = 0.2; p.f = surfY(p.x, p.z); } const g = GH(p.x, p.z) + p.f + 0.022, up = p.y - g, gust = Math.max(0, Math.sin(PART.t * 0.7 + p.x * 0.11 + p.z * 0.07)) ** 3 * (wet ? 0 : 1);
    if (up > 0.02 || p.vy > 0) {
      const f = Math.exp(-2.3 * d), t = PART.t * 3.1 + p.h; p.vx = wx + (p.vx - wx) * f; p.vz = wz + (p.vz - wz) * f; p.vy = -0.95 + (p.vy + 0.95) * f + gust * 2.2 * d; p.x += (p.vx + Math.sin(t) * 0.7) * d; p.z += (p.vz + Math.cos(t * 0.83) * 0.7) * d; p.y += p.vy * d; p.rx += Math.sin(t) * 5 * d; p.rz += Math.cos(t * 0.8) * 5 * d; p.ry += 1.4 * d; p.lie = 0;
      if (buildingAt(p.x, p.z, 0.1) >= 0) { p.x -= p.vx * d * 1.4; p.z -= p.vz * d * 1.4; p.vx *= -0.2; p.vz *= -0.2; }
    }
    if (p.y <= g) { p.y = g; const c = Math.min(1, d * 9); p.vy = 0; p.rx += (Math.round(p.rx / Math.PI) * Math.PI - p.rx) * c; p.rz += (Math.round(p.rz / Math.PI) * Math.PI - p.rz) * c; p.x += wx * gust * 0.55 * d; p.z += wz * gust * 0.55 * d; p.lie += d; if (gust > 0.75 && Math.random() < d * 0.8) p.vy = 0.7 + Math.random() * 1.1; }
    const end = p.life - p.t, s = p.s * clamp(end * 1.5, 0, 1); if (end <= 0) { p.on = false; P.live[k] = P.live[P.live.length - 1]; P.live.pop(); }
    P.im.setMatrixAt(i, _imM.compose(_imP.set(p.x, p.y, p.z), _imQ.setFromEuler(_imE.set(p.rx, p.ry, p.rz)), _imS.set(s, s, s)));
  }
  P.im.instanceMatrix.needsUpdate = true;
}
// what falls out of something you've knocked over (street.js)
const RUBBISH = [[1, 1, 1], [0.6, 0.43, 0.28], [0.85, 0.2, 0.16], [0.95, 0.94, 0.9], [0.25, 0.42, 0.7]];
function knockBits(kind, x, y, z, vx, vz) {
  const k = shardK();
  if (/^news/.test(kind)) for (let i = 18 * k; i > 0; i--) throwSheet(x + rnd(0.2), y + 0.4 + Math.random() * 0.6, z + rnd(0.2), vx * Math.random() * 0.7 + rnd(1.6), 1.2 + Math.random() * 3.4, vz * Math.random() * 0.7 + rnd(1.6), 0.95, [0.95, 0.94, 0.9], 14 + Math.random() * 14);
  else if (/^(can|bin|bag|box)/.test(kind)) {
    for (let i = 8 * k; i > 0; i--) throwSheet(x + rnd(0.2), y + 0.3 + Math.random() * 0.5, z + rnd(0.2), vx * Math.random() * 0.6 + rnd(1.2), 1 + Math.random() * 2.6, vz * Math.random() * 0.6 + rnd(1.2), 0.3 + Math.random() * 0.35, RUBBISH[Math.floor(Math.random() * 5)], 16 + Math.random() * 12);
    spawnDebris([x, y + 0.4, z], [vx * 0.4, vz * 0.4], 9, RUBBISH);
  } else if (/^meter/.test(kind)) { spawnSparks(x, y + 0.2, z, vx * 0.4, vz * 0.4, 7); for (let i = 26 * k; i > 0; i--) throwShard(SHARDS.bits[2], x + rnd(0.1), y + 1, z + rnd(0.1), vx * Math.random() * 0.6 + rnd(1.4), Math.random() * 2.4, vz * Math.random() * 0.6 + rnd(1.4), 0.011, 0.005, 0.011, Math.random() < 0.3 ? [0.45, 0.24, 0.1] : [0.55, 0.56, 0.58]); }
}

// ---------------------------------------------------------------- marks on the ground
const MARKS = (() => {
  const tex = (f) => { const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const q = c.getContext('2d'), I = q.createImageData(n, n), r = mulberry(9), W = Array.from({ length: 9 }, () => [r() * TAU, r()]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + 0.5) / n * 2 - 1, v = (y + 0.5) / n * 2 - 1, a = Math.atan2(v, u); let e = 0; W.forEach(([p, w], i) => { e += Math.sin(a * (i + 2) + p) * w / (i + 2); }); const o = (y * n + x) * 4, k = clamp(f(Math.hypot(u, v), e, r()), 0, 1) * 255; I.data[o] = I.data[o + 1] = I.data[o + 2] = k; I.data[o + 3] = 255; } q.putImageData(I, 0, 0); return new THREE.CanvasTexture(c); };
  const pool = (o, map, N) => { const g = new THREE.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ ...o, alphaMap: map, transparent: true, depthWrite: false, }), N);
    drawNearer(m.material, 0.993);
    m.setMatrixAt(0, _imM.makeScale(0, 0, 0)); m.count = 1; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; m.userData.baked = true; scene.add(m); return { im: m, N, next: 0 }; };
  return { scorch: pool({ color: '#0a0908', roughness: 1, opacity: 0.86 }, tex((r, e, n) => 1.15 * (1 - smooth(0.4, 0.78 + e * 0.2, r)) * (0.8 + 0.2 * n) + (r < 0.95 ? Math.max(0, e - 0.1) * (1 - r) * 0.9 : 0)), 14), wet: pool({ color: '#0b0d0f', roughness: 0.05, metalness: 0, opacity: 0.6, envMapIntensity: 1.3 }, tex((r, e) => 1 - smooth(0.66 + e * 0.2, 0.74 + e * 0.2, r)), 10) };
})();
const _imU = new THREE.Vector3();
function markSet(P, i, x, z, size, yaw, up = 0) {
  const e = Math.max(0.4, size * 0.3); _imU.set(GH(x - e, z) - GH(x + e, z), 2 * e, GH(x, z - e) - GH(x, z + e)).normalize(); _imQ.setFromUnitVectors(Yv, _imU).multiply(new THREE.Quaternion().setFromAxisAngle(Yv, yaw));
  P.im.setMatrixAt(i, _imM.compose(_imP.set(x, GH(x, z) + 0.018 + up, z), _imQ, _imS.set(size, 1, size))); P.im.count = Math.max(P.im.count, i + 1); P.im.instanceMatrix.needsUpdate = true;
}
function markAdd(P, x, z, size, yaw, up = surfY(x, z)) { const i = P.next; P.next = (i + 1) % P.N; markSet(P, i, x, z, size, yaw, up); return i; }

// ---------------------------------------------------------------- water
// something goes into the water. n: how much of a splash (120 is a motorcycle at speed)
function spawnSplash(x, z, n) {
  const s = Math.sqrt(n / 120), K = EFX_Q[quality] || 1, W = [0.62, 0.69, 0.73];
  for (let i = Math.round(420 * s * s * K); i > 0; i--) { const a = Math.random() * TAU, o = (1.2 + Math.random() * 2.6) * s, v = (2.2 + Math.random() * 4.6) * s; flingBit(x + Math.cos(a) * 0.5 * s, 0.08, z + Math.sin(a) * 0.5 * s, Math.cos(a) * o, v, Math.sin(a) * o, 0.004 + Math.random() ** 3 * 0.017, W); }          // the crown
  for (let i = Math.round(200 * s * s * K); i > 0; i--) flingBit(x + rnd(0.25 * s), 0.05, z + rnd(0.25 * s), rnd(0.8), (4 + Math.random() * 4.5) * s, rnd(0.8), 0.005 + Math.random() ** 3 * 0.02, W, -0.22 - Math.random() * 0.15);          // then the jet where it closes up
  for (let i = Math.round(20 * s * K); i > 0; i--) { const a = Math.random() * TAU, o = 1 + Math.random() * 2; puffSpray(x + Math.cos(a) * 0.5 * s, 0.25, z + Math.sin(a) * 0.5 * s, Math.cos(a) * o * s, (1.8 + Math.random() * 3.2) * s, Math.sin(a) * o * s, 1.35 * s, 0.17); }
  for (let i = 0; i < 5; i++) emit(7.6 - i * 0.07, x + rnd(0.1), 0.05, z + rnd(0.1), 0, 0, 0, 1.6 + i * 0.35, 0.3 * s, (2.4 + i * 1.1) * s, 0.95, 1, 1.02, 1, -i * 0.24);
}
const JETS = { list: [], near: 0 };
// hit hard enough, a hydrant comes off its pipe (play.js, drive.js). It's no longer in anyone's way after that
function hydrantHit(x, z, fx, fz, v) {
  if (Math.abs(v) < 6 || !FITS.got) return; let best = null, bd = 3.4;
  for (const t of tiles.values()) if (t.street) for (const f of t.street) if (f[0].startsWith('hydrant')) { const D = Math.hypot(f[1] - x, f[3] - z); if (D < bd) { bd = D; best = [t, f]; } }
  if (!best) return; const [t, f] = best, o = t.obs ? t.obs.findIndex((q) => q[3] === 'Hit a hydrant' && Math.abs(q[0] - f[1]) < 0.05 && Math.abs(q[1] - f[3]) < 0.05) : -1; if (o >= 0) t.obs.splice(o, 1);
  flingPiece(f, t.street, v * 0.6, fx, fz, rnd(0.3), 1.4); sfx.splash(); if (JETS.list.length > 2) JETS.list.shift(); JETS.list.push({ x: f[1], z: f[3], y: CURB, t: 0, m: markAdd(MARKS.wet, f[1], f[3], 0.5, 0, CURB) });
}
const JET_LIFE = 34;
function jetsFrame(d) {
  const J = JETS; J.near = 0; if (!J.list.length) return; const K = EFX_Q[quality] || 1, W = FLW.wind.value, wx = W.x * W.z, wz = W.y * W.z;
  for (let j = J.list.length - 1; j >= 0; j--) {
    const h = J.list[j]; h.t += d; if (h.t > JET_LIFE) { J.list.splice(j, 1); continue; } const D = Math.hypot(h.x - camera.position.x, h.z - camera.position.z); if (D > 160 || camera.position.y < -400) continue;
    const s = smooth(0, 0.25, h.t) * (0.16 + 0.84 * smooth(JET_LIFE, JET_LIFE - 12, h.t)) * (0.93 + 0.07 * Math.sin(h.t * 9)); J.near = Math.max(J.near, s * clamp(1 - D / 60, 0, 1));
    markSet(MARKS.wet, h.m, h.x, h.z, Math.min(5, 0.5 + h.t * 0.8), h.m, CURB); const V = 10.2 * Math.sqrt(s);
    for (let i = efxRoll(620 * K * d); i > 0; i--) { const a = Math.random() * TAU, o = Math.random() * 0.75 * s, q = 0.72 + Math.random() * 0.28; flingBit(h.x + Math.cos(a) * 0.05, h.y + 0.12, h.z + Math.sin(a) * 0.05, Math.cos(a) * o + wx * 0.7, V * q, Math.sin(a) * o + wz * 0.7, 0.0035 + Math.random() ** 3 * 0.013, [0.66, 0.73, 0.77], Math.random() * d); }
    for (let i = efxRoll(26 * K * d); i > 0; i--) puffSpray(h.x + rnd(0.05), h.y + 0.25, h.z + rnd(0.05), rnd(0.45) + wx * 0.5, V * (0.7 + Math.random() * 0.4), rnd(0.45) + wz * 0.5, 0.85, 0.27);
    const reach = V * V / 9.8 * 0.13 + 0.4; for (let i = efxRoll(70 * K * d); i > 0; i--) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (reach + 0.6), x = h.x + Math.cos(a) * r + wx * 0.9, z = h.z + Math.sin(a) * r + wz * 0.9, y = surfY(x, z) + 0.012; emit(8.7, x, y, z, 0, 0, 0, 0.15, 0.02, 0.05, 1, 1.03, 1.06, 1); if (i & 1) emit(7.4, x, y, z, 0, 0, 0, 0.5, 0.03, 0.26, 1, 1.03, 1.06, 1); }
  }
}

// ---------------------------------------------------------------- explosions
// a flash, a fireball that burns down to black smoke, sparks, burning pieces trailing smoke, dust along the ground and a
// scorched patch. s = 1 is about 12 m across
function gpuBlast(x, y, z, s = 1, vx = 0, vy = 0, vz = 0) {
  const K = EFX_Q[quality] || 1, low = y < 6; emit(3, x, y, z, vx, vy, vz, 0.2, 18 * s, 30 * s, 3.4, 2.3, 1.3, 1); emit(3, x, y + s, z, vx, vy, vz, 1.5, 13 * s, 17 * s, 0.85, 0.36, 0.1, 1);
  for (let k = 0; k < 56; k++) { const a = Math.random() * TAU, e = Math.acos(rnd(1)), v = (4 + Math.random() * 19) * s, sx = Math.sin(e) * Math.cos(a), sy = low ? Math.abs(Math.cos(e)) : Math.cos(e), sz = Math.sin(e) * Math.sin(a);
    emit(1, x + sx * 1.3 * s, y + sy * 1.3 * s, z + sz * 1.3 * s, vx + sx * v, vy + sy * v + 2.4 * s, vz + sz * v, 0.9 + Math.random() * 1.7, (1 + Math.random() * 1.2) * s, (2.6 + Math.random() * 4) * s, 1, 1, 1, 2.6, -Math.random() * 0.1); }
  for (let k = 0; k < 30; k++) { const c = 0.022 + Math.random() * 0.035; emit(0, x + rnd(2.6 * s), y + Math.random() * 2.5 * s, z + rnd(2.6 * s), vx * 0.7 + rnd(5 * s), vy * 0.7 + 3 + Math.random() * 6 * s, vz * 0.7 + rnd(5 * s), 4.5 + Math.random() * 4.5, 1.6 * s, (5 + Math.random() * 5.5) * s, c, c, c * 1.05, 0.9, -0.2 - Math.random() * 0.8); }
  for (let k = Math.round(150 * K); k > 0; k--) { const v = (10 + Math.random() ** 2 * 62) * Math.sqrt(s), a = Math.random() * TAU, u = low ? Math.random() : rnd(1), q = Math.sqrt(1 - u * u); emit(low ? 2.5 : 2, x, y, z, vx + q * Math.cos(a) * v, vy + u * v + 3, vz + q * Math.sin(a) * v, 0.6 + Math.random() * 1.9, 0.02 * s + Math.random() * 0.02, low ? Math.max(0.05, y) : 0.01, 4, 2, 0.6, 0.8); }
  // burning pieces: each one's whole flight is written down now, smoke and flame born along it as it passes
  for (let k = Math.round(9 * K); k > 0; k--) { const a = Math.random() * TAU, h = (5 + Math.random() * 11) * Math.sqrt(s), up = (6 + Math.random() * 11) * Math.sqrt(s), dx = Math.cos(a) * h, dz = Math.sin(a) * h, T = low ? (up + Math.sqrt(up * up + 19.6 * y)) / 9.8 : 2; const g0 = GH(x, z);
    for (let t = 0.05; t < T; t += 0.05) { const px = x + (vx + dx) * t, pz = z + (vz + dz) * t, py = y + up * t - 4.9 * t * t + g0 - GH(px, pz), f = 1 - t / T, c = 0.03 + Math.random() * 0.03; emit(0, px, py, pz, rnd(0.4), 0.3, rnd(0.4), 0.9 + Math.random() * 1.3, 0.16 * s, (0.6 + Math.random() * 0.6) * s, c, c, c, 1, -t); emit(1, px, py, pz, dx * 0.4, (up - 9.8 * t) * 0.4, dz * 0.4, 0.22 + 0.2 * f, 0.26 * s, 0.12 * s, 1, 1, 1, 1, -t); } }
  if (!low) return;
  markAdd(MARKS.scorch, x, z, (7.5 + Math.random() * 2) * s, Math.random() * TAU);
  for (let k = Math.round(34 * K); k > 0; k--) { const a = Math.random() * TAU, v = (13 + Math.random() * 9) * s; puffDust(x + Math.cos(a) * s, 0.3, z + Math.sin(a) * s, Math.cos(a) * v, 0.5 + Math.random(), Math.sin(a) * v, 3.2 * s, 0.24, EARTH.pave); }
  for (let k = Math.round(46 * K); k > 0; k--) { const a = Math.random() * TAU, v = (3 + Math.random() * 13) * s, q = 0.03 + Math.random() ** 2 * 0.17; throwShard(SHARDS.bits[k % 3], x + rnd(s), y + Math.random(), z + rnd(s), Math.cos(a) * v, 4 + Math.random() * 11 * s, Math.sin(a) * v, q, q * 0.5, q * (0.6 + Math.random() * 0.8), [0.03, 0.028, 0.027]); }
}

// ---------------------------------------------------------------- once a frame (play.js)
// the lamps on the roadwork boards blink after dark
const BLINK = { t: 0, list: [] };
function blinkFrame(d) {
  const B = BLINK, L = neonLit(); if (L < 0.15 || quality === 'low' || camera.position.y < -400) return; const cam = camera.position;
  if ((B.t -= d) < 0) { B.t = 0.6; B.list.length = 0; for (const t of tiles.values()) if (t.street) for (const f of t.street) if (f[0].startsWith('barricade') && Math.hypot(f[1] - cam.x, f[3] - cam.z) < 110) B.list.push(f); }
  for (const f of B.list) { const G = FITS.got[f[0]]; if (!G) continue; const ph = (PART.t / 1.15 + hash2(Math.round(f[1]), Math.round(f[3]), 9)) % 1; if (ph >= d / 1.15) continue;
    const D = Math.hypot(cam.x - f[1], cam.z - f[3]) || 1, tx = (cam.x - f[1]) / D * 0.16, tz = (cam.z - f[3]) / D * 0.16;          // (just in front of the lamp, from where you are)
    for (const s of [-1, 1]) for (const [r, k] of [[0.26, 1.5], [0.11, 4]]) emit(3, f[1] + tx + Math.cos(f[4]) * s * G.size[0] * 0.27, f[2] + G.size[1] * 0.93, f[3] + tz - Math.sin(f[4]) * s * G.size[0] * 0.27, 0, 0, 0, 0.55, r, r * 0.9, k * L, 0.45 * k * L, 0.06 * k * L, 1); }
}
function impactsFrame(d) { blinkFrame(d); shardStep(SHARDS.glass, d); for (const P of SHARDS.bits) shardStep(P, d); sheetStep(d); jetsFrame(d); }
function impactsClear() {
  _imM.makeScale(0, 0, 0); for (const P of [SHARDS.glass, ...SHARDS.bits, SHEETS, MARKS.scorch, MARKS.wet]) { P.im.setMatrixAt(0, _imM); P.im.instanceMatrix.needsUpdate = true; P.im.count = 1; P.next = 0; if (P.a) { P.live.length = 0; for (const p of P.a) p.on = false; } }
  JETS.list.length = 0; JETS.near = 0;
}
