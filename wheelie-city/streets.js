'use strict';
// Wheelie City — what the streets are made of. No street is one piece: it was dug up, patched and paved again over the years.
//
//   STREET_AGE    each stretch of road (30 to 55 m) has an age: fresh and black, or old, grey and crazed. They meet at a tar
//                 seam. Some were only done on one side. The wear map is laid differently on each, so no crack shows twice.
//   SLAB_*        poured concrete pavements: cut in slabs that follow the street, a few replaced (Miami keeps its pavers)
//   vergeQuads    soil and grass creeping over the kerb and the edge of the road, in the colour of the ground beside it
//
// A road's lane numbers (aLane: map.js) carry its length too: w is the half width + 64 x the length (map.js packs it).

const slabCity = () => cityKey !== 'miami' && !!TEX.asphalt_c;
const roadW = (hw, len) => hw + 64 * Math.min(1000, Math.round(len));

const STREET_AGE = `
float hwR = mod( vLane.w, 64.0 ), lenR = floor( vLane.w / 64.0 ), age = 0.5, seam = 0.0, jt = 0.0, jo = 0.0; vec2 wo = vec2( 0.0 );
if ( vLane.z > 1.0 ) {
  float toEnd = min( vLane.y, lenR - vLane.y ), secL = 31.0 + mod( lenR * 7.0, 24.0 ), q = ( vLane.y - 0.5 * lenR + ( texture2D( detailMap, vWetUV * 0.05 ).g - 0.5 ) * 0.5 ) / secL, id = floor( q ), fy = fwidth( vLane.y ) + 0.004, ds = abs( fract( q + 0.5 ) - 0.5 ) * secL;
  float h1 = fract( sin( id * 12.9898 + lenR * 3.733 ) * 4375.85 ), h2 = fract( sin( id * 78.233 + lenR * 1.917 ) * 2417.31 );
  if ( h2 > 0.62 && vLane.x > 0.0 ) h1 = fract( h1 + 0.47 );
  if ( h2 > 0.62 ) seam = 0.7 * smoothstep( 0.3, 0.55, texture2D( detailMap, vWetUV * 0.03 ).g ) * ( 1.0 - smoothstep( 0.01, 0.03 + fwidth( vLane.x ), abs( vLane.x + 0.12 + ( texture2D( detailMap, vWetUV * 0.09 ).g - 0.5 ) * 0.22 ) ) ) * min( 1.0, 0.04 / ( fwidth( vLane.x ) + 0.004 ) );
  if ( lenR > 44.0 ) { ds = min( ds, abs( toEnd - 13.0 ) ); if ( toEnd < 13.0 ) { h1 = 0.5; seam = 0.0; } }
  seam = max( seam, ( 1.0 - smoothstep( 0.02, 0.05 + fy, ds ) ) * min( 1.0, 0.05 / fy ) );
  if ( toEnd < 13.0 && lenR > 44.0 ) age = 0.5; else age = h1 < 0.3 ? 0.02 + h1 * 0.4 : 0.35 + 0.65 * smoothstep( 0.3, 0.95, h1 ); wo = vec2( h1 * 61.0, h2 * 43.0 ) * step( 13.0, max( toEnd, 13.0 * step( lenR, 44.0 ) ) );
} else if ( vLane.z < -0.5 ) {
  // a junction (vLane: metres from its middle, minus its radius, the heading of its main street): tyre tracks go straight
  // over both ways, and everything that turns polishes the same four bends
  float jr = mod( -vLane.z, 64.0 ), jn = texture2D( detailMap, vWetUV * 0.05 ).g; vec2 jx = vec2( cos( vLane.w ), sin( vLane.w ) ), jp = vec2( dot( vLane.xy, jx ), dot( vLane.xy, vec2( -jx.y, jx.x ) ) );
  vec2 jd = ( fract( jp / 3.3 ) - 0.5 ) * 3.3, jk = ( abs( jd ) - 0.78 ) / 0.32; jk = exp( -jk * jk ); vec2 jc = jd / 0.32; jc = exp( -jc * jc );
  float jl = length( abs( jp ) - jr * 1.12 ) - jr * 0.62; vec2 jb = vec2( jl, jl - 1.55 ) / 0.4; jb = exp( -jb * jb );
  jt = max( ( jk.y * 0.75 + jk.x * 0.4 ) * ( 0.35 + jn ), max( jb.x, jb.y ) * ( 0.3 + 1.1 * jn ) ) * smoothstep( 0.0, 1.4, jr - length( vLane.xy ) + 0.4 ); jo = ( jc.y + jc.x * 0.5 ) * jn * 0.5;
}`;
// the photograph twice, the second larger and turned, so its 7 m repeat doesn't show
const ROAD_PHOTO = `
vec3 rp = mapTexelToLinear( texture2D( map, vUv ) ).rgb, rq = mapTexelToLinear( texture2D( map, vec2( vUv.x * 0.8 - vUv.y * 0.6, vUv.x * 0.6 + vUv.y * 0.8 ) * 0.29 ) ).rgb;
float grainR = clamp( rp.g / 0.19, 0.35, 2.5 ); diffuseColor.rgb *= rp * mix( 1.0, clamp( rq.g / 0.19, 0.5, 1.8 ), 0.45 );`;
const ROAD_TONE = `
{ float pl = 1.0 - smoothstep( 0.09, 0.2, vColor.r ); oil = max( oil, jo ); crack *= 1.0 - 0.4 * jt; diffuseColor.rgb *= 1.0 - 0.4 * min( jt, 1.0 ) * pl; roughnessFactor *= 1.0 - 0.22 * min( jt, 1.0 ) * pl; crack = min( 1.0, crack * mix( 0.05, 1.45, age ) ); patchK *= mix( 1.0, smoothstep( 0.2, 0.6, age ), pl );
  diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.52, 0.53, 0.56 ), vec3( 1.2, 1.15, 1.06 ), age ) * mix( 1.0 / grainR, 1.0, mix( 0.5, 1.0, age ) ), pl ); roughnessFactor *= mix( 1.0, mix( 0.86, 1.0, age ), pl );
  diffuseColor.rgb *= 1.0 - 0.72 * seam * pl; roughnessFactor *= 1.0 - 0.3 * seam * pl; }`;
// poured concrete: the fine grain of the photograph, brushed almost smooth
const SLAB_PHOTO = `
{ float sg = mapTexelToLinear( texture2D( map, vUv * 1.4 ) ).g / 0.19; diffuseColor.rgb *= vec3( 0.235, 0.229, 0.214 ) * mix( 1.0, clamp( sg, 0.3, 2.2 ), 0.4 ); }`;
// (vLane here: metres from the kerb, metres along the street, 1)
const SLAB_JOINTS = `
if ( vLane.z > 0.5 ) { float a = vLane.y / 1.52, b = vLane.x / 1.3, fa = fwidth( vLane.y ) + 0.003, fb = fwidth( vLane.x ) + 0.003, h = fract( sin( floor( a ) * 12.9898 + floor( b ) * 78.233 ) * 4375.85 );
  float ja = ( 1.0 - smoothstep( 0.005, 0.014 + fa, abs( fract( a + 0.5 ) - 0.5 ) * 1.52 ) ) * min( 1.0, 0.03 / fa ), jb = ( 1.0 - smoothstep( 0.005, 0.014 + fb, abs( fract( b + 0.5 ) - 0.5 ) * 1.3 ) ) * min( 1.0, 0.03 / fb );
  diffuseColor.rgb *= ( 0.9 + 0.14 * h + 0.16 * step( 0.94, h ) ) * ( 1.0 - 0.5 * max( ja, jb ) ); crack *= step( 0.35, h ) * step( h, 0.94 ); }`;

// Low: the same ideas in a few sums (no wear maps there)
function lowStreet( mat, walk ) {
  const slab = walk && slabCity();
  mat.onBeforeCompile = ( sh ) => {
    sh.uniforms.detailMap = { value: detailTex };
    sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>\nattribute vec4 aLane; varying vec4 vLane; varying vec2 vWetUV;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvLane = aLane; vWetUV = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;' );
    sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>\nvarying vec4 vLane; varying vec2 vWetUV; uniform sampler2D detailMap;' );
    if ( slab ) sh.fragmentShader = sh.fragmentShader.replace( '#include <map_fragment>', SLAB_PHOTO ).replace( '#include <color_fragment>', '#include <color_fragment>\nfloat crack = 0.0;' + SLAB_JOINTS );
    if ( !walk ) sh.fragmentShader = sh.fragmentShader.replace( '#include <color_fragment>', '#include <color_fragment>' + STREET_AGE + `
{ float pl = 1.0 - smoothstep( 0.09, 0.2, vColor.r ), tr = 0.0; if ( vLane.z > 1.0 ) { float ln = floor( vLane.z * 0.1 ), lw = vLane.z - ln * 10.0, d = ( fract( vLane.x / lw + ln * 0.5 ) - 0.5 ) * lw, t = ( abs( d ) - 0.78 ) / 0.3; tr = exp( -t * t ) * step( abs( vLane.x ), ln * lw * 0.5 ); }
  diffuseColor.rgb *= mix( 1.0, mix( 0.42, 0.95, age ) * ( 1.0 - 0.16 * tr ) * ( 1.0 - 0.6 * seam ) * ( 1.0 - 0.24 * min( jt, 1.0 ) ), pl ) * ( 0.85 + 0.3 * texture2D( detailMap, vWetUV * 0.03 ).g ); }` );
  };
  mat.extensions = { derivatives: true }; mat.customProgramCacheKey = () => 'lowstreet' + ( walk ? slab ? 's' : 'w' : 'r' ); return mat;
}

// ---------------------------------------------------------------- lane paint
// (vLane: -1 to 1 across the stripe, metres along it, where in the lanes it lies (0.5: the middle of one), its width)
// It's laid thin over the stones and goes where the wheels run: what's gone shows the road itself.
const PAINT = `
{ float pn = texture2D( detailMap, vWetUV * 1.1 ).r * 0.6 + texture2D( detailMap, vWetUV.yx * 0.37 ).r * 0.4, pm = texture2D( detailMap, vWetUV * 0.021 ).g, ps = texture2D( detailMap, vWetUV.yx * 0.17 ).g;
  float pd = ( abs( fract( vLane.z ) - 0.5 ) * 3.3 - 0.78 ) / 0.42, trk = exp( -pd * pd ) * step( 0.001, abs( vLane.z ) ), wr = 0.06 + 0.42 * smoothstep( 0.3, 0.75, pm ) * smoothstep( 0.3, 0.6, ps ) + 0.34 * trk;
  float ed = ( 1.0 - abs( vLane.x ) ) * vLane.w * 0.5, ew = fwidth( ed ) + 0.002; diffuseColor.a = smoothstep( wr - 0.12, wr + 0.1, pn ) * smoothstep( 0.0, ew, ed - 0.012 * texture2D( detailMap, vWetUV * 0.7 ).r ) * ( 1.0 - 0.3 * trk );
  diffuseColor.rgb *= ( 0.84 + 0.22 * ps ) * ( 1.0 - 0.22 * trk ); }`;
function paintMat( mat ) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : ''; mat.transparent = true; mat.depthWrite = false; mat.extensions = { derivatives: true };
  mat.onBeforeCompile = ( sh, r ) => {
    if ( was ) was( sh, r ); sh.uniforms.detailMap = { value: detailTex };
    sh.vertexShader = sh.vertexShader.replace( '#include <common>', '#include <common>\nattribute vec4 aLane; varying vec4 vLane; varying vec2 vWetUV;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvLane = aLane; vWetUV = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;' );
    sh.fragmentShader = sh.fragmentShader.replace( '#include <common>', '#include <common>\nvarying vec4 vLane; varying vec2 vWetUV; uniform sampler2D detailMap;' ).replace( '#include <color_fragment>', '#include <color_fragment>' + PAINT );
  };
  mat.customProgramCacheKey = () => 'paint' + key; return mat;
}
// the short link between two sets of lights is the middle of one big junction (divided avenues): nothing is painted across it
const insideCrossing = ( m, e ) => !!( m.nflag[m.eA[e]] && m.nflag[m.eB[e]] ) && m.eLen[e] < m.nodeHW[m.eA[e]] + m.nodeHW[m.eB[e]] + 16;
// a flat stripe a b c d with its paint numbers
function paintQuad( mk, a, b, c, d, y, col, la, lb, lc, ld ) { for ( const [ p, l ] of [ [ a, la ], [ c, lc ], [ b, lb ], [ a, la ], [ d, ld ], [ c, lc ] ] ) mk.v( p[0], y, p[1], 0, 1, 0, col, 0, 0, l ); }
// the raised reflectors between the lanes in the dry cities: 10 cm across, sloped on all sides
function laneStud( gb, x, z, tx, tz, y, col ) {
  const h = 0.02, q = [ [ -1, -1 ], [ 1, -1 ], [ 1, 1 ], [ -1, 1 ] ], P = ( k, s ) => [ x + ( tx * q[k][1] - tz * q[k][0] ) * s, z + ( tz * q[k][1] + tx * q[k][0] ) * s ], put = ( p, yy, n ) => gb.v( p[0], yy, p[1], n[0], n[1], n[2], col );
  for ( let k = 0; k < 4; k++ ) { const j = ( k + 1 ) % 4, a = P( k, 0.052 ), b = P( j, 0.052 ), c = P( j, 0.028 ), d = P( k, 0.028 ), mx = ( a[0] + b[0] ) / 2 - x, mz = ( a[1] + b[1] ) / 2 - z, L = Math.hypot( mx, mz ) || 1, n = [ mx / L * 0.65, 0.76, mz / L * 0.65 ];
    put( a, y, n ); put( b, y, n ); put( c, y + h, n ); put( a, y, n ); put( c, y + h, n ); put( d, y + h, n ); }
  const u = [ 0, 1, 0 ]; for ( const k of [ 0, 1, 2, 0, 2, 3 ] ) put( P( k, 0.028 ), y + h, u );
}

// ---------------------------------------------------------------- ragged edges
// ground: the tile's own ground shader, cut along a ragged line (vLane.x: 0 on the paving to 1 out on the ground)
const VERGE_CUT = `
float vgLim = 0.08 + 0.62 * smoothstep( 0.3, 0.75, texture2D( detailMap, vDetUV * 0.21 ).g ) + ( texture2D( detailMap, vDetUV * 0.9 ).r - 0.5 ) * 0.3; if ( vVg < vgLim ) discard;`;
const VERGE_SOIL = `
diffuseColor.rgb *= mix( 0.55, 1.0, smoothstep( 0.0, 0.3, vVg - vgLim ) );`;
// One side of a stretch: P(s, off) a point s along and off to the side, from lo to hi; e the edge, o0 where the paving
// ends, y its height. Left out beside walls and shopfronts, on paved lots, and wherever another street runs.
function vergeQuads( vb, m, e, P, lo, hi, sd, o0, y, box ) {
  const n = Math.max( 1, Math.round( ( hi - lo ) / 5 ) ), rows = [ [ o0 - 0.55, y + 0.006, 0 ], [ o0 + 0.02, y + 0.006, 0.62 ], [ o0 + 0.5, -0.012, 1 ] ];
  for ( let q = 0; q < n; q++ ) {
    const s0 = lerp( lo, hi, q / n ), s1 = lerp( lo, hi, ( q + 1 ) / n ), c = P( ( s0 + s1 ) / 2, sd * ( o0 + 0.6 ) ); if ( c[0] < box[0] || c[0] > box[0] + TILE || c[1] < box[1] || c[1] > box[1] + TILE ) continue;
    const k = Math.floor( ( c[1] - m.gz0 ) / m.res ) * m.W + Math.floor( ( c[0] - m.gx0 ) / m.res ), v = m.land[k]; if ( v === 1 || v === 5 || v === undefined || ( v === 0 && ( cityKey === 'nyc' || hash2( e, q + sd * 40, 61 ) < 0.4 ) ) ) continue;
    if ( wallDist( m, c[0], c[1], 3 ) < 2.9 && v === 0 || wallDist( m, c[0], c[1], 1 ) < 0.9 ) continue;
    const r = roadQuery( c[0], c[1], 14, ( e2 ) => e2 !== e, RQB ); if ( r.e >= 0 && r.d < r.hw + ( RC[m.eCls[r.e]].walk ? 2.6 : 0 ) + 0.3 ) continue;
    for ( let j = 0; j < 2; j++ ) {
      const A = rows[j], B = rows[j + 1], put = ( s, R ) => { const p = P( s, sd * R[0] ); vb.v( p[0], R[1], p[1], 0, 1, 0, null, ( ( p[0] - m.gx0 ) / m.res - box[2] ) / box[4], ( ( p[1] - m.gz0 ) / m.res - box[3] ) / box[4], [ R[2], s, 0, 0 ] ); };
      put( s0, A ); put( s1, B ); put( s1, A ); put( s0, A ); put( s0, B ); put( s1, B );
    }
  }
}
