'use strict';
// Wheelie City — blood. Drops are real little drops: they fly, stretch with their speed, fall, and leave the mark a drop
// leaves. Marks and pools are thin wet film: dark, glossy, thicker in the middle, drying from the edges to a dull brown.
// Everything is lit by the scene like any other surface, and it's all three draw calls.

const BLOOD_LIFE = 45;                      // seconds before a mark starts to dry away
const BLOOD = (() => {
  // sixteen marks drawn once into a height map: a body, fingers thrown out along +x, and satellites. White is thick.
  const S = 512, C = S / 4, h = new Float32Array(S * S), R = mulberry(4711);
  for (let n = 0; n < 16; n++) {
    const ox = (n % 4) * C, oy = (n >> 2) * C, B = [], cast = n % 4, main = n < 12 ? 1 : 0.35;
    const add = (x, y, r, k = 1) => { if (Math.hypot(x, y) + r < 0.94) B.push([x, y, r, k]); };
    for (let i = 0; i < 9; i++) { const a = R() * TAU, d = R() * 0.17 * main; add(Math.cos(a) * d - cast * 0.09, Math.sin(a) * d, (0.13 + R() * 0.13) * main); }
    // rays: a run of shrinking beads, longer the harder it was thrown
    for (let i = 0; i < 9 + cast * 3; i++) { const a = (R() - 0.5) * (cast ? 2.4 / cast : TAU), len = 0.3 + R() * (0.28 + cast * 0.12); for (let t = 0.2; t < len; t += 0.035) add(Math.cos(a) * t - cast * 0.09, Math.sin(a) * t, (0.055 * (1 - t / len) + 0.014) * (0.8 + R() * 0.4)); if (R() < 0.7) add(Math.cos(a) * (len + 0.05), Math.sin(a) * (len + 0.05), 0.018 + R() * 0.028); }
    for (let i = 0; i < 26; i++) { const a = R() * TAU, d = 0.35 + R() * 0.55; add(Math.cos(a) * d, Math.sin(a) * d, 0.007 + R() * R() * 0.03); }
    for (const [x, y, r, k] of B) { const cx = ox + (x * 0.5 + 0.5) * C, cy = oy + (y * 0.5 + 0.5) * C, pr = r * C * 0.5, q = Math.ceil(pr * 1.7); for (let j = Math.max(oy, cy - q | 0); j <= Math.min(oy + C - 1, cy + q); j++) for (let i = Math.max(ox, cx - q | 0); i <= Math.min(ox + C - 1, cx + q); i++) { const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / (pr * pr); if (d2 < 2.9) h[j * S + i] += k * (1 - d2 / 2.9) ** 2 * 1.25; } }
  }
  const px = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { const v = Math.min(255, h[i] * 150); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
  const tex = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;

  // the film: how thick it is here decides its colour, its edge and its shape; aB = [cell (or -1 for a pool), age 0..1, spread, seed]
  const film = (pool) => {
    const m = quality === 'low' ? new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, depthWrite: false }) : new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0.9 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.bT = { value: tex }; sh.uniforms.bN = { value: detailTex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; varying vec4 vB; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vQ = position.xz;')
        .replace('#include <logdepthbuf_vertex>', '#include <logdepthbuf_vertex>\n#ifdef USE_LOGDEPTHBUF_EXT\nvFragDepth *= 0.9975;\n#endif');
      const thick = pool ? 'float bH(vec2 p) { float n = texture2D(bN, p * 0.21 + vB.w).g * 0.62 + texture2D(bN, p * 0.7 + vB.w * 3.0).g * 0.38; float e = vB.z * (0.62 + n * 0.62) - length(p); return smoothstep(0.0, 0.2, e) * 0.85 + smoothstep(0.1, 0.8, e) * 0.35; }'
        : 'float bH(vec2 p) { vec2 c = vec2(mod(vB.x, 4.0), floor(vB.x / 4.0)); return texture2D(bT, (c + clamp(p * 0.5 + 0.5, 0.01, 0.99)) * 0.25).r * 1.7; }';
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vB; varying vec2 vQ; uniform sampler2D bT, bN;\n' + thick + '\nfloat bD, bDry;')
        .replace('#include <map_fragment>', `bD = bH(vQ); bDry = clamp(vB.y * 1.5 - bD * 0.45, 0.0, 1.0);
          float bA = smoothstep(0.16, 0.36, bD) * (1.0 - smoothstep(0.86, 1.0, vB.y)); if (bA < 0.01) discard;
          // thin film lets the ground through and looks redder; deep blood is nearly black; dry blood is brown
          vec3 wet = mix(vec3(0.21, 0.006, 0.005), vec3(0.045, 0.001, 0.0015), smoothstep(0.3, 1.0, bD)), dry = mix(vec3(0.075, 0.014, 0.008), vec3(0.028, 0.006, 0.004), smoothstep(0.25, 0.9, bD));
          diffuseColor.rgb = mix(wet, dry, bDry); diffuseColor.a = bA * mix(0.8, 0.97, smoothstep(0.3, 0.8, bD));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.13, 0.82, bDry);')
        // (its surface is domed at the edge, so it catches a bright rim of sky)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float a = bH(vQ + vec2(0.02, 0.0)), b = bH(vQ + vec2(0.0, 0.02)); vec2 g = (vec2(a, b) - bD) * -5.0 * (1.0 - bDry * 0.7); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 ux = dFdx(vQ), uy = dFdy(vQ); float dt = ux.x * uy.y - ux.y * uy.x; if (abs(dt) > 1e-12) { vec3 T = normalize((sx * uy.y - sy * ux.y) / dt), Bt = normalize((sy * ux.x - sx * uy.x) / dt); normal = normalize(normal + T * g.x * 0.5 + Bt * g.y * 0.5); } }');
    };
    m.customProgramCacheKey = () => 'blood' + (pool ? 'pool' : 'mark'); return m;
  };
  const layer = (N, pool) => {
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); geo.setAttribute('aB', a); a.setUsage(THREE.DynamicDrawUsage);
    const im = new THREE.InstancedMesh(geo, film(pool), N); im.count = 0; im.frustumCulled = false; im.renderOrder = 1; im.userData.baked = true; im.receiveShadow = true; scene.add(im);
    return { im, a, N, next: 0, born: new Float64Array(N), dead: new Uint8Array(N) };
  };
  // drops in the air: little ellipsoids that reach along the way they fly
  const ND = 700, dm = quality === 'low' ? new THREE.MeshLambertMaterial({ color: '#4a0503' }) : new THREE.MeshStandardMaterial({ color: '#4a0503', roughness: 0.12, envMapIntensity: 1 });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), dm, ND); drops.count = 0; drops.frustumCulled = false; drops.userData.baked = true; scene.add(drops);
  return { marks: layer(700, false), pools: layer(24, true), drops, D: [], ND, tick: 0 };
})();
const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bq2 = new THREE.Quaternion(), _bv = new THREE.Vector3(), _bs = new THREE.Vector3(), _bz = new THREE.Vector3(0, 0, 1);
const bloodGround = (x, y, z) => y + (y > -400 ? GH(x, z) : 0);
// lie flat on the ground, along the slope, turned to yaw
function bloodLay(L, i, x, y, z, yaw, sx, sz) {
  const out = y > -400, e = 0.4; _bv.set(out ? GH(x - e, z) - GH(x + e, z) : 0, 2 * e, out ? GH(x, z - e) - GH(x, z + e) : 0).normalize();
  _bq.setFromUnitVectors(THREE.Object3D.DefaultUp, _bv).multiply(_bq2.setFromAxisAngle(THREE.Object3D.DefaultUp, yaw));
  L.im.setMatrixAt(i, _bm.compose(_bv.set(x, bloodGround(x, y, z) + 0.012, z), _bq, _bs.set(sx, 1, sz))); L.im.instanceMatrix.needsUpdate = true; L.im.count = Math.max(L.im.count, i + 1);
}
// one drop's mark. dx, dz: the way it was flying (it stretches the mark that way)
function bloodSplat(x, y, z, size, dx = 0, dz = 0) {
  const L = BLOOD.marks, i = L.next; L.next = (i + 1) % L.N; const sp = Math.hypot(dx, dz), cast = Math.min(3, sp * 1.1 | 0), row = size > 0.12 ? Math.floor(Math.random() * 3) : Math.random() < 0.5 ? 3 : Math.floor(Math.random() * 3);
  bloodLay(L, i, x, y, z, sp > 0.3 ? Math.atan2(-dz, dx) : Math.random() * TAU, size * 1.5 * (1 + sp * 0.12), size * 1.5 * (0.85 + Math.random() * 0.3));
  L.a.setXYZW(i, row * 4 + cast, 0, 0, Math.random()); L.a.needsUpdate = true; L.born[i] = performance.now() / 1000; L.dead[i] = 0;
}
// a hit: a tight jet away from the attacker, a looser spray round it (y is about chest height; it lands on the floor below)
function spawnBlood(x, y, z, dx, dz, n) {
  const floor = y > -100 ? Math.max(0.0, y - 1.2) : y - 1.2;
  for (let k = 0; k < n * 1.6; k++) {
    if (BLOOD.D.length >= BLOOD.ND) BLOOD.D.shift(); const jet = Math.random() < 0.55, f = jet ? 1.6 + Math.random() * 3.6 : 0.5 + Math.random(), s = jet ? 0.7 : 1.7;
    BLOOD.D.push({ x: x + (Math.random() - 0.5) * 0.08, y: y + (Math.random() - 0.5) * 0.16, z: z + (Math.random() - 0.5) * 0.08, vx: dx * f + (Math.random() - 0.5) * s, vy: 0.2 + Math.random() * (jet ? 1.7 : 2.3), vz: dz * f + (Math.random() - 0.5) * s, r: 0.0035 + Math.random() ** 3 * 0.0125, floor, t: 0 });
  }
}
// a pool spreading under someone who's down
function bloodPool(x, y, z) {
  const L = BLOOD.pools, i = L.next; L.next = (i + 1) % L.N; const s = 0.95 + Math.random() * 0.4;
  bloodLay(L, i, x, y, z, Math.random() * TAU, s, s * (0.75 + Math.random() * 0.25)); L.a.setXYZW(i, -1, 0, 0.02, Math.random()); L.a.needsUpdate = true; L.born[i] = performance.now() / 1000; L.dead[i] = 0;
}
function bloodFrame(d) {
  const B = BLOOD, now = performance.now() / 1000; let k = 0;
  for (let i = B.D.length - 1; i >= 0; i--) {
    const p = B.D[i]; p.t += d; p.vy -= 9.8 * d; const drag = Math.exp(-d * 0.9); p.vx *= drag; p.vz *= drag; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d;
    if (p.y <= p.floor || p.t > 3) { if (p.t <= 3) bloodSplat(p.x, p.floor, p.z, 0.02 + p.r * (9 + Math.random() * 5), p.vx, p.vz); B.D.splice(i, 1); continue; }
    const v = Math.hypot(p.vx, p.vy, p.vz); _bv.set(p.vx, p.vy, p.vz).divideScalar(v || 1); _bq.setFromUnitVectors(_bz, _bv);
    B.drops.setMatrixAt(k++, _bm.compose(_bv.set(p.x, bloodGround(p.x, p.y, p.z), p.z), _bq, _bs.set(p.r, p.r, p.r * (1 + v * 0.9))));
  }
  B.drops.count = k; if (k) B.drops.instanceMatrix.needsUpdate = true;
  if ((B.tick -= d) > 0) return; B.tick = 0.1;
  for (const [L, pool] of [[B.marks, 0], [B.pools, 1]]) for (let i = 0; i < L.im.count; i++) { if (L.dead[i]) continue; const t = now - L.born[i], life = pool ? BLOOD_LIFE + 25 : BLOOD_LIFE; L.a.setY(i, Math.min(1, t / life)); if (pool) L.a.setZ(i, 0.12 + 0.82 * (1 - Math.exp(-t / 5))); if (t > life) L.dead[i] = 1; L.a.needsUpdate = true; }
}
// out of a building, or up to another floor: every room is built in the same spot, so what was spilt in this one goes with it
function bloodRoomClear() {
  const e = new Float32Array(16), B = BLOOD; B.D = B.D.filter((p) => p.y > -400);
  for (const L of [B.marks, B.pools]) for (let i = 0; i < L.im.count; i++) { if (L.im.instanceMatrix.array[i * 16 + 13] > -400) continue; for (let k = 0; k < 16; k++) L.im.instanceMatrix.array[i * 16 + k] = e[k]; L.im.instanceMatrix.needsUpdate = true; L.dead[i] = 1; L.a.setY(i, 1); L.a.needsUpdate = true; }
}
function bloodClear() { BLOOD.D.length = 0; BLOOD.drops.count = 0; for (const L of [BLOOD.marks, BLOOD.pools]) { L.im.count = 0; L.next = 0; } }
