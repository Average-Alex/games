// Wheelie City — other riders: people out on Sur-Rons and motorbikes, mostly in packs, pulling wheelies and tricks.
// Most of them ride like you do: through the reds, too fast, on the wrong side, in between whatever is coming, and
// sometimes they get it wrong. On your bike you're one of theirs: they ride along with you, and knocking one off is an
// accident between friends (no police), after which they get up and get back on.
//   botPool()        makes their places in the traffic (vehicles.js calls it when a city is set up)
//   botStep(u, d)    how one rides: the streets, the wheelie, the lights (play.js, with the rest of the traffic)
//   botsFrame(dt)    once a frame: gets their bikes ready, sends them out, and draws them
//   botLine(u, ...)  the way through the traffic: which line to take, and what's in it
//   botCrew(d)       riding with you: who's joined, their places round you, what they shout
//   botCops(d)       now and then a patrol car goes after one of them; botChase() is how it drives
//   botFall(u, ...)  knocked off: the bike goes down and the rider with it
// They are drawn and posed exactly like you and your friends online (netAs, placeRig), so the suspension, the tricks and
// the way the rider moves are the real ones. S is theirs while that happens, and is put back straight after.
'use strict';
const BOTS = { list: [], outT: 2, buildT: 1, first: 0, serial: 0, hits: 0, toldT: -99, offT: 0, cheerT: 0, copT: 20, yours: null, yoursT: -99 };
const BOT_WILD = 0.88, BOT_ALONE = 0.15;          // (how many ride recklessly; how often one goes out alone)
// places round you, for those riding with you: how far ahead, how far to the right
const BOT_SLOTS = [[5, -2], [2, 2.3], [10, 1.5], [-4, -1.9], [14, -1.6], [-7, 2], [18, 1.2]];
const BOT_SAY = { hi: ['Let\'s go!', 'Hey!'], oops: ['Whoa!', 'Ooof.', 'Watch it!'], up: ['Let\'s go!', 'Ooof.'], cheer: ['Did you see that?!', 'Whoa!', 'Let\'s go!'] };
const BOT_BIKES = ['lbx', 'crf450', 'smc', 'ultra', 'duke390', 'varg', 'sx125', 'z900'];
const BOT_TRICKS = ['nohand', 'knee', 'nofoot', 'stand', 'high', 'nac', 'side', 'candy'];
const BOT_AIR = ['super', 'nac', 'nohand', 'nofoot', 'whip', 'whip', 'whip', 'clicker', 'cancan', 'cliff', 'lazy', 'indian', 'shaolin', 'rock', 'seatgrab', 'tsunami'];          // (up in the air; with height enough, a flip)
const BOT_KIT = ['#e8e6e0', '#17181a', '#c23a2a', '#2a5fa8', '#e07a1c', '#2f7a4a', '#d8b02a', '#7a3a9a', '#2fb0b8', '#d85a8a'];
const botRig = (u, on) => { const r = u.bot.p.rig; if (r) r.root.visible = on; };

function botPool() {
  for (const u of BOTS.list) netUnbuild(u.bot.p); BOTS.list = []; BOTS.buildT = 1;
  const n = quality === 'low' ? 4 : quality === 'med' ? 5 : quality === 'high' ? 6 : 7, k0 = BOTS.serial++, R = Math.random;
  for (let i = 0; i < n; i++) {
    const bike = BOT_BIKES[(i + k0 * 3) % BOT_BIKES.length], male = R() < 0.65, g = new THREE.Group(); g.visible = false;
    const lk = { sex: male ? 'male' : 'female', tone: Math.floor(R() * 6), hair: male ? 'hair_buzzed' : 'hair_long', hairCol: '#2a1d14', beard: false, top: R() < 0.7 ? 'long' : 'tee', topCol: pick(R, BOT_KIT), legs: 'trousers', legsCol: pick(R, ['#17181a', '#262b33', '#3a4656', '#6a6250', '#e2e0da']), shoes: pick(R, ['#e8e8e4', '#1a1a1c', '#6a4a2a']) };
    const rl = { helmet: pick(R, BOT_KIT), jersey: lk.topCol, pants: lk.legsCol, gloves: pick(R, ['#17181a', '#e8e6e0', '#c23a2a']), skin: '#c99375', bike: R() < 0.45 ? 'stock' : pick(R, BOT_KIT) };
    const u = { g, body: new THREE.Group(), T: { L: 1.9, W: 0.7, H: 1.6 }, kind: 'car', own: true, on: false, bot: { p: { rig: null, meta: { bike, rl, lk } }, i } }; units.push(u); BOTS.list.push(u);
  }
}
function botFresh(u) {
  const b = u.bot; Object.assign(b, { vis: freshVis(), th: 0, om: 0, nose: 0, nv: 0, roll: 0, dodge: (Math.random() - 0.5) * 0.8, dv: 0, thr: 0, lean: 0, pop: 0, vb: null, pitch: 0, pv: 0, y: 0, gp: 0, wt: 0, rest: 0.5 + Math.random() * 3, want: 0.7, t: Math.random() * 50, trick: null, trickT: 0, down: 0, lead: null, path: [], skip: 0, ly: u.yaw, lv: u.v, stopT: 0, fly: false, ramp: null, rampK: 1, rampV: 12, rampT: 0, rampNo: null, rampYes: false, onR: null, offR: 0, kick: false, big: false, air: null, airD: 1, airT: 1, airV: 0, flip: 0, whip: 0, hopT: 5 + Math.random() * 15, friendly: Math.random() < 0.95, me: 0, noMe: 0, cop: null, pull: 0, rider: null, age: 0, wild: Math.random() < BOT_WILD, wrongT: 2 + Math.random() * 6, pk: 0, sway: Math.random() < 0.6 ? 0.45 : 0 });
  u.vb = null; u.push = null; u.drv = 1.1 + Math.random() * 0.35; u.g.position.set(u.x, 0, u.z); u.g.rotation.set(0, u.yaw, 0); u.parked = false; if (b.p.rig) { b.p.rig.sus = null; b.p.rig.rider.visible = true; }
}
// sent out: somewhere up the road, heading your way, sometimes with friends behind
function botOut() {
  const free = BOTS.list.filter((u) => !u.on && u.bot.p.rig && !(u.bot.wait > simTime)); if (!free.length) return; const alone = Math.random() < BOT_ALONE; if (!alone && free.length < 3 && BOTS.list.some((q) => q.on || !q.bot.p.rig)) { BOTS.outT = 5; return; }          // (waits for somebody to ride with)
  const u = free[0], gang = !alone && free.length > 1; if (!activate(u, BOTS.first++ < 2)) return;
  if (!(MAP.eFlag[u.e] & F_ONEWAY) && (S.x - u.x) * Math.sin(u.yaw) + (S.z - u.z) * Math.cos(u.yaw) < 0) { u.dir = -u.dir; u.s = MAP.eLen[u.e] - u.s; u.off = undefined; unitPlace(u); }
  // (often out on a street with a ramp in it)
  if (Math.random() < 0.5) { const R = RAMPS.filter((r) => rampEdge(r) >= 0 && Math.hypot(r.x - S.x, r.z - S.z) > 95); if (R.length) { const r = pick(Math.random, R), was = [u.e, u.dir, u.s, u.off, u.lane]; u.e = r.e; u.dir = MAP.eFlag[r.e] & F_ONEWAY || Math.random() < 0.5 ? 1 : -1; u.s = Math.min(14, MAP.eLen[r.e] * 0.2); u.off = undefined; u.lane = 0; unitPlace(u); if (Math.hypot(u.x - S.x, u.z - S.z) < 70 || units.some((o) => o !== u && o.on && Math.hypot(o.x - u.x, o.z - u.z) < 8)) { [u.e, u.dir, u.s, u.off, u.lane] = was; unitPlace(u); } } }
  if (gang && u.s < 14) { u.s = Math.min(14, MAP.eLen[u.e] * 0.8); u.off = undefined; unitPlace(u); }
  botFresh(u); if (gang) u.bot.wild = true; let back = 0;
  if (gang) for (const f of free.slice(1, 3 + (Math.random() < 0.6 ? 1 : 0) + (Math.random() < 0.3 ? 1 : 0))) {
    back++; Object.assign(f, { e: u.e, dir: u.dir, s: Math.max(0.5, u.s - Math.ceil(back / 2) * 5), lane: u.lane, mode: 'graph', next: null, prev: null, off: undefined, honkCd: 0, nearCd: 0, blockT: 0, chasing: false, bustT: 0, hitT: 0, rock: 0, v: u.v }); unitPlace(f);
    if (units.some((o) => o !== f && o !== u && o.on && Math.hypot(o.x - f.x, o.z - f.z) < 5 && !o.bot)) continue; f.on = f.g.visible = true; botFresh(f); f.bot.wild = true; f.bot.lead = u; f.bot.pk = back; f.bot.dodge = back % 2 ? 0.8 : -0.8;
  }
}
// which way to go with you: the street that leads nearest to where you're heading
function botWith(u, X = S.x, Z = S.z, psi = S.psi) {
  const m = MAP, node = u.dir > 0 ? m.eB[u.e] : m.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2, [bx, bz] = dirFromNode(node, back), fx = Math.sin(psi), fz = Math.cos(psi);
  const far = Math.max(25, (m.nx[node] - X) * fx + (m.nz[node] - Z) * fz + 28), tx = X + fx * far, tz = Z + fz * far; let best = null, bd = 1e9;
  for (let k = m.adjS[node]; k < m.adjS[node + 1]; k++) {
    const ent = m.adj[k], e = ent >> 1, dir = ent & 1 ? -1 : 1; if (ent === back || !RC[m.eCls[e]].drive || (m.eFlag[e] & F_ONEWAY) && dir < 0) continue;
    const [dx, dz] = dirFromNode(node, ent), turn = Math.acos(clamp(-bx * dx - bz * dz, -1, 1)); if (turn > 2.7) continue;
    const q = Math.hypot(m.nx[node] + dx * 28 - tx, m.nz[node] + dz * 28 - tz); if (q < bd) { bd = q; best = { e, dir, turn, w: 1, side: dz * -bx + dx * bz }; }
  }
  return best || chooseNext(u);
}
// The way through: every line across the road is tried against what will be in it by the time they get there (cars going
// the same way, coming at them, crossing; people; you). Returns the best one, and how fast to go if even that is blocked
const _bh = [];
function botLine(u, b, want, lo, hi, wide = 0.42) {
  const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), rx = -fz, rz = fx; let n = 0;
  const see = (x, z, yaw, v, W, L, w) => {
    const ox = x - u.x, oz = z - u.z, a = ox * fx + oz * fz, l = ox * rx + oz * rz; if (a < -8 || a > 75 || Math.abs(l) > 34) return;
    const s = Math.sin(yaw), c = Math.cos(yaw), al = s * fx + c * fz, ac = s * rx + c * rz, hl = (Math.abs(al) * L + Math.abs(ac) * W) / 2, hw = (Math.abs(al) * W + Math.abs(ac) * L) / 2, cl = u.v - v * al, lv = v * ac; let t0, t1;
    if (Math.abs(a) < hl + 1.2) { t0 = 0; t1 = 0.4; } else if (a < 0 || cl < 0.8) return; else { t0 = (a - hl - 1.2) / cl; t1 = (a + hl + 1) / cl; } if (t0 > 3.4) return; t1 = Math.min(t1, t0 + 1.5);
    const h = _bh[n] || (_bh[n] = {}); n++; h.t = t0; h.m = b.dodge + l + lv * (t0 + t1) / 2; h.w = hw + Math.abs(lv) * (t1 - t0) / 2 + wide; h.k = w; h.v = al > 0.3 ? Math.max(0, v * al) : 0; h.a = a - hl;
  };
  for (const o of units) if (o !== u && o.on && !(o.bot && o.bot.down) && Math.abs(carUp(o) - carUp(u)) < (b.fly ? 9 : 2)) see(o.x, o.z, o.yaw, o.v || 0, o.T.W || 1.9, o.T.L || 4.4, o.bot ? 0.5 : 1);
  for (const r of RAMPS) if (r !== b.ramp && r.L < 8) see(r.x + r.fx * 7.2, r.z + r.fz * 7.2, Math.atan2(r.fx, r.fz), 0, r.W, 14.4, b.fly ? 0 : -1.2);          // (less than nothing: go round it, but no need to stop)
  for (const p of peds) if (p.on && !p.dead && Math.abs(p.x - u.x) < 26 && Math.abs(p.z - u.z) < 26) see(p.x, p.z, p.yaw || 0, p.idle > 0 || p.knock || p.seat ? 0 : p.v || 0, 0.6, 0.6, 0.8);
  if (!S.riding) { if (FOOT.on) see(FOOT.x, FOOT.z, 0, 0, 0.9, 0.9, 1.5); else see(S.x + Math.sin(S.psi) * 0.6, S.z + Math.cos(S.psi) * 0.6, S.psi, S.crashed ? 0 : S.v, 1.1, 2.2, 1.5); }
  let best = want, bc = 1e9, bl = null; const N = Math.max(1, Math.ceil((hi - lo) / 0.55));
  for (let i = -1; i <= N; i++) {
    const c = i < 0 ? clamp(want, lo, hi) : lo + (hi - lo) * i / N; let cost = Math.abs(c - want) * 0.5 + Math.abs(c - b.dodge) * 0.3, hit = null;
    for (let k = 0; k < n; k++) { const h = _bh[k], gap = Math.abs(c - h.m) - h.w; if (gap < 0) { cost += Math.abs(h.k) * 9 / (h.t + 0.3); if (h.k > 0 && (!hit || h.t < hit.t)) hit = h; } else if (gap < 0.5) cost += Math.abs(h.k) * (0.5 - gap) * 2.5; }
    if (cost < bc) { bc = cost; best = c; bl = hit; }
  }
  // (no time left to get across before what's straight ahead: on the brakes as well)
  if (!bl) for (let k = 0; k < n; k++) { const h = _bh[k]; if (h.k > 0 && Math.abs(b.dodge - h.m) < h.w && h.w - Math.abs(b.dodge - h.m) < 9 && Math.abs(best - b.dodge) > 3.2 * Math.max(0, h.t - 0.25) && (!bl || h.t < bl.t)) bl = h; }
  return { side: best, tv: bl ? (bl.a < 2.5 ? Math.max(0, bl.v - 1) : Math.sqrt(bl.v * bl.v + 13 * (bl.a - 2.5))) : 1e9 };
}
// Every so often a patrol car goes after one of them (never while they're after you): lights, siren, through the streets
// behind them. Mostly it loses them; sometimes they get pulled over, or come off
function botCops(d) {
  if ((BOTS.copT -= d) > 0) return; BOTS.copT = 2; if (stars() >= 1 || units.some((c) => c.on && c.after)) return;
  const go = BOTS.list.filter((u) => u.on && u.bot.wild && !u.bot.down && !u.bot.pull && u.v > 6 && u.bot.age > 4 && Math.hypot(u.x - S.x, u.z - S.z) < 170); if (!go.length) return;
  if (Math.random() > 0.4) { BOTS.copT = 15 + Math.random() * 20; return; }          // (they got away with it this time)
  const u = pick(Math.random, go), b = u.bot; let c = units.find((q) => q.on && q.kind === 'cop' && !q.player && !q.parked && !q.chasing && q.mode === 'graph' && Math.hypot(q.x - u.x, q.z - u.z) < 80);
  if (!c) {
    c = units.find((q) => !q.on && q.kind === 'cop'); if (!c || u.s < 40) return; const was = { e: c.e, s: c.s }; Object.assign(c, { e: u.e, dir: u.dir, s: u.s - 38, lane: u.lane, mode: 'graph', next: null, prev: null, off: undefined, chasing: false, bustT: 0, hitT: 0, rock: 0, drv: 0.85 + Math.random() * 0.3, honkCd: 0, nearCd: 0, blockT: 0, parkT: 0, v: u.v }); unitPlace(c);
    if (Math.hypot(c.x - S.x, c.z - S.z) < 60 || units.some((q) => q !== c && q.on && Math.hypot(q.x - c.x, q.z - c.z) < 7)) { Object.assign(c, was); return; }
    c.on = c.g.visible = true; c.g.position.set(c.x, 0, c.z); c.g.rotation.set(0, c.yaw, 0);
  }
  c.after = u; c.afterT = 22 + Math.random() * 25; c.cl = { dodge: 0, dv: 0 }; c.stopT = 0; b.cop = c; b.me = 0; b.noMe = 60; b.lead = null; b.wrongT = Math.min(b.wrongT, 2); BOTS.copT = 60 + Math.random() * 70; setTimeout(() => c.after && say(c, 'Pull over NOW!', false), 900);
}
function copDone(c) { const u = c.after; if (u && u.bot.cop === c) { u.bot.cop = null; } c.after = null; c.cl = null; if (c.on) snapToGraph(c); }
function botChase(c, d) {
  const u = c.after, b = u.bot; if (c.chasing || stars() >= 1 || !u.on || b.cop !== c || c.parked) { copDone(c); return false; } if (c.mode !== 'graph' && !snapToGraph(c)) { copDone(c); return false; }
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = -fz, rz = fx, ox = u.x - c.x, oz = u.z - c.z, a = ox * fx + oz * fz, l = ox * rx + oz * rz, D = Math.hypot(ox, oz), cs = Math.cos(u.yaw - c.yaw);
  if (b.down || b.pull) { if ((c.stopT += d) > 11) { copDone(c); return false; } }          // (got them, or they came off: stops with them a while)
  else if ((c.afterT -= d) < 0 || D > 200) { if (D < 38 && Math.random() < 0.4) { b.pull = 10; say(c, 'Pull over!', false); } else { copDone(c); BOTS.copT = Math.max(BOTS.copT, 40); return false; } }
  // its speed: the corners, and how close it is
  const drv = c.drv; c.chasing = true; c.drv = 4; let tv; try { tv = graphTarget(c); } finally { c.chasing = false; c.drv = drv; }
  if (c.next || c.prev) tv = Math.max(tv, 8.5);          // (round a corner on its tyres)
  const v = b.down || b.pull ? 0 : u.v; tv = Math.min(tv, 30, Math.max(0, v + (D - (v ? 13 : 9)) * 0.6)); if (a < -5 && D < 40) tv = Math.min(tv, 6);
  c.uturnCd = (c.uturnCd || 0) - d; if (a < -12 && cs < 0.3 && c.uturnCd < 0 && !(MAP.eFlag[c.e] & F_ONEWAY)) { c.uturnCd = 5; c.dir = -c.dir; c.s = MAP.eLen[c.e] - c.s; c.next = c.prev = null; c.off = undefined; c.v *= 0.3; c.cl.dodge = 0; }
  const off = c.off ?? laneOffset(c.e, c.lane), hw = MAP.eHW[c.e], q = botLine(c, c.cl, Math.abs(l) < 8 && cs > 0.5 && a > 0 ? clamp(c.cl.dodge + l, -off, 1) : 0, Math.min(-0.5, -off - hw + 3.2), Math.max(0.5, Math.min(1.5, hw - off - 1.4)), 1.05);
  c.jam = c.v < 1 && v > 1 ? (c.jam || 0) + d : c.v > 4 ? 0 : c.jam || 0; tv = Math.min(tv, Math.max(c.jam > 3 ? 3 : 0, q.tv));          // (boxed in: it noses through after a while) if (c.hitT > 0) tv = 0;
  if (!c.next && MAP.eLen[c.e] - c.s < 55) { const P = b.path, i = P.findIndex((p) => p[0] === c.e && p[1] === c.dir), n = i >= 0 ? P[i + 1] : null; if (n && MAP.eLen[c.e] - c.s < 50) { const node = c.dir > 0 ? MAP.eB[c.e] : MAP.eA[c.e], [bx, bz] = dirFromNode(node, c.dir > 0 ? c.e * 2 + 1 : c.e * 2), [dx, dz] = dirFromNode(node, n[1] > 0 ? n[0] * 2 : n[0] * 2 + 1); c.next = { e: n[0], dir: n[1], turn: Math.acos(clamp(-bx * dx - bz * dz, -1, 1)), w: 1, side: dz * -bx + dx * bz }; } else if (MAP.eLen[c.e] - c.s < 48) c.next = botWith(c, u.x, u.z, u.yaw); }
  driveGraph(c, d, Math.max(0, tv)); if (!c.on) return true;
  const k = c.cl; k.dv += ((q.side - k.dodge) * 9 - k.dv * 6) * d; { const m = Math.min(3.6, c.v * 0.3); k.dv = clamp(k.dv, -m, m); } k.dodge += k.dv * d; const y = c.yaw; c.x -= Math.cos(y) * k.dodge; c.z += Math.sin(y) * k.dodge; if (c.v > 2) c.yaw -= Math.atan2(k.dv, c.v) * 0.8;
  return true;
}
// what one shouts, in their own voice where it's been recorded
function botSay(u, k) { const V = VOICE.idx && voiceOf(u), L = BOT_SAY[k], own = V ? L.filter((t) => VOICE.idx.who[V.k].cut[t]) : []; say(u, pick(Math.random, own.length ? own : L), false); }
// one of theirs, off their bike: what happens to them is between you (life.js asks before anyone calls the police)
const isCrew = (p) => !!(p && p.crew && p.crew.bot.rider === p);
const crewAt = (x, z) => BOTS.list.some((u) => u.bot.rider && u.bot.rider.on && isCrew(u.bot.rider) && Math.hypot(u.bot.rider.x - x, u.bot.rider.z - z) < 1);
// a shot that went past one of them counts the same as one that hit
function crewAimed(o, dir, far) {
  const by = (x, z) => { const dx = x - o.x, dz = z - o.z, h = Math.hypot(dir.x, dir.z) || 1, a = (dx * dir.x + dz * dir.z) / h; return h > 0.5 && a > 1 && a < far && Math.abs(dx * dir.z - dz * dir.x) / h < 1.2 + a * 0.04; };
  return BOTS.list.some((u) => u.on && (by(u.x, u.z) || u.bot.rider && u.bot.rider.on && by(u.bot.rider.x, u.bot.rider.z)));
}
// up again, and over to the bike
function crewStep(p, d) {
  const u = p.crew, b = u.bot, g = u.g.position, dx = g.x - p.x, dz = g.z - p.z, D = Math.hypot(dx, dz); p.flee = null; p.fight = null; p.stagger = 0; p.animT = 0;
  if (D < 0.9 || (b.walkT = (b.walkT || 0) + d) > 9) { p.on = false; p.g.visible = false; p.crew = null; p.bleedT = 0; p.hits = 0; botUp(u); return; }
  p.yaw = Math.atan2(dx, dz); p.x += dx / D * 2.6 * d; p.z += dz / D * 2.6 * d; p.g.position.set(p.x, 0.03, p.z); p.g.rotation.y += wrapPi(p.yaw - p.g.rotation.y) * Math.min(1, d * 10);
  if (p.model) { personPlay(p.model, 'Jog_Fwd_Loop', 0.2, 0.9); p.model.mixer.update(d); }
}
function botUp(u) {
  const b = u.bot, me = b.me, w = b.wild, x = u.x, z = u.z, yaw = u.yaw; if (!snapToGraph(u)) { b.rider = null; b.down = simTime; return; }
  unitPlace(u); u.v = 0; const lx = x - u.x, lz = z - u.z; botFresh(u); b.wild = w; b.me = me; b.dodge = clamp(lx * -Math.cos(u.yaw) + lz * Math.sin(u.yaw), -4, 4); b.wait = 0; u.g.position.set(x, b.y, z); u.g.rotation.y = yaw; botSay(u, 'up');
}
// Riding with you: anyone you come up to on your bike joins you, and brings whoever they're with. They hold places round
// you, and stay till you've been off the bike a while or they've lost you
function botCrew(d) {
  const you = !FOOT.on && !S.riding && !(FOOT.store); BOTS.offT = you ? 0 : BOTS.offT + d; const mine = []; BOTS.cheerT -= d; { const r = you && RAMPS.length ? rampFind(S.x, S.z) : null; if (r) { BOTS.yours = r; BOTS.yoursT = simTime; } }          // (the ramp you've just taken: they'll want it too)
  for (const u of BOTS.list) {
    const b = u.bot; if (!u.on) { b.me = 0; continue; } const D = Math.hypot(u.x - S.x, u.z - S.z); if (b.noMe > 0) b.noMe -= d;
    if (b.me && (D > 190 || BOTS.offT > 15)) { b.me = 0; b.noMe = 8; } if (b.me && !b.down) mine.push(u);
    else if (!b.me && !b.down && you && !S.crashed && !(b.noMe > 0) && D < 38) {
      const top = b.lead || u; for (const f of BOTS.list) if (f.on && !f.bot.down && (f === u || f === top || f.bot.lead === top)) { f.bot.me = 1; f.bot.lead = null; }
      botSay(u, 'hi'); if (simTime - BOTS.toldT > 45) { BOTS.toldT = simTime; popup('Riders joined you', 'good'); }
    }
  }
  // (places: whoever is furthest up the road takes the furthest one, so nobody has to swap)
  const fx = Math.sin(S.psi), fz = Math.cos(S.psi), al = (u) => (u.x - S.x) * fx + (u.z - S.z) * fz, slots = BOT_SLOTS.slice(0, mine.length).sort((p, q) => q[0] - p[0]);
  if (!(BOTS.slotT > simTime) || BOTS.slotN !== mine.length) { BOTS.slotT = simTime + 3; BOTS.slotN = mine.length; mine.sort((p, q) => al(q) - al(p)).forEach((u, i) => { u.bot.slot = slots[i]; }); }
  if (mine.length && BOTS.cheerT < 0 && you && !S.crashed && (W.active && S.theta > 0.5 || S.vb && S.vb.air && S.vb.airT > 0.7)) { BOTS.cheerT = 9 + Math.random() * 10; const u = mine.reduce((p, q) => (Math.hypot(p.x - S.x, p.z - S.z) < Math.hypot(q.x - S.x, q.z - S.z) ? p : q)); botSay(u, 'cheer'); }
}
// a street with a ramp in it, one of the ways on from here: they know where they are
function botToRamp(u) {
  const near = RAMPS.filter((r) => rampEdge(r) >= 0 && r.e !== u.e); if (!near.length || Math.random() < 0.25) return null;
  const m = MAP, node = u.dir > 0 ? m.eB[u.e] : m.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2, [bx, bz] = dirFromNode(node, back);
  for (let k = m.adjS[node]; k < m.adjS[node + 1]; k++) { const ent = m.adj[k], e = ent >> 1, dir = ent & 1 ? -1 : 1; if (ent === back || !near.some((r) => r.e === e) || (m.eFlag[e] & F_ONEWAY) && dir < 0) continue; const [dx, dz] = dirFromNode(node, ent), turn = Math.acos(clamp(-bx * dx - bz * dz, -1, 1)); if (turn < 2.2) return { e, dir, turn, w: 1, side: dz * -bx + dx * bz }; }
  return null;
}
// which way at the junction: after whoever they're following, else mostly back towards you when they've wandered off
function botTurn(u, dist) {
  if (u.bot.me) return botWith(u); const b = u.bot, L = b.lead && b.lead.on && !b.lead.bot.down ? b.lead : null, node = u.dir > 0 ? MAP.eB[u.e] : MAP.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2;
  if (L) { const P = L.bot.path, i = P.findIndex((q) => q[0] === u.e && q[1] === u.dir), n = i >= 0 ? P[i + 1] || (L.next && L.e === u.e ? [L.next.e, L.next.dir] : null) : null;
    if (n) { const [bx, bz] = dirFromNode(node, back), [dx, dz] = dirFromNode(node, n[1] > 0 ? n[0] * 2 : n[0] * 2 + 1); return { e: n[0], dir: n[1], turn: Math.acos(clamp(-bx * dx - bz * dz, -1, 1)), w: 1, side: dz * -bx + dx * bz }; } }
  if (b.wild) { const go = botToRamp(u); if (go) return go; }
  if (dist > 90 && Math.random() < 0.75) { u.chasing = true; try { return chooseNext(u); } finally { u.chasing = false; } } return chooseNext(u);
}
function botFall(u, vx = 0, vz = 0) {
  const b = u.bot; if (b.down) return; b.down = simTime + 25; b.wait = simTime + 40; u.v = 0; u.parked = true; u.push = null; b.side = Math.random() < 0.5 ? -1 : 1; b.slide = [vx * 0.5, vz * 0.5]; BOTS.hits++;
  { const L = BOTS.list.filter((f) => f.bot.lead === u); L.forEach((f, i) => { f.bot.lead = i ? L[0] : null; }); }          // (the next one leads)
  const near = Math.hypot(u.x - S.x, u.z - S.z); if (b.p.rig) b.p.rig.rider.visible = false; if (near < 70) { sfx.plastic && sfx.plastic(0.8 * (1 - near / 90)); sfx.metal(0.4 * (1 - near / 90)); }
  const p = freePed(); if (!p) return; rollTemper(p); const s = Math.min(14, Math.hypot(vx, vz)), ax = -b.side * Math.cos(u.yaw), az = b.side * Math.sin(u.yaw);          // (thrown clear, to the side the bike goes down on)
  Object.assign(p, { on: true, dead: false, knock: null, hp: 100, robbed: false, e: -1, off: 0, dir: 1, v: 1.2, s: 0, side: 1, dodge: 0, idle: 0, flee: null, calling: false, stagger: 0, hits: 0, bleedT: 0, x: u.x + ax * 0.6, z: u.z + az * 0.6, yaw: u.yaw }); p.g.visible = true; p.g.position.set(p.x, 0.03, p.z);
  p.knock = { vx: vx * 0.7 + ax * 3.4, vz: vz * 0.7 + az * 3.4, vy: 1.6 + s * 0.16, y: 0.5, rot: 0, spin: -(3 + s * 0.4), down: 0 }; p.hitCd = 4; p.hp -= s * 4; p.crew = u; b.rider = p; b.walkT = 0; if (near < 50) botSay(u, 'oops');
}

// Ramps: the ones built in the curb lane of a street (physics.js) are there for them too, from either end. Seen ahead, some
// go for it: lined up, up to speed, up and over, and back into their lane while they're in the air
const rampEdge = (r) => { if (r.e === undefined) { r.e = r.L < 8 ? roadQuery(r.x + r.fx * 7, r.z + r.fz * 7, 20, drivable).e : -1; r.sky = [1, -1].map((k) => { for (let f = -4; f < 48; f += 3) { const q = k > 0 ? f : r.L * 2 + RAMP_TOP - f; if (deckAt(r.x + r.fx * q, r.z + r.fz * q) > 0) return true; } return false; }); } return r.e; };          // (sky: something overhead on the way)
function botStraight(u) {
  const m = MAP, node = u.dir > 0 ? m.eB[u.e] : m.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2, [bx, bz] = dirFromNode(node, back); let best = null;
  for (let k = m.adjS[node]; k < m.adjS[node + 1]; k++) { const ent = m.adj[k], e = ent >> 1, dir = ent & 1 ? -1 : 1; if (ent === back || !RC[m.eCls[e]].drive || (m.eFlag[e] & F_ONEWAY) && dir < 0) continue; const [dx, dz] = dirFromNode(node, ent), turn = Math.acos(clamp(-bx * dx - bz * dz, -1, 1)); if (turn < 0.3 && (!best || turn < best.turn)) best = { e, dir, turn, w: 1, side: dz * -bx + dx * bz }; }
  return best;
}
// where they are to a ramp taken from this end: how far to its foot, how far to the right of its middle
function rampAt(r, k, x, z) { const hx = r.fx * k, hz = r.fz * k, TL = r.L * 2 + RAMP_TOP, x0 = k > 0 ? r.x : r.x + r.fx * TL, z0 = k > 0 ? r.z : r.z + r.fz * TL, dx = x - x0, dz = z - z0; return [-(dx * hx + dz * hz), dz * hx - dx * hz]; }
function botRamp(u, b, d) {
  const TL = 6.6 * 2 + RAMP_TOP, rem = MAP.eLen[u.e] - u.s;
  if (!b.ramp) {
    if ((b.rampT -= d) > 0 || b.fly || b.pull || b.cop || u.hitT > 0 || !RAMPS.length) return null; b.rampT = 0.25; if (b.rampNo && b.rampNo.e !== u.e) b.rampNo = null;
    for (const r of RAMPS) {
      if (rampEdge(r) !== u.e || Math.abs(r.x - u.x) + Math.abs(r.z - u.z) > 130) continue; const cs = r.fx * Math.sin(u.yaw) + r.fz * Math.cos(u.yaw), k = cs > 0 ? 1 : -1; if (Math.abs(cs) < 0.985 || r.sky[k > 0 ? 0 : 1]) continue;
      const [a, l] = rampAt(r, k, u.x, u.z); if (a < 5 + u.v * 0.6 + Math.abs(l) * 1.4 || a > 80) continue;
      const yours = b.me && BOTS.yours === r && simTime - BOTS.yoursT < 7, L = b.lead; if (b.rampNo === r && !yours) continue; b.rampNo = r;
      if (Math.random() > (yours ? 0.92 : b.me ? 0.45 : L ? (L.bot.rampNo === r && L.bot.rampYes ? 0.8 : 0.15) : 0.75)) { b.rampYes = false; continue; }
      // room to come down: straight on over the junction, or slower
      const left = rem - a - TL; let v = Math.min(12 + Math.random() * 4, BIKES[b.p.meta.bike].vmax * 0.9); if (left < v * 2.4) { const n = botStraight(u); if (n) u.next = n; else v = left / 2.4; } if (v < 8) { b.rampYes = false; continue; }
      b.ramp = r; b.rampK = k; b.rampV = v; b.rampYes = true; break;
    }
    if (!b.ramp) return null;
  }
  const r = b.ramp, k = b.rampK, [a, l] = rampAt(r, k, u.x, u.z), side = b.dodge - l, no = () => { b.ramp = null; b.rampT = 1.5; return null; };
  if (a < -TL * 0.8 || a > 95 || !RAMPS.includes(r) || u.e !== r.e || b.pull || u.hitT > 0 || b.stuck > 2.5) return no();
  if (a > 0) {
    if (a < 5 && Math.abs(l) > 0.85) return no();          // (not lined up in time: past it)
    const hx = r.fx * k, hz = r.fz * k; for (const o of units) if (o !== u && o.on && !o.bot) { const [q, w] = rampAt(r, k, o.x, o.z), ov = (Math.sin(o.yaw) * hx + Math.cos(o.yaw) * hz) * (o.v || 0); if (Math.abs(w) < 2.2 && q < a - 1 && q > -TL - 2 && (ov < 5 || a - q < 9)) return no(); }
  }
  let tv = b.rampV; for (const o of BOTS.list) if (o !== u && o.on) { const [q, w] = rampAt(r, k, o.x, o.z); if (Math.abs(w) < 1.6 && q < a - 0.5 && a - q < 26 && !o.bot.fly) { if (o.bot.down) return no(); tv = Math.min(tv, Math.max(a > 4 ? 0 : 6, o.v + (a - q - 8) * 0.7)); } }          // (one after another)
  // (you're going for it too: whoever is in front of you gets out of your way, whoever is behind leaves you room)
  if (!FOOT.on && !S.riding && !S.crashed && S.v > 4 && Math.cos(S.psi - Math.atan2(r.fx * k, r.fz * k)) > 0.8) {
    const [q, w] = rampAt(r, k, S.x, S.z);
    if (Math.abs(w) < 2.2 && q > -TL) { if (q >= a) { if (q - a < 30) { if (a > 7) return no(); tv = Math.max(tv, S.v + 2); } } else if (a - q < 26) tv = Math.min(tv, Math.max(a > 4 ? 0 : 6, S.v + (a - q - 10) * 0.7)); }
  }
  return { side, tv, a };
}
function botStep(u, d, dist) {
  const b = u.bot, B = BIKES[b.p.meta.bike]; b.t += d;
  if (b.down) {
    if (b.rider && (!b.rider.on || b.rider.dead || !isCrew(b.rider))) b.rider = null; if (b.rider) b.down = Math.max(b.down, simTime + 1);
    // the bike lies where it slid to until nobody's looking
    if (b.slide) { const [vx, vz] = b.slide, k = Math.exp(-d * 2.5); if (buildingAt(u.x + vx * d, u.z + vz * d, 0.6) < 0) { u.x += vx * d; u.z += vz * d; } b.slide = Math.hypot(vx, vz) > 0.2 ? [vx * k, vz * k] : null; }
    u.g.position.set(u.x, b.y, u.z); if (simTime > b.down && dist > 60) { b.down = 0; deactivate(u); } return;
  }
  if (u.push) { const p = u.push; if (Math.hypot(p.vx, p.vz) > 2.5) { botFall(u, p.vx, p.vz); return; } u.push = null; }
  b.age += d; const wild = b.wild || b.me; if (u.hitT > 0) u.hitT -= d; if (b.lead && (!b.lead.on || b.lead.bot.down || Math.hypot(b.lead.x - u.x, b.lead.z - u.z) > 140)) b.lead = null;
  // two who meet on the same street ride on together
  if (!b.lead && b.friendly && !b.me && (b.meetT = (b.meetT || 0) - d) < 0) { b.meetT = 1; for (const f of BOTS.list) if (f !== u && f.on && !f.bot.down && !f.bot.lead && !f.bot.me && f.e === u.e && f.dir === u.dir && f.s > u.s && f.s - u.s < 60) { b.lead = f; b.pk = 1 + BOTS.list.filter((q) => q !== u && q.bot.lead === f).length; break; } }
  const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), rx = -fz, rz = fx, air = b.fly;
  // ---- how fast: the street, the lights, what's in front (a car: round it, between the lanes), keeping up with a friend
  // (the reckless: as fast as a chase, and the lights mean nothing)
  const drv = u.drv; if (wild) { u.chasing = true; if (b.me) u.drv = 4; } let tv; try { tv = graphTarget(u); } finally { u.chasing = false; u.drv = drv; }
  if (b.cop && (!b.cop.on || b.cop.after !== u)) { b.cop = null; b.pull = 0; } if (b.pull > 0) b.pull = Math.max(0, b.pull - d);          // (pulled over: over to the side, and wait)
  tv = u.hitT > 0 ? 0 : b.pull ? Math.max(0, u.v - 5) : Math.min(tv * (b.cop ? 1.12 : 1), B.vmax * (b.me ? 1.05 : 0.92)); let side = b.lead ? (b.pk % 2 ? 0.8 : -0.8) : 0, tight = false, most = 1e9;
  const stopping = tv < 1.5, off = u.off ?? laneOffset(u.e, u.lane), hw = MAP.eHW[u.e];
  if (wild) {
    if (b.me) {
      const cs = Math.cos(S.psi - u.yaw), a = (S.x - u.x) * fx + (S.z - u.z) * fz, l = (S.x - u.x) * rx + (S.z - u.z) * rz, sl = b.slot || BOT_SLOTS[b.i % 7], v = S.crashed ? 0 : S.v, D = Math.hypot(a, l);
      if (cs > 0.4) {
        const gap = a + sl[0], by = Math.abs(l); tv = Math.min(tv, Math.max(0, v * cs + gap * 0.75), v + (gap > 30 ? 8 : 5));
        if (by < 9) {
          const you = b.dodge + l; side = you + sl[1];
          // level with you: stays on the side they're on (never across your front wheel); right behind you: waits, or goes round; right in front: keeps rolling
          if (Math.abs(a) < 4.5) side = l > 0 ? Math.min(side, you - 1.5) : Math.max(side, you + 1.5);
          if (by < 1.2 && a > 0 && a < 9) tv = Math.min(tv, Math.max(0, v + (a - 3.4) * 0.8)); else if (by < 1.2 && a <= 0 && a > -7) tv = Math.max(tv, Math.min(v + 1.5, B.vmax));
        }
      }
      else if (a < -12) tv = Math.min(tv, 7); else tv = Math.min(tv, 9 + D * 0.3);
      // gone past you, or you've turned round: so do they
      b.uT = (b.uT || 0) - d; if (a < -14 && cs < 0.3 && b.uT < 0 && !(MAP.eFlag[u.e] & F_ONEWAY) && !b.fly && u.v < 9) { b.uT = 4; const p = off + b.dodge; u.dir = -u.dir; u.s = MAP.eLen[u.e] - u.s; u.next = u.prev = null; u.off = undefined; unitPlace(u); b.dodge = clamp(-p - laneOffset(u.e, u.lane), -8, 3); b.dv = 0; u.v *= 0.4; b.th = 0; return; }
    } else if (b.lead) side = b.lead.bot.dodge + (b.pk % 2 ? 1 : -1) * 0.95;
    else if ((b.wrongT -= d) < 0) { b.wrong = !b.wrong; b.wrongT = b.wrong ? 3 + Math.random() * 6 : 3 + Math.random() * 7; }
    // the middle of the road, or right over in the lane that's coming at them
    const lw = MAP.eLW[u.e] || 3.2; if (b.pull) side = 1.6; else if (b.wrong && !b.lead && !b.me) side = -off - (b.i % 2 ? 0 : lw * 0.6);
    const jump = botRamp(u, b, d), q = jump ? botLine(u, b, jump.side, Math.min(jump.side, b.dodge) - 0.2, Math.max(jump.side, b.dodge) + 0.2) : botLine(u, b, side, Math.min(-1, -off - hw + 2.6), Math.max(0.8, Math.min(1.8, hw - off - 0.9))); if (jump) { if (jump.a < 14) q.side = jump.side; tv = jump.tv; b.wt = 0; b.rest = Math.max(b.rest, 0.5); } side = q.side; most = q.tv; tv = Math.min(tv, most); tight = true;
  } else for (const o of units) {
    if (o === u || !o.on) continue; const ox = o.x - u.x, oz = o.z - u.z, a = ox * fx + oz * fz - longer(o), l = ox * rx + oz * rz; if (a < -3 || a > 26 || Math.abs(l) > 3) continue;
    if (o.bot) { if (a > 0 && Math.abs(l) < 0.7 && !o.bot.down) tv = Math.min(tv, o.v + (a - 5) * 0.6); else if (a > 0 && Math.abs(l) < 1) side = l > 0 ? -1.4 : 1.4; continue; }
    if (Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < 0.3) { if (a > 0 && l > -2.4 && l < 1) { side = Math.max(side, 0.4); tight = true; } continue; }
    if (a < 22 && o.v < u.v + 1) { side = -(1.68 + ((o.T.W || 1.9) - 1.9) / 2); tight = true; if (Math.abs(l) < (o.T.W || 1.9) / 2 + 0.42) tv = Math.min(tv, Math.max(0, o.v + (a - 4.5) * 0.7)); }
  }
  { const ox = S.x - u.x, oz = S.z - u.z, a = ox * fx + oz * fz, l = ox * rx + oz * rz; if (!wild && !S.riding && a > 0 && a < 16 && Math.abs(l) < 1.3) { side = l > 0 ? l - 1.7 : l + 1.7; if (Math.abs(l) < 0.8) tv = Math.min(tv, Math.max(0, (FOOT.on ? FOOT.v || 0 : S.v) + (a - 4) * 0.7)); } }
  // (whoever leads rides at the pace of the slowest, and eases off for anyone who has dropped back)
  if (!b.lead && !b.me && !b.cop && !b.ramp) for (const f of BOTS.list) if (f.on && f.bot.lead === u && !f.bot.down) { const gap = Math.hypot(f.x - u.x, f.z - u.z); tv = Math.min(tv, BIKES[f.bot.p.meta.bike].vmax * 0.84); if (gap > 28) tv = Math.min(tv, Math.max(5, f.v * (gap > 55 ? 0.5 : 0.8))); }
  if (b.lead && !b.ramp) { const L = b.lead, gap = Math.hypot(L.x - u.x, L.z - u.z); tv = Math.min(tv * 1.25, Math.max(0, L.v + (gap - (wild ? 3 + b.pk * 2.6 : 8)) * 0.6)); }
  tv = Math.min(tv, most);          // (keeping up never means riding into the back of a car)
  // ---- the wheelie: up on a clear straight, down before a corner or a stop
  const rem = MAP.eLen[u.e] - u.s, corner = u.next && u.next.turn > 0.45 && rem < 14 + u.v * 1.3 || u.prev && u.prev.turn > 0.45, clear = !air && !corner && !stopping && tv > 4.5 && u.v > 4.5 && !(u.hitT > 0);
  if (b.wt > 0) { b.wt -= d; if (!clear) b.wt = 0; if (b.wt <= 0) { b.wt = 0; b.rest = (0.8 + Math.random() * 3.2) * (wild ? 0.6 : 1); b.trick = null; } }
  else if (clear && b.th < 0.02) { if (typeof W !== 'undefined' && W.active && dist < 50) b.rest = Math.min(b.rest, 0.4); if ((b.rest -= d) < 0) { b.wt = 3 + Math.random() * (wild ? 12 : 8); b.want = 0.55 + Math.random() * 0.4; b.pop = 1; b.trickT = 1 + Math.random() * 1.5; } }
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
  if (b.fly && b.big) tv = u.v;          // (nothing to push against or brake on up there)
  if (b.stuck > 35 && dist > 60 && !b.me) { deactivate(u); return; }          // (jammed in for good: starts again somewhere else)
  if (b.stuck > (wild ? 5 : 28)) tv = Math.max(tv, 1.1);
  const e0 = u.e, v0 = u.v; driveGraph(u, d, Math.max(0, tv)); if (!u.on) return; if (tv > u.v && u.v > 0.3) u.v = Math.min(tv, u.v + (wild ? 5 : 3) * d); if (u.e !== e0) { b.path.push([u.e, u.dir]); if (b.path.length > 14) b.path.shift(); } else if (!b.path.length) b.path.push([u.e, u.dir]);
  if (b.wt > 0 && b.sway && (!tight || wild && !b.lead && !b.me)) side += b.sway * Math.sin(b.t * 2.1); if (corner && !wild) side *= 0.4;
  if (wild) { b.dv += ((side - b.dodge) * 15 - b.dv * 7) * d; const m = b.fly ? 2.6 : Math.min(5, 0.6 + u.v * 0.35); b.dv = clamp(b.dv, -m, m); } else { b.dv += ((clamp(side, -2, 1.6) - b.dodge) * 9 - b.dv * 5.5) * d; b.dv = clamp(b.dv, -2.2, 2.2); } // (stuck behind something: walks the bike round it)
  b.stuck = !b.pull && !(b.me && S.v < 2) && !(u.hitT > 0) && u.v < 1.2 ? (b.stuck || 0) + d : 0; if (u.v < 1.5) { b.dv *= u.v / 1.5; if (b.stuck > (wild ? 1.2 : 25)) b.dv = clamp(side - b.dodge, -1.6, 1.6); } b.dodge += b.dv * d;
  { const X = u.x - Math.cos(u.yaw) * b.dodge, Z = u.z + Math.sin(u.yaw) * b.dodge; u.x = X; u.z = Z; if (u.v > 2) u.yaw -= Math.atan2(b.dv, u.v) * 0.8; }
  // ---- where that is: smoothed like the rest of the traffic; its height, and off the ground over a crest or a ramp
  const gp = u.g.position, k = Math.min(1, d * 12); if (Math.hypot(u.x - gp.x, u.z - gp.z) > 12) gp.set(u.x, gp.y, u.z); gp.x += (u.x - gp.x) * k; gp.z += (u.z - gp.z) * k; u.g.rotation.y += wrapPi(u.yaw - u.g.rotation.y) * Math.min(1, d * 9);
  const gh = GH(gp.x, gp.z), yaw = u.g.rotation.y; let f = RH(gp.x, gp.z), o = b.vb; if (!o || Math.abs(gh + f - o.Y) > 40) { o = b.vb = vbody(gh + f); b.gp = 0; } u.vb = o;
  // (into the side of a ramp: pushed back out, not up onto it)
  const onR = RAMPS.length ? rampFind(gp.x, gp.z) : null; if (onR && !b.onR && !o.air && f > 0.45) { const [, l] = rampAt(onR, onR.fx * Math.sin(yaw) + onR.fz * Math.cos(yaw) > 0 ? 1 : -1, gp.x, gp.z), w = (l > 0 ? 1 : -1) * (onR.W / 2 + 0.25) - l; b.dodge += w; b.dv = 0; gp.x -= Math.cos(yaw) * w; gp.z += Math.sin(yaw) * w; u.v *= 0.8; f = RH(gp.x, gp.z); b.onR = null; b.ramp = null; } else b.onR = onR;
  const s = Math.sin(yaw), c = Math.cos(yaw), L = B.L, slope = (GH(gp.x + s * L, gp.z + c * L) - GH(gp.x - s * 0.3, gp.z - c * 0.3)) / (L + 0.3) + RS(gp.x, gp.z, s, c), was = o.air;
  // off the ground on purpose: a pull on the bars over a crest, and a hop on the flat now and then
  if (wild && !o.air && !b.ramp && !onR && u.v > 8 && !corner && !stopping && !b.pull && most > u.v + 4 && b.nose < 0.02 && (b.hopT -= d) < 0 && b.th < 0.75) { b.hopT = 9 + Math.random() * 18; b.hop = true; o.vy += 4 + Math.random() * 1.6; o.Y += 0.02; }
  const ev = vstep(o, gh + f, d); if (b.onR && !o.air) b.offR = 0.15; else if (!b.onR || was) b.offR = Math.max(0, b.offR - d);
  // off the lip: the same kick you get (rampLaunch), without the pull up onto the roofs
  if (o.air && !was && b.offR > 0 && u.v > 4) { b.offR = 0; b.ramp = null; b.kick = true; o.vy = Math.max(o.vy, 0) * 1.3; }
  b.gp += (Math.atan(slope) - b.gp) * Math.min(1, d * 20);
  // (a hop of a hand's width is only the road being uneven: they ride on through it)
  void was; const flew = b.fly; b.fly = o.air && (flew || o.Y - gh - f > 0.12);
  if (b.fly) { if (!flew) {
    const kick = b.big = b.kick; b.kick = false; if (wild && !b.hop && !kick && o.vy > -1.5) o.vy += 0.6 + Math.random() * 1.4; b.hop = false; b.pitch = b.gp + b.th; b.pv = b.om * 0.3; b.trick = null; b.airV = Math.max(1, o.vy); b.flip = 0;
    const T = kick ? (b.airV + Math.sqrt(b.airV * b.airV + 19.6 * Math.max(0, o.Y - gh))) / 9.8 : 2 * b.airV / 9.8; b.air = T > 1.2 && Math.random() < (kick ? 0.4 : 0.25) ? 'flip' : T > 0.5 && Math.random() < 0.85 ? pick(Math.random, BOT_AIR) : null; b.airT = T; b.airD = Math.random() < 0.75 ? 1 : -1;
  }
  // the trick: out on the way up, back in before the ground
  { const coming = o.vy < 0 && (o.Y - gh - f) < -o.vy * 0.3 + 0.12; if (coming && b.air !== 'flip') b.air = null; b.trick = b.air && b.air !== 'flip' && b.air !== 'whip' ? b.air : null; b.whip += ((b.air === 'whip' ? b.airD * 0.75 : 0) - b.whip) * Math.min(1, d * 6);
    if (b.air === 'flip') { b.flip = Math.min(1, b.flip + d / (b.airT * 0.82)); if (b.flip >= 1) { b.flip = 0; b.air = null; } } }
   b.pv += ((Math.atan2(o.vy, Math.max(4, u.v)) * 0.7 - b.pitch) * 5 - b.pv * 2.4) * d; b.pitch += b.pv * d; b.th = clamp(b.pitch - b.gp, 0, 1.2); }
 
  else if (flew) { b.air = b.trick = null; b.flip = 0; } if (!b.fly) b.whip *= Math.exp(-d * 9); if (!b.fly && flew && ev && ev.t > 0.15) { b.th = clamp(b.pitch - b.gp, 0, 0.5); b.om = -1.2; if (dist < 60) sfx.thump(Math.min(0.6, ev.impact / 12)); }
  b.y = roadY(RC[MAP.eCls[u.e]].rank) + o.Y - gh; gp.y = b.y; u.y = b.y;
  const w = d > 0 ? wrapPi(yaw - b.ly) / d : 0; b.ly = yaw; b.roll += (clamp(-Math.atan2(w * u.v, 9.8) * 1.1 - b.dv * -0.1, -0.7, 0.7) - b.roll) * Math.min(1, d * 6);
  b.thr += ((tv > u.v + 0.3 || b.wt > 0 ? 0.8 : u.v > tv + 1 ? 0 : 0.35) - b.thr) * Math.min(1, d * 7); b.lean += ((b.wt > 0 ? 0.35 : b.nose > 0.05 ? -0.8 : 0) - b.lean) * Math.min(1, d * 6); b.pop = Math.max(0, b.pop - d * 1.6); void v0;
  // ---- got it wrong: into a car, or somebody on foot
  if (b.age > 3 && u.v > 2 && !(o.Y - gh > 1.3)) {
    for (const q of units) {
      if (q === u || !q.on || q.bot || Math.abs(q.x - u.x) > 7 || Math.abs(q.z - u.z) > 7 || Math.abs(carUp(q) - (o.Y - gh)) > 1.3) continue;
      const sy = Math.sin(q.yaw), cy = Math.cos(q.yaw), dx = u.x + fx * L * 0.5 - q.x, dz = u.z + fz * L * 0.5 - q.z; if (Math.abs(dx * cy - dz * sy) > (q.T.W || 1.9) / 2 + 0.12 || Math.abs(dx * sy + dz * cy) > (q.T.L || 4.4) / 2 + 0.35) continue;
      const vx = fx * u.v - sy * (q.v || 0), vz = fz * u.v - cy * (q.v || 0); if (Math.hypot(vx, vz) < (b.me ? 15 : 7)) {          // (with you they're better at staying on)
        u.v *= 0.9; continue; }
      if (!q.player) q.hitT = Math.max(q.hitT || 0, 2.5); if (dist < 70) { sfx.horn(q); if (!q.player && q.kind === 'car') say(q, pick(Math.random, CURSES_HIT), false); } botFall(u, fx * u.v * 0.5 + sy * (q.v || 0) * 0.5, fz * u.v * 0.5 + cy * (q.v || 0) * 0.5); return;
    }
    if (u.v > 4) for (const p of peds) if (p.on && !p.dead && !p.knock && !p.kid && !(p.hitCd > 0) && Math.hypot(p.x - u.x, p.z - u.z) < 0.6) { p.hitCd = 4; p.knock = { vx: fx * u.v * 0.5, vz: fz * u.v * 0.5, vy: 2.2, y: 0.1, rot: 0, spin: -(3 + u.v * 0.3), down: 0 }; p.hp = Math.max(15, (p.hp ?? 100) - u.v * 3); if (dist < 60) say(p, pick(Math.random, PED_HURT), false); u.v *= 0.75; }
  }
  // (drivers let them know)
  if (wild && dist < 60 && u.v > 6 && (b.honkT = (b.honkT || 0) - d) < 0) for (const q of units) if (q.on && q.kind === 'car' && !q.bot && !q.player && !q.parked && Math.hypot(q.x - u.x, q.z - u.z) < 5 && Math.sin(q.yaw) * fx + Math.cos(q.yaw) * fz < 0.5) { b.honkT = 3; sfx.horn(q); break; }
  for (const t of ALL_TRICKS) b.vis[t.key] += ((b.trick === t.key ? 1 : 0) - b.vis[t.key]) * Math.min(1, d * (b.fly ? 11 : 7));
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
  if (playing) { botCrew(dt); botCops(dt); }
  for (const u of BOTS.list) {
    const b = u.bot, r = b.p.rig; if (!r) continue; if (!u.on || room || !b.vis) { r.root.visible = false; continue; }
    const g = u.g.position, D = Math.hypot(camera.position.x - g.x, camera.position.z - g.z); _botSphere.center.set(g.x, b.y + 0.9 + GH(g.x, g.z), g.z);
    const seen = D < 14 || D < 240 && Math.cos(Math.atan2(g.x - camera.position.x, g.z - camera.position.z) - Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10])) > 0.35; r.root.visible = seen; if (!seen) { b.held = 0; continue; }
    if (b.down) { r.root.position.set(g.x, b.y + 0.2, g.z); r.root.rotation.order = 'YXZ'; r.root.rotation.set(0, u.g.rotation.y, 1.32 * b.side); r.body.position.set(0, 0, 0); r.body.rotation.set(0, 0, 0); suspRest(r); continue; }
    // (a long way off, a pose every few frames will do)
    b.held = (b.held || 0) + dt; b.skip = (b.skip + 1) % (D > 110 ? 4 : D > 55 ? 2 : 1); if (b.skip) { r.root.position.x = g.x; r.root.position.z = g.z; r.root.position.y = b.y + r.B.R; continue; }
    const keep = {}, d = Math.min(0.1, b.held); b.held = 0; for (const k of NET_S) keep[k] = S[k];
    Object.assign(S, { x: g.x, z: g.z, y: b.y, psi: u.g.rotation.y + b.whip, v: u.v, theta: b.th, gp: b.gp, roll: b.roll - b.whip * 0.9, lean: b.lean, thr: b.thr, omega: b.om, nose: b.nose, pitch: b.pitch + b.flip * b.airD * TAU, pitchV: b.pv, burnSpin: 0, popCd: b.pop, vis: b.vis, crashed: false, cb: null, cr: null, vb: b.vb || { air: false, airT: 0, load: 1 }, surface: 'road', shiftT: 0 });
    try { netAs(b.p, () => { placeRig(d); if (D < 60) bikeEffects(r, false); }); } finally { Object.assign(S, keep); }
  }
}
