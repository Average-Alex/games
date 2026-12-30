'use strict';
// Real scanned things to put in rooms (Poly Haven models, CC0; made small by tools/build_props.py and .mjs). Each is
// fetched the first time a room wants it, kept, and drawn instanced. A prop that can't be had just isn't there.
const PROPS = { list: null, got: {}, wait: null, ver: 1 };
function propList() {
  if (!PROPS.wait) PROPS.wait = fetch('wheelie-city/assets/props/props.json?v=' + PROPS.ver).then((r) => r.ok ? r.json() : {}).then((j) => (PROPS.list = j)).catch(() => (PROPS.list = {}));
  return PROPS.wait;
}
const _fitList = {};
// lighter versions for when they're further off: other lists of triangles between the same points (tools/build_lods.mjs)
let _lods = null;
function lodsGet() {
  return _lods || (_lods = typeof DecompressionStream === 'undefined' ? Promise.resolve(null) : Promise.all([fetch('wheelie-city/assets/lods.json?v=1').then((r) => r.json()), fetch('wheelie-city/assets/lods.bin?v=1').then((r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]).catch(() => null));
}
function lodOf(geo, D, name) {          // [as it is, lighter, lightest]
  const L = D && D[0][name]; if (!L) return [geo, geo, geo];
  const make = (at, n) => { if (!n) return null; const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(new THREE.BufferAttribute(new Uint16Array(D[1], at * 2, n), 1)); g.boundingSphere = geo.boundingSphere; return g; }, b = make(L[0], L[1]) || geo;
  return [geo, b, make(L[2], L[3]) || b];
}
async function propFetch(name, dir = 'props', outside) {
  const at = `wheelie-city/assets/${dir}/${name}`, L = (dir === 'props' ? await propList() : await (_fitList[dir] || (_fitList[dir] = fetch(`wheelie-city/assets/${dir}/${dir}.json?v=3`).then((r) => r.json()))))[name];
  if (!L || typeof DecompressionStream === 'undefined') return null;
  const tex = (s, srgb) => new Promise((ok) => { new THREE.TextureLoader().load(`${at}_${s}.webp?v=${PROPS.ver}`, (t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.encoding = THREE.sRGBEncoding; ok(t); }, undefined, () => ok(null)); });
  const [D, buf, c, n, m] = await Promise.all([lodsGet(), fetch(`${at}.bin?v=${PROPS.ver}`).then((r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), tex('c', true), tex('n'), L.m ? tex('m') : null]);
  const [N, I] = new Uint32Array(buf, 0, 2), g = new THREE.BufferGeometry(); let o = 8;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, o, N * 3), 3)); o += N * 12;
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o, N * 4), 4, true)); o += N * 4;
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, o, N * 2), 2)); o += N * 8;
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o, I), 1)); g.computeBoundingSphere();
  // (the normal map carries the roughness in its blue, and works out its own third part)
  const mat = new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughness: 1, metalness: m ? 1 : 0, metalnessMap: m, side: L.cut ? THREE.DoubleSide : THREE.FrontSide, alphaTest: L.cut ? 0.4 : 0 });
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', n ? 'float roughnessFactor = clamp( texture2D( normalMap, vUv ).b, 0.05, 1.0 );' : 'float roughnessFactor = 0.7;')
      .replace('#include <normal_fragment_maps>', n ? 'vec3 mapN = texture2D( normalMap, vUv ).xyz * 2.0 - 1.0; mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) ); mapN.xy *= normalScale; normal = perturbNormal2Arb( - vViewPosition, normal, mapN, faceDirection );' : '');
  };
  mat.customProgramCacheKey = () => 'prop' + (n ? 1 : 0); if (dir === 'props' && !outside) roomLit(mat);
  return { geo: g, lod: lodOf(g, D, `${dir}/${name}`), mat, size: L.s };
}
function propGet(name) { return PROPS.got[name] || (PROPS.got[name] = propFetch(name).catch(() => null)); }
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _pp = new THREE.Vector3(), _ps = new THREE.Vector3();
// put one in the room: x, y, z of the middle of its foot; o: s scale, solid, rx/rz tilt, w: make it this wide,
// h: make it this high, alt(): what to build if it can't be had, use: the group it goes in (default the room)
function prop(name, x, y, z, yaw = 0, o = {}) {
  const R = ROOM.props || (ROOM.props = new Map()), g = ROOM.g; let L = R.get(name);
  if (!L) {
    R.set(name, L = { put: [], mesh: null });
    propGet(name).then((P) => roomWith(g, () => { L.P = P; if (!P) { for (const q of L.put) if (q.o.alt) q.o.alt(); return; } propBuild(L); ROOM.stale = 2; }));
  }
  L.put.push({ x, y, z, yaw, o }); if (L.P) propBuild(L);
  if (o.solid) { const [a, b] = o.solid === true ? [0.3, 0.3] : o.solid; ROOM.solids.push({ x0: x - a, x1: x + a, z0: z - b, z1: z + b }); }
}
function propBuild(L) {
  const P = L.P; if (L.mesh) { ROOM.g.remove(L.mesh); L.mesh.dispose(); }
  const im = L.mesh = new THREE.InstancedMesh(P.geo, P.mat, L.put.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.lite = [P.geo, P.lod[1]];
  L.put.forEach((p, i) => { const s = p.o.w ? p.o.w / P.size[0] : p.o.h ? p.o.h / P.size[1] : p.o.s || 1; im.setMatrixAt(i, _pm.compose(_pp.set(p.x, p.y, p.z), _pq.setFromEuler(_pe.set(p.o.rx || 0, p.yaw, p.o.rz || 0, 'YXZ')), _ps.set(s * (p.o.sx || 1), s * (p.o.sy || 1), s * (p.o.sz || 1)))); });
  if (ROOM.g.scale.x < 0) rightWay(im); ROOM.g.add(im);
}
// taken off the shelf: the nearest one of these goes
function propClear() { if (ROOM.props) for (const L of ROOM.props.values()) if (L.mesh) L.mesh.dispose(); ROOM.props = null; }
