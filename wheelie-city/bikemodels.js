// Wheelie City — the detailed bikes: real models (assets/bikes, see the README for who made them).
//
// One small file per model, fetched when you first need that bike. Each corner only says what it's made of; the colours
// are the game's own, so every bike keeps its paint, accent and frame colours. The front end turns with the bars and
// slides on its springs, the swingarm follows the rear wheel, and the lamps light. Until a model has loaded (or if it
// can't be), bike.js builds the simple bike instead.
'use strict';

const BMODEL = { got: {}, wait: {}, dir: 'wheelie-city/assets/bikes/' };
const BIKE_MODELS = {
  lbx: 'talaria', rtr: 'talaria', sting: 'talaria', ultra: 'talaria', storm: 'talaria', varg: 'varg', scooter: 'scooter', grom: 'naked', sx125: 'two', yz250: 'two', crf450: 'ktm', smc: 'smc',
  ninja250: 'r3', ninja400: 'cbr', r3: 'r3', duke390: 'naked', z900: 'z1000', cbr600: 'cbr',
};
function loadBikeFile(name) {
  if (BMODEL.wait[name]) return BMODEL.wait[name];
  return BMODEL.wait[name] = fetch(BMODEL.dir + name + '.bin').then((r) => { if (!r.ok) throw new Error(name + '.bin ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
    .then((buf) => { const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); H.buf = buf; H.base = 4 + n; BMODEL.got[name] = H; return H; })
    .catch((e) => { console.warn('Detailed bike not available, using the simple one:', name, e.message || e); return null; });
}
const bikeFiles = (key) => [BIKE_MODELS[key], 'helmet'].filter(Boolean);
const loadBike = (key) => Promise.all(bikeFiles(key).map(loadBikeFile));
// the bike you're on was built before its model came: build it again, unless you're in the middle of something
function bikeArrived(key) {
  if (key !== bikeKey || !rig || rig.B !== BIKES[key] || rig.detailed || !BMODEL.got[BIKE_MODELS[key]]) return;
  if (S.crashed || rig.ragdoll) { setTimeout(() => bikeArrived(key), 600); return; }
  const p = rig.root.position.clone(), q = rig.root.quaternion.clone(), v = rig.rider.visible; buildBike(); rig.root.position.copy(p); rig.root.quaternion.copy(q); rig.rider.visible = v;
}

// how each thing looks: [colour (or a name: paint, accent, frame), roughness, how metallic, varnish, what kind]
// kinds: 1 painted plastic · 2 tyre · 3 headlamp · 4 rear lamp · 5 seat cover · 6 cast metal · 7 indicator · 8 brushed metal ·
// 9 brake disc · 10 exhaust that has been hot · 11 chain · 12 rubber · 13 spoke · 14 wheel rim (what each looks like: bikedetail.js)
const BLOOK = {
  paint: ['paint', 0.34, 0, 1, 1], accent: ['accent', 0.34, 0, 1, 1], frame: ['frame', 0.42, 0.45, 0.35, 0], black: ['#17181a', 0.58, 0, 0.1, 0], gloss: ['#0c0d0f', 0.2, 0, 1, 0], rubber: ['#131314', 0.86, 0, 0, 12], tyre: ['#1b1b1c', 0.9, 0, 0, 2], rim: ['rim', 0.34, 0.75, 0.4, 14],
  alu: ['#a4a8ac', 0.4, 0.92, 0, 8], steel: ['#7d8185', 0.32, 0.95, 0, 8], dark: ['#33353a', 0.42, 0.8, 0, 6], gold: ['#c08a34', 0.3, 0.92, 0.4, 0], engine: ['#4a4c50', 0.56, 0.75, 0, 6], case: ['#77797c', 0.42, 0.85, 0, 6], bronze: ['#6e4c30', 0.4, 0.85, 0, 6], chain: ['#5a5650', 0.42, 0.88, 0, 11],
  pipe: ['#8f9092', 0.3, 0.95, 0, 8], header: ['#8a6f58', 0.32, 0.95, 0, 10], seat: ['#141416', 0.82, 0, 0, 5], white: ['#e4e6e6', 0.42, 0, 0.7, 1], lamp: ['#f4f6f8', 0.12, 0, 1, 3], tail: ['#6a0a0a', 0.2, 0, 1, 4], blink: ['#c65a08', 0.25, 0, 1, 7], glass: ['#0a0d10', 0.06, 0, 1, 0],
  disc: ['#a9adb0', 0.24, 1, 0, 9], spring: ['spring', 0.36, 0.2, 0.7, 0], spoke: ['#9a9ea2', 0.3, 0.95, 0, 13], panel: ['#26282c', 0.6, 0.1, 0.1, 0], reflect: ['#a01410', 0.2, 0, 1, 0], fluid: ['#b08a30', 0.2, 0, 1, 0], fork: ['fork', 0.24, 0.95, 0.3, 0], radiator: ['#1c1d1f', 0.7, 0.5, 0, 0], lens: ['#d9771c', 0.06, 0.85, 1, 0],
};
const BM_VERT = `
attribute vec4 aLook, aKind; varying vec4 vBL, vBK; varying vec3 vBO, vBN;`;
const BM_FRAG = `
uniform sampler2D bN; uniform float srWet, bHead, bStop, bDirt, bHi; uniform vec3 bAcc; uniform vec4 bLine; varying vec4 vBL, vBK; varying vec3 vBO, vBN; float bCoat, bAO;`;
const BM_GLOW = `
{ float k = floor( vBK.x + 0.5 ); if ( k == 3.0 ) totalEmissiveRadiance += vec3( 1.0, 0.95, 0.86 ) * bHead; if ( k == 4.0 ) totalEmissiveRadiance += vec3( 1.0, 0.03, 0.015 ) * bStop; }`;
function bikeMaterial(U) {
  const low = quality === 'low', m = low ? new THREE.MeshLambertMaterial({ vertexColors: true }) : quality === 'med' ? new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1 }) : new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.05 });
  m.side = THREE.DoubleSide;
  const put = (s, at, add) => s.replace(at, at + '\n' + add);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = put(put(sh.vertexShader, '#include <common>', BM_VERT), '#include <begin_vertex>', 'vBL = aLook; vBK = aKind; vBO = position; if ( aKind.y < 0.5 ) vBO.yz += aKind.zw / 100.0 - 1.0; vBN = normal;');
    if (low) { sh.fragmentShader = put(put(sh.fragmentShader, '#include <common>', BM_FRAG), '#include <emissivemap_fragment>', BM_GLOW); return; }
    let f = put(sh.fragmentShader, '#include <common>', BM_FRAG + BD_FRAG); f = put(f, '#include <metalnessmap_fragment>', BD_BODY.replace(/BD_L0/g, '0.36').replace(/BD_LH/g, '0.3')); f = put(f, '#include <aomap_fragment>', BD_AO); if (quality !== 'med') f = put(f, '#include <normal_fragment_maps>', BD_BUMP); f = put(f, '#include <emissivemap_fragment>', BM_GLOW);
    f = put(f, '#include <lights_physical_fragment>', '#ifdef CLEARCOAT\nmaterial.clearcoat *= bCoat;\n#endif'); sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'bike' + quality;
  return low ? m : shiny(m);
}
const _bmC = new THREE.Color();
// one piece as geometry: sized, painted. ao: its shade (bikeShade); info: for a wheel [1 back / 2 front, tyre's outside,
// tyre's inside], otherwise where the piece sits on the bike; pick(material): only some of it; mod: what a fit
// changes on it (modLook)
function bikeGeometry(H, D, col, s, tilt, move, ao = null, info = [0, 100 + move[1] * 100, 100 + move[2] * 100], pick = null, mod = null) {
  const low = quality === 'low';
  const g = new THREE.BufferGeometry(), b = H.buf, o = H.base, n = D.n, q = new Int16Array(b, o + D.p, n * 3), nn = new Int8Array(b, o + D.nn, n * 4), p = new Float32Array(n * 3), k = D.S / 32767 * s, c = Math.cos(tilt), t = Math.sin(tilt), nr = new Int8Array(n * 4), cl = new Float32Array(n * 3), lk = new Uint8Array(n * 4), kd = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = q[i * 3] * k, y = q[i * 3 + 1] * k, z = q[i * 3 + 2] * k; p[i * 3] = x - move[0]; p[i * 3 + 1] = y * c + z * t - move[1]; p[i * 3 + 2] = z * c - y * t - move[2];
    nr[i * 4] = nn[i * 4]; nr[i * 4 + 1] = nn[i * 4 + 1] * c + nn[i * 4 + 2] * t; nr[i * 4 + 2] = nn[i * 4 + 2] * c - nn[i * 4 + 1] * t;
    const L = mod && mod[0] && mod[0](H.mats[nn[i * 4 + 3]], x / s, y / s, z / s) || col[nn[i * 4 + 3]]; const a = ao ? ao[i] : 255, f = low ? 0.35 + 0.65 * a / 255 : 1; cl[i * 3] = L.c[0] * f; cl[i * 3 + 1] = L.c[1] * f; cl[i * 3 + 2] = L.c[2] * f; lk[i * 4] = L.r; lk[i * 4 + 1] = L.m; lk[i * 4 + 2] = L.v; lk[i * 4 + 3] = a; kd[i * 4] = L.k; kd[i * 4 + 1] = info[0]; kd[i * 4 + 2] = info[1]; kd[i * 4 + 3] = info[2];
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('aLook', new THREE.BufferAttribute(lk, 4, true)); g.setAttribute('aKind', new THREE.BufferAttribute(kd, 4));
  let ix = n > 65535 ? new Uint32Array(b.slice(o + D.ix, o + D.ix + D.i * 4)) : new Uint16Array(b.slice(o + D.ix, o + D.ix + D.i * 2));
  if (pick) ix = ix.filter((_, i) => { const v = ix[i - i % 3]; return pick(H.mats[nn[v * 4 + 3]], v); });
  // (a mod part goes on where this one was: modparts.js)
  if (mod && mod[1]) { const f = D.S / 32767; ix = ix.filter((_, i) => { const v = ix[i - i % 3]; return mod[1](H.mats[nn[v * 4 + 3]], q[v * 3] * f, q[v * 3 + 1] * f, q[v * 3 + 2] * f); }); }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
// a tyre's outside and inside, in the model's metres (a stray corner or two doesn't count)
function tyreSize(H, D) {
  const q = new Int16Array(H.buf, H.base + D.p, D.n * 3), nn = new Int8Array(H.buf, H.base + D.nn, D.n * 4), k = D.S / 32767, r = []; let rim = 0; for (let i = 0; i < D.n; i++) { const m = H.mats[nn[i * 4 + 3]], l = Math.hypot(q[i * 3 + 1], q[i * 3 + 2]) * k; if (m === 'tyre') r.push(l); else if (m === 'rim') rim = Math.max(rim, l); }
  r.sort((a, b) => a - b); return r.length ? [r[Math.floor(r.length * 0.985)], Math.max(rim, r[Math.floor(r.length * 0.08)]), rim] : [0.3, 0.2, 0.2];
}
// (names.finish: how the paint and the accents are finished, 'matte' or 'metal'; gloss as they come)
const BIKE_FINISH = { matte: [0.78, 0, 0], metal: [0.3, 0.72, 1] };
function bikeColours(H, names) { return H.mats.map((m) => { let [c, r, me, v, k] = BLOOK[m] || BLOOK.black; const fi = (c === 'paint' || c === 'accent') && BIKE_FINISH[names.finish]; if (fi) [r, me, v] = fi; _bmC.set(names[c] || (c[0] === '#' ? c : '#888888')); return { c: [_bmC.r, _bmC.g, _bmC.b], r: r * 255, m: me * 255, v: v * 255, k }; }); }

// where on the paint the stripe goes: [height at the back axle, slope, half width, how strong]
const BIKE_LINES = { talaria: [0.07, 0.36, 0.016, 1], varg: [0.62, -0.1, 0.022, 0.9], two: [0.44, 0.04, 0.03, 1], ktm: [0.36, 0.1, 0.03, 1], smc: [0.36, 0.1, 0.03, 1], naked: [0.56, 0.12, 0.012, 0.9], z1000: [0, 0, 0, 0], r3: [0, 0, 0, 0], cbr: [0, 0, 0, 0], scooter: [-0.02, 0, 0.004, 1] };

// put the model together inside `body`. Returns what the rest of the game needs, or null (then the simple bike is built)
function modelBike(body, B, bodyCol, F = NO_FIT) {
  const name = BIKE_MODELS[bikeKey], H = BMODEL.got[name]; if (!H) { const key = bikeKey; if (name) loadBike(key).then(() => bikeArrived(key)); return null; }
  const prop = typeof bikePropMode !== 'undefined' && bikePropMode, G0 = H.lods[prop || quality === 'low' ? 1 : 0], s = B.L / H.L, R = B.R, Mo = typeof modLook === 'function' ? modLook(name, F) : null, accent = F.paint.accent || B.accent, knobby = Object.keys(F.parts).length ? bikeSpec(bikeKey, F).knobby : B.knobby, Rf = B.Rf || R, yF = Rf - R, tilt = Math.asin(clamp(yF / B.L, -0.2, 0.2));
  const low0 = quality === 'low', lod = prop || quality === 'low' ? 1 : 0, shade = bikeShade(H, lod), wear = wearOf(bikeKey), hi = quality === 'ultra' || quality === 'high', art = bikeKey === 'police' ? null : bikeArt(name, bodyCol, accent), col = bikeColours(H, { paint: bodyCol, accent, finish: F.paint.finish, frame: F.paint.frame || B.frame, rim: F.paint.rim || B.rim || (B.knobby ? '#1b1c1f' : '#1a1b1e'), spring: Mo && Mo.spring || F.paint.spring || (B.type === 'gas' ? '#c9b32a' : accent), fork: name === 'naked' ? '#b98a3a' : '#b7bbbf' });
  _bmC.set(accent);
  const U = bikeUniforms({ bHead: 0.4, bStop: 0.5, bDirt: wear.base, bHi: hi ? 1 : 0, bAcc: _bmC.clone(), bLine: new THREE.Vector4(...(art ? [0, 0, 0, 0] : BIKE_LINES[name] || [0, 0, 0, 0])), bKnob: knobby ? 1 : 0, bGroove: knobby || name === 'scooter' ? 0 : 1, bSeat: Mo && Mo.seat ? new THREE.Vector4(_bmC.r, _bmC.g, _bmC.b, s) : new THREE.Vector4() });
  if (art) { U.bDec.value = art; U.bBox.value.set(...BIKE_ART[name]).multiplyScalar(s); }
  U.bLine.value.x *= s; U.bLine.value.z *= s;
  const mat = bikeMaterial(U), matI = bikeMaterial(U); matI.plain = mat.plain = mat; const at = (z, y) => { const c = Math.cos(tilt), t = Math.sin(tilt); return [y * s * c + z * s * t, z * s * c - y * s * t]; };       // (up, along)
  const add = (g, into, move = [0, 0, 0]) => { if (!G0[g]) return null; const m = new THREE.Mesh(bikeGeometry(H, G0[g], col, s, tilt, move, shade[g], undefined, g === 'B' && coil ? (m) => m !== 'spring' : g === 'A' && name === 'two' && !low0 ? (m, v) => !looseLinks(H, lod)[v] : null, Mo && Mo.at(g)), mat); m.castShadow = m.receiveShadow = true; into.add(m); return m; };
  // (the shock's coil is a piece of its own, so it can squash)
  const coil = G0.B && H.mats.includes('spring') ? bikeCoil(H, G0.B, col, s, tilt, shade.B, mat) : null; if (coil) body.add(coil.mesh);
  add('B', body);
  // the steering: everything on it turns about a line a hand's width behind the fork legs
  const [f0, f1] = H.fork.map(([z, y]) => at(z, y)), dy = f0[0] - f1[0], dz = f0[1] - f1[1], dl = Math.hypot(dy, dz), axis = new THREE.Vector3(0, dy / dl, dz / dl), pv = [0, f0[0], f0[1] - 0.05];
  const steer = new THREE.Group(), low = new THREE.Group(); steer.position.set(...pv); body.add(steer); steer.add(low); const bars = add('S', steer, pv); add('L', low, pv);
  // (on risers: everything on the bars goes up with them, and what holds them stretches to meet it)
  const rise = Mo ? Mo.rise * s : 0; if (rise && bars) { const p = bars.geometry.attributes.position, gy = at(H.grip[2], H.grip[1])[0] - pv[1]; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + rise * smooth(gy - 0.09, gy - 0.03, p.getY(i))); }
  const swing = new THREE.Group(), sp = at(0.56, 0.11); swing.position.set(0, sp[0], sp[1]); body.add(swing); add('A', swing, [0, sp[0], sp[1]]);
  const haze = [], edges = [], wk = [], wheels = [0, 1].map((i) => {
    const w = new THREE.Group(), g = i ? 'F' : 'R', k = (i ? Rf : R) / H.r[i], D = G0[g], [ty, bead, edge] = name === 'talaria' ? [[0.272, 0.169, 0.18], [0.26, 0.165, 0.175]][i] : tyreSize(H, D), info = [i + 1, ty * k * 500, bead * k * 500], stray = !i && (name === 'two' || name === 'varg') ? 'alu' : '', geo = bikeGeometry(H, D, col, k, 0, [0, 0, 0], shade[g], info, stray ? (m) => m !== stray : null, Mo && Mo.at(g));
    if (stray) { const m = new THREE.Mesh(bikeGeometry(H, D, col, s, tilt, [0, sp[0], sp[1]], shade[g], undefined, (q) => q === stray), mat); m.castShadow = m.receiveShadow = true; swing.add(m); }      // (part of the swingarm, not of the wheel)
    if (Math.abs(k / s - 1) > 0.02) { const p = geo.attributes.position.array, f = s / k * 0.5 + 0.5; for (let q = 0; q < p.length; q += 3) p[q] *= f; }
    // (knobbly blocks go on top of a street tyre: it makes room for them)
    if (knobby && !B.knobby) { const p = geo.attributes.position.array, q = geo.attributes.aKind.array, b = bead * k; for (let j = 0; j < p.length / 3; j++) if (q[j * 4] === 2) { const l = Math.hypot(p[j * 3 + 1], p[j * 3 + 2]), f = l > b ? (b + (l - b) * 0.84) / l : 1; p[j * 3 + 1] *= f; p[j * 3 + 2] *= f; } }
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; w.add(m);
    if (i) { w.position.set(0, yF - pv[1], B.L - pv[2]); steer.add(w); } else body.add(w);
    const hz = prop ? null : wheelHaze(bead * k * (name === 'talaria' ? 1.1 : B.knobby ? 0.98 : 0.93), 0.05, B.knobby, F.paint.rim || (B.knobby ? '#8b8e92' : B.rim || '#24262a')); haze.push(hz); if (hz) w.add(hz);
    w.userData.home = w.position.clone(); edges[i] = edge * k; wk[i] = k; return w;
  });
  const chain = bikeChain(name, s, at, swing, wheels[0], matI, Mo && Mo.gear ? Mo.gear.col : accent, Mo && Mo.gear ? Mo.gear.k : 1, !!(Mo && Mo.gear)); bikeHoses(name, H, at, steer, low, pv, s, mat, rise / s);
  if (G0.G) { const gm = quality === 'low' ? new THREE.MeshLambertMaterial({ color: '#22303a', transparent: true, opacity: 0.5, side: THREE.DoubleSide }) : shiny(new THREE.MeshStandardMaterial({ color: '#10161b', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.42, side: THREE.DoubleSide, envMapIntensity: 1.3, depthWrite: false })); const m = new THREE.Mesh(bikeGeometry(H, G0.G, col, s, tilt, [0, 0, 0]), gm); m.renderOrder = 3; body.add(m); }
  const g = at(H.grip[2], H.grip[1]), st = H.seat > 0 ? at(0.42, H.seat) : null, pg = at(H.peg[2], H.peg[1]);
  // springs and steering, every frame: wf, wb = how far each wheel is above where it sits at rest; the body is hb up and tipped
  // by a. The fork slides along itself, the back wheel goes round the swingarm's pivot, the coil takes up the difference
  const rake = axis.z / axis.y, arm = Math.hypot(sp[0], sp[1]), arm0 = Math.atan2(sp[0], sp[1]), home = wheels[1].userData.home;
  const pose = (wf, wb, hb, a, ang) => {
    const ca = Math.cos(a), sa = Math.sin(a), dn = (yF + wf - hb - yF * ca + B.L * sa) / (ca - rake * sa), ub = (wb - hb) / ca, ph = Math.asin(clamp((ub - sp[0]) / arm, -1, 1)) + arm0;
    steer.quaternion.setFromAxisAngle(axis, ang); low.position.set(0, dn, rake * dn); wheels[1].position.y = home.y + dn; wheels[1].position.z = home.z + rake * dn;
    swing.rotation.x = ph; wheels[0].position.set(0, ub, sp[1] - sp[0] * Math.sin(ph) - sp[1] * Math.cos(ph)); if (coil) coil.squash(ub);
  };
  return { H, s, at, mat, rim: edges, wk, haze, chain, wheels, steer, low, swing, axis, pose, U, grip: { x: H.grip[0] * s, y: g[0] + rise, z: g[1] }, seat: st ? st[0] : null, peg: { x: H.peg[0] * s, y: pg[0], z: pg[1] }, pivot: pv };
}
// the coil over the shock: its top stays on the frame, and it gets shorter as the back wheel comes up
function bikeCoil(H, D, col, s, tilt, ao, mat) {
  const is = (m) => m === 'spring', g = bikeGeometry(H, D, col, s, tilt, [0, 0, 0], ao, undefined, is), ix = g.index.array, P = g.attributes.position; if (!ix.length) { g.dispose(); return null; }
  let lo = 9, hi = -9; for (const i of ix) { const y = P.getY(i); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  const end = (a, b) => { const v = new THREE.Vector3(); let n = 0; for (const i of ix) { const y = P.getY(i); if (y >= a && y <= b) { v.x += P.getX(i); v.y += y; v.z += P.getZ(i); n++; } } return v.divideScalar(n || 1); }, q = (hi - lo) * 0.3, top = end(hi - q, hi), dir = top.clone().sub(end(lo, lo + q)).normalize(), len = (hi - lo) / Math.max(0.3, dir.y);
  top.addScaledVector(dir, q * 0.5); const m = new THREE.Mesh(g, mat), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), A = new THREE.Matrix4().makeRotationFromQuaternion(Q).setPosition(top), Ai = A.clone().invert(), Z = new THREE.Matrix4();
  m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
  return { mesh: m, squash: (u) => { m.matrix.copy(A).multiply(Z.makeScale(1, clamp(1 - u * 0.55 / len, 0.55, 1.25), 1)).multiply(Ai); m.matrixWorldNeedsUpdate = true; } };
}
// lamps: the bike has no headlight on; the tail lamp is brighter after dark and in bad weather, and while you brake
function bikeLamps(r, braking, dt = 0) {
  if (r.detailed) bikeWear(r, dt);
  const U = r.detailed && r.detailed.U; if (!U) return; const n = Math.max(DAY.lit || 0, WX.rain * 0.8, WX.fog * 0.8), on = r.rider.visible;
  U.bHead.value = 0; U.bStop.value = braking ? 3.2 : on ? 0.35 + 1.1 * n : 0.02;
}
// the motocross helmet, in your colours
function modelHelmet(shellCol, trimCol) {
  const H = BMODEL.got.helmet; if (!H) return null;
  { const c = new THREE.Color(shellCol), l = Math.max(c.r, c.g, c.b); if (l > 0.55) shellCol = '#' + c.multiplyScalar(0.55 / l).getHexString(); }      // (bright white burns out in low sun)
  const col = bikeColours(H, { paint: shellCol, accent: trimCol }), U = bikeUniforms({ bAcc: new THREE.Color(trimCol), bLine: new THREE.Vector4(0.045, 0.12, 0.014, 1) });
  const m = new THREE.Mesh(bikeGeometry(H, H.lods[quality === 'low' ? 1 : 0].B, col, 1.1, 0, [0, 0, 0]), bikeMaterial(U)); m.castShadow = true; return m;
}

// the street helmet: a full-face shell (one smooth surface, chin bar and all) with a visor let into it, its seal, a vent
// and a stripe. r(a, b) is how far out the shell is, looking a round (0 = straight ahead) and b up.
function fullFaceHelmet(shellCol, trimCol) {
  const low = quality === 'low', NA = low ? 36 : 72, NB = low ? 24 : 48, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const R = (a, b) => {
    const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), n = 2.35, dx = Math.abs(sa * cb) / 0.128, dy = Math.abs(sb) / (sb > 0 ? 0.146 : 0.152), dz = Math.abs(ca * cb) / (ca > 0 ? 0.142 : 0.156);
    let r = 1 / Math.pow(Math.pow(dx, n) + Math.pow(dy, n) + Math.pow(dz, n), 1 / n);
    const f = Math.exp(-a * a * 1.7); r += 0.04 * f * ss(0.05, -0.5, b) * ss(-1.25, -0.75, b); r += 0.006 * Math.exp(-(a * a) * 9) * ss(0.5, 0.9, b); r += 0.014 * ss(2.2, 3.0, Math.abs(a)) * Math.exp(-Math.pow((b - 0.15) * 2.4, 2)); return r;
  };
  // the eye port: 1 inside, 0 outside
  const port = (a, b) => { const w = 1.12, t = 0.42 + 0.05 * Math.cos(a), m = -0.3 - 0.1 * Math.cos(a * 1.3); const e = Math.max(Math.abs(a) / w, 0); if (e >= 1) return 0; const k = Math.sqrt(1 - Math.pow(e, 5)), c = (t + m) / 2, h = (t - m) / 2 * k; return Math.abs(b - c) < h ? 1 - Math.abs(b - c) / h : 0; };
  const grid = (a0, a1, b0, b1, na, nb, off, keep) => {
    const P = [], I = []; for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const a = a0 + (a1 - a0) * i / na, b = b0 + (b1 - b0) * j / nb, r = R(a, b) + off(a, b), cb = Math.cos(b); P.push(Math.sin(a) * cb * r, Math.sin(b) * r, Math.cos(a) * cb * r); }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const q = j * (na + 1) + i, a = a0 + (a1 - a0) * (i + 0.5) / na, b = b0 + (b1 - b0) * (j + 0.5) / nb; if (keep && !keep(a, b)) continue; I.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const G = new THREE.Group(), pm = (c, r, m, v) => { const o = low ? new THREE.MeshLambertMaterial({ color: c }) : new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, clearcoat: v, clearcoatRoughness: 0.05 }); o.side = THREE.DoubleSide; return shiny(o); };
  const put = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; G.add(o); return o; };
  const paint = pm(shellCol, 0.32, 0.05, 1), trim = pm(trimCol, 0.35, 0.05, 1), blk = pm('#101113', 0.6, 0, 0.1), vis = pm('#0b0e12', 0.04, 0.35, 1);
  put(grid(-Math.PI, Math.PI, -1.12, Math.PI / 2, NA, NB, (a, b) => -0.007 * ss(0, 0.12, port(a, b))), paint);
  put(grid(-1.13, 1.13, -0.46, 0.5, low ? 30 : 72, low ? 14 : 40, (a, b) => 0.0012, (a, b) => port(a, b) > 0), blk);          // the seal round the port
  put(grid(-1.1, 1.1, -0.44, 0.48, low ? 30 : 72, low ? 14 : 40, (a, b) => 0.0035 + 0.003 * ss(0, 0.5, port(a, b)), (a, b) => port(a, b) > 0.1), vis);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.012, 20), blk); p.rotation.z = Math.PI / 2; p.position.set(s * 0.129, 0.012, 0.028); G.add(p); }      // the visor's pivots
  put(grid(-0.2, 0.2, -0.78, -0.66, 10, 4, () => 0.002), blk);                                                                      // chin vent
  put(grid(-0.13, 0.13, 0.98, 1.09, 8, 4, () => 0.003), blk);                                                                      // brow vent
  for (const s of [-1, 1]) put(grid(s * 1.35, s * 2.75, 0.02, 0.2, 24, 4, () => 0.0012, (a, b) => b > 0.02 + (Math.abs(a) - 1.35) * 0.05), trim);
  { const ring = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = R(a > Math.PI ? a - TAU : a, -1.1); ring.push(V3(Math.sin(a) * Math.cos(1.1) * r, -Math.sin(1.1) * r, Math.cos(a) * Math.cos(1.1) * r)); } put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring), 60, 0.009, 8), blk); }
  return G;
}
