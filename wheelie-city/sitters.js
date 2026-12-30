// Wheelie City — the people in cars and buses, with real faces.
// They are the same detailed people as on the pavements (folk.js), sat down once and kept that way:
//   behind the wheel   each one's seated shape, hands on the wheel, drawn in batches with the cars (cars.js), so a street
//                      full of drivers costs no more than the plain figure did. Everyone wears their own shirt.
//   on the bus         a sheet of pictures of each of them from twelve sides (SIT.sheet), which the windows' shader
//                      (cabins.js) puts in the seats
// One person is prepared per frame, once the street people are loaded; until then the simple shapes stand in.
'use strict';
const SIT_ANGLES = 12, SIT_MAX = 8, SIT_X = 0.78, SIT_Y0 = 0.5, SIT_Y1 = 1.44;          // (a picture is this wide, and from this high to this high above the floor)
const SIT = { who: [], rt: null, mats: new Map(), pmat: null, q: '', cam: null, sheet: { value: null }, n: { value: 0 }, size: { value: new THREE.Vector2(1, 1) } };

function sitStep() {
  if (!FOLK.ok || renderer.capabilities.isWebGL2 === false) return;
  if (SIT.q !== quality) { SIT.q = quality; for (const m of SIT.mats.values()) m.dispose(); SIT.mats.clear(); if (SIT.rt) SIT.rt.dispose(); SIT.rt = null; SIT.n.value = 0; SIT.shot = 0; }
  if (SIT.shot < SIT.who.length) { sitPictures(SIT.shot++); if (SIT.shot >= Math.min(SIT_MAX, 5)) SIT.n.value = SIT.shot; return; }
  if (SIT.who.length >= SIT_MAX) return;
  // the next grown-up who's here, men and women in turn
  const sex = SIT.who.length % 2 ? 'f' : 'm', free = FOLK.order.map((id) => FOLK.who[id]).filter((W) => W.loaded && ['street', 'office', 'worker'].includes(W.role) && !SIT.who.some((s) => s.W === W));
  const W = free.find((w) => w.H.sex === sex) || (FOLK.all ? free[0] : null); if (W) SIT.who.push(sitDown(W));
}
// one person's shape, sat down: at the wheel (drive) and with nothing to do (ride). The head is where the seats expect it
function sitDown(W) {
  const m = folkMake([[W, 'all', {}]], { seed: 0.3, near: true }), at = (n) => m.root.getObjectByName(n), head = at('Head'), P = W.at.position.array, N = W.D.nor, si = W.D.si, sw = W.D.sw, count = P.length / 3, out = { W, drive: null, ride: null };
  personPlay(m, 'Sitting_Idle_Loop', 0); m.mixer.update(0.4); m.root.updateMatrixWorld(true);
  const put = (x, y, z) => { const h = head.getWorldPosition(new THREE.Vector3()); m.root.position.x += x - h.x; m.root.position.y += y - h.y; m.root.position.z += z - h.z; m.root.updateMatrixWorld(true); };
  const freeze = () => {
    const pos = new Float32Array(P.length), nor = new Int8Array(count * 4), part = new Uint8Array(count), M = W.inv.map((inv, i) => m.folk.bones[i].matrixWorld.clone().multiply(inv).elements);
    for (let v = 0; v < count; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = N[v * 4], b = N[v * 4 + 1], c = N[v * 4 + 2]; let X = 0, Y = 0, Z = 0, A = 0, B = 0, C_ = 0, s = 0;
      for (let k = 0; k < 4; k++) { const w = sw[v * 4 + k]; if (!w) continue; const e = M[si[v * 4 + k]]; s += w; X += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); Y += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); Z += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); A += w * (e[0] * a + e[4] * b + e[8] * c); B += w * (e[1] * a + e[5] * b + e[9] * c); C_ += w * (e[2] * a + e[6] * b + e[10] * c); }
      s = s || 1; pos[v * 3] = X / s; pos[v * 3 + 1] = Y / s; pos[v * 3 + 2] = Z / s; const l = 127 / (Math.hypot(A, B, C_) || 1); nor[v * 4] = A * l; nor[v * 4 + 1] = B * l; nor[v * 4 + 2] = C_ * l; part[v] = N[v * 4 + 3];
    }
    return { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), aPart: new THREE.BufferAttribute(part, 1), uv: W.at.uv };
  };
  put(0, 1.16, 0); out.ride = freeze(); put(0, 1.2, -0.33);
  ['l', 'r'].forEach((s, i) => { const k = i ? -1 : 1; twoBoneIK(at('upperarm_' + s), at('lowerarm_' + s), at('hand_' + s), new THREE.Vector3(k * 0.17, 0.92, 0.13), new THREE.Vector3(k * 0.5, 0.55, -0.15)); });
  m.root.updateMatrixWorld(true); out.drive = freeze(); m.mixer.stopAllAction(); folkDrop(m); return out;
}
function sitGeo(s, pose, lod, hair) {
  const L = s.W.H.lods[lod], g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(s[pose])) g.setAttribute(k, a);
  g.setIndex(new THREE.BufferAttribute(hair ? s.W.D.ix.subarray(L[2], L[2] + L[3]) : s.W.D.ix.subarray(L[0], L[0] + L[1]), 1)); return g;
}
// what they're made of: the street people's own material, standing still; iA is the shirt's colour and how low the car's floor is
function sitMat(s, hair) {
  const key = s.W.H.id + (hair ? 'h' : ''); let m = SIT.mats.get(key); if (m) return m;
  m = folkMat(s.W, {}, hair); m.skinning = false; const make = m.onBeforeCompile, id = m.customProgramCacheKey();
  m.onBeforeCompile = (sh) => {
    make(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA; varying vec4 vTopC;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vTopC = vec4( iA.rgb * 0.85, 1.0 ); transformed.y = max( transformed.y, iA.w );');
    sh.fragmentShader = sh.fragmentShader.replace('uniform vec4 fTop, fLegs', 'varying vec4 vTopC; uniform vec4 fLegs').replace(/\bfTop\b/g, 'vTopC').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 0.75; reflectedLight.indirectSpecular *= 0.3;');
  };
  m.customProgramCacheKey = () => id + 'sit'; SIT.mats.set(key, m); return m;
}
// somebody for this car (always the same one), as detailed as it's worth
function sitDriver(seed, lod, d, m, v) {
  const i = Math.floor((seed * 53.7) % 1 * SIT.who.length), s = SIT.who[i], l = lod ? 2 : d < 7 && quality !== 'low' ? 0 : 1;
  putCar(carBatch(`sit${i}|${l}`, () => sitGeo(s, 'drive', l), sitMat(s), false), m, v); if (s.W.tex.h && s.W.H.lods[l][3] && l < 2) putCar(carBatch(`sit${i}h|${l}`, () => sitGeo(s, 'drive', l, true), sitMat(s, true), false), m, v);
}

// ---------------------------------------------------------------- the pictures for the bus windows
function sitPictures(i) {
  const s = SIT.who[i], w = quality === 'ultra' ? 160 : quality === 'high' ? 128 : 80, h = Math.round(w * 1.2), R = renderer;
  if (!SIT.rt) { SIT.rt = new THREE.WebGLRenderTarget(w * SIT_ANGLES, h * SIT_MAX, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); SIT.sheet.value = SIT.rt.texture; SIT.size.value.set(w, h); }
  if (!SIT.cam) SIT.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  if (!SIT.pmat) SIT.pmat = new THREE.ShaderMaterial({ uniforms: { tx: { value: null }, side: { value: 0 }, cut: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: `uniform float side; varying vec2 vU; varying vec3 vN; void main() { float c = cos( side ), s = sin( side ); vU = uv; vN = normal; gl_Position = vec4( ( position.x * c - position.z * s ) / ${(SIT_X / 2).toFixed(3)}, ( position.y - ${SIT_Y0.toFixed(2)} ) / ${((SIT_Y1 - SIT_Y0) / 2).toFixed(3)} - 1.0, -0.6 * ( position.x * s + position.z * c ), 1.0 ); }`,
    fragmentShader: 'uniform sampler2D tx; uniform float cut; varying vec2 vU; varying vec3 vN; void main() { vec4 t = texture2D( tx, vU ); if ( cut > 0.0 && t.a < cut ) discard; vec3 n = normalize( vN ); gl_FragColor = vec4( sqrt( pow( t.rgb, vec3( 2.2 ) ) * ( 0.72 + 0.36 * n.y + 0.1 * abs( n.x ) ) ), 1.0 ); }' });
  const mat = SIT.pmat, U = mat.uniforms, sc = new THREE.Scene(), body = new THREE.Mesh(sitGeo(s, 'ride', 0), mat), parts = [body]; sc.autoUpdate = false; if (s.W.tex.h) parts.push(new THREE.Mesh(sitGeo(s, 'ride', 0, true), mat)); for (const q of parts) q.frustumCulled = false;
  const was = [R.getRenderTarget(), R.autoClear, R.skipUnready, R.shadowMap.autoUpdate, R.getClearAlpha()], col = R.getClearColor(new THREE.Color()), rt = SIT.rt;
  R.skipUnready = false; R.shadowMap.autoUpdate = false; rt.scissorTest = true;
  try {
    R.setClearColor(0, 0);          // (each picture wipes its own place: from inside render(), where the depth is the right way round, depth.js)
    for (let k = 0; k < SIT_ANGLES; k++) { rt.viewport.set(k * w, i * h, w, h); rt.scissor.set(k * w, i * h, w, h); R.setRenderTarget(rt); for (const [j, q] of parts.entries()) { sc.children = [q]; R.autoClear = !j; U.tx.value = j ? s.W.tex.h : s.W.tex.c; U.cut.value = j ? 0.42 : 0; U.side.value = k / SIT_ANGLES * TAU; mat.uniformsNeedUpdate = true; R.render(sc, SIT.cam); } }
  } finally { rt.scissorTest = false; R.setClearColor(col, was[4]); R.setRenderTarget(was[0]); R.autoClear = was[1]; R.skipUnready = was[2]; R.shadowMap.autoUpdate = was[3]; for (const q of parts) q.geometry.dispose(); }
}
