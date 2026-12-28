'use strict';
// Wheelie City — your guys, and the jobs they put your way. Phone (T) → My guys.
//   Rico (cars): sell him the stolen car you're in (his garage pays cash); or boost a particular car he wants: it's
//     parked somewhere, locked, alarmed, and he pays by the condition it arrives in.
//   Nina (fence): she'll meet you round the corner and take your bag of stolen goods for more than a shop pays.
//   Dre (heists): the bank job (a real bank: the tellers or the vault, then lose the cops), a smash-and-grab at a real
//     jewellery store, and a plane out of town (steal one at the airport and fly it to another city).
// One mission at a time: the objective is at the top of the screen and the GPS takes you there. Wasted or busted and
// it's off.

const MISSION = { on: false };
const MISSION_DONE = store.get('wc-missions', {});
const missionHud = document.createElement('div'); missionHud.id = 'missionHud'; missionHud.hidden = true;
(document.querySelector('#stage') || document.body).append(missionHud);
{ const st = document.createElement('style'); st.textContent = `
  #missionHud { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); z-index: 6; min-width: 280px; max-width: 70%; padding: 8px 16px; border-radius: 8px; background: rgba(20,10,16,.78); border-left: 4px solid #ff3d7f; color: #f3efe7; font: 600 14px/1.35 system-ui, sans-serif; text-align: center; pointer-events: none; text-shadow: 0 1px 2px #000; }
  #missionHud b { color: #ff8ab0; } #missionHud small { display: block; font-weight: 400; opacity: .85; }
  #jobHud { top: 64px !important; }`;
  document.head.appendChild(st); }
const text = (who, msg) => popup(`${who}: ${msg}`, 'place');

function missionGo(p, name) {
  if (!setDestination(p.x, p.z, name)) return false;
  route.dest.onArrive = () => { MISSION.arrived = true; return true; };
  return true;
}
function missionStart(m) {
  if (MISSION.on || COOP.on) { popup('Finish (or drop) the job you\'re on first', 'bad'); return; }
  if (typeof JOB !== 'undefined' && JOB.on) endJob(false, 'You took a bigger job');
  Object.assign(MISSION, { on: true, t: 0, stage: 0, arrived: false, calm: 0 }, m);
  closeStoreMenu();
  m.begin();
}
function missionEnd(ok, why, pay) {
  if (!MISSION.on) return;
  const m = MISSION;
  MISSION.on = false; missionHud.hidden = true;
  if (route && route.dest.onArrive) clearRoute();
  if (m.cleanup) m.cleanup();
  if (ok) {
    if (pay) { addCash(pay); sfx.cash && sfx.cash(); }
    MISSION_DONE[m.id] = (MISSION_DONE[m.id] || 0) + 1; store.set('wc-missions', MISSION_DONE);
    popup(`${m.title} · done${pay ? ` · +$${pay.toLocaleString()}` : ''}`, 'good');
    if (why) text(m.who, why);
  } else popup(`${m.title} · failed${why ? ` · ${why}` : ''}`, 'bad');
}
// (play.js / foot.js call this when you're busted or wasted)
function missionEvent(what) {
  if (MISSION.on) missionEnd(false, what === 'busted' ? 'Busted' : 'Wasted');
  if (COOP.on) coopEnd(false, what === 'busted' ? 'Busted' : 'Wasted', true);
  if (MEET.on && what) { MEET.on = false; if (route && route.dest.onArrive) clearRoute(); }
}
const nearestShop = (re, lo, hi) => {
  let best = null;
  for (const s of MAP.shops) { if (!re.test(s[1])) continue; const d = Math.hypot(s[2] - S.x, s[3] - S.z); if (d > lo && d < hi && (!best || d < best[1])) best = [s, d]; }
  return best && best[0];
};
// the place you are right now, and whether you've got away clean (out on the street, no stars, for a few seconds)
const inShop = (re) => FOOT.on && FOOT.store && re.test(FOOT.store.kind || '');
function cleanAway(d) { MISSION.calm = stars() === 0 && !(FOOT.on && FOOT.store) ? MISSION.calm + d : 0; return MISSION.calm > 3; }

// ---------------------------------------------------------------- Dre: the bank job
function bankJob() {
  const s = nearestShop(/^bank$/, 250, 3500);
  if (!s) { popup('Dre: "No bank round here. Try downtown."', 'bad'); return; }
  missionStart({
    id: 'bank', who: 'Dre', title: 'The bank job', target: s,
    begin() { text('Dre', `${s[0]}. Get in with a gun out, empty the tellers or drill the vault, then lose the cops.`); missionGo(curbPoint(s[2], s[3], 60) || { x: s[2], z: s[3] }, s[0]); },
    step(d) {
      const m = MISSION;
      if (m.stage === 0) { m.obj = `Go to <b>${esc(s[0])}</b>`; m.sub = 'Bring a gun: the market (phone) sells them'; if (inShop(/^bank$/)) { m.stage = 1; m.cash0 = cash; } }
      else if (m.stage === 1) {
        m.obj = 'Rob the tellers, or drill the vault'; m.sub = 'Pull a gun first (3-5)';
        if (cash - m.cash0 >= 1500) { m.stage = 2; m.haul = cash - m.cash0; text('Dre', 'That\'s the money. Now get out of there!'); }
        else if (!FOOT.store) m.stage = 0;
      } else if (m.stage === 2) { m.obj = 'Get out and <b>lose the cops</b>'; m.sub = `Haul so far $${m.haul.toLocaleString()}`; if (cleanAway(d)) missionEnd(true, 'Clean. Here\'s my thanks.', 6000 + Math.round(m.haul * 0.25)); }
    },
  });
}
// ---------------------------------------------------------------- Dre: jewellery smash-and-grab
function jewelJob() {
  const s = nearestShop(/^jewelry$/, 150, 3500);
  if (!s) { popup('Dre: "No jewellers near you."', 'bad'); return; }
  missionStart({
    id: 'jewel', who: 'Dre', title: 'Smash and grab', target: s,
    begin() { text('Dre', `${s[0]}. Clean out the till, then get away from the cops.`); missionGo(curbPoint(s[2], s[3], 60) || { x: s[2], z: s[3] }, s[0]); },
    step(d) {
      const m = MISSION;
      if (m.stage === 0) { m.obj = `Go to <b>${esc(s[0])}</b>`; m.sub = 'A knife or a gun gets the till open'; if (inShop(/^jewelry$/)) { m.stage = 1; m.cash0 = cash; } }
      else if (m.stage === 1) { m.obj = 'Rob the till'; m.sub = 'Walk up to it with a weapon out'; if (cash - m.cash0 >= 200) { m.stage = 2; m.haul = cash - m.cash0; } else if (!FOOT.store) m.stage = 0; }
      else { m.obj = 'Get away and <b>lose the cops</b>'; m.sub = ''; if (cleanAway(d)) missionEnd(true, 'Nice work. Your cut.', 3500 + m.haul); }
    },
  });
}
// ---------------------------------------------------------------- Dre: a plane out of town
function smuggleJob() {
  if (!AIRDATA || !AIRDATA.runways.length) { popup('Dre: "No airport here for this one."', 'bad'); return; }
  const rw = AIRDATA.runways.slice().sort((a, b) => Math.hypot(a.a[0] - S.x, a.a[1] - S.z) - Math.hypot(b.a[0] - S.x, b.a[1] - S.z))[0];
  missionStart({
    id: 'smuggle', who: 'Dre', title: 'Out of town',
    begin() { text('Dre', 'Take a plane from the airport and fly it out of the city. Use your phone (Fly to…) once you\'re up.'); missionGo({ x: rw.a[0], z: rw.a[1] }, 'The airport'); },
    step() {
      const m = MISSION, inPlane = FOOT.air && FOOT.air.kind === 'plane';
      if (!inPlane) { m.obj = 'Steal a <b>plane</b> at the airport'; m.sub = 'F next to one; hold E to start it'; }
      else if (!airborne()) { m.obj = 'Take off'; m.sub = 'W throttle up to 130 km/h, Space to lift the nose'; }
      else { m.obj = 'Fly it to <b>another city</b>'; m.sub = 'T → Fly to…'; }
    },
  });
}
// (economy.js's flight to another city ends the job, in a stolen plane)
function missionFlew(kind, own) { if (MISSION.on && MISSION.id === 'smuggle' && kind === 'plane' && !own) missionEnd(true, 'Landed it? You\'re a legend. Money\'s sent.', 25000); }

// ---------------------------------------------------------------- Rico: a car he wants
const BOOST_CARS = ['stiletto', 'vanta', 'regent'];
function boostJob() {
  const pick2 = DEALER.find((d) => d.key === BOOST_CARS[(MISSION_DONE.boost || 0) % BOOST_CARS.length]);
  const p = streetPointAround(S.x, S.z, 600, 1600);
  if (!p) { popup('Rico: "Nothing for you right now."', 'bad'); return; }
  const col = PAINTS[Math.floor(Math.random() * PAINTS.length)];
  const u = spawnOwnedCar({ id: 'boost', key: pick2.key, name: pick2.name, type: pick2.type, color: col[1] }, p.x, p.z, true);
  if (!u) { popup('Rico: "Can\'t find it. Later."', 'bad'); return; }
  u.owned = null; u.keep = true; u.lockedCar = true; u.needsWire = true; u.wireT = 0; u.wireNeed = 5; u.boost = true;
  const garage = streetPointAround(S.x, S.z, 900, 2400);
  missionStart({
    id: 'boost', who: 'Rico', title: `Boost the ${pick2.name}`, car: u, garage,
    begin() { text('Rico', `A ${col[0].toLowerCase()} ${pick2.name}, parked on ${destName(u.x, u.z)}. Locked and alarmed. Don't scratch it.`); missionGo(u, `The ${pick2.name}`); },
    cleanup() { u.boost = false; u.keep = false; },
    step() {
      const m = MISSION;
      if (!u.on && FOOT.car !== u) { missionEnd(false, 'The car\'s gone'); return; }
      if (FOOT.car === u && DRIVE.hp <= 0) { missionEnd(false, 'You wrecked it'); return; }
      if (m.stage === 0) { m.obj = `Steal the <b>${esc(pick2.name)}</b>`; m.sub = 'F to smash the window, then hold E to hotwire'; if (FOOT.car === u && !u.needsWire) { m.stage = 1; m.arrived = false; missionGo(garage, 'Rico\'s garage'); } }
      else if (FOOT.car !== u) { m.obj = `Get back in the <b>${esc(pick2.name)}</b>`; m.sub = ''; }
      else if (stars() > 0) { m.obj = '<b>Lose the cops</b> before you go to Rico'; m.sub = 'He won\'t open the door with heat on you'; }
      else {
        m.obj = 'Take it to <b>Rico\'s garage</b>'; m.sub = `Condition ${Math.round(DRIVE.hp)}%`;
        if (m.arrived && Math.abs(DRIVE.v) < 3) {
          const pay = Math.round((12000 + 6000 * (MISSION_DONE.boost || 0) % 18000) * clamp(DRIVE.hp / 100, 0.3, 1) / 100) * 100;
          DRIVE.v = 0; leaveCar(); scene.remove(u.g); const i = units.indexOf(u); if (i >= 0) units.splice(i, 1);
          missionEnd(true, 'Beautiful. Pleasure doing business.', pay);
        } else if (m.arrived) m.sub = 'Stop the car';
      }
    },
  });
}
// Rico buys the stolen car you're sitting in (his garage, across town)
function ricoBuys() {
  if (!FOOT.car || FOOT.car.own || FOOT.car.kind === 'cop') { popup('Rico: "Bring me something first. Not a cop car."', 'bad'); return; }
  if (typeof startChop === 'function') { if (typeof JOB !== 'undefined' && JOB.on) endJob(false); startChop(); text('Rico', 'Bring it round. Cash on arrival, no questions.'); }
}

// ---------------------------------------------------------------- Nina: the fence
const MEET = { on: false };
function ninaMeet() {
  if (!FOOT.bag || !FOOT.bag.length) { popup('Nina: "You\'ve got nothing to sell me."', 'bad'); return; }
  const p = streetPointAround(S.x, S.z, 150, 450); if (!p) return;
  closeStoreMenu();
  MEET.on = true;
  if (!setDestination(p.x, p.z, 'Meet Nina')) return;
  route.dest.onArrive = () => {
    MEET.on = false;
    const v = Math.round(bagValue() * 0.8);
    addCash(v); FOOT.bag = []; store.set('wc-bag', []); sfx.cash && sfx.cash();
    text('Nina', `Good stuff. $${v.toLocaleString()}. Same time next week.`);
    return true;
  };
  text('Nina', `Meet me on ${destName(p.x, p.z)}. Bring the bag.`);
}

// ---------------------------------------------------------------- the app
function guysApp() {
  phoneScreen('My guys', MISSION.on ? `On a job: ${MISSION.title}` : 'People who pay for the things you take, and jobs worth doing');
  if (MISSION.on) phoneBtn('Drop the job', '', { cls: 'rob', fn: () => { missionEnd(false, 'You dropped it'); guysApp(); } });
  const done = (k) => (MISSION_DONE[k] ? ` · done ×${MISSION_DONE[k]}` : '');
  storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:6px"><b>Rico</b> · cars</p>');
  phoneBtn('Sell him the car I\'m in', FOOT.car && !FOOT.car.own ? `~$${chopValue(FOOT.car).toLocaleString()}` : 'get a car', { sub: 'His garage pays cash, no questions (lose the cops first)', dis: !FOOT.car || FOOT.car.own || FOOT.car.kind === 'cop' || MISSION.on, fn: ricoBuys });
  phoneBtn('Boost a car for him', '$12,000+', { sub: `A particular supercar, locked and alarmed: pays by its condition${done('boost')}`, dis: MISSION.on, fn: boostJob });
  storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:6px"><b>Nina</b> · stolen goods</p>');
  phoneBtn(`Sell her my bag (${FOOT.bag ? FOOT.bag.length : 0} items)`, FOOT.bag && FOOT.bag.length ? `$${Math.round(bagValue() * 0.8).toLocaleString()}` : '', { sub: 'She meets you nearby; pays more than a shop', dis: !FOOT.bag || !FOOT.bag.length, fn: ninaMeet });
  storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:6px"><b>Dre</b> · heists</p>');
  phoneBtn('The bank job', '$6,000 + 25%', { sub: `A real bank near you: rob it, get out, lose the cops${done('bank')}`, dis: MISSION.on, fn: bankJob });
  phoneBtn('Smash and grab', '$3,500 + haul', { sub: `A real jewellery store${done('jewel')}`, dis: MISSION.on, fn: jewelJob });
  phoneBtn('Out of town', '$25,000', { sub: `Steal a plane at the airport and fly it to another city${done('smuggle')}`, dis: MISSION.on, fn: smuggleJob });
}

function missionsFrame(dt) {
  if (!MISSION.on) { if (!COOP.on) missionHud.hidden = true; return; }
  if (state !== 'play') return;
  MISSION.t += dt;
  MISSION.step(dt);
  if (!MISSION.on) return;
  missionHud.innerHTML = `${esc(MISSION.title)} · ${MISSION.obj || ''}${MISSION.sub ? `<small>${MISSION.sub}</small>` : ''}`;
  missionHud.hidden = false;
}
