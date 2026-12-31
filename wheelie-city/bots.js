// Wheelie City — other riders: people out on Sur-Rons and motorbikes, mostly in packs, pulling wheelies and tricks.
// Most of them ride like you do: through the reds, too fast, on the wrong side, in between whatever is coming, and
// sometimes they get it wrong. On your bike you're one of theirs: some fall in with you when you meet, and knocking one off is an
// accident between friends (no police), after which they get up and get back on.
//   botPool()        makes their places in the traffic (vehicles.js calls it when a city is set up)
//   botStep(u, d)    how one rides: the streets, the wheelie, the lights (play.js, with the rest of the traffic)
//   botsFrame(dt)    once a frame: gets their bikes ready, sends them out, and draws them
//   botLine(u, ...)  the way through the traffic: which line to take, and what's in it
//   botMeet(d)       meeting you: hello, and some fall in with you (botJoin)
//   botCrew(d)       riding with you: who's joined, what they shout; botMind() is what each makes of it
//   botWho(pack)     who comes along, and who carries on; botOwnTime(d) is what they do on their own
//   botCops(d)       now and then a patrol car goes after one of them; botChase() is how it drives
//   botOff(u, ...)   off the road: up the curb, over the grass, round the corner the short way; botOffRows feels out the ground
//   botRamp(u, ...)  the ramps: lined up, up to speed and over; botLap() is a pack that stops at one for a few goes at it
//   botFall(u, ...)  knocked off: the bike goes down and the rider with it
// They are drawn and posed exactly like you and your friends online (netAs, placeRig), so the suspension, the tricks and
// the way the rider moves are the real ones. S is theirs while that happens, and is put back straight after.
'use strict';
const BOTS = { list: [], outT: 2, buildT: 1, first: 0, serial: 0, hits: 0, offT: 0, cheerT: 0, copT: 20, yours: null, yoursT: -99, meet: null, joinGap: 0, lapT: 3 };
const BOT_WILD = 0.88, BOT_ALONE = 0.15;          // (how many ride recklessly; how often one goes out alone)
// those riding with you have a mind of their own (botMind): where each likes to wait when you stop (how far ahead of you),
// and what they're in the mood for: [how fast next to their usual, seconds at least, seconds at most, how often, weaving]
const BOT_MIND_SPOTS = [-8, 7, 15, -15, 22, 11, -22, 2, -28];
const BOT_MIND_MOODS = [[1, 6, 15, 0.32, 0.2], [1.13, 5, 12, 0.18, 0.2], [0.87, 5, 12, 0.18, 0.2], [1.4, 3, 6, 0.1, 0.1], [0.74, 4, 8, 0.1, 0.4], [1, 5, 10, 0.12, 1.3]];          // (cruise, push on, ease off, sprint ahead, hang back, weave)
// what they say, each voice in its own words: all of it is recorded (voice.js), except under _ (that's for before the voices are in)
const BOT_SAY = {
  dude: { hi: ['What\'s up?', 'Duuude. That bike is sick.'], yes: ['For sure, for sure.'], later: ['No rush, no rush.'], oops: ['Gnarly!', 'Whoa, easy, man!'], up: ['Not cool, wheelie guy!', 'What\'s the hurry, man?'], cheer: ['Whoa, did that just happen?', 'Gnarly!'] },
  bro: { hi: ['Uh, what\'s up, bro?', 'That thing pulls wheelies? Send it!'], yes: ['Let\'s go, bro! Right now!', 'Let\'s gooo!', 'Let\'s go!'], later: ['No shot!'], oops: ['Sheesh! Close one!', 'Bro! What the heck!'], up: ['Let\'s go!'], cheer: ['Ohhh! Did you see that?!', 'Let\'s gooo!'] },
  tough: { hi: ['Hey, how ya doin\'?', 'Nice bike. Be a shame if I had one too.'], yes: ['Oh, now we\'re talkin\'!'], later: ['Get outta here.', 'I ain\'t mad. This is just my face.'], oops: ['Ay! Watch where you\'re going!', 'You almost clipped me, pal!'], up: ['I ain\'t mad. This is just my face.'], cheer: ['Did you see that?', 'What are you, in the circus?'] },
  nerves: { hi: ['Oh. You\'re very near. Hello.'], yes: ['Should we go? I feel like we should go.', 'Okay, wow. Okay.'], later: ['Okay. Okay. It\'s fine. Everything\'s fine.'], oops: ['I knew this would happen!', 'Oh god, oh god, oh god!'], up: ['Okay. Okay. It\'s fine. Everything\'s fine.'], cheer: ['Are you allowed to do that?!', 'Oh no, he\'s doing a wheelie.'] },
  sunny: { hi: ['Hi! I love your bike!', 'Hi there!', 'Hello, hello!'], yes: ['Oh, that\'s wonderful!'], later: ['Drink some water today, okay?'], oops: ['Whoops! Close one!', 'Goodness!'], up: ['You\'ve got this.'], cheer: ['Okay, impressive, but no!', 'Goodness!'] },
  gossip: { hi: ['Hey you!'], yes: ['I am obsessed with this.'], later: ['Honey, nobody\'s impressed!'], oops: ['Excuse me! Rude!', 'Did you see what he just did?!'], up: ['Oh, he did not just do that!'], cheer: ['Oh my gosh, did you see that?!'] },
  dry: { hi: ['Wow. Another motorbike. Alert the press.'], yes: ['Oh, this\'ll be fun.'], later: ['Love this for me.'], oops: ['Charming.', 'Do you mind?'], up: ['Living the dream. Somebody else\'s.'], cheer: ['I give the landing a four.', 'Nice wheelie. My cat\'s not impressed either.'] },
  _: { hi: ['Wassup!', 'Yo, nice bike!', 'Ayy!'], yes: ['Let\'s go!'], later: ['Aight, later.'], oops: ['Whoa!', 'Ooof.', 'Watch it!'], up: ['Ooof.'], cheer: ['Did you see that?!', 'Whoa!'] },
};
// the start of a longer line, up to the pause in it: who, what's heard, the whole line, how many seconds of it
const BOT_CUTS = [['dude', 'What\'s up?', 'What\'s up? Take your time.', 0.35], ['dude', 'No rush, no rush.', 'No rush, no rush. Tacos aren\'t going anywhere.', 1.28], ['tough', 'Hey, how ya doin\'?', 'Hey, how ya doin\'? Come in.', 0.78], ['tough', 'Did you see that?', 'Did you see that? Unbelievable.', 0.68], ['sunny', 'Hi there!', 'Hi there! So happy you came in!', 0.49], ['sunny', 'Hello, hello!', 'Hello, hello! Lovely to see you!', 0.86], ['gossip', 'Hey you!', 'Hey you! Everything\'s on sale, kind of!', 0.48]];
const BOT_BIKES = ['lbx', 'crf450', 'smc', 'ultra', 'duke390', 'varg', 'sx125', 'z900'];
const BOT_TRICKS = ['nohand', 'knee', 'nofoot', 'stand', 'high', 'nac', 'side', 'candy'];
const BOT_AIR = ['super', 'nac', 'nohand', 'nofoot', 'whip', 'whip', 'whip', 'clicker', 'cancan', 'cliff', 'lazy', 'indian', 'shaolin', 'rock', 'seatgrab', 'tsunami'];          // (up in the air; with height enough, a flip)
const BOT_KIT = ['#e8e6e0', '#17181a', '#c23a2a', '#2a5fa8', '#e07a1c', '#2f7a4a', '#d8b02a', '#7a3a9a', '#2fb0b8', '#d85a8a'];
// what they've done to their bikes: a few parts that go on it, sometimes some paint, often lights underneath (only looks: they ride the same)
const BOT_GLOW = ['#37e0cf', '#ff3d7f', '#8a5cf5', '#38a0ff', '#5cff8a', '#ff5a2a', '#f2f2ff'];
function botFit(bike) {
  const R = Math.random, f = { parts: {}, paint: {}, glow: '' }; if (R() < 0.15) return f;
  for (const s of slotsFor(bike)) if (s !== 'glow' && R() < 0.42) f.parts[s] = pick(R, modsFor(bike, s)).id;
  if (R() < 0.6) { f.parts.glow = 'glow-led'; f.glow = pick(R, BOT_GLOW); }
  if (R() < 0.4) for (const z of ['accent', 'rim', 'spring']) if (R() < 0.5) f.paint[z] = pick(R, BOT_KIT); return f;
}
const botRig = (u, on) => { const r = u.bot.p.rig; if (r) r.root.visible = on; };

function botPool() {
  for (const u of BOTS.list) netUnbuild(u.bot.p); BOTS.list = []; BOTS.buildT = 1;
  const n = quality === 'low' ? 6 : quality === 'med' ? 7 : quality === 'high' ? 8 : 9, k0 = BOTS.serial++, R = Math.random;
  for (let i = 0; i < n; i++) {
    const bike = BOT_BIKES[(i + k0 * 3) % BOT_BIKES.length], male = R() < 0.65, g = new THREE.Group(); g.visible = false;
    const lk = { sex: male ? 'male' : 'female', tone: Math.floor(R() * 6), hair: male ? 'hair_buzzed' : 'hair_long', hairCol: '#2a1d14', beard: false, top: R() < 0.7 ? 'long' : 'tee', topCol: pick(R, BOT_KIT), legs: 'trousers', legsCol: pick(R, ['#17181a', '#262b33', '#3a4656', '#6a6250', '#e2e0da']), shoes: pick(R, ['#e8e8e4', '#1a1a1c', '#6a4a2a']) };
    const rl = { helmet: pick(R, BOT_KIT), jersey: lk.topCol, pants: lk.legsCol, gloves: pick(R, ['#17181a', '#e8e6e0', '#c23a2a']), skin: '#c99375', bike: R() < 0.45 ? 'stock' : pick(R, BOT_KIT), fit: botFit(bike) };
    const u = { g, body: new THREE.Group(), T: { L: 1.9, W: 0.7, H: 1.6 }, kind: 'car', own: true, on: false, bot: { p: { rig: null, meta: { bike, rl, lk } }, i } }; units.push(u); BOTS.list.push(u);
  }
}
function botFresh(u) {
  const b = u.bot; Object.assign(b, { vis: freshVis(), th: 0, om: 0, nose: 0, nv: 0, roll: 0, dodge: (Math.random() - 0.5) * 0.8, dv: 0, thr: 0, lean: 0, pop: 0, vb: null, pitch: 0, pv: 0, y: 0, gp: 0, wt: 0, rest: 0.5 + Math.random() * 3, want: 0.7, t: Math.random() * 50, trick: null, trickT: 0, down: 0, lead: null, path: [], skip: 0, ly: u.yaw, lv: u.v, stopT: 0, fly: false, ramp: null, rampK: 1, rampV: 12, rampT: 0, rampNo: null, rampYes: false, onR: null, offR: 0, kick: false, big: false, air: null, airD: 1, airT: 1, airV: 0, flip: 0, whip: 0, hopT: 5 + Math.random() * 15, friendly: Math.random() < 0.95, me: 0, noMe: 0, cop: null, pull: 0, rider: null, age: 0, wild: Math.random() < BOT_WILD, wrongT: 2 + Math.random() * 6, pk: 0, sway: Math.random() < 0.6 ? 0.45 : 0 });
  Object.assign(b, { joins: null, stay: null, away: 0, hang: null, hangT: 30 + Math.random() * 110 });          // (whose company they keep: botJoins, botOwnTime)
  Object.assign(b, { offT: 3 + Math.random() * 8, offOn: 0, offSide: 1, offAt: 1.4, offHeld: 0, offFol: Math.random() < 0.7, offNx: null, offShut: false, offGo: 0, offTry: 0, offBk: 0, offSq: false, offIs: false, offO: null, lap: null, lapNo: 0, cy: roadY(RC[MAP.eCls[u.e]].rank) });
  u.vb = null; u.push = null; u.drv = 1.1 + Math.random() * 0.35; u.g.position.set(u.x, 0, u.z); u.g.rotation.set(0, u.yaw, 0); u.parked = false; if (b.p.rig) { b.p.rig.sus = null; b.p.rig.rider.visible = true; }
}
// a pack left a long way behind you, out of sight: off home, so that the next one can turn up ahead
function botBack() {
  if (S.v < 5) return; const far = (f) => { const x = f.x - S.x, z = f.z - S.z, r = f.bot.p.rig; return Math.hypot(x, z) > 170 && x * Math.sin(S.psi) + z * Math.cos(S.psi) < -100 && !(r && r.root.visible) && !f.bot.cop; };
  for (const u of BOTS.list) if (u.on && !u.bot.me && !u.bot.lead && !u.bot.down && far(u)) { const P = botOwnPack(u); if (P.every(far)) { for (const f of P) deactivate(f); return; } }
}
// sent out: somewhere in the streets around, going whichever way they're going, mostly with friends behind
function botOut() {
  botBack();
  const free = BOTS.list.filter((u) => !u.on && u.bot.p.rig && !(u.bot.wait > simTime)); if (!free.length) return; const alone = Math.random() < BOT_ALONE; if (!alone && free.length < 3 && BOTS.list.some((q) => q.on || !q.bot.p.rig)) { BOTS.outT = 5; return; }          // (waits for somebody to ride with)
  const u = free[0], gang = !alone && free.length > 1; if (!activate(u, BOTS.first++ < 2)) return;
  // (mostly out on the same sort of trip as you: going your way, wherever they are. What comes the other way is only ever a hello)
  if (BOTS.first > 2 && Math.random() < 0.75) for (let i = 0; i < 8 && (Math.cos(u.yaw - S.psi) < 0.6 || Math.hypot(u.x - S.x, u.z - S.z) > 160); i++) if (!activate(u)) { deactivate(u); return; }
  // (often out on a street with a ramp in it)
  if (Math.random() < 0.65) { const all = RAMPS.filter((r) => rampEdge(r) >= 0 && Math.hypot(r.x - S.x, r.z - S.z) > 95), on = all.filter((r) => ((r.x - S.x) * Math.sin(S.psi) + (r.z - S.z) * Math.cos(S.psi)) / Math.hypot(r.x - S.x, r.z - S.z) > 0.8), R = on.length && Math.random() < 0.75 ? on : all; if (R.length) { const side = (q) => Math.abs((q.x - S.x) * Math.cos(S.psi) - (q.z - S.z) * Math.sin(S.psi)), r = R === on && Math.random() < 0.6 ? on.reduce((p, q) => (side(q) < side(p) ? q : p)) : pick(Math.random, R), was = [u.e, u.dir, u.s, u.off, u.lane]; u.e = r.e; u.dir = MAP.eFlag[r.e] & F_ONEWAY || Math.random() < 0.5 ? 1 : -1; u.s = Math.min(14, MAP.eLen[r.e] * 0.2); u.off = undefined; u.lane = 0; unitPlace(u); if (Math.hypot(u.x - S.x, u.z - S.z) < 70 || units.some((o) => o !== u && o.on && Math.hypot(o.x - u.x, o.z - u.z) < 8)) { [u.e, u.dir, u.s, u.off, u.lane] = was; unitPlace(u); } } }
  if (gang && u.s < 14) { u.s = Math.min(14, MAP.eLen[u.e] * 0.8); u.off = undefined; unitPlace(u); }
  botFresh(u); if (gang) u.bot.wild = true; let back = 0;
  if (gang) for (const f of free.slice(1, 4 + (Math.random() < 0.6 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0))) {
    back++; Object.assign(f, { e: u.e, dir: u.dir, s: Math.max(0.5, u.s - Math.ceil(back / 2) * 5), lane: u.lane, mode: 'graph', next: null, prev: null, off: undefined, honkCd: 0, nearCd: 0, blockT: 0, chasing: false, bustT: 0, hitT: 0, rock: 0, v: u.v }); unitPlace(f);
    if (units.some((o) => o !== f && o !== u && o.on && Math.hypot(o.x - f.x, o.z - f.z) < 5 && !o.bot)) continue; f.on = f.g.visible = true; botFresh(f); f.bot.wild = true; f.bot.lead = u; f.bot.pk = back; f.bot.dodge = back % 2 ? 0.8 : -0.8;
  }
}
// which way to go with you: the street that leads nearest to where you're heading (not a one-way the other way: there's no turning round in it)
function botWith(u, X = S.x, Z = S.z, psi = S.psi) {
  const m = MAP, node = u.dir > 0 ? m.eB[u.e] : m.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2, [bx, bz] = dirFromNode(node, back), fx = Math.sin(psi), fz = Math.cos(psi);
  const far = Math.max(25, (m.nx[node] - X) * fx + (m.nz[node] - Z) * fz + 28), tx = X + fx * far, tz = Z + fz * far; let best = null, bd = 1e9;
  for (let k = m.adjS[node]; k < m.adjS[node + 1]; k++) {
    const ent = m.adj[k], e = ent >> 1, dir = ent & 1 ? -1 : 1; if (ent === back || !RC[m.eCls[e]].drive || (m.eFlag[e] & F_ONEWAY) && dir < 0) continue;
    const [dx, dz] = dirFromNode(node, ent), turn = Math.acos(clamp(-bx * dx - bz * dz, -1, 1)); if (turn > 2.7) continue;
    const q = Math.hypot(m.nx[node] + dx * 28 - tx, m.nz[node] + dz * 28 - tz) + (u.bot && m.eFlag[e] & F_ONEWAY && dx * fx + dz * fz < -0.5 ? 60 : 0); if (q < bd) { bd = q; best = { e, dir, turn, w: 1, side: dz * -bx + dx * bz }; }
  }
  return best || chooseNext(u);
}
// The way through: every line across the road is tried against what will be in it by the time they get there (cars going
// the same way, coming at them, crossing; people; you). Returns the best one, and how fast to go if even that is blocked
const _bh = [];
function botLine(u, b, want, lo, hi, wide = 0.42, O = null) {
  const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), rx = -fz, rz = fx; let n = 0;
  const see = (x, z, yaw, v, W, L, w) => {
    const ox = x - u.x, oz = z - u.z, a = ox * fx + oz * fz, l = ox * rx + oz * rz; if (a < -8 || a > 75 || Math.abs(l) > 34) return;
    const s = Math.sin(yaw), c = Math.cos(yaw), al = s * fx + c * fz, ac = s * rx + c * rz, hl = (Math.abs(al) * L + Math.abs(ac) * W) / 2, hw = (Math.abs(al) * W + Math.abs(ac) * L) / 2, cl = (O ? Math.max(u.v, 5) : u.v) - v * al, lv = v * ac; let t0, t1;
    if (Math.abs(a) < hl + 1.2) { t0 = 0; t1 = 0.4; } else if (a < 0 || cl < 0.8) return; else { t0 = (a - hl - 1.2) / cl; t1 = (a + hl + 1) / cl; } if (t0 > 3.4) return; t1 = Math.min(t1, t0 + 1.5);
    const h = _bh[n] || (_bh[n] = {}); n++; h.t = t0; h.m = b.dodge + l + lv * (t0 + t1) / 2; h.w = hw + Math.abs(lv) * (t1 - t0) / 2 + wide; h.k = w; h.v = al > 0.3 ? Math.max(0, v * al) : 0; h.a = a - hl; h.b = a < 0;          // (b: level with them or behind: keep off it, but braking won't help)
  };
  for (const o of units) if (o !== u && o.on && !(o.bot && o.bot.down) && Math.abs(carUp(o) - carUp(u)) < (b.fly ? 9 : 2)) see(o.x, o.z, o.yaw, o.v || 0, o.T.W || 1.9, o.T.L || 4.4, o.bot ? 0.5 : 1);
  for (const r of RAMPS) if (r !== b.ramp && r.L < 8) see(r.x + r.fx * 7.2, r.z + r.fz * 7.2, Math.atan2(r.fx, r.fz), 0, r.W, 14.4, b.fly ? 0 : -1.2);          // (less than nothing: go round it, but no need to stop)
  for (const p of peds) if (p.on && !p.dead && Math.abs(p.x - u.x) < 26 && Math.abs(p.z - u.z) < 26) see(p.x, p.z, p.yaw || 0, p.idle > 0 || p.knock || p.seat ? 0 : p.v || 0, 0.6, 0.6, 0.8);
  if (!S.riding) { if (FOOT.on) see(FOOT.x, FOOT.z, 0, 0, 0.9, 0.9, 1.5); else see(S.x + Math.sin(S.psi) * 0.6, S.z + Math.cos(S.psi) * 0.6, S.psi, S.crashed ? 0 : S.v, 1.1, 2.2, 1.5); }
  let best = want, bc = 1e9, bl = null; const N = Math.max(1, Math.ceil((hi - lo) / 0.55));
  for (let i = -1; i <= N; i++) {
    const c = i < 0 ? clamp(want, lo, hi) : lo + (hi - lo) * i / N; let cost = Math.abs(c - want) * 0.5 + Math.abs(c - b.dodge) * 0.3, hit = null;
    for (let k = 0; k < n; k++) { const h = _bh[k], gap = Math.abs(c - h.m) - h.w; if (gap < 0) { cost += Math.abs(h.k) * 9 / (h.t + 0.3); if (h.k > 0 && !h.b && (!hit || h.t < hit.t)) hit = h; } else if (O && h.t < 0.5 && (h.m - b.dodge) * (h.m - c) < 0) cost += Math.abs(h.k) * 7; else if (gap < 0.5) cost += Math.abs(h.k) * (0.5 - gap) * 2.5; }
    // (what stands still: parked cars, posts, trees, walls; and whether it means going up the curb)
    if (O) { const j = offCol(c), D = O.run[j] - O.now, t = Math.max(0, D - 1.5) / Math.max(u.v, 2); if (t < 3.6) { cost += (O.kind[j] > 2 ? 30 : 11) / (t + 0.35); if (!hit || t < hit.t) hit = { t, a: D + 0.6, v: 0 }; } if (O.kind[j] > 2) cost += O.fee; }
    if (cost < bc) { bc = cost; best = c; bl = hit; }
  }
  // (no time left to get across before what's straight ahead: on the brakes as well)
  if (!bl) for (let k = 0; k < n; k++) { const h = _bh[k]; if (h.k > 0 && !h.b && Math.abs(b.dodge - h.m) < h.w && h.w - Math.abs(b.dodge - h.m) < 9 && Math.abs(best - b.dodge) > 3.2 * Math.max(0, h.t - 0.25) && (!bl || h.t < bl.t)) bl = h; }
  return { side: best, tv: bl ? (bl.a < 2.5 ? Math.max(0, bl.v - 1) : Math.sqrt(bl.v * bl.v + 13 * (bl.a - 2.5))) : 1e9 };
}
// ---------------------------------------------------------------- off the road
// The ground they're coming to, felt out ahead of them: a row of spots across the street every OFF_D metres, over the
// road, the pavement and what's beyond, round the corner too. A spot is looked at once, when somebody first thinks of
// riding over it (1 not there, 2 road, 3 pavement, 4 open ground), with the same tests you crash by. Rows go by how far
// they've ridden (O.now), columns by how far to the right of their lane
const OFF_D = 1.2, OFF_W = 0.6, OFF_C = 64, OFF_AHEAD = 46, _offQ = { e: -1, d: 1e9, hw: 0, in: false }, offCol = (c) => clamp(Math.round(c / OFF_W + 31.5), 0, OFF_C - 1);
function botOffRows(u, b) {
  const m = MAP; let O = b.offO; if (!O) O = b.offO = { rows: [], pool: [], e: -1, dir: 0, base: 0, now: 0, nx: null, g: null, at: 0, k: 0, run: new Float32Array(OFF_C).fill(1e9), kind: new Uint8Array(OFF_C), t: 0, side: 0, lo: 0, hi: 0, fee: 0, wide: false };
  const fresh = () => { O.pool.push(...O.rows); O.rows.length = 0; O.e = u.e; O.dir = u.dir; O.base = 0; O.nx = null; O.at = u.s; O.t = 0; O.run.fill(1e9); O.g = { e: u.e, dir: u.dir, s: u.s, lane: u.lane, off: u.off, offE: u.offE, next: null, prev: u.prev, x: 0, z: 0, yaw: u.yaw }; O.ly = undefined; };
  if (!O.g) fresh(); else if (u.e !== O.e || u.dir !== O.dir) { const n = O.nx; if (n && n.e === u.e && n.dir === u.dir) { O.base += m.eLen[O.e]; O.e = u.e; O.dir = u.dir; O.nx = null; } else fresh(); }
  else if (O.nx && u.next && (u.next.e !== O.nx.e || u.next.dir !== O.nx.dir)) fresh();          // (they've changed their mind about the corner)
  const now = O.now = O.base + u.s, g = O.g, R = O.rows; if (O.at < now - 6) { fresh(); return botOffRows(u, b); } while (R.length && R[0].p < now - 2) O.pool.push(R.shift());
  for (let n = 0; n < 5 && O.at < now + OFF_AHEAD; n++) {
    const first = !O.nx && g.e === u.e && g.dir === u.dir, len = m.eLen[g.e]; let s = g.s + OFF_D; if (first) g.next = u.next; if (!g.next && len - s < 16 && !(first && len < 17 && s < len)) break;
    if (s >= len) { const N = g.next; if (!first || !N) break; s -= len; g.prev = { e: g.e, dir: g.dir, off: g.off ?? laneOffset(g.e, g.lane), turn: N.turn, side: N.side }; g.e = N.e; g.dir = N.dir; g.lane = Math.min(g.lane, lanesPerDir(N.e) - 1); g.next = null; O.nx = N; if (s >= m.eLen[g.e]) { s = m.eLen[g.e] * 0.5; } }
    g.s = s; O.at += OFF_D; unitPlace(g); const r = O.pool.pop() || { q: new Uint8Array(OFF_C) }; r.q.fill(0); r.p = O.at; r.x = g.x; r.z = g.z; r.sn = Math.sin(g.yaw); r.cs = Math.cos(g.yaw); r.e = g.e; r.l = -g.off - m.eHW[g.e]; r.r = m.eHW[g.e] - g.off; r.k = O.ly === undefined ? 0 : wrapPi(g.yaw - O.ly) / OFF_D; O.ly = g.yaw; R.push(r);
  }
  return O;
}
function botOffCell(r, j) {
  if (r.q[j]) return r.q[j]; const m = MAP, c = (j - 31.5) * OFF_W, x = r.x - r.cs * c, z = r.z + r.sn * c, f = m.eFlag[r.e]; let v = 2;
  if (1 + r.k * c < 0.35) v = 1;          // (inside of the inside of the bend)
  else if (c < r.l || c > r.r) {
    const t = tiles.get(m.tkey(x, z)), q = roadQuery(x, z, 8, null, _offQ), Q = q.e >= 0 ? RC[m.eCls[q.e]] : null, e = clamp(c, r.l, r.r);
    if (!t || !t.detail || f & (F_BRIDGE | F_TUNNEL) || RC[m.eCls[r.e]].hwy || Q && q.d < q.hw + 1.5 && (Q.hwy || m.eFlag[q.e] & (F_BRIDGE | F_TUNNEL))) v = 1;          // (not built yet, or a bridge, or the highway)
    else if (q.in) v = Q.path ? 4 : 2; else if (landAt(x, z) === 1 || Math.abs(GH(x, z) - GH(r.x - r.cs * e, r.z + r.sn * e)) > 0.25 + 0.4 * Math.abs(c - e)) v = 1; else v = Q && q.d < q.hw + 2.6 && Q.walk ? 3 : 4;
  }
  if (v > 1 && (hitAtH(x, z, v > 2 ? 0.75 : 0.6, 0) || v > 2 && solidBuildingAt(x, z, 1.1) >= 0)) v = 1; return (r.q[j] = v);
}
// how far they'd get in each column before something stands in the way, swinging over to it from where they are
function botOffRuns(u, b, O) {
  const v = u.v, m = Math.min(5, 0.6 + v * 0.35) * 0.75 / v, near = Math.max(5, v * 0.8);
  // (standing still: a step sideways first, as far as there's nothing beside them)
  let j0 = offCol(b.dodge), jl = 0, jr = OFF_C - 1; const slow = v < 1.2, bad = (j) => O.rows.some((r) => { const a = r.p - O.now; return a > -0.7 && a < 1.9 && botOffCell(r, j) === 1 && botOffCell(r, j0) !== 1; });
  if (slow) { jl = jr = j0; while (jl > offCol(O.lo) && !bad(jl - 1)) jl--; while (jr < offCol(O.hi) && !bad(jr + 1)) jr++; }
  for (let j = offCol(O.lo - OFF_W), J = offCol(O.hi + OFF_W); j <= J; j++) {
    const c = (j - 31.5) * OFF_W, w = c - b.dodge; let run = slow && (j < jl || j > jr) ? O.now + 0.5 : 1e9, kind = run < 1e8 ? 3 : 0;
    if (run > 1e8) for (const r of O.rows) { const D = r.p - O.now; if (D < 0.7) continue; const k = slow ? 1e3 : (D - 0.5) * m, q = botOffCell(r, offCol(b.dodge + clamp(w, -k, k))); if (q === 1) { run = r.p; break; } if (D < near + 4) kind = Math.max(q, D < near ? 0 : kind); }
    if (kind > 2 && run > 1e8 && O.at - O.now < 26) run = O.at;          // (can't see further than the next corner: back on the road by then)
    O.run[j] = run; O.kind[j] = kind;
  }
}
// Do they want to? Now and then for the fun of it (the electric ones most), after whoever they follow, along with you when
// you do, cutting a corner, or because the road is full. Says how far over they may go, and where they'd like to be
function botOff(u, b, d, side, off, hw) {
  const O = botOffRows(u, b), B = BIKES[b.p.meta.bike], L0 = -off - hw, R0 = hw - off, R = Math.random, L = b.lead, keen = (B.type === 'e' ? 1 : B.knobby ? 0.6 : 0.25) * (b.me ? 0.9 : L ? 0.4 : 1.2), can = !b.pull && !b.fly && !(u.hitT > 0), rem = MAP.eLen[u.e] - u.s;
  let lo = Math.min(-1, L0 + 2.6), hi = Math.max(0.8, Math.min(1.8, R0 - 0.9)); b.offHeld = Math.max(0, b.offHeld - d);
  if (b.offOn > 0) { b.offOn -= d; if (!can) b.offOn = 0; }
  else if (can && u.next && u.next !== b.offNx && rem < 34 && u.next.turn > 0.6 && u.next.turn < 2.2) { b.offNx = u.next; if (R() < keen * 0.5) { b.offOn = 3.5; b.offSide = u.next.side > 0 ? 1 : -1; b.offAt = 1.2 + R() * 1.6; } }
  else if ((b.offT -= d) < 0) {
    b.offT = 1.5; if (can && u.v > 3 && O.rows.length > 24) {
      // (whichever side has the longer stretch of it; the open ground sooner than the pavement)
      let best = 14, any = false; for (const s of [1, -1]) for (const at of [1.4, 5, 8]) { let n = 0, w = 0; for (const r of O.rows) { const D = r.p - O.now; if (D < 7) continue; const q = botOffCell(r, offCol(s > 0 ? r.r + at : r.l - at)); if (q === 1) { if (++w > 1) break; } else n += q === 4 ? 1.5 : 1; } n *= 0.7 + R() * 0.6; if (s < 0 && !(MAP.eFlag[u.e] & F_ONEWAY)) n *= 0.6; if (n > best) { best = n; any = true; b.offSide = s; b.offAt = at + (R() - 0.5) * 0.8; } }
      if (any) { b.offOn = 4 + R() * 8; b.offT = (3 + R() * 8) / keen; }
    }
  }
  const a = (S.x - u.x) * Math.sin(u.yaw) + (S.z - u.z) * Math.cos(u.yaw), l = -(S.x - u.x) * Math.cos(u.yaw) + (S.z - u.z) * Math.sin(u.yaw), you = b.dodge + l, near = b.me && !FOOT.on && !S.riding && Math.abs(l) < 16;
  const yours = near && !S.onRoad && S.surface !== 'water' && (S.y || 0) < 1.5 && Math.abs(a) < 30, along = yours || L && L.bot.offOn > 0 && b.offFol, on = b.offOn > 0 && !(near && Math.abs(a) < 7 && (l > 0 ? 1 : -1) === b.offSide), wide = can && (on || along || b.offHeld > 0 || b.offIs || b.stuck > 1);          // (never across your front wheel to get there)
  if (wide) { lo = L0 - (on || along ? 9 : 2.6); hi = R0 + (on || along ? 9 : 2.6); } if (on) side = b.offSide > 0 ? R0 + b.offAt : L0 - b.offAt; else if (yours && b.i % 3 < 2 && Math.abs(a) > 5.5) side = you + (b.i % 2 ? 0.5 : -0.5);          // (most of them come along your way, in a line; the odd one keeps to the road)
  if (u.v < 3) side = clamp(side, b.dodge - 3, b.dodge + 3);
  lo = Math.max(-19, Math.min(lo, b.dodge)); hi = Math.min(18.8, Math.max(hi, b.dodge));          // (out there already: there's a way back from it)
  if (near && Math.abs(a) < 4.5) { if (l > 0) hi = Math.max(Math.min(hi, you - 1.5), lo); else lo = Math.min(Math.max(lo, you + 1.5), hi); }
  O.lo = lo; O.hi = hi; O.side = side; O.fee = on || along ? 0 : 3; if ((O.t -= d) < 0 || wide !== O.wide || hi - lo > O.span + 1) { O.t = 0.1; O.wide = wide; O.span = hi - lo; botOffRuns(u, b, O); }
  return O;
}
// ...and how fast, once the way has been picked
function botOffAfter(u, b, O, q, tv, d) {
  if (q.tv < Math.min(tv - 3, u.v + 2)) b.offHeld = 1.5; const go = O.kind[offCol(q.side)] > 2 && Math.abs(q.side - b.dodge) > 0.5, j = offCol(b.dodge); let is = false, D = 1e9;
  for (const r of O.rows) { const a = r.p - O.now; if (a < 0) continue; if (a > 3 + u.v * u.v / 13) break; const k = botOffCell(r, j); if (a < 1.3 && k > 2) is = true; if (a > 0.7 && k === 1) { D = a; break; } }
  b.offIs = is; if (go || is) { const most = 10 + b.i % 3 + (BIKES[b.p.meta.bike].type === 'e' ? 2 : 0) + (O.kind[offCol(q.side)] === 4 ? 2 : 0); q.tv = Math.min(q.tv, b.me ? Math.max(most, Math.min(17, S.v + 2)) : most); }
  // (something solid dead ahead: stops short of it, whatever else is going on)
  { const k = offCol(q.side), s = Math.sign(k - j); let n = j; while (D < 8 && n !== k && O.run[n] - O.now < D + 3) n += s; const w = Math.abs(n - j) * OFF_W; b.offSq = D < 8 && w > 0.5; if (b.offSq) q.tv = Math.min(q.tv, Math.max(0.6, 1.6 * (D - 1.9) / w)); }          // (round it at a walk, when it's that tight)
  if (q.tv < 3 && Math.abs(q.side - b.dodge) > 0.3) { b.offSq = true; b.offOn = 0; }          // (up behind a car that's stopped: straight round it, no waiting)
  b.offShut = D < 2.2; if (D < 1e8) { q.tv = Math.min(q.tv, Math.sqrt(13 * Math.max(0, D - 1.9))); if (b.offShut && !(b.fly && b.big)) u.v = Math.min(u.v, 1); }
  if (is && u.v > 2.4) botOffShoo(u, d);
}
// Held up with the way clear (two of them each waiting for the other), or in a corner with no way on: gets going again by
// themselves, or walks the bike back a bit and round
function botOffFree(u, b, d, tv, most, side, dist) {
  if (b.offBk > 0) { b.offBk -= d; if (b.offBk > 3) u.s = Math.max(0.1, u.s - 1.4 * d); else if (Math.abs(side - b.dodge) < 0.4) b.offBk = 0; u.v = 0; return 0; } b.offGo = Math.max(0, (b.offGo || 0) - d);
  if (u.v > 5) b.offTry = Math.max(0, b.offTry - d * 0.3); if (b.stuck > 2) b.offOn = 0;
  if (b.offTry > 2.5 && (dist > 60 || !b.p.rig.root.visible)) { b.dodge = b.dv = 0; b.offTry = 0; b.offO = null; return tv; }          // (no way out of there, and nobody looking: back on the road)
  if (b.stuck > 2.5 && !b.ramp && !b.fly) { if (b.offShut) { b.offBk = 4 + Math.min(5, ++b.offTry * 1.2);          // (further each time)
      b.offOn = 0; b.offT = Math.max(b.offT, 6); b.stuck = 0; return 0; } b.offGo = 2.5; }
  return Math.max(tv, b.offShut || b.pull || u.hitT > 0 ? 0 : b.offGo > 0 ? Math.min(most, 6) : 0, b.stuck > 5 && !b.offShut ? 1.1 : 0);
}
// the step sideways: not into anything (true: stayed where they were)
function botOffKeep(u, b, d) {
  const O = b.offO; if (!O || b.ramp || b.hang || !b.dv) return false; const j0 = offCol(b.dodge), n = b.dodge + b.dv * d, j1 = offCol(n);
  for (const r of O.rows) { const a = r.p - O.now; if (a < -0.7) continue; if (a > 1.9) break; if (botOffCell(r, j1) === 1 && (botOffCell(r, j0) !== 1 || hitAtH(r.x - r.cs * n, r.z + r.sn * n, 0.35, 0) && !hitAtH(r.x - r.cs * b.dodge, r.z + r.sn * b.dodge, 0.3, 0))) { b.dv = 0; return true; } } return false;
}
// the height of what they're on, over the ground: the road, the pavement, or neither
function botOffY(u, b, g) {
  const m = MAP, off = u.off ?? laneOffset(u.e, u.lane), hw = m.eHW[u.e]; if (b.dodge < hw - off - 0.1 && b.dodge > 0.1 - off - hw && !(Math.abs(b.dodge) > 2 && (u.prev || m.eLen[u.e] - u.s < 16))) return roadY(RC[m.eCls[u.e]].rank);
  const q = roadQuery(g.x, g.z, 14, null, _offQ), Q = q.e >= 0 ? RC[m.eCls[q.e]] : null; return q.in ? roadY(Q.rank) : Q && q.d < q.hw + 2.6 && Q.walk ? CURB : 0;
}
// people on foot jump out of their way as they do out of yours (life.js)
const _offC = {};
function botOffShoo(u, d) {
  const T = COMING; Object.assign(_offC, T); T.x = u.x; T.z = u.z; T.vx = Math.sin(u.yaw) * u.v; T.vz = Math.cos(u.yaw) * u.v; T.v = u.v; T.w = 0.9;
  for (const p of peds) if (p.on && !p.dead && !p.knock && !p.seat && !p.flee && !p.fight && !p.post && !p.crew && !p.reg && p.e >= 0) { const D = Math.hypot(p.x - u.x, p.z - u.z); if (D < u.v * 1.9 + 3) dodgeStep(p, d, D); }
  Object.assign(T, _offC);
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
// what one shouts, in their own voice; returns how many seconds it takes
function botVoice(u) {
  if (u.voice || !VOICE.idx) return u.voice || null; const W = VOICE.idx.who; for (const [k, t, all, len] of BOT_CUTS) if (W[k] && W[k].cut[all] && !W[k].cut[t]) W[k].cut[t] = [W[k].cut[all][0], len];
  const k = pick(Math.random, u.bot.p.meta.lk.sex === 'female' ? ['sunny', 'gossip', 'dry'] : ['dude', 'bro', 'bro', 'tough', 'nerves']); return W[k] ? (u.voice = { k, rate: W[k].rate * (0.97 + Math.random() * 0.06), said: [] }) : voiceOf(u);
}
function botSay(u, k) {
  const V = botVoice(u), cut = V && VOICE.idx.who[V.k].cut, L = ((V && BOT_SAY[V.k] || BOT_SAY._)[k] || []).filter((t) => !cut || cut[t]), T = L.length ? L : BOT_SAY._[k] || []; if (!T.length) return 0;
  const t = pick(Math.random, T); say(u, t, false); return cut && cut[t] ? cut[t][1] / V.rate : 0.8;
}
// Meeting: riders you come across aren't looking for you. When you're near each other a moment, going much the same way,
// one says hello, and some then just fall in and ride with you
function botMeetPack(u) { const top = u.bot.lead || u; return [u, ...BOTS.list.filter((f) => f !== u && f.on && !f.bot.down && !f.bot.me && !f.bot.cop && (f === top || f.bot.lead === top))]; }
// (going your way, or able to turn round while you're standing there: the others would be gone again in a moment)
const botAlong = (u) => { const cs = Math.cos(u.yaw - S.psi); return cs > 0.4 || S.v < 3 && u.v < 12 && !(MAP.eFlag[u.e] & F_ONEWAY); };
function botMeet(d, you) {
  const m = BOTS.meet, free = you && !S.crashed && !WALK.on && stars() < 1, up = S.y || 0;
  if (m) {
    const u = m.u, b = u.bot;
    if (!free || !BOTS.list.includes(u) || !u.on || b.down || b.cop || b.pull && !b.hang || b.me || Math.hypot(u.x - S.x, u.z - S.z) > 110) { BOTS.meet = null; BOTS.joinGap = simTime + 10; b.joinNo = simTime + 20; return; }
    if (simTime >= m.at) { BOTS.meet = null; botJoin(u); } return;
  }
  for (const u of BOTS.list) {
    const b = u.bot, D = Math.hypot(u.x - S.x, u.z - S.z); if (!u.on || b.me || b.down) { b.nearT = 0; continue; }
    if (D < 120 && VOICE.idx) { const V = botVoice(u); if (V && !VOICE.want[V.k] && !VOICE.busy) { VOICE.busy = true; voiceLoad(V.k).finally(() => { VOICE.busy = false; }); } }          // (their voice, fetched before they need it)
    if (!free || S.surface !== 'road' || D > 65 || Math.abs(up - b.y) > 3 || b.cop || b.pull && !b.hang || b.noMe > 0 || b.joinNo > simTime) { b.nearT = 0; continue; } b.nearT = (b.nearT || 0) + d;
    const hi = () => { if (b.hiT > simTime) return 0; for (const f of botMeetPack(u)) f.bot.hiT = simTime + 60; return botSay(u, 'hi'); };
    const same = Math.hypot(Math.sin(u.yaw) * u.v - Math.sin(S.psi) * S.v, Math.cos(u.yaw) * u.v - Math.cos(S.psi) * S.v) < 24; if (!same || !botAlong(u)) { if (D < 20 && b.nearT > 0.2) hi(); continue; }          // (going the other way: a shout in passing)
    if (b.nearT < 0.4) continue; if (!botJoins(u)) { hi(); continue; }
    if (BOTS.joinGap > simTime) continue; b.hiT = 0; BOTS.meet = { u, at: simTime + hi() + 0.35 }; return;
  }
}
function botJoin(u) {
  const pack = botMeetPack(u), come = botWho(pack.filter((f) => f === u || Math.hypot(f.x - S.x, f.z - S.z) < 110 && botAlong(f))); BOTS.joinGap = simTime + 12; for (const f of pack) if (!come.includes(f)) f.bot.joinNo = simTime + 50;
  for (const f of come) { f.bot.me = 1; f.bot.lead = null; } if (come.length) { botSay(come.includes(u) ? u : come[0], 'yes'); popup(`Riding with ${come.length} rider${come.length > 1 ? 's' : ''}`, 'good'); }
}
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
  const b = u.bot, me = b.me, w = b.wild, own = { noMe: b.noMe, joins: b.joins, stay: b.stay }, x = u.x, z = u.z, yaw = u.yaw; if (!snapToGraph(u)) { b.rider = null; b.down = simTime; return; }
  unitPlace(u); u.v = 0; const lx = x - u.x, lz = z - u.z; botFresh(u); b.wild = w; b.me = me; Object.assign(b, own); b.dodge = clamp(lx * -Math.cos(u.yaw) + lz * Math.sin(u.yaw), -14, 14); b.wait = 0; u.g.position.set(x, b.y, z); u.g.rotation.y = yaw; botSay(u, 'up');
}
// Riding with you: those who fell in when you met (botMeet). They ride as they like (botMind), and stay
// till they've had enough, you've been off the bike a while or they've lost you
function botCrew(d) {
  const you = !FOOT.on && !S.riding && !(FOOT.store); BOTS.offT = you ? 0 : BOTS.offT + d; const mine = []; let bye = false; BOTS.cheerT -= d; { const r = you && RAMPS.length ? rampFind(S.x, S.z) : null; if (r) { BOTS.yours = r; BOTS.yoursT = simTime; } }          // (the ramp you've just taken: they'll want it too)
  for (const u of BOTS.list) {
    const b = u.bot; if (!u.on) { b.me = 0; continue; } const D = Math.hypot(u.x - S.x, u.z - S.z); if (b.noMe > 0) b.noMe -= d;
    if (b.me && (D > 300 || BOTS.offT > 15)) { if (D < 40 && !b.down && !bye) { bye = true; botSay(u, 'later'); } b.me = 0; b.noMe = 15; } if (b.me && !b.down) mine.push(u);
  }
  botMeet(d, you);
  if (mine.length && BOTS.cheerT < 0 && you && !S.crashed && (W.active && S.theta > 0.5 || S.vb && S.vb.air && S.vb.airT > 0.7)) { BOTS.cheerT = 9 + Math.random() * 10; const u = mine.reduce((p, q) => (Math.hypot(p.x - S.x, p.z - S.z) < Math.hypot(q.x - S.x, q.z - S.z) ? p : q)); botSay(u, 'cheer'); }
  botOwnTime(d);
}
// a street with a ramp in it, one of the ways on from here: they know where they are
function botToRamp(u) {
  const near = RAMPS.filter((r) => rampEdge(r) >= 0 && r.e !== u.e); if (!near.length || Math.random() < 0.25) return null;
  const m = MAP, node = u.dir > 0 ? m.eB[u.e] : m.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2, [bx, bz] = dirFromNode(node, back);
  for (let k = m.adjS[node]; k < m.adjS[node + 1]; k++) { const ent = m.adj[k], e = ent >> 1, dir = ent & 1 ? -1 : 1; if (ent === back || !near.some((r) => r.e === e) || (m.eFlag[e] & F_ONEWAY) && dir < 0) continue; const [dx, dz] = dirFromNode(node, ent), turn = Math.acos(clamp(-bx * dx - bz * dz, -1, 1)); if (turn < 2.2) return { e, dir, turn, w: 1, side: dz * -bx + dx * bz }; }
  return null;
}
// which way at the junction: after whoever they're following, else wherever they like
function botTurn(u, dist) {
  if (u.bot.me) return botWith(u); const b = u.bot, L = b.lead && b.lead.on && !b.lead.bot.down ? b.lead : null, node = u.dir > 0 ? MAP.eB[u.e] : MAP.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2;
  if (L) { const P = L.bot.path, i = P.findIndex((q) => q[0] === u.e && q[1] === u.dir), n = i >= 0 ? P[i + 1] || (L.next && L.e === u.e ? [L.next.e, L.next.dir] : null) : null;
    if (n) { const [bx, bz] = dirFromNode(node, back), [dx, dz] = dirFromNode(node, n[1] > 0 ? n[0] * 2 : n[0] * 2 + 1); return { e: n[0], dir: n[1], turn: Math.acos(clamp(-bx * dx - bz * dz, -1, 1)), w: 1, side: dz * -bx + dx * bz }; } }
  if (b.wild) { const go = botToRamp(u); if (go) return go; }
  return chooseNext(u);
}
function botFall(u, vx = 0, vz = 0) {
  const b = u.bot; if (b.down) return; b.down = simTime + 25; b.wait = simTime + 40; u.v = 0; u.parked = true; u.push = null; b.side = Math.random() < 0.5 ? -1 : 1; b.slide = [vx * 0.5, vz * 0.5]; BOTS.hits++;
  { const L = BOTS.list.filter((f) => f.bot.lead === u); L.forEach((f, i) => { f.bot.lead = i ? L[0] : null; }); }          // (the next one leads)
  const near = Math.hypot(u.x - S.x, u.z - S.z); if (b.p.rig) b.p.rig.rider.visible = false; if (near < 70) { sfx.plastic && sfx.plastic(0.8 * (1 - near / 90)); sfx.metal(0.4 * (1 - near / 90)); }
  const p = freePed(); if (!p) return; rollTemper(p); const s = Math.min(14, Math.hypot(vx, vz)), ax = -b.side * Math.cos(u.yaw), az = b.side * Math.sin(u.yaw);          // (thrown clear, to the side the bike goes down on)
  Object.assign(p, { on: true, dead: false, knock: null, hp: 100, robbed: false, e: -1, off: 0, dir: 1, v: 1.2, s: 0, side: 1, dodge: 0, idle: 0, flee: null, calling: false, stagger: 0, hits: 0, bleedT: 0, x: u.x + ax * 0.6, z: u.z + az * 0.6, yaw: u.yaw }); p.g.visible = true; p.g.position.set(p.x, 0.03, p.z);
  p.knock = { vx: vx * 0.7 + ax * 3.4, vz: vz * 0.7 + az * 3.4, vy: 1.6 + s * 0.16, y: 0.5, rot: 0, spin: -(3 + s * 0.4), down: 0 }; p.hitCd = 4; p.hp -= s * 4; p.crew = u; b.rider = p; b.walkT = 0; if (near < 50) botSay(u, 'oops');
}

// ---- Who rides with you and who has something else on. Whether a pack is the sort that joins you is settled once (botJoins);
// if so some come along, the rest ride on as a pack of their own (botWho). Nobody stays for ever: after a few minutes one
// turns off where you don't. And on their own they pull over now and then, stand about for a bit, and go on (botOwnTime)
const BOT_OWN = { pack: 0.9, alone: 0.7, most: 7, toldT: -99 }, _own = {};
const botOwnTop = (u) => { let q = u; for (let i = 0; i < 8 && q.bot.lead; i++) q = q.bot.lead; return q; };
const botOwnPack = (u) => { const top = botOwnTop(u); return BOTS.list.filter((f) => f.on && !f.bot.me && !f.bot.down && botOwnTop(f) === top); };
const botOwnMine = () => BOTS.list.filter((f) => f.on && f.bot.me);
function botJoins(u) {
  const b = u.bot, top = botOwnTop(u).bot; if (!u.on || b.me || b.down) return false;
  if (top.joins == null) top.joins = Math.random() < (botOwnPack(u).length > 1 ? BOT_OWN.pack : BOT_OWN.alone); b.joins = top.joins;
  return b.joins && !b.cop && !(b.noMe > 0) && !(top.noMe > 0) && botOwnMine().length < BOT_OWN.most;
}
// (pack: whoever you met first in it. Gives back who comes; the others are left riding on, behind a new leader if need be)
function botWho(pack) {
  const R = Math.random, all = (Array.isArray(pack) ? pack : [pack]).filter((f, i) => f && f.on && (!i || !f.bot.down && !f.bot.me && !f.bot.cop)), u = all[0]; if (!u) return [];
  const n = all.length, r = R(), out = n < 2 ? 0 : n === 2 ? (r < 0.15 ? 1 : 0) : r < 0.5 ? 0 : r < 0.88 ? 1 : 2, rest = all.slice(1).sort(() => R() - 0.5);
  const come = [u, ...rest].slice(0, Math.max(1, Math.min(n - out, BOT_OWN.most - botOwnMine().length))), old = botOwnTop(u);
  const stay = BOTS.list.filter((f) => f.on && !f.bot.me && !come.includes(f) && (all.includes(f) || f === old || f.bot.lead && (come.includes(f.bot.lead) || f.bot.lead === old)));
  for (const f of come) { const b = f.bot; if (b.hang) { b.hang = null; b.pull = 0; } b.stay = null; b.away = 0; }
  // (whoever is furthest up the road leads the rest)
  const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), up = stay.filter((f) => !f.bot.down).sort((p, q) => (q.x - p.x) * fx + (q.z - p.z) * fz), no = 50 + R() * 40;
  for (const f of stay) { f.bot.lead = null; f.bot.noMe = no; }
  up.forEach((f, i) => { f.bot.lead = i ? up[0] : null; f.bot.pk = i; f.bot.away = i ? 0 : 60; });
  return come;
}
// a way on from the junction ahead that isn't yours; null while it's too soon or too late to turn off, or there's only the one
const botOwnRoom = (u) => MAP.eLen[u.e] - u.s - curveR(u.dir > 0 ? MAP.eB[u.e] : MAP.eA[u.e], u.e);
function botOwnWay(u) {
  if (MAP.eLen[u.e] - u.s > 55 || botOwnRoom(u) < 2 + u.v * 0.7) return null; const yours = botWith(u);
  for (let i = 0; i < 6; i++) { const c = chooseNext(u); if (c && c.turn < 2.4 && !(yours && c.e === yours.e)) return c; } return null;
}
function botOwnGo(u, way) { u.next = way; for (const f of BOTS.list) if (f.on && f.bot.lead === u && f.e === u.e && f.dir === u.dir && botOwnRoom(f) > 1) f.next = null; }          // (those behind look again which way it went)
// had enough of riding with you: off at the next junction, now and then with a friend
function botOwnLeave(u, d) {
  const b = u.bot, R = Math.random; if (b.stay == null) b.stay = 200 + R() * 300; if ((b.stay -= d) > 0 || b.fly || b.ramp || u.hitT > 0) return;
  const way = botOwnWay(u); if (!way && b.stay > -40) return;          // (nowhere to turn off for this long: goes anyway)
  const mine = botOwnMine().filter((f) => f !== u && !f.bot.down), pal = mine.length > 1 && R() < 0.35 && mine.find((f) => f.e === u.e && f.dir === u.dir && f.s < u.s + 3 && u.s - f.s < 30 && !f.bot.fly && !f.bot.ramp), no = 66 + R() * 30;
  for (const f of pal ? [u, pal] : [u]) Object.assign(f.bot, { me: 0, noMe: no, stay: null, lead: f === u ? null : u, pk: f === u ? 0 : 1 });
  for (const f of mine) if (f !== pal) f.bot.stay = Math.max(f.bot.stay ?? 200 + R() * 300, 25 + R() * 45); if (way) botOwnGo(u, way);
  botSay(u, 'later'); if (simTime - BOT_OWN.toldT > 60) { BOT_OWN.toldT = simTime; popup(pal ? 'Two riders headed off' : 'One rider headed off'); }
}
// somewhere to pull over: a stretch of curb with nothing parked on it, long enough for all of them to get in and out of
function botOwnSpot(u) {
  const b = u.bot, m = MAP, e = u.e, R = RC[m.eCls[e]], n = lanesPerDir(e), pack = botOwnPack(u), busy = (f) => f.bot.fly || f.bot.ramp || f.bot.pull || f.bot.cop || f.bot.hang || f.bot.offIs || f.bot.offOn > 0 || !f.bot.wild || f.hitT > 0;
  if (u.v < 3 || u.lane < n - 1 || R.hwy || m.eFlag[e] & (F_BRIDGE | F_TUNNEL) || pack.some((f) => f.e !== e || f.dir !== u.dir || busy(f))) return;
  const at = m.eHW[e] - 1.15; if (at - laneOffset(e, n - 1) < 1.95) return;          // (no room there to be out of the way of the cars)
  pack.sort((p, q) => q.s - p.s); const N = pack.length, end = m.eLen[e] - m.nodeHW[u.dir > 0 ? m.eB[e] : m.eA[e]] - 14, top = pack[0], first = m.nodeHW[u.dir > 0 ? m.eA[e] : m.eB[e]] + 5;
  for (let to = top.s + top.v * top.v / 7 + 12; to < Math.min(end, top.s + 90); to += 5) {
    const from = to - 3.5 * (N - 1) - 9; let ok = from > first; for (let q = from; ok && q < to + 7; q += 1.4) {
      const { x, z } = lanePose(e, u.dir, q, at, _own); ok = !hitAt(x, z, 0.8) && !RAMPS.some((r) => Math.hypot(r.x + r.fx * 7 - x, r.z + r.fz * 7 - z) < 13) && !units.some((o) => o.on && !o.bot && o.v < 1 && Math.hypot(o.x - x, o.z - z) < 3.5); }
    if (!ok) continue; const t = 15 + Math.random() * 23; pack.forEach((f, k) => { f.lane = n - 1; Object.assign(f.bot, { wrong: false, wrongT: 8, hang: { e, dir: u.dir, from, to: to - 3.5 * k, at, t: t + k * 0.6, on: false, age: 0, side: 0.6, tv: 1e9 } }); }); return;
  }
}
function botOwnHang(u, d) {
  const b = u.bot, h = b.hang, left = h.to - u.s; h.age += d; b.rampT = Math.max(b.rampT, 1); b.hopT = Math.max(b.hopT, 3); b.rest = Math.max(b.rest, 1.5);
  if (u.e !== h.e || u.dir !== h.dir || b.cop || u.hitT > 0 || h.on && !(b.pull > 0) || !h.on && h.age > 25) { if (h.on && !b.cop) b.pull = 0; b.hang = null; b.hangT = 90 + Math.random() * 150; return; }
  if (left < 2.5 && u.v < 1.5) b.dodge += clamp(h.side - b.dodge, -d * 0.9, d * 0.9);          // (walks it over the last bit)
  h.tv = left > 0.4 ? Math.max(0.8, Math.sqrt(7 * left)) : 0; h.side = u.s > h.from ? h.at - (u.off ?? laneOffset(u.e, u.lane)) : 0.6; if (!h.on && left < 2.5 && u.v < 0.4) { h.on = true; b.pull = h.t; }
}
function botOwnTime(d) {
  for (const u of BOTS.list) {
    const b = u.bot; if (!u.on || !b.vis) continue; if (b.lead && (b.me || b.lead.bot.me)) b.lead = null;          // (following you is only for those who joined)
    if (b.down) { b.hang = null; continue; } if (b.me) { if (b.hang) { b.hang = null; b.pull = 0; } botOwnLeave(u, d); continue; } b.stay = null;
    if (b.age > 15 && !b.cop && !b.fly && Math.hypot(u.x - S.x, u.z - S.z) > (b.p.rig.root.visible ? 230 : 170)) { deactivate(u); continue; }          // (long gone: out again somewhere nearer)
    if (b.away > 0) { b.away -= d; const way = !b.lead && botOwnWay(u); if (way) { b.away = 0; botOwnGo(u, way); } }
    if (b.hang) botOwnHang(u, d); else if (!b.lead && (b.hangT -= d) < 0) { b.hangT = 0.5; botOwnSpot(u); }
  }
}

// Ramps: the ones built in the curb lane of a street (physics.js) are there for them too, from either end. Seen ahead, some
// go for it: lined up, up to speed, up and over, and back into their lane while they're in the air
const rampEdge = (r) => { if (r.e === undefined) { const q = r.L < 8 ? roadQuery(r.x + r.fx * 7, r.z + r.fz * 7, 20, drivable) : null; r.e = q ? q.e : -1; r.room = q && q.e >= 0 ? Math.min(q.s, MAP.eLen[q.e] - q.s) - 7 : 0; r.sky = [1, -1].map((k) => { for (let f = -4; f < 48; f += 3) { const q = k > 0 ? f : r.L * 2 + RAMP_TOP - f; if (deckAt(r.x + r.fx * q, r.z + r.fz * q) > 0) return true; } return false; }); } return r.e; };          // (sky: something overhead on the way; room: how much street there is past either end)
function botStraight(u) {
  const m = MAP, node = u.dir > 0 ? m.eB[u.e] : m.eA[u.e], back = u.dir > 0 ? u.e * 2 + 1 : u.e * 2, [bx, bz] = dirFromNode(node, back); let best = null;
  for (let k = m.adjS[node]; k < m.adjS[node + 1]; k++) { const ent = m.adj[k], e = ent >> 1, dir = ent & 1 ? -1 : 1; if (ent === back || !RC[m.eCls[e]].drive || (m.eFlag[e] & F_ONEWAY) && dir < 0) continue; const [dx, dz] = dirFromNode(node, ent), turn = Math.acos(clamp(-bx * dx - bz * dz, -1, 1)); if (turn < 0.3 && (!best || turn < best.turn)) best = { e, dir, turn, w: 1, side: dz * -bx + dx * bz }; }
  return best;
}
// where they are to a ramp taken from this end: how far to its foot, how far to the right of its middle
function rampAt(r, k, x, z) { const hx = r.fx * k, hz = r.fz * k, TL = r.L * 2 + RAMP_TOP, x0 = k > 0 ? r.x : r.x + r.fx * TL, z0 = k > 0 ? r.z : r.z + r.fz * TL, dx = x - x0, dz = z - z0; return [-(dx * hx + dz * hz), dz * hx - dx * hz]; }
// the ramp you're lined up for, or have just been over: those with you will want it too
function botYours(d) {
  // (stopped near one: sooner or later those waiting about with you start having goes at it)
  if (S.riding || S.crashed || S.v > 3) BOTS.lapT = 2 + Math.random() * 3; else if (RAMPS.length && (BOTS.lapT -= d) < 0) { BOTS.lapT = 2; for (const r of RAMPS) if (Math.hypot(r.x + r.fx * 7 - S.x, r.z + r.fz * 7 - S.z) < 65) for (const u of BOTS.list) if (u.on && u.bot.me && u.e === rampEdge(r)) { botLapOn(u, r, r.fx * Math.sin(u.yaw) + r.fz * Math.cos(u.yaw) > 0 ? 1 : -1); break; } }
  if (FOOT.on || S.riding || S.crashed || S.v < 4) return;
  for (const r of RAMPS) if (Math.abs(r.x - S.x) + Math.abs(r.z - S.z) < 110 && rampEdge(r) >= 0) { const cs = r.fx * Math.sin(S.psi) + r.fz * Math.cos(S.psi); if (Math.abs(cs) < 0.9) continue; const [a, l] = rampAt(r, cs > 0 ? 1 : -1, S.x, S.z); if (a > -14 && a < 65 && Math.abs(l) < 2.2) { BOTS.yours = r; BOTS.yoursT = simTime; return; } }
}
// A ramp with room at both ends is worth more than one go: past it they pull up, wait for the last of them, turn round and
// take it from the other end, a few times over. Returns how fast (all of them share b.lap: which way they're taking it, how
// many more times); true: they've just turned round
const botLapHere = (r) => { const x = r.x + r.fx * 7 - S.x, z = r.z + r.fz * 7 - S.z, D = Math.hypot(x, z); return D < (S.v < 5 ? 80 : x * Math.sin(S.psi) + z * Math.cos(S.psi) > D * 0.8 ? 120 : 40); };          // (those with you: only while you're about, or on your way there)
function botLapOn(u, r, k) {
  const b = u.bot; if (b.lap || b.me && !botLapHere(r) || b.lapNo > simTime || !(r.room > 34) || r.sky[0] || r.sky[1]) return; const pack = (b.me ? botOwnMine() : botOwnPack(u)).filter((f) => f.e === u.e && (b.me || f.dir === u.dir) && !f.bot.down && !f.bot.lap && !f.bot.hang && !f.bot.cop); for (const f of pack) f.bot.lapNo = simTime + 25; if (Math.random() > (!b.me ? 0.75 : S.v < 4 ? 1 : 0.5)) return;
  const lap = { r, k, n: 3 + Math.floor(Math.random() * 4), at: 0 }; for (const f of pack) { f.bot.lap = lap; f.bot.mind = null; f.bot.rampT = 0; }
}
function botLap(u, b) {
  const L = b.lap, r = L.r, TL = r.L * 2 + RAMP_TOP, over = () => { b.lap = null; b.lapNo = simTime + (b.me ? 15 : 60); return 1e9; }; if (u.e !== r.e || !RAMPS.includes(r) || b.me && !botLapHere(r) || b.cop || b.pull || b.hang || u.hitT > 0 || !L.n) return over();
  b.hangT = Math.max(b.hangT, 5); b.away = 0; const k = r.fx * Math.sin(u.yaw) + r.fz * Math.cos(u.yaw) > 0 ? 1 : -1, [a] = rampAt(r, k, u.x, u.z), past = (f) => rampAt(r, L.k, f.x, f.z)[0] < -TL - 9 && !f.bot.fly;
  if (k === L.k) {
    if (a > -TL - 9 || b.fly) return 1e9; if (!L.at) L.at = simTime + 9; b.stuck = 0;
    if (u.v < 7 && (simTime > L.at || BOTS.list.every((f) => f.bot.lap !== L || !f.on || f.bot.down || past(f)))) { L.at = 0; L.k = -k; if (--L.n <= 0 && u.dir < 0 && MAP.eFlag[u.e] & F_ONEWAY) L.n = 1; }          // (never left going the wrong way up a one-way street)
    return Math.max(0, (a + TL + Math.min(36, r.room - 14) - (b.pk % 4) * 2) * 0.8);
  }
  if (b.fly || b.onR || a < 12 && a > -TL - 5) return 1e9; if (u.v > 8 || units.some((o) => o.on && !o.bot && o.v > 2 && Math.hypot(o.x - u.x, o.z - u.z) < 11)) return 5;
  const p = (u.off ?? laneOffset(u.e, u.lane)) + b.dodge; u.dir = -u.dir; u.s = MAP.eLen[u.e] - u.s; u.next = u.prev = null; u.off = undefined; unitPlace(u); b.dodge = clamp(-p - laneOffset(u.e, u.lane), -14, 3); b.dv = 0; u.v *= 0.4; b.th = b.wt = 0; b.offO = null; b.offOn = 0; b.rampNo = null; b.rampT = 0; return true;
}
function botRamp(u, b, d) {
  const TL = 6.6 * 2 + RAMP_TOP, rem = MAP.eLen[u.e] - u.s;
  if (!b.ramp) {
    if ((b.rampT -= d) > 0 || b.fly || b.pull || b.cop || u.hitT > 0 || !RAMPS.length) return null; b.rampT = 0.25; if (b.rampNo && b.rampNo.e !== u.e) b.rampNo = null;
    for (const r of RAMPS) {
      if (rampEdge(r) !== u.e || Math.abs(r.x - u.x) + Math.abs(r.z - u.z) > 130) continue; const cs = r.fx * Math.sin(u.yaw) + r.fz * Math.cos(u.yaw), k = cs > 0 ? 1 : -1; if (Math.abs(cs) < 0.985 || r.sky[k > 0 ? 0 : 1]) continue;
      const [a, l] = rampAt(r, k, u.x, u.z); if (a < 4 + u.v * 0.4 + Math.abs(l) * 1.2 || a > 90) continue;
      // (asked once a ramp, and once more if you go for it: nobody likes to be left out)
      const yours = b.me && BOTS.yours === r && simTime - BOTS.yoursT < 14, L = b.lead, ask = yours ? 2 : 1; if (b.rampNo === r && b.rampAsk >= ask) continue; b.rampNo = r; b.rampAsk = ask;
      if (!b.lap && Math.random() > (b.me ? (yours ? 0.85 : 0.6) + (yours ? 0.15 : 0.35) * (b.mind ? b.mind.dare : 0.5) : L ? (L.bot.rampNo === r && L.bot.rampYes ? 0.93 : 0.55) : 0.88)) { b.rampYes = false; continue; }
      // room to come down: straight on over the junction, or slower
      const left = rem - a - TL; let v = Math.min(12 + Math.random() * 4, BIKES[b.p.meta.bike].vmax * 0.9); if (left < v * 2.4) { const n = botStraight(u); if (n) u.next = n; else v = left / 2.4; } if (v < 8) { b.rampYes = false; continue; }
      b.ramp = r; b.rampK = k; b.rampV = v; b.rampYes = true; botLapOn(u, r, k); break;
    }
    if (!b.ramp) return null;
  }
  const r = b.ramp, k = b.rampK, [a, l] = rampAt(r, k, u.x, u.z), side = b.dodge - l, no = (t = 0.8) => { b.ramp = null; b.rampT = t; b.rampNo = null; return null; };          // (may still get another chance at it)
  if (a < -TL * 0.8 || a > 105 || !RAMPS.includes(r) || u.e !== r.e || b.pull || u.hitT > 0 || b.stuck > 2.5) return no();
  if (a > 0) {
    if (a < 5 && Math.abs(l) > 0.85) return no();          // (not lined up in time: past it)
    const hx = r.fx * k, hz = r.fz * k; for (const o of units) if (o !== u && o.on && !o.bot) { const [q, w] = rampAt(r, k, o.x, o.z), ov = (Math.sin(o.yaw) * hx + Math.cos(o.yaw) * hz) * (o.v || 0); if (Math.abs(w) < 2.2 && q < a - 1 && q > -TL - 2 && (ov < 5 || a - q < 9)) return no(2); }
  }
  let tv = b.rampV; for (const o of BOTS.list) if (o !== u && o.on) { const [q, w] = rampAt(r, k, o.x, o.z); if (a > 4 && o.bot.ramp === r && o.bot.rampK !== k && q < a && q > -TL - 25) return no();          // (somebody coming over from the other end)
    if (a > 6 && o.v < 2 && Math.abs(w) < 1.3 && q < -2 && q > -TL - 18 && !(b.lap && o.bot.lap === b.lap)) return no(2);          // (somebody standing where they'd come down)
    if (Math.abs(w) < 1.6 && q < a - 0.5 && a - q < 26 && !o.bot.fly) { if (o.bot.down) return no(); tv = Math.min(tv, a > 8 && a < 30 && u.v < 4 && q > -4 && a - q < 16 ? 0 : Math.max(a > 4 ? 0 : 9, o.v + (a - q - 8) * 0.7)); } }          // (one after another; and from a standstill, only once there's room for a run at it)
  if (Math.abs(l) > 0.8 && a > 0) tv = Math.min(tv, Math.max(8, a / (Math.abs(l) / 4 + 0.4)));          // (not too fast to get across to it)
  if (a > 4 && !FOOT.on && !S.riding && S.v <= 4) { const [q, w] = rampAt(r, k, S.x, S.z); if (Math.abs(w) < 1.9 && q < a - 1 && q > -TL - 14) return no(2); }          // (nor onto you)
  if (a > 4 && !FOOT.on && !S.riding && S.v > 3 && Math.cos(S.psi - Math.atan2(r.fx * k, r.fz * k)) < -0.8) { const [q, w] = rampAt(r, k, S.x, S.z); if (Math.abs(w) < 2.2 && q < a && q > -TL - 40) return no(); }          // (you're coming over from the other end)
  // (you're going for it too: whoever is well in front goes first, whoever you'd catch gets out of your way, whoever is behind leaves you room)
  if (!FOOT.on && !S.riding && !S.crashed && S.v > 4 && Math.cos(S.psi - Math.atan2(r.fx * k, r.fz * k)) > 0.8) {
    const [q, w] = rampAt(r, k, S.x, S.z);
    if (Math.abs(w) < 2.2 && q > -TL) { if (q >= a) { if (q - a < 30) { if (a > 7 && q - a < 6 + Math.max(0, S.v - Math.max(u.v, 10)) * (a / 12 + 1.5)) return no(); tv = Math.max(tv, S.v + 2); } } else if (a - q < 26) tv = Math.min(tv, Math.max(a > 4 ? 0 : 6, S.v + (a - q - 10) * 0.7)); }
  }
  return { side, tv, a };
}
// Riding with you, but as they like: their own pace, reactions, moods and line across the road. What you do they notice late,
// and what they keep to is how fast you've been going lately, not your throttle. Within a couple of dozen metres nothing pulls
// them back; further off they make up the ground, or ease off, in their own time. Returns how fast, and where across the road
function botMind(u, b, d, a, D, cs, v, off) {
  const R = Math.random, span = (p, q) => p + R() * (q - p); let M = b.mind;
  if (!M || !(simTime - M.seen < 1)) M = b.mind = { own: span(11, 18), f: span(1, 1.18), react: span(1.5, 4), tau: span(4, 6), up: span(2.2, 4), dn: span(3, 5), dare: R(), wf: span(0.9, 1.9), spot: BOT_MIND_SPOTS[b.i % BOT_MIND_SPOTS.length] + span(-2, 2), note: v, pace: v, go: u.v, heed: 0, far: 0, away: 0, still: 0, moodT: 0, mood: BOT_MIND_MOODS[0], line: b.dodge, lapT: span(7, 22), lap: 0, back: false, idle: false, near: false };
  M.seen = simTime; if (!(M.go >= 0 && M.pace >= 0 && M.note >= 0)) M.go = M.pace = M.note = 0;
  // you've sped up or slowed down: it takes them a moment to see it, and longer to do something about it
  M.note += (v - M.note) * (1 - Math.exp(-d / 9)); if (Math.abs(v - M.note) > 1.5 + M.note * 0.1) { if ((M.heed += d) > M.react) { M.note = v; M.heed = 0; } } else M.heed = Math.max(0, M.heed - d);
  M.pace += (M.note - M.pace) * (1 - Math.exp(-d / (Math.abs(a) > 60 ? M.tau * 0.4 : M.tau)));
  if ((M.moodT -= d) < 0) {
    let k = R(), m = BOT_MIND_MOODS[0]; for (const q of BOT_MIND_MOODS) if ((k -= q[3]) < 0) { m = q; break; }
    if (a < -18 && m[0] > 1) m = BOT_MIND_MOODS[0]; else if (a > 10 && m[0] < 1) m = BOT_MIND_MOODS[1]; M.mood = m; M.moodT = span(m[1], m[2]); M.line = R() < 0.12 ? -off - span(0.3, 1.6) : span(Math.min(-0.3, 0.7 - off), 0.9);
  }
  let go = M.pace * M.f * 0.88 + M.own * 0.12, rem = MAP.eLen[u.e] - u.s, line = M.line + M.mood[4] * Math.sin(b.t * M.wf + b.i); if (rem < 40 || u.s < 12) line = Math.max(line, -0.5); go = Math.max(4.5, go + clamp(go * (M.mood[0] - 1), -4, 5));
  // too far apart: at first they don't mind, then they do
  const over = a > 25 ? a - 25 : a < -30 ? a + 30 : 0; M.far = over ? M.far + d : 0;
  if (over > 0 && M.far > M.react * 0.6) go = Math.max(go, M.pace * M.f) + Math.min(a > 90 ? 13 : a > 60 ? 10 : 7, over * 0.3); else if (over < 0 && M.far > M.react * 0.6) go = Math.max(a < -60 ? 2.5 : 4, Math.min(go, M.pace) + over * 0.16);
  // you've stopped: they roll on a bit, and wait about, each somewhere else, over at the side; now and then one gets bored and rides past
  M.still = M.note < 1.5 && v < 2.5 ? M.still + d : 0; M.idle = M.back = false;
  if (M.still > 0 && cs > 0.4) {
    const gap = a + M.spot; line = b.i % 3 ? 1.6 : Math.min(-0.6, 0.8 - off);
    if ((M.lapT -= d) < 0) { M.lapT = span(10, 26); M.lap = 6; M.spot = pick(R, BOT_MIND_SPOTS) + span(-2, 2); b.rest = 0; } if (M.lap > 0) M.lap -= d;
    M.back = (gap < -38 || M.lap > 0 && gap < -8 && a < -9) && !(MAP.eFlag[u.e] & F_ONEWAY);
    go = M.back ? 7 : gap > 0 ? Math.min(Math.max(6, M.pace), gap * 0.5) : 0; if (go < 1.2 && a > -45 && Math.min(rem, u.s) < 9) go = 3.5; M.idle = go < 1.2;          // (not in the middle of a junction)
  } else if (cs <= 0.4) go = Math.max(go, Math.min(8 + D * 0.12, M.pace + 11));          // (on another street: gets a move on)
  // gone past you, or you've turned off: once they've seen it they slow down to turn round
  M.away = cs <= 0.4 && a < -12 ? M.away + d : 0; if (M.away > M.react * 0.5 && !(MAP.eFlag[u.e] & F_ONEWAY)) go = Math.min(go, 7);          // (one-way: no turning round, so on to the next corner)
  M.go = Math.min(M.go, u.v + 6); M.go += clamp(go - M.go, -M.dn * d, (a > 60 ? 5 : M.mood[0] > 1.2 ? 4.5 : M.up) * d); return { tv: M.go, line };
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
  if (!b.lead && b.friendly && !b.me && !b.pull && !b.hang && (b.meetT = (b.meetT || 0) - d) < 0) { b.meetT = 1; for (const f of BOTS.list) if (f !== u && f.on && !f.bot.down && !f.bot.lead && !f.bot.me && !f.bot.pull && !f.bot.hang && f.e === u.e && f.dir === u.dir && f.s > u.s && f.s - u.s < 60) { b.lead = f; b.pk = 1 + BOTS.list.filter((q) => q !== u && q.bot.lead === f).length; break; } }
  const fx = Math.sin(u.yaw), fz = Math.cos(u.yaw), rx = -fz, rz = fx, air = b.fly;
  // ---- how fast: the street, the lights, what's in front (a car: round it, between the lanes), keeping up with a friend
  // (the reckless: as fast as a chase, and the lights mean nothing)
  const drv = u.drv; if (wild) { u.chasing = true; if (b.me) u.drv = 4; } let tv; try { tv = graphTarget(u); } finally { u.chasing = false; u.drv = drv; }
  if (b.cop && (!b.cop.on || b.cop.after !== u)) { b.cop = null; b.pull = 0; } if (b.pull > 0) b.pull = Math.max(0, b.pull - d);          // (pulled over: over to the side, and wait)
  tv = u.hitT > 0 ? 0 : b.pull ? Math.max(0, u.v - 5) : Math.min(tv * (b.cop ? 1.12 : 1), B.vmax * (b.me ? (dist > 80 ? 1.35 : 1.05) : 0.92)); let side = b.lead ? (b.pk % 2 ? 0.8 : -0.8) : 0, tight = false, most = 1e9;
  const stopping = tv < 1.5, off = u.off ?? laneOffset(u.e, u.lane), hw = MAP.eHW[u.e];
  if (wild) {
    if (b.lap) tv = Math.min(tv, 13);
    if (b.me && !b.lap) {
      const cs = Math.cos(S.psi - u.yaw), a = (S.x - u.x) * fx + (S.z - u.z) * fz, l = (S.x - u.x) * rx + (S.z - u.z) * rz, v = S.crashed ? 0 : S.v, by = Math.abs(l), you = b.dodge + l, m = botMind(u, b, d, a, dist, cs, v, off), street = tv;
      tv = Math.min(tv, m.tv); side = m.line; b.mind.near = by < 1.1 && a > 0 && a < 4 && v < 2;          // (never noses through you)
      if (cs > 0.4 && by < 9) {
        // level with you, or about to be: stays on the side they're on (never across your front wheel); right behind you: waits, or goes round; right in front: moves over, and keeps rolling
        if (Math.abs(a) < 4.5 + (a < 0 ? Math.max(0, v - u.v) * 1.6 : Math.abs(u.v - v) * 1.2)) side = l > 0 ? Math.min(side, you - 1.7) : Math.max(side, you + 1.7);
        if (by < 3.5 && a > 0) tv = Math.min(tv, v + 6 + Math.sqrt(12 * Math.max(0, a - 6)));          // (past you, but not flat out)
        if (v < 2 && by < 3.2 && a > 2.5 && a < 9 && cs < 0.93) { tv = 0; b.mind.near = true; }          // (stopped in a bend: they wait behind you)
        if (by < 1.3 && a > 0) tv = Math.min(tv, v + (a > 3.4 ? Math.min((a - 3.4) * 0.8, Math.sqrt(12 * (a - 3.4))) : Math.max(-v, (a - 3.4) * 0.8))); else if (by < 1.2 && a <= 0 && a > -7) tv = Math.max(tv, Math.min(v + 1.5, street));
      }
      else if (cs < -0.4 && by < 3 && Math.abs(a) < 4.5 + (u.v + v) * 0.9) side = l > 0 ? Math.min(side, you - 1.7) : Math.max(side, you + 1.7);          // (coming the other way)
      // gone past you, or you've turned round: so do they
      b.uT = (b.uT || 0) - d; if ((a < -14 && cs < 0.3 || b.mind.back && u.v > 3) && b.uT < 0 && !(MAP.eFlag[u.e] & F_ONEWAY && u.dir > 0) && !b.fly && u.v < 9 && !units.some((o) => o.on && !o.bot && o.v > 2 && Math.hypot(o.x - u.x, o.z - u.z) < 13)) { b.uT = 4; const p = off + b.dodge; u.dir = -u.dir; u.s = MAP.eLen[u.e] - u.s; u.next = u.prev = null; u.off = undefined; unitPlace(u); b.dodge = clamp(-p - laneOffset(u.e, u.lane), -8, 3); b.dv = 0; u.v *= 0.4; b.th = 0; return; }
    } else if (b.lead) side = b.lead.bot.dodge + (b.pk % 2 ? 1 : -1) * 0.95;
    else if ((b.wrongT -= d) < 0) { b.wrong = !b.wrong; b.wrongT = b.wrong ? 3 + Math.random() * 6 : 3 + Math.random() * 7; }
    // the middle of the road, or right over in the lane that's coming at them
    const lw = MAP.eLW[u.e] || 3.2; if (b.hang) side = b.hang.side; else if (b.pull) side = 1.6; else if (b.wrong && !b.lead && !b.me) side = -off - (b.i % 2 ? 0 : lw * 0.6);
    const lap = b.lap ? botLap(u, b) : 1e9; if (lap === true) return; if (lap < 1e8) side = 1.4 - (b.pk % 2) * 1.2;
    if (b.offIs && !b.ramp && (b.rampT -= d) < 0) { b.rampT = 0.25; if (RAMPS.some((r) => rampEdge(r) === u.e && Math.abs(r.x - u.x) + Math.abs(r.z - u.z) < 90 && (r.x + r.fx * 7 - u.x) * fx + (r.z + r.fz * 7 - u.z) * fz > 24)) { b.offOn = 0; b.offT = Math.max(b.offT, 4); } }          // (a ramp coming up: back down onto the road for it)
    const jump = b.offIs && !b.ramp ? null : botRamp(u, b, d), O = jump || b.hang ? null : botOff(u, b, d, side, off, hw), q = jump ? botLine(u, b, jump.side, Math.min(jump.side, b.dodge) - 0.2, Math.max(jump.side, b.dodge) + 0.2) : b.hang ? botLine(u, b, side, Math.min(side, b.dodge) - 0.2, Math.max(side, b.dodge) + 0.2) : botLine(u, b, O.side, O.lo, O.hi, 0.42, O); if (O) botOffAfter(u, b, O, q, tv, d); else b.offShut = b.offSq = b.offIs = false; if (jump) { if (jump.a < 14) q.side = jump.side; tv = jump.tv; b.wt = 0; b.rest = Math.max(b.rest, 0.5); } side = q.side; most = Math.min(q.tv, lap); if (jump && jump.a < 6) most = Math.max(most, 9); tv = Math.min(tv, most); tight = true;          // (on the ramp there's no braking: over it)
  } else for (const o of units) {
    if (o === u || !o.on) continue; const ox = o.x - u.x, oz = o.z - u.z, a = ox * fx + oz * fz - longer(o), l = ox * rx + oz * rz; if (a < -3 || a > 26 || Math.abs(l) > 3) continue;
    if (o.bot) { if (a > 0 && Math.abs(l) < 0.7 && !o.bot.down) tv = Math.min(tv, o.v + (a - 5) * 0.6); else if (a > 0 && Math.abs(l) < 1) side = l > 0 ? -1.4 : 1.4; continue; }
    if (Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < 0.3) { if (a > 0 && l > -2.4 && l < 1) { side = Math.max(side, 0.4); tight = true; } continue; }
    if (a < 22 && o.v < u.v + 1) { side = -(1.68 + ((o.T.W || 1.9) - 1.9) / 2); tight = true; if (Math.abs(l) < (o.T.W || 1.9) / 2 + 0.42) tv = Math.min(tv, Math.max(0, o.v + (a - 4.5) * 0.7)); }
  }
  { const ox = S.x - u.x, oz = S.z - u.z, a = ox * fx + oz * fz, l = ox * rx + oz * rz; if (!wild && !S.riding && a > 0 && a < 16 && Math.abs(l) < 1.3) { side = l > 0 ? l - 1.7 : l + 1.7; if (Math.abs(l) < 0.8) tv = Math.min(tv, Math.max(0, (FOOT.on ? FOOT.v || 0 : S.v) + (a - 4) * 0.7)); } }
  // (whoever leads rides at the pace of the slowest, and eases off for anyone who has dropped back)
  if (!b.lead && !b.me && !b.cop && !b.ramp) for (const f of BOTS.list) if (f.on && f.bot.lead === u && !f.bot.down) { const gap = Math.hypot(f.x - u.x, f.z - u.z); tv = Math.min(tv, BIKES[f.bot.p.meta.bike].vmax * 0.84); if (gap > 28) tv = Math.min(tv, Math.max(5, f.v * (gap > 55 ? 0.5 : 0.8))); }
  if (b.hang) tv = Math.min(tv, b.hang.tv); else if (b.lead && !b.ramp) { const L = b.lead, gap = Math.hypot(L.x - u.x, L.z - u.z); tv = Math.min(tv * 1.25, Math.max(0, L.v + (gap - (wild ? 3 + b.pk * 2.6 : 8)) * 0.6)); }
  tv = Math.min(tv, most);          // (keeping up never means riding into the back of a car)
  // ---- the wheelie: up on a clear straight, down before a corner or a stop
  const rem = MAP.eLen[u.e] - u.s, corner = u.next && u.next.turn > 0.45 && rem < 14 + u.v * 1.3 || u.prev && u.prev.turn > 0.45, clear = !air && !corner && !stopping && tv > 4.5 && u.v > 4.5 && !(u.hitT > 0);
  if (b.wt > 0) { b.wt -= d; if (!clear) b.wt = 0; if (b.wt <= 0) { b.wt = 0; b.rest = (0.8 + Math.random() * 3.2) * (wild ? 0.6 : 1); b.trick = null; } }
  else if (clear && b.th < 0.02) { if ((b.rest -= d) < 0) { b.wt = 3 + Math.random() * (wild ? 12 : 8); b.want = 0.55 + Math.random() * 0.4; b.pop = 1; b.trickT = 1 + Math.random() * 1.5; } }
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
  if (!u.next && rem < 14 && (dist < 250 || !(MAP.eFlag[u.e] & F_ONEWAY)) && !b.fly && !b.hang) {          // (the end of the road: slows, and turns round; one-way or not, if you're there to see it)
    tv = Math.min(tv, 5); if (rem < 5) { const p = (u.off ?? laneOffset(u.e, u.lane)) + b.dodge; u.dir = -u.dir; u.s = MAP.eLen[u.e] - u.s; u.next = u.prev = null; u.off = undefined; unitPlace(u); b.dodge = clamp(-p - laneOffset(u.e, u.lane), -8, 3); b.dv = 0; u.v = Math.min(u.v, 4); b.th = 0; b.offO = null; b.offOn = 0; return; }
  }
  if (b.fly && b.big) tv = u.v;          // (nothing to push against or brake on up there)
  if (b.stuck > 35 && dist > 60 && !b.me) { deactivate(u); return; }          // (jammed in for good: starts again somewhere else)
  if (b.hang) tv = Math.max(tv, 0); else if (wild) tv = botOffFree(u, b, d, tv, most, side, dist); else if (b.stuck > 28) tv = Math.max(tv, 1.1);
  const e0 = u.e, v0 = u.v; driveGraph(u, d, Math.max(0, tv)); if (!u.on) return; if (tv > u.v && u.v > 0.3) u.v = Math.min(tv, u.v + (wild ? 5 : 3) * d); if (u.e !== e0) { b.path.push([u.e, u.dir]); if (b.path.length > 14) b.path.shift(); } else if (!b.path.length) b.path.push([u.e, u.dir]);
  if (b.wt > 0 && b.sway && (!tight || wild && !b.lead && !b.me)) side += b.sway * Math.sin(b.t * 2.1); if (corner && !wild) side *= 0.4;
  if (wild) { b.dv += ((side - b.dodge) * 15 - b.dv * 7) * d; const m = b.fly ? 2.6 : Math.min(5, 0.6 + u.v * 0.35); b.dv = clamp(b.dv, -m, m); } else { b.dv += ((clamp(side, -2, 1.6) - b.dodge) * 9 - b.dv * 5.5) * d; b.dv = clamp(b.dv, -2.2, 2.2); } // (stuck behind something: walks the bike round it)
  b.stuck = !b.pull && !(b.me && b.mind && (b.mind.idle || b.mind.near)) && !(u.hitT > 0) && u.v < 1.2 ? (b.stuck || 0) + d : 0; if (u.v < 1.5) { b.dv *= u.v / 1.5; if (b.offBk > 0 || b.offSq || b.stuck > (wild ? b.offShut ? 0.3 : 1.2 : 25)) b.dv = clamp(side - b.dodge, -1.6, 1.6); } if (!wild || !botOffKeep(u, b, d)) b.dodge += b.dv * d;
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
 
  else if (flew) { b.air = b.trick = null; b.flip = 0; } if (!b.fly) b.whip *= Math.exp(-d * 9); if (!b.fly && flew && ev && ev.t > 0.15) { b.th = clamp(b.pitch - b.gp, 0, 0.5); b.om = -1.2; if (dist < 60) sfx.thump(clamp(ev.impact / 12, 0.02, 0.6)); }
  // (up the curb and down it again, the same way you do)
  b.cy += (botOffY(u, b, gp) - b.cy) * Math.min(1, d * 18); b.y = b.cy + o.Y - gh; gp.y = b.y; u.y = b.y;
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
  if (playing) { botYours(dt); botCrew(dt); botCops(dt); }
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
