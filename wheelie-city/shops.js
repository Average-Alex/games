'use strict';
// Shops (everything that isn't a restaurant, bar, bank, clothes shop or casino: interiors.js): each is fitted out for
// what it sells (groceries, tech, bikes, books, a pharmacy, hardware, gifts) and laid out its own way from the shop's
// seed: its colours, floor, shelving, aisles and fittings differ, and its name is over the counter. The counter (buy,
// sell, rob the till) stays at the back right; what you can pocket off the shelves depends on the shop.

const SHOP_KINDS = [
  ['grocery', /^(convenience|supermarket|grocery|greengrocer|alcohol|wine|beverages|kiosk|variety_store|general|tobacco|e-cigarette|butcher|seafood|frozen_food|health_food|organic|farm|tea|coffee|chocolate|deli|cheese|dairy|spices|pasta|water|lottery)$/],
  ['tech', /^(electronics|mobile_phone|computer|hifi|video_games|games|camera|appliance|telecommunication|video|music|musical_instrument|electrical|printer_ink|vacuum_cleaner|radiotechnics)$/],
  ['bikes', /^(bicycle|motorcycle|car_parts|car|tyres|scooter|outdoor|motorcycle_repair|car_repair|fishing|hunting|ski|surf|swimming_pool|sports_equipment|golf)$/],
  ['books', /^(books|stationery|newsagent|art|craft|toys|hobby|anime|frame|model|collector|games_store|second_hand|charity|antiques|photo|copyshop)$/],
  ['pharmacy', /^(chemist|pharmacy|cosmetics|beauty|perfumery|hairdresser|medical_supply|optician|hearing_aids|herbalist|nutrition_supplements|massage|tattoo|nails|hairdresser_supply|erotic)$/],
  ['hardware', /^(hardware|doityourself|garden_centre|paint|trade|houseware|florist|pet|kitchen|lighting|furniture|interior_decoration|bed|carpet|bathroom_furnishing|tiles|window_blind|curtain|locksmith|tool_hire|storage_rental|garden_furniture|fireplace|security|energy|gas|plant_hire|agrarian)$/],
];
function shopTheme(kind) { for (const [t, re] of SHOP_KINDS) if (re.test(kind || '')) return t; return 'gift'; }
const SHELF_LOOT = {
  grocery: [['Energy drinks', 8, 20], ['Snacks', 5, 15], ['Cigarettes', 12, 30], ['Bottle of wine', 15, 45], ['Lottery tickets', 5, 40]],
  tech: [['Phone', 150, 500], ['Headphones', 30, 140], ['Smartwatch', 80, 260], ['Video game', 30, 70], ['Charger', 10, 30], ['Earbuds', 40, 160]],
  bikes: [['Bike light', 15, 50], ['Helmet', 40, 140], ['Bike lock', 20, 60], ['Cycling gloves', 15, 40], ['GoPro', 150, 380]],
  books: [['Book', 10, 30], ['Comic', 5, 25], ['Fountain pen', 20, 90], ['Notebook', 5, 15], ['Collectible figure', 20, 120]],
  pharmacy: [['Painkillers', 8, 20], ['Perfume', 40, 140], ['Makeup', 15, 50], ['Vitamins', 10, 30], ['Sunglasses', 20, 90]],
  hardware: [['Cordless drill', 60, 180], ['Tool set', 30, 90], ['Flashlight', 10, 35], ['Tape measure', 8, 20], ['Power bank', 15, 45]],
  gift: [['Souvenir', 8, 25], ['Scented candle', 10, 30], ['Sunglasses', 20, 60], ['Toy', 10, 40], ['Keyring', 4, 12]],
};
// each kind of shop has a few characters: how it's lit, floored, panelled and what it's made of
const SHOP_LOOKS = {
  grocery: [
    { floor: 'terrazzo', floorC: '#d8d2c6', wall: '#e9e4d6', trim: '#2f5a44', body: 'ply', rack: 'white', rail: '#2f5a44', sign: ['#2f5a44', '#f4efdf'] },
    { floor: 'checker', floorC: '#e4dccb', wall: '#ece2c8', trim: '#8a2a22', body: 'white', rack: 'dark', rail: '#8a2a22', sign: ['#8a2a22', '#f6ead0'], dado: 'tile', dadoCol: '#e2ddd0' },
    { floor: 'concrete', floorC: '#8d8c88', wall: '#d8dad6', trim: '#17181a', body: 'walnut', rack: 'dark', rail: '#2a2c2e', sign: ['#17181a', '#efe9da'], ceil: 'open', fit: 'pendant', H: 3.8 },
  ],
  tech: [
    { floor: 'concrete', floorC: '#9a9b9c', wall: '#e6e8ea', trim: '#c4c6c8', body: 'white', rack: 'white', sign: ['#101114', '#e8eef4'], fit: 'track', ceil: 'plain', table: 'ply' },
    { floor: 'oak', floorC: '#a87c50', wall: '#2a2e35', trim: '#101114', body: 'dark', rack: 'dark', sign: ['#0c0d10', '#9fd0ff'], fit: 'track', ceil: 'open', ceiling: '#1c1e21', table: 'walnut', H: 3.6 },
  ],
  bikes: [
    { floor: 'concrete', floorC: '#7c7b78', wall: '#d9d5cc', trim: '#17181a', body: 'ply', rack: 'dark', sign: ['#17181a', '#e8a23a'], ceil: 'open', fit: 'pendant', H: 3.9 },
    { floor: 'planks', floorC: '#8a6a4a', wall: '#2f3a40', trim: '#17181a', body: 'walnut', rack: 'dark', sign: ['#efe9da', '#1c2a30'], ceil: 'open', fit: 'track', H: 3.6 },
  ],
  books: [
    { floor: 'oak', floorC: '#7a5232', wall: '#27382f', trim: '#4a2c18', body: 'walnut', rack: 'walnut', sign: ['#1c2a22', '#d9b468'], fit: 'pendant', ceil: 'plain', power: 0.72, lights: '#ffdcae' },
    { floor: 'planks', floorC: '#a88256', wall: '#e8dcc4', trim: '#5a3a24', body: 'wood', rack: 'wood', sign: ['#5a3a24', '#f4ead4'], fit: 'pendant', ceil: 'plain', power: 0.85, lights: '#ffe4bf' },
    { floor: 'carpet', floorC: '#5a2f2c', wall: '#d8cbb0', trim: '#3a2418', body: 'walnut', rack: 'walnut', sign: ['#3a1a18', '#e8cf9a'], dado: 'panel', dadoCol: '#4a2a18', fit: 'pendant', ceil: 'plain', power: 0.7, lights: '#ffd8a4' },
  ],
  pharmacy: [
    { floor: 'vinyl', floorC: '#dfe2e0', wall: '#f0f2ef', trim: '#2f7a62', body: 'white', rack: 'white', rail: '#2f7a62', sign: ['#2f7a62', '#ffffff'] },
    { floor: 'marble', floorC: '#dcdad4', wall: '#e4ecee', trim: '#2b6f8a', body: 'ply', rack: 'white', rail: '#2b6f8a', sign: ['#2b6f8a', '#ffffff'] },
  ],
  hardware: [
    { floor: 'concrete', floorC: '#86857f', wall: '#cfccc2', trim: '#c2601c', body: 'ply', rack: 'dark', rail: '#c2601c', sign: ['#c2601c', '#ffffff'], ceil: 'open', H: 4.2 },
    { floor: 'planks', floorC: '#7a624a', wall: '#c4bca8', trim: '#2f4a5e', body: 'wood', rack: 'wood', rail: '#2f4a5e', sign: ['#2f4a5e', '#f2e8d2'], ceil: 'open', fit: 'pendant', H: 3.8 },
  ],
  gift: [
    { floor: 'oak', floorC: '#a8804f', wall: '#e8dccb', trim: '#4a5a4a', body: 'wood', rack: 'ply', sign: ['#4a5a4a', '#f4ead8'], fit: 'pendant', ceil: 'plain', lights: '#ffe8c8' },
    { floor: 'checker', floorC: '#d8d0c0', wall: '#c9d6d4', trim: '#f0ece2', body: 'white', rack: 'white', sign: ['#8a3f4a', '#f8ecdc'], fit: 'track', ceil: 'plain', lights: '#fff0dc' },
    { floor: 'terrazzo', floorC: '#d8cfc2', wall: '#d9b9a0', trim: '#6a3a28', body: 'walnut', rack: 'walnut', sign: ['#6a3a28', '#f8ead6'], fit: 'pendant', ceil: 'plain', lights: '#ffe2bc' },
  ],
};
// a display table with things set out on it (registered for shoplifting)
function shopTable(x, z, w, d, mat, h = 0.82) {
  const P = RP(mat); P.box(w, 0.045, d, x, h - 0.022, z, 0, 0.006); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.box(0.055, h - 0.045, 0.055, x + a * (w / 2 - 0.05), (h - 0.045) / 2, z + b * (d / 2 - 0.05)); P.box(w - 0.1, 0.025, d - 0.1, x, 0.24, z);
  const R = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }; ROOM.shelves.push(R); ROOM.solids.push({ ...R }); return h;
}
// a city bike: round tubes, spoked wheels, saddle, bars, cranks. lean and height for ones hung on the wall
function shopBike(x, y, z, yaw, col, r) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; const keep = ROOM.g, F = roomMat(col, 0, { rough: 0.22, metal: 0.25 }); keep.add(g); ROOM.g = g;
  try {
    const f = rmParts(F), k = rmParts(roomMat('#141516', 0, { rough: 0.6 })), s = rmParts(rmSteel('#c2c4c6', 0.25)), R = 0.335, V = (a) => new THREE.Vector3(0, a[1], a[0]), up = new THREE.Vector3(0, 1, 0);
    const tube = (p, a, b, r0) => { const A = V(a), B = V(b), L = A.distanceTo(B), geo = new THREE.CylinderGeometry(r0, r0, L, 10).toNonIndexed(); geo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, B.clone().sub(A).normalize()))); const m = A.add(B).multiplyScalar(0.5); p(geo, m.x, m.y, m.z); };
    const bb = [-0.08, 0.28], seat = [-0.24, 0.8], head = [0.36, 0.86], h2 = [0.4, 0.74], rear = [-0.51, R], front = [0.53, R];
    tube(f, seat, [0.37, 0.83], 0.016); tube(f, bb, h2, 0.02); tube(f, bb, seat, 0.016); tube(f, head, h2, 0.022); tube(f, bb, rear, 0.01); tube(f, [-0.22, 0.74], rear, 0.009); tube(f, h2, [0.45, 0.6], 0.016); tube(f, [0.45, 0.6], front, 0.012);
    tube(s, seat, [-0.275, 0.93], 0.012); k(bevelBox(0.13, 0.05, 0.25, 0.02), 0, 0.95, -0.28); tube(s, head, [0.34, 0.95], 0.013); s.cyl(0.012, 0.012, 0.62, 0, 0.96, 0.38, 0, Math.PI / 2); for (const e of [-1, 1]) k.cyl(0.017, 0.017, 0.12, e * 0.25, 0.96, 0.38, 0, Math.PI / 2);
    for (const c of [rear, front]) { k(new THREE.TorusGeometry(R - 0.02, 0.022, 8, 40).rotateY(Math.PI / 2).toNonIndexed(), 0, c[1], c[0]); s(new THREE.TorusGeometry(R - 0.045, 0.01, 6, 40).rotateY(Math.PI / 2).toNonIndexed(), 0, c[1], c[0]); s.cyl(0.02, 0.02, 0.1, 0, c[1], c[0], 0, Math.PI / 2, 8); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; tube(s, [c[0] + Math.sin(a) * 0.02, c[1] + Math.cos(a) * 0.02], [c[0] + Math.sin(a + 0.12) * (R - 0.05), c[1] + Math.cos(a + 0.12) * (R - 0.05)], 0.0012); } }
    s(new THREE.CylinderGeometry(0.09, 0.09, 0.006, 28).rotateZ(Math.PI / 2).toNonIndexed(), 0.05, bb[1], bb[0]); tube(s, bb, [bb[0] + 0.12, bb[1] - 0.12], 0.01); k.box(0.1, 0.02, 0.07, 0.1, bb[1] - 0.125, bb[0] + 0.12); void r; f.done(); k.done(); s.done();
  } finally { ROOM.g = keep; }
  return g;
}
// loose goods in a crate, heaped: fruit, vegetables, loaves
function heap(name, x, y, z, w, d, r, n, size, lift = 0.05) { for (let i = 0; i < n; i++) { const a = (r() - 0.5), b = (r() - 0.5); prop(name, x + a * w, y + (0.25 - a * a - b * b) * lift * 4, z + b * d, r() * 6.3, { s: size || 1, rx: (r() - 0.5) * 1.6, rz: (r() - 0.5) * 1.6 }); } }
function produce(x, z, r, len) {               // a stepped stand of crates of fruit
  const P = RP('ply'), n = Math.floor(len / 0.62), items = [['food_apple_01', 26, 0.09], ['lemon', 30, 0.07], ['food_avocado_01', 22, 0.08], ['food_lime_01', 36, 0.06], ['yellow_onion', 30, 0.07], ['sweet_potato', 24, 0.07], ['food_kiwi_01', 34, 0.06], ['food_pomegranate_01', 16, 0.1], ['food_pears_asian_01', 12, 0.08]].sort(() => r() - 0.5);
  for (const [dz, y] of [[-0.3, 0.52], [0.28, 0.82]]) { P.box(len, 0.04, 0.6, x, y - 0.02, z + dz); P.box(len, y - 0.04, 0.03, x, (y - 0.04) / 2, z + dz - 0.28); for (let i = 0; i < n; i++) { const cx = x - len / 2 + (i + 0.5) * len / n, it = items[(i + (y > 0.7 ? n : 0)) % items.length]; for (const e of [-1, 1]) { P.box(0.56, 0.11, 0.016, cx, y + 0.055, z + dz + e * 0.26); P.box(0.016, 0.11, 0.52, cx + e * 0.28, y + 0.055, z + dz); } heap(it[0], cx, y + 0.04, z + dz, 0.4, 0.38, r, it[1]); stock()('box', null, cx, y + 0.02, z + dz - 0.272, 0.16, 0.08, 0.004, Math.PI, '#17231c', { rough: 0.8 }); } }
  const R = { x0: x - len / 2, x1: x + len / 2, z0: z - 0.62, z1: z + 0.6 }; ROOM.solids.push(R); ROOM.shelves.push({ ...R });
}
function buildShop(shop) {
  ROOM.kind = 'store';
  const th = shopTheme(shop.kind), r = mulberry(shop.bi * 13 + 5), P = (a) => a[Math.floor(r() * a.length)], K = P(SHOP_LOOKS[th]);
  roomShell(shop.bi, K.floorC, K.wall, { ...K, lights: K.lights || P(['#fffaf0', '#fff4e0', '#f4f8ff']), H: K.H || 3.2 });
  ROOM.items = SHELF_LOOT[th];
  const { x0, x1, z0, z1 } = ROOM.box, st = stock(), H = ROOM.H, wall = [];
  // aisle positions and lengths differ shop to shop
  const aisles = P([[-5, -2], [-5.4, -2.7], [-4.6, -1.5], [-4.9, -1.9]]), az0 = -2.4 + r() * 0.6, az1 = 1.9 + r() * 0.6;
  const alen = az1 - az0, azc = (az0 + az1) / 2, rack = (o) => gondola({ r, col: K.rack, rail: K.rail, sides: [-1, 1], along: 'z', z: azc, len: alen, H: 1.62, list: (CATALOG[th] || CATALOG.hardware), ...o });

  if (th === 'grocery') {
    const G = CATALOG.grocery; aisles.forEach((ax, i) => rack({ x: ax, H: 1.55, list: (l) => G.filter((_, k) => (k * 7 + i * 3 + l) % 3 !== 0) }));
    const n = 5 + Math.floor(r() * 3); coolers(x0 + 0.15, n, z1 - 0.01, r);
    if (r() < 0.7) produce(2.6, -3.6, r, 2.5); else { for (const [cx, cz, s] of [[2.0, -3.9, 0.2], [2.6, -4.0, -0.1], [2.3, -3.3, 0.1]]) { prop('plastic_crate_02', cx, 0, cz, s, { solid: [0.26, 0.22] }); prop('plastic_crate_02', cx, 0.25, cz, s + 0.06); } plantAt(3.4, -4.3, 1); }
    // bread and pastries by the till, cleaning things and bags on a wall rack, a few boxes still to unpack
    const bx = x1 - 0.45, bz = -0.6; gondola({ x: x1 - 0.03, z: bz, len: 2.6, along: 'z', H: 1.9, sides: [-1], r, col: K.rack, rail: K.rail, depth: 0.4, fill: (s, l, a, b, y, cl, dep, at, yaw) => { const N = ['all_purpose_cleaner', 'bleach_bottle', 'multi_cleaner_bottle', 'drain_cleaner', 'plastic_bottle_gallon', 'long_life_food', 'russian_food_cans_01'], W = [0.17, 0.11, 0.11, 0.19, 0.19, 0.54, 0.16], H0 = [0.32, 0.29, 0.23, 0.18, 0.28, 0.24, 0.09]; let t = a + 0.05; while (t < b - 0.08) { const k = Math.floor(r() * N.length); if (H0[k] > cl - 0.01 || t + W[k] > b) { t += 0.05; continue; } for (let i = 0; i < 3 && t + W[k] < b; i++, t += W[k]) { const [px, pz] = at(t + W[k] / 2, 0.12); prop(N[k], px, y, pz, yaw); } } } }); void bx;
    prop('cardboard_box_01', -6.4, 0, -4.2, 0.3, { solid: [0.25, 0.3] }); prop('cardboard_box_01', -6.35, 0.34, -4.25, 1.2); prop('hand_truck', -5.7, 0, -4.55, 0.4); prop('metal_trash_can', x1 - 1.0, 0, z0 + 0.4, 0, { s: 0.8 });
    wall.push(P([['Fresh today'], ['Hot coffee', '$1.79'], ['Open 24 hours'], ['Deli', 'made to order']]));
  } else if (th === 'tech') {
    // a wall of televisions (one shows the street from the shop's own camera), demo tables, boxed stock along the back
    for (let i = 0; i < 3; i++) { tvSet(x0 + 0.06, 1.75, -1.9 + i * 1.95, 1.72, Math.PI / 2, i + shop.bi, i === 1); if (i < 2) tvSet(x0 + 0.06, 2.62, -0.9 + i * 1.95, 0.9, Math.PI / 2, i + 3); }
    RP(K.table).box(0.45, 0.5, 6, x0 + 0.23, 0.25, 0, 0, 0.01); ROOM.solids.push({ x0, x1: x0 + 0.5, z0: -3, z1: 3 }); for (const [n, z, s, yw] of [['gaming_console', -2.2, 1, 0], ['boombox', -0.6, 1, 0], ['gamepad', 0.7, 1, 0], ['cassette_player', 1.6, 1, 0], ['Camera_01', 2.4, 1, 0]]) prop(n, x0 + 0.26, 0.5, z, Math.PI / 2 + yw, { s });
    const tables = P([[[-3.4, -1.6], [-3.4, 1.5], [0.2, -0.2]], [[-3.2, 0], [0.4, -1.7], [0.4, 1.4]]]);
    tables.forEach(([tx, tz], ti) => {
      const y = shopTable(tx, tz, 2.1, 1.05, K.table, 0.92), D = RP('black'), S = RP('steel');
      for (let i = 0; i < 6; i++) { const px = tx + (i % 3 - 1) * 0.62, f = i < 3 ? 1 : -1, pz = tz + f * 0.27, what = (ti + i % 3) % 3;
        if (what === 0) { S.cyl(0.018, 0.03, 0.09, px, y + 0.045, pz); D(bevelBox(0.075, 0.15, 0.008, 0.004), px, y + 0.13, pz, f > 0 ? 0 : Math.PI, -0.5); RP('screen')(new THREE.BoxGeometry(0.068, 0.14, 0.001).toNonIndexed(), px, y + 0.13 + 0.002, pz + f * 0.0045, f > 0 ? 0 : Math.PI, -0.5); }
        else if (what === 1) { S(bevelBox(0.32, 0.012, 0.22, 0.004), px, y + 0.006, pz, f > 0 ? 0 : Math.PI); D.box(0.28, 0.002, 0.1, px, y + 0.0128, pz - f * 0.03, 0, 0); S(bevelBox(0.32, 0.21, 0.008, 0.003), px, y + 0.115, pz - f * 0.135, f > 0 ? 0 : Math.PI, -0.2); RP('screen')(new THREE.BoxGeometry(0.3, 0.19, 0.001).toNonIndexed(), px, y + 0.117, pz - f * 0.13, f > 0 ? 0 : Math.PI, -0.2); }
        else prop(P(['Camera_01', 'portable_cassette_player', 'vintage_video_camera']), px, y, pz, f > 0 ? 0 : Math.PI);
        st('box', null, px + 0.2, y, pz + f * 0.12, 0.07, 0.045, 0.003, f > 0 ? 0 : Math.PI, '#e8e8e4', { rx: -0.3 * f }); }
    });
    gondola({ x: -1.6, z: z1 - 0.03, len: 6.2, along: 'x', H: 2.1, col: K.rack, sides: [-1], r, list: CATALOG.tech, rail: '#8b8f94' });
    prop('Television_01', 3.2, 0.0, -4.0, 0.3, { solid: [0.32, 0.25] }); prop('television_02', 3.15, 0.46, -4.0, 0.15); wall.push(P([['Trade in', 'any phone, any state'], ['Repairs', 'while you wait']]));
  } else if (th === 'bikes') {
    const cols = ['#a8261c', '#1f3f6e', '#141516', '#c99a2a', '#2f5a44', '#d8d6d0', '#5a2f5e'];
    for (const rx of P([[-4.6, -1.6], [-4.9, -2.2]])) { for (let bz = az0; bz < az1; bz += 0.62) shopBike(rx, 0.02, bz, Math.PI / 2 + 0.12, P(cols), r).rotation.z = 0; RP('steel').box(1.0, 0.03, 0.03, rx - 0.1, 0.02, azc); RP('dark').box(0.05, 0.05, alen + 0.6, rx - 0.5, 0.025, azc); ROOM.solids.push({ x0: rx - 0.9, x1: rx + 0.9, z0: az0 - 0.2, z1: az1 + 0.1 }); }
    for (let i = 0; i < 3; i++) { shopBike(x0 + 0.22, 1.55, -2.4 + i * 1.9, 0, P(cols), r); RP('steel').cyl(0.012, 0.012, 0.3, x0 + 0.15, 2.3, -2.4 + i * 1.9, 0, Math.PI / 2); }
    gondola({ x: -1.8, z: z1 - 0.03, len: 6, along: 'x', H: 2.1, col: K.rack, sides: [-1], r, list: CATALOG.hardware.filter((_, i) => i !== 2 && i !== 5), rail: '#8b8f94' });
    // the workshop corner
    const y = shopTable(2.4, -3.9, 2.3, 0.75, 'wood', 0.9); prop('tool_cart', 4.6, 0, -4.2, 0, { solid: [0.6, 0.35] }); prop('metal_toolbox', 1.7, y, -3.95, 2.8); prop('tire_pump', 3.75, 0, -3.5, 0.6); prop('lubricant_spray', 2.4, y, -4.05, 3); prop('small_oil_can_01', 2.75, y, -3.95, 1); prop('combination_wrench', 2.3, y, -3.7, 1.2); prop('screwdriver', 2.95, y + 0.015, -3.7, 0.4, { rz: Math.PI / 2 }); prop('pliers', 3.2, y + 0.01, -3.75, 0.9, { rx: Math.PI / 2 });
    for (let i = 0; i < 4; i++) prop('old_tyre', x1 - 0.4, i * 0.17, -2.3, i, { rx: Math.PI / 2, solid: i ? null : [0.3, 0.3] }); wall.push(P([['Workshop', 'full service $49'], ['Ride more'], ['Tune-ups', 'same day']]));
  } else if (th === 'books') {
    const f = bookFill(r), o = { r, col: K.rack, wood: true, fill: f, depth: 0.3 };
    gondola({ ...o, x: x0 + 0.03, z: 0.2, len: 8.4, along: 'z', H: 2.45, sides: [1], levels: 7 }); gondola({ ...o, x: -2.4, z: z1 - 0.03, len: 7.4, along: 'x', H: 2.45, sides: [-1], levels: 7 }); gondola({ ...o, x: aisles[1] - 1.2, z: azc - 0.2, len: alen - 0.9, along: 'z', H: 1.3, sides: [-1, 1], levels: 3 });
    // the front table: piles of what the staff like
    const y = shopTable(0.6, -0.6, 1.7, 1.0, 'wood', 0.78); for (let i = 0; i < 8; i++) { const px = 0.6 + (i % 4 - 1.5) * 0.4, pz = -0.6 + (i < 4 ? -0.25 : 0.25), n = 2 + Math.floor(r() * 6); for (let k = 0; k < n; k++) st('box', [6, i], px, y + k * 0.03, pz, 0.15, 0.028, 0.22, 0, ['#5a1f1c', '#1f3348', '#d8d0be', '#2c4632'][i % 4]); st('box', [6, i], px, y + n * 0.03, pz, 0.15, 0.215, 0.026, Math.PI + (r() - 0.5) * 0.3, '#fff', { rx: 0 }); }
    // somewhere to sit and read
    prop(P(['ArmChair_01', 'modern_arm_chair_01', 'GreenChair_01']), 2.7, 0, -3.7, 0.5, { solid: [0.42, 0.4] }); prop('side_table_01', 3.6, 0, -4.0, 0, { solid: [0.28, 0.23] }); prop('desk_lamp_arm_01', 3.6, 0.55, -4.05, 0.4, { s: 0.7 }); prop('book_encyclopedia_set_01', -0.2, 1.31, azc - 0.2, Math.PI / 2, { s: 0.9 }); plantAt(4.5, -4.3, 0); prop('standing_chalkboard_01', -2.2, 0, -4.1, Math.PI - 0.3, { s: 0.8, solid: [0.35, 0.3] }); prop('mantel_clock_01', aisles[1] - 1.2, 1.35, azc + 0.6, Math.PI / 2); prop('fancy_picture_frame_01', x1 - 0.03, 1.8, -1, -Math.PI / 2, { s: 1.5 });
    RP('red')(bevelBox(2.4, 0.012, 1.7, 0.004), 2.9, 0.006, -3.5); wall.push(P([['Staff picks'], ['Read slowly'], ['Used & new']]));
  } else if (th === 'pharmacy') {
    for (const ax of aisles) rack({ x: ax, H: 1.5, len: alen - 0.6, z: azc - 0.5 });
    serviceDesk(-3.6, z1 - 1.45, 4.6, 0.6, { body: K.body, top: 'white', h: 1.1 }); gondola({ x: -3.6, z: z1 - 0.03, len: 5.2, along: 'x', H: 2.3, sides: [-1], r, col: 'white', rail: '#cdd2d4', list: CATALOG.pharmacy.filter((p) => p[0] !== 'can') }); posTill(-2.4, 1.12, z1 - 1.45); prop('medical_box', -4.9, 1.12, z1 - 1.5, Math.PI);
    ixSign([P(['Pharmacy', 'Prescriptions'])], 2.8, 0.42, K.sign[0], K.sign[1], -3.6, 2.72, z1 - 0.03); addRoomPerson(4300 + shop.bi, -3.6, z1 - 0.8, Math.PI, 'pharmacist');
    prop('wheelchair_01', 5.9, 0, -3.9, -0.5, { solid: [0.42, 0.5] }); for (const e of [0, 0.7]) prop('plastic_monobloc_chair_01', 3.2 + e, 0, -4.4, 0, { solid: [0.3, 0.3] }); plantAt(4.6, -4.4, 1); wall.push(P([['Flu shots', 'walk in today'], ['Ask us', 'free advice']]));
  } else if (th === 'hardware') {
    aisles.forEach((ax, i) => rack({ x: ax, H: 2.3, depth: 0.5, levels: 5, list: (l) => (l > 3 ? [CATALOG.hardware[0], CATALOG.hardware[3]] : i ? CATALOG.hardware : CATALOG.hardware.filter((_, k) => k !== 5)) })); aisles.forEach((ax) => { for (let i = 0; i < 5; i++) if (r() < 0.75) prop('cardboard_box_01', ax + (r() - 0.5) * 0.3, 2.32, az0 + 0.5 + i * alen / 5.2, r() * 6, { s: 0.9 }); });
    // the tool wall: real tools on a board
    RP('ply').box(0.02, 1.7, 5.2, x0 + 0.03, 1.55, 0.6, 0, 0.002); const T = [['wooden_hammer_01', 0.28], ['cross_pein_hammer', 0.3], ['pliers', 0.18], ['screwdriver', 0.21], ['bolt_cutters_01', 0.8], ['crowbar_01', 0.56], ['hatchet', 0.29], ['sledgehammer_01', 1.0], ['trowel_01', 0.1], ['screwdriver', 0.21]];
    for (let i = 0; i < 26; i++) { const t = T[(i * 3 + 1) % T.length], big = t[1] > 0.5; if (big && i % 2) continue; prop(t[0], x0 + 0.075, big ? 0.95 : 1.05 + (i % 3) * 0.45, -1.8 + i * 0.19, Math.PI / 2); }
    for (const [n, x, z, s] of [['cement_bag', 3.2, -4.1, 1], ['cement_bag', 3.75, -4.15, 1], ['wooden_ladder', 5.6, -4.4, 1.3], ['metal_tool_chest', 2.1, -4.3, 1], ['garden_gnome', 1.75, -3.7, 1], ['watering_can_metal_01', 2.4, -3.6, 1.3]]) prop(n, x, 0, z, (r() - 0.5) * 0.5, { s, solid: [0.28, 0.25] }); for (let k = 1; k < 4; k++) { prop('cement_bag', 3.2, k * 0.17, -4.1, r() * 0.3); prop('cement_bag', 3.75, k * 0.17, -4.15, r() * 0.3); }
    prop('garden_hose_wall_mounted_01', x1 - 0.02, 1.2, -2.6, -Math.PI / 2); prop('Drill_01', 4.0, 1.03, 2.05, 2.6); prop('spray_paint_bottles', 3.4, 1.03, 2.1, 3); for (let i = 0; i < 5; i++) prop('planter_pot_clay', -6.5 + (i % 3) * 0.3, i > 2 ? 0.24 : 0, -4.4, i); plantAt(-5.3, -4.4, 1); wall.push(P([['Keys cut'], ['Paint mixed', 'any colour'], ['Tool hire']]));
  } else {
    // a gift shop: tables of odd things, shelves of candles and mugs, old furniture
    const V = ['ceramic_vase_01', 'ceramic_vase_02', 'ceramic_vase_03', 'brass_vase_01', 'brass_vase_03', 'concrete_cat_statue', 'rubber_duck_toy', 'mantel_clock_01', 'alarm_clock_01', 'horse_head', 'potted_plant_04', 'brass_goblets', 'chess_set', 'Lantern_01', 'wicker_basket_01', 'marble_bust_01', 'wooden_bowl_01', 'standing_picture_frame_01', 'tea_set_01'];
    P([[[-3.4, -1.3], [0.3, 0.4]], [[-3.0, 0], [0.4, -1.4]]]).forEach(([tx, tz], ti) => { prop('round_wooden_table_01', tx, 0, tz, 0, { s: 0.92, solid: [0.6, 0.6] }); ROOM.shelves.push({ x0: tx - 0.7, x1: tx + 0.7, z0: tz - 0.7, z1: tz + 0.7 }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = i ? 0.42 : 0; prop(V[(i * 5 + ti * 7 + shop.bi) % V.length], tx + Math.sin(a) * q, 0.92, tz + Math.cos(a) * q, a, { s: 0.8 }); } });
    gondola({ x: x0 + 0.03, z: 0, len: 7.4, along: 'z', H: 2.2, sides: [1], wood: true, col: K.rack, r, depth: 0.36, levels: 5, fill: (s, l, a, b, y, cl, dep, at, yaw) => { if ((l + Math.floor(a * 3)) % 2) return shelfFill(s, r, CATALOG.gift, a, b, y, cl, dep, at, yaw, { n: () => 1 + Math.floor(r() * 3), rows: 2 }); for (let t = a + 0.15; t < b - 0.1; t += 0.3) { const [px, pz] = at(t, 0.16), n = V[Math.floor(r() * 7)]; prop(n, px, y, pz, yaw + (r() - 0.5), { h: Math.min(cl - 0.05, 0.16 + r() * 0.16) }); } } });
    gondola({ x: -2.2, z: z1 - 0.03, len: 5.4, along: 'x', H: 2.2, sides: [-1], wood: true, col: K.rack, r, depth: 0.34, levels: 5, fill: (s, l, a, b, y, cl, dep, at, yaw) => shelfFill(s, r, l % 2 ? CATALOG.gift : CATALOG.books, a, b, y, cl, dep, at, yaw, { n: () => 1 + Math.floor(r() * 2), rows: 2 }) });
    prop('postcard_set_01', x1 - 0.02, 1.5, -1.4, -Math.PI / 2, { s: 1.4 }); prop('Ukulele_01', x1 - 0.05, 1.5, -2.6, -Math.PI / 2); prop('ornate_mirror_01', x1 - 0.03, 1.4, -3.3, -Math.PI / 2, { s: 1.3 }); prop('Sofa_01', 3.2, 0, -4.2, 0, { solid: [0.8, 0.36] }); prop('throw_pillows_01', 3.2, 0.42, -4.15, 0, { s: 0.8 }); plantAt(4.8, -4.3, 2); prop('vintage_suitcase', -5.6, 0, -4.3, 0.2, { solid: [0.8, 0.25] }); wall.push(P([['Small joys'], ['Gift wrap', 'on the house'], ['Made nearby']]));
  }

  // the right-hand wall: more of what they sell
  if (th !== 'grocery') gondola({ x: x1 - 0.03, z: 0.1, len: 2.8, along: 'z', H: 2.05, sides: [-1], r, col: K.rack, rail: K.rail, wood: ['walnut', 'wood', 'ply'].includes(K.rack), depth: 0.34, list: th === 'bikes' ? CATALOG.hardware : (CATALOG[th] || CATALOG.hardware), ...(th === 'books' ? { fill: bookFill(r), depth: 0.28 } : {}) });

  // the counter at the back right, with the shop's name over it, and the cashier
  const c = ROOM.counter; serviceDesk(c.x, c.z - 0.6, 3.2, 0.72, { body: K.body, top: K.body === 'white' ? 'ply' : 'stone', led: r() < 0.5 }); posTill(c.x + 0.75, 1.02, c.z - 0.62);
  for (let i = 0; i < 3; i++) shelfFill(st, r, th === 'grocery' ? CATALOG.grocery.filter((p) => p[2] < 0.15) : (CATALOG[th] || CATALOG.hardware).filter((p) => p[2] < 0.2), -1.5, -0.7, 1.02 + i * 0.001, 0.22, 0.12, (t, v) => [c.x - t - 1.9, c.z - 0.9 + v + i * 0.09], Math.PI, { rows: 1, stack: 1 });
  prop('potted_plant_04', c.x - 0.1, 1.02, c.z - 0.5, 0, { s: 0.8 });
  gondola({ x: c.x + 0.2, z: z1 - 0.03, len: 3.4, along: 'x', H: 2.0, sides: [-1], col: K.rack, wood: ['walnut', 'wood', 'ply'].includes(K.rack), r, depth: 0.24, list: th === 'grocery' ? CATALOG.drinks.concat(CATALOG.pharmacy) : (CATALOG[th] || CATALOG.hardware) }); ROOM.shelves.pop();
  const sg = ixSign([shop.name], 3.6, 0.5, K.sign[0], K.sign[1], c.x, Math.min(H - 0.4, 2.62), z1 - 0.06); RP('dark')(bevelBox(3.66, 0.56, 0.04, 0.008), c.x, Math.min(H - 0.4, 2.62), z1 - 0.035); void sg;
  addRoomPerson(4242 + shop.bi, c.x, c.z + 0.25, Math.PI, 'cashier');
  shopFittings(shop, th, r, P, K, wall, aisles, azc);
  // customers: browsing the aisles, queueing at the till, coming and going through the door
  const n = (th === 'grocery' ? 2 : 1) + (r() < 0.6 ? 1 : 0);
  for (let i = 0; i < n; i++) addShopper(4250 + shop.bi * 3 + i, aisles[i % aisles.length] + (i % 2 ? -1.3 : 1.35), azc + (r() - 0.5) * 3);
  ROOM.shopSeed = shop.bi; ROOM.shopperT = 8 + r() * 10;
  ROOM.anim.push(shopTraffic);
}

// ---------------------------------------------------------------- the details that make a shop a shop
function shopFittings(shop, th, r, P, K, wall, aisles, azc) {
  const { x0, x1, z0, z1 } = ROOM.box, c = ROOM.counter, H = ROOM.H, D = RP('dark'), W = RP('white');
  // cameras, a screen behind the till showing them, a smoke alarm, an exit sign, sockets, a thermostat, the fire extinguisher
  prop('security_camera_01', x0 + 0.05, H - 0.45, z0 + 0.5, Math.PI / 4, { s: 0.7 }); prop('security_camera_01', x1 - 0.05, H - 0.45, z1 - 0.4, Math.PI * 1.2, { s: 0.7 }); tvSet(c.x + 1.75, 2.25, z1 - 0.32, 0.5, Math.PI, 2, true); ROOM.cctv = true;
  W.cyl(0.07, 0.08, 0.03, 0.6, H - 0.015, 0.4); D.box(0.36, 0.17, 0.05, 0, 2.52, z0 + 0.06); ixSign(['EXIT'], 0.32, 0.13, '#0c3a22', '#dff5e4', 0, 2.52, z0 + 0.09, 0);
  for (const [sx, sz, a] of [[x0 + 0.006, z0 + 0.7, 1], [x1 - 0.006, z0 + 1.4, 1]]) W.box(a ? 0.012 : 0.08, 0.12, a ? 0.08 : 0.012, sx, 0.35, sz); W.box(0.02, 0.09, 0.12, x1 - 0.01, 1.45, z0 + 1.2); prop('korean_fire_extinguisher_01', x1 - 0.25, 0, z0 + 0.95, -Math.PI / 2, { s: 0.85 });
  // signs: the shop's own colours, painted boards rather than lit slabs
  const names = { grocery: ['Snacks · Cereal', 'Canned · Pasta'], hardware: ['Fixings · Tools', 'Paint · Plumbing'], pharmacy: ['Health', 'Skin · Hair'] }[th];
  if (names) aisles.forEach((ax, i) => { for (const e of [-0.6, 0.6]) RP('steel').cyl(0.003, 0.003, 0.4, ax + e, H - 0.2, azc); D.box(1.4, 0.3, 0.02, ax, H - 0.55, azc); ixSign([names[i % names.length]], 1.36, 0.26, K.sign[0], K.sign[1], ax, H - 0.55, azc - 0.012); const b = ixSign([names[i % names.length]], 1.36, 0.26, K.sign[0], K.sign[1], ax, H - 0.55, azc + 0.012, 0); void b; });
  wall.forEach((t) => { D.box(0.03, 0.86, 1.36, x1 - 0.015, 2.05, z0 + 2.9); ixSign(t, 1.3, 0.8, K.sign[0], K.sign[1], x1 - 0.035, 2.05, z0 + 2.9, -Math.PI / 2); });
  // the way in: a ribbed mat, security gates, baskets, and (in a corner store) the cash machine
  roomAdd(bevelBox(2.4, 0.014, 1.25, 0.004), roomMat('#1b1c1e', 0, { rough: 0.95 }), 0, 0.007, z0 + 0.8); for (let i = 0; i < 22; i++) D.box(0.025, 0.004, 1.15, -1.1 + i * 0.105, 0.0155, z0 + 0.8, 0, 0);
  if (th === 'tech' || th === 'pharmacy' || th === 'gift' || th === 'books') for (const s of [-1.75, 1.75]) { W(bevelBox(0.05, 1.45, 0.42, 0.02), s, 0.76, z0 + 1.2); D.box(0.1, 0.05, 0.5, s, 0.025, z0 + 1.2); RP('screen').box(0.052, 0.02, 0.3, s, 1.42, z0 + 1.2, 0, 0); ROOM.solids.push({ x0: s - 0.05, x1: s + 0.05, z0: z0 + 0.95, z1: z0 + 1.45 }); }
  if (th === 'grocery' || th === 'pharmacy') { for (let i = 0; i < 6; i++) prop('plastic_crate_03', -2.3, 0.02 + i * 0.06, z0 + 0.6, 0.02 * i, { s: 0.95, solid: i ? null : [0.24, 0.16] }); }
  if (th === 'grocery' && r() < 0.75) {
    const ax = x1 - 0.38, az = z0 + 1.75; D(bevelBox(0.6, 1.5, 0.55, 0.03), ax, 0.75, az); RP(['#1f4f7a', '#2f5a44', '#7a2a22'][shop.bi % 3])(bevelBox(0.62, 0.22, 0.57, 0.03), ax, 1.58, az); RP('screen').box(0.01, 0.2, 0.28, ax - 0.304, 1.28, az, 0, 0); RP('steel').box(0.05, 0.02, 0.36, ax - 0.31, 1.03, az); for (let k = 0; k < 12; k++) W.box(0.012, 0.022, 0.03, ax - 0.303, 0.98 - Math.floor(k / 3) * 0.032, az - 0.04 + (k % 3) * 0.04, 0, 0.003); RP('black').box(0.02, 0.03, 0.2, ax - 0.3, 0.72, az);
    ixSign(['ATM'], 0.4, 0.16, '#14202c', '#ffffff', ax - 0.312, 1.58, az, -Math.PI / 2); ROOM.solids.push({ x0: ax - 0.32, x1, z0: az - 0.3, z1: az + 0.3 });
    addSpot(ax - 1.0, az, 'ATM: your bank account', () => (typeof bankApp === 'function' ? bankApp() : null));
  }
  if (r() < 0.35) prop('WetFloorSign_01', 1.9, 0, -1.9, 0.5);
}

// ---------------------------------------------------------------- customers
function addShopper(seed, x, z) {
  const p = addRoomPerson(seed, x, z, Math.random() * TAU, 'shopper', 'Walk_Loop');
  p.wander = { to: null, wait: Math.random() * 2, stops: 2 + Math.floor(Math.random() * 4) };
  return p;
}
// somewhere to stand: a grid of open floor (worked out once the room's built, and mirrored)
function shopWalk() {
  if (ROOM.walk) return ROOM.walk;
  const b = ROOM.box, out = [];
  for (let x = b.x0 + 0.7; x < b.x1 - 0.6; x += 0.8) for (let z = b.z0 + 1.6; z < b.z1 - 0.6; z += 0.8) if (!roomBlockedAt(x, z) && !roomBlockedAt(x + 0.3, z) && !roomBlockedAt(x - 0.3, z)) out.push([x, z]);
  return (ROOM.walk = out);
}
function lineClear(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0); for (let s = 0.3; s < L; s += 0.3) if (roomBlockedAt(x0 + (x1 - x0) * s / L, z0 + (z1 - z0) * s / L)) return false; return true; }
function shopperStep(p, d) {
  const m = p.model, W = p.wander;
  if (p.g.position.y !== STORE_Y) p.g.position.y = STORE_Y;
  if (W.wait > 0) {
    W.wait -= d;
    personPlay(m, W.anim || 'Idle_Loop', 0.35);
    if (W.face != null) { p.yaw += wrapPi(W.face - p.yaw) * Math.min(1, d * 4); p.g.rotation.y = p.yaw; }
    if (W.wait <= 0 && W.gone) { scene.remove(p.g); m.mixer.stopAllAction(); p.on = false; ROOM.people.splice(ROOM.people.indexOf(p), 1); }
    return;
  }
  const c = ROOM.counter, door = { x: 0, z: ROOM.box.z0 + 0.5 };
  if (!W.to) {
    if (W.stops <= 0 && !W.paid) W.to = { x: c.x - 0.3, z: c.z - 1.55, act: 'pay' };
    else if (W.stops <= 0) W.to = { x: door.x, z: door.z, act: 'leave' };
    else {
      const pts = shopWalk().filter((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 7 && Math.hypot(q[0] - p.x, q[1] - p.z) > 1.2 && lineClear(p.x, p.z, q[0], q[1]));
      if (!pts.length) { W.wait = 1; W.stops--; return; }
      const q = pts[Math.floor(Math.random() * pts.length)]; W.to = { x: q[0], z: q[1], act: 'browse' };
    }
  }
  const dx = W.to.x - p.x, dz = W.to.z - p.z, L = Math.hypot(dx, dz);
  if (L < 0.25) {
    const act = W.to.act; W.to = null;
    if (act === 'browse') { W.stops--; W.wait = 2 + Math.random() * 4; W.anim = Math.random() < 0.45 ? 'Interact' : 'Idle_Loop'; W.face = p.yaw + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2; }
    else if (act === 'pay') { W.paid = true; W.wait = 3 + Math.random() * 3; W.anim = 'Interact'; W.face = Math.atan2(c.x - p.x, (c.z - 0.6) - p.z); sfx.beep && Math.random() < 0.5 && setTimeout(() => FOOT.store && sfx.beep(), 1500); }
    else { W.gone = true; W.wait = 0.01; }
    return;
  }
  // walk there, unless you're in the way (people wait for you to move)
  const sp = 1.15, nx = p.x + dx / L * sp * d, nz = p.z + dz / L * sp * d;
  if (Math.hypot(FOOT.x - nx, FOOT.z - nz) < 0.75 || (W.to.act === 'browse' && roomBlockedAt(nx, nz))) { W.blocked = (W.blocked || 0) + d; personPlay(m, 'Idle_Loop', 0.3); if (W.blocked > 1.5) { W.blocked = 0; if (W.to.act === 'browse') W.to = null; if (Math.random() < 0.3) say(p, pick(Math.random, ['Excuse me', 'Sorry, just…', 'Pardon me']), false); } return; }
  W.blocked = 0;
  p.x = nx; p.z = nz; p.g.position.x = nx; p.g.position.z = nz;
  const face = Math.atan2(dx, dz); p.yaw += wrapPi(face - p.yaw) * Math.min(1, d * 8); p.g.rotation.y = p.yaw;
  personPlay(m, 'Walk_Loop', 0.25, 1.15 / 1.3);
}
// now and then someone comes in off the street
function shopTraffic(d) {
  if (ROOM.alarm || ROOM.reported || ROOM.people.some((q) => q.cower && !q.dead)) return;
  ROOM.shopperT -= d;
  if (ROOM.shopperT > 0) return;
  ROOM.shopperT = 10 + Math.random() * 14;
  if (ROOM.people.filter((q) => q.wander).length >= 4) return;
  const p = addShopper((ROOM.shopSeed || 1) * 7 + Math.floor(Math.random() * 1e5), (Math.random() - 0.5) * 1.2, ROOM.box.z0 + 0.6);
  p.yaw = 0; p.g.rotation.y = 0; p.wander.wait = 0;
  sfx.ding && sfx.ding(0.3);          // (somebody else coming in: softly)
}
