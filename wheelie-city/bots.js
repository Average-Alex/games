// Wheelie City — other riders: people out on Sur-Rons and motorbikes, on their own or a few together, pulling wheelies
// and tricks, weaving between the cars, popping stoppies at the lights. Do a wheelie near them and they join in.
//   botPool()        makes their places in the traffic (vehicles.js calls it when a city is set up)
//   botStep(u, d)    how one rides: the streets, the wheelie, the lights (play.js, with the rest of the traffic)
//   botsFrame(dt)    once a frame: gets their bikes ready, sends them out, and draws them
//   botFall(u, ...)  knocked off: the bike goes down and the rider with it
// They are drawn and posed exactly like you and your friends online (netAs, placeRig), so the suspension, the tricks and
// the way the rider moves are the real ones. S is theirs while that happens, and is put back straight after.
'use strict';
const BOTS = { list: [], outT: 2, buildT: 1, first: 0, serial: 0 };
const BOT_BIKES = ['lbx', 'crf450', 'smc', 'ultra', 'duke390', 'varg', 'sx125', 'z900'];
const BOT_TRICKS = ['nohand', 'knee', 'nofoot', 'stand', 'high', 'nac', 'side', 'candy'];
const BOT_KIT = ['#e8e6e0', '#17181a', '#c23a2a', '#2a5fa8', '#e07a1c', '#2f7a4a', '#d8b02a', '#7a3a9a', '#2fb0b8', '#d85a8a'];
const botRig = (u, on) => { const r = u.bot.p.rig; if (r) r.root.visible = on; };

function botPool() {
  for (const u of BOTS.list) netUnbuild(u.bot.p); BOTS.list = []; BOTS.buildT = 1;
  const n = quality === 'low' ? 3 : quality === 'med' ? 4 : quality === 'high' ? 5 : 6, k0 = BOTS.serial++, R = Math.random;
  for (let i = 0; i < n; i++) {
    const bike = BOT_BIKES[(i + k0 * 3) % BOT_BIKES.length], male = R() < 0.65, g = new THREE.Group(); g.visible = false;
    const lk = { sex: male ? 'male' : 'female', tone: Math.floor(R() * 6), hair: male ? 'hair_buzzed' : 'hair_long', hairCol: '#2a1d14', beard: false, top: R() < 0.7 ? 'long' : 'tee', topCol: pick(R, BOT_KIT), legs: 'trousers', legsCol: pick(R, ['#17181a', '#262b33', '#3a4656', '#6a6250', '#e2e0da']), shoes: pick(R, ['#e8e8e4', '#1a1a1c', '#6a4a2a']) };
    const rl = { helmet: pick(R, BOT_KIT), jersey: lk.topCol, pants: lk.legsCol, gloves: pick(R, ['#17181a', '#e8e6e0', '#c23a2a']), skin: '#c99375', bike: R() < 0.45 ? 'stock' : pick(R, BOT_KIT) };
    const u = { g, body: new THREE.Group(), T: { L: 1.9, W: 0.7, H: 1.6 }, kind: 'car', own: true, on: false, bot: { p: { rig: null, meta: { bike, rl, lk } }, i } }; units.push(u); BOTS.list.push(u);
  }
}
function botFresh(u) {
  const b = u.bot; Object.assign(b, { vis: freshVis(), th: 0, om: 0, nose: 0, nv: 0, roll: 0, dodge: (Math.random() - 0.5) * 0.8, dv: 0, thr: 0, lean: 0, pop: 0, vb: null, pitch: 0, pv: 0, y: 0, gp: 0, wt: 0, rest: 0.5 + Math.random() * 3, want: 0.7, t: Math.random() * 50, trick: null, trickT: 0, down: 0, lead: null, path: [], skip: 0, ly: u.yaw, lv: u.v, stopT: 0, fly: false, friendly: Math.random() < 0.75, sway: Math.random() < 0.6 ? 0.45 : 0 });
  u.vb = null; u.push = null; u.drv = 1.1 + Math.random() * 0.35; u.g.position.set(u.x, 0, u.z); u.g.rotation.set(0, u.yaw, 0); u.parked = false; if (b.p.rig) { b.p.rig.sus = null; b.p.rig.rider.visible = true; }
}
// sent out: somewhere up the road, heading your way, sometimes with friends behind
function botOut() {
  const free = BOTS.list.filter((u) => !u.on && u.bot.p.rig && !(u.bot.wait > simTime)); if (!free.length) return; if (free.length === 1 && BOTS.list.length > 1 && BOTS.first > 2 && Math.random() < 0.6) { BOTS.outT = 7; return; }          // (often waits for somebody to ride with)
  const u = free[0], gang = free.length > 1 && Math.random() < 0.7; if (!activate(u, BOTS.first++ < 2)) return;
  if (!(MAP.eFlag[u.e] & F_ONEWAY) && (S.x - u.x) * Math.sin(u.yaw) + (S.z - u.z) * Math.cos(u.yaw) < 0) { u.dir = -u.dir; u.s = MAP.eLen[u.e] - u.s; u.off = undefined; unitPlace(u); }
  if (gang && u.s < 20 && MAP.eLen[u.e] > 34) { u.s = 20; u.off = undefined; unitPlace(u); }
  botFresh(u); let back = 0;
  if (gang) for (const f of free.slice(1, 3)) {
    back += 8; if (u.s < back + 2) break; Object.assign(f, { e: u.e, dir: u.dir, s: u.s - back, lane: u.lane, mode: 'graph', next: null, prev: null, off: undefined, honkCd: 0, nearCd: 0, blockT: 0, chasing: false, bustT: 0, hitT: 0, rock: 0, v: u.v }); unitPlace(f);
    if (units.some((o) => o !== f && o !== u && o.on && Math.hypot(o.x - f.x, o.z - f.z) < 5)) break; f.on = f.g.visible = true; botFresh(f); f.bot.lead = u; f.bot.dodge = u.bot.dodge > 0 ? -0.7 : 0.7;
  }
}
// which way at the junction: after whoever they're following, else mostly back towards you when they've wandered off
function botTurn(u, dist) {
  const b = u.bot, L = b.lead && b.lead.on && !b.lead.bot.down ? b.lead : null, node = u.dir > 0 ? MAP.eB[u.e] : MAP.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2;
  if (L) { const P = L.bot.path, i = P.findIndex((q) => q[0] === u.e && q[1] === u.dir), n = i >= 0 ? P[i + 1] || (L.next && L.e === u.e ? [L.next.e, L.next.dir] : null) : null;
    if (n) { const [bx, bz] = dirFromNode(node, back), [dx, dz] = dirFromNode(node, n[1] > 0 ? n[0] * 2 : n[0] * 2 + 1); return { e: n[0], dir: n[1], turn: Math.acos(clamp(-bx * dx - bz * dz, -1, 1)), w: 1, side: dz * -bx + dx * bz }; } }
  if (dist > 90 && Math.random() < 0.75) { u.chasing = true; try { return chooseNext(u); } finally { u.chasing = false; } } return chooseNext(u);
}
function botFall(u, vx = 0, vz = 0) {
  const b = u.bot; if (b.down) return; b.down = simTime + 25; b.wait = simTime + 40; u.v = 0; u.parked = true; u.push = null; b.side = Math.random() < 0.5 ? -1 : 1; b.slide = [vx * 0.5, vz * 0.5]; for (const f of BOTS.list) if (f.bot.lead === u) f.bot.lead = null;
  if (b.p.rig) b.p.rig.rider.visible = false; sfx.plastic && sfx.plastic(0.8); sfx.metal(0.4);
  const p = freePed(); if (!p) return; rollTemper(p); const s = Math.min(14, Math.hypot(vx, vz)), ax = -b.side * Math.cos(u.yaw), az = b.side * Math.sin(u.yaw);          // (thrown clear, to the side the bike goes down on)
  Object.assign(p, { on: true, dead: false, knock: null, hp: 100, robbed: false, e: -1, off: 0, dir: 1, v: 1.2, s: 0, side: 1, dodge: 0, idle: 0, flee: null, calling: false, stagger: 0, hits: 0, bleedT: 0, x: u.x + ax * 0.6, z: u.z + az * 0.6, yaw: u.yaw }); p.g.visible = true; p.g.position.set(p.x, 0.03, p.z);
  p.knock = { vx: vx * 0.7 + ax * 3.4, vz: vz * 0.7 + az * 3.4, vy: 1.6 + s * 0.16, y: 0.5, rot: 0, spin: -(3 + s * 0.4), down: 0 }; p.hitCd = 4; p.hp -= s * 5; say(p, pick(Math.random, PED_HURT), false);
}

function botStep(u, d, dist) {
  const b = u.bot, B = BIKES[b.p.meta.bike]; b.t += d;
  if (b.down) {
    // the bike lies where it slid to until nobody's looking
    if (b.slide) { const [vx, vz] = b.slide, k = Math.exp(-d * 2.5); if (buildingAt(u.x + vx * d, u.z + vz * d, 0.6) < 0) { u.x += vx * d; u.z += vz * d; } b.slide = Math.hypot(vx, vz) > 0.2 ? [vx * k, vz * k] : null; }
    u.g.position.set(u.x, b.y, u.z); if (simTime > b.down && dist > 60) { b.down = 0; deactivate(u); } return;
  }
  if (u.push) { const p = u.push; if (Math.hypot(p.vx, p.vz) > 2.5) { botFall(u, p.vx, p.vz); return; } u.push = null; }
  if (u.hitT > 0) u.hitT -= d; if (b.lead && (!b.lead.on || b.lead.bot.down || Math.hypot(b.lead.x - u.x, b.lead.z - u.z) > 90)) b.lead = null;
  // two who meet on the same street ride on together
  if (!b.lead && b.friendly && (b.meetT = (b.meetT || 0) - d) < 0) { b.meetT = 1; for (const f of BOTS.list) if (f !== u && f.on && !f.bot.down && !f.bot.lead && f.e === u.e && f.dir === u.dir && f.s > u.s && f.s - u.s < 45) { b.lead = f; break; } }
  const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), rx = -fz, rz = fx, air = b.fly;
  // ---- how fast: the street, the lights, what's in front (a car: round it, between the lanes), keeping up with a friend
  let tv = u.hitT > 0 ? 0 : Math.min(graphTarget(u), B.vmax * 0.9), side = b.lead ? (b.i % 2 ? 0.7 : -0.7) : 0, tight = false;
  const stopping = tv < 1.5;
  for (const o of units) {
    if (o === u || !o.on) continue; const ox = o.x - u.x, oz = o.z - u.z, a = ox * fx + oz * fz - longer(o), l = ox * rx + oz * rz; if (a < -3 || a > 26 || Math.abs(l) > 3) continue;
    if (o.bot) { if (a > 0 && Math.abs(l) < 0.7 && !o.bot.down) tv = Math.min(tv, o.v + (a - 5) * 0.6); else if (a > 0 && Math.abs(l) < 1) side = l > 0 ? -1.4 : 1.4; continue; }
    if (Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < 0.3) { if (a > 0 && l > -2.4 && l < 1) { side = Math.max(side, 0.4); tight = true; } continue; }
    if (a < 22 && o.v < u.v + 1) { side = -(1.68 + ((o.T.W || 1.9) - 1.9) / 2); tight = true; if (Math.abs(l) < (o.T.W || 1.9) / 2 + 0.42) tv = Math.min(tv, Math.max(0, o.v + (a - 4.5) * 0.7)); }
  }
  { const ox = S.x - u.x, oz = S.z - u.z, a = ox * fx + oz * fz, l = ox * rx + oz * rz; if (!S.riding && a > 0 && a < 16 && Math.abs(l) < 1.3) { side = l > 0 ? l - 1.7 : l + 1.7; if (Math.abs(l) < 0.8) tv = Math.min(tv, Math.max(0, (FOOT.on ? FOOT.v || 0 : S.v) + (a - 4) * 0.7)); } }
  if (b.lead) { const L = b.lead, gap = Math.hypot(L.x - u.x, L.z - u.z); tv = Math.min(tv * 1.25, Math.max(0, L.v + (gap - 8) * 0.5)); }
  // ---- the wheelie: up on a clear straight, down before a corner or a stop
  const rem = MAP.eLen[u.e] - u.s, corner = u.next && u.next.turn > 0.45 && rem < 14 + u.v * 1.3 || u.prev && u.prev.turn > 0.45, clear = !air && !corner && !stopping && tv > 4.5 && u.v > 4.5 && !(u.hitT > 0);
  if (b.wt > 0) { b.wt -= d; if (!clear) b.wt = 0; if (b.wt <= 0) { b.wt = 0; b.rest = 0.8 + Math.random() * 3.2; b.trick = null; } }
  else if (clear && b.th < 0.02) { if (typeof W !== 'undefined' && W.active && dist < 50) b.rest = Math.min(b.rest, 0.4); if ((b.rest -= d) < 0) { b.wt = 3 + Math.random() * 8; b.want = 0.55 + Math.random() * 0.4; b.pop = 1; b.trickT = 1 + Math.random() * 1.5; } }
  if (b.wt > 0) { b.trickT -= d; if (b.trickT < 0) { if (b.trick) { b.trick = null; b.trickT = 0.8 + Math.random() * 1.5; } else if (b.wt > 1.6) { b.trick = pick(Math.random, BOT_TRICKS); b.trickT = Math.min(b.wt - 0.7, 1.2 + Math.random() * 2.5); } } if (b.wt < 0.6) b.trick = null; }
  if (!air) {
    const goal = b.want + 0.05 * Math.sin(b.t * 1.9) + 0.035 * Math.sin(b.t * 3.7 + b.i), acc = b.wt > 0 ? (goal - b.th) * 15 - b.om * 5.2 : b.th > 0 ? -5.5 - b.om * 1.6 : 0;
    b.om += acc * d; b.th += b.om * d; if (b.th <= 0) { b.th = 0; if (b.om < 0) b.om = 0; }
  }
  // ---- a stoppie, now and then, pulling up at the lights
  if (stopping && u.v > 6 && u.v < 11 && !b.stopT && b.th < 0.02) b.stopT = Math.random() < 0.45 ? 1 : -1; if (!stopping) b.stopT = 0;
  { const go = b.stopT === 1 && u.v > 1.6 && b.nose < 0.55; b.nv += ((go ? 3.6 : b.nose > 0 ? -4.5 : 0) - b.nv * 2.2) * d; b.nose += b.nv * d; if (b.nose <= 0) { b.nose = 0; b.nv = Math.max(0, b.nv); } if (b.stopT === 1 && u.v < 1.6) b.stopT = -1; }
  // ---- along the street, and across it: weaving, passing, making room
  if (!u.next && rem < 55) u.next = botTurn(u, dist);
  const e0 = u.e, v0 = u.v; driveGraph(u, d, Math.max(0, tv)); if (!u.on) return; if (tv > u.v && u.v > 1) u.v = Math.min(tv, u.v + 3 * d); if (u.e !== e0) { b.path.push([u.e, u.dir]); if (b.path.length > 14) b.path.shift(); } else if (!b.path.length) b.path.push([u.e, u.dir]);
  if (b.wt > 0 && b.sway && !tight) side += b.sway * Math.sin(b.t * 2.1); if (corner) side *= 0.4;
  b.dv += ((clamp(side, -2, 1.6) - b.dodge) * 9 - b.dv * 5.5) * d; b.dv = clamp(b.dv, -2.2, 2.2); if (u.v < 1.5) b.dv *= u.v / 1.5; b.dodge += b.dv * d;
  { const X = u.x - Math.cos(u.yaw) * b.dodge, Z = u.z + Math.sin(u.yaw) * b.dodge; u.x = X; u.z = Z; if (u.v > 2) u.yaw -= Math.atan2(b.dv, u.v) * 0.8; }
  // ---- where that is: smoothed like the rest of the traffic; its height, and off the ground over a crest or a ramp
  const gp = u.g.position, k = Math.min(1, d * 12); if (Math.hypot(u.x - gp.x, u.z - gp.z) > 12) gp.set(u.x, gp.y, u.z); gp.x += (u.x - gp.x) * k; gp.z += (u.z - gp.z) * k; u.g.rotation.y += wrapPi(u.yaw - u.g.rotation.y) * Math.min(1, d * 9);
  const gh = GH(gp.x, gp.z), yaw = u.g.rotation.y, f = RH(gp.x, gp.z); let o = b.vb; if (!o || Math.abs(gh + f - o.Y) > 40) { o = b.vb = vbody(gh + f); b.gp = 0; } u.vb = o;
  const s = Math.sin(yaw), c = Math.cos(yaw), L = B.L, slope = (GH(gp.x + s * L, gp.z + c * L) - GH(gp.x - s * 0.3, gp.z - c * 0.3)) / (L + 0.3) + RS(gp.x, gp.z, s, c), was = o.air, ev = vstep(o, gh + f, d); b.gp += (Math.atan(slope) - b.gp) * Math.min(1, d * 20);
  // (a hop of a hand's width is only the road being uneven: they ride on through it)
  void was; const flew = b.fly; b.fly = o.air && (flew || o.Y - gh - f > 0.12);
  if (b.fly) { if (!flew) { b.pitch = b.gp + b.th; b.pv = b.om * 0.3; } b.pv += ((Math.atan2(o.vy, Math.max(4, u.v)) * 0.7 - b.pitch) * 5 - b.pv * 2.4) * d; b.pitch += b.pv * d; b.th = clamp(b.pitch - b.gp, 0, 1.2); }
  else if (flew && ev && ev.t > 0.15) { b.th = clamp(b.pitch - b.gp, 0, 0.5); b.om = -1.2; if (dist < 60) sfx.thump(Math.min(0.6, ev.impact / 12)); }
  b.y = roadY(RC[MAP.eCls[u.e]].rank) + o.Y - gh; gp.y = b.y; u.y = b.y;
  const w = d > 0 ? wrapPi(yaw - b.ly) / d : 0; b.ly = yaw; b.roll += (clamp(-Math.atan2(w * u.v, 9.8) * 1.1 - b.dv * -0.1, -0.7, 0.7) - b.roll) * Math.min(1, d * 6);
  b.thr += ((tv > u.v + 0.3 || b.wt > 0 ? 0.8 : u.v > tv + 1 ? 0 : 0.35) - b.thr) * Math.min(1, d * 7); b.lean += ((b.wt > 0 ? 0.35 : b.nose > 0.05 ? -0.8 : 0) - b.lean) * Math.min(1, d * 6); b.pop = Math.max(0, b.pop - d * 1.6); void v0;
  for (const t of TRICKS) b.vis[t.key] += ((b.trick === t.key ? 1 : 0) - b.vis[t.key]) * Math.min(1, d * 7);
}

const _botSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
function botsFrame(dt) {
  if (!MAP || !BOTS.list.length) return; const playing = state === 'play' && !mapOpen, room = FOOT.on && FOOT.store;
  // their bikes, one at a time
  if (playing && (BOTS.buildT -= dt) < 0) {
    BOTS.buildT = 0.7; const u = BOTS.list.find((q) => !q.bot.p.rig || !q.bot.p.rig.model); if (u && PEOPLE.ready) {
      const p = u.bot.p, key = p.meta.bike; if (!BMODEL.got[BIKE_MODELS[key]] && (p.ask = (p.ask || 0) + 1) < 12) loadBike(key); else if (!p.rig) { netAs(p, () => { buildBike(); p.rig = rig; }); p.rig.root.visible = false; } else netAs(p, () => attachRiderModel(p.rig));
    }
  }
  if (playing && !room && (BOTS.outT -= dt) < 0) { BOTS.outT = BOTS.first < 3 ? 1 : 2.5; botOut(); }
  for (const u of BOTS.list) {
    const b = u.bot, r = b.p.rig; if (!r) continue; if (!u.on || room || !b.vis) { r.root.visible = false; continue; }
    const g = u.g.position, D = Math.hypot(camera.position.x - g.x, camera.position.z - g.z); _botSphere.center.set(g.x, b.y + 0.9 + GH(g.x, g.z), g.z);
    const seen = D < 14 || D < 240 && Math.cos(Math.atan2(g.x - camera.position.x, g.z - camera.position.z) - Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10])) > 0.35; r.root.visible = seen; if (!seen) { b.held = 0; continue; }
    if (b.down) { r.root.position.set(g.x, b.y + 0.2, g.z); r.root.rotation.order = 'YXZ'; r.root.rotation.set(0, u.g.rotation.y, 1.32 * b.side); r.body.position.set(0, 0, 0); r.body.rotation.set(0, 0, 0); suspRest(r); continue; }
    // (a long way off, a pose every few frames will do)
    b.held = (b.held || 0) + dt; b.skip = (b.skip + 1) % (D > 110 ? 4 : D > 55 ? 2 : 1); if (b.skip) { r.root.position.x = g.x; r.root.position.z = g.z; r.root.position.y = b.y + r.B.R; continue; }
    const keep = {}, d = Math.min(0.1, b.held); b.held = 0; for (const k of NET_S) keep[k] = S[k];
    Object.assign(S, { x: g.x, z: g.z, y: b.y, psi: u.g.rotation.y, v: u.v, theta: b.th, gp: b.gp, roll: b.roll, lean: b.lean, thr: b.thr, omega: b.om, nose: b.nose, pitch: b.pitch, pitchV: b.pv, burnSpin: 0, popCd: b.pop, vis: b.vis, crashed: false, cb: null, cr: null, vb: b.vb || { air: false, airT: 0, load: 1 }, surface: 'road', shiftT: 0 });
    try { netAs(b.p, () => { placeRig(d); if (D < 60) bikeEffects(r, false); }); } finally { Object.assign(S, keep); }
  }
}
