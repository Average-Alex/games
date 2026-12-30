'use strict';
// What shops are filled with: packets, cans and bottles with printed labels (made-up brands: tools/build_goods.py),
// steel shelving, drink coolers, counters and tills, clothes cut from the clothes people really wear, mannequins.

// ---------------------------------------------------------------- parts shared across the room, drawn together
// RP('steel') etc.: a parts list of that material for the whole room, made into one mesh once the room is furnished
const RP_MATS = {
  steel: () => rmSteel(), dark: () => roomMat('#17181a', 0, { rough: 0.42, metal: 0.35 }), white: () => roomMat('#e6e6e2', 0, { rough: 0.45 }), black: () => roomMat('#0c0d0e', 0, { rough: 0.25 }), brass: () => rmSteel('#c49a4a', 0.28), glass: () => rmGlass('#e4f0f0', 0.14),
  screen: () => rmGlow('#7fb4d8', 0.9), wood: () => scanMat('in_oak', { s: 1.4, col: '#8a6038', keep: 0.35, gl: 1.7 }), walnut: () => scanMat('in_oak', { s: 1.4, col: '#4a2c18', keep: 0.08, gl: 1.9 }), ply: () => scanMat('in_planks', { s: 1.8, col: '#c8a478', keep: 0.3, gl: 1.6 }), stone: () => scanMat('in_marble', { s: 1.7, col: '#d8d6d0', keep: 0.05, gl: 4, n: 0.2 }), china: () => roomMat('#f2efe8', 0, { rough: 0.16 }), led: () => rmGlow('#eaf4ff', composer ? 2.4 : 1), ledw: () => rmGlow('#ffd9a0', composer ? 2.2 : 1), red: () => roomMat('#8a1620', 0, { rough: 0.5 }),
};
function RP(k) { const R = ROOM.rp || (ROOM.rp = new Map()); let p = R.get(k); if (!p) R.set(k, p = rmParts(RP_MATS[k] ? RP_MATS[k]() : k[0] === '#' ? roomMat(k, 0, { rough: 0.5 }) : roomMat('#888'), k !== 'glass' && k !== 'led' && k !== 'ledw' && k !== 'screen')); return p; }
function roomFlush() { if (ROOM.rp) { const R = ROOM.rp; ROOM.rp = null; for (const p of R.values()) p.done(); } if (ROOM.st) { const s = ROOM.st; ROOM.st = null; s.done(); } }

// ---------------------------------------------------------------- the stock
const GOODS = { tex: null, geo: null };
function goodsGeo() {
  if (GOODS.geo) return GOODS.geo;
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), u = box.attributes.uv;
  for (let i = 0; i < 12; i++) u.setXY(i, 0.03 + u.getX(i) * 0.14, u.getY(i)); for (let i = 12; i < 24; i++) u.setXY(i, 0.3 + u.getX(i) * 0.4, 0.955 + u.getY(i) * 0.03);
  // a can: the label right round, rolled rims and a steel lid
  const lathe = (P, n = 18) => { const g = new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(p[0], p[1])), n), uv = g.attributes.uv, m = P.length; for (let i = 0; i < uv.count; i++) { const p = P[i % m]; uv.setXY(i, p[2] ?? (Math.floor(i / m) / n * 2) % 2, p[3] ?? 0); } g.computeVertexNormals(); return g.toNonIndexed(); };
  const lab = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 3) { const x = [uv.getX(i), uv.getX(i + 1), uv.getX(i + 2)]; if (Math.max(...x) < 2.2 && Math.max(...x) - Math.min(...x) > 0.6) for (let j = 0; j < 3; j++) if (x[j] < 0.5) uv.setX(i + j, x[j] + 2); } return g; };
  const L = (P, n = 18) => { // P: [r, y, flag] flag 0 label (v from y between a and b), 2 steel, 3 tinted
    const g = new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(p[0], p[1])), n), uv = g.attributes.uv, m = P.length, ys = P.filter((p) => !p[2]).map((p) => p[1]), a = Math.min(...ys), b = Math.max(...ys);
    for (let i = 0; i < uv.count; i++) { const p = P[i % m], s = Math.floor(i / m) / n; uv.setXY(i, p[2] ? p[2] : s, p[2] ? 0.5 : (p[1] - a) / (b - a)); } return g.toNonIndexed(); }; void lathe; void lab;
  const can = L([[0.001, 0, 2], [0.44, 0, 2], [0.49, 0.03, 2], [0.5, 0.05, 2], [0.5, 0.05, 0], [0.5, 0.94, 0], [0.5, 0.94, 2], [0.46, 0.985, 2], [0.45, 1, 2], [0.42, 0.975, 2], [0.001, 0.975, 2]]);
  const bottle = L([[0.001, 0, 3], [0.46, 0, 3], [0.5, 0.03, 3], [0.5, 0.18, 3], [0.503, 0.18, 0], [0.503, 0.5, 0], [0.5, 0.5, 3], [0.5, 0.6, 3], [0.42, 0.7, 3], [0.24, 0.8, 3], [0.18, 0.86, 3], [0.18, 0.9, 3], [0.21, 0.9, 2], [0.21, 0.99, 2], [0.18, 1, 2], [0.001, 1, 2]]);
  can.translate(0, -0.5, 0); bottle.translate(0, -0.5, 0);
  // (the same, plainer: for the ones you see through a shop window from out in the street)
  const canL = L([[0.47, 0, 2], [0.5, 0.05, 2], [0.5, 0.05, 0], [0.5, 0.94, 0], [0.5, 0.94, 2], [0.45, 1, 2], [0.001, 0.98, 2]], 9), bottleL = L([[0.47, 0, 3], [0.5, 0.18, 3], [0.503, 0.18, 0], [0.503, 0.5, 0], [0.5, 0.5, 3], [0.5, 0.6, 3], [0.24, 0.8, 3], [0.18, 0.9, 3], [0.21, 0.9, 2], [0.2, 1, 2], [0.001, 1, 2]], 9); canL.translate(0, -0.5, 0); bottleL.translate(0, -0.5, 0);
  // a bag: two sheets sealed top and bottom, blown out in the middle
  const bagOf = (n) => { const P = [], U = [], f = (i, j, s) => { const a = i / n, b = j / n, x = 2 * a - 1, y = 2 * b - 1, k = (1 - x ** 6) * (1 - Math.abs(y) ** 3), cr = 0.05 * Math.sin(a * 23 + b * 5) * (1 - k); return [x * 0.5 * (0.93 + 0.07 * y * y), y * 0.5, s * (k * 0.46 + 0.02 + cr * 0.4)]; }; for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], t = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const k of t) { const [a, b] = q[k]; P.push(...f(a, b, s)); U.push(s > 0 ? a / n : 1 - a / n, b / n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g; }, bag = bagOf(9), bagL = bagOf(5);
  // a folded garment: soft edges, the folds showing at the front
  const fold = bevelBox(1, 1, 1, 0.22);
  return (GOODS.geo = { box, can, bottle, bag, fold, canL, bottleL, bagL });
}
function goodsMat() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  roomLit(m, (sh) => {
    if (!GOODS.tex) { GOODS.tex = { value: rmBlank('c') }; new THREE.TextureLoader().load('wheelie-city/assets/tex/goods.webp?v=1', (t) => { t.anisotropy = 8; GOODS.tex.value = t; ROOM.stale = 2; }); }
    sh.uniforms.gT = GOODS.tex;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iC; attribute vec3 iT; varying vec4 gC; varying vec3 gK; varying vec2 gU;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngC = iC; gK = iT; gU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D gT; varying vec4 gC; varying vec3 gK; varying vec2 gU; float gR = 0.48, gM = 0.0;')
      .replace('#include <map_fragment>', `
  if ( gC.z > 1.5 ) { float p = ( vRw.x + vRw.z ) / 0.23, t = fract( p ), y = gU.y; float cd = step( 0.22, t ) * step( t, 0.52 ), ln = step( 0.62, fract( t * 34.0 + floor( y * 4.0 ) * 0.37 ) ) * step( 0.25, y ) * step( y, 0.8 ) * step( 0.25, t ) * step( t, 0.48 ); float far = smoothstep( 0.02, 0.10, fwidth( p ) ); diffuseColor.rgb = mix( mix( gK, vec3( 0.82, 0.81, 0.74 ), cd ), vec3( 0.03 ), ln * 0.85 * ( 1.0 - far ) ); gR = 0.35; }
  else if ( gC.z > 0.5 ) { diffuseColor.rgb = gK; gR = gC.w; }
  else if ( gU.x > 2.5 ) { diffuseColor.rgb = gK; gR = 0.1; }
  else if ( gU.x > 1.5 ) { diffuseColor.rgb = vec3( 0.62, 0.63, 0.64 ); gM = 0.9; gR = 0.28; }
  else { vec3 c = texture2D( gT, vec2( ( gC.x + clamp( gU.x, 0.012, 0.988 ) ) / 8.0, 1.0 - ( gC.y + 1.0 - clamp( gU.y, 0.012, 0.988 ) ) / 8.0 ) ).rgb; diffuseColor.rgb = c * c * ( c * 0.3 + 0.7 ) * gK * 0.86; gR = 0.3 + gC.w * 0.3; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;');
  });
  const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + '|goods'; ROOM.disp.push(m); return m;
}
const _gc = new THREE.Color();
// put(shape, cell, x, y, z, w, h, d, yaw, tint): y is the foot. cell [row, column] of the label sheet; null: plain tint
function stock() {
  if (ROOM.st) return ROOM.st; const L = {};
  const put = (sh, cell, x, y, z, w, h, d, yaw = 0, tint = '#ffffff', o = {}) => { _gc.set(tint).convertSRGBToLinear(); (L[sh] || (L[sh] = [])).push([x, y + h / 2, z, w, h, d, yaw, cell ? cell[1] : 0, cell ? cell[0] : 0, o.strip ? 2 : cell ? 0 : 1, o.rough ?? 0.55, _gc.r, _gc.g, _gc.b, o.rx || 0, o.rz || 0]); };
  put.done = () => {
    const G = goodsGeo(), mat = goodsMat();
    for (const [sh, A] of Object.entries(L)) {
      const src = G[sh], g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.attributes[k]);
      const n = A.length, c = new Float32Array(n * 4), t = new Float32Array(n * 3), im = new THREE.InstancedMesh(g, mat, n);
      A.forEach((a, i) => { im.setMatrixAt(i, _pm.compose(_pp.set(a[0], a[1], a[2]), _pq.setFromEuler(_pe.set(a[14], a[6], a[15], 'YXZ')), _ps.set(a[3], a[4], a[5]))); c.set([a[7], a[8], a[9], a[10]], i * 4); t.set([a[11], a[12], a[13]], i * 3); });
      g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 4)); g.setAttribute('iT', new THREE.InstancedBufferAttribute(t, 3)); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; if (ROOM.g.scale.x < 0) rightWay(im); ROOM.g.add(im); ROOM.disp.push(g);
      if (G[sh + 'L']) { const l = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) l.setAttribute(k, G[sh + 'L'].attributes[k]); l.setAttribute('iC', g.attributes.iC); l.setAttribute('iT', g.attributes.iT); im.userData.lite = [g, l]; ROOM.disp.push(l); }
    }
  };
  return (ROOM.st = put);
}
// what each kind of shop sells: [shape, label, width, height, depth, tint of the bottle]
const CATALOG = {
  grocery: [['box', [0, 0], 0.19, 0.29, 0.07], ['bag', [0, 1], 0.2, 0.27, 0.09], ['box', [0, 2], 0.1, 0.22, 0.06], ['can', [0, 3], 0.085, 0.11, 0.085], ['bag', [0, 4], 0.13, 0.22, 0.09], ['box', [0, 5], 0.14, 0.09, 0.08], ['box', [0, 6], 0.17, 0.11, 0.07], ['bag', [0, 7], 0.17, 0.23, 0.09], ['box', [1, 0], 0.17, 0.12, 0.06], ['bag', [1, 1], 0.22, 0.29, 0.1], ['can', [1, 2], 0.12, 0.2, 0.12], ['can', [1, 3], 0.08, 0.105, 0.08], ['box', [1, 4], 0.1, 0.18, 0.045], ['can', [1, 5], 0.09, 0.05, 0.09], ['bottle', [1, 6], 0.08, 0.22, 0.08, '#3a1408'], ['bag', [1, 7], 0.15, 0.22, 0.1]],
  drinks: [['can', [2, 0], 0.066, 0.12, 0.066], ['can', [2, 1], 0.066, 0.12, 0.066], ['bottle', [2, 2], 0.075, 0.24, 0.075, '#c85a0a'], ['can', [2, 3], 0.055, 0.165, 0.055], ['bottle', [2, 4], 0.075, 0.24, 0.075, '#b8d4dc'], ['bottle', [2, 5], 0.07, 0.23, 0.07, '#2a1206'], ['bottle', [2, 6], 0.075, 0.23, 0.075, '#b8662a'], ['bottle', [2, 7], 0.065, 0.24, 0.065, '#3a1c06']],
  pharmacy: [['box', [3, 0], 0.1, 0.12, 0.04], ['box', [3, 1], 0.12, 0.08, 0.04], ['can', [3, 2], 0.08, 0.07, 0.08], ['bottle', [3, 3], 0.075, 0.13, 0.075, '#8a5a20'], ['bottle', [3, 4], 0.07, 0.17, 0.06, '#4a2a68'], ['box', [3, 5], 0.19, 0.045, 0.04], ['bottle', [3, 6], 0.075, 0.21, 0.055, '#c8506e'], ['box', [3, 7], 0.12, 0.09, 0.05]],
  tech: [['box', [4, 0], 0.1, 0.1, 0.05], ['box', [4, 1], 0.2, 0.24, 0.1], ['box', [4, 2], 0.09, 0.17, 0.05], ['box', [4, 3], 0.38, 0.3, 0.14], ['box', [4, 4], 0.2, 0.27, 0.05], ['box', [4, 5], 0.135, 0.17, 0.014], ['box', [4, 6], 0.135, 0.17, 0.014], ['box', [4, 7], 0.09, 0.14, 0.04]],
  hardware: [['box', [5, 0], 0.34, 0.27, 0.12], ['box', [5, 1], 0.1, 0.12, 0.08], ['can', [5, 2], 0.17, 0.19, 0.17], ['box', [5, 3], 0.36, 0.2, 0.1], ['bag', [5, 4], 0.13, 0.24, 0.05], ['bag', [5, 5], 0.32, 0.36, 0.14], ['box', [5, 6], 0.15, 0.13, 0.08], ['box', [5, 7], 0.2, 0.24, 0.1]],
  gift: [['can', [7, 0], 0.085, 0.1, 0.085], ['box', [7, 1], 0.12, 0.12, 0.12], ['box', [7, 2], 0.16, 0.11, 0.03], ['can', [7, 3], 0.09, 0.12, 0.09], ['box', [7, 4], 0.15, 0.11, 0.05], ['box', [7, 5], 0.22, 0.14, 0.06], ['bag', [7, 6], 0.13, 0.19, 0.07], ['box', [7, 7], 0.18, 0.18, 0.12]],
  books: Array.from({ length: 8 }, (_, i) => ['box', [6, i], 0.14 + (i % 3) * 0.012, 0.215 + (i % 4) * 0.012, 0.025 + (i % 3) * 0.006]),
};
// fill a shelf from t0 to t1 with facings; at(t) gives where along it that is; yaw is the way the labels face
function shelfFill(put, r, list, t0, t1, y, clear, depth, at, yaw, o = {}) {
  let t = t0 + 0.02; const fits = list.filter((p) => p[3] < clear - 0.015); if (!fits.length) return;
  while (t < t1 - 0.05) {
    const p = fits[Math.floor(r() * fits.length)], [sh, cell, w, h, d, tint] = p, n = o.n ? o.n() : 2 + Math.floor(r() * 4), rows = Math.max(1, Math.min(o.rows || 3, Math.floor(depth / (d * 1.08)))), stack = h < clear * 0.45 && sh !== 'bag' ? Math.min(o.stack || 3, Math.floor((clear - 0.02) / h)) : 1;
    for (let i = 0; i < n && t + w < t1; i++, t += w * 1.04 + 0.004) for (let k = 0; k < rows; k++) { if (k === 0 && r() < 0.06) continue; for (let s = 0; s < stack; s++) { if (s && r() < 0.12) break; const [x, z] = at(t + w / 2, d * (0.5 + k * 1.05) + 0.02 + r() * 0.006); put(sh, cell, x, y + s * h, z, w, h, d, yaw + (r() - 0.5) * 0.09, tint); } }
    t += 0.012 + r() * 0.03;
  }
}
// steel shop shelving: base, uprights, a perforated back, shelves with a price rail, stocked on one or both faces
function gondola(o) {
  const { x, z, len, along, H, sides, list, r, col = 'white', wood } = o, st = stock(), P = RP(col), S = RP(wood ? col : 'steel'), aZ = along === 'z', half = o.depth || 0.42, lv = o.levels || Math.max(3, Math.round((H - 0.2) / 0.36));
  const bx = (w, h, d, u, y, v, p = P) => aZ ? p.box(d, h, w, x + v, y, z + u, 0, 0.003) : p.box(w, h, d, x + u, y, z + v, 0, 0.003);
  bx(len, H, wood ? 0.03 : 0.025, 0, H / 2, 0); const two = sides.length > 1, bays = Math.max(1, Math.round(len / 1.05));
  for (let i = 0; i <= bays; i++) bx(wood ? 0.03 : 0.045, H + 0.02, wood ? half * sides.length : 0.05, -len / 2 + len * i / bays, H / 2, two ? 0 : wood ? sides[0] * half / 2 : 0, wood ? P : S);
  if (wood) bx(len + 0.06, 0.05, half * sides.length + 0.05, 0, H + 0.02, two ? 0 : sides[0] * half / 2);
  for (const s of sides) for (let l = 0; l < lv; l++) {
    const y = l ? 0.16 + l * (H - 0.2) / lv : 0.14, dep = half * (l ? 0.86 : 1), clear = (H - 0.2) / lv - 0.03, yaw = aZ ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI;
    if (!l) bx(len, 0.13, half - 0.03, 0, 0.065, s * (half - 0.03) / 2, RP('dark')); bx(len, wood ? 0.028 : 0.02, dep, 0, y - 0.01, s * dep / 2);
    if (!wood) { const e = s * (dep + 0.006); if (aZ) st('box', null, x + e, y - 0.028, z, len - 0.01, 0.036, 0.01, yaw, o.rail || '#9a9ea2', { strip: 1 }); else st('box', null, x, y - 0.028, z + e, len - 0.01, 0.036, 0.01, yaw, o.rail || '#9a9ea2', { strip: 1 }); }
    // (the front row stands at the front edge: v is how far back from it)
    for (let b = 0; b < bays; b++) { const a0 = -len / 2 + len * b / bays + 0.025, a1 = -len / 2 + len * (b + 1) / bays - 0.025, cl = l === lv - 1 ? 0.42 : clear; if (o.fill) o.fill(st, l, a0, a1, y, cl, dep, (t, v) => { const q = s * (dep - v); return aZ ? [x + q, z + t] : [x + t, z + q]; }, yaw); else shelfFill(st, r, typeof list === 'function' ? list(l, b) : list, a0, a1, y, cl, dep, (t, v) => { const q = s * (dep - v); return aZ ? [x + q, z + t] : [x + t, z + q]; }, yaw); }
  }
  const e = 0.08, wd = half + e, a = two ? -wd : sides[0] > 0 ? -0.05 : -wd, b = two ? wd : sides[0] > 0 ? wd : 0.05;
  const R = aZ ? { x0: x + a, x1: x + b, z0: z - len / 2, z1: z + len / 2 } : { x0: x - len / 2, x1: x + len / 2, z0: z + a, z1: z + b };
  ROOM.solids.push(R); ROOM.shelves.push({ ...R });
}
// spines out, a few face out, for bookshelves
function bookFill(r) {
  return (st, l, t0, t1, y, clear, dep, at, yaw) => {
    let t = t0 + 0.01; const cols = ['#5a1f1c', '#1f3348', '#2c4632', '#b08a3a', '#d8d0be', '#33263f', '#191919', '#a85a26', '#6a7a86', '#8a3a4a', '#e2ddd0', '#36586a'];
    while (t < t1 - 0.03) {
      if (r() < 0.09 && t < t1 - 0.2) { const c = Math.floor(r() * 8), [x, z] = at(t + 0.08, 0.1); st('box', [6, c], x, y, z, 0.15, Math.min(0.225, clear - 0.02), 0.026, yaw, '#fff', { rx: -0.16 }); t += 0.18; continue; }
      const run = 5 + Math.floor(r() * 12); for (let i = 0; i < run && t < t1 - 0.05; i++) { const w = 0.014 + r() * 0.03, h = Math.min(clear - 0.02, 0.17 + r() * 0.09), d = 0.13 + r() * 0.03, [x, z] = at(t + w / 2, d / 2 + 0.03 + r() * 0.012), c = r() < 0.5 ? null : [6, Math.floor(r() * 8)]; st('box', c, x, y, z, w, h, d, yaw, c ? '#fff' : cols[Math.floor(r() * cols.length)], { rz: i === run - 1 && r() < 0.5 ? -0.12 : 0, rough: 0.6 }); t += w + 0.0015; }
      if (r() < 0.3) t += 0.05 + r() * 0.12;
    }
  };
}
// a run of glass-door coolers against the back wall, facing the shop, lit inside
function coolers(x0, n, zw, r, list = CATALOG.drinks) {
  const st = stock(), D = RP('dark'), W = RP('white'), S = RP('steel'), w = 0.78, dep = 0.72, H = 2.1, z = zw - dep, X = x0 + n * w / 2;
  D.box(n * w + 0.06, 0.16, dep, X, 0.08, zw - dep / 2); D.box(n * w + 0.06, 0.24, dep, X, H + 0.12, zw - dep / 2); for (const e of [x0 - 0.015, x0 + n * w + 0.015]) D.box(0.03, H, dep, e, H / 2, zw - dep / 2); W.box(n * w, H, 0.02, X, H / 2, zw - 0.02);
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * w; for (let l = 0; l < 5; l++) { const y = 0.19 + l * 0.37; S.box(w - 0.03, 0.012, dep - 0.14, cx, y, zw - 0.02 - (dep - 0.14) / 2); st('box', null, cx, y - 0.02, z + 0.09, w - 0.05, 0.03, 0.006, Math.PI, '#d8dadc', { strip: 1 }); shelfFill(st, r, l === 0 ? [CATALOG.drinks[4], CATALOG.drinks[2]] : list, -w / 2 + 0.03, w / 2 - 0.03, y + 0.006, 0.35, 0.4, (t, v) => [cx - t, z + 0.1 + v], Math.PI, { rows: 3, n: () => 3 + Math.floor(r() * 3), stack: 2 }); }
    // door: a dark frame, the glass, a long handle; the light runs down inside each side
    for (const e of [-1, 1]) { D.box(0.045, H - 0.18, 0.04, cx + e * (w / 2 - 0.024), H / 2 + 0.08, z + 0.02); RP('led').box(0.014, H - 0.3, 0.012, cx + e * (w / 2 - 0.055), H / 2 + 0.08, z + 0.05); } D.box(w, 0.05, 0.04, cx, 0.19, z + 0.02); D.box(w, 0.05, 0.04, cx, H - 0.02, z + 0.02); RP('glass').box(w - 0.08, H - 0.26, 0.008, cx, H / 2 + 0.08, z + 0.018, 0, 0); S.cyl(0.011, 0.011, 0.6, cx + (i % 2 ? -1 : 1) * (w / 2 - 0.025), 1.15, z - 0.035);
  }
  rmLamp(X, 1.2, z - 0.15, '#dcebff', n * 0.9, true); ROOM.solids.push({ x0: x0 - 0.05, x1: x0 + n * w + 0.05, z0: z, z1: zw }); ROOM.shelves.push({ x0, x1: x0 + n * w, z0: z, z1: zw });
}
// the counter: a panelled front, a stone or wood top, a dark kick board; the till, card reader and what gathers there
function serviceDesk(x, z, w, d, o = {}) {
  const B = RP(o.body || 'walnut'), T = RP(o.top || 'stone'), h = o.h || 1.0, n = Math.max(2, Math.round(w / 0.62));
  RP('dark').box(w - 0.06, 0.1, d - 0.08, x, 0.05, z + 0.02); B.box(w - 0.02, h - 0.13, d - 0.04, x, 0.1 + (h - 0.13) / 2, z + 0.02); T.box(w + 0.06, 0.04, d + 0.08, x, h, z, 0, 0.008);
  for (let i = 0; i < n; i++) { const pw = (w - 0.02) / n; B.box(pw - 0.05, h - 0.27, 0.025, x - w / 2 + (i + 0.5) * pw, 0.12 + (h - 0.17) / 2, z - d / 2 + 0.012, 0, 0.008); } if (o.led) RP('ledw').box(w - 0.1, 0.012, 0.012, x, h - 0.03, z - d / 2 - 0.02, 0, 0);
  ROOM.solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
}
function posTill(x, y, z, yaw = Math.PI) {      // yaw: the way the cashier's screen faces (0: towards +z)
  const D = RP('black'), s = Math.cos(yaw) < 0 ? 1 : -1; D.box(0.4, 0.09, 0.38, x, y + 0.045, z, 0, 0.01); RP('steel').box(0.36, 0.05, 0.01, x, y + 0.045, z + s * 0.19); D.cyl(0.02, 0.03, 0.14, x, y + 0.15, z - s * 0.05); D(bevelBox(0.36, 0.24, 0.022, 0.006), x, y + 0.31, z, 0, s * 0.3); RP('screen')(new THREE.BoxGeometry(0.33, 0.21, 0.004).toNonIndexed(), x, y + 0.3105 + 0.0, z + s * 0.013, 0, s * 0.3);
  D(bevelBox(0.085, 0.035, 0.17, 0.01), x - 0.42, y + 0.035, z - s * 0.12, 0.2, -0.25); RP('screen')(new THREE.BoxGeometry(0.06, 0.003, 0.05).toNonIndexed(), x - 0.425, y + 0.058, z - s * 0.1, 0.2, -0.25); RP('white').box(0.08, 0.1, 0.12, x + 0.34, y + 0.05, z); RP('white')(new THREE.BoxGeometry(0.06, 0.09, 0.002).toNonIndexed(), x + 0.34, y + 0.13, z + 0.02, 0, 0.4);
}
// a moulded chair on steel legs; facing yaw (0: towards +z)
function shellChair(x, z, yaw, col) {
  const prof = [[0.21, 0.435], [0.16, 0.45], [0.05, 0.44], [-0.08, 0.435], [-0.17, 0.46], [-0.21, 0.53], [-0.235, 0.63], [-0.26, 0.74], [-0.275, 0.82]], P = [], n = 8, at = (i, j) => { const u = i / n * 2 - 1, [pz, py] = prof[j], back = clamp((j - 3) / 3, 0, 1), w = 0.21 - 0.02 * back - (j === 8 ? 0.03 : 0) - (j === 0 ? 0.02 : 0); return [u * w, py + u * u * 0.03 * (1 - back), pz + u * u * 0.055 * back]; };
  for (let j = 0; j < 8; j++) for (let i = 0; i < n; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); P.push(...a, ...c, ...b, ...a, ...d, ...c); }
  const mk = (dir) => { const Q = P.slice(); if (dir < 0) for (let i = 0; i < Q.length; i += 9) for (let k = 0; k < 3; k++) { const t = Q[i + 3 + k]; Q[i + 3 + k] = Q[i + 6 + k]; Q[i + 6 + k] = t; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); const m = THREE.BufferGeometryUtils ? g : g; m.computeVertexNormals(); weldNormals(m); if (dir < 0) { const p = m.attributes.position, q = m.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + q.getX(i) * 0.009, p.getY(i) + q.getY(i) * 0.009, p.getZ(i) + q.getZ(i) * 0.009); } m.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(Q.length / 3 * 2), 2)); return m; };
  const s = Math.sin(yaw), c = Math.cos(yaw), C = RP(col); C(mk(1), x, 0, z, yaw); C(mk(-1), x, 0, z, yaw);
  for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const lx = a * 0.17, lz = b * 0.16, g = new THREE.CylinderGeometry(0.011, 0.009, 0.45, 8).toNonIndexed().rotateZ(a * 0.1).rotateX(-b * 0.1); RP('steel')(g, x + lx * c + lz * s, 0.22, z - lx * s + lz * c, yaw); }
}
function weldNormals(g) { const p = g.attributes.position, n = g.attributes.normal, M = new Map(), k = (i) => (Math.round(p.getX(i) * 1e4) + 65536) * 17179869184 + (Math.round(p.getY(i) * 1e4) + 65536) * 131072 + Math.round(p.getZ(i) * 1e4) + 65536; for (let i = 0; i < p.count; i++) { const q = k(i), a = M.get(q) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); M.set(q, a); } for (let i = 0; i < p.count; i++) { const a = M.get(k(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } }
const latheG = (P, n = 20) => new THREE.LatheGeometry(P.map((v) => new THREE.Vector2(v[0], v[1])), n).toNonIndexed();
const PLATE = [[0, 0.004], [0.07, 0.004], [0.075, 0], [0.08, 0.004], [0.125, 0.018], [0.13, 0.02], [0.127, 0.022], [0.08, 0.009], [0, 0.009]], CUP = [[0, 0], [0.028, 0], [0.04, 0.03], [0.042, 0.07], [0.039, 0.07], [0.036, 0.03], [0, 0.008]], TUMBLER = [[0, 0], [0.031, 0], [0.037, 0.12], [0.034, 0.12], [0.029, 0.012], [0, 0.012]];
function tableSet(x, y, z, r, cafe) {        // what's on a table someone's at
  RP('china')(latheG(PLATE), x, y, z); const k = r(); if (cafe) { RP('china')(latheG(CUP, 18), x + 0.2, y, z + 0.06); if (k < 0.6) prop(k < 0.3 ? 'croissant' : 'carrot_cake', x, y + 0.012, z, r() * 6, { s: k < 0.3 ? 0.8 : 0.55 }); } else { RP('glass')(latheG(TUMBLER, 16), x + 0.19, y, z + 0.1); RP('steel').box(0.012, 0.003, 0.19, x - 0.165, y + 0.003, z); RP('steel').box(0.018, 0.003, 0.19, x + 0.16, y + 0.003, z - 0.02); if (k < 0.55) prop('hamburger_buns', x, y + 0.012, z, r() * 6, { s: 0.42 }); }
}

// ---------------------------------------------------------------- clothes: what the people wear, taken off them
const WEAR = { bake: new Map() };
const WEAR_TOPS = ['m011', 'm019', 'f018', 'f006', 'm014', 'm002', 'f012', 'm013'], WEAR_LEGS = ['m014', 'f006', 'm002', 'f012', 'm011'];
// the shape of someone's top, trousers or whole self, standing with their arms down
async function wearShape(id, what) {
  const key = id + what; if (WEAR.bake.has(key)) return WEAR.bake.get(key);
  const job = (async () => {
    if (!FOLK.ok || !FOLK.who[id]) return null; const W = await folkLoad(id), m = folkMake([[W, what === 'man' ? 'all' : what, {}]], { noHair: true, near: true, seed: 0.2 });
    personPlay(m, 'Idle_Loop', 0); m.mixer.update(0.05); m.root.updateMatrixWorld(true); const me = m.folk.meshes[0]; me.skeleton.update();
    const src = folkGeo(W, what === 'man' ? 0 : 1, what === 'man' ? 'all' : what), ix = src.index.array, map = new Map(), P = [], v = new THREE.Vector3(), out = [];
    me.geometry = src; for (let i = 0; i < ix.length; i++) { let n = map.get(ix[i]); if (n === undefined) { n = map.size; map.set(ix[i], n); me.boneTransform(ix[i], v); const wt = W.D.sw, k = 1 / ((wt[ix[i] * 4] + wt[ix[i] * 4 + 1] + wt[ix[i] * 4 + 2] + wt[ix[i] * 4 + 3]) || 1); P.push(v.x * k, v.y * k, v.z * k); } out.push(n); }
    const g = new THREE.BufferGeometry(), uv = new Float32Array(map.size * 2), pt = new Float32Array(map.size), nr = W.D.nor, ua = src.attributes.uv.array, uvK = ua instanceof Uint16Array ? 65535 : ua instanceof Int16Array ? 32767 : 1; for (const [a, b] of map) { uv[b * 2] = src.attributes.uv.getX(a) / uvK; uv[b * 2 + 1] = src.attributes.uv.getY(a) / uvK; pt[b] = nr[a * 4 + 3]; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aPart', new THREE.BufferAttribute(pt, 1)); g.setIndex(out); g.computeVertexNormals(); weldNormals(g); g.computeBoundingBox(); folkDrop(m); return { g, W };
  })().catch(() => null);
  WEAR.bake.set(key, job); return job;
}
function wearMat(W, what, col) {
  const m = folkMat(W, what === 'legs' ? { legs: col } : { top: col[0] !== '#' ? null : col }); m.skinning = false; m.side = THREE.DoubleSide; m.envMapIntensity = 1;
  const was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => { was(sh, r); sh.fragmentShader = sh.fragmentShader.replace('float roughnessFactor = fRough;', `float roughnessFactor = fRough; { vec3 wm = texture2D( fMask, vUv ).rgb; ${what === 'man' ? 'float sk = vPart > 0.5 && vPart < 1.5 ? 1.0 : clamp( 1.0 - ( wm.r + wm.g + wm.b ) * 1.3, 0.0, 1.0 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.62, 0.6, 0.57 ), sk ); roughnessFactor = mix( roughnessFactor, 0.32, sk );' : `if ( wm.${what === 'legs' ? 'g' : 'r'} < 0.45 ) discard; if ( ! gl_FrontFacing ) diffuseColor.rgb *= 0.42;`} }`); };
  m.customProgramCacheKey = () => key() + '|wear' + what; roomLit(m); ROOM.disp.push(m); return m;
}
// a garment on hangers: at: [{x, y, z, yaw}] (y is the rail), squashed flat the way clothes hang
function hangWear(id, what, col, at) {
  const g = ROOM.g; wearShape(id, what).then((S) => S && roomWith(g, () => {
    const bb = S.g.boundingBox, top = what === 'legs' ? bb.max.y : bb.max.y - 0.02, im = new THREE.InstancedMesh(S.g, wearMat(S.W, what, col), at.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    const m = new THREE.Matrix4(), q = new THREE.Matrix4(); at.forEach((a, i) => { m.compose(_pp.set(a.x, a.y - 0.07, a.z), _pq.setFromEuler(_pe.set(0, a.yaw, 0)), _ps.set(0.92, 0.96, a.flat || 0.42)); m.multiply(q.makeTranslation(0, -top, -(bb.max.z + bb.min.z) / 2)); im.setMatrixAt(i, m); }); g.add(im); ROOM.stale = Math.max(ROOM.stale, 1);
  }));
  const S = RP('steel'); for (const a of at) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); S(new THREE.TorusGeometry(0.02, 0.0028, 5, 12, 4.2).toNonIndexed(), a.x, a.y + 0.004, a.z, a.yaw); RP('walnut')(bevelBox(0.4, 0.022, 0.014, 0.004), a.x, a.y - 0.055, a.z, a.yaw); void s; void c; }
}
function mannequin(id, x, y, z, yaw, tops, legs) {
  const g = ROOM.g; wearShape(id, 'man').then((S) => S && roomWith(g, () => { const m = wearMat(S.W, 'man', tops || 'own'); if (legs) m.userData.folk.fLegs.value.set(...new THREE.Color(legs).convertSRGBToLinear().toArray(), 1); const me = new THREE.Mesh(S.g, m); me.position.set(x, y + 0.02 - S.g.boundingBox.min.y, z); me.rotation.y = yaw; me.castShadow = me.receiveShadow = true; g.add(me); ROOM.stale = Math.max(ROOM.stale, 1); }));
  RP('steel')(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 28).toNonIndexed(), x, y + 0.006, z); ROOM.solids.push({ x0: x - 0.28, x1: x + 0.28, z0: z - 0.25, z1: z + 0.25 });
}
function foldedStack(x, y, z, yaw, r, col, n = 5) { const st = stock(); for (let i = 0; i < n; i++) st('fold', null, x + (r() - 0.5) * 0.012, y + i * 0.034, z + (r() - 0.5) * 0.012, 0.29, 0.036, 0.25, yaw + (r() - 0.5) * 0.05, col, { rough: 0.93 }); }

// ---------------------------------------------------------------- screens with something on them
function screenPic(k) {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 216; const g = cv.getContext('2d'), r = mulberry(k * 77 + 5), P = [['#17325c', '#e88a4a', '#2a1c30'], ['#5aa0d8', '#dceaf2', '#2f5a3a'], ['#0c1430', '#3a6ad0', '#0a1018'], ['#f0b46a', '#f8e0b0', '#8a4a2a'], ['#28545c', '#a8d8c8', '#123238']][k % 5];
  const s = g.createLinearGradient(0, 0, 0, 150); s.addColorStop(0, P[0]); s.addColorStop(1, P[1]); g.fillStyle = s; g.fillRect(0, 0, 384, 216); if (k % 2 === 0) { g.fillStyle = 'rgba(255,240,210,.95)'; g.beginPath(); g.arc(90 + r() * 200, 80 + r() * 30, 14, 0, TAU); g.fill(); }
  const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(); for (let l = 0; l < 5; l++) { g.fillStyle = mix(P[1], P[2], (l + 1) / 5); g.beginPath(); g.moveTo(0, 216); const b = 96 + l * 22, f = r() * 9; for (let x = 0; x <= 384; x += 4) g.lineTo(x, b - 26 * Math.abs(Math.sin(x / (90 - l * 9) + f)) - 9 * Math.sin(x / 19 + f * 2) - 4 * Math.sin(x / 7 + f)); g.lineTo(384, 216); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; ROOM.disp.push(t); return t;
}
function tvSet(x, y, z, w, ry, k, live) {
  const h = w * 0.5625, D = RP('black'); D(bevelBox(w + 0.02, h + 0.02, 0.035, 0.005), x, y, z, ry); const m = new THREE.MeshBasicMaterial({ map: live && RM.viewOk && RM.view ? RM.view.texture : screenPic(k), toneMapped: false, color: new THREE.Color(1, 1, 1).multiplyScalar(composer ? 1.25 : 1) }); ROOM.disp.push(m);
  const me = roomAdd(new THREE.PlaneGeometry(w, h), m, x + Math.sin(ry) * 0.019, y, z + Math.cos(ry) * 0.019); me.rotation.y = ry; me.userData.sign = true;
}
function plantAt(x, z, k = 0) { const [n, h] = [['potted_plant_01', 1.35], ['potted_plant_02', 0.95], ['potted_plant_01', 1.7]][k % 3]; prop(n, x, 0, z, k * 1.7, { h, solid: [0.24, 0.24], alt: () => roomAdd(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 16), roomMat('#6a4030'), x, 0.2, z) }); }
