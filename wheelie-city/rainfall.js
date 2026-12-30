'use strict';
// Wheelie City — rain that looks like rain.
//   · every drop is a thin streak as long as it travels while the shutter is open: short when you stand still, long and
//     slanting towards you at speed. Lit by the sky and, after dark, by the street lamps. Moved on the graphics card.
//   · where drops land they throw up a tiny crown and, on the road, a ring; car roofs dance with them
//   · rings spread in the puddles (RIPPLES, used by the road in map.js and by the street reflections in gfx.js)
const RAIN_Q = { low: 1600, med: 3600, high: 7500, ultra: 11000 };
const RAIN_DROP = { low: 0, med: 220, high: 520, ultra: 850 };          // landings a second
const RAIN = { v: new THREE.Vector3(), last: new THREE.Vector3(), cam: new THREE.Vector3(), k: { value: 0 }, home: null };
const RIPPLES = `
float rpH( vec2 p ) { return fract( sin( dot( mod( p, 289.0 ), vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
vec2 rpOne( vec2 p, float t ) {
  vec2 c = floor( p ), f = fract( p ) - 0.5; float tt = t + rpH( c ) * 7.0, k = fract( tt ), n = floor( tt ); vec2 d = f - ( vec2( rpH( c + n * 1.7 ), rpH( c + 9.1 + n * 2.3 ) ) - 0.5 ) * 0.4;
  float r = length( d ), w = ( r - k * 0.3 ) * 38.0; return d / max( r, 0.001 ) * exp( -w * w * 0.3 ) * cos( w * 1.5 ) * ( 1.0 - k ) * ( 1.0 - k ) * step( length( f ), 0.5 );
}
vec2 ripples( vec2 p, float t ) { return rpOne( p * 2.3, t * 1.5 ) + rpOne( mat2( 0.8, 0.6, -0.6, 0.8 ) * p * 3.1 + 5.3, t * 1.9 ) + rpOne( p.yx * 4.3 + 1.7, t * 2.2 ) * 0.7; }`;

function setupRain() {
  if (rain) { rain.parent && rain.parent.remove(rain); rain.geometry.dispose(); rain.material.dispose(); rain = null; }
  const N = RAIN_Q[quality] || 2600, r = mulberry(5), a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = r();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N; const P = PART.mat.uniforms;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, rK: { value: 0 }, rV: { value: new THREE.Vector3(0, -8.5, 0) }, rO: { value: new THREE.Vector3() }, rC: { value: new THREE.Vector3() }, rW: { value: new THREE.Vector3() }, pxH: { value: 1 / 700 }, tDepth: GU.tDepth, logK: GU.logK, ambC: P.ambC, sunC: P.sunC, hazeC: P.hazeC, lC: P.lC, lP: P.lP, hP: P.hP, hD: P.hD, hC: P.hC },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aR; uniform float rK, pxH; uniform vec3 rO, rC, rW, lC, hazeC, ambC, sunC, hP, hD, hC; uniform vec4 lP[6]; varying vec2 vQ; varying vec4 vC; varying float vZ;
void main() {
  vec3 box = vec3( 34.0, 17.0, 34.0 ), p = rC + mod( aR.xyz * box + rO * ( 0.85 + 0.3 * aR.w ) - rC, box ) - box * 0.5;
  // rW: how the drops go past the camera; the streak is what one shutter opening sees of that
  vec3 e = p - rW * ( 0.85 + 0.3 * aR.w ) * position.y; vec4 A = viewMatrix * vec4( p, 1.0 ), B = viewMatrix * vec4( e, 1.0 ); vec4 mv = mix( A, B, position.y ); float d = length( p - rC );
  vec2 ax = B.xy / max( 0.1, -B.z ) - A.xy / max( 0.1, -A.z ); ax = length( ax ) > 1e-5 ? normalize( ax ) : vec2( 0.0, 1.0 );
  float w = 0.0013 + 0.0016 * aR.w * aR.w, mn = -mv.z * pxH * 0.75, k = min( 1.0, w / mn ); mv.xy += vec2( -ax.y, ax.x ) * position.x * max( w, mn );
  vec3 L = vec3( 0.0 ); for ( int i = 0; i < 6; i ++ ) { vec3 l = lP[i].xyz - p; L += lC * lP[i].w / ( dot( l, l ) + 5.0 ); }
  vec3 h = p - hP; float hd = length( h ); L += hC * smoothstep( 0.86, 0.97, dot( h / max( hd, 0.01 ), hD ) ) / ( 1.0 + hd * hd * 0.02 );
  float a = ( 0.25 + 0.75 * k ) * smoothstep( 0.7, 2.2, d ) * smoothstep( 16.5, 11.0, d ) * step( aR.w * 0.98, rK ) * step( 0.15, -A.z ) * step( 0.15, -B.z );
  vC = vec4( hazeC * 1.8 + ambC * 0.6 + sunC * 0.12 + L * 1.6, a * 0.72 ); vQ = position.xy; vZ = -mv.z; gl_Position = a > 0.0 ? projectionMatrix * mv : vec4( 2.0, 2.0, 2.0, 1.0 );
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D tDepth; uniform float logK; ${RZ_DIST} varying vec2 vQ; varying vec4 vC; varying float vZ;
void main() {
#include <logdepthbuf_fragment>
  float a = vC.a * ( 1.0 - vQ.x * vQ.x ) * smoothstep( 0.0, 0.25, vQ.y ) * smoothstep( 1.0, 0.7, vQ.y );
#ifdef SOFT
  float sd = texture2D( tDepth, gl_FragCoord.xy / vec2( textureSize( tDepth, 0 ) ) ).r; if ( depthDist( sd, logK ) < vZ ) discard;
#endif
  if ( a < 0.004 ) discard; gl_FragColor = vec4( linearToOutputTexel( vec4( vC.rgb, 1.0 ) ).rgb * a, a );
}` });
  rain = new THREE.Mesh(g, mat); rain.frustumCulled = false; rain.renderOrder = 6; rain.userData.baked = true; RAIN.home = null; rainHome();
}
// (on Ultra drawn with the particles, after the air and the clouds: gfx.js)
function rainHome() { if (!rain) return; const home = GFX.on ? PART.scene : scene; if (RAIN.home === home) return; RAIN.home = home; home.add(rain); rain.material.defines = GFX.on ? { SOFT: 1 } : {}; rain.material.needsUpdate = true; }

// how high the road or the pavement is drawn here, over the bare ground
function surfY(x, z) { const q = roadQuery(x, z, 14, null, _raQ); if (q.e < 0) return 0; const R = RC[MAP.eCls[q.e]]; return q.in ? roadY(R.rank) + 0.002 : R.walk && q.d < q.hw + 2.6 ? CURB : 0.005; }
const _raF = new THREE.Vector3(), _raQ = { e: -1, i: -1, t: 0, d: 1e9, s: 0, side: 0, hw: 0, in: false };
// before the picture is drawn, with the camera where it really is (cinemaFrame)
function rainDraw() {
  if (!rain) return; rainHome(); const cam = camera.position, inside = cam.y < -400, K = inside ? 0 : WX.rain, u = rain.material.uniforms, dt = clamp(PART.t - (RAIN.t ?? PART.t), 0, 0.1); RAIN.t = PART.t; RAIN.k.value = K; GU.rainT.value = PART.t % 1000; GU.rainK.value = K;
  rain.visible = K > 0.03 && GFX.above < 0.05; if (dt > 0) { _raF.copy(cam).sub(RAIN.last).multiplyScalar(1 / dt); if (_raF.length() > 160) _raF.set(0, 0, 0); RAIN.v.lerp(_raF, Math.min(1, dt * 9)); } RAIN.last.copy(cam); if (!rain.visible) return;
  const W = FLW.wind.value, V = u.rV.value; V.set(W.x * W.z * 2.6, -8.6, W.y * W.z * 2.6); u.rO.value.addScaledVector(V, dt); u.rO.value.set(u.rO.value.x % 3400, u.rO.value.y % 1700, u.rO.value.z % 3400);
  u.rC.value.copy(cam); u.rW.value.copy(V).sub(RAIN.v).multiplyScalar(reduceMotion ? 0.012 : 0.019); if (u.rW.value.length() > 0.85) u.rW.value.setLength(0.85); u.rK.value = K; u.pxH.value = Math.tan(camera.fov * Math.PI / 360) / Math.max(200, renderer.domElement.height) * 2;
}
// where they land (play.js, once a frame)
function rainFrame(d) {
  const K = WX.rain, n = (RAIN_DROP[quality] || 0) * K, cam = camera.position; if (n < 1 || !(d > 0) || cam.y < -400 || mapOpen) return; const up = cam.y; if (up > 22) return;
  camera.getWorldDirection(_raF); const yaw = Math.atan2(_raF.x, _raF.z);
  for (let i = efxRoll(n * d); i > 0; i--) {
    const a = yaw + rnd(0.95), r = 1.2 + 17 * Math.random() ** 1.25, x = cam.x + Math.sin(a) * r, z = cam.z + Math.cos(a) * r; if (buildingAt(x, z, 0.4) >= 0) continue;
    const y = landAt(x, z) === 1 && !_raQ.in ? 0.03 : surfY(x, z) + 0.012, s = 0.6 + Math.random() * 0.8;
    emit(8.5, x, y, z, 0, 0, 0, 0.13 + Math.random() * 0.09, 0.016 * s, 0.036 * s, 1, 1.02, 1.05, 1); if (i % 3 === 0 && _raQ.in) emit(7.3, x, y, z, 0, 0, 0, 0.4, 0.015, 0.11 * s, 1, 1.02, 1.05, 1);
  }
  for (const u of units) { if (!u.on || !u.g || !u.g.visible || u.kind === 'moto' || u.bot) continue; const p = u.g.position, dx = p.x - cam.x, dz = p.z - cam.z; if (dx * dx + dz * dz > 500) continue; const s = Math.sin(u.g.rotation.y), c = Math.cos(u.g.rotation.y), L = u.T.L || 4.4, H = u.T.H || 1.45;
    for (let i = efxRoll(n * 0.09 * d); i > 0; i--) { const f = rnd(0.2) * L - L * 0.04, q = rnd(0.55); emit(8.6, p.x + s * f + c * q, (u.y || 0) + H * 0.985, p.z + c * f - s * q, 0, 0, 0, 0.12, 0.016, 0.034, 1, 1.02, 1.05, 1); } }
}
