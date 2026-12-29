'use strict';
// Wheelie City — walls with windows in them. Medium and up (Low keeps the painted pictures in world.js).
// A wall is still one flat piece, but every point of it is worked out as it's drawn: which window you're looking at, how
// deep it sits, whether you see the side of the opening, the frame, the sun's shadow in it, or the glass; and through the
// glass a room, with its own walls, lamp, blinds and curtains. No two windows are the same, and none is cut off at a
// corner, because each wall fits a whole number of bays to its own length.
//   aLane    on every corner of a wall: [length of the wall, height of the building, its number (minus: outline runs the
//            other way), height the windows start at]; uv is metres along the wall and metres up
//   FAC      what each kind of wall is like. kind 0: openings in a wall, 1: glass curtain wall, 2: long rows of glass
const FAC = {
  house: { bay: 3.9, flr: 3.0, kind: 0, rev: 0.1, w: 1.45, sill: 0.95, h: 1.35, fr: 0.06, trim: 0.09 },
  mid: { bay: 3.6, flr: 3.4, kind: 0, rev: 0.18, w: 2.0, sill: 0.85, h: 1.7, fr: 0.05, trim: 0 },
  brick: { bay: 3.0, flr: 3.3, kind: 0, rev: 0.22, w: 1.25, sill: 0.8, h: 1.9, fr: 0.06, trim: 0.14 },
  stone: { bay: 3.9, flr: 4.2, kind: 0, rev: 0.36, w: 1.6, sill: 0.9, h: 2.5, fr: 0.07, trim: 0.2 },
  brickt: { bay: 3.1, flr: 3.3, kind: 0, rev: 0.24, w: 1.45, sill: 0.75, h: 1.95, fr: 0.06, trim: 0.12 },
  tower: { bay: 3.6, flr: 3.2, kind: 0, rev: 0.22, w: 2.5, sill: 0.55, h: 2.15, fr: 0.05, trim: 0 },
  industrial: { bay: 5.6, flr: 4.6, kind: 0, rev: 0.14, w: 4.4, sill: 2.7, h: 1.2, fr: 0.05, trim: 0 },
  office: { bay: 3.2, flr: 3.9, kind: 2, rev: 0.2, w: 0, sill: 1.05, h: 2.2, fr: 0.05, trim: 0 },
  glass: { bay: 3.0, flr: 3.9, kind: 1, rev: 0.12, w: 0, sill: 0, h: 0, fr: 0.03, trim: 0 },
  glass2: { bay: 1.5, flr: 3.9, kind: 1, rev: 0.16, w: 0, sill: 0, h: 0, fr: 0.025, trim: 0 },
};
const FACU = { neon: { value: 0 }, lit: { value: 0 }, day: { value: 1 }, sun: { value: new THREE.Vector4(0, 1, 0, 1) }, env: { value: null }, air: { value: new THREE.Color(1, 1, 1) } };
const facOn = () => quality !== 'low';
// colours of their own for the tall ones (the photos they used to wear brought theirs with them)
const FAC_COL = {
  tower: { van: ['#b9bab6', '#a9a59b', '#c9c6bd', '#8f928f'], miami: ['#e9e4d8', '#f1ede4', '#d9e3e0', '#ecd9c6'], la: ['#cfc4b0', '#bfb3a0', '#d8d1c2', '#a89a88'], vegas: ['#cbb497', '#b99d7f', '#d6c6ac', '#8d7a68'], nyc: ['#b3aa9b', '#a1978a', '#c4bbab', '#8b8178'] },
  brickt: { nyc: ['#9a5a44', '#7e4a3b', '#b08a6a', '#8d6b55'], van: ['#96604c', '#a37a60'], la: ['#a5654a', '#b38a68'] },
  office: { van: ['#a7a9a8', '#8d9294'], miami: ['#e6e2d8', '#cfd6d6'], la: ['#bdb3a3', '#a39a8e'], vegas: ['#b8a68e', '#9c8a76'], nyc: ['#a49b8d', '#8a8379', '#6d6a66'] },
  glass: { '*': ['#3a3f43', '#2a2d30', '#8e959a', '#54493c'] },
};
function facColour(b, style) {
  const m = MAP, set = FAC_COL[style === 'glass2' ? 'glass' : style], pal = set[cityKey] || set['*'] || set.nyc, c = new THREE.Color(pal[Math.floor(hash2(b, 7, 1) * pal.length)]).multiplyScalar(0.88 + hash2(b, 3, 2) * 0.2);
  if (m.bCol[b] >= 0 && !style.startsWith('glass')) c.lerp(new THREE.Color(m.bCol[b]), 0.6); return c;
}
// Miami's low blocks: the soft colours of the old beach hotels, and which of them get the ledges and fins (modular.js)
const DECO_COL = ['#f1e4cc', '#efcfba', '#d6e2cc', '#f2dda6', '#e8bfb2', '#c3dbd4', '#f3e8d6'], DECO_TRIM = ['#e08f7a', '#5fa79c', '#d9a44e', '#7fa8b8', '#c9788a'];
const isDeco = (b, h, style) => cityKey === 'miami' && facOn() && style === 'mid' && h > 6 && h < 24 && hash2(b, 411) < 0.7;
const facSeed = (b, sgn) => (1 + Math.floor(hash2(b, 77) * 4093)) * sgn;
// walls that bend only a little into each other (a round tower) share their bays: for each side, how far along its run it
// starts and how long the run is
function facRuns(xs, zs, n) {
  const at = new Float32Array(n), len = new Float32Array(n), seg = new Float32Array(n), turn = [];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, p = (k + n - 1) % n, ax = xs[k] - xs[p], az = zs[k] - zs[p], bx = xs[k2] - xs[k], bz = zs[k2] - zs[k], A = Math.hypot(ax, az) || 1e-3, B = seg[k] = Math.hypot(bx, bz) || 1e-3; if ((ax * bx + az * bz) / (A * B) < 0.88) turn.push(k); }
  if (!turn.length) turn.push(0);
  turn.forEach((s, i) => { const e = turn[(i + 1) % turn.length], c = ((e - s + n - 1) % n) + 1; let L = 0; for (let j = 0; j < c; j++) { const k = (s + j) % n; at[k] = L; L += seg[k]; } for (let j = 0; j < c; j++) len[(s + j) % n] = L; });
  return { at, len };
}
const facBay = (style, L) => { const F = FAC[style]; return L / Math.max(1, Math.floor(L / F.bay + 0.5)); };
function facWall(gb, x0, z0, x1, z1, y0, y1, nx, nz, col, u0, u1, lane, colB) {
  const cb = colB || col;
  gb.v(x0, y0, z0, nx, 0, nz, cb, u0, y0, lane); gb.v(x1, y0, z1, nx, 0, nz, cb, u1, y0, lane); gb.v(x1, y1, z1, nx, 0, nz, col, u1, y1, lane);
  gb.v(x0, y0, z0, nx, 0, nz, cb, u0, y0, lane); gb.v(x1, y1, z1, nx, 0, nz, col, u1, y1, lane); gb.v(x0, y1, z0, nx, 0, nz, col, u0, y1, lane);
}

// the top of a flat-roofed building: a low wall round it with a real thickness and a capping
function roofEdge(roof, xs, zs, k, n, sgn, h, col, nx, nz) {
  const top = h + 0.75, ins = (i) => { const p = (i + n - 1) % n, q = (i + 1) % n, ax = xs[i] - xs[p], az = zs[i] - zs[p], bx = xs[q] - xs[i], bz = zs[q] - zs[i], A = Math.hypot(ax, az) || 1, B = Math.hypot(bx, bz) || 1, x = (az / A + bz / B) * sgn, z = -(ax / A + bx / B) * sgn, l = x * x + z * z, f = 0.3 * 2 / Math.max(l, 0.8); return [xs[i] - x * f, zs[i] - z * f]; };
  const k2 = (k + 1) % n, a = [xs[k] + nx * 0.05, zs[k] + nz * 0.05], b = [xs[k2] + nx * 0.05, zs[k2] + nz * 0.05], c = ins(k2), d = ins(k), light = _facC.copy(col).multiplyScalar(1.15).addScalar(0.05), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  roof.wall(a[0], a[1], b[0], b[1], h - 0.12, top, nx, nz, light, 0, L / 6, 0, 0.12); roof.wall(d[0], d[1], c[0], c[1], h, top, -nx, -nz, light, 0, L / 6, 0, 0.12);
  for (const p of [a, b, c, a, c, d]) roof.v(p[0], top, p[1], 0, 1, 0, light, p[0] / 6, p[1] / 6);
}
// tall ones end in a set-back floor for lifts and machines; the tallest carry a mast
function setBack(xs, zs, cx, cz, f) { return [xs.map((x) => cx + (x - cx) * f), zs.map((z) => cz + (z - cz) * f)]; }
const plantOf = (b, h, area) => h > 45 && area > 260 && hash2(b, 401) < 0.85 ? { f: 0.5 + hash2(b, 402) * 0.24, up: 3.6 + hash2(b, 403) * 4.5 } : null;
function roofPlant(W, roof, I, seed) {
  const { b, h, area, cx, cz, n, sgn, style, col } = I, S = !I.dome && !I.lift && plantOf(b, h, area); if (!S || !insideBuilding(b, cx, cz, 0)) return;
  const [xs, zs] = setBack(I.xs, I.zs, cx, cz, S.f), c = _facC.copy(col).multiplyScalar(0.8).addScalar(0.05), v2 = [];
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n, dx = xs[k2] - xs[k], dz = zs[k2] - zs[k], L = Math.hypot(dx, dz) || 1e-3; W[style].wall(xs[k], zs[k], xs[k2], zs[k2], h, h + S.up, dz / L * sgn, -dx / L * sgn, c, 0, L, h, h + S.up); v2.push(new THREE.Vector2(xs[k], zs[k])); }
  try { for (const f of THREE.ShapeUtils.triangulateShape(v2, [])) for (const i of f) roof.v(v2[i].x, h + S.up, v2[i].y, 0, 1, 0, c, v2[i].x / 6, v2[i].y / 6); } catch { /* an odd outline goes without a lid */ }
  if (h > 90 && hash2(b, 404) < 0.5) { const H = 9 + hash2(b, 405) * 16; for (let s = 0, y = h + S.up, r = 0.28; s < 3; s++, r *= 0.6) { const y1 = y + H * [0.45, 0.33, 0.22][s]; for (const [ax, az, bx, bz, nx, nz] of [[-r, -r, r, -r, 0, -1], [r, -r, r, r, 1, 0], [r, r, -r, r, 0, 1], [-r, r, -r, -r, -1, 0]]) roof.wall(cx + ax, cz + az, cx + bx, cz + bz, y, y1, nx, nz, _facC.setRGB(0.5, 0.5, 0.5), 0, 0.01, 0, 0.01); y = y1; } }
}

// ---------------------------------------------------------------- the drawing
const FAC_HEAD = `
uniform vec4 fcA, fcB, fcSun; uniform float fcTrim, fcLit, fcDay, fcNeon, fcSeg; uniform vec3 fcAir; uniform sampler2D fcEnv; varying vec4 vFc;
float fcTr = 0.0, fcGl = 0.0, fcWall = 1.0, fcF0 = 0.05, fcSide = 0.0; vec3 fcEm = vec3( 0.0 ), fcTint = vec3( 1.0 ), fcNg = vec3( 0.0 ), fcNs = vec3( 0.0 );
float fcH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float fcBox( vec2 p, vec2 a, vec2 b, vec2 f ) { vec2 q = clamp( ( p - a ) / f + 0.5, 0.0, 1.0 ) * clamp( ( b - p ) / f + 0.5, 0.0, 1.0 ); return q.x * q.y; }
// the round (or nearly flat) head of a window: 1 below the curve
float fcArch( vec2 p, vec2 lo, vec2 hi, float a, vec2 f ) { float hw = ( hi.x - lo.x ) * 0.5, d = clamp( abs( p.x - lo.x - hw ) / hw, 0.0, 1.0 ); return clamp( ( hi.y - min( hw, ( hi.y - lo.y ) * 0.5 ) * a * ( 1.0 - sqrt( 1.0 - d * d ) ) - p.y ) / f.y + 0.5, 0.0, 1.0 ); }
float fcBar( float d, float w, float f ) { return clamp( ( w - abs( d ) ) / f + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * w / f ); }
#ifndef FC_LITE
// a plain room behind the glass. q: where the line of sight comes in, d: its slope for each metre in, s: the room's size
vec3 fcRoom( vec2 q, vec2 d, vec3 s, vec4 r, float lit ) {
  float tx = ( d.x > 0.0 ? s.x - q.x : - q.x ) / ( abs( d.x ) < 1e-4 ? 1e-4 : d.x ), ty = ( d.y > 0.0 ? s.y - q.y : - q.y ) / ( abs( d.y ) < 1e-4 ? 1e-4 : d.y ), t = max( min( min( tx, ty ), s.z ), 0.0 );
  vec3 P = vec3( q + d * t, t ), c = mix( mix( vec3( 0.62, 0.57, 0.48 ), vec3( 0.5, 0.55, 0.58 ), step( 0.45, r.x ) ), vec3( 0.66, 0.65, 0.62 ), step( 0.7, r.x ) ); float lamp = 0.0;
  if ( t >= s.z ) {      // the far wall: a door or a picture, and what stands against it
    vec2 u = P.xy / s.xy; c *= 1.0 - 0.72 * step( abs( u.x - 0.2 - 0.6 * r.y ), 0.1 ) * step( u.y, 0.72 );
    c = mix( c, vec3( 0.2, 0.16, 0.13 ) * ( 0.6 + r.z ), step( u.y, 0.16 + 0.2 * r.w ) * step( abs( u.x - r.z ), 0.26 ) ); c = mix( c, vec3( r.z, 0.42, r.w ) * 0.4, step( abs( u.x - r.w ), 0.13 ) * step( abs( u.y - 0.62 ), 0.12 ) );
  } else if ( ty < tx ) {
    if ( d.y > 0.0 ) { c = vec3( 0.7 ); vec2 u = vec2( P.x / s.x - 0.5, P.z / s.z - 0.45 ); lamp = smoothstep( 0.16, 0.13, abs( u.x ) ) * smoothstep( 0.1, 0.08, abs( u.y ) ); } else c = mix( vec3( 0.2, 0.14, 0.09 ), vec3( 0.24, 0.25, 0.26 ), step( 0.5, r.y ) );
  } else { c *= 0.82; c = mix( c, vec3( 0.17, 0.13, 0.1 ), step( P.y, 1.0 + r.w ) * step( abs( P.z / s.z - r.y ), 0.14 ) ); }
  vec3 warm = mix( vec3( 1.0, 0.74, 0.44 ), vec3( 0.9, 0.95, 1.0 ), step( 0.72, r.w ) ); float in_ = 1.0 / ( 1.0 + P.z * 0.55 + P.z * P.z * 0.08 );
  return c * ( fcAir * fcDay * 0.55 * in_ + warm * lit * ( 0.55 + 0.45 * P.y / s.y ) ) + warm * lamp * ( lit * 2.2 + 0.0 );
}
#endif`;
const FAC_BODY = `
if ( vFc.x > 1.7 ) {
  vec2 fw = max( abs( dFdx( vUv ) ) + abs( dFdy( vUv ) ), vec2( 0.0005 ) ); float L = vFc.x, sd = floor( abs( vFc.z ) + 0.5 ), sj = 0.0; vec3 sc = vec3( 1.0 );
  float nb = max( 1.0, floor( L / fcA.x + 0.5 ) ), bw = L / nb, cx = floor( vUv.x / bw );
  // a long low front was built as several, side by side: each with windows, colour and wear of its own
  if ( fcSeg > fcH( vec2( sd, 23.9 ) ) && vFc.y < 34.0 && nb > 8.5 ) {
    float k = 4.0 + floor( 4.0 * fcH( vec2( sd, 21.3 ) ) ), nk = max( 1.0, floor( nb / k ) ), i = min( floor( cx / k ), nk - 1.0 ), e0 = i * k * bw, e1 = i > nk - 1.5 ? L : e0 + k * bw, h1 = fcH( vec2( sd + i * 7.0, 27.1 ) );
    sd += 1.0 + i * 17.0; sc = h1 < 0.22 ? vec3( 1.22, 1.16, 1.06 ) : h1 < 0.4 ? vec3( 0.74, 0.72, 0.72 ) : h1 < 0.56 ? vec3( 1.1, 0.94, 0.8 ) : h1 < 0.72 ? vec3( 0.86, 0.94, 0.98 ) : h1 < 0.84 ? vec3( 0.98, 0.76, 0.66 ) : vec3( 1.0 );
    float ed = min( i > 0.5 ? vUv.x - e0 : 9.0, i < nk - 1.5 ? e1 - vUv.x : 9.0 ); sj = clamp( ( 0.05 - ed ) / fw.x + 0.5, 0.0, 1.0 ) * min( 1.0, 0.1 / fw.x );
  }
  float b1 = fcH( vec2( sd, 1.7 ) ), b2 = fcH( vec2( sd, 5.3 ) ), b3 = fcH( vec2( sd, 9.1 ) ), b4 = fcH( vec2( sd, 13.7 ) );
  float fl = fcA.y, nF = floor( ( vFc.y - vFc.w - 0.55 ) / fl + 0.02 ), rv = fcA.w;
  vec2 c = vec2( cx, floor( ( vUv.y - vFc.w ) / fl ) ), q = vec2( vUv.x - c.x * bw, vUv.y - vFc.w - c.y * fl ); float ok = step( 0.0, c.y ) * step( c.y, nF - 0.5 ) * step( bw, fcA.x * 2.0 );
  vec3 N = normalize( vSN ), T = vec3( - N.z, 0.0, N.x ) * sign( vFc.z ), V = normalize( ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz ), v = vec3( dot( V, T ), V.y, max( abs( dot( V, N ) ), 0.09 ) ); vec2 sl = - v.xy / v.z;
  vec4 r = vec4( fcH( c + sd * 0.37 ), fcH( c * 1.7 + sd * 0.61 + 3.1 ), fcH( c * 2.3 + sd * 0.83 + 7.7 ), fcH( c * 3.1 + sd * 0.29 + 11.9 ) );
  if ( fcA.z < 0.5 || fcA.z > 1.5 ) {
    // no wall is one colour: an old repair with a ragged edge, a stretch that's been repainted, a storey more weathered than the next
    vec2 pc = vUv / vec2( 4.7 + 2.0 * b1, 3.6 ), pj = pc + vec2( sin( vUv.y * 2.3 + sd ) + 0.4 * sin( vUv.y * 7.1 ), sin( vUv.x * 2.9 + sd ) + 0.4 * sin( vUv.x * 8.3 ) ) * 0.05; float ph = fcH( floor( pj ) + sd * 0.13 ), wm = 0.5 + 0.5 * sin( vUv.x * 0.31 + sd ) * sin( vUv.y * 0.23 + sd * 1.7 );
    diffuseColor.rgb *= ( 1.0 + ( fcH( vec2( c.y, sd * 0.7 ) ) - 0.5 ) * 0.07 ) * mix( 0.88, 1.07, wm ) * ( ph > 0.94 ? 1.13 : ph < 0.07 ? 0.82 : 1.0 );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 1.05, 0.98, 0.88 ), b3 * 0.7 * wm );
  }
  diffuseColor.rgb *= sc * ( 1.0 - 0.55 * sj );
  vec3 wall = diffuseColor.rgb, frame = b4 < 0.4 ? vec3( 0.72, 0.71, 0.68 ) : b4 < 0.75 ? vec3( 0.03, 0.032, 0.035 ) : vec3( 0.16, 0.12, 0.08 ), trim = mix( wall, vec3( 0.62, 0.58, 0.5 ), 0.6 );
  float p1 = fcH( vec2( sd, 31.1 ) ), p2 = fcH( vec2( sd, 37.7 ) ), p3 = fcH( vec2( sd, 41.3 ) ), topF = step( nF - 1.5, c.y ) * step( 2.5, nF ), arch = 0.0, hb = bw, px = 0.0, fill = 0.0;
  vec2 lo, hi; float sp = 0.0, bv = 0.0, bh = 0.0, fr = fcB.w, door = 0.0, vent = 0.0; fcTint = vec3( 0.93, 0.96, 0.95 ); fcF0 = 0.09;
  if ( fcA.z < 0.5 ) {
    float w = min( fcB.x * ( 0.84 + 0.36 * b1 ), bw - 0.6 ), sh = ( b2 - 0.5 ) * 0.3, tall = 1.0;
#ifndef FC_STAY
    if ( p1 < 0.3 ) w *= mix( 1.0, 0.56, step( mod( c.x + floor( p2 * 3.0 ), 2.0 + floor( p3 * 2.99 ) ), 0.5 ) );      // (a narrow one between the wide)
    else if ( p1 < 0.52 && bw > 2.7 ) { hb = bw * 0.5; px = step( hb, q.x ) * hb; q.x -= px; w = min( w * 0.72, hb - 0.42 ); }      // (in pairs)
#endif
    lo = vec2( ( hb - w ) * 0.5, fcB.y + sh ); hi = vec2( ( hb + w ) * 0.5, fcB.y + fcB.z + sh * 0.4 );
#ifndef FC_STAY
    if ( topF > 0.5 ) { if ( p2 < 0.35 ) hi.y -= ( hi.y - lo.y ) * 0.36; else if ( p2 > 0.66 && fcTrim > 0.0 ) arch = 1.0; }      // (the top floor: low attic windows, or round heads)
    else if ( c.y < 0.5 && p3 < 0.3 ) hi.y = min( hi.y + 0.34, fl - 0.35 );      // (tall ones on the best floor)
    if ( fcTrim > 0.0 && p3 > 0.7 ) arch = max( arch, 0.32 );
    if ( p1 > 0.62 && nb > 3.5 && abs( c.x - floor( nb * ( 0.25 + 0.5 * p2 ) ) ) < 0.5 && vFc.w > 0.5 ) { float o = 0.42; lo = vec2( hb * 0.5 - o, fl * 0.5 - 0.1 ); hi = vec2( hb * 0.5 + o, fl * 0.5 + 0.85 ); arch = 0.0; w = 0.84; }      // (small windows, half a floor out: the stairs)
    if ( fcTrim < 0.01 && p3 < 0.62 && p3 > 0.2 && p1 > 0.3 ) fill = p3 < 0.32 ? 1.0 : p3 < 0.42 ? 2.0 : p3 < 0.52 ? 3.0 : 4.0;      // (coloured panels between one window and the next above it)
#endif
    bv = w > 2.7 ? w / 6.0 : w > 1.15 && b3 > 0.35 ? w * 0.25 : 0.0; bh = b3 < 0.62 ? 0.5 : 0.0;
#ifdef FC_STAY
    ok *= step( 0.24, fcH( c * 1.3 + sd ) );        // (a house has blank stretches of wall)
#endif
    // the way in: a door somewhere in the middle, where there's no shop
    door = step( abs( c.y ), 0.5 ) * step( vFc.w, 0.5 ) * step( abs( c.x - floor( nb * 0.5 ) ), 0.5 ) * step( 5.0, L ); if ( door > 0.5 ) { float dw = min( 1.9, bw - 0.8 ) * ( L > 14.0 ? 1.0 : 0.62 ); lo = vec2( ( bw - dw ) * 0.5, -0.4 ); hi = vec2( ( bw + dw ) * 0.5, 2.35 ); bh = 0.0; bv = dw > 1.3 ? dw * 0.25 : 0.0; fr = 0.1; rv *= 1.4; arch = 0.0; fill = 0.0; hb = bw; q.x += px; px = 0.0; }
    if ( fill > 0.5 ) { float s = step( lo.x, q.x ) * step( q.x, hi.x ) * step( 0.0, c.y ) * step( c.y, nF - 0.5 ) * ( 1.0 - topF * step( hi.y, q.y ) ); vec3 pc2 = fill < 1.5 ? vec3( 0.42, 0.41, 0.38 ) : fill < 2.5 ? vec3( 0.075, 0.085, 0.095 ) : fill < 3.5 ? vec3( 0.26, 0.11, 0.07 ) : vec3( 0.13, 0.24, 0.25 ); wall = mix( wall, pc2 * ( 0.9 + 0.2 * r.z ), s * 0.85 ); }
#ifndef FC_STAY
    if ( fcTrim > 0.0 ) {      // stone in the brickwork: a course along each floor, blocks up the corners
      if ( p2 > 0.45 && c.y > 0.5 ) { float cs = clamp( ( 0.17 - q.y ) / fw.y + 0.5, 0.0, 1.0 ) * step( c.y, nF + 0.5 ); wall = mix( wall, trim, cs * 0.8 ); wall *= 1.0 - 0.3 * clamp( ( q.y - fl + 0.1 ) / fw.y + 0.5, 0.0, 1.0 ); }
      if ( p1 > 0.55 ) { float d = min( vUv.x, L - vUv.x ), qh = 0.34 + 0.2 * step( 0.5, fract( vUv.y / 0.76 ) ); wall = mix( wall, trim * ( 0.9 + 0.2 * fcH( vec2( floor( vUv.y / 0.38 ), sd ) ) ), clamp( ( qh - d ) / fw.x + 0.5, 0.0, 1.0 ) * 0.75 ); }
    }
#endif
  } else {
    float m = fcA.z > 1.5 ? 0.0 : 0.03 + 0.07 * b2 * b2; rv *= 0.7 + 1.1 * step( 0.72, b2 ); frame = b4 < 0.45 ? vec3( 0.05, 0.055, 0.06 ) : b4 < 0.8 ? vec3( 0.42, 0.44, 0.45 ) : vec3( 0.13, 0.1, 0.07 );
    if ( fcA.z > 1.5 ) { lo = vec2( 0.0, 1.05 + 0.3 * ( b1 - 0.5 ) ); hi = vec2( bw, fl - 0.5 ); float pier = 0.4 * step( 0.5, b3 ); lo.x += pier; hi.x -= pier; bv = bw * 0.25; }
    else { lo = vec2( m, 0.05 ); hi = vec2( bw - m, fl - 0.05 ); sp = b3 < 0.45 ? 1.0 : b3 < 0.7 ? 1.5 : 0.3; bv = bw > 2.2 && b1 > 0.45 ? bw * 0.25 : 0.0; wall = mix( wall, frame, 0.75 ); }
    // no two offices alike: solid panels here and there, bays closed off by a pier, a floor of blank panels now and then
    if ( p1 < 0.26 ) ok *= step( 0.13, fcH( c * 1.9 + sd * 0.21 ) ); else if ( p1 < 0.46 ) { float m2 = step( mod( c.x, 3.0 + floor( p2 * 3.0 ) ), 0.5 ); lo.x += m2 * bw * 0.3; } else if ( p1 < 0.58 ) ok *= step( 0.5, mod( c.y + 1.0, 5.0 + floor( p2 * 4.0 ) ) );
    if ( p3 < 0.4 ) wall = mix( wall, p3 < 0.12 ? vec3( 0.5, 0.5, 0.48 ) : p3 < 0.22 ? vec3( 0.06, 0.07, 0.08 ) : p3 < 0.3 ? vec3( 0.3, 0.2, 0.12 ) : vec3( 0.12, 0.2, 0.24 ), 0.6 * step( ok, 0.5 ) );
    fcTint = b1 < 0.3 ? vec3( 0.62, 0.8, 0.9 ) : b1 < 0.55 ? vec3( 0.6, 0.78, 0.72 ) : b1 < 0.72 ? vec3( 0.82, 0.68, 0.5 ) : vec3( 0.72, 0.78, 0.82 ); fcF0 = 0.16 + 0.16 * b4;
    // plant floors near the top of a tall one: louvres instead of windows
    vent = step( 60.0, vFc.y ) * step( nF - 1.5, c.y ) * ok;
  }
  float o = fcBox( q, lo, hi, fw ) * ok; vec2 q1 = q + sl * rv, f1 = fw * ( 1.0 + rv * 0.2 ); float i1 = fcBox( q1, lo, hi, f1 ), g = fcBox( q1, lo + fr, hi - fr, f1 );
  if ( arch > 0.0 ) { o *= fcArch( q, lo, hi, arch, fw ); i1 *= fcArch( q1, lo, hi, arch, f1 ); g *= fcArch( q1, lo + fr, hi - fr, arch, f1 ); }
  vec2 mid = ( lo + hi ) * 0.5; if ( bv > 0.0 ) { float bx = mod( q1.x - lo.x + bv, bv * 2.0 ) - bv, e = step( lo.x + bv * 0.5, q1.x ) * step( q1.x, hi.x - bv * 0.5 ); g *= 1.0 - fcBar( bx, 0.028, f1.x ) * e; } if ( bh > 0.0 ) g *= 1.0 - fcBar( q1.y - mix( lo.y, hi.y, bh ), 0.03, f1.y );
  // the sun, as it falls into the opening
  vec3 S = vec3( dot( fcSun.xyz, T ), fcSun.y, dot( fcSun.xyz, N ) ); float li = 0.0; if ( S.z > 0.02 ) li = fcBox( q1 + S.xy / S.z * rv, lo, hi, f1 + 0.02 ) * fcSun.w; float dim = S.z > 0.02 ? mix( 1.0, mix( 0.42, 1.0, li ), fcSun.w ) : 1.0;
  // round the opening: a surround, a sill standing out below it and the shade under that
  if ( fcTrim > 0.0 && door < 0.5 ) { float tw = fcTrim * ( 0.7 + 0.6 * b2 ), t1 = fcBox( q, lo - vec2( tw, 0.0 ), hi + vec2( tw, tw * 1.3 ), fw ) * step( 0.3, b1 ); if ( arch > 0.0 ) t1 *= fcArch( q, lo - vec2( tw, 0.0 ), hi + vec2( tw, tw * 1.3 ), arch, fw ); wall = mix( wall, trim, t1 * ok ); fcTr = t1 * ok; }
  if ( fcA.z < 0.5 && door < 0.5 ) { float s1 = fcBox( q, vec2( lo.x - 0.1, lo.y - 0.11 ), vec2( hi.x + 0.1, lo.y ), fw ), s2 = fcBox( q, vec2( lo.x - 0.1, lo.y - 0.27 ), vec2( hi.x + 0.1, lo.y - 0.11 ), fw ); wall = mix( wall, trim, s1 * ok ); fcTr = max( fcTr, s1 * ok ); wall *= 1.0 - 0.38 * s2 * ok; }
  if ( fcA.z < 0.5 && door < 0.5 ) {      // (rain runs off the ends of the sill)
    float dy = lo.y - 0.11 - q.y, run = 0.5 + 1.3 * r.x, st = max( 1.0 - abs( q.x - lo.x + 0.04 ) / ( 0.05 + 0.07 * r.y ), 1.0 - abs( q.x - hi.x - 0.04 ) / ( 0.05 + 0.07 * r.z ) );
    wall *= 1.0 - ( 0.16 + 0.34 * b3 ) * clamp( st, 0.0, 1.0 ) * step( 0.0, dy ) * clamp( 1.0 - dy / run, 0.0, 1.0 ) * ok * step( r.w, 0.7 );
  }
  if ( vFc.w < 0.5 && fcA.z < 0.5 ) wall *= 1.0 - 0.28 * clamp( ( 0.5 - vUv.y ) / fw.y + 0.5, 0.0, 1.0 );      // (a plinth)
  if ( fcA.z > 0.5 ) { float jy = fcBar( min( q.y, fl - q.y ), 0.012, fw.y ); wall *= 1.0 - 0.4 * jy; }
  fcSide = o * ( 1.0 - i1 ); vec2 out_ = q1 - clamp( q1, lo, hi ); fcNs = abs( out_.y ) * bw > abs( out_.x ) * fl ? vec3( 0.0, - sign( out_.y ), 0.0 ) : - sign( out_.x ) * T;
  vec3 col = mix( wall, wall * 0.8, fcSide ); float inW = o * i1; col = mix( col, frame * dim, inW ); fcGl = inW * g; fcWall = 1.0 - max( inW, fcTr * 0.8 );
  // behind the glass
  float share = fcA.z > 0.5 ? 0.42 : 0.5, on = step( r.x * 0.96 + 0.02, share * fcLit ) , lit = on * ( 0.5 + 0.7 * r.y ); vec3 back;
#ifdef FC_LITE
  back = vec3( 0.16 ) * fcAir * fcDay * 0.4 + vec3( 1.0, 0.76, 0.46 ) * lit * 0.5;
#else
  float rw = bw, ox = px; if ( bw < 2.6 ) { float k = floor( 4.0 / bw ), ci = floor( c.x / k ); ox = ( c.x - ci * k ) * bw; rw = bw * k; r = vec4( fcH( vec2( ci, c.y ) + sd * 0.37 ), fcH( vec2( ci, c.y ) * 1.7 + sd * 0.61 + 3.1 ), fcH( vec2( ci, c.y ) * 2.3 + sd * 0.83 + 7.7 ), fcH( vec2( ci, c.y ) * 3.1 + sd * 0.29 + 11.9 ) ); on = step( r.x * 0.96 + 0.02, share * fcLit ); lit = on * ( 0.5 + 0.7 * r.y ); }
  back = fcRoom( vec2( q1.x + ox, clamp( q1.y, 0.02, fl - 0.05 ) ), sl * 0.35, vec3( rw, fl - 0.02, 4.0 + 3.0 * r.z ), r, lit );
#endif
  // blinds let down some of the way, or curtains drawn part of the way across
  { float by = mix( lo.y, hi.y, 0.25 + 0.75 * r.z ), cw = ( hi.x - lo.x ) * ( 0.12 + 0.26 * r.w ), k = 0.0; vec3 cl = vec3( 0.62, 0.6, 0.55 ); vec2 q2 = q1 + sl * 0.06;
    if ( r.y < ( fcA.z > 0.5 ? 0.45 : 0.34 ) ) { k = clamp( ( q2.y - by ) / fw.y + 0.5, 0.0, 1.0 ); cl *= 0.86 + 0.14 * cos( q2.y * 125.0 ) * ( 1.0 - smoothstep( 0.012, 0.03, fw.y ) ); }
    else if ( r.y < 0.74 && fcA.z < 0.5 ) { float e = min( q2.x - lo.x, hi.x - q2.x ); k = clamp( ( cw - e ) / fw.x + 0.5, 0.0, 1.0 ); cl = mix( vec3( 0.6, 0.55, 0.47 ), mix( vec3( 0.42, 0.2, 0.17 ), vec3( 0.25, 0.32, 0.4 ), step( 0.5, r.x ) ), step( 0.45, r.z ) ) * ( 0.8 + 0.2 * cos( q2.x * 52.0 ) * ( 1.0 - smoothstep( 0.03, 0.08, fw.x ) ) ); }
    k *= 1.0 - door; back = mix( back, cl * ( fcAir * fcDay * 0.5 + vec3( 1.0, 0.93, 0.8 ) * li * max( S.z, 0.0 ) * 1.1 * fcDay + vec3( 1.0, 0.76, 0.46 ) * lit * 0.42 ), k ); }
  // floor edges behind the glass, tinted panes in front of them
  if ( sp > 0.0 ) { float ks = clamp( ( sp - q1.y ) / fw.y + 0.5, 0.0, 1.0 ); back = mix( back, fcAir * fcDay * 0.045 * vec3( 1.0 ), ks ); float jy = fcBar( q1.y - sp, 0.03, fw.y ); col = mix( col, frame, inW * jy ); fcGl *= 1.0 - jy; }
  if ( vent > 0.5 ) { float s = 0.5 + 0.5 * cos( q.y * 26.0 ) * ( 1.0 - smoothstep( 0.05, 0.14, fw.y ) ); col = mix( wall, frame * 0.5 + 0.05, 0.7 ) * ( 0.35 + 0.65 * s ); fcGl = 0.0; fcSide = 0.0; }
  // far away a window is less than a dot: everything goes over to what it comes to on average
  float far = smoothstep( 0.28, 0.7, max( fw.x / bw, fw.y / fl ) ), A = ( hi.x - lo.x ) * ( hi.y - lo.y ) / ( hb * fl ) * 0.86 * ok * ( 1.0 - vent );
  col = mix( col, wall * ( 1.0 - A ), far ); fcGl = mix( fcGl, A, far ); fcSide *= 1.0 - far; back = mix( back, fcAir * fcDay * 0.07 + vec3( 1.0, 0.76, 0.46 ) * share * fcLit * 0.42, far );
  float wv = 1.0 - smoothstep( 0.1, 0.5, fw.x ); fcNg = T * ( ( r.w - 0.5 ) * 0.009 + sin( vUv.x * 2.1 + vUv.y * 1.3 + r.z * 6.0 ) * 0.0035 * wv ) + vec3( 0.0, ( r.z - 0.5 ) * 0.008 + sin( vUv.y * 2.7 + r.x * 6.0 ) * 0.0035 * wv, 0.0 ) + N;
  float fres = fcF0 + ( 1.0 - fcF0 ) * pow( 1.0 - clamp( v.z, 0.0, 1.0 ), 5.0 ); fcEm = back * fcTint * fcGl * ( 1.0 - fres );
  // (at night some rooms glow in colour: a screen, a club, someone's lamp)
  { float nz = fract( r.z * 7.31 + r.w * 3.17 ); vec3 nt = nz < 0.17 ? vec3( 0.32, 1.0, 1.5 ) : nz < 0.32 ? vec3( 1.5, 0.36, 1.15 ) : nz < 0.44 ? vec3( 0.75, 0.5, 1.7 ) : vec3( 1.06, 0.97, 0.9 ); fcEm *= mix( vec3( 1.0 ), nt, fcNeon * ( 1.0 - 0.6 * far ) ); }
  diffuseColor.rgb = col * ( 1.0 - fcGl ); roughnessFactor = mix( mix( roughnessFactor, 0.5, inW ), 0.2, step( 0.3, fcGl ) );
}`;
// the wall itself (brick, stucco, concrete) is laid on afterwards by surface(), only where fcWall says wall
function facMaterial(style, base, o) {
  const F = FAC[style], m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: o.rough ?? 0.92, metalness: 0, envMapIntensity: o.env ?? 0.9 }); m.defines.USE_UV = '';
  const U = { fcA: { value: new THREE.Vector4(F.bay, F.flr, F.kind, F.rev) }, fcB: { value: new THREE.Vector4(F.w, F.sill, F.h, F.fr) }, fcTrim: { value: F.trim }, fcSeg: { value: { brick: 0.85, stone: 0.6, brickt: 0.5, mid: cityKey === 'miami' ? 0 : 0.75 }[style] || 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { fcSun: FACU.sun, fcLit: FACU.lit, fcNeon: FACU.neon, fcDay: FACU.day, fcAir: FACU.air, fcEnv: FACU.env });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLane; varying vec4 vFc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFc = aLane;');
    const d = `#define FC_ON\n${quality === 'med' ? '#define FC_LITE\n' : ''}${style === 'house' ? '#define FC_STAY\n' : ''}`;
    // (the glass mirrors the street across from it, not only the sky: the same surroundings the cars reflect)
    const env = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );', 'vec4 envMapColor = fcGl > 0.5 ? textureCubeUV( fcEnv, reflectVec, roughness ) : textureCubeUV( envMap, reflectVec, roughness );');
    sh.fragmentShader = d + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FAC_HEAD).replace('#include <envmap_physical_pars_fragment>', env).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + FAC_BODY)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#define FC_NORMAL\n')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += fcEm;
if ( fcGl + fcSide > 0.01 ) normal = normalize( mix( mix( normal, ( viewMatrix * vec4( fcNs, 0.0 ) ).xyz, fcSide ), ( viewMatrix * vec4( fcNg, 0.0 ) ).xyz, clamp( fcGl * 1.5, 0.0, 1.0 ) ) );`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix( material.specularColor, vec3( fcF0 ) * mix( vec3( 1.0 ), fcTint, 0.6 ), fcGl );');
  };
  m.customProgramCacheKey = () => 'fac' + (quality === 'med' ? 'L' : '') + (style === 'house' ? 'h' : '');
  return winCuts(surface(m, 'castconc', { t: base[0], s: base[1], uv: [1, 1], fac: 1, keep: 1, ...o.srf }));
}
const facWallOf = (st, warm) => ({ house: warm ? ['stucco', 2.4] : ['siding', 2.4], mid: [warm ? 'stucco' : 'concwall', warm ? 2.4 : 3], brick: ['brickwall', 2.2], brickt: ['brickwall', 2.2], stone: ['concwall', 3], tower: [warm ? 'stucco' : 'concwall', warm ? 2.4 : 3], office: ['concwall', 3], industrial: ['corrugated', 2.2], glass: ['paintmetal', 1.5], glass2: ['paintmetal', 1.5] })[st];
function facMaterials() {
  const out = {}, warm = cityKey === 'la' || cityKey === 'miami' || cityKey === 'vegas';
  for (const st of Object.keys(FAC)) { const metal = st.startsWith('glass'), ind = st === 'industrial'; out[st] = facMaterial(st, facWallOf(st, warm), { rough: metal ? 0.5 : 0.92, srf: metal ? { c: 0.3, n: 0.4, drip: 0.4, g: 9, v: 0.25, wet: 0.3 } : { c: 0.9, n: 1, drip: ind ? 0.9 : 0.7, g: 7, rust: ind ? 0.24 : 0 } }); }
  return out;
}
// once a frame: the sun, the light of the sky, and how much of the city has its lights on
const _facC = new THREE.Color(), _msC = new THREE.Color();
function facFrame() {
  if (!facOn()) return; const L = DAY.dyn ? DAY.lit : C.night ? 1 : C.dusk ? 0.8 : 0, up = clamp((SUN.y + 0.02) * 6, 0, 1) * (1 - 0.85 * WX.cloud);
  FACU.lit.value = clamp(L * 1.25 - 0.1, 0, 1); FACU.sun.value.set(SUN.x, SUN.y, SUN.z, up * (1 - (DAY.dyn ? DAY.n : C.night ? 1 : 0))); FACU.day.value = clamp(hemi.intensity * 0.5, 0, 1) * lerp(1, 0.12, DAY.dyn ? DAY.n : C.night ? 1 : 0);
  FACU.air.value.copy(hemi.color); FACU.env.value = SHINY.rt ? SHINY.rt.texture : envRT ? envRT.texture : null;
}
