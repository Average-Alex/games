'use strict';
// Shop fronts on the street: framed glazing, doors, stall risers and a sign board (four designs, 6 m a bay), and behind
// the glass real rooms: twelve furnished shops photographed in the game with their depth (tools/build_shopwin.py).
// Each line of sight is followed into the picture's depth, so what's inside shifts as you go past.
const SHOPW = { c: { value: null }, d: { value: null }, ok: { value: 0 } };
function shopRooms() {
  if (SHOPW.asked) return SHOPW; SHOPW.asked = true; SHOPW.c.value = SHOPW.d.value = rmBlank('b');
  const L = new THREE.TextureLoader(), n = { c: 0, d: 0 }; for (const k of ['c', 'd']) L.load(`wheelie-city/assets/tex/shopin_${k}.webp?v=1`, (t) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; if (k === 'd') { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else t.anisotropy = 4; SHOPW[k].value = t; n[k] = 1; if (n.c && n.d) SHOPW.ok.value = 1; });
  return SHOPW;
}
// X, Y: where on the glass, metres from the middle of the bay and from the pavement; d: how far the look slides per metre in
const SHOP_GLSL = `
uniform sampler2D shC, shD; uniform float shOk;
vec2 shAt( vec2 P, float s, vec2 cell ) { vec2 q = P * 4.5 / ( 4.5 + s ) / vec2( 5.98, 3.17 ) + 0.5; q.x = 1.0 - abs( mod( q.x, 2.0 ) - 1.0 ); q = clamp( q, vec2( 0.006, 0.01 ), vec2( 0.994, 0.985 ) ); return ( cell + q ) / vec2( 4.0, 3.0 ); }
vec3 shopRoom( float X, float Y, vec2 d, float n, vec2 gx, vec2 gy ) {
  vec2 cell = vec2( mod( n, 4.0 ), 2.0 - floor( n / 4.0 ) ), P0 = vec2( X, Y - 1.594 ); float s = 0.0, was = 0.0; d *= vec2( 0.55 / sqrt( 1.0 + d.x * d.x * 2.4 ), 0.6 );
  for ( int i = 1; i < 19; i ++ ) { was = s; s = 11.0 * pow( float( i ) / 18.0, 1.4 ); if ( s >= texture2DLodEXT( shD, shAt( P0 + d * s, s, cell ), 0.0 ).r * 12.0 ) break; }
  for ( int i = 0; i < 4; i ++ ) { float m = 0.5 * ( s + was ); if ( m >= texture2DLodEXT( shD, shAt( P0 + d * m, m, cell ), 0.0 ).r * 12.0 ) s = m; else was = m; }
  vec3 c = texture2DGradEXT( shC, shAt( P0 + d * s, s, cell ), gx, gy ).rgb; return c * c * ( c * 0.3 + 0.7 ) * shOk;
}`;
function shopGlass(mat) {
  if (!mat.isMeshStandardMaterial || !renderer.capabilities.isWebGL2) return mat; shopRooms(); const was = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    was(sh, r); Object.assign(sh.uniforms, { shC: SHOPW.c, shD: SHOPW.d, shOk: SHOPW.ok, shDay: SRF.day });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float shDay;\n' + SHOP_GLSL)
      // the building's colour goes on its wall, toned down to a colour a wall would really be; frames keep their own
      .replace('#include <color_fragment>', '{ vec3 mk = texture2D( roughnessMap, vUv ).rgb; vec3 tint = vColor; diffuseColor.rgb *= mix( vec3( 1.0 ), tint, mk.r ); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float pane = texture2D( roughnessMap, vUv ).b; if ( pane > 0.03 ) {
  vec3 p0 = -dFdx( vViewPosition ), p1 = -dFdy( vViewPosition ), V = normalize( vViewPosition ), gn = normalize( cross( p0, p1 ) ); vec2 a = dFdx( vUv ), b = dFdy( vUv ); float det = a.x * b.y - a.y * b.x;
  if ( abs( det ) > 1e-14 && length( vViewPosition ) < 160.0 ) {
    vec3 pu = normalize( ( p0 * b.y - p1 * a.y ) / det ), pv = normalize( ( p1 * a.x - p0 * b.x ) / det ); if ( dot( gn, V ) < 0.0 ) gn = -gn; float turn = dot( cross( pu, pv ), gn ) < 0.0 ? -1.0 : 1.0, rz = max( dot( V, gn ), 0.1 );
    float bay = floor( vUv.x * 4.0 ) + 3.0, X = ( fract( vUv.x * 4.0 ) * 6.0 - 3.0 ) * turn, hu = floor( dot( vColor / max( max( vColor.r, vColor.g ), max( vColor.b, 0.001 ) ), vec3( 9.0, 5.7, 3.3 ) ) * 4.0 + 0.37 ), h = fract( sin( bay * 12.9898 + hu * 7.233 ) * 43758.5453 ), h2 = fract( h * 57.31 );
    vec2 d = vec2( -dot( V, pu ) * turn, -dot( V, pv ) ) / rz; vec3 room = shopRoom( X, vUv.y * 4.5, d, mod( bay * 5.0 + hu * 7.0, 12.0 ), vec2( a.x * turn, a.y * 1.42 ), vec2( b.x * turn, b.y * 1.42 ) );
    float shut = step( h2, 0.12 ); room *= mix( mix( 1.25, 0.5, shDay ), 0.05, shut * ( 1.0 - shDay * 0.5 ) );
    float fr = pow( 1.0 - clamp( rz, 0.0, 1.0 ), 5.0 ); totalEmissiveRadiance += room * pane * ( 0.94 - 0.9 * fr );
  } } }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 1.0 - 0.5 * step( 0.03, texture2D( roughnessMap, vUv ).b );');
  };
  mat.customProgramCacheKey = () => key() + '|shopin'; return mat;
}
// which of the twelve rooms suits a kind of shop
function shopRoomOf(kind, i) {
  const k = String(kind), at = (...a) => a[i % a.length];
  return /cloth|shoe|fashion|boutique|sport/.test(k) ? at(1, 8) : /cafe|coffee|bakery|ice_cream/.test(k) ? at(3, 10) : /food|restaurant|bar|pub/.test(k) ? 7 : /electro|phone|computer/.test(k) ? 6 : /pharm|chemist|beauty|cosmetic/.test(k) ? 4 : /conven|super|grocer/.test(k) ? at(0, 9) : /book/.test(k) ? 2 : /hardware|bicycle|car/.test(k) ? 11 : 5;
}
// a shop window by itself (the mall): w x h metres, room n
function shopPane(w, h, n) {
  shopRooms(); const m = new THREE.ShaderMaterial({ uniforms: { shC: SHOPW.c, shD: SHOPW.d, shOk: SHOPW.ok, sz: { value: new THREE.Vector2(w, h) }, n: { value: n } }, side: THREE.DoubleSide,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; varying vec3 vV; varying mat3 vB; void main() { vU = uv; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vV = -p.xyz; vB = mat3( normalize( mat3( modelViewMatrix ) * vec3( 1.0, 0.0, 0.0 ) ), normalize( mat3( modelViewMatrix ) * vec3( 0.0, 1.0, 0.0 ) ), normalize( mat3( modelViewMatrix ) * vec3( 0.0, 0.0, 1.0 ) ) ); gl_Position = projectionMatrix * p;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: `#include <logdepthbuf_pars_fragment>
varying vec2 vU; varying vec3 vV; varying mat3 vB; uniform vec2 sz; uniform float n;\n${SHOP_GLSL}\nvoid main() {
#include <logdepthbuf_fragment>
vec3 V = normalize( vV ); float rz = max( abs( dot( V, vB[ 2 ] ) ), 0.1 ), turn = dot( cross( vB[ 0 ], vB[ 1 ] ), V ) < 0.0 ? -1.0 : 1.0; vec2 d = vec2( -dot( V, vB[ 0 ] ) * turn, -dot( V, vB[ 1 ] ) ) / rz, g1 = dFdx( vU ) * vec2( 0.25, 0.33 ), g2 = dFdy( vU ) * vec2( 0.25, 0.33 ); vec3 c = shopRoom( ( vU.x - 0.5 ) * min( sz.x, 5.9 ) * turn, vU.y * min( sz.y, 3.18 ), d, n, g1, g2 ); gl_FragColor = vec4( c * 1.15, 1.0 ); }` }); ROOM.disp.push(m); return m;
}
// the painted part: colour, lights and (red: painted wall, green: roughness, blue: glass you can see through)
function shopTextures(city, seed) {
  const r = mulberry(seed), px = quality === 'low' ? 42 : quality === 'med' ? 85 : 170, W = Math.round(24 * px), H = Math.round(4.5 * px), cvs = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }), [g, gl, gr] = cvs.map((c) => c.getContext('2d')), low = quality === 'low' || !renderer || !renderer.capabilities.isWebGL2;
  // b: x, y from the ground, w, h in metres; k: [wall, rough, glass]
  const panes = []; let X0 = 0; const R = (x, y, w, h, col, k) => { const a = [(X0 + x) * px, H - (y + h) * px, w * px, h * px]; g.fillStyle = col; g.fillRect(...a); if (k) { gr.fillStyle = `rgb(${k[0]},${k[1]},${k[2]})`; gr.fillRect(...a); } };
  const sh = (c, f) => '#' + new THREE.Color(c).multiplyScalar(f).getHexString(), bar = (x, y, w, h, c, q = 90) => { R(x, y, w, h, c, [0, q, 0]); const e = 0.012; g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect((X0 + x) * px, H - (y + h) * px, w * px, e * px); g.fillRect((X0 + x) * px, H - (y + h) * px, e * px, h * px); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect((X0 + x) * px, H - y * px - e * px, w * px, e * px); g.fillRect((X0 + x + w - e) * px, H - (y + h) * px, e * px, h * px); };
  const pane = (x, y, w, h) => { R(x, y, w, h, low ? '#0c0c0d' : '#030404', [0, 12, 255]); if (low) panes.push([X0, x, y, w, h]); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect((X0 + x) * px, H - (y + h) * px, w * px, 0.05 * px); };
  const door = (x, w, c, solid) => { bar(x, 0.02, w, 2.42, c); pane(x + 0.09, solid ? 0.95 : 0.26, w - 0.18, solid ? 1.38 : 2.07); if (solid) { bar(x + 0.12, 0.2, w - 0.24, 0.62, sh(c, 1.15)); } R(x + w - 0.16, 0.95, 0.035, 0.42, '#b9bcbe', [0, 60, 0]); R(x + 0.09, 0.08, w - 0.18, 0.14, '#8d9093', [0, 80, 0]); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); gr.fillStyle = 'rgb(255,190,0)'; gr.fillRect(0, 0, W, H); gl.fillStyle = '#000'; gl.fillRect(0, 0, W, H);
  const D = [['#1d1f21', 'metal'], ['#33251b', 'timber'], ['#d2cdc0', 'light'], ['#20302a', 'timber']];
  for (let b = 0; b < 4; b++) {
    X0 = b * 6; const [c, kind] = D[(b + (seed % 4)) % 4];
    // cornice, sign board with a moulding round it, piers
    R(0, 4.12, 6, 0.38, '#f4f4f4', [255, 185, 0]); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(X0 * px, H - 4.14 * px, 6 * px, 0.05 * px); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X0 * px, H - 4.3 * px, 6 * px, 0.02 * px);
    R(0, 3.24, 6, 0.88, '#e6e6e6', [255, 150, 0]); bar(0.24, 3.3, 5.52, 0.74, kind === 'light' ? '#efece2' : sh(c, 1.25), 120); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = Math.max(1, 0.012 * px); g.strokeRect((X0 + 0.32) * px, H - 3.96 * px, 5.36 * px, 0.58 * px);
    for (const x of [0, 5.78]) { R(x, 0, 0.22, 3.24, '#ececec', [255, 180, 0]); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect((X0 + (x ? x : 0.2)) * px, H - 3.24 * px, 0.02 * px, 3.24 * px); R(x, 0, 0.22, 0.3, '#8a8884', [0, 170, 0]); }
    bar(0.22, 0, 5.56, 3.24, c);
    // the glazing
    const riser = kind === 'metal' ? 0.16 : 0.52, dx = [2.35, 0.42, 4.3, 0.42][b], dw = b === 0 ? 1.9 : 1.08, L = [];
    if (b === 0) { door(dx, 0.94, c); door(dx + 0.96, 0.94, c); } else door(dx, dw, c, kind === 'timber'); pane(dx + 0.05, 2.52, dw - 0.1, 0.6);
    if (dx > 1) L.push([0.3, dx - 0.06]); if (dx + dw < 5) L.push([dx + dw + 0.06, 5.7]);
    for (const [a, e] of L) { const w = e - a, n = Math.max(1, Math.round(w / (kind === 'metal' ? 1.55 : 1.9))), q = w / n; if (riser > 0.3) for (let i = 0; i < n; i++) bar(a + i * q + 0.05, 0.1, q - 0.1, riser - 0.16, kind === 'light' ? '#c4beb0' : sh(c, 1.2), 110); for (let i = 0; i < n; i++) { if (kind === 'metal') pane(a + i * q + 0.03, riser + 0.04, q - 0.06, 3.1 - riser); else { pane(a + i * q + 0.04, riser + 0.05, q - 0.08, 2.42 - riser); if (kind === 'light') for (let k = 0; k < 3; k++) pane(a + i * q + 0.04 + k * (q - 0.08) / 3 + 0.015, 2.56, (q - 0.08) / 3 - 0.03, 0.55); else pane(a + i * q + 0.04, 2.56, q - 0.08, 0.55); } } R(a, riser, w, 0.04, sh(c, 1.5), [0, 70, 0]); }
    // on the glass: a poster, opening hours, a card with the cards they take
    if (!low) { const [a, e] = L[0]; if (b % 2) { R(a + 0.25, 1.0, 0.42, 0.6, ['#b9402f', '#23435a', '#d8a63a', '#2f5a48'][b], [0, 150, 0]); R(a + 0.29, 1.32, 0.34, 0.2, '#efe8d8', [0, 150, 0]); R(a + 0.29, 1.12, 0.34, 0.03, '#efe8d8', [0, 150, 0]); R(a + 0.29, 1.05, 0.22, 0.03, '#efe8d8', [0, 150, 0]); } R(e - 0.42, 1.28, 0.24, 0.3, '#e9e6dd', [0, 140, 0]); for (let i = 0; i < 6; i++) R(e - 0.4, 1.52 - i * 0.036, 0.14 + (i % 3) * 0.02, 0.012, '#33322f'); }
    // little lamps over the sign board
    for (let i = 0; i < 4; i++) { const x = 0.9 + i * 1.4; R(x - 0.05, 4.06, 0.1, 0.07, '#17181a', [0, 90, 0]); if (nightCity()) { const q = gl.createRadialGradient((X0 + x) * px, H - 4.04 * px, 1, (X0 + x) * px, H - 3.9 * px, 0.75 * px); q.addColorStop(0, 'rgba(255,226,180,1)'); q.addColorStop(0.15, 'rgba(255,214,160,.34)'); q.addColorStop(1, 'rgba(255,200,140,0)'); gl.fillStyle = q; gl.fillRect((X0 + x - 0.8) * px, H - 4.05 * px, 1.6 * px, 0.8 * px); } }
  }
  X0 = 0; g.fillStyle = 'rgba(40,34,28,.16)'; for (let i = 0; i < 260; i++) g.fillRect(r() * W, H - r() * 0.35 * px, (0.05 + r() * 0.3) * px, 0.02 * px);
  const out = cvs.map((c) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
  if (low) { const im = new Image(); im.onload = () => { const cw = im.width / 4, ch = im.height / 3; for (const [o, x, y, w, h] of panes) { const n = (o / 6 * 5 + seed) % 12 | 0; gl.drawImage(im, (n % 4 + x / 6) * cw, (Math.floor(n / 4) + 1 - Math.min(1, (y + h) / 3.188)) * ch, w / 6 * cw, Math.min(h / 3.188, 1) * ch, (o + x) * px, H - (y + h) * px, w * px, h * px); } out[1].needsUpdate = true; }; im.src = 'wheelie-city/assets/tex/shopin_c.webp?v=1'; }
  return out;
}
