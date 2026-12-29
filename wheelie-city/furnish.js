'use strict';
// Home furniture made properly: cushions that bulge, made-up beds, fitted kitchens, patterned rugs, lamps with shades.

// build a piece of furniture round its own origin, then stand it at x, y, z facing yaw
function inGroup(x, y, z, yaw, fn) {
  const g = new THREE.Group(), was = ROOM.g; g.position.set(x, y, z); g.rotation.y = yaw; was.add(g); ROOM.g = g; const parts = new Map();
  const P = (k) => { let p = parts.get(k); if (!p) parts.set(k, p = rmParts(RP_MATS[k] ? RP_MATS[k]() : typeof k === 'string' ? roomMat(k, 0, { rough: 0.5 }) : k)); return p; };
  try { fn(P, g); for (const p of parts.values()) p.done(); } finally { ROOM.g = was; } return g;
}
// a stuffed shape: a box with round corners and full sides. puff: how much the faces swell
const _soft = new Map();          // (the same cushion comes up again and again, and rounding one off takes a while)
function softBox(w, h, d, e = 0.07, puff = 0.02) {
  const key = [w, h, d, e, puff].map((v) => v.toFixed(3)).join(); let g = _soft.get(key); if (!g) { if (_soft.size > 200) _soft.clear(); _soft.set(key, g = softMake(w, h, d, e, puff)); } return g.clone();
}
function softMake(w, h, d, e, puff) {
  const g = new THREE.BoxGeometry(w, h, d, 8, 5, 8).toNonIndexed(), p = g.attributes.position, H = [w / 2, h / 2, d / 2]; e = Math.min(e, H[0], H[1], H[2]) * 0.98;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], c = v.map((q, k) => clamp(q, -(H[k] - e), H[k] - e)), o = v.map((q, k) => q - c[k]), l = Math.hypot(...o) || 1;
    const n = v.map((q) => q), s = o.map((q, k) => c[k] + q / l * e), a = v.map((q, k) => 1 - (q / H[k]) ** 2), b = [a[1] * a[2], a[0] * a[2], a[0] * a[1]]; void n;
    p.setXYZ(i, s[0] + Math.sign(o[0]) * b[0] * puff, s[1] + Math.sign(o[1]) * b[1] * puff, s[2] + Math.sign(o[2]) * b[2] * puff);
  }
  g.computeVertexNormals(); weldNormals(g); return g;
}
const fabric = (col) => scanMat('in_carpet', { s: 0.16, col, keep: 0, gl: 0.95, n: 0.16 });
const isWood = (c) => { const h = {}; new THREE.Color(c).getHSL(h); return h.h > 0.03 && h.h < 0.12 && h.s > 0.16 && h.s < 0.72 && h.l < 0.62; };

function hmSofa(x, z, ry, len, col, deep = 0.95) {
  inGroup(x, 0, z, ry, (P) => {
    const F = fabric(col), S = P(F), n = Math.max(2, Math.round(len / 0.85)), w = (len - 0.36) / n; S(softBox(len, 0.24, deep - 0.06, 0.05, 0.004), 0, 0.27, 0); S(softBox(len, 0.62, 0.2, 0.07, 0.01), 0, 0.5, -deep / 2 + 0.1);
    for (const e of [-1, 1]) S(softBox(0.18, 0.44, deep, 0.07, 0.012), e * (len / 2 - 0.09), 0.43, 0); for (let i = 0; i < n; i++) { const cx = -len / 2 + 0.18 + (i + 0.5) * w; S(softBox(w - 0.012, 0.17, deep - 0.24, 0.06, 0.03), cx, 0.465, 0.09); S(softBox(w - 0.02, 0.42, 0.17, 0.08, 0.05), cx, 0.72, -deep / 2 + 0.26, 0, -0.17); }
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P('walnut').cyl(0.022, 0.015, 0.15, a * (len / 2 - 0.1), 0.075, b * (deep / 2 - 0.1));
  });
  const c = Math.cos(ry), s = Math.sin(ry); for (const q of [-1, 1]) { const px = q * (len / 2 - 0.45), pz = -0.05; prop('throw_pillows_01', x + px * c + pz * s, 0.55, z - px * s + pz * c, ry + q * 0.25, { s: 0.52 }); }
  const hw = Math.abs(c) * len / 2 + Math.abs(s) * deep / 2, hd = Math.abs(s) * len / 2 + Math.abs(c) * deep / 2; ROOM.solids.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd });
}
function hmBed(x, z, ry, w, col, wood) {
  const L = 2.1, c = Math.cos(ry), s = Math.sin(ry), hw = Math.abs(c) * w / 2 + Math.abs(s) * L / 2, hd = Math.abs(s) * w / 2 + Math.abs(c) * L / 2;
  inGroup(x, 0, z, ry, (P) => {
    const W = P(scanMat('in_oak', { s: 1.4, col: wood, keep: 0.1, gl: 1.7 })), Q = P(fabric('#e9e5da')), D = P(fabric(col)); W(bevelBox(w + 0.06, 0.2, L + 0.04, 0.015), 0, 0.22, 0); W(bevelBox(w + 0.12, 0.98, 0.06, 0.02), 0, 0.62, -L / 2 - 0.02); for (let i = 0; i < 3; i++) W(bevelBox(w / 3 - 0.05, 0.42, 0.03, 0.012), (i - 1) * w / 3, 0.82, -L / 2 + 0.022); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) W.box(0.07, 0.14, 0.07, a * (w / 2 - 0.04), 0.07, b * (L / 2 - 0.06));
    Q(softBox(w - 0.02, 0.24, L - 0.06, 0.06, 0.012), 0, 0.43, 0); D(softBox(w + 0.07, 0.17, L * 0.66, 0.075, 0.03), 0, 0.53, L * 0.165); Q(softBox(w + 0.075, 0.075, 0.3, 0.036, 0.012), 0, 0.605, -L * 0.13); const n = w > 1.3 ? 2 : 1; for (let i = 0; i < n; i++) { const px = n > 1 ? (i - 0.5) * w * 0.49 : 0; Q(softBox(w / n - 0.12, 0.17, 0.42, 0.08, 0.05), px, 0.62, -L / 2 + 0.28, 0.03 * (i ? -1 : 1), -0.22); D(softBox(0.42, 0.36, 0.13, 0.06, 0.05), px, 0.74, -L / 2 + 0.47, 0.06, -0.42); }
  });
  ROOM.solids.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd });
}
function hmLamp(x, z, col = '#ffd9a4') {
  const B = RP('brass'); B(latheG([[0, 0], [0.15, 0], [0.155, 0.012], [0.03, 0.035], [0.011, 0.05], [0.011, 1.5], [0, 1.5]], 24), x, 0, z); const m = ROOM.shade || (ROOM.shade = (() => { const q = roomMat('#d8c8a6', 0, { rough: 0.9 }); q.emissive.set(col); q.emissiveIntensity = 0.62; q.side = THREE.DoubleSide; return q; })());
  roomAdd(new THREE.CylinderGeometry(0.15, 0.23, 0.27, 32, 1, true), m, x, 1.56, z).castShadow = false; RP('ledw')(new THREE.SphereGeometry(0.03, 10, 8).toNonIndexed(), x, 1.54, z); rmLamp(x, 1.5, z, col, 2.6, true); ROOM.solids.push({ x0: x - 0.15, x1: x + 0.15, z0: z - 0.15, z1: z + 0.15 });
}
// a woven rug: borders, a field, a medallion or stripes, in shades of its colour
function hmRug(w, d, col, x, z) {
  const cv = document.createElement('canvas'), k = 200; cv.width = Math.min(1024, w * k); cv.height = Math.min(1024, d * k); const g = cv.getContext('2d'), W = cv.width, H = cv.height, sh = (f, s = 0) => { const h = {}, c = new THREE.Color(col); c.getHSL(h); return '#' + c.setHSL((h.h + s + 1) % 1, Math.min(h.s, 0.5) * 0.8, clamp(Math.min(h.l, 0.5) * f, 0.04, 0.62)).getHexString(); }, r = mulberry(Math.round(x * 31 + z * 17 + w * 7) + 99), kind = Math.floor(r() * 3);
  g.fillStyle = sh(0.55); g.fillRect(0, 0, W, H); for (const [i, c] of [[14, sh(1.5, 0.05)], [20, sh(0.75)], [48, sh(1.35, 0.03)], [53, sh(1)]]) { g.fillStyle = c; g.fillRect(i, i, W - 2 * i, H - 2 * i); }
  g.fillStyle = sh(1.5, 0.05); for (let i = 30; i < W - 30; i += 18) for (const y of [28, H - 42]) { g.beginPath(); g.moveTo(i, y + 7); g.lineTo(i + 7, y); g.lineTo(i + 14, y + 7); g.lineTo(i + 7, y + 14); g.fill(); } for (let i = 48; i < H - 48; i += 18) for (const q of [28, W - 42]) { g.beginPath(); g.moveTo(q, i + 7); g.lineTo(q + 7, i); g.lineTo(q + 14, i + 7); g.lineTo(q + 7, i + 14); g.fill(); }
  if (kind === 0) for (let s = 1; s > 0.1; s -= 0.16) { g.fillStyle = sh([0.6, 1.4, 0.85, 1.2, 0.5, 1.6][Math.round(s * 6) % 6], s < 0.5 ? 0.04 : 0); g.beginPath(); for (let a = 0; a < 64; a++) { const t = a / 64 * TAU, q = 1 + 0.09 * Math.cos(t * 16); g.lineTo(W / 2 + Math.cos(t) * W * 0.3 * s * q, H / 2 + Math.sin(t) * H * 0.33 * s * q); } g.fill(); } else if (kind === 1) for (let i = 70; i < H - 70; i += 26) { g.fillStyle = sh(0.7 + r() * 0.8, r() * 0.05); g.fillRect(58, i, W - 116, 8 + r() * 12); } else for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) { g.fillStyle = sh((i + j) % 2 ? 1.3 : 0.7, 0.02); const q = 64 + i * (W - 128) / 9, y = 64 + j * (H - 128) / 6; g.beginPath(); g.moveTo(q + 20, y); g.lineTo(q + 40, y + 20); g.lineTo(q + 20, y + 40); g.lineTo(q, y + 20); g.fill(); }
  const im = g.getImageData(0, 0, W, H), D = im.data; for (let i = 0; i < D.length; i += 4) { const n = 0.86 + 0.24 * Math.random() - ((i / 4 / W | 0) % 3 === 0 ? 0.06 : 0); D[i] *= n; D[i + 1] *= n; D[i + 2] *= n; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; const m = roomLit(new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: 0.5 })); ROOM.disp.push(t, m); const me = roomAdd(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, 0.014, z); me.receiveShadow = true;
  const fr = RP('china'); for (let i = 0; i < d / 0.03; i++) for (const e of [-1, 1]) fr.box(0.05 + r() * 0.012, 0.003, 0.007, x + e * (w / 2 + 0.024), 0.006, z - d / 2 + 0.015 + i * 0.03, (r() - 0.5) * 0.4, 0); return me;
}
// a fitted kitchen, len long, its back to -z of its own; doors with handles, a stone top, sink, hob and hood, tiles, wall units
function hmKitchen(x, z, yaw, len, col, o = {}) {
  inGroup(x, 0, z, yaw, (P) => {
    const C = P(isWood(col) ? scanMat('in_oak', { s: 1.4, col, keep: 0.15, gl: 1.8 }) : col), T = P('stone'), S = P('steel'), D = P('dark'), n = Math.max(2, Math.round(len / 0.62)), w = len / n; D.box(len - 0.02, 0.1, 0.5, 0, 0.05, 0.27); C.box(len, 0.78, 0.56, 0, 0.49, 0.29); T(bevelBox(len + 0.02, 0.035, 0.64, 0.006), 0, 0.9, 0.32);
    for (let i = 0; i < n; i++) { const cx = -len / 2 + (i + 0.5) * w, dr = i % 3 === 1; for (const [y, h] of dr ? [[0.78, 0.18], [0.57, 0.22], [0.28, 0.34]] : [[0.49, 0.76]]) { C(bevelBox(w - 0.008, h, 0.02, 0.003), cx, y, 0.582); if (!dr) C(bevelBox(w - 0.14, h - 0.14, 0.008, 0.003), cx, y, 0.594); S.cyl(0.005, 0.005, 0.13, cx + (dr ? 0 : (i % 2 ? -1 : 1) * (w / 2 - 0.05)), dr ? y + h / 2 - 0.045 : 0.78, 0.615, 0, dr ? Math.PI / 2 : 0); } }
    const si = -len * 0.18, ho = len * 0.24; S(bevelBox(0.5, 0.008, 0.38, 0.003), si, 0.918, 0.33); D.box(0.44, 0.006, 0.32, si, 0.921, 0.33); S.cyl(0.013, 0.013, 0.28, si, 1.05, 0.1); S(new THREE.TorusGeometry(0.08, 0.011, 8, 16, Math.PI).rotateY(Math.PI / 2).toNonIndexed(), si, 1.19, 0.18); P('black')(bevelBox(0.56, 0.008, 0.48, 0.003), ho, 0.92, 0.32); for (const [a, b] of [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.12], [0.14, 0.12]]) S(new THREE.TorusGeometry(0.075, 0.0025, 4, 28).rotateX(Math.PI / 2).toNonIndexed(), ho + a, 0.925, 0.32 + b); D(bevelBox(0.54, 0.44, 0.012, 0.004), ho, 0.52, 0.6); S.cyl(0.008, 0.008, 0.44, ho, 0.71, 0.63, 0, Math.PI / 2);
    if (!o.island) { P(scanMat('in_wtile', { s: 1, col: '#dfdcd2', keep: 0.04, gl: 3 })).box(len, 0.55, 0.012, 0, 1.19, 0.008, 0, 0); for (let i = 0; i < n; i++) { const cx = -len / 2 + (i + 0.5) * w; if (Math.abs(cx - ho) < w * 0.6) { S(bevelBox(w - 0.02, 0.09, 0.44, 0.01), cx, 1.52, 0.24); S.box(0.24, 0.62, 0.22, cx, 1.86, 0.13); continue; } C.box(w - 0.004, 0.68, 0.32, cx, 1.81, 0.17); C(bevelBox(w - 0.01, 0.67, 0.02, 0.003), cx, 1.81, 0.342); C(bevelBox(w - 0.14, 0.53, 0.008, 0.003), cx, 1.81, 0.354); S.cyl(0.005, 0.005, 0.13, cx + (i % 2 ? -1 : 1) * (w / 2 - 0.05), 1.55, 0.37); } P('ledw').box(len - 0.1, 0.008, 0.012, 0, 1.462, 0.3, 0, 0); }
    if (o.fridge) { const fx = len / 2 + 0.4; S(bevelBox(0.74, 1.86, 0.62, 0.012), fx, 0.96, 0.33); D.box(0.7, 0.06, 0.55, fx, 0.03, 0.3); D.box(0.735, 0.006, 0.01, fx, 1.25, 0.642, 0, 0); S.cyl(0.011, 0.011, 0.45, fx - 0.3, 1.55, 0.68); S.cyl(0.011, 0.011, 0.6, fx - 0.3, 0.85, 0.68); }
  });
  const s = Math.sin(yaw), c = Math.cos(yaw), at = (a, b) => [x + a * c + b * s, z - a * s + b * c]; const K = [['brass_pot_01', len * 0.24 - 0.14, 0.24, 0.7], ['wooden_cutting_board', 0.02, 0.3, 0.9], ['bananas', -len * 0.36, 0.3, 0.6], ['tea_set_01', len * 0.42, 0.25, 0.45], ['ceramic_vase_03', -len * 0.44, 0.18, 0.7]]; if (!o.island) for (const [n, a, b, q] of K) { const [px, pz] = at(a, b); prop(n, px, 0.924, pz, yaw, { s: q }); }
}
function hmTable(x, z, w, d, wood) { const P = RP(isWood(wood) ? 'walnut' : 'wood'); P(bevelBox(w, 0.04, d, 0.01), x, 0.74, z); P.box(w - 0.16, 0.07, d - 0.16, x, 0.685, z); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.cyl(0.032, 0.022, 0.72, x + a * (w / 2 - 0.09), 0.36, z + b * (d / 2 - 0.09)); }
function hmBooks(x, z, len, side, r, col = 'walnut') { gondola({ x, z, len, along: 'z', H: 2.0, sides: [side], wood: true, col, r, depth: 0.28, levels: 5, fill: bookFill(r) }); ROOM.shelves.pop(); }
function laptopAt(x, y, z, yaw) { inGroup(x, y, z, yaw, (P) => { P('steel')(bevelBox(0.32, 0.013, 0.22, 0.004), 0, 0.007, 0); P('black').box(0.27, 0.002, 0.1, 0, 0.0142, -0.025, 0, 0); P('steel')(bevelBox(0.32, 0.21, 0.008, 0.003), 0, 0.115, -0.135, 0, -0.22); P('screen')(new THREE.BoxGeometry(0.3, 0.19, 0.001).toNonIndexed(), 0, 0.117, -0.13, 0, -0.22); }); }
const rmWater = () => { const m = roomLit(new THREE.MeshStandardMaterial({ color: '#1f7f92', roughness: 0.05, metalness: 0, emissive: '#0c4a58', emissiveIntensity: 0.8, envMapIntensity: 1.4, normalMap: TEX.in_water || detailTex, normalScale: new THREE.Vector2(0.05, 0.05) })); ROOM.disp.push(m); return m; };
