'use strict';
// Wheelie City — the Talon fighter jet, its missiles and cannon, and the drones that come after you in it.
// One waits by the longest runway of every city that has an airport inside the map (or buy one: phone, Aircraft).
// Flying it is air.js's plane with more of everything; this file is the model, the afterburners, and the fight.

// ---------------------------------------------------------------- the paint: panels, rivets, streaks and scratches
// One height map drawn on a canvas gives the colour's dirt, the roughness and the normals, so they all agree.
let JET_TEX = null;
function jetTextures() {
  if (JET_TEX) return JET_TEX;
  const S = 1024, r = mulberry(77), mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = S; return [cv, cv.getContext('2d')]; };
  const [cc, c] = mk(), [cr, q] = mk(), [ch, h] = mk(), [cn, n] = mk();
  c.fillStyle = '#d6d5cf'; c.fillRect(0, 0, S, S); q.fillStyle = '#808080'; q.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  // panels: a grid split unevenly, each a shade off its neighbours
  const cells = []; const split = (x, y, w, hh, k) => { if (k <= 0 || (w < 120 && hh < 120)) { cells.push([x, y, w, hh]); return; } const t = 0.32 + r() * 0.36; if (w > hh) { const a = Math.round(w * t); split(x, y, a, hh, k - 1); split(x + a, y, w - a, hh, k - 1); } else { const a = Math.round(hh * t); split(x, y, w, a, k - 1); split(x, y + a, w, hh - a, k - 1); } };
  split(0, 0, S, S, 7);
  for (const [x, y, w, hh] of cells) {
    const k = r(); c.fillStyle = k < 0.5 ? `rgba(60,66,74,${0.03 + r() * 0.13})` : `rgba(255,255,250,${r() * 0.2})`; c.fillRect(x, y, w, hh);
    q.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.16})`; q.fillRect(x, y, w, hh);
    c.strokeStyle = 'rgba(28,30,34,.72)'; c.lineWidth = 1.6; c.strokeRect(x, y, w, hh); h.strokeStyle = '#202020'; h.lineWidth = 3; h.strokeRect(x, y, w, hh); q.strokeStyle = 'rgba(255,255,255,.6)'; q.lineWidth = 2; q.strokeRect(x, y, w, hh);
    for (let a = 8; a < w - 4; a += 13) for (const b of [6, hh - 6]) { c.fillStyle = 'rgba(30,32,36,.4)'; c.fillRect(x + a, y + b, 1.6, 1.6); h.fillStyle = '#b4b4b4'; h.fillRect(x + a, y + b, 2, 2); }
    if (r() < 0.16 && w > 60 && hh > 60) { c.fillStyle = 'rgba(40,44,50,.5)'; for (let k2 = 0; k2 < 5; k2++) { c.fillRect(x + w * 0.3, y + hh * 0.35 + k2 * 6, w * 0.35, 3); h.fillStyle = '#303030'; h.fillRect(x + w * 0.3, y + hh * 0.35 + k2 * 6, w * 0.35, 3); } }
  }
  // soot and oil dragged back by the airflow, then scratches down to bare metal
  for (let i = 0; i < 130; i++) { const x = r() * S, y = r() * S, L = 30 + r() * 160, g = c.createLinearGradient(x, y, x, y + L); g.addColorStop(0, `rgba(44,38,32,${0.1 + r() * 0.24})`); g.addColorStop(1, 'rgba(44,38,32,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + r() * 8, L); }
  for (let i = 0; i < 420; i++) { const x = r() * S, y = r() * S, a = (r() - 0.5) * 1.1 + Math.PI / 2, L = 6 + r() * r() * 90; for (const [g, st, w] of [[c, `rgba(${r() < 0.6 ? '92,94,98' : '245,245,240'},${0.25 + r() * 0.5})`, 0.6 + r()], [q, 'rgba(0,0,0,.6)', 1.4], [h, 'rgba(60,60,60,.7)', 1.2]]) { g.strokeStyle = st; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); } }
  const H = h.getImageData(0, 0, S, S).data, out = n.createImageData(S, S), at = (x, y) => H[(((y + S) % S) * S + (x + S) % S) * 4];
  for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o += 4) { const dx = (at(x - 1, y) - at(x + 1, y)) / 90, dy = (at(x, y + 1) - at(x, y - 1)) / 90, l = Math.hypot(dx, dy, 1); out.data[o] = (dx / l * 0.5 + 0.5) * 255; out.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[o + 3] = 255; }
  n.putImageData(out, 0, 0);
  const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t; };
  return (JET_TEX = { map: T(cc, true), roughnessMap: T(cr), normalMap: T(cn) });
}
const JET_MAT = {};
function jetMats() {
  if (JET_MAT.body) return JET_MAT;
  const t = jetTextures(), low = quality === 'low', P = (color, x = {}) => low ? new THREE.MeshLambertMaterial({ map: t.map, color }) : new THREE.MeshStandardMaterial({ ...t, color, roughness: 0.78, metalness: 0.28, normalScale: new THREE.Vector2(1, 1), envMapIntensity: 0.7, side: THREE.DoubleSide, ...x });
  JET_MAT.body = P('#c4c3bc'); JET_MAT.stripe = P('#e8561c'); JET_MAT.dark = P('#5a5d62', { metalness: 0.6 });
  JET_MAT.burnt = P('#8a7462', { metalness: 0.92, roughness: 0.62, side: THREE.DoubleSide });
  JET_MAT.glass = new THREE.MeshPhysicalMaterial({ color: '#171309', roughness: 0.06, metalness: 0.75, clearcoat: 1, envMapIntensity: 1.6 });
  JET_MAT.hot = new THREE.MeshBasicMaterial({ color: '#ff7a30', toneMapped: false });
  JET_MAT.missile = new THREE.MeshStandardMaterial({ color: '#e4e4e0', roughness: 0.45, metalness: 0.2 });
  JET_MAT.drone = new THREE.MeshStandardMaterial({ color: '#15161a', roughness: 0.38, metalness: 0.7, side: THREE.DoubleSide, flatShading: true });
  JET_MAT.eye = new THREE.MeshBasicMaterial({ color: '#ff2a14', toneMapped: false }); JET_MAT.eye.color.multiplyScalar(2.4);
  // afterburner: a cone of hot gas, brightest at the nozzle, with shock diamonds running down it
  JET_MAT.flame = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uK: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; varying float vF; void main() { vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(mv.xyz))); gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float uT, uK; varying vec2 vU; varying float vF; void main() {\n#include <logdepthbuf_fragment>\n  float x = clamp(1.0 - vU.y, 0.0, 1.0), d = 0.72 + 0.28 * sin(x * 34.0 - uT * 40.0) + 0.16 * sin(uT * 91.0 + vU.x * 12.0);\n  float a = pow(1.0 - x, 1.2) * (0.42 + 0.58 * vF) * d * uK; vec3 c = mix(vec3(1.0, 0.32, 0.08), vec3(1.7, 1.25, 0.8), pow(1.0 - x, 2.0) * (0.4 + 0.6 * vF));\n  gl_FragColor = vec4(linearToOutputTexel(vec4(c * a * 1.7, 1.0)).rgb, a); }',
  });
  return JET_MAT;
}

// ---------------------------------------------------------------- the shapes, built from numbers
// a body lofted through sections [z, y, half width, half height, squareness]; nose toward +z
function loftGeo(secs, n = 28) {
  const pos = [], uv = [], idx = [];
  // more rings than sections: smoothly between them
  const rings = []; for (let k = 0; k < secs.length - 1; k++) for (let s = 0; s < 4; s++) { const t = s / 4, a = secs[Math.max(0, k - 1)], b = secs[k], c = secs[k + 1], d = secs[Math.min(secs.length - 1, k + 2)]; rings.push(b.map((_, i) => i === 0 ? lerp(b[0], c[0], t) : clamp(0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t), Math.min(b[i], c[i]) - 0.02, Math.max(b[i], c[i]) + 0.02))); }
  rings.push(secs[secs.length - 1]);
  for (const [z, y, w, h, p] of rings) for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / p, x = Math.sign(c) * Math.abs(c) ** e * Math.max(w, 0.005), yy = Math.sign(s) * Math.abs(s) ** e * Math.max(h, 0.005);
    pos.push(x, y + yy, z); uv.push(i / n * 2, z / 5.2);
  }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a wing or fin between two chords: each [x, y, z of the leading edge, z of the trailing edge, thickness], as a thin
// lens. k0..k1 takes only that part of the span (for painted bands)
function wingGeo(A, B, k0 = 0, k1 = 1, vertical = false) {
  const pos = [], uv = [], N = 8, at = (k) => A.map((v, i) => lerp(v, B[i], k)), P = at(k0), Q = at(k1);
  const row = (R, t, s) => { const th = R[4] * Math.sin(Math.PI * Math.sqrt(t)) * 0.5 * s, z = lerp(R[2], R[3], t); return vertical ? [R[0] + th, R[1], z] : [R[0], R[1] + th, z]; };
  const V = (p) => { pos.push(...p); uv.push((vertical ? p[1] : p[0]) / 4.2, p[2] / 4.2); };
  for (const s of [1, -1]) for (let i = 0; i < N; i++) { const a = row(P, i / N, s), b = row(P, (i + 1) / N, s), c = row(Q, i / N, s), d = row(Q, (i + 1) / N, s); for (const p of s > 0 ? [a, b, c, c, b, d] : [a, c, b, c, d, b]) V(p); }
  for (let i = 0; i < N; i++) { const a = row(Q, i / N, 1), b = row(Q, (i + 1) / N, 1), c = row(Q, i / N, -1), d = row(Q, (i + 1) / N, -1); for (const p of [a, b, c, c, b, d]) V(p); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
let jetDecal = null;
function numberDecal() {
  if (jetDecal) return jetDecal;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = 'rgba(38,42,48,.86)'; g.font = '700 112px "Chakra Petch", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('26', 128, 68);
  g.globalCompositeOperation = 'destination-out'; const r = mulberry(5); for (let i = 0; i < 90; i++) g.fillRect(r() * 256, r() * 128, 1 + r() * 14, 1 + r() * 1.5);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return (jetDecal = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false, side: THREE.DoubleSide }));
}
const JET_GEO = {};
function missileMesh(parent, x, y, z) {
  const M = jetMats(), g = new THREE.Group();
  JET_GEO.mb = JET_GEO.mb || new THREE.CylinderGeometry(0.085, 0.085, 2.5, 10).rotateX(Math.PI / 2); JET_GEO.mn = JET_GEO.mn || new THREE.ConeGeometry(0.085, 0.4, 10).rotateX(Math.PI / 2); JET_GEO.mf = JET_GEO.mf || new THREE.BoxGeometry(0.62, 0.02, 0.32);
  g.add(new THREE.Mesh(JET_GEO.mb, M.missile)); const n = new THREE.Mesh(JET_GEO.mn, M.dark); n.position.z = 1.45; g.add(n);
  for (const zz of [-1.05, 0.6]) for (const a of [Math.PI / 4, -Math.PI / 4]) { const f = new THREE.Mesh(JET_GEO.mf, M.missile); f.position.z = zz; f.rotation.z = a; g.add(f); }
  g.position.set(x, y, z); parent.add(g); return g;
}
function fighterModel() {
  const M = jetMats(), g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 2.05;
  const G = JET_GEO; if (!G.fus) {
    G.fus = loftGeo([[9.6, -0.12, 0.02, 0.02, 2], [8.6, -0.08, 0.27, 0.26, 2], [6.8, 0.02, 0.52, 0.55, 2.1], [4.6, 0.12, 0.72, 0.78, 2.2], [2.4, 0.12, 0.98, 0.8, 2.6], [0, 0.08, 1.12, 0.74, 3], [-3.4, 0.05, 1.12, 0.62, 3], [-6.2, 0.04, 0.72, 0.4, 2.6], [-7.6, 0.04, 0.2, 0.1, 2]]);
    G.can = loftGeo([[6.9, 0.42, 0.04, 0.04, 2], [6.0, 0.6, 0.4, 0.42, 2], [4.8, 0.74, 0.5, 0.6, 2], [3.5, 0.72, 0.42, 0.46, 2], [1.6, 0.66, 0.1, 0.12, 2]], 20);
    // engines: square intakes easing into round nozzles
    G.eng = loftGeo([[3.1, -0.22, 0.5, 0.58, 6], [2.0, -0.22, 0.56, 0.62, 5], [-1.5, -0.12, 0.68, 0.68, 3], [-5.2, -0.02, 0.72, 0.72, 2], [-6.7, 0, 0.66, 0.66, 2]], 24);
    G.noz = new THREE.CylinderGeometry(0.66, 0.5, 1.15, 24, 1, true).rotateX(Math.PI / 2); G.disc = new THREE.CircleGeometry(0.6, 20).rotateY(Math.PI);
    G.flame = new THREE.CylinderGeometry(0.44, 0.03, 6.4, 18, 10, true).translate(0, -3.2, 0).rotateX(Math.PI / 2);
    G.lip = new THREE.BoxGeometry(0.92, 1.06, 0.05);
  }
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; body.add(m); return m; };
  add(G.fus, M.body); add(G.can, M.glass);
  const flames = [], rails = [];
  for (const s of [1, -1]) {
    add(G.eng, M.body, s * 1.12); add(G.lip, M.dark, s * 1.12, -0.22, 3.06);
    add(G.noz, M.burnt, s * 1.12, 0, -7.2); const hot = add(G.disc, M.hot, s * 1.12, 0, -6.72); hot.castShadow = false;
    const f = add(G.flame, M.flame, s * 1.12, 0, -7.6); f.castShadow = f.receiveShadow = false; f.renderOrder = 4; f.visible = false; flames.push(f);
    const root = [s * 1.3, 0.05, 2.0, -3.9, 0.34], tip = [s * 6.5, 0.02, -2.2, -4.1, 0.08];
    // leading-edge root extension, the wing with its painted band, tailplane, canted fin
    add(wingGeo([s * 0.75, 0.2, 5.4, 2.0, 0.08], [s * 1.75, 0.08, 1.7, 1.3, 0.05]), M.body);
    add(wingGeo(root, tip, 0, 0.72), M.body); add(wingGeo(root, tip, 0.72, 0.86), M.stripe); add(wingGeo(root, tip, 0.86, 1), M.body);
    add(wingGeo([s * 1.7, -0.05, -4.9, -7.7, 0.16], [s * 4.5, -0.1, -7.2, -8.6, 0.05]), M.body);
    const fr = [s * 1.45, 0.5, -3.7, -7.1, 0.2], ft = [s * 2.35, 3.15, -6.4, -7.9, 0.06];
    add(wingGeo(fr, ft, 0, 0.74, true), M.body); add(wingGeo(fr, ft, 0.74, 1, true), M.stripe);
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95).rotateX(-Math.PI / 2).rotateY(Math.PI), numberDecal()); d.position.set(s * 3.3, 0.21, -1.9); body.add(d);
    for (const x of [3.0, 4.6]) { add(new THREE.BoxGeometry(0.09, 0.26, 1.5), M.dark, s * x, -0.2, -1.6); rails.push(missileMesh(body, s * x, -0.42, -1.2)); }
  }
  // undercarriage (folds away in the air)
  const gear = new THREE.Group(); body.add(gear);
  for (const [x, z] of [[1.5, -2.2], [-1.5, -2.2], [0, 5.2]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8), M.dark); l.position.set(x, -1.05, z); gear.add(l); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16).rotateZ(Math.PI / 2), airMat('#1a1c20', 0.7, 0.2)); w.position.set(x, -1.69, z); gear.add(w); }
  return { g, body, prop: null, flames, rails, gear };
}
// where they stand: beside the start of the city's longest runway, clear of whatever's lined up on it
function addFighters(data, clear) {
  const rws = data.runways.map((rw) => ({ rw, L: Math.hypot(rw.b[0] - rw.a[0], rw.b[1] - rw.a[1]) })).filter((r) => r.L > 900).sort((a, b) => b.L - a.L).slice(0, 2);
  for (const { rw, L } of rws) {
    const [ax, az] = rw.a, dx = (rw.b[0] - ax) / L, dz = (rw.b[1] - az) / L;
    for (const [s, o] of [[150, 0], [210, 0], [270, 0]]) { const x = ax + dx * s - dz * o, z = az + dz * s + dx * o; if (clear(x, z, 8) && !AIRCRAFT.some((r) => Math.hypot(r.x - x, r.z - z) < 30)) { AIRCRAFT.push({ kind: 'plane', fighter: true, x, y: 0, z, yaw: Math.atan2(dx, dz), site: 'runway ' + (rw.ref || ''), hp: 100 }); break; } }
  }
}

// ---------------------------------------------------------------- the fight
const DOG = { drones: [], missiles: [], shots: [], chunks: [], lock: null, lockT: 0, wave: 4, kills: 0, mslCd: 0, gunCd: 0, side: 0 };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
const jetFwd = (a, out) => out.set(Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), Math.cos(a.yaw) * Math.cos(a.pitch));
// the fight happens in real height (absolute); models are put back to height-above-ground, which the frame lift expects
const absY = (o) => o.y + GH(o.x, o.z);
function place(m, p) { m.position.set(p.x, p.y - GH(p.x, p.z), p.z); }
function droneModel() {
  const M = jetMats(), g = new THREE.Group();
  if (!JET_GEO.dr) JET_GEO.dr = [wingGeo([0, 0, 2.6, -1.4, 0.9], [3.2, 0.25, -0.6, -1.9, 0.3]), wingGeo([3.2, 0.25, -0.6, -1.9, 0.3], [5.4, -0.5, -2.6, -3.1, 0.06]), wingGeo([0, 0, 2.6, -1.4, 0.9], [-3.2, 0.25, -0.6, -1.9, 0.3]), wingGeo([-3.2, 0.25, -0.6, -1.9, 0.3], [-5.4, -0.5, -2.6, -3.1, 0.06])];
  for (const q of JET_GEO.dr) g.add(new THREE.Mesh(q, M.drone));
  JET_GEO.eye = JET_GEO.eye || new THREE.SphereGeometry(0.36, 12, 8); for (const z of [2.1, -1.5]) { const e = new THREE.Mesh(JET_GEO.eye, M.eye); e.position.set(0, 0.1, z); g.add(e); }
  return g;
}
function spawnWave(a) {
  const n = 3 + Math.min(3, Math.floor(DOG.kills / 4)), y = absY(a);
  for (let i = 0; i < n; i++) {
    const an = a.yaw + (Math.random() - 0.5) * 0.9, R = 1300 + Math.random() * 900, x = a.x + Math.sin(an) * R, z = a.z + Math.cos(an) * R;
    const D = { p: new THREE.Vector3(x, Math.max(GH(x, z) + 220, y + (Math.random() - 0.3) * 260), z), yaw: a.yaw + (Math.random() - 0.5) * 0.6, pitch: 0, roll: 0, v: Math.max(95, a.v * 0.8), hp: 30, t: Math.random() * 9, cd: 2 + Math.random() * 3, m: droneModel() };
    scene.add(D.m); place(D.m, D.p); DOG.drones.push(D);
  }
  popup(`${n} hostile drones ahead: hold one in view to lock on`, 'cop');
}
function clearDogfight() {
  for (const L of [DOG.drones, DOG.missiles, DOG.chunks]) { for (const o of L) scene.remove(o.m); L.length = 0; }
  DOG.shots.length = 0; DOG.lock = null; DOG.lockT = 0; DOG.wave = 4; reticle.hidden = true;
}
function blastAt(p, s) {
  const y = p.y - GH(p.x, p.z), d = p.distanceTo(_c.copy(camera.position).setY(camera.position.y + GH(camera.position.x, camera.position.z)));
  gpuBlast(p.x, y, p.z, s); sfx.boom && sfx.boom(d); if (d < 260 && !reduceMotion) S.shake = Math.max(S.shake, 0.5 * (1 - d / 260)); if (d < 90) flash(0.25);
}
// burning pieces that fall away trailing smoke
function throwChunks(p, v, n) {
  for (let i = 0; i < n; i++) {
    JET_GEO.ch = JET_GEO.ch || [new THREE.TetrahedronGeometry(0.9), new THREE.BoxGeometry(1.7, 0.16, 1.0), new THREE.OctahedronGeometry(0.65)];
    const m = new THREE.Mesh(JET_GEO.ch[i % 3], jetMats().drone); m.scale.setScalar(0.6 + Math.random() * 0.9); scene.add(m);
    DOG.chunks.push({ m, p: p.clone(), v: new THREE.Vector3(v.x * 0.6 + rnd(24), v.y * 0.6 + 4 + rnd(16), v.z * 0.6 + rnd(24)), s: [rnd(9), rnd(9)], t: 5, e: 0, burn: i < 3 });
  }
}
function killDrone(D, byMissile) {
  const i = DOG.drones.indexOf(D); if (i < 0) return; DOG.drones.splice(i, 1); scene.remove(D.m);
  blastAt(D.p, 1.15); throwChunks(D.p, _a.set(Math.sin(D.yaw) * D.v, 0, Math.cos(D.yaw) * D.v), 7);
  DOG.kills++; if (DOG.lock === D) { DOG.lock = null; DOG.lockT = 0; }
  addCash(750); popup(`Drone down${byMissile ? '' : ' (guns)'} · +$750`, 'good');
  if (!DOG.drones.length) { DOG.wave = 9; popup('Sky clear', 'good'); }
}
// a missile into the ground: cars and people caught in it, and the police hear about it
function groundBlast(p) {
  blastAt(p, 1); blastShove(p.x, p.z);
  for (const u of units) if (u.on && !u.player && !u.owned && Math.hypot(u.x - p.x, u.z - p.z) < 10) { gpuBlast(u.x, 0.8, u.z, 0.6); deactivate(u); }
  for (const q of peds) if (q.on && !q.dead && Math.hypot(q.x - p.x, q.z - p.z) < 13) hurtPed(q, 140, p.x, p.z, 'shot');
  addHeat(2);
}
function fireMissile(a) {
  if (a.ground) { popup('Get airborne first'); return; }
  if (DOG.mslCd > 0) return;
  DOG.mslCd = 0.7; const k = DOG.side = (DOG.side + 1) % 4, rail = a.rails && a.rails[k];
  const p = new THREE.Vector3(); a.g.updateMatrixWorld(true); if (rail) { rail.getWorldPosition(p); rail.visible = false; setTimeout(() => { rail.visible = true; }, 2600); } else p.copy(a.g.position); p.y += GH(p.x, p.z);
  const f = jetFwd(a, new THREE.Vector3()), T = DOG.lock && DOG.lockT >= 1 ? DOG.lock : null, m = missileMesh(scene, 0, 0, 0);
  DOG.missiles.push({ m, p, f, v: a.v + 30, t: 7, T, acc: 0 }); place(m, p); sfx.missile && sfx.missile();
  popup(T ? 'Missile away' : 'Missile away · no lock: it flies straight', T ? 'good' : '');
}
function hitSomething(p) {
  if (p.y <= GH(p.x, p.z) + 0.5) return true;
  const b = buildingAt(p.x, p.z, 0.5); if (b >= 0 && p.y - GH(p.x, p.z) < MAP.bH[b]) return true;
  const N = TERR[cityKey] && TERR[cityKey].meta.near; return !!N && (p.x < N.x0 || p.x > N.x1 || p.z < N.z0 || p.z > N.z1) && p.y < farHeight(p.x, p.z);
}
// from airStep, while you're flying the fighter
function fighterStep(a, d) {
  if (a.hp <= 0) { airCrash('Shot down'); return; }
  if (a.gear) a.gear.visible = a.y < 25;
  const D = DOG, py = absY(a), f = jetFwd(a, _a), up = a.y > 90 && !a.ground;
  D.mslCd -= d; D.gunCd -= d;
  if (up && !D.drones.length) { D.wave -= d; if (D.wave <= 0) spawnWave(a); }
  // lock: the drone nearest the middle of the view, held there for a second
  let best = null, bs = 0.955;
  for (const o of D.drones) { const L = _b.set(o.p.x - a.x, o.p.y - py, o.p.z - a.z).length(); if (L > 2800) continue; const s = _b.dot(f) / L + (o === D.lock ? 0.012 : 0); if (s > bs) { bs = s; best = o; } }
  if (best !== D.lock) { D.lock = best; D.lockT = 0; }
  if (best) { const was = D.lockT; D.lockT += d / 0.9; if (was < 1 && D.lockT >= 1) sfx.lock && sfx.lock(true); else if (D.lockT < 1 && Math.floor(was * 5) !== Math.floor(D.lockT * 5)) sfx.lock && sfx.lock(false); }
  // the cannon (hold the button): tracers, with a little help toward the locked drone
  if (a.trigger && D.gunCd <= 0 && !a.ground) {
    D.gunCd = 0.055; const g = f.clone(); if (D.lock && bs > 0.985) { const L = _b.set(D.lock.p.x - a.x, D.lock.p.y - py, D.lock.p.z - a.z).length(), t = L / (a.v + 850); _b.set(D.lock.p.x + Math.sin(D.lock.yaw) * D.lock.v * t - a.x, D.lock.p.y - py, D.lock.p.z + Math.cos(D.lock.yaw) * D.lock.v * t - a.z).normalize(); g.lerp(_b, 0.85); }
    g.x += rnd(0.005); g.y += rnd(0.005); g.z += rnd(0.005); g.normalize();
    D.shots.push({ p: new THREE.Vector3(a.x + f.x * 9, py + 2 + f.y * 9, a.z + f.z * 9), v: g.multiplyScalar(a.v + 850), t: 1.7, mine: true }); sfx.cannon && sfx.cannon();
    emit(3, a.x + f.x * 9.5, a.y + 2 + f.y * 9.5, a.z + f.z * 9.5, a.vx, a.vy, a.vz, 0.06, 1.2, 2, 3, 2, 0.9, 0.01);
  }
}
const steer = (from, to, k) => from.lerp(to, k).normalize();
// everything in the air, once a frame (jetFrame, from updateCamera)
function stepDogfight(d) {
  const D = DOG, a = FOOT.on && FOOT.air && FOOT.air.fighter ? FOOT.air : null, me = a ? _c.set(a.x, absY(a) + 1.5, a.z).clone() : null;
  for (let i = D.drones.length - 1; i >= 0; i--) {
    const o = D.drones[i]; o.t += d; o.cd -= d;
    const L = me ? o.p.distanceTo(me) : 1e9; if (L > 6500) { scene.remove(o.m); D.drones.splice(i, 1); if (D.lock === o) D.lock = null; if (!D.drones.length) D.wave = 5; continue; }
    // they weave ahead of you; when you're past them they come round onto your tail
    const to = Math.atan2(me.x - o.p.x, me.z - o.p.z), behind = Math.cos(to - a.yaw) > 0.2, want = behind && L > 350 ? to : a.yaw + Math.sin(o.t * 0.55) * 0.75, turn = clamp(wrapPi(want - o.yaw), -1, 1);
    o.yaw += turn * 0.75 * d; o.roll += (clamp(-turn * 1.5, -1.2, 1.2) - o.roll) * Math.min(1, d * 3);
    const lead = L > 900 && !behind ? 0.72 : behind ? 1.15 : 0.98; o.v += (clamp(a.v * lead, 80, 235) - o.v) * Math.min(1, d);
    const floor = GH(o.p.x, o.p.z) + 200, vy = clamp((Math.max(floor, me.y + Math.sin(o.t * 0.8 + i) * 90) - o.p.y) * 0.5, -45, 45); o.pitch += (vy / o.v - o.pitch) * Math.min(1, d * 2);
    o.p.x += Math.sin(o.yaw) * o.v * d; o.p.z += Math.cos(o.yaw) * o.v * d; o.p.y += vy * d;
    place(o.m, o.p); o.m.rotation.set(-o.pitch, o.yaw, -o.roll, 'YXZ');
    // red bolts back at you from a distance: some of them hit
    if (o.cd <= 0 && L < 1500 && L > 60) {
      o.cd = 0.9 + Math.random() * 2.6; const t = L / 620; const v = new THREE.Vector3(me.x + a.vx * t - o.p.x + rnd(14), me.y + a.vy * t - o.p.y + rnd(12), me.z + a.vz * t - o.p.z + rnd(14)).normalize().multiplyScalar(620);
      for (let k = 0; k < 3; k++) D.shots.push({ p: o.p.clone().addScaledVector(v, -k * 0.09), v, t: 3, mine: false });
    }
  }
  for (let i = D.missiles.length - 1; i >= 0; i--) {
    const m = D.missiles[i]; m.t -= d; m.v = Math.min(m.v + 420 * d, 640);
    if (m.T && D.drones.includes(m.T)) { const L = m.p.distanceTo(m.T.p), t = L / m.v; _b.set(m.T.p.x + Math.sin(m.T.yaw) * m.T.v * t - m.p.x, m.T.p.y - m.p.y, m.T.p.z + Math.cos(m.T.yaw) * m.T.v * t - m.p.z).normalize(); steer(m.f, _b, Math.min(1, d * 5.5)); if (L < 16 + m.v * d) { killDrone(m.T, true); scene.remove(m.m); D.missiles.splice(i, 1); continue; } }
    // the trail: fire at the tail, smoke hanging where it passed, evenly along the path however fast it goes
    const step = m.v * d, n = Math.min(40, Math.ceil(step / 1.2));
    for (let k = 0; k < n; k++) { const q = (k + Math.random()) / n, x = m.p.x + m.f.x * step * q, y = m.p.y + m.f.y * step * q, z = m.p.z + m.f.z * step * q, w = 0.72 + Math.random() * 0.2, yy = y - GH(x, z), old = (1 - q) * d; emit(0, x, yy, z, rnd(1.8) - m.f.x * 9, rnd(1.8), rnd(1.8) - m.f.z * 9, 4 + Math.random() * 2.6, 0.6, 3 + Math.random() * 2.2, w, w, w, 1.6, old); if (k % 3 === 0) emit(1, x, yy, z, m.f.x * m.v * 0.55, m.f.y * m.v * 0.55, m.f.z * m.v * 0.55, 0.16, 0.45, 0.3, 1, 0.75, 0.5, 2, old); }
    m.p.addScaledVector(m.f, step); emit(3, m.p.x - m.f.x * 1.6, m.p.y - m.f.y * 1.6 - GH(m.p.x, m.p.z), m.p.z - m.f.z * 1.6, m.f.x * m.v, m.f.y * m.v, m.f.z * m.v, 0.05, 1.8, 2.2, 3, 1.8, 0.8, 0.01);
    place(m.m, m.p); m.m.quaternion.setFromUnitVectors(_z, m.f);
    const hit = hitSomething(m.p); if (hit || m.t <= 0) { if (hit) { m.p.y = Math.max(m.p.y, GH(m.p.x, m.p.z) + 0.5); groundBlast(m.p); } else blastAt(m.p, 0.6); scene.remove(m.m); D.missiles.splice(i, 1); }
  }
  for (let i = D.shots.length - 1; i >= 0; i--) {
    const s = D.shots[i], step = _b.copy(s.v).multiplyScalar(d), L = step.length() || 1; s.t -= d; let gone = s.t <= 0;
    const near = (q) => { const t = clamp(_a.copy(q).sub(s.p).dot(step) / (L * L), 0, 1); return _a.copy(s.p).addScaledVector(step, t).distanceTo(q); };
    if (s.mine) { for (const o of D.drones) if (near(o.p) < 6.5) { o.hp -= 5; gpuSparks(o.p.x, o.p.y - GH(o.p.x, o.p.z), o.p.z, Math.sin(o.yaw) * o.v, Math.cos(o.yaw) * o.v, 7); gone = true; if (o.hp <= 0) killDrone(o, false); break; } if (!gone && hitSomething(s.p)) { gpuSparks(s.p.x, s.p.y - GH(s.p.x, s.p.z) + 0.3, s.p.z, 0, 0, 5); gone = true; } }
    else if (a && near(me) < 5) { gone = true; a.hp -= 5; S.shake = Math.max(S.shake, 0.3); sfx.metal(0.5); gpuSparks(a.x, a.y + 2, a.z, a.vx, a.vz, 14); if (a.hp <= 30 && a.hp > 25) popup('Taking damage: land, or finish them', 'bad'); }
    const y = s.p.y - GH(s.p.x, s.p.z); if (!gone) s.mine ? emit(2, s.p.x, y, s.p.z, s.v.x, s.v.y, s.v.z, Math.max(0.02, d * 1.3), 0.07, 0.07, 4, 2.4, 0.7, 0.01) : emit(2, s.p.x, y, s.p.z, s.v.x, s.v.y, s.v.z, Math.max(0.02, d * 1.3), 0.16, 0.16, 4.5, 0.45, 0.25, 0.01);
    s.p.add(step); if (gone) D.shots.splice(i, 1);
  }
  for (let i = D.chunks.length - 1; i >= 0; i--) {
    const c = D.chunks[i]; c.t -= d; c.v.y -= 9.8 * d; c.v.multiplyScalar(Math.exp(-0.25 * d)); c.p.addScaledVector(c.v, d); place(c.m, c.p); c.m.rotation.x += c.s[0] * d; c.m.rotation.y += c.s[1] * d;
    if (c.burn && (c.e -= d) <= 0) { c.e = 0.035; const y = c.p.y - GH(c.p.x, c.p.z); emit(0, c.p.x, y, c.p.z, c.v.x * 0.3, c.v.y * 0.3, c.v.z * 0.3, 2.6, 0.7, 2.8, 0.07, 0.065, 0.06, 1, 0); emit(1, c.p.x, y, c.p.z, c.v.x * 0.8, c.v.y * 0.8, c.v.z * 0.8, 0.35, 0.8, 0.5, 1, 0.65, 0.4, 1); }
    if (c.t <= 0 || c.p.y < GH(c.p.x, c.p.z)) { scene.remove(c.m); D.chunks.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- once a frame: the fight, the flames, the lock-on reticle
const reticle = document.createElement('div'); reticle.id = 'reticle'; reticle.hidden = true; reticle.setAttribute('aria-hidden', 'true');
reticle.innerHTML = '<svg viewBox="-50 -50 100 100"><circle r="42" pathLength="100"/><path d="M-24-14V-24H-14M14-24H24V-14M24 14V24H14M-14 24H-24V14"/></svg><b></b>';
(document.querySelector('#stage') || document.body).append(reticle);
{ const st = document.createElement('style'); st.textContent = '#reticle { position: absolute; left: 0; top: 0; width: 84px; height: 84px; margin: -42px 0 0 -42px; z-index: 4; pointer-events: none; color: #fff; } #reticle[hidden] { display: none; } #reticle svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2.4; filter: drop-shadow(0 0 3px rgba(0,0,0,.6)); } #reticle.locked { color: #ff6a3c; } #reticle b { position: absolute; left: 100%; top: 34%; font: 700 13px "Chakra Petch", monospace; white-space: nowrap; text-shadow: 0 1px 3px #000; }'; document.head.appendChild(st); }
const retArc = reticle.querySelector('circle'), retTxt = reticle.querySelector('b');
function jetFrame(dt) {
  const a = FOOT.on && FOOT.air && FOOT.air.fighter ? FOOT.air : null, live = state === 'play' && !mapOpen && !FOOT.menu, D = DOG;
  if (!a && D.drones.length) { for (const o of D.drones) scene.remove(o.m); D.drones.length = 0; D.lock = null; D.wave = 4; }
  if (live && (a || D.missiles.length || D.shots.length || D.chunks.length)) stepDogfight(dt);
  if (JET_MAT.flame) { JET_MAT.flame.uniforms.uT.value = simTime % 100; }
  for (const r of AIRCRAFT) if (r.flames && r !== a && r.flames[0].visible) for (const f of r.flames) f.visible = false;
  if (a && a.flames) {
    const k = a.spin > 0.5 ? clamp((a.thr - 0.35) / 0.65, 0, 1) : 0, burn = a.thr > 0.85 ? 1 : 0; a.burn = lerp(a.burn || 0, burn, Math.min(1, dt * 5));
    JET_MAT.flame.uniforms.uK.value = k * (0.45 + 0.75 * a.burn); JET_MAT.hot.color.setRGB(0.22 + k * 1.05, 0.07 + k * 0.26, 0.04 + k * 0.05);
    for (const f of a.flames) { f.visible = k > 0.02; f.scale.set(1, 1, 0.3 + k * 0.25 + a.burn * (0.5 + Math.random() * 0.12)); }
    // vapour off the wingtips in a hard turn
    if (live && !a.ground && Math.abs(a.roll) > 0.75 && a.v > 110) for (const s of [1, -1]) {
      _a.set(s * 6.5, 0, -3.6).applyEuler(a.body.rotation).applyAxisAngle(Yv, a.yaw); const n = Math.min(24, Math.ceil(a.v * dt / 0.45));
      for (let i = 0; i < n; i++) { const o = i / n * dt; emit(0.2, a.x + _a.x - a.vx * o, a.y + 2.05 + _a.y - a.vy * o, a.z + _a.z - a.vz * o, 0, 0, 0, 0.9, 0.1, 0.4, 1.1, 1.13, 1.18, 1, o); }
    }
  }
  // the reticle sits on the drone you're holding: the ring fills as the lock comes on
  const o = a && live && D.lock; reticle.hidden = !o; if (!o) return;
  camera.updateMatrixWorld(); _b.set(o.p.x, o.p.y - GH(camera.position.x, camera.position.z), o.p.z).project(camera);
  const w = stage.clientWidth, h = stage.clientHeight; if (_b.z > 1) { reticle.hidden = true; return; }
  const on = D.lockT >= 1; reticle.classList.toggle('locked', on); reticle.style.transform = `translate(${((_b.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - _b.y * 0.5) * h).toFixed(1)}px) scale(${(1.25 - 0.25 * Math.min(1, D.lockT)).toFixed(2)})`;
  retArc.setAttribute('stroke-dasharray', `${Math.min(100, D.lockT * 100).toFixed(0)} 100`); retTxt.textContent = `${Math.round(o.p.distanceTo(_a.set(a.x, absY(a), a.z)))} m${on ? ' · E' : ''}`;
}
