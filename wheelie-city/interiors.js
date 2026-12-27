'use strict';
// Walk-in interiors beyond the plain store and home (foot.js builds the room shell and runs the people):
// restaurants and cafés, bars and clubs, banks, clothes shops and casinos. Each is built from the shop's OSM kind,
// with "spots" (E) for the things to do there: eat, drink, gamble, try on clothes, rob the till, drill the vault.

function interiorKind(k) {
  k = k || '';
  if (/^(cafe|restaurant|fast_food|ice_cream|bakery|food_court|coffee|deli|pastry|confectionery)$/.test(k)) return 'eatery';
  if (/^(bar|pub|nightclub|biergarten|wine|alcohol)$/.test(k)) return k === 'wine' || k === 'alcohol' ? 'store' : 'bar';
  if (k === 'bank') return 'bank';
  if (/^(clothes|shoes|boutique|fashion|fashion_accessories|bag|jewelry|department_store|sports)$/.test(k)) return 'clothes';
  if (k === 'casino') return 'casino';
  return 'store';
}

// ---------------------------------------------------------------- small helpers
function ixBox(w, h, d, col, x, y, z, solid = true, glow = 0.3) {
  const me = roomAdd(bevelBox(w, h, d), glow < 0.6 && h > 2 && w * h * d > 0.2 && Math.max(w, d) > 1.4 ? scanMat('in_wall', { s: 2.6, col, keep: 0.02, n: 0.5, wear: 0.4 }) : glow < 0.6 && isWood(col) && w * h * d > 0.004 ? scanMat('in_oak', { s: 1.4, col, keep: 0.12, gl: 1.7 }) : roomMat(col, glow), x, y, z,
    solid ? { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 } : null);
  return me;
}
function ixCyl(r0, r1, h, col, x, y, z, solid = false, glow = 0.3, seg = 18) {
  return roomAdd(new THREE.CylinderGeometry(r0, r1, h, Math.max(seg, 20)), roomMat(col, glow), x, y, z,
    solid ? { x0: x - r1, x1: x + r1, z0: z - r1, z1: z + r1 } : null);
}
function ixGlowMat(col) { const m = new THREE.MeshBasicMaterial({ color: col, toneMapped: false }); ROOM.disp.push(m); return m; }
// a lit sign or menu board, drawn on a canvas
function ixSign(lines, w, h, bg, fg, x, y, z, ry = Math.PI) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  const n = lines.length, lh = cv.height / (n + 0.6);
  lines.forEach((t, i) => { c.font = `${i ? 600 : 800} ${Math.round(lh * (i ? 0.55 : 0.75))}px system-ui, sans-serif`; c.fillText(t, cv.width / 2, lh * (i + 0.8)); });
  const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; ROOM.disp.push(tx);
  const m = new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }); ROOM.disp.push(m);
  const me = roomAdd(new THREE.PlaneGeometry(w, h), m, x, y, z); me.rotation.y = ry; me.userData.sign = true; return me;
}
const ixHeatTo = (n) => { if (heat < n) addHeat(Math.max(0.05, n + 0.05 - heat)); };
const ixArmed = () => FOOT.weapon !== 'fists';
function ixPay(price) {
  if (cash < price) { popup(`Not enough cash ($${price})`, 'bad'); return false; }
  addCash(-price); sfx.cash && sfx.cash(); return true;
}
const ixWorker = (role) => ROOM.people.find((q) => q.role === role);
const ixServing = (role) => () => { const w = ixWorker(role); return !!w && !w.dead && !w.cower; };
// hold someone up at a till: needs a weapon out; they hand it over; the alarm goes
function ixRob(key, role, lo, hi, stars, what) {
  if (robbedTills.has(key)) { popup('Already emptied'); return; }
  if (!ixArmed()) { popup('Pull out a weapon first (2–5)'); return; }
  const w = ROOM.people.filter((q) => q.role === role && !q.dead);
  if (!w.length) { popup('Nobody here to open it'); return; }
  for (const p of w) { p.cower = true; p.model.cur = null; personPlay(p.model, 'Interact', 0.1); }
  say(w[0], pick(Math.random, ["Don't shoot!", 'Take it, take it!', 'OK! OK! Just stay calm!']), false);
  robbedTills.add(key);
  const amt = Math.round(lo + Math.random() * (hi - lo));
  addCash(amt); sfx.cash && sfx.cash();
  popup(`${what} +$${amt.toLocaleString()}`, 'good');
  roomPanic(); if (ROOM.people.some((q) => q.role === 'guard' && !q.dead)) ROOM.alarm = true;
  popup('The alarm is going off', 'cop'); ixHeatTo(stars);
}
// a guard carries a pistol
function ixArmGuard(p) {
  const hand = p.model.root.getObjectByName('hand_r'); if (!hand) return;
  const gm = roomMat('#1c1d20', 0.1), g = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.17), gm); s1.position.set(0, 0.02, 0.05); g.add(s1);
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.035), gm); s2.position.set(0, -0.03, -0.01); g.add(s2);
  p.model.root.updateMatrixWorld(true);
  const s = 1 / (hand.getWorldScale(new THREE.Vector3()).x || 1); g.scale.setScalar(s); g.position.set(0, 0.08 * s, 0.03 * s); g.rotation.set(Math.PI / 2, 0, 0);
  hand.add(g);
  // (pointed the way they face each frame, not along the hand bone)
  s1.onBeforeRender = () => aimHeld(g, hand, p.yaw, 0.15);
}
// a table with chairs round it, and maybe people sitting at it. opts.set: 'cafe', 'fast', 'fine' or 'pub'
function ixTable(x, z, seed, opts = {}) {
  const r = mulberry(seed), set = opts.set || 'fine', T = RP(opts.top || (set === 'fast' ? 'white' : 'wood')), D = RP('dark'), h = 0.75;
  if (opts.round) T(new THREE.CylinderGeometry(0.44, 0.44, 0.035, 36).toNonIndexed(), x, h - 0.018, z); else T(bevelBox(0.95, 0.035, 0.75, 0.01), x, h - 0.018, z);
  D.cyl(0.032, 0.032, h - 0.05, x, h / 2, z); D(latheG([[0, 0.05], [0.05, 0.045], [0.07, 0.02], [0.24, 0.012], [0.25, 0], [0, 0]], 28), x, 0, z); D.box(0.4, 0.015, 0.4, x, h - 0.043, z);
  ROOM.solids.push({ x0: x - 0.5, x1: x + 0.5, z0: z - 0.42, z1: z + 0.42 });
  for (const side of [-1, 1]) {
    const cx = x + side * 0.74, yaw = -side * Math.PI / 2 + (r() - 0.5) * 0.12;
    if (set === 'fast' || set === 'cafe') shellChair(cx, z, yaw, opts.chair || '#2f5a5a'); else prop(set === 'pub' ? 'wooden_stool_01' : 'dining_chair_02', cx, 0, z, yaw, { s: set === 'pub' ? 1.02 : 0.95 });
    if (r() < (opts.busy ?? 0.55)) addRoomPerson(seed * 7 + side * 3 + 11, cx + side * 0.05, z, side < 0 ? Math.PI / 2 : -Math.PI / 2, 'diner', r() < 0.5 ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop');
    if (r() < 0.75) { if (set === 'pub') pint(x + side * 0.24, h, z + (r() - 0.5) * 0.3, r); else tableSet(x + side * 0.24, h, z - 0.05, r, set === 'cafe'); }
  }
  if (set === 'fine') { RP('ledw')(new THREE.SphereGeometry(0.012, 8, 8).toNonIndexed(), x, h + 0.055, z); RP('glass')(latheG(TUMBLER, 14), x, h, z); } else if (set === 'fast') { const st = stock(); st('bottle', [1, 6], x, h, z + 0.25, 0.05, 0.17, 0.05, 0, '#7a1208'); st('bottle', [1, 6], x + 0.07, h, z + 0.27, 0.05, 0.17, 0.05, 0, '#c89a1a'); D.box(0.12, 0.1, 0.07, x - 0.08, h + 0.05, z + 0.28); } else if (set === 'cafe') prop('potted_plant_04', x, h, z + 0.24, r() * 6, { s: 0.55 });
}
function pint(x, y, z, r) { RP('glass')(latheG([[0, 0], [0.032, 0], [0.043, 0.15], [0.041, 0.15], [0.03, 0.01], [0, 0.01]], 16), x, y, z); const k = 0.05 + r() * 0.08; RP('beer')(latheG([[0, 0.011], [0.029, 0.011], [0.03 + k * 0.07, 0.01 + k], [0, 0.01 + k]], 16), x, y, z); RP('china')(new THREE.CylinderGeometry(0.03 + k * 0.07, 0.03 + k * 0.07, 0.012, 16).toNonIndexed(), x, y + 0.016 + k, z); }
function ixPlant(x, z) { plantAt(x, z, Math.abs(Math.round(x * 3 + z * 7))); }

// ---------------------------------------------------------------- restaurant, café, fast food
function buildEatery(shop) {
  ROOM.kind = 'eatery';
  const r = mulberry(shop.bi * 17 + 3), fast = shop.kind === 'fast_food', cafe = /cafe|coffee|bakery|pastry|ice_cream/.test(shop.kind);
  // every place is decorated its own way
  ROOM.box = { x0: -7, x1: 7, z0: -5, z1: 5 + Math.floor(r() * 3) };
  const { x0, x1, z1 } = ROOM.box, P = (a) => a[Math.floor(r() * a.length)];
  const set = fast ? 'fast' : cafe ? 'cafe' : 'fine', K = P(fast ? [
    { floor: 'checker', floorC: '#dcd6c8', wall: '#ece3cf', dado: 'tile', dadoCol: '#8f2a22', trim: '#1c1d20', chair: '#8f2a22', body: 'red', top: 'white', ceil: 'grid', sign: ['#17110e', '#f2c26a'] },
    { floor: 'terrazzo', floorC: '#cfcac0', wall: '#d8dcd6', dado: 'tile', dadoCol: '#2f5a5a', trim: '#1c1d20', chair: '#c9822a', body: 'ply', top: 'ply', ceil: 'grid', sign: ['#12201f', '#f0ead8'] },
  ] : cafe ? [
    { floor: 'oak', floorC: '#a07a50', wall: '#dcd6c6', trim: '#2c3a34', chair: '#d9d3c4', body: 'ply', top: 'wood', fit: 'pendant', sign: ['#1c2a24', '#efe6d0'], lights: '#ffe2b8', power: 0.95 },
    { floor: 'concrete', floorC: '#8b8984', wall: '#33413b', trim: '#17181a', chair: '#1a1b1d', body: 'wood', top: 'wood', fit: 'pendant', ceil: 'open', sign: ['#14100c', '#e9c98f'], lights: '#ffdcae', power: 1.35, H: 3.7 },
    { floor: 'checker', floorC: '#e0d9ca', wall: '#c8d2cc', dado: 'tile', dadoCol: '#e6e2d8', trim: '#3a2a20', chair: '#5a7a6a', body: 'white', top: 'stone', fit: 'pendant', sign: ['#28403a', '#f4ecd8'], lights: '#ffe8c8', power: 0.85 },
  ] : [
    { floor: 'oak', floorC: '#5e3e26', wall: '#6a2f26', dado: 'panel', dadoCol: '#3a2014', trim: '#241510', body: 'walnut', top: 'walnut', fit: 'pendant', sign: ['#1a0f0b', '#e2b870'], lights: '#ffcf94', power: 0.95 },
    { floor: 'planks', floorC: '#8a6a48', wall: '#d9cfbb', trim: '#3a2a20', body: 'wood', top: 'wood', fit: 'pendant', sign: ['#2a3a30', '#f0e6d0'], lights: '#ffdcb0', power: 0.75 },
    { floor: 'carpet', floorC: '#2c3540', wall: '#273544', dado: 'panel', dadoCol: '#2a1a12', trim: '#17110d', body: 'walnut', top: 'white', fit: 'pendant', sign: ['#10161d', '#d9c39a'], lights: '#ffd09a', power: 1.0 },
  ]);
  roomShell(shop.bi, K.floorC, K.wall, { ...K, lights: K.lights || '#fff4e4', ceil: K.ceil || 'plain' });
  const H = ROOM.H, S = RP('steel'), D = RP('dark'), W = RP('white'), st = stock(), cz = z1 - 1.7;
  // the counter across the back right, the kitchen behind it on a tiled wall
  serviceDesk(3.4, cz, 6.4, 0.75, { body: K.body, top: cafe ? 'wood' : 'stone', h: 1.05, led: true }); posTill(5.2, 1.07, cz); roomAdd(new THREE.PlaneGeometry(6.8, 1.5), scanMat('in_wtile', { s: 1.1, col: '#dcdad2', keep: 0.05, gl: 3 }), 3.6, 1.65, z1 - 0.015).rotation.y = Math.PI;
  S.box(6.2, 0.05, 0.62, 3.7, 0.9, z1 - 0.33); S.box(6.1, 0.72, 0.55, 3.7, 0.52, z1 - 0.32); D.box(6.1, 0.12, 0.5, 3.7, 0.08, z1 - 0.3); for (let i = 0; i < 6; i++) { S.box(0.96, 0.6, 0.02, 1.2 + i * 1.0, 0.54, z1 - 0.605); S.cyl(0.007, 0.007, 0.3, 1.2 + i * 1.0, 0.8, z1 - 0.635, 0, Math.PI / 2); }
  D.box(1.1, 0.05, 0.5, 2.4, 0.95, z1 - 0.33); for (let i = 0; i < 9; i++) S.cyl(0.006, 0.006, 0.46, 1.95 + i * 0.112, 0.982, z1 - 0.33, Math.PI / 2); S(bevelBox(1.5, 0.4, 0.62, 0.05), 2.4, 2.05, z1 - 0.33); S.box(0.5, H - 2.2, 0.4, 2.4, (H + 2.2) / 2, z1 - 0.25);       // the grill and its hood
  S.box(0.8, 1.95, 0.66, 6.45, 0.98, z1 - 0.36); S.cyl(0.012, 0.012, 0.5, 6.15, 1.2, z1 - 0.72); S.box(2.2, 0.025, 0.3, 4.6, 1.62, z1 - 0.17); for (let i = 0; i < 8; i++) prop(['brass_pot_01', 'brass_pan_01', 'wooden_bowl_01'][i % 3], 3.7 + i * 0.26, 1.635, z1 - 0.17, i, { s: 0.7 }); prop('vintage_microwave', 4.7, 0.925, z1 - 0.32, Math.PI, { w: 0.6 }); prop('wooden_cutting_board', 3.5, 0.925, z1 - 0.36, 0.2); prop('industrial_wall_lamp', 5.8, 2.1, z1 - 0.02, Math.PI, { s: 0.8 });
  if (fast) { for (let i = 0; i < 2; i++) { S.box(0.3, 0.62, 0.42, 1.0 + i * 0.34, 1.4, cz + 0.06); D.box(0.26, 0.04, 0.24, 1.0 + i * 0.34, 1.11, cz - 0.1); RP('screen').box(0.24, 0.2, 0.004, 1.0 + i * 0.34, 1.56, cz - 0.153, 0, 0); } for (let i = 0; i < 4; i++) { W(latheG([[0, 0], [0.033, 0], [0.045, 0.12], [0.042, 0.12], [0, 0.01]], 18), 1.75 + i * 0.1, 1.07, cz + 0.12); prop('hamburger_buns', 4.0 + (i % 2) * 0.36, 1.09, cz + 0.02 + Math.floor(i / 2) * 0.12, 0, { s: 0.8 }); } }
  if (cafe) {
    // an espresso machine, a glass case of cakes
    const mx = 1.4; S(bevelBox(0.75, 0.42, 0.5, 0.04), mx, 1.32, cz + 0.05); D.box(0.7, 0.04, 0.42, mx, 1.1, cz + 0.02); for (const e of [-0.18, 0.18]) { S.cyl(0.035, 0.035, 0.07, mx + e, 1.2, cz + 0.28); D.cyl(0.014, 0.014, 0.15, mx + e, 1.18, cz + 0.38, Math.PI / 2 - 0.2); RP('china')(latheG(CUP, 14), mx + e, 1.12, cz + 0.26); } for (let i = 0; i < 8; i++) RP('china')(latheG(CUP, 14), mx - 0.28 + (i % 4) * 0.12, 1.53, cz - 0.05 + Math.floor(i / 4) * 0.12);
    const gx = 3.3; for (const y of [1.09, 1.27, 1.45]) RP('glass').box(1.7, 0.008, 0.46, gx, y, cz - 0.02, 0, 0); RP('glass').box(1.7, 0.42, 0.006, gx, 1.28, cz - 0.27, 0, 0); for (const e of [-0.85, 0.85]) RP('glass').box(0.006, 0.42, 0.5, gx + e, 1.28, cz - 0.02, 0, 0); S.box(1.72, 0.02, 0.5, gx, 1.5, cz - 0.02); RP('ledw').box(1.6, 0.008, 0.02, gx, 1.485, cz - 0.24, 0, 0);
    const N = ['croissant', 'carrot_cake', 'strawberry_chocolate_cake', 'croissant']; for (let i = 0; i < 14; i++) { const n = N[(i + shop.bi) % 4], y = i < 7 ? 1.1 : 1.28; prop(n, gx - 0.7 + (i % 7) * 0.235, y, cz - 0.06, n === 'croissant' ? 1.4 : r() * 6, { s: n === 'croissant' ? 1 : 0.85 }); if (n === 'croissant') prop(n, gx - 0.7 + (i % 7) * 0.235, y, cz + 0.06, 1.5); st('box', null, gx - 0.7 + (i % 7) * 0.235, y, cz - 0.24, 0.07, 0.04, 0.003, Math.PI, '#1b1c1a'); }
  }
  const menu = fast ? ['Burger meal  $12', 'Double stack  $14', 'Fries  $4', 'Shake  $5'] : cafe ? ['Flat white  $4', 'Filter  $3.50', 'Sandwich  $9', 'Cake  $6'] : ["Today's special  $12", 'Handmade pasta  $16', 'Rib eye  $28'];
  for (let i = 0; i < 2; i++) { D(bevelBox(1.76, 0.82, 0.04, 0.008), 4.12 + i * 1.8, 2.62 - (H < 3.4 ? 0.1 : 0), z1 - 0.05); ixSign(i ? menu : [shop.name], 1.7, 0.76, K.sign[0], K.sign[1], 4.12 + i * 1.8, 2.62 - (H < 3.4 ? 0.1 : 0), z1 - 0.075); }
  // staff: someone at the till, a cook in the kitchen
  addRoomPerson(5100 + shop.bi, 3.0, cz + 0.72, Math.PI, 'cashier');
  addRoomPerson(5200 + shop.bi, 2.6, z1 - 0.95, 0, 'cook');
  // tables: a random number of them, round or square, in a loose grid on the left and in front
  let k = 0; const round = !fast && r() < 0.6, busy = 0.3 + r() * 0.45, tops = { set, round, top: K.top, chair: K.chair, busy };
  const rows = []; for (let z = -2.6; z <= z1 - 3; z += 2.4 + r() * 0.4) rows.push(z);
  for (const tx of [-5.2, -2.6]) for (const tz of rows) if (r() < 0.88) ixTable(tx + (r() - 0.5) * 0.3, tz, shop.bi * 10 + k++, tops);
  if (r() < 0.75) ixTable(3.6, -2.7, shop.bi * 10 + k++, tops);
  if (r() < 0.6) ixTable(0.6, -2.5, shop.bi * 10 + k++, tops);
  // on the walls and in the corners
  ixPlant(x1 - 0.5, -4.3); if (r() < 0.6) ixPlant(x0 + 0.5, -4.3); if (r() < 0.7) ixPlant(x0 + 0.5, z1 - 0.6);
  const pics = ['fancy_picture_frame_01', 'fancy_picture_frame_01', 'wall_clock']; if (!fast) for (let i = 0; i < 4; i++) prop(pics[i % 3], x0 + 0.03, 1.55 + (i % 2) * 0.3, -2.4 + i * 1.35, Math.PI / 2, { s: 1.2 + (i % 3) * 0.3 }); else { D.box(0.03, 0.96, 2.06, x0 + 0.015, 2.0, 0); ixSign(P([['Hot. Fast. Now.'], ['Two for one', 'every Tuesday'], ['Real fries', 'cut here']]), 2.0, 0.9, K.sign[0], K.sign[1], x0 + 0.036, 2.0, 0, Math.PI / 2); }
  prop('standing_chalkboard_01', 1.9, 0, -4.2, Math.PI - 0.4, { s: 0.75, solid: [0.35, 0.3] }); if (fast) { D(bevelBox(0.55, 1.15, 0.5, 0.02), x0 + 0.35, 0.58, z1 - 0.4); W.box(0.3, 0.14, 0.01, x0 + 0.35, 0.95, z1 - 0.655); ROOM.solids.push({ x0, x1: x0 + 0.65, z0: z1 - 0.7, z1 }); } else { prop('wine_bottles_01', 6.3, 1.07, cz + 0.1, Math.PI); if (!cafe) { gondola({ x: x0 + 0.03, z: z1 - 1.2, len: 1.6, along: 'z', H: 1.9, sides: [1], wood: true, col: 'walnut', r, depth: 0.3, levels: 5, list: [['bottle', [2, 7], 0.075, 0.3, 0.075, '#1c0a08'], ['bottle', [2, 5], 0.075, 0.3, 0.075, '#10180a']] }); ROOM.shelves.pop(); prop('wine_barrel_01', x0 + 0.6, 0, z1 - 2.7, 0, { s: 0.9, solid: [0.35, 0.35] }); } }
  // order a meal (heals you), or rob the register
  const price = fast ? 12 : cafe ? 9 : 16;
  addSpot(2.2, cz - 0.9, `Order food $${price} (+40 health)`, () => {
    if (FOOT.hp >= 100) { popup("You're not hungry"); return; }
    if (!ixPay(price)) return;
    FOOT.hp = Math.min(100, FOOT.hp + 40);
    say(ixWorker('cashier'), pick(Math.random, ['Enjoy your meal!', 'Here you go!', 'Thanks, come again!']), false);
    popup(`Ate well · +40 health`, 'good');
  }, ixServing('cashier'));
  addSpot(5.2, cz - 0.9, () => robbedTills.has(shop.bi) ? 'Already emptied' : 'Rob the register', () => ixRob(shop.bi, 'cashier', 250, 800, 2, 'Robbed the register'), () => !!ixWorker('cashier'));
}

// ---------------------------------------------------------------- bars, pubs and clubs
function buildBar(shop) {
  ROOM.kind = 'bar';
  const pub = shop.kind === 'pub' || shop.kind === 'biergarten', club = shop.kind === 'nightclub' || (!pub && shop.bi % 2 === 0);
  ROOM.box = { x0: -8, x1: 8, z0: -5, z1: 7 };
  const { x0, x1, z0, z1 } = ROOM.box;
  const r0 = mulberry(shop.bi * 31 + 7);
  roomShell(shop.bi, pub ? '#5a3a22' : '#2a2a2e', pub ? P0(r0, ['#3a2a20', '#2c3a30', '#4a2420']) : '#1c1c22', { floor: pub ? 'oak' : 'concrete', dado: pub ? 'panel' : null, dadoCol: '#3a2014', dadoH: 1.3, H: 3.6, power: pub ? 1.0 : club ? 0.42 : 0.7, fit: 'pendant', lights: pub ? '#ffc47e' : '#ffb880', ceil: 'plain', ceiling: pub ? '#2a1c14' : '#0e0e12', dark: true });
  // the bar along the right wall: a long wooden top on a panelled front, a brass rail, stools, taps, a lit back bar of bottles
  const bx = x1 - 2.2, B = RP('walnut'), S = RP('steel'), Br = RP('brass'), D = RP('dark'), st = stock();
  B.box(0.66, 1.02, 7.5, bx, 0.55, 2.2); RP(pub ? 'walnut' : 'stone')(bevelBox(0.84, 0.055, 7.6, 0.018), bx - 0.03, 1.12, 2.2); for (let i = 0; i < 9; i++) B.box(0.03, 0.78, 0.7, bx - 0.335, 0.58, -1.15 + i * 0.835, 0, 0.012); Br.cyl(0.02, 0.02, 7.4, bx - 0.52, 0.2, 2.2, Math.PI / 2); for (let i = 0; i < 6; i++) Br.cyl(0.012, 0.012, 0.18, bx - 0.43, 0.2, -1.3 + i * 1.4, 0, Math.PI / 2); ROOM.solids.push({ x0: bx - 0.45, x1: bx + 0.35, z0: -1.6, z1: 6 });
  RP(club ? 'neon0' : 'ledw').box(0.012, 0.012, 7.4, bx - 0.4, 1.075, 2.2, 0, 0); rmLamp(bx - 0.6, 0.9, 2.2, club ? '#ff3d7f' : '#ffb060', 3, true);
  D.box(0.62, 0.9, 7.4, x1 - 0.31, 0.45, 2.2); B.box(0.64, 0.04, 7.44, x1 - 0.32, 0.92, 2.2); B.box(0.02, 1.7, 7.4, x1 - 0.02, 1.8, 2.2); for (const y of [1.28, 1.72, 2.16]) { RP(pub ? 'walnut' : 'glass').box(0.3, 0.028, 7.3, x1 - 0.18, y, 2.2); RP(club ? 'neon1' : 'ledw').box(0.01, 0.01, 7.3, x1 - 0.04, y - 0.02, 2.2, 0, 0); } for (let i = 0; i < 6; i++) B.box(0.34, 1.75, 0.05, x1 - 0.18, 1.8, -1.45 + i * 1.46);
  const liq = [['#7a3a0a', 5], ['#c8c8c0', 4], ['#2a0c08', 5], ['#a8721a', 7], ['#1c3a18', 5], ['#d8d4c4', 6]]; for (let l = 0; l < 4; l++) for (let i = 0; i < 48; i++) { if (r0() < 0.1) continue; const q = liq[Math.floor((i + l * 7) / 3) % 6]; st('bottle', [2, q[1]], x1 - 0.18 + (r0() - 0.5) * 0.06, [0.94, 1.295, 1.735, 2.175][l], -1.35 + i * 0.15, 0.075 + (i % 3) * 0.008, 0.27 + (i % 4) * 0.02, 0.075, -Math.PI / 2, q[0]); }
  rmLamp(x1 - 0.8, 1.7, 0.6, club ? '#5a7aff' : '#ffc27a', 3, true); rmLamp(x1 - 0.8, 1.7, 4.2, club ? '#a04dff' : '#ffc27a', 3, true);
  for (let i = 0; i < 3; i++) { Br.cyl(0.02, 0.02, 0.32, bx + 0.05, 1.3, 1.3 + i * 0.14); Br.cyl(0.014, 0.014, 0.12, bx - 0.01, 1.42, 1.3 + i * 0.14, 0, Math.PI / 2); RP(['red', 'white', 'black'][i])(bevelBox(0.03, 0.14, 0.035, 0.008), bx + 0.05, 1.53, 1.3 + i * 0.14); } S.box(0.34, 0.01, 0.6, bx - 0.05, 1.152, 1.44); for (let i = 0; i < 5; i++) pint(bx - 0.2, 1.148, -0.8 + i * 1.3 + r0() * 0.3, r0); posTill(bx + 0.05, 1.148, 4.4, 0); prop('brass_goblets', bx, 1.148, 3.3, 1.2);
  for (let z = -1; z <= 5.5; z += 1.1) prop(pub ? 'bar_chair_round_01' : 'metal_stool_01', bx - 0.95, 0, z, z * 3, { s: pub ? 1 : 0.88 });
  addRoomPerson(5300 + shop.bi, x1 - 1.1, 1.6, -Math.PI / 2, 'cashier');
  // neon along the walls, the name in lights
  const neonC = club ? ['#ff3d7f', '#3de0ff', '#a64dff'] : ['#ffb04a'];
  if (!pub) neonC.forEach((c, i) => { roomAdd(new THREE.CylinderGeometry(0.012, 0.012, z1 - z0 - 0.5, 8).rotateX(Math.PI / 2), rmGlow(c, composer ? 2.6 : 1), x0 + 0.05, 2.6 + i * 0.25, (z0 + z1) / 2); rmLamp(x0 + 0.5, 2.4, z0 + 2 + i * 4, c, 7, true); });
  D(bevelBox(3.3, 0.72, 0.05, 0.01), -2, 2.55, z1 - 0.04); ixSign([shop.name], 3.2, 0.62, pub ? '#1a100b' : '#050507', club ? '#ff6d9f' : '#f0b868', -2, 2.55, z1 - 0.07);
  if (club) {
    for (const [lx, lz, lc] of [[-5.2, 1.6, '#ff3d7f'], [-2.0, 1.6, '#3d8bff'], [-3.6, 4.6, '#b45aff'], [-6.4, 5.4, '#3de0ff'], [0.8, 3.4, '#ff5a3d']]) rmLamp(lx, 2.9, lz, lc, 9, true);
    // the dance floor: lit tiles that change with the beat, dancers, the DJ
    const tiles = [], cols = ['#ff3d7f', '#3de0ff', '#a64dff', '#ffd23d', '#3dff8a'];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      const m = new THREE.MeshBasicMaterial({ color: cols[(i + j) % 5], toneMapped: false }); ROOM.disp.push(m);
      roomAdd(new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2), m, -6 + i + 0.5, 0.012, 1.4 + j);
      tiles.push(m);
    }
    let t = 0;
    ROOM.anim.push((d) => { t += d; const beat = Math.floor(t * 2.1); tiles.forEach((m, i) => { m.color.set(cols[(i * 3 + beat) % 5]).multiplyScalar(((i + beat) % 3 === 0) ? 1 : 0.35); }); });
    const r = mulberry(shop.bi * 5 + 1);
    for (let n = 0; n < 6; n++) { const p = addRoomPerson(5400 + shop.bi * 10 + n, -5.3 + r() * 3.6, 1.8 + r() * 3, r() * Math.PI * 2, 'patron', 'Dance_Loop'); p.model.actions.Dance_Loop && (p.model.actions.Dance_Loop.time = r() * 2); }
    ixBox(2.4, 1.1, 0.8, '#101014', -3.5, 0.55, z1 - 0.9); for (const e of [-1.9, 1.9]) { D(bevelBox(0.62, 1.7, 0.55, 0.03), -3.5 + e, 0.85, z1 - 0.5); for (const [y, q] of [[0.45, 0.22], [1.0, 0.22], [1.45, 0.1]]) { RP('black')(new THREE.CylinderGeometry(q, q * 0.4, 0.09, 28, 1, true).rotateX(-Math.PI / 2).toNonIndexed(), -3.5 + e, y, z1 - 0.79); S(new THREE.TorusGeometry(q, 0.012, 6, 32).toNonIndexed(), -3.5 + e, y, z1 - 0.785); } ROOM.solids.push({ x0: -3.5 + e - 0.32, x1: -3.5 + e + 0.32, z0: z1 - 0.8, z1 }); } rmLamp(-3.5, 2.6, 3.0, '#c08aff', 9); prop('sofa_02', x0 + 0.55, 0, -2.6, Math.PI / 2, { solid: [0.42, 0.9] }); prop('modern_coffee_table_01', x0 + 1.6, 0, -2.6, 0, { solid: [0.3, 0.6] });
    roomAdd(new THREE.BoxGeometry(2.4, 0.04, 0.04), ixGlowMat('#3de0ff'), -3.5, 1.05, z1 - 1.31);
    for (const sx of [-4.1, -2.9]) ixCyl(0.17, 0.17, 0.03, '#2a2a30', sx, 1.12, z1 - 0.9, false, 0.4);
    addRoomPerson(5500 + shop.bi, -3.5, z1 - 0.35, Math.PI, 'patron', 'Dance_Loop');
    // a disco ball
    const ball = roomAdd(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshStandardMaterial({ color: '#d8dce0', roughness: 0.15, metalness: 1, flatShading: true }), -3.5, 3.0, 3.0);
    ROOM.disp.push(ball.material); ROOM.anim.push((d) => { ball.rotation.y += d * 0.8; });
  } else {
    // a pub: tables, people drinking, a dartboard
    let k2 = 0;
    for (const tx of [-5.6, -2.8]) for (const tz of [-1.8, 1.2, 4.2]) ixTable(tx, tz, shop.bi * 11 + k2++, { set: 'pub', round: true, top: 'walnut', busy: 0.6 });
    prop('dartboard', x0 + 0.03, 1.5, 5.5, Math.PI / 2); for (const [n, q, y, s] of [['fancy_picture_frame_01', -3, 1.75, 1.6], ['ornate_mirror_01', -0.6, 1.6, 1.5], ['fancy_picture_frame_01', 1.8, 1.8, 1.2], ['wall_clock', 3.4, 2.0, 1.2]]) prop(n, x0 + 0.03, y, q, Math.PI / 2, { s }); for (const [q, w] of [[-7.3, 6.3], [-6.5, 6.4]]) prop('wine_barrel_01', q, 0, w, q, { solid: [0.38, 0.38] }); prop('horse_head', -7.3, 0.87, 6.3, 2.4); prop('boombox', -6.5, 0.87, 6.4, 3); prop('lantern_chandelier_01', -4.2, 2.72, 1.4, 0);
  }
  // a drink makes the room swim a bit
  addSpot(bx - 1.0, 0.5, 'Buy a drink $8', () => {
    if (!ixPay(8)) return;
    FOOT.drunk = Math.min(60, (FOOT.drunk || 0) + 20); FOOT.hp = Math.min(100, FOOT.hp + 5);
    say(ixWorker('cashier'), pick(Math.random, ['Cheers!', 'There you go.', 'Another one?']), false);
    popup(FOOT.drunk > 40 ? "You're pretty drunk" : 'Cheers', 'good');
  }, ixServing('cashier'));
  addSpot(bx - 1.0, 4.4, () => robbedTills.has(shop.bi) ? 'Already emptied' : 'Rob the till', () => ixRob(shop.bi, 'cashier', 200, 700, 2, 'Robbed the bar'), () => !!ixWorker('cashier'));
}

// ---------------------------------------------------------------- banks: tellers behind glass, a guard, the vault
function buildBank(shop) {
  ROOM.kind = 'bank';
  ROOM.box = { x0: -9, x1: 9, z0: -5, z1: 9 };
  const { x0, x1, z1 } = ROOM.box;
  roomShell(shop.bi, '#d2ccc0', '#ddd6c4', { floor: 'marble', H: 4.6, lights: '#fff2dc', ceiling: '#eeeae0', fit: 'down', dado: 'panel', dadoCol: '#5a3822', dadoH: 1.25, power: 0.72 });
  const S = RP('steel'), Br = RP('brass'), St = RP('stone'), B = RP('walnut'), D = RP('dark'), H = ROOM.H;
  // columns with bases and capitals, a brass and velvet queue, somewhere to sit
  for (const cx of [-5.5, 5.5]) for (const cz of [-1.5, 2.5]) { St(latheG([[0.56, 0], [0.56, 0.16], [0.5, 0.18], [0.52, 0.24], [0.47, 0.3], [0.4, 0.34], [0.39, 2.2], [0.355, 4.1], [0.4, 4.14], [0.38, 4.2], [0.5, 4.34], [0.5, 4.6]], 36), cx, 0, cz); ROOM.solids.push({ x0: cx - 0.5, x1: cx + 0.5, z0: cz - 0.5, z1: cz + 0.5 }); }
  for (const qx of [-1.8, 1.8]) for (let qz = -1; qz <= 2.3; qz += 1.6) { Br(latheG([[0, 0], [0.16, 0], [0.165, 0.015], [0.04, 0.05], [0.022, 0.07], [0.022, 0.9], [0.035, 0.91], [0.035, 0.96], [0.02, 0.98], [0, 1.0]], 24), qx, 0, qz); if (qz < 2) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(qx, 0.92, qz), new THREE.Vector3(qx, 0.7, qz + 0.5), new THREE.Vector3(qx, 0.62, qz + 0.8), new THREE.Vector3(qx, 0.7, qz + 1.1), new THREE.Vector3(qx, 0.92, qz + 1.6)]); RP('red')(new THREE.TubeGeometry(c, 16, 0.022, 8).toNonIndexed(), 0, 0, 0); } }
  ixPlant(x0 + 0.6, -4.3); ixPlant(x1 - 0.6, -4.3); prop('sofa_02', x0 + 0.6, 0, -1.4, Math.PI / 2, { solid: [0.42, 0.9] }); prop('modern_coffee_table_01', x0 + 1.7, 0, -1.4, 0, { solid: [0.3, 0.6] }); prop('modern_arm_chair_01', x0 + 1.0, 0, 0.6, 2.6, { solid: [0.4, 0.4] }); prop('marble_bust_01', x1 - 0.5, 1.1, 0.4, -Math.PI / 2, { s: 1.2 }); St.box(0.42, 1.1, 0.42, x1 - 0.5, 0.55, 0.4); for (const q of [-2, 0.8, 3.2]) prop('fancy_picture_frame_01', x0 + 0.03, 2.0, q, Math.PI / 2, { s: 2.2 });
  for (const q of [-2.7, 3.1]) { D(bevelBox(1.5, 0.03, 0.5, 0.008), q, 1.05, -2.6); S.cyl(0.03, 0.03, 1.03, q, 0.52, -2.6); prop('office_notepads', q, 1.07, -2.6, 0, { s: 0.6 }); }        // where you fill in the slips
  // the teller counter across the room, glass above it; a gap on the left leads to the vault
  const cz = 5;
  serviceDesk(0.5, cz, 13, 0.8, { body: 'walnut', top: 'stone', h: 1.15 }); RP('glass').box(13, 1.2, 0.012, 0.5, 1.9, cz, 0, 0); Br.box(13, 0.05, 0.05, 0.5, 2.52, cz); B.box(13.1, 0.28, 0.12, 0.5, 2.7, cz);
  for (let gx = -6; gx <= 7; gx += 1.625) Br.box(0.035, 1.36, 0.04, gx, 1.85, cz);
  St.box(4.6, 1.1, 0.06, 0.5, 3.75, z1 - 0.03); ixSign([shop.name], 4.2, 0.72, '#1b2a3c', '#e8d6a8', 0.5, 3.75, z1 - 0.07); prop('wall_clock', 4.4, 3.4, z1 - 0.03, Math.PI, { s: 2.2 });
  const tellers = [-3, 0.5, 4];
  tellers.forEach((tx, i) => { addRoomPerson(5600 + shop.bi * 5 + i, tx, cz + 0.75, Math.PI, 'teller'); posTill(tx + 0.5, 1.17, cz + 0.1, 0); });
  // customers waiting in the queue
  addRoomPerson(5700 + shop.bi, 0, 0.6, 0, 'customer'); addRoomPerson(5701 + shop.bi, 0.1, -0.5, 0.2, 'customer');
  // the guard by the door, armed
  const guard = addRoomPerson(5800 + shop.bi, 4.2, -3.2, -Math.PI * 0.75, 'guard');
  guard.hp = 140; ixArmGuard(guard);
  // the vault: a round steel door in the back wall behind the counter
  const vx = -7, vz = z1 - 0.15;
  const door = new THREE.Group(); door.position.set(vx, 1.45, vz); ROOM.g.add(door);
  const steel = surfaceFor(new THREE.MeshStandardMaterial({ color: '#9aa0a8', roughness: 0.35, metalness: 0.9 })); ROOM.disp.push(steel); roomLit(steel);
  const disc = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.2], [0.42, 0.2], [0.46, 0.17], [0.95, 0.17], [1.0, 0.14], [1.18, 0.14], [1.25, 0.08], [1.25, -0.15], [0, -0.15]].map((q) => new THREE.Vector2(...q)), 64).rotateX(-Math.PI / 2), steel); disc.position.x = 1.25; door.add(disc); for (let a = 0; a < 20; a++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12).rotateX(Math.PI / 2), steel); b.position.set(1.25 + Math.cos(a * 0.31416) * 1.09, Math.sin(a * 0.31416) * 1.09, -0.16); door.add(b); } const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 10, 40), steel); ring.position.set(1.25, 0, -0.32); door.add(ring);
  for (let a = 0; a < 3; a++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 12).rotateZ(Math.PI / 2), steel); sp.position.set(1.25, 0, -0.32); sp.rotation.z = a * Math.PI / 3; door.add(sp); }
  door.position.x = vx - 1.25;
  ixCyl(1.42, 1.42, 0.12, '#6a7078', vx, 1.45, z1 - 0.02, false, 0.3, 32).rotation.x = Math.PI / 2;
  const vKey = 'vault' + shop.bi, tKey = 'tellers' + shop.bi;
  if (robbedTills.has(vKey)) door.rotation.y = -1.9;
  // rob the tellers (with a weapon out), or hold E at the vault to drill it while the guard shoots at you
  addSpot(0.5, cz - 1.0, () => robbedTills.has(tKey) ? 'Already emptied' : 'Rob the tellers', () => ixRob(tKey, 'teller', 2000, 5000, 3, 'Robbed the bank'), () => ROOM.people.some((q) => q.role === 'teller'));
  addSpot(vx, z1 - 1.3, () => robbedTills.has(vKey) ? 'The vault is empty' : 'Hold E: drill the vault', (s) => {
    if (robbedTills.has(vKey) || ROOM.hold) return;
    ROOM.hold = { label: 'Drilling the vault', x: s.x, z: s.z, t: 0, T: 8, done: () => {
      robbedTills.add(vKey);
      const amt = Math.round(10000 + Math.random() * 10000); addCash(amt); sfx.cash && sfx.cash();
      let a = 0; ROOM.anim.push((d) => { if (a > -1.9) { a = Math.max(-1.9, a - d * 0.9); door.rotation.y = a; } });
      popup(`Cracked the vault +$${amt.toLocaleString()}`, 'good'); ixHeatTo(4);
    } };
    roomPanic(); ROOM.alarm = true; ixHeatTo(3);
    popup('Drilling… keep holding E', 'cop'); sfx.metal && sfx.metal(0.5);
  });
  ROOM.anim.push(() => { if (ROOM.hold && Math.random() < 0.15) sfx.metal && sfx.metal(0.15); });
}

// ---------------------------------------------------------------- clothes shops: racks, mirror, a changing room
function buildClothes(shop) {
  ROOM.kind = 'clothes';
  const { x0, x1, z1 } = ROOM.box;
  const r = mulberry(shop.bi * 23 + 5), P = (a) => a[Math.floor(r() * a.length)], K = P([
    { floor: 'oak', floorC: '#a07a52', wall: '#e2ddd2', trim: '#1c1d20', rack: 'dark', body: 'walnut', table: 'wood', sign: ['#17181a', '#efe8d8'], fit: 'track', ceil: 'plain', pal: ['#1c1d20', '#6d6a63', '#d8d2c4', '#3a4a3e', '#7a5a3a', '#26344a'], cur: '#6a5a48' },
    { floor: 'concrete', floorC: '#9a9894', wall: '#cfc9bf', trim: '#17181a', rack: 'steel', body: 'ply', table: 'ply', sign: ['#efeae0', '#17181a'], fit: 'track', ceil: 'open', ceiling: '#26282a', H: 3.8, pal: ['#17181a', '#8a8780', '#e0dcd2', '#5a2a26', '#2f3f52', '#a58a5e'], cur: '#3a3d40' },
    { floor: 'marble', floorC: '#cfc7ba', wall: '#3a2c2a', trim: '#b8924a', rack: 'brass', body: 'walnut', table: 'stone', sign: ['#1a1210', '#d9b878'], fit: 'track', ceil: 'plain', lights: '#ffe8cc', pal: ['#141414', '#5a1c24', '#e6dfd2', '#1f2a3a', '#7a6248', '#3a2a3a'], cur: '#5a1c24' },
  ]);
  roomShell(shop.bi, K.floorC, K.wall, { ...K, lights: K.lights || '#fff6ea' });
  const R0 = RP(K.rack), D = RP('dark'), S = RP('steel'), pal = K.pal, TOPS = ['m011', 'm019', 'f018', 'f006', 'm014', 'f012'];
  // rails of clothes: real shirts, jackets and trousers on hangers, a few of each
  const racks = [[-4.9, -1.5], [-4.9, 1.7], [-1.9, -1.5], [-1.9, 1.7]];
  racks.forEach(([rx, rz], ri) => {
    R0.cyl(0.014, 0.014, 2.1, rx, 1.5, rz, Math.PI / 2); for (const e of [-1.05, 1.05]) { for (const q of [-0.22, 0.22]) R0(new THREE.CylinderGeometry(0.012, 0.012, 1.53, 8).toNonIndexed(), rx + q / 2, 0.75, rz + e, 0, 0, -Math.sign(q) * -0.145); R0.box(0.5, 0.02, 0.03, rx, 0.06, rz + e); } R0.cyl(0.01, 0.01, 2.1, rx, 0.16, rz, Math.PI / 2);
    ROOM.solids.push({ x0: rx - 0.3, x1: rx + 0.3, z0: rz - 1.15, z1: rz + 1.15 }); ROOM.shelves.push({ x0: rx - 0.3, x1: rx + 0.3, z0: rz - 1.15, z1: rz + 1.15 });
    const legs = ri === 1 || (ri === 2 && r() < 0.4); let z = rz - 0.95; for (let k = 0; k < 4; k++) { const n = 4 + Math.floor(r() * 2), at = []; for (let i = 0; i < n && z < rz + 0.97; i++, z += legs ? 0.075 : 0.095) at.push({ x: rx, y: 1.5, z, yaw: (r() - 0.5) * 0.16, flat: legs ? 0.3 : 0.34 }); hangWear(legs ? P(['m014', 'f006', 'm011']) : TOPS[(ri * 2 + k + shop.bi) % 6], legs ? 'legs' : 'top', k === 2 && !legs ? 'own' : pal[(ri + k * 2) % 6], at); z += 0.05; }
    // a quick grab off the rack: the clerk might see
    addSpot(rx + 0.6, rz, 'Grab something off the rack', () => {
      const items = [['Designer jacket', 80, 260], ['Sneakers', 60, 220], ['Jeans', 30, 90], ['Hoodie', 40, 120]];
      const it = items[Math.floor(Math.random() * items.length)];
      if (!takeItem(it[0], Math.round(it[1] + Math.random() * (it[2] - it[1])))) return;
      const c = ROOM.people.find((q) => q.role === 'cashier' && !q.dead && !q.cower);
      if (c && Math.random() < 0.45) { say(c, pick(Math.random, ['Hey! You have to pay for that!', 'Security!', "I'm calling the police!"]), false); roomCrime(); }
    });
  });
  // mannequins in the window, dressed
  D.box(3.6, 0.14, 1.0, -4.2, 0.07, -4.35); D.box(2.8, 0.14, 1.0, 4.4, 0.07, -4.35); [['m011', -5.2, 0.2], ['f018', -4.2, -0.1], ['m019', -3.2, -0.3], ['f006', 3.8, 0.3], ['m014', 5.0, -0.2]].forEach(([id, mx, a], i) => mannequin(id, mx, 0.14, -4.35, Math.PI + a, i % 2 ? 'own' : pal[(i + 1) % 6], i % 3 ? null : pal[(i + 3) % 6]));
  // tables of folded things, a wall of shoes, bags and hats
  for (const [tx, tz] of [[1.9, -1.7], [1.9, 0.9]]) { const y = shopTable(tx, tz, 1.7, 0.95, K.table, 0.8); ROOM.shelves.pop(); for (let i = 0; i < 8; i++) foldedStack(tx - 0.63 + (i % 4) * 0.42, y, tz + (i < 4 ? -0.22 : 0.22), i < 4 ? Math.PI : 0, r, pal[(i * 5 + (tz > 0 ? 2 : 0)) % 6], 3 + Math.floor(r() * 5)); for (let i = 0; i < 6; i++) foldedStack(tx - 0.6 + (i % 3) * 0.6, 0.255, tz + (i < 3 ? -0.2 : 0.2), 0, r, pal[(i * 3 + 1) % 6], 5); }
  for (let lvl = 0; lvl < 4; lvl++) { RP(K.table).box(0.3, 0.025, 5, x0 + 0.16, 0.5 + lvl * 0.45, 0.5); RP('ledw').box(0.01, 0.008, 4.9, x0 + 0.02, 0.475 + lvl * 0.45, 0.5, 0, 0); if (lvl === 3) { for (let i = 0; i < 6; i++) prop(i % 3 === 2 ? 'vintage_suitcase' : 'fishermans_hat', x0 + 0.17, 1.865, -1.5 + i * 0.8, Math.PI / 2, i % 3 === 2 ? { w: 0.55 } : { s: 0.9 }); continue; } for (let i = 0; i < 12; i++) shoe(x0 + 0.17, 0.513 + lvl * 0.45, -1.75 + i * 0.4, Math.PI / 2 + 0.25, pal[(i + lvl * 2) % 6], lvl); }
  ROOM.solids.push({ x0, x1: x0 + 0.4, z0: -2.1, z1: 3.1 }); rmLamp(x0 + 0.9, 1.6, 0.5, '#ffe2bc', 3, true);
  // a tall mirror, a sofa to wait on, and the changing rooms at the back
  prop('ornate_mirror_01', -1.7, 0.12, z1 - 0.05, Math.PI, { h: 2.0 }); prop('Sofa_01', 0.4, 0, z1 - 0.5, Math.PI, { solid: [0.8, 0.36] }); prop('throw_pillows_01', 0.4, 0.42, z1 - 0.55, Math.PI, { s: 0.7 });
  const cloth = fabric(K.cur); cloth.side = THREE.DoubleSide;
  for (const bx of [-5.6, -4.0]) { for (const e of [-0.75, 0.75]) { D(bevelBox(0.05, 2.3, 1.6, 0.008), bx + e, 1.15, z1 - 0.8); ROOM.solids.push({ x0: bx + e - 0.04, x1: bx + e + 0.04, z0: z1 - 1.6, z1 }); } R0.cyl(0.012, 0.012, 1.5, bx, 2.12, z1 - 1.55, 0, Math.PI / 2); const cg = new THREE.PlaneGeometry(1.05, 2.0, 60, 6), q = cg.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 38) * 0.035 * (1 - 0.25 * (q.getY(i) + 1) / 2) + Math.sin(q.getX(i) * 11) * 0.02); cg.computeVertexNormals(); const cur = roomAdd(cg, cloth, bx + 0.18, 1.1, z1 - 1.55); cur.rotation.y = Math.PI; cur.castShadow = cur.receiveShadow = true; }
  D.box(2.3, 0.4, 0.03, -4.8, 2.62, z1 - 0.02); ixSign(['Fitting rooms'], 2.2, 0.32, K.sign[0], K.sign[1], -4.8, 2.62, z1 - 0.04);
  addSpot(-4.8, z1 - 2.0, 'Changing room: new look $50', () => {
    if (!ixPay(50)) return;
    openWardrobe({ fromGame: true });
  }, () => state === 'play');
  // the till
  const c = { x: 4.6, z: z1 - 1.6 };
  serviceDesk(c.x, c.z, 3, 0.76, { body: K.body, top: K.table === 'stone' ? 'stone' : 'stone', led: true }); posTill(c.x + 0.6, 1.02, c.z); prop('round_spectacles', c.x - 0.4, 1.02, c.z - 0.1, 2.6); prop('ceramic_vase_01', c.x - 1.1, 1.02, c.z, 0, { s: 0.8 }); D(bevelBox(3.1, 0.66, 0.04, 0.008), c.x, 2.5, z1 - 0.03); ixSign([shop.name], 3.0, 0.58, K.sign[0], K.sign[1], c.x, 2.5, z1 - 0.055); prop('fancy_picture_frame_01', x1 - 0.03, 1.6, -0.4, -Math.PI / 2, { s: 2 }); prop('ceramic_vase_02', x1 - 0.4, 0, -2.6, 0, { s: 2, solid: [0.25, 0.25] });
  ROOM.solids.push({ x0: c.x + 1.45, x1: x1, z0: c.z - 0.2, z1: c.z + 0.2 });
  addRoomPerson(5900 + shop.bi, c.x, c.z + 0.8, Math.PI, 'cashier');
  addRoomPerson(5910 + shop.bi, -3.4, 0.2, Math.PI / 2, 'customer');
  ixPlant(x1 - 0.5, -4.3);
  addSpot(c.x + 0.7, c.z - 0.95, () => robbedTills.has(shop.bi) ? 'Already emptied' : 'Rob the till', () => ixRob(shop.bi, 'cashier', 300, 900, 2, 'Robbed the shop'), () => !!ixWorker('cashier'));
}

// ---------------------------------------------------------------- casinos: slots, roulette, blackjack, the cashier's cage
function buildCasino(shop) {
  ROOM.kind = 'casino';
  ROOM.box = { x0: -10, x1: 10, z0: -5, z1: 10 };
  const { x0, x1, z1 } = ROOM.box;
  roomShell(shop.bi, '#6a1a26', '#5a2626', { floor: 'carpet', power: 1.5, H: 4.2, lights: '#ffce8c', fit: 'down', ceiling: '#241416', dark: true, dado: 'panel', dadoCol: '#3a2014', dadoH: 1.2 });
  const Br = RP('brass'), B = RP('walnut'), D = RP('dark'), S = RP('steel'); for (const q of [[-4.5, 1], [0.5, 4.5], [5, 0]]) { prop('Chandelier_02', q[0], 3.3, q[1], 0, { s: 1.1 }); rmLamp(q[0], 3.2, q[1], '#ffcf90', 9, true); } for (const q of [-4.4, 9.4]) for (const w of [-9.4, 9.4]) if (!(q > 0 && w > 0)) ixPlant(w, q);
  // gold trim and a sign
  roomAdd(new THREE.BoxGeometry(x1 - x0, 0.08, 0.05), ixGlowMat('#e8c05a'), 0, 3.6, z1 - 0.04);
  ixSign([shop.name], 5, 0.9, '#140808', '#ffd24a', 0, 2.8, z1 - 0.03);
  // slot machines down the left wall, screens that spin
  const screens = [];
  for (let i = 0; i < 9; i++) {
    const z = -2.6 + i * 1.25, x = x0 + 0.55;
    // the cabinet: a curved black body, a chrome edge, a lit screen and top box, buttons, a padded stool
    D(bevelBox(0.7, 0.72, 0.74, 0.03), x, 0.36, z); D(bevelBox(0.55, 0.75, 0.74, 0.05), x - 0.08, 1.1, z); D(bevelBox(0.5, 0.52, 0.74, 0.06), x - 0.12, 1.76, z); RP('black')(bevelBox(0.32, 0.05, 0.7, 0.012), x + 0.24, 0.76, z, 0, 0, -0.22); for (let b = 0; b < 5; b++) RP(b === 4 ? 'red' : 'white').cyl(0.022, 0.024, 0.02, x + 0.27, 0.79, z - 0.22 + b * 0.11); for (const e of [-0.375, 0.375]) { Br.box(0.6, 0.012, 0.012, x - 0.06, 0.74, z + e); RP(['neon0', 'neon1', 'neon2'][i % 3]).box(0.012, 1.1, 0.012, x + 0.16, 1.45, z + e, 0, 0); }
    const m = new THREE.MeshBasicMaterial({ map: slotPic(), color: '#ffffff', toneMapped: false }); ROOM.disp.push(m); screens.push(m); const face = roomAdd(new THREE.PlaneGeometry(0.62, 0.46), m, x + 0.2, 1.14, z); face.rotation.y = Math.PI / 2; face.userData.sign = true; const topP = roomAdd(new THREE.PlaneGeometry(0.62, 0.36), rmTopper(i + shop.bi), x + 0.135, 1.78, z); topP.rotation.y = Math.PI / 2; topP.userData.sign = true; ROOM.solids.push({ x0: x - 0.4, x1: x + 0.4, z0: z - 0.45, z1: z + 0.45 });
    prop('metal_stool_02', x + 0.95, 0, z, 0, { h: 0.62 });
    addSpot(x + 1.05, z, 'Play slots $10', () => {
      if (!ixPay(10)) return;
      const sym = ['cherry', 'lemon', 'bell', 'star', '7'], roll = Math.random();
      let win = 0, reels;
      if (roll < 0.01) { win = 1000; reels = ['7', '7', '7']; }
      else if (roll < 0.06) { win = 100; reels = ['star', 'star', 'star']; }
      else if (roll < 0.28) { win = 20 + Math.round(Math.random() * 2) * 10; const s = sym[Math.floor(Math.random() * 3)]; reels = [s, s, sym[Math.floor(Math.random() * 5)]]; }
      else { do reels = [0, 0, 0].map(() => sym[Math.floor(Math.random() * 5)]); while (reels[0] === reels[1] && reels[1] === reels[2]); }
      m.userData.spin = 1.2;
      if (win) { addCash(win); sfx.cash && sfx.cash(); popup(`${reels.join(' / ')} · won $${win}`, 'good'); } else popup(`${reels.join(' / ')} · no luck`);
    });
  }
  let t = 0;
  ROOM.anim.push((d) => { t += d; screens.forEach((m, i) => { const sp = m.userData.spin > 0; if (sp) m.userData.spin -= d; if (sp) { m.map.offset.y = (t * 5 + i * 0.37) % 1; m.userData.was = true; } else if (m.userData.was) { m.userData.was = false; m.map.offset.y = Math.floor(Math.random() * 5) / 5; } m.color.setScalar(sp ? 1.25 : 0.92 + 0.12 * Math.sin(t * 2 + i)); }); });
  // the roulette table and wheel, a dealer
  const rx = 0.5, rz = 1.0;
  B(bevelBox(2.6, 0.62, 1.1, 0.05), rx, 0.45, rz); B(bevelBox(3.2, 0.09, 1.7, 0.04), rx, 0.84, rz); const felt = roomAdd(new THREE.PlaneGeometry(2.96, 1.46).rotateX(-Math.PI / 2), feltMat(), rx, 0.892, rz); felt.userData.sign = true; felt.receiveShadow = true; ROOM.solids.push({ x0: rx - 1.6, x1: rx + 1.6, z0: rz - 0.85, z1: rz + 0.85 }); { const st = stock(), cc = ['#8a1620', '#1c1d20', '#1f4a7a', '#e0dccf', '#2a6a3e']; for (let q = 0; q < 16; q++) { const n = 2 + (q * 7) % 9; for (let u = 0; u < n; u++) RP(cc[q % 5]).cyl(0.02, 0.02, 0.0036, rx - 1.3 + (q % 8) * 0.17 + (q > 7 ? 0.06 : 0), 0.896 + u * 0.0042, rz + (q > 7 ? 0.35 : -0.3) + (q % 3) * 0.05, 0, 0, 18); } void st; }
  const wheel = roomAdd(new THREE.LatheGeometry([[0, 0.05], [0.05, 0.05], [0.06, 0.02], [0.24, 0], [0.3, 0.02], [0.4, 0.06], [0.45, 0.07], [0.46, 0.03], [0.46, 0]].map((q) => new THREE.Vector2(...q)), 48), roomMat('#4a2414', 0, { rough: 0.22 }), rx + 1.0, 0.9, rz); { const pk = rmParts(roomMat('#141414', 0, { rough: 0.3 })), hold = ROOM.g; void pk; for (let q = 0; q < 37; q++) { const a = q / 37 * TAU, seg = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.06), roomMat(q === 0 ? '#1f6a38' : q % 2 ? '#a01a20' : '#121214', 0, { rough: 0.35 })); seg.position.set(Math.sin(a) * 0.3, 0.022, Math.cos(a) * 0.3); seg.rotation.y = a; wheel.add(seg); ROOM.disp.push(seg.geometry); } void hold; }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 8, 48).rotateX(Math.PI / 2), rmSteel('#c49a4a', 0.25)); ring.position.y = 0.065; wheel.add(ring); ROOM.disp.push(ring.geometry);
  let wheelV = 0.6; ROOM.anim.push((d) => { wheel.rotation.y += d * wheelV; wheelV = Math.max(0.6, wheelV - d * 1.5); });
  addRoomPerson(6000 + shop.bi, rx, rz + 1.25, Math.PI, 'dealer');
  addRoomPerson(6001 + shop.bi, rx - 1.0, rz - 1.15, 0, 'gambler'); addRoomPerson(6002 + shop.bi, rx + 0.3, rz - 1.2, 0.2, 'gambler', 'Idle_Talking_Loop');
  const roulette = (bet, label, odds, mult) => () => {
    if (!ixPay(bet)) return;
    wheelV = 12;
    const n = Math.floor(Math.random() * 37), red = n > 0 && [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].includes(n);
    const won = label === 'red' ? red : n === 17;
    setTimeout(() => {
      if (!FOOT.store) return;
      if (won) { addCash(bet * mult); sfx.cash && sfx.cash(); popup(`${n} ${red ? 'red' : n ? 'black' : 'green'} · won $${(bet * mult).toLocaleString()}`, 'good'); }
      else popup(`${n} ${red ? 'red' : n ? 'black' : 'green'} · lost $${bet}`);
    }, 1500);
    void odds;
  };
  addSpot(rx - 0.6, rz - 1.25, 'Roulette: $100 on red', roulette(100, 'red', 18 / 37, 2), ixServing('dealer'));
  addSpot(rx + 1.4, rz - 1.25, 'Roulette: $50 on 17', roulette(50, '17', 1 / 37, 36), ixServing('dealer'));
  // blackjack: a half-round table, the dealer and two players sitting
  const bx = 5.2, bz = 4.4;
  B(new THREE.CylinderGeometry(1.32, 1.28, 0.09, 56).toNonIndexed(), bx, 0.8, bz); const bf = roomAdd(new THREE.CircleGeometry(1.2, 56).rotateX(-Math.PI / 2), feltMat(true), bx, 0.847, bz); bf.receiveShadow = true; B(latheG([[0, 0], [0.5, 0], [0.5, 0.05], [0.3, 0.1], [0.2, 0.3], [0.24, 0.76], [0, 0.76]], 30), bx, 0, bz); for (let q = 0; q < 12; q++) RP(['#8a1620', '#1c1d20', '#e0dccf'][q % 3]).cyl(0.02, 0.02, 0.03, bx - 0.35 + q * 0.06, 0.862, bz + 0.5); for (let q = 0; q < 6; q++) RP('white').box(0.063, 0.0012, 0.088, bx - 0.5 + (q % 3) * 0.075 + (q > 2 ? 0.75 : 0), 0.849 + (q % 3) * 0.0012, bz - 0.4, 0.2 * (q % 3), 0);
  ROOM.solids.push({ x0: bx - 1.25, x1: bx + 1.25, z0: bz - 1.0, z1: bz + 1.0 });
  addRoomPerson(6003 + shop.bi, bx, bz + 1.5, Math.PI, 'dealer');
  for (const [sx, yaw] of [[-1.0, 0.4], [1.0, -0.4]]) { prop('metal_stool_02', bx + sx, 0, bz - 1.45, 0, { h: 0.47 }); addRoomPerson(6010 + shop.bi + sx * 3, bx + sx, bz - 1.45, yaw, 'gambler', 'Sitting_Idle_Loop'); }
  addSpot(bx, bz - 1.6, 'Blackjack: $50 hand', () => {
    if (!ixPay(50)) return;
    const you = 15 + Math.floor(Math.random() * 8), dealer = 16 + Math.floor(Math.random() * 7);
    if (you === 21 && Math.random() < 0.3) { addCash(125); sfx.cash && sfx.cash(); popup('Blackjack! +$125', 'good'); }
    else if (you > 21) popup(`Bust (${you}) · lost $50`);
    else if (dealer > 21 || you > dealer) { addCash(100); sfx.cash && sfx.cash(); popup(`${you} beats ${dealer > 21 ? 'a dealer bust' : dealer} · won $100`, 'good'); }
    else if (you === dealer) { addCash(50); popup(`Push (${you}) · money back`); }
    else popup(`${you} against ${dealer} · lost $50`);
  }, ixServing('dealer'));
  // the cashier's cage on the right: bars, a window, the cashier; and a guard
  const gx = x1 - 1.6, gz = 7.2;
  serviceDesk(gx, gz - 1.5, 3.2, 0.5, { body: 'walnut', top: 'stone', h: 1.1 }); posTill(gx + 0.7, 1.12, gz - 1.45, 0);
  ROOM.solids.push({ x0: gx - 1.6, x1: x1, z0: gz - 1.75, z1: z1 });
  for (let i = 0; i <= 12; i++) Br.cyl(0.012, 0.012, 2.1, gx - 1.55 + i * 0.26, 2.15, gz - 1.5);
  ixSign(['Cashier'], 1.6, 0.3, '#140808', '#ffd24a', gx, 3.35, gz - 1.52);
  addRoomPerson(6020 + shop.bi, gx, gz - 0.7, Math.PI, 'cashier');
  const guard = addRoomPerson(6030 + shop.bi, -3.5, -3.6, Math.PI * 0.8, 'guard'); guard.hp = 140; ixArmGuard(guard);
  addSpot(gx - 0.4, gz - 2.3, () => robbedTills.has('cage' + shop.bi) ? 'Already emptied' : 'Rob the cashier', () => ixRob('cage' + shop.bi, 'cashier', 5000, 12000, 3, "Robbed the casino's cage"), () => !!ixWorker('cashier'));
  // a few people wandering the floor
  addRoomPerson(6040 + shop.bi, -5.6, 5.5, 1.2, 'gambler', 'Idle_Talking_Loop');
  addRoomPerson(6041 + shop.bi, -5.0, 6.0, -2.0, 'gambler');
}

const P0 = (r, a) => a[Math.floor(r() * a.length)];
Object.assign(RP_MATS, { neon0: () => rmGlow('#ff3d7f', composer ? 2.2 : 1), neon1: () => rmGlow('#3de0ff', composer ? 2.0 : 1), neon2: () => rmGlow('#a64dff', composer ? 2.4 : 1), beer: () => { const m = roomMat('#b8741a', 0, { rough: 0.15 }); m.emissive.set('#3a1c04'); m.emissiveIntensity = 1; return m; } });
// the reels: a strip of five drawn symbols (icons.js) in three columns
function slotPic() {
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 640; const g = cv.getContext('2d'); g.fillStyle = '#f2ead6'; g.fillRect(0, 0, 384, 640);
  for (let c = 0; c < 3; c++) { const s = g.createLinearGradient(c * 128, 0, c * 128 + 128, 0); s.addColorStop(0, 'rgba(60,40,20,.55)'); s.addColorStop(0.12, 'rgba(60,40,20,0)'); s.addColorStop(0.88, 'rgba(60,40,20,0)'); s.addColorStop(1, 'rgba(60,40,20,.55)');
    for (let k = 0; k < 5; k++) { const n = (k * 2 + c * 3) % 5, x = c * 128 + 64, y = k * 128 + 64; g.save(); g.translate(x, y); g.lineWidth = 5; g.lineJoin = 'round';
      if (n === 0) { g.strokeStyle = '#2f5a2a'; g.beginPath(); g.moveTo(-18, 14); g.quadraticCurveTo(-4, -30, 22, -36); g.moveTo(20, 16); g.quadraticCurveTo(20, -14, 22, -36); g.stroke(); for (const [a, b] of [[-20, 20], [20, 24]]) { const q = g.createRadialGradient(a - 6, b - 7, 2, a, b, 19); q.addColorStop(0, '#ff8a80'); q.addColorStop(0.3, '#c4161e'); q.addColorStop(1, '#5a060c'); g.fillStyle = q; g.beginPath(); g.arc(a, b, 19, 0, 7); g.fill(); } }
      if (n === 1) { const q = g.createRadialGradient(-10, -12, 3, 0, 0, 42); q.addColorStop(0, '#fff6a8'); q.addColorStop(1, '#d9a010'); g.fillStyle = q; g.rotate(-0.5); g.beginPath(); g.ellipse(0, 0, 40, 27, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(40, 0, 8, 6, 0, 0, 7); g.fill(); }
      if (n === 2) { const q = g.createLinearGradient(-34, 0, 34, 0); q.addColorStop(0, '#8a5a08'); q.addColorStop(0.4, '#ffe08a'); q.addColorStop(1, '#8a5a08'); g.fillStyle = q; g.beginPath(); g.moveTo(-36, 26); g.quadraticCurveTo(-24, 14, -22, -8); g.quadraticCurveTo(-18, -36, 0, -38); g.quadraticCurveTo(18, -36, 22, -8); g.quadraticCurveTo(24, 14, 36, 26); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 32, 9, 0, 7); g.fill(); }
      if (n === 3) { g.fillStyle = '#c99a1e'; g.beginPath(); for (let a = 0; a < 10; a++) { const R = a % 2 ? 18 : 42, t = a * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(t) * R, Math.sin(t) * R); } g.closePath(); g.fill(); g.strokeStyle = '#7a5406'; g.stroke(); }
      if (n === 4) { g.font = '900 92px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#a5121c'; g.fillText('7', 0, 4); g.strokeStyle = '#4a060a'; g.lineWidth = 3; g.strokeText('7', 0, 4); } g.restore(); }
    g.fillStyle = s; g.fillRect(c * 128, 0, 128, 640); }
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 0.36); t.offset.y = Math.floor(Math.random() * 5) / 5; ROOM.disp.push(t); return t;
}
const SLOT_NAMES = ['Gold Rush', 'Lucky Mesa', 'Night Bloom', 'High Desert', 'Red Comet'];
function rmTopper(k) { const cv = document.createElement('canvas'); cv.width = 320; cv.height = 186; const g = cv.getContext('2d'), P = [['#5a1408', '#e8a030'], ['#0c2a4a', '#5ac0e0'], ['#3a0c40', '#e070b0'], ['#4a2408', '#f0b050'], ['#3a0408', '#ff6040']][k % 5], s = g.createRadialGradient(160, 100, 10, 160, 100, 190); s.addColorStop(0, P[1]); s.addColorStop(1, P[0]); g.fillStyle = s; g.fillRect(0, 0, 320, 186); g.globalAlpha = 0.25; g.fillStyle = '#fff'; for (let i = 0; i < 16; i++) { g.save(); g.translate(160, 100); g.rotate(i * TAU / 16); g.beginPath(); g.moveTo(0, 0); g.lineTo(260, -16); g.lineTo(260, 16); g.fill(); g.restore(); } g.globalAlpha = 1; g.font = '900 50px Georgia, serif'; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = P[0]; g.fillStyle = '#fff4d8'; g.strokeText(SLOT_NAMES[k % 5], 160, 112, 296); g.fillText(SLOT_NAMES[k % 5], 160, 112, 296); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; ROOM.disp.push(t); const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); ROOM.disp.push(m); return m; }
// green baize with the layout printed on it
function feltMat(plain) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = '#1c5434'; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},.035)`; g.fillRect(Math.random() * 1024, Math.random() * 512, 3, 2); }
  g.strokeStyle = '#e8e0c8'; g.fillStyle = '#e8e0c8'; g.lineWidth = 3; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (plain) { g.font = 'italic 600 34px Georgia, serif'; g.fillText('Blackjack pays 3 to 2', 512, 200); g.font = '500 20px Georgia, serif'; g.fillText('Dealer stands on all 17s', 512, 246); }
  else { const red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]; g.font = '700 26px Georgia, serif'; for (let n = 1; n <= 36; n++) { const c = Math.floor((n - 1) / 3), q = (n - 1) % 3, x = 80 + c * 48, y = 330 - q * 72; g.strokeRect(x, y, 48, 72); g.fillStyle = red.includes(n) ? '#a01a20' : '#121214'; g.beginPath(); g.ellipse(x + 24, y + 36, 18, 25, 0, 0, 7); g.fill(); g.fillStyle = '#f2ecd8'; g.save(); g.translate(x + 24, y + 37); g.fillText(n, 0, 0); g.restore(); } ['1st 12', '2nd 12', '3rd 12'].forEach((t, i) => { g.strokeRect(80 + i * 192, 402, 192, 40); g.fillText(t, 176 + i * 192, 423); }); g.strokeRect(32, 186, 48, 216); g.fillText('0', 56, 294); }
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; ROOM.disp.push(t); const m = roomLit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); ROOM.disp.push(m); return m;
}
// a shoe: trainers, boots or flat shoes, drawn round a last
function shoe(x, y, z, yaw, col, kind = 0) {
  const G = SHOE_GEO[kind] || (SHOE_GEO[kind] = shoeGeo(kind)); RP(col)(G[0].clone(), x, y, z, yaw); RP(kind === 1 ? '#2a1c12' : 'white')(G[1].clone(), x, y, z, yaw);
}
const SHOE_GEO = {};
function shoeGeo(kind) {
  const L = 0.28, up = kind === 1 ? 0.15 : kind === 2 ? 0.06 : 0.085, sec = (t) => { const w = 0.036 + 0.014 * Math.sin(Math.min(1, t * 1.25) * 2.6) - (t > 0.9 ? (t - 0.9) * 0.16 : 0) + (t < 0.06 ? -0.008 : 0), h = t < 0.34 ? up : up + (0.042 - up) * Math.min(1, (t - 0.34) / 0.42) - (t > 0.9 ? (t - 0.9) * 0.18 : 0); return [w, h]; };
  const build = (f, rings, seg) => { const P = [], at = (i, j) => f(i / rings, j / seg); for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); P.push(...a, ...b, ...c, ...a, ...c, ...d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); weldNormals(g); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; };
  const upper = build((t, a) => { const [w, h] = sec(t), q = a * Math.PI, e = t <= 0 || t >= 1 ? 0.35 : 1; return [Math.cos(q) * w * e * (1 - 0.35 * Math.sin(q) ** 4), 0.018 + Math.pow(Math.sin(q), 0.75) * (h - 0.018) * (t >= 1 ? 0.5 : 1), (t - 0.45) * L]; }, 18, 12);
  const sole = build((t, a) => { const [w] = sec(t), q = a * TAU, e = t <= 0 || t >= 1 ? 0.4 : 1, c = Math.cos(q), s = Math.sin(q); return [Math.sign(c) * Math.min(1, Math.abs(c) * 1.5) * (w + 0.005) * e, (Math.sign(s) * Math.min(1, Math.abs(s) * 1.5) * 0.5 + 0.5) * (kind === 2 ? 0.012 : 0.026) + (t > 0.85 ? (t - 0.85) * 0.05 : 0), (t - 0.45) * (L + 0.008)]; }, 18, 12); return [upper, sole];
}
const INTERIORS = { eatery: buildEatery, bar: buildBar, bank: buildBank, clothes: buildClothes, casino: buildCasino };
