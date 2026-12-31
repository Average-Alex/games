// Wheelie City — real people. Bodies, clothes, faces and most movements come from the Microsoft Rocketbox avatar library
// (MIT licence), made small by tools/build_people.mjs. Everyone shares one skeleton layout, with the bone names the
// rest of the game uses, so any movement works on anyone. If the files can't load, people.js's older bodies are used.
'use strict';

const FOLK = { ok: false, dir: 'wheelie-city/assets/people/rb/', who: {}, order: [], clips: {}, used: {}, look: null, moves: null };
const FOLK_OLD = new Set(['m004', 'm009', 'f015', 'm010', 'm012', 'm106']), FOLK_LEAD = ['m014', 'f001', 'm019', 'f005', 'm007', 'f014', 'm006', 'f018', 'm027', 'f022', 'm011', 'f006', 'm024', 'f019', 'cm001', 'cf001'];
const FOLK_COPS = ['m171', 'f170', 'm176'], FOLK_PLAIN = new Set(['f202', 'm102', 'm107', 'm008', 'm016', 'f014', 'f015', 'm004', 'm022', 'm023', 'f152', 'm152', 'm108', 'f101', 'm204', 'f201', 'm300']);     // (their clothes stay as they are)
const FOLK_BARE = new Set(['f002', 'f011', 'f018', 'f022']);          // (bare legs or tights: only the top changes colour)
const FOLK_TOPS = ['#2f3e58', '#7a2a30', '#d8d4ca', '#2b2c30', '#4a5a3c', '#a8803c', '#5a4668', '#3a6a74', '#9a5434', '#80868c', '#b87888', '#c8c4bc', '#3c5a80', '#6c4a34', '#8a9a88', '#c4552d', '#e0b23c', '#2f7d5b', '#7b3f8c', '#d86a7a', '#f1efe8', '#1d5fa8', '#5a1f2c'];
const FOLK_LEGS = ['#28344c', '#34445c', '#3c3c40', '#1e2024', '#5c4e40', '#7c7668', '#566474', '#a89c84', '#6a2f34', '#2f4a3c', '#8a8f96', '#c9bfa8'], FOLK_SHOES = ['#d8d8d4', '#24242a', '#5c4028', '#34343a', '#8a8a8a'];
const FOLK_HAIR = ['#1c1410', '#2c1e16', '#4a3220', '#6c4a2c', '#8a6a40', '#0f0d0c', '#5a2a1c', '#b08a54', '#7f7f80'];
// how many different people each setting loads
const folkCount = () => ({ low: 12, med: 20, high: 32, ultra: 99 }[quality] || 32);

async function folkFile(name) {
  const r = await fetch(FOLK.dir + name + (name === 'moves.bin' ? '?v=3' : '?v=1')); if (!r.ok) throw new Error(name + ' ' + r.status);
  let ab = await r.arrayBuffer(); const u = new Uint8Array(ab);
  if (u[0] === 0x1f && u[1] === 0x8b) ab = await new Response(new Blob([ab]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(ab).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))), T = { Int16Array, Int8Array, Uint16Array, Uint8Array, Float32Array }, D = {};
  for (const [k, [t, at, len]] of Object.entries(H.data)) D[k] = new T[t](ab, 4 + n + at, len);
  return [H, D];
}
async function folkTex(name, srgb) {
  const r = await fetch(FOLK.dir + name + '.webp?v=1'); if (!r.ok) throw new Error(name + ' ' + r.status);
  const b = await r.blob(), o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let im = await createImageBitmap(b, o);
  if (quality === 'low' || quality === 'med') { const s = await createImageBitmap(im, { ...o, resizeWidth: im.width >> 1, resizeHeight: im.height >> 1, resizeQuality: 'high' }); im.close(); im = s; }
  const t = new THREE.Texture(im); t.flipY = false; t.premultiplyAlpha = false; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = quality === 'low' ? 1 : 4; t.needsUpdate = true; return t;
}
// one person's files, once
function folkLoad(id) {
  const W = FOLK.who[id]; if (!W) return Promise.reject(new Error('nobody called ' + id)); if (W.promise) return W.promise;
  return (W.promise = (async () => {
    const [H, D] = await folkFile(id + '.bin'); const [c, n, m, h] = await Promise.all([folkTex(id + '_c', true), folkTex(id + '_n'), folkTex(id + '_m'), H.clear ? folkTex(id + '_h', true) : null]);
    // (normals are four numbers: the fourth is which part of them it is: 0 top and hands, 1 head, 2 hat or belt, 3 trousers, 4 shoes)
    const at = { position: new THREE.BufferAttribute(Float32Array.from(D.pos, (x) => x / 1e4), 3), normal: new THREE.BufferAttribute(D.nor, 4, true), aPart: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(D.nor, 4), 1, 3, false),
      uv: new THREE.BufferAttribute(D.uv, 2, true), skinIndex: new THREE.BufferAttribute(D.si, 4), skinWeight: new THREE.BufferAttribute(D.sw, 4, true) };
    { const c = H.lods[0], P = at.position.array, hy = H.tall - 0.13, seen = new Set(); for (let i = c[2]; i < c[2] + c[3]; i++) seen.add(D.ix[i]);
      for (const v of seen) { const x = P[v * 3], y = P[v * 3 + 1] - hy, z = P[v * 3 + 2] - 0.01, l = Math.hypot(x, y, z) || 1; [x, y, z].forEach((k, q) => { D.nor[v * 4 + q] = Math.round(k / l * 127); }); } }
    Object.assign(W, { H, D, at, tex: { c, n, m, h }, geo: {}, tall: H.tall, hip: H.hip, inv: null });
    W.loaded = true; return W;
  })());
}
// the shape at one level of detail. what: 'all', 'hair', or just the 'head', 'top' or 'legs' (your own look mixes them)
function folkGeo(W, l, what) {
  const k = what + l; if (W.geo[k]) return W.geo[k];
  const L = W.H.lods[l], g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(W.at)) g.setAttribute(n, a);
  let ix = what === 'hair' ? W.D.ix.subarray(L[2], L[2] + L[3]) : W.D.ix.subarray(L[0], L[0] + L[1]);
  if (what === 'head' || what === 'top' || what === 'legs') {
    const P = W.D.nor, out = [], ok = what === 'head' ? (p) => p === 1 : what === 'top' ? (p) => p === 0 : (p) => p >= 3; for (let t = 0; t < ix.length; t += 3) if (ok(P[ix[t] * 4 + 3])) out.push(ix[t], ix[t + 1], ix[t + 2]); ix = Uint16Array.from(out);
  }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
  return (W.geo[k] = g);
}

// ---------------------------------------------------------------- what they're made of
// paint: { top, legs, shoes, hair: colour or nothing, skin: [r, g, b] times }. New colours keep the picture's folds and seams.
// build: how much heavier (or lighter) round the middle, in metres. gear: { sleeve: colour, glove: colour, knee: 1 } for the rider
const _folkC = new THREE.Color();
// where a few joints are as the body was modelled: [waist height, shoulder out, knee height, knee out], and the plane across the wrist
function folkBind(W) {
  if (W.bind) return W.bind; const N = FOLK.moves.H.bones, par = FOLK.moves.H.parents, q = [], p = []; W.H.bones.forEach((b, i) => { const r = new THREE.Quaternion(b[3], b[4], b[5], b[6]), v = new THREE.Vector3(b[0], b[1], b[2]); if (par[i] < 0) { q[i] = r; p[i] = v; } else { p[i] = v.applyQuaternion(q[par[i]]).add(p[par[i]]); q[i] = q[par[i]].clone().multiply(r); } });
  const at = (n) => p[N.indexOf(n)], w = at('wrist_l'), a = w.clone().sub(at('lowerarm_l')).normalize(), k = at('calf_l');
  return (W.bind = { waist: at('pelvis').y + 0.1, wrist: new THREE.Vector4(a.x, a.y, a.z, a.dot(w)), knee: new THREE.Vector3(k.x, k.y, k.z) });
}
function folkMat(W, paint = {}, hair) {
  const lin = (h) => { if (!h) return new THREE.Vector4(0, 0, 0, 0); _folkC.set(h).convertSRGBToLinear(); const k = 0.8 - 0.14 * Math.min(_folkC.r, _folkC.g, _folkC.b); return new THREE.Vector4(_folkC.r * k, _folkC.g * k, _folkC.b * k, 1); };      // (cloth never gives back all the light)
  const low = quality === 'low', m = new THREE.MeshStandardMaterial({ map: hair ? W.tex.h : W.tex.c, normalMap: hair || low ? null : W.tex.n, roughness: hair ? 0.55 : 0.85, metalness: 0, side: hair ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: hair ? 0.25 : 0.7 });
  m.skinning = true; if (hair) { m.alphaTest = 0.42; if (!low) m.alphaToCoverage = true; }
  const A = (FOLK.look[W.H.id] || { avg: [0.4, 0.4, 0.4, 0.2] }).avg.map((x) => Math.max(0.02, Math.pow(x, 2.1)));
  const U = { fTop: { value: lin(paint.top) }, fLegs: { value: lin(paint.legs) }, fShoe: { value: lin(paint.shoes) }, fHair: { value: lin(paint.hair) }, fAvg: { value: new THREE.Vector4(...A) }, fSkin: { value: new THREE.Vector3(...(paint.skin || [1, 1, 1])) }, fMask: { value: W.tex.m } };
  const J = folkBind(W), E = paint.gear || {}; Object.assign(U, { fBuild: { value: new THREE.Vector2(paint.build || 0, J.waist) }, fWrist: { value: J.wrist }, fKnee: { value: J.knee }, fSleeve: { value: lin(E.sleeve) }, fGlove: { value: lin(E.glove) }, fPad: { value: E.knee || 0 } });
  m.userData.folk = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; varying float vPart; varying vec3 vBind; varying float vArm; uniform vec2 fBuild;\nfloat fLimb(float i) { return i > 31.5 ? step(i, 44.5) : step(13.5, i) * step(i, 26.5); }').replace('#include <begin_vertex>', `#include <begin_vertex>
      vPart = aPart; vBind = position; vArm = 0.;
      #ifdef USE_SKINNING
      vArm = dot(skinWeight, vec4(fLimb(skinIndex.x), fLimb(skinIndex.y), fLimb(skinIndex.z), fLimb(skinIndex.w)));
      #endif
      { float b = (position.y - fBuild.y) / .2, o = step(aPart, .5) + step(2.5, aPart) * step(aPart, 3.5); transformed += normal * vec3(.8, .2, 1.) * fBuild.x * o * exp(-b * b) * smoothstep(.2, 0., vArm); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vPart; uniform vec4 fTop, fLegs, fShoe, fHair, fAvg; uniform vec3 fSkin; uniform sampler2D fMask; float fRough, fSk = 0., fCl = 0.;
      varying vec3 vBind; varying float vArm; uniform vec4 fWrist, fSleeve, fGlove; uniform vec3 fKnee; uniform float fPad;
      float fH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 fDye(vec3 c, vec4 k, float avg, float m) { float l = dot(c, vec3(.3, .59, .11)) / avg; return mix(c, k.rgb * clamp(l, .12, 2.4), m * k.a); }`)
      .replace('#include <map_fragment>', hair ? `#include <map_fragment>
      diffuseColor.rgb = fDye(diffuseColor.rgb, fHair, fAvg.w, 1.); fRough = .82;` : `#include <map_fragment>
      { vec3 k = texture2D(fMask, vUv).rgb, c = diffuseColor.rgb; float head = step(.5, vPart) * step(vPart, 1.5), extra = step(1.5, vPart) * step(vPart, 2.5), body = 1. - head - extra;
        float skin = body * clamp(1. - k.r - k.g - k.b, 0., 1.) + head * clamp(1. - k.r - k.g, 0., 1.);
        c = fDye(c, fTop, fAvg.x, body * k.r); c = fDye(c, fLegs, fAvg.y, body * k.g); c = fDye(c, fShoe, fAvg.z, body * k.b); c = fDye(c, fHair, fAvg.w, head * k.r);
        c = mix(c, c * fSkin, skin); diffuseColor.rgb = c;
        fRough = mix(.88, .52, skin); fRough = mix(fRough, .62, body * k.b); fRough = mix(fRough, .74, head * k.r); fRough = mix(fRough, .16, head * k.g); fRough = mix(fRough, .55, extra);
        fSk = skin * (1. - step(.5, k.g * head)); fCl = body * (1. - skin) * (1. - k.b);
        // the rider's: sleeves in a second colour with piping, gloves, and ribbed panels over the knees
        vec3 b = vec3(abs(vBind.x), vBind.yz);
        if (fSleeve.a + fGlove.a + fPad > 0. && body > .5) {
          float top = step(vPart, .5), shade = dot(diffuseColor.rgb, vec3(.3, .59, .11)) / max(.02, dot(fTop.rgb, vec3(.3, .59, .11))), h = dot(b, fWrist.xyz) - fWrist.w;
          float sl = top * fSleeve.a * smoothstep(.55, .58, vArm) * k.r, pipe = top * fSleeve.a * k.r * smoothstep(.46, .49, vArm) * smoothstep(.58, .55, vArm);
          diffuseColor.rgb = mix(diffuseColor.rgb, fSleeve.rgb * clamp(shade, .3, 1.7), sl); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .05, .03), pipe * .85);
          float gl = top * fGlove.a * smoothstep(-.045, -.042, h), cuff = gl * smoothstep(-.005, -.008, h), rib = smoothstep(.35, .5, abs(fract(h * 90.) - .5));
          if (gl > 0.) { vec3 g = fGlove.rgb * (.75 + .5 * clamp(dot(texture2D(map, vUv).rgb, vec3(.33)) * 1.6, 0., 1.)) * mix(1., .6 + .5 * rib, cuff); g = mix(g, vec3(.5, .5, .48), smoothstep(.062, .064, h) * smoothstep(.076, .074, h) * .8); diffuseColor.rgb = mix(diffuseColor.rgb, g, gl); fSk *= 1. - gl; fCl = mix(fCl, 1., gl); fRough = mix(fRough, .72, gl); }
          vec2 kn = vec2(b.x - fKnee.x, vBind.y - fKnee.y - .01); float pad = step(2.5, vPart) * step(vPart, 3.5) * fPad * step(fKnee.z - .01, vBind.z) * smoothstep(1., .96, max(abs(kn.x) / .085, abs(kn.y) / .13));
          float seam = pad * smoothstep(.88, .92, max(abs(kn.x) / .085, abs(kn.y) / .13)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (1.5 + .7 * smoothstep(.3, .5, abs(fract(kn.y * 45.) - .5))) + .006, pad * (1. - seam)); diffuseColor.rgb *= 1. - seam * .6;
        }
        #ifndef FOLK_LOW
        // up close: threads in the cloth (a diagonal in trousers, a knit in tops) and pores in the skin, gone before they can shimmer
        { vec2 w = vUv * vec2(2., 1.) * (step(2.5, vPart) > .5 ? 430. : 330.), f = fwidth(w); float near = 1. - smoothstep(.18, .5, max(f.x, f.y));
          if (near > 0.) { float th = step(2.5, vPart) > .5 ? sin((w.x + w.y) * 6.283) * .6 + sin(w.y * 12.566) * .2 : sin(w.x * 6.283) * sin(w.y * 6.283 + step(.5, fract(w.x * .5)) * 3.1416);
            diffuseColor.rgb *= 1. + near * (fCl * th * .11 + fSk * (fH(floor(vUv * 1500.)) - .5) * .07); fRough += near * (fCl * th * .05 + fSk * (fH(floor(vUv * 900.)) - .5) * .12); } }
        #endif
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;');
    // light goes a little way into skin and comes out redder where it turns from the sun; cloth has a soft edge against the sky
    if (!low && !hair) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void folkDirect(const in IncidentLight l, const in GeometricContext g, const in PhysicalMaterial m, inout ReflectedLight r) { RE_Direct_Physical(l, g, m, r); float nl = dot(g.normal, l.direction); r.directDiffuse += l.color * m.diffuseColor * vec3(.17, .055, .03) * fSk * smoothstep(-.32, .06, nl) * smoothstep(.55, .06, nl); }
      #undef RE_Direct
      #define RE_Direct folkDirect`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float e = 1. - clamp(dot(geometry.normal, geometry.viewDir), 0., 1.); reflectedLight.indirectDiffuse *= 1. + (fCl * .8 + fSk * .3) * e * e * e; }`);
    if (low) sh.fragmentShader = '#define FOLK_LOW\n' + sh.fragmentShader;
    // (Ultra: cloth and skin in full sun stay just under what the bloom picks up, or a pale shirt glows like a lamp)
    if (GFX.on) sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', '{ float q = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (q > .7) outgoingLight *= (.7 + .36 * (1. - exp((.7 - q) / .36))) / q; }\n\tgl_FragColor = vec4( outgoingLight, diffuseColor.a );');
    // (strands of hair are flat cards: both sides are lit as part of the whole head)
    if (hair) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), geometryNormal = normal;');
  };
  m.customProgramCacheKey = () => 'folk5' + (hair ? 'h' : 'b') + (GFX.on ? 'u' : '') + (low ? 'l' : '');
  return m;
}

// ---------------------------------------------------------------- movements
function folkClip(c, hip) {
  const key = hip.toFixed(3); c.made = c.made || {}; if (c.made[key]) return c.made[key];
  const M = FOLK.moves, q = M.D[c.key + 'q'], p = M.D[c.key + 'p'], n = c.n, B = M.H.moving.length;
  if (!c.times) { c.times = new Float32Array(n); for (let i = 0; i < n; i++) c.times[i] = c.dur * i / (n - 1); c.q = []; for (let b = 0; b < B; b++) { const o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = q[b * n * 4 + i] / 32767; c.q.push(o); } }
  const tr = c.q.map((v, b) => new THREE.QuaternionKeyframeTrack(M.H.bones[M.H.moving[b]] + '.quaternion', c.times, v));
  tr.push(new THREE.VectorKeyframeTrack('pelvis.position', c.times, Float32Array.from(p, (x) => x / 16000 * hip)));
  return (c.made[key] = new THREE.AnimationClip(c.name, c.dur, tr));
}
const FOLK_ONCE = new Set(['Punch_Jab', 'Punch_Cross', 'Sword_Attack', 'Pistol_Shoot', 'Hit_Chest', 'Hit_Head', 'Death01', 'Interact', 'Roll']);
// every movement by name, made the first time it's asked for; 'Walk_Loop~2' is another way of walking
function folkActions(mixer, sex, hip) {
  const out = {}, vars = {};
  for (const c of FOLK.moves.H.clips) {
    if (c.sex !== sex) continue; const k = c.variant ? c.name + '~' + c.variant : c.name; (vars[c.name] = vars[c.name] || []).push(k); let a = null;
    Object.defineProperty(out, k, { enumerable: true, get() { if (!a) { a = mixer.clipAction(folkClip(c, hip)); if (FOLK_ONCE.has(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } } return a; } });
  }
  return [out, vars];
}

// ---------------------------------------------------------------- one person
// parts: [[who, 'all' | 'head' | 'top' | 'legs', paint]]; the first one's skeleton is used
function folkMake(parts, opt = {}) {
  const W0 = parts[0][0], names = FOLK.moves.H.bones, par = FOLK.moves.H.parents, root = new THREE.Group(), bones = W0.H.bones.map((b, i) => { const o = new THREE.Bone(); o.name = names[i]; o.position.set(b[0], b[1], b[2]); o.quaternion.set(b[3], b[4], b[5], b[6]); return o; });
  bones.forEach((b, i) => (par[i] < 0 ? root : bones[par[i]]).add(b)); root.updateMatrixWorld(true);
  if (!W0.inv) W0.inv = bones.map((b) => b.matrixWorld.clone().invert());
  const sk = new THREE.Skeleton(bones, W0.inv); boneSaver(sk, bones); const meshes = [], id4 = new THREE.Matrix4();
  for (const [W, what, paint] of parts) for (const hair of what === 'all' || what === 'head' ? [0, 1] : [0]) {
    if (hair && (!W.tex.h || opt.noHair)) continue;
    const kind = hair ? 'hair' : what, m = new THREE.SkinnedMesh(folkGeo(W, 0, kind), folkMat(W, paint, hair)); m.name = 'folk_' + kind; m.bind(sk, id4); m.castShadow = !hair && quality !== 'low'; m.receiveShadow = quality !== 'low'; m.userData.lod = [W, kind, 0]; root.add(m); meshes.push(m);
  }
  // held things hang off 'hand_l' and 'hand_r', which point the way the older bodies' hands did
  const grip = FOLK.moves.H.grip[W0.H.sex]; ['l', 'r'].forEach((s, i) => { const h = new THREE.Object3D(); h.name = 'hand_' + s; h.quaternion.fromArray(grip[i]); bones[names.indexOf('wrist_' + s)].add(h); });
  const mixer = new THREE.AnimationMixer(root), [actions, vars] = folkActions(mixer, W0.H.sex, W0.hip), seed = opt.seed ?? Math.random();
  const model = { root, mixer, actions, cur: null, folk: { W: W0, meshes, vars, seed, bones, names, blink: 1 + seed * 4, gaze: 0, talk: 0, t: seed * 50, lod: 0, near: !!opt.near } };
  const upd = mixer.update; mixer.update = function (d) { d = folkRest(model, d); if (d < 0) return mixer; upd.call(mixer, d); folkAlive(model, d); return mixer; };
  return model;
}
// which way to walk, stand or talk: each person has their own walk, and changes how they stand
function folkPick(m, name) {
  const F = m.folk; let v = F && F.vars[name]; if (!v || v.length < 2) return name;
  if (name === 'Walk_Loop' && !F.stroll) v = v.filter((k) => folkNat(F, k) > 1.15);          // (anyone who has to keep up a pace doesn't stroll)
  if (/^(Walk|Jog)/.test(name)) return v[Math.floor(F.seed * v.length)];
  const L = v.filter((k) => k !== F.last); return (F.last = L[Math.floor(Math.random() * L.length)]);
}
// the speed a walk was filmed at (m/s)
function folkNat(F, key) { const [n, k] = key.split('~'), c = FOLK.moves.H.clips.find((q) => q.sex === F.W.H.sex && q.name === n && q.variant === +(k || 0)); return (c && c.natural) || 1.3; }
function folkPace(F) { const v = F.vars.Walk_Loop; return folkNat(F, v[Math.floor(F.seed * v.length)]); }
// after each step of the movement: blinking, glancing at you, talking, and how much detail to draw
const _fv = new THREE.Vector3(), _fq = new THREE.Quaternion(), _fup = new THREE.Vector3(0, 1, 0);
function folkAxes(F) {        // 'up' and 'left' as the neck and head bones see them, from the rest pose
  if (F.W.axes) return F.W.axes; const i = (n) => F.names.indexOf(n), q = (n) => new THREE.Quaternion().setFromRotationMatrix(F.W.inv[i(n)]);
  const B = F.W.H.bones, t = B[i('lidt_l')], b = B[i('lidb_l')], t2 = B[i('lidt_r')], b2 = B[i('lidb_r')];
  return (F.W.axes = { neckLeft: new THREE.Vector3(1, 0, 0).applyQuaternion(q('neck_01')), neckUp: _fup.clone().applyQuaternion(q('neck_01')), headUp: _fup.clone().applyQuaternion(q('Head')), headLeft: new THREE.Vector3(1, 0, 0).applyQuaternion(q('Head')), lid: [[t, b], [t2, b2]].map(([a, c]) => new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).multiplyScalar(0.8)) });
}
function folkAlive(m, d) {
  const F = m.folk; if (F.ease) ragEase(F, d); const e = m.root.matrixWorld.elements, cx = camera.position.x - e[12], cz = camera.position.z - e[14], dist = Math.hypot(cx, cz);
  const far = F.near ? 0 : (dist > 42 ? 2 : dist > (quality === 'ultra' ? 16 : quality === 'high' ? 11 : 7) ? 1 : 0) + (quality === 'low' && dist > 20 ? 1 : 0), l = Math.min(2, far);
  if (l !== F.lod) { F.lod = l; for (const q of F.meshes) { const [W, k] = q.userData.lod; q.geometry = folkGeo(W, l, k); q.castShadow = k !== 'hair' && quality !== 'low'; } }
  F.t += d; heldStep(m, d, F.near ? 0 : dist);      // (what's in their hands: carry.js)
  if (dist > 25 && !F.near) return;
  const B = F.bones, A = folkAxes(F), R = F.W.H.bones;
  // blink every few seconds
  F.blink -= d; if (F.blink < 0) F.blink = 1.6 + Math.random() * 4.5; const down = F.cur === 'Death01' || F.asleep ? 1 : F.blink < 0.16 ? Math.sin(F.blink / 0.16 * Math.PI) : 0;
  for (const s of [0, 1]) { const b = B[9 + s], r = R[9 + s]; b.position.set(r[0] + A.lid[s].x * down, r[1] + A.lid[s].y * down, r[2] + A.lid[s].z * down); }
  // look at you if you're close and in front; otherwise about
  let want = Math.sin(F.t * 0.43 + F.seed * 9) * Math.sin(F.t * 0.17) * 0.25, pitch = 0;
  if (F.asleep) want = 0; else if (!F.near && F.cur !== 'Death01' && dist < 9) { const P = FOOT.on ? FOOT : S, tx = P.x - e[12], tz = P.z - e[14], a = wrapPi(Math.atan2(tx, tz) - Math.atan2(e[8], e[10])); if (Math.abs(a) < 1.5 && Math.hypot(tx, tz) > 0.5) want = clamp(a, -1.15, 1.15); }
  F.gaze += (want - F.gaze) * Math.min(1, d * 4); const calm = !F.cur || /Idle|Walk|Talk|Phone|Listen|Sit|Wait|Drink|Bag|Umbrella/.test(F.cur) ? 1 : 0.3; void pitch;
  B[5].quaternion.premultiply(_fq.setFromAxisAngle(A.neckUp, F.gaze * 0.62 * calm));
  for (const i of [7, 8]) { const r = R[i]; B[i].quaternion.set(r[3], r[4], r[5], r[6]).premultiply(_fq.setFromAxisAngle(A.headUp, clamp(want - F.gaze * 0.62, -0.42, 0.42))); }
  // the jaw, while they've something to say
  if (F.talk > 0) F.talk -= d; const say = F.talk > 0 || (F.cur && /Talking|Phone/.test(F.cur) && Math.sin(F.t * 0.7 + F.seed * 7) > -0.2), j = say ? Math.max(0, Math.sin(F.t * 13) * 0.5 + Math.sin(F.t * 7.3) * 0.5) * 0.16 : 0, r = R[6];
  B[6].quaternion.set(r[3], r[4], r[5], r[6]).premultiply(_fq.setFromAxisAngle(A.headLeft, j));
}

// ---------------------------------------------------------------- the crowd
function folkChoose(r, roles) {
  const L = FOLK.order.filter((id) => FOLK.who[id].loaded && roles.includes(FOLK.who[id].role)); if (!L.length) return null;
  const least = Math.min(...L.map((id) => FOLK.used[id] || 0)), P = L.filter((id) => (FOLK.used[id] || 0) === least); return P[Math.floor(r() * P.length) % P.length];
}
function folkPed(r, opts = {}) {
  const kid = opts.kids && r() < 0.11, id = opts.id || folkChoose(r, kid ? ['kid'] : opts.roles || ['street', 'street', 'office', 'worker']) || folkChoose(r, ['street']), W = FOLK.who[id], paint = {}, again = FOLK.used[id] || 0;
  FOLK.used[id] = again + 1;
  // the same person met twice wears something else
  if (!FOLK_PLAIN.has(id) && W.role !== 'cop') { if (r() < (again ? 1 : 0.45)) paint.top = pick(r, FOLK_TOPS); if (!FOLK_BARE.has(id) && r() < (again ? 0.8 : 0.3)) paint.legs = pick(r, FOLK_LEGS); if (r() < 0.3) paint.shoes = pick(r, FOLK_SHOES); if (again && !FOLK_OLD.has(id)) paint.hair = pick(r, FOLK_HAIR); }
  // and has a skin tone of their own: from the one in the picture, some way lighter or darker
  if (W.role !== 'cop') { const s = (FOLK.look[id] || { skin: [150, 110, 85] }).skin, l = (s[0] + s[1] + s[2]) / 3, to = clamp(l + (r() - 0.5) * (again ? 120 : 46), 48, 168), k = Math.pow(to / l, 2.2); if (Math.abs(to - l) > 6) paint.skin = [Math.pow(k, 0.86), k, Math.pow(k, 1.1)]; }
  Object.assign(paint, opts.paint);
  // slim, average or heavy
  if (W.role !== 'kid') { const b = r(); paint.build = b < 0.3 ? -0.012 + r() * 0.012 : b < 0.68 ? r() * 0.02 : 0.025 + r() * 0.045; }
  const m = folkMake([[W, 'all', paint]], { seed: r() }), age = W.role === 'kid' ? 'kid' : FOLK_OLD.has(id) ? 'old' : 'adult', size = age === 'kid' ? 0.8 + r() * 0.2 : 0.925 + (r() + r()) * 0.068;
  return Object.assign(m, { age, kid: age === 'kid', size, stride: size * W.hip / 0.9, build: 0 });
}
// a slot in the crowd is free again: someone you haven't seen yet, if there is anybody
function folkSwap(p) {
  const m = p.model; if (!m || !m.folk || m.kid || p.mine) return; const id = m.folk.W.H.id, twice = (FOLK.used[id] || 0) > 1, want = hoodRole(), wrong = m.folk.W.role !== want && Math.random() < 0.35; if (!twice && !wrong) return;
  const n = folkChoose(Math.random, wrong ? [want] : ['street', 'office', 'worker']); if (!n || (FOLK.used[n] || 0) > (wrong ? 1 : 0)) return;
  FOLK.used[id]--; m.mixer.stopAllAction(); folkDrop(m); p.body.remove(m.root); p.model = folkPed(Math.random, { id: n }); p.body.add(p.model.root); p.g.scale.setScalar(p.model.size); p.arms = null;
}
function folkDrop(m) { const F = m.folk; if (!F) return; for (const q of F.meshes) q.material.dispose(); if (F.meshes[0].skeleton.boneTexture) F.meshes[0].skeleton.dispose(); }

// ---------------------------------------------------------------- you, the rider and the police
// your look from the wardrobe: a real head, top and trousers that match it best, in your colours
const FOLK_SKIN = [[205, 155, 125], [185, 130, 98], [165, 112, 80], [130, 86, 60], [95, 60, 42], [72, 45, 33]];
function folkLookParts(k) {
  const dark = k.tone >= 3, f = k.sex === 'female';
  const head = f ? (dark ? { hair_long: 'f022', hair_buns: 'f011', hair_buzzedfemale: 'f014', hair_simpleparted: 'f014' }[k.hair] || 'f014' : { hair_long: 'f018', hair_buns: 'f006', hair_buzzedfemale: 'f019', hair_simpleparted: 'f005' }[k.hair] || 'f019')
    : k.beard ? (dark ? 'm006' : 'm176') : dark ? { hair_long: 'm006', hair_buzzed: 'm007', hair_simpleparted: 'm016' }[k.hair] || FOLK.bald : { hair_long: 'm017', hair_buzzed: 'm013', hair_simpleparted: 'm014' }[k.hair] || FOLK.bald;
  return [head, f ? (k.top === 'tee' ? 'f006' : 'f018') : k.top === 'tee' ? 'm019' : 'm011', f ? (k.legs === 'shorts' ? 'f012' : 'f006') : k.legs === 'shorts' ? 'm002' : 'm014'];
}
function folkFigure(k) {
  if (k.cop) {
    const L = FOLK_COPS.filter((id) => FOLK.who[id] && FOLK.who[id].loaded && FOLK.who[id].H.sex === (k.sex === 'female' ? 'f' : 'm')), id = L[Math.random() < 0.75 ? 0 : L.length - 1]; if (!id) return null;
    return folkMake([[FOLK.who[id], 'all', id === 'm171' ? { top: '#1c2740', legs: '#171d2e' } : {}]]);
  }
  const ids = folkLookParts(k), miss = ids.filter((id) => !FOLK.who[id].loaded);
  if (miss.length) { Promise.all(miss.map(folkLoad)).then(() => { if (typeof WARD !== 'undefined' && WARD.fig) refreshWardrobeFigure(); }).catch(() => {}); if (ids.some((id) => !FOLK.who[id].loaded)) { const any = FOLK.order.filter((id) => FOLK.who[id].loaded && FOLK.who[id].H.sex === (k.sex === 'female' ? 'f' : 'm') && FOLK.who[id].role === 'street')[0]; for (let i = 0; i < 3; i++) if (!FOLK.who[ids[i]].loaded) ids[i] = any; } }
  const tone = FOLK_SKIN[k.tone] || FOLK_SKIN[1], lin = (x) => Math.pow(x / 255, 2.2), skin = (id) => { const s = FOLK.look[id].skin; return tone.map((x, i) => clamp(lin(x) / lin(s[i]), 0.2, 2.6)); };
  // (a long-sleeved top has sleeves in a second colour; on the bike there are gloves and knee panels too: k.ride)
  const dark = (h) => { _folkC.set(h); return 0.3 * _folkC.r + 0.59 * _folkC.g + 0.11 * _folkC.b < 0.22; }, gear = { sleeve: k.top === 'tee' ? null : dark(k.topCol) ? '#8d9299' : '#3b404a', glove: k.ride ? '#1c1d21' : null, knee: k.ride && k.legs !== 'shorts' ? 1 : 0 };
  const paint = (id) => ({ top: k.topCol, legs: k.legsCol, shoes: k.shoes, hair: k.hairCol, skin: skin(id), gear });
  return folkMake([[FOLK.who[ids[0]], 'head', paint(ids[0])], [FOLK.who[ids[1]], 'top', paint(ids[1])], [FOLK.who[ids[2]], 'legs', paint(ids[2])]], { near: true, seed: 0.3 });
}
// fingers closed round a handlebar
function folkGrip(m) { const F = m.folk; if (!F) return; for (const [n, x] of Object.entries(FOLK.moves.H.curl[F.W.H.sex])) F.bones[F.names.indexOf(n)].quaternion.multiply(_fq.setFromAxisAngle(_fv.fromArray(x), n[2] === 'a' ? 0.85 : 1.35)); }

async function loadFolk() {
  if (typeof DecompressionStream === 'undefined' || typeof createImageBitmap === 'undefined') throw new Error('this browser is too old for the new people');
  const [mv, look] = await Promise.all([folkFile('moves.bin'), fetch(FOLK.dir + 'look.json?v=2').then((r) => r.json())]);
  FOLK.moves = { H: mv[0], D: mv[1] }; FOLK.look = look; mv[0].clips.forEach((c, i) => { c.key = 'c' + i; });
  for (const [id, sex, role] of mv[0].who) { FOLK.who[id] = { id, sex, role, loaded: false }; FOLK.order.push(id); } FOLK.bald = FOLK.order[FOLK.order.length - 1];
  // (the first sixteen always; who else is about is different every time)
  const rest = FOLK.order.filter((id) => !FOLK_LEAD.includes(id) && !FOLK_COPS.includes(id)); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const crowd = [...FOLK_LEAD, ...rest].slice(0, folkCount()), first = [...new Set([...crowd.slice(0, quality === 'low' ? 10 : 16), 'cm001', 'cf001', ...FOLK_COPS, ...folkLookParts(LOOK)])];
  await Promise.all(first.map(folkLoad)); FOLK.ok = true;
  // the rest arrive while you play, and join the crowd as places come free
  (async () => { for (const id of crowd) if (!FOLK.who[id].loaded) { await folkLoad(id).catch(() => {}); await new Promise((r) => setTimeout(r, 120)); } FOLK.all = true; })();
  return true;
}

// ---------------------------------------------------------------- falling: a limp body
// Joints with weight, held together by the lengths of the bones, falling on the real ground (heights are kept above sea
// level while it falls, because the hills are only added when the picture is drawn: terrain.js). Looks only: where
// somebody ends up is still decided by the crash (play.js) or the knock (life.js), and the body is drawn toward it.
const RAG_AT = ['pelvis', 'neck_01', 'Head', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'wrist_l', 'wrist_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'foot_l', 'foot_r', 'ball_l', 'ball_r'];
const RAG_FAT = [0.12, 0.09, 0.12, 0.09, 0.09, 0.05, 0.05, 0.04, 0.04, 0.1, 0.1, 0.07, 0.07, 0.05, 0.05, 0.03, 0.03];
const RAG_TIED = [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [2, 3], [2, 4], [0, 2], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14], [13, 15], [14, 16]];
// (never closer than this share of the whole limb, so knees and elbows can't fold flat, and legs don't cross through)
const RAG_APART = [[9, 13, 0.45], [10, 14, 0.45], [3, 7, 0.4], [4, 8, 0.4], [11, 12, 0.18], [13, 14, 0.18], [15, 9, 0.5], [16, 10, 0.5], [1, 11, 0.55], [1, 12, 0.55], [2, 13, 0.85], [2, 14, 0.85]];
const _rv = [0, 1, 2, 3].map(() => new THREE.Vector3()), _rm = new THREE.Matrix4(), _rqa = new THREE.Quaternion(), _rqb = new THREE.Quaternion();
// v: how fast they're thrown; spin: turning head over heels (radians a second, backward or forward along yaw)
function ragStart(F, gx, gz, v, spin, yaw) {
  const B = RAG_AT.map((n) => F.bones[F.names.indexOf(n)]), g = GH(gx, gz); let top = F.bones[0]; while (top.parent && !top.parent.isScene) top = top.parent; top.updateMatrixWorld(true);
  const P = B.map((b) => { const w = b.getWorldPosition(new THREE.Vector3()); w.y += g; return w; }), up = P[2].clone().sub(P[1]).setLength(0.1); P[2].add(up);
  const s = Math.sin(yaw), c = Math.cos(yaw), O = P.map((p) => { const dy = p.y - P[0].y, df = (p.x - P[0].x) * s + (p.z - P[0].z) * c, r = () => (Math.random() - 0.5) * 1.6; return new THREE.Vector3(v[0] + dy * -spin * s + r(), v[1] + df * spin + r(), v[2] + dy * -spin * c + r()); });
  const L = (a, b) => P[a].distanceTo(P[b]);
  F.rag = { B, P, V: O, ties: RAG_TIED.map(([a, b]) => [a, b, L(a, b)]), apart: RAG_APART.map(([a, b, k]) => [a, b, k * (a < 11 && b > 12 && b < 15 ? L(a, b - 2) + L(b - 2, b) : a < 5 ? L(a, a + 2) + L(a + 2, b) : 1)]), t: 0, left: 0, floor: P.map(() => 0) };
  return F.rag;
}
function ragStep(F, d, gx, gz, fx, fz) {
  const R = F.rag, P = R.P, V = R.V, h = 1 / 120; R.t += d; const g = GH(gx, gz);
  if (R.t < 9) {
    R.left = Math.min(0.06, R.left + d);
    P.forEach((p, i) => { const q = GH(p.x, p.z); R.floor[i] = q + Math.max(0.05, floorRel(p.x, p.z, p.y - q) || 0) + RAG_FAT[i]; });
    const pull = Math.min(1, d * 4), px = (fx - P[0].x) * pull, pz = (fz - P[0].z) * pull; for (const p of P) { p.x += px; p.z += pz; }
    for (; R.left >= h; R.left -= h) {
      const O = P.map((p) => [p.x, p.y, p.z]);
      P.forEach((p, i) => { const v = V[i]; v.y -= G * h; v.multiplyScalar(0.998); p.addScaledVector(v, h); });
      for (let k = 0; k < 6; k++) {
        for (const [a, b, l] of R.ties) { const v = _rv[0].subVectors(P[b], P[a]), n = v.length() || 1e-4; v.multiplyScalar((n - l) / n * 0.5); P[a].add(v); P[b].sub(v); }
        for (const [a, b, l] of R.apart) { const v = _rv[0].subVectors(P[b], P[a]), n = v.length() || 1e-4; if (n < l) { v.multiplyScalar((n - l) / n * 0.5); P[a].add(v); P[b].sub(v); } }
        // knees bend forward only, as the hips see it
        const left = _rv[1].subVectors(P[9], P[10]), fwd = _rv[2].crossVectors(left, _rv[3].subVectors(P[1], P[0])).normalize();
        for (const [a, b, c] of [[9, 11, 13], [10, 12, 14]]) { const m = _rv[0].copy(P[a]).add(P[c]).multiplyScalar(0.5).sub(P[b]).dot(fwd); if (m > 0) { P[b].addScaledVector(fwd, m * 0.7); P[c].addScaledVector(fwd, -m * 0.35); P[a].addScaledVector(fwd, -m * 0.35); } }
        P.forEach((p, i) => { if (p.y < R.floor[i]) p.y = R.floor[i]; });
      }
      P.forEach((p, i) => { const o = O[i], v = V[i]; v.set((p.x - o[0]) / h, (p.y - o[1]) / h, (p.z - o[2]) / h); if (v.lengthSq() > 900) v.setLength(30); if (p.y <= R.floor[i] + 0.004) { v.x *= 0.93; v.z *= 0.93; if (v.y > 0) v.y *= 0.4; } });
    }
  }
  // bend the skeleton to the joints
  const B = R.B, root = B[0].parent, at = (i, o) => { o.copy(P[i]); o.y -= g; return o; }, rest = F.W.H.bones; let top = root; while (top.parent && !top.parent.isScene) top = top.parent;
  F.bones.forEach((b, i) => { if (i < 6 || i > 12) { const r = rest[i]; if (!/^f\d/.test(F.names[i])) b.quaternion.set(r[3], r[4], r[5], r[6]); if (i) b.position.set(r[0], r[1], r[2]); } });
  top.updateMatrixWorld(true); B[0].position.copy(root.worldToLocal(at(0, _rv[0])));
  const face = (bone, i, l, r) => {         // turn a whole block of the body: left side and spine give the direction
    const X = _rv[1].subVectors(P[l], P[r]).normalize(), Y = _rv[2].subVectors(P[1], P[0]); Y.addScaledVector(X, -Y.dot(X)).normalize(); _rm.makeBasis(X, Y, _rv[3].crossVectors(X, Y)); _rqa.setFromRotationMatrix(_rm);
    _rqb.setFromRotationMatrix(F.W.inv[i]).invert(); _rqa.multiply(_rqb); bone.parent.getWorldQuaternion(_rqb).invert(); bone.quaternion.copy(_rqb.multiply(_rqa)); bone.updateMatrixWorld(true);
  };
  const aim = (n, c, i) => aimBone(F.bones[F.names.indexOf(n)], F.bones[F.names.indexOf(c)], at(i, _rv[0]));
  face(B[0], 0, 9, 10); aim('spine_01', 'neck_01', 1); face(F.bones[3], 3, 3, 4); aim('neck_01', 'Head', 2);
  for (const [s, k] of [['l', 0], ['r', 1]]) { aim('upperarm_' + s, 'lowerarm_' + s, 5 + k); aim('lowerarm_' + s, 'wrist_' + s, 7 + k); aim('thigh_' + s, 'calf_' + s, 11 + k); aim('calf_' + s, 'foot_' + s, 13 + k); aim('foot_' + s, 'ball_' + s, 15 + k); }
}
// back on their feet: ease from how they lay into whatever they do next
function ragEnd(F) { if (!F.rag) return; F.rag = null; F.ease = { t: 0, q: F.bones.map((b) => b.quaternion.clone()), p: F.bones[0].position.clone() }; }
function ragEase(F, d) {
  const E = F.ease; E.t += d; const a = Math.min(1, E.t / 0.7), s = a * a * (3 - 2 * a); if (a >= 1) { F.ease = null; return; }
  F.bones.forEach((b, i) => { if (i < 6 || i > 12) { _rqa.copy(b.quaternion); b.quaternion.copy(E.q[i]).slerp(_rqa, s); } }); F.bones[0].position.lerpVectors(E.p, _rv[0].copy(F.bones[0].position), s);
}
