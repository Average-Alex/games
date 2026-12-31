// Wheelie City: turn Microsoft Rocketbox people and movements (MIT licence) into the small files the game reads.
//   npm i three@0.128.0 fflate meshoptimizer   (anywhere; pass its node_modules)
//   node tools/build_people.mjs <folder of .fbx and .tga> <work folder> <node_modules>
//   python -I tools/build_people_textures.py <folder of .fbx and .tga> <work folder>
// Writes wheelie-city/assets/people/rb/<id>.bin (one person: shape, skeleton, three levels of detail) and
// moves.bin (all movements), each gzip: a JSON header, then the numbers. Everyone faces +z, left is +x, in metres.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath, pathToFileURL } from 'url'; import { createRequire } from 'module';
const [, , SRC, WORK, NM, NMO] = process.argv, HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '..', 'wheelie-city', 'assets', 'people', 'rb');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(WORK, { recursive: true });
const { MeshoptSimplifier: MS } = await import(pathToFileURL(path.join(NMO || NM, 'meshoptimizer', 'meshopt_simplifier.js'))); await MS.ready;
const req = createRequire(path.join(NM, 'x.js')), THREE = req('three'); Object.assign(globalThis, { THREE, fflate: req('fflate'), window: globalThis, self: globalThis });
const el = () => ({ addEventListener() {}, removeEventListener() {}, set src(v) {} }); globalThis.document = { createElementNS: el, createElement: el };
for (const f of ['curves/NURBSUtils', 'curves/NURBSCurve', 'loaders/FBXLoader', 'loaders/GLTFLoader']) (0, eval)(fs.readFileSync(path.join(NM, 'three', 'examples', 'js', f + '.js'), 'utf8'));
console.warn = () => {};
const buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const fbx = (n) => { const o = new THREE.FBXLoader().parse(buf(path.join(SRC, n + '.fbx')), ''); o.updateMatrixWorld(true); return o; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), CM = 0.01;

// ---------------------------------------------------------------- the skeleton everyone shares: [name, parent, the model's own bone]
const BONES = [['pelvis', -1, 'Pelvis'], ['spine_01', 'pelvis', 'Spine'], ['spine_02', 'spine_01', 'Spine1'], ['spine_03', 'spine_02', 'Spine2'], ['neck_01', 'spine_03', 'Neck'], ['Head', 'neck_01', 'Head'],
  ['jaw', 'Head', 'MJaw'], ['eye_l', 'Head', 'LEye'], ['eye_r', 'Head', 'REye'], ['lidt_l', 'Head', 'LEyeBlinkTop'], ['lidt_r', 'Head', 'REyeBlinkTop'], ['lidb_l', 'Head', 'LEyeBlinkBottom'], ['lidb_r', 'Head', 'REyeBlinkBottom']];
for (const [s, S] of [['l', 'L'], ['r', 'R']]) {
  BONES.push([`clavicle_${s}`, 'spine_03', `${S}_Clavicle`], [`upperarm_${s}`, `clavicle_${s}`, `${S}_UpperArm`], [`lowerarm_${s}`, `upperarm_${s}`, `${S}_Forearm`], [`wrist_${s}`, `lowerarm_${s}`, `${S}_Hand`]);
  for (let f = 0; f < 5; f++) BONES.push([`f${f}a_${s}`, `wrist_${s}`, `${S}_Finger${f}`], [`f${f}b_${s}`, `f${f}a_${s}`, `${S}_Finger${f}1`]);
  BONES.push([`thigh_${s}`, 'pelvis', `${S}_Thigh`], [`calf_${s}`, `thigh_${s}`, `${S}_Calf`], [`foot_${s}`, `calf_${s}`, `${S}_Foot`], [`ball_${s}`, `foot_${s}`, `${S}_Toe0`]);
}
const BI = Object.fromEntries(BONES.map((b, i) => [b[0], i])), PAR = BONES.map((b) => (b[1] === -1 ? -1 : BI[b[1]])), FACE = new Set([6, 7, 8, 9, 10, 11, 12]);
const MOVING = BONES.map((_, i) => i).filter((i) => !FACE.has(i));
const plain = (n) => n.replace(/^Bip0\d[_ ]?/, '').replace(/ /g, '_');
const byPlain = (o) => { const m = {}; o.traverse((x) => { if (x.isBone && !m[plain(x.name)]) m[plain(x.name)] = x; }); return m; };
const wq = (o) => { const q = Q(); o.matrixWorld.decompose(V(), q, V()); return q.normalize(); }, wp = (o) => V().setFromMatrixPosition(o.matrixWorld).multiplyScalar(CM);
const quant = (a, T, k) => { const o = new T(a.length); for (let i = 0; i < a.length; i++) o[i] = Math.round(a[i] * k); return o; };
function pack(file, head, parts) {          // parts: { name: typed array }
  const bufs = []; let at = 0; head.data = {};
  for (const [k, a] of Object.entries(parts)) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; head.data[k] = [a.constructor.name, at, a.length]; bufs.push(b, Buffer.alloc(pad)); at += b.length + pad; }
  let j = Buffer.from(JSON.stringify(head)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const n = Buffer.alloc(4); n.writeUInt32LE(j.length); const z = zlib.gzipSync(Buffer.concat([n, j, ...bufs]), { level: 9 }); fs.writeFileSync(path.join(OUT, file), z); return z.length;
}

// ---------------------------------------------------------------- the people
// who: [file, sex, what they are]. kind: street, kid, cop, guard, worker, clerk ...
const ST = 'street', WHO = JSON.parse(fs.readFileSync(path.join(HERE, 'people.json')));
const LOD = [9e9, 2600, 850];
let total = 0; const REF = {}, INDEX = [];
for (const [file, sex, role] of WHO) {
  const o = fbx(file), B = byPlain(o); let mesh = null; o.traverse((x) => { if (x.isSkinnedMesh) mesh = x; });
  const id = mesh.name.split('_')[0], g = mesh.geometry, mats = [].concat(mesh.material), n = g.attributes.position.count;
  const src = BONES.map((b) => { if (!B[b[2]]) throw new Error(file + ' has no ' + b[2]); return B[b[2]]; }), W = src.map(wq), P = src.map(wp);
  const ground = 0, hip = P[0].y;
  // the model's 80 bones onto ours: the small face and finger-tip bones go to the nearest one above that we keep
  const map = mesh.skeleton.bones.map((b) => { let x = b; while (x) { const i = src.indexOf(x); if (i >= 0) return i; x = x.parent && x.parent.isBone ? x.parent : null; } return 0; });
  // which picture each corner uses: body 0, head 1, extras 2.. (helmet, tool belt), see-through hair, lashes and glasses 9
  const kinds = mats.map((m) => m.name.slice(id.length + 1)), extras = kinds.filter((k) => !/body|head|opacity|glasses/.test(k) && !/pistol/.test(k)), clear = kinds.filter((k) => /opacity|glasses/.test(k));
  const rows = extras.length ? 1.5 : 1, matOf = new Uint8Array(n / 3);
  for (const q of g.groups) for (let t = q.start / 3; t < (q.start + q.count) / 3; t++) matOf[t] = q.materialIndex;
  if (!g.groups.length) matOf.fill(0);
  const place = (k, u, v) => {        // onto this person's own sheet: body left, head right, extras in a row below
    u -= Math.floor(u - 1e-5); v = 1 - v; v -= Math.floor(v - 1e-5); u = Math.min(1, Math.max(0, u)); v = Math.min(1, Math.max(0, v));
    if (clear.includes(k)) return [(u + clear.indexOf(k)) / clear.length, v];
    if (k === 'body') return [u / 2, v / rows]; if (k === 'head') return [0.5 + u / 2, v / rows]; const e = extras.indexOf(k); return [(e + u) / 4, (1 + v / 2) / rows];
  };
  const pos = [], nor = [], uv = [], si = [], sw = [], part = [], ix = [[], []], seen = new Map(), M = mesh.matrixWorld, NMt = new THREE.Matrix3().getNormalMatrix(M), v = V(), nn = V(), tri = [];
  const A = g.attributes;
  for (let t = 0; t < n / 3; t++) {
    const k = kinds[matOf[t]]; if (/pistol/.test(k)) continue; const see = clear.includes(k), T = [];
    for (let c = 0; c < 3; c++) {
      const i = t * 3 + c; v.fromBufferAttribute(A.position, i).applyMatrix4(M).multiplyScalar(CM); nn.fromBufferAttribute(A.normal, i).applyMatrix3(NMt).normalize();
      const [a, b] = place(k, A.uv.getX(i), A.uv.getY(i)), w = new Map();
      for (let q = 0; q < 4; q++) { const wt = A.skinWeight.array[i * 4 + q]; if (wt > 0) { const m = map[A.skinIndex.array[i * 4 + q]]; w.set(m, (w.get(m) || 0) + wt); } }
      const L = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), s = L.reduce((x, y) => x + y[1], 0) || 1; while (L.length < 4) L.push([0, 0]);
      const code = k === 'body' ? 0 : k === 'head' ? 1 : 2, key = [v.x, v.y, v.z].map((x) => Math.round(x * 5e3)).join() + '|' + [nn.x, nn.y, nn.z].map((x) => Math.round(x * 20)).join() + '|' + Math.round(a * 8192) + ',' + Math.round(b * 8192) + see;
      let id2 = seen.get(key);
      if (id2 === undefined) {
        id2 = pos.length / 3; seen.set(key, id2); pos.push(v.x, v.y, v.z); nor.push(nn.x, nn.y, nn.z); uv.push(a, b); part.push(code); si.push(...L.map((x) => x[0]));
        const q = L.map((x) => Math.round(x[1] / s * 255)); q[0] += 255 - q.reduce((x, y) => x + y, 0); sw.push(...q);
      }
      T.push(id2);
    }
    if (T[0] === T[1] || T[1] === T[2] || T[0] === T[2]) continue;
    ix[see ? 1 : 0].push(...T); if (!see) tri.push(T);
  }
  const nv = pos.length / 3, fp = new Float32Array(pos), at = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) at[i] = nor[i];
  const lods = [], idx = [];
  LOD.forEach((max, l) => {
    const r = [0, 0, 0, 0];
    ix.forEach((I, s) => {
      let R = new Uint32Array(I); const all = ix[0].length + ix[1].length, want = Math.floor(Math.min(1, max * 3 / all) * I.length / 3) * 3;
      if (l && I.length) R = s === 0 ? MS.simplifyWithAttributes(R, fp, 3, at, 3, [0.4, 0.4, 0.4], null, want, 0.05, [])[0] : MS.simplify(R, fp, 3, want, 0.12, [])[0];
      if (s === 1 && l === 2 && R.length > want * 1.6) R = MS.simplifySloppy(R, fp, 3, null, want, 0.3)[0];
      r[s * 2] = idx.length; r[s * 2 + 1] = R.length; for (const x of R) idx.push(x);
    });
    lods.push(r);
  });
  // for the picture tool: every opaque triangle's place on the sheet and what it covers
  const top = Math.max(...pos.filter((_, i) => i % 3 === 1)), dom = (i) => si[i * 4], isl = tri.map((_, i) => i), find = (a) => { while (isl[a] !== a) a = isl[a] = isl[isl[a]]; return a; }, owner = new Map();
  tri.forEach((T, t) => T.forEach((i) => { if (owner.has(i)) isl[find(t)] = find(owner.get(i)); else owner.set(i, t); }));
  // (positions shared across a picture seam don't join: each island of the picture is one piece of clothing)
  const NAME = BONES.map((b) => b[0]), cls = (i) => { const b = NAME[dom(i)]; return /ball|foot/.test(b) ? 3 : /thigh|calf/.test(b) ? 2 : /wrist|^f\d/.test(b) ? 4 : b === 'pelvis' ? 2 : 1; };
  const votes = new Map(); tri.forEach((T, t) => { if (part[T[0]] !== 0) return; const r = find(t), w = votes.get(r) || [0, 0, 0, 0, 0]; const [a, b, c] = T, ar = Math.abs((uv[b * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]) - (uv[c * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1])); w[cls(a)] += ar; votes.set(r, w); });
  const was = part.slice(), ey = P[BI.eye_l].y, ez = P[BI.eye_l].z, hz = P[5].z, out = new Float32Array(tri.length * 10);
  tri.forEach((T, t) => {
    let z = 0, scalp = 0, back = 0; const m = [0, 1, 2].map((c) => (pos[T[0] * 3 + c] + pos[T[1] * 3 + c] + pos[T[2] * 3 + c]) / 3), p = was[T[0]];
    if (p === 0) { const w = votes.get(find(t)); z = [1, 2, 3].reduce((a, b) => (w[b] > w[a] ? b : a), 1); if (cls(T[0]) === 4) z = 4; }
    else if (p === 1) { const b = NAME[dom(T[0])]; z = /eye|jaw/.test(b) && /eye/.test(b) ? 7 : 5; scalp = Math.max(0, Math.min(1, Math.max((m[1] - ey - 0.055) / 0.02, (hz + 0.012 - m[2]) / 0.02 * (m[1] > ey - 0.07 ? 1 : 0)))); back = Math.max(0, Math.min(1, (hz + 0.045 - m[2]) / 0.03)) * Math.max(0, Math.min(1, (m[1] - ey - 0.05) / 0.03)); if (Math.abs(m[1] - ey - 0.018) < 0.017 && m[2] > hz + 0.05) scalp = -1; }
    else z = 8;
    if (p === 0 && (z === 2 || z === 3)) for (const i of T) part[i] = z + 1;
    out.set([...T.flatMap((i) => [uv[i * 2], uv[i * 2 + 1]]), z, scalp, m[1], back], t * 10);
  });
  fs.writeFileSync(path.join(WORK, id + '.tri'), Buffer.from(out.buffer));
  // rest pose of our bones: where each sits inside its parent
  const bones = BONES.map((b, i) => { const p = PAR[i]; if (p < 0) return [...P[i].toArray(), ...W[i].toArray()]; const iq = W[p].clone().invert(); return [...P[i].clone().sub(P[p]).applyQuaternion(iq).toArray(), ...iq.multiply(W[i]).toArray()]; }).map((a) => a.map((x) => +x.toFixed(6)));
  if (!REF[sex]) REF[sex] = { W, P, hip };
  const size = pack(id + '.bin', { id, sex, role, n: nv, hip: +hip.toFixed(4), tall: +top.toFixed(3), bones, lods, clear: ix[1].length > 0, rows }, {
    pos: quant(pos, Int16Array, 1e4), nor: quant(nor.flatMap((x, i) => (i % 3 === 2 ? [x, part[(i - 2) / 3] / 127] : [x])), Int8Array, 127), uv: quant(uv, Uint16Array, 65535), si: new Uint8Array(si), sw: new Uint8Array(sw), ix: new Uint16Array(idx) });
  fs.writeFileSync(path.join(WORK, id + '.json'), JSON.stringify({ id, file, extras, clear, rows })); INDEX.push([id, sex, role]); total += size; void ground;
  console.log(id, file, sex, 'tall', top.toFixed(2), 'verts', nv, 'tris', lods.map((l) => (l[1] + l[3]) / 3).join('/'), extras.join(), Math.round(size / 1024) + ' KB');
}

// ---------------------------------------------------------------- the movements
// name in the game: [file after m_ or f_, seconds to keep (0 all), frames a second, speed it should match (m/s, 0 stands still)]
const G = 1.3, MOVES = {
  Idle_Loop: [['idle_neutral_01', 0, 12], ['idle_neutral_02', 0, 12], ['idle_neutral_03', 14, 12], ['idle_look_around_01', 0, 15], ['idle_breathe_01', 0, 15]],
  Walk_Loop: [['walk_neutral', 0, 30, G], ['walk_neutral_01', 0, 30, G], ['walk_neutral_02', 0, 30, G], ['walk_neutral_03', 0, 30, G], ['walk_stroll_01', 0, 30, G], [['walk_cool_01', 'walk_self-assured'], 0, 30, G], [['walk_cool_02', 'walk_neutral_04'], 0, 30, G]],
  Walk_Formal_Loop: [['walk_slow_01', 0, 30, G]], Jog_Fwd_Loop: [['run_slow_01', 0, 30, 3.2], ['run_neutral_01', 0, 30, 3.2]], Sprint_Loop: [['run_fast_01', 0, 30, 6.2]],
  Idle_Talking_Loop: [['gestic_talk_neutral_01', 14, 15], ['gestic_talk_relaxed_01', 14, 15], ['gestic_talk_excited_01', 14, 15], ['gestic_talk_neutral_02', 14, 15], ['gestic_talk_relaxed_02', 14, 15]], Listen_Loop: [['gestic_listen_neutral_01', 12, 12], ['gestic_listen_neutral_02', 12, 12], ['gestic_listen_neutral_03', 12, 12]],
  Phone_Loop: [['cell_phone_talk_01', 14, 12]], Text_Loop: [['cell_phone_textmessage', 12, 12]], Dance_Loop: [['dancing_neutral', 14, 20], ['dancing_cool', 14, 20]], Cheer_Loop: [['cheer_01', 8, 20]],
  // (standing about with nothing to do: a hand to the face or hair, a stretch, a look at the nails)
  Wait_Loop: [['idle_waiting_01', 14, 12], [['idle_waiting_02', 'idle_finger nail_01'], 14, 12], ['idle_touch_face_01', 0, 15], ['idle_touch_hair_01', 0, 15], ['idle_nervous_01', 14, 12], ['idle_neutral_05', 14, 12], ['idle_neutral_07', 14, 12], ['idle_look_around_02', 0, 15], ['idle_shake_leg_01', 0, 15], ['idle_scratch_head_01', 0, 15]],
  Walk_Fast_Loop: [['walk_fast_01', 0, 30, 1.8], ['walk_fast_02', 0, 30, 1.8]],
  Drink_Loop: [['drink_idle', 14, 12], ['drink_drinking', 14, 12]], Bag_Loop: [[['hold_bag_idle', 'hold_bag_idle_01'], 12, 12]], Umbrella_Loop: [['umbrella_idle_01', 12, 12]], Photo_Loop: [['take_picture', 12, 15]],
  Laugh_Loop: [['gestic_laugh_low', 10, 15]], Angry_Loop: [['idle_angry_01', 10, 12]], Clap_Loop: [['claphands_01', 6, 20]], Sit_Loop: [['sit_chair_idle_neutral_01', 14, 12], ['sit_chair_idle_neutral_02', 14, 12]],
  // (on the ground against a wall: made from sitting on a chair, see onGround)
  Ground_Loop: [['sit_chair_idle_neutral_01', 14, 12, 0, 'knees'], ['sit_chair_idle_neutral_02', 14, 12, 0, 'cross'], ['sit_chair_idle_relaxed_01', 14, 12, 0, 'out'], ['sit_chair_idle_look_around', 0, 12, 0, 'knees']],
  Crouch_Loop: [['crouch_idle', 14, 12]], Cough_Loop: [['idle_cough_01', 0, 15]],
};
// Sitting on the ground: the top half does what it did on the chair, leaning back a little; legs and arms are put where they
// go. how: 'knees' drawn up, 'cross' legged, or one leg 'out'
function onGround(W, sex, how) {
  const R = REF[sex], X = V(1, 0, 0), rot = (a) => Q().setFromAxisAngle(X, a), lean = { pelvis: -0.2, spine_01: -0.2, spine_02: -0.17, spine_03: -0.14, clavicle_l: -0.14, clavicle_r: -0.14, neck_01: -0.02, Head: 0.08 };
  const O = W.map((q) => q.clone()), P = []; W = W.map((q) => q.clone()); for (const [n, a] of Object.entries(lean)) W[BI[n]].premultiply(rot(a)); for (const i of FACE) W[i] = rot(lean.Head).multiply(O[i]);
  const place = (i) => { const p = PAR[i]; P[i] = p < 0 ? V(0, 0.115, 0) : R.P[i].clone().sub(R.P[p]).applyQuaternion(W[p].clone().multiply(R.W[p].clone().invert())).add(P[p]); };
  BONES.forEach((_, i) => { if (!/arm|wrist|^f\d|thigh|calf|foot|ball/.test(BONES[i][0])) place(i); });
  // two bones to a point, bent toward `pole`; what hangs off the second one turns with it
  const limb = (a, b, c, goal, pole) => {
    [a, b, c] = [a, b, c].map((n) => BI[n]); place(a); const l1 = R.P[b].distanceTo(R.P[a]), l2 = R.P[c].distanceTo(R.P[b]), d = goal.clone().sub(P[a]), D = Math.min(d.length(), (l1 + l2) * 0.995); d.normalize();
    const k = (l1 * l1 + D * D - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), mid = P[a].clone().addScaledVector(d, k).addScaledVector(side, h), end = P[a].clone().addScaledVector(d, D);
    const turn = (i, j, to) => { const now = R.P[j].clone().sub(R.P[i]).applyQuaternion(O[i].clone().multiply(R.W[i].clone().invert())).normalize(); W[i] = Q().setFromUnitVectors(now, to.normalize()).multiply(O[i]); }; turn(a, b, mid.clone().sub(P[a])); turn(b, c, end.clone().sub(mid)); P[b] = mid; P[c] = end; return mid;
  };
  for (const [s, k] of [['l', 1], ['r', -1]]) {
    const up = how === 'knees' || (how === 'out' && k < 0), long = how === 'out' && k > 0, F = BI['foot_' + s], B = BI['ball_' + s], w = BI['wrist_' + s];
    const knee = limb('thigh_' + s, 'calf_' + s, 'foot_' + s, long ? V(0.17, 0.085, 0.86) : up ? V(k * 0.13, 0.1, 0.5) : V(-k * 0.12, 0.1, 0.36 + k * 0.05), long ? V(0.15, 1, 0) : up ? V(k * 0.12, 1, 0.2) : V(k, 0.3, 0.2));
    const tip = up ? Q().setFromAxisAngle(V(0, 1, 0), k * 0.2) : Q().setFromUnitVectors(R.P[F].clone().sub(R.P[BI['calf_' + s]]).normalize(), P[F].clone().sub(knee).normalize()); W[F] = tip.clone().multiply(R.W[F]); W[B] = tip.multiply(R.W[B]);
    limb('upperarm_' + s, 'lowerarm_' + s, 'wrist_' + s, up ? knee.clone().add(V(-k * 0.03, 0.055, 0.05)) : how === 'cross' ? V(k * 0.09, 0.2, 0.2) : V(k * 0.15, 0.235, 0.24), V(k * 0.7, -1, -0.3));
    const t = W[BI['lowerarm_' + s]].clone().multiply(O[BI['lowerarm_' + s]].clone().invert()); W[w] = t.clone().multiply(O[w]); BONES.forEach(([n], i) => { if (new RegExp('^f\\d._' + s).test(n)) W[i] = t.clone().multiply(O[i]); });
  }
  return { q: locals(W), p: V(0, 0.115, 0) };
}
const mParts = {}, clips = [];
function store(name, sex, variant, dur, fps, frames, extra = {}) {      // frames: [{ q: [Quaternion per MOVING bone], p: Vector3 (hips, as a share of hip height) }]
  const nf = frames.length, q = new Int16Array(nf * MOVING.length * 4), p = new Int16Array(nf * 3), last = MOVING.map(() => null);
  frames.forEach((f, i) => { f.q.forEach((x, b) => { if (last[b] && last[b].dot(x) < 0) x.set(-x.x, -x.y, -x.z, -x.w); last[b] = x; q.set([x.x, x.y, x.z, x.w].map((k) => Math.round(k * 32767)), (b * nf + i) * 4); }); p.set(f.p.toArray().map((k) => Math.round(k * 16000)), i * 3); });
  const key = 'c' + clips.length; mParts[key + 'q'] = q; mParts[key + 'p'] = p; clips.push({ name, sex, variant, dur: +dur.toFixed(4), n: nf, ...extra });
}
const locals = (W) => MOVING.map((i) => (PAR[i] < 0 ? W[i].clone() : W[PAR[i]].clone().invert().multiply(W[i])).normalize());
// closing a hand: each finger bone turns about the line of the knuckles, seen from its own side
const curlAxis = (sex, n) => { const R = REF[sex], s = n.slice(-1), k = R.P[BI['f4a_' + s]].clone().sub(R.P[BI['f1a_' + s]]).normalize(); if (s === 'r') k.negate(); return k.applyQuaternion(R.W[BI[n]].clone().invert()); };
const fingers = {}, curl = {}; for (const sex of ['m', 'f']) curl[sex] = Object.fromEntries(BONES.filter((b) => /^f[1-4]/.test(b[0])).map((b) => [b[0], curlAxis(sex, b[0]).toArray().map((x) => +x.toFixed(4))]));
for (const sex of ['m', 'f']) for (const [name, list] of Object.entries(MOVES)) list.forEach(([ff, keep, fps, speed, ground], variant) => {
  const f = Array.isArray(ff) ? ff[sex === 'm' ? 0 : 1] : ff;       // ([men, women] where the library has different ones)
  let file = `${sex}_${f}.max`, from = sex; if (!fs.existsSync(path.join(SRC, file + '.fbx'))) { from = sex === 'm' ? 'f' : 'm'; file = `${from}_${f}.max`; if (!fs.existsSync(path.join(SRC, file + '.fbx'))) { console.log('missing', f); return; } }
  const o = fbx(file), B = byPlain(o), src = BONES.map((b) => B[b[2]]), clip = o.animations[0], mixer = new THREE.AnimationMixer(o), act = mixer.clipAction(clip); act.play();
  const root = clip.tracks.find((t) => /^Bip0\d\.position/.test(t.name)), hip = REF[from].hip, len = keep && keep < clip.duration ? keep : clip.duration, nf = Math.max(2, Math.round(len * fps) + 1), blend = keep && keep < clip.duration ? Math.round(fps * 0.8) : 0;
  const pose = (t) => { mixer.setTime(Math.min(t, clip.duration - 1e-4)); o.updateMatrixWorld(true); const W = src.map((b, i) => (b ? wq(b) : REF[from].W[i])); return ground ? onGround(W, from, ground) : { q: locals(W), p: wp(src[0]) }; };
  const frames = []; for (let i = 0; i < nf; i++) frames.push(pose(len * i / (nf - 1)));
  const k = root.values, travel = Math.hypot(k[k.length - 3] - k[0], k[k.length - 1] - k[2]) * CM;
  frames.forEach((F, i) => { if (speed) { const a = i / (nf - 1); F.p.z -= travel * a; F.p.x -= (k[k.length - 3] - k[0]) * CM * a; } F.p.divideScalar(hip); });
  if (blend) for (let i = 0; i < blend; i++) { const F = frames[nf - blend + i], a = (i + 1) / blend, s = a * a * (3 - 2 * a); F.q.forEach((x, b) => { const y = frames[0].q[b].clone(); x.slerp(y, s); }); F.p.lerp(frames[0].p, s); }
  if (name === 'Idle_Loop' && !variant) fingers[sex] = frames[0].q.map((x) => x.clone());
  store(name, sex, variant, speed ? travel / speed : len, fps, frames, speed ? { natural: +(travel / clip.duration).toFixed(2) } : {});
});
// the fighting, driving, sitting and falling moves the game already had, put on these bodies: each bone turns in the world
// as much as it did on the old body, starting from the same T-shaped stance
{
  const gl = await new Promise((res, rej) => new THREE.GLTFLoader().parse(buf(path.join(OUT, '..', 'anims.glb')), '', res, rej)), S = gl.scene; S.updateMatrixWorld(true);
  const old = {}; S.traverse((x) => { old[x.name] = x; });
  const oq = (n) => { const q = Q(); old[n].matrixWorld.decompose(V(), q, V()); return q.normalize(); }, op = (n) => V().setFromMatrixPosition(old[n].matrixWorld);
  const NM2 = (n) => n.replace('wrist', 'hand'), rest = {}, restP = op('pelvis'), kids = { upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', thigh_l: 'calf_l', calf_l: 'foot_l' }; for (const k of Object.keys(kids)) kids[k.replace('_l', '_r')] = kids[k].replace('_l', '_r');
  for (const [n] of BONES) if (old[NM2(n)]) rest[n] = oq(NM2(n));
  const floor = Math.min(op('ball_l').y, op('foot_l').y) - 0.02, feet = Math.max(0, floor); void feet;
  console.log('old body: hips', restP.toArray().map((x) => x.toFixed(3)).join(), 'arm', op('lowerarm_l').sub(op('upperarm_l')).normalize().toArray().map((x) => x.toFixed(2)).join());
  for (const sex of ['m', 'f']) {
    const R = REF[sex], ref = R.W.map((q) => q.clone()), arc = {};
    for (const [n, c] of Object.entries(kids)) { const i = BI[n], d = R.P[BI[c.replace('hand', 'wrist')]].clone().sub(R.P[i]).normalize(), s = op(c).sub(op(n)).normalize(); arc[n] = Q().setFromUnitVectors(d, s); ref[i].premultiply(arc[n]); }
    for (const s of ['l', 'r']) ref[BI['wrist_' + s]].premultiply(arc['lowerarm_' + s]);
    if (!store.grip) store.grip = {}; store.grip[sex] = ['l', 'r'].map((s) => ref[BI['wrist_' + s]].clone().invert().multiply(rest['wrist_' + s]).toArray().map((x) => +x.toFixed(5)));
    for (const clip of gl.animations) {
      if (MOVES[clip.name]) continue;
      const mixer = new THREE.AnimationMixer(S); mixer.clipAction(clip).play(); const fps = 30, nf = Math.max(2, Math.round(clip.duration * fps) + 1), frames = [];
      const fist = /Punch|Sword|Pistol|Driving/.test(clip.name) ? 1 : 0;
      for (let i = 0; i < nf; i++) {
        mixer.setTime(Math.min(clip.duration * i / (nf - 1), clip.duration - 1e-4)); S.updateMatrixWorld(true);
        const W = []; BONES.forEach(([n], b) => { if (rest[n]) W[b] = oq(NM2(n)).multiply(rest[n].clone().invert()).multiply(ref[b]); else { const l = MOVING.indexOf(b), f = l >= 0 && fingers[sex] ? fingers[sex][l].clone() : W[PAR[b]].clone().invert(); if (l >= 0 && fist && /^f[1-4]/.test(n)) f.multiply(Q().setFromAxisAngle(curlAxis(sex, n), n[2] === 'a' ? 1.05 : 1.25)); W[b] = W[PAR[b]].clone().multiply(f); } });
        frames.push({ q: locals(W), p: op('pelvis').divideScalar(restP.y) });
      }
      store(clip.name, sex, 0, clip.duration, fps, frames); mixer.stopAllAction(); S.updateMatrixWorld(true);
    }
  }
}
const mv = pack('moves.bin', { bones: BONES.map((b) => b[0]), parents: PAR, moving: MOVING, grip: store.grip, curl, clips, who: INDEX }, mParts);
console.log(clips.length, 'moves', Math.round(mv / 1024), 'KB; people', Math.round(total / 1024), 'KB', clips.filter((c) => c.natural).map((c) => `${c.sex} ${c.name}${c.variant} ${c.natural}`).join(', '));
process.exit(0);
