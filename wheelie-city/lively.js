'use strict';
// Wheelie City — streets with something going on (a city with `lively` in core.js: Los Angeles, whose streets are so wide that what
// fills New York leaves them empty).
//   livelyParks    where a food truck stands (asked by map.js before it parks cars there)
//   livelyStreets  along the roads of one tile: food trucks and who's queueing, ice cream and coffee carts, dancers with a
//                  crowd round them, banners on the lamp posts, the stars in the pavement; called by dressStreets (clutter.js)
//   livelyFront    a café's terrace before a shop: tables, chairs, parasols; called by streetFront (street.js)
//   livelySeat     somewhere to be, for someone just arriving: on a terrace, in a queue, watching (carry.js seats)
// Trucks, carts, tables and the boombox are the licensed models the game already has; the parasols, awnings, banners and pictures
// are made here. Everything goes where the map's own numbers put it, so two players see the same street.
const LIVELY = { mat: null, star: null };
const PARASOLS = { parasol: ['#e9e1cf', '#e9e1cf'], parasol_red: ['#a8362b', '#e6ddcb'], parasol_teal: ['#1f7d80', '#e6ddcb'], parasol_sun: ['#d9962e', '#d9962e'] };
Object.assign(FIT_KINDS, { parasol: 130, parasol_red: 130, parasol_teal: 130, parasol_sun: 130 }); Object.assign(STREET_KINDS, { boombox: 45, coffee: 90 }); Object.assign(FIT_KINDS, { boombox: 45, coffee: 90 });
const FIT_FROM = { boombox: 'boombox', coffee: 'CoffeeCart_01' };          // (these two live with the things in rooms)
for (const k in PARASOLS) STREET_LOOSE[k] = [0.3, 1.1]; STREET_LOOSE.boombox = [0.35, 0.5];
const more = (p) => (C.lively ? p + (1 - p) * 0.5 : p);          // a chance, better in a lively city

// ---------------------------------------------------------------- made here
// a market parasol: eight panels sagging between their ribs, a hem, struts, a pole in a heavy foot
function parasolBuild([c0, c1]) {
  const b = new GeoBuf(true), A = _pc(c0), B = _pc(c1), wood = _pc('#6b4a2e'), iron = _pc('#3a3c3f'), R = 1.32, top = 2.72, rim = 2.24, tri = (p, q, r, col) => { const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], bx = r[0] - p[0], by = r[1] - p[1], bz = r[2] - p[2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1, s = ny < 0 ? -1 : 1; for (const v of s > 0 ? [p, q, r] : [p, r, q]) b.v(v[0], v[1], v[2], nx / l * s, ny / l * s, nz / l * s, col); };
  const at = (k, f, sag) => { const a = k * TAU / 8, r = R * f; return [Math.cos(a) * r, top - (top - rim) * (f * 0.82 + 0.18 * f * f) - sag * f * f, Math.sin(a) * r]; };
  for (let k = 0; k < 8; k++) {
    const col = k % 2 ? B : A; let p = null;
    for (const f of [0, 0.36, 0.7, 1]) { const q = [at(k, f, 0), at(k + 0.5, f, 0.05), at(k + 1, f, 0)]; if (p) for (const i of [0, 1]) { if (f > 0.36) { tri(p[i], q[i], q[i + 1], col); tri(p[i], q[i + 1], p[i + 1], col); } else tri(p[1], q[i], q[i + 1], col); } p = q; }
    for (const i of [0, 1]) { const u = p[i], v = p[i + 1], a = (k + 0.25 + i * 0.5) * TAU / 8, nx = Math.cos(a), nz = Math.sin(a), h = 0.15; for (const w of [[u, 0], [v, 0], [v, h], [u, 0], [v, h], [u, h]]) b.v(w[0][0], w[0][1] - w[1], w[0][2], nx, 0, nz, col); }
    const e = at(k, 0.96, 0), m = at(k, 0.52, 0), a = k * TAU / 8, w = 0.011, sx = -Math.sin(a) * w, sz = Math.cos(a) * w, bar = (p0, p1) => { for (const v of [[p0, 1], [p1, 1], [p1, -1], [p0, 1], [p1, -1], [p0, -1]]) b.v(v[0][0] + sx * v[1], v[0][1], v[0][2] + sz * v[1], 0, -1, 0, wood); };
    bar([0, top - 0.05, 0], [e[0], e[1] - 0.03, e[2]]); bar([0, 1.98, 0], [m[0], m[1] - 0.03, m[2]]);
  }
  const tube = (r0, r1, y0, y1, col, n = 10) => { for (let k = 0; k < n; k++) { const a0 = k * TAU / n, a1 = (k + 1) * TAU / n, P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r], v = [P(a0, r0, y0), P(a0, r1, y1), P(a1, r1, y1), P(a1, r0, y0)]; for (const i of [0, 1, 2, 0, 2, 3]) { const a = i === 0 || i === 1 ? a0 : a1; b.v(...v[i], Math.cos(a), 0, Math.sin(a), col); } b.v(0, y1, 0, 0, 1, 0, col); b.v(...v[2], 0, 1, 0, col); b.v(...v[1], 0, 1, 0, col); } };
  tube(0.024, 0.024, 0.05, top + 0.05, wood); tube(0.27, 0.25, 0, 0.07, iron, 16); tube(0.045, 0.045, 0.07, 0.34, iron); tube(0.04, 0.012, top - 0.01, top + 0.1, wood, 8);
  const geo = b.build(); geo.computeBoundingSphere(); return { geo, mat: LIVELY.cloth || (LIVELY.cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide })), size: [R * 2, top + 0.1, R * 2] };
}
function livelyLoad() { for (const k in PARASOLS) if (!FITS.got[k]) FITS.got[k] = parasolBuild(PARASOLS[k]); }
// one sheet of pictures: banners, truck signs, menus, a look into the kitchen, the stars
const LV_CELL = (k, i) => (k === 'ban' ? [i * 128, 0, 128, 384] : k === 'sign' ? [(i % 2) * 512, 384 + (i >> 1) * 128, 512, 128] : k === 'menu' ? [i * 160, 640, 160, 224] : k === 'hatch' ? [0, 864, 512, 160] : [768 + (i % 2) * 128, 768 + (i >> 1) * 128, 128, 128]).map((v) => v / 1024);
const LV_TRUCK = [['TACOS EL SOL', '#d9402f', '#ffe9b8', '#b9341f'], ['SMASH BURGERS', '#1b1b1d', '#ffcf3d', '#2c2d31'], ['SEOUL BOWL', '#157a78', '#fff4dc', '#11605f'], ['BIRRIA & CO', '#e39a1f', '#30160c', '#c9851a']];
function livelyMats() {
  if (LIVELY.mat) return; const cv = document.createElement('canvas'); cv.width = cv.height = 2048; const c = cv.getContext('2d'); c.scale(2, 2);
  const cell = (k, i, f) => { const [x, y, w, h] = LV_CELL(k, i).map((v) => v * 1024); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle'; f(w, h); c.restore(); };
  const T = (s, x, y, size, col, max, face = '"Arial Black", Impact, Arial, sans-serif', w = 'bold') => { c.fillStyle = col; c.font = `${w} ${size}px ${face}`; c.fillText(s, x, y, max); };
  // banners: sunset stripes, a palm, waves, flat colours
  const BAN = [['LOS ANGELES', 'sun', '#f0883a', '#e2445c', '#3a2a5e'], ['STREET FOOD FRIDAYS', 'flat', '#1d7f82', '#f6d27a', '#fff4dc'], ['CITY OF ANGELS', 'palm', '#f4b13f', '#d9482f', '#2a1c2e'], ['SUMMER NIGHTS', 'moon', '#2b2d6e', '#e2467c', '#fbe3b0'], ['ART WALK', 'dots', '#efe6d2', '#d8433a', '#1f6f8b'], ['THE PACIFIC', 'wave', '#8fd0d6', '#1f6f9b', '#f7efdc'], ['MUSIC WEEK', 'bars', '#d8433a', '#f2b63c', '#fff1d6'], ['HELLO SUNSHINE', 'sun', '#f7cf5c', '#ee7f3b', '#7a2b3a']];
  BAN.forEach(([s, kind, a, b, ink], i) => cell('ban', i, (w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, kind === 'flat' || kind === 'dots' || kind === 'bars' ? a : b); c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (kind === 'sun' || kind === 'palm' || kind === 'moon') { c.fillStyle = kind === 'moon' ? '#fbe3b0' : '#ffe7a6'; c.beginPath(); c.arc(w / 2, 150, 40, 0, TAU); c.fill(); if (kind === 'sun') { c.fillStyle = b; for (let k = 0; k < 4; k++) c.fillRect(0, 152 + k * 11, w, 2.5 + k); } }
    if (kind === 'palm' || kind === 'sun') { c.strokeStyle = c.fillStyle = ink; c.lineWidth = 6; c.beginPath(); c.moveTo(72, 262); c.quadraticCurveTo(76, 190, 60, 138); c.stroke(); for (let k = 0; k < 8; k++) { const t = k * TAU / 8 + 0.2, x = Math.cos(t) * 42, y = Math.sin(t) * 22; c.lineWidth = 5; c.beginPath(); c.moveTo(60, 138); c.quadraticCurveTo(60 + x * 0.6, 126 + y * 0.6, 60 + x, 142 + y); c.stroke(); } }
    if (kind === 'wave') for (let k = 0; k < 6; k++) { c.strokeStyle = k % 2 ? ink : b; c.lineWidth = 9; c.beginPath(); for (let x = -10; x <= w + 10; x += 6) c.lineTo(x, 110 + k * 26 + Math.sin(x * 0.07 + k) * 9); c.stroke(); }
    if (kind === 'dots') for (let k = 0; k < 22; k++) { c.fillStyle = [b, ink, '#e9a92f'][k % 3]; c.beginPath(); c.arc(20 + hash2(k, 3) * 88, 50 + hash2(k, 4) * 200, 8 + hash2(k, 5) * 18, 0, TAU); c.fill(); }
    if (kind === 'bars') for (let k = 0; k < 7; k++) { const q = 40 + hash2(k, 8) * 150; c.fillStyle = k % 2 ? b : ink; c.fillRect(12 + k * 15.5, 250 - q, 11, q); }
    if (kind === 'flat') { c.fillStyle = b; c.beginPath(); c.arc(w / 2, 170, 52, Math.PI, TAU); c.fill(); c.fillStyle = ink; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(28 + k * 18, 168, 10, 0, TAU); c.fill(); } }
    s.split(' ').forEach((q, k, L) => T(q, w / 2, 318 + (k - (L.length - 1) / 2) * 27, 25, kind === 'wave' ? '#fffaf0' : ink, w - 16));
  }));
  LV_TRUCK.forEach(([s, a, b], i) => { cell('sign', i, (w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.strokeStyle = b; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18); T(s, w / 2, h / 2 + 3, 62, b, w - 50); });
    cell('menu', i, (w, h) => { c.fillStyle = '#17181a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a42'; c.lineWidth = 7; c.strokeRect(3, 3, w - 6, h - 6); T('MENU', w / 2, 28, 24, b === '#30160c' ? '#ffcf3d' : b, w); for (let k = 0; k < 7; k++) { c.fillStyle = '#e9e4d8'; const y = 58 + k * 21; c.fillRect(18, y, 52 + hash2(i, k, 7) * 34, 5); c.fillRect(120, y, 20, 5); c.fillStyle = '#8b8a86'; c.fillRect(18, y + 8, 40 + hash2(i, k, 9) * 44, 2.5); } }); });
  // the kitchen behind the hatch: steel, a hood, warm light, shelves
  cell('hatch', 0, (w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f2d9a6'); g.addColorStop(0.3, '#a98d63'); g.addColorStop(1, '#2b2722'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(210,214,216,.5)'; c.beginPath(); c.moveTo(150, 0); c.lineTo(350, 0); c.lineTo(385, 44); c.lineTo(115, 44); c.fill(); for (const y of [56, 96]) { c.fillStyle = '#6d6f70'; c.fillRect(0, y + 24, w, 4); for (let k = 0; k < 30; k++) { c.fillStyle = ['#b23a2a', '#d9a43a', '#e9e2d0', '#4d6b3c', '#7c8a92'][Math.floor(hash2(k, y) * 5)]; const q = 9 + hash2(k, y, 2) * 14; c.fillRect(6 + k * 17, y + 24 - q, 12, q); } } c.fillStyle = '#54585b'; c.fillRect(0, 132, w, 28); });
  // the stars: charcoal terrazzo, a coral star edged in brass, a brass badge (camera, note, screen, microphone), no names
  for (let i = 0; i < 4; i++) cell('star', i, (w) => {
    c.fillStyle = '#35353a'; c.fillRect(0, 0, w, w); for (let k = 0; k < 260; k++) { c.fillStyle = k % 2 ? 'rgba(200,200,205,.16)' : 'rgba(0,0,0,.25)'; c.fillRect(hash2(k, i, 1) * w, hash2(k, i, 2) * w, 1.4, 1.4); } c.strokeStyle = '#1f1f22'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, w - 2);
    c.beginPath(); for (let k = 0; k < 10; k++) { const t = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 23 : 58; c.lineTo(w / 2 + Math.cos(t) * r, w / 2 + 4 + Math.sin(t) * r); } c.closePath(); c.fillStyle = '#c06a62'; c.fill(); c.strokeStyle = '#c9a358'; c.lineWidth = 2.6; c.stroke();
    c.fillStyle = c.strokeStyle = '#c9a358'; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, w / 2 + 5, 10, 0, TAU); c.stroke(); c.translate(w / 2, w / 2 + 5);
    if (i === 0) { c.fillRect(-6, -2, 8, 6); c.fillRect(3, -1, 3, 4); c.beginPath(); c.arc(-4, -4, 2.4, 0, TAU); c.arc(1, -4, 2.4, 0, TAU); c.fill(); } else if (i === 1) { c.fillRect(1.5, -6, 1.6, 10); c.beginPath(); c.arc(-0.5, 4, 2.7, 0, TAU); c.fill(); } else if (i === 2) { c.strokeRect(-6, -4, 12, 8); } else { c.beginPath(); c.arc(0, -3, 3, 0, TAU); c.fill(); c.fillRect(-0.8, 0, 1.6, 6); }
  });
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  LIVELY.mat = new THREE.MeshLambertMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0, side: THREE.DoubleSide });
  LIVELY.star = drawNearer(new THREE.MeshStandardMaterial({ map: t, color: '#a2a2a2', roughness: 0.7, metalness: 0, envMapIntensity: 0.4, side: THREE.DoubleSide }), 0.999);
}
// an upright picture from a to b as seen from the side (nx, nz) points to
function livelyPic(buf, a, b, y0, y1, nx, nz, k, i) { const [u, v, w, h] = LV_CELL(k, i), e = 0.0008, u0 = u + e, u1 = u + w - e, flip = (b[0] - a[0]) * nz - (b[1] - a[1]) * nx < 0; buf.wall(a[0], a[1], b[0], b[1], y0, y1, nx, nz, null, flip ? u1 : u0, flip ? u0 : u1, 1 - v - h + e, 1 - v - e); }

// ---------------------------------------------------------------- where things go
// where on this side of the street a food truck stands (metres along it), or -1
function livelyParks(e, side) {
  if (!C.lively || !CARS.ok || quality === 'low') return -1; const m = MAP, c = m.eCls[e], L = m.eLen[e]; if (c < 2 || c > 4 || L < 52 || !RC[c].park || m.eFlag[e] & (F_ONEWAY | F_BRIDGE | F_TUNNEL) || m.ePark[e] < 2.1 || hash2(e, side + 5) < 0.25 || hash2(e, side, 951) > 0.5) return -1;
  const a = m.nodeHW[m.eA[e]] + 13, z = L - m.nodeHW[m.eB[e]] - 13; return z - a < 3 ? -1 : a + (z - a) * hash2(e, side, 952);
}
const LV_QUEUE = ['Wait_Loop', 'Text_Loop', 'Idle_Talking_Loop', 'Idle_Loop', 'Wait_Loop'], LV_CROWD = ['Clap_Loop', 'Clap_Loop', 'Cheer_Loop', 'Wait_Loop', 'Laugh_Loop'];
function livelySpot(x, z, yaw, y, o) { seatAdd(x, z, yaw, y); const s = SEATS.get(Math.round(x * 2) + ',' + Math.round(z * 2)); Object.assign(s, o); return s; }
// a table for two: in a chair each, cup in hand
function livelyTable(put, x, z, y, yaw, key) {
  const ux = Math.cos(yaw), uz = -Math.sin(yaw); put('table', x, y, z, yaw);
  for (const k of [1, -1]) { const cx = x + ux * 0.66 * k, cz = z + uz * 0.66 * k, w = yaw - k * Math.PI / 2; put('chair', cx, y, cz, w); if (hash2(key, k, 961) < 0.9) livelySpot(cx, cz, w, y, { chair: _sKey('chair', cx, cz) }); }
}
function livelyFront(put, obs, H, P, k, L, yaw) {
  if (L < 7 || H(k, 971) > 0.34) return false; const gap = 1 + Math.floor(H(k, 972) * 2), kind = Object.keys(PARASOLS)[Math.floor(H(k, 973) * 4)]; let any = false;          // (one colour of parasol to a café; a gap to get to the door by)
  for (let s = 1.9, i = 0; s < L - 1.6 && i < 8; s += 2.75, i++) {
    if (i % 3 === gap) continue; let [x, z] = P(s, 2.05), q = roadQuery(x, z, 22); const room = (d) => q.e < 0 || (!q.in && q.d - q.hw > d); let sun = room(2.75) && buildingAt(x, z, 1.2) < 0;
    if (!sun) { [x, z] = P(s, 0.72); q = roadQuery(x, z, 16); if (!room(2.15)) continue; } if (hitObs(obs, x, z, 0.9) || baseClear(x, z, 0.9)) continue;
    const y = q.e >= 0 && q.d < q.hw + 2.6 && RC[MAP.eCls[q.e]].walk ? CURB : 0, w = yaw + (H(k, i, 974) - 0.5) * 0.4; livelyTable(put, x, z, y, w, H(k, i, 975) * 1e4); if (sun) put(kind, x + Math.sin(yaw) * 0.42, y, z + Math.cos(yaw) * 0.42, H(k, i, 976) * 0.8); any = true;
  }
  return any;
}
// what's on the truck's side: the hatch, a counter, an awning, its name and a menu. Built in the truck's own frame (it leans
// with the street), sd: which side; the ground's height is taken off again here, since the whole tile is laid on it later
const _lvP = new THREE.Vector3(), _lvN = new THREE.Vector3();
function livelyTruck(kit, pics, mt, sd, h) {
  const W = (o, y, z) => { _lvP.set(sd * (1.06 + o), y, z - 1).applyMatrix4(mt); return [_lvP.x, _lvP.y - GH(_lvP.x, _lvP.z), _lvP.z]; }, N = (x, y, z) => { _lvN.set(x * sd, y, z).transformDirection(mt); return [_lvN.x, _lvN.y, _lvN.z]; }, steel = _pc('#aeb4b8'), iron = PART_COL.iron;
  const box = (z0, z1, o0, o1, y0, y1, col) => { for (const [a, b, c, d, n] of [[[o1, y0, z0], [o1, y0, z1], [o1, y1, z1], [o1, y1, z0], [1, 0, 0]], [[o0, y1, z0], [o0, y1, z1], [o1, y1, z1], [o1, y1, z0], [0, 1, 0]], [[o0, y0, z0], [o0, y0, z1], [o1, y0, z1], [o1, y0, z0], [0, -1, 0]], [[o0, y0, z0], [o1, y0, z0], [o1, y1, z0], [o0, y1, z0], [0, 0, -1]], [[o0, y0, z1], [o1, y0, z1], [o1, y1, z1], [o0, y1, z1], [0, 0, 1]]]) kit.q(W(...a), W(...b), W(...c), W(...d), ...N(...n), col); };
  const pic = (z0, z1, y0, y1, k, i) => { const [u, v, w, q] = LV_CELL(k, i), n = N(1, 0, 0), l = sd > 0 ? [z1, z0] : [z0, z1], a = [...W(0.014, y0, l[0]), u, 1 - v - q], b = [...W(0.014, y0, l[1]), u + w, 1 - v - q], c = [...W(0.014, y1, l[1]), u + w, 1 - v], d = [...W(0.014, y1, l[0]), u, 1 - v]; for (const p of [a, b, c, a, c, d]) pics.v(p[0], p[1], p[2], n[0], n[1], n[2], null, p[3], p[4]); };
  const y0 = 1.34, y1 = 2.08, top = 2.3; pic(-1.2, 1.2, y0, y1, 'hatch', 0); pic(-1.2, 1.2, top + 0.05, 2.7, 'sign', h); pic(1.36, 1.86, y0 + 0.02, y0 + 0.72, 'menu', h);
  for (const [z0, z1, a, b] of [[-1.26, 1.26, y0 - 0.06, y0], [-1.26, 1.26, y1, y1 + 0.06], [-1.26, -1.2, y0, y1], [1.2, 1.26, y0, y1]]) box(z0, z1, -0.02, 0.05, a, b, steel);
  box(-1.2, 1.2, 0, 0.4, y0 - 0.1, y0 - 0.06, steel); for (const z of [-1, 0, 1]) box(z - 0.02, z + 0.02, 0, 0.34, y0 - 0.17, y0 - 0.1, iron);
  const c1 = _pc(LV_TRUCK[h][1]), c2 = _pc('#efe7d6'), up = N(0.27, 0.96, 0), dn = N(-0.27, -0.96, 0);
  for (let j = 0; j < 10; j++) { const a = -1.3 + j * 0.26, b = a + 0.26, col = j % 2 ? c2 : c1, A = W(0, top, a), B = W(0, top, b), D = W(1.05, 2.02, b), E = W(1.05, 2.02, a), n = N(1, 0, 0); kit.q(A, B, D, E, ...up, col); kit.q(W(0, top - 0.012, a), W(0, top - 0.012, b), W(1.05, 2.008, b), W(1.05, 2.008, a), ...dn, col); kit.q(W(1.05, 1.89, a), W(1.05, 1.89, b), D, E, ...n, col); }
  for (const z of [-1.28, 1.28]) kit.q(W(0.02, 1.8, z - 0.013), W(0.02, 1.8, z + 0.013), W(1.03, 2.0, z + 0.013), W(1.03, 2.0, z - 0.013), ...up, steel);
}
function livelyStreets(t, segs, put, clear, claim, obs, kit, g, disp) {
  if (!C.lively) return; livelyMats(); livelyLoad(); const m = MAP, pics = new GeoBuf(false, true), stars = new GeoBuf(false, true), iron = PART_COL.iron;
  // banners either side of the lamp posts on the bigger streets, a run of streets sharing two designs
  for (const [x, z] of t.lampAt || []) {
    const q = roadQuery(x, z, 26, (e) => m.eCls[e] >= 2 && m.eCls[e] <= 4); if (q.e < 0) continue; const nm = m.eName[q.e], a = m.px[q.i + 1] - m.px[q.i], b = m.pz[q.i + 1] - m.pz[q.i], l = Math.hypot(a, b) || 1, tx = a / l, tz = b / l, nx = -tz, nz = tx; if (hash2(nm, 981) > 0.8) continue;
    const d = Math.floor(hash2(nm, 982) * 8), y0 = CURB + 3.7, y1 = y0 + 1.75, F = (s, o) => [x + nx * s + tx * o, z + nz * s + tz * o]; F.d = [nx, nz, tx, tz];
    for (const k of [1, -1]) { const i = (d + (k > 0 ? 0 : 3)) % 8, p0 = 0.13 * k, p1 = 0.71 * k; for (const y of [y0 - 0.03, y1]) kit.box(F, Math.min(0, p1 + 0.04 * k), Math.max(0, p1 + 0.04 * k), -0.014, 0.014, y, y + 0.03, iron); livelyPic(pics, F(p0, 0.008), F(p1, 0.008), y0, y1, tx, tz, 'ban', i); livelyPic(pics, F(p0, -0.008), F(p1, -0.008), y0, y1, -tx, -tz, 'ban', i); }
  }
  for (const i of segs) {
    const e = m.pE[i], cls = m.eCls[e], R = RC[cls]; if (!R.walk || cls > 4 || m.eFlag[e] & (F_BRIDGE | F_TUNNEL)) continue;
    const s0 = m.pc[i], s1 = m.pc[i + 1], L = m.eLen[e], a = m.nodeHW[m.eA[e]] + 5, z = L - m.nodeHW[m.eB[e]] - 5, name = m.names[m.eName[e]] || '';
    const each = (step, ph, f) => { for (let s = Math.ceil((s0 - ph) / step) * step + ph; s < s1; s += step) if (s > a && s < z) f(s, Math.round(s)); };
    for (const side of [-1, 1]) {
      const H = (n, k) => hash2(e, n, k * 2 + side), spot = (s, off, pad, r) => { const p = streetPoint(e, s, side, off); return streetFree(p, e, pad) && claim(p.x, p.z, r) ? p : null; };
      // a food truck at the kerb: its hatch open on the pavement, a queue, tables
      const ts = livelyParks(e, side);
      if (ts >= s0 && ts < s1) {
        const M = CARS.H.models.lct, p = streetPoint(e, ts, side, -(M.W / 2 + 0.22)), fx = p.tx * side, fz = p.tz * side, yaw = Math.atan2(fx, fz), h = Math.floor(H(1, 953) * 4), l = M.L / 2 - 0.85;
        if (!hitObs(obs, p.x, p.z, 1.6) && !hitObs(obs, p.x + fx * 2.4, p.z + fz * 2.4, 1.1) && !hitObs(obs, p.x - fx * 2.4, p.z - fz * 2.4, 1.1)) {
          const look = carLook('lct', LV_TRUCK[h][3], { seed: H(1, 954) * 0.85, vary: 0 }), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).premultiply(groundTilt(p.x, p.z)), mt = new THREE.Matrix4().compose(new THREE.Vector3(p.x, roadY(3) + GH(p.x, p.z), p.z), q, new THREE.Vector3(1, 1, 1)), ob = [p.x - fx * l, p.z - fz * l, p.x + fx * l, p.z + fz * l, 'Hit a food truck', 1.05];
          parkedCars.push({ x: p.x, z: p.z, a: yaw, ci: 0, type: 'truck', look, m: mt, ob, t, shut: true }); obs.push(ob);
          livelyTruck(kit, pics, mt, Math.sign(p.nx * Math.cos(yaw) - p.nz * Math.sin(yaw)) || 1, h); const F = (s, o) => [p.x + fx * (s - 1) + p.nx * (o + 1.06), p.z + fz * (s - 1) + p.nz * (o + 1.06)];
          const face = Math.atan2(-p.nx, -p.nz), out = 1.25; for (let j = 0; j < 4; j++) { const [x, z2] = F(0.55 - j * 0.85, j ? out + (H(j, 955) - 0.5) * 0.3 : 0.95); if (buildingAt(x, z2, 0.3) < 0 && !hitObs(obs, x, z2, 0.3)) livelySpot(x, z2, j ? Math.atan2(fx, fz) : face, CURB, { act: j ? LV_QUEUE : ['Idle_Talking_Loop', 'Wait_Loop'] }); }
          for (const u of [3.6, -4.2]) { const c = streetPoint(e, ts + u * side, side, 1.75); if (streetFree(c, e, 0.8) && claim(c.x, c.z, 1.0)) { livelyTable(put, c.x, c.z, CURB, Math.atan2(c.nx, c.nz), H(u, 956) * 1e4); put(Object.keys(PARASOLS)[1 + h % 3], c.x + c.nx * 0.42, CURB, c.z + c.nz * 0.42, H(u, 957)); } }
        }
      }
      // carts on the pavement, somebody behind them and somebody buying
      each(95, side > 0 ? 34 : 76, (s, n) => {
        if (H(n, 911) > 0.65) return; const ice = H(n, 912) < 0.55, p = spot(s, 2.15, 0.75, 1.0); if (!p) return; const yaw = Math.atan2(-p.nx, -p.nz); put(ice ? 'icecream' : 'coffee', p.x, CURB, p.z, ice ? yaw + Math.PI / 2 : yaw); obs.push([p.x - p.tx * 0.6, p.z - p.tz * 0.6, p.x + p.tx * 0.6, p.z + p.tz * 0.6, ice ? 'Hit an ice cream cart' : 'Hit a coffee cart', 0.45]);
        if (!ice) put(H(n, 913) < 0.5 ? 'parasol_red' : 'parasol_sun', p.x + p.tx * 1.35, CURB, p.z + p.tz * 1.35, H(n, 914));
        for (let j = 0; j < 3; j++) { const c = streetPoint(e, s + (j ? (j - 1.5) * 1.1 : 1.15), side, j ? 0.95 : 2.35); if (buildingAt(c.x, c.z, 0.3) < 0) livelySpot(c.x, c.z, j ? Math.atan2(c.nx, c.nz) : yaw, CURB, { act: j ? LV_QUEUE : ['Idle_Talking_Loop', 'Wait_Loop', 'Idle_Loop'] }); }
      });
      // somebody dancing by a boombox, and whoever has stopped to look
      each(190, side > 0 ? 130 : 40, (s, n) => {
        if (H(n, 921) > 0.7) return; const p = spot(s, 1.9, 0.6, 1.3); if (!p) return; const yaw = Math.atan2(-p.nx, -p.nz); put('boombox', p.x + p.tx * 1.0 + p.nx * 0.35, CURB, p.z + p.tz * 1.0 + p.nz * 0.35, yaw);
        const lead = livelySpot(p.x, p.z, yaw, CURB, { act: ['Dance_Loop~1'] }); for (let j = 0; j < 5; j++) { const c = streetPoint(e, s + [-2.5, -2.1, -3.1, 2.3, 2.9][j], side, [0.95, 1.95, 1.5, 1.0, 1.9][j]); if (buildingAt(c.x, c.z, 0.3) < 0 && !hitObs(obs, c.x, c.z, 0.3)) livelySpot(c.x, c.z, Math.atan2(p.x - c.x, p.z - c.z), CURB, { act: LV_CROWD, lead }); }
      });
      // the stars in the pavement
      if (/^(Hollywood Boulevard|Vine Street)$/.test(name)) each(2.3, 1.1, (s, n) => { const c = streetPoint(e, s, side, 1.35), r = 0.46; if (!streetFree(c, e, 0.4)) return; const [u, v, w, h] = LV_CELL('star', Math.floor(H(n, 931) * 4)), V = (al, o, uu, vv) => stars.v(c.x + c.tx * al * r + c.nx * o * r, CURB + 0.008, c.z + c.tz * al * r + c.nz * o * r, 0, 1, 0, null, uu, vv), f = side; const Q = [[-f, -1, u, 1 - v - h], [f, -1, u + w, 1 - v - h], [f, 1, u + w, 1 - v], [-f, 1, u, 1 - v]]; for (const j of [0, 1, 2, 0, 2, 3]) V(...Q[j]); });
    }
  }
  for (const [b, mat, cast] of [[pics, LIVELY.mat, true], [stars, LIVELY.star, false]]) if (!b.empty) { const geo = b.build(), me = new THREE.Mesh(geo, mat); me.castShadow = cast; me.receiveShadow = true; g.add(me); disp.push(geo); }
}

// ---------------------------------------------------------------- people
// where someone arriving could be: the nearer of a few, and never a crowd without its dancer
function livelySeat(L) {
  // (a crowd round a dancer fills up first, then queues and carts, then the terraces)
  const D = L.filter((s) => s.lead && s.lead.who && s.lead.who.on && s.lead.who.seat === s.lead); if (D.length && Math.random() < 0.7) return D[Math.floor(Math.random() * D.length)];
  const A = L.filter((s) => s.act && !s.lead); if (A.length && Math.random() < 0.5) L = A; let b = null, bd = 1e9; for (let i = 0; i < 4; i++) { const s = L[Math.floor(Math.random() * L.length)], d = Math.hypot(s.x - S.x, s.z - S.z); if (d < bd) { bd = d; b = s; } }
  if (b.lead && !(b.lead.who && b.lead.who.on && b.lead.who.seat === b.lead)) { const d = Math.hypot(b.lead.x - S.x, b.lead.z - S.z); return d > 26 && SEATS.size ? b.lead : null; } return b;
}
// what they do there; a change now and then
function livelyAct(p, s, d) { p.poseT = (p.poseT || 0) - d; if (p.poseT <= 0 || !s.act.includes(p.act)) { p.poseT = 5 + Math.random() * 8; p.act = s.act[Math.floor(Math.random() * s.act.length)]; } return p.act; }
// out for a run (by the look of them they could be)
function livelyRun(p) { const F = p.model && p.model.folk; p.run = false; if (!C.lively || !F || F.W.role !== 'street' || p.model.age === 'old' || p.mate || p.idle > 0 || Math.random() > 0.08 + 0.26 * incomeAt(p.x, p.z)) return; p.run = true; p.busy = ''; p.has = F.hold = null; p.v = 2.7 + Math.random() * 0.6; }

// ---------------------------------------------------------------- the cafés' own customers
// a crowd besides the passers-by, who only ever sit at the tables near you: the nearest empty chair first, so tables fill in
// pairs; once you've ridden on they turn up at the next café. (Medium and up: there are no tables on Low)
const CAFE = { n: 0, t: 0, fresh: 0, x: 0, z: 0 };
function cafeFolk() {
  CAFE.n = 0; CAFE.fresh = 4; if (!C.lively || quality === 'low') return; const n = quality === 'ultra' ? 34 : quality === 'high' ? 26 : 14;
  for (let i = 0; i < n; i++) { const r = mulberry(i * 1301 + 77), m = makePed(r, {}), g = new THREE.Group(), body = new THREE.Group(), o = () => new THREE.Object3D(); g.add(body); body.add(m.root); g.scale.setScalar(m.size); g.visible = false; scene.add(g); peds.push({ g, body, model: m, legL: o(), legR: o(), armL: o(), armR: o(), on: false, x: 0, z: 0, yaw: 0, phase: r() * TAU, knock: null, dodge: 0, hitCd: 0, reg: true }); CAFE.n++; }
}
const _cfV = new THREE.Vector3();
const cafeSeen = (x, z) => { const d = camera.getWorldDirection(_cfV), a = x - camera.position.x, b = z - camera.position.z, l = Math.hypot(a, b) || 1, k = Math.hypot(d.x, d.z) || 1; return (d.x * a + d.z * b) / (l * k) > 0.45; };
// too far behind to matter: free to sit somewhere else
function cafeGone(p, dist) {
  if (p.dead || p.knock || p.fight || p.robbed || p.mate || dist < (p.seat ? 88 : 60) || !p.seat && dist < 110 && cafeSeen(p.x, p.z)) return false; if (p.seat) p.seat.who = null; p.seat = null; p.flee = null; p.on = false; p.g.visible = false; return true;
}
function cafeFill(d) {
  const A = CAFE; if (Math.hypot(S.x - A.x, S.z - A.z) > 60) A.fresh = 4; A.x = S.x; A.z = S.z; A.fresh -= d; A.t -= d; if (A.t > 0 || WX.rain > 0.15) return; A.t = 0.07;
  const p = peds.find((q) => q.reg && !q.on), fx = Math.sin(S.psi), fz = Math.cos(S.psi); let b = null, bd = 1e9, far = null, fd = 0;
  for (const s of SEATS.values()) {
    if (!s.chair) continue; const dx = s.x - S.x, dz = s.z - S.z, l = Math.hypot(dx, dz); if (l > 84) continue; const on = s.who && s.who.on && s.who.seat === s, w = l * (dx * fx + dz * fz < -6 ? 1.8 : 1);          // (ahead of you before behind you)
    if (on) { if (s.who.reg && w > fd) { fd = w; far = s; } continue; } if (w >= bd || STREET.gone.has(s.chair) || l < 26 && A.fresh <= 0 && cafeSeen(s.x, s.z)) continue; bd = w; b = s;
  }
  if (!b) return; let q = p; if (!q) { if (!far || fd < bd + 25 || cafeSeen(far.x, far.z) && Math.hypot(far.x - S.x, far.z - S.z) < 60) return; q = far.who; far.who = null; q.seat = null; }
  q.hp = 100; q.bleedT = 0; q.hits = 0; if (q.model.folk.rag) { q.model.folk.rag = null; q.model.cur = q.model.curA = null; } if (!seatTake(q, b)) { q.on = false; q.g.visible = false; }
}
// two at a table take turns to talk
function cafeTalk(p, s, d) { p.talkT = (p.talkT ?? Math.random() * 8) - d; if (p.talkT <= 0) { p.talkT = 4 + Math.random() * 7; p.model.folk.talk = 1.5 + Math.random() * 3; } }
