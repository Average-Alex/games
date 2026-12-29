// Wheelie City — what's on top of buildings, for everywhere you look down from a hill, a ramp, a roof or a helicopter:
// the way up to the roof, cooling units in rows with ducts between them, extractor fans, vent pipes, skylights over
// workshops, solar panels in the sunny cities, now and then a terrace with tables. The machines are put together from
// scanned pieces (Poly Haven, CC0; tools/rooftops.py) and drawn with the other fittings (fittings.js), only round you.
// Also the roofing itself (seams, patches, where the rain stands) and the iron fire escapes. Medium and up.
'use strict';
Object.assign(FIT_KINDS, { rtu: 210, exhaust: 100, boxvent: 100, stack: 90, lamp: 60, coping: 130, esc_mid: 105, esc_top: 105, esc_bot: 105, esc_ladder: 105 });
const ROOF_COL = {
  la: ['#c9c2b4', '#a89f90', '#8b857b', '#d8d2c6', '#7a746c'], vegas: ['#d6cdbb', '#b8aa94', '#9a8f80', '#e0d9ca'], miami: ['#dcd8cc', '#c4beb0', '#a39d92', '#cfc2ae'],
  nyc: ['#6f6b66', '#8d8780', '#59565a', '#a19a8f', '#7c5f52'], van: ['#7d7f80', '#9b9c99', '#646669', '#aba79e'],
};
const roofColour = (b, out) => { const P = ROOF_COL[cityKey] || ROOF_COL.nyc; return out.set(P[Math.floor(hash2(b, 9) * P.length)]).multiplyScalar(0.86 + hash2(b, 4) * 0.28); };
// a roof's own directions: along its longest side, so seams and machines line up with the building
function roofAxes(xs, zs, n) { let l = 0, ux = 1, uz = 0; for (let k = 0; k < n; k++) { const j = (k + 1) % n, dx = xs[j] - xs[k], dz = zs[j] - zs[k], L = Math.hypot(dx, dz); if (L > l) { l = L; ux = dx / L; uz = dz / L; } } return [ux, uz]; }
const roofUV = (A, x, z) => [(x * A[0] + z * A[1]) / 6, (z * A[0] - x * A[1]) / 6];

// I: the building (map.js); put: its fittings; roof: plain roofing; sky: panels and glass
function dressRoof(put, roof, sky, W, I) {
  if (!facOn() || I.pitched || I.lift || I.dome || I.flatTop === false || I.area < 70 || I.h > 260 || I.h < 3.4 || PADS.some((p) => p.bi === I.b)) return;
  const { b, style, col } = I, H = (...k) => hash2(b, ...k, 60), xs = I.crown ? I.crown.xs : I.xs, zs = I.crown ? I.crown.zs : I.zs, n = I.n, [ux, uz] = roofAxes(xs, zs, n), vx = -uz, vz = ux, rich = quality === 'med' ? 0.5 : 1;
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let k = 0; k < n; k++) { const u = (xs[k] - I.cx) * ux + (zs[k] - I.cz) * uz, v = (xs[k] - I.cx) * vx + (zs[k] - I.cz) * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const at = (u, v) => [I.cx + ux * u + vx * v, I.cz + uz * u + vz * v], inn = (u, v) => { const [x, z] = at(u, v); return inOutline(xs, zs, x, z); }, h = I.h, taken = [], area = Math.abs(outlineArea(xs, zs));
  let deck = h; const plant = plantOf(b, h, I.area);
  if (plant && insideBuilding(b, I.cx, I.cz, 0)) taken.push([(u0 + u1) / 2 * plant.f, (v0 + v1) / 2 * plant.f, (u1 - u0) / 2 * plant.f + 0.6, (v1 - v0) / 2 * plant.f + 0.6]); else if (I.area > 250 && h <= 45) taken.push([0, 0, 5.4, 5.4]);
  const free = (u, v, w, d) => { for (const t of taken) if (Math.abs(u - t[0]) < w + t[2] && Math.abs(v - t[1]) < d + t[3]) return false; for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (!inn(u + a * (w + 0.9), v + c * (d + 0.9))) return false; return true; };
  let salt = 0;
  // room for something this wide and deep (halves), looked for near a line of its own
  const room = (w, d, tries = 7) => { for (let i = 0; i < tries; i++) { salt++; const u = lerp(u0 + w + 1, u1 - w - 1, H(salt, 1)), v = lerp(v0 + d + 1, v1 - d - 1, H(salt, 2)); if (u1 - u0 > 2 * w + 2 && v1 - v0 > 2 * d + 2 && free(u, v, w, d)) { taken.push([u, v, w + 0.25, d + 0.25]); return [u, v]; } } return null; };
  const yawU = Math.atan2(ux, uz), yawV = Math.atan2(vx, vz), put2 = (k, u, v, y, yaw, s = 1) => { const [x, z] = at(u, v); put(k, x, y, z, yaw, s); };
  const quad = (buf, a, c, d, e, nx, ny, nz, cl, uv) => { [a, c, d, a, d, e].forEach((p, i) => { const [x, z] = at(p[0], p[1]), t = uv ? uv[[0, 1, 2, 0, 2, 3][i]] : [0, 0]; buf.v(x, p[2], z, ux * nx + vx * nz, ny, uz * nx + vz * nz, cl, t[0], t[1]); }); };
  const block = (u, v, w, d, y0, y1, cl) => { const P = (a, c, y) => [u + a * w, v + c * d, y]; quad(roof, P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1), 0, 0, 1, cl); quad(roof, P(-1, -1, y0), P(1, -1, y0), P(1, -1, y1), P(-1, -1, y1), 0, 0, -1, cl); quad(roof, P(1, -1, y0), P(1, 1, y0), P(1, 1, y1), P(1, -1, y1), 1, 0, 0, cl); quad(roof, P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1), -1, 0, 0, cl); quad(roof, P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1), 0, 1, 0, cl); };
  const work = style === 'industrial', offices = style === 'office' || style.startsWith('glass'), homes = !work && !offices, c0 = col.clone().multiplyScalar(0.82);
  // the stairs' way out, on the smaller ones (the bigger ones have a lift house: map.js)
  if (I.area <= 250 && h > 6 && H(11) < 0.8) { const p = room(1.3, 1.9); if (p) { block(p[0], p[1], 1.3, 1.9, h, h + 2.5, c0); block(p[0], p[1], 1.42, 2.02, h + 2.5, h + 2.62, c0.clone().multiplyScalar(0.7)); put2('door', p[0], p[1] + 1.95, h, yawV, 0.78); put2('lamp', p[0] + 1.02, p[1] + 1.98, h + 1.75, yawV); } }
  // a terrace: boards, planters round the edge, tables
  if (homes && h > 8 && h < 75 && area > 200 && H(12) < (cityKey === 'miami' ? 0.4 : cityKey === 'la' || cityKey === 'nyc' ? 0.3 : 0.2)) {
    const w = 3 + H(13) * 1.6, d = 2.4 + H(14), p = room(w, d); if (p) { const wood = new THREE.Color(['#8a6a4a', '#75604c', '#9a7a56'][Math.floor(H(15) * 3)]); block(p[0], p[1], w, d, h, h + 0.13, wood);
      for (let i = 0; i < 4; i++) { put2(i % 2 ? 'planter_low' : 'planter', p[0] - w + 0.6 + i * (2 * w - 1.2) / 3, p[1] - d + 0.35, h + 0.13, yawV); if (i % 2 === 0) put2('shrub', p[0] - w + 0.6 + i * (2 * w - 1.2) / 3, p[1] - d + 0.35, h + 0.45, H(i, 16) * 6, 0.7); }
      for (const s of [-1, 1]) { const tu = p[0] + s * w * 0.48, tv = p[1] + d * 0.25; put2('table', tu, tv, h + 0.13, yawV); for (const q of [-1, 1]) put2('chair', tu + q * 0.72, tv + 0.1, h + 0.13, yawV + q * -1.5); } }
  }
  // glass set in the roof of a workshop, in rows
  if ((work || (h < 9 && area > 500 && H(17) < 0.35)) && area > 260) { const k = Math.min(8, Math.floor((u1 - u0) / 7)); let c = 0; for (let i = 0; i < k && c < 8; i++) { const u = u0 + 3.5 + i * 7, v = (H(18) - 0.5) * (v1 - v0) * 0.3, d = Math.min(4.2, (v1 - v0) * 0.18); if (!free(u, v, 1, d)) continue; taken.push([u, v, 1.2, d + 0.2]); c++; block(u, v, 1, d, h, h + 0.32, c0);
    const m = Math.max(1, Math.round(d * 2 / 1.1)), y = h + 0.33, t = h + 0.86; quad(sky, [u - 1, v - d, y], [u - 1, v + d, y], [u, v + d, t], [u, v - d, t], -0.47, 0.88, 0, null, [[0.5, 0], [0.5, m], [1, m], [1, 0]]); quad(sky, [u + 1, v - d, y], [u + 1, v + d, y], [u, v + d, t], [u, v - d, t], 0.47, 0.88, 0, null, [[0.5, 0], [0.5, m], [1, m], [1, 0]]); } }
  // solar panels, leaning towards the south
  if (h < 60 && area > 130 && H(19) < (work ? 0.4 : { la: 0.34, vegas: 0.34, miami: 0.26, nyc: 0.12, van: 0.1 }[cityKey] ?? 0.1)) {
    const alongU = Math.abs(uz) < 0.72, m = Math.min(9, Math.max(3, Math.floor((u1 - u0) / 3.4))), rows = Math.min(7, 2 + Math.floor(area / 190)), w = m * 0.52, d = rows * 0.85, p = room(w, d, 12);
    if (p) { const s = (alongU ? vz : vz) > 0 ? 1 : -1; for (let r = 0; r < rows; r++) { const v = p[1] - d + 0.85 + r * 1.7, lo = v + s * 0.5, hi = v - s * 0.5; quad(sky, [p[0] - w, lo, h + 0.22], [p[0] + w, lo, h + 0.22], [p[0] + w, hi, h + 0.6], [p[0] - w, hi, h + 0.6], 0, 0.93, 0.36 * s, null, [[0, 0], [0, m], [0.5, m], [0.5, 0]]); quad(roof, [p[0] - w, hi, h], [p[0] + w, hi, h], [p[0] + w, hi, h + 0.59], [p[0] - w, hi, h + 0.59], 0, 0, -s, _facC.setRGB(0.35, 0.36, 0.37)); } }
  }
  // cooling: big units in a row on offices and shops, with a duct from each; smaller ones on homes
  const big = Math.round(rich * Math.min(9, work ? 1 + area / 900 : offices ? 1 + area / 260 : I.shop ? area / 420 : area / 1100)), across = H(20) < 0.5;
  for (let i = 0, row = null; i < big; i++) {
    let p = null; if (row) { const q = [row[0] + 3.4 * row[2], row[1]]; if (free(q[0], q[1], 1.05, 1.35)) { p = q; taken.push([p[0], p[1], 1.3, 1.6]); row[0] = q[0]; } } if (!p) { p = room(1.05, 1.35); if (!p) break; row = [p[0], p[1], p[0] < 0 ? 1 : -1]; }
    const s = 0.9 + 0.25 * H(21); block(p[0], p[1], 1.1 * s, 1.4 * s, h, h + 0.22, _facC.setRGB(0.3, 0.3, 0.31)); put2('rtu', p[0], p[1], h + 0.2, across ? yawV : yawV + Math.PI, s);
    if (H(i, 22) < 0.7) for (let j = 0; j < 3; j++) { const v = p[1] + 2.4 + j * 1.78; if (!inn(p[0] + 0.5, v + 1.4) || taken.some((t) => t[1] !== p[1] && Math.abs(p[0] - t[0]) < 0.6 + t[2] && Math.abs(v - t[1]) < 1 + t[3])) break; put2('duct', p[0], v, h + 0.35, yawV); }
  }
  if (homes || work) for (let r = 0, k = Math.round(rich * (1 + area / 300)); r < Math.min(k, 5); r++) { const c = 2 + Math.floor(H(r, 23) * 3), p = room(c * 0.68, 0.5); if (p) for (let i = 0; i < c; i++) put2(H(r, i, 24) < 0.3 ? 'ac_rust' : 'ac', p[0] + (i - (c - 1) / 2) * 1.32, p[1], h + 0.06, yawV, 1.25); }
  // vents and pipes, wherever a bathroom or a kitchen is underneath
  for (let i = 0, k = Math.round(rich * clamp(3 + area / 70, 3, 16)); i < k; i++) { const p = room(0.35, 0.35, 3); if (!p) continue; const r = H(i, 25); if (r < 0.32) put2('stack', p[0], p[1], h - 0.9 - H(i, 26) * 0.5, 0); else if (r < 0.7) put2('exhaust', p[0], p[1], h, H(i, 27) * 6, 0.9 + H(i, 28) * 0.5); else put2('boxvent', p[0], p[1], h, yawU, 0.9 + H(i, 28) * 0.5); }
}

// ---------------------------------------------------------------- fire escapes
// F(along, out): a spot by the wall; s0: where it starts along it; ys: the height of each landing
function fireEscape(put, F, s0, ys, flr) {
  const [, , nx, nz] = F.d, yaw = Math.atan2(nx, nz), sy = flr / 3, [x, z] = F(s0 + 2.4, 0.74);
  ys.forEach((y, i) => put(i === ys.length - 1 ? 'esc_top' : i ? 'esc_mid' : 'esc_bot', x, y - 0.77 * sy, z, yaw, [1, sy, 1]));
  const [lx, lz] = F(s0 + 0.55, 1.42), y = ys[0], b = Math.max(2.2, y - 3.1); put('esc_ladder', lx, b, lz, yaw, [0.8, (y + 0.9 - b) / 6.47, 1]);
}

// ---------------------------------------------------------------- the roofing
const ROOF_HEAD = `
float rfH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float rfN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( rfH( i ), rfH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( rfH( i + vec2( 0.0, 1.0 ) ), rfH( i + 1.0 ), f.x ), f.y ); }`;
const ROOF_BODY = `
{ vec3 rn = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); if ( abs( ( vec4( rn, 0.0 ) * viewMatrix ).y ) > 0.95 ) {
  // rolls of felt a metre wide with tarred seams, squares that have been mended, and stains where the rain stands
  vec2 P = vUv * 6.0, fw = fwidth( P ); float id = fract( dot( floor( vColor.rgb * 255.0 + 0.5 ), vec3( 0.137, 0.271, 0.419 ) ) ), near = 1.0 - smoothstep( 0.12, 0.7, max( fw.x, fw.y ) ), felt = step( 0.3, id ), rw = 1.05 + 0.5 * fract( id * 7.0 );
  float cl = floor( P.x / rw ), dx = abs( fract( P.x / rw ) - 0.5 ), len = 9.0, py = P.y + rfH( vec2( cl, id * 91.0 ) ) * len, rl = floor( py / len ), dy = abs( fract( py / len ) - 0.5 );
  float s = max( smoothstep( 0.5 - ( 0.035 + fw.x ) / rw, 0.5 - fw.x * 0.3 / rw, dx ), smoothstep( 0.5 - ( 0.035 + fw.y ) / len, 0.5 - fw.y * 0.3 / len, dy ) );
  vec3 c = diffuseColor.rgb; c *= 1.0 + felt * ( ( rfH( vec2( cl, rl + id * 57.0 ) ) - 0.5 ) * 0.2 - 0.34 * s * near );
  vec2 pc = P / vec2( 5.7, 4.3 ) + id * 31.0, pi = floor( pc ), pf = fract( pc ); float pr = rfH( pi + 3.3 ); vec2 lo = vec2( 0.12 + 0.25 * rfH( pi + 7.1 ), 0.12 + 0.25 * rfH( pi + 9.4 ) ), hi = lo + vec2( 0.2 + 0.4 * rfH( pi + 1.7 ), 0.2 + 0.4 * rfH( pi + 5.9 ) ), e = min( pf - lo, hi - pf ) * vec2( 5.7, 4.3 ); float pe = min( e.x, e.y );
  if ( pr > 0.72 ) { float in_ = smoothstep( 0.0, 0.02 + fw.x, pe ); c = mix( c, c * ( pr > 0.86 ? 0.62 : 1.28 ), in_ ); c *= 1.0 - 0.35 * near * in_ * ( 1.0 - smoothstep( 0.06, 0.1 + fw.x, pe ) ); }
  float w = rfN( P * 0.17 + id * 40.0 ) * 0.65 + rfN( P * 0.61 ) * 0.25 + rfN( P * 2.3 ) * 0.1, st = smoothstep( 0.56, 0.66, w ), rim = smoothstep( 0.5, 0.56, w ) * ( 1.0 - st );
  c *= ( 1.0 - 0.3 * st ) * ( 1.0 + 0.1 * rim ) * ( 0.86 + 0.28 * rfN( P * 0.07 + 9.0 ) ); diffuseColor.rgb = c; roughnessFactor *= 1.0 - 0.25 * st;
} }`;
function roofMaterial(m) {
  if (!m.isMeshStandardMaterial) return m; const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.defines.USE_UV = '';
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + ROOF_HEAD).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + ROOF_BODY); };
  m.customProgramCacheKey = () => 'roof' + key.call(m); return m;
}
// solar cells in one half of the picture, roof glazing in the other
let _roofGlass = null;
function roofGlassMat() {
  if (_roofGlass) return _roofGlass; const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#c4c9cc'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#0c1a33'; g.fillRect(5, 7, 246, 242); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { g.fillStyle = `hsl(${218 + (i * 7 + j * 3) % 5},${52 + (i + j) % 3 * 5}%,${13 + (i * 5 + j * 11) % 4}%)`; g.fillRect(8 + i * 40.5, 10 + j * 40, 38.5, 38); } g.fillStyle = 'rgba(200,215,230,.35)'; for (let i = 0; i < 12; i++) g.fillRect(17 + i * 20.2, 8, 1, 240);
  const s = g.createLinearGradient(256, 0, 512, 0); s.addColorStop(0, '#5f7a86'); s.addColorStop(1, '#93aeb8'); g.fillStyle = s; g.fillRect(256, 0, 256, 256); g.fillStyle = '#dfe2e0'; g.fillRect(256, 0, 256, 12); g.fillRect(256, 0, 10, 256); g.fillRect(502, 0, 10, 256); g.fillStyle = 'rgba(70,66,52,.25)'; for (let i = 0; i < 40; i++) g.fillRect(266 + (i * 53) % 230, (i * 91) % 256, 3 + i % 9, 14 + i % 30);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return _roofGlass = new THREE.MeshStandardMaterial({ map: t, roughness: 0.16, metalness: 0.2, envMapIntensity: 0.65, side: THREE.DoubleSide });
}
