'use strict';
// Wheelie City — surfaces. Nothing in the real world is one flat colour, so every solid thing in the game goes through here.
// surface(material, kind) keeps a material's own colour and lays a photographed surface over it: colour grain, bumps,
// roughness and the shade in the crevices (CC0 photos, tools/fetch_assets.py), then age: big soft patches of variation so
// the tiling never shows, rain streaks, spatter, scratches, rust, dust, and a wet look in the rain. The photo is laid on by
// position (in metres, so its scale is always right) and needs no texture coordinates on the model.
// Low quality skips all of it.

// ---------------------------------------------------------------- shared textures and switches
const SRF = { o: { value: new THREE.Vector2() }, day: { value: 0 }, tex: {}, avg: {} };
function _px(r, g, b) { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
// a texture by name as a shared uniform: a plain stand-in until the photos have loaded, then the photo everywhere at once
function srfTex(k) {
  if (SRF.tex[k]) return SRF.tex[k];
  const e = k.slice(-2), t = typeof TEX !== 'undefined' && TEX[k];
  return (SRF.tex[k] = { value: t || (e === '_n' ? _px(128, 128, 255) : e === '_m' ? _px(255, 178, 0) : e === '_w' ? _px(0, 0, 0) : _px(188, 188, 188)) });
}
function srfAvg(k) { if (!SRF.avg[k]) { const t = typeof TEX !== 'undefined' && TEX[k + '_c']; SRF.avg[k] = { value: t ? texAverage(t) : new THREE.Color(0.503, 0.503, 0.503) }; } return SRF.avg[k]; }
function srfLoaded() {
  for (const k in SRF.tex) if (TEX[k]) SRF.tex[k].value = TEX[k];
  for (const k in SRF.avg) if (TEX[k + '_c']) SRF.avg[k].value.copy(texAverage(TEX[k + '_c']));
}
// once a frame: the origin the surfaces are laid out from follows you in 960 m steps (every scale below divides 960, so
// nothing moves), which keeps the numbers small and the grain sharp 30 km from the middle of the map
function srfFrame() {
  SRF.o.value.set(Math.round(camera.position.x / 960) * 960, Math.round(camera.position.z / 960) * 960);
  SRF.day.value = LIGHT.day;
}

// ---------------------------------------------------------------- the kinds of surface
// t: photo; s: metres it covers; c, n, r: how strongly its colour, bumps and roughness show; v: big soft variation;
// drip: rain streaks on walls; gum: spatter on floors; g: metres the streaks cover; rust, scr(atches), dust, wet
const SURFACES = {
  concrete: { t: 'concrete', s: 3, c: 0.75, n: 0.9, r: 0.7, v: 0.5, drip: 0.6, gum: 0.35, g: 6, wet: 1 },
  castconc: { t: 'concwall', s: 3, c: 0.9, n: 1.0, r: 0.6, v: 0.5, drip: 0.75, gum: 0.2, g: 6, wet: 1 },
  stucco: { t: 'stucco', s: 2.4, c: 0.8, n: 0.8, r: 0.5, v: 0.4, drip: 0.6, gum: 0.1, g: 6, wet: 0.7 },
  floor: { t: 'concrete', s: 2.4, c: 0.5, n: 0.45, r: 0.8, v: 0.35, drip: 0.2, gum: 0.8, g: 5, wet: 0 },
  steel: { t: 'paintmetal', s: 1.5, c: 0.55, n: 0.7, r: 0.6, v: 0.5, drip: 0.5, gum: 0.1, g: 3, rust: 0.3, scr: 0.4, wet: 0.7 },
  post: { t: 'paintmetal', s: 1.2, c: 0.45, n: 0.6, r: 0.6, v: 0.5, drip: 0.4, gum: 0.2, g: 2.5, rust: 0.24, scr: 0.4, wet: 0.5 },
  trim: { t: 'stucco', s: 1.6, c: 0.55, n: 0.7, r: 0.4, v: 0.45, drip: 0.7, gum: 0.2, g: 4, wet: 0.7, day: [1, 0.78] },
  mark: { t: 'asphalt', s: 4, c: 0.35, n: 0.5, r: 0.3, v: 0.5, drip: 0, gum: 0.7, g: 5, wet: 0.8, worn: 1 },
  wood: { t: 'wood', s: 1.5, c: 0.8, n: 0.9, r: 0.6, v: 0.4, drip: 0.3, gum: 0.1, g: 4, wet: 0.7 },
  hull: { t: 'paintmetal', s: 3, c: 0.25, n: 0.25, r: 0.4, v: 0.25, drip: 0.45, gum: 0.05, g: 5, scr: 0.2, wet: 0.3 },
  room: { t: 'plaster', s: 1.6, c: 0.5, n: 0.5, r: 0.4, v: 0.22, drip: 0.08, gum: 0.12, g: 5, emis: 1 },
  // things that move: laid on in their own space
  metal: { t: 'paintmetal', s: 0.5, c: 0.12, n: 0.22, r: 0.7, v: 0.3, drip: 0, gum: 0.12, g: 0.8, scr: 0.7, own: 1 },
  plastic: { t: 'plaster', s: 0.3, c: 0.22, n: 0.3, r: 0.5, v: 0.25, drip: 0, gum: 0.12, g: 0.8, scr: 0.35, own: 1 },
  rubber: { t: 'asphalt', s: 0.5, c: 0.3, n: 0.45, r: 0.3, v: 0.5, drip: 0, gum: 0.1, g: 0.8, dust: 0.1, own: 1 },
  paint: { t: 'paintmetal', s: 2, c: 0.05, n: 0.07, r: 0.35, v: 0.12, drip: 0, gum: 0.06, g: 2, scr: 0.3, dust: 0.35, own: 1, flake: 1 },
  wheel: { t: 'asphalt', s: 0.5, c: 0.25, n: 0.35, r: 0.3, v: 0.4, drip: 0, gum: 0.1, g: 0.8, scr: 0.3, dust: 0.14, own: 1 },
  jersey: { t: 'jersey', s: 0.14, c: 0.75, n: 0.7, r: 0.4, v: 0.14, drip: 0, gum: 0, g: 1, own: 1, folds: 1 },
  denim: { t: 'denim', s: 0.16, c: 0.4, n: 0.8, r: 0.4, v: 0.3, drip: 0, gum: 0, g: 1, own: 1, folds: 0.8 },
  leather: { t: 'leather', s: 0.22, c: 0.5, n: 0.9, r: 0.8, v: 0.25, drip: 0, gum: 0.08, g: 0.7, scr: 0.3, own: 1, folds: 0.5 },
};
// Depth: walls, paving and bark are not flat. Close up (Ultra and High), each line of sight is followed down into the
// photo's height map (the blue of its _m texture) until it meets the surface, so mortar sits back behind the bricks and
// shifts as you move. Metres from the highest point to the lowest:
const DEPTHS = { brickwall: 0.014, siding: 0.022, concwall: 0.006, plaster: 0.005, stucco: 0.004, corrugated: 0.03, roofgravel: 0.03, wood: 0.01, sidewalk: 0.014, bark: 0.03, palmbark: 0.04 };
const reliefOn = () => (quality === 'ultra' || quality === 'high') && !!renderer && renderer.capabilities.isWebGL2;
const RELIEF_GLSL = `
vec2 rlShift( sampler2D hm, vec2 uv, float rep, vec3 N, float D ) {
  vec3 p0 = -dFdx( vViewPosition ), p1 = -dFdy( vViewPosition ); vec2 a = dFdx( uv ), b = dFdy( uv ); float det = a.x * b.y - a.y * b.x, z = length( vViewPosition ), k = 1.0 - smoothstep( 7.0, 15.0, z );
  if ( k <= 0.0 || abs( det ) < 1e-14 ) return vec2( 0.0 );
  vec3 pu = ( p0 * b.y - p1 * a.y ) / det, pv = ( p1 * a.x - p0 * b.x ) / det, V = vViewPosition / z;
  vec2 st = -vec2( dot( V, pu ) / dot( pu, pu ), dot( V, pv ) / dot( pv, pv ) ) / max( abs( dot( V, N ) ), 0.28 ) * D * k / 9.0, gx = a * rep, gy = b * rep, o = vec2( 0.0 );
  float d = 0.0, was = 0.0, g = 0.0;
  for ( int i = 0; i < 10; i++ ) { g = 1.0 - texture2DGradEXT( hm, ( uv + o ) * rep, gx, gy ).b - d; if ( g <= 0.0 ) break; was = g; o += st; d += 1.0 / 9.0; }
  return g < 0.0 ? o - st * ( -g / ( was - g + 1e-4 ) ) : o;
}`;
// the same for a material that wears its photo by its own texture coordinates (paving, tree trunks): m the packed map
function relief(mat, t) {
  if (!mat.isMeshStandardMaterial || !TEX[t + '_m']) return mat;
  const was = mat.onBeforeCompile, wasKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    if (was) was(sh, r); if (!reliefOn()) return;
    sh.uniforms.rlM = srfTex(t + '_m'); sh.uniforms.rlD = { value: DEPTHS[t] };
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rlM; uniform float rlD;').replace('void main() {', RELIEF_GLSL + '\nvoid main() {');
    f = f.replace('#include <map_fragment>', 'vec2 rUv = vUv + rlShift( rlM, vUv, 1.0, normalize( vNormal ), rlD );\n#include <map_fragment>');
    for (const c of ['map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps']) f = f.replace(`#include <${c}>`, THREE.ShaderChunk[c].replace(/\bvUv\b/g, 'rUv'));
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => wasKey + (reliefOn() ? '|relief' : '');
  return mat;
}
const SRF_VERT = [
  'uniform vec2 srO; varying vec4 vSP; varying vec3 vSN; varying float vSC;',
  '#if defined( SR_OWN ) && !defined( SR_SKIN )\nvarying mat3 vSM;\n#endif'].join('\n');
const SRF_VERT2 = `
{ vec4 sp = vec4( transformed, 1.0 ); vec3 sn = objectNormal; float sv = 0.0;
#ifdef SR_OWN
  #ifdef USE_INSTANCING
  sv = fract( ( instanceMatrix[ 3 ].x + instanceMatrix[ 3 ].z ) * 0.173 );
  #endif
  #ifndef SR_SKIN
    vSM = normalMatrix;
    #ifdef USE_INSTANCING
    vSM = normalMatrix * mat3( instanceMatrix );
    #endif
  #else
  sp = vec4( position, 1.0 ); sn = normal;
  #endif
#else
  #ifdef USE_INSTANCING
  sp = instanceMatrix * sp; sn = mat3( instanceMatrix ) * sn;
  #endif
  sp = modelMatrix * sp; sp.xz -= srO; sn = mat3( modelMatrix ) * sn;
#endif
  vSP = vec4( sp.xyz, sv ); vSN = sn; vSC = 1.0;
#ifdef USE_COLOR
  vSC = color.r;
#endif
}`;
const SRF_FRAG = `
uniform sampler2D srCt, srNt, srMt, srDt;
#ifdef SR_HI
uniform sampler2D srWt;
#endif
#ifdef SR_FOLDS
uniform sampler2D srFt;
#endif
uniform vec4 srA, srB, srC, srE; uniform vec3 srAvg; uniform vec2 srDayK, srRep; uniform float srDay, srWet, srVar;
varying vec4 vSP; varying vec3 vSN; varying float vSC;
#if defined( SR_OWN ) && !defined( SR_SKIN )
varying mat3 vSM;
#endif
vec2 srUV; vec3 srT, srB_, srMul = vec3( 1.0 ); float srAO = 1.0, srMk = 1.0, srCoat = 1.0, srGlass = 0.0;
// lay the surface on from the side it faces: from above, or along the wall (to the nearest 45 degrees)
void srProject( vec3 p, vec3 n ) {
  vec3 a = abs( n );
  if ( a.y > 0.65 ) { srUV = p.xz; srT = vec3( 1.0, 0.0, 0.0 ); srB_ = vec3( 0.0, 0.0, 1.0 ); return; }
  vec2 t = a.x > a.z * 2.414 ? vec2( 0.0, 1.0 ) : a.z > a.x * 2.414 ? vec2( 1.0, 0.0 ) : n.x * n.z > 0.0 ? vec2( 0.7071, -0.7071 ) : vec2( 0.7071, 0.7071 );
  srUV = vec2( dot( p.xz, t ), p.y ); srT = vec3( t.x, 0.0, t.y ); srB_ = vec3( 0.0, 1.0, 0.0 );
}
#ifdef SR_RELIEF
uniform float srRl;
${RELIEF_GLSL}
#endif
vec3 srTilt( vec3 N, vec2 uv, vec2 d ) {
  vec3 q0 = dFdx( vViewPosition ), q1 = dFdy( vViewPosition ); vec2 a = dFdx( uv ), b = dFdy( uv ); float det = a.x * b.y - a.y * b.x;
  if ( abs( det ) < 1e-14 ) return N;
  vec3 S = ( q1 * a.y - q0 * b.y ) * sign( det ), T = ( q0 * b.x - q1 * a.x ) * sign( det );
  return normalize( N + d.x * S / max( length( S ), 1e-9 ) + d.y * T / max( length( T ), 1e-9 ) );
}`;
const SRF_BODY = `
{
  vec3 sn = normalize( vSN );
  srProject( vSP.xyz, sn ); vec2 sq = srUV * srA.x;
#ifdef SR_UV
  srUV = vec2( vUv.x, vUv.y - 1.0 ) * srRep; sq = srUV * srA.x;
#endif
#ifdef SR_MASK
  srMk = texelRoughness.r;
#endif
#ifdef SR_FAC
  srMk = fcWall;
#endif
#ifdef SR_RELIEF
  { vec2 rs = rlShift( srMt, srUV, srA.x, normalize( vNormal ), srRl ); srUV += rs * smoothstep( 0.5, 0.9, srMk ); sq = srUV * srA.x; }
#endif
#ifdef SR_TOP
  srMk = 0.12 + 0.88 * smoothstep( 0.3, 0.7, abs( sn.y ) );       // (gravel lies on the roof, not up its edges)
#endif
  vec3 st = texture2D( srCt, sq ).rgb; st *= st * ( st * 0.3 + 0.7 ); vec3 rel = st / max( srAvg, vec3( 0.01 ) );
#ifdef SR_FLAT
  rel = vec3( 1.0 );
#endif
  vec3 sm = texture2D( srMt, sq ).rgb;
  float mac = texture2D( srDt, srUV / 48.0 + vSP.w + srVar ).g, mid = texture2D( srDt, srUV / srE.x + vSP.w * 3.0 + srVar ).g;
  srMul = mix( vec3( 1.0 ), min( rel, vec3( 2.5 ) ), srA.y * srMk ) * ( 1.0 + ( ( mac - 0.5 ) * 0.9 + ( mid - 0.5 ) * 0.8 ) * srB.x );
  roughnessFactor = clamp( roughnessFactor * mix( 1.0, sm.g / 0.7, srA.w * srMk ), 0.03, 1.0 );
  srAO = mix( 1.0, sm.r, 0.9 * srMk ); float up = clamp( sn.y, 0.0, 1.0 ), side = 1.0 - smoothstep( 0.3, 0.7, abs( sn.y ) ), keep = 1.0;
#ifdef SR_CAR
  // the shell carries its glass and black trim as vertex colours
  srGlass = 1.0 - smoothstep( 0.0, 0.008, abs( vSC - 0.03 ) ); float trim = ( 1.0 - srGlass ) * ( 1.0 - smoothstep( 0.1, 0.2, vSC ) ); keep = 1.0 - srGlass;
  diffuseColor.rgb = mix( mix( diffuseColor.rgb, vec3( 0.022 ), trim ), vec3( 0.012, 0.016, 0.018 ), srGlass );
  roughnessFactor = mix( mix( roughnessFactor, 0.72, trim ), 0.05, srGlass ); metalnessFactor *= 1.0 - max( trim, srGlass ); srCoat = 1.0 - trim;
#endif
#ifdef SR_WHEEL
  float alloy = smoothstep( 0.12, 0.3, vSC ); roughnessFactor = mix( 0.88, 0.32, alloy ); metalnessFactor = 0.9 * alloy;
#endif
#ifdef SR_HI
  vec3 sw = texture2D( srWt, srUV * srB.w + srVar ).rgb;
  float dr = sw.r * srB.y * side * smoothstep( 0.42, 0.72, mac * 0.6 + mid * 0.4 );
#ifdef SR_MASK
  dr *= srMk;
#endif
  srMul *= 1.0 - 0.5 * dr; roughnessFactor = mix( roughnessFactor, 0.95, dr * 0.5 );
  srMul *= 1.0 - 0.5 * sw.g * srB.z * ( 1.0 - 0.8 * side ) * srMk;
  float sc = sw.b * srC.y * smoothstep( 0.35, 0.7, mid ) * keep; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.6 + 0.16, sc * 0.6 ); roughnessFactor = mix( roughnessFactor, 0.55, sc * 0.6 );
  float ru = smoothstep( 1.0 - srC.x * 0.8, 1.12 - srC.x * 0.8, mid * 0.62 + mac * 0.3 + st.r * 0.6 + dr * 0.25 ) * step( 0.01, srC.x );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.19, 0.075, 0.028 ) * ( 0.55 + 0.9 * mid ), ru * 0.85 ); roughnessFactor = mix( roughnessFactor, 0.92, ru ); metalnessFactor *= 1.0 - ru;
#endif
  diffuseColor.rgb *= max( srMul, vec3( 0.0 ) );
#ifdef SR_WORN
  // traffic wears road paint through to the asphalt
  float wo = smoothstep( 0.50, 0.68, mid * 0.45 + mac * 0.3 + st.r * 1.6 ) * 0.8; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.075, 0.073, 0.07 ), wo );
#endif
  float du = srC.z * ( 0.35 + 0.9 * mid ) * ( 0.12 + 0.55 * up + 0.8 * smoothstep( srE.y, 0.0, vSP.y ) ) * mix( 0.45, 1.0, keep ); du = clamp( du, 0.0, 0.8 );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.25, 0.21, 0.165 ), du ); roughnessFactor = mix( roughnessFactor, 0.9, du ); metalnessFactor *= 1.0 - du; srCoat *= 1.0 - du;
  // rain: darker and glossier, the tops most of all
  float we = srWet * srC.w * ( 0.45 + 0.55 * up ) * srMk; diffuseColor.rgb *= 1.0 - 0.34 * we; roughnessFactor = mix( roughnessFactor, 0.24, we * ( 0.35 + 0.65 * up ) );
  diffuseColor.rgb *= mix( srDayK.x, srDayK.y, srDay );
}`;
const SRF_NORM = `
{
  vec3 nt = texture2D( srNt, srUV * srA.x ).xyz * 2.0 - 1.0; vec2 nd = nt.xy * srA.z * srMk * ( 1.0 - srGlass );
#ifdef SR_FLAKE
  nd += ( texture2D( srDt, srUV * 7.0 ).rg - 0.5 ) * vec2( 0.09, 0.05 ) * smoothstep( 9.0, 1.0, length( vViewPosition ) ) * ( 1.0 - srGlass );
#endif
#if defined( SR_UV ) || ( defined( SR_OWN ) && defined( SR_SKIN ) )
  normal = srTilt( normal, srUV, nd );
  #ifdef SR_FOLDS
  vec3 fn = texture2D( srFt, srUV * vec2( 1.9, 1.35 ) + srVar ).xyz * 2.0 - 1.0; normal = srTilt( normal, srUV, fn.xy * srE.z );
  srAO *= 0.72 + 0.28 * smoothstep( 0.55, 0.98, fn.z );
  #endif
#elif defined( SR_OWN )
  normal = normalize( normal + vSM * ( srT * nd.x + srB_ * nd.y ) );
#else
  normal = normalize( normal + ( viewMatrix * vec4( srT * nd.x + srB_ * nd.y, 0.0 ) ).xyz );
#endif
}`;
// o overrides the kind's numbers; o.uv = [width, height] in metres lays the photo on the model's own texture coordinates;
// o.mask: only where the red of the roughness map says so (walls, not their windows); o.flat: no photo colour;
// o.day = [night, day]: brightness by night and by day
function surface(mat, kind, o = {}) {
  if (!mat.isMeshStandardMaterial) return mat;
  const K = { ...SURFACES[kind], ...o }, was = o.keep ? mat.onBeforeCompile : null, wasKey = was && mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  const hi = () => quality === 'ultra' || quality === 'high';
  const def = () => [K.own && 'OWN', K.skin && 'SKIN', K.uv && 'UV', K.mask && 'MASK', K.fac && 'FAC', K.flat && 'FLAT', K.top && 'TOP', K.folds && 'FOLDS', K.flake && hi() && 'FLAKE', kind === 'paint' && K.car && 'CAR', kind === 'wheel' && 'WHEEL', K.worn && 'WORN', K.emis && 'EMIS', DEPTHS[K.t] && !K.own && !K.flat && K.n > 0.4 && reliefOn() && 'RELIEF', hi() && 'HI'].filter(Boolean);
  mat.onBeforeCompile = (sh, r) => {
    if (was) was(sh, r);
    if (quality === 'low') return;
    const d = def().map((x) => `#define SR_${x}\n`).join(''), U = sh.uniforms;
    U.srO = SRF.o; U.srDay = SRF.day; U.srWet = WET;
    U.srCt = srfTex(K.t + '_c'); U.srNt = srfTex(K.t + '_n'); U.srMt = srfTex(K.t + '_m'); U.srAvg = srfAvg(K.t); U.srDt = { value: detailTex };
    if (hi()) U.srWt = srfTex('grime_w');
    if (DEPTHS[K.t]) U.srRl = { value: DEPTHS[K.t] };
    if (K.folds) U.srFt = srfTex('folds_n');
    U.srA = { value: new THREE.Vector4(1 / K.s, K.c, K.n, K.r) }; U.srB = { value: new THREE.Vector4(K.v, K.drip, K.gum, 1 / K.g) };
    U.srC = { value: new THREE.Vector4(K.rust || 0, K.scr || 0, K.dust || 0, K.wet || 0) }; U.srE = { value: new THREE.Vector4(K.own ? 1.5 : 8, K.dustY || 0.75, (K.folds || 0) * 0.62, 0) };
    U.srDayK = { value: new THREE.Vector2(...(K.day || [1, 1])) }; U.srRep = { value: new THREE.Vector2(...(K.uv || [1, 1])) }; U.srVar = { value: K.vary || 0 };
    const put = (s, at, add) => s.replace(at, at + '\n' + add);
    sh.vertexShader = put(put(d + sh.vertexShader, '#include <common>', SRF_VERT), '#include <project_vertex>', SRF_VERT2);
    let f = put(d + sh.fragmentShader, '#include <common>', SRF_FRAG);
    f = put(f, '#include <metalnessmap_fragment>', SRF_BODY); f = put(f, '#include <normal_fragment_maps>', SRF_NORM);
    f = put(f, '#include <lights_physical_fragment>', '#ifdef CLEARCOAT\nmaterial.clearcoat *= srCoat;\n#endif');
    f = put(f, '#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= srAO; reflectedLight.indirectSpecular *= srAO; reflectedLight.directDiffuse *= 0.6 + 0.4 * srAO;');
    if (K.emis) f = put(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance *= srMul * ( 0.5 + 0.5 * srAO );');
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => quality === 'low' ? 'plain' + wasKey : 'srf' + def().join('') + '|' + wasKey;
  mat.userData.srf = kind;
  return mat;
}
// a plain colour with a surface over it (Low: just the colour)
function solid(kind, props, o) {
  if (quality === 'low') { const { roughness, metalness, envMapIntensity, ...plain } = props; return new THREE.MeshLambertMaterial(plain); }
  return surface(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, envMapIntensity: 0.6, ...props }), kind, o);
}
// for the small parts made with M() (core.js): what they're made of, from how shiny and how metallic they are
function surfaceFor(m) { return surface(m, m.metalness >= 0.5 ? 'metal' : m.roughness >= 0.85 ? 'rubber' : 'plastic'); }
// after a change of quality: the materials that live on have to be built again
function srfRebuild() { scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.userData && m.userData.srf) m.needsUpdate = true; }); }
