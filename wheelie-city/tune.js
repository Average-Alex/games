'use strict';
// Wheelie City — doing up your cars. Only at your home base, on the lift, and only the cars you keep: the ones in the garage
// (base.js) and the ones you've bought (economy.js). What's fitted is saved with the car (c.tune, and c.parts: what's paid for).
//   TUNE_SLOTS: every part, its price and what it does. tuneClean() checks what was saved or sent by another player.
//   tunePerf(): top speed and pull with the parts on; brakes, grip and armour are read as you drive (drive.js).
//   tuneLook() and tuneDress(): how it looks. Finish, stripes, tint and rims are in the car's own shader (cars.js);
//   spoilers and the glow under it are added to the car.
const TUNE_SLOTS = {
  engine: { name: 'Engine', o: [['Standard'], ['Stage 1: intake and exhaust', 4000, { acc: 1.1, top: 1.04 }], ['Stage 2: cams and map', 9500, { acc: 1.22, top: 1.09 }], ['Stage 3: built motor', 21000, { acc: 1.38, top: 1.16 }]] },
  turbo: { name: 'Turbo', o: [['None'], ['Street turbo', 7000, { acc: 1.1, top: 1.03 }], ['Twin turbo', 16000, { acc: 1.2, top: 1.07 }]] },
  brakes: { name: 'Brakes', o: [['Standard'], ['Street discs', 2200, { stop: 1.25 }], ['Race carbon', 7500, { stop: 1.55 }]] },
  tyres: { name: 'Tyres', o: [['Standard'], ['Sport', 1800, { grip: 1.2 }], ['Semi-slick', 5200, { grip: 1.42 }]] },
  armour: { name: 'Armour', o: [['None'], ['Light plating', 6000, { armour: 0.3 }], ['Reinforced', 14000, { armour: 0.5 }], ['Full armour', 32000, { armour: 0.7, acc: 0.95 }]] },
  paint: { name: 'Paint', col: 1, price: 400, each: 1 },
  finish: { name: 'Paint finish', o: [['Factory gloss'], ['Matte', 1500], ['Satin', 1500], ['Metallic', 1800], ['Chrome', 9000], ['Pearl', 4500]] },
  stripe: { name: 'Racing stripes', o: [['None'], ['White', 700], ['Black', 700], ['Gold', 900]] },
  tint: { name: 'Window tint', o: [['Standard'], ['Clear', 200], ['Dark', 500], ['Limo black', 900]] },
  rim: { name: 'Rim colour', col: 1, price: 600 },
  wheels: { name: 'Wheels', o: [['Standard'], ['Bigger rims', 2400], ['Deep and wide', 3200], ['Tall off-road', 3600]] },
  ride: { name: 'Ride height', o: [['Standard'], ['Lowered', 1200, { grip: 1.06 }], ['Slammed', 2200, { grip: 1.08 }], ['Lifted', 2600]] },
  wing: { name: 'Spoiler', o: [['None'], ['Ducktail', 1100], ['Big wing', 3400, { grip: 1.08 }]] },
  glow: { name: 'Underglow', col: 1, price: 900 },
};
const TUNE_LIFT = [0, -0.045, -0.085, 0.15], TUNE_WHEEL = [[1, 1, 0], [1.09, 1.05, 0.005], [1.05, 1.32, 0.03], [1.24, 1.28, 0.02]], TUNE_LIVERY = /^(police|ambulance|taxi|citybus|schoolbus|firetruck)/;
const TUNE_GLOWS = ['#ff2d95', '#19e6ff', '#8a4dff', '#28ff9a', '#ff3b30', '#ff9a1a', '#ffe14a', '#2f6bff', '#ffffff'], TUNE_RIMS = ['#e8e9ea', '#8d9298', '#101113', '#c9a24a', '#8a4b2a', '#c8102e', '#1f4fa8', '#ff3d9a', '#2affd0', '#a8e01e'];
// (the service vehicles' paint is in their picture, and the police stay the police)
const tuneLivery = (m) => TUNE_LIVERY.test(m) || !!(CARS.ok && CARS.H.models[m].sheet === 'trucks');
const tuneNoWing = (m) => m === 'saba' || !!(CARS.ok && CARS.H.models[m].sheet === 'trucks');          // (it came with one)
const tuneSame = (c, hex) => (tuneBought(c) ? c.color === hex : tunePaint(hex).every((v, i) => Math.abs(v - c.a[i]) < 0.004));
const _hex6 = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
function tuneClean(t) {
  const r = {}; if (!t || typeof t !== 'object') return r;
  for (const [k, s] of Object.entries(TUNE_SLOTS)) { const v = t[k]; if (k === 'paint') continue; if (s.col ? _hex6(v) : Number.isInteger(v) && v > 0 && v < s.o.length) r[k] = v; } return r;
}
const tuneParts = (L) => (Array.isArray(L) ? [...new Set(L.filter((id) => typeof id === 'string' && /^[a-z]+\d?$/.test(id) && TUNE_SLOTS[id.replace(/\d$/, '')]))].slice(0, 60) : []);
for (const c of OWNED.cars) { c.tune = tuneClean(c.tune); c.parts = tuneParts(c.parts); }
const tuneHas = (t, f, d = 1) => { let v = d; for (const k in t) { const s = TUNE_SLOTS[k], o = s && s.o && s.o[t[k]]; if (o && o[2] && o[2][f] !== undefined) v = f === 'armour' ? o[2][f] : v * o[2][f]; } return v; };
function tunePerf(model, type, t) { const b = /^police/.test(model) ? { top: 50, acc: 7 } : CAR_PERF[type] || { top: 42, acc: 6.5 }; return { top: Math.min(Math.max(b.top, 105), b.top * tuneHas(t, 'top')), acc: b.acc * tuneHas(t, 'acc') }; }
const tuneWorth = (c) => (c.parts || []).reduce((n, id) => { const s = TUNE_SLOTS[id.replace(/\d$/, '')], i = +(id.match(/\d$/) || [0])[0]; return n + (s.o ? (s.o[i] || [0, 0])[1] || 0 : s.price); }, 0);
// the colour you pick, as paint (never quite as loud or as white as a screen can show), and back. (carLook makes the traffic's
// colours deeper than the swatch: what you choose yourself should be what you get)
function tunePaint(hex) { const c = new THREE.Color(hex), l = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, m = 0.72 / Math.max(0.72, c.r, c.g, c.b); return [c.r, c.g, c.b].map((v) => (v + (l - v) * 0.05) * m); }
const tuneHex = (a) => '#' + new THREE.Color(a[0], a[1], a[2]).getHex().toString(16).padStart(6, '0');
// armour takes its share of whatever hit the car since the last step (deep water it can't help with)
function tuneArmour(u, D) { const k = u.tune ? tuneHas(u.tune, 'armour', 0) : 0, lost = (u.hpSeen ?? D.hp) - D.hp; if (k && lost > 0 && D.hp !== 0) D.hp += lost * k; u.hpSeen = D.hp; }

// ---------------------------------------------------------------- how it looks
const _tnA = [0, 0, 0, 0], _tnB = new THREE.Matrix4();
function tuneLook(look, t) {
  t = t || {}; const w = TUNE_WHEEL[t.wheels || 0], r = look.M.r, rc = t.rim && new THREE.Color(t.rim);
  look.tn = Object.keys(t).length ? { code: (t.finish || 0) + 6 * (t.tint || 0) + 24 * (t.stripe || 0), lift: TUNE_LIFT[t.ride || 0] + r * (w[0] - 1) * 0.7, k: w[0], w: w[1], out: w[2], up: r * (w[0] - 1), rim: rc ? [rc.r, rc.g, rc.b, 0.02] : null } : null;
  return look;
}
// where the back of the car is, and how high: measured from its model
const _tuneRear = {};
function tuneRear(model) {
  if (_tuneRear[model]) return _tuneRear[model]; const M = CARS.H.models[model], g = carGeometry3(M.solid[1]), p = g.attributes.position, hl = M.L / 2, n = 12, top = new Float32Array(n); let w = 0;
  for (let i = 0; i < p.count; i++) { const k = Math.floor((p.getZ(i) + hl) / 0.06); if (k < 0 || k >= n) continue; if (Math.abs(p.getX(i)) < M.W * 0.32) top[k] = Math.max(top[k], p.getY(i)); if (k > 1 && p.getY(i) > M.H * 0.5) w = Math.max(w, Math.abs(p.getX(i))); } g.dispose();
  // the edge of the boot (or of the roof): the first place from the back that's nearly as high as what follows
  let y = 0; for (let k = 1; k < 8; k++) y = Math.max(y, top[k]); let k = 1; while (k < 7 && top[k] < y - 0.07) k++; return (_tuneRear[model] = { y: top[k] || y, z: -hl + k * 0.06 + 0.03, w: Math.min(M.W * 0.44, w || M.W * 0.4), roof: y > M.H * 0.82 });
}
// a shape carried across the car from side to side: at(u across -1..1, v round the section) gives [x, y, z]
function tuneLoft(nu, nv, at) {
  const P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) P.push(...at(i / nu * 2 - 1, j / nv)); const id = (i, j) => i * nv + j % nv;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) I.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)); for (const i of [0, nu]) for (let j = 1; j < nv - 1; j++) I.push(...(i ? [id(i, 0), id(i, j), id(i, j + 1)] : [id(i, 0), id(i, j + 1), id(i, j)]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// an aerofoil's outline: chord c, thickness h, curved underneath; y up, z forward, trailing edge at 0
const tuneFoil = (v, c, h) => { const a = v * TAU, s = (1 + Math.cos(a)) / 2, th = h * (1.9 * Math.sqrt(s) - 1.1 * s - 0.8 * s * s * s + 0.06) * (Math.sin(a) >= 0 ? 0.6 : -0.9); return [th - 0.1 * c * 4 * (1 - s) * s, (1 - s) * c]; };
const _tuneGeo = {};
function tuneWing(model, kind) {
  const key = model + kind; if (_tuneGeo[key]) return _tuneGeo[key]; const R = tuneRear(model), L = [], w = R.w;
  if (kind === 1) L.push([tuneLoft(24, 18, (u, v) => { const e = Math.pow(Math.abs(u), 5), c = 0.2 * (1 - 0.35 * e), h = 0.085 * (1 - 0.8 * e), a = v * TAU, q = Math.cos(a), s = Math.sin(a); return [u * w, R.y - 0.015 - 0.03 * e + Math.max(0, s) * h * (0.35 + 0.65 * (0.5 - q * 0.5)) + Math.min(0, s) * 0.02, R.z + c * 0.5 + q * c * 0.5 + (1 - q) * -0.012 + 0.05 * e]; }), 'paint']);
  else {
    const up = R.roof ? 0.13 : 0.27, zc = R.z + (R.roof ? 0.0 : -0.06), W = w * 1.06, tilt = 0.2;
    const foil = (y, z, c, h, t) => tuneLoft(28, 22, (u, v) => { const [fy, fz] = tuneFoil(v, c, h), cs = Math.cos(t), sn = Math.sin(t); return [u * W, y + fy * cs - fz * sn - 0.018 * Math.pow(Math.abs(u), 3), z + fz * cs + fy * sn]; });
    L.push([foil(R.y + up + 0.05, zc, 0.27, 0.036, tilt), 'carbon'], [foil(R.y + up + 0.1, zc - 0.075, 0.1, 0.018, 0.5), 'carbon']);
    for (const s of [-1, 1]) {
      // the end plates, and the struts it stands on: thin, leaning forward, wider at the foot
      const pl = new THREE.Shape(); pl.moveTo(-0.11, 0.0); pl.lineTo(0.2, -0.07); pl.quadraticCurveTo(0.25, -0.06, 0.24, -0.01); pl.lineTo(0.17, 0.07); pl.quadraticCurveTo(0.14, 0.1, 0.09, 0.105); pl.lineTo(-0.1, 0.15); pl.quadraticCurveTo(-0.14, 0.14, -0.13, 0.1); pl.closePath();
      const pg = new THREE.ExtrudeGeometry(pl, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 6 }); pg.rotateY(-Math.PI / 2); pg.translate(s * (W + 0.006) + 0.004, R.y + up - 0.0, zc); L.push([pg, 'carbon']);
      const st = new THREE.Shape(); st.moveTo(-0.03, -0.03); st.lineTo(0.2, -0.03); st.quadraticCurveTo(0.12, up * 0.4, 0.16, up + 0.005); st.lineTo(0.05, up + 0.03); st.quadraticCurveTo(0.03, up * 0.45, -0.03, -0.03);
      const sg = new THREE.ExtrudeGeometry(st, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 8 }); sg.rotateY(-Math.PI / 2); sg.translate(s * w * 0.55 + 0.006, R.y, zc); L.push([sg, 'carbon']);
    }
  }
  return (_tuneGeo[key] = L);
}
// what's added to the car: on the body (the spoiler, the tubes of the glow), and on the road (its light)
function tuneDress(model, t, a) {
  const body = new THREE.Group(), road = new THREE.Group(), mats = [], M = CARS.ok && CARS.H.models[model], out = { body, road, mats, glow: null }; if (!M || !t) return out; const mat = (m) => { mats.push(m); return m; }, std = (o) => mat(quality === 'low' ? new THREE.MeshLambertMaterial({ color: o.color }) : shiny(new THREE.MeshStandardMaterial(o)));
  if (t.wing && !tuneNoWing(model)) { const f = t.finish || 0, pc = new THREE.Color(a[0], a[1], a[2]); if (f === 4) pc.multiplyScalar(1 / Math.max(0.05, pc.r, pc.g, pc.b)).lerp(new THREE.Color(1, 1, 1), 0.62); else pc.multiplyScalar(1.12); const K = { paint: () => std({ color: pc, roughness: [0.32, 0.88, 0.5, 0.3, 0.07, 0.25][f], metalness: [0.3, 0, 0.3, 0.7, 1, 0.4][f], side: THREE.DoubleSide }), carbon: () => std({ color: '#0d0e10', roughness: 0.34, metalness: 0.25, side: THREE.DoubleSide }) }, got = {}; for (const [g, k] of tuneWing(model, t.wing)) { const me = new THREE.Mesh(g, got[k] || (got[k] = K[k]())); me.castShadow = me.receiveShadow = true; body.add(me); } }
  if (t.glow) {
    const c = new THREE.Color(t.glow), pool = mat(nearer(new THREE.MeshBasicMaterial({ map: poolMaterials().haze.map, color: c.clone(), transparent: true, depthWrite: false, fog: false, toneMapped: false, ...ADDLIGHT }), 0.99)), tube = mat(new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(composer ? 2.6 : 1.1), toneMapped: false }));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(M.W * 2.25, M.L * 1.42).rotateX(-Math.PI / 2), pool); p.position.y = 0.11; p.renderOrder = 2; road.add(p); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, M.wb - M.r * 2.5), tube); q.position.set(s * M.W * 0.43, 0.15, 0); body.add(q); } out.glow = { m: pool, c };
  }
  body.position.y = TUNE_LIFT[t.ride || 0] + M.r * (TUNE_WHEEL[t.wheels || 0][0] - 1) * 0.7; return out;
}
// how strong the glow is: more at night
const tuneGlow = (g, k) => g && g.m.color.copy(g.c).multiplyScalar(k ?? 0.28 + 0.75 * DAY.lit);
// onto a car out on the street (yours, or a friend's)
function tuneUnit(u, t, paint) {
  const look = u.g.userData.car; u.tune = t; if (!look) return; if (paint) { const c = new THREE.Color(paint); look.a = [c.r, c.g, c.b, look.a[3]]; }          // (a friend's: just the colour it has over there)
 tuneLook(look, t); for (const o of u.g.children.slice()) if (_underGeo && o.geometry === _underGeo) u.g.remove(o);          // (not the glow some of the traffic has)
  const D = tuneDress(look.model, t, look.a); u.body.add(D.body); u.g.add(D.road); u.glowing = D.glow; tuneGlow(D.glow);
}

// ---------------------------------------------------------------- on the lift
const TUNE = { on: false, c: null, slot: '', over: null, spin: 0.7, drag: 0, zoom: 1, pitch: 0.24, t: 0 }, TUNE_AT = { x: 0, z: 9.7 };
const tuneBought = (c) => OWNED.cars.includes(c), tuneModel = (c) => (tuneBought(c) ? (TYPE_MODELS[c.type] || ['kiri'])[0] : c.model), tuneTitle = (c) => (tuneBought(c) ? c.name : baseName(c));
const tuneA = (c) => (tuneBought(c) ? (c.paint === 'Custom' ? [...tunePaint(c.color), 0.02] : CARS.ok ? carLook(tuneModel(c), c.color, { seed: 0.3 }).a : [0.3, 0.3, 0.3, 0]) : c.a), tuneColour = (c) => (tuneBought(c) ? c.color : tuneHex(c.a));
const tuneOut = (c) => units.some((u) => u.on && (u.stored === c || u.owned === c));
// (what's on it, with the one you're looking at in the list tried on)
const tuneNow = () => ({ ...TUNE.c.tune, ...(TUNE.over && TUNE.over.k !== 'paint' ? { [TUNE.over.k]: TUNE.over.v } : {}) });
function tuneStyle() { if (tuneStyle.done) return; tuneStyle.done = true; const s = document.createElement('style'); s.textContent = `
  #stage:has(#storeMenu.tune:not([hidden])) :is(#feed, #hint, #keyhint) { visibility: hidden; }
  #storeMenu.phone.tune { left: auto; right: 3%; transform: translateY(-50%); } #storeMenu.phone.tune .on { outline: 2px solid #2affd0; outline-offset: -2px; }
  #storeMenu.phone .tn-bar { display: grid; grid-template-columns: 78px 1fr 62px; gap: 8px; align-items: center; font-size: 12px; margin: 5px 2px; } #storeMenu.phone .tn-bar i { height: 5px; border-radius: 3px; background: rgba(255,255,255,.14); overflow: hidden; } #storeMenu.phone .tn-bar i b { display: block; height: 100%; background: #2affd0; } #storeMenu.phone .tn-bar span:last-child { text-align: right; }
  #storeMenu.phone .tn-pick { display: flex; justify-content: space-between; align-items: center; margin: 4px 2px 10px; } #storeMenu.phone .tn-pick input { width: 74px; height: 32px; padding: 0; border: 0; background: none; cursor: pointer; }
  @media (max-width: 640px) { #storeMenu.phone.tune { right: 50%; top: auto; bottom: 8px; transform: translateX(50%); max-height: 46vh; } }`; document.head.appendChild(s); }
function tuneScreen(t, sub, back) {
  phoneScreen(t, sub, !!back); storeMenu.classList.add('tune'); tuneStyle(); if (!back) return; const b = storeMenu.querySelector('.ph-back'); b.firstChild.textContent = '‹ Back'; b.onclick = () => { sfx.tap && sfx.tap(); back(); };
}
// which one
function tunePick() {
  const row = (c, sw) => { const out = tuneOut(c); phoneBtn(`<span class="ph-swatch" style="background:${sw}"></span> ${tuneTitle(c)}`, out ? 'out' : '', { sub: out ? 'Bring it home first' : `${Object.keys(c.tune || {}).length || 'No'} changes`, dis: out, fn: () => tuneOpen(c) }); };
  phoneScreen('Car lift', 'Pick one of your cars to work on', false); const L = baseCars(); if (!L.length && !OWNED.cars.length) storeMenu.insertAdjacentHTML('beforeend', '<p>No cars yet. Steal one and bring it home, or buy one in the Autos app</p>');
  for (const c of L) row(c, baseCol(c)); if (OWNED.cars.length) { storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:8px"><b>Cars you\'ve bought</b></p>'); for (const c of OWNED.cars) row(c, c.color); } phoneBtn('Close', PAD.on ? 'B' : 'E', { fn: closeStoreMenu });
}
function tuneOpen(c) {
  if (!FOOT.store || FOOT.store.type !== 'base' || tuneOut(c) || !(baseCars().includes(c) || tuneBought(c))) { popup('Only at your home base, with a car that\'s there', 'bad'); return; }
  c.tune ||= {}; c.parts ||= []; Object.assign(TUNE, { on: true, c, slot: '', over: null, zoom: 1, drag: 0, t: 0 }); if (FOOT.fig) FOOT.fig.g.visible = false; baseShow(); camSnap = true; tuneMenu();
}
function tuneEnd() { if (!TUNE.on) return; TUNE.on = false; TUNE.c = TUNE.over = null; if (FOOT.fig) FOOT.fig.g.visible = true; if (ROOM.kind === 'base') baseShow(); camSnap = true; }
function tuneSave() { if (tuneBought(TUNE.c)) saveOwned(); else baseSave(); }
function tuneStats(c) {
  const t = tuneNow(), m = tuneModel(c), P = tunePerf(m, CAR_MODELS[m], t), bar = (n, k, v) => `<div class="tn-bar"><span>${n}</span><i><b style="width:${clamp(k * 100, 4, 100)}%"></b></i><span>${v}</span></div>`;
  return `<div class="tn-stats">${bar('Top speed', P.top / 115, Math.round(P.top * 3.6) + ' km/h')}${bar('0-100', 1 - 27.8 / (P.acc * 0.82) / 8, (27.8 / (P.acc * 0.82)).toFixed(1) + ' s')}${bar('Brakes', tuneHas(t, 'stop') / 1.6, '+' + Math.round((tuneHas(t, 'stop') - 1) * 100) + '%')}${bar('Grip', tuneHas(t, 'grip') / 1.7, '+' + Math.round((tuneHas(t, 'grip') - 1) * 100) + '%')}${bar('Armour', tuneHas(t, 'armour', 0), Math.round(tuneHas(t, 'armour', 0) * 100) + '%')}</div>`;
}
function tuneMenu() {
  const c = TUNE.c, lv = tuneLivery(tuneModel(c)); TUNE.slot = ''; tuneScreen(tuneTitle(c), 'Drag to turn it, scroll to zoom'); storeMenu.insertAdjacentHTML('beforeend', tuneStats(c));
  for (const [k, s] of Object.entries(TUNE_SLOTS)) {
    if (lv && (k === 'paint' || k === 'finish' || k === 'stripe') || k === 'wing' && tuneNoWing(tuneModel(c))) continue; if (k === 'engine' || k === 'paint') storeMenu.insertAdjacentHTML('beforeend', `<p style="margin-top:8px"><b>${k === 'engine' ? 'Performance' : 'Looks'}</b></p>`);
    const v = c.tune[k], col = k === 'paint' ? tuneColour(c) : v; phoneBtn(s.name, s.col ? (col ? `<span class="ph-swatch" style="background:${col}"></span>` : 'Standard') : s.o[v || 0][0].split(':')[0], { fn: () => tuneSlot(k) });
  }
  phoneBtn('Done', PAD.on ? 'B' : 'E', { fn: closeStoreMenu });
}
const tuneEffect = (e) => (!e ? '' : Object.entries(e).map(([k, v]) => (k === 'armour' ? `takes ${Math.round(v * 100)}% less damage` : `${{ acc: 'pull', top: 'top speed', stop: 'braking', grip: 'grip' }[k]} ${v >= 1 ? '+' : '−'}${Math.abs(Math.round((v - 1) * 100))}%`)).join(' · '));
function tuneTry(k, v) { const o = v === null ? null : { k, v }; if (JSON.stringify(o) === JSON.stringify(TUNE.over)) return; TUNE.over = o; if (!TUNE.on) return; baseShow(); const s = storeMenu.querySelector('.tn-stats'); if (s) s.outerHTML = tuneStats(TUNE.c); }
function tuneSlot(k) {
  const c = TUNE.c, s = TUNE_SLOTS[k], has = (id) => c.parts.includes(id); TUNE.slot = k; TUNE.over = null; tuneScreen(s.name, '', () => { TUNE.over = null; baseShow(); tuneMenu(); }); storeMenu.insertAdjacentHTML('beforeend', tuneStats(c));
  const look = (b, v) => { b.onmouseenter = () => tuneTry(k, v); b.onmouseleave = () => tuneTry(k, null); };
  if (s.o) {
    s.o.forEach(([nm, price, eff], i) => { const on = (c.tune[k] || 0) === i, got = !i || has(k + i); look(phoneBtn(nm, on ? 'fitted' : got ? 'fit it' : money(price), { cls: on ? 'on' : '', sub: tuneEffect(eff), dis: !on && !got && cash + bank < price, fn: () => tuneFit(k, i) }), i); }); return;
  }
  const own = !s.each && has(k), cost = own ? 0 : s.price; storeMenu.insertAdjacentHTML('beforeend', `<p>${own ? 'Yours: change the colour as often as you like' : money(cost) + (s.each ? ' a respray' : ', then any colour for free')}</p>`);
  const list = k === 'paint' ? BASE_COLS.map((q) => q[1]) : k === 'rim' ? TUNE_RIMS : TUNE_GLOWS, cur = k === 'paint' ? tuneColour(c) : c.tune[k], pills = document.createElement('div'); pills.className = 'ph-pills'; storeMenu.appendChild(pills);
  for (const col of list) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', col); b.className = (k === 'paint' ? tuneSame(c, col) : cur === col) ? 'on' : ''; b.innerHTML = `<span class="ph-swatch" style="background:${col}"></span>`; b.disabled = cash + bank < cost; b.onclick = () => tuneFit(k, col); look(b, col); pills.appendChild(b); }
  // any colour: shown as you drag, paid for with the button
  const pick = document.createElement('label'); pick.className = 'tn-pick'; pick.innerHTML = '<span>Any colour</span>'; const inp = document.createElement('input'); inp.type = 'color'; inp.value = _hex6(cur) ? cur : '#ff3d9a'; pick.appendChild(inp); storeMenu.appendChild(pick);
  const go = phoneBtn(k === 'paint' ? 'Spray it this colour' : 'Use this colour', cost ? money(cost) : '', { dis: cash + bank < cost, fn: () => tuneFit(k, inp.value) }); inp.oninput = () => tuneTry(k, inp.value); look(go, null); go.onmouseenter = () => tuneTry(k, inp.value);
  if (k !== 'paint' && cur) phoneBtn(k === 'rim' ? 'Back to standard rims' : 'Take it off', '', { fn: () => tuneFit(k, null) });
}
// paid for once, then yours: fitted and taken off for nothing
function tuneFit(k, v) {
  const c = TUNE.c, s = TUNE_SLOTS[k]; if (!TUNE.on || !c) return; const id = s.o ? (v ? k + v : '') : s.each || v === null ? '' : k, cost = s.each ? s.price : !id || c.parts.includes(id) ? 0 : s.o ? s.o[v][1] : s.price;
  if (s.o ? (c.tune[k] || 0) === v : k === 'paint' ? tuneSame(c, v) : v === c.tune[k]) return; if (cost && !payFor(cost)) return; if (id && !c.parts.includes(id)) c.parts.push(id);
  if (k === 'paint') { if (tuneBought(c)) { c.color = v; c.paint = 'Custom'; } else { const n = tunePaint(v); for (let i = 0; i < 3; i++) c.a[i] = n[i]; c.a[3] = 0.02; } } else if (v) c.tune[k] = v; else delete c.tune[k];
  TUNE.over = null; tuneSave(); sfx.thump && sfx.thump(0.25); baseShow(); const y = storeMenu.scrollTop; tuneSlot(k); storeMenu.scrollTop = y;
}
function tuneCamera(dt) {
  const M = CARS.ok && CARS.H.models[tuneModel(TUNE.c)], L = M ? M.L : 4.5; TUNE.t += dt; if (!TUNE.held) { TUNE.spin += (0.16 + TUNE.drag) * dt; TUNE.drag *= Math.exp(-dt * 3); }
  const wide = stage.clientWidth > 640, d = (L * 0.72 + 1.9) * TUNE.zoom, a = TUNE.spin, h = Math.sin(TUNE.pitch) * d, r = Math.cos(TUNE.pitch) * d, k = wide ? d * 0.2 : 0, x = TUNE_AT.x + Math.sin(a) * r, z = Math.min(ROOM.box.z1 - 0.4, TUNE_AT.z + Math.cos(a) * r), rx = Math.cos(a), rz = -Math.sin(a);
  camera.up.set(0, 1, 0); camera.position.set(x, STORE_Y + 0.75 + h, z); camera.lookAt(TUNE_AT.x + rx * k, STORE_Y + (wide ? 0.62 : 0.1), TUNE_AT.z + rz * k); camera.fov += (48 - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); camPos.copy(camera.position); camSnap = false;
}
{ const E = stage; let px = 0, py = 0; const onIt = (e) => TUNE.on && !storeMenu.contains(e.target);
  E.addEventListener('pointerdown', (e) => { if (!onIt(e)) return; TUNE.held = true; px = e.clientX; py = e.clientY; });
  addEventListener('pointermove', (e) => { if (!TUNE.on || !TUNE.held) return; const dx = e.clientX - px; TUNE.spin -= dx * 0.008; TUNE.drag = -dx * 0.25; TUNE.pitch = clamp(TUNE.pitch + (e.clientY - py) * 0.004, 0.03, 0.75); px = e.clientX; py = e.clientY; });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { TUNE.held = false; });
  E.addEventListener('wheel', (e) => { if (onIt(e)) { TUNE.zoom = clamp(TUNE.zoom * (1 + Math.sign(e.deltaY) * 0.07), 0.62, 1.25); e.preventDefault(); } }, { passive: false }); }
function tuneFrame() {
  // (however the menu was closed, that's you done)
  if (TUNE.on && (storeMenu.hidden || !storeMenu.classList.contains('tune') || !FOOT.store)) tuneEnd();
  for (const u of units) if (u.glowing && u.on) tuneGlow(u.glowing);
}
