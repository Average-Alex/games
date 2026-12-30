// Wheelie City — what people have in their hands, and what they do while they stand about.
//   Things held     a coffee, a shopping bag, a phone (texting, calling or filming), an umbrella once it rains. The arm that
//                   holds it takes its pose from a real recorded movement (folk.js); the legs and the other arm walk on
//   Standing about  waiting, fidgeting, looking at a phone, sipping: somebody changes what they do every few seconds
//   Company         friends who stop turn to each other and take turns talking; a few people sit on the benches
'use strict';

const HELD = { cup: ['Drink_Loop', 'r', 0.9], bag: ['Bag_Loop', 'r', 0.6], brolly: ['Umbrella_Loop', 'l', 1], text: ['Text_Loop', 'r', 1], call: ['Phone_Loop', 'r', 1], film: ['Photo_Loop', 'r', 1] };
const HELD_IN = { Drink_Loop: 'cup', Bag_Loop: 'bag', Umbrella_Loop: 'brolly', Text_Loop: 'text', Phone_Loop: 'call', Photo_Loop: 'film' };
const HELD_FREE = /^(Walk|Idle|Wait|Listen|Drink|Bag|Umbrella|Text|Phone|Photo|Laugh)/;      // (while doing these; running, fighting or falling, the hands are empty)
const _hq = new THREE.Quaternion(), _hq2 = new THREE.Quaternion(), _hq3 = new THREE.Quaternion(), _hup = new THREE.Vector3(1, 0, 0);

// ---------------------------------------------------------------- the things themselves (made once, shared by everyone)
const HELD_GEO = {};
function heldPart(k, make) { return HELD_GEO[k] || (HELD_GEO[k] = make()); }
const heldMat = (k, o) => heldPart('m_' + k, () => new THREE.MeshStandardMaterial(o));
function heldPicture(k, w, h, draw) { return heldPart('t_' + k, () => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }); }
function heldMesh(g, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = quality !== 'low'; m.receiveShadow = quality !== 'low'; g.add(m); return m; }
const HELD_MAKE = {
  // a paper cup: rolled rim, ribbed sleeve, domed lid. +z is up, as a closed hand holds it
  cup(F) {
    const g = new THREE.Group(), n = Math.floor(F.seed * 97) % 4, lathe = (k, p, s = 24) => heldPart(k, () => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(q[0], q[1])), s).rotateX(Math.PI / 2));
    heldMesh(g, lathe('cup', [[0, -0.062], [0.028, -0.062], [0.0285, -0.058], [0.0395, 0.052]]), heldMat('cup' + (n & 1), { color: n & 1 ? '#e9e5dc' : '#a98a66', roughness: 0.75 }));
    const sleeve = heldPart('sleeve', () => { const q = new THREE.CylinderGeometry(0.0378, 0.0328, 0.052, 48, 1, true), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const a = i % 2 ? 1.018 : 1; p.setX(i, p.getX(i) * a); p.setZ(i, p.getZ(i) * a); } q.computeVertexNormals(); return q.rotateX(Math.PI / 2); });
    heldMesh(g, sleeve, heldMat('sleeve' + n, { color: ['#6d4a30', '#26423a', '#33343a', '#8a5a34'][n], roughness: 0.92 }), 0, 0, -0.004);
    heldMesh(g, lathe('lid', [[0.0395, 0.049], [0.0418, 0.05], [0.0418, 0.057], [0.0385, 0.059], [0.0362, 0.068], [0.033, 0.0695], [0.031, 0.0665], [0, 0.0665]]), heldMat('lid' + (n > 1 ? 1 : 0), { color: n > 1 ? '#1c1b1b' : '#efeeea', roughness: 0.38 })); return g;
  },
  // a paper carrier bag: pinched sides, a folded top edge, twisted paper handles. It hangs from the fingers
  bag(F) {
    const g = new THREE.Group(), n = Math.floor(F.seed * 53) % 5, wide = n === 2 ? 0.19 : 0.27, tall = n === 2 ? 0.24 : 0.33;
    const body = heldPart('bag' + (n === 2 ? 's' : 'b'), () => {
      const q = new THREE.BoxGeometry(0.1, tall, wide, 2, 6, 6), p = q.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = (y + tall / 2) / tall, mid = Math.abs(x) < 0.01 && Math.abs(z) > wide / 2 - 0.001; p.setXYZ(i, x * (1 - 0.45 * up * up) + Math.sin(z * 41 + y * 23) * 0.0022, y - tall / 2 - 0.13, mid ? z - Math.sign(z) * 0.022 * (0.3 + up) : z + Math.sin(y * 37) * 0.002); }
      q.computeVertexNormals(); return q;
    });
    const col = ['#b08a5c', '#e8e4da', '#1d1e22', '#b9343a', '#c9a27a'][n], ink = ['#4a3420', '#1c1c20', '#c8a860', '#f4efe6', '#24483c'][n];
    const face = heldPicture('bag' + n, 256, 312, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 26; i++) c.fillRect((i * 97) % w, 0, 1 + (i % 3), h); c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(0, 34, w, 2); c.strokeStyle = c.fillStyle = ink; c.lineWidth = 7; c.beginPath();
      if (n === 0 || n === 4) { c.arc(w / 2, h * 0.52, 46, 0, 7); c.stroke(); c.beginPath(); c.moveTo(w / 2 - 24, h * 0.55); c.quadraticCurveTo(w / 2, h * 0.4, w / 2 + 24, h * 0.55); c.stroke(); } else if (n === 1) { c.fillRect(w * 0.24, h * 0.46, w * 0.52, 9); c.fillRect(w * 0.34, h * 0.54, w * 0.32, 5); } else { c.moveTo(w / 2, h * 0.36); c.lineTo(w / 2 + 34, h * 0.5); c.lineTo(w / 2, h * 0.64); c.lineTo(w / 2 - 34, h * 0.5); c.closePath(); c.stroke(); } });
    heldMesh(g, body, heldPart('bm' + n, () => { const a = new THREE.MeshStandardMaterial({ map: face, roughness: n === 2 ? 0.45 : 0.86 }), b = new THREE.MeshStandardMaterial({ color: col, roughness: 0.86 }), c = new THREE.MeshStandardMaterial({ color: '#2b241c', roughness: 1 }); return [a, a, c, b, b, b]; }));
    const loop = heldPart('loop', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.15, -0.055], [0, -0.07, -0.05], [0, -0.012, -0.028], [0, 0, 0], [0, -0.012, 0.028], [0, -0.07, 0.05], [0, -0.15, 0.055]].map((q) => new THREE.Vector3(...q))), 20, 0.0028, 6)); for (const s of [-1, 1]) { const m = heldMesh(g, loop, heldMat('loop' + (n === 2 || n === 3 ? 1 : 0), { color: n === 2 || n === 3 ? '#222' : '#94714a', roughness: 0.9 })); m.rotation.z = s * -0.16; } return g;
  },
  // an umbrella: eight curved panels between thin ribs, over the holder's head. +z is up the pole
  brolly(F) {
    const g = new THREE.Group(), R = 0.54, n = Math.floor(F.seed * 71) % 7;
    const top = heldPart('canopy', () => {
      const P = [], ix = [], S = 48, K = 7; for (let k = 0; k <= K; k++) for (let i = 0; i <= S; i++) { const a = i / S * TAU, t = k / K, rib = Math.abs(((i / S * 8) % 1) - 0.5) * 2, sag = 1 - 0.075 * (1 - rib * rib) * t; P.push(Math.cos(a) * R * t * sag, Math.sin(a) * R * t * sag, 0.21 * (1 - Math.pow(t, 2.1)) - 0.02 * (1 - rib * rib) * t); }
      for (let k = 0; k < K; k++) for (let i = 0; i < S; i++) { const a = k * (S + 1) + i, b = a + S + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(ix); q.computeVertexNormals(); return q;
    });
    const col = ['#16171b', '#16171b', '#1d2b48', '#16171b', '#7d1f2b', '#2f4a3c', '#c9a23a'][n]; heldMesh(g, top, heldMat('brolly' + col, { color: col, roughness: 0.5, side: THREE.DoubleSide }), 0, 0, 0.72);
    const steel = heldMat('steel', { color: '#8e9298', roughness: 0.3, metalness: 0.9 }); heldMesh(g, heldPart('pole', () => new THREE.CylinderGeometry(0.0045, 0.0045, 1.0, 8).rotateX(Math.PI / 2)), steel, 0, 0, 0.46);
    heldMesh(g, heldPart('crook', () => { const c = new THREE.CatmullRomCurve3([[0, 0, 0.07], [0, 0, -0.02], [0, 0, -0.085], [0, 0.02, -0.115], [0, 0.045, -0.105], [0, 0.052, -0.08]].map((q) => new THREE.Vector3(...q))); return new THREE.TubeGeometry(c, 20, 0.0095, 8); }), heldMat('crook', { color: '#2a1a12', roughness: 0.4 }));
    const ribs = heldPart('ribs', () => { const P = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, at = (t) => [Math.cos(a) * R * t, Math.sin(a) * R * t, 0.72 + 0.21 * (1 - Math.pow(t, 2.1)) - 0.006]; for (let k = 0; k < 5; k++) P.push(...at(k / 5), ...at((k + 1) / 5)); P.push(0, 0, 0.62, ...at(0.5)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return q; });
    g.add(new THREE.LineSegments(ribs, heldPart('m_rib', () => new THREE.LineBasicMaterial({ color: '#777b82' })))); return g;
  },
  // a phone: rounded glass slab with a lit screen. The screen faces +x, +y is its top
  phone(F) {
    const g = new THREE.Group(), n = Math.floor(F.seed * 31) % 4;
    const slab = (w, h, r, d, b) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return b ? new THREE.ExtrudeGeometry(s, { depth: d, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -d) : new THREE.ShapeGeometry(s, 5); };
    heldMesh(g, heldPart('phone', () => slab(0.07, 0.147, 0.011, 0.0055, true).rotateY(Math.PI / 2)), heldMat('phone' + n, { color: ['#15161a', '#c9ccd2', '#2c3a52', '#7a2530'][n], roughness: 0.28, metalness: 0.55 }));
    const pic = heldPicture('screen', 72, 150, (c, w, h) => { c.fillStyle = '#eef2f8'; c.fillRect(0, 0, w, h); c.fillStyle = '#3f74e8'; c.fillRect(0, 0, w, 18); for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#4d86f0' : '#cfd6e2'; c.fillRect(i % 2 ? 24 : 6, 26 + i * 16, 42, 11); } });
    const s = pic && heldMesh(g, heldPart('glass', () => { const q = slab(0.0645, 0.141, 0.009), p = q.attributes.position, u = q.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 0.0645 + 0.5, p.getY(i) / 0.141 + 0.5); return q.rotateY(Math.PI / 2); }), heldPart('m_glass', () => new THREE.MeshStandardMaterial({ color: '#111', emissive: '#fff', emissiveMap: pic, emissiveIntensity: 0.55, roughness: 0.08 })), 0.0016); s.castShadow = false; return g;
  },
};
// where each thing sits against the palm: [out from the palm, along the fingers, towards the thumb], and how it's turned
const HELD_AT = { cup: [0.047, 0.078, 0.006], bag: [0.03, 0.098, 0], brolly: [0.03, 0.08, 0], text: [0.036, 0.1, 0.004], call: [0.036, 0.088, 0.006], film: [0.043, 0.112, -0.006] };

function heldThing(F, kind) {
  const what = kind === 'text' || kind === 'call' || kind === 'film' ? 'phone' : kind; F.things = F.things || {};
  let o = F.things[what]; if (!o) { o = F.things[what] = HELD_MAKE[what](F); o.visible = false; }
  const s = HELD[kind][1], hand = F.bones[F.names.indexOf('wrist_' + s)].getObjectByName('hand_' + s); if (o.parent !== hand) hand.add(o);
  if (o.userData.kind !== kind) { const a = HELD_AT[kind], k = s === 'r' ? -1 : 1; o.userData.kind = kind; o.position.set(a[0] * k, a[1], a[2]); o.rotation.set(0, 0, 0); if (kind === 'text' || kind === 'call') o.rotation.y = Math.PI; if (kind === 'film') o.rotation.y = Math.PI / 2; }
  return o;
}

// ---------------------------------------------------------------- one arm from another movement
const HELD_ARM = { r: ['clavicle_r', 'upperarm_r', 'lowerarm_r', 'wrist_r'], l: ['clavicle_l', 'upperarm_l', 'lowerarm_l', 'wrist_l'] };
for (const s of ['l', 'r']) for (let i = 0; i < 5; i++) HELD_ARM[s].push(`f${i}a_${s}`, `f${i}b_${s}`);
function heldArm(F, name, side, w) {
  const M = FOLK.moves, sex = F.W.H.sex, c = M.H.clips.find((q) => q.sex === sex && q.name === name && !q.variant); if (!c) return; if (!c.q) folkClip(c, F.W.hip);
  const at = (F.t % c.dur) / c.dur * (c.n - 1), i = Math.min(c.n - 2, Math.floor(at)), k = at - i;
  for (const n of HELD_ARM[side]) { const b = F.names.indexOf(n), q = c.q[M.H.moving.indexOf(b)]; if (!q) continue; _hq.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]); _hq2.set(q[i * 4 + 4], q[i * 4 + 5], q[i * 4 + 6], q[i * 4 + 7]); F.bones[b].quaternion.slerp(_hq.slerp(_hq2, k).normalize(), w); }
}
// after each step of the movement (folk.js): put the arm where the thing needs it, and show it
function heldStep(m, d, dist) {
  const F = m.folk, cur = F.cur || '', full = HELD_IN[cur], kind = full || (F.hold && HELD_FREE.test(cur) ? F.hold : null), show = kind && !F.rag && F.lod < 2 && dist < 45;
  for (const k in F.things) F.things[k].visible = false;
  if (kind && F.holding !== kind) { F.holding = kind; F.holdW = full ? 1 : 0; } F.holdW = clamp((F.holdW || 0) + (kind ? d * 3 : -d * 3), 0, 1); if (!show) { if (!kind) F.holding = null; return; }
  const [clip, side, much] = HELD[kind]; if (!full) heldArm(F, clip, side, much * F.holdW);
  if (!full && kind === 'text') F.bones[4].quaternion.premultiply(_hq.setFromAxisAngle(folkAxes(F).neckLeft, 0.42 * F.holdW));        // (eyes on the phone)
  const o = heldThing(F, kind); o.visible = true;
  // a bag always hangs straight down, whatever the hand does, and swings a little behind it
  if (kind === 'bag') { m.root.updateWorldMatrix(true, false); let b = o.parent, q = _hq.identity(); const L = []; while (b && b !== m.root) { L.push(b); b = b.parent; } for (let i = L.length - 1; i >= 0; i--) q.multiply(L[i].quaternion); o.quaternion.copy(q.invert()).multiply(_hq3.setFromAxisAngle(_hup, /Walk/.test(cur) ? Math.sin(F.t * 5.2 + F.seed * 9) * 0.1 : Math.sin(F.t * 1.3) * 0.02)); }
}

// ---------------------------------------------------------------- what somebody on the street carries, and does while standing
function carryPick(p) {
  const m = p.model, F = m && m.folk; if (!F) return; F.stroll = true; F.hold = null; p.brolly = Math.random() < 0.62; p.poseT = 0; p.act = ''; if (m.kid) return;
  const office = F.W.role === 'office', a = Math.random(); F.hold = p.busy === 'phone' ? (a < 0.7 ? 'text' : 'call') : a < (office ? 0.3 : 0.15) ? 'cup' : a < (office ? 0.34 : 0.31) && F.W.role !== 'worker' ? 'bag' : null; p.has = F.hold;
  // everyone walks at the pace their own walk was filmed at, give or take; some are in a hurry
  const n = folkPace(F); p.v = (Math.random() < 0.18 && m.age !== 'old' && F.hold !== 'text' ? 1.62 + Math.random() * 0.3 : clamp(n * (0.92 + Math.random() * 0.2), 0.75, 1.5)) * (m.stride || 1) * (m.age === 'old' ? 0.8 : 1);
}
// out comes the umbrella when it starts to rain, and away when it stops
function carryWeather(p) { const F = p.model.folk, wet = WX.rain > 0.25 && p.brolly && !p.model.kid; if (wet !== (F.hold === 'brolly')) F.hold = wet ? 'brolly' : p.has || null; }
// what to do now: the name of a movement
function standAct(p, d) {
  const F = p.model.folk, near = p.chat && p.chat.on && p.chat.chat === p && !p.chat.dead && !p.chat.knock && !p.chat.flee ? p.chat : null;
  if (p.chat && !near) p.chat = null;
  if (p.pose === 'film' && p.watch) { F.hold = F.hold === 'brolly' ? F.hold : 'film'; return 'Idle_Loop'; }
  if (p.watch && S.theta > 0.3) return p.phase % 1 < 0.4 ? 'Clap_Loop' : 'Cheer_Loop'; if (p.dance && F.hold !== 'brolly') return 'Dance_Loop';
  if (F.hold === 'film') F.hold = p.has || null; p.poseT -= d;
  if (near) { if (p.poseT <= 0) { p.poseT = near.poseT = 4 + Math.random() * 7; const t = p.act !== 'Idle_Talking_Loop'; p.act = t ? 'Idle_Talking_Loop' : Math.random() < 0.18 ? 'Laugh_Loop' : 'Listen_Loop'; near.act = t ? (Math.random() < 0.12 ? 'Laugh_Loop' : 'Listen_Loop') : 'Idle_Talking_Loop'; } return p.act || 'Listen_Loop'; }
  if (p.calling) return 'Phone_Loop'; if (F.hold === 'brolly') return 'Umbrella_Loop';
  if (p.poseT <= 0 || !p.act) {
    p.poseT = 7 + Math.random() * 9; const a = Math.random(), was = p.act;
    p.act = p.model.kid ? (a < 0.5 ? 'Idle_Loop' : 'Wait_Loop') : p.has === 'cup' && a < 0.75 ? 'Drink_Loop' : p.has === 'bag' && a < 0.7 ? 'Bag_Loop' : (p.has === 'text' || p.has === 'call') && a < 0.7 ? HELD[p.has][0] : a < 0.2 ? 'Text_Loop' : a < 0.28 ? 'Phone_Loop' : a < 0.4 ? 'Idle_Loop' : 'Wait_Loop';
    if (p.act === was) p.model.cur = null;       // (the same again: another way of doing it)
  }
  return p.act;
}
// two friends who have stopped stand face to face; setting off, they fall in side by side again
function chatStep(p, q, d) {
  const stood = q.idle > 0 && !q.watch, k = p.chatK = clamp((p.chatK || 0) + (stood ? d : -d) * 0.7, 0, 1), s = k * k * (3 - 2 * k); if (stood && p.chat !== q) { p.chat = q; q.chat = p; p.poseT = q.poseT = 0; } if (!stood && p.chat) { p.chat = null; q.chat = null; }
  p.s = clamp(q.s + 0.98 * s, 0, MAP.eLen[q.e]); return s;
}

// ---------------------------------------------------------------- sitting on a bench
const SEATS = new Map();      // every bench standing at the moment, by where it is (street.js)
function seatAdd(x, z, yaw, y) { SEATS.set(Math.round(x * 2) + ',' + Math.round(z * 2), { x, z, yaw, y, who: null }); }
function seatFind() {
  const L = []; for (const [k, s] of SEATS) { const d = Math.hypot(s.x - S.x, s.z - S.z); if (d > 420) SEATS.delete(k); else if (d > 26 && d < 130 && !(s.who && s.who.seat === s && s.who.on) && !(s.chair && STREET.gone.has(s.chair))) L.push(s); } if (C.lively && L.length) return livelySeat(L); return L.length ? L[Math.floor(Math.random() * L.length)] : null;
}
function seatTake(p, at) {
  if (!p.model || !p.model.folk || p.model.kid || WX.rain > 0.15) return false; const s = at || seatFind(); if (!s) return false; const o = s.act || s.chair ? 0 : Math.random() < 0.5 ? 0.44 : -0.44, q = roadQuery(s.x, s.z, 30, pedEdge); if (q.e < 0) return false;
  Object.assign(p, { on: true, seat: s, e: q.e, s: q.s, dir: 1, side: q.side || 1, off: 2.3, knock: null, dodge: 0, idle: 30 + Math.random() * 90, pose: 'stand', watch: null, busy: '', dance: false, hp: 100, dead: false, flee: null, robbed: false, stagger: 0, mate: null, chat: null, jx: 0, jz: 0, want: 0, slow: 1, lat: 0, leapT: 0, x: s.x + Math.cos(s.yaw) * o, z: s.z - Math.sin(s.yaw) * o, yaw: s.yaw });
  carryPick(p); p.run = false; p.model.folk.hold = s.act ? null : s.chair && Math.random() < 0.6 ? 'cup' : p.has === 'cup' ? 'cup' : Math.random() < 0.45 ? 'text' : null; s.who = p; p.g.visible = true; p.g.position.set(p.x, s.y, p.z); p.g.rotation.set(0, p.yaw, 0); p.model.cur = null; p.model.mixer.stopAllAction(); return true;
}
function seatStep(p, d, dist) {
  const s = p.seat, up = () => { s.who = null; p.seat = null; snapPed(p); p.idle = 0; }; if (s.chair && !p.robbed) { p.watch = null; if (p.reg) p.idle = 60; cafeTalk(p, s, d); }          // (they've a table: they stay at it, and watch from there)
  if (p.watch || p.robbed || p.calling || COMING.v > 4 && dist < (s.act || s.chair ? 5 : 14) || s.chair && STREET.gone.has(s.chair)) { const w = p.watch; up(); p.watch = w; p.idle = w ? 5 : 0; return; } p.idle -= d; if (p.idle <= 0 || WX.rain > 0.2) { up(); return; }
  personPlay(p.model, s.act ? livelyAct(p, s, d) : 'Sit_Loop', 0.4, 1); p.animT = (p.animT || 0) + d; if (dist < (s.chair ? 28 : 70) || p.animT > (s.chair && dist > 45 ? 0.16 : 0.1)) { p.model.mixer.update(p.animT); p.animT = 0; } p.body.rotation.set(0, 0, 0); p.g.position.set(p.x, s.y, p.z); p.g.rotation.set(0, p.yaw, 0);
}
