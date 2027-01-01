// Wheelie City — the detailed cars: real models (assets/cars, see the README for who made them), drawn in batches.
//
// Every car on the street (traffic, police, parked, yours) is only a note of where it stands and what state it's in.
// Once a frame carsFrame() sorts them by model and distance and draws each group in one go: full detail close up, a
// lighter version down the street, a very light one far off. What differs from car to car travels with it: paint, dust,
// which lamps are lit, dents. If the models can't be loaded, the old built-in shapes (vehicles.js) are used instead.
'use strict';

const CARS = { ok: false, promise: null, H: null, geo: {}, batches: new Map(), mats: null, tex: null, t: 0, sphere: new THREE.Sphere(), frustum: new THREE.Frustum(), drawn: 0 };
const CARS_DIR = 'wheelie-city/assets/cars/';
// what each model counts as in the game (how it drives, what it's worth), and how it sits in traffic
const CAR_MODELS = {
  kiri: 'sedan', carter: 'lux', trinity: 'sedan', ace: 'hatch', sigil: 'hatch', urban: 'suv', conquer: 'pickup', shvan: 'van', lct: 'truck', phoenix: 'muscle', roadster: 'coupe', saba: 'super',
  taxi: 'sedan', police: 'sedan', policesuv: 'suv', citybus: 'bus', schoolbus: 'bus', firetruck: 'bus', garbage: 'bus', towtruck: 'truck', service: 'truck', ambulance: 'truck', postvan: 'van',
};
const TYPE_MODELS = { sedan: ['kiri', 'trinity', 'carter'], hatch: ['ace', 'sigil'], suv: ['urban'], pickup: ['conquer'], van: ['shvan'], lux: ['carter'], coupe: ['roadster'], super: ['saba'], muscle: ['phoenix'], truck: ['lct'] };
// one round of traffic, and of parked cars (the rarer ones once or twice in it)
const TRAFFIC_MIX = ['kiri', 'urban', 'ace', 'trinity', 'conquer', 'sigil', 'shvan', 'carter', 'kiri', 'citybus', 'urban', 'phoenix', 'ace', 'lct', 'trinity', 'conquer', 'sigil', 'roadster', 'urban', 'postvan', 'kiri', 'carter', 'garbage', 'ace', 'shvan', 'trinity', 'service', 'conquer', 'saba', 'schoolbus', 'sigil', 'urban', 'ambulance', 'kiri', 'phoenix', 'towtruck', 'ace', 'lct', 'trinity', 'firetruck'];
const PARKED_MIX = ['kiri', 'urban', 'ace', 'trinity', 'conquer', 'sigil', 'carter', 'shvan', 'kiri', 'urban', 'ace', 'phoenix', 'trinity', 'sigil', 'conquer', 'roadster', 'kiri', 'carter', 'urban', 'service', 'sigil', 'saba'];
// what people really buy: whites, silvers, greys and blacks, then blues and reds (each city adds its own, core.js)
const COMMON_PAINT = ['#e9eae8', '#dfe0de', '#b4b8bb', '#a3a7aa', '#6d7276', '#3d4145', '#17181a', '#0f1012', '#1d2f4d', '#2c4a70', '#7c1a1f', '#9e2226', '#c8bda6', '#4b4238', '#274237', '#5a6b78', '#8a3a1c'];
const PLAIN_PAINT = { taxi: '#d99a06', citybus: '#ffffff', schoolbus: '#ffffff', firetruck: '#ffffff', garbage: '#ffffff', towtruck: '#ffffff', service: '#ffffff', ambulance: '#ffffff', postvan: '#ffffff', lct: '#e4e5e3' };
function carColour(model, r1, r2) {
  if (PLAIN_PAINT[model]) return PLAIN_PAINT[model];
  const own = C.cars.filter((c) => c !== '#f2c230');
  return r1 < 0.4 && own.length ? own[Math.floor(r2 * own.length)] : COMMON_PAINT[Math.floor(r2 * COMMON_PAINT.length)];
}

// ---------------------------------------------------------------- loading
function loadCars() {
  if (CARS.promise) return CARS.promise;
  const tex = (f, srgb) => new Promise((res, rej) => new THREE.TextureLoader().load(CARS_DIR + f + '.webp', (t) => {
    // (Low and Medium: half-size sheets)
    if (quality === 'low' || quality === 'med') { const c = document.createElement('canvas'); c.width = t.image.width / 2; c.height = t.image.height / 2; c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image = c; }
    t.flipY = false; t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; res(t);
  }, undefined, rej));
  CARS.promise = Promise.all([
    fetch(CARS_DIR + 'cars.bin').then((r) => { if (!r.ok) throw new Error('cars.bin ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }),
    tex('cars_c', true), tex('cars_m'), tex('trucks_c', true), tex('trucks_m'),
  ]).then(([buf, cc, cm, tc, tm]) => {
    const n = new DataView(buf).getUint32(0, true); CARS.H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); CARS.buf = buf; CARS.base = 4 + n;
    CARS.tex = { cars: [cc, cm], trucks: [tc, tm] };
    for (const [k, m] of Object.entries(CARS.H.models)) { m.name = k; if (m.sheet === 'trucks') cabinOf(buf, CARS.base, m); m.T = { L: m.L, W: m.W, H: m.H, wb: m.wb, r: m.r, type: CAR_MODELS[k], model: k };
      // where the driver sits: hands on the wheel, head just under the roof
      if (m.seat) m.sit = [m.seat[0], Math.min(m.seat[1] - 0.92, m.H - 1.55), m.seat[2] - 0.2]; }
    return (CARS.ok = true);
  }).catch((e) => { console.warn('Detailed cars not available, using the simple ones:', e.message || e); return false; });
  return CARS.promise;
}
function carGeometry3(D) {
  const g = new THREE.BufferGeometry(), b = CARS.buf, o = CARS.base, n = D.n, q = new Int16Array(b, o + D.p, n * 3), p = new Float32Array(n * 3), k = D.S / 32767;
  for (let i = 0; i < q.length; i++) p[i] = q[i] * k;
  const qn = new Int8Array(b, o + D.nn, n * 3), nn = new Int8Array(n * 4), pt = new Uint8Array(b, o + D.pt, n), part = new Uint8Array(n * 4), wb = D.win ? cabinBytes(D.win) : [0, 0, 0];
  for (let i = 0; i < n; i++) { nn[i * 4] = qn[i * 3]; nn[i * 4 + 1] = qn[i * 3 + 1]; nn[i * 4 + 2] = qn[i * 3 + 2]; part[i * 4] = pt[i] === 10 && D.win && D.win.bus ? 15 : pt[i]; part[i * 4 + 1] = wb[0]; part[i * 4 + 2] = wb[1]; part[i * 4 + 3] = wb[2]; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b.slice(o + D.uv, o + D.uv + n * 4)), 2, true)); g.setAttribute('aPart', new THREE.BufferAttribute(part, 4));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(b.slice(o + D.ix, o + D.ix + D.i * 4)) : new Uint16Array(b.slice(o + D.ix, o + D.ix + D.i * 2)), 1));
  return g;
}

// ---------------------------------------------------------------- what a car is made of
// One material does the paint, trim, chrome, lamps, tyres and cabin: the "part" stored with each corner says which.
// iA: paint colour, dust · iB: headlamps, tail, left and right signals · iC: reversing, red and blue beacons,
// (half length in cm + a number of its own) · iD: dents at the front, back, left and right
const CAR_VERT = `
attribute vec4 aPart, iA, iB, iC, iD;
varying vec4 vA, vK, vQ, vE, vWn; varying vec3 vLC, vO; varying vec4 vDS;
mat3 transpose3( mat3 m ) { return mat3( m[0].x, m[1].x, m[2].x, m[0].y, m[1].y, m[2].y, m[0].z, m[1].z, m[2].z ); }
float cn( vec3 p ) { return sin( p.x * 5.0 + p.y * 2.0 ) * sin( p.y * 7.0 - p.z * 2.0 + 0.7 ) * sin( p.z * 4.6 + p.x * 3.0 ); }
void carDent( inout vec3 p, float seed ) {
  float hl = floor( iC.w ) * 0.01; float a = cn( p + seed * 17.0 ), b = cn( p * 2.3 + 4.0 + seed );
  float f = smoothstep( hl * 0.3, hl, p.z ) * iD.x, r = smoothstep( hl * 0.35, hl, -p.z ) * iD.y;
  float mid = 1.0 - smoothstep( 0.4, 1.0, abs( p.z ) / hl ), l = smoothstep( 0.35, 0.95, p.x ) * mid * iD.z, q = smoothstep( 0.35, 0.95, -p.x ) * mid * iD.w;
  p.z += -f * ( 0.3 + 0.26 * a + 0.05 * b ) + r * ( 0.27 + 0.24 * a + 0.05 * b ); p.y += ( f + r ) * ( 0.1 * b + 0.05 * a ) * smoothstep( 0.25, 0.6, p.y ); p.x *= 1.0 - 0.07 * ( f + r ) * ( 1.0 + a );
  p.x += ( q - l ) * ( 0.13 + 0.13 * a + 0.05 * b ); vDS.y = max( max( f, r ), max( l, q ) * smoothstep( -0.35, 0.3, a ) );
}`;
const CAR_VERT2 = `
{ float seed = fract( iC.w ), pt = floor( aPart.x + 0.5 ); vO = transformed; vWn = vec4( aPart.y * 0.05 - 6.4, aPart.z * 0.015, aPart.w * 0.015, pt == 15.0 ? 1.0 : 0.0 ); if ( pt == 15.0 ) pt = 10.0;
  vE = vec4( transpose3( mat3( instanceMatrix ) ) * ( cameraPosition - instanceMatrix[3].xyz ), iC.x < -1.5 ? 2.0 : iC.x < -0.5 ? 1.0 : 0.0 );
  // (a car you've done up: dust + 2 x a number that says finish, tint and stripes; tune.js)
  float cd = floor( iA.a * 0.5 + 0.0005 ); vDS = vec4( seed, 0.0, mod( cd, 6.0 ) + 8.0 * floor( cd / 24.0 + 0.001 ), mod( floor( cd / 6.0 + 0.001 ), 4.0 ) );
  if ( iD.x + iD.y + iD.z + iD.w > 0.01 && pt != 13.0 ) carDent( transformed, seed );
  float lit = pt == 2.0 ? iB.x : pt == 3.0 ? iB.y : pt == 4.0 ? iB.z : pt == 5.0 ? iB.w : pt == 6.0 ? max( iC.x, 0.0 ) : pt == 7.0 ? iC.y : pt == 8.0 ? iC.z : pt == 9.0 ? iB.x * 0.6 : 0.0;
  vLC = pt == 3.0 || pt == 7.0 ? vec3( 1.0, 0.035, 0.02 ) : pt == 4.0 || pt == 5.0 ? vec3( 1.0, 0.36, 0.03 ) : pt == 8.0 ? vec3( 0.06, 0.2, 1.0 ) : vec3( 1.0, 0.93, 0.8 );
  vA = vec4( iA.rgb, iA.a - 2.0 * cd ); vK = vec4( pt == 0.0 ? 1.0 : 0.0, pt == 0.0 || pt == 10.0 || pt == 11.0 ? 1.0 : pt >= 2.0 && pt < 10.0 ? 0.5 : 0.0, lit, pt == 10.0 ? 1.0 : 0.0 );
  vQ = vec4( pt == 11.0 ? 1.0 : 0.0, pt == 12.0 ? 1.0 : 0.0, pt == 13.0 ? 1.0 : 0.0, pt == 14.0 ? 1.0 : 0.0 ); }`;
const CAR_FRAG = `
uniform sampler2D cM, cN; uniform float srWet, cHi, cTruck;
varying vec4 vA, vK, vQ; varying vec3 vLC, vO; varying vec4 vDS;
vec3 cTx; vec2 cU; float cCoat, cAO, cMk;` + CABIN_FRAG;
const CAR_MAP = `
{ vec4 tx = mapTexelToLinear( texture2D( map, vUv ) ); cTx = tx.rgb; float lum = max( tx.r, max( tx.g, tx.b ) );
  // (the police cars' pictures are black where the city's own colour goes)
  vec3 livery = mix( vA.rgb, tx.rgb * 0.7, smoothstep( 0.004, 0.05, lum ) );
  vec3 col = mix( mix( tx.rgb * ( 1.0 - 0.24 * cTruck ), vA.rgb, vK.x ), livery, vQ.x ); col = mix( col, vec3( 0.012, 0.015, 0.017 ), vK.w );
  // (one of the cars has red painted round its windows in its picture: that takes the car's colour too)
  float own = cTruck < 0.5 && vE.w < 0.5 && abs( vO.z ) < 1.5 && vO.y > 0.6 && ( vQ.w > 0.5 || vK.y + vQ.y + vQ.z < 0.1 ) && vK.w < 0.5 ? smoothstep( 0.12, 0.3, tx.r - 2.0 * max( tx.g, tx.b ) ) : 0.0; col = mix( col, vA.rgb, own );
  float tk = floor( vDS.z + 0.5 ), fin = mod( tk, 8.0 ), stp = floor( tk / 8.0 + 0.01 );
  if ( stp > 0.5 && vE.w < 0.5 ) { float sx = abs( vO.x ), fw = fwidth( vO.x ) + 0.002; col = mix( col, stp < 1.5 ? vec3( 0.68 ) : stp < 2.5 ? vec3( 0.012 ) : vec3( 0.5, 0.3, 0.06 ), vK.x * smoothstep( 0.05 - fw, 0.05 + fw, sx ) * ( 1.0 - smoothstep( 0.27 - fw, 0.27 + fw, sx ) ) ); }
  if ( fin > 3.5 && fin < 4.5 ) col = mix( col, mix( vec3( 1.0 ), col / max( 0.05, max( col.r, max( col.g, col.b ) ) ), 0.38 ), vK.x );
  // wheels: brake dust in every rim, and some rims are black
  if ( vE.w > 1.5 ) col = mix( col, vA.rgb * clamp( lum * 2.4, 0.3, 1.35 ), smoothstep( 0.03, 0.16, lum ) );
  else if ( vE.w > 0.5 ) { float rim = smoothstep( 0.03, 0.16, lum ); col *= mix( 1.0, vDS.x > 0.62 ? 0.13 : 0.74, rim ); }
  // metallic paint is brightest looked at straight on and goes deep at a glancing angle
  else { float nv = abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ); col *= mix( 1.0, mix( 0.62, 1.16, smoothstep( 0.1, 0.95, nv ) ), max( vK.x, vQ.x ) ); if ( fin > 4.5 ) col = mix( col, col.brg * 1.25 + 0.03, vK.x * pow( 1.0 - nv, 1.3 ) ); }
  diffuseColor.rgb = col; diffuseColor.a = max( tx.a, max( vK.x, max( vQ.x, vK.w ) ) ); }`;
// dust that settles low down and on the flat tops, road grime behind the wheels, scratches, rust on the oldest, rain
const CAR_BODY = `
{ vec3 mr = texture2D( cM, vUv ).rgb; float paint = max( vK.x, vQ.x ), seed = vDS.x;
  vec3 an = abs( normalize( cross( dFdx( vO ), dFdy( vO ) ) ) );
  cU = an.y > 0.65 ? vO.xz : an.x > an.z ? vO.zy : vO.xy; cU += seed * 7.0;
  float mid = texture2D( cN, cU * 0.45 ).g, fine = texture2D( cN, cU * 1.9 ).g, flat_ = smoothstep( 0.5, 0.95, an.y );
  roughnessFactor = mix( max( mr.g, 0.12 ), mix( 0.3, 0.42, fract( seed * 5.7 ) ), paint ); metalnessFactor = mix( mr.b, mix( 0.2, 0.55, step( 0.35, fract( seed * 5.7 ) ) ), paint * ( 1.0 - 0.7 * cTruck ) ); cCoat = vK.y; cAO = mix( mr.r, 1.0, paint );
  // (the bodywork of the service vehicles is painted in its picture)
  cCoat = max( cCoat, cTruck * ( 1.0 - vQ.z ) * 0.55 * ( 1.0 - smoothstep( 0.25, 0.6, mr.g ) ) );
  { float fin = mod( floor( vDS.z + 0.5 ), 8.0 ), on = vK.x * step( 0.5, fin ); vec3 f = fin < 1.5 ? vec3( 0.86, 0.0, 0.0 ) : fin < 2.5 ? vec3( 0.5, 0.35, 0.12 ) : fin < 3.5 ? vec3( 0.27, 0.85, 1.0 ) : fin < 4.5 ? vec3( 0.06, 1.0, 0.0 ) : vec3( 0.28, 0.5, 1.0 ); roughnessFactor = mix( roughnessFactor, f.x, on ); metalnessFactor = mix( metalnessFactor, f.y, on ); cCoat = mix( cCoat, f.z, on ); }
  roughnessFactor = mix( roughnessFactor, 0.05, vK.w ); metalnessFactor *= 1.0 - vK.w;
  roughnessFactor = mix( roughnessFactor, 0.93, vQ.y ); metalnessFactor *= 1.0 - vQ.y; cAO *= 1.0 - 0.45 * vQ.y;
  // (Low has no street to mirror: there the paint is plain, or it would be black)
#ifndef CLEARCOAT
  metalnessFactor *= 1.0 - paint; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.25 + 0.012, paint );
#endif
  float skin = 1.0 - max( vQ.y, vK.w );
  // scratches and dents
  float sc = smoothstep( 0.66, 0.9, fine ) * smoothstep( 0.45, 0.7, mid ) * vA.a * 0.5 * paint; cMk = vDS.y * ( 1.0 - vQ.z );
  float scr = texture2D( cN, vec2( cU.x * 0.35, cU.y * 5.0 ) ).g, bad = smoothstep( 0.15, 0.9, cMk ) * smoothstep( 0.5, 0.75, scr * 0.75 + fine * 0.3 );          // (scraped along, down to the primer)
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.11, 0.108, 0.105 ), max( sc * 0.35, bad * 0.6 * paint ) ); roughnessFactor = mix( roughnessFactor, 0.6, max( sc, bad ) ); cCoat *= 1.0 - bad;
  // rust, only on the ones nobody looks after
  float ru = smoothstep( 0.80, 0.98, vA.a ) * smoothstep( 0.56, 0.72, mid * 0.7 + fine * 0.35 ) * smoothstep( 0.75, 0.3, vO.y ) * paint; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.06, 0.024 ) * ( 0.6 + fine ), ru ); roughnessFactor = mix( roughnessFactor, 0.92, ru ); metalnessFactor *= 1.0 - ru; cCoat *= 1.0 - ru;
  float low = smoothstep( 0.62, 0.16, vO.y ), du = vA.a * ( 0.35 + 0.9 * mid ) * ( 0.05 + 0.22 * flat_ + 0.7 * low ) * skin * ( 1.0 - 0.72 * vQ.z ); du = clamp( du * ( 1.0 - 0.6 * srWet ), 0.0, 0.72 ) * ( 1.0 - step( 0.01, vK.z ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.23, 0.195, 0.15 ), du ); roughnessFactor = mix( roughnessFactor, 0.88, du ); metalnessFactor *= 1.0 - du; cCoat *= 1.0 - du;
  float we = srWet * ( 0.4 + 0.6 * flat_ ) * ( 1.0 - vQ.y ); diffuseColor.rgb *= 1.0 - 0.18 * we; roughnessFactor = mix( roughnessFactor, 0.16, we * 0.6 ); }`;
const CAR_NORM = `
{ if ( cMk > 0.02 ) { vec3 fd = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ); normal = normalize( mix( normal, dot( fd, normal ) < 0.0 ? -fd : fd, clamp( cMk * 0.7, 0.0, 0.5 ) ) ); }
  // metal flakes, seen from a few steps away
  float nearBy = cHi * vK.x * ( 1.0 - cMk ) * smoothstep( 7.0, 1.0, length( vViewPosition ) ); if ( nearBy > 0.0 ) normal = normalize( normal + ( texture2D( cN, cU * 9.0 ).rgb - 0.5 ) * 0.075 * nearBy ); }`;
const CAR_EMIT = `
totalEmissiveRadiance = vLC * vK.z * ( 0.22 + 1.5 * max( cTx.r, max( cTx.g, cTx.b ) ) ) * ( 1.0 - 0.9 * smoothstep( 0.5, 0.75, vDS.y ) );
{ vec3 cd = normalize( vO - vE.xyz ); cbPix = length( fwidth( cd ) ); if ( vK.w > 0.5 ) totalEmissiveRadiance = cabin( vO, cd, vDS.x ); }`;
function carMaterial(sheet, glass) {
  const low = quality === 'low', [map, mr] = CARS.tex[sheet], P = { map, roughness: 1, metalness: 1, envMapIntensity: 1.2 };
  if (glass) Object.assign(P, { transparent: true, depthWrite: false }); else P.alphaTest = 0.42;
  const m = low ? new THREE.MeshStandardMaterial(P) : new THREE.MeshPhysicalMaterial(glass ? P : { ...P, clearcoat: 1, clearcoatRoughness: 0.02 });
  m.onBeforeCompile = (sh) => {
    const U = sh.uniforms; U.cM = { value: mr }; U.cN = { value: detailTex }; U.cbOut = CABIN.out; U.cbLamp = CABIN.lamp; U.cbPpl = SIT.sheet; U.cbPn = SIT.n; U.cbPs = SIT.size; U.srWet = WET; U.cHi = { value: quality === 'ultra' || quality === 'high' ? 1 : 0 }; U.cTruck = { value: sheet === 'trucks' ? 1 : 0 };
    const put = (s, at, add) => s.replace(at, at + '\n' + add);
    sh.vertexShader = put(put(sh.vertexShader, '#include <common>', CAR_VERT), '#include <begin_vertex>', CAR_VERT2);
    let f = put(sh.fragmentShader, '#include <common>', CAR_FRAG);
    f = f.replace('#include <map_fragment>', CAR_MAP); f = put(f, '#include <metalnessmap_fragment>', glass ? 'roughnessFactor = 0.04; metalnessFactor = 0.0; cMk = vDS.y; cCoat = 0.0; cAO = 1.0;' : CAR_BODY);
    f = put(f, '#include <normal_fragment_maps>', CAR_NORM); f = f.replace('#include <emissivemap_fragment>', CAR_EMIT);
    f = put(f, '#include <lights_physical_fragment>', '#ifdef CLEARCOAT\nmaterial.clearcoat *= cCoat;\n#endif');
    // (lacquer mirrors the street sharply; the paint under it only shines)
    if (!glass) f = put(f, '#include <lights_fragment_maps>', '#ifdef CLEARCOAT\nclearcoatRadiance *= 1.9; radiance *= mix( 1.0, 0.7, max( vK.x, vQ.x ) );\n#endif');
    f = put(f, '#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= cAO; reflectedLight.indirectSpecular *= cAO;');
    if (glass) {
      // windows: a dark tint you can see through (each car its own, the back ones darker), solid where they mirror the sky;
      // lamp covers: clear, or red and amber. A broken one goes white with cracks
      f = f.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        float win = vQ.w, tint = win > 0.5 ? 0.3 + 0.34 * vDS.x * step( 0.45, vDS.x ) + ( vO.z < -0.25 ? 0.16 : 0.0 ) : mix( 0.2, 0.62, smoothstep( 0.3, 0.8, ( max( cTx.r, cTx.g ) - cTx.b ) * 4.0 ) );
        if ( win > 0.5 && vDS.w > 0.5 ) tint = vDS.w < 1.5 ? 0.1 : vDS.w < 2.5 ? 0.78 : 0.97;
        vec3 sp = ( reflectedLight.directSpecular + reflectedLight.indirectSpecular ) * ( win > 0.5 ? 1.5 : 1.0 ); float s = clamp( max( sp.r, max( sp.g, sp.b ) ), 0.0, 1.0 );
        vec3 body = win > 0.5 ? vec3( 0.012, 0.017, 0.016 ) : reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
        float cr = smoothstep( 0.35, 0.6, vDS.y ) * smoothstep( 0.52, 0.6, texture2D( cN, vO.xy * 2.7 + vO.z ).g );
        float al = clamp( tint + s * ( 1.0 - tint ) + cr * 0.6, 0.0, 1.0 );
        gl_FragColor = vec4( ( body * tint + sp + totalEmissiveRadiance * 0.8 + cr * 0.25 * ( ambientLightColor + 0.1 ) ) / max( al, 0.05 ), al );`);
    }
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `cars6${glass ? 'g' : 's'}${low ? 'l' : ''}`;
  return shiny(m);
}
// the people behind the wheel: seated, hands up, each in their own shirt
const DRIVER_VERT = 'attribute float aPart; attribute vec4 iA, iC; varying vec3 vDC;';
function driverMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, envMapIntensity: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DRIVER_VERT).replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y = max( transformed.y, iA.w );          // (nothing hangs out under a low car's floor)
      { float pt = floor( aPart + 0.5 ), s = fract( iC.w ), k = fract( s * 7.31 ); vec3 skin = mix( vec3( 0.56, 0.33, 0.22 ), vec3( 0.13, 0.06, 0.035 ), k * k ), hair = mix( vec3( 0.012, 0.009, 0.008 ), vec3( 0.16, 0.085, 0.035 ), step( 0.7, fract( s * 3.7 ) ) );
        vDC = pt == 0.0 ? skin : pt == 1.0 ? iA.rgb : pt == 2.0 ? vec3( 0.03, 0.035, 0.05 ) : hair; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDC;').replace('#include <map_fragment>', 'diffuseColor.rgb = vDC;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 0.6; reflectedLight.indirectSpecular *= 0.3;');
  };
  m.customProgramCacheKey = () => 'cardriver'; return m;
}

// ---------------------------------------------------------------- batches
const CAR_ATTR = ['iA', 'iB', 'iC', 'iD'];
function carBatch(key, geo, mat, shadow, glass) {
  let b = CARS.batches.get(key); if (b) return b;
  b = { n: 0, cap: 0, geo: typeof geo === 'function' ? geo() : carGeometry3(geo), mesh: null, a: {} }; b.mesh = new THREE.InstancedMesh(b.geo, mat, 1); b.mesh.frustumCulled = false; b.mesh.castShadow = shadow; b.mesh.receiveShadow = !glass; b.mesh.count = 0; b.mesh.userData.baked = true; if (glass) b.mesh.renderOrder = 1;
  growBatch(b, 8); scene.add(b.mesh); CARS.batches.set(key, b); return b;
}
// the dark under a car, where hardly any light gets: a soft patch on the road, the size of the car
function underBatch() {
  let b = CARS.batches.get('under'); if (b) return b;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d'), d = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const ex = clamp((1 - Math.abs(x - 31.5) / 32) / 0.3, 0, 1), ey = clamp((1 - Math.abs(y - 63.5) / 64) / 0.17, 0, 1), i = (y * 64 + x) * 4; d.data[i + 3] = 215 * (ex * ex * (3 - 2 * ex)) * (ey * ey * (3 - 2 * ey)); }
  g.putImageData(d, 0, 0);
  const m = nearer(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: '#000000', transparent: true, depthWrite: false, toneMapped: false }), 0.991);
  b = { n: 0, cap: 0, geo: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mesh: null, a: {} }; b.mesh = new THREE.InstancedMesh(b.geo, m, 1); b.mesh.frustumCulled = false; b.mesh.count = 0; b.mesh.userData.baked = true;
  growBatch(b, 64); scene.add(b.mesh); CARS.batches.set('under', b); return b;
}
function growBatch(b, cap) {
  const at = (n, old) => { const a = new Float32Array(cap * n); if (old) a.set(old.array); const t = new THREE.InstancedBufferAttribute(a, n); t.setUsage(THREE.DynamicDrawUsage); return t; };
  b.mesh.instanceMatrix = at(16, b.cap ? b.mesh.instanceMatrix : null);
  for (const k of CAR_ATTR) { b.a[k] = at(4, b.a[k]); b.geo.setAttribute(k, b.a[k]); }
  b.cap = cap;
}
// (only what's different from last time goes to the card: paint and dirt hardly ever are, and a parked car stays where it is)
function carDiff(A, v, at, n) { let d = false; for (let j = 0; j < n; j++) { const q = Math.fround(v[j]); if (A[at + j] !== q) { A[at + j] = q; d = true; } } return d; }
function putCar(b, m, v) {
  if (b.n >= b.cap) growBatch(b, b.cap * 2);
  const i = b.n++; if (carDiff(b.mesh.instanceMatrix.array, m.elements, i * 16, 16)) b.new |= 16;
  for (let k = 0; k < 4; k++) if (carDiff(b.a[CAR_ATTR[k]].array, v[k], i * 4, 4)) b.new |= 1 << k;
}
function carMats3() {
  if (CARS.mats && CARS.mats.q === quality) return CARS.mats;
  clearCarBatches();
  return (CARS.mats = { q: quality, cars: carMaterial('cars'), trucks: carMaterial('trucks'), glass: carMaterial('cars', true), driver: driverMaterial() });
}
function clearCarBatches() {
  for (const b of CARS.batches.values()) { scene.remove(b.mesh); b.geo.dispose(); b.mesh.dispose(); } CARS.batches.clear();
  if (CARS.mats) for (const k of ['cars', 'trucks', 'glass', 'driver']) CARS.mats[k].dispose(); CARS.mats = null;
}

// ---------------------------------------------------------------- a car's own looks and state
let carSerial = 0;
// a police car's dark half: the darkest of the city's police colours
const copDark = () => [C.cop.body, C.cop.panel, C.cop.stripe].map((h) => [new THREE.Color(h), h]).sort((a, b) => a[0].r + a[0].g + a[0].b - b[0].r - b[0].g - b[0].b)[0][1];
// { model, col, dust, seed }: kept in the group's userData.car. dmg: dents [front, back, left, right], 0 to 1
function carLook(model, colour, o = {}) {
  const seed = o.seed ?? hash2(++carSerial, 41), c = new THREE.Color(colour).convertSRGBToLinear();
  if (o.vary) { const k = 0.9 + 0.2 * hash2(Math.floor(seed * 9999), 3); c.multiplyScalar(k); }
  const shirt = new THREE.Color(['#e8e6e0', '#20242c', '#7a2f2a', '#36506e', '#5d6b4c', '#8d8f92', '#b98f4a', '#2f6d73'][Math.floor(seed * 97) % 8]).convertSRGBToLinear();
  const M = CARS.H.models[model];
  // real paint is never as white, or as loud, as a screen can show
  { const l = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, top = Math.max(c.r, c.g, c.b), low = Math.min(c.r, c.g, c.b), k = (top - low) / (top + 0.01) * Math.min(1, top * 1.6) * 0.16; c.r += (l - c.r) * k; c.g += (l - c.g) * k; c.b += (l - c.b) * k; const m = 0.66 / Math.max(0.66, c.r, c.g, c.b); c.multiplyScalar(m); }
  return { model, M, seed, dmg: [0, 0, 0, 0], a: [c.r, c.g, c.b, o.dust ?? 0.03 + 0.85 * hash2(Math.floor(seed * 9973), 7) ** 4], b: [0, 0, 0, 0], c: [0, 0, 0, Math.round(M.L * 50) + clamp(seed, 0.001, 0.98)], shirt: [shirt.r, shirt.g, shirt.b, 0], spin: 0, steer: 0, lv: 0, brake: 0, ly: null };
}
// bend the bodywork where it was hit: (dx, dz) points from the car to what it hit, in the world
function dentCar(u, dx, dz, hard) {
  const c = u && u.g && u.g.userData.car; if (!c || !(hard > 1.5)) return;
  const yaw = u.player ? DRIVE.yaw : u.yaw, z = dx * Math.sin(yaw) + dz * Math.cos(yaw), x = dx * Math.cos(yaw) - dz * Math.sin(yaw), k = Math.min(0.75, (hard - 1.5) * 0.034), D = c.dmg;
  const i = Math.abs(z) * c.M.W > Math.abs(x) * c.M.L ? (z > 0 ? 0 : 1) : x > 0 ? 2 : 3; D[i] = Math.min(1, D[i] + k * (1 - D[i] * 0.5)); carBits(u, i, hard);
}
function buildDetailedCar(model, colour, extra) {
  const M = CARS.H.models[model], g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.car = carLook(model, colour, extra);
  if (quality !== 'low' && nightCity()) { g.add(headBeam(M.T)); const ug = extra.cop ? null : underGlow(M.T); if (ug) g.add(ug); }
  const out = { g, body, T: M.T }; if (extra.cop) out.lights = [{}, {}];          // (play.js flips these; the lamps themselves are lit in carState)
  return out;
}
// which way a car at a junction is about to turn: 1 right, -1 left
const turnSide = (n) => (n && n.turn > 0.55 && n.turn < 2.9 && n.side ? Math.sign(n.side) : 0);

// ---------------------------------------------------------------- once a frame
const _dr = [0, 0, 0, 0], _cm = new THREE.Matrix4(), _cw = new THREE.Matrix4(), _cq = new THREE.Matrix4(), _cv = new THREE.Vector3(), _zero4 = [0, 0, 0, 0];
function carState(u, c, dt, dark) {
  const player = !!u.player, v = player ? DRIVE.v : u.v, now = simTime;
  if (dt > 0) {
    const acc = (v - c.lv) / dt; c.lv = v;
    const want = player ? ((keys.has('KeyS') || PAD.brk > 0.05) && v > 0.3) || keys.has('Space') : acc < -0.9 || (v < 0.25 && !u.parked); c.brake += ((want ? 1 : 0) - c.brake) * Math.min(1, dt * (want ? 25 : 7));
    c.spin = (c.spin + v * dt / c.M.r) % TAU;
    const yaw = player ? DRIVE.yaw : u.g.rotation.y; let st = 0; if (player) st = -DRIVE.steer * 1.05; else if (c.ly !== null && v > 0.6) st = Math.atan(wrapPi(yaw - c.ly) / dt * c.M.wb / Math.max(v, 2)); c.ly = yaw;
    c.steer += (clamp(st, -0.6, 0.6) - c.steer) * Math.min(1, dt * 9);
  }
  const off = u.parked && !u.alarmT, on = off ? 0 : 1, night = Math.max(dark, WX.rain * 0.7, WX.fog * 0.8) > 0.25 ? 1 : 0;
  c.b[0] = on * (night ? 2.2 + 1.4 * dark : c.seed > 0.55 ? 0.35 : 0); c.b[1] = on * (night ? 0.55 + 0.35 * dark : 0) + c.brake * on * (1.7 + 1.5 * dark);
  const blink = (now * 1.35 + c.seed) % 1 < 0.5 ? 1.6 + 1.4 * dark : 0, haz = u.hitT > 0 || u.alarmT > 0 || (player && DRIVE.hp <= 0);
  const side = haz ? 2 : player || u.parked ? 0 : u.next && MAP && MAP.eLen[u.e] - u.s < 38 ? turnSide(u.next) : turnSide(u.prev);
  c.b[2] = haz || side === -1 ? blink : 0; c.b[3] = haz || side === 1 ? blink : 0;
  c.c[0] = v < -0.2 ? 1.5 + dark : 0;
  if (u.kind === 'cop' && (u.chasing || u.after)) { const f = (now * 3.3 + c.seed) % 1, q = (f * 6) % 1 < 0.6 ? 1 : 0; c.c[1] = f < 0.5 ? 7 * q : 0.15; c.c[2] = f >= 0.5 ? 9 * q : 0.15; } else if ((c.model === 'ambulance' || c.model === 'firetruck') && u.siren) { c.c[1] = blink * 2; } else c.c[1] = c.c[2] = 0;
}
// (dt is the game's own time, so everything stands still when it's paused)
function carsFrame() {
  if (!CARS.ok || !MAP) return; tuckLegs();
  const dt = clamp(simTime - CARS.t, 0, 0.1); CARS.t = simTime; sitStep();
  const mats = carMats3(), H = CARS.H.models, q = quality, dark = DAY.lit, B = CARS.batches; for (const b of B.values()) b.n = 0;
  CABIN.out.value.copy(scene.fog.color).multiplyScalar(lerp(1, 0.5, dark)); CABIN.lamp.value = dark;
  camera.updateMatrixWorld(); _cm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()); CARS.frustum.setFromProjectionMatrix(_cm);
  const cp = camera.position, zoom = Math.tan(camera.fov * Math.PI / 360) / 0.6, near = (q === 'ultra' ? 17 : q === 'high' ? 13 : q === 'med' ? 8 : 0), mid = q === 'ultra' ? 62 : q === 'high' ? 50 : q === 'med' ? 34 : 20, far = q === 'low' ? 190 : 420; let drawn = 0;
  const draw = (c, g, body, driver, up = 0) => {
    const n = c.tn; let A = c.a; if (n) { A = _tnA; A[0] = c.a[0]; A[1] = c.a[1]; A[2] = c.a[2]; A[3] = Math.min(0.98, c.a[3]) + 2 * n.code; if (n.lift) { const q = _tnB.copy(body).elements; q[12] += q[4] * n.lift; q[13] += q[5] * n.lift; q[14] += q[6] * n.lift; body = _tnB; } }          // (done up: tune.js)
    const e = g.elements, M = c.M, dx = e[12] - cp.x, dy = e[13] - cp.y, dz = e[14] - cp.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * zoom, R = M.L * 0.62;
    if (d > far) return; CARS.sphere.center.set(e[12], e[13] + 0.7, e[14]); CARS.sphere.radius = R;
    // (just out of the picture, one still throws its shadow into it)
    if (d > 26 + R && !CARS.frustum.intersectsSphere(CARS.sphere)) return;
    const lod = d < near + M.L * 0.4 ? 0 : d < mid ? 1 : 2, sheet = M.sheet, v = [A, c.b, c.c, c.dmg], hit = c.dmg[0] + c.dmg[1] + c.dmg[2] + c.dmg[3] > 0; drawn++;
    putCar(carBatch(`${c.model}|s${lod}`, M.solid[lod], mats[sheet], true), body, v);
    if (d < 130 && up < 0.6) { _cq.makeScale(M.W * 1.16, 1, M.L * 1.07); _cq.elements[13] = 0.05 - up; putCar(underBatch(), _cw.multiplyMatrices(g, _cq), v); }
    if (lod === 2) return;
    if (M.glass) putCar(carBatch(`${c.model}|g${lod}`, M.glass[lod], mats.glass, false, true), body, v);
    const wb = carBatch(`${c.model}|w${lod}`, M.wheel[lod], mats[sheet], true), wv = n && n.rim ? [n.rim, _zero4, [-2, 0, 0, c.c[3]], _zero4] : [c.a, _zero4, [-1, 0, 0, c.c[3]], _zero4];
    for (let i = 0; i < M.wheels.length; i++) {
      let [x, y, z, k, w] = M.wheels[i]; if (n) { k *= n.k; w *= n.w; x += Math.sign(x) * n.out; y += n.up; } const st = z > 0.3 ? c.steer : 0, a = (x < 0 ? -c.spin : c.spin) + i, cs = Math.cos(st + (x < 0 ? Math.PI : 0)), sn = Math.sin(st + (x < 0 ? Math.PI : 0)), ca = Math.cos(a), sa = Math.sin(a);
      // turn to face out and steer, roll, size
      _cq.set(cs * w, sn * sa * k, sn * ca * k, x, 0, ca * k, -sa * k, y, -sn * w, cs * sa * k, cs * ca * k, z, 0, 0, 0, 1);
      putCar(wb, _cw.multiplyMatrices(g, _cq), wv);
    }
    if (driver && M.sit && CARS.H.driver) { _cq.makeTranslation(M.sit[0], M.sit[1], M.sit[2]); _dr[0] = driver[0]; _dr[1] = driver[1]; _dr[2] = driver[2]; _dr[3] = 0.3 - M.sit[1]; _cw.multiplyMatrices(body, _cq); const dv = [_dr, _zero4, c.c, _zero4]; if (SIT.who.length > 3) sitDriver(c.seed, lod, d, _cw, dv); else putCar(carBatch('driver', CARS.H.driver, mats.driver, false), _cw, dv); }
  };
  for (const u of units) {
    if (!u.on || !u.g.visible) continue; const c = u.g.userData.car; if (!c) continue;
    carState(u, c, dt, dark); u.g.updateMatrixWorld(true);
    draw(c, u.g.matrixWorld, u.body.matrixWorld, u.player || u.parked ? null : u.kind === 'cop' ? COP_SHIRT : c.shirt, u.vb && u.vb.air ? Math.max(0, u.vb.Y - GH(u.g.position.x, u.g.position.z)) : 0);
  }
  for (const p of parkedCars) if (p.look) draw(p.look, p.m, p.m, null);
  for (const p of BASE.show) draw(p.look, p.m, p.m, null);          // (in your garage: base.js)
  for (const b of B.values()) {
    b.mesh.count = b.n; b.mesh.visible = b.n > 0; if (!b.n) continue;
    const im = b.mesh.instanceMatrix; if (b.new & 16) { im.updateRange.count = b.n * 16; im.needsUpdate = true; } for (let k = 0; k < 4; k++) if (b.new & 1 << k) { const a = b.a[CAR_ATTR[k]]; a.updateRange.count = b.n * 4; a.needsUpdate = true; } b.new = 0;
  }
  CARS.drawn = drawn;
}
// your own legs, while you're in a car: folded away (they'd come out through the floor of the lower ones)
function tuckLegs() {
  const f = typeof FOOT !== 'undefined' && FOOT.fig, u = f && (FOOT.car || FOOT.pass && FOOT.pass.u); if (f) tuckFig(f, u && u.g.userData.car);
}
function tuckFig(f, m) {
  const k = m ? (m.M.H < 1.36 ? 2 : 1) : 0; if ((f.tuck || 0) === k) return; f.tuck = k;
  for (const s of ['l', 'r']) { const c = f.root.getObjectByName('calf_' + s), t = f.root.getObjectByName('thigh_' + s); if (c) c.scale.setScalar(k ? 0.001 : 1); if (t) t.scale.setScalar(k === 2 ? 0.001 : 1); }
}
const COP_SHIRT = [0.012, 0.018, 0.045, 0];
// a car standing at the curb (map.js): what it is, and where, once and for all
function parkedLook(x, z, yaw, h1, h2, before) {
  let i = Math.floor(h1 * PARKED_MIX.length), model = PARKED_MIX[i]; if (model === before) model = PARKED_MIX[(i + 1) % PARKED_MIX.length];
  const inc = incomeAt(x, z); model = hoodCar(inc, (h1 * 7.31 + h2 * 3.7) % 1, model); if (model === before) model = PARKED_MIX[(i + 1) % PARKED_MIX.length];
  if (C.taxi && h2 > 0.93) model = 'taxi';
  const look = carLook(model, carColour(model, (h2 * 13.7) % 1, (h2 * 57.3) % 1), { seed: (h1 * 91.7 + h2 * 7.1) % 1, vary: 1 });
  if (inc < 0.45) look.a[3] = Math.min(1, look.a[3] + hoodBad(inc) * 0.4 * h1);
  if (look.seed > 0.9 - 0.3 * hoodBad(inc)) look.dmg[Math.floor(h2 * 40) % 4] = 0.12 + 0.3 * h1;          // (somebody's been careless)
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).premultiply(groundTilt(x, z)), m = new THREE.Matrix4().compose(new THREE.Vector3(x, roadY(3) + GH(x, z), z), q, new THREE.Vector3(1, 1, 1));
  return { look, m, type: CAR_MODELS[model] };
}
