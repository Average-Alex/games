'use strict';
// Wheelie City — people stand up for themselves, and nothing is handed to you.
//  * Everyone on the street has a temperament (rolled when they appear): most are scared and run, some are tough and
//    swing back, a few carry a knife, and a very few a pistol. Hit, rob or carjack the wrong one and it's a fight; a
//    passer-by may step in to help the person you're hurting. A fighter who's had enough runs; one who puts you down
//    stands over you and walks off.
//  * Indoors: a shopkeeper may pull a shotgun from under the counter when you rob the till, and a family may fight
//    for their home (well-off homes sometimes keep a gun).
//  * Carjacking: drivers run, or get out and fight you for it (some armed), or lock the doors and floor it. Parked
//    cars are mostly locked: smash the window (the alarm may go off), then hold E to hotwire it. Someone who reaches
//    the car before it starts drags you back out.
//  * Aircraft need starting (hold E), and at the airfields there's often a pilot or mechanic about, who may come for
//    you, or call it in.

const FIGHT_LINES = {
  start: ['You picked the wrong guy!', 'Oh, you wanna go?!', 'Big mistake!', 'Come on then!', "I'm not scared of you!", 'Let\'s go!'],
  refuse: ['Nah. Not today.', 'You serious? Get lost.', 'Try it.', "I don't think so.", 'Ha! No.'],
  gun: ['Back off! I\'m armed!', 'Wrong person, buddy!', 'Get down!', "Don't move!"],
  knife: ["I'll cut you!", 'Back up!', 'Come closer, I dare you.'],
  hero: ['Hey! Leave them alone!', 'Get off them!', 'Not on my street!', 'Pick on someone your own size!'],
  car: ['GET OUT OF MY CAR!', 'Not my car, pal!', 'You picked the wrong ride!', 'Hands off!'],
  air: ['Hey! Get out of there!', "That's not yours!", 'Security! SECURITY!'],
  win: ['Stay down!', "That's what I thought.", 'Not so tough now!', 'Learn some manners.'],
  quit: ['OK OK! I\'m done!', 'Enough! Enough!', 'Take it easy!', "I'm out!"],
};

// ---------------------------------------------------------------- temperament
function rollTemper(p, w) {
  const r = Math.random(), W = w || [0.56, 0.86, 0.95];           // scared / tough / knife / gun thresholds
  p.temper = r < W[0] ? 'scared' : r < W[1] ? 'tough' : r < W[2] ? 'knife' : 'gun';
  p.fight = null; p.post = null; p.postFor = null; p.keep = false;
  if (p.arms) pedArm(p, null);
}

// what a person on the street carries, in their right hand (made once per person, shown when it comes out)
const FIGHT_MAT = {
  gun: surfaceFor(new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: 0.4, metalness: 0.7 })),
  blade: surfaceFor(new THREE.MeshStandardMaterial({ color: '#e8ecf0', roughness: 0.2, metalness: 0.6, emissive: '#3a3e44' })),
  grip: surfaceFor(new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.7 })),
  wood: surfaceFor(new THREE.MeshStandardMaterial({ color: '#6a3e1e', roughness: 0.6 })),
};
const FIGHT_GEO = {
  slide: new THREE.BoxGeometry(0.03, 0.035, 0.17), grip: new THREE.BoxGeometry(0.028, 0.09, 0.035),
  blade: new THREE.BoxGeometry(0.012, 0.034, 0.2), handle: new THREE.BoxGeometry(0.026, 0.034, 0.1),
};
function pedArm(p, what) {
  const m = p.model; if (!m) return;
  if (!p.arms) {
    if (!what) return;
    const hand = m.root.getObjectByName('hand_r'); if (!hand) return;
    m.root.updateMatrixWorld(true);
    const s = 1 / (hand.getWorldScale(new THREE.Vector3()).x || 1);
    const holder = new THREE.Group(); holder.scale.setScalar(s); holder.position.set(0, 0.08 * s, 0.03 * s); holder.rotation.set(Math.PI / 2, 0, 0); hand.add(holder);
    const gun = new THREE.Group(), knife = new THREE.Group();
    const sl = new THREE.Mesh(FIGHT_GEO.slide, FIGHT_MAT.gun); sl.position.set(0, 0.02, 0.05); gun.add(sl);
    const gr = new THREE.Mesh(FIGHT_GEO.grip, FIGHT_MAT.gun); gr.position.set(0, -0.03, -0.01); gr.rotation.x = 0.25; gun.add(gr);
    const bl = new THREE.Mesh(FIGHT_GEO.blade, FIGHT_MAT.blade); bl.position.set(0, 0.008, 0.15); knife.add(bl);
    knife.add(new THREE.Mesh(FIGHT_GEO.handle, FIGHT_MAT.grip));
    holder.add(gun, knife);
    // (pointed where they face, not along the hand bone, which swings about with the animation)
    sl.onBeforeRender = bl.onBeforeRender = () => aimHeld(holder, hand, p.yaw, 0.12);
    p.arms = { holder, hand, gun, knife };
  }
  p.arms.gun.visible = what === 'gun'; p.arms.knife.visible = what === 'knife';
}

// ---------------------------------------------------------------- street fights
function startFight(p, why) {
  if (!p.on || p.dead) return false;
  if (p.fight) return true;
  const mode = p.temper === 'gun' ? 'gun' : p.temper === 'knife' ? 'knife' : 'fists';
  p.fight = { mode, t: 0, cd: 0.5 + Math.random() * 0.5, shots: 0 };
  p.flee = null; p.idle = 0; p.watch = null; p.post = null; p.robbed = true;
  if (p.calling) { p.calling = false; const i = CALLS.findIndex((q) => q.p === p); if (i >= 0) CALLS.splice(i, 1); }   // (too busy fighting to finish the call)
  pedArm(p, mode === 'fists' ? null : mode);
  const lines = why === 'car' ? FIGHT_LINES.car : why === 'air' ? FIGHT_LINES.air : mode === 'gun' ? FIGHT_LINES.gun : mode === 'knife' ? FIGHT_LINES.knife : why === 'hero' ? FIGHT_LINES.hero : why === 'rob' ? FIGHT_LINES.refuse : FIGHT_LINES.start;
  say(p, pick(Math.random, lines), false);
  if (mode === 'gun') { popup('They pulled a gun!', 'bad'); panic(p.x, p.z, 30); }
  else if (mode === 'knife') popup('They pulled a knife!', 'bad');
  else if (why === 'hero') popup('A passer-by stepped in', 'bad');
  else popup('They fought back', 'bad');
  return true;
}
function endFight(p, flee) {
  p.fight = null;
  if (p.arms && p.temper !== 'gun') pedArm(p, null);                     // (the knife goes away; a gun stays out a while)
  if (!p.on || p.dead) return;
  if (flee) startFlee(p, FOOT.x, FOOT.z, 10);
  else { snapPed(p); p.idle = 3 + Math.random() * 3; p.watch = [FOOT.x, FOOT.z]; }
}
// hit by you (not by a car): do they fight, keep fighting, or run? (false: run, as before)
function pedReacts(p, how) {
  if (how === 'car') return false;
  if (p.fight) {
    if (p.fight.mode !== 'gun' && p.hp < 35) { say(p, pick(Math.random, FIGHT_LINES.quit), false); endFight(p, true); }
    return true;
  }
  const t = p.temper || 'scared', shot = how === 'shot';
  // a gun answers anything; fists and a knife don't take on a gun
  if (t === 'gun' || (!shot && (t === 'tough' || t === 'knife') && p.hp > 40)) { startFight(p, 'hit'); return true; }
  heroNear(p);
  return false;
}
// somebody nearby with a backbone comes to help
function heroNear(victim) {
  if (Math.random() > 0.35) return;
  let best = null, bd = 18;
  for (const q of peds) {
    if (q === victim || !q.on || q.dead || q.fight || q.knock || q.calling || !q.temper || q.temper === 'scared') continue;
    const dd = Math.hypot(q.x - victim.x, q.z - victim.z); if (dd < bd) { bd = dd; best = q; }
  }
  if (best) startFight(best, 'hero');
}
// a hold-up on the street: do they hand it over? (true: no money; they fight or run instead)
function resistRobbery(p) {
  if (p.fight) return true;
  const armed = isGun(FOOT.weapon) ? 2 : FOOT.weapon === 'knife' ? 1 : 0, t = p.temper || 'scared';
  const chance = t === 'gun' ? 0.9 : t === 'knife' ? [0.8, 0.45, 0.15][armed] : t === 'tough' ? [0.7, 0.3, 0.08][armed] : 0;
  if (Math.random() < chance) { startFight(p, 'rob'); reportCrime(p.x, p.z, 0.6, false); return true; }
  // a scared person faced with bare fists may just run for it
  if (t === 'scared' && !armed && Math.random() < 0.35) {
    p.robbed = true; say(p, pick(Math.random, ['No way!', 'Help! HELP!', 'Get away from me!']), false);
    startFlee(p, FOOT.x, FOOT.z, 12); popup('They ran off'); reportCrime(p.x, p.z, 0.6, false);
    return true;
  }
  return false;
}
function fightStep(p, d, dist) {
  const f = p.fight, m = p.model;
  f.t += d; f.cd -= d; p.stagger = Math.max(0, (p.stagger || 0) - d);
  const inCar = !!FOOT.car, inAir = !!FOOT.air;
  const tx = inCar ? FOOT.car.x : inAir ? FOOT.air.x : FOOT.x, tz = inCar ? FOOT.car.z : inAir ? FOOT.air.z : FOOT.z;
  const dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz) || 1, gun = f.mode === 'gun';
  // it's over: you got away, went inside or up, or it's gone on too long
  if (!FOOT.on || FOOT.store || FOOT.roof || L > (gun ? 60 : 40) || f.t > 45 || (inAir && FOOT.air.y > 15)) { endFight(p, false); return; }
  if (FOOT.downT > 0) { say(p, pick(Math.random, FIGHT_LINES.win), false); endFight(p, false); return; }
  if (inCar && Math.abs(DRIVE.v) > 8 && !gun) { f.chase = (f.chase || 0) + d; if (f.chase > 2.5) { say(p, pick(Math.random, ['Come back here!', 'I got your plate!', 'COWARD!']), false); endFight(p, false); return; } }
  const face = Math.atan2(dx, dz), reach = inAir ? 3.4 : inCar ? 1.9 : 1.05;
  let speed = 0, anim = gun ? 'Pistol_Aim_Neutral' : 'Idle_Loop';
  if (gun) { if (L > 16) { speed = 4.6; anim = 'Jog_Fwd_Loop'; } else if (L < 5) { speed = -1.5; anim = 'Walk_Loop'; } }
  else if (L > reach + 2.5) { speed = L > 8 ? 5.6 : 4.2; anim = L > 8 ? 'Sprint_Loop' : 'Jog_Fwd_Loop'; }
  else if (L > reach) { speed = 2.2; anim = 'Walk_Loop'; }
  else if (L < reach - 0.4) { speed = -1.0; anim = 'Walk_Loop'; }
  if (p.stagger > 0) speed *= 0.2;
  if (speed) {
    const dir = speed < 0 ? face + Math.PI : face, sp = Math.abs(speed);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2]) {
      const a = dir + off * (p.side2 || 1), nx = p.x + Math.sin(a) * sp * d, nz = p.z + Math.cos(a) * sp * d;
      if (buildingAt(nx, nz, 0.25) < 0) { p.x = nx; p.z = nz; if (off) p.side2 = Math.sign(off); break; }
    }
  }
  p.yaw = face;
  const busy = m && m.cur && /Punch|Sword|Shoot|Hit/.test(m.cur) && m.actions[m.cur].isRunning();
  if (f.cd <= 0 && p.stagger <= 0) {
    if (gun) {
      if (L < 32 && sightClear(p.x, p.z, tx, tz)) {
        f.cd = 0.9 + Math.random() * 0.8;
        if (m) { m.cur = null; personPlay(m, 'Pistol_Shoot', 0.05); }
        sfx.gun && sfx.gun();
        if (inAir) { FOOT.air.hp -= 3; sfx.metal(0.2); } else if (inCar) { DRIVE.hp -= 4; sfx.metal(0.25); }
        else if (Math.random() < clamp(0.62 - L * 0.025, 0.15, 0.55)) footHurt(9 + Math.random() * 6, 'Shot by a pedestrian');
        if (!f.shots++) panic(p.x, p.z, 45);
        if (Math.random() < 0.12) say(p, pick(Math.random, FIGHT_LINES.gun), false);
      }
    } else if (L < reach + 0.45) {
      f.cd = (f.mode === 'knife' ? 1.1 : 0.85) + Math.random() * 0.5;
      if (m) { m.cur = null; personPlay(m, f.mode === 'knife' ? 'Sword_Attack' : (f.combo = (f.combo || 0) + 1) % 2 ? 'Punch_Cross' : 'Punch_Jab', 0.06, 1.15); }
      sfx.swing && sfx.swing();
      setTimeout(() => {
        if (!p.on || p.dead || !p.fight || FOOT.downT > 0 || state !== 'play') return;
        if (FOOT.car || FOOT.air) {
          // at the door: if it isn't moving yet, they pull you out
          const v = FOOT.car ? Math.abs(DRIVE.v) : Math.hypot(FOOT.air.vx || 0, FOOT.air.vz || 0);
          if (v < 2 && (!FOOT.air || FOOT.air.ground) && Math.random() < 0.45) dragOut(p);
          else { sfx.thump && sfx.thump(0.3); if (FOOT.car) DRIVE.hp -= 1; if (Math.random() < 0.3) say(p, pick(Math.random, ['OPEN THE DOOR!', 'Get out!', 'Out! NOW!']), false); }
          return;
        }
        if (Math.hypot(FOOT.x - p.x, FOOT.z - p.z) < 1.75) { footHurt(f.mode === 'knife' ? 13 + Math.random() * 8 : 5 + Math.random() * 5, f.mode === 'knife' ? 'Stabbed' : 'Punched'); }
      }, 230);
    }
  }
  if (m) {
    if (!busy) personPlay(m, anim, 0.2, anim === 'Sprint_Loop' ? 0.95 : 1);
    m.mixer.update(d);
  }
  const q = roadQuery(p.x, p.z, 10, pedEdge), onWalk = q.e >= 0 && q.d > q.hw && q.d < q.hw + 2.8;
  p.g.position.set(p.x, onWalk ? CURB : 0.03, p.z);
  p.g.rotation.y += wrapPi(p.yaw - p.g.rotation.y) * Math.min(1, d * 10);
  void dist;
}
// pulled out of the driver's seat (or the cockpit) before you got going
function dragOut(p) {
  if (FOOT.car) { DRIVE.v = 0; leaveCar(); popup('Dragged out of the car!', 'bad'); }
  else if (FOOT.air) { const a = FOOT.air; a.vx = a.vz = 0; leaveAir(); popup('Dragged out of the cockpit!', 'bad'); }
  else return;
  say(p, pick(Math.random, ['Get OUT!', 'Not a chance!', 'OUT!']), false);
  footHurt(6, 'Dragged out');
}

// ---------------------------------------------------------------- inside: shopkeepers and families
// a gun for someone indoors (a shotgun if long): part of the room, cleared with it
function roomArm(p, long) {
  const hand = p.model.root.getObjectByName('hand_r'); if (!hand) return;
  const gm = roomMat('#1c1d20', 0.1), wd = roomMat('#5a3a1e', 0.15), g = new THREE.Group();
  const bx = (w, h, dd, x, y, z, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); ROOM.disp.push(me.geometry); me.position.set(x, y, z); g.add(me); return me; };
  const first = long ? bx(0.04, 0.05, 0.62, 0, 0.03, 0.3, gm) : bx(0.03, 0.035, 0.17, 0, 0.02, 0.05, gm);
  if (long) { bx(0.045, 0.07, 0.26, 0, -0.01, -0.12, wd); bx(0.045, 0.045, 0.2, 0, 0.0, 0.28, wd); } else bx(0.028, 0.09, 0.035, 0, -0.03, -0.01, gm);
  p.model.root.updateMatrixWorld(true);
  const s = 1 / (hand.getWorldScale(new THREE.Vector3()).x || 1); g.scale.setScalar(s); g.position.set(0, 0.08 * s, 0.03 * s); g.rotation.set(Math.PI / 2, 0, 0);
  hand.add(g);
  first.onBeforeRender = () => aimHeld(g, hand, p.yaw, 0.12);
}
// robbing the till: the clerk may have had enough (true: no money, a shotgun instead)
function clerkFightsBack(p) {
  if (!p || p.dead || p.shootBack || p.brawl) return false;
  if (Math.random() > 0.22) return false;
  p.shootBack = true; p.cower = false; p.shotBy = 'Shot by the shopkeeper'; roomArm(p, true);
  p.model.cur = null; personPlay(p.model, 'Pistol_Aim_Neutral', 0.1);
  say(p, pick(Math.random, ['Not today!', 'Get out of my store!', "I've been robbed for the last time!", 'Wrong store, punk!']), false);
  popup('The shopkeeper pulled a shotgun from under the counter!', 'bad');
  roomPanic(); roomCrime();
  return true;
}
// breaking into a home: someone may stand their ground (with a fist, or a gun in a well-off home)
function homeDefends() {
  const fam = ROOM.people.filter((p) => p.role === 'family' && !p.dead && !p.kid);
  if (!fam.length) return;
  const p = fam[Math.floor(Math.random() * fam.length)], w = ROOM.wealth ?? 1;
  if (w >= 2 && Math.random() < 0.14) {
    p.shootBack = true; p.cower = false; p.shotBy = 'Shot by the homeowner'; roomArm(p, false);
    say(p, pick(Math.random, ['Get out of my house! I have a gun!', "I'm armed! Leave NOW!", 'Not in my house!']), false);
    popup('The homeowner has a gun!', 'bad');
    return;
  }
  if (Math.random() < (w <= 1 ? 0.3 : 0.2)) {
    p.brawl = true; p.cower = false;
    say(p, pick(Math.random, ['Get out of my house!', 'You picked the wrong house!', 'Not my family!']), false);
    popup('Someone is coming at you', 'bad');
  }
}
// hit indoors: someone tough fights back (true: they're fighting, not cowering)
function roomFightBack(p, how) {
  if (p.brawl || p.shootBack) return true;
  if (p.kid) return false;
  if (how === 'shot' || p.role === 'guard' || p.hp < 45) return false;
  if (!/family|cashier|shopper|resident|customer|staff|bartender|concierge|diner|worker/.test(p.role || '') || Math.random() > 0.35) return false;
  p.brawl = true; p.cower = false; say(p, pick(Math.random, FIGHT_LINES.start), false);
  return true;
}
function roomBrawl(p, d) {
  const m = p.model, dx = FOOT.x - p.x, dz = FOOT.z - p.z, L = Math.hypot(dx, dz) || 1;
  p.brawlCd = (p.brawlCd ?? 0.8) - d;
  if (p.g.position.y !== STORE_Y) p.g.position.y = STORE_Y;
  if (FOOT.downT > 0) { p.brawl = false; p.cower = false; say(p, pick(Math.random, FIGHT_LINES.win), false); return; }
  if (p.hp < 30) { p.brawl = false; p.cower = true; say(p, pick(Math.random, FIGHT_LINES.quit), false); return; }
  const face = Math.atan2(dx, dz); p.yaw += wrapPi(face - p.yaw) * Math.min(1, d * 8); p.g.rotation.y = p.yaw;
  const busy = m.cur && /Punch|Hit|Death/.test(m.cur) && m.actions[m.cur].isRunning();
  if (L > 1.15) {
    const sp = L > 3 ? 3.8 : 1.8;
    for (const off of [0, 0.7, -0.7, 1.4, -1.4]) {
      const a = face + off, nx = p.x + Math.sin(a) * sp * d, nz = p.z + Math.cos(a) * sp * d;
      if (!roomBlockedAt(nx, nz)) { p.x = nx; p.z = nz; p.g.position.x = nx; p.g.position.z = nz; break; }
    }
    if (!busy) personPlay(m, L > 3 ? 'Jog_Fwd_Loop' : 'Walk_Loop', 0.2);
  } else if (p.brawlCd <= 0) {
    p.brawlCd = 0.95 + Math.random() * 0.5;
    m.cur = null; personPlay(m, (p.combo = (p.combo || 0) + 1) % 2 ? 'Punch_Cross' : 'Punch_Jab', 0.06, 1.15); sfx.swing && sfx.swing();
    setTimeout(() => { if (p.brawl && !p.dead && FOOT.store && FOOT.downT <= 0 && Math.hypot(FOOT.x - p.x, FOOT.z - p.z) < 1.7) footHurt(5 + Math.random() * 5, 'Punched'); }, 230);
  } else if (!busy) personPlay(m, 'Idle_Loop', 0.2);
}

// ---------------------------------------------------------------- carjacking
// a person to put somewhere: a free one, or (all out on the streets) whoever is farthest from you and not busy
function freePed() {
  const p = peds.find((q) => !q.on && !q.kid); if (p) return p;
  let best = null, bd = 60;
  for (const q of peds) { if (q.kid || q.child || q.dead || q.fight || q.calling || q.post || q === (typeof JOB !== 'undefined' && JOB.ped)) continue; const d = Math.hypot(q.x - FOOT.x, q.z - FOOT.z); if (d > bd) { bd = d; best = q; } }
  if (best) { best.on = false; best.g.visible = false; best.flee = null; best.knock = null; }
  return best;
}
function spawnDriver(u) {
  const p = freePed(); if (!p) return null;
  rollTemper(p);
  const lx = Math.cos(u.yaw), lz = -Math.sin(u.yaw);             // the car's left (driver's side)
  Object.assign(p, { on: true, dead: false, knock: null, hp: 100, robbed: true, e: -1, off: 0, dir: 1, v: 1.2, s: 0, side: 1, dodge: 0, idle: 0, flee: null, calling: false, stagger: 0, hits: 0, bleedT: 0 });
  p.g.visible = true; p.x = u.x + lx * 1.4; p.z = u.z + lz * 1.4; p.yaw = Math.atan2(lx, lz); p.g.position.set(p.x, 0.03, p.z);
  return p;
}
// pulling up at a driver's door (true: you don't get the car, not yet)
function carjackResist(u) {
  if (u.kind !== 'car' || u.parked || u.own) return false;
  const r = Math.random();
  if (r < 0.14) {
    // central locking and a heavy right foot
    u.lockedT = performance.now() + 45000; u.drv = Math.max(u.drv || 1, 1.5); u.hitT = 0; u.v = Math.max(u.v, 5);
    sfx.horn(u); say(u, pick(Math.random, ['NOPE!', 'Not today!', 'Get away from my car!', 'Are you crazy?!']), true);
    popup('They locked the doors and floored it', 'bad'); reportCrime(u.x, u.z, 0.5, false, { outside: true });
    return true;
  }
  if (r < 0.46) {
    // out of the car and at you
    const p = spawnDriver(u); if (!p) return false;
    p.temper = r < 0.37 ? 'tough' : r < 0.42 ? 'knife' : 'gun';
    u.v = 0; u.parked = true; u.keysIn = true;
    startFight(p, 'car');
    reportCrime(u.x, u.z, 0.8, false, { outside: true });
    return true;
  }
  return false;
}
// a parked car's lot in life: locked or not, keys left in it, an alarm (the same every time you walk up to it)
function parkedState(pc) {
  if (!pc.lock) pc.lock = { locked: airHash(pc.x, pc.z, 11) < 0.72, keys: airHash(pc.x, pc.z, 12) < 0.08, alarm: airHash(pc.x, pc.z, 13) < 0.6 };
  return pc.lock;
}
function carPrompt(car) {
  if (car.mapCar) return parkedState(car.mapCar).locked ? 'Locked: smash the window' : 'Try the door';
  if (car.lockedCar) return 'Locked: smash the window';
  if (car.parked) return 'Get in';
  return car.kind === 'cop' ? 'Steal the police car' : 'Hijack';
}
// F at a car: parked ones are handled here (true); traffic goes to takeCar
function tryCarDoor(car) {
  if (!car.mapCar && car.lockedCar) {
    FOOT.yaw = Math.atan2(car.x - FOOT.x, car.z - FOOT.z);
    FOOT.busy = { t: 0, T: 1.0, label: 'Smashing the window', x: car.x, z: car.z, hit: 0.45, onHit: () => { sfx.glass && sfx.glass(0.7); sfx.thump && sfx.thump(0.4); }, done: () => { car.lockedCar = false; car.alarmT = 18; reportCrime(car.x, car.z, 0.8, true, { outside: true }); popup('The car alarm is going off!', 'cop'); takeCar(car); popup('Hold E to hotwire it', ''); } };
    busyAnim('Punch_Cross');
    return true;
  }
  if (!car.mapCar) return false;
  const pc = car.mapCar, st = parkedState(pc);
  const done = () => {
    if (!parkedCars.includes(pc)) return;
    const u = realizeParked(pc);
    u.needsWire = !st.keys; u.wireT = 0; u.wireNeed = 3 + Math.random() * 2;
    if (st.locked && st.alarm) { u.alarmT = 16; u.alarmK = 0; reportCrime(u.x, u.z, 0.8, true, { outside: true }); popup('The car alarm is going off!', 'cop'); }
    takeCar(u);
    if (st.keys) popup('The keys were in it!', 'good'); else popup('Hold E to hotwire it', '');
  };
  if (st.locked) {
    FOOT.yaw = Math.atan2(pc.x - FOOT.x, pc.z - FOOT.z);
    FOOT.busy = { t: 0, T: 1.0, label: 'Smashing the window', x: pc.x, z: pc.z, hit: 0.45, onHit: () => { sfx.glass && sfx.glass(0.7); sfx.thump && sfx.thump(0.4); }, done };
    busyAnim('Punch_Cross');
    return true;
  }
  done();
  return true;
}
// you, busy with something that takes a moment (smashing a window): no walking about meanwhile
function fightFootStep(d) {
  const F = FOOT, b = F.busy; if (!b) return false;
  b.t += d; F.v = 0;
  if (b.hit != null && b.t >= b.hit && !b.hitDone) { b.hitDone = true; b.onHit && b.onHit(); }
  F.fig.mixer.update(d);
  if (b.t >= b.T) { F.busy = null; b.done(); }
  return true;
}
// in the driver's seat of a car with no keys: hold E to hotwire
function hotwireStep(u, d) {
  if (!u.needsWire) return;
  u.wireNeed = u.wireNeed || 4;
  if (keys.has('KeyE')) {
    u.wireT = (u.wireT || 0) + d; u.crankT = (u.crankT || 0) - d;
    if (u.crankT <= 0) { u.crankT = 0.45; sfx.crank && sfx.crank(false); if (Math.random() < 0.5) spawnSparks(u.x + Math.cos(u.yaw) * 0.3, 0.7, u.z - Math.sin(u.yaw) * 0.3, 0, 0, 3); }
    if (u.wireT >= u.wireNeed) { u.needsWire = false; u.alarmT = 0; sfx.crank && sfx.crank(true); popup('Hotwired: the engine is running', 'good'); }
  }
}

// ---------------------------------------------------------------- aircraft: starting up, and the people round them
function airStartStep(a, d) {
  if (keys.has('KeyE')) {
    a.startT = (a.startT || 0) + d; a.crankT = (a.crankT || 0) - d;
    if (a.crankT <= 0) { a.crankT = 0.5; sfx.crank && sfx.crank(false); }
    a.spin = Math.min(0.25, a.startT * 0.06);                          // (the blades or prop start to turn over)
    if (a.startT >= (a.kind === 'heli' ? 3.2 : a.jet ? 5 : 3.8)) { a.needsStart = false; a.started = true; sfx.crank && sfx.crank(true); popup(a.kind === 'heli' ? 'Turbine lit: let the rotor wind up' : 'Engine running', 'good'); }
  } else a.spin = Math.max(0, (a.spin || 0) - d * 0.05);
}
// a pilot or mechanic by the aircraft at an airfield or heliport (not on the roofs)
function airCrew() {
  if (!FOOT.on || FOOT.store) return;
  for (const r of AIRCRAFT) {
    if (r.crew !== undefined || r.own || r.roof !== undefined || r === FOOT.air) continue;
    const dd = Math.hypot(r.x - FOOT.x, r.z - FOOT.z);
    if (dd > 75 || dd < 25) continue;
    r.crew = Math.random() < 0.6;
    if (!r.crew) continue;
    const p = freePed(); if (!p) { r.crew = undefined; return; }
    rollTemper(p, [0.4, 0.78, 0.84]);                                // (more of them tough, and airport security carries)
    const side = r.kind === 'plane' ? 4.2 : 3.6, a = r.yaw + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
    const x = r.x + Math.sin(a) * side, z = r.z + Math.cos(a) * side;
    if (buildingAt(x, z, 0.3) >= 0) continue;
    Object.assign(p, { on: true, dead: false, knock: null, hp: 100, robbed: true, e: -1, off: 0, dir: 1, v: 1.2, s: 0, side: 1, dodge: 0, idle: 0, flee: null, calling: false, stagger: 0, hits: 0, bleedT: 0, x, z });
    p.post = { x, z, yaw: Math.atan2(r.x - x, r.z - z), anim: Math.random() < 0.5 ? 'Interact' : 'Idle_Talking_Loop' }; p.postFor = r;
    p.g.visible = true; p.g.position.set(x, 0.03, z);
  }
}
function postStep(p, d, dist) {
  const P = p.post, m = p.model;
  p.x = P.x; p.z = P.z; p.yaw = P.yaw;
  p.g.position.set(p.x, 0.03, p.z); p.g.rotation.y += wrapPi(p.yaw - p.g.rotation.y) * Math.min(1, d * 6);
  if (m) { personPlay(m, P.anim, 0.4); p.animT = (p.animT || 0) + d; if (dist < 70 || p.animT > 0.1) { m.mixer.update(p.animT); p.animT = 0; } }
}
// you climbed into their aircraft
function crewReact(rec) {
  for (const p of peds) {
    if (!p.on || p.dead || p.postFor !== rec) continue;
    p.post = null; p.postFor = null;
    if (p.temper === 'scared') {
      say(p, pick(Math.random, ["Hey! That's not yours!", 'Security! Someone is stealing a plane!', "I'm calling the police!"]), false);
      startFlee(p, rec.x, rec.z, 8);
      if (!p.calling) { p.calling = true; CALLS.push({ p, x: rec.x, z: rec.z, amount: 1.6, t: 5 + Math.random() * 3 }); popup('The crew is calling it in: stop them, or get airborne', 'cop'); }
    } else startFight(p, 'air');
  }
}

// ---------------------------------------------------------------- once a frame
function fightFrame(dt) {
  // car alarms: wailing until the car's started, or they give up
  for (const u of units) {
    if (!(u.alarmT > 0)) continue;
    u.alarmT -= dt; u.alarmCd = (u.alarmCd || 0) - dt;
    if (u.alarmCd <= 0) { u.alarmCd = 0.5; sfx.alarm && sfx.alarm(u, u.alarmK = (u.alarmK || 0) + 1); }
  }
  if (typeof AIRCRAFT !== 'undefined') airCrew();
}
