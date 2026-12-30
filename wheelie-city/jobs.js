'use strict';
// Wheelie City — honest(ish) work, from the Jobs app on your phone (T). The GPS takes you to each stop.
//   Food delivery: collect an order from a real restaurant near you and take it to someone's home. On the bike, in a
//     car or on foot. Paid by distance; tipped for speed. Crash on the way and the food's a mess (no tip).
//   Taxi: needs a car. Pull up next to your fare (they're waving), stop, and drive them across town. They notice
//     speeding and dents, and get out if the police are after you.
//   Chop shop: in a car that isn't yours? A garage across town pays cash for it, no questions asked, as long as you
//     haven't brought the police with you.

const JOB = { on: false, kind: '', title: '', stage: '', pay: 0, tip: 0, t: 0, limit: 0, pick: null, drop: null, ped: null, note: '' };
const JOB_STATS = store.get('wc-jobs', { done: 0, earned: 0 });
const CHOP_PRICE = { hatch: 1200, sedan: 1800, suv: 2600, pickup: 2200, van: 1500, muscle: 7000, truck: 2800, bus: 3500, lux: 9000, coupe: 15000, super: 30000 };

const jobHud = document.createElement('div'); jobHud.id = 'jobHud'; jobHud.hidden = true;
(document.querySelector('#stage') || document.body).append(jobHud);
{ const st = document.createElement('style'); st.textContent = `
  #jobHud { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); z-index: 6; min-width: 240px; padding: 7px 14px; border-radius: 8px; background: rgba(12,14,20,.72); color: #f3efe7; font: 600 14px/1.35 system-ui, sans-serif; text-align: center; pointer-events: none; text-shadow: 0 1px 2px #000; }
  #jobHud b { color: #ffd24a; } #jobHud small { display: block; font-weight: 400; opacity: .8; } #jobHud .late { color: #ff6a5a; }`;
  document.head.appendChild(st); }

// a point on the curb of the nearest street to (x, z)
function curbPoint(x, z, maxD = 80) {
  const q = roadQuery(x, z, maxD, drivable); if (q.e < 0) return null;
  edgePoint(q.e, q.s, EP);
  const nx = -EP.tz, nz = EP.tx, side = Math.sign((x - EP.x) * nx + (z - EP.z) * nz) || 1, off = MAP.eHW[q.e] - 0.8;
  return { x: EP.x + nx * off * side, z: EP.z + nz * off * side, wx: EP.x + nx * (MAP.eHW[q.e] + 1.2) * side, wz: EP.z + nz * (MAP.eHW[q.e] + 1.2) * side, e: q.e };
}
// somewhere on a street between lo and hi metres from (x, z)
function streetPointAround(x, z, lo, hi) {
  for (let k = 0; k < 30; k++) {
    const a = Math.random() * TAU, d = lo + Math.random() * (hi - lo), c = curbPoint(x + Math.sin(a) * d, z + Math.cos(a) * d, 60);
    if (c && !RC[MAP.eCls[c.e]].hwy && Math.hypot(c.x - x, c.z - z) > lo * 0.7) return c;
  }
  return null;
}
// a home to deliver to: a house or apartment building lo..hi metres from (x, z), at the curb in front of it
function homeAround(x, z, lo, hi) {
  const m = MAP;
  for (let k = 0; k < 400; k++) {
    const bi = Math.floor(Math.random() * m.bH.length), kind = m.bKind[bi];
    if (kind !== 1 && kind !== 2) continue;
    const bb = bi * 4, cx = (m.bBox[bb] + m.bBox[bb + 2]) / 2, cz = (m.bBox[bb + 1] + m.bBox[bb + 3]) / 2, d = Math.hypot(cx - x, cz - z);
    if (d < lo || d > hi) continue;
    const c = curbPoint(cx, cz, 50); if (!c) continue;
    const bnm = m.bName[bi] ? m.names[m.bName[bi]] : '';
    c.name = bnm || destName(c.x, c.z); return c;
  }
  const c = streetPointAround(x, z, lo, hi); if (c) c.name = destName(c.x, c.z);
  return c;
}
function jobGo(p, name) {
  if (!setDestination(p.x, p.z, name)) return false;
  route.dest.onArrive = jobArrive;
  return true;
}

// ---------------------------------------------------------------- the app
function jobsApp() {
  phoneScreen('Jobs', `${JOB_STATS.done} job${JOB_STATS.done === 1 ? '' : 's'} done · ${money(JOB_STATS.earned)} earned`);
  if (JOB.on) {
    storeMenu.insertAdjacentHTML('beforeend', `<p><b>Now:</b> ${JOB.title} · ${JOB.note || JOB.stage}</p>`);
    phoneBtn('Quit this job', '', { cls: 'rob', fn: () => { endJob(false, 'You quit'); jobsApp(); } });
  }
  const inCar = !!FOOT.car, stolen = inCar && !FOOT.car.own;
  phoneBtn(ic('food') + 'Food delivery', JOB.on ? '' : 'Start', { sub: 'A real restaurant near you to someone\'s door · by bike, car or on foot · tips for speed', dis: JOB.on, fn: startDelivery });
  phoneBtn(ic('taxi') + 'Taxi fares', JOB.on ? '' : inCar ? 'Start' : 'need a car', { sub: 'Pick up, drive them across town · drive nicely: speeding and dents cost you the tip', dis: JOB.on || !inCar, fn: startTaxi });
  phoneBtn(ic('wrench') + 'Chop shop', JOB.on ? '' : stolen ? 'Start' : 'need a stolen car', { sub: stolen ? `They'll pay about ${money(chopValue(FOOT.car))} for this one · lose the cops first` : 'Steal a car, drive it in, get paid in cash (better cars pay more)', dis: JOB.on || !stolen || FOOT.car.kind === 'cop', fn: startChop });
  storeMenu.insertAdjacentHTML('beforeend', '<h3 style="margin-top:14px">With a friend</h3>'); duoRows();          // (online.js)
}
function chopValue(u) { return Math.round((CHOP_PRICE[u.T.type] || 1500) * clamp((DRIVE.hp ?? 100) / 100, 0.2, 1) / 10) * 10; }

// ---------------------------------------------------------------- food delivery
function startDelivery() {
  const m = MAP, eats = [];
  for (const s of m.shops) { if (!/^(restaurant|fast_food|cafe|food_court|ice_cream|bakery|pizza|deli)$/.test(s[1])) continue; const d = Math.hypot(s[2] - S.x, s[3] - S.z); if (d > 120 && d < 1000) eats.push([s, d]); }
  let pk = null, name = '';
  if (eats.length) { const [s] = eats[Math.floor(Math.random() * eats.length)]; pk = curbPoint(s[2], s[3], 60); name = s[0]; }
  if (!pk) { pk = streetPointAround(S.x, S.z, 200, 800); name = 'Burger Spot'; }
  const drop = pk && homeAround(pk.x, pk.z, 450, 1800);
  if (!pk || !drop) { popup('No orders right now: try somewhere busier', 'bad'); return; }
  Object.assign(JOB, { on: true, kind: 'food', title: 'Food delivery', stage: 'pickup', pick: pk, drop, shop: name, pay: 0, tip: 0, t: 0, limit: 0, spilt: false, note: `Collect from ${name}` });
  closeStoreMenu();
  jobGo(pk, `Pick up · ${name}`);
  popup(`Order up at ${name}`, 'good');
}
// ---------------------------------------------------------------- taxi
function startTaxi() {
  if (!FOOT.car) { popup('You need a car'); return; }
  const pk = streetPointAround(S.x, S.z, 140, 480);
  if (!pk) { popup('No fares round here', 'bad'); return; }
  // your fare, at the curb, waving you down
  const p = freePed(); if (!p) { popup('No fares round here', 'bad'); return; }
  rollTemper(p, [0.85, 0.97, 0.99]);
  Object.assign(p, { on: true, dead: false, knock: null, hp: 100, robbed: true, e: -1, off: 0, dir: 1, v: 1.2, s: 0, side: 1, dodge: 0, idle: 0, flee: null, calling: false, stagger: 0, hits: 0, bleedT: 0, x: pk.wx, z: pk.wz });
  p.post = { x: pk.wx, z: pk.wz, yaw: Math.atan2(pk.x - pk.wx, pk.z - pk.wz), anim: 'Interact' }; p.keep = true;   // (stays put however far away you are)
  p.g.visible = true; p.g.position.set(p.x, CURB, p.z);
  Object.assign(JOB, { on: true, kind: 'taxi', title: 'Taxi', stage: 'pickup', pick: pk, drop: null, ped: p, pay: 0, tip: 0, t: 0, limit: 0, note: 'Pick up your fare (they\'re waving)' });
  closeStoreMenu();
  jobGo(pk, 'Your fare');
  popup('A fare is waiting: pull up next to them and stop', 'good');
}
// ---------------------------------------------------------------- chop shop
function startChop() {
  const u = FOOT.car; if (!u || u.own) return;
  let best = null;
  for (const s of MAP.shops) { if (!/^(car_repair|tyres|car_parts|car)$/.test(s[1])) continue; const d = Math.hypot(s[2] - S.x, s[3] - S.z); if (d > 500 && d < 3500 && (!best || Math.abs(d - 1400) < Math.abs(best[1] - 1400))) best = [s, d]; }
  let p = best && curbPoint(best[0][2], best[0][3], 60), name = best ? best[0][0] : '';
  if (!p) { p = streetPointAround(S.x, S.z, 800, 2000); name = 'a back-street garage'; }
  if (!p) { popup('No chop shop answers', 'bad'); return; }
  Object.assign(JOB, { on: true, kind: 'chop', title: 'Chop shop', stage: 'drop', drop: p, car: u, pay: 0, tip: 0, t: 0, limit: 0, note: `Deliver the car to ${name}` });
  closeStoreMenu();
  jobGo(p, `Chop shop · ${name}`);
  popup(`${name} will take it off your hands`, 'good');
}

// ---------------------------------------------------------------- getting there
const jobSpeed = () => (FOOT.car ? Math.abs(DRIVE.v) : FOOT.on ? FOOT.v : S.v);
// the GPS says you've arrived (false: not yet, keep the route)
function jobArrive() {
  if (!JOB.on) return true;
  if (jobSpeed() > 3.5) { JOB.note = 'Stop here'; return false; }
  if (JOB.kind === 'food') {
    if (JOB.stage === 'pickup') {
      sfx.ding && sfx.ding();
      const d = Math.hypot(JOB.drop.x - JOB.pick.x, JOB.drop.z - JOB.pick.z);
      Object.assign(JOB, { stage: 'drop', t: 0, limit: 45 + d / 6.5, pay: Math.round(18 + d * 0.035), note: `Deliver to ${JOB.drop.name}` });
      popup(`Picked up the order · deliver to ${JOB.drop.name}`, 'good');
      jobGo(JOB.drop, `Deliver · ${JOB.drop.name}`);
      return true;
    }
    const left = JOB.limit - JOB.t, tip = JOB.spilt ? 0 : left > 0 ? Math.round(6 + left * 0.45) : 0;
    jobPaid(JOB.pay + tip, `Delivered${tip ? ` · tip $${tip}` : JOB.spilt ? ' · the food was a mess, no tip' : ' · late, no tip'}`);
    return true;
  }
  if (JOB.kind === 'taxi') {
    if (JOB.stage === 'pickup') {
      const p = JOB.ped;
      if (!FOOT.car) { JOB.note = 'Get a car'; return false; }
      if (!p || !p.on || p.dead) { endJob(false, 'Your fare is gone'); return true; }
      say(p, pick(Math.random, ['Thanks! Across town, please.', 'Hi! I\'m in a hurry.', 'Take me here, please.', 'Finally! Let\'s go.']), false);
      p.post = null; p.keep = false; p.on = false; p.g.visible = false; JOB.ped = null;
      sfx.thump && sfx.thump(0.4);
      const drop = homeAround(S.x, S.z, 700, 2600) || streetPointAround(S.x, S.z, 700, 2400);
      if (!drop) { endJob(false, 'They changed their mind'); return true; }
      if (!drop.name) drop.name = destName(drop.x, drop.z);
      const d = Math.hypot(drop.x - S.x, drop.z - S.z);
      Object.assign(JOB, { stage: 'ride', drop, t: 0, limit: 40 + d / 9, pay: Math.round(25 + d * 0.06), hp0: DRIVE.hp, scared: 0, note: `Take them to ${drop.name}` });
      popup(`Fare on board · ${drop.name}`, 'good');
      jobGo(drop, drop.name);
      return true;
    }
    const dents = Math.max(0, JOB.hp0 - DRIVE.hp), left = JOB.limit - JOB.t;
    const tip = Math.max(0, Math.round((left > 0 ? 8 + left * 0.3 : 0) - dents * 1.5 - JOB.scared * 6));
    // they get out on the curb side and walk off
    const p = FOOT.car && typeof spawnDriver === 'function' ? spawnDriver(FOOT.car) : null;
    if (p) { p.temper = 'scared'; say(p, tip > 10 ? pick(Math.random, ['Great ride, thanks!', 'Keep the change!', 'Five stars!']) : pick(Math.random, ['Never again.', 'One star.', 'I need a drink…']), false); snapPed(p); p.idle = 1.5; }
    jobPaid(JOB.pay + tip, `Fare paid${tip ? ` · tip $${tip}` : ' · no tip'}`);
    return true;
  }
  if (JOB.kind === 'chop') {
    const u = FOOT.car;
    if (!u || u !== JOB.car) { JOB.note = 'Bring the car'; return false; }
    if (stars() > 0) { JOB.note = 'Lose the cops first'; popup("They won't open up with the police on you", 'cop'); return false; }
    const pay = chopValue(u);
    leaveCar(); if (FOOT.car) return false;
    scene.remove(u.g); const i = units.indexOf(u); if (i >= 0) units.splice(i, 1); const oi = OWN_CARS.indexOf(u); if (oi >= 0) OWN_CARS.splice(oi, 1);
    sfx.thump && sfx.thump(0.6);
    jobPaid(pay, 'The car is gone · cash in hand');
    return true;
  }
  return true;
}
function jobPaid(amt, msg) {
  addCash(amt); sfx.cash && sfx.cash();
  JOB_STATS.done++; JOB_STATS.earned += amt; store.set('wc-jobs', JOB_STATS);
  popup(`${JOB.title} done · +$${amt.toLocaleString()}`, 'good'); popup(msg, '');
  endJob(true);
}
function endJob(ok, why) {
  if (!JOB.on) return;
  if (JOB.ped) { JOB.ped.keep = false; if (JOB.ped.on) { JOB.ped.post = null; snapPed(JOB.ped); } }
  JOB.on = false; JOB.ped = null; JOB.car = null;
  if (route && route.dest.onArrive) clearRoute();
  if (!ok) popup(`Job over${why ? ` · ${why}` : ''}`, 'bad');
  jobHud.hidden = true;
}

// ---------------------------------------------------------------- once a frame
function jobsFrame(dt) {
  if (!JOB.on) { jobHud.hidden = true; return; }
  if (state !== 'play') return;
  JOB.t += dt;
  if (JOB.kind === 'food' && JOB.stage === 'drop' && !JOB.spilt && (S.crashed || (FOOT.car && DRIVE.hp < (JOB.hp0 ?? (JOB.hp0 = DRIVE.hp)) - 25))) { JOB.spilt = true; popup('The food is all over the place…', 'bad'); }
  if (JOB.kind === 'taxi' && JOB.stage === 'ride') {
    if (!FOOT.car) { endJob(false, 'Your passenger got out and walked off'); return; }
    if (stars() >= 2) { endJob(false, 'Your passenger jumped out: "I want no part of this!"'); return; }
    JOB.sayCd = (JOB.sayCd || 0) - dt;
    const hit = (JOB.lastHp ?? DRIVE.hp) - DRIVE.hp; JOB.lastHp = DRIVE.hp;
    if ((Math.abs(DRIVE.v) > 30 || hit > 3) && JOB.sayCd <= 0) { JOB.sayCd = 4; JOB.scared++; popup(pick(Math.random, hit > 3 ? ['Passenger: "WATCH IT!"', 'Passenger: "Are you insane?!"'] : ['Passenger: "Slow down!!"', 'Passenger: "This isn\'t a race!"', 'Passenger: "I want to live!"']), 'bad'); }
  }
  if (JOB.kind === 'taxi' && JOB.stage === 'pickup' && JOB.ped && (!JOB.ped.on || JOB.ped.dead || JOB.ped.flee)) { endJob(false, 'Your fare ran off'); return; }
  if (JOB.kind === 'chop' && FOOT.car !== JOB.car && !(FOOT.on && !FOOT.car && JOB.car && JOB.car.on)) { endJob(false, 'You lost the car'); return; }
  // the route can be cleared from the map: put it back
  if (!route && JOB.on) { const tgt = JOB.stage === 'pickup' ? JOB.pick : JOB.drop; if (tgt) jobGo(tgt, JOB.stage === 'pickup' ? 'Pick up' : tgt.name || 'Drop off'); }
  // the panel
  const left = JOB.limit ? JOB.limit - JOB.t : 0, tl = JOB.limit ? ` · <span class="${left < 0 ? 'late' : ''}">${left < 0 ? 'late ' : ''}${Math.floor(Math.abs(left) / 60)}:${String(Math.floor(Math.abs(left) % 60)).padStart(2, '0')}</span>` : '';
  const payTxt = JOB.kind === 'chop' && FOOT.car ? money(chopValue(FOOT.car)) : JOB.pay ? money(JOB.pay) + ' + tip' : '';
  jobHud.innerHTML = `${JOB.title}${payTxt ? ` · <b>${payTxt}</b>` : ''}${tl}<small>${JOB.note || ''}</small>`;
  jobHud.hidden = false;
}
function drawJobBlips(g, P) {
  if (!JOB.on) return;
  const tgt = JOB.stage === 'pickup' ? JOB.pick : JOB.drop; if (!tgt) return;
  const [px, py] = P(tgt.x, tgt.z);
  g.fillStyle = '#ffd24a'; g.strokeStyle = '#1a1400'; g.lineWidth = 3; g.font = '700 14px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  drawIcon(g, 'pin', px, py, 18, '#e2a65a');
}
