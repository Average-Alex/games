'use strict';
// Wheelie City — grass and leaves you can touch. Real blades (bent strips, not a flat picture) stand on every lawn, park
// and forest floor around you; close trees, hedges and bushes grow single folded leaves that stick out of the crown.
// All of it moves: gusts cross the lawns in waves, crowns sway, leaves flutter, and whatever goes through (your bike, your
// feet, cars, people, a helicopter's downwash) pushes it aside. Grass that's been ridden or walked on stays down a while.
//
//   FLW     what every plant's shader shares: time, wind, what's pushing where, the trampled-ground map
//   GRASS   8 m squares of lawn round the camera, three levels of detail
//   LEAFY   the single leaves on the nearest trees, hedges and bushes
//   BITS    leaves and clippings in the air

const FLW = {
  t: { value: 0 }, wind: { value: new THREE.Vector3(0.8, 0.6, 0.5) },                       // (which way it blows, how hard)
  push: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -1e4, 0, 1)) }, pushV: { value: new Float32Array(6) },
  wash: { value: new THREE.Vector4(0, 0, 1, 0) }, eye: { value: new THREE.Vector3() }, trod: { value: null }, trodC: { value: new THREE.Vector2() },
  gR: { value: 40 }, lR: { value: 24 },
};
const FL_Q = { low: { R: 16, n: 11, leaf: 0 }, med: { R: 26, n: 13, leaf: 15 }, high: { R: 38, n: 22, leaf: 24 }, ultra: { R: 50, n: 34, leaf: 32 } };
const flQ = () => FL_Q[quality] || FL_Q.med;
const FL_WIND = `
uniform float flT; uniform vec3 flWind, flEye; uniform vec4 flPush[6], flWash; uniform float flPushV[6];
float flGust( vec2 p ) { vec2 w = flWind.xy; float a = dot( p, w ), b = dot( p, vec2( -w.y, w.x ) );
  float g = sin( a * 0.33 - flT * 2.1 + sin( b * 0.19 + flT * 0.3 ) * 1.6 ) * 0.5 + 0.5; return ( 0.3 + 0.7 * g * g ) * ( 0.75 + 0.25 * sin( a * 0.071 - flT * 0.5 + b * 0.05 ) ); }`;
const flUniforms = (sh) => Object.assign(sh.uniforms, { flT: FLW.t, flWind: FLW.wind, flEye: FLW.eye, flPush: FLW.push, flPushV: FLW.pushV, flWash: FLW.wash, flR: FLW.lR });
const flKey = (mat, k) => { const old = mat.customProgramCacheKey; mat.customProgramCacheKey = function () { return k + (old ? old.call(this) : ''); }; };

// ---------------------------------------------------------------- wind and touch for the trees
// kind: 'card' (leaf clusters, boughs, fronds), 'leaf' (the single leaves), 'trunk'
function flSway(mat, kind, tip = 'uv.y') {
  const old = mat.onBeforeCompile;
  mat.onBeforeCompile = function (sh, r) {
    if (old) old.call(this, sh, r);
    flUniforms(sh);
    const leaf = kind === 'leaf';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FL_WIND + (leaf ? '\nuniform float flR; attribute vec4 aStem;' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{
  mat4 flM = modelMatrix * instanceMatrix; vec3 flS = vec3( dot( flM[0].xyz, flM[0].xyz ), dot( flM[1].xyz, flM[1].xyz ), dot( flM[2].xyz, flM[2].xyz ) );
  vec3 at0 = flM[3].xyz; ${leaf ? `vec3 stemW = ( flM * vec4( aStem.xyz, 1.0 ) ).xyz; float near = 1.0 - smoothstep( flR * 0.72, flR, distance( stemW, flEye ) ); transformed = aStem.xyz + ( transformed - aStem.xyz ) * near;` : ''}
  vec3 wp = ( flM * vec4( transformed, 1.0 ) ).xyz; float hh = max( 0.0, transformed.y ) * sqrt( flS.y ), g = flGust( at0.xz ) * flWind.z, ph = at0.x * 1.7 + at0.z * 2.3;
  float bow = hh * hh * 0.0052 / ( 1.0 + hh * 0.05 ); vec3 d = vec3( flWind.x, 0.0, flWind.y ) * bow * ( g * 1.3 + sin( flT * 1.7 + ph ) * 0.22 * flWind.z );
  ${kind === 'trunk' ? '' : `float shake = 0.0; vec3 off = vec3( 0.0 );
  for ( int i = 0; i < 6; i ++ ) { vec3 v = wp - flPush[i].xyz; float r = flPush[i].w, q = length( v ); if ( q < r ) off += v / max( q, 0.05 ) * ( r - q ) * 0.8; shake += flPushV[i] * smoothstep( r * 3.2, r * 0.8, q ); }
  { vec2 v = wp.xz - flWash.xy; float q = length( v ), k = flWash.w * smoothstep( flWash.z, flWash.z * 0.2, q ); shake += k; off.xz += v / max( q, 0.3 ) * k * 0.3; }
  float tipK = ${leaf ? 'length( transformed - aStem.xyz ) * 4.0' : 'clamp( ' + tip + ', 0.0, 1.0 )'}, own = ${leaf ? 'aStem.w' : 'dot( floor( position * 1.5 ), vec3( 1.3, 2.1, 1.7 ) )'} + ph;
  float fl = ( 0.35 + g ) * flWind.z + shake * 1.4; vec3 nW = normalize( mat3( flM ) * normal );
  d += off + ( nW * sin( flT * ( 3.1 + fract( own ) * 1.8 ) + own * 6.3 ) + vec3( 0.0, 0.6, 0.0 ) * sin( flT * 4.3 + own * 4.1 ) + vec3( flWind.y, 0.0, -flWind.x ) * sin( flT * 2.3 + own * 5.0 ) * 0.7 ) * fl * tipK * ${leaf ? '0.035' : kind === 'frond' ? '0.11' : '0.05'} + nW * sin( flT * 23.0 + own * 9.0 ) * shake * tipK * 0.03;`}
  transformed += ( transpose( mat3( flM ) ) * d ) / max( flS, vec3( 1e-6 ) );
}
#endif`);
  };
  flKey(mat, 'flsway' + kind + tip); return mat;
}
// Leaves and blades let light through: the side away from the sun glows green instead of going black. Uses the same
// shadowed light as everything else. (And a card's back is lit like its front: its normal stands for the whole crown.)
const FL_THROUGH = `
void RE_Direct_Leaf( const in IncidentLight directLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  RE_Direct_Physical( directLight, geometry, material, reflectedLight );
  float back = saturate( - dot( geometry.normal, directLight.direction ) * 0.7 + 0.3 ), look = pow( saturate( - dot( geometry.viewDir, directLight.direction ) ), 4.0 );
  reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3( 0.95, 0.95, 0.5 ) * ( back * FL_THIN + look * FL_THIN * 1.6 );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf`;
function flThin(mat, thin, edge = 0) {
  const old = mat.onBeforeCompile;
  mat.onBeforeCompile = function (sh, r) {
    if (old) old.call(this, sh, r);
    let f = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal ); geometryNormal = normal;');
    // (a leaf's own green is a dusty one: the photographs, lit by a strong sun, came out lime)
    if (mat.map) { f = f.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ) * vec3( 1.1, 1.02, 0.78 ), 0.42 ) * 0.86;'); if (!mat.isMeshStandardMaterial) sh.fragmentShader = f; }
    if (mat.isMeshStandardMaterial) f = f.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n#define FL_THIN ' + thin.toFixed(3) + FL_THROUGH);
    else f = sh.fragmentShader.replace(/\(\s*gl_FrontFacing\s*\)\s*\?\s*(vLightFront|vIndirectFront)\s*:\s*\w+/g, '$1');          // (Low: a blade's back is lit like its front)
    // (a card seen edge-on is a torn streak: it goes, and the ones facing you carry the crown)
    if (edge) f = f.replace('#include <alphatest_fragment>', 'vec3 flN = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); diffuseColor.a *= smoothstep( 0.12, 0.42, abs( dot( flN, normalize( vViewPosition ) ) ) );\n#include <alphatest_fragment>');
    sh.fragmentShader = f;
  };
  flKey(mat, 'flthin' + thin + edge); return mat;
}

// ---------------------------------------------------------------- trampled ground
// 64 m round you at 25 cm: which way the grass was pushed (r, g) and how flat it is (b). It wraps, so it moves with you.
const TROD = { N: 256, S: 64, a: null, tex: null, row: 0, cx: 0, cz: 0, dirty: false };
function trodInit() {
  if (TROD.tex) return;
  TROD.a = new Uint8Array(TROD.N * TROD.N * 4); for (let i = 0; i < TROD.a.length; i += 4) TROD.a[i] = TROD.a[i + 1] = 128;
  const t = TROD.tex = FLW.trod.value = new THREE.DataTexture(TROD.a, TROD.N, TROD.N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
}
function trodMove(x, z) {
  const N = TROD.N, k = N / TROD.S, cx = Math.floor(x * k), cz = Math.floor(z * k), a = TROD.a, h = N / 2;
  const wipe = (col, i) => { const w = ((i % N) + N) % N; for (let j = 0; j < N; j++) { const o = (col ? j * N + w : w * N + j) * 4; a[o] = a[o + 1] = 128; a[o + 2] = 0; } };
  const go = (from, to, col) => { const n = to - from; if (!n) return; if (Math.abs(n) >= N) { for (let i = 0; i < N; i++) wipe(col, i); return; } for (let i = 1; i <= Math.abs(n); i++) wipe(col, n > 0 ? from + h + i - 1 : from - h - i); TROD.dirty = true; };
  go(TROD.cx, cx, true); go(TROD.cz, cz, false); TROD.cx = cx; TROD.cz = cz; FLW.trodC.value.set(x, z);
}
// something of radius r stands at (x, z), moving (vx, vz): push the grass out and along, and press it down by k
function trodPress(x, z, r, k, vx = 0, vz = 0) {
  const N = TROD.N, s = N / TROD.S, fx = x * s, fz = z * s, R = r * s, a = TROD.a; if (Math.abs(fx - TROD.cx) > N / 2 - 6 || Math.abs(fz - TROD.cz) > N / 2 - 6) return;
  const L = Math.hypot(vx, vz), m = L > 0.5 ? 0.9 / L : 0;
  for (let j = Math.floor(fz - R); j <= fz + R; j++) for (let i = Math.floor(fx - R); i <= fx + R; i++) {
    const dx = i + 0.5 - fx, dz = j + 0.5 - fz, q = Math.hypot(dx, dz) / R; if (q >= 1) continue;
    const w = k * Math.min(1, (1 - q) * 2.2), o = ((((j % N) + N) % N) * N + ((i % N) + N) % N) * 4; if (w * 255 < a[o + 2]) continue;
    const ox = dx / R + vx * m, oz = dz / R + vz * m, l = Math.max(1, Math.hypot(ox, oz));
    a[o] = 128 + 127 * ox / l; a[o + 1] = 128 + 127 * oz / l; a[o + 2] = w * 255;
  }
  TROD.dirty = true;
}
let _flRise = 0;
function trodRise(dt) {           // it stands back up over about a quarter of a minute
  _flRise += dt * 16; const n = Math.floor(_flRise); if (n < 1) return; _flRise -= n;
  const a = TROD.a; let any = false; for (let i = 2; i < a.length; i += 4) if (a[i]) { a[i] = a[i] > n ? a[i] - n : 0; any = true; } if (any) TROD.dirty = true;
}

// ---------------------------------------------------------------- grass
const GRASS = { on: false, g: null, mat: null, sq: new Map(), pool: [], base: null, L: 8, key: '', todo: [], ci: 1e9, cj: 1e9 };
// a tuft: blades fanned round a point. position: (side -1..1, how far up 0..1, blade number); aBlade: heading, root x/z, height
function grassTuft(blades, segs, seed) {
  const r = mulberry(seed), P = [], B = [], I = [];
  for (let b = 0; b < blades; b++) {
    const a = b / blades * TAU + r() * 0.9, R = 0.02 + r() * 0.16, ra = r() * TAU, bl = [a, Math.cos(ra) * R, Math.sin(ra) * R, 0.55 + r() * 0.55], v0 = P.length / 3;
    for (let k = 0; k < segs; k++) for (const s of [-1, 1]) { P.push(s, k / segs, b / blades); B.push(...bl); }
    P.push(0, 1, b / blades); B.push(...bl);
    for (let k = 0; k < segs - 1; k++) { const v = v0 + k * 2; I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    const v = v0 + (segs - 1) * 2; I.push(v, v + 1, v + 2);
  }
  return { position: new THREE.Float32BufferAttribute(P, 3), aBlade: new THREE.Float32BufferAttribute(B, 4), index: new THREE.Uint16BufferAttribute(I, 1) };
}
function grassMaterial() {
  const low = quality === 'low', m = low ? flThin(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 0) : flThin(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, metalness: 0, envMapIntensity: 0.5 }), 0.2), eco = !low, old = m.onBeforeCompile;
  m.onBeforeCompile = function (sh, r) {
    old.call(this, sh, r); flUniforms(sh); Object.assign(sh.uniforms, { flTrod: FLW.trod, flTrodC: FLW.trodC, flGR: FLW.gR });
    if (eco) { const E = ecoReady(); Object.assign(sh.uniforms, { ecoMap: E.map, ecoBox: E.box, ecoImg: E.img, ecoImgBox: E.imgBox }); }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aBlade, aAt, aHow; attribute vec3 aCol; varying vec3 vGrass; uniform float flGR; uniform sampler2D flTrod; uniform vec2 flTrodC; ${eco ? 'uniform sampler2D ecoMap, ecoImg; uniform vec4 ecoBox, ecoImgBox;' : ''}
vec3 gPos;` + FL_WIND)
      .replace('#include <beginnormal_vertex>', `
vec3 gAt = ( modelMatrix * vec4( aAt.xyz, 1.0 ) ).xyz; float gD = distance( gAt, flEye ), gT = position.y;
float keep = mix( 1.0, 0.3, smoothstep( 7.0, flGR * 0.85, gD ) ), gH = aHow.x * aBlade.w * smoothstep( 0.0, 0.08, keep - aHow.y ) * ( 1.0 - smoothstep( flGR * 0.7, flGR, gD ) );
float gA = aBlade.x + aAt.w; vec2 gDir = vec2( sin( gA ), cos( gA ) ), gSide = vec2( gDir.y, -gDir.x ); float cr = cos( aAt.w ), sr = sin( aAt.w ); vec2 root = mat2( cr, -sr, sr, cr ) * aBlade.yz * ( 1.0 + gD * 0.03 ); vec2 gXZ = gAt.xz + root;
float gust = flGust( gXZ ), rnd = fract( aHow.y * 57.3 + position.z * 7.7 );
vec4 tr = texture2D( flTrod, gXZ / 64.0 ); tr.xy = tr.xy * 2.0 - 1.004; tr.z *= 1.0 - smoothstep( 26.0, 30.0, max( abs( gXZ.x - flTrodC.x ), abs( gXZ.y - flTrodC.y ) ) );
vec2 wv = gXZ - flWash.xy; float wq = length( wv ), wk = flWash.w * smoothstep( flWash.z, flWash.z * 0.25, wq );
vec2 bend = gDir * ( 0.25 + 0.5 * rnd ) + flWind.xy * flWind.z * ( gust * 1.05 + 0.13 * sin( flT * ( 5.0 + rnd * 3.0 ) + rnd * 40.0 ) ) * ( 1.0 - tr.z ) + tr.xy * tr.z * 1.9 + wv / max( wq, 0.5 ) * wk * ( 1.2 + 0.4 * sin( flT * 17.0 - wq * 1.4 + rnd * 3.0 ) );
float bL = length( bend ), bK = min( bL, 1.9 ) / max( bL, 0.001 ); bend *= bK; bL *= bK;
float wide = ${low ? '1.7' : '1.0'} * ( 0.0075 + 0.004 * rnd ) * ( 1.0 + gD * 0.09 ) * ( 0.75 + aHow.x * 1.3 ) * ( 1.0 - gT * gT * 0.75 );
gPos = vec3( root + bend * gT * gT * gH * 0.62 + gSide * position.x * wide, 0.0 ).xzy; gPos.y = gH * gT * ( 1.0 - 0.36 * bL * gT ) * ( 1.0 - 0.72 * tr.z ) - 0.03; gPos += aAt.xyz; if ( gH < 0.004 ) gPos = aAt.xyz - vec3( 0.0, 0.2, 0.0 );
vec3 objectNormal = normalize( vec3( gDir * 0.45 - bend * 0.35 + gSide * position.x * 0.55, 1.0 ).xzy );
vec3 gc = aCol; ${eco ? `{ vec2 P = gXZ; float wild = texture2D( ecoMap, ( P - ecoBox.xy ) * ecoBox.zw ).a; vec3 seen = texture2D( ecoImg, ( P - ecoImgBox.xy ) * ecoImgBox.zw ).rgb; seen = seen * seen * ( seen * 0.3 + 0.7 ) * 1.15; gc = mix( gc, max( seen, gc * 0.55 ), 0.6 * wild * aHow.z * step( 1e-9, ecoImgBox.z ) ); }` : ''}
gc = mix( gc, dot( gc, vec3( 0.3, 0.6, 0.1 ) ) * vec3( 1.1, 1.06, 0.64 ), 0.42 ) * 0.92; gc *= 0.82 + 0.36 * rnd; gc = mix( gc, dot( gc, vec3( 0.3, 0.6, 0.1 ) ) * vec3( 1.75, 1.35, 0.6 ), step( 0.9 - aHow.w * 0.35, rnd ) * 0.7 );
vGrass = gc * mix( 0.42, 1.42 + 0.28 * gust * flWind.z, gT ) * mix( vec3( 1.0 ), vec3( 1.1, 1.05, 0.72 ), gT );`)
      .replace('#include <begin_vertex>', 'vec3 transformed = gPos;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrass;').replace('#include <map_fragment>', 'diffuseColor.rgb = vGrass;');
  };
  flKey(m, 'flgrass' + (eco ? 'e' : '')); return m;
}
function grassStart() {
  trodInit(); const Q = flQ();
  if (GRASS.mat) GRASS.mat.dispose(); for (const s of [...GRASS.sq.values(), ...GRASS.pool]) if (s.me) { GRASS.g.remove(s.me); s.geo.forEach((g) => g.dispose()); }
  GRASS.sq.clear(); GRASS.pool.length = 0; GRASS.ci = 1e9; GRASS.key = quality + cityKey; GRASS.mat = grassMaterial();
  GRASS.base = quality === 'low' ? [grassTuft(6, 2, 3), grassTuft(6, 2, 3), grassTuft(5, 1, 5)] : [grassTuft(8, 4, 3), grassTuft(7, 2, 4), grassTuft(5, 1, 5)];
  if (!GRASS.g) { GRASS.g = new THREE.Group(); GRASS.g.userData.baked = true; scene.add(GRASS.g); }
  FLW.gR.value = Q.R; FLW.lR.value = Q.leaf || 1; GRASS.max = GRASS.L * GRASS.L * Q.n;
}
function grassSquare() {         // the buffers for one square (used again and again as you move)
  const s = GRASS.pool.pop(); if (s) return s;
  const n = GRASS.max, at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), how = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), col = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  for (const a of [at, how, col]) a.setUsage(THREE.DynamicDrawUsage);
  const geo = GRASS.base.map((b) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(b.index); g.setAttribute('position', b.position); g.setAttribute('aBlade', b.aBlade); g.setAttribute('aAt', at); g.setAttribute('aHow', how); g.setAttribute('aCol', col); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(GRASS.L / 2, 0, GRASS.L / 2), 7); return g; });
  const me = new THREE.Mesh(geo[0], GRASS.mat); me.receiveShadow = true; me.matrixAutoUpdate = false; GRASS.g.add(me);
  return { me, geo, at, how, col, n: 0 };
}
const _flc = [];
// How tall the grass is here, or 0 where there's none: lawns short, parks longer with wild patches, forest floor longest
function grassHere(x, z, lc) {
  if (lc !== 2 && lc !== 3 && lc !== 6) return 0;
  if (deckAt(x, z) > -1 && DECK.ramp) return 0;          // (under a ramp up to the railway)
  const q = roadQuery(x, z, 14, null, RQB); if (q.e >= 0 && q.d < q.hw + (RC[MAP.eCls[q.e]].walk ? 2.85 : 0.35)) return 0;
  if (q.e >= 0) for (const n of [MAP.eA[q.e], MAP.eB[q.e]]) if (Math.hypot(MAP.nx[n] - x, MAP.nz[n] - z) < MAP.nodeHW[n] + 3.6) return 0;
  if (buildingAt(x, z, 0.45) >= 0) return 0;
  for (const p of PADS) if (p.y < 1 && Math.abs(p.x - x) < 9 && Math.abs(p.z - z) < 9 && Math.hypot(p.x - x, p.z - z) < 8.5) return 0;
  for (const r of RAMPS) if (Math.abs(r.x - x) < 9 && Math.abs(r.z - z) < 9) { const dx = x - r.x, dz = z - r.z; if (Math.abs(dx * r.fz - dz * r.fx) < 3.2 && Math.abs(dx * r.fx + dz * r.fz) < 8) return 0; }
  const wild = 0.5 + 0.5 * Math.sin(x * 0.13 + 2 * Math.sin(z * 0.07)) * Math.sin(z * 0.11 + 1.7 * Math.sin(x * 0.05));
  return lc === 6 ? 0.13 + 0.07 * wild : lc === 2 ? 0.17 + 0.3 * wild * wild * wild : 0.24 + 0.3 * wild;
}
function grassFill(i, j) {
  const L = GRASS.L, X = i * L, Z = j * L, sq = { i, j, me: null, n: 0 }, land = new Uint8Array(100), hh = new Float32Array(100); let any = false;
  if (typeof onAirfield === 'function' && onAirfield(X + L / 2, Z + L / 2)) return sq;
  for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) { const x = X + a + 0.5, z = Z + b + 0.5, lc = landAt(x, z), h = grassHere(x, z, lc); land[b * 8 + a] = lc; hh[b * 8 + a] = h; if (h) any = true; }
  if (!any) return sq;
  // (how green this city's ground is there: dry places get thin, straw-coloured grass, or none)
  if (!_flc.length || _flc.key !== GRASS.key) { _flc.length = 0; _flc.key = GRASS.key; const K = MM.landCol; [K.none, K.water, K.grass, K.forest, K.sand, K.paved, K.yard].forEach((c) => _flc.push({ c, g: clamp((1 - Math.max(c.r, c.b) / Math.max(c.g, 0.001)) / 0.2, 0, 1) })); }
  const s = grassSquare(), A = s.at.array, H = s.how.array, Co = s.col.array, max = GRASS.max; let n = 0;
  const y00 = GH(X, Z), y10 = GH(X + L, Z), y01 = GH(X, Z + L), y11 = GH(X + L, Z + L), ym = GH(X + L / 2, Z + L / 2) - (y00 + y10 + y01 + y11) / 4, drop = HGT.h ? 0.04 : 0;
  for (let k = 0; k < max; k++) {
    const u = (k * 0.7548776662 + 0.31) % 1, v = (k * 0.5698402910 + 0.77) % 1, c = Math.floor(v * 8) * 8 + Math.floor(u * 8), h = hh[c]; if (!h) continue;
    const r1 = hash2(k, i * 7 + j, 51), r2 = hash2(k, j * 11 - i, 52), F = _flc[land[c]]; if (r2 > 0.25 + F.g * 1.2) continue;
    const x = u * L + (r1 - 0.5) * 0.2, z = v * L + (r2 - 0.5) * 0.2, o = n * 4, k2 = 0.92 + hash2(Math.floor((X + x - MAP.gx0) / MAP.res), Math.floor((Z + z - MAP.gz0) / MAP.res), 5) * 0.16;
    A[o] = x; A[o + 1] = (y00 * (1 - u) + y10 * u) * (1 - v) + (y01 * (1 - u) + y11 * u) * v + ym * 16 * u * (1 - u) * v * (1 - v) - y00 - drop; A[o + 2] = z; A[o + 3] = r1 * TAU;
    H[o] = h * (0.75 + r2 * 0.5); H[o + 1] = k / max; H[o + 2] = land[c] === 6 ? 0.24 : 1; H[o + 3] = 1 - F.g;
    Co[n * 3] = F.c.r * k2; Co[n * 3 + 1] = F.c.g * k2; Co[n * 3 + 2] = F.c.b * k2; n++;
  }
  if (!n) { GRASS.pool.push(s); s.me.visible = false; return sq; }
  s.at.needsUpdate = s.how.needsUpdate = s.col.needsUpdate = true;
  s.me.position.set(X, y00, Z); s.me.updateMatrix(); s.me.updateMatrixWorld(true); s.n = n; s.i = i; s.j = j; return s;
}
function grassFrame(ex, ez, ey) {
  const L = GRASS.L, R = flQ().R, ci = Math.floor(ex / L), cj = Math.floor(ez / L), rr = Math.ceil(R / L);
  if (ci !== GRASS.ci || cj !== GRASS.cj) {
    GRASS.ci = ci; GRASS.cj = cj; GRASS.todo.length = 0;
    for (const [k, s] of GRASS.sq) if (Math.abs(s.i - ci) > rr + 1 || Math.abs(s.j - cj) > rr + 1) { if (s.me) { s.me.visible = false; GRASS.pool.push(s); } GRASS.sq.delete(k); }
    for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) { const d = Math.hypot(a, b); if (d <= rr + 0.5 && !GRASS.sq.has((ci + a) * 100003 + cj + b)) GRASS.todo.push([d, ci + a, cj + b]); }
    GRASS.todo.sort((p, q) => q[0] - p[0]);
  }
  for (const r of RAMPS) if (!r.mown) { r.mown = true; for (const [k, s] of GRASS.sq) if (s.me && Math.hypot((s.i + 0.5) * L - r.x, (s.j + 0.5) * L - r.z) < 15) { s.me.visible = false; GRASS.pool.push(s); GRASS.sq.delete(k); GRASS.todo.push([0, s.i, s.j]); } }      // (a new ramp stands on bare ground)
  const t0 = performance.now(); while (GRASS.todo.length && performance.now() - t0 < 1.4) { const [, a, b] = GRASS.todo.pop(); GRASS.sq.set(a * 100003 + b, grassFill(a, b)); }
  for (const s of GRASS.sq.values()) {
    if (!s.me) continue;
    const dx = Math.max(0, s.i * L - ex, ex - (s.i + 1) * L), dz = Math.max(0, s.j * L - ez, ez - (s.j + 1) * L), d = Math.hypot(dx, dz, Math.max(0, Math.abs(ey - s.me.position.y) - 3)); s.me.visible = d < R; if (d >= R) continue;
    const f = clamp((d - 7) / (R * 0.85 - 7), 0, 1), keep = 1 - 0.7 * f * f * (3 - 2 * f), g = s.geo[d < 5 ? 0 : d < 17 ? 1 : 2]; g.instanceCount = Math.max(1, Math.ceil(s.n * keep)); s.me.geometry = g;
  }
}

// ---------------------------------------------------------------- single leaves
// each is a real scanned leaf on four triangles: folded along its rib and curling at the tip. aStem: where it's
// attached (it turns and flutters about that) and a number of its own
function leafSpray(count, seed, place, size) {
  const r = mulberry(seed), kind = cityKey === 'van' || cityKey === 'nyc' ? 'maple' : 'round', cols = kind === 'maple' ? 2 : 3, P = [], U = [], N = [], T = [], I = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const [x, y, z, nx, ny, nz] = place(r), s = size * (0.7 + r() * 0.6), c = Math.floor(r() * cols), row = Math.floor(r() * 2), u0 = c / cols, v0 = row / 2, du = 1 / cols, w = kind === 'maple' ? 1 : 0.68, base = P.length / 3, own = r() * 10, fold = 0.16 + r() * 0.24, curl = 0.1 + r() * 0.35;
    // it points outwards and hangs a little
    e.set(-0.2 - r() * 1.1, Math.atan2(nx, nz) + (r() - 0.5) * 1.8, (r() - 0.5) * 1.2, 'YXZ'); q.setFromEuler(e);
    for (let k = 0; k < 3; k++) for (let m = -1; m <= 1; m++) {
      const t = k / 2; v.set(m * 0.5 * w * s, Math.abs(m) * fold * s * 0.5 - curl * t * t * s, t * s).applyQuaternion(q); P.push(x + v.x, y + v.y, z + v.z);
      U.push(u0 + du * (0.5 + m * 0.48), v0 + (0.02 + t * 0.96) / 2); n.set(m * -0.45, 1, 0).applyQuaternion(q).multiplyScalar(0.55); n.x += nx; n.y += ny; n.z += nz; n.normalize(); N.push(n.x, n.y, n.z); T.push(x, y, z, own);
    }
    for (let k = 0; k < 2; k++) for (let m = 0; m < 2; m++) { const a = base + k * 3 + m; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aStem', new THREE.Float32BufferAttribute(T, 4)); g.setIndex(I); return g;
}
const LEAFY = { key: '', tree: null, hedge: null, bush: null, x: 1e9, z: 1e9, t: 0, near: [] };
function leafyStart() {
  for (const k of ['tree', 'hedge', 'bush']) if (LEAFY[k]) { scene.remove(LEAFY[k]); LEAFY[k].geometry.dispose(); LEAFY[k] = null; }
  if (LEAFY.mat) LEAFY.mat.dispose(); LEAFY.key = quality + cityKey; LEAFY.x = 1e9; LEAFY.near.length = 0;
  const kind = cityKey === 'van' || cityKey === 'nyc' ? 'leaves2_c' : 'leaves1_c', map = TEX[kind]; LEAFY.map = map || null; if (!map || !flQ().leaf) return;
  const mat = LEAFY.mat = flSway(flThin(new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, metalness: 0, envMapIntensity: 0.45 }), 0.09), 'leaf'), few = quality === 'med' ? 0.5 : quality === 'high' ? 0.8 : 1;
  // over the crown's outside (the same ellipsoid world.js fills with leaf cards), some well out on their twigs
  const crown = (r) => { for (;;) { const b = CROWN_LOBES[Math.floor(r() * CROWN_LOBES.length)], th = r() * TAU, cy = 2 * r() - 1, sy = Math.sqrt(1 - cy * cy), k = b[3] * (0.9 + r() * 0.3), x = sy * Math.cos(th), z = sy * Math.sin(th), X = b[0] + x * k, Y = b[1] + cy * k * 0.85, Z = b[2] + z * k; if (CROWN_LOBES.some((o) => o !== b && Math.hypot(o[0] - X, (o[1] - Y) / 0.85, o[2] - Z) < o[3] * 0.85)) continue; return [X, Y, Z, x, cy * 0.8 + 0.25, z]; } };
  const box = (r) => { const f = Math.floor(r() * 7), o = 0.47 + r() * 0.2; let x = r() - 0.5, y = 0.06 + r() * 0.94, z = r() - 0.5, n; if (f < 2) { y = 0.97 + r() * 0.17; n = [0, 1, 0]; } else if (f < 6) { const s = f % 2 ? 1 : -1; x = s * o; n = [s, 0.35, 0]; } else { const s = r() < 0.5 ? 1 : -1; z = s * o; n = [0, 0.35, s]; } return [x, y, z, ...n]; };
  const make = (geo, n) => { const im = new THREE.InstancedMesh(geo, mat, n); im.setColorAt(0, new THREE.Color(1, 1, 1)); im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.userData.baked = true; scene.add(im); return im; };
  LEAFY.tree = make(leafSpray(Math.round(760 * few), 61, crown, 0.36), 30); LEAFY.bush = make(leafSpray(Math.round(260 * few), 62, crown, 0.62), 24);
  // (a hedge module is scaled 2 m long, about a metre high and thick: its leaves are laid out at that size, then squeezed)
  const hg = leafSpray(Math.round(230 * few), 63, (r) => { const p = box(r); p[0] *= 0.9; p[1] *= 1.3; p[2] *= 2; return p; }, 0.17); LEAFY.hedge = make(hg, 60);
}
const _flm = new THREE.Matrix4(), _flq = new THREE.Quaternion(), _flp = new THREE.Vector3(), _fls = new THREE.Vector3(), _flcol = new THREE.Color(), _flUp = new THREE.Vector3(0, 1, 0);
function leafyFrame(ex, ez, dt) {
  const L = LEAFY; if (!L.tree) return; L.t -= dt; if (L.t > 0 && Math.hypot(ex - L.x, ez - L.z) < 2.5) return; L.t = 1; L.x = ex; L.z = ez;
  const R = flQ().leaf + 3, near = { tree: [], hedge: [], bush: [] };
  for (const t of tiles.values()) { const F = t.detail && t.detail.leafy; if (!F) continue; if (Math.abs((t.i + 0.5) * TILE - ex) > TILE / 2 + R || Math.abs((t.j + 0.5) * TILE - ez) > TILE / 2 + R) continue; for (const k in near) for (const o of F[k]) { const d = Math.hypot(o[0] - ex, o[2] - ez); if (d < R + (k === 'tree' ? 2 : 0)) near[k].push([d, o]); } }
  for (const k in near) {
    const im = L[k], list = near[k].sort((a, b) => a[0] - b[0]); im.count = Math.min(im.instanceMatrix.count, list.length); im.visible = im.count > 0;
    for (let i = 0; i < im.count; i++) { const o = list[i][1]; _flq.setFromAxisAngle(_flUp, o[3]); _flm.compose(_flp.set(o[0], o[1] + GH(o[0], o[2]), o[2]), _flq, _fls.set(o[4], o[5], o[6])); im.setMatrixAt(i, _flm); im.setColorAt(i, _flcol.setRGB(o[7][0], o[7][1], o[7][2])); }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  L.near = near;
}
// what buildDetail (map.js) planted on a tile, for the single leaves: [x, y, z, turn, scale x, y, z, tint]
function leafyList(deci, yard, palette) {
  const c = new THREE.Color(), dim = !DAY.dyn && C.night ? 0.55 : 1, tint = (h, k) => { c.set(h).multiplyScalar(k * dim); return [c.r, c.g, c.b]; };
  return {
    tree: deci.map(([x, z, s, rot]) => [x, 0, z, rot, s * (0.9 + (rot % 0.2)), s, s * (0.9 + ((rot * 7) % 0.2)), tint(palette[Math.floor((rot / TAU) * palette.length * 3) % palette.length], 0.74 + (rot % 0.16))]),
    hedge: yard.leaf.map((o) => [o[0], o[1], o[2], o[3], o[6] / 0.9, o[5] / 1.3, o[4] / 2, tint('#e4f0d0', 1)]),
    bush: yard.bush.map((o) => [o[0], o[1], o[2], o[3], o[4], o[5], o[6], tint('#e0ecd0', 0.85)]),
  };
}

// ---------------------------------------------------------------- leaves and clippings in the air
const BITS = { N: 70, im: null, a: [], k: 0, fall: 0, kick: 0 };
function bitsStart() {
  if (BITS.im) { scene.remove(BITS.im); BITS.im.geometry.dispose(); BITS.im.material.dispose(); BITS.im = null; } if (!LEAFY.map) return;
  const g = leafSpray(1, 5, () => [0, 0, 0, 0, 1, 0], 1); g.deleteAttribute('aStem'); g.center();
  const mat = quality === 'low' ? flThin(new THREE.MeshLambertMaterial({ map: LEAFY.map, alphaTest: 0.5, side: THREE.DoubleSide }), 0) : flThin(new THREE.MeshStandardMaterial({ map: LEAFY.map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 }), 0.16);
  const im = BITS.im = new THREE.InstancedMesh(g, mat, BITS.N); im.frustumCulled = false; im.userData.baked = true; im.setColorAt(0, new THREE.Color(1, 1, 1)); BITS.a = [];
  for (let i = 0; i < BITS.N; i++) { BITS.a.push({ life: 0 }); _flm.makeScale(0, 0, 0); im.setMatrixAt(i, _flm); im.setColorAt(i, _flcol.setRGB(1, 1, 1)); } scene.add(im);
}
function bitThrow(x, y, z, vx, vy, vz, size, r, g, b) {
  if (!BITS.im) return; const i = BITS.k = (BITS.k + 1) % BITS.N; Object.assign(BITS.a[i], { life: 3 + Math.random() * 3, x, y, z, vx, vy, vz, s: size, rx: Math.random() * TAU, ry: Math.random() * TAU, w: 3 + Math.random() * 7, still: 0 });
  BITS.im.setColorAt(i, _flcol.setRGB(r, g, b)); BITS.im.instanceColor.needsUpdate = true;
}
const _fle = new THREE.Euler();
function bitsFrame(dt) {
  const im = BITS.im; if (!im) return; const W = FLW.wind.value; let any = false;
  BITS.a.forEach((p, i) => {
    if (p.life <= 0) return; any = true; p.life -= dt; const k = Math.exp(-dt * 2.2);
    if (p.y > 0.03) { p.vx = W.x * W.z * 1.6 + (p.vx - W.x * W.z * 1.6) * k; p.vz = W.y * W.z * 1.6 + (p.vz - W.y * W.z * 1.6) * k; p.vy = -0.9 + (p.vy + 0.9) * k + Math.sin(simTime * 5 + i) * 0.05; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.w * dt; p.ry += p.w * 0.6 * dt; } else { p.y = 0.02; p.rx = 0.1; }
    _fle.set(p.rx, p.ry, 0); const s = p.s * clamp(p.life * 2, 0, 1); _flm.compose(_flp.set(p.x, p.y + GH(p.x, p.z), p.z), _flq.setFromEuler(_fle), _fls.set(s, s, s)); im.setMatrixAt(i, _flm);
  });
  im.visible = any; if (any) im.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- once a frame
const FL_PUSH = [];
function foliageFrame(dt) {
  if (!MAP || !MM.landCol || !scene) return;
  if (GRASS.key !== quality + cityKey) { grassStart(); leafyStart(); bitsStart(); }
  const indoors = FOOT.on && FOOT.store && camera.position.y < -400, high = camera.position.y > 70, off = indoors || high || state === 'wardrobe'; GRASS.g.visible = !off; for (const k of ['tree', 'hedge', 'bush']) if (LEAFY[k]) LEAFY[k].visible = !off && LEAFY[k].count > 0; if (off) { GRASS.ci = 1e9; if (BITS.im) BITS.im.visible = false; return; }
  const live = state === 'play' && !mapOpen && dt > 0, ex = camera.position.x, ez = camera.position.z, ey = camera.position.y + GH(ex, ez);
  // the wind: it veers slowly, and blows harder under cloud and rain
  const a = 0.9 + 0.5 * Math.sin(simTime * 0.021) + 0.2 * Math.sin(simTime * 0.13), W = FLW.wind.value; FLW.t.value = simTime % 6283.185; W.set(Math.sin(a), Math.cos(a), (0.42 + 0.3 * WX.cloud + 0.55 * WX.rain) * (reduceMotion ? 0.35 : 1) * (0.85 + 0.15 * Math.sin(simTime * 0.37)));
  FLW.eye.value.set(ex, ey, ez); if (GRASS.mat.roughness !== undefined) GRASS.mat.roughness = lerp(0.72, 0.4, WX.wet);
  // whoever's out there
  const P = FL_PUSH; P.length = 0; const add = (x, y, z, r, v, vx, vz) => { const d = Math.hypot(x - ex, z - ez); if (d < 34) P.push([d, x, y, z, r, v, vx, vz]); };
  const fly = !!FOOT.air, bx = S.x, bz = S.z, fx = Math.sin(S.psi), fz = Math.cos(S.psi), riding = !FOOT.on && !fly && !S.crashed, wh = FLW.wash.value; wh.w *= Math.exp(-dt * 3);
  trodMove(ex, ez);
  if (live) trodRise(dt);
  if (riding && live) {
    const y = S.y || 0; add(bx, y + 0.7, bz, 1.15, Math.min(1, S.v / 14), fx * S.v, fz * S.v);
    if (y < 0.35) { const n = Math.max(1, Math.min(6, Math.ceil(S.v * dt / 0.3))); for (let i = 0; i < n; i++) { const b = -S.v * dt * i / n; trodPress(bx + fx * (b - 0.7), bz + fz * (b - 0.7), 0.42, 0.95, fx * S.v, fz * S.v); if (!(S.theta > 0.12)) trodPress(bx + fx * (b + 0.7), bz + fz * (b + 0.7), 0.36, 0.9, fx * S.v, fz * S.v); } }
    if (S.surface === 'grass' && y < 0.3 && S.v > 3) { BITS.kick += dt * (4 + S.v * 1.2 + (S.thr || 0) * 14); while (BITS.kick > 1) { BITS.kick--; const q = Math.random(); bitThrow(bx - fx * 0.8 + (q - 0.5) * 0.3, 0.12, bz - fz * 0.8, fx * S.v * 0.3 - fx * 2 * q + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2.6, fz * S.v * 0.3 - fz * 2 * q + (Math.random() - 0.5) * 2, 0.035 + Math.random() * 0.03, 0.8, 1, 0.55); } }
  }
  if (FOOT.on && live) { const f = FOOT; add(f.x, (f.y || 0) + 0.8, f.z, 0.75, Math.min(1, (f.v || 0) / 7), Math.sin(f.yaw) * (f.v || 0), Math.cos(f.yaw) * (f.v || 0)); if ((f.y || 0) < 0.3) trodPress(f.x, f.z, 0.34, 0.8, Math.sin(f.yaw) * (f.v || 0), Math.cos(f.yaw) * (f.v || 0)); }
  if (live) {
    for (const p of peds) { if (p.dead || !p.g || !p.g.visible) continue; const d = Math.hypot(p.x - ex, p.z - ez); if (d > 24) continue; add(p.x, 0.8, p.z, 0.65, 0.12, 0, 0); trodPress(p.x, p.z, 0.3, 0.75); }
    for (const u of units) {
      if (!u.on || !u.g) continue; const x = u.g.position.x, z = u.g.position.z, d = Math.hypot(x - ex, z - ez); if (d > 32) continue;
      const v = u.player ? Math.abs(DRIVE.v) : u.v || 0, w = u.T.W || 1.8, l = u.T.L || 4, yaw = u.player ? DRIVE.yaw : u.g.rotation.y, sx = Math.sin(yaw), sz = Math.cos(yaw); add(x, 0.8, z, w * 0.5 + 0.7, Math.min(1, v / 14), sx * v, sz * v);
      if (landAt(x, z) !== 5) for (const e of [-0.36, 0, 0.36]) for (const s of [-1, 1]) trodPress(x + sx * l * e + sz * s * w * 0.4, z + sz * l * e - sx * s * w * 0.4, 0.5, 0.95, sx * v, sz * v);
    }
    const A = FOOT.air; if (A && A.kind === 'heli' && A.y < 24) wh.set(A.x, A.z, 15 + A.y * 0.5, Math.min(1, (A.spin === undefined ? 1 : A.spin * 4)) * (1 - A.y / 24));
  }
  P.sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < 6; i++) { const p = P[i], v = FLW.push.value[i]; if (p) { v.set(p[1], p[2] + GH(p[1], p[3]), p[3], p[4]); FLW.pushV.value[i] = p[5]; } else { v.set(0, -1e4, 0, 1); FLW.pushV.value[i] = 0; } }
  // brushing past a hedge or a bush knocks a few leaves off it; now and then one just falls
  const N = LEAFY.near; if (live && N && N.hedge && BITS.im) {
    BITS.fall += dt; if (BITS.fall > 0.12) { BITS.fall = 0; for (const p of P.slice(0, 3)) if (p[5] > 0.25) for (const k of ['hedge', 'bush']) for (const [, o] of N[k]) if (Math.hypot(o[0] - p[1], o[2] - p[3]) < p[4] + 0.7) { for (let q = 0; q < 2; q++) bitThrow(o[0] + (Math.random() - 0.5), 0.5 + Math.random() * 0.6, o[2] + (Math.random() - 0.5), p[6] * 0.35 + (Math.random() - 0.5) * 2, 1 + Math.random() * 2, p[7] * 0.35 + (Math.random() - 0.5) * 2, 0.09, ...o[7]); break; }
      if (N.tree.length && Math.random() < 0.09 * (0.5 + W.z)) { const o = N.tree[Math.floor(Math.random() * N.tree.length)][1], q = Math.random() * TAU; bitThrow(o[0] + Math.sin(q) * 2 * o[4], 3.4 * o[5] + Math.random(), o[2] + Math.cos(q) * 2 * o[4], 0, -0.3, 0, 0.13, ...o[7]); } }
  }
  if (TROD.dirty) { TROD.tex.needsUpdate = true; TROD.dirty = false; }
  grassFrame(ex, ez, ey); leafyFrame(ex, ez, dt); bitsFrame(live ? dt : 0);
}
