// Wheelie City — on foot: hop off the bike, walk the streets, fight, rob people, walk into stores.
// F gets off (the bike stays parked) and back on. WASD moves (camera-relative), Shift sprints, the mouse looks.
// 1 fists, 2 knife, 3 pistol; click to punch / slash / shoot, hold the right button to aim. E robs the person in front
// of you, or walks into the shop in front of you. Everyone reacts, and the police hear about it.
'use strict';

const FOOT = {
  on: false, x: 0, z: 0, y: 0, yaw: 0, camYaw: 0, camPitch: 0.18, v: 0, hp: 100, armor: 0, weapon: 'fists',
  has: { fists: true }, mag: {}, res: {}, atkCd: 0, combo: 0, aiming: false, fire: false, fireHeld: false,
  fig: null, park: null, store: null, menu: false, flashT: 0, hurtCd: 0, downT: 0,
};
// clip / ammo always mean the weapon in your hand: its magazine and the rounds you carry for it
Object.defineProperty(FOOT, 'clip', { get() { return this.mag[this.weapon] || 0; }, set(v) { this.mag[this.weapon] = v; } });
Object.defineProperty(FOOT, 'ammo', { get() { return this.res[this.weapon] || 0; }, set(v) { this.res[this.weapon] = v; } });
let cash = store.get('wc-cash', 100);
// slot: the number key; model: what's in your hand; pellets / spread for the shotgun; auto keeps firing while held
const WEAPONS = {
  fists: { name: 'Fists', slot: 1, range: 1.5, dmg: 22, cd: 0.42 },
  knife: { name: 'Knife', slot: 2, range: 1.7, dmg: 60, cd: 0.6 },
  pistol: { name: 'Pistol', slot: 3, gun: true, model: 'pistol', range: 90, dmg: 70, cd: 0.28, clipSize: 12, price: 350, ammoPrice: 40 },
  glock: { name: 'Glock 19', slot: 3, gun: true, model: 'pistol', range: 80, dmg: 55, cd: 0.17, clipSize: 15, price: 250, ammoPrice: 35 },
  deagle: { name: 'Desert Eagle', slot: 3, gun: true, model: 'pistol', range: 100, dmg: 130, cd: 0.5, clipSize: 7, price: 650, ammoPrice: 60 },
  uzi: { name: 'Uzi', slot: 4, gun: true, auto: true, model: 'smg', range: 60, dmg: 28, cd: 0.07, clipSize: 32, spread: 0.035, price: 900, ammoPrice: 70 },
  ak: { name: 'AK-47', slot: 4, gun: true, auto: true, model: 'rifle', range: 140, dmg: 45, cd: 0.1, clipSize: 30, spread: 0.015, price: 1500, ammoPrice: 90 },
  shotgun: { name: 'Pump shotgun', slot: 5, gun: true, model: 'shotgun', range: 32, dmg: 24, pellets: 7, spread: 0.07, cd: 0.85, clipSize: 6, price: 1100, ammoPrice: 50 },
};
const isGun = (w) => !!(WEAPONS[w] && WEAPONS[w].gun);
// what you own is saved: guns, rounds, armour
(() => { const s = store.get('wc-guns', null); if (s) { Object.assign(FOOT.has, s.has || {}); Object.assign(FOOT.mag, s.mag || {}); Object.assign(FOOT.res, s.res || {}); FOOT.armor = s.armor || 0; } })();
function saveGuns() { store.set('wc-guns', { has: FOOT.has, mag: FOOT.mag, res: FOOT.res, armor: FOOT.armor }); }
function giveGun(w) { FOOT.has[w] = true; FOOT.mag[w] = WEAPONS[w].clipSize; FOOT.res[w] = (FOOT.res[w] || 0) + WEAPONS[w].clipSize * 2; FOOT.weapon = w; saveGuns(); }
// the corner store sells the basics; the online market (T) has the rest
const SHOP_ITEMS = [
  { id: 'knife', label: 'Knife', price: 60, ok: () => !FOOT.has.knife, buy: () => { FOOT.has.knife = true; FOOT.weapon = 'knife'; saveGuns(); } },
  { id: 'pistol', label: 'Pistol + 24 rounds', price: 350, ok: () => !FOOT.has.pistol, buy: () => giveGun('pistol') },
  { id: 'ammo', label: 'Ammo for your gun', price: 40, ok: () => isGun(FOOT.weapon), buy: () => { FOOT.ammo += WEAPONS[FOOT.weapon].clipSize * 2; saveGuns(); } },
  { id: 'aid', label: 'First aid (full health)', price: 30, ok: () => FOOT.hp < 100, buy: () => { FOOT.hp = 100; } },
];

// ---------------------------------------------------------------- HUD: cash, health, weapon, crosshair, prompts
const footHud = document.createElement('div');
footHud.id = 'footHud';
footHud.innerHTML = '<div class="fh-cash"></div><div class="fh-hp"><i></i></div><div class="fh-wpn"></div><div class="fh-prompt"></div>';
const crosshair = document.createElement('div'); crosshair.id = 'crosshair';
const storeMenu = document.createElement('div'); storeMenu.id = 'storeMenu'; storeMenu.hidden = true;
(document.querySelector('#stage') || document.body).append(footHud, crosshair, storeMenu);
const fhStyle = document.createElement('style');
fhStyle.textContent = `
  #footHud { position: absolute; right: 18px; bottom: 18px; z-index: 6; display: none; text-align: right; font: 700 15px/1.3 system-ui, sans-serif; color: #f3efe7; text-shadow: 0 1px 2px #000; pointer-events: none; }
  #footHud.on { display: block; }
  #hud.foot .speed, #hud.foot #gauge, #hud.foot #povLabel { display: none; }
  #footHud .fh-cash { font-size: 26px; color: #7dff8a; }
  #footHud .fh-hp { width: 160px; height: 8px; margin: 6px 0 6px auto; background: rgba(0,0,0,.5); border: 1px solid rgba(255,255,255,.35); }
  #footHud .fh-hp i { display: block; height: 100%; background: #ff4a4a; }
  #footHud .fh-prompt { position: fixed; left: 50%; bottom: 22%; transform: translateX(-50%); font-size: 17px; color: #fff; background: rgba(0,0,0,.55); padding: 6px 12px; border-radius: 4px; white-space: nowrap; }
  #footHud .fh-prompt:empty { display: none; }
  #crosshair { position: absolute; left: 50%; top: 50%; width: 18px; height: 18px; margin: -9px 0 0 -9px; z-index: 6; display: none; pointer-events: none;
    background: radial-gradient(circle, #fff 0 1.5px, transparent 2px), linear-gradient(#fff, #fff) center/2px 6px no-repeat; opacity: .85; }
  #crosshair.on { display: block; }
  #storeMenu { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 8; min-width: 300px; padding: 18px 20px; background: rgba(16,17,25,.95); border-left: 4px solid #ff3d7f; color: #f3efe7; font: 15px/1.4 system-ui, sans-serif; }
  #storeMenu h3 { margin: 0 0 4px; font-size: 20px; } #storeMenu p { margin: 0 0 12px; opacity: .75; font-size: 13px; }
  #storeMenu button { display: flex; justify-content: space-between; gap: 18px; width: 100%; margin: 6px 0; padding: 9px 12px; background: #262836; color: #f3efe7; border: 1px solid #3a3d4c; cursor: pointer; font: inherit; }
  #storeMenu button:hover:not(:disabled) { background: #33364a; } #storeMenu button:disabled { opacity: .4; cursor: default; }
  #storeMenu button.rob { background: #5a1424; border-color: #8a1c36; }`;
document.head.appendChild(fhStyle);
const FOOT_KEYS = 'WASD move · Shift sprint · Space jump · mouse look · click attack (hold for automatics) · right-click aim · 1 fists · 2 knife · 3 pistols · 4 automatics · 5 shotgun · R reload · T phone (jobs, homes, cars, bank) · E rob / enter / take / hold to hotwire · F ride / car · N map · Esc pause';
function updateFootHud(prompt) {
  footHud.classList.toggle('on', FOOT.on);
  // the bike's speedo, wheelie gauge and controls give way to the on-foot ones
  const hud = document.querySelector('#hud'), kh = document.querySelector('#keyhint');
  if (hud && hud.classList.contains('foot') !== FOOT.on) {
    hud.classList.toggle('foot', FOOT.on);
    if (kh && !PAD.on) kh.textContent = keyHintText();            // (pad.js; on a controller it lists that instead)
  }
  crosshair.classList.toggle('on', FOOT.on && isGun(FOOT.weapon) && !FOOT.menu && !FOOT.car);
  if (!FOOT.on) return;
  footHud.querySelector('.fh-cash').textContent = '$' + Math.round(cash).toLocaleString();
  footHud.querySelector('.fh-hp i').style.width = Math.max(0, FOOT.hp) + '%'; footHud.querySelector('.fh-hp').classList.toggle('low', FOOT.hp < 35);
  const w = WEAPONS[FOOT.weapon];
  footHud.querySelector('.fh-wpn').textContent = (isGun(FOOT.weapon) ? `${w.name} ${FOOT.clip} / ${FOOT.ammo}` : w.name) + (FOOT.armor > 0 ? ` · armour ${Math.round(FOOT.armor)}` : '');
  footHud.querySelector('.fh-prompt').textContent = prompt || '';
}
function addCash(n) { cash = Math.max(0, cash + n); store.set('wc-cash', Math.round(cash)); }

// ---------------------------------------------------------------- the player's figure
function buildFootFigure() {
  if (FOOT.fig || !PEOPLE.ready) return FOOT.fig;
  // dressed as you chose in the wardrobe (wardrobe.js)
  const base = makeFigure(LOOK); if (!base) return null;
  return (FOOT.fig = armFigure(base));
}
// what someone can carry, in their right hand (yours, and other players': online.js)
function armFigure(base) {
  const root = base.root;
  // a pistol in the right hand (shown when it's out)
  const gun = new THREE.Group(); const gm = surfaceFor(new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: 0.4, metalness: 0.7 }));
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.17), gm); slide.position.set(0, 0.02, 0.05); gun.add(slide);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.035), gm); grip.position.set(0, -0.03, -0.01); grip.rotation.x = 0.25; gun.add(grip);
  const knife = new THREE.Group();
  // (a big hunting knife: a bright blade, a guard and a dark handle, so it reads from the camera)
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.038, 0.22), surfaceFor(new THREE.MeshStandardMaterial({ color: '#e8ecf0', roughness: 0.2, metalness: 0.6, emissive: '#3a3e44' }))); blade.position.set(0, 0.008, 0.16); knife.add(blade);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.04), blade.material); tip.position.set(0, 0.014, 0.285); tip.rotation.x = 0.5; knife.add(tip);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.014), surfaceFor(new THREE.MeshStandardMaterial({ color: '#8a8e94', metalness: 0.8, roughness: 0.3 }))); guard.position.z = 0.05; knife.add(guard);
  knife.add(new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.034, 0.1), surfaceFor(new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.7 }))));
  // the long guns: a box-section receiver, barrel, magazine and stock (wood on the AK)
  const box = (grp, w, h, d, x, y, z, m, rx = 0) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.rotation.x = rx; grp.add(me); return me; };
  const wood = surfaceFor(new THREE.MeshStandardMaterial({ color: '#6a3e1e', roughness: 0.6 }));
  const smg = new THREE.Group(); box(smg, 0.04, 0.06, 0.24, 0, 0.02, 0.08, gm); box(smg, 0.025, 0.12, 0.035, 0, -0.05, 0.04, gm); box(smg, 0.015, 0.015, 0.06, 0, 0.03, 0.22, gm);
  const rifle = new THREE.Group(); box(rifle, 0.045, 0.07, 0.42, 0, 0.02, 0.16, gm); box(rifle, 0.018, 0.018, 0.34, 0, 0.035, 0.52, gm); box(rifle, 0.03, 0.15, 0.05, 0, -0.07, 0.17, gm, -0.35);
  box(rifle, 0.04, 0.07, 0.24, 0, 0.0, -0.13, wood); box(rifle, 0.04, 0.05, 0.16, 0, 0.0, 0.42, wood);
  const shotgun = new THREE.Group(); box(shotgun, 0.04, 0.06, 0.3, 0, 0.02, 0.1, gm); box(shotgun, 0.028, 0.028, 0.5, 0, 0.04, 0.48, gm); box(shotgun, 0.04, 0.04, 0.22, 0, 0.0, 0.38, wood); box(shotgun, 0.045, 0.08, 0.26, 0, -0.01, -0.16, wood);
  const guns = { pistol: gun, smg, rifle, shotgun };
  const hand = root.getObjectByName('hand_r');
  const holder = new THREE.Group(); holder.add(gun, smg, rifle, shotgun, knife);
  // (the world matrices must be current first, or the hand's scale reads as 1 and the guns come out 100x too small)
  root.updateMatrixWorld(true);
  if (hand) { hand.add(holder); const s =1 / (hand.getWorldScale(new THREE.Vector3()).x || 1); holder.scale.setScalar(s); holder.position.set(0, 0.08 * s, 0.03 * s); holder.rotation.set(Math.PI / 2, 0, 0); }
  // a muzzle flash at the end of each barrel
  const flashM = new THREE.MeshBasicMaterial({ color: '#ffd58a', toneMapped: false }), flashes = [];
  for (const [grp, z] of [[gun, 0.16], [smg, 0.27], [rifle, 0.72], [shotgun, 0.75]]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), flashM); f.position.set(0, 0.03, z); f.visible = false; grp.add(f); flashes.push(f); }
  const flash = { set visible(v) { for (const f of flashes) f.visible = v; } };
  const g = new THREE.Group(); g.add(root); g.visible = false; scene.add(g);
  return { g, root, mixer: base.mixer, actions: base.actions, folk: base.folk, cur: null, gun, guns, knife, flash, hand, holder };
}

// ---------------------------------------------------------------- getting off and on
function canHopOff() { return !FOOT.on && state === 'play' && !S.crashed && !S.riding && !WALK.on && S.v < 3 && S.theta < 0.1; }
function hopOff() {
  if (!PEOPLE.ready) { popup('Loading people…'); loadPeople(); return; }
  if (!buildFootFigure()) return;
  const fx = Math.sin(S.psi), fz = Math.cos(S.psi);
  FOOT.park = { x: S.x, z: S.z, y: S.y, psi: S.psi };
  // step off to the left of the bike, onto open ground
  let x = S.x + fz * 0.9 + fx * 0.6, z = S.z - fx * 0.9 + fz * 0.6; if (S.vb && trackOn(S.x, S.z, S.vb.Y - GH(S.x, S.z)) > 1 && !trackOn(x, z, S.vb.Y - GH(S.x, S.z))) { x = S.x - fx; z = S.z - fz; }
  if (buildingAt(x, z, 0.3) >= 0) { x = S.x - fz * 0.9 + fx * 0.6; z = S.z + fx * 0.9 + fz * 0.6; }
  Object.assign(FOOT, { on: true, vb: null, x, z, y: S.y, yaw: S.psi, camYaw: S.psi, camPitch: 0.18, v: 0, store: null, downT: 0 });
  S.v = 0; S.thr = 0; S.theta = 0; S.omega = 0; W = { active: false };
  rig.rider.visible = false;
  FOOT.fig.g.visible = true;
  personPlay(FOOT.fig, 'Idle_Loop', 0.1);
  camSnap = true;
  popup('On foot · F near the bike to ride · E to rob or enter shops', '');
}
function hopOn() {
  FOOT.pass = null;
  if (FOOT.car) { const u = FOOT.car; u.player = false; u.parked = true; u.v = 0; FOOT.car = null; speedo.hidden = true; }
  const P = FOOT.park;
  Object.assign(S, { vb: null, x: P.x, z: P.z, y: P.y, psi: P.psi, v: 0, theta: 0, omega: 0, spawnGrace: 1 });
  FOOT.on = false; FOOT.aiming = false; FOOT.fig.g.visible = false;
  rig.rider.visible = true;
  camSnap = true;
  updateFootHud();
}

// ---------------------------------------------------------------- input
function footKey(code) {
  if (!FOOT.on) { if (code === 'KeyF' && canHopOff()) { hopOff(); return true; } return false; }
  if (FOOT.menu) { if (code === 'Escape' || code === 'KeyE' || code === 'KeyT') closeStoreMenu(); return true; }
  if (FOOT.downT > 0) return true;
  if (code === 'KeyF') {
    if (FOOT.car) { leaveCar(); return true; }
    if (FOOT.air) { leaveAir(); return true; }
    if (FOOT.pass) { passOut(); return true; }
    if (FOOT.store) { popup('Leave the store first (walk out the door)'); return true; }
    // whatever's closest: an aircraft, your bike, a bike or scooter on the street, or a car
    const plane = aircraftNear();
    if (plane) { boardAir(plane); return true; }
    if (FOOT.vb && FOOT.vb.air) return true;
    const bikeD = Math.hypot(FOOT.x - FOOT.park.x, FOOT.z - FOOT.park.z) + Math.abs(FOOT.y - (FOOT.park.y || 0)) * 2;
    const lift = typeof rideWith === 'function' && rideWith(); if (lift && lift.d < bikeD) { passIn(lift); return true; }          // (in with a friend: online.js)
    if (FOOT.roof && bikeD >= 2.6) { popup('Nothing to ride up here · Space jumps'); return true; }
    const ride = rideableNear(), car = carToTake();
    if (bikeD < 2.6) hopOn();
    else if (ride) takeRideable(ride);
    else if (car) { if (!(typeof tryCarDoor === 'function' && tryCarDoor(car))) takeCar(car); }
    else popup('Nothing to ride here: walk back to your bike');
    return true;
  }
  if (code === 'KeyT') { typeof openPhone === 'function' ? openPhone() : openMarket(); return true; }    // your phone (economy.js): works from the driver's seat too
  if (FOOT.air && FOOT.air.fighter && code === 'KeyE' && !FOOT.air.needsStart) { fireMissile(FOOT.air); return true; }
  if (FOOT.car && code === 'KeyE' && baseKey()) return true;          // (into your garage: base.js)
  if (FOOT.car || FOOT.air || FOOT.pass) return code === 'KeyE' || code.startsWith('Digit');   // (no fighting from the driver's seat)
  // on a roof: E takes the elevator back down (levels.js)
  if (FOOT.roof && code === 'KeyE' && !aircraftNear() && FOOT.roof.tower) { roofToElevator(); return true; }
  if (code === 'Digit1') { FOOT.weapon = 'fists'; return true; }
  if (code === 'Digit2') { if (FOOT.has.knife) FOOT.weapon = 'knife'; else popup('No knife: buy one in a store'); return true; }
  for (const slot of [3, 4, 5]) if (code === 'Digit' + slot) {
    // a slot key cycles the guns you own in that slot
    const own = Object.keys(WEAPONS).filter((k) => WEAPONS[k].slot === slot && FOOT.has[k]);
    if (!own.length) { popup(['', '', '', 'No pistol', 'No automatic', 'No shotgun'][slot] + ': press T for the market'); return true; }
    const i = own.indexOf(FOOT.weapon); FOOT.weapon = own[(i + 1) % own.length]; popup(WEAPONS[FOOT.weapon].name); return true;
  }
  if (code === 'KeyT') { openMarket(); return true; }
  if (code === 'KeyR') { reload(); return true; }
  if (code === 'KeyE') { if (!(footAirborne() && !FOOT.store)) interact(); return true; }
  return false;
}
function footMouse(dx, dy) {
  if (FOOT.air) { AIR.mx += dx; AIR.my += dy; return; }        // flying: the mouse steers (air.js)
  const k = 0.0025 * sens;
  // the mouse turns you and the camera together (aiming, only the camera; you follow it)
  FOOT.camYaw -= dx * k; if (!(FOOT.aiming && isGun(FOOT.weapon))) FOOT.yaw -= dx * k;
  FOOT.camPitch = clamp(FOOT.camPitch + dy * k, -0.5, 0.9);
}
canvas.addEventListener('mousedown', (e) => {
  if (!FOOT.on || state !== 'play' || !document.pointerLockElement || FOOT.menu) return;
  if (e.button === 0) { FOOT.fire = true; FOOT.fireHeld = true; }
  if (e.button === 2) FOOT.aiming = true;
});
addEventListener('mouseup', (e) => { if (e.button === 2) FOOT.aiming = false; if (e.button === 0) FOOT.fireHeld = false; });
canvas.addEventListener('contextmenu', (e) => { if (FOOT.on) e.preventDefault(); });
function reload() {
  if (!isGun(FOOT.weapon) || FOOT.clip >= WEAPONS[FOOT.weapon].clipSize || FOOT.ammo <= 0) return;
  const n = Math.min(WEAPONS[FOOT.weapon].clipSize - FOOT.clip, FOOT.ammo); FOOT.clip += n; FOOT.ammo -= n; FOOT.atkCd = 1.1; sfx.shift && sfx.shift(); popup('Reloading');
}

// ---------------------------------------------------------------- the step on foot
const FOOT_R = 0.32;      // body radius for walls and poles
function footBlocked(x, z) {
  if (FOOT.store) return storeBlocked(x, z);
  // on a roof: free to walk about, but not off the edge
  if (FOOT.vb && FOOT.vb.air) { const h = FOOT.vb.Y - GH(x, z), l = hitAtH(x, z, FOOT_R - 0.15, h); return !!l; }
  if (FOOT.roof) { const b = FOOT.roof.bi; return [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([a, c]) => !insideBuilding(b, x + a, z + c, 0)); }
  if (FOOT.vb && trackOn(x, z, FOOT.vb.Y - GH(x, z))) return false; if (FOOT.vb && trackWall(x, z, FOOT.vb.Y - GH(x, z))) return true;          // (up on the railway)
  return (solidBuildingAt(x, z, FOOT_R) >= 0 && !onRoadway(x, z)) || !!hitAt(x, z, FOOT_R - 0.15) || landAt(x, z) === 1 && !roadQuery(x, z, 6).in;
}
function footStep(d) {
  const F = FOOT, fig = F.fig;
  F.atkCd = Math.max(0, F.atkCd - d); F.hurtCd = Math.max(0, F.hurtCd - d); F.flashT = Math.max(0, F.flashT - d);
  fig.flash.visible = F.flashT > 0;
  // busy with something that takes a moment (smashing a car window: fight.js)
  if (F.busy && F.downT <= 0 && typeof fightFootStep === 'function' && fightFootStep(d)) { syncPlayerState(); return; }
  if (F.downT > 0) {
    F.busy = null;
    // knocked down / wasted
    F.downT -= d; fig.mixer.update(d);
    if (F.downT <= 0) footRecover();
    syncPlayerState(); return;
  }
  if (F.car || F.air || F.store || F.pass) F.vb = null;
  if (F.pass) { F.v = 0; F.fire = false; return; }          // (somebody else is driving: passFrame, online.js)
  if (F.car) { driveStep(d); syncPlayerState(); return; }
  if (F.air) { airStep(d); if (F.air) syncPlayerState(); return; }
  // on your way through a door (doors.js), or the first steps inside
  if (F.entering) { doorWalk(d); syncPlayerState(); return; }
  // movement, relative to where the camera looks
  const fw = padAx('KeyW', 'KeyS', -PAD.ly), st = padAx('KeyD', 'KeyA', PAD.lx);
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const aimed = F.aiming && isGun(F.weapon);
  let want = 0, dir = F.yaw;
  F.back = false; if (F.walkIn > 0) F.walkIn = F.store && !fw && !st ? F.walkIn - d : 0;
  if (aimed) {
    // aiming: strafe relative to the camera, facing where you aim
    if (fw || st) {
      const cs = Math.sin(F.camYaw), cc = Math.cos(F.camYaw);
      const mx = cs * fw - cc * st, mz = cc * fw + cs * st;         // camera forward is (sin, cos); right is (-cos, sin)
      dir = Math.atan2(mx, mz); want = 1.4;
    }
    F.yaw += wrapPi(F.camYaw - F.yaw) * Math.min(1, d * 18);
  } else {
    // A / D turn you, W / S walk forward and back; the camera swings round behind you (footCamera)
    // (on a controller you go where the stick points, as the camera sees it: pad.js)
    if (PAD.mag) F.yaw += wrapPi(F.camYaw - Math.atan2(st, fw) - F.yaw) * Math.min(1, d * 10); else F.yaw -= st * d * (F.v > 4.5 ? 2.2 : 2.9);
    if (PAD.mag) want = sprint ? 6.2 : 1 + 2.3 * PAD.mag;
    else if (fw > 0) want = sprint ? 6.2 : 3.3;
    else if (fw < 0) { want = 1.6; dir = F.yaw + Math.PI; F.back = true; }
    if (fw >= 0 || PAD.mag) dir = F.yaw;
    if (F.walkIn > 0) want = 1.5;
  }
  const up = !!(F.vb && F.vb.air); if (up) want = F.fallV ? 0 : Math.min(want, 2) * 0.6 + (F.jumpV || 0) * 0.8;      // (in the air you keep the speed you jumped with)
  F.v += (want - F.v) * Math.min(1, d * (want > F.v ? 6 : 10));
  const moveDir = want > 0.1 ? dir : F.back ? F.yaw + Math.PI : F.yaw;
  const nx = F.x + Math.sin(moveDir) * F.v * d, nz = F.z + Math.cos(moveDir) * F.v * d;
  // slide along walls: try the full step, then each axis
  if (!footBlocked(nx, nz)) { F.x = nx; F.z = nz; }
  else if (!footBlocked(nx, F.z)) F.x = nx;
  else if (!footBlocked(F.x, nz)) F.z = nz;
  else F.v *= 0.5;
  if (F.store) F.ry = stairStep(d);
  else {
    F.ry = 0; const q = roadQuery(F.x, F.z, 14), gy = q.in ? roadY(RC[MAP.eCls[q.e]].rank) : (q.e >= 0 && q.d < q.hw + 2.6 && RC[MAP.eCls[q.e]].walk) ? CURB : 0;
    footFall(d, gy);                        // gravity: jumps, roof edges, falls, the parachute (physics.js)
  }
  // attacks
  if ((F.fire || (F.fireHeld && WEAPONS[F.weapon].auto)) && F.atkCd <= 0) attack();
  F.fire = false;
  // animation
  const busy = fig.cur && /Punch|Sword|Shoot|Interact|Hit/.test(fig.cur) && fig.actions[fig.cur].isRunning();
  if (fig.cur === 'Roll' && fig.actions.Roll.isRunning()) { /* rolling out of a landing */ }
  else if (!busy && footAirborne()) personPlay(fig, F.chute ? 'Idle_Loop' : 'Jog_Fwd_Loop', 0.15, 0.35);
  else if (!busy) {
    if (aimed) personPlay(fig, F.v > 0.3 ? 'Walk_Loop' : 'Pistol_Aim_Neutral', 0.15, F.v > 0.3 ? F.v / 1.3 : 1);
    else if (F.v > 4.5) personPlay(fig, 'Sprint_Loop', 0.2, F.v / 6.2);
    else if (F.v > 2) personPlay(fig, 'Jog_Fwd_Loop', 0.2, F.v / 3.2);
    else if (F.v > 0.3) personPlay(fig, 'Walk_Loop', 0.2, (F.back ? -1 : 1) * F.v / 1.3);
    else personPlay(fig, isGun(F.weapon) ? 'Pistol_Idle_Loop' : 'Idle_Loop', 0.3);
  }
  fig.mixer.update(d);
  const gm = isGun(F.weapon) ? WEAPONS[F.weapon].model : ''; for (const [k, m] of Object.entries(fig.guns)) m.visible = k === gm; fig.knife.visible = F.weapon === 'knife';
  // traffic: getting hit by a car
  if (!F.store && F.hurtCd <= 0) for (const u of units) {
    if (!u.on || u.v < 3 || F.y > 1.4) continue;
    const dx = F.x - u.x, dz = F.z - u.z, c = Math.cos(u.yaw), s = Math.sin(u.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < (u.T.W || 1.9) / 2 + 0.3 && Math.abs(lz) < (u.T.L || 4.4) / 2 + 0.2) {
      footHurt(u.v * 7, 'Hit by a car', Math.sin(u.yaw) * u.v, Math.cos(u.yaw) * u.v);
      if (u.kind === 'car') { sfx.horn(u); u.v *= 0.4; }
      break;
    }
  }
  syncPlayerState();
}
// the rest of the game follows "S": where you are (tiles, map, cops, people); the bike's engine is off
function syncPlayerState() {
  S.x = FOOT.store ? FOOT.store.door.x : FOOT.x; S.z = FOOT.store ? FOOT.store.door.z : FOOT.z; S.y = FOOT.store ? 0 : FOOT.y; S.psi = FOOT.yaw;
  S.v = 0; S.thr = 0; S.skid = 0; S.burnSpin = 0;
  if (FOOT.y > 1.8 && !FOOT.car && !FOOT.air && !FOOT.store) S.y = FOOT.y;
  const fig = FOOT.fig;
  if (FOOT.store) { fig.g.position.set(FOOT.x, STORE_Y + (FOOT.ry || 0), FOOT.z); }
  else fig.g.position.set(FOOT.x, FOOT.y, FOOT.z);
  fig.g.rotation.y = FOOT.yaw;
  // the weapon points where you face: level and up/down with the view when aiming, a bit low otherwise
  if (fig.hand && (fig.knife.visible || isGun(FOOT.weapon))) aimHeld(fig.holder, fig.hand, FOOT.yaw, FOOT.aiming && isGun(FOOT.weapon) ? FOOT.camPitch * 0.6 : fig.knife.visible ? 0.15 : 0.3);
}
function footHurt(dmg, why, vx = 0, vz = 0) {
  // body armour soaks up most of a hit until it's used up
  const soak = Math.min(FOOT.armor, dmg * 0.7); FOOT.armor -= soak; dmg -= soak; if (soak) saveGuns();
  FOOT.hp -= dmg; FOOT.hurtCd = 0.8;
  screenBlood(0.3 + dmg / 50);
  if (dmg > 3) spawnBlood(FOOT.x, (FOOT.store ? STORE_Y + (FOOT.ry || 0) : FOOT.y) + 1.2, FOOT.z, vx ? Math.sign(vx) * 0.5 : Math.random() - 0.5, vz ? Math.sign(vz) * 0.5 : Math.random() - 0.5, Math.min(30, 6 + dmg));
  sfx.bodyHit(Math.min(1, dmg / 40)); flash(0.4); S.shake = Math.max(S.shake, 0.25);
  FOOT.x += vx * 0.08; FOOT.z += vz * 0.08;
  if (FOOT.hp <= 0) {
    const lost = Math.round(cash * 0.2); addCash(-lost);
    popup(`Wasted${lost ? ` · −$${lost}` : ''}`, 'bad'); popup(why, 'bad');
    personPlay(FOOT.fig, 'Death01', 0.1); FOOT.downT = 3.2;
    if (typeof missionEvent === 'function') missionEvent('wasted');
  } else { personPlay(FOOT.fig, 'Hit_Chest', 0.08); popup(why, 'bad'); }
}
function footRecover() {
  // wasted: back on your feet next to the bike, patched up, wanted level cleared
  FOOT.hp = 100; heat = 0; chaseMax = 0;
  const P = FOOT.park; if (FOOT.store) clearRoom(); FOOT.store = null; FOOT.roof = null; FOOT.air = null; FOOT.vb = null; FOOT.y = P.y || 0; FOOT.chute = false;
  FOOT.x = P.x + 1; FOOT.z = P.z; personPlay(FOOT.fig, 'Idle_Loop', 0.2);
}
function busyAnim(name) { const fig = FOOT.fig; FOOT.actN = (FOOT.actN || 0) + 1; if (fig.actions[name]) { fig.cur = null; personPlay(fig, name, 0.08, 1.25); } }

// ---------------------------------------------------------------- fighting
// Everyone you can hit: people on the street, and the people in the room you're in
function targets() {
  const cops = FCOPS.filter((p) => !!p.inRoom === !!FOOT.store);
  // (never children: they can't be hit, robbed or shot)
  const list = FOOT.store ? (cops.length ? ROOM.people.concat(cops) : ROOM.people) : cops.length ? peds.concat(cops) : peds;
  const own = list.some((p) => p.kid) ? list.filter((p) => !p.kid) : list, others = netTargets(); return others.length ? own.concat(others) : own;          // (and other players: online.js)
}
function personPos(p) { return p.net ? new THREE.Vector3(p.x, p.g.position.y + 1.15, p.z) : FOOT.store ? new THREE.Vector3(p.x, STORE_Y + 1.15 + (p.y0 > 2 ? p.y0 : 0), p.z) : new THREE.Vector3(p.x, (p.g.position.y || 0) + 1.15, p.z); }
function hitPerson(p, dmg, how) {
  if (p.net) { netHit(p, dmg, how); return; }
  if (FOOT.store) roomHurt(p, dmg, how); else if (p.isCop) copHurt(p, dmg, how); else hurtPed(p, dmg, FOOT.x, FOOT.z, how);
}
function attack() {
  const F = FOOT, w = WEAPONS[F.weapon];
  if (isGun(F.weapon)) {
    if (F.clip <= 0) { if (F.ammo > 0) reload(); else { popup('Out of ammo'); F.atkCd = 0.4; } return; }
    F.shots = (F.shots || 0) + 1; F.clip--; F.atkCd = w.cd; F.flashT = 0.06; busyAnim('Pistol_Shoot'); sfx.gun && sfx.gun();
    // each round (a shotgun fires a spread of pellets) goes where the crosshair points, give or take the weapon's
    // spread; whoever is closest to that line (within a small cone) is hit
    camera.updateMatrixWorld();
    const o = camera.position.clone(), aim = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const camR = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), camU = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const dmgTo = new Map(), was = BOTS.hits; let others = false;
    for (let k = 0; k < (w.pellets || 1); k++) {
      const sp = w.spread || 0, dirV = aim.clone().addScaledVector(camR, (Math.random() - 0.5) * 2 * sp).addScaledVector(camU, (Math.random() - 0.5) * 2 * sp).normalize();
      let best = null, bt = w.range;
      for (const p of targets()) {
        if (!p.on || p.dead) continue;
        const c = personPos(p), t = c.clone().sub(o).dot(dirV);
        if (t < 0.5 || t > bt) continue;
        const miss = o.clone().addScaledVector(dirV, t).distanceTo(c);
        if (miss < (w.pellets ? 0.4 : 0.5 + t * 0.03)) { bt = t; best = { p }; }
      }
      if (!F.store) {
        for (const u of units) {
          if (!u.on || u.player) continue;
          const c = new THREE.Vector3(u.x, 0.9, u.z), t = c.clone().sub(o).dot(dirV);
          if (t < 0 || t > bt) continue;
          if (o.clone().addScaledVector(dirV, t).distanceTo(c) < 1.4) { bt = t; best = { u }; }
        }
        // bullets stop at walls
        for (let s = 2; s < bt; s += 1.5) { const p = o.clone().addScaledVector(dirV, s); if (buildingAt(p.x, p.z, 0) >= 0 && p.y < 30) { best = null; break; } }
      }
      if (best && best.p) dmgTo.set(best.p, (dmgTo.get(best.p) || 0) + w.dmg);
      else if (best && best.u && best.u.bot) botFall(best.u, dirV.x * 3 + Math.sin(best.u.yaw) * best.u.v * 0.7, dirV.z * 3 + Math.cos(best.u.yaw) * best.u.v * 0.7);
      else if (best && best.u) { const u = best.u; others = true; u.hitT = 3; u.v *= 0.3; sfx.metal(0.3); if (u.kind !== 'car') addHeat(2); }
    }
    for (const [p, dmg] of dmgTo) { if (isCrew(p)) BOTS.hits++; else others = true; hitPerson(p, dmg, 'shot'); }
    if (F.store) roomPanic(); else panic(F.x, F.z, 70);
    // gunfire: a cop who hears it comes; otherwise it's up to whoever heard it to call
    if (others || BOTS.hits === was && !crewAimed(o, aim, w.range)) reportCrime(F.x, F.z, 1.2, true);          // (hitting one of the riders is between you and them: bots.js)
    return;
  }
  // melee: the nearest person in front of you, in reach
  F.atkCd = w.cd;
  if (F.weapon === 'fists') busyAnim(F.combo++ % 2 ? 'Punch_Cross' : 'Punch_Jab'); else busyAnim('Sword_Attack');
  sfx.swing && sfx.swing();
  const best = nearestPersonInFront(w.range + 0.4, true);
  if (best) {
    setTimeout(() => { if (best.on && !best.dead) { hitPerson(best, w.dmg, F.weapon); sfx.bodyHit(F.weapon === 'knife' ? 0.6 : 0.45); } }, 180);
    if (F.store) roomPanic();
    reportCrime(best.x, best.z, F.weapon === 'knife' ? 1.2 : 0.6, false);
  }
}
function nearestPersonInFront(maxD, any) {
  const fx = Math.sin(FOOT.yaw), fz = Math.cos(FOOT.yaw);
  let best = null, bd = maxD;
  for (const p of targets()) {
    if (!p.on || p.dead || (!any && p.robbed) || (FOOT.store && !atLevel(p.y0))) continue;
    const dx = p.x - FOOT.x, dz = p.z - FOOT.z, dd = Math.hypot(dx, dz);
    if (dd < bd && (dx * fx + dz * fz) / (dd || 1) > 0.3) { bd = dd; best = p; }
  }
  return best;
}
const nearestPedInFront = (d) => nearestPersonInFront(d, false);

// ---------------------------------------------------------------- what's in front of you outside: a shop or a home
function buildingInFront() {
  if (FOOT.store || !MAP) return null;
  const fx = Math.sin(FOOT.yaw), fz = Math.cos(FOOT.yaw);
  const bi = solidBuildingAt(FOOT.x + fx * 1.1, FOOT.z + fz * 1.1, 0.1);      // (only a building you can see)
  if (bi < 0) return null;
  // a home of your own (economy.js)
  const mine = typeof ownedHomeAt === 'function' && ownedHomeAt(bi);
  if (mine) return { type: 'myhome', name: mine.name, bi, prop: mine };
  // at a shop front, the shop you see through its window (windows.js)
  return winUnitAt(bi, FOOT.x, FOOT.z) || buildingIs(bi);
}
// what a building is inside
function buildingIs(bi) {
  const m = MAP;
  const k = m.bKind[bi], bb = bi * 4, area = (m.bBox[bb + 2] - m.bBox[bb]) * (m.bBox[bb + 3] - m.bBox[bb + 1]), H = m.bH[bi], bnm = m.bName[bi] ? m.names[m.bName[bi]] : '';
  // a mall: a concourse with shops off it (levels.js)
  // (a big commercial building with several shops in it, or one that's called a mall or centre; not a bank's HQ)
  if (k === 3 && area > 2500 && H < 70 && (/mall|centre|center|plaza|galleria|shopping|market|square/i.test(bnm) || shopsInBuilding(bi).length >= 3 || (area > 9000 && !bnm)))
    return { type: 'mall', name: bnm || 'Shopping Centre', bi };
  // a high-rise: a lobby and elevators up to floors of apartments or offices
  if ((k === 2 && H > 9.5) || ((k === 0 || k === 3) && H > 40)) return { type: 'tower', name: bnm || (k === 2 ? (H > 20 ? 'Apartment tower' : 'Apartment building') : 'Office tower'), offices: k !== 2, floors: clamp(Math.floor(H / 3.3) - 1, 2, 60), bi };
  // the building's shop: always the same one, wherever you walk up to it (cached per building)
  // (a building with several shops in it: you pick which one from its directory)
  const seen = new Set(), inside = shopsInBuilding(bi).filter((s) => !seen.has(s.name) && seen.add(s.name)).slice(0, 10);
  if (inside.length > 1) return { type: 'shops', name: bnm || 'the shops', shops: inside, bi };
  if (inside.length) return { type: 'store', name: inside[0].name, kind: inside[0].kind, bi };
  if (m.bFlags[bi] & 1) return { type: 'store', name: 'Corner Store', kind: 'convenience', bi };
  // a mid-rise office block with no shop on the street: a lobby and stairs up to its floors
  if ((k === 0 || k === 3) && H > 12 && area > 300) return { type: 'tower', name: bnm || 'Office building', offices: true, floors: clamp(Math.floor(H / 3.6) - 1, 2, 60), bi };
  // houses and apartments (and small unmarked buildings) are homes you can break into
  if (k === 1 || k === 2 || (k === 0 && area < 500 && m.bH[bi] < 14)) {
    // how well off the family is (homes.js): a mansion is a mansion from the street
    const tier = typeof homeWealth === 'function' ? Math.min(k === 2 ? 2 : 3, homeWealth(bi)) : 1;
    return { type: 'home', name: k === 2 ? 'Apartment' : tier === 3 ? 'Mansion' : 'House', bi, tier };
  }
  return null;
}
const shopInFront = () => { const b = buildingInFront(); return b && b.type === 'store' ? b : null; };
function interact() {
  if (FOOT.store) { roomInteract(); return; }
  if (baseAtDoor()) { baseIn(); return; }          // (base.js)
  const p = nearestPedInFront(2.2);
  if (p) { if (p.rough) roughGive(p); else robPerson(p); return; }
  const b = buildingInFront();
  if (b) { if (b.type === 'shops') shopDirectory(b); else openFacadeDoor(b); return; }
  popup('Nothing here');
}
// the directory board of a building with several shops: each one is its own walk-in shop (always the same room)
function shopDirectory(b) {
  FOOT.menu = true;
  storeMenu.innerHTML = `<h3>${b.name === 'the shops' ? 'Shops here' : b.name}</h3><p>${b.shops.length} shops in this building · pick one to go in</p>`;
  b.shops.forEach((s, i) => {
    const e = document.createElement('button'); e.type = 'button';
    e.innerHTML = `<span>${s.name}</span><span>${String(s.kind || 'shop').replace(/_/g, ' ')}</span>`;
    e.onclick = () => { closeStoreMenu(); openFacadeDoor({ type: 'store', name: s.name, kind: s.kind, bi: i ? (b.bi * 31 + i * 7 + 5e6) % 1e7 : b.bi }); };
    storeMenu.appendChild(e);
  });
  const c = document.createElement('button'); c.type = 'button'; c.innerHTML = '<span>Never mind</span><span>E</span>'; c.onclick = closeStoreMenu; storeMenu.appendChild(c);
  storeMenu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
// a hold-up: hands up, hands over the cash, then runs
function robPerson(p) {
  if (p.net) { netRob(p); return; }
  // on the street, not everyone hands it over (fight.js)
  if (!FOOT.store && typeof resistRobbery === 'function' && resistRobbery(p)) return;
  const amt =10 + Math.floor(Math.random() * (FOOT.weapon === 'fists' ? 50 : 120));
  p.robbed = true; p.idle = 2.2; p.watch = [FOOT.x, FOOT.z]; p.pose = 'film';
  if (p.model) { p.model.cur = null; personPlay(p.model, 'Interact', 0.1); }
  say(p, pick(Math.random, ['Ok ok! Take it!', "Don't hurt me!", 'Here, just take it', 'Please!']), false);
  if (FOOT.store) p.cower = true;
  else setTimeout(() => { if (p.on && !p.dead) startFlee(p, FOOT.x, FOOT.z, 12); }, 1800);
  addCash(amt); popup(`Robbed +$${amt}`, 'good'); sfx.cash && sfx.cash();
  reportCrime(p.x, p.z, 1.0, false);
}

// ---------------------------------------------------------------- your bag of stolen goods
const BAG_MAX = 8;
FOOT.bag = store.get('wc-bag', []);
function bagValue() { return FOOT.bag.reduce((s, it) => s + it.value, 0); }
function takeItem(name, value) {
  if (FOOT.bag.length >= BAG_MAX) { popup('Your bag is full: sell at a store counter'); return false; }
  FOOT.bag.push({ name, value }); store.set('wc-bag', FOOT.bag);
  popup(`Took ${name} ($${value})`, 'good'); sfx.cash && sfx.cash();
  return true;
}

// ---------------------------------------------------------------- walk-in interiors: stores and homes
// Built far below the city, one at a time. A store has shelves (shoplift them), a till and a cashier (buy, sell,
// rob). A home has a living room and kitchen, valuables to take, and the family, who cower, plead and call the cops.
const STORE_Y = -800;
const ROOM_BOX = { x0: -7, x1: 7, z0: -5, z1: 5 };
const ROOM = { g: null, kind: '', box: { ...ROOM_BOX }, solids: [], people: [], loot: [], shelves: [], spots: [], anim: [], door: { x: 0, z: -4.6 }, counter: { x: 4.2, z: 2.8 }, called: 0, alarm: false, disp: [] };
const STORE = ROOM;                                  // (the store test hooks use this name)
const robbedTills = new Set(), lootedHomes = new Set();
function roomAdd(geo, mat, x, y, z, solid) { const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); if (mat.isMeshStandardMaterial && geo.type !== 'PlaneGeometry') me.castShadow = me.receiveShadow = !mat.transparent; ROOM.g.add(me); ROOM.disp.push(geo); if (solid) ROOM.solids.push(solid); return me; }
function clearRoom() {
  bloodRoomClear(); ROOM.visit = (ROOM.visit || 0) + 1;
  propClear(); ROOM.rp = ROOM.st = ROOM.shade = null;
  if (ROOM.g) { scene.remove(ROOM.g); for (const d of ROOM.disp) d.dispose && d.dispose(); }
  for (const p of ROOM.people) scene.remove(p.g);
  Object.assign(ROOM, { g: null, solids: [], people: [], loot: [], shelves: [], spots: [], anim: [], disp: [], called: 0, alarm: false, box: { ...ROOM_BOX }, hold: null, guardT: 0, counter: { x: 4.2, z: 2.8 }, raidT: 0, raidNext: 0, raided: false, back: null, items: null, reported: false, stairs: null, flights: [], sway: 0, shut: false, openCam: false, decks: null, lv: '', ceil: null, winKey: null, view: null, mallUnits: null, mallOf: null, walk: null }); FOOT.ry = 0;
  if (typeof FCOPS !== 'undefined') for (const p of FCOPS.slice()) if (p.inRoom) removeFootCop(p);
  ROOM.door.z = ROOM.box.z0 + 0.4;
}
// (the shell, its light and its surfaces: rooms.js; the things in it: props.js)
// someone in the room: anim is what they do (idle, sitting, dancing), y lifts them (onto a chair, say)
function addRoomPerson(seed, x, z, yaw, role, anim = 'Idle_Loop', y = 0) {
  const m = makePed(mulberry(seed), { kids: role === 'family' });
  const g = new THREE.Group(); g.add(m.root); g.position.set(x, STORE_Y + y, z); g.rotation.y = yaw; g.scale.setScalar(m.size); scene.add(g);
  personPlay(m, anim, 0.1);
  const p = { on: true, x, z, yaw, hp: 100, dead: false, robbed: false, cower: false, role, model: m, g, body: g, idleAnim: anim, kid: m.kid, y0: y };
  ROOM.people.push(p);
  return p;
}
// things to use in a room: { x, z, label, act, ok } (a meal, a drink, the vault, a slot machine, the changing room)
function addSpot(x, z, label, act, ok, y = 0) { ROOM.spots.push({ x, z, y, label, act, ok: ok || (() => true) }); }
function nearSpot() {
  let best = null, bd = 1.7;
  for (const s of ROOM.spots) { if (!atLevel(s.y) || !s.ok()) continue; const d = Math.hypot(s.x - FOOT.x, s.z - FOOT.z); if (d < bd) { bd = d; best = s; } }
  return best;
}
function buildStoreRoom(shop) {
  // restaurants, bars, banks, clothes shops and casinos have their own interiors (interiors.js)
  const ik = interiorKind(shop.kind);
  if (ik !== 'store') { INTERIORS[ik](shop); return; }
  // every other shop is fitted out for what it sells, and laid out its own way (shops.js)
  if (typeof buildShop === 'function') { buildShop(shop); return; }
  ROOM.kind = 'store'; roomShell(shop.bi, '#d8d6d0', '#e4dccb');
  const shelfM = roomMat('#9aa0a6', 0.3), prod = new THREE.BoxGeometry(0.18, 0.24, 0.14); ROOM.disp.push(prod);
  const pcols = ['#d8312a', '#2a6ad8', '#f2c230', '#2aa05a', '#e86a1a', '#f2f2f2', '#7a3ad8', '#1a1a1a'];
  const N = 2 * 2 * 4 * 26, pm = new THREE.MeshLambertMaterial({ emissive: '#222' }); ROOM.disp.push(pm);
  const im = new THREE.InstancedMesh(prod, pm, N); let k = 0; const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (const sx of [-5, -2]) {
    roomAdd(new THREE.BoxGeometry(1.0, 1.8, 6), shelfM, sx, 0.9, 0.6, { x0: sx - 0.55, x1: sx + 0.55, z0: -2.45, z1: 3.65 });
    ROOM.shelves.push({ x: sx, z0: -2.4, z1: 3.6 });
    for (const side of [-1, 1]) for (let lvl = 0; lvl < 4; lvl++) for (let i = 0; i < 26 && k < N; i++) {
      m4.makeTranslation(sx + side * 0.36, 0.35 + lvl * 0.42, -2.2 + i * 0.22); im.setMatrixAt(k, m4);
      col.set(pcols[(i * 7 + lvl * 3 + (sx > -3 ? 1 : 0) + side) % pcols.length]); im.setColorAt(k, col); k++;
    }
  }
  im.count = k; ROOM.g.add(im);
  roomAdd(new THREE.BoxGeometry(5, 2.2, 0.8), roomMat('#cfe9f5', 0.8), -3.5, 1.1, ROOM.box.z1 - 0.45, { x0: -6.05, x1: -0.95, z0: ROOM.box.z1 - 0.9, z1: ROOM.box.z1 });
  const c = ROOM.counter;
  roomAdd(new THREE.BoxGeometry(3.2, 1.0, 0.8), roomMat('#6a4a32', 0.3), c.x, 0.5, c.z - 0.6, { x0: c.x - 1.65, x1: c.x + 1.65, z0: c.z - 1.05, z1: c.z - 0.15 });
  roomAdd(new THREE.BoxGeometry(0.4, 0.25, 0.3), roomMat('#202226', 0.2), c.x + 0.6, 1.13, c.z - 0.6);
  addRoomPerson(4242 + shop.bi, c.x, c.z + 0.25, Math.PI, 'cashier');
}
// a home: sofa, TV, coffee table, kitchen along the back, a bookcase; valuables to take; the family at home
const LOOT_TYPES = [['TV', 120, 260], ['Laptop', 180, 420], ['Jewellery box', 250, 700], ['Games console', 90, 220], ['Cash stash', 60, 400], ['Watch', 120, 500], ['Tablet', 90, 240]];
function buildHomeRoom(home) {
  ROOM.kind = 'home';
  const r = mulberry(home.bi * 31 + 7), pickC = (a) => a[Math.floor(r() * a.length)];
  roomShell(home.bi, pickC(['#8a6a4a', '#a8865c', '#6e5038', '#b9a88e']), pickC(['#e8e2d4', '#d8e0e4', '#efe4d2', '#e0d8e8']), home.shell || {});
  const { x0, x1, z1 } = ROOM.box;
  // living room: sofa facing the TV, rug, coffee table
  const sofaC = pickC(['#4a5a6e', '#6e4a3a', '#3a3a3e', '#7a6a52']);
  hmSofa(-3.5, 1.6, Math.PI, 2.5, sofaC); hmRug(3.2, 2.2, pickC(['#8a2a2a', '#2a4a6a', '#a89468', '#4a5a40']), -3.5, 0.2);
  prop('modern_coffee_table_01', -3.5, 0, 0.2, Math.PI / 2, { solid: [0.62, 0.32] }); prop('modern_wooden_cabinet', -3.5, 0, -2.25, 0, { w: 1.9, solid: [0.95, 0.25] }); hmLamp(-5.4, 1.9); prop(pickC(['ArmChair_01', 'modern_arm_chair_01', 'GreenChair_01']), -5.6, 0, 0.2, Math.PI / 2, { solid: [0.4, 0.4] }); prop('office_notepads', -3.3, 0.4, 0.2, 0.3, { s: 0.35 });
  // kitchen along the back wall, with a table
  hmKitchen(3.2, z1 - 0.02, Math.PI, 4.4, pickC(['#d9d5ca', '#4a5a50', '#3a4650', '#7a5232', '#b8b2a4'])); ROOM.solids.push({ x0: 0.9, x1, z0: z1 - 0.7, z1 }); RP('steel')(bevelBox(0.74, 1.86, 0.64, 0.012), 6.2, 0.96, z1 - 0.36); for (const [y, h] of [[1.55, 0.4], [0.85, 0.6]]) RP('steel').cyl(0.011, 0.011, h, 5.92, y, z1 - 0.72); RP('dark').box(0.73, 0.006, 0.01, 6.2, 1.25, z1 - 0.682, 0, 0);
  hmTable(3.2, 1.0, 1.4, 0.9, '#7a5232'); ROOM.solids.push({ x0: 2.45, x1: 3.95, z0: 0.5, z1: 1.5 }); for (const [cx, s] of [[2.85, -1], [3.55, -1], [2.85, 1], [3.55, 1]]) prop('dining_chair_02', cx, 0, 1.0 + s * 0.62, s > 0 ? Math.PI : 0, { s: 0.92 }); prop('potted_plant_04', 3.35, 0.76, 1.05, 0);
  // bookcase on the side wall, a few pictures, a clock, shoes by the door
  hmBooks(x0 + 0.03, -1.2, 1.7, 1, r); hmArt(-3.5, 1.85, z1 - 0.04, 1.5, 0.9, Math.PI, home.bi * 3 + 1); prop('wall_clock', 0.2, 2.1, z1 - 0.03, Math.PI); prop('fancy_picture_frame_01', x0 + 0.03, 1.7, 1.4, Math.PI / 2, { s: 1.3 }); shoe(1.7, 0, -4.6, 0.3, '#e0dccf', 0); shoe(1.85, 0, -4.62, 0.1, '#e0dccf', 0); shoe(2.15, 0, -4.6, -0.2, '#3a2416', 1); shoe(2.3, 0, -4.58, -0.1, '#3a2416', 1); ixPlant(-1.2, z1 - 0.5);
  // the stairs up to the bedrooms, along the right wall (floors.js)
  if (!(home.shell && home.shell.front === 'wall') && typeof addStairs === 'function') addStairs(x1 - 0.6, -3.6, 0, 1, 4.4, 1.1, 3.2, pickC(['#8a6a4a', '#e8e4dc', '#6a4a30']));
  // valuables: where they'd really be
  const spots = [[-3.5, 0.58, -2.2, 'TV'], [3.0, 0.765, 1.0, 'Laptop'], [x0 + 0.17, 2.03, -0.9, 'Jewellery box'], [-2.75, 0.53, -2.15, 'Games console'], [5.0, 0.98, z1 - 0.35, 'Cash stash'], [-3.2, 0.4, 0.25, 'Watch']];
  for (const [x, y, z, nm] of spots) {
    if (lootedHomes.has(home.bi + nm) || r() < 0.25) continue;
    const t = LOOT_TYPES.find((l) => l[0] === nm), value = Math.round(t[1] + r() * (t[2] - t[1]));
    const size = nm === 'TV' ? [1.3, 0.75, 0.08] : nm === 'Laptop' ? [0.35, 0.03, 0.25] : nm === 'Games console' ? [0.3, 0.07, 0.25] : [0.18, 0.1, 0.14];
    const mesh = roomAdd(new THREE.BoxGeometry(...size), roomMat(nm === 'TV' || nm === 'Laptop' || nm === 'Games console' ? '#141518' : nm === 'Cash stash' ? '#3a7a3a' : '#c8a040', 0.4), x, y + size[1] / 2 + (nm === 'TV' ? 0.12 : 0), z);
    ROOM.loot.push({ name: nm, value, mesh, x, z, key: home.bi + nm });
  }
  // the family: one to four people at home, in the living room and kitchen
  const n = 1 + Math.floor(r() * 4);
  const at = [[-2.2, 1.0, Math.PI * 1.2], [2.4, 2.6, Math.PI * 0.9], [-4.6, -0.6, Math.PI * 0.6], [4.2, 0.0, Math.PI * 1.4]];
  for (let i = 0; i < n; i++) { const [x, z, yaw] = at[i]; addRoomPerson(home.bi * 13 + i, x, z, yaw, 'family'); }
}
// Flip a built room left to right (the door stays in the middle): the meshes, the walls you bump into, the people,
// the things to use. (three.js handles the mirrored winding; signs are flipped back so their writing reads right)
// in a room built the other way round, things stay the right way round themselves: what's printed on them can be read
function rightWay(im) {
  if (im.scale.x < 0) return; im.scale.x = -1; const e = im.instanceMatrix.array;
  for (let i = 0; i < im.count * 16; i += 16) for (const k of [1, 2, 4, 8, 12]) e[i + k] *= -1; im.instanceMatrix.needsUpdate = true;
}
function mirrorRoom() {
  const g = ROOM.g; g.scale.x = -1;
  g.traverse((o) => { if (o.userData.sign) o.scale.x *= -1; if (o.isInstancedMesh) rightWay(o); });
  const b = ROOM.box; ROOM.box = { x0: -b.x1, x1: -b.x0, z0: b.z0, z1: b.z1 };
  ROOM.solids = ROOM.solids.map((s) => ({ x0: -s.x1, x1: -s.x0, z0: s.z0, z1: s.z1 }));
  for (const p of ROOM.people) { p.x = -p.x; p.yaw = -p.yaw; p.g.position.x = p.x; p.g.rotation.y = p.yaw; }
  for (const s of ROOM.spots) s.x = -s.x;
  for (const l of ROOM.loot) l.x = -l.x;
  for (const s of ROOM.shelves) { if (s.x0 != null) { const a = -s.x1; s.x1 = -s.x0; s.x0 = a; } else s.x = -s.x; }
  ROOM.counter = { x: -ROOM.counter.x, z: ROOM.counter.z };
  if (ROOM.vault) ROOM.vault.x = -ROOM.vault.x;
  if (ROOM.stairs) { ROOM.stairs.x = -ROOM.stairs.x; ROOM.stairs.dx = -ROOM.stairs.dx; }
  for (const s of ROOM.flights) { s.x = -s.x; s.dx = -s.dx; if (s.hole) s.hole = { x0: -s.hole.x1, x1: -s.hole.x0, z0: s.hole.z0, z1: s.hole.z1 }; }
}
function roomHurt(p, dmg, how) {
  if (p.kid) return;
  p.hp -= dmg;
  bloodHit(p, STORE_Y, FOOT.x, FOOT.z, how);
  if (p.hp <= 0) {
    p.dead = true; p.model.cur = null; personPlay(p.model, 'Death01', 0.06); roomCrime();
    const visit = ROOM.visit; setTimeout(() => visit === ROOM.visit && bloodPool(p.x - Math.sin(p.yaw) * 0.7, STORE_Y, p.z - Math.cos(p.yaw) * 0.7), 900);
    return;
  }
  p.model.cur = null; personPlay(p.model, how === 'shot' ? 'Hit_Chest' : 'Hit_Head', 0.06);
  if (typeof roomFightBack === 'function' && roomFightBack(p, how)) return;     // someone tough hits back (fight.js)
  say(p, pick(Math.random, PED_HURT), false);
  p.cower = true;
}
function roomPanic() {
  if (ROOM.people.some((p) => p.role === 'guard' && !p.dead)) ROOM.alarm = true;
  for (const p of ROOM.people) if (!p.dead && !p.cower && p.role !== 'guard') { p.cower = true; if (Math.random() < 0.5) say(p, pick(Math.random, PED_SCREAM), false); }
}
// the ground floor of a building (also when you come back down the stairs: floors.js)
function buildBuildingRoom(b) {
  // malls and high-rises (levels.js) have more inside: shops off a concourse; a lobby, elevators, floors of apartments
  if (b.type === 'base') baseRoom(); else if (b.type === 'myhome') buildMyHome(b.prop); else if (b.type === 'mall') buildMall(b); else if (b.type === 'tower') buildLobby(b); else if (b.type === 'store') buildStoreRoom(b); else if (typeof buildHouse === 'function') buildHouse(b, b.tier ?? 1); else buildHomeRoom(b);
  if (b.type !== 'mall' && b.type !== 'base' && mulberry(b.bi * 97 + 13)() < 0.5) mirrorRoom();          // half the buildings have the layout the other way round
}
function enterRoom(b, at) {
  streetSnap(); WIN.show = [];
  clearRoom();
  if (!winEnter(b)) buildBuildingRoom(b);
  ROOM.winKey = b.unit ? b.unit.key : null;
  ROOM.door.z = ROOM.box.z0 + 0.4;
  const fx = Math.sin(FOOT.yaw), fz = Math.cos(FOOT.yaw);
  FOOT.store = { b, name: b.name, kind: b.kind || 'home', type: b.type, bi: b.bi, door: { x: FOOT.x - fx * 0.6, z: FOOT.z - fz * 0.6, yaw: FOOT.yaw + Math.PI }, wall: at || (MAP && !FOOT.store ? wallPoint() : null), y: FOOT.y };
  if (at) Object.assign(FOOT.store.door, { x: at.x + Math.sin(at.yaw) * 0.9, z: at.z + Math.cos(at.yaw) * 0.9, yaw: at.yaw });
  FOOT.walkIn = at ? 0.55 : 0; FOOT.x = 0; FOOT.z = ROOM.door.z + (at ? 0.25 : 0.8); FOOT.yaw = 0; FOOT.camYaw = 0;
  camSnap = true;
  if (b.type === 'store') { sfx.ding && sfx.ding(); greet(); }          // (the door chime: for you, not for rooms built behind the windows)
  if (b.type === 'store') popup(ROOM.kind === 'store' ? `${b.name} · E at the counter, E at a shelf to pocket something` : `${b.name} · walk up to things: the key to press shows over them`, '');
  else if (b.type === 'mall') popup(`${b.name} · walk up to a shop to go in`, '');
  else if (b.type === 'tower') popup(`${b.name} · take the elevator up (E)`, '');
  else if (b.type === 'base') popup('Home base · walk up to a car, the bench, the bed, the laptop', 'good');
  else if (b.type === 'myhome') myHomeArrive(b);
  else homeArrive(b.name);
}
function homeArrive(name) {
  popup(`Broke into the ${name.toLowerCase()} · E to take things, a weapon out to rob people`, 'bad');
  if (FOOT.store) FOOT.store.disturbed = true;
  sfx.glass && sfx.glass(0.5);
  // the family screams; someone calls the police unless you deal with them fast
  for (const p of ROOM.people) { if (p.role === 'guard') continue; p.cower = true; say(p, pick(Math.random, ['Who are you?!', 'Get out of our house!', 'Please, take anything!', "I'm calling 911!"]), false); }
  if (typeof homeDefends === 'function') homeDefends();          // someone may stand their ground (fight.js)
  // a mansion has an alarm: it goes straight to the police, and security comes for you
  if (ROOM.wealth === 3) { ROOM.alarm = true; popup('The alarm is going off · security is armed', 'cop'); roomCrime(); return; }
  ROOM.called = 8;
  if (ROOM.wealth != null) popup(`A ${WEALTH_NAME[ROOM.wealth]} family`, '');
}
function leaveStore() {
  const D = FOOT.store.door, W = FOOT.store.wall; if (W) streetDoor(W, FOOT.store.b, false, 3);
  FOOT.store = null;
  FOOT.x = D.x; FOOT.z = D.z; FOOT.yaw = D.yaw; FOOT.camYaw = D.yaw;
  winLeave(); clearRoom(); BASE.show = [];
  camSnap = true;
  if (typeof afterLeave === 'function') afterLeave();          // (a car out of your garage, waiting: economy.js)
}
function storeBlocked(x, z) {
  const b = ROOM.box;
  if (x < b.x0 + FOOT_R || x > b.x1 - FOOT_R || z > b.z1 - FOOT_R) return true;
  if (z < b.z0 + FOOT_R) return ROOM.shut || Math.abs(x) > 1.2;          // the doorway (a lift's stays shut till it's there)
  if (stairBlocked(x, z)) return true;
  if (!(ROOM.decks && FOOT.ry > 2.2) && ROOM.solids.some((s) => x > s.x0 - FOOT_R && x < s.x1 + FOOT_R && z > s.z0 - FOOT_R && z < s.z1 + FOOT_R)) return true;
  return ROOM.people.some((p) => !p.dead && atLevel(p.y0) && Math.hypot(p.x - x, p.z - z) < 0.5);
}
// E inside: the counter, a shelf, a valuable, or a person
function nearCounter() { return ROOM.kind === 'store' && Math.hypot(FOOT.x - ROOM.counter.x, FOOT.z - (ROOM.counter.z - 1.3)) < 1.8; }
function nearLoot() { let best = null, bd = 1.6; for (const l of ROOM.loot) { const d = Math.hypot(l.x - FOOT.x, l.z - FOOT.z); if (d < bd) { bd = d; best = l; } } return best; }
// (a shelf is a run along z at x, or a rectangle x0..x1, z0..z1 for wall shelves and display tables)
function nearShelf() { return ROOM.kind === 'store' && ROOM.shelves.some((s) => s.x0 != null ? FOOT.x > s.x0 - 1.0 && FOOT.x < s.x1 + 1.0 && FOOT.z > s.z0 - 1.0 && FOOT.z < s.z1 + 1.0 : Math.abs(FOOT.x - s.x) < 1.2 && FOOT.z > s.z0 - 0.3 && FOOT.z < s.z1 + 0.3); }
function roomInteract() {
  if (nearCounter()) { openStoreMenu(); return; }
  const s = nearSpot();
  if (s) { s.act(s); return; }
  // inside, holding someone up is a choice: only with a weapon out (walking in is just walking in)
  const p = roomMark();
  if (p) { if (p.rough) roughGive(p); else robPerson(p); return; }
  const l = nearLoot();
  if (l) {
    if (!takeItem(l.name, l.value)) return;
    l.mesh.visible = false; if (l.also) for (const m of l.also) m.visible = false; ROOM.loot.splice(ROOM.loot.indexOf(l), 1); lootedHomes.add(l.key);
    if (ROOM.people.some((q) => !q.dead && !q.cower)) roomCrime();
    return;
  }
  if (nearShelf()) {
    // shoplifting: the cashier might see
    const items = ROOM.items || [['Energy drinks', 8, 20], ['Snacks', 5, 15], ['Phone charger', 15, 40], ['Sunglasses', 20, 60], ['Headphones', 30, 90]];
    const it = items[Math.floor(Math.random() * items.length)], v = Math.round(it[1] + Math.random() * (it[2] - it[1]));
    if (!takeItem(it[0], v)) return;
    const cashier = ROOM.people.find((q) => q.role === 'cashier' && !q.dead && !q.cower);
    if (cashier && Math.random() < 0.4) { say(cashier, pick(Math.random, ['Hey! Put that back!', "I saw that!", "I'm calling the cops!"]), false); roomCrime(); }
    return;
  }
  popup('Nothing to take here');
}
// (another player you can rob with your fists, as on the street)
function roomMark() { const p = nearestPersonInFront(1.8, false); return p && (p.net || FOOT.weapon !== 'fists') ? p : null; }
function openStoreMenu() {
  FOOT.menu = true;
  const key = FOOT.store.bi, robbed = robbedTills.has(key), cashier = ROOM.people.find((q) => q.role === 'cashier');
  storeMenu.innerHTML = `<h3>${FOOT.store.name}</h3><p>You have $${Math.round(cash).toLocaleString()} · bag ${FOOT.bag.length}/${BAG_MAX}</p>`;
  const btn = (label, right, cls, dis, fn) => { const b = document.createElement('button'); b.type = 'button'; if (cls) b.className = cls; b.innerHTML = `<span>${label}</span><span>${right}</span>`; b.disabled = dis; b.onclick = fn; storeMenu.appendChild(b); };
  if (cashier && cashier.dead) { storeMenu.innerHTML += '<p>Nobody at the till.</p>'; }
  else {
    for (const it of SHOP_ITEMS) btn(it.label, `$${it.price}`, '', !it.ok() || cash < it.price, () => { if (cash < it.price || !it.ok()) return; addCash(-it.price); it.buy(); sfx.cash && sfx.cash(); popup(`Bought ${it.label}`, 'good'); openStoreMenu(); });
    // the shop buys your stolen goods, at a little over half what they're worth
    const offer = Math.round(bagValue() * 0.6);
    btn(`Sell your bag (${FOOT.bag.length} item${FOOT.bag.length === 1 ? '' : 's'})`, `$${offer}`, '', !FOOT.bag.length, () => { addCash(offer); FOOT.bag = []; store.set('wc-bag', []); sfx.cash && sfx.cash(); popup(`Sold for $${offer}`, 'good'); openStoreMenu(); });
  }
  const armed = Object.keys(WEAPONS).some((k) => isGun(k) && FOOT.has[k]);
  btn(robbed ? 'Already emptied' : 'Rob the till', armed ? 'gun' : FOOT.has.knife ? 'knife' : 'needs a weapon', 'rob', robbed || !(armed || FOOT.has.knife), () => robStore());
  btn('Close', PAD.on ? 'B' : 'E', '', false, closeStoreMenu);
  storeMenu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
const storeInteract = roomInteract;
// ---------------------------------------------------------------- the online market (T, anywhere)
// Order on your phone; it's delivered straight into your inventory.
function openMarket() {
  FOOT.menu = true;
  storeMenu.innerHTML = `<h3>Market</h3><p>Delivered instantly · you have $${Math.round(cash).toLocaleString()}</p>`;
  if (typeof openPhone === 'function') { storeMenu.className = 'phone'; const b = document.createElement('button'); b.type = 'button'; b.className = 'ph-back'; b.innerHTML = '<span>‹ Phone</span><span></span>'; b.onclick = () => openPhone(); storeMenu.prepend(b); }
  const btn = (label, right, dis, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<span>${label}</span><span>${right}</span>`; b.disabled = dis; b.onclick = fn; storeMenu.appendChild(b); };
  const buy = (price, fn, what) => { if (cash < price) return; addCash(-price); fn(); saveGuns(); sfx.cash && sfx.cash(); popup(`${what} delivered`, 'good'); openMarket(); };
  for (const [k, w] of Object.entries(WEAPONS)) {
    if (!w.gun) continue;
    if (!FOOT.has[k]) btn(w.name, `$${w.price}`, cash < w.price, () => buy(w.price, () => giveGun(k), w.name));
    else btn(`${w.name} ammo (${w.clipSize * 2})`, `$${w.ammoPrice}`, cash < w.ammoPrice, () => buy(w.ammoPrice, () => { FOOT.res[k] = (FOOT.res[k] || 0) + w.clipSize * 2; }, `${w.name} ammo`));
  }
  if (!FOOT.has.knife) btn('Knife', '$60', cash < 60, () => buy(60, () => { FOOT.has.knife = true; }, 'Knife'));
  btn('Body armour', '$200', cash < 200 || FOOT.armor >= 100, () => buy(200, () => { FOOT.armor = 100; }, 'Body armour'));
  btn('First aid', '$30', cash < 30 || FOOT.hp >= 100, () => buy(30, () => { FOOT.hp = 100; }, 'First aid'));
  // sell what you've stolen online (a store counter pays more)
  const offer = Math.round(bagValue() * 0.45);
  btn(`Sell your bag online (${FOOT.bag.length} item${FOOT.bag.length === 1 ? '' : 's'}) · stores pay more`, `$${offer}`, !FOOT.bag.length, () => { addCash(offer); FOOT.bag = []; store.set('wc-bag', []); sfx.cash && sfx.cash(); popup(`Sold online for $${offer}`, 'good'); openMarket(); });
  btn('Close', PAD.on ? 'B' : 'T', false, closeStoreMenu);
  storeMenu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
function closeStoreMenu() { FOOT.menu = false; storeMenu.hidden = true; storeMenu.className = ''; lockPointer(); last = performance.now(); }
function robStore() {
  const gun = Object.keys(WEAPONS).find((k) => isGun(k) && FOOT.has[k]), amt = (gun ? 300 : 150) + Math.floor(Math.random() * 600);
  FOOT.weapon = isGun(FOOT.weapon) ? FOOT.weapon : gun || 'knife';
  const cashier = ROOM.people.find((q) => q.role === 'cashier');
  // the shopkeeper may have a shotgun under the counter (fight.js)
  if (cashier && typeof clerkFightsBack === 'function' && clerkFightsBack(cashier)) { closeStoreMenu(); return; }
  robbedTills.add(FOOT.store.bi);
  if (cashier && !cashier.dead) { cashier.cower = true; cashier.model.cur = null; personPlay(cashier.model, 'Interact', 0.1); say(cashier, pick(Math.random, ["Don't shoot!", 'Take it, take it!', 'OK! OK!']), false); }
  addCash(amt); sfx.cash && sfx.cash();
  popup(`Robbed the store +$${amt.toLocaleString()}`, 'good'); popup('The alarm is going off', 'cop');
  addHeat(Math.max(0.05, 2.05 - heat));
  closeStoreMenu();
}
// the people inside: idle, cowering (crouched, hands up), or down
function updateRoom(d) {
  if (!FOOT.store) return;
  roomNotice(d);
  for (const p of ROOM.people) {
    const m = p.model, busy = m.cur && /Hit|Death|Interact/.test(m.cur) && m.actions[m.cur].isRunning();
    // fighting you with their fists (fight.js); someone walking about the shop (shops.js)
    if (p.brawl && !p.dead && typeof roomBrawl === 'function') { roomBrawl(p, d); m.mixer.update(d); continue; }
    if (roomReact(p, d)) { m.mixer.update(d); continue; }
    if (p.wander && !p.dead && !p.cower && typeof shopperStep === 'function') { shopperStep(p, d); m.mixer.update(d); continue; }
    // a guard once the alarm's gone off, or anyone indoors who's pulled a gun on you
    const guarding = ((p.role === 'guard' && ROOM.alarm) || p.shootBack) && !p.dead;
    if (!p.dead && !busy) personPlay(m, guarding ? 'Pistol_Aim_Neutral' : p.cower ? 'Crouch_Idle_Loop' in m.actions ? 'Crouch_Idle_Loop' : 'Idle_Talking_Loop' : p.idleAnim || 'Idle_Loop', 0.3);
    if (!p.dead && (p.cower || guarding)) {
      // someone seated stands up (drops to the floor) when it kicks off
      p.g.position.y = STORE_Y + (p.y0 > 2 ? p.y0 : 0);
      const want = Math.atan2(FOOT.x - p.x, FOOT.z - p.z); p.yaw += wrapPi(want - p.yaw) * Math.min(1, d * 4); p.g.rotation.y = p.yaw;
    }
    // a guard shoots back: about every second, more likely to hit the closer you are
    if (guarding && FOOT.downT <= 0) {
      p.shotT = (p.shotT ?? 1.2) - d;
      if (p.shotT <= 0) {
        p.shotT = 0.8 + Math.random() * 0.6;
        m.cur = null; personPlay(m, 'Pistol_Shoot', 0.05); sfx.gun && sfx.gun();
        const dist = Math.hypot(FOOT.x - p.x, FOOT.z - p.z);
        if (Math.random() < clamp(0.75 - dist * 0.04, 0.25, 0.7)) footHurt(11 + Math.random() * 6, p.shotBy || 'Shot by the guard');
        if (Math.random() < 0.3) say(p, pick(Math.random, p.shootBack ? ['Get OUT!', 'Back off!', 'I warned you!', 'Out of here!'] : ['Drop the weapon!', 'Security! Get down!', 'Freeze!']), false);
      }
    }
    m.mixer.update(d);
  }
  // per-room animation (dance floor, slot screens, roulette wheel)
  for (const f of ROOM.anim) f(d);
  // holding E at something that takes time (drilling the vault)
  if (ROOM.hold) {
    const h = ROOM.hold;
    if (!keys.has('KeyE') || Math.hypot(FOOT.x - h.x, FOOT.z - h.z) > 2.2 || FOOT.downT > 0) { ROOM.hold = null; popup(`${h.label}: stopped`); }
    else { h.t += d; if (h.t >= h.T) { ROOM.hold = null; h.done(); } }
  }
  // someone inside phones the police after a few seconds, unless nobody is left standing
  if (ROOM.called > 0) {
    ROOM.called -= d;
    if (ROOM.called <= 0) {
      if (ROOM.people.some((p) => !p.dead)) { ROOM.reported = true; popup('They called the police', 'cop'); addHeat(Math.max(0.05, 2.05 - heat)); }
      else popup('Nobody left to call the police', 'good');
    }
  }
}
// a crime indoors: the people in here (if there are any standing) start a call, once
function roomCrime() {
  if (ROOM.reported || ROOM.called > 0 || !ROOM.people.some((p) => !p.dead)) return;
  if (ROOM.alarm) { ROOM.reported = true; addHeat(Math.max(0.05, 2.05 - heat)); return; }       // (an alarm goes straight to the police)
  ROOM.called = 6 + Math.random() * 3;
  const p = ROOM.people.find((q) => !q.dead);
  if (p) say(p, pick(Math.random, CALL_LINES), false);
  popup('Someone in here is calling the police: stop them, or get out', 'cop');
}

// ---------------------------------------------------------------- camera on foot
function footCamera(dt) {
  if (TUNE.on) { tuneCamera(dt); return; }          // (at the car lift: tune.js)
  if (FOOT.car) { driveCamera(dt); return; }
  if (FOOT.air) { airCamera(dt); return; }
  if (FOOT.pass && passCamera(dt)) return;
  const F = FOOT, aimed = F.aiming && isGun(F.weapon);
  // not aiming, the camera swings round behind you as you turn
  if (!aimed) F.camYaw += PAD.on ? padFollow(dt) : wrapPi(F.yaw - F.camYaw) * Math.min(1, dt * 7);
  const baseY = F.store ? STORE_Y + (F.ry || 0) + (ROOM.sway || 0) : F.y;
  const back = aimed ? 1.6 : F.store ? 2.4 : 3.4, side = aimed ? 0.55 : 0.25, up = aimed ? 1.55 : 1.75;
  const cy = Math.cos(F.camPitch), sy = Math.sin(F.camPitch), fx = Math.sin(F.camYaw), fz = Math.cos(F.camYaw), rx = -fz, rz = fx;
  const head = tmp.set(F.x + rx * side, baseY + up, F.z + rz * side);
  let dist = back;
  for (let k = 0.4; k <= back; k += 0.3) {
    const px = head.x - fx * k * cy, pz = head.z - fz * k * cy;
    if (F.store ? (ROOM.openCam ? pz < ROOM.box.z0 + 0.25 : px < ROOM.box.x0 + 0.2 || px > ROOM.box.x1 - 0.2 || pz > ROOM.box.z1 - 0.2 || pz < ROOM.box.z0 + 0.25 || F.ry > 0.3 && stairCamera(px, head.y + k * sy, pz)) : F.roof ? false : solidBuildingAt(px, pz, 0.2) >= 0) { dist = Math.max(0.5, k - 0.3); break; }
  }
  const want = tmp2.set(head.x - fx * dist * cy, head.y + dist * sy, head.z - fz * dist * cy);
  if (camSnap) camPos.copy(want); else camPos.lerp(want, 1 - Math.exp(-dt * 14));
  camera.position.copy(camPos); camera.up.set(0, 1, 0);
  // look down the line you face (from your body, not the shoulder), so the crosshair is where shots go
  lookAt.set(F.x + fx * 25, baseY + up - 25 * Math.tan(F.camPitch) * 0.6, F.z + fz * 25);
  // after a few drinks the view sways
  if (F.drunk > 0) { F.drunk -= dt; const t = performance.now() / 1000, a = Math.min(1, F.drunk / 20); lookAt.x += Math.sin(t * 0.9) * 2.2 * a; lookAt.y += Math.sin(t * 1.3) * 0.9 * a; lookAt.z += Math.cos(t * 0.7) * 2.2 * a; }
  camera.lookAt(lookAt);
  camera.fov += ((aimed ? 50 : 66) - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix();
  camSnap = false;
}
// once a frame: prompts, the door out, the room, the HUD
// The key to press floats over the thing it works on (a person's head, a door, a car, an item, the counter)
const keyBubble = document.createElement('div'); keyBubble.id = 'keyBubble'; keyBubble.innerHTML = '<b></b><span></span>';
(document.querySelector('#stage') || document.body).append(keyBubble);
const kbStyle = document.createElement('style');
kbStyle.textContent = `
  #keyBubble { position: absolute; z-index: 7; display: none; transform: translate(-50%, -100%); pointer-events: none; text-align: center; font: 600 13px/1.2 system-ui, sans-serif; color: #fff; text-shadow: 0 1px 3px #000; }
  #keyBubble b { display: block; width: 30px; height: 30px; margin: 0 auto 4px; border-radius: 7px; background: #f3efe7; color: #111; font: 800 17px/30px system-ui, sans-serif; text-shadow: none;
    box-shadow: 0 2px 0 #9a958c, 0 4px 10px rgba(0,0,0,.45); animation: kbBob 1.1s ease-in-out infinite; }
  #keyBubble span { white-space: nowrap; background: rgba(0,0,0,.45); padding: 2px 7px; border-radius: 3px; }
  @keyframes kbBob { 50% { transform: translateY(-3px); } }`;
document.head.appendChild(kbStyle);
const _kb = new THREE.Vector3();
function setKeyBubble(key, label, pos) {
  if ((!key && !label) || !pos) { keyBubble.style.display = 'none'; return; }
  keyBubble.firstChild.style.display = key ? '' : 'none';           // (no key: just a label, for something under way)
  _kb.copy(pos).project(camera);
  if (_kb.z > 1 || Math.abs(_kb.x) > 1.1 || Math.abs(_kb.y) > 1.1) { keyBubble.style.display = 'none'; return; }
  const host = keyBubble.parentElement, w = host.clientWidth, h = host.clientHeight;
  keyBubble.style.left = ((_kb.x + 1) / 2 * w) + 'px'; keyBubble.style.top = ((1 - _kb.y) / 2 * h) + 'px';
  keyBubble.firstChild.textContent = keyBubble.firstChild.dataset.k = padKey(key); keyBubble.lastChild.textContent = padSay(label);
  keyBubble.style.display = 'block';
}
function footFrame(dt = 1 / 60) {
  updateRideables(dt); updateFacadeDoors(dt); outStep(dt); winStep(dt);
  if (typeof fightFrame === 'function') fightFrame(dt);
  if (typeof jobsFrame === 'function') jobsFrame(dt); baseFrame(dt); tuneFrame();
  if (typeof missionsFrame === 'function') missionsFrame(dt);
  bleedStep(peds, dt, (p) => p.g.position.y || 0);
  if (FOOT.store) bleedStep(ROOM.people, dt, () => STORE_Y);
  updateFootCops(dt); streetReact(dt);
  if (typeof updateParkedAir === 'function') updateParkedAir();
  if (!FOOT.on) { updateFootHud(); setKeyBubble(); return; }
  if (typeof stationWalkIn === 'function') stationWalkIn(dt);        // (walking into a station: transit.js)
  let kb = null;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  if (FOOT.store) {
    updateRoom(Math.min(0.05, dt));
    // out the door: back to where you came from (a mall concourse, a corridor) or out on the street
    if (FOOT.z < ROOM.box.z0 + 0.25 && !ROOM.shut) { if (ROOM.back) ROOM.back(); else leaveStore(); }
    else if (!FOOT.menu) {
      const p = roomMark(), l = !p && nearLoot(), s = nearSpot();
      if (ROOM.hold) kb = ['E', `${ROOM.hold.label} ${Math.round(ROOM.hold.t / ROOM.hold.T * 100)}%`, V(ROOM.hold.x, STORE_Y + 1.8, ROOM.hold.z)];
      else if (s) kb = ['E', typeof s.label === 'function' ? s.label() : s.label, V(s.x, STORE_Y + s.y + 1.6, s.z)];
      else if (nearCounter()) kb = ['E', 'Counter: buy · sell · rob', V(ROOM.counter.x, STORE_Y + 1.6, ROOM.counter.z - 0.6)];
      else if (p) kb = ['E', p.net ? `Rob ${p.net.meta.n}` : 'Hold up', V(p.x, STORE_Y + 2.1 + (p.y0 > 2 ? p.y0 : 0), p.z)];
      else if (l) kb = ['E', `Take ${l.name} ($${l.value})`, V(l.x, STORE_Y + 1.5, l.z)];
      else if (nearShelf()) kb = ['E', 'Pocket something', V(FOOT.x + Math.sin(FOOT.yaw) * 0.8, STORE_Y + 1.5, FOOT.z + Math.cos(FOOT.yaw) * 0.8)];
    }
  } else if (FOOT.busy) {
    kb = ['', FOOT.busy.label, V(FOOT.busy.x, 2.2, FOOT.busy.z)];
  } else if (FOOT.car) {
    const u = FOOT.car;
    if (u.needsWire) kb = ['E', `Hold E: hotwire ${Math.round((u.wireT || 0) / (u.wireNeed || 4) * 100)}%`, V(u.x, 2.4, u.z)];
    else if (baseAtCurb()) kb = ['E', basePrompt(), V(u.x, 2.4, u.z)];
    else if (Math.abs(DRIVE.v) < 6) kb = ['F', 'Get out', V(u.x, 2.4, u.z)];
  } else if (FOOT.pass) {
    const u = FOOT.pass.u; if (u && Math.abs(u.v) < 6) kb = ['F', 'Get out', V(u.x, u.g.position.y + 2.4, u.z)];
  } else if (FOOT.air) {
    const a = FOOT.air;
    if (a.needsStart) kb = ['E', `Hold E: ${a.kind === 'heli' ? 'start the turbine' : 'start the engine'} ${Math.round((a.startT || 0) / (a.kind === 'heli' ? 3.2 : a.jet ? 5 : 3.8) * 100)}%`, V(a.x, a.y + 3.4, a.z)];
    else if (a.ground && Math.hypot(a.vx || 0, a.vz || 0) < 2) kb = ['F', 'Get out', V(a.x, a.y + 3.4, a.z)];
  } else if (!FOOT.menu && (FOOT.roof || aircraftNear())) {
    // up on a roof, or by an aircraft
    const ac = aircraftNear();
    if (ac) kb = ['F', ac.own ? 'Get in' : ac.kind === 'heli' ? 'Steal the helicopter' : ac.fighter ? 'Steal the fighter jet' : ac.jet ? 'Steal the airliner' : 'Steal the plane', V(ac.x, ac.y + 3.6, ac.z)];
    else if (FOOT.roof && FOOT.roof.tower) kb = ['E', 'Elevator down', V(FOOT.x, FOOT.y + 2, FOOT.z)];
    else if (footAirborne() || FOOT.roof) kb = null;            // (nothing to open in mid-air)
  } else if (!FOOT.menu) {
    const p = nearestPedInFront(2.2), b = !p && buildingInFront(), fx = Math.sin(FOOT.yaw), fz = Math.cos(FOOT.yaw);
    const bikeD = FOOT.park ? Math.hypot(FOOT.x - FOOT.park.x, FOOT.z - FOOT.park.z) : 99, ride = rideableNear(), car = !ride && carToTake();
    const lift = rideWith();
    if (lift && lift.d < bikeD) kb = ['F', `Ride with ${lift.p.meta.n}`, V(lift.p.car.x, lift.p.car.g.position.y + 2.3, lift.p.car.z)];
    else if (bikeD < 2.6) kb = ['F', 'Ride', V(FOOT.park.x, 1.6, FOOT.park.z)];
    else if (ride) kb = ['F', `Take the ${BIKES[ride.key].name}`, V(ride.x, 1.5, ride.z)];
    else if (baseAtDoor()) kb = ['E', 'Home base', V(FOOT.x + fx, FOOT.y + 1.9, FOOT.z + fz)];
    else if (p) kb = p.rough ? ['E', p.model.folk.asleep ? 'Asleep' : p.gave ? 'Helped' : 'Give $5', V(p.x, (p.g.position.y || 0) + (p.rough.kind === 'stand' ? 2.15 : 1.3), p.z)] : ['E', p.net ? `Rob ${p.net.meta.n}` : 'Rob', V(p.x, (p.g.position.y || 0) + 2.15, p.z)];
    else if (car) kb = ['F', typeof carPrompt === 'function' ? carPrompt(car) : car.parked ? 'Get in' : car.kind === 'cop' ? 'Steal the police car' : 'Hijack', V(car.x, 2.3, car.z)];
    else if (b) kb = ['E', b.type === 'myhome' ? 'Go home' : b.type === 'home' ? `Break into the ${b.name.toLowerCase()}` : b.type === 'shops' ? `${b.shops.length} shops: pick one` : `Enter ${b.name}`, V(FOOT.x + fx * 1.0, FOOT.y + 1.9, FOOT.z + fz * 1.0)];
  }
  updateFootHud('');
  if (kb) setKeyBubble(kb[0], kb[1], kb[2]); else setKeyBubble();
}
