'use strict';
// Hydraulic erosion: drops of rain land on the ground one by one, run downhill, pick up soil where they're fast and drop
// it where they slow. Used twice: by tools/build_erosion.mjs on a tile of noise (assets/tex/erode_w.jpg and eroded.js: the
// gullies you see on open ground and on the far mountains), and here, as a city loads, on its real wild hills.
// H: heights in cells of one unit, nx x nz (wrap: the edges meet); mask: how freely each cell may change, 0-1.
// Fills flow (how much water passed) and sed (what it left behind).
function erode(H, nx, nz, o) {
  const { drops, seed = 1, wrap = false, mask = null, life = 32, inertia = 0.06, capacity = 5, erosion = 0.3, deposit = 0.3, evap = 0.02, gravity = 4, minSlope = 0.004, radius = 2, cells = null } = o;
  const N = nx * nz, flow = new Float32Array(N), sed = new Float32Array(N), R = []; let s = seed >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let sum = 0; for (let b = -radius; b <= radius; b++) for (let a = -radius; a <= radius; a++) { const w = radius + 0.5 - Math.hypot(a, b); if (w > 0) { R.push(a, b, w); sum += w; } } for (let i = 2; i < R.length; i += 3) R[i] /= sum;
  const at = wrap ? (i, j) => ((j % nz + nz) % nz) * nx + (i % nx + nx) % nx : (i, j) => j * nx + i;
  for (let d = 0; d < drops; d++) {
    let x, z; if (cells) { const c = cells[(rnd() * cells.length) | 0]; x = c % nx + rnd(); z = Math.floor(c / nx) + rnd(); } else { x = rnd() * nx; z = rnd() * nz; }
    let dx = 0, dz = 0, v = 1, water = 1, load = 0;
    for (let k = 0; k < life; k++) {
      const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j; if (!wrap && (i < radius || j < radius || i >= nx - radius - 1 || j >= nz - radius - 1)) break;
      const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), e = at(i + 1, j + 1); if (mask && mask[a] <= 0) break;
      const ha = H[a], hb = H[b], hc = H[c], he = H[e], h = (ha * (1 - fx) + hb * fx) * (1 - fz) + (hc * (1 - fx) + he * fx) * fz;
      dx = dx * inertia - ((hb - ha) * (1 - fz) + (he - hc) * fz) * (1 - inertia); dz = dz * inertia - ((hc - ha) * (1 - fx) + (he - hb) * fx) * (1 - inertia);
      const L = Math.hypot(dx, dz); if (L < 1e-9) break; dx /= L; dz /= L; x += dx; z += dz; flow[a] += water;
      const i2 = Math.floor(x), j2 = Math.floor(z), gx = x - i2, gz = z - j2; if (!wrap && (i2 < radius || j2 < radius || i2 >= nx - radius - 1 || j2 >= nz - radius - 1)) break;
      const h2 = (H[at(i2, j2)] * (1 - gx) + H[at(i2 + 1, j2)] * gx) * (1 - gz) + (H[at(i2, j2 + 1)] * (1 - gx) + H[at(i2 + 1, j2 + 1)] * gx) * gz, dh = h2 - h, cap = Math.max(-dh, minSlope) * v * water * capacity;
      if (load > cap || dh > 0) {
        const q = dh > 0 ? Math.min(dh, load) : (load - cap) * deposit, m = mask ? mask[a] : 1; load -= q; sed[a] += q;
        H[a] += q * (1 - fx) * (1 - fz) * m; H[b] += q * fx * (1 - fz) * m; H[c] += q * (1 - fx) * fz * m; H[e] += q * fx * fz * m;
      } else {
        const q = Math.min((cap - load) * erosion, -dh); for (let r = 0; r < R.length; r += 3) { const p = at(i + R[r], j + R[r + 1]); H[p] -= q * R[r + 2] * (mask ? mask[p] : 1); } load += q;
      }
      v = Math.sqrt(Math.max(0.01, v * v - dh * gravity)); water *= 1 - evap;
    }
  }
  return { flow, sed };
}
if (typeof module !== 'undefined') module.exports = { erode };

// ---------------------------------------------------------------- the city's own ground
// What the water did, one texel per 40 m of map, for the ground's shader: red: water ran here, green: it left soil here,
// blue: how steep (1 = 45 degrees), alpha: how wild (0 beside streets and buildings, 1 out in the hills)
const ECO = { map: { value: null }, box: { value: null }, dry: { value: 0 }, sun: { value: null }, img: { value: null }, imgBox: { value: null } };
// rain on the wild hills (H: the height grid prepHeights has just made). Streets and buildings, and everything within
// 80 m of them, stay exactly where they are, so nothing you ride on or walk up to changes.
function erodeCity(H, nx, nz, x0, z0, step) {
  const N = nx * nz, near = new Uint8Array(N).fill(5), m = MAP, mark = (x, z) => { const i = Math.round((x - x0) / step), j = Math.round((z - z0) / step); if (i >= 0 && j >= 0 && i < nx && j < nz) near[j * nx + i] = 0; };
  for (let i = 0; i < m.px.length - 1; i++) { mark(m.px[i], m.pz[i]); if (m.pE[i] !== m.pE[i + 1]) continue; const dx = m.px[i + 1] - m.px[i], dz = m.pz[i + 1] - m.pz[i], n = Math.hypot(dx, dz) / 25 | 0; for (let k = 1; k <= n; k++) mark(m.px[i] + dx * k / (n + 1), m.pz[i] + dz * k / (n + 1)); }
  for (let b = 0; b < m.bBox.length; b += 4) for (let x = m.bBox[b]; ; x += step) { for (let z = m.bBox[b + 1]; ; z += step) { mark(Math.min(x, m.bBox[b + 2]), Math.min(z, m.bBox[b + 3])); if (z >= m.bBox[b + 3]) break; } if (x >= m.bBox[b + 2]) break; }
  for (const r of m.lines) for (let i = 0; i < r.xs.length; i++) mark(r.xs[i], r.zs[i]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, l = landAt(x0 + i * step, z0 + j * step); if (l === 1 || l === 5 || i < 3 || j < 3 || i > nx - 4 || j > nz - 4) near[k] = 0; }
  // steps to the nearest of those (two sweeps)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let v = near[k]; if (i) v = Math.min(v, near[k - 1] + 1); if (j) v = Math.min(v, near[k - nx] + 1, i ? near[k - nx - 1] + 1 : 9, i < nx - 1 ? near[k - nx + 1] + 1 : 9); near[k] = v; }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let v = near[k]; if (i < nx - 1) v = Math.min(v, near[k + 1] + 1); if (j < nz - 1) v = Math.min(v, near[k + nx] + 1, i < nx - 1 ? near[k + nx + 1] + 1 : 9, i ? near[k + nx - 1] + 1 : 9); near[k] = v; }
  const mask = new Float32Array(N), cells = [], h = new Float32Array(N); let flow = null, sed = null;
  for (let k = 0; k < N; k++) { h[k] = H[k] / step; if (near[k] > 2) { mask[k] = near[k] > 4 ? 1 : near[k] > 3 ? 0.7 : 0.35; const i = k % nx, s = Math.max(Math.abs(h[k + 1] - h[k - 1]), Math.abs(h[k + nx] - h[k - nx])) / 2; void i; if (s > 0.02) cells.push(k); } }
  if (cells.length > 40) {
    // first the small shape 40 m of survey leaves out, worn from the start, then the rain
    for (let k = 0; k < N; k++) if (mask[k] > 0) { const s = Math.min(1, Math.hypot(h[k + 1] - h[k - 1], h[k + nx] - h[k - nx]) * 3); h[k] += (wornAt((k % nx) * step / 1900, Math.floor(k / nx) * step / 1900) - 0.5) * 0.55 * s * mask[k]; }
    ({ flow, sed } = erode(h, nx, nz, { drops: Math.min(60000, cells.length * 6), seed: 5, mask, cells, life: 40, radius: 1, capacity: 5, erosion: 0.22, deposit: 0.12 }));
    // (never more than 14 m from the surveyed ground)
    for (let k = 0; k < N; k++) if (mask[k] > 0) H[k] += clamp(h[k] * step - H[k], -14, 14);
  }
  const px = new Uint8Array(N * 4); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i, o = k * 4; px[o] = flow ? Math.min(255, Math.log(1 + flow[k]) * 52) : 0; px[o + 1] = sed ? Math.min(255, Math.sqrt(sed[k]) * 300) : 0; px[o + 2] = Math.min(255, Math.hypot(H[k + 1] - H[k - 1], H[k + nx] - H[k - nx]) / (2 * step) * 255); px[o + 3] = clamp((near[k] - 1) / 3, 0, 1) * 255; }
  if (ECO.map.value) ECO.map.value.dispose(); const t = ECO.map.value = new THREE.DataTexture(px, nx, nz, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  ECO.box.value = new THREE.Vector4(x0 - step / 2, z0 - step / 2, 1 / (nx * step), 1 / (nz * step)); return cells.length;
}
function ecoReady() { if (!ECO.map.value) { ECO.map.value = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat); ECO.map.value.needsUpdate = true; ECO.box.value = new THREE.Vector4(0, 0, 0, 0); } if (!ECO.imgBox.value) { ECO.imgBox.value = new THREE.Vector4(0, 0, 0, 0); ECO.img.value = _px(128, 128, 128); } ECO.sun.value = SUN; ECO.dry.value = { la: 0.8, vegas: 1, miami: 0.2, van: 0.1, nyc: 0.25 }[cityKey] || 0; return ECO; }
function ecoWild(x, z) { const t = ECO.map.value; if (!t || t.image.width < 2) return 0; const { data, width: w, height: h } = t.image, i = Math.round((x - HGT.x0) * HGT.inv), j = Math.round((z - HGT.z0) * HGT.inv); return i < 0 || j < 0 || i >= w || j >= h ? 0 : data[(j * w + i) * 4 + 3]; }
// the worn tile's height, 0-1, at (u, v) tiles (smooth between its points)
function wornAt(u, v) {
  const x = u * 256, y = v * 256, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, E = ERODED.h, q = (p, r) => E[((j + r) & 255) * 256 + ((i + p) & 255)];
  return ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b) / 255;
}
// ---------------------------------------------------------------- texture splatting
// Rock, gravel, sand, cracked earth, leaf litter, soil and grass on the same ground. Each has a weight (from the slope, from
// where water ran and left soil) and a height of its own (its photo): the highest at each spot shows, so gravel fills
// the cracks between rocks and grass gives way to earth along a ragged edge, not a blur.
const SPLAT_GLSL = `
uniform sampler2D splatA, splatB, wornMap, ecoMap, ecoImg; uniform vec4 ecoBox, ecoImgBox; uniform float ecoDry, ecoWet; uniform vec3 ecoSun, bareCol;
vec3 splatGround( vec3 land, vec3 base, float baseH, vec2 P, float green, float natural ) {
  vec4 eco = texture2D( ecoMap, ( P - ecoBox.xy ) * ecoBox.zw ); vec2 q = vec2( P.x * 0.8 + P.y * 0.6, P.y * 0.8 - P.x * 0.6 );
  vec3 w1 = texture2D( wornMap, P / 57.0 ).rgb, w2 = texture2D( wornMap, q / 341.0 ).rgb, A = texture2D( splatA, P / 3.3 ).rgb, B = texture2D( splatB, q / 3.9 ).rgb; vec3 A2 = texture2D( splatA, q / 17.0 ).rgb;
  float wild = eco.a, hilly = smoothstep( 0.02, 0.12, eco.b ), lum = dot( land, vec3( 0.3, 0.59, 0.11 ) ), wood = green * smoothstep( 0.33, 0.25, lum ), beach = smoothstep( 0.6, 0.66, lum ) * ( 1.0 - green );
  float run = max( w1.g * 0.55 + w2.g * 0.6, eco.r * 1.1 ), left = max( w1.b * 0.7 + w2.b * 0.5, eco.g ), ridge = w1.r * 0.5 + w2.r * 0.5, steep = eco.b * 1.5 + ( ridge - 0.5 ) * 0.7 * hilly;
  float g = 1.0 - green * 0.45;
  // weights
  float wBase = 0.62 + green * 0.2, wRock = smoothstep( 0.16, 0.46, steep ) * ( 0.45 + 0.85 * wild ) * mix( g, 1.0, wild * 0.6 ), wGrav = smoothstep( 0.55, 0.95, run ) * ( 0.35 + 0.75 * wild ) * g * ( 1.0 - 0.7 * wood ), wSand = max( beach, smoothstep( 0.4, 0.85, left ) * ( 0.3 + 0.5 * ecoDry ) * g ),
    wCrack = ecoDry * ( 1.0 - green ) * smoothstep( 0.55, 0.2, ridge ) * ( 1.0 - hilly ) * 0.72 * ( 1.0 - beach ), wLeaf = wood * ( 0.55 + 0.45 * B.r );
  float hB = wBase + baseH * 0.42, hR = ( wRock + ( A.r * 0.6 + A2.r * 0.4 ) * 0.5 ) * step( 0.02, wRock ), hG = ( wGrav + mix( A.b, B.b, 0.4 ) * 0.5 ) * step( 0.02, wGrav ), hS = ( wSand * 1.05 + A.g * 0.25 ) * step( 0.02, wSand ), hC = ( wCrack + B.g * 0.45 ) * step( 0.02, wCrack ), hL = ( wLeaf + B.r * 0.4 ) * step( 0.02, wLeaf );
  float top = max( max( max( hB, hR ), max( hG, hS ) ), max( hC, hL ) ) - 0.13; vec3 k1 = max( vec3( hB, hR, hG ) - top, 0.0 ), k2 = max( vec3( hS, hC, hL ) - top, 0.0 ); float ks = dot( k1, vec3( 1.0 ) ) + dot( k2, vec3( 1.0 ) );
  // colours: what's bare takes the colour of the city's own earth
  vec3 earth = mix( land, bareCol, green ), grey = vec3( dot( earth, vec3( 0.3, 0.59, 0.11 ) ) ); vec3 c = base * k1.x + mix( grey, earth, 0.55 ) * vec3( 1.02, 0.97, 0.9 ) * ( 0.25 + 1.5 * mix( A.r, A2.r, 0.35 ) ) * k1.y + mix( grey, earth, 0.45 ) * ( 0.3 + 1.35 * mix( A.b, B.b, 0.4 ) ) * k1.z
    + mix( earth * vec3( 1.2, 1.12, 0.96 ), land, beach ) * ( 0.62 + 0.76 * A.g ) * k2.x + earth * vec3( 1.1, 1.04, 0.95 ) * ( 0.35 + 1.25 * B.g ) * k2.y + mix( vec3( 0.3, 0.22, 0.13 ), land, 0.35 ) * ( 0.35 + 1.4 * B.r ) * k2.z;
  c /= ks;
#ifdef SPLAT_FINE
  // the light on the worn ground's own slopes, and shade down in the gullies
  float e = 1.0 / 512.0; vec2 uv = P / 57.0, u2 = q / 341.0; float gx = texture2D( wornMap, uv + vec2( e, 0.0 ) ).r - texture2D( wornMap, uv - vec2( e, 0.0 ) ).r, gy = texture2D( wornMap, uv + vec2( 0.0, e ) ).r - texture2D( wornMap, uv - vec2( 0.0, e ) ).r;
  c *= clamp( 1.0 - ( gx * ecoSun.x + gy * ecoSun.z ) * 5.0 * mix( 0.12, 1.0, wild * hilly ), 0.45, 1.5 ) * mix( 1.0, 0.72 + 0.5 * ridge, 0.3 + 0.7 * wild * hilly );
#endif
  c *= 1.0 - ecoWet * ( 0.22 + 0.25 * smoothstep( 0.5, 0.95, run ) ); return mix( base, c, natural );
}`;
