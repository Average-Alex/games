'use strict';
// The doors on the street. Press E at a building and its own door opens (the one painted on its front, if there's one
// near), you see the room behind it, and you walk through. Coming out, it swings shut behind you.
// The opening is one flat pane: each line of sight is followed past the door leaves (swinging inwards) to a photograph
// of a room like the one you're going into. Shops use the shop-window rooms (shopfront.js), the rest doorin.webp:
// a house, a better one, a lobby, a mall.
const DOORIN = { tex: { value: null }, asked: false };
function doorRooms() {
  if (DOORIN.asked) return DOORIN; DOORIN.asked = true; DOORIN.tex.value = rmBlank('b');
  new THREE.TextureLoader().load('wheelie-city/assets/tex/doorin.webp?v=1', (t) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; DOORIN.tex.value = t; });
  return DOORIN;
}
const DOOR_FS = () => `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vU; varying vec3 vV; varying mat3 vB; uniform vec2 sz, grid, cell; uniform float open, day, style, pair, off; uniform vec3 leafC; uniform sampler2D room; uniform float live; varying vec3 vWin;
${WIN_GLSL}
// a door leaf: its colour, and in w how much of what's behind shows through it
vec4 leaf( vec2 p, vec2 s, float shade ) {
  vec2 e = min( p, s - p ); float edge = min( e.x, e.y ); vec3 c = leafC; float k = shade * mix( 0.16, 0.62, day );
  float bar = step( abs( p.x - s.x + 0.13 ), 0.018 ) * step( abs( p.y - 1.05 ), 0.24 );
  if ( bar > 0.5 ) return vec4( vec3( 0.72, 0.73, 0.75 ) * k * 1.5, 0.0 );
  if ( style < 0.5 ) { if ( edge > 0.075 && p.y > 0.24 ) return vec4( vec3( 0.55, 0.62, 0.66 ) * k * 0.14, 0.86 ); return vec4( c * k * ( 0.85 + 0.3 * step( 0.066, edge ) ), 0.0 ); }
  // panels: two, with a moulding catching the light round each
  vec2 a = vec2( s.x * 0.5, 0.62 ), b = vec2( s.x * 0.5, 1.6 ), h1 = vec2( s.x * 0.5 - 0.16, 0.38 ), h2 = vec2( s.x * 0.5 - 0.16, 0.46 );
  vec2 q = p.y < 1.08 ? abs( p - a ) - h1 : abs( p - b ) - h2, g = p.y < 1.08 ? p - a : p - b; float m = max( q.x, q.y ), rim = step( abs( m ), 0.022 );
  float grain = 0.92 + 0.08 * sin( p.x * 190.0 + sin( p.y * 3.1 + floor( p.x * 9.0 ) ) * 3.0 ); c *= grain; c *= mix( 1.0, ( g.y > 0.0 && q.y > q.x ) || ( g.x > 0.0 && q.x > q.y ) ? 0.55 : 1.45, rim );
  return vec4( c * k, 0.0 );
}
void main() {
  #include <logdepthbuf_fragment>
  vec3 V = normalize( vV ); float rz = max( abs( dot( V, vB[ 2 ] ) ), 0.08 ), hw = sz.x * 0.5; vec2 P = vec2( ( vU.x - 0.5 ) * sz.x, vU.y * sz.y ), d = vec2( - dot( V, vB[ 0 ] ), - dot( V, vB[ 1 ] ) ) / rz;
  // the room: a photograph standing a few metres in, and a floor and ceiling that run to it
  float s = 3.4; vec2 q = ( vec2( P.x + off, P.y - 1.594 ) + d * s ) * 4.5 / ( 4.5 + s ) / vec2( 5.98, 3.17 ) + 0.5; q.x = 1.0 - abs( mod( q.x, 2.0 ) - 1.0 ); q = clamp( q, vec2( 0.006, 0.06 ), vec2( 0.994, 0.94 ) );
  vec3 c = texture2D( room, ( cell + q ) / grid ).rgb; c = c * c * ( c * 0.3 + 0.7 ) * mix( 1.15, 0.75, day );
  float lk = live > 0.5 ? winAt( vWin.xz ) : 0.0, through = lk; c *= 1.0 - lk;
  float ca = cos( open * 1.5 ), sa = sin( open * 1.5 ), lw = pair > 0.5 ? hw : sz.x;
  for ( int i = 0; i < 2; i ++ ) { if ( i == 1 && pair < 0.5 ) break; float g = i == 0 ? 1.0 : -1.0, den = ca - g * d.x * sa; if ( abs( den ) < 1e-3 ) continue; float u = ( P.x + g * hw ) * g / den, t = u * sa; float y = P.y + d.y * t; if ( u < 0.0 || u > lw || y < 0.0 || y > sz.y ) continue; vec4 l = leaf( vec2( u, y ), vec2( lw, sz.y ), mix( 1.0, 0.5, open ) ); c = l.rgb + c * l.w; through *= l.w; }
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  if ( through > 0.0 ) gl_FragColor.rgb += winSee() * through;
}`;
const DOOR_VS = '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU; varying vec3 vV, vWin; varying mat3 vB; void main() { vU = uv; vWin = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vV = -p.xyz; vB = mat3( normalize( mat3( modelViewMatrix ) * vec3( 1.0, 0.0, 0.0 ) ), normalize( mat3( modelViewMatrix ) * vec3( 0.0, 1.0, 0.0 ) ), normalize( mat3( modelViewMatrix ) * vec3( 0.0, 0.0, 1.0 ) ) ); gl_Position = projectionMatrix * p;\n#include <logdepthbuf_vertex>\n}';
const DOOR_T = 0.6, doorList = [];
// what kind of door a building has
function doorLook(b) {
  const h = (b.bi || 0) % 5, t = b.type;
  if (t === 'store' || t === 'mall') return { style: 0, col: ['#1d1f21', '#33251b', '#1d1f21', '#20302a', '#2a2c30'][h], room: t === 'mall' ? 'mall' : 'shop' };
  if (t === 'tower') return { style: 0, col: ['#1d1f21', '#5a4a30', '#2a2c30'][h % 3], room: 'lobby' };
  return { style: 1, col: ['#4a2c18', '#2a3a48', '#5a2420', '#e2ddd0', '#26382c'][h], room: (b.tier || 0) >= 2 ? 'home3' : 'home1' };
}
function streetDoor(at, b, opening, life) {
  const L = doorLook(b), g = new THREE.Group(); g.position.set(at.x, at.y, at.z); g.rotation.y = at.yaw; scene.add(g);
  const w = at.w, h = 2.32, n = L.room === 'shop' ? shopRoomOf(b.kind, b.bi || 0) : { home1: 0, home3: 1, lobby: 2, mall: 3 }[L.room]; doorRooms(); if (L.room === 'shop') shopRooms();
  const mat = new THREE.ShaderMaterial({ vertexShader: DOOR_VS, fragmentShader: DOOR_FS(), uniforms: { ...WIN.u, live: { value: L.room === 'shop' || b.unit ? 1 : 0 }, sz: { value: new THREE.Vector2(w, h) }, grid: { value: L.room === 'shop' ? new THREE.Vector2(4, 3) : new THREE.Vector2(4, 1) }, cell: { value: L.room === 'shop' ? new THREE.Vector2(n % 4, 2 - Math.floor(n / 4)) : new THREE.Vector2(n, 0) }, open: { value: opening ? 0 : 1 }, day: SRF.day, style: { value: L.style }, pair: { value: w > 1.4 ? 1 : 0 }, off: { value: L.room === 'shop' ? -0.4 : 0 }, leafC: { value: new THREE.Color(L.col).convertSRGBToLinear() }, room: L.room === 'shop' ? SHOPW.c : DOORIN.tex } });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); pane.position.set(0, h / 2 + 0.02, 0.035); g.add(pane);
  // the frame round it, and a step
  const fm = M(L.style ? '#d8d2c4' : L.col, L.style ? 0.7 : 0.4, L.style ? 0 : 0.5), sm = M('#8a8884', 0.9), put = (bw, bh, bd, x, y, z, m) => { const me = new THREE.Mesh(bevelBox(bw, bh, bd, 0.008), m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; g.add(me); };
  for (const s of [-1, 1]) put(0.09, h + 0.1, 0.13, s * (w / 2 + 0.04), (h + 0.1) / 2, 0.03, fm); put(w + 0.17, 0.1, 0.14, 0, h + 0.06, 0.035, fm); put(w + 0.17, 0.05, 0.3, 0, 0, 0.1, sm);
  const D = { g, t: 0, opening, life, mat, mats: [mat, fm, sm] }; doorList.push(D); sfx.thump && sfx.thump(0.15); return D;
}
function updateFacadeDoors(d) {
  for (let i = doorList.length - 1; i >= 0; i--) {
    const D = doorList[i]; D.t += d;
    const k = clamp(D.opening ? D.t / DOOR_T : 1 - (D.t - 0.7) / 0.8, 0, 1); D.mat.uniforms.open.value = k * k * (3 - 2 * k);
    if (!D.opening && !D.shut && k <= 0) { D.shut = true; sfx.thump && sfx.thump(0.12); }
    if (D.t > D.life) { scene.remove(D.g); D.g.traverse((o) => o.geometry && o.geometry.dispose()); D.mats.forEach((m) => m.dispose()); doorList.splice(i, 1); }
  }
}
// the wall in front of you, and the door in it: { x, z on the wall, yaw facing out, w }
const _dor = { r: new THREE.Raycaster(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), o: new THREE.Vector3(), d: new THREE.Vector3() };
function wallPoint() {
  const fx = Math.sin(FOOT.yaw), fz = Math.cos(FOOT.yaw);
  let t = 0.2; while (t < 1.6 && buildingAt(FOOT.x + fx * t, FOOT.z + fz * t, 0) < 0) t += 0.05;
  const plain = { x: FOOT.x + fx * (t - 0.06), z: FOOT.z + fz * (t - 0.06), yaw: FOOT.yaw + Math.PI, w: 1.1, y: FOOT.y };
  try { return paintedDoor(fx, fz) || plain; } catch (e) { return plain; }
}
function paintedDoor(fx, fz) {
  const mats = MM.walls; if (!mats || !facOn()) return null; const R = _dor, by = new Map(Object.entries(mats).map(([k, m]) => [m, k]));
  R.o.set(FOOT.x - fx * 0.3, GH(FOOT.x, FOOT.z) + FOOT.y + 1.3, FOOT.z - fz * 0.3); R.r.set(R.o, R.d.set(fx, 0, fz)); R.r.near = 0; R.r.far = 3;
  let hit = null; scene.updateMatrixWorld();
  scene.traverse((o) => { if (!o.isMesh || !by.has(o.material) || !o.geometry.attributes.uv) return; const h = R.r.intersectObject(o, false)[0]; if (h && (!hit || h.distance < hit.distance)) hit = h; });
  if (!hit || !hit.uv) return null;
  // how far along the wall a step in u takes you
  const G = hit.object.geometry, P = G.attributes.position, U = G.attributes.uv, f = hit.face, W = hit.object.matrixWorld; R.a.fromBufferAttribute(P, f.a).applyMatrix4(W); R.b.fromBufferAttribute(P, f.b).applyMatrix4(W); R.c.fromBufferAttribute(P, f.c).applyMatrix4(W);
  const pts = [[R.a, f.a], [R.b, f.b], [R.c, f.c]]; let best = null; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const du = U.getX(pts[j][1]) - U.getX(pts[i][1]), dx = pts[j][0].x - pts[i][0].x, dz = pts[j][0].z - pts[i][0].z; if (Math.abs(du) > 1e-6 && Math.hypot(dx, dz) > 0.3) best = [dx / du, dz / du]; } if (!best) return null;
  let nx = best[1], nz = -best[0]; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl; if (nx * fx + nz * fz > 0) { nx = -nx; nz = -nz; }
  const kind = by.get(hit.object.material), at = (u, w) => ({ x: hit.point.x + best[0] * (u - hit.uv.x) + nx * 0.02, z: hit.point.z + best[1] * (u - hit.uv.x) + nz * 0.02, yaw: Math.atan2(nx, nz), w, y: FOOT.y }), cand = [];
  if (kind === 'shop') { const u0 = Math.floor(hit.uv.x * 4); for (let k = -1; k < 2; k++) { const bay = u0 + k, b = ((bay % 4) + 4) % 4, x = [2.35, 0.42, 4.3, 0.42][b], w = b === 0 ? 1.9 : 1.08; cand.push(at((bay * 6 + x + w / 2) / 24, w)); } }
  else {
    const ln = G.attributes.aLane, F = typeof FAC !== 'undefined' && FAC[kind]; if (ln && F) { const L = ln.getX(f.a), base = ln.getW(f.a), bw = facBay(kind, L), nb = Math.round(L / bw); if (base < 0.5 && L > 5) { cand.push(at((Math.floor(nb * 0.5) + 0.5) * bw, Math.min(1.9, bw - 0.8) * (L > 14 ? 1 : 0.62))); } } }
  // (one you can walk to, still on this wall, with nothing in front of it)
  cand.sort((p, q) => Math.hypot(p.x - FOOT.x, p.z - FOOT.z) - Math.hypot(q.x - FOOT.x, q.z - FOOT.z));
  const here = buildingAt(hit.point.x - nx * 0.3, hit.point.z - nz * 0.3, 0.1);
  for (const c of cand) { if (Math.hypot(c.x - FOOT.x, c.z - FOOT.z) > 4.6) continue; const hw = c.w / 2; if ([-hw, 0, hw].every((s) => { const x = c.x - nz * s, z = c.z + nx * s; return buildingAt(x - nx * 0.4, z - nz * 0.4, 0.1) === here && buildingAt(x + nx * 0.5, z + nz * 0.5, 0) < 0; }) && !hitAt(c.x + nx * 0.7, c.z + nz * 0.7, 0.2)) return c; }
  const c = at(hit.uv.x, 1.1); return c;
}
function openFacadeDoor(b) {
  if (FOOT.entering) return;
  const at = wallPoint(); streetDoor(at, b, true, 4);
  FOOT.entering = { b, at, t: 0 }; FOOT.v = 0;
}
// you walk to the door as it opens, and through it
function doorWalk(d) {
  const E = FOOT.entering, F = FOOT, nx = Math.sin(E.at.yaw), nz = Math.cos(E.at.yaw); E.t += d;
  if (F.downT > 0 || F.car || F.store) { F.entering = null; return; }
  const out = (F.x - E.at.x) * nx + (F.z - E.at.z) * nz, side = Math.abs((F.x - E.at.x) * nz - (F.z - E.at.z) * nx), go = side > 0.16 && out > 0.3 && !E.in ? 0.85 : -0.3; if (go < 0) E.in = true;
  const tx = E.at.x + nx * go - F.x, tz = E.at.z + nz * go - F.z, L = Math.hypot(tx, tz) || 1, want = go > 0 ? Math.min(3, 1 + L * 2) : E.t < DOOR_T * 0.7 ? out > 0.95 ? 1.4 : 0 : 1.7;
  F.v += (want - F.v) * Math.min(1, d * 9); F.x += tx / L * F.v * d; F.z += tz / L * F.v * d; F.yaw += wrapPi(Math.atan2(tx, tz) - F.yaw) * Math.min(1, d * 10);
  personPlay(F.fig, F.v > 2.2 ? 'Jog_Fwd_Loop' : F.v > 0.3 ? 'Walk_Loop' : 'Idle_Loop', 0.2, F.v > 2.2 ? F.v / 3.2 : F.v > 0.3 ? F.v / 1.3 : 1); F.fig.mixer.update(d);
  if ((E.in && out < 0.12 && E.t > DOOR_T * 0.7) || E.t > 4) { F.entering = null; F.yaw = E.at.yaw + Math.PI; F.x = E.at.x + nx * 0.9; F.z = E.at.z + nz * 0.9; enterRoom(E.b, E.at); }
}
