'use strict';
// People notice you. Stand in someone's face and they turn, ask what you want, back away, and in the end walk off, swing
// at you or call the police. Go behind a counter or into a kitchen and the staff tell you to get out, louder each time,
// then ring the police. Stare, follow someone down the street, sprint round a shop or take a gun out, and they say so.
const REACT_LINES = {
  close: ['Can I help you?', 'Uh… hi?', 'Do I know you?', 'You need something?', 'Um, personal space?'],
  closer: ['Back up, man.', "Dude, you're really close.", 'Okay, step back please.', "What's your problem?", 'Seriously, back off.'],
  last: ['Get away from me!', "That's it, I'm leaving.", 'Leave me alone!', "You're creeping me out!"],
  stare: ['What are you looking at?', 'Why is that guy staring at me?', 'Take a picture, it lasts longer.', 'Is there something on my face?'],
  follow: ['Are you following me?', 'Hey, stop following me.', 'Why are you still behind me?'],
  back: ["Hey, you can't be back here.", 'Whoa, staff only back here.', 'Excuse me, customers stay on that side.', 'Hey, you need to go back round the front.'],
  back2: ['I said get out from behind there!', 'Out! Now!', "Don't touch anything back here!", "I'm serious, get out of here!"],
  back3: ["That's it, I'm calling the cops.", "You had your chance, I'm calling the police."],
  cook: ['Hey! Get out of my kitchen!', "What are you doing in the kitchen?", "You can't be in the kitchen, it's not safe!"],
  thanks: ['Thank you.', "Yeah, that's better.", 'Jesus, some people.'],
  crowd: ['Is he supposed to be back there?', 'What is that guy doing?', 'Does he even work here?'],
  run: ['Hey, no running in here!', 'Slow down, man!', 'Whoa, careful!'],
  gun: ["Is that a gun?", "Oh my god, he's got a gun!", 'Easy, easy, put that away!'],
};
const RX = { said: 0, run: 0, gun: 0, back: 0, backN: 0, warned: false };
const rxStaff = /cashier|cook|teller|dealer|pharmacist|concierge|staff|bartender/;
function rxSay(p, k, gap = 1.6) { const t = performance.now() / 1000; if (t - RX.said < gap) return false; RX.said = t; say(p, pick(Math.random, REACT_LINES[k]), false); return true; }
const rxCalm = (p) => !p.dead && !p.cower && !p.shootBack && !p.brawl && !p.gone;
// where the staff's side of the counter is: near one of them, nothing solid between you, and the counter in front of them
function behindCounter() {
  if (ROOM.kind === 'home' || ROOM.kind === 'myhome') return null; let best = null, bd = 3.4;
  for (const p of ROOM.people) {
    if (!rxStaff.test(p.role || '') || p.dead) continue; if (!p.home) { p.home = { x: p.x, z: p.z, yaw: p.yaw }; }
    const h = p.home; if (h.walled === undefined) { h.walled = false; for (let s = 0.5; s <= 1.5; s += 0.2) if (rxSolid(h.x + Math.sin(h.yaw) * s, h.z + Math.cos(h.yaw) * s)) h.walled = true; }
    if (!h.walled && p.role !== 'cook') continue; const L = Math.hypot(FOOT.x - h.x, FOOT.z - h.z); if (L > bd) continue;
    let clear = true; for (let s = 0.25; s < L; s += 0.2) if (rxSolid(h.x + (FOOT.x - h.x) * s / L, h.z + (FOOT.z - h.z) * s / L)) { clear = false; break; }
    if (clear) { best = p; bd = L; }
  }
  return best;
}
const rxSolid = (x, z) => ROOM.solids.some((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1);
function rxTurn(p, yaw, d, k = 6) { p.yaw += wrapPi(yaw - p.yaw) * Math.min(1, d * k); p.g.rotation.y = p.yaw; }
// once a frame indoors, for the room as a whole
function roomNotice(d) {
  if (FOOT.downT > 0 || ROOM.shut || ROOM.kind === 'cab' || ROOM.kind === 'myhome' || ROOM.kind === 'base' || ROOM.alarm || ROOM.called > 0 || ROOM.reported) { RX.who = null; return; }
  if (RX.visit !== ROOM.visit) Object.assign(RX, { visit: ROOM.visit, back: 0, backN: 0, run: 0, gun: 0, who: null });
  const calm = ROOM.people.filter((p) => rxCalm(p) && !p.kid);
  // behind the counter
  const w = behindCounter(); RX.who = w && rxCalm(w) ? w : null;
  if (RX.who) {
    RX.back += d; const step = [0.35, 3.4, 6.6][RX.backN];
    if (step !== undefined && RX.back > step) {
      const n = RX.backN++; RX.said = 0; rxSay(w, n === 0 ? (w.role === 'cook' ? 'cook' : 'back') : n === 1 ? 'back2' : 'back3'); w.rxPoint = 1.2;
      if (n === 1) { const o = calm.find((p) => p !== w && !rxStaff.test(p.role || '') && Math.hypot(p.x - FOOT.x, p.z - FOOT.z) < 8); if (o) { o.rxLook = 4; setTimeout(() => ROOM.visit === RX.visit && rxCalm(o) && rxSay(o, 'crowd', 0), 1700); } }
      if (n === 2) { const g = ROOM.people.find((p) => p.role === 'guard' && !p.dead); if (g) { say(g, 'Freeze!', false); } setTimeout(() => ROOM.visit === RX.visit && roomCrime(), 1200); }
    }
  } else if (RX.back > 0) { if (RX.backN > 0 && RX.back > 1 && !w) { const s = calm.find((p) => rxStaff.test(p.role || '')); if (s && RX.backN < 3) rxSay(s, 'thanks'); RX.back = 0.36; RX.backN = Math.min(RX.backN, 1); } RX.back = Math.max(0, RX.back - d * 0.05); if (RX.back < 0.3) RX.backN = 0; }
  // sprinting about, a gun out
  if (FOOT.v > 5 && ROOM.kind !== 'stairs' && ROOM.kind !== 'hall') { RX.run += d; if (RX.run > 1.3) { RX.run = -9; const p = rxNearest(calm, 7); if (p) { p.rxLook = 2.5; rxSay(p, 'run'); } } }
  if (isGun(FOOT.weapon)) { RX.gun += d; if (RX.gun > 0.8 && calm.length) { RX.gun = -1e9; const p = rxNearest(calm, 9); if (p) { rxSay(p, 'gun', 0); setTimeout(() => { if (ROOM.visit === RX.visit && isGun(FOOT.weapon)) { roomPanic(); roomCrime(); } }, 1800); } } } else RX.gun = Math.max(0, RX.gun);
}
function rxNearest(L, r) { let b = null, bd = r; for (const p of L) { const q = Math.hypot(p.x - FOOT.x, p.z - FOOT.z); if (q < bd) { bd = q; b = p; } } return b; }
// one person indoors: true while they're dealing with you (they stand, turn and step back themselves)
function roomReact(p, d) {
  if (!rxCalm(p) || p.kid || FOOT.downT > 0 || (p.role === 'guard' && ROOM.alarm)) { p.near = 0; return false; }
  const m = p.model, dx = FOOT.x - p.x, dz = FOOT.z - p.z, L = Math.hypot(dx, dz), seated = (p.yaw0 ??= p.yaw, p.g.position.y !== STORE_Y || /Sit|Dance/.test(p.idleAnim || '')), to = Math.atan2(dx, dz); p.near = p.near || 0;
  // walking off, having had enough
  if (p.leave > 0) { p.leave -= d; return rxStep(p, d, to + Math.PI, 1.9, true) || (p.leave = 0, false); }
  let see = L < 1.25 && Math.cos(wrapPi(FOOT.yaw - Math.atan2(-dx, -dz))) > 0.4; if (see && L > 0.7) for (let s = 0.2; s < L; s += 0.15) if (rxSolid(p.x + dx * s / L, p.z + dz * s / L)) { see = false; break; }
  if (p.calm && ROOM.shut) see = see && p.near < 6;          // (in a lift there's nowhere to go)
  // (at the counter to buy something is where you're meant to stand)
  if (rxStaff.test(p.role || '')) see = see && !RX.who && L < 0.8;
  p.near = see ? p.near + d : Math.max(0, p.near - d * 0.6); if (p.near <= 0) p.nearN = 0;
  // staring at them from a few steps off
  if (!see && L < 3.6 && FOOT.v < 0.2 && !rxStaff.test(p.role || '') && Math.cos(wrapPi(FOOT.yaw - Math.atan2(-dx, -dz))) > 0.985) { p.stare = (p.stare || 0) + d; if (p.stare > 5) { p.stare = -14; if (rxSay(p, 'stare')) p.rxLook = 3; } }
  const step = [0.9, 3.4, 6.4][p.nearN || 0];
  if (see && step !== undefined && p.near > step) {
    const n = p.nearN = (p.nearN || 0) + 1; RX.said = 0; rxSay(p, n === 1 ? 'close' : n === 2 ? 'closer' : 'last'); p.rxLook = 3;
    if (n === 2 && !seated) p.stepBack = 0.55;
    if (n === 3 && !seated && !(p.calm && ROOM.shut)) { if (Math.random() < 0.3 && p.hp >= 45 && !/guard|concierge/.test(p.role || '')) { p.brawl = true; return true; } p.leave = 3; p.near = 0; }
  }
  if (p.stepBack > 0 && !seated) { p.stepBack -= d; rxTurn(p, to, d); if (rxStep(p, d, to + Math.PI, 0.9, false)) return true; }
  if (p.rxLook > 0 || RX.who === p) {
    p.rxLook = (p.rxLook || 0) - d; if (seated) return false; rxTurn(p, to, d); p.turned = true;
    if (p.rxPoint > 0) { p.rxPoint -= d; personPlay(m, 'Interact', 0.2); } else personPlay(m, m.folk && m.folk.talk > 0 ? 'Idle_Talking_Loop' : 'Idle_Loop', 0.3);
    return true;
  }
  if (p.turned && !p.wander) { const y = (p.home && p.home.yaw) ?? p.yaw0 ?? p.yaw; rxTurn(p, y, d, 3); if (Math.abs(wrapPi(y - p.yaw)) < 0.05) p.turned = false; }
  return false;
}
function rxStep(p, d, yaw, sp, face) {
  for (const o of [0, 0.7, -0.7, 1.4, -1.4]) {
    const a = yaw + o, x = p.x + Math.sin(a) * sp * d, z = p.z + Math.cos(a) * sp * d, ax = p.x + Math.sin(a) * 0.35, az = p.z + Math.cos(a) * 0.35;
    if (roomBlockedAt(ax, az) || ROOM.people.some((q) => q !== p && !q.dead && Math.hypot(q.x - ax, q.z - az) < 0.4)) continue;
    p.x = x; p.z = z; p.g.position.x = x; p.g.position.z = z; if (face) rxTurn(p, a, d, 7); personPlay(p.model, 'Walk_Loop', 0.2, face ? sp / 1.3 : -sp / 1.3); return true;
  }
  return false;
}
// on the street: in their face, or behind them block after block
function streetReact(d) {
  if (!FOOT.on || FOOT.store || FOOT.car || FOOT.air || FOOT.downT > 0 || FOOT.y > 2) return; const fx = Math.sin(FOOT.yaw), fz = Math.cos(FOOT.yaw);
  for (const p of peds) {
    if (!p.on || p.dead || p.flee || p.fight || p.knock || p.post || p.kid || p.robbed || p.calling) { p.near = 0; continue; }
    const dx = p.x - FOOT.x, dz = p.z - FOOT.z, L = Math.hypot(dx, dz); if (L > 9) { p.near = p.tail = 0; continue; }
    const at = L > 0.01 ? (dx * fx + dz * fz) / L : 1, see = L < 1.35 && at > 0.5 && FOOT.v < 4; p.near = see ? (p.near || 0) + d : Math.max(0, (p.near || 0) - d * 0.5); if (p.near <= 0) p.nearN = 0;
    const step = [0.7, 3.2, 6][p.nearN || 0];
    if (see && p.nearN) { p.idle = Math.max(p.idle, 0.7); p.watch = [FOOT.x, FOOT.z]; }
    if (see && step !== undefined && p.near > step) {
      const n = p.nearN = (p.nearN || 0) + 1; RX.said = 0; rxSay(p, n === 1 ? 'close' : n === 2 ? 'closer' : 'last'); p.idle = Math.max(p.idle, 1.6); p.watch = [FOOT.x, FOOT.z];
      if (n === 2) { const x = p.x + dx / L * 0.5, z = p.z + dz / L * 0.5; if (buildingAt(x, z, 0.3) < 0) p.shove = { x: dx / L, z: dz / L, t: 0.45 }; }
      if (n === 3) { p.near = 0; if (typeof startFight === 'function' && Math.random() < 0.3) startFight(p, 'close'); else startFlee(p, FOOT.x, FOOT.z, 3.5); }
    }
    if (p.shove) { const k = p.shove; k.t -= d; p.jx = (p.jx || 0) + k.x * d * 1.1; p.jz = (p.jz || 0) + k.z * d * 1.1; if (k.t <= 0) p.shove = null; }
    // (their back to you, going the way you're going, for a good while)
    const tail = L > 1.35 && L < 6 && at > 0.85 && FOOT.v > 0.6 && FOOT.v < 4 && p.idle <= 0 && Math.cos(wrapPi(p.yaw - FOOT.yaw)) > 0.8; p.tail = tail ? (p.tail || 0) + d : Math.max(0, (p.tail || 0) - d * 0.3);
    if (p.tail > 9 && !p.tailN) { p.tailN = 1; p.tail = 3; rxSay(p, 'follow'); p.idle = 1.5; p.watch = [FOOT.x, FOOT.z]; } else if (p.tail > 9 && p.tailN === 1) { p.tailN = 2; rxSay(p, 'last'); startFlee(p, FOOT.x, FOOT.z, 6); }
  }
}
