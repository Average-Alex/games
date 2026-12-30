'use strict';
// Wheelie City — looking into buses and trucks. Their models have a solid pane where the windows are, so what's behind it
// is worked out in the shader: from where you look, the line of sight goes in through the glass and meets the far windows,
// the ceiling, the floor, the rows of seats and whoever sits in them. Nothing is modelled, and nothing is drawn twice.
//
//   CABIN.out   the daylight outside (seen through the windows on the far side)
//   CABIN.lamp  the lights along a bus's ceiling, on from dusk
const CABIN = { out: { value: new THREE.Color( 0.6, 0.65, 0.7 ) }, lamp: { value: 0 } };
// where a model's panes are (they are its part 10): the furthest forward, the lowest and the highest; a bus has them all along
function cabinOf( buf, base, M ) {
  const D = M.solid[0], n = D.n, p = new Int16Array( buf, base + D.p, n * 3 ), pt = new Uint8Array( buf, base + D.pt, n ), k = D.S / 32767; let z0 = 99, z1 = -99, y0 = 99, y1 = -99;
  for ( let i = 0; i < n; i++ ) if ( pt[i] === 10 ) { const y = p[i * 3 + 1] * k, z = p[i * 3 + 2] * k; z0 = Math.min( z0, z ); z1 = Math.max( z1, z ); }
  // (how high they are: from the ones along the sides)
  for ( let i = 0; i < n; i++ ) if ( pt[i] === 10 ) { const y = p[i * 3 + 1] * k, z = p[i * 3 + 2] * k; if ( z1 - z0 > 5.5 && ( Math.abs( p[i * 3] * k ) < M.W * 0.36 || z > z1 - 1.8 || z < z0 + 0.4 ) ) continue; y0 = Math.min( y0, y ); y1 = Math.max( y1, y ); }
  if ( z1 < z0 ) return; const w = { zf: z1, y0, y1, bus: z1 - z0 > 5.5 && M.H < 3 }; for ( const d of M.solid ) d.win = w;
}
// (three numbers fit in the spare bytes beside each corner's part number)
const cabinBytes = ( w ) => [ clamp( Math.round( ( w.zf + 6.4 ) / 0.05 ), 0, 255 ), clamp( Math.round( w.y0 / 0.015 ), 0, 255 ), clamp( Math.round( w.y1 / 0.015 ), 0, 255 ) ];
const CABIN_FRAG = `
uniform vec3 cbOut; uniform float cbLamp, cbPn; uniform sampler2D cbPpl; uniform vec2 cbPs; float cbPix; varying vec4 vE; varying vec4 vWn;
float cbH( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 4375.85 ); }
vec3 cabin( vec3 p, vec3 d, float seed ) {
  float bus = vWn.w, y0 = vWn.y, y1 = vWn.z, fl = min( y0 - mix( 0.6, 0.62, bus ), y1 - 1.46 ), ce = y1 + mix( 0.05, 0.1, bus ), hw = mix( 0.98, 1.16, bus ), zf = vWn.x + 0.05, zb = bus > 0.5 ? -4.9 : zf - 1.9;
  d += vec3( 1e-4 ) * ( step( vec3( 0.0 ), d ) * 2.0 - 1.0 ); p.x = clamp( p.x, -hw + 0.01, hw - 0.01 ); p.z = clamp( p.z, zb + 0.01, zf - 0.01 );
  vec3 sg = sign( d ), tt = ( vec3( sg.x * hw, d.y > 0.0 ? ce : fl, d.z > 0.0 ? zf : zb ) - p ) / d; float t = min( tt.x, min( tt.y, tt.z ) ); vec3 q = p + d * t;
  vec3 li = cbOut * mix( 0.2, 0.3, bus ) + vec3( 0.95, 0.9, 0.76 ) * cbLamp * bus * 0.55, c; // (outside: the sky over the roofs across the street)
  float az = d.x > 0.0 ? d.z / d.x : 5.0 - d.z / d.x, roof = 0.1 + 0.42 * cbH( vec2( floor( az * 5.0 ), 3.0 ) ); vec3 away = cbOut * mix( vec3( 0.42, 0.39, 0.36 ) * ( 0.7 + 0.5 * cbH( vec2( floor( az * 5.0 ), 9.0 ) ) ), vec3( 0.92 ), smoothstep( -0.02, 0.02, d.y - roof ) );
  float pane = step( y0 + 0.04, q.y ) * step( q.y, y1 - 0.02 );
  if ( t == tt.x ) c = mix( li * vec3( 0.5, 0.5, 0.48 ), away, pane * step( 0.09, abs( fract( q.z / 1.42 ) - 0.5 ) * 2.0 * 0.98 ) );
  else if ( t == tt.y ) c = d.y > 0.0 ? li * 0.62 + vec3( 1.0, 0.95, 0.82 ) * cbLamp * bus * 2.2 * smoothstep( 0.2, 0.13, abs( abs( q.x ) - 0.55 ) ) : li * 0.13;
  else c = d.z > 0.0 ? mix( li * 0.18, away, pane ) : li * 0.28;
  // the seats, row by row, and the people in them: whatever the line of sight meets first
  float gap = 0.84, k0 = bus > 0.5 ? floor( p.z / gap ) - ( d.z < 0.0 ? 6.0 : 1.0 ) : 0.0;
  for ( int i = 0; i < 9; i ++ ) {
    if ( bus < 0.5 && i > 0 ) break; float zz = bus > 0.5 ? ( k0 + float( i ) ) * gap : zf - 1.35; if ( bus > 0.5 && ( zz > zf - 1.2 || zz < zb + 0.3 ) ) continue;
    for ( int j = 0; j < 4; j ++ ) {
      float jj = float( j ), sx = jj < 2.0 ? 1.0 : -1.0, inn = mod( jj, 2.0 ), x0 = sx * ( bus > 0.5 ? mix( 0.9, 0.5, inn ) : 0.48 ); if ( bus < 0.5 && inn > 0.5 ) continue;
      // the seat's back: a thin upright box
      vec3 bc = vec3( x0, fl + 0.5, zz - 0.17 ), bs = vec3( 0.195, 0.5, 0.05 ), n1 = ( bc - bs * sg - p ) / d, n2 = ( bc + bs * sg - p ) / d; float ta = max( n1.x, max( n1.y, n1.z ) ), tb = min( n2.x, min( n2.y, n2.z ) );
      if ( ta < tb && ta > 0.0 && ta < t ) { t = ta; c = li * ( bus > 0.5 ? vec3( 0.06, 0.12, 0.25 ) : vec3( 0.09 ) ) * ( ta == n1.z ? 1.0 : 1.5 ); }
      float who = cbH( vec2( floor( zz / gap + 0.5 ) + jj * 3.7, floor( seed * 97.0 ) ) ); if ( bus > 0.5 ? who < 0.52 : sx < 0.0 ) continue;
#if __VERSION__ >= 300
      // the people, from the sheet of pictures (sitters.js): an upright card in the seat, turned to you, with the picture taken from your side
      if ( cbPn > 0.5 ) {
        float dl = length( d.xz ); if ( dl < 0.05 ) continue; vec2 h = d.xz / dl; vec3 o = vec3( x0 + ( who - 0.75 ) * 0.1, fl, zz ); float th = dot( o.xz - p.xz, h ) / dl; if ( th < 0.0 || th > t ) continue;
        vec3 q3 = p + d * th - o; vec2 uv = vec2( dot( q3.xz, vec2( -h.y, h.x ) ) / 0.78 + 0.5, ( q3.y - 0.5 ) / 0.94 ); if ( uv.x < 0.01 || uv.x > 0.99 || uv.y < 0.01 || uv.y > 0.99 ) continue;
        float side = mod( floor( atan( -h.x, -h.y ) / 6.2832 * 12.0 + 0.5 ), 12.0 ), one = mod( floor( cbH( vec2( floor( seed * 97.0 ), 7.0 ) ) * cbPn ) + jj + floor( zz / gap + 0.5 ) * 3.0, cbPn ), lod = clamp( log2( max( cbPix * length( p + d * th - vE.xyz ) * cbPs.y / 0.94, 1.0 ) ), 0.0, 3.0 );
        vec4 tx = textureLod( cbPpl, vec2( ( side + uv.x ) / 12.0, ( one + uv.y ) / 8.0 ), lod ); if ( tx.a > 0.5 ) { t = th; tx.rgb /= tx.a; c = li * tx.rgb * tx.rgb * 1.25; }
        continue;
      }
#endif
      // (until they're ready) a head and shoulders: two round shapes, lit from above
      for ( int m = 0; m < 2; m ++ ) {
        bool hd = m == 0; vec3 o = vec3( x0 + ( who - 0.75 ) * 0.1, fl + ( hd ? 1.24 : 0.78 ), zz ), sc = hd ? vec3( 9.6, 7.6, 8.6 ) : vec3( 4.8, 2.75, 7.0 ), P = ( p - o ) * sc, D = d * sc; float A = dot( D, D ), B = dot( P, D ), C = dot( P, P ) - 1.0, q2 = B * B - A * C; if ( q2 < 0.0 ) continue;
        float th = ( -B - sqrt( q2 ) ) / A; if ( th < 0.0 || th > t ) continue; t = th; vec3 nn = normalize( ( P + D * th ) * sc ), sh = 0.5 + 0.5 * cos( 6.28 * ( fract( who * 5.3 ) + vec3( 0.0, 0.33, 0.6 ) ) );
        vec3 skin = mix( vec3( 0.42, 0.26, 0.18 ), vec3( 0.13, 0.07, 0.045 ), fract( who * 13.0 ) ), hair = mix( vec3( 0.03, 0.022, 0.018 ), vec3( 0.2, 0.12, 0.06 ), step( 0.7, fract( who * 21.0 ) ) );
        c = li * ( hd ? mix( skin, hair, max( smoothstep( 0.1, -0.15, nn.z - nn.y * 0.5 ), smoothstep( 0.45, 0.6, nn.y ) ) ) : mix( vec3( dot( sh, vec3( 0.33 ) ) ), sh, 0.45 ) * 0.36 ) * ( 0.62 + 0.45 * nn.y );
      }
    }
    // the poles by the aisle
    if ( bus > 0.5 && mod( k0 + float( i ), 2.0 ) < 0.5 ) for ( int j = 0; j < 2; j ++ ) { vec2 o = vec2( j == 0 ? 0.28 : -0.28, zz ) - p.xz; float dl = dot( d.xz, d.xz ), tp = dot( o, d.xz ) / dl; if ( tp > 0.0 && tp < t && length( o - d.xz * tp ) < 0.017 ) { t = tp; c = li * vec3( 0.75, 0.55, 0.1 ); } }
  }
  return c * vec3( 0.66, 0.71, 0.69 );          // (the glass itself is a little green)
}`;
