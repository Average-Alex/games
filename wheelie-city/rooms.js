'use strict';
// How rooms look: real light from the fittings in the ceiling instead of walls that glow, floors, walls and ceilings
// from scanned surfaces with the wear laid in where people walk, corners and the undersides of things in shade, the
// room reflected in whatever is shiny, and the street you came in from outside the window.
const RM = {
  n: { value: 0 }, p: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, c: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) },
  b0: { value: new THREE.Vector3() }, b1: { value: new THREE.Vector3() }, probe: { value: new THREE.Vector3() },
  tex: {}, lamps: [], amb: new THREE.Color('#cfd4da'), gnd: new THREE.Color('#8a7f74'), power: 1, env: null, cube: null, view: null, mask: null, capt: 0,
};
// ---------------------------------------------------------------- the light in every room material
const RM_LIGHT = `
{ vec3 rn = inverseTransformDirection( normal, viewMatrix ), sum = vec3( 0.0 );
  for ( int i = 0; i < 12; i ++ ) { if ( i >= rN ) break; vec3 l = rP[ i ].xyz - vRw; float d2 = dot( l, l ); l /= sqrt( d2 );
    float down = rP[ i ].w > 0.0 ? 0.12 + 0.88 * max( l.y, 0.0 ) : 1.0; sum += rC[ i ] * ( down * clamp( ( dot( rn, l ) + 0.12 ) / 1.12, 0.0, 1.0 ) * abs( rP[ i ].w ) / ( d2 + 0.5 ) ); }
  // corners, and where the walls meet the floor, get less of it
  vec3 an = abs( rn ), a = min( vRw - rB0, rB1 - vRw ); a = max( a, 0.0 ); vec3 k = 1.0 - 0.42 * exp( -a / 0.32 ) * ( 1.0 - smoothstep( 0.4, 0.9, an ) );
  float ao = k.x * k.y * k.z; sum *= ao;
  reflectedLight.directDiffuse += sum * RECIPROCAL_PI * material.diffuseColor;
  reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= 0.4 + 0.6 * ao;
}`;
function roomLit(mat, own) {
  const was = mat.onBeforeCompile, wasKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '', keyF = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (was) was(sh, r); if (own) own(sh);
    Object.assign(sh.uniforms, { rN: RM.n, rP: RM.p, rC: RM.c, rB0: RM.b0, rB1: RM.b1, rPr: RM.probe });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 rw = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\nrw = instanceMatrix * rw;\n#endif\nvRw = ( modelMatrix * rw ).xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRw; uniform int rN; uniform vec4 rP[ 12 ]; uniform vec3 rC[ 12 ], rB0, rB1, rPr;')
      // reflections meet the walls where the walls are, not at the horizon
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/reflectVec = inverseTransformDirection\( reflectVec, viewMatrix \);/, 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );\n{ vec3 rs = ( mix( rB0, rB1, step( 0.0, reflectVec ) ) - vRw ) / ( reflectVec + 1e-5 ); float rt = max( min( min( rs.x, rs.y ), rs.z ), 0.0 ); reflectVec = vRw + reflectVec * rt - rPr; }'))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + RM_LIGHT);
  };
  mat.customProgramCacheKey = () => (keyF ? keyF.call(mat) : wasKey) + '|room';
  return mat;
}
// every plain colour in a room: what it's made of is judged by how shiny it's asked to be
function roomMat(c, e = 0.35, o = {}) {
  const lit = e >= 0.85;                                 // (things meant to glow still do)
  const m = roomLit(solidStd(o.kind || 'room', { color: c, roughness: o.rough ?? 0.62, metalness: o.metal || 0, envMapIntensity: 1, emissive: lit ? c : '#000000', emissiveIntensity: lit ? e : 0 }, o));
  ROOM.disp.push(m); return m;
}
function solidStd(kind, props, o) { const m = new THREE.MeshStandardMaterial(props); return surface(m, kind, { n: 0.25, c: 0.25, v: 0.1, drip: 0, gum: 0.04, emis: 0, ...o.srf }); }

// ---------------------------------------------------------------- scanned surfaces
function rmTex(k) {                                      // fetched when first wanted; plain until it's here
  if (!RM.tex[k]) {
    const srgb = k.endsWith('_c'), u = RM.tex[k] = { value: rmBlank(k.slice(-1)) }, av = srgb ? (RM.tex[k + 'avg'] = { value: new THREE.Color(0.5, 0.5, 0.5) }) : null;
    new THREE.TextureLoader().load(`wheelie-city/assets/tex/${k}.jpg?v=1`, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (av) av.value.copy(texAverage(t)); u.value = t; ROOM.stale = 2; });
  }
  return RM.tex[k];
}
const RM_BLANK = {};
function rmBlank(s) {
  if (!RM_BLANK[s]) { const v = { b: [0, 0, 0], c: [128, 128, 128], n: [128, 128, 255], m: [255, 170, 200], w: [128, 128, 128] }[s] || [128, 128, 128]; const t = RM_BLANK[s] = new THREE.DataTexture(new Uint8Array([...v, 255]), 1, 1, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; }
  return RM_BLANK[s];
}
// tex: which scan; s: metres it covers; col: the colour it's stained or painted; keep: how much of its own colour
// stays; gl: how glossy; wear: 1 for floors (the splat map laid in by height), 0.5 for walls; grid: ceiling tiles
function scanMat(tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.col || '#ffffff', roughness: 1, metalness: 0, envMapIntensity: 1 });
  roomLit(m, (sh) => {
    Object.assign(sh.uniforms, { sC: rmTex(tex + '_c'), sN: rmTex(tex + '_n'), sM: rmTex(tex + '_m'), sAv: RM.tex[tex + '_cavg'], sK: { value: new THREE.Vector4(1 / (o.s || 2), o.keep ?? 0.6, o.n ?? 1, o.gl ?? 1) }, sW: { value: new THREE.Vector3(o.wear || 0, o.grid ? 1 : 0, o.vary || 0) }, sMask: { value: RM.mask || rmBlank('w') }, sD: { value: detailTex } });
    m.userData.u = sh.uniforms;
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform sampler2D sC, sN, sM, sMask, sD; uniform vec3 sAv, sW; uniform vec4 sK; vec2 sUv; vec3 sT, sB; float sAo = 1.0, sFlat = 0.0;
void main() {`)
      .replace('#include <map_fragment>', `
  vec3 fn = normalize( cross( dFdx( vRw ), dFdy( vRw ) ) ), fa = abs( fn );
  if ( fa.y > 0.6 ) { sUv = vRw.xz; sT = vec3( 1.0, 0.0, 0.0 ); sB = vec3( 0.0, 0.0, 1.0 ); } else if ( fa.x > fa.z ) { sUv = vRw.zy; sT = vec3( 0.0, 0.0, 1.0 ); sB = vec3( 0.0, 1.0, 0.0 ); } else { sUv = vRw.xy; sT = vec3( 1.0, 0.0, 0.0 ); sB = vec3( 0.0, 1.0, 0.0 ); }
  sUv += sW.z; vec2 su = sUv * sK.x; vec3 st = texture2D( sC, su ).rgb; st *= st * ( st * 0.3 + 0.7 ); vec3 sm = texture2D( sM, su ).rgb;
  vec3 own = st, dyed = diffuseColor.rgb * mix( vec3( 1.0 ), min( st / max( sAv, vec3( 0.02 ) ), vec3( 2.4 ) ), 0.9 ); diffuseColor.rgb = mix( dyed, own, sK.y ); sAo = sm.r;`)
      .replace('#include <roughnessmap_fragment>', `
  float roughnessFactor = clamp( sm.g / max( sK.w, 0.05 ), 0.06, 1.0 );
  { float n1 = texture2D( sD, sUv / 5.3 ).g, n2 = texture2D( sD, sUv / 1.7 + 0.37 ).g, nz = n1 * 0.6 + n2 * 0.4;
    if ( sW.x > 0.75 ) {
      // three layers laid over each other by the height of the surface: as it was made; worn pale and dull along the
      // paths people take; and the dirt that water carries into the joints and low spots and leaves along the edges
      vec4 mk = texture2D( sMask, ( vRw.xz - rB0.xz ) / ( rB1.xz - rB0.xz ) ); float h = sm.b;
      float worn = smoothstep( 0.0, 0.35, mk.r * 1.25 - ( 1.0 - h ) * 0.55 - ( 1.0 - nz ) * 0.5 ), dirt = smoothstep( 0.0, 0.3, mk.b * 0.55 + mk.r * 0.18 + nz * 0.42 - h * 0.72 );
      diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.333 ) ) ), 0.35 ) * 1.16 + 0.008, worn * 0.7 * sW.x ); roughnessFactor = mix( roughnessFactor, max( roughnessFactor, 0.62 ), worn * 0.8 );
      diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.42, 0.37, 0.31 ), dirt * 0.62 * sW.x ); roughnessFactor = mix( roughnessFactor, 0.85, dirt * 0.7 ); sFlat = worn * 0.4;
      float mop = texture2D( sD, sUv * vec2( 0.12, 0.31 ) ).g; roughnessFactor *= 0.86 + 0.32 * mop; sAo *= 1.0 - 0.62 * mk.g;
    } else if ( sW.x > 0.0 ) {
      // walls: hand marks and scuffs low down, a little run-down staining from the top
      float low = exp( -max( vRw.y - rB0.y, 0.0 ) / 0.5 ), run = texture2D( sD, vec2( sUv.x / 1.3, sUv.y / 14.0 ) ).g; float g = clamp( low * smoothstep( 0.35, 0.75, nz ) * 0.5 + smoothstep( 0.66, 0.9, run ) * 0.14 + ( nz - 0.5 ) * 0.1, 0.0, 1.0 ) * sW.x * 2.0; diffuseColor.rgb *= 1.0 - g * vec3( 0.42, 0.46, 0.55 );
    }
    if ( sW.y > 0.5 ) {
      // a hung ceiling: 60 cm tiles in a metal grid, pin holes, one or two stained
      vec2 gt = sUv / 0.6, gf = abs( fract( gt ) - 0.5 ), fw = fwidth( gt ); float bar = smoothstep( 0.478 - fw.x, 0.484, max( gf.x, gf.y ) ), rn = fract( sin( dot( floor( gt ), vec2( 12.98, 78.23 ) ) ) * 43758.5 );
      diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.95 + 0.07 * rn ), vec3( 0.7 ), bar ); float stn = step( 0.985, rn ) * smoothstep( 0.35, 0.6, nz ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.86, 0.74, 0.55 ), stn );
      sAo *= mix( 1.0, 0.75, smoothstep( 0.44, 0.48, max( gf.x, gf.y ) ) * ( 1.0 - bar ) ); roughnessFactor = mix( 0.95, 0.5, bar );
    } }`)
      .replace('#include <normal_fragment_maps>', `vec3 sn_ = texture2D( sN, su ).xyz * 2.0 - 1.0; normal = normalize( normal + ( viewMatrix * vec4( sT * sn_.x + sB * sn_.y, 0.0 ) ).xyz * sK.z * ( 1.0 - sFlat ) );`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= sAo; reflectedLight.indirectSpecular *= sAo; reflectedLight.directDiffuse *= 0.35 + 0.65 * sAo;');
  });
  const k = m.customProgramCacheKey; m.customProgramCacheKey = () => k() + '|scan'; ROOM.disp.push(m); return m;
}
const FLOOR_SCAN = { tiles: ['in_tiles', 1.8, 0.35, 1.5], planks: ['in_planks', 2.4, 0.3, 1.5], oak: ['in_oak', 2.4, 0.45, 1.6], marble: ['in_marble', 2.6, 0.12, 3.6], checker: ['in_checker', 2.4, 0.75, 2.2], carpet: ['in_carpet', 2, 0.15, 1], terrazzo: ['in_terrazzo', 2, 0.15, 2.6], vinyl: ['in_vinyl', 2, 0.1, 1.8], concrete: ['in_wall', 3, 0.05, 2.2] };

// ---------------------------------------------------------------- small real parts
// a box with its edges taken off, so they catch the light
const _bev = new Map();
function bevelBox(w, h, d, e) {
  e = Math.min(e ?? 0.012, w * 0.3, h * 0.3, d * 0.3); if (e < 0.0015) return new THREE.BoxGeometry(w, h, d);
  const k = [w, h, d, e].map((v) => v.toFixed(4)).join(); let g = _bev.get(k);
  if (!g) {
    const P = [], N = [], X = [w / 2, h / 2, d / 2], I = X.map((v) => v - e), s = Math.SQRT1_2, q = (a, b, c, dd, n) => { const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]; for (const p of f > 0 ? [a, b, c, a, c, dd] : [a, c, b, a, dd, c]) { P.push(...p); N.push(...n); } };
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3, mk = (va, vb, vc) => { const v = [0, 0, 0]; v[a] = va; v[b] = vb; v[c] = vc; return v; };
      for (const t of [-1, 1]) { q(mk(t * X[a], -I[b], -I[c]), mk(t * X[a], I[b], -I[c]), mk(t * X[a], I[b], I[c]), mk(t * X[a], -I[b], I[c]), mk(t, 0, 0)); for (const u of [-1, 1]) q(mk(t * X[a], u * I[b], -I[c]), mk(t * X[a], u * I[b], I[c]), mk(t * I[a], u * X[b], I[c]), mk(t * I[a], u * X[b], -I[c]), mk(t * s, u * s, 0)); }
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const n = [a * 0.577, b * 0.577, c * 0.577], p = [a * X[0], b * I[1], c * I[2]], r = [a * I[0], b * X[1], c * I[2]], t = [a * I[0], b * I[1], c * X[2]]; q(p, r, t, t, n); }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    if (_bev.size < 400) _bev.set(k, g);
  }
  return g.clone();
}
// many boxes or cylinders of one material in one draw: rmParts(mat)(kind, w, h, d, x, y, z, ry)... and .done()
function rmParts(mat, shadow = true) {
  const G = [], add = (geo, x, y, z, ry = 0, rx = 0, rz = 0) => { G.push(geo.applyMatrix4(_pm.compose(_pp.set(x, y, z), _pq.setFromEuler(_pe.set(rx, ry, rz, 'YXZ')), _ps.set(1, 1, 1)))); return add; };
  add.box = (w, h, d, x, y, z, ry, e) => add(bevelBox(w, h, d, e ?? 0.004), x, y, z, ry);
  add.cyl = (r0, r1, h, x, y, z, rx, rz, n = 14) => { const g = new THREE.CylinderGeometry(r0, r1, h, n).toNonIndexed(); return add(g, x, y, z, 0, rx, rz); };
  add.done = () => { if (!G.length) return null; const n = G.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const [k, sz] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * sz); let o = 0; for (const g of G) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, sz)); } const me = roomAdd(out, mat, 0, 0, 0); me.castShadow = me.receiveShadow = shadow; return me; };
  return add;
}
const rmSteel = (c = '#b4b8bc', r = 0.32) => { const m = roomLit(surface(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.95 }), 'metal', { own: 0, n: 0.1, s: 0.6 })); ROOM.disp.push(m); return m; };
const rmGlow = (c, k = 1) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false }); ROOM.disp.push(m); return m; };
const rmGlass = (c = '#dfeaec', o = 0.12) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.04, metalness: 0, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }); roomLit(m); ROOM.disp.push(m); return m; };
function rmLamp(x, y, z, c, p, all) { RM.lamps.push({ x, y, z, c: new THREE.Color(c), p: all ? -p : p }); }

// ---------------------------------------------------------------- the shell: floor, walls, ceiling, front, doors, fittings
function roomShell(seed, floorCol, wallCol, opts = {}) {
  const g = new THREE.Group(); g.position.y = STORE_Y; scene.add(g); ROOM.g = g; RM.lamps = []; ROOM.stale = 2; RM.mask = null; ROOM.paths = null;
  const { x0, x1, z0, z1 } = ROOM.box, W = x1 - x0, D = z1 - z0, H = ROOM.H = opts.H || 3.2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rnd = mulberry(seed * 7 + 1), shop = ROOM.kind !== 'home';
  RM.power = opts.power || (opts.glow != null ? clamp(opts.glow / 0.42, 0.3, 1.15) : 1);
  // the floor's wear map, painted when everything is in (roomSettle)
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.round(256 * D / W); ROOM.maskCv = cv; RM.mask = new THREE.CanvasTexture(cv); ROOM.disp.push(RM.mask);
  const fk = opts.floor || (ROOM.kind === 'store' ? 'tiles' : 'planks'), F = FLOOR_SCAN[fk === 'planks' && rnd() < 0.5 ? 'oak' : fk === 'tiles' && shop && rnd() < 0.35 ? 'terrazzo' : fk];
  const fl = roomAdd(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), scanMat(F[0], { s: F[1], col: floorCol, keep: F[2], gl: F[3], wear: 1, n: 0.8, vary: rnd() * 9 }), cx, 0, cz); fl.receiveShadow = true;
  const ceil = opts.ceil || (shop && ['store', 'eatery', 'clothes'].includes(ROOM.kind) && !opts.dark ? 'grid' : 'plain');
  ROOM.ceil = roomAdd(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), scanMat('in_wall', { s: 2.4, col: opts.ceiling || (ceil === 'open' ? '#3a3c3e' : '#e6e4de'), keep: 0, gl: 0.8, n: 0.3, grid: ceil === 'grid' }), cx, H, cz);
  const wm = scanMat('in_wall', { s: 2.6, col: wallCol, keep: 0.02, gl: opts.dark ? 1.3 : 1, n: 0.5, wear: 0.4, vary: rnd() * 7 });
  const wall = (w, h, m, x, y, z, ry) => { const me = roomAdd(new THREE.PlaneGeometry(w, h), m, x, y, z); me.rotation.y = ry; me.receiveShadow = true; return me; };
  wall(W, H, wm, cx, H / 2, z1, Math.PI); wall(D, H, wm, x0, H / 2, cz, Math.PI / 2); wall(D, H, wm, x1, H / 2, cz, -Math.PI / 2);
  // panelling or tiling up to a rail, where the room asks for it
  const half = opts.dado; if (half) { const dm = half === 'tile' ? scanMat('in_wtile', { s: 1.2, col: opts.dadoCol || '#d8d8d0', keep: 0.1, gl: 3, n: 0.8 }) : scanMat('in_panel', { s: 2.2, col: opts.dadoCol || '#5a3620', keep: 0.35, gl: 1.8, n: 1 }), dh = opts.dadoH || 1.15; wall(W, dh, dm, cx, dh / 2, z1 - 0.012, Math.PI); wall(D, dh, dm, x0 + 0.012, dh / 2, cz, Math.PI / 2); wall(D, dh, dm, x1 - 0.012, dh / 2, cz, -Math.PI / 2); }
  const trim = rmParts(roomMat(opts.trim || (opts.dark ? '#141416' : shop ? '#4a4c50' : '#efece4'), 0.3, { rough: 0.4 }));
  for (const [y, h, d] of half ? [[0.06, 0.12, 0.03], [(opts.dadoH || 1.15) + 0.02, 0.05, 0.05]] : [[0.055, 0.11, 0.024]]) { trim.box(W, h, d, cx, y, z1 - d / 2, 0, 0.006); trim.box(d, h, D, x0 + d / 2, y, cz, 0, 0.006); trim.box(d, h, D, x1 - d / 2, y, cz, 0, 0.006); }
  if (!shop) { trim.box(W, 0.09, 0.07, cx, H - 0.045, z1 - 0.035, 0, 0.02); trim.box(0.07, 0.09, D, x0 + 0.035, H - 0.045, cz, 0, 0.02); trim.box(0.07, 0.09, D, x1 - 0.035, H - 0.045, cz, 0, 0.02); }
  // the front: windows in frames either side of the doorway, and the street beyond (or a plain wall)
  const front = opts.front || 'glass', glass = rmGlass('#cfdcdf', 0.1), style = opts.door || (front === 'glass' ? 'glass' : 'wood');
  const frameM = roomMat(style === 'steel' ? '#5a5e64' : opts.frame || '#1c1d20', 0.3, { rough: 0.35, metal: 0.5 }), fr = rmParts(frameM);
  for (const [a, b] of [[x0, -1.4], [1.4, x1]]) {
    const w = b - a, mx = (a + b) / 2;
    if (front !== 'glass') { wall(w, H, wm, mx, H / 2, z0, 0); trim.box(w, 0.11, 0.024, mx, 0.055, z0 + 0.012, 0, 0.006); continue; }
    const s0 = 0.45, top = Math.min(H - 0.35, 2.9); wall(w, s0, wm, mx, s0 / 2, z0, 0); wall(w, H - top, wm, mx, (H + top) / 2, z0, 0); roomAdd(new THREE.PlaneGeometry(w, top - s0), glass, mx, (s0 + top) / 2, z0);
    fr.box(w, 0.07, 0.16, mx, s0, z0 + 0.02); fr.box(w, 0.07, 0.12, mx, top, z0); fr.box(w, 0.04, 0.06, mx, 2.3, z0); const n = Math.max(1, Math.round(w / 1.7)); for (let i = 0; i <= n; i++) fr.box(0.055, top - s0, 0.1, a + w * i / n, (s0 + top) / 2, z0);
  }
  wall(2.8, H - 2.3, wm, 0, 2.3 + (H - 2.3) / 2, z0, 0);
  if (front === 'glass') streetView(x0, x1, z0, H);
  fr.box(0.12, 2.3, 0.14, -1.44, 1.15, z0); fr.box(0.12, 2.3, 0.14, 1.44, 1.15, z0); fr.box(3.0, 0.12, 0.14, 0, 2.32, z0); fr.done(); trim.done();
  // the doors: they open as you come up to them (glass or wooden pairs that swing in, or a lift's steel ones that slide)
  const leafM = style === 'glass' ? glass : style === 'steel' ? rmSteel('#a8adb4', 0.3) : scanMat('in_oak', { s: 1.6, col: opts.doorCol || '#6a4a30', keep: 0.15, gl: 1.6 }), pull = rmSteel('#c4c6c8', 0.25);
  const leaves = [-1, 1].map((s) => {
    const hinge = new THREE.Group(); hinge.position.set(s * 1.4, 0, z0 + 0.03); ROOM.g.add(hinge);
    const put = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); hinge.add(me); ROOM.disp.push(geo); return me; };
    put(new THREE.BoxGeometry(1.38, 2.25, style === 'glass' ? 0.014 : 0.05), leafM, -s * 0.69, 1.13, 0);
    if (style === 'glass') { put(bevelBox(1.38, 0.2, 0.045), frameM, -s * 0.69, 0.11, 0); put(bevelBox(1.38, 0.09, 0.045), frameM, -s * 0.69, 2.2, 0); for (const e of [0.03, 1.35]) put(bevelBox(0.06, 2.25, 0.045), frameM, -s * e, 1.13, 0); }
    if (style === 'wood') for (const [py, ph] of [[0.62, 0.8], [1.62, 0.95]]) put(bevelBox(1.0, ph, 0.07, 0.02), leafM, -s * 0.69, py, 0);
    if (style !== 'steel') { put(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 10), pull, -s * 1.22, 1.08, 0.07); for (const y of [0.92, 1.24]) put(new THREE.CylinderGeometry(0.01, 0.01, 0.07, 8).rotateX(Math.PI / 2), pull, -s * 1.22, y, 0.04); }
    return { hinge, s };
  });
  ROOM.doorOpen = 1; ROOM.doorT = 1.2;            // (you've just come through it: it starts open and swings shut)
  ROOM.anim.push((d) => {
    ROOM.doorT -= d;
    const near = !ROOM.shut && (Math.hypot(FOOT.x, FOOT.z - ROOM.box.z0) < 2.6 || ROOM.doorT > 0);
    const was = ROOM.doorOpen; ROOM.doorOpen = clamp(ROOM.doorOpen + (near ? d * 3 : -d * 2), 0, 1);
    if (was === 0 && ROOM.doorOpen > 0 && style === 'steel') sfx.pop && sfx.pop();
    const e = ROOM.doorOpen * ROOM.doorOpen * (3 - 2 * ROOM.doorOpen);
    for (const L of leaves) { if (style === 'steel') { L.hinge.rotation.y = 0; L.hinge.position.x = L.s * (1.4 + e * 1.3); } else L.hinge.rotation.y = L.s * e * 1.45; }
  });
  if (opts.lights !== false) roomLights(opts.lights || '#fffaf0', opts.fit || (ceil === 'grid' ? 'troffer' : shop ? 'pendant' : 'down'), H, rnd);
}
function roomLights(col, fit, H, rnd) {
  const { x0, x1, z0, z1 } = ROOM.box, W = x1 - x0, D = z1 - z0, nx = Math.max(1, Math.round(W / 4.4)), nz = Math.max(1, Math.round(D / 3.6)), pts = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) pts.push([x0 + W * (i + 0.5) / nx, z0 + D * (j + 0.5) / nz]);
  // (as much light as the room's floor needs, shared out)
  const p = W * D * 0.78 / pts.length, dark = rmParts(roomMat('#17181a', 0.2, { rough: 0.45, metal: 0.4 }), false), white = rmParts(roomMat('#e8e8e4', 0.3, { rough: 0.5 }), false), glow = rmParts(rmGlow(col, composer ? 3.2 : 1.05), false);
  for (const [x, z] of pts) {
    let y = H - 0.06;
    if (fit === 'troffer') for (const o of W > 9 ? [-1.1, 1.1] : [0]) { const px = Math.round((x + o) / 0.6 - 0.5) * 0.6 + 0.3, pz = Math.round(z / 0.6) * 0.6; glow.box(0.56, 0.01, 1.16, px, H - 0.004, pz); white.box(0.02, 0.016, 1.16, px, H - 0.008, pz); for (const e of [-0.29, 0.29]) white.box(0.025, 0.02, 1.2, px + e, H - 0.008, pz); for (const e of [-0.59, 0.59]) white.box(0.6, 0.02, 0.025, px, H - 0.008, pz + e); }
    else if (fit === 'pendant') { y = H - 0.75; dark.cyl(0.006, 0.006, 0.55, x, H - 0.28, z); dark.cyl(0.05, 0.05, 0.03, x, H - 0.015, z); dark(new THREE.LatheGeometry([[0.02, 0.16], [0.05, 0.15], [0.09, 0.09], [0.2, 0.0], [0.205, 0.0], [0.095, 0.1], [0.055, 0.165], [0.02, 0.175]].map((v) => new THREE.Vector2(...v)), 24).toNonIndexed(), x, y, z); glow(new THREE.SphereGeometry(0.05, 12, 8).toNonIndexed(), x, y + 0.04, z); }
    else if (fit === 'track') { y = H - 0.25; dark.box(W / nx - 0.4, 0.03, 0.035, x, H - 0.1, z); for (const o of [-0.9, 0, 0.9]) { const a = (rnd() - 0.5) * 0.9, b = (rnd() - 0.5) * 1.2; dark(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14).toNonIndexed(), x + o, H - 0.19, z, b, a); glow(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 14).toNonIndexed(), x + o - Math.sin(a) * Math.sin(b) * 0.064, H - 0.19 - 0.064 * Math.cos(a), z - Math.sin(a) * Math.cos(b) * 0.064, b, a); dark.cyl(0.008, 0.008, 0.07, x + o, H - 0.13, z); } }
    else for (const [ox, oz] of [[-0.8, 0], [0.8, 0]]) { white(new THREE.TorusGeometry(0.075, 0.01, 6, 20).rotateX(Math.PI / 2).toNonIndexed(), x + ox, H - 0.004, z + oz); glow(new THREE.CircleGeometry(0.066, 20).rotateX(Math.PI / 2).toNonIndexed(), x + ox, H - 0.006, z + oz); }
    rmLamp(x, y, z, col, p);
  }
  dark.done(); white.done(); glow.done();
}
// ---------------------------------------------------------------- the street outside the window: a picture taken from the door as you step in
function streetSnap() {
  if (!renderer || camera.position.y < -400 || quality === 'low') { return; }
  // (an ordinary frame, drawn from the door and copied off the screen before it's shown: drawing it to a texture of its
  // own had every material in the city compiled again, seconds of standing still at the first door)
  const w = 1024, h = 448; if (!RM.view) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; RM.view = { cv, texture: new THREE.CanvasTexture(cv) }; RM.view.texture.encoding = THREE.sRGBEncoding; }
  const me = FOOT.fig && FOOT.fig.g, was = me && me.visible, P = camera.position.clone(), Q = camera.quaternion.clone(), fov = camera.fov, near = camera.near, y = (FOOT.y || 0) + 1.9, a = FOOT.yaw + Math.PI;
  try {
    if (me) me.visible = false; camera.position.set(FOOT.x - Math.sin(a) * 0.4, y, FOOT.z - Math.cos(a) * 0.4); camera.lookAt(camera.position.x + Math.sin(a) * 10, y + 0.55, camera.position.z + Math.cos(a) * 10); camera.fov = 58; camera.near = 0.3; camera.updateProjectionMatrix();
    renderScene(); const c = renderer.domElement, ch = Math.min(c.height, c.width * h / w); RM.view.cv.getContext('2d').drawImage(c, 0, (c.height - ch) / 2, c.width, ch, 0, 0, w, h); RM.view.texture.needsUpdate = true; RM.viewOk = true;
  } finally { if (me) me.visible = was; camera.position.copy(P); camera.quaternion.copy(Q); camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
}
// (a room that stood ready before you came in: the street as it is now goes behind its glass)
function streetLook() {
  const v = ROOM.view; if (!v) return; const L = DAY.dyn ? DAY.lit : C.night ? 1 : 0, ok = RM.viewOk && RM.view; if (ok) { v.m.map = RM.view.texture; v.m.color.setScalar(composer ? 1.5 : 1); v.m.needsUpdate = true; }
  const day = (1 - L) * (1 - 0.6 * Math.max(WX.cloud * 0.5, WX.rain)); RM.lamps = RM.lamps.filter((l) => !v.lamps.includes(l)); if (day > 0.05) for (const l of v.lamps) { l.p = -9 * day; RM.lamps.push(l); }
}
function streetView(x0, x1, z0, H) {
  const ok = RM.viewOk && RM.view, L = DAY.dyn ? DAY.lit : C.night ? 1 : 0, r = 9, w = 2.05;
  const m = new THREE.MeshBasicMaterial({ color: ok ? new THREE.Color(1, 1, 1).multiplyScalar(composer ? 1.5 : 1) : L > 0.5 ? '#101620' : '#a8b8c4', map: ok ? RM.view.texture : null, side: THREE.DoubleSide, toneMapped: false, fog: false }); ROOM.disp.push(m);
  const geo = new THREE.CylinderGeometry(r, r, 8.4, 32, 1, true, Math.PI - w / 2, w), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); const me = roomAdd(geo, m, 0, 2.3, z0 + 3.4); me.frustumCulled = false; me.userData.sign = true;   // (from outside in, the picture reads the right way round)
  // daylight comes in with it
  const day = (1 - L) * (1 - 0.6 * Math.max(WX.cloud * 0.5, WX.rain)); const pane = roomAdd(new THREE.PlaneGeometry(x1 - x0 + 1, 3.3), outMat(), (x0 + x1) / 2, 1.65, z0 - 0.07); pane.visible = false; ROOM.view = { m, me, pane, lamps: [] };          // (pane: the live view, outlook.js) for (const x of [(x0 - 1.4) / 2, (x1 + 1.4) / 2]) { rmLamp(x, 1.9, z0 - 0.9, '#dfeaff', 9 * day, true); ROOM.view.lamps.push(RM.lamps[RM.lamps.length - 1]); if (day <= 0.05) RM.lamps.pop(); }
}

// ---------------------------------------------------------------- once it's furnished: shade under things, wear where people walk
function roomSettle() {
  roomFlush();
  const cv = ROOM.maskCv; if (!cv) return; const g = cv.getContext('2d'), b = ROOM.box, W = cv.width, H = cv.height, sx = W / (b.x1 - b.x0), sz = H / (b.z1 - b.z0), X = (x) => (x - b.x0) * sx, Z = (z) => H - (z - b.z0) * sz;
  g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
  const box = (s, e) => g.fillRect(X(s.x0 - e), Z(s.z1 + e), (s.x1 - s.x0 + 2 * e) * sx, (s.z1 - s.z0 + 2 * e) * sz);
  g.filter = 'blur(5px)'; g.fillStyle = 'rgb(0,190,0)'; for (const s of ROOM.solids) box(s, -0.02);
  g.filter = 'blur(3px)'; g.fillStyle = 'rgb(0,0,120)'; for (const s of ROOM.solids) box(s, 0.12);
  g.strokeStyle = 'rgb(0,0,170)'; g.lineWidth = 0.35 * sx; g.strokeRect(0, 0, W, H);
  g.filter = 'blur(7px)'; g.lineCap = g.lineJoin = 'round';
  const c = ROOM.counter, z0 = b.z0, line = (a, w, k) => { g.strokeStyle = `rgb(${k},0,0)`; g.lineWidth = w * sx; g.beginPath(); a.forEach((p, i) => i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1]))); g.stroke(); };
  line([[0, z0], [0, z0 + 1.8]], 1.8, 230); if (ROOM.kind !== 'home') { line([[0, z0 + 1.2], [c.x * 0.5, c.z - 3], [c.x, c.z - 1.6]], 1, 170); line([[b.x0 + 0.9, z0 + 1.6], [b.x1 - 0.9, z0 + 1.6]], 0.9, 130); }
  for (const s of ROOM.shelves) if (s.x0 != null) { const long = s.x1 - s.x0 > s.z1 - s.z0; for (const e of [-1, 1]) line(long ? [[s.x0, e < 0 ? s.z0 - 0.4 : s.z1 + 0.4], [s.x1, e < 0 ? s.z0 - 0.4 : s.z1 + 0.4]] : [[e < 0 ? s.x0 - 0.4 : s.x1 + 0.4, s.z0], [e < 0 ? s.x0 - 0.4 : s.x1 + 0.4, s.z1]], 0.7, 110); }
  g.filter = 'none'; RM.mask.needsUpdate = true;
}
// the room, seen from its middle, for everything shiny in it to reflect
function roomProbe() {
  if (quality === 'low' || !pmrem || !ROOM.g) return;
  if (!RM.cube) RM.cube = new THREE.CubeCamera(0.15, 60, new THREE.WebGLCubeRenderTarget(quality === 'med' ? 64 : 128, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, encoding: composer ? THREE.LinearEncoding : THREE.sRGBEncoding }));          // (encoded like the screen: the same shaders do for both)
  const b = ROOM.box, P = RM.probe.value.set(ROOM.g.scale.x * 0 + (b.x0 + b.x1) / 2, STORE_Y + Math.max(1.55, (ROOM.H || 3.2) * 0.5), (b.z0 + b.z1) / 2 - 0.6), off = [];
  for (const p of ROOM.people) if (p.g.visible) { off.push(p.g); p.g.visible = false; } if (FOOT.fig && FOOT.fig.g.visible) { off.push(FOOT.fig.g); FOOT.fig.g.visible = false; }
  RM.cube.position.copy(P); const was = scene.environment; if (RM.env) scene.environment = RM.env.texture; for (const c of scene.children) if (c !== ROOM.g && c.visible && !c.isLight) { off.push(c); c.visible = false; } RM.cube.update(renderer, scene);          // (the room alone; the first time with the street's sky to reflect, so no shader is made for having none)
  const rt = pmrem.fromCubemap(RM.cube.renderTarget.texture); scene.environment = was; if (RM.env) RM.env.dispose(); RM.env = rt; for (const o of off) o.visible = true;
}
// each frame: indoors, the city's sun and sky are put aside and the room's own light is on (and back again after)
const _rk = { on: false };
function roomFrame() {
  if (camera.position.y > -400 || !ROOM.g) { _rk.on = false; return; }
  roomOn();
  // (once everything in it has its shader: at most a second)
  if (ROOM.stale > 0 && !(PERF.waiting && (ROOM.wait = (ROOM.wait || 0) + 1) < 60)) { ROOM.wait = 0; if (ROOM.stale === 2) roomSettle(); if (--ROOM.stale === 0) { roomProbe(); if (RM.capt++ < 0) ROOM.stale = 1; } }
  // (your cars, in your garage: they mirror the garage, not the street)
  if (ROOM.kind === 'base' && RM.env && quality !== 'low') { _rk.shiny = true; for (const m of SHINY.set) m.envMap = RM.env.texture; }
  if (quality !== 'low' && RM.env) scene.environment = RM.env.texture;
}
// the light of the room that's up (also one behind a shop window: windows.js)
function roomOn() {
  const b = ROOM.box, N = Math.min(12, RM.lamps.length), sg = ROOM.g.scale.x;
  RM.b0.value.set(b.x0, STORE_Y, b.z0); RM.b1.value.set(b.x1, STORE_Y + (ROOM.H || 3.2), b.z1); RM.n.value = N;
  // (more fittings than the shader takes: every so many, each as bright as those it stands for)
  const L = RM.lamps.length > 12 ? RM.lamps.filter((_, i) => Math.floor(i * 12 / RM.lamps.length) !== Math.floor((i - 1) * 12 / RM.lamps.length)) : RM.lamps, k = RM.lamps.length / Math.max(1, L.length);
  for (let i = 0; i < N; i++) { const l = L[i]; RM.p.value[i].set(l.x * sg, STORE_Y + l.y, l.z, l.p * k * RM.power); RM.c.value[i].set(l.c.r, l.c.g, l.c.b); }
  Object.assign(_rk, { on: true, di: dirL.intensity, hi: hemi.intensity, dc: dirL.color.getHex(), hc: hemi.color.getHex(), hg: hemi.groundColor.getHex(), env: scene.environment, sf: sunFar.intensity, hl: headlight.intensity });
  dirL.intensity = 0.8 * RM.power * (N ? 1 : 0.3); if (L[0]) dirL.color.copy(L[0].c); hemi.intensity = 0.34 * (0.35 + 0.65 * RM.power); hemi.color.copy(RM.amb); hemi.groundColor.copy(RM.gnd); sunFar.intensity = 0; headlight.intensity = 0;
  if (quality !== 'low' && RM.env) scene.environment = RM.env.texture;
}
function roomAfter() { if (!_rk.on) return; if (_rk.shiny) { _rk.shiny = false; for (const m of SHINY.set) m.envMap = SHINY.rt ? SHINY.rt.texture : null; } dirL.intensity = _rk.di; hemi.intensity = _rk.hi; dirL.color.setHex(_rk.dc); hemi.color.setHex(_rk.hc); hemi.groundColor.setHex(_rk.hg); scene.environment = _rk.env; sunFar.intensity = _rk.sf; headlight.intensity = _rk.hl; _rk.on = false; }

// ---------------------------------------------------------------- rooms ready before you reach a door
// Going indoors needs a dozen shaders the street doesn't, two seconds of standing still at the first door. So while the
// city loads a few rooms are put up and taken down again unseen, and the graphics driver is handed their shaders to work
// through in the background (nothing waits for them: the answers three.js would stop for are left out, and those half-made
// programs thrown away). By the time a door opens the driver has them all and the real ones are there at once.
const WARM = { done: '', keep: [], rooms: [['store', 'convenience', 3], ['store', 'clothes', 5], ['store', 'cafe', 3], ['store', 'bar', 4], ['home', '', 55]] };
function shaderWarm(root) {
  const gl = renderer.getContext(); if (!gl.getExtension('KHR_parallel_shader_compile')) return;
  const chk = renderer.debug.checkShaderErrors, seen = new Set(), rt = renderer.getRenderTarget();
  try {
    gl.getProgramParameter = () => 0; gl.deleteProgram = (p) => { WARM.keep.push(p); }; renderer.debug.checkShaderErrors = false; scene.traverse = (f) => root.traverse(f);
    if (composer) renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, camera);
  } finally {
    delete scene.traverse; root.traverse((o) => { if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!seen.has(m)) { seen.add(m); m.dispose(); } });
    delete gl.getProgramParameter; delete gl.deleteProgram; renderer.debug.checkShaderErrors = chk; renderer.setRenderTarget(rt);
  }
}
async function roomWarm() {
  if (!renderer || WARM.done === quality || FOOT.on || FOOT.store) return; WARM.done = quality; const P = camera.position.clone(), look = RM.viewOk;
  for (const [type, kind, bi] of WARM.rooms) {
    const person = addRoomPerson;          // (nobody in: their models may not be here yet, and their shaders are the street's)
    try {
      addRoomPerson = (seed, x, z, yaw, role) => { const p = { x, z, yaw, role, hp: 1, g: new THREE.Group(), body: new THREE.Group(), model: { actions: {}, root: new THREE.Group() } }; ROOM.people.push(p); return p; };
      clearRoom(); try { buildBuildingRoom({ type, kind, bi, name: 'Shop', tier: 1, h: 9, levels: 2 }); } catch (e) { console.warn('warm', kind, e); }
      if (ROOM.g) { camera.position.set(0, STORE_Y + 1.6, 0); ROOM.stale = 0; roomFlush(); roomFrame(); shaderWarm(ROOM.g); }
    } finally { addRoomPerson = person; roomAfter(); camera.position.copy(P); RM.viewOk = look; clearRoom(); }
    await new Promise((r) => setTimeout(r, 0));
  }
  // and the things that stand in nearly every room, fetched ahead, with the four shaders all of them use
  Promise.all(['security_camera_01', 'korean_fire_extinguisher_01', 'potted_plant_01', 'potted_plant_02', 'potted_plant_04', 'WetFloorSign_01', 'plastic_crate_03', 'sofa_02', 'modern_coffee_table_01'].map(propGet)).then((L) => {
    const g = new THREE.Group(); for (const P of L) if (P) g.add(new THREE.InstancedMesh(P.geo, P.mat, 1)); if (!FOOT.store) shaderWarm(g); });
}
