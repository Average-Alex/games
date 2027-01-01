'use strict';
// Wheelie City — money and what it buys. T opens your phone:
//   Jobs (jobs.js) · Market (guns, armour, first aid) · Bank · Homes (real buildings for sale round you) · Autos (a
//   dealership) · Aircraft · My stuff (your homes, cars and aircraft: GPS to them, have them brought to you) · Fly to
//   another city (when you're airborne).
// Cash on you is what you lose when you're wasted or busted; money in the bank is safe. Big purchases come out of the
// bank first, then your pocket.
// Your home: walk up to it and E goes in. Sleep (heals you, the heat dies down), change clothes, use the laptop, and
// take a car out of the garage (it's waiting out front when you leave).

const money = (n) => '$' + Math.round(n).toLocaleString();
let bank = store.get('wc-bank', 0);
function setBank(v) { bank = Math.max(0, Math.round(v)); store.set('wc-bank', bank); }
function payFor(price) {
  if (cash + bank < price) { popup(`Not enough money (${money(price)})`, 'bad'); return false; }
  const fromBank = Math.min(bank, price); setBank(bank - fromBank); addCash(-(price - fromBank));
  sfx.cash && sfx.cash();
  return true;
}

// ---------------------------------------------------------------- the catalogues
const DEALER = [
  { key: 'kestrel', name: 'Kestrel hatchback', type: 'hatch', price: 9500, cls: 'Compact' },
  { key: 'meridian', name: 'Meridian sedan', type: 'sedan', price: 24000, cls: 'Sedan' },
  { key: 'ironside', name: 'Ironside pickup', type: 'pickup', price: 36000, cls: 'Truck' },
  { key: 'summit', name: 'Summit SUV', type: 'suv', price: 52000, cls: 'SUV' },
  { key: 'regent', name: 'Regent luxury saloon', type: 'lux', price: 135000, cls: 'Luxury' },
  { key: 'vanta', name: 'Vanta GT coupé', type: 'coupe', price: 228000, cls: 'Sports' },
  { key: 'stiletto', name: 'Stiletto supercar', type: 'super', price: 465000, cls: 'Super' },
];
const PAINTS = [['Arctic white', '#eef0f2'], ['Midnight black', '#121316'], ['Racing red', '#c8102e'], ['Ocean blue', '#1f4fa8'], ['Gunmetal', '#4a4e55'], ['Lime', '#7ac232'], ['Sunset orange', '#f26a1b'], ['Champagne', '#c9b58a']];
const AIR_SHOP = [
  { key: 'skylark', name: 'Skylark light aircraft', kind: 'plane', price: 420000, note: 'delivered to the airport' },
  { key: 'talon', name: 'Talon fighter jet', kind: 'plane', price: 3400000, note: 'delivered to the runway, armed' },
  { key: 'hummingbird', name: 'Hummingbird helicopter', kind: 'heli', price: 780000, note: 'flown in to a helipad or open ground near you' },
];
const PROP_CATS = [
  { key: 'studio', name: 'Apartment', base: 48000 },
  { key: 'house', name: 'House', base: 165000 },
  { key: 'villa', name: 'Luxury home', base: 520000 },
  { key: 'penthouse', name: 'Penthouse', base: 1150000 },
  { key: 'mansion', name: 'Mansion', base: 2600000 },
];
const CITY_PRICE = { nyc: 1.3, la: 1.2, van: 1.15, miami: 1.0, vegas: 0.8 };

// what you own (cars and aircraft go anywhere with you; homes are per city)
const OWNED = { cars: store.get('wc-garage', []), air: store.get('wc-hangar', []), props: store.get('wc-props', {}) };
const saveOwned = () => { store.set('wc-garage', OWNED.cars); store.set('wc-hangar', OWNED.air); store.set('wc-props', OWNED.props); };
const myProps = () => OWNED.props[cityKey] || (OWNED.props[cityKey] = []);
function ownedHomeAt(bi) { return myProps().find((p) => p.bi === bi) || null; }
function netWorth() {
  let n = cash + bank;
  for (const c of OWNED.cars) n += (DEALER.find((d) => d.key === c.key) || { price: 0 }).price * 0.55;
  for (const a of OWNED.air) n += (AIR_SHOP.find((d) => d.key === a.key) || { price: 0 }).price * 0.55;
  for (const k in OWNED.props) for (const p of OWNED.props[k]) n += p.price * 0.7;
  return n;
}

// ---------------------------------------------------------------- the phone
const phStyle = document.createElement('style');
phStyle.textContent = `
  #storeMenu.phone { width: 330px; min-width: 0; max-height: 82vh; overflow: auto; padding: 12px 14px 14px; border: 0; border-radius: 26px; background: linear-gradient(170deg, #1b1d29, #0e0f16); box-shadow: 0 0 0 7px #05060a, 0 18px 50px rgba(0,0,0,.6); }
  #storeMenu.phone .ph-bar { display: flex; justify-content: space-between; font: 600 12px/1 system-ui, sans-serif; opacity: .8; margin: 2px 4px 12px; }
  #storeMenu.phone h3 { font-size: 19px; margin: 4px 2px 2px; } #storeMenu.phone p { margin: 0 2px 10px; }
  #storeMenu.phone .ph-apps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 8px; margin: 10px 0 6px; }
  #storeMenu.phone .ph-apps button { display: flex; flex-direction: column; align-items: center; gap: 6px; margin: 0; padding: 6px 0; background: none; border: 0; font-size: 12px; }
  #storeMenu.phone .ph-apps button i { display: grid; place-items: center; width: 54px; height: 54px; border-radius: 15px; font: normal 27px/1 system-ui, sans-serif; box-shadow: inset 0 -3px 0 rgba(0,0,0,.25); }
  #storeMenu.phone .ph-apps button:hover:not(:disabled) i { filter: brightness(1.15); } #storeMenu.phone .ph-apps button:hover { background: none; }
  #storeMenu.phone button { border-radius: 10px; }
  #storeMenu.phone button.ph-back { display: inline-flex; width: auto; padding: 4px 10px; margin: 0 0 4px; background: none; border: 0; color: #7ab8ff; }
  #storeMenu.phone .ph-sub { font-size: 12px; opacity: .65; display: block; font-weight: 400; }
  #storeMenu.phone .ph-row { text-align: left; } #storeMenu.phone .ph-row > span:first-child { display: flex; flex-direction: column; }
  #storeMenu.phone .ph-swatch { display: inline-block; width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255,255,255,.4); vertical-align: middle; }
  #storeMenu.phone .ph-pills { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 10px; } #storeMenu.phone .ph-pills button { width: auto; margin: 0; padding: 5px 9px; }
  #storeMenu.phone .ph-pills button.on { outline: 2px solid #7ab8ff; }
  #travelVeil { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: #05060a; color: #f3efe7; font: 600 22px/1.4 system-ui, sans-serif; text-align: center; transition: opacity .6s; }
  #travelVeil[hidden] { display: none; } #travelVeil small { display: block; font-size: 14px; opacity: .6; font-weight: 400; }`;
document.head.appendChild(phStyle);
const travelVeil = document.createElement('div'); travelVeil.id = 'travelVeil'; travelVeil.hidden = true;
(document.querySelector('#stage') || document.body).append(travelVeil);

function phoneBtn(label, right, opts = {}) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'ph-row' + (opts.cls ? ' ' + opts.cls : '');
  b.innerHTML = `<span>${label}${opts.sub ? `<span class="ph-sub">${opts.sub}</span>` : ''}</span><span>${right || ''}</span>`;
  b.disabled = !!opts.dis; b.onclick = () => { sfx.tap && sfx.tap(); opts.fn && opts.fn(); };
  (opts.into || storeMenu).appendChild(b);
  return b;
}
function phoneScreen(title, sub, back = true) {
  FOOT.menu = true; storeMenu.className = 'phone'; storeMenu.innerHTML = ''; storeMenu.dataset.app = '';
  const t = new Date();
  storeMenu.insertAdjacentHTML('beforeend', `<div class="ph-bar"><span>${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}</span><span><span>${ic('cash')} ${money(cash)}</span><span>${ic('bank')} ${money(bank)}</span></span></div>`);
  if (back) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ph-back'; b.innerHTML = '<span>‹ Phone</span><span></span>'; b.onclick = () => { sfx.tap && sfx.tap(); openPhone(); }; storeMenu.appendChild(b); }
  if (title) storeMenu.insertAdjacentHTML('beforeend', `<h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}`);
  storeMenu.hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
const airborne = () => !!(FOOT.air && !FOOT.air.ground && FOOT.air.y > 60);
function openPhone() {
  phoneScreen('', '', false);
  storeMenu.insertAdjacentHTML('beforeend', `<p style="margin:0 4px 4px;opacity:.7">Net worth ${money(netWorth())}${typeof JOB !== 'undefined' && JOB.on ? ` · on a job: ${JOB.title}` : ''}</p>`);
  const grid = document.createElement('div'); grid.className = 'ph-apps'; storeMenu.appendChild(grid);
  const app = (icon, bg, label, fn, dis) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i style="background:${bg}">${icon}</i><span>${label}</span>`; b.disabled = !!dis; b.onclick = () => { sfx.tap && sfx.tap(); fn(); }; grid.appendChild(b); };
  app(ic('home'), '#1f7a68', 'Home base', baseApp);
  app(ic('people'), '#6d3b46', 'My guys', () => (typeof guysApp === 'function' ? guysApp() : null));
  app(ic('wave'), '#4a5a7a', 'Friends', partyApp);
  app(ic('jobs'), '#3c5f50', 'Jobs', () => (typeof jobsApp === 'function' ? jobsApp() : null));
  app(ic('market'), '#8a5638', 'Market', openMarket);
  app(ic('bank'), '#3a4e6c', 'Bank', bankApp);
  app(ic('home'), '#7a6448', 'Homes', homesApp);
  app(ic('bike'), '#7a4a2c', 'Garage', garageApp);
  app(ic('car'), '#6a3a3a', 'Autos', autosApp);
  app(ic('heli'), '#46606e', 'Aircraft', airShopApp);
  app(ic('key'), '#55505f', 'My stuff', myStuffApp);
  app(ic('plane'), '#3f6f7c', 'Fly to…', travelApp);
  app(ic('train'), '#2f57a8', TRANSIT[cityKey] || 'Trains', tracksApp);
  app(ic('map'), '#55614a', 'Map', () => { closeStoreMenu(); toggleMap(); });
  phoneBtn('Close', PAD.on ? 'B' : 'T', { fn: closeStoreMenu });
}

// ---------------------------------------------------------------- bank
function bankApp() {
  phoneScreen('Bank', 'Money in the bank is safe: cash on you is lost if you\'re wasted or busted.');
  storeMenu.insertAdjacentHTML('beforeend', `<p style="font-size:22px;opacity:1;margin:4px 2px 12px"><b>${money(bank)}</b> <span style="font-size:13px;opacity:.6">in your account</span></p>`);
  const dep = (n) => { n = Math.min(n, cash); if (n <= 0) return; addCash(-n); setBank(bank + n); sfx.cash && sfx.cash(); bankApp(); };
  const wd = (n) => { n = Math.min(n, bank); if (n <= 0) return; setBank(bank - n); addCash(n); sfx.cash && sfx.cash(); bankApp(); };
  phoneBtn('Deposit everything', money(cash), { dis: cash < 1, fn: () => dep(cash) });
  for (const n of [1000, 10000]) phoneBtn(`Deposit ${money(n)}`, '', { dis: cash < n, fn: () => dep(n) });
  for (const n of [500, 5000, 50000]) phoneBtn(`Withdraw ${money(n)}`, '', { dis: bank < n, fn: () => wd(n) });
  phoneBtn('Withdraw everything', money(bank), { dis: bank < 1, fn: () => wd(bank) });
}

// ---------------------------------------------------------------- property
let listingCache = { key: '', x: 1e9, z: 1e9, list: [] };
// homes for sale round you: real buildings of each kind within 3 km, the nearest few of each (the same ones each
// time; about half the buildings that qualify are on the market)
function propListings() {
  if (listingCache.key === cityKey && Math.hypot(S.x - listingCache.x, S.z - listingCache.z) < 400) return listingCache.list;
  const m = MAP, cand = [];
  for (let bi = 0; bi < m.bH.length; bi++) {
    const k = m.bKind[bi]; if (k !== 1 && k !== 2) continue;
    const bb = bi * 4, cx = (m.bBox[bb] + m.bBox[bb + 2]) / 2, cz = (m.bBox[bb + 1] + m.bBox[bb + 3]) / 2, d = Math.hypot(cx - S.x, cz - S.z);
    if (d > 3000 || airHash(cx, cz, 21) > 0.5) continue;
    cand.push({ bi, cx, cz, d, k });
  }
  cand.sort((a, b) => a.d - b.d);
  const got = {}, list = [];
  for (const c of cand.slice(0, 900)) {
    const m2 = MAP, bb = c.bi * 4, A = (m2.bBox[bb + 2] - m2.bBox[bb]) * (m2.bBox[bb + 3] - m2.bBox[bb + 1]), H = m2.bH[c.bi];
    let cat = null;
    if (c.k === 2) cat = H >= 45 ? 'penthouse' : H >= 8 ? 'studio' : null;
    else { const w = homeWealth(c.bi); cat = w === 3 ? 'mansion' : w === 2 ? 'villa' : w === 1 && A >= 90 && A < 600 ? 'house' : null; }
    if (!cat || (got[cat] || 0) >= 2 || ownedHomeAt(c.bi)) continue;
    got[cat] = (got[cat] || 0) + 1;
    const pc = PROP_CATS.find((p) => p.key === cat), bnm = m2.bName[c.bi] ? m2.names[m2.bName[c.bi]] : '';
    const price = Math.round(pc.base * (0.85 + airHash(c.cx, c.cz, 22) * 0.4) * (CITY_PRICE[cityKey] || 1) * (cat === 'villa' || cat === 'mansion' ? clamp(A / (cat === 'mansion' ? 900 : 450), 0.8, 1.8) : 1) / 1000) * 1000;
    list.push({ bi: c.bi, cat, catName: pc.name, name: bnm || `${pc.name} on ${destName(c.cx, c.cz)}`, price, x: c.cx, z: c.cz, d: c.d, floors: Math.max(1, Math.floor(H / 3.3)) });
  }
  list.sort((a, b) => PROP_CATS.findIndex((p) => p.key === a.cat) - PROP_CATS.findIndex((p) => p.key === b.cat) || a.d - b.d);
  listingCache = { key: cityKey, x: S.x, z: S.z, list };
  return list;
}
function homesApp() {
  phoneScreen('Homes for sale', `Real buildings near you in ${C.name} · buy one and it's yours: sleep, change, park your cars`);
  const list = propListings();
  if (!list.length) storeMenu.insertAdjacentHTML('beforeend', '<p>Nothing for sale round here right now.</p>');
  for (const L of list) {
    phoneBtn(`${L.catName} · ${esc(L.name)}`, money(L.price), { sub: `${fmtDist(L.d)} away${L.cat === 'penthouse' ? ` · top floor of ${L.floors}` : ''}`, dis: cash + bank < L.price, fn: () => buyHome(L) });
    phoneBtn('　↳ Show me (GPS)', '', { fn: () => { closeStoreMenu(); setDestination(L.x, L.z, L.name); popup(`GPS: ${L.name}`, 'place'); } });
  }
}
function buyHome(L) {
  if (!payFor(L.price)) return;
  myProps().push({ bi: L.bi, cat: L.cat, catName: L.catName, name: L.name, price: L.price, x: L.x, z: L.z });
  saveOwned(); listingCache.key = '';
  popup(`You bought ${L.name}!`, 'good'); popup('Walk up to it and press E to go in', '');
  closeStoreMenu(); setDestination(L.x, L.z, L.name);
}

// ---------------------------------------------------------------- your home, inside
const HOME_SIZES = { studio: [-6, 6, 7, 3.0], house: [-8.5, 8.5, 9, 3.1], villa: [-10, 10, 11, 3.6], penthouse: [-12, 12, 12, 3.9], mansion: [-14, 14, 17, 5.2] };
// the view out of the big window: the skyline, lit up at night
function skylineTex(seed, night) {
  const r = mulberry(seed), cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 256);
  if (night) { sky.addColorStop(0, '#05070f'); sky.addColorStop(0.7, '#1a1f3a'); sky.addColorStop(1, '#3a2a3a'); } else { sky.addColorStop(0, '#6fa6d8'); sky.addColorStop(0.75, '#bcd6ea'); sky.addColorStop(1, '#e8eef0'); }
  g.fillStyle = sky; g.fillRect(0, 0, 512, 256);
  for (const layer of [0, 1]) for (let x = -10; x < 520;) {
    const w = 18 + r() * 46, h = (layer ? 60 : 30) + r() * (layer ? 150 : 90), y = 256 - h;
    g.fillStyle = night ? (layer ? '#0c0e18' : '#151827') : (layer ? '#5a6a7a' : '#8a9aa8'); g.fillRect(x, y, w, h);
    for (let wy = y + 5; wy < 250; wy += 7) for (let wx = x + 3; wx < x + w - 3; wx += 6) if (r() < (night ? 0.42 : 0.25)) { g.fillStyle = night ? (r() < 0.8 ? '#ffd890' : '#cfe4ff') : 'rgba(220,235,250,.55)'; g.fillRect(wx, wy, 3, 3); }
    x += w + (layer ? 2 : 8);
  }
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; ROOM.disp.push(t);
  return t;
}
function buildMyHome(prop) {
  ROOM.kind = 'myhome';
  const cat = prop.cat, [x0, x1, z1, H] = HOME_SIZES[cat] || HOME_SIZES.house, z0 = -5, W = x1 - x0, D = z1 - z0;
  ROOM.box = { x0, x1, z0, z1 };
  const r = mulberry(prop.bi * 17 + 3), P = (a) => a[Math.floor(r() * a.length)];
  const big = cat === 'villa' || cat === 'penthouse' || cat === 'mansion', st = P(big ? [HM_STYLES[0], HM_STYLES[1], HM_STYLES[4]] : HM_STYLES);
  roomShell(prop.bi, P(st.floorC), P(st.wall), { floor: big ? 'marble' : st.floor, glow: 0.5, H, lights: '#fff6e8', front: cat === 'studio' || cat === 'penthouse' ? 'wall' : 'glass' });
  const soft = P(st.soft), acc = P(st.accent), wood = st.wood;
  // the big window on the back wall, with the city beyond it
  const wx0 = x0 + W * 0.36, wx1 = x1 - 1.2, winM = new THREE.MeshBasicMaterial({ map: skylineTex(prop.bi, !!C.night || (DAY.dyn && DAY.lit > 0.6)), toneMapped: false }); ROOM.disp.push(winM);
  roomAdd(new THREE.PlaneGeometry(wx1 - wx0, H - 1.3), winM, (wx0 + wx1) / 2, 0.9 + (H - 1.3) / 2, z1 - 0.03).rotation.y = Math.PI;
  for (let x = wx0; x <= wx1 + 0.01; x += (wx1 - wx0) / Math.max(2, Math.round((wx1 - wx0) / 2.2))) ixBox(0.07, H - 1.3, 0.08, '#1a1a1e', x, 0.9 + (H - 1.3) / 2, z1 - 0.06, false);
  ixBox(wx1 - wx0 + 0.1, 0.07, 0.1, '#1a1a1e', (wx0 + wx1) / 2, 0.88, z1 - 0.06, false);
  // living room: a big TV on the left wall, the sofa facing it, rug, coffee table, lamp
  const zL = z0 + D * 0.33;
  ixBox(0.06, H * 0.36, 2.4, '#0c0c10', x0 + 0.05, 1.55, zL, false, 0.15);
  roomAdd(new THREE.PlaneGeometry(2.25, H * 0.33), (() => { const m = new THREE.MeshBasicMaterial({ map: screenPic(prop.bi), toneMapped: false }); ROOM.disp.push(m); return m; })(), x0 + 0.09, 1.55, zL).rotation.y = Math.PI / 2;
  ixBox(0.45, 0.45, 2.8, wood, x0 + 0.25, 0.23, zL);
  hmSofa(x0 + 4.0, zL, -Math.PI / 2, big ? 3.4 : 2.8, soft);
  if (big) hmSofa(x0 + 2.4, zL + 2.3, Math.PI, 2.0, soft);
  hmRug(3.4, 3.0, P(st.soft), x0 + 2.5, zL);
  ixBox(0.7, 0.38, 1.3, wood, x0 + 2.4, 0.19, zL);
  hmLamp(x0 + 4.2, zL - 2.0);
  // the bedroom corner: the bed against the back wall, art over it, a wardrobe on the side wall
  const bedX = x0 + (big ? 2.0 : 1.6), bedZ = z1 - 1.2;
  hmBed(bedX, bedZ, Math.PI, big ? 2.0 : 1.6, acc, wood);
  hmArt(bedX, 2.0, z1 - 0.05, 1.4, 0.8, Math.PI, prop.bi * 3 + 1);
  ixBox(0.45, 0.5, 0.45, wood, bedX + (big ? 1.45 : 1.25), 0.25, z1 - 0.35); hmLamp(bedX + (big ? 1.45 : 1.25), z1 - 0.35, '#ffe6c0');
  ixBox(0.6, 2.2, 1.8, wood, x0 + 0.32, 1.1, z1 - 3.7);
  ixBox(0.02, 2.0, 0.02, '#c8a040', x0 + 0.63, 1.1, z1 - 3.7, false, 0.6);
  addSpot(x0 + 1.4, z1 - 3.7, 'Wardrobe: change clothes', () => openWardrobe({ fromGame: true }));
  addSpot(bedX + (big ? 1.2 : 1.0), z1 - 2.7, 'Bed: sleep (heal, lie low)', homeSleep);
  // the kitchen down the right wall, a fridge, an island with stools
  const zg = z0 + 3.6, kz0 = Math.max(z0 + D * 0.5, zg + 2), kz1 = z1 - 1.3, kc = P(['#e8e4dc', '#2a2a2e', '#3a4a5a', wood]);
  P([0, 1, 2]); hmKitchen(x1 - 0.02, (kz0 + kz1) / 2, -Math.PI / 2, kz1 - kz0, kc, { fridge: true }); ROOM.solids.push({ x0: x1 - 0.7, x1, z0: kz0, z1: z1 - 0.3 });
  if (cat !== 'studio') {
    ixBox(1.0, 0.95, 2.2, kc, x1 - 2.6, 0.47, (kz0 + kz1) / 2); RP('stone')(bevelBox(1.2, 0.045, 2.4, 0.008), x1 - 2.6, 0.97, (kz0 + kz1) / 2); prop('wooden_bowl_01', x1 - 2.6, 0.995, (kz0 + kz1) / 2, 0); prop('food_apple_01', x1 - 2.64, 1.03, (kz0 + kz1) / 2, 0); prop('lemon', x1 - 2.55, 1.03, (kz0 + kz1) / 2 + 0.03, 1);
    for (let i = -1; i <= 1; i++) prop('bar_chair_round_01', x1 - 3.5, 0, (kz0 + kz1) / 2 + i * 0.75, i, { s: 0.92 });
  }
  // the desk with the laptop, by the door
  ixBox(1.4, 0.75, 0.7, wood, x1 - 1.0, 0.375, z0 + 1.4);
  laptopAt(x1 - 1.0, 0.755, z0 + 1.4, 0); prop('desk_lamp_arm_01', x1 - 0.55, 0.75, z0 + 1.35, 0.5, { s: 0.6 }); shellChair(x1 - 1.0, z0 + 2.1, Math.PI, '#1a1b1d');
  addSpot(x1 - 1.0, z0 + 2.3, 'Laptop: homes, cars, jobs, bank', openPhone);
  // the door to the garage (in an apartment, the building's valet parking)
  ixBox(0.1, 2.5, 2.8, '#9aa0a6', x1 - 0.05, 1.25, zg, false, 0.4);
  for (let i = 0; i < 6; i++) ixBox(0.12, 0.03, 2.7, '#7a7e84', x1 - 0.06, 0.3 + i * 0.38, zg, false);
  ixSign([cat === 'studio' || cat === 'penthouse' ? 'PARKING' : 'GARAGE'], 1.4, 0.32, '#14151a', '#f2efe6', x1 - 0.12, 2.75, zg, -Math.PI / 2);
  addSpot(x1 - 1.1, zg, () => `${cat === 'studio' || cat === 'penthouse' ? 'Valet' : 'Garage'}: ${OWNED.cars.length ? 'take a car out' : 'empty'}`, garageMenu);
  // plants, art, and the extras a bigger place has
  ixPlant(x0 + 0.6, z0 + 0.6); ixPlant(x1 - 0.6, z1 - 1.5);
  hmArt(x0 + 0.04, 1.9, zL + 2.6, 1.2, 0.9, Math.PI / 2, prop.bi * 3 + 2);
  if (big) {
    // a chandelier, a gallery wall, a bar cart
    prop('Chandelier_02', (x0 + x1) / 2, H - 1.5, z0 + D * 0.45, 0, { s: 1.4 }); rmLamp((x0 + x1) / 2, H - 1.1, z0 + D * 0.45, '#ffdcae', 8, true);
    ixCyl(0.02, 0.02, 0.8, '#c8a040', (x0 + x1) / 2, H - 0.4, z0 + D * 0.45, false);
    for (let i = 0; i < 6; i++) stock()('bottle', [2, i], x0 + 0.45 + i * 0.12, 0.8, z0 + 2.4, 0.075, 0.29, 0.075, 0, P(['#1c3a18', '#7a3a0a', '#a8721a', '#5a1410']));
    ixBox(0.9, 0.8, 0.45, '#2a1a12', x0 + 0.75, 0.4, z0 + 2.4);
  }
  if (cat === 'mansion') {
    const plx = (x0 + x1) / 2 + 1, plz = z0 + D * 0.62;
    roomAdd(new THREE.PlaneGeometry(6, 3.4).rotateX(-Math.PI / 2), rmWater(), plx, 0.02, plz);
    for (const [w, dd, x, z] of [[6.4, 0.2, plx, plz - 1.8], [6.4, 0.2, plx, plz + 1.8], [0.2, 3.8, plx - 3.1, plz], [0.2, 3.8, plx + 3.1, plz]]) ixBox(w, 0.08, dd, '#f2f0ea', x, 0.04, z, false);
    ROOM.solids.push({ x0: plx - 3, x1: plx + 3, z0: plz - 1.7, z1: plz + 1.7 });
    ixBox(1.5, 0.3, 2.2, '#0c0c0e', x0 + 3, 0.85, z0 + D * 0.72); ixBox(1.3, 0.04, 0.2, '#f2f2f2', x0 + 3, 1.02, z0 + D * 0.72 - 1.15, false, 0.5);   // the piano
  }
  // a house has an upstairs: the stairs along the front wall (floors.js)
  if (cat !== 'studio' && cat !== 'penthouse' && typeof addStairs === 'function') addStairs(-2.2, z0 + 0.65, -1, 0, cat === 'mansion' ? 6 : 4.6, 1.2, H, wood);
  // your trophies: a shelf with a model of every car you own
  if (OWNED.cars.length) {
    ixBox(2.4, 0.05, 0.35, wood, x1 - 2.2, 1.5, z0 + 0.25, false);
    OWNED.cars.slice(0, 8).forEach((c, i) => ixBox(0.24, 0.08, 0.1, c.color, x1 - 3.2 + i * 0.28, 1.57, z0 + 0.25, false, 0.6));
  }
}
function myHomeArrive(b) {
  sfx.ding && sfx.ding();
  popup(`Home · ${b.prop.name}`, 'good');
  popup('Bed, wardrobe, laptop, garage: walk up to them', '');
}
function homeSleep() {
  if (stars() >= 2 && copNear(120)) { popup("You can't sleep with the police outside", 'bad'); return; }
  FOOT.menu = true; travelVeil.innerHTML = 'Sleeping…<small>8 hours later</small>'; travelVeil.hidden = false; travelVeil.style.opacity = '1';
  setTimeout(() => {
    FOOT.hp = 100; heat = 0; chaseMax = 0; FOOT.drunk = 0;
    travelVeil.hidden = true; FOOT.menu = false; last = performance.now();
    popup('Rested · health full · the heat has died down', 'good');
  }, 1400);
}
function garageMenu() {
  phoneScreen('Your cars', OWNED.cars.length ? 'Pick one: it\'s waiting out front when you leave' : 'No cars yet: buy one in the Autos app (T)', false);
  for (const c of OWNED.cars) phoneBtn(`<span class="ph-swatch" style="background:${c.color}"></span> ${c.name}`, FOOT.pendingCar === c ? 'chosen' : '', { fn: () => { FOOT.pendingCar = c; popup(`Your ${c.name} is out front`, 'good'); closeStoreMenu(); } });
  if (OWNED.cars.length) storeMenu.insertAdjacentHTML('beforeend', '<p>To customize a car, use the lift at your home base</p>');
  phoneBtn('Close', PAD.on ? 'B' : 'E', { fn: closeStoreMenu });
}
// out of your home with a car chosen: it's at the curb
function afterLeave() {
  const c = FOOT.pendingCar; FOOT.pendingCar = null;
  if (c && FOOT.on && !FOOT.store) spawnOwnedCar(c, FOOT.x, FOOT.z, true);
}

// ---------------------------------------------------------------- cars of your own
const ownPaintCache = {};
function ownPaint(col) {
  if (ownPaintCache[col]) return ownPaintCache[col];
  const m = quality === 'low' ? M(col, 0.32, 0.45) : new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.28, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 }); if (quality !== 'low') surface(m, 'paint', { car: 1, dust: 0.05 });
  m.vertexColors = true;
  return (ownPaintCache[col] = m);
}
// your car, parked at the curb of the nearest street (true: right where you are)
function spawnOwnedCar(c, x, z, here) {
  const old = units.find((u) => u.owned === c);
  if (old) { if (old.player) return old; scene.remove(old.g); units.splice(units.indexOf(old), 1); const oi = OWN_CARS.indexOf(old); if (oi >= 0) OWN_CARS.splice(oi, 1); }
  let q = roadQuery(x, z, here ? 60 : 120, drivable); if (q.e < 0) q = roadQuery(x, z, 400, drivable);
  if (q.e < 0) { popup('No road to bring it to', 'bad'); return null; }
  const T = CAR_TYPES[c.type], L = MAP.eLen[q.e];
  let best = null;
  for (const ds of [0, 7, -7, 14, -14, 22, -22, 30, -30]) {
    const s = clamp(q.s + ds, 2, L - 2); edgePoint(q.e, s, EP);
    const nx = -EP.tz, nz = EP.tx, side = Math.sign((x - EP.x) * nx + (z - EP.z) * nz) || 1, off = Math.max(1.2, MAP.eHW[q.e] - 1.25);
    const px = EP.x + nx * off * side, pz = EP.z + nz * off * side;
    if (buildingAt(px, pz, 1.4) >= 0 || hitAt(px, pz, 1.3) || units.some((u) => u.on && Math.hypot(u.x - px, u.z - pz) < 5.5)) continue;
    best = { x: px, z: pz, yaw: Math.atan2(EP.tx, EP.tz) * 1 + (side < 0 ? Math.PI : 0) }; break;
  }
  if (!best) { edgePoint(q.e, q.s, EP); best = { x: EP.x, z: EP.z, yaw: Math.atan2(EP.tx, EP.tz) }; }
  const mdl = buildCarModel(c.type, ownPaint(c.color), { colour: c.color, model: (TYPE_MODELS[c.type] || ['kiri'])[0], dust: 0.04, seed: 0.3 }); mdl.g.userData.tilt = true; scene.add(mdl.g);
  const ry = roadY(RC[MAP.eCls[q.e]].rank);
  mdl.g.position.set(best.x, ry, best.z); mdl.g.rotation.set(0, best.yaw, 0);
  const u = { g: mdl.g, body: mdl.body, T: mdl.T, kind: 'car', on: true, parked: true, own: true, owned: c, perf: tunePerf('', c.type, c.tune), x: best.x, z: best.z, yaw: best.yaw, v: 0, mode: 'free', e: -1, honkCd: 0, nearCd: 0, blockT: 0, chasing: false, bustT: 0, hitT: 0, rock: 0, carHp: 100 };
  units.push(u); OWN_CARS.push(u); tuneUnit(u, c.tune, c.paint === 'Custom' ? tuneHex(tunePaint(c.color)) : null);
  return u;
}
function autosApp(sel) {
  phoneScreen('Autos', 'New cars, delivered to the curb next to you, or to your garage');
  for (const d of DEALER) {
    const P = CAR_PERF[d.type], own = OWNED.cars.filter((c) => c.key === d.key).length;
    phoneBtn(`${d.name}`, money(d.price), { sub: `${d.cls} · top ${Math.round(P.top * 3.6)} km/h · 0-100 in ${(27.8 / (P.acc * 0.82)).toFixed(1)} s${own ? ` · you have ${own}` : ''}`, cls: sel === d.key ? 'on' : '', fn: () => autosPick(d) });
  }
}
function autosPick(d, ci = 0) {
  phoneScreen(d.name, `${d.cls} · ${money(d.price)} · pick a colour`);
  const back = storeMenu.querySelector('.ph-back'); back.onclick = () => autosApp(d.key); back.firstChild.textContent = '‹ Autos';
  const pills = document.createElement('div'); pills.className = 'ph-pills'; storeMenu.appendChild(pills);
  PAINTS.forEach(([nm, col], i) => { const b = document.createElement('button'); b.type = 'button'; b.className = i === ci ? 'on' : ''; b.innerHTML = `<span class="ph-swatch" style="background:${col}"></span> ${nm}`; b.onclick = () => autosPick(d, i); pills.appendChild(b); });
  phoneBtn(`Buy it in ${PAINTS[ci][0]}`, money(d.price), { dis: cash + bank < d.price, fn: () => buyCar(d, PAINTS[ci]) });
}
function buyCar(d, paint) {
  if (!payFor(d.price)) return;
  const c = { id: Date.now().toString(36), key: d.key, name: d.name, type: d.type, color: paint[1], paint: paint[0], tune: {}, parts: [] };
  OWNED.cars.push(c); saveOwned();
  closeStoreMenu();
  popup(`Bought a ${paint[0].toLowerCase()} ${d.name}!`, 'good');
  if (FOOT.on && !FOOT.store && !FOOT.car && !FOOT.air && !FOOT.roof) { spawnOwnedCar(c, FOOT.x, FOOT.z, true); popup('The dealer dropped it off right here', ''); }
  else popup('It\'s in your garage: My stuff, or your home', '');
}

// ---------------------------------------------------------------- aircraft of your own
function airShopApp() {
  phoneScreen('Aircraft', 'Flown in for you. Your own aircraft start straight away, and nobody calls the police.');
  for (const d of AIR_SHOP) phoneBtn(d.name, money(d.price), { sub: d.note, dis: cash + bank < d.price, fn: () => { if (!payFor(d.price)) return; const a = { id: Date.now().toString(36), key: d.key, kind: d.kind, name: d.name }; OWNED.air.push(a); saveOwned(); closeStoreMenu(); popup(`Bought the ${d.name}!`, 'good'); deliverAircraft(a); } });
}
function deliverAircraft(a) {
  if (!MAP) return;
  const old = AIRCRAFT.find((r) => r.owned === a);
  if (old) { if (old === FOOT.air) return; dropModel(old); AIRCRAFT.splice(AIRCRAFT.indexOf(old), 1); }
  const clear = (x, z, r) => buildingAt(x, z, r) < 0 && landAt(x, z) !== 1 && !hitAt(x, z, r) && !AIRCRAFT.some((q) => Math.hypot(q.x - x, q.z - z) < r * 2);
  let spot = null;
  if (a.kind === 'plane') {
    // at the end of the nearest runway, facing down it
    const rws = AIRDATA ? AIRDATA.runways.filter((rw) => Math.hypot(rw.b[0] - rw.a[0], rw.b[1] - rw.a[1]) > 500) : [];
    rws.sort((p, q) => Math.hypot(p.a[0] - S.x, p.a[1] - S.z) - Math.hypot(q.a[0] - S.x, q.a[1] - S.z));
    for (const rw of rws) { const [ax, az] = rw.a, [bx, bz] = rw.b, L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; for (const k of [130, 190, 250]) { const x = ax + dx * k, z = az + dz * k; if (clear(x, z, 6)) { spot = { x, y: 0, z, yaw: Math.atan2(dx, dz), name: 'the runway' }; break; } } if (spot) break; }
    if (!spot) { popup(`There's no runway for it in ${C.name}: it's in your hangar`, 'bad'); return; }
  } else {
    // a free helipad on the ground near you, else open ground close by
    const pads = PADS.filter((p) => p.bi < 0 && clear(p.x, p.z, 3)).sort((p, q) => Math.hypot(p.x - S.x, p.z - S.z) - Math.hypot(q.x - S.x, q.z - S.z));
    if (pads.length && Math.hypot(pads[0].x - S.x, pads[0].z - S.z) < 1500) spot = { x: pads[0].x, y: 0, z: pads[0].z, yaw: 0, name: 'the helipad' };
    for (let R = 18; !spot && R < 160; R += 10) for (let k = 0; k < 16; k++) { const an = k / 16 * TAU, x = S.x + Math.sin(an) * R, z = S.z + Math.cos(an) * R; if (clear(x, z, 7) && !roadQuery(x, z, 6).in) { spot = { x, y: 0, z, yaw: an, name: 'open ground nearby' }; break; } }
    if (!spot) { popup('Nowhere to land it here: try from somewhere more open', 'bad'); return; }
  }
  const rec = { kind: a.kind, fighter: a.key === 'talon', x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw, site: 'owned', hp: 100, own: true, started: true, owned: a, crew: false };
  AIRCRAFT.push(rec); airModel(rec);
  setDestination(spot.x, spot.z, `Your ${a.name}`);
  popup(`Your ${a.name} is waiting at ${spot.name}`, 'good');
}

// ---------------------------------------------------------------- my stuff
function myStuffApp() {
  phoneScreen('My stuff', `Net worth ${money(netWorth())}`);
  storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:6px"><b>Homes</b></p>');
  const homes = myProps();
  if (!homes.length) storeMenu.insertAdjacentHTML('beforeend', `<p>No home in ${C.name} yet (Homes app)</p>`);
  for (const h of homes) {
    phoneBtn(`${h.catName} · ${esc(h.name)}`, 'GPS', { sub: `${fmtDist(Math.hypot(h.x - S.x, h.z - S.z))} away`, fn: () => { closeStoreMenu(); setDestination(h.x, h.z, h.name); } });
    phoneBtn('　↳ Sell it', money(h.price * 0.7), { fn: () => sellHome(h) });
  }
  storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:6px"><b>Cars</b></p>');
  if (!OWNED.cars.length) storeMenu.insertAdjacentHTML('beforeend', '<p>None yet (Autos app)</p>');
  const outside = FOOT.on ? !FOOT.store && !FOOT.air && !FOOT.roof : true;
  for (const c of OWNED.cars) {
    const u = units.find((q) => q.owned === c && q.on);
    phoneBtn(`<span class="ph-swatch" style="background:${c.color}"></span> ${c.name}`, u ? 'GPS' : 'Bring it', { sub: u ? `parked ${fmtDist(Math.hypot(u.x - S.x, u.z - S.z))} away` : 'a valet drops it at the curb by you', dis: !u && !outside, fn: () => {
      closeStoreMenu();
      if (u) { setDestination(u.x, u.z, `Your ${c.name}`); return; }
      const v = spawnOwnedCar(c, S.x, S.z, true); if (v) popup(`Your ${c.name} is at the curb`, 'good');
    } });
  }
  storeMenu.insertAdjacentHTML('beforeend', '<p style="margin-top:6px"><b>Aircraft</b></p>');
  if (!OWNED.air.length) storeMenu.insertAdjacentHTML('beforeend', '<p>None yet (Aircraft app)</p>');
  for (const a of OWNED.air) {
    const r = AIRCRAFT.find((q) => q.owned === a);
    phoneBtn(a.name, r ? 'GPS' : 'Fly it in', { sub: r ? `${fmtDist(Math.hypot(r.x - S.x, r.z - S.z))} away` : a.kind === 'plane' ? 'to the nearest runway' : 'to a helipad or open ground near you', fn: () => { closeStoreMenu(); if (r) setDestination(r.x, r.z, `Your ${a.name}`); else deliverAircraft(a); } });
  }
}
function sellHome(h) {
  const L = myProps(); L.splice(L.indexOf(h), 1); saveOwned(); listingCache.key = '';
  setBank(bank + h.price * 0.7); sfx.cash && sfx.cash(); popup(`Sold ${h.name} · ${money(h.price * 0.7)} to the bank`, 'good');
  myStuffApp();
}

// ---------------------------------------------------------------- flying to another city
function travelApp() {
  phoneScreen('Fly to…', airborne() ? `Leave ${C.name} behind: you'll come in over the new city, wanted level wiped` : 'Get airborne first: steal (or buy) a plane or helicopter and climb above 60 m');
  if (!airborne() && typeof AIRDATA !== 'undefined' && AIRDATA && AIRDATA.runways.length) {
    const rw = AIRDATA.runways.slice().sort((a, b) => Math.hypot(a.a[0] - S.x, a.a[1] - S.z) - Math.hypot(b.a[0] - S.x, b.a[1] - S.z))[0];
    phoneBtn('GPS to the airport', fmtDist(Math.hypot(rw.a[0] - S.x, rw.a[1] - S.z)), { sub: 'The planes are on the aprons and at the runway ends: you can drive right out onto them', fn: () => { closeStoreMenu(); setDestination(rw.a[0], rw.a[1], `Runway ${rw.ref || ''}`.trim()); } });
  }
  for (const [k, c] of Object.entries(CITIES)) {
    if (k === cityKey) continue;
    phoneBtn(c.name, airborne() ? 'Go' : '', { dis: !airborne(), sub: FOOT.air && FOOT.air.kind === 'heli' ? 'a long flight in a helicopter' : '', fn: () => flyToCity(k) });
  }
}
async function flyToCity(key) {
  const a = FOOT.air; if (!a || state !== 'play') return;
  closeStoreMenu();
  const spec = { kind: a.kind, jet: a.jet, fighter: a.fighter, own: !!a.own, owned: a.owned || null, hp: a.hp };
  travelVeil.innerHTML = `Flying to ${CITIES[key].name}…<small>${C.name} drops away behind you</small>`; travelVeil.hidden = false;
  state = 'travel'; if (document.pointerLockElement) document.exitPointerLock();
  // the aircraft goes with you
  dropModel(a); const i = AIRCRAFT.indexOf(a); if (i >= 0) AIRCRAFT.splice(i, 1);
  FOOT.air = null; speedo.hidden = true; if (FOOT.fig) FOOT.fig.g.visible = false;
  if (typeof JOB !== 'undefined' && JOB.on) endJob(false, 'You left town');
  cityKey = key; store.set('wc-city', key); buildCards();
  await loadCity(key);
  if (!mapReady || cityKey !== key || !MAP) { travelVeil.hidden = true; state = 'menu'; show('#start'); return; }
  setupAirSites();
  // come in a mile and a half out, heading for the middle of town
  const sp = spawnPoint(), an = Math.random() * TAU, R = 1500, x = sp[0] + Math.sin(an) * R, z = sp[1] + Math.cos(an) * R, yaw = Math.atan2(sp[0] - x, sp[1] - z);
  FOOT.park = { x: S.x, z: S.z, y: S.y, psi: S.psi };
  if (rig) rig.rider.visible = false;
  const heli = spec.kind === 'heli', v = heli ? 30 : spec.fighter ? 150 : spec.jet ? 90 : 52, y = heli ? 160 : 260;
  const rec = { kind: spec.kind, jet: spec.jet, fighter: spec.fighter, x, y, z, yaw, site: 'travel', hp: spec.hp, own: spec.own, owned: spec.owned, started: true, crew: false };
  airModel(rec); AIRCRAFT.push(rec);
  Object.assign(rec, { vx: Math.sin(yaw) * v, vy: 0, vz: Math.cos(yaw) * v, v, pitch: 0, roll: 0, thr: heli ? 0 : 0.7, ground: false, spin: 1 });
  Object.assign(FOOT, { on: true, store: null, roof: null, car: null, air: rec, x, z, y, yaw, camYaw: yaw, v: 0, downT: 0, busy: null });
  heat = 0; chaseMax = 0;
  speedo.hidden = false; camSnap = true;
  state = 'play'; show(null); $('#hud').hidden = false; travelVeil.hidden = true;
  lockPointer(); last = performance.now();
  popup(`Welcome to ${C.name}`, 'place');
  if (typeof missionFlew === 'function') missionFlew(spec.kind, spec.own);
}

// ---------------------------------------------------------------- on the minimap: your homes and cars, the job
function drawOwnBlips(g, P) {
  if (!MAP) return;
  g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (BASE.at && BASE.key === cityKey) { const [px, py] = P(BASE.at.x, BASE.at.z); drawIcon(g, 'home', px, py, 17, '#2affd0'); }
  for (const h of myProps()) { const [px, py] = P(h.x, h.z); g.fillStyle = '#3dff8a'; g.strokeStyle = '#05140a'; drawIcon(g, 'home', px, py, 15, '#e9e7e1'); }
  for (const u of units) if (u.on && u.owned) { const [px, py] = P(u.x, u.z); g.fillStyle = '#4ab0ff'; g.beginPath(); g.arc(px, py, 3.5, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); }
  for (const r of AIRCRAFT) if (r.own && r !== FOOT.air) { const [px, py] = P(r.x, r.z); g.fillStyle = '#4ab0ff'; g.strokeStyle = '#05101a'; drawIcon(g, 'plane', px, py, 16, '#9cc3f0'); }
  if (typeof drawJobBlips === 'function') drawJobBlips(g, P);
  netBlips(g, P);
}
