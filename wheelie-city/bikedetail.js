// Wheelie City — what makes the detailed bikes (bikemodels.js) look used and real up close:
//   · soft shade worked out once per model, so the gaps in an engine are dark and its edges are not
//   · tyres with sidewall lettering and rings, a scuffed tread and dust in the grooves
//   · different metals: cast cases, brushed alloy, swept brake discs, heat-stained exhausts, chain
//   · race graphics on the panels (all made up for this game)
//   · chains, brake hoses and cables on the models that came without them
//   · dirt and scratches that build up as you ride, and wash off in the rain
//   · spokes that melt into a soft disc at speed
'use strict';

// ---------------------------------------------------------------- shade in the gaps
// Fills a grid with the model's surface, then asks each point how much of the way out is blocked. Kept per model.
function bikeShade(H, lod) {
  const KEY = 'shade' + lod; if (H[KEY]) return H[KEY]; const out = H[KEY] = {}, G = H.lods[lod], V = lod ? 0.018 : 0.012, b = H.buf, o = H.base;
  const dirs = []; for (let i = 0; i < 22; i++) { const y = 1 - (i + 0.5) / 11, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const read = (g) => { const D = G[g], k = D.S / 32767, q = new Int16Array(b, o + D.p, D.n * 3), P = new Float32Array(D.n * 3); for (let i = 0; i < P.length; i++) P[i] = q[i] * k; return { D, P, N: new Int8Array(b, o + D.nn, D.n * 4), I: D.n > 65535 ? new Uint32Array(b.slice(o + D.ix, o + D.ix + D.i * 4)) : new Uint16Array(b.slice(o + D.ix, o + D.ix + D.i * 2)) }; };
  const bake = (names) => {
    const all = names.filter((g) => G[g]).map((g) => [g, read(g)]); if (!all.length) return; const lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const [, m] of all) for (let i = 0; i < m.P.length; i++) { const j = i % 3, v = m.P[i]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; }
    const nx = Math.ceil((hi[0] - lo[0]) / V) + 3, ny = Math.ceil((hi[1] - lo[1]) / V) + 3, nz = Math.ceil((hi[2] - lo[2]) / V) + 3, grid = new Uint8Array(nx * ny * nz), at = (x, y, z) => { const i = Math.floor((x - lo[0]) / V) + 1, j = Math.floor((y - lo[1]) / V) + 1, k = Math.floor((z - lo[2]) / V) + 1; return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : i + nx * (j + ny * k); };
    for (const [, { P, I }] of all) for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, c = I[t + 1] * 3, d = I[t + 2] * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], n = Math.min(200, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / (V * 0.8)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const e = n ? i / n : 0, f = n ? j / n : 0; grid[at(P[a] + ux * e + vx * f, P[a + 1] + uy * e + vy * f, P[a + 2] + uz * e + vz * f)] = 1; }
    }
    for (const [g, { D, P, N }] of all) {
      const A = out[g] = new Uint8Array(D.n);
      for (let i = 0; i < D.n; i++) {
        const x0 = N[i * 4], y0 = N[i * 4 + 1], z0 = N[i * 4 + 2], l = Math.hypot(x0, y0, z0) || 1, x = x0 / l, y = y0 / l, z = z0 / l, px = P[i * 3] + x * V * 1.2, py = P[i * 3 + 1] + y * V * 1.2, pz = P[i * 3 + 2] + z * V * 1.2; let occ = 0, sum = 0;
        for (const d of dirs) { const c = d[0] * x + d[1] * y + d[2] * z; if (c < 0.12) continue; sum += c; for (let s = 1; s <= 8; s += s < 3 ? 1 : 1.7) { const q = at(px + d[0] * V * s, py + d[1] * V * s, pz + d[2] * V * s); if (q < 0) break; if (grid[q]) { occ += c * (1 - s / 11); break; } } }
        A[i] = 255 * Math.pow(Math.max(0, 1 - occ / (sum || 1)), 1.25);
      }
    }
  };
  bake(['B', 'S', 'L', 'A']); bake(['R']); bake(['F']); return out;
}

// ---------------------------------------------------------------- textures: the tyres' lettering, the graphics
let _bdTyre = null;
function tyreTex() {
  if (_bdTyre) return _bdTyre; const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.font = 'italic 900 84px "Arial Black", Arial, sans-serif'; g.fillText('WHEELIE CITY', 40, 62); g.font = '700 34px Arial, sans-serif'; g.fillText('110/80 - 19  57M  TUBE TYPE', 850, 40); g.font = '700 26px Arial, sans-serif'; g.fillText('DOT WC27  4 PLY NYLON  MAX LOAD 230 KG', 850, 92); g.beginPath(); g.moveTo(1560, 40); g.lineTo(1660, 40); g.lineTo(1660, 24); g.lineTo(1710, 62); g.lineTo(1660, 100); g.lineTo(1660, 84); g.lineTo(1560, 84); g.fill(); g.font = '900 60px "Arial Black", Arial, sans-serif'; g.fillText('WC 19', 1760, 62);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return _bdTyre = t;
}
// where the graphics go on each model: [back, front, bottom, top], in the model's own metres
const BIKE_ART = { talaria: [0.4, 1.06, 0.2, 0.62], two: [-0.25, 1.2, 0.28, 0.72], varg: [-0.25, 1.24, 0.26, 0.72], ktm: [-0.27, 1.2, 0.24, 0.72], smc: [-0.27, 1.2, 0.24, 0.72], cbr: [-0.33, 1.43, -0.1, 0.8], r3: [-0.3, 1.53, -0.15, 0.78], naked: [0, 1.13, 0.32, 0.73] };
const _bdArt = new Map();
function bikeArt(name, paint, accent) {
  const Z = BIKE_ART[name]; if (!Z || quality === 'low') return null; const key = name + paint + accent; if (_bdArt.has(key)) return _bdArt.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d'), W = Z[1] - Z[0], T = Z[3] - Z[2], px = 1024 / W, py = 512 / T, c = new THREE.Color(paint), lum = c.r * 0.3 + c.g * 0.6 + c.b * 0.1, ink = lum > 0.32 ? '#121316' : '#f1f2ee', dark = lum > 0.05 ? '#141519' : '#3a3e46';
  for (const left of [1, 0]) {
    g.save(); g.beginPath(); g.rect(0, left ? 0 : 512, 1024, 512); g.clip(); const X = (z) => (left ? Z[1] - z : z - Z[0]) * px, Y = (y) => (Z[3] - y) * py + (left ? 0 : 512);
    const poly = (col, ...p) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](X(p[i]), Y(p[i + 1])); g.closePath(); g.fill(); };
    const band = (col, z0, y0, z1, y1, w0, w1) => poly(col, z0, y0 - w0, z1, y1 - w1, z1, y1 + w1, z0, y0 + w0);
    const text = (s, z, y, h, up, col, font = 'italic 900', edge) => { g.save(); g.translate(X(z), Y(y)); g.scale(px, py); g.rotate(Math.atan(up) * (left ? 1 : -1)); g.scale(0.01, 0.01); g.font = `${font} ${h * 100}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (edge) { g.strokeStyle = edge; g.lineWidth = h * 16; g.lineJoin = 'round'; g.strokeText(s, 0, 0); } g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); };
    if (name === 'talaria') { band(accent, 0.62, 0.325, 1.02, 0.475, 0.011, 0.003); band(dark, 0.62, 0.352, 0.98, 0.49, 0.004, 0.002); text('WC-E', 0.8, 0.44, 0.052, 0.4, ink); }
    else if (name === 'two' || name === 'varg' || name === 'ktm' || name === 'smc') {
      poly(accent, 1.2, 0.72, 1.2, 0.6, 0.86, 0.4, 0.6, 0.44, 0.72, 0.5); poly(dark, 1.2, 0.585, 0.86, 0.385, 0.62, 0.425, 0.7, 0.3, 0.95, 0.28); band(ink, 1.14, 0.63, 0.74, 0.49, 0.002, 0.005);
      band(accent, 0.66, 0.53, -0.26, 0.6, 0.022, 0.004); band(dark, 0.62, 0.495, -0.2, 0.575, 0.009, 0.002);
      text('WC RACING', 0.86, 0.565, 0.046, 0.34, ink, 'italic 900', lum > 0.32 ? '#f4f4f0' : dark); text('27', name === 'varg' ? 0.3 : 0.2, 0.545, 0.11, -0.05, '#141519', '900', '#f4f4f0');
    } else if (name === 'cbr' || name === 'r3') {
      band(dark, 1.25, 0.2, 0.35, 0.02, 0.012, 0.07); band(accent, 1.28, 0.24, 0.35, 0.1, 0.004, 0.012); text('WC', name === 'r3' ? 0.98 : 0.86, name === 'r3' ? 0.37 : 0.34, name === 'r3' ? 0.12 : 0.15, 0.12, ink, 'italic 900', lum > 0.32 ? accent : dark);
      text('27', 0, 0.6, 0.085, -0.16, ink, 'italic 900', lum > 0.32 ? '#f4f4f0' : dark);
    } else if (name === 'naked') { band(dark, 1.05, 0.62, 0.55, 0.52, 0.004, 0.02); text('WC 390', 0.82, 0.645, 0.05, 0.1, ink); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; if (_bdArt.size > 24) { const k = _bdArt.keys().next().value; _bdArt.get(k).dispose(); _bdArt.delete(k); } _bdArt.set(key, t); return t;
}

// ---------------------------------------------------------------- the surface
const BD_FRAG = `
uniform sampler2D bT, bDec; uniform vec4 bBox; uniform vec3 bSoil; uniform vec4 bSeat; uniform float bScr, bKnob, bGroove; uniform vec2 bSpin; float bH;
float bdBand( float x, float a, float b ) { float w = fwidth( x ) + 1e-4; return smoothstep( a - w, a + w, x ) - smoothstep( b - w, b + w, x ); }          // (between two places)
float bdLine( float x, float at, float w ) { float f = max( w, fwidth( x ) * 2.0 ); return ( 1.0 - smoothstep( f * 0.2, f, abs( x - at ) ) ) * w / f; }`;
const BD_BODY = `
{ vec3 nO = normalize( vBN + 1e-5 ), an = abs( nO ); vec2 u = an.y > 0.62 ? vBO.xz : an.x > an.z ? vBO.zy : vBO.xy; float mid = texture2D( bN, u * 0.9 + 0.13 ).g, fine = texture2D( bN, u * 4.7 ).g, grit = texture2D( bN, u * 13.0 ).r, k = floor( vBK.x + 0.5 ), wh = floor( vBK.y + 0.5 ), rad = length( vBO.yz ), body = k == 1.0 || k == 0.0 ? 1.0 : 0.0, grime = 0.0, keep = 1.0;
  roughnessFactor = vBL.x; metalnessFactor = vBL.y; bCoat = vBL.z; bAO = vBL.w; bH = 0.0; float near = 1.0 - smoothstep( 0.0015, 0.006, length( fwidth( vBO ) ) );
  if ( wh > 0.0 && ( k == 13.0 || k == 14.0 ) ) { float go = wh == 1.0 ? bSpin.x : bSpin.y, hub = smoothstep( 0.05, 0.075, rad ) * ( k == 13.0 ? 1.0 : 1.0 - smoothstep( vBK.w / 500.0 - 0.035, vBK.w / 500.0 - 0.02, rad ) ); if ( go * hub > fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) + 0.001 ) discard; }
  if ( k == 1.0 && bLine.w > 0.0 ) { float d = vBO.y - bLine.x - bLine.y * vBO.z, w = max( fwidth( d ), 0.0006 ), a = 1.0 - smoothstep( bLine.z - w, bLine.z + w, abs( d ) ), b = 1.0 - smoothstep( 0.0045 - w, 0.0045 + w, abs( abs( d ) - bLine.z - 0.014 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, bAcc, max( a, b ) * smoothstep( 0.45, 0.6, an.x ) * bLine.w ); }
  if ( k == 1.0 && bBox.y > bBox.x ) { vec2 q = vec2( vBO.z - bBox.x, vBO.y - bBox.z ) / vec2( bBox.y - bBox.x, bBox.w - bBox.z ); float lf = step( 0.0, vBO.x ); vec4 a = texture2D( bDec, vec2( mix( q.x, 1.0 - q.x, lf ), q.y * 0.498 + 0.001 + 0.5 * lf ) ); a.a *= step( abs( q.x - 0.5 ), 0.498 ) * step( abs( q.y - 0.5 ), 0.496 ) * smoothstep( 0.3, 0.45, an.x ); a = sRGBToLinear( a ); diffuseColor.rgb = mix( diffuseColor.rgb, a.rgb, a.a ); }
  if ( k == 6.0 ) { roughnessFactor *= 0.85 + 0.4 * mid; diffuseColor.rgb *= 0.8 + 0.25 * fine + 0.2 * grit; bH = 0.0005 * grit; grime = 0.35; }
  if ( k == 13.0 || k == 9.0 ) bAO = mix( 1.0, bAO, 0.4 );
  if ( k == 8.0 ) { float br = texture2D( bN, vec2( u.x * 1.3, u.y * 41.0 ) ).r; roughnessFactor *= 0.75 + 0.3 * mix( 0.5, br, near ) + 0.4 * mid; diffuseColor.rgb *= 0.87 + 0.07 * br * near + 0.12 * mid; }
  if ( k == 9.0 && wh > 0.0 ) { float t1 = texture2D( bN, vec2( rad * 11.0, 0.37 ) ).r, t2 = texture2D( bN, vec2( rad * 2.3, 0.71 ) ).g; diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 1.02, 0.9, 0.74 ), vec3( 0.7, 0.76, 0.98 ), smoothstep( 0.35, 0.65, t2 ) ), 0.4 ) * ( 0.68 + 0.5 * t1 ); roughnessFactor = 0.2 + 0.22 * t1; bH = 0.00022 * t1 * step( 0.5, an.x ); keep = 0.35; }
  if ( k == 10.0 ) { float t = texture2D( bN, vBO.zy * vec2( 0.55, 0.42 ) + vec2( 0.31, 0.07 ) ).g * 1.15 + 0.08 * fine; vec3 h = mix( vec3( 0.62, 0.5, 0.36 ), vec3( 0.56, 0.36, 0.2 ), smoothstep( 0.3, 0.45, t ) ); h = mix( h, vec3( 0.3, 0.2, 0.34 ), smoothstep( 0.47, 0.57, t ) ); h = mix( h, vec3( 0.24, 0.31, 0.46 ), smoothstep( 0.57, 0.68, t ) ); h = mix( h, vec3( 0.55, 0.55, 0.53 ), smoothstep( 0.72, 0.85, t ) ); diffuseColor.rgb = h * ( 0.8 + 0.3 * fine ); roughnessFactor = 0.26 + 0.2 * mid; }
  if ( k == 11.0 ) { diffuseColor.rgb *= 0.7 + 0.6 * grit; grime = 0.45; }
  if ( k == 5.0 ) { diffuseColor.rgb = mix( diffuseColor.rgb, bSeat.rgb, step( 0.001, bSeat.w ) * smoothstep( 0.42, 0.5, an.x ) * bdBand( ( vBO.z + vBO.y * 0.5 ) / max( bSeat.w, 0.1 ), 0.42, 0.7 ) ); diffuseColor.rgb *= 0.75 + 0.5 * fine; bH = 0.0004 * grit; float rib = max( bKnob, step( 0.001, bSeat.w ) ) * smoothstep( 0.25, 0.55, nO.y ) * smoothstep( 0.2, 0.7, sin( vBO.z * 165.0 ) ); bH += 0.0011 * rib; diffuseColor.rgb *= 1.0 + 0.5 * rib * near; roughnessFactor -= 0.1 * rib; }
  if ( k == 12.0 ) { diffuseColor.rgb *= 0.8 + 0.4 * fine; }
  if ( k == 2.0 && wh > 0.0 ) {
    float oR = vBK.z / 500.0, bd = vBK.w / 500.0, tr = clamp( ( rad - bd ) / max( oR - bd, 0.01 ), 0.0, 1.0 ), side = smoothstep( 0.45, 0.7, an.x ), a = atan( vBO.y, vBO.z ) / 6.2831853 * ( vBO.x > 0.0 ? 2.0 : -2.0 ), a2 = fract( a + 0.5 ) - 0.5; if ( fwidth( a2 ) < fwidth( a ) ) a = a2;
    float v = ( tr - BD_L0 ) / BD_LH, let = texture2D( bT, vec2( a, v ) ).r * step( abs( v - 0.5 ), 0.49 ) * side, top = smoothstep( 0.9, 0.975, rad / oR );
    float ring = bdLine( tr, BD_L0 - 0.03, 0.02 ) + bdLine( tr, BD_L0 + BD_LH + 0.03, 0.02 ) + bdLine( tr, 0.06, 0.03 );
    diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.85 + 0.35 * mid ) * ( 1.0 + 0.4 * ring * side ), vec3( 0.085, 0.084, 0.082 ), let * 0.8 ); bH = side * ( 0.0009 * let + 0.0005 * ring ) + 0.00015 * grit; roughnessFactor = 0.86 - 0.14 * let;
    float scrub = top * ( 1.0 - side ) * ( 0.45 + 0.55 * texture2D( bN, vec2( vBO.x * 6.0, a * 3.0 ) ).g ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.075, 0.073, 0.07 ), scrub * 0.75 ); roughnessFactor = mix( roughnessFactor, 0.72, scrub * bGroove );
    if ( bGroove > 0.0 ) { float ax = abs( vBO.x ), s = abs( fract( a * 9.0 + ax * 6.5 ) - 0.5 ), gr = smoothstep( 0.45, 0.47, s ) * smoothstep( 0.008, 0.013, ax ) * ( 1.0 - smoothstep( 0.052, 0.06, ax ) ) * smoothstep( 0.8, 0.86, tr ); gr *= near; diffuseColor.rgb *= 1.0 - 0.8 * gr; bH -= 0.0012 * gr; }
    grime = ( 1.0 - top ) * 0.4 * bKnob - top * 0.5 - 0.4 * let; }
  // scratches from sliding down the road: through the paint, along the panels that stick out
  float s1 = texture2D( bN, vec2( vBO.z * 0.6 + vBO.y * 0.23, vBO.y * 21.0 ) ).r, s2 = texture2D( bN, vec2( vBO.z * 1.7 - vBO.y * 0.5, vBO.y * 9.0 + vBO.z * 5.0 ) + 0.4 ).r, scr = body * bScr * max( smoothstep( 0.71, 0.8, s1 ) * smoothstep( 0.4, 0.62, mid ), smoothstep( 0.78, 0.86, s2 ) * smoothstep( 0.45, 0.7, fine ) ) * smoothstep( 0.35, 0.7, an.x ) * smoothstep( 0.5, 0.9, bAO );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.41, 0.4 ), scr * 0.8 ); roughnessFactor = mix( roughnessFactor, 0.75, scr ); bCoat *= 1.0 - scr; bH -= 0.0003 * scr;
  // dirt: a film of dust, then splashes; low down, on top of things and in the gaps first
  float low = wh > 0.0 ? 0.6 : smoothstep( 0.7, -0.1, vBO.y ), up = wh > 0.0 ? 0.25 : clamp( nO.y, 0.0, 1.0 ), where = clamp( 0.12 + 0.3 * bDirt * bDirt + 0.62 * low + 0.18 * up + 0.35 * ( 1.0 - bAO ) + grime, 0.0, 1.2 ), lamp = k == 3.0 || k == 4.0 ? 0.2 : 1.0;
  float film = bDirt * where * ( 0.35 + 0.5 * mid ) * 0.8, spl = texture2D( bN, u * 2.6 + 0.37 ).g * 0.55 + fine * 0.3 + grit * 0.15, blob = smoothstep( 0.0, 0.1, spl - ( 1.04 - 0.72 * bDirt * where ) ), dirt = clamp( max( film, blob * 0.94 ), 0.0, 0.94 ) * lamp * keep;
  diffuseColor.rgb = mix( diffuseColor.rgb, bSoil * ( 0.7 + 0.6 * grit ), dirt ); roughnessFactor = mix( roughnessFactor, 0.94, dirt ); metalnessFactor *= 1.0 - dirt; bCoat *= 1.0 - dirt; bH = mix( bH, 0.0009 * grit, blob * lamp );
  float sc = bHi * smoothstep( 0.72, 0.95, fine ) * smoothstep( 0.5, 0.8, mid ) * ( k == 1.0 ? 1.0 : 0.0 ); roughnessFactor = mix( roughnessFactor, 0.55, sc * 0.5 ); bCoat *= 1.0 - 0.5 * sc;
  float we = srWet * ( 0.5 + 0.5 * up ); diffuseColor.rgb *= 1.0 - 0.25 * we * ( 1.0 - metalnessFactor ); roughnessFactor = mix( roughnessFactor, min( roughnessFactor, 0.3 ), we * 0.7 ); bH *= near; }`;
// raised and sunken things catch the light
const BD_BUMP = `
{ vec3 dX = dFdx( - vViewPosition ), dY = dFdy( - vViewPosition ), gA = cross( dY, normal ), gB = cross( normal, dX ); float dt = dot( dX, gA ); vec3 gr = ( dFdx( bH ) * gA + dFdy( bH ) * gB ) / ( abs( dt ) < 1e-12 ? 1e-12 : dt ); float gl = length( gr ); normal = normalize( normal - gr * min( 1.0, 0.7 / max( gl, 1e-5 ) ) ); }`;
const BD_AO = 'reflectedLight.indirectDiffuse *= bAO; reflectedLight.indirectSpecular *= bAO; reflectedLight.directDiffuse *= mix( 1.0, bAO, 0.45 ); reflectedLight.directSpecular *= mix( 1.0, bAO, 0.6 );';

let _bdNone = null;
const bdNone = () => _bdNone || (_bdNone = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat));
// what every bike (and helmet) material needs told
function bikeUniforms(o) {
  const v = { bN: detailTex, bHead: 0, bStop: 0, bDirt: 0.03, bHi: 0, bAcc: new THREE.Color('#888'), bLine: new THREE.Vector4(), bT: tyreTex(), bDec: bdNone(), bBox: new THREE.Vector4(), bSoil: new THREE.Vector3(0.17, 0.135, 0.095), bScr: 0, bKnob: 0, bGroove: 0, bSeat: new THREE.Vector4(), bSpin: new THREE.Vector2(), ...o }, U = { srWet: WET };
  for (const k in v) U[k] = { value: v[k] }; return U;
}

// ---------------------------------------------------------------- parts the models came without
// any shape, made to go with the bike's own material
function bikePart(g, c, look, kind) {
  const n = g.attributes.position.count, cl = new Float32Array(n * 3), lk = new Uint8Array(n * 4), kd = new Uint8Array(n * 4), C = new THREE.Color(c);
  for (let i = 0; i < n; i++) { cl[i * 3] = C.r; cl[i * 3 + 1] = C.g; cl[i * 3 + 2] = C.b; lk[i * 4] = look[0] * 255; lk[i * 4 + 1] = look[1] * 255; lk[i * 4 + 2] = look[2] * 255; lk[i * 4 + 3] = 255; kd[i * 4] = kind; kd[i * 4 + 2] = kd[i * 4 + 3] = 100; }
  g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('aLook', new THREE.BufferAttribute(lk, 4, true)); g.setAttribute('aKind', new THREE.BufferAttribute(kd, 4)); return g;
}
// chains: [sideways, back sprocket, front sprocket, front along, front up, link length], in the model's metres
const BIKE_CHAIN = { talaria: [0.057, 0.078, 0.028, 0.5, 0.125, 0.0127], varg: [0.069, 0.1, 0.034, 0.54, 0.13, 0.0159], two: [0.0665, 0.108, 0.034, 0.56, 0.12, 0.0159] };
// one model has only every other link of a chain, stuck to its swingarm: find those loose little pieces, to leave them out
function looseLinks(H, lod) {
  const KEY = 'loose' + lod; if (H[KEY]) return H[KEY]; const D = H.lods[lod].A, b = H.buf, o = H.base, k = D.S / 32767, q = new Int16Array(b, o + D.p, D.n * 3), I = D.n > 65535 ? new Uint32Array(b.slice(o + D.ix, o + D.ix + D.i * 4)) : new Uint16Array(b.slice(o + D.ix, o + D.ix + D.i * 2)), up = Int32Array.from({ length: D.n }, (_, i) => i), at = new Map(), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < D.n; i++) { const w = q[i * 3] + ',' + q[i * 3 + 1] + ',' + q[i * 3 + 2]; if (at.has(w)) up[top(i)] = top(at.get(w)); else at.set(w, i); }
  for (let t = 0; t < I.length; t += 3) { up[top(I[t])] = top(I[t + 1]); up[top(I[t + 2])] = top(I[t + 1]); }
  const box = new Map(); for (let i = 0; i < D.n; i++) { const r = top(i), e = box.get(r) || [9, -9, 9, -9, 9]; box.set(r, [Math.min(e[0], q[i * 3 + 1] * k), Math.max(e[1], q[i * 3 + 1] * k), Math.min(e[2], q[i * 3 + 2] * k), Math.max(e[3], q[i * 3 + 2] * k), Math.min(e[4], q[i * 3] * k)]); }
  return H[KEY] = Uint8Array.from({ length: D.n }, (_, i) => { const e = box.get(top(i)); return e[4] > 0.05 && e[1] - e[0] < 0.035 && e[3] - e[2] < 0.035 && Math.hypot((e[0] + e[1]) / 2, (e[2] + e[3]) / 2) > 0.09 ? 1 : 0; });
}
function sprocket(r, pitch, w) {
  const n = Math.max(9, Math.round(TAU * r / pitch)), s = new THREE.Shape(); for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, q = i % 4 < 2 ? r + pitch * 0.2 : r - pitch * 0.26; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  if (r > 0.05) for (let i = 0; i < 6; i++) { const h = new THREE.Path(), a = i / 6 * TAU; h.absarc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.2, 0, TAU, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); return g;
}
function bikeChain(name, s, at, swing, wheel, mat, accent, big = 1, fitted = false) {
  const C = BIKE_CHAIN[name]; if (!C || quality === 'low') return null; const [f1, f0] = [at(C[3], C[4]), at(0, 0)], x = C[0] * s, ra = C[1] * s * big, rb = C[2] * s, dz = f1[1] - f0[1], dy = f1[0] - f0[0], L = Math.hypot(dz, dy), ph = Math.atan2(dy, dz), al = Math.acos((ra - rb) / L), run = Math.sqrt(L * L - (ra - rb) ** 2), aF = 2 * al, aR = TAU - 2 * al, total = 2 * run + rb * aF + ra * aR;
  const n = Math.round(total / C[5] / 2) * 2, p = total / n, sh = new THREE.Shape(), q = p * 0.38; sh.absarc(-p / 2, 0, q, Math.PI / 2, Math.PI * 1.5, false); sh.quadraticCurveTo(0, q * 0.1, p / 2, -q); sh.absarc(p / 2, 0, q, -Math.PI / 2, Math.PI / 2, false); sh.quadraticCurveTo(0, -q * 0.1, -p / 2, q);
  const pl = new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: false, curveSegments: 4 }), bits = [pl.clone().translate(0, 0, 0.0052), pl.clone().translate(0, 0, -0.0068), new THREE.CylinderGeometry(p * 0.26, p * 0.26, 0.0104, 7, 1, true).toNonIndexed().rotateX(Math.PI / 2).translate(p / 2, 0, 0)];
  const g = new THREE.BufferGeometry(), tot = bits.reduce((a, b) => a + b.attributes.position.count, 0); for (const k of ['position', 'normal']) { const A = new Float32Array(tot * 3); let o = 0; for (const b of bits) { A.set(b.attributes[k].array, o); o += b.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(A, 3)); }
  const m = new THREE.InstancedMesh(bikePart(g, '#34332f', [0.46, 0.8, 0], 11), mat, n), M4 = new THREE.Matrix4(), O = [f0[0] - swing.position.y, f0[1] - swing.position.z]; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; swing.add(m);
  // along the top to the front, round it, back underneath and round the wheel
  const place = (d, i) => {
    d = ((d % total) + total) % total; let z, y, t; const circ = (cz, cy, r, a) => { z = cz + Math.cos(a) * r; y = cy + Math.sin(a) * r; t = a - Math.PI / 2; };
    if (d < run) { const a = ph + al, k = d / run; z = Math.cos(a) * (ra + (rb - ra) * k) + dz * k; y = Math.sin(a) * (ra + (rb - ra) * k) + dy * k; t = Math.atan2(dy + Math.sin(a) * (rb - ra), dz + Math.cos(a) * (rb - ra)); }
    else if ((d -= run) < rb * aF) circ(dz, dy, rb, ph + al - d / rb);
    else if ((d -= rb * aF) < run) { const a = ph - al, k = 1 - d / run; z = Math.cos(a) * (ra + (rb - ra) * k) + dz * k; y = Math.sin(a) * (ra + (rb - ra) * k) + dy * k; t = Math.atan2(dy + Math.sin(a) * (rb - ra), dz + Math.cos(a) * (rb - ra)) + Math.PI; }
    else circ(0, 0, ra, ph - al - (d - run) / ra);
    // (a link lies along its own x; the chain runs in the bike's up-and-along plane)
    const c = Math.cos(t), e = Math.sin(t), w = i % 2 ? 0.76 : 1; M4.set(0, 0, w, x, e, c, 0, y + O[0], c, -e, 0, z + O[1], 0, 0, 0, 1); m.setMatrixAt(i, M4);
  };
  let was = null; const step = (turn) => { const o = (turn * ra) % (2 * p); if (was !== null && Math.abs(o - was) < 1e-5) return; was = o; for (let i = 0; i < n; i++) place(i * p + o, i); m.instanceMatrix.needsUpdate = true; }; step(0);
  const add = (r, to, X, Y, Z, c) => { const o = new THREE.Mesh(bikePart(sprocket(r, p, 0.004), c, [0.35, 0.9, 0], 8), mat.plain); o.position.set(X, Y, Z); o.castShadow = true; to.add(o); return o; };
  add(ra, wheel, x, 0, 0, name === 'talaria' && !fitted ? '#3a3c40' : accent); const f = add(rb, swing, x, f1[0] - swing.position.y, f1[1] - swing.position.z, '#4a4c50');
  return (turn) => { step(turn); f.rotation.x = turn * ra / rb; };
}
// brake hoses and cables. The top half turns with the bars, the bottom half slides with the wheel
const BIKE_HOSE = { talaria: [0.09, 0.05], varg: [0.105, 0.05], two: [0.115, 0.045], ktm: [0.12, 0.05], smc: [0.12, 0.05] };
function bikeHoses(name, H, at, steer, low, pv, s, mat, rise = 0) {
  const C = BIKE_HOSE[name]; if (!C || quality === 'low') return; const [[z1, y1], [z0, y0]] = H.fork, leg = (y) => z1 + (y1 - y) / (y1 - y0) * (z0 - z1), G = [H.grip[0], H.grip[1] + rise, H.grip[2]];
  const run = (to, r, c, pts) => { const P = pts.map(([x, y, z]) => { const [u, a] = at(z, y); return new THREE.Vector3(x * s, u - pv[1], a - pv[2]); }), m = new THREE.Mesh(bikePart(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), pts.length * 7, r, 7), c, [0.55, 0, 0.2], 12), mat.plain); m.castShadow = true; to.add(m); };
  const hx = G[0] * 0.62, top = y1 + 0.03, mid = y1 - 0.2, X = C[0], f = C[1];
  run(steer, 0.0034, '#17181a', [[-hx, G[1] + 0.012, G[2] + 0.025], [-hx * 0.75, G[1] + 0.02, G[2] + 0.085], [-hx * 0.2, G[1] - 0.01, G[2] + 0.115], [X * 0.75, top - 0.04, leg(top) + f + 0.05], [X, mid + 0.06, leg(mid) + f + 0.022], [X, mid - 0.04, leg(mid) + f]]);
  run(low, 0.0036, '#17181a', [[X, mid + 0.12, leg(mid + 0.12) + f - 0.006], [X, mid + 0.03, leg(mid) + f - 0.006], [X, mid - 0.12, leg(mid - 0.1) + f - 0.004], [X, 0.14, leg(0.14) + f - 0.012], [X * 0.8, 0.09, leg(0.09) - 0.01], [X * 0.5, 0.075, leg(0.07) - 0.035]]);
  for (const o of [0, 0.012]) run(steer, 0.0028, '#1d1e21', [[-hx * 1.1, G[1] - 0.005 + o, G[2] + 0.01], [-hx * 0.7, G[1] + 0.014 + o, G[2] + 0.062 + o], [-0.05, G[1] - 0.04, G[2] + 0.075 + o], [-0.03 + o, y1 - 0.02, z1 + 0.045], [-0.02 + o, y1 - 0.1, z1 + 0.005]]);
  run(steer, 0.0028, '#1d1e21', [[hx * 1.05, G[1] + 0.004, G[2] + 0.015], [hx * 0.72, G[1] + 0.022, G[2] + 0.07], [0.05, G[1] - 0.03, G[2] + 0.085], [0.03, y1 - 0.03, z1 + 0.05], [0.02, y1 - 0.1, z1 + 0.005]]);
}
// the soft disc a wheel's spokes turn into
let _bdHaze = null;
function wheelHaze(rim, hub, spokes, col) {
  if (quality === 'low') return null;
  if (!_bdHaze) { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), a = g.createRadialGradient(128, 128, 20, 128, 128, 128); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(0.45, 'rgba(255,255,255,.62)'); a.addColorStop(1, 'rgba(255,255,255,.4)'); g.fillStyle = a; g.fillRect(0, 0, 256, 256); _bdHaze = new THREE.CanvasTexture(cv); }
  const m = new THREE.Mesh(new THREE.RingGeometry(hub, rim, 48).rotateY(Math.PI / 2), new THREE.MeshLambertMaterial({ color: col, map: _bdHaze, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 1; m.userData.full = spokes ? 0.3 : 0.5; return m;
}

// ---------------------------------------------------------------- living with it: dirt, scratches, spinning wheels
const BWEAR = {};
const SOIL = { grass: [0.105, 0.072, 0.042], sand: [0.42, 0.33, 0.21], pave: [0.2, 0.17, 0.135], road: [0.17, 0.145, 0.115] };
const wearOf = (key) => { const B = BIKES[key], b = B.knobby ? 0.2 : B.style === 'smc' ? 0.15 : 0.08; return BWEAR[key] || (BWEAR[key] = { base: b, d: b, scr: 0, soil: SOIL.road.slice() }); };
function wearShow(U, w) { U.bDirt.value = w.d; U.bScr.value = w.scr; U.bSoil.value.fromArray(w.soil); }
function bikeWear(r, dt) {
  const D = r.detailed, U = D.U, v = Math.abs(S.v), go = (w) => clamp((w - 24) / 26, 0, 1), sp = [go((v + (S.burnSpin || 0)) / r.B.R), go(v / (r.B.Rf || r.B.R))]; U.bSpin.value.set(sp[0], sp[1]);
  D.haze.forEach((m, i) => { if (m) { m.visible = sp[i] > 0.02; m.material.opacity = m.userData.full * sp[i]; } });
  if (D.chain) D.chain(r.wheels[0].rotation.x);
  if (r.root.userData.net || bikeKey === 'police') return;
  const w = wearOf(bikeKey), soft = S.surface === 'grass' || S.surface === 'sand', air = bikeAirborne(), wet = WX.wet || 0;
  if (!air && v > 1) { const most = soft ? 0.95 : w.base + 0.12 * wet, k = v * dt / (soft ? 260 / (1 + wet) : 2500); if (w.d < most) w.d += (most - w.d) * k; const c = SOIL[S.surface] || SOIL.road; for (let i = 0; i < 3; i++) w.soil[i] += (c[i] - w.soil[i]) * Math.min(1, k * (soft ? 4 : 1.5)); }
  if (WX.rain > 0.1 && w.d > 0.05 && !soft) w.d -= (w.d - 0.05) * dt * WX.rain / 45;
  wearShow(U, w);
}
// a crash leaves its marks (play.js)
function bikeScuff(sev) { if (!rig || !rig.detailed || !rig.detailed.U.bScr) return; const w = wearOf(bikeKey); w.scr = Math.min(1, w.scr + 0.4 * sev); wearShow(rig.detailed.U, w); }
