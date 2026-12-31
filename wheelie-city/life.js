// Wheelie City — street life: pedestrians on the sidewalks, and trains on the real transit lines you can ride.
'use strict';

// ---------------------------------------------------------------- pedestrians
const PED = (() => {
  // body parts built around their pivots: legs and arms swing from hip and shoulder
  // lathe profiles [radius, height]: tapered, rounded limbs and a shaped torso instead of boxes
  const lat = (pts, seg = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const leg = merge([lat([[0.0, -0.86], [0.045, -0.85], [0.05, -0.7], [0.062, -0.55], [0.058, -0.45], [0.072, -0.38], [0.085, -0.15], [0.088, 0], [0.0, 0.02]])]);
  const shoe = new THREE.SphereGeometry(1, 10, 6); shoe.scale(0.065, 0.05, 0.13); shoe.translate(0, -0.86, 0.045);
  const arm = merge([lat([[0.0, -0.6], [0.04, -0.59], [0.045, -0.4], [0.05, -0.3], [0.056, -0.12], [0.055, 0], [0.0, 0.03]], 10)]);
  const hand = new THREE.SphereGeometry(1, 8, 6); hand.scale(0.04, 0.06, 0.035); hand.translate(0, -0.64, 0.01);
  const torso = lat([[0.165, 0.92], [0.17, 1.02], [0.18, 1.18], [0.2, 1.36], [0.205, 1.45], [0.175, 1.53], [0.08, 1.57], [0.0, 1.58]], 16); torso.scale(1.12, 1, 0.64);
  const neck = new THREE.CylinderGeometry(0.048, 0.056, 0.12, 8); neck.translate(0, 1.6, 0);
  const head = new THREE.SphereGeometry(0.115, 14, 10); head.scale(0.88, 1.08, 0.97); head.translate(0, 1.74, 0.01);
  const nose = new THREE.SphereGeometry(0.02, 6, 4); nose.scale(0.8, 1, 1.2); nose.translate(0, 1.73, 0.12);
  const hair = new THREE.SphereGeometry(0.122, 14, 8, 0, TAU, 0, Math.PI * 0.55); hair.scale(0.9, 1.05, 1); hair.translate(0, 1.76, -0.005);
  const hips = lat([[0.0, 0.84], [0.16, 0.86], [0.18, 0.95], [0.165, 1.04]], 16); hips.scale(1.15, 1, 0.7);
  return { leg, shoe, arm, hand, torso, neck, head: merge([head, nose]), hair, hips };
})();
const PED_SKIN = ['#f1c9a5', '#e0ac85', '#c68a5e', '#9a6440', '#6e4428', '#f5d6bd'];
const PED_TOP = ['#2c3e66', '#8a1c2a', '#e8e4dc', '#2a2a2e', '#3f6b3a', '#d8a028', '#6a3a7a', '#1f7a8a', '#c85a2a', '#7d8590', '#e05a8a'];
const PED_LEGS = ['#1f2533', '#3a3a3e', '#2a3a5a', '#5a4a3a', '#14161a', '#7a7466', '#28324a'];
const PED_HAIR = ['#1a1410', '#3a2618', '#6a4a2a', '#b08a4a', '#8a8a8a', '#2a1a10'];
const pedMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const peds = [];
function colorGeo(geo, hex) {
  const g = geo.clone(), c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function mergeColored(parts) {
  const geos = parts.map(([geo, hex]) => colorGeo(geo.index ? geo.toNonIndexed() : geo, hex));
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) { const k = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += k; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
function buildPeds() {
  for (const p of peds) { scene.remove(p.g); if (p.model) p.model.mixer.stopAllAction(); else p.g.traverse((o) => o.geometry && o.geometry.dispose()); }   // (model people share their geometry)
  peds.length = 0;
  // real people (people.js) once their models are loaded; until then (or if they fail) the simple built ones
  if (typeof PEOPLE !== 'undefined' && PEOPLE.ready) {
    const N = quality === 'low' ? 10 : quality === 'ultra' ? 34 : quality === 'high' ? 26 : 16;
    for (let i = 0; i < Math.round(N * (C.lively || 1)); i++) {
      const r = mulberry(i * 977 + 13), m = makePed(r, { kids: true });
      const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.add(m.root);
      g.scale.setScalar(m.size);      // (tall, short, children: people.js)
      const dummy = () => new THREE.Object3D();
      g.visible = false; scene.add(g);
      peds.push({ g, body, model: m, legL: dummy(), legR: dummy(), armL: dummy(), armR: dummy(), on: false, x: 0, z: 0, yaw: 0, phase: r() * TAU, knock: null, dodge: 0, hitCd: 0 });
    }
    cafeFolk(); roughFolk();
    return;
  }
  if (typeof loadPeople === 'function' && !PEOPLE.failed) loadPeople().then((ok) => { if (ok && MAP) buildPeds(); if (ok && typeof rig !== 'undefined' && rig) attachRiderModel(rig); });
  const N = quality === 'low' ? 14 : quality === 'ultra' ? 84 : quality === 'high' ? 54 : 30;
  for (let i = 0; i < Math.round(N * (C.lively || 1)); i++) {
    const r = mulberry(i * 977 + 13), skin = pick(r, PED_SKIN), top = pick(r, PED_TOP), legs = pick(r, PED_LEGS), hair = pick(r, PED_HAIR);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(new THREE.Mesh(mergeColored([[PED.torso, top], [PED.hips, legs], [PED.neck, skin], [PED.head, skin], [PED.hair, hair]]), pedMat));
    const limb = (geo, hand, hex, x, y) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); pv.add(new THREE.Mesh(mergeColored([[geo, hex], [hand, hand === PED.shoe ? '#222' : skin]]), pedMat)); body.add(pv); return pv; };
    const legL = limb(PED.leg, PED.shoe, legs, 0.1, 0.9), legR = limb(PED.leg, PED.shoe, legs, -0.1, 0.9);
    const armL = limb(PED.arm, PED.hand, top, 0.245, 1.5), armR = limb(PED.arm, PED.hand, top, -0.245, 1.5);
    // people come in all heights and builds
    const sc = 0.88 + r() * 0.24, wide = 0.9 + r() * 0.24; g.scale.set(sc * wide, sc, sc * (0.95 + (wide - 1) * 0.6));
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.visible = false; scene.add(g);
    peds.push({ g, body, legL, legR, armL, armR, on: false, x: 0, z: 0, yaw: 0, phase: r() * TAU, knock: null, dodge: 0, hitCd: 0 });
  }
}
const pedEdge = (e) => { const R = RC[MAP.eCls[e]]; return R.walk || R.path; };
function spawnPed(p) {
  if (FOLK.ok) folkSwap(p);
  p.kid = !!(p.model && p.model.kid);
  if (p.kid) return spawnKid(p);
  if (p.model && p.model.folk && p.model.folk.rag) { p.model.folk.rag = null; p.model.cur = p.model.curA = null; }
  p.hp = 100; p.bleedT = 0; p.hits = 0;          // (a fresh person each time the slot is reused)
  if (typeof rollTemper === 'function') rollTemper(p);   // scared, tough, a knife, a gun (fight.js)
  p.seat = null; if (Math.random() < (C.lively ? 0.5 : 0.16) && seatTake(p)) return true;       // (on a bench: carry.js)
  for (let tries = 0; tries < 10; tries++) {
    const a = Math.random() * TAU, d = 30 + (C.lively ? Math.random() ** 1.6 : Math.random()) * 110, x = S.x + Math.sin(a) * d, z = S.z + Math.cos(a) * d;
    const q = roadQuery(x, z, 30, pedEdge); if (q.e < 0) continue;
    const R = RC[MAP.eCls[q.e]]; if (C.lively && tries < 6 && MAP.eCls[q.e] > 4) continue;          // (mostly where the shops are)
    const idle = Math.random() < 0.22;
    Object.assign(p, { on: true, e: q.e, s: q.s, dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, v: 0.95 + Math.random() * 0.75, knock: null, dodge: 0,
      idle: idle ? 6 + Math.random() * 18 : 0, pose: idle ? pick(Math.random, IDLE_POSES) : 'stand', watch: null, busy: Math.random() < 0.25 ? 'phone' : '',
      dance: idle && Math.random() < (C.night ? 0.12 : 0.03), hp: 100, dead: false, flee: null, robbed: false, stagger: 0, mate: null, jx: 0, jz: 0, want: 0, slow: 1, lat: 0 });
    p.off = R.path ? (Math.random() - 0.5) * 1.2 : MAP.eHW[q.e] + 1.0 + Math.random() * 1.0;
    if (p.model && p.model.age === 'old') p.v = 0.6 + Math.random() * 0.35;
    p.chat = null; carryPick(p);
    pedPlace(p);
    if (buildingAt(p.x, p.z, 0.3) >= 0 || hitAt(p.x, p.z, 0.3)) continue;
    p.g.visible = true; p.g.position.set(p.x, p.off > 1.5 ? CURB : 0.03, p.z); p.g.rotation.set(0, p.yaw, 0);
    livelyRun(p); if (!p.run && (!idle || Math.random() < 0.6)) maybeMate(p);
    return true;
  }
  return false;
}
function pedPlace(p) {
  edgePoint(p.e, p.s, EP);
  const nx = -EP.tz, nz = EP.tx, o = p.off * p.side + p.dodge;
  p.x = EP.x + nx * o + (p.jx || 0); p.z = EP.z + nz * o + (p.jz || 0); p.yaw = Math.atan2(EP.tx * p.dir * p.v + nx * (p.lat || 0) + (p.wx || 0), EP.tz * p.dir * p.v + nz * (p.lat || 0) + (p.wz || 0));
}
function updatePeds(d) {
  if (!MAP) return;
  updateCalls(d); crowdSteer(d); comingAt();
  const want = peds.length - CAFE.n - ROUGH.pool.reduce((n, p) => n + (peds.includes(p) ? 1 : 0), 0), bx = S.x, bz = S.z, fx = Math.sin(S.psi), fz = Math.cos(S.psi);
  let active = 0;
  for (const p of peds) {
    if (!p.on) continue;
    if (!p.reg && !p.mine) active++;
    const dist = Math.hypot(p.x - bx, p.z - bz); if (p.reg && cafeGone(p, dist)) continue;
    if (p.parent && (!p.parent.on || p.parent.dead)) { p.parent.child = null; p.parent = null; p.on = false; p.g.visible = false; continue; }   // (a child goes with their parent)
    if (dist > 180 && !p.knock && !p.keep) { if (p.child) { p.child.on = false; p.child.g.visible = false; p.child.parent = null; p.child = null; } p.on = false; p.g.visible = false; p.dead = false; p.flee = null; p.bleedT = 0; p.hits = 0; continue; }
    p.hitCd -= d;
    if (p.rough) { if (p.knock || p.flee || p.fight || p.dead) roughUp(p); else { roughStep(p, d, dist); continue; } }          // (somebody living on the street: hood.js)
    if (p.dead) {
      // down for good: lies there a while, then is gone
      p.deadT += d;
      if (p.model && p.model.folk && p.model.folk.rag) { if (p.model.folk.rag.t < 9) ragStep(p.model.folk, d, p.x, p.z, p.x, p.z); }
      else if (p.model) { p.animT = (p.animT || 0) + d; if (p.animT > 0.05) { p.model.mixer.update(p.animT); p.animT = 0; } }
      if (p.deadT > 30 || dist > 120) { p.on = false; p.g.visible = false; p.dead = false; p.bleedT = 0; p.hits = 0; }
      continue;
    }
    if (p.crew && !p.knock) { if (isCrew(p)) { crewStep(p, d); continue; } p.crew = null; }          // (a rider going back to their bike: bots.js)
    // fighting you (fight.js), or at work by an aircraft
    if (p.fight && !p.knock) { fightStep(p, d, dist); continue; }
    if (p.post && !p.knock && !p.flee) { postStep(p, d, dist); continue; }
    if (p.seat && (p.knock || p.flee)) { p.seat.who = null; p.seat = null; }
    if (p.seat) { seatStep(p, d, dist); continue; }
    if (p.flee && !p.knock) { fleeStep(p, d, dist); continue; }
    if (p.knock) {
      // knocked flying: tumble, land, lie there a moment, get up angry
      const k = p.knock;
      k.vy -= G * d; p.x += k.vx * d; p.z += k.vz * d; k.y += k.vy * d;
      if (k.y < 0) { k.y = 0; if (k.vy < -2) sfx.bodyHit(Math.min(1, -k.vy / 8)); k.vy = Math.abs(k.vy) * 0.25; k.vx *= 0.55; k.vz *= 0.55; k.spin *= 0.5; if (Math.hypot(k.vx, k.vz) < 0.3) k.down += d; }
      k.rot += k.spin * d;
      if (p.model) {
        // a real person: thrown (tumbling), then the fall animation takes over on the ground
        const F = p.model.folk;
        if (F) {        // (limp: folk.js)
          if (!F.rag) { p.body.rotation.set(0, 0, 0); ragStart(F, p.g.position.x, p.g.position.z, [k.vx, k.vy, k.vz], -k.spin * 0.6, Math.atan2(k.vx, k.vz)); p.model.mixer.stopAllAction(); p.model.cur = p.model.curA = null; }
          p.g.position.set(p.x, 0.03, p.z); ragStep(F, d, p.x, p.z, p.x, p.z);
          if (p.hp <= 0 && k.down > 0.4) { p.knock = null; killPed(p, p.x - k.vx, p.z - k.vz); continue; }
          if (k.down > (p.crew ? 1.6 : 3)) { p.knock = null; ragEnd(F); if (isCrew(p)) continue; snapPed(p); say(p, pick(Math.random, PED_CURSES), false); }
          continue;
        }
        p.g.position.set(p.x, k.y, p.z);
        if (k.y > 0.05) { p.body.rotation.x = k.rot * 0.4; personPlay(p.model, 'Hit_Chest', 0.1); }
        else { p.body.rotation.x = lerp(p.body.rotation.x, 0, Math.min(1, d * 8)); personPlay(p.model, 'Death01', 0.15); }
        p.model.mixer.update(d);
        if (p.hp <= 0 && k.down > 0.4) { const kx = k.vx, kz = k.vz; p.knock = null; p.body.rotation.x = 0; killPed(p, p.x - kx, p.z - kz); continue; }
        if (k.down > 3) { p.knock = null; p.body.rotation.x = 0; snapPed(p); say(p, pick(Math.random, PED_CURSES), false); }
        continue;
      }
      p.g.position.set(p.x, k.y + 0.15, p.z);
      p.body.rotation.x = k.y > 0.05 ? k.rot : lerp(p.body.rotation.x, -Math.PI / 2, Math.min(1, d * 6));
      p.armL.rotation.x = Math.sin(k.rot * 3) * 1.4; p.armR.rotation.x = -Math.sin(k.rot * 3) * 1.4;
      if (p.hp <= 0 && k.down > 0.4) { p.knock = null; killPed(p, p.x - 1, p.z); continue; }
      if (k.down > 3) { p.knock = null; p.body.rotation.x = 0; snapPed(p); say(p, pick(Math.random, PED_CURSES), false); }
      continue;
    }
    // look out for the bike: step aside if it's coming at you
    if (dodgeStep(p, d, dist)) { /* jumping out of the way */ }
    else { if (p.parent || p.idle > 0) p.dodge *= Math.exp(-d * 0.8); else crowdStep(p, d); if (dist > 12) p.yelled = false; }
    // walk the sidewalk, turning at junctions (a child keeps to their parent's side)
    // (round a corner: what's left of the way over to the new pavement, walked off at their own pace)
    if (p.jx || p.jz) { const j = Math.hypot(p.jx, p.jz), k = Math.max(0, j - p.v * 1.15 * d) / j; p.wx = -p.jx / j * p.v * 1.2; p.wz = -p.jz / j * p.v * 1.2; p.jx *= k; p.jz *= k; if (j < 0.1) p.jx = p.jz = p.wx = p.wz = 0; }
    if (p.parent) kidFollow(p);
    else if (p.mate && mateFollow(p, d)) { /* beside their friend */ }
    else if (p.idle > 0) p.idle -= d;
    else if (!(p.leapT > 0)) {
      p.s += p.v * (p.slow || 1) * p.dir * d * (p.jx || p.jz ? 0.35 : 1);
      const L = MAP.eLen[p.e];
      if (p.s > L || p.s < 0) {
        const node = p.s > L ? MAP.eB[p.e] : MAP.eA[p.e];
        const opts = [];
        for (let k = MAP.adjS[node]; k < MAP.adjS[node + 1]; k++) { const ent = MAP.adj[k], e2 = ent >> 1; if (e2 !== p.e && pedEdge(e2)) opts.push(ent); }
        if (opts.length) {
          const ox = p.x, oz = p.z; p.jx = p.jz = p.wx = p.wz = 0; p.dodge = 0;
          const ent = opts[Math.floor(Math.random() * opts.length)], e2 = ent >> 1, fromA = (ent & 1) === 0;
          const keepSide = p.side * (p.dir > 0 ? 1 : -1);
          p.e = e2; p.dir = fromA ? 1 : -1; p.s = fromA ? 0.2 : MAP.eLen[e2] - 0.2;
          p.side = keepSide * p.dir;
          const R = RC[MAP.eCls[e2]]; p.off = R.path ? (Math.random() - 0.5) * 1.2 : MAP.eHW[e2] + 1.0 + Math.random();
          pedPlace(p); p.jx = ox - p.x; p.jz = oz - p.z; if (Math.hypot(p.jx, p.jz) > 26) p.jx = p.jz = 0;
        } else { p.dir = -p.dir; p.s = clamp(p.s, 0, L); }
      }
    }
    pedPlace(p);
    if (buildingAt(p.x, p.z, 0.15) >= 0 && (p.jx || p.jz)) { p.jx = p.jz = p.wx = p.wz = 0; pedPlace(p); }
    if (buildingAt(p.x, p.z, 0.15) >= 0) { p.dir = -p.dir; p.s += p.dir * 0.5; pedPlace(p); }
    // walk cycle: stride and arm swing grow with pace, hips sway and the shoulders counter-twist; standing still,
    // people are on their phone, texting, arms folded, or watching (and filming) whatever just happened
    const leap = p.leapT > 0, walking = p.idle <= 0 || leap;
    p.phase += (walking ? p.v * 5.2 : 0) * d;
    p.breath = (p.breath || 0) + d;
    const sw = walking ? Math.sin(p.phase) : 0, amp = 0.38 + p.v * 0.14;
    if (p.model) {
      // real animation clips: walking (brisk walkers jog), standing about, chatting on the phone, and the odd dancer
      const m = p.model; if (m.folk) { if (walking && m.folk.hold === 'film') m.folk.hold = p.has || null; carryWeather(p); }
      if (walking) personPlay(m, leap ? 'Jog_Fwd_Loop' : p.v / (m.stride || 1) > 1.55 ? (m.folk && !p.run ? 'Walk_Fast_Loop' : 'Jog_Fwd_Loop') : p.busy === 'phone' && !m.folk ? 'Walk_Formal_Loop' : 'Walk_Loop', 0.3, (leap ? 1.35 : p.v / (m.stride || 1) > 1.55 ? p.v / (m.folk && !p.run ? 1.8 : 3.2) : p.v * (p.slow || 1) / 1.3) / (m.stride || m.size || 1));
      else if (m.folk) personPlay(m, standAct(p, d), 0.45, 1);
      else personPlay(m, p.pose === 'phone' || p.pose === 'text' ? 'Idle_Talking_Loop' : p.dance ? 'Dance_Loop' : 'Idle_Loop', 0.4, 1);
      // animate the ones near you every frame, the far ones less often
      p.animT = (p.animT || 0) + d;
      if (dist < 70 || p.animT > 0.1) { m.mixer.update(p.animT); p.animT = 0; }
      if (!walking && p.watch) p.yaw = Math.atan2(p.watch[0] - p.x, p.watch[1] - p.z); else if (!walking && p.chat) p.yaw = Math.atan2(p.chat.x - p.x, p.chat.z - p.z);
      p.body.rotation.set(0, 0, 0);
      p.g.position.set(p.x, p.off > 1.5 ? CURB : 0.03, p.z);
    } else if (walking) {
      p.legL.rotation.set(sw * amp, 0, 0); p.legR.rotation.set(-sw * amp, 0, 0);
      if (p.busy === 'phone') { p.armL.rotation.set(-sw * amp * 0.8, 0, 0.06); p.armR.rotation.set(-1.2, 0, 0.3); }     // eyes on the phone while walking
      else { p.armL.rotation.set(-sw * amp * 0.85, 0, 0.07); p.armR.rotation.set(sw * amp * 0.85, 0, -0.07); }
      p.body.rotation.set(0.04, sw * 0.07, Math.cos(p.phase) * 0.025);
    } else {
      p.legL.rotation.set(0, 0, 0); p.legR.rotation.set(0, 0, 0);
      const P = IDLE_ARMS[p.pose] || IDLE_ARMS.stand, br = Math.sin(p.breath * 1.6) * 0.02;
      p.armL.rotation.set(P[0] + br, 0, P[1]); p.armR.rotation.set(P[2] + br, 0, P[3]);
      p.body.rotation.set(br * 0.5, 0, Math.sin(p.breath * 0.4) * 0.02);       // shifting weight
      if (p.watch) p.yaw = Math.atan2(p.watch[0] - p.x, p.watch[1] - p.z);
    }
    if (!p.model) p.g.position.set(p.x, (p.off > 1.5 ? CURB : 0.03) + Math.abs(Math.cos(p.phase)) * 0.035 * (walking ? 1 : 0), p.z);
    p.g.rotation.y += wrapPi(p.yaw - p.g.rotation.y) * Math.min(1, d * 8);
    if (p.idle <= 0 && p.watch) p.watch = null;
    // getting hit
    if (!S.crashed && !S.riding && p.hitCd <= 0 && S.v > 1.5 && !p.kid && bikeAbove(p.x, p.z) < 1.5) {      // (jump over them and you miss)
      const B = BIKES[bikeKey], hx = S.x + fx * B.L * 0.5, hz = S.z + fz * B.L * 0.5;
      if (Math.hypot(p.x - hx, p.z - hz) < 0.75) hitPed(p);
    }
  }
  if (active < want && Math.random() < d * (C.lively ? 9 : 4)) { const p = hoodPed(); if (p) spawnPed(p); }
  roughFrame(d);
  if (CAFE.n) cafeFill(d);
}
// something coming at them fast (your bike, your car, or you at a run): out of its way, along or across the pavement,
// whichever gets them clear, the side they're already nearer to. (true: they're busy doing that)
const COMING = { x: 0, z: 0, vx: 0, vz: 0, v: 0, w: 0 };
function comingAt() {
  const T = COMING, F = FOOT; T.v = 0;
  if (F.on) { if (F.store || F.air) return T; if (F.car) { const D = DRIVE; T.x = F.car.x; T.z = F.car.z; T.vx = Math.sin(D.yaw) * D.v; T.vz = Math.cos(D.yaw) * D.v; T.w = (F.car.T.W || 1.9) / 2 + 0.9; } else { if (F.v < 2.6) return T; T.x = F.x; T.z = F.z; T.vx = Math.sin(F.yaw) * F.v; T.vz = Math.cos(F.yaw) * F.v; T.w = 0.75; } }
  else { if (S.crashed || S.riding || (S.y || 0) > 2.2) return T; T.x = S.x; T.z = S.z; T.vx = Math.sin(S.psi) * S.v; T.vz = Math.cos(S.psi) * S.v; T.w = 1.25; }
  T.v = Math.hypot(T.vx, T.vz); return T;
}
function dodgeStep(p, d, dist) {
  p.leapT = Math.max(0, (p.leapT || 0) - d);
  const T = COMING; if (dist > 45 || T.v < 2.4) return p.leapT > 0;
  const ux = T.vx / T.v, uz = T.vz / T.v, rx = p.x - T.x, rz = p.z - T.z, ahead = rx * ux + rz * uz; if (ahead < -1.2 || ahead > T.v * 1.9 + 2.5) return p.leapT > 0;
  const lx = rx - ux * ahead, lz = rz - uz * ahead, miss = Math.hypot(lx, lz), room = T.w + 0.55; if (miss > room) return p.leapT > 0;
  // (they hear it a second or two off; the slow and the distracted a bit later)
  if (p.leapT <= 0 && ahead > T.v * (p.busy === 'phone' || p.pose === 'text' ? 1.15 : 1.75) + 1.5) return false;
  edgePoint(p.e, p.s, EP); const nx = -EP.tz, nz = EP.tx, cross = Math.abs(ux * EP.tz - uz * EP.tx);          // (cross: 0 along the street, 1 straight across it)
  if (p.leapT <= 0) { p.leapN = lx * nx + lz * nz >= 0 ? 1 : -1; p.leapS = lx * EP.tx + lz * EP.tz >= 0 ? 1 : -1; if (miss < 0.35 && p.off > 1.5) p.leapN = p.side; if (buildingAt(p.x + nx * p.leapN * 1.1, p.z + nz * p.leapN * 1.1, 0.25) >= 0) p.leapN = -p.leapN; }
  p.leapT = 0.35; const sp = Math.min(4.6, 2.6 + T.v * 0.12) * d, wx = p.x + nx * p.leapN * sp * 4, wz = p.z + nz * p.leapN * sp * 4;
  if (cross < 0.8 && Math.abs(p.dodge) < 3.4 && buildingAt(wx, wz, 0.2) < 0) { p.dodge += p.leapN * sp; p.lat = p.leapN * 3; }
  if (cross > 0.45) { p.s = clamp(p.s + p.leapS * sp, 0.3, MAP.eLen[p.e] - 0.3); if (cross >= 0.8) p.dir = p.leapS; }
  if (!p.yelled && ahead < 9) { p.yelled = true; if (Math.random() < 0.45) say(p, pick(Math.random, PED_DODGE), false); }
  return true;
}
function snapPed(p) {
  const q = roadQuery(p.x, p.z, 30, pedEdge);
  if (q.e < 0) { p.on = false; p.g.visible = false; return; }
  p.e = q.e; p.s = q.s; p.dodge = 0; p.idle = 2; p.mate = null; p.jx = p.jz = p.wx = p.wz = p.lat = 0;
  const R = RC[MAP.eCls[q.e]]; p.off = R.path ? 0 : MAP.eHW[q.e] + 1.4; p.side = q.side;
}
// knocked flying by a vehicle going (fx, fz) at v
function runDown(p, fx, fz, v) {
  p.knock = { vx: fx * v * 0.75 + (Math.random() - 0.5) * 2, vz: fz * v * 0.75 + (Math.random() - 0.5) * 2, vy: 2 + v * 0.18, y: 0.1, rot: 0, spin: -(4 + v * 0.5), down: 0 };
  p.hitCd = 4;
  sfx.bodyHit(Math.min(1.2, v / 10)); flash(0.35); S.shake = Math.max(S.shake, reduceMotion ? 0 : 0.2);
  // they're hurt, more the faster you were going, and bleed (a hard hit can kill: they don't get up)
  p.hp = (p.hp ?? 100) - (10 + v * 9); p.idle = 0; p.leapT = 0;
  bloodHit(p, p.g.position.y || 0, p.x - fx, p.z - fz, 'car'); p.bleedT = Math.max(p.bleedT || 0, 20);
  say(p, pick(Math.random, PED_HURT), false);
  if (!isCrew(p)) popup(p.hp <= 0 ? 'Hit a pedestrian · they’re not moving' : 'Hit a pedestrian', 'bad');
}
function hitPed(p) {
  const v = S.v; runDown(p, Math.sin(S.psi), Math.cos(S.psi), v);
  reportCrime(p.x, p.z, 1.2, true, { outside: true });     // (a crash is loud: anyone round about hears it)
  bikeBump(v);
}
// what hitting somebody does to you: it knocks the speed off and the bike about; you hold on to it
function bikeBump(v) { S.v *= v < 3.5 ? 0.4 : 0.72; S.wob += (Math.random() - 0.5) * Math.min(4, v * 0.25); S.steer += (Math.random() - 0.5) * 0.08; }
// standing poses: [left arm forward, left arm out, right arm forward, right arm out] (radians)
const IDLE_POSES = ['phone', 'text', 'text', 'fold', 'stand', 'stand'];
const IDLE_ARMS = { stand: [0.04, 0.08, 0.04, -0.08], phone: [0.04, 0.08, -1.25, 0.32], text: [-1.15, -0.3, -1.15, 0.3], fold: [-0.75, -0.75, -0.75, 0.75], film: [-1.55, -0.15, -1.55, 0.15] };
// A crash nearby: people stop, turn to look, and some get their phones out
function pedsReact(x, z) {
  for (const p of peds) {
    if (!p.on || p.knock || Math.hypot(p.x - x, p.z - z) > 40) continue;
    p.idle = 5 + Math.random() * 5; p.watch = [x, z]; p.pose = Math.random() < 0.45 ? 'film' : Math.random() < 0.5 ? 'stand' : 'fold';
    if (Math.random() < 0.15) say(p, pick(Math.random, ['Oh my god!', 'Is he OK?!', 'Ooof.', 'Did you see that?!', 'Somebody call 911!']), false);
  }
}
const PED_DODGE = ['Whoa!', 'Hey!', 'Watch it!', 'Sidewalk, buddy!', 'Seriously?!', 'Slow down!'];
const PED_HURT = ['Ow!!', 'What the—', 'Help!', 'Stop!', 'Somebody help!'];
const PED_SCREAM = ['RUN!', 'Call 911!', 'Oh my god!', 'Get down!', 'Help!!', 'He\'s got a gun!'];
// ---- fights: people get hurt, go down, and everyone nearby runs
function hurtPed(p, dmg, fromX, fromZ, how) {
  if (!p.on || p.dead || p.kid) return;
  p.hp = (p.hp ?? 100) - dmg;
  bloodHit(p, (p.g.position.y || 0), fromX, fromZ, how);
  if (p.hp <= 0) { killPed(p, fromX, fromZ); return; }
  if (p.model) { p.model.cur = null; personPlay(p.model, how === 'shot' ? 'Hit_Chest' : 'Hit_Head', 0.06); }
  p.stagger = 0.7; if (isCrew(p)) { botSay(p.crew, 'oops'); return; }
  // they might hit back (fight.js); otherwise they run
  if (typeof pedReacts === 'function' && pedReacts(p, how)) return;
  say(p, pick(Math.random, PED_HURT), false);
  startFlee(p, fromX, fromZ, 10);
}
// a hit: blood out of the wound away from the attacker (a heavy spray for a gun or a knife, a spatter for a punch, more
// with every hit), a little back toward them from a gunshot, drops at their feet, and they bleed as they go
function bloodHit(p, gy, fromX, fromZ, how) {
  const ax = p.x - fromX, az = p.z - fromZ, L = Math.hypot(ax, az) || 1, ux = ax / L, uz = az / L;
  p.hits = (p.hits || 0) + 1;
  const n = how === 'fists' ? 8 : how === 'car' ? 30 : 26 + Math.min(30, p.hits * 6);
  spawnBlood(p.x, gy + 1.2 + (Math.random() - 0.5) * 0.3, p.z, ux, uz, n);
  if (how === 'shot') spawnBlood(p.x, gy + 1.2, p.z, -ux * 0.5, -uz * 0.5, 8);
  for (let k = 0; k < (how === 'fists' ? 1 : 3); k++) bloodSplat(p.x + (Math.random() - 0.5) * 0.6 + ux * 0.3, gy, p.z + (Math.random() - 0.5) * 0.6 + uz * 0.3, 0.08 + Math.random() * 0.16);
  if (how !== 'fists') p.bleedT = Math.max(p.bleedT || 0, 12);
}
// the wounded leave a trail of drops (and a smear where they stand)
function bleedStep(list, d, gyOf) {
  for (const p of list) {
    if (!p.on || !(p.bleedT > 0)) continue;
    p.bleedT -= d; p.dripT = (p.dripT || 0) - d;
    if (p.dripT <= 0) { p.dripT = p.dead ? 1.2 : 0.18 + Math.random() * 0.2; bloodSplat(p.x + (Math.random() - 0.5) * 0.3, gyOf(p), p.z + (Math.random() - 0.5) * 0.3, p.dead ? 0.2 : 0.04 + Math.random() * 0.07); }
  }
}
function killPed(p, fromX, fromZ) {
  p.dead = true; p.deadT = 0; p.flee = null; p.knock = null; p.idle = 0; p.watch = null; p.fight = null; p.post = null;
  if (p.arms) pedArm(p, null);
  // already lying there: they stay as they fell
  if (p.model && p.model.folk && p.model.folk.rag) { bloodPool(p.x, p.g.position.y, p.z); reportCrime(p.x, p.z, 1.4, false); panic(p.x, p.z, 35); return; }
  // knocked back a little, away from the hit
  const ax = p.x - fromX, az = p.z - fromZ, L = Math.hypot(ax, az) || 1;
  p.x += ax / L * 0.4; p.z += az / L * 0.4; p.yaw = Math.atan2(-ax, -az);
  p.g.position.set(p.x, p.off > 1.5 ? CURB : 0.03, p.z); p.g.rotation.y = p.yaw;
  if (p.model) { p.model.cur = null; personPlay(p.model, 'Death01', 0.06); }
  else p.body.rotation.x = -Math.PI / 2;
  setTimeout(() => bloodPool(p.x - Math.sin(p.yaw) * 0.7, p.g.position.y, p.z - Math.cos(p.yaw) * 0.7), 900);
  reportCrime(p.x, p.z, 1.4, false);  // if anyone saw it, they call it in
  panic(p.x, p.z, 35);
}
// ---- witnesses. The police only know about a crime if a cop sees or hears it, or someone calls it in: the nearest
// person who saw it (or heard the gunshot) gets their phone out and takes a few seconds to call 911. Stop them first
// (or there's nobody round to see) and no one calls. Inside a building the people there call (roomCrime in foot.js).
const CALLS = [];
const CALL_LINES = ["I'm calling 911!", 'Police! Somebody help!', 'Yes, 911? There\'s a guy…', 'Hello, police? Hurry!'];
function sightClear(x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); for (let s = 2; s < L - 1; s += 2) if (buildingAt(x0 + dx / L * s, z0 + dz / L * s, 0) >= 0) return false; return true; }
function reportCrime(x, z, amount, loud, opts = {}) {
  if (!FOOT.store && crewAt(x, z)) return;          // (one of the riders: nobody calls the police over that, bots.js)
  if (FOOT.store && typeof roomCrime === 'function' && !opts.outside) { roomCrime(); return; }
  // a cop close enough to see (or hear, for gunfire) knows straight away
  if (copNear(loud ? 90 : 40)) { addHeat(amount); return; }
  // a call already being made about something here: it'll mention this too
  const open = CALLS.find((c) => Math.hypot(c.x - x, c.z - z) < 90);
  if (open) { open.amount += amount; return; }
  // no one to call: a phone call that happens anyway (on the train, say), or the nearest witness
  if (opts.caller === 'anyone') { CALLS.push({ p: null, x, z, amount, t: opts.t || 8 }); return; }
  const r = loud ? 75 : 32;
  let best = null, bd = 1e9;
  for (const p of peds) {
    if (!p.on || p.dead || p.knock || p.calling) continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d > r || d >= bd) continue;
    if (!loud && !sightClear(p.x, p.z, x, z)) continue;          // (a gunshot is heard round corners; anything else has to be seen)
    bd = d; best = p;
  }
  if (!best) return;                                              // nobody saw it
  best.calling = true; best.pose = 'phone';
  say(best, pick(Math.random, CALL_LINES), false);
  CALLS.push({ p: best, x, z, amount, t: 6 + Math.random() * 6 });
  popup('A witness is calling the police: stop them, or get away', 'cop');
}
function updateCalls(d) {
  for (let i = CALLS.length - 1; i >= 0; i--) {
    const c = CALLS[i];
    // the caller knocked out or worse: the call never goes through (if they wandered off out of sight, it still does)
    if (c.p && c.p.on && (c.p.dead || c.p.knock)) { CALLS.splice(i, 1); c.p.calling = false; popup('Nobody called it in', 'good'); continue; }
    if (c.p && !c.p.on) { c.p.calling = false; c.p = null; }
    c.t -= d;
    if (c.t <= 0) { CALLS.splice(i, 1); if (c.p) c.p.calling = false; popup('Someone called the police', 'cop'); addHeat(c.amount); }
  }
}
function startFlee(p, fromX, fromZ, t) { if (!p.on || p.dead || p.fight) return; p.flee = { fx: fromX, fz: fromZ, t }; p.idle = 0; p.watch = null; p.post = null; }
function panic(x, z, r) {
  for (const q of peds) {
    if (!q.on || q.dead || q.flee || Math.hypot(q.x - x, q.z - z) > r) continue;
    startFlee(q, x, z, 7 + Math.random() * 7);
    if (Math.random() < 0.25) say(q, pick(Math.random, PED_SCREAM), false);
  }
}
// running away from trouble, round the buildings in the way
function fleeStep(p, d, dist) {
  const f = p.flee; f.t -= d; p.stagger = Math.max(0, (p.stagger || 0) - d);
  let ax = p.x - f.fx, az = p.z - f.fz; const L = Math.hypot(ax, az) || 1; ax /= L; az /= L;
  let yaw = Math.atan2(ax, az);
  const sp = p.stagger > 0 ? 0.6 : 5.4;
  for (let k = 0; k < 7; k++) {
    if (buildingAt(p.x + Math.sin(yaw) * 1.5, p.z + Math.cos(yaw) * 1.5, 0.3) < 0) break;
    yaw += (k % 2 ? 1 : -1) * 0.5 * (k + 1);
  }
  const nx = p.x + Math.sin(yaw) * sp * d, nz = p.z + Math.cos(yaw) * sp * d;
  if (buildingAt(nx, nz, 0.25) < 0) { p.x = nx; p.z = nz; }
  p.yaw = yaw;
  const q = roadQuery(p.x, p.z, 10, pedEdge), onWalk = q.e >= 0 && q.d > q.hw && q.d < q.hw + 2.8;
  p.g.position.set(p.x, onWalk ? CURB : 0.03, p.z);
  p.g.rotation.y += wrapPi(p.yaw - p.g.rotation.y) * Math.min(1, d * 10);
  if (p.model) {
    if (p.stagger <= 0) personPlay(p.model, 'Sprint_Loop', 0.2, 0.85);
    p.animT = (p.animT || 0) + d;
    if (dist < 70 || p.animT > 0.1) { p.model.mixer.update(p.animT); p.animT = 0; }
  } else { p.phase += 9 * d; const sw = Math.sin(p.phase); p.legL.rotation.set(sw * 0.9, 0, 0); p.legR.rotation.set(-sw * 0.9, 0, 0); p.armL.rotation.set(-sw, 0, 0); p.armR.rotation.set(sw, 0, 0); }
  if (f.t <= 0) { p.flee = null; p.robbed = false; snapPed(p); }
}
const PED_CURSES = ['My LEG!!', 'Are you insane?!', 'I\'m calling the cops!', 'You hit me!!', 'Get back here!'];


// ---- children: always out with a parent, a step to their side; they run when the parent runs. Nobody can hurt them
function spawnKid(p) {
  const a = peds.find((q) => q.on && !q.kid && !q.child && !q.dead && !q.flee && !q.fight && !q.post && !q.knock && q.e >= 0 && Math.hypot(q.x - S.x, q.z - S.z) > 25);
  if (!a) return false;
  if (typeof rollTemper === 'function') rollTemper(p);
  p.temper = 'scared';
  Object.assign(p, { on: true, dead: false, knock: null, flee: null, robbed: true, calling: false, hp: 100, stagger: 0, dodge: 0, watch: null, busy: '', dance: false, pose: 'stand', parent: a });
  a.child = p; a.v = Math.min(a.v, 1.25);                          // (walking at a child's pace)
  kidFollow(p); pedPlace(p);
  p.g.visible = true; p.g.position.set(p.x, a.g.position.y, p.z); p.g.rotation.set(0, p.yaw, 0);
  return true;
}
function kidFollow(p) {
  const a = p.parent;
  if (a.flee && !p.flee) { a.child = null; p.parent = null; startFlee(p, a.flee.fx, a.flee.fz, a.flee.t); return; }
  p.e = a.e; p.dir = a.dir; p.side = a.side; p.s = a.s - a.dir * 0.25; p.off = a.off + (a.off > 1.5 ? -0.55 : 0.55); p.v = a.v; p.idle = a.idle; p.dodge = a.dodge;
  if (a.idle > 0 && a.watch) p.watch = a.watch;
}
