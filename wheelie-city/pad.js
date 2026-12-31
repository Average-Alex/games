'use strict';
// Wheelie City — Xbox controller (any pad the browser reports with the "standard" layout).
// Once a frame padFrame() reads the pad. The sticks and triggers go into PAD as smooth values that the bike, car,
// aircraft and walking code add to the keyboard's; the buttons press the same keys the keyboard does, so everything a
// key can do works the same way. In menus the stick or D-pad moves a highlight; on the city map it moves the map.
const PAD = {
  on: false,                                                // the controller was used last (not the keyboard or mouse)
  mode: 'menu', synth: false, idx: -1, prev: [], gp: null,
  gas: 0, brk: 0, steer: 0, lean: 0,                        // bike and car
  fx: 0, fy: 0, col: 0,                                     // aircraft: stick, and triggers (up / down, or the throttle)
  lx: 0, ly: 0, mag: 0,                                     // walking: which way, how fast (0 to 1)
  rx: 0, ry: 0, look: { y: 0, p: 0, t: 9 },                 // looking around
  down: new Map(), sprint: false, trick: null, sector: -1, hold: 0, fired: false, aimed: false, snapT: 0,
  sel: null, selI: 0, selKey: '', repDir: '', repT: 0, shake: 0, flashT: 0, rumT: 0, hintT: 0, hoverT: 0, soundSaid: false,
  rumble: store.get('wc-rumble', true),
};
const PB = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
// what each button does, as the key it stands in for
const PAD_KEYS = {
  bike: { A: 'Space', B: 'KeyB', X: 'KeyE', Y: 'KeyF', R3: 'KeyV' },
  car: { A: 'Space', RB: 'Space', X: 'KeyE', Y: 'KeyF' },
  air: { X: 'KeyE', Y: 'KeyF' },
  foot: { A: 'Space', B: 'KeyR', X: 'KeyE', Y: 'KeyF' },
  rail: { X: 'KeyE', Y: 'KeyF', R3: 'KeyV' },
};
const PAD_ANY = { VIEW: 'KeyN', MENU: 'KeyP', UP: 'KeyT', DOWN: 'KeyO' };      // map, pause, phone, online
const PAD_TRICKS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];   // LB + right stick, clockwise from up

// ---------------------------------------------------------------- reading the pad
function padStick(x, y, out) {
  const m = Math.hypot(x, y), dz = 0.17;
  if (m < dz) { out.x = out.y = out.m = 0; return out; }
  const k = Math.min(1, (m - dz) / (0.96 - dz));
  out.x = x / m * k; out.y = y / m * k; out.m = k; return out;
}
const _padL = { x: 0, y: 0, m: 0 }, _padR = { x: 0, y: 0, m: 0 };
const padCurve = (v, p = 1.5) => Math.sign(v) * Math.pow(Math.abs(v), p);
function padFind() {
  if (!navigator.getGamepads) return null;
  let keep = null, busy = null, first = null;
  for (const g of navigator.getGamepads()) {
    if (!g || !g.connected || g.mapping !== 'standard' || g.buttons.length < 16) continue;
    first = first || g; if (g.index === PAD.idx) keep = g;
    if (!busy && g.buttons.some((b) => b.pressed)) busy = g;
  }
  return busy && !(keep && keep.buttons.some((b) => b.pressed)) ? busy : keep || first;
}
function padUse(on) {
  if (PAD.on === on) return;
  PAD.on = on; document.body.classList.toggle('pad', on); PAD.hintT = 0;
  if (!on) { padRelease(); padAxesOff(); padMark(null); }
}
function padAxesOff() { PAD.gas = PAD.brk = PAD.steer = PAD.lean = PAD.fx = PAD.fy = PAD.col = PAD.lx = PAD.ly = PAD.mag = PAD.rx = PAD.ry = 0; }
// a button stands in for a key: the same event the keyboard sends, so every listener hears it
function padSend(type, code) { PAD.synth = true; try { dispatchEvent(new KeyboardEvent(type, { code, key: code, cancelable: true })); } finally { PAD.synth = false; } }
function padPress(btn, code) { if (PAD.down.has(btn)) padLift(btn); PAD.down.set(btn, code); padSend('keydown', code); }
function padLift(btn) {
  const code = PAD.down.get(btn); if (!code) return;
  PAD.down.delete(btn);
  if (![...PAD.down.values()].includes(code)) padSend('keyup', code);
}
function padRelease() {
  for (const b of [...PAD.down.keys()]) padLift(b);
  if (PAD.fired) { FOOT.fireHeld = false; PAD.fired = false; }
  if (PAD.aimed) { FOOT.aiming = false; PAD.aimed = false; }
  PAD.sprint = false; PAD.sector = -1; PAD.hold = 0; padWheel(false);
}
function padMode() {
  if (state !== 'play') return 'menu';
  if (!netEl.hidden) return 'menu';
  if (mapOpen) return 'map';
  if (FOOT.menu) return 'menu';
  if (WALK.on || (S.riding && RIDE.train)) return 'rail';
  if (FOOT.on) return FOOT.car || FOOT.pass ? 'car' : FOOT.air ? 'air' : 'foot';
  return 'bike';
}
// the keyboard's two keys, or the stick if it's being pushed
const padAx = (pos, neg, v) => (PAD.mag ? v : (keys.has(pos) ? 1 : 0) - (keys.has(neg) ? 1 : 0));

function padFrame(dt) {
  const g = padFind();
  if (!g) { if (PAD.gp) { PAD.gp = null; padGone(); } return; }
  if (g.index !== PAD.idx) { PAD.idx = g.index; PAD.prev = []; }
  PAD.gp = g;
  const P = {}, E = {}, L = padStick(g.axes[0] || 0, g.axes[1] || 0, _padL), R = padStick(g.axes[2] || 0, g.axes[3] || 0, _padR);
  for (const k in PB) { const b = g.buttons[PB[k]], v = b ? (k === 'LT' || k === 'RT' ? b.value > 0.4 : b.pressed) : false; P[k] = v; E[k] = v && !PAD.prev[PB[k]]; PAD.prev[PB[k]] = v; }
  if (!document.hasFocus()) { if (PAD.on) { padRelease(); padAxesOff(); } return; }
  if (Object.values(E).some(Boolean) || L.m > 0.35 || R.m > 0.35) padUse(true);
  if (!PAD.on) return;
  const lt = clamp(((g.buttons[6] || {}).value - 0.05) / 0.95 || 0, 0, 1), rt = clamp(((g.buttons[7] || {}).value - 0.05) / 0.95 || 0, 0, 1);
  const mode = padMode();
  if (mode !== PAD.mode) { padRelease(); padAxesOff(); PAD.mode = mode; PAD.hintT = 0; if (mode !== 'menu') padMark(null); if (mode === 'foot') FOOT.camYaw = FOOT.yaw; PAD.look.y = PAD.look.p = 0; }
  if (state === 'play' && !PAD.soundSaid && navigator.userActivation && !navigator.userActivation.hasBeenActive) { PAD.soundSaid = true; popup('Click once or press any key to turn the sound on', ''); }
  padBuzz(dt);
  if ((PAD.hintT -= dt) <= 0) { PAD.hintT = 0.3; padHints(); }
  if (mode === 'menu') { padMenu(dt, P, E, L, R); return; }
  if (mode === 'map') { padMap(dt, P, E, L, R, lt, rt); return; }
  if (S.riding && RIDE.train && RIDE.view === 'seat' && L.m < 0.7) L.x = L.y = L.m = 0;       // (it takes a real push to get out of your seat)

  // the sticks and triggers
  padAxesOff(); PAD.rx = padCurve(R.x); PAD.ry = padCurve(R.y);
  if (mode === 'bike' || mode === 'car') { PAD.gas = rt; PAD.brk = lt; PAD.steer = padCurve(L.x); PAD.lean = mode === 'bike' ? padCurve(L.y, 1.4) : 0; }
  else if (mode === 'air') { PAD.fx = padCurve(L.x); PAD.fy = padCurve(L.y); PAD.col = rt - lt; }
  else { PAD.lx = L.x; PAD.ly = L.y; PAD.mag = L.m; }

  // the buttons
  const map = PAD_KEYS[mode], tricky = mode === 'bike' && P.LB;
  for (const k in PB) {
    if (!P[k]) { if (PAD.down.has(k)) padLift(k); continue; }
    if (!E[k]) continue;
    const code = tricky ? { A: 'Digit9', X: 'Digit0' }[k] || PAD_ANY[k] : map[k] || PAD_ANY[k];
    if (code) { padPress(k, code); if (padMode() !== mode) return; }
  }
  if (E.LEFT) netYes();
  if (mode === 'bike') {
    padTricks(tricky, R);
    PAD.hold = P.RIGHT ? PAD.hold + dt : 0;
    if (PAD.hold > 0.5) { PAD.hold = -1e9; padSend('keydown', 'KeyR'); padSend('keyup', 'KeyR'); }
  }
  // running: click the left stick once and keep pushing it
  if (mode === 'foot' || mode === 'rail') {
    if (E.L3) PAD.sprint = !PAD.sprint;
    if (L.m < 0.4) PAD.sprint = false;
    padSoft('run', 'ShiftLeft', PAD.sprint);
  }
  if (mode === 'rail') {
    const at = Math.atan2(L.x, -L.y), walk = L.m > 0.45;
    padSoft('fw', 'KeyW', walk && Math.abs(at) < 1.05); padSoft('bk', 'KeyS', walk && Math.abs(at) > 2.1);
    if (R.m) transitLook(PAD.rx * 1000 * dt, PAD.ry * 700 * dt);
  }
  if (mode === 'foot') padFoot(dt, E, P, lt);
  if (mode === 'air') { const f = !!(FOOT.air && FOOT.air.fighter && (P.RB || P.A)); if (f || PAD.fired) { FOOT.fireHeld = f; PAD.fired = f; } }
}
// a key held by a stick, with no event: just the state the game reads
function padSoft(id, code, on) {
  if (on === PAD.down.has(id)) return;
  if (on) { PAD.down.set(id, code); keys.add(code); } else { PAD.down.delete(id); keys.delete(code); }
}
function padGone() {
  if (!PAD.on) return;
  padUse(false);
  if (state === 'play') { pause(); popup('Controller disconnected', 'bad'); }
}

// ---------------------------------------------------------------- on foot: looking, aiming, weapons
function padFoot(dt, E, P, lt) {
  const F = FOOT, gun = isGun(F.weapon);
  if (E.LB || E.RB) {
    const own = Object.keys(WEAPONS).filter((k) => F.has[k]).sort((a, b) => (WEAPONS[a].slot || 0) - (WEAPONS[b].slot || 0));
    if (own.length > 1) { const i = Math.max(0, own.indexOf(F.weapon)); F.weapon = own[(i + (E.RB ? 1 : own.length - 1)) % own.length]; popup(WEAPONS[F.weapon].name || padCap(F.weapon)); }
    else popup('No other weapon: buy one in the Market on your phone');
  }
  const aim = lt > 0.3;
  if (aim !== PAD.aimed) { PAD.aimed = aim; F.aiming = aim; if (aim && gun) PAD.snapT = 0.22; }
  const aimed = aim && gun;
  // the aim leans to whoever you nearly pointed at as you raise the gun, then slows as it passes over someone
  if (PAD.snapT === 0.22) { const t = padTarget(); PAD.snapP = t && t.p; }               // (one person, picked as you raise it)
  const tg = aimed ? padTarget(PAD.snapT > 0 ? PAD.snapP : undefined) : null, slow = tg && Math.abs(tg.dy) < 0.05 ? 0.5 : 1;
  F.camYaw -= PAD.rx * (aimed ? 1.7 * slow : 2.9) * sens * dt;
  F.camPitch = clamp(F.camPitch + PAD.ry * (aimed ? 1.0 * slow : 1.7) * sens * dt, -0.5, 0.9);
  if (PAD.snapT > 0) { PAD.snapT -= dt; if (tg && !PAD.rx && !PAD.ry) { const k = Math.min(1, dt * 16); F.camYaw += tg.dy * k; F.camPitch += (tg.pitch - F.camPitch) * k; } }
  if (E.RT) { F.fire = true; if (gun && !aim) F.yaw = F.camYaw; }                  // (from the hip you turn to where you look)
  if (P.RT || PAD.fired) { F.fireHeld = P.RT; PAD.fired = P.RT; }
}
const padCap = (s) => s[0].toUpperCase() + s.slice(1);
function padTarget(only) {
  const F = FOOT; let best = null, bs = 0.32;
  for (const p of targets()) {
    if (!p.on || p.dead || only !== undefined && p !== only) continue;
    const dx = p.x - F.x, dz = p.z - F.z, d = Math.hypot(dx, dz); if (d < 1 || d > 35) continue;
    const dy = wrapPi(Math.atan2(dx, dz) - F.camYaw), s = Math.abs(dy) + d * 0.003; if (s > bs) continue;
    const up = F.store ? 0 : (p.g.position.y || 0) - F.y;
    bs = s; best = { p, dy, pitch: clamp(Math.atan(0.667 * (0.4 - up) * 1.0 / d), -0.4, 0.5) };
  }
  return best;
}
// The camera on foot: with a stick you steer the view yourself, and it only drifts round behind you as you walk
function padFollow(dt) {
  const F = FOOT, off = wrapPi(F.yaw - F.camYaw);
  if (camSnap) return off;
  if (F.entering) return off * Math.min(1, dt * 7);
  return PAD.mag && !PAD.rx ? Math.sin(off) * Math.min(1, dt * 1.2) : 0;
}

// ---------------------------------------------------------------- riding: tricks and looking round
const padWheelEl = document.createElement('div'); padWheelEl.id = 'padWheel'; padWheelEl.hidden = true;
function padWheel(on) {
  const set = bikeAirborne() ? AIR_TRICKS : TRICKS; if (padWheelEl.hidden === !on && (!on || padWheelEl.set === set)) return;
  if (on && padWheelEl.set !== set) {
    padWheelEl.set = set; padWheelEl.textContent = '';
    PAD_TRICKS.forEach((c, i) => { const a = i / 8 * TAU, s = document.createElement('span'); s.className = i === PAD.sector ? 'on' : ''; s.textContent = set.find((t) => t.code === c).name; s.style.left = 50 + Math.sin(a) * 39 + '%'; s.style.top = 50 - Math.cos(a) * 42 + '%'; padWheelEl.append(s); });
    padWheelEl.insertAdjacentHTML('beforeend', `<em>${padG('RS')} hold a trick<br>${padG('A')} ${set[8].name}<br>${padG('X')} ${set[9].name}</em>`);
  }
  padWheelEl.hidden = !on;
}
function padTricks(on, R) {
  padWheel(on);
  let sec = -1;
  if (on && R.m > (PAD.sector >= 0 ? 0.35 : 0.55)) {
    const a = (Math.atan2(R.x, -R.y) + TAU) % TAU; sec = Math.round(a / (TAU / 8)) % 8;
    if (PAD.sector >= 0 && Math.abs(wrapPi(a - PAD.sector * TAU / 8)) < 0.52) sec = PAD.sector;      // (don't flicker between two)
  }
  if (on) PAD.rx = PAD.ry = 0;
  if (sec === PAD.sector) return;
  if (PAD.sector >= 0) padLift('trick');
  PAD.sector = sec; if (sec >= 0) padPress('trick', PAD_TRICKS[sec]);
  for (let i = 0; i < 8; i++) if (padWheelEl.children[i]) padWheelEl.children[i].className = i === sec ? 'on' : '';
}
// the right stick swings the view round you; let go while moving and it comes back behind you
const _padQ = new THREE.Quaternion(), _padY = new THREE.Vector3(0, 1, 0);
function padLook(dt) {
  const K = PAD.look, m = PAD.mode;
  if (!PAD.on || state !== 'play' || mapOpen || S.crashed || !(m === 'bike' || m === 'car' || m === 'air') || (m === 'bike' && pov === 'tv')) { K.y = K.p = 0; return; }
  const eyes = m === 'bike' && (pov === 'first' || pov === 'chest' || pov === 'bars');
  if (PAD.rx || PAD.ry) { K.t = 0; K.y = wrapPi(K.y + PAD.rx * 2.9 * sens * dt); K.p = clamp(K.p + PAD.ry * 1.6 * sens * dt, -0.3, 0.75); if (eyes) K.y = clamp(K.y, -2, 2); }
  else { K.t += dt; const v = m === 'bike' ? S.v : m === 'car' ? Math.abs(DRIVE.v) : 9; if (K.t > 0.7 && v > 1.5) { const k = Math.exp(-dt * 3.2); K.y *= k; K.p *= k; } }
  if (Math.abs(K.y) < 0.002 && Math.abs(K.p) < 0.002) return;
  _padQ.setFromAxisAngle(_padY, -K.y);
  if (!eyes) {
    const o = (m === 'car' ? FOOT.car : m === 'air' ? FOOT.air : null) || S, c = camera.position, real = c.y + GH(c.x, c.z), dx = c.x - o.x, dz = c.z - o.z, s = Math.sin(-K.y), k = Math.cos(-K.y), D = Math.hypot(dx, dz), sq = Math.cos(K.p);
    let nx = (dx * k + dz * s) * sq, nz = (dz * k - dx * s) * sq, f = 1;
    if (m !== 'air' && (m !== 'bike' || S.y < 3)) for (let t = 0.6; t <= D; t += 0.5) if (solidBuildingAt(o.x + nx / D * t, o.z + nz / D * t, 0.3) >= 0) { f = Math.max(0.6, t - 0.6) / D; break; }
    nx *= f; nz *= f; c.x = o.x + nx; c.z = o.z + nz;
    const gy = GH(c.x, c.z); c.y = Math.max(gy + 0.6, real + Math.sin(K.p) * D * f) - gy;
  }
  camera.quaternion.premultiply(_padQ); camera.rotateX(-K.p);
}

// ---------------------------------------------------------------- vibration
function padRumble(ms, strong, weak) {
  const v = PAD.gp && PAD.gp.vibrationActuator;
  if (!PAD.on || !PAD.rumble || !v || !v.playEffect) return;
  try { const p = v.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }); if (p && p.catch) p.catch(() => {}); } catch { /* no motors */ }
}
function padBuzz(dt) {
  if (state !== 'play') { PAD.shake = 0; return; }
  const sh = S.shake || 0, ft = FOOT.flashT || 0; PAD.rumT -= dt;
  if (sh > PAD.shake + 0.04) { padRumble(120 + Math.min(1, sh) * 380, sh * 1.8, sh); PAD.rumT = 0.25; }              // knocks, landings, crashes, blasts
  else if (ft > PAD.flashT) { padRumble(90, 0.35, 0.8); PAD.rumT = 0.1; }                                              // gunshots
  else if (PAD.rumT <= 0) {
    const m = PAD.mode, rough = m === 'bike' && S.v > 4 && (S.surface === 'grass' || S.surface === 'sand') ? 0.12 : 0;
    const w = m === 'bike' && S.burnSpin > 6 ? 0.3 : m === 'bike' || m === 'car' ? (S.skid || (m === 'car' && DRIVE.slip) || 0) * 0.7 : 0;
    if (w || rough) { padRumble(140, rough + w * 0.3, Math.max(w, rough)); PAD.rumT = 0.12; }
  }
  PAD.shake = sh; PAD.flashT = ft;
}

// ---------------------------------------------------------------- menus: a highlight you move
function padRoot() {
  if (GAR.on) return garPanel;
  if (!netEl.hidden) return netEl;
  if (state === 'wardrobe') return wardPanel;
  if (state === 'menu') return $('#start');
  if (state === 'pause') return $('#pause');
  if (state === 'over') return $('#over');
  return FOOT.menu && !storeMenu.hidden ? storeMenu : null;
}
function padMark(el) {
  if (PAD.sel && PAD.sel !== el) PAD.sel.classList.remove('padsel');
  PAD.sel = el; if (el) el.classList.add('padsel');
}
const padItems = (root) => [...root.querySelectorAll('button, select, input[type=range]')].filter((e) => !e.disabled && e.getClientRects().length);
// (rows pinned to the bottom of a panel count as being below everything else)
function padRect(e) { const r = e.getBoundingClientRect(), k = e.closest('.goRow, .done, .gr-foot') ? 20000 : 0; return { l: r.left, r: r.right, t: r.top + k, b: r.bottom + k, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 + k }; }
function padStep(list, dir) {
  const a = padRect(PAD.sel), v = dir === 'up' || dir === 'down', s = dir === 'down' || dir === 'right' ? 1 : -1;
  let best = null, bs = 1e9;
  for (const e of list) {
    if (e === PAD.sel) continue;
    const q = padRect(e), go = v ? (q.y - a.y) * s : (q.x - a.x) * s; if (go < 6) continue;
    const gap = v ? Math.max(0, q.l - a.r, a.l - q.r) : Math.max(0, q.t - a.b, a.t - q.b), side = v ? Math.abs(q.x - a.x) : Math.abs(q.y - a.y);
    if (!v && gap > 0) continue;                                          // (left and right stay on the row)
    const sc = go + gap * 2.5 + side * 0.15; if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}
function padMenu(dt, P, E, L, R) {
  const root = padRoot(); if (!root) { padMark(null); return; }
  const list = padItems(root), head = root.querySelector('h2, h3, h1'), key = root.id + (root === garPanel ? root.dataset.key : head ? head.textContent : '');
  if (!list.length) { padMark(null); return; }
  if (!PAD.sel || !list.includes(PAD.sel)) {
    // a new screen starts at its first choice; one that was drawn again keeps your place
    const back = (e) => e.classList.contains('ph-back');
    let el = key === PAD.selKey ? list[Math.min(PAD.selI, list.length - 1)] : root.id === 'start' ? (list.includes($('#go')) ? $('#go') : list[0]) : list.find((e) => e.classList.contains('main')) || list.find((e) => !back(e)) || list[0];
    padMark(el); if (key !== PAD.selKey) PAD.repDir = '-';
  }
  PAD.selKey = key;
  // move
  const dir = P.UP ? 'up' : P.DOWN ? 'down' : P.LEFT ? 'left' : P.RIGHT ? 'right' : L.m > 0.55 ? (Math.abs(L.x) > Math.abs(L.y) ? (L.x > 0 ? 'right' : 'left') : L.y > 0 ? 'down' : 'up') : '';
  let go = false;
  if (PAD.repDir === '-') { PAD.repDir = dir; PAD.repT = 0.5; }                       // (still holding what opened this screen)
  else if (dir !== PAD.repDir) { PAD.repDir = dir; PAD.repT = 0.38; go = !!dir; } else if (dir && (PAD.repT -= dt) <= 0) { PAD.repT = 0.12; go = true; }
  if (go) { const n = padStep(list, dir); if (n) { padMark(n); n.scrollIntoView({ block: 'center', inline: 'nearest' }); } }
  PAD.selI = Math.max(0, list.indexOf(PAD.sel));
  if (R.m) { if (root === garPanel) { GAR.spin += padCurve(R.x) * 3.2 * dt; if (Math.abs(R.y) > 0.3) garageZoom(1 - R.y * 0.9 * dt); GAR.vel = 0; GAR.dirty = true; } else if (state === 'wardrobe' && Math.abs(R.x) > Math.abs(R.y)) WARD.spin += R.x * 3 * dt; else (root.querySelector('.slab') || root).scrollTop += R.y * 900 * dt; }
  // choose
  const el = PAD.sel, way = E.A ? 1 : E.X ? -1 : 0;
  if (way && el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + way + el.options.length) % el.options.length; el.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (way && el.tagName === 'INPUT') { el.value = clamp(+el.value + way * +el.step * 2, +el.min, +el.max); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (E.A) { el.click(); return; }
  if (root === garPanel && (E.LB || E.RB)) { garageShuffle(E.RB ? 1 : -1); return; }
  if (root.id === 'start' && (E.LB || E.RB)) { const t = ['#tabE', '#tabG', '#tabS'], i = t.findIndex((q) => $(q).getAttribute('aria-pressed') === 'true'); $(t[(i + (E.RB ? 1 : 2)) % 3]).click(); return; }
  if (E.MENU || (E.VIEW && root === storeMenu)) {
    if (root.id === 'start') { if (!$('#go').disabled) $('#go').click(); } else if (root.id === 'over') $('#again').click(); else padBack(root); return;
  }
  if (E.B) padBack(root);
}
function padBack(root) {
  if (root === garPanel) garageBack();
  else if (root === netEl) netPanelShow(false);
  else if (root === wardPanel) closeWardrobe();
  else if (root.id === 'pause') $('#resume').click();
  else if (root.id === 'over') $('#overMenu').click();
  else if (root === storeMenu) { const b = storeMenu.querySelector('.ph-back'); if (b) b.click(); else closeStoreMenu(); }
}

// ---------------------------------------------------------------- the city map: move it under the crosshair
function padMap(dt, P, E, L, R, lt, rt) {
  const v = NAV.view; if (!v) return;
  const z = rt - lt + (Math.abs(R.y) > 0.2 ? -R.y : 0), cx = BW / 2, cy = BH / 2;
  if (z) { const sc = clamp(v.sc * Math.exp(z * 1.8 * dt), bmFit(), 40 / cityMapK / 4); v.ox = cx - (cx - v.ox) * sc / v.sc; v.oy = cy - (cy - v.oy) * sc / v.sc; v.sc = sc; }
  v.ox = clamp(v.ox - padCurve(L.x) * 950 * dt, cx - cityMapCv.width * v.sc, cx); v.oy = clamp(v.oy - padCurve(L.y) * 950 * dt, cy - cityMapCv.height * v.sc, cy);
  if ((PAD.hoverT -= dt) <= 0) { PAD.hoverT = 0.12; NAV.hover = destName(...bmToWorld(cx, cy)); }
  if (E.A) bmPick(cx, cy);
  if (E.X) clearRoute();
  if (E.Y) bmCenterOn(S.x, S.z, 3000);
  if (E.LB) $(NAV.clickMode === 'spawn' ? '#clickDest' : '#clickSpawn').click();
  if (E.RB) { const s = $('#respawnMode'); s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); }
  if (E.B || E.VIEW || E.MENU) toggleMap();
}
function padMapCross(g) {
  if (!PAD.on) return;
  const x = BW / 2, y = BH / 2;
  for (const [c, w] of [['rgba(0,0,0,.75)', 6], ['#fff', 2.5]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.moveTo(x - 24, y); g.lineTo(x - 7, y); g.moveTo(x + 7, y); g.lineTo(x + 24, y); g.moveTo(x, y - 24); g.lineTo(x, y - 7); g.moveTo(x, y + 7); g.lineTo(x, y + 24); g.stroke(); }
}

// ---------------------------------------------------------------- what the screen says: buttons in place of keys
const PAD_NAMES = { E: 'X', F: 'Y', R: 'B', T: 'D-pad up', N: 'View', O: 'D-pad down', V: 'RS click', Space: 'A' };
const padG = (k) => `<kbd class="pk pk-${k.replace(/\W/g, '')}">${k}</kbd>`;
const padKey = (k) => (PAD.on && PAD_NAMES[k]) || k;
// plain text ("Hold E to start the engine")
function padSay(t) {
  if (!PAD.on || typeof t !== 'string') return t;
  return t.replace(/\bY to accept\b/, 'D-pad left to accept').replace(/\b([Hh]old|holding|[Pp]ress) ([EFTRNO])\b/g, (_, a, k) => `${a} ${PAD_NAMES[k]}`)
    .replace(/(^|[·,] )([EFTRN]) (?=to |near |by |for |at |jumps)/g, (_, a, k) => `${a}${PAD_NAMES[k]} `)
    .replace(/\bSpace (?=jumps|opens)/g, 'A ').replace('(Shift)', '(click the left stick)').replace('W glide, A D turn', 'left stick to glide and turn');
}
// the station and train prompt
function padHtml(h) {
  if (!PAD.on) return h;
  return h.replace('Hold <kbd>W</kbd> to walk · mouse to look', `${padG('LS')} walk · ${padG('RS')} look`).replace(/<kbd>(\w+)<\/kbd>/g, (m, k) => (PAD_NAMES[k] ? padG(PAD_NAMES[k]) : m))
    .replace('WASD walk · Shift run', 'left stick walks, click it to run').replace('WASD walk · mouse look', `${padG('LS')} walk · ${padG('RS')} look`);
}
const PAD_HELP = {
  bike: [['RT', 'throttle'], ['LT', 'brake'], ['LS', 'steer, lean'], ['A', 'pop / clutch'], ['B', 'burnout'], ['LB', 'tricks'], ['Y', 'get off'], ['RS', 'look, click: camera'], ['D-pad', 'up phone · down online · hold right: reset'], ['View', 'map'], ['Menu', 'pause']],
  car: [['RT', 'gas'], ['LT', 'brake, reverse'], ['LS', 'steer'], ['A', 'handbrake'], ['Y', 'get out'], ['RS', 'look'], ['D-pad', 'up phone · down online'], ['View', 'map'], ['Menu', 'pause']],
  foot: [['LS', 'move, click: run'], ['RS', 'look'], ['A', 'jump / parachute'], ['X', 'use, rob, enter'], ['Y', 'ride, drive'], ['LT', 'aim'], ['RT', 'attack'], ['B', 'reload'], ['LB', ''], ['RB', 'weapon'], ['D-pad', 'up phone · down online'], ['View', 'map'], ['Menu', 'pause']],
  rail: [['LS', 'walk, click: run'], ['RS', 'look'], ['X', 'use'], ['Y', 'change direction'], ['View', 'map'], ['Menu', 'pause']],
  heli: [['RT', 'up'], ['LT', 'down'], ['LS', 'tilt, turn'], ['RS', 'look'], ['Y', 'get out'], ['View', 'map'], ['Menu', 'pause']],
  plane: [['RT', 'throttle up'], ['LT', 'throttle down'], ['LS', 'pull back to climb, bank'], ['RS', 'look'], ['Y', 'get out / bail out'], ['View', 'map'], ['Menu', 'pause']],
  jet: [['RT', 'throttle up'], ['LT', 'throttle down'], ['LS', 'pull back to climb, bank'], ['RB', 'cannon'], ['X', 'missile'], ['Y', 'bail out'], ['RS', 'look'], ['Menu', 'pause']],
  menu: [['A', 'choose'], ['B', 'back'], ['RS', 'scroll']],
  garage: [['A', 'choose'], ['LB', ''], ['RB', 'change bike'], ['RS', 'turn, zoom'], ['B', 'back']], garageOpt: [['A', 'more'], ['X', 'less'], ['LB', ''], ['RB', 'change bike'], ['RS', 'turn, zoom'], ['B', 'back']],
  opt: [['A', 'next'], ['X', 'previous'], ['B', 'back'], ['RS', 'scroll']],
  start: [['A', 'choose'], ['LB', ''], ['RB', 'bike type'], ['RS', 'scroll'], ['Menu', 'ride']],
  map: [['LS', 'move'], ['RT', ''], ['LT', 'zoom'], ['A', 'set'], ['LB', 'destination / spawn point'], ['X', 'clear route'], ['Y', 'find me'], ['RB', 'after a crash'], ['B', 'close']],
};
const padLine = (k) => PAD_HELP[k].map(([b, t]) => `${padG(b)}${t ? ` ${t}` : ''}`).join(' &nbsp;');
const padBar = document.createElement('div'); padBar.id = 'padBar'; padBar.hidden = true;
const BIKE_KEYS = $('#keyhint').textContent, keyHintText = () => (FOOT.on ? FOOT_KEYS : BIKE_KEYS);
let padShown = '';
function padHints() {
  const m = PAD.mode, a = FOOT.air, sel = PAD.sel;
  const k = !PAD.on ? '' : m === 'air' && a ? (a.kind === 'heli' ? 'heli' : a.fighter ? 'jet' : 'plane') : m === 'menu' ? (!padRoot() ? '' : GAR.on ? (sel && sel.tagName === 'INPUT' ? 'garageOpt' : 'garage') : sel && /SELECT|INPUT/.test(sel.tagName) ? 'opt' : state === 'menu' && netEl.hidden ? 'start' : 'menu') : m;
  if (k === padShown) return; padShown = k;
  const bar = m === 'menu' || m === 'map';
  padBar.hidden = !(k && bar); if (k && bar) padBar.innerHTML = padLine(k);
  if (PAD.on) $('#keyhint').innerHTML = k && !bar ? `<span>${padLine(k)}</span>` : ''; else $('#keyhint').textContent = keyHintText();
}
{
  ($('#stage') || document.body).append(padWheelEl, padBar);
  const rows = [['RT', 'Throttle, gas, fly up'], ['LT', 'Brake, aim, fly down'], ['LS', 'Steer ↔, lean ↕ (pull back for a wheelie), walk; click: run'], ['RS', 'Look round; click: next camera'], ['A', 'Pop the front / clutch, jump, handbrake'], ['B', 'Burnout, reload, back'],
    ['X', 'Use, rob, enter; missile'], ['Y', 'Get on or off, in or out'], ['LB', 'Hold for tricks: right stick picks one (a different set in the air)'], ['RB', 'Next weapon, handbrake, cannon'], ['View', 'City map'], ['Menu', 'Pause'], ['D-pad', 'Up phone, down online, hold right to reset the bike']];
  for (const el of document.querySelectorAll('.padlist')) el.innerHTML = rows.map(([b, t]) => `<div>${padG(b)}${t}</div>`).join('');
  const st = document.createElement('style');
  st.textContent = `
  body .padlist { display: none; } body.pad .padlist { display: grid; } body.pad .kblist { display: none; } body.pad #stage { cursor: none; }
  body .padsel { outline: 3px solid #fff !important; outline-offset: 2px; box-shadow: 0 0 0 7px rgba(0, 0, 0, .45); position: relative; z-index: 2; } body #wardrobe .done.padsel { position: fixed; }
  body .pk { display: inline-block; min-width: 20px; height: 20px; padding: 0 6px; font: 600 11px/20px var(--display); text-align: center; border: 0; border-radius: 10px; color: #fff; background: #3a3d42; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .28); vertical-align: middle; text-shadow: none; white-space: nowrap; }
  body .pk-A, body .pk-B, body .pk-X, body .pk-Y { padding: 0; width: 20px; font-weight: 800; } body .pk-A { background: #2f8f3a; } body .pk-B { background: #c03a2f; } body .pk-X { background: #2a68c4; } body .pk-Y { background: #c99a12; }
  body.pad #keyBubble b { border-radius: 50%; font-weight: 800; background: #2a68c4; } body.pad #keyBubble b[data-k="Y"] { background: #c99a12; }
  body.pad #keyhint { opacity: 1; color: #f2f1ed; line-height: 24px; max-width: 34cqw; font-size: 12px; } body.pad #keyhint span { padding: 6px 10px; border-radius: 4px; background: rgba(13, 14, 16, .6); } body.pad #keyhint .pk { margin-left: 2px; } body.pad #povLabel { display: none; }
  body.pad #start .goRow { padding-bottom: 52px; } body.pad #storeMenu.phone { margin-top: -14px; }
  #padBar { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); z-index: 30; padding: 7px 14px; border-radius: 4px; background: rgba(13, 14, 16, .92); box-shadow: 0 0 0 1px rgba(242, 241, 237, .16); color: var(--ink); font: 500 13px/22px var(--display); white-space: nowrap; pointer-events: none; }
  #padWheel { position: absolute; left: 50%; top: 40%; width: 330px; height: 250px; transform: translate(-50%, -50%); z-index: 6; pointer-events: none; color: #fff; }
  #padWheel span { position: absolute; transform: translate(-50%, -50%); padding: 4px 9px; border-radius: 3px; background: rgba(13, 14, 16, .62); font: 500 13px/1.2 var(--display); white-space: nowrap; } #padWheel span.on { background: #fff; color: #111; }
  #padWheel em { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font: 500 12px/24px var(--display); text-align: center; white-space: nowrap; text-shadow: 0 1px 3px #000; }
  #padWheel[hidden], #padBar[hidden] { display: none; }`;
  document.head.append(st);
  const sel = $('#rumbleSel'); if (sel) { sel.value = PAD.rumble ? 'on' : 'off'; sel.addEventListener('change', () => { PAD.rumble = sel.value === 'on'; store.set('wc-rumble', PAD.rumble); padRumble(200, 0.6, 0.6); }); }
  // touching the keyboard or mouse hands control back to them
  const other = () => { if (PAD.on && !PAD.synth) { padUse(false); padHints(); } };
  addEventListener('keydown', other, true); addEventListener('pointerdown', other, true);
  addEventListener('mousemove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 8) other(); }, true);
  // a browser stays silent until you click or press a key: controller buttons don't count
  const wake = () => { if (state === 'play' && PAD.soundSaid) sfx.init().then(() => sfx.setBike()); if (PAD.soundSaid) { removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); } };
  addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  addEventListener('gamepadconnected', (e) => { if (e.gamepad.mapping !== 'standard') popup('This controller isn\'t recognised: try it over USB, or in Chrome or Edge', 'bad'); else if (state === 'play') popup('Controller connected', 'good'); });
}
