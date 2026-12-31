'use strict';
// Wheelie City — the rest of what fills a real pavement (street.js has the first half): parking meters, mailboxes, newspaper
// boxes, bicycles on racks, wheelie bins put out for collection, payphones, skips behind shops, cones and barriers round
// roadworks, scaffolding over the pavement, earth round the trees, and road signs. The models are CC-BY and CC0
// (assets/street/CREDITS.md; tools/clutter.py); signs, scaffolding and tree pits are made here. Medium and up.
//   dressStreets(...)   everything along the roads of one tile; called at the end of buildStreet (street.js)
//   shopClutter / yardClutter   before a shop, behind a building; called by streetFront / streetBack
// People walk 1 to 2 m from the kerb (life.js): things stand by the kerb or by the wall, never between.
const CLUTTER_KINDS = { cone: 90, drum: 100, barricade: 110, barricade_low: 90, closed: 100, crowd: 90, skip: 100, skip_open: 100, skip_low: 100, mailbox: 80, homebox: 65, meter: 60, meter_old: 60, news: 70, news_red: 70, news_gold: 70,
  bin_city: 75, bin_wheel: 70, bins: 70, cycle: 65, cycle_road: 65, cycle_family: 65, rack: 65, phone: 100, icecream: 100, bollard: 65, trolley: 65, cabinet_tall: 75, aboard: 65 };
Object.assign(STREET_KINDS, CLUTTER_KINDS); Object.assign(FIT_KINDS, CLUTTER_KINDS);
// what tips over when it's hit: [how wide, how heavy]
Object.assign(STREET_LOOSE, { cone: [0.24, 0.35], drum: [0.33, 0.7], barricade: [0.6, 1], barricade_low: [0.42, 0.7], closed: [0.5, 0.9], crowd: [0.7, 1.1], meter: [0.1, 1.2], meter_old: [0.1, 1.2], news: [0.26, 1.2], news_red: [0.26, 1.1], news_gold: [0.28, 1.2],
  bin_city: [0.34, 1.4], bin_wheel: [0.33, 0.8], bins: [0.6, 1.3], cycle: [0.5, 0.7], cycle_road: [0.5, 0.5], cycle_family: [0.5, 0.7], trolley: [0.4, 0.7], aboard: [0.4, 0.5], homebox: [0.14, 0.9] });

// ---------------------------------------------------------------- road signs
const CSIGN = { mat: null, cell: { stop: 0, s25: 1, s35: 2, park: 3, walk: 4, right: 5, left: 6, clean: 7, noentry: 8, bOct: 9, bRect: 10, bDia: 11, bRound: 12, hour: 13, works: 14, bus: 15 } };
function signMat() {
  if (CSIGN.mat) return CSIGN.mat; const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d'), F = (w, s) => `${w} ${s}px "Arial Narrow", Arial, Helvetica, sans-serif`;
  const at = (i, f) => { c.save(); c.translate((i % 4) * 256 + 128, (i >> 2) * 256 + 128); c.beginPath(); c.rect(-128, -128, 256, 256); c.clip(); c.textAlign = 'center'; c.textBaseline = 'middle'; f(); c.restore(); };
  const poly = (n, r, a, col) => { c.fillStyle = col; c.beginPath(); for (let k = 0; k < n; k++) c.lineTo(Math.cos(a + k * TAU / n) * r, Math.sin(a + k * TAU / n) * r); c.fill(); };
  const rect = (w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(-w + r, -h); c.arcTo(w, -h, w, h, r); c.arcTo(w, h, -w, h, r); c.arcTo(-w, h, -w, -h, r); c.arcTo(-w, -h, w, -h, r); c.fill(); };
  const text = (s, y, size, col, w = 'bold') => { c.fillStyle = col; c.font = F(w, size); c.fillText(s, 0, y, 200); };
  const plate = (edge) => { rect(96, 122, 14, '#f3f3ee'); rect(91, 117, 11, edge); rect(86, 112, 8, '#f3f3ee'); };
  const O = Math.PI / 8, van = cityKey === 'van', red = '#b3151b', blk = '#15161a';
  at(0, () => { poly(8, 126, O, '#efeeea'); poly(8, 118, O, red); text('STOP', 6, 92, '#f6f5f0'); });
  for (const [i, v] of [[1, van ? '30' : '25'], [2, van ? '50' : '35']]) at(i, () => { plate(blk); if (van) text('MAXIMUM', -74, 42, blk); else { text('SPEED', -82, 46, blk); text('LIMIT', -40, 46, blk); } text(v, van ? 26 : 48, 128, blk); });
  at(3, () => { plate(red); c.lineWidth = 13; c.strokeStyle = blk; c.fillStyle = blk; c.font = F('bold', 104); c.fillText('P', 0, -36); c.strokeStyle = red; c.beginPath(); c.arc(0, -40, 58, 0, TAU); c.moveTo(-41, -81); c.lineTo(41, 1); c.stroke(); text('ANY TIME', 50, 40, red); c.fillStyle = red; c.fillRect(-52, 80, 104, 9); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 72, 84); c.lineTo(s * 48, 68); c.lineTo(s * 48, 100); c.fill(); } });
  at(4, () => { poly(4, 126, 0, blk); poly(4, 119, 0, '#f0b90f'); c.strokeStyle = c.fillStyle = blk; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 12; c.beginPath(); c.arc(4, -58, 12, 0, TAU); c.fill(); c.beginPath(); for (const L of [[[0, -36], [-4, 6], [20, 32], [24, 62]], [[-4, 6], [-14, 34], [-32, 60]], [[0, -32], [22, -8], [38, -12]], [[0, -32], [-24, -16], [-28, 6]]]) L.forEach((p, k) => k ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); });
  for (const [i, s] of [[5, 1], [6, -1]]) at(i, () => { rect(124, 46, 8, '#f3f3ee'); rect(119, 41, 6, blk); c.fillStyle = '#f3f3ee'; c.beginPath(); for (const [x, y] of [[-106, -20], [66, -20], [66, -36], [110, 0], [66, 36], [66, 20], [-106, 20]]) c.lineTo(x * s, y); c.fill(); c.fillStyle = blk; c.font = F('bold', 34); c.fillText('ONE WAY', -18 * s, 2); });
  at(7, () => { plate(red); text('NO', -86, 40, red); text('PARKING', -46, 44, red); text('8 AM - 10 AM', 2, 34, red); text('TUESDAY', 40, 36, red); text('STREET', 74, 27, blk); text('CLEANING', 98, 27, blk); });
  at(8, () => { rect(122, 122, 10, '#f3f3ee'); c.fillStyle = red; c.beginPath(); c.arc(0, 0, 112, 0, TAU); c.fill(); c.fillStyle = '#f3f3ee'; c.fillRect(-78, -17, 156, 34); text('DO NOT', -58, 40, '#f3f3ee'); text('ENTER', 60, 40, '#f3f3ee'); });
  const g = '#8b9094'; at(9, () => poly(8, 126, O, g)); at(10, () => rect(96, 122, 14, g)); at(11, () => poly(4, 126, 0, g)); at(12, () => rect(124, 46, 8, g));
  at(13, () => { plate('#1c6b3a'); text('2 HOUR', -74, 50, '#1c6b3a'); text('PARKING', -22, 46, '#1c6b3a'); text('9 AM - 6 PM', 28, 34, '#1c6b3a'); text('PAY AT METER', 72, 27, '#1c6b3a'); });
  at(14, () => { poly(4, 126, 0, blk); poly(4, 119, 0, '#ee7a16'); text('ROAD', -34, 46, blk); text('WORK', 8, 46, blk); text('AHEAD', 48, 40, blk); });
  at(15, () => rect(122, 122, 10, g));
  // a few years of weather: dirt, and rust under the bolts
  for (let i = 0; i < 1500; i++) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${i % 7 ? '60,52,40' : '120,60,25'},${0.02 + (i % 5) * 0.012})`; const x = (i * 379) % 1024, y = (i * 613) % 1024; c.fillRect(x, y, 1 + i % 4, 4 + (i * 7) % 26); } c.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return CSIGN.mat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.45, metalness: 0, envMapIntensity: 0.5 });
}
// a sheet of metal h metres to a cell, facing (nx, nz), its middle at height y; the grey back of the same shape behind it
function signPlate(buf, x, z, nx, nz, y, h, front, back) {
  for (const [s, i] of [[1, CSIGN.cell[front]], [-1, CSIGN.cell[back]]]) { const ux = nz * s, uz = -nx * s, o = 0.035 + (s > 0 ? 0.006 : 0), r = h / 2, u = (i % 4) / 4, v = 1 - ((i >> 2) + 1) / 4, e = 0.002; buf.wall(x - ux * r + nx * o, z - uz * r + nz * o, x + ux * r + nx * o, z + uz * r + nz * o, y - r, y + r, nx * s, nz * s, null, u + e, u + 0.25 - e, v + e, v + 0.25 - e); }
}

// ---------------------------------------------------------------- along the roads
function dressStreets(t, segs, out, put, clear, obs, kit, g, disp) {
  const m = MAP, van = cityKey === 'van', nyc = cityKey === 'nyc', signs = new GeoBuf(false, true), post = _pc('#7d8386'), used = out.map((f) => [f[1], f[3], f[0] === 'bench' ? 1 : 0.45]);
  // is there room for something r metres across; if so it's taken
  const claim = (x, z, r) => { if (!clear(x, z, r) || baseClear(x, z, r)) return false; for (const u of used) if (Math.abs(u[0] - x) < u[2] + r && Math.abs(u[1] - z) < u[2] + r) return false; used.push([x, z, r]); return true; };
  const box = (x, z, tx, tz, w, d, y0, y1, col) => { const F = (a, o) => [x + tx * a - tz * o, z + tz * a + tx * o]; F.d = [tx, tz, -tz, tx]; kit.box(F, -w, w, -d, d, y0, y1, col); };
  // a post with signs on it: [height, size, front, back]; (nx, nz): the way they face
  const sign = (p, nx, nz, list, h) => { if (!claim(p.x, p.z, 0.12)) return false; box(p.x, p.z, nz, -nx, 0.027, 0.027, 0, CURB + h, post); for (const [y, s, f, b, sx, sz] of list) signPlate(signs, p.x, p.z, sx ?? nx, sz ?? nz, CURB + y, s, f, b); obs.push([p.x, p.z, 0.05, 'Hit a sign post']); return true; };
  const homeBehind = (e, s, side) => { const p = streetPoint(e, s, side, 7), b = buildingAt(p.x, p.z, 5); return b >= 0 && (m.bKind[b] === 1 || m.bKind[b] === 2) ? b : -1; };

  // stop signs where a smaller street meets a bigger one without lights; and one-way streets marked at both ends
  for (const n of m.tNode.get(t.key) || []) {
    if (m.nflag[n] || m.nodeDeg[n] < 3) continue; let top = 0; const legs = [];
    for (let k = m.adjS[n]; k < m.adjS[n + 1]; k++) { const e = m.adj[k] >> 1, R = RC[m.eCls[e]]; if (!R.drive) continue; if (R.hwy || m.eFlag[e] & (F_BRIDGE | F_TUNNEL)) { legs.length = 0; break; } const d = dirFromNode(n, m.adj[k]); legs.push([m.adj[k], e, R, d]); top = Math.max(top, R.rank); }
    if (legs.length < 3) continue; const all = legs.length > 3 && top <= 2 && hash2(n, 7, 801) < 0.55;
    for (const [ent, e, R, d] of legs) {
      if (!R.walk) continue; const away = m.eFlag[e] & F_ONEWAY, leaving = (ent & 1) === 0, stem = !legs.some((q) => q[3] !== d && q[3][0] * d[0] + q[3][1] * d[1] < -0.8), rx = d[1], rz = -d[0], D = m.nodeHW[n] + 1.6; if (D > m.eLen[e] * 0.45) continue;
      const P = (side) => { const o = m.eHW[e] + 0.5; return { x: m.nx[n] + d[0] * D + rx * o * side, z: m.nz[n] + d[1] * D + rz * o * side }; }, ok = (p) => buildingAt(p.x, p.z, 0.2) < 0 && !roadQuery(p.x, p.z, 6).in;
      if (away && leaving) { for (const side of [1, -1]) { const p = P(side); if (ok(p) && sign(p, -d[0], -d[1], [[2.75, 0.95, side > 0 ? 'left' : 'right', 'bRound', rx * side, rz * side]], 2.95)) break; } continue; }
      if (away && !leaving && top > R.rank) { const p = P(-1); if (ok(p)) sign(p, d[0], d[1], [[2.35, 0.76, 'noentry', 'bus', -d[0], -d[1]]], 2.75); }
      if (R.rank < top || all || (stem && legs.length === 3)) { const p = P(1); if (ok(p)) sign(p, d[0], d[1], [[2.45, 0.82, 'stop', 'bOct']], 2.85); }
    }
  }
  const shed = [], tall = obs.filter((o) => o[3] === 'Hit a tree' || o[3] === 'Hit a traffic light' || o[4] === 'Hit a bus shelter' || o[3] === 'Hit a bus stop sign' || o[3] === 'Hit a power pole');
  for (const i of segs) {
    const e = m.pE[i], cls = m.eCls[e], R = RC[cls]; if (!R.walk || m.eFlag[e] & (F_BRIDGE | F_TUNNEL)) continue;
    const s0 = m.pc[i], s1 = m.pc[i + 1], L = m.eLen[e], a = m.nodeHW[m.eA[e]] + 5, z = L - m.nodeHW[m.eB[e]] - 5, w = streetClass(e), busy = cls <= 4, one = m.eFlag[e] & F_ONEWAY;
    const each = (step, ph, f) => { for (let s = Math.ceil((s0 - ph) / step) * step + ph; s < s1; s += step) if (s > a && s < z) f(s, Math.round(s)); };
    // stand something here: sideways to the road by default, its front to whoever walks past
    const spot = (s, side, off, pad, r) => { const p = streetPoint(e, s, side, off); return streetFree(p, e, pad) && claim(p.x, p.z, r) ? p : null; }, yaw = (p, k = 0) => Math.atan2(p.nx, p.nz) + k;
    // scaffolding over the pavement, a whole front long
    each(71, 12, (s, n) => {
      const side = hash2(e, n, 811) < 0.5 ? 1 : -1; if (!busy && !nyc || hash2(e, n, 812) > (nyc ? 0.32 : 0.07)) return; const N = 6, B = 2.4, q0 = streetPoint(e, s, side, 0.4), P = [];
      for (let k = 0; k <= N; k++) { const f = streetPoint(e, s + k * B, side, 0.42), b = streetPoint(e, s + k * B, side, 2.45), mid = streetPoint(e, s + k * B, side, 1.4); if (s + k * B > z || f.tx * q0.tx + f.tz * q0.tz < 0.9995 || !streetFree(b, e, 0.12) || !clear(f.x, f.z, 0.1) || hitObs(tall, mid.x, mid.z, 1.2) || !clear(b.x, b.z, 0.1)) return; P.push([f, b]); }
      const mb = streetPoint(e, s + N * B / 2, side, 5); if (buildingAt(mb.x, mb.z, 1) < 0) return; shed.push([P, B, hash2(e, n, 813)]); for (const [f, b] of P) { used.push([f.x, f.z, 0.3], [b.x, b.z, 0.3]); obs.push([f.x, f.z, 0.06, 'Hit scaffolding'], [b.x, b.z, 0.06, 'Hit scaffolding']); }
    });
    // roadworks in the parking lane: a taper of cones, a board across the front, drums along the side
    if (R.park > 2) each(170, 40, (s, n) => {
      const side = hash2(e, n, 821) < 0.5 || one ? 1 : -1, h = hash2(e, n, 822); if (h > (nyc ? 0.5 : 0.36)) return; const dir = side, at = (k, o) => streetPoint(e, s + k * dir, side, o), len = 14; for (let k = -6; k <= len + 2; k += 2) { const p = at(k, -1.1); if (s + k * dir < a + 3 || s + k * dir > z - 3 || !clear(p.x, p.z, 0.9)) return; }
      const c = (k, o, kind, yw = 0) => { const p = at(k, o); if (claim(p.x, p.z, 0.22)) out.push([kind, p.x, roadY(R.rank), p.z, yw + Math.atan2(p.tx * dir, p.tz * dir), 1, null]); };
      for (let k = 0; k < 5; k++) c(-5 + k * 1.35, -0.35 - k * 0.38, 'cone', hash2(n, k, 823)); c(2.2, -1.15, h < 0.18 ? 'closed' : 'barricade', Math.PI); for (let k = 0; k < 4; k++) c(5 + k * 2.6, -1.95, h < 0.2 ? 'drum' : 'cone', hash2(n, k, 824) * 6); c(len, -1.1, 'barricade_low');
      const p = streetPoint(e, s - 14 * dir, side, 0.5); if (streetFree(p, e, 0.2)) sign(p, -p.tx * dir, -p.tz * dir, [[2.1, 0.95, 'works', 'bDia']], 2.5);
    });
    for (const side of [-1, 1]) {
      const way = one ? 1 : side, H = (n, k) => hash2(e, n, k * 2 + side), parks = R.park && !(hash2(e, side + 5) < 0.25) && !(one && m.ePark[e] < 2.1);
      // speed limits, parking rules, a warning before a crossing
      each(170, side > 0 ? 24 : 110, (s, n) => { if (one && side < 0 || H(n, 830) > 0.7) return; const p = streetPoint(e, s, side, 0.48); if (streetFree(p, e, 0.2)) sign(p, -p.tx * way, -p.tz * way, [[2.35, 0.72, busy ? 's35' : 's25', 'bRect']], 2.72); });
      if (parks) each(46, side > 0 ? 17 : 33, (s, n) => { const h = H(n, 831); if (h > (busy ? 0.6 : 0.3)) return; const p = streetPoint(e, s, side, 0.45); if (streetFree(p, e, 0.2)) sign(p, -p.nx, -p.nz, [[2.2, 0.5, h < 0.2 ? 'park' : h < 0.4 && busy ? 'hour' : 'clean', 'bRect', p.tx * (n % 2 ? 1 : -1), p.tz * (n % 2 ? 1 : -1)]], 2.46); });
      if (busy && a < s1 && z > s0) { const s = side > 0 ? z - 14 : a + 14; if (s > s0 && s <= s1 && H(3, 832) < 0.35) { const p = streetPoint(e, s, side, 0.5); if (streetFree(p, e, 0.2)) sign(p, -p.tx * way, -p.tz * way, [[2.35, 0.86, 'walk', 'bDia']], 2.75); } }
      // parking meters between the cars
      if (busy && parks && hash2(e, side, 833) < (w === 0 ? 0.35 : 0.75)) { const old = w === 0 || hash2(e, 834) < 0.35; each(6.6, 3.3, (s, n) => { if (H(n, 835) < 0.12) return; const p = spot(s, side, 0.36, 0.2, 0.14); if (p) put(old ? 'meter_old' : 'meter', p.x, CURB, p.z, yaw(p, old ? 0 : 0)); }); }
      if (busy) {
        each(47, side > 0 ? 14 : 38, (s, n) => { if (H(n, 840) > more(0.55)) return; const c = 2 + Math.floor(H(n, 841) * 3); for (let k = 0; k < c; k++) { const p = spot(s + k * 0.62, side, 0.5, 0.35, 0.27); if (p) put(['news', 'news_red', 'news_gold'][Math.floor(H(n + k, 842) * 3)], p.x, CURB, p.z, yaw(p, (H(n + k, 843) - 0.5) * 0.16)); } });
        each(43, side > 0 ? 30 : 9, (s, n) => {                                        // a rack with whoever's bicycles are on it
          if (H(n, 850) > (van || nyc ? 0.7 : more(0.5))) return; const p = spot(s, side, 0.6, 0.4, 0.95); if (!p) return; const y = Math.atan2(-p.tz, p.tx); put('rack', p.x, CURB, p.z, y); obs.push([p.x - p.tx * 1.1, p.z - p.tz * 1.1, p.x + p.tx * 1.1, p.z + p.tz * 1.1, 'Hit a bike rack', 0.05]);
          for (const k of [-1, 1]) if (H(n + k, 851) < 0.75) put(['cycle', 'cycle_road', 'cycle_family'][Math.floor(H(n + k, 852) * 3)], p.x + p.nx * 0.2 * k + p.tx * (H(n + k, 853) - 0.5) * 0.7, CURB, p.z + p.nz * 0.2 * k + p.tz * (H(n + k, 853) - 0.5) * 0.7, y + (H(n + k, 854) < 0.5 ? Math.PI : 0));
        });
        each(90, side > 0 ? 58 : 5, (s, n) => { if (w > 1 || H(n, 860) > (van ? 0.15 : 0.45)) return; const p = spot(s, side, 2.42, 0.34, 0.45); if (p) { put('phone', p.x, CURB, p.z, yaw(p, Math.PI)); obs.push([p.x, p.z, 0.32, 'Hit a phone booth']); } });
        each(110, side > 0 ? 63 : 18, (s, n) => { if (H(n, 865) > 0.4) return; const p = spot(s, side, 2.4, 0.3, 0.5); if (p) { put('cabinet_tall', p.x, CURB, p.z, yaw(p, Math.PI)); obs.push([p.x, p.z, 0.32, 'Hit a power box']); } });
        if (w === 2 || hash2(e, side, 870) < 0.2) each(1.7, 0.6, (s, n) => { const run = Math.floor(s / 27), at = s - run * 27; if (at > 10 || hash2(e, run, 871 + side) > 0.35) return; const p = spot(s, side, 0.4, 0.2, 0.14); if (p) { put('bollard', p.x, CURB, p.z, yaw(p)); obs.push([p.x, p.z, 0.11, 'Hit a bollard']); } });
        if (nyc || cityKey === 'vegas') each(230, side > 0 ? 130 : 30, (s, n) => { if (H(n, 875) > 0.4) return; for (let k = 0; k < 4; k++) { const p = spot(s + k * 2.32, side, 0.4, 0.3, 0.6); if (p) put('crowd', p.x, CURB, p.z, yaw(p)); } });
      }
      each(105, side > 0 ? 46 : 80, (s, n) => { if (H(n, 880) > (busy ? 0.65 : 0.3)) return; const p = spot(s, side, 0.6, 0.4, 0.42); if (p) { put('mailbox', p.x, CURB, p.z, yaw(p)); obs.push([p.x, p.z, 0.28, 'Hit a mailbox']); } });
      if (!busy) {
        // collection day comes to some streets: bins out by the kerb. And letter boxes where there are houses
        if (hash2(e, 890) < 0.45) each(15, side > 0 ? 4 : 11, (s, n) => { if (H(n, 891) > 0.55 || homeBehind(e, s, side) < 0) return; const three = H(n, 892) < 0.25, p = spot(s, side, 0.52, 0.4, three ? 0.8 : 0.4); if (!p) return; put(three ? 'bins' : 'bin_wheel', p.x, CURB, p.z, yaw(p, Math.PI + (H(n, 893) - 0.5) * 0.7)); if (!three && H(n, 894) < 0.5) { const q = spot(s + 0.85, side, 0.55, 0.4, 0.36); if (q) put('bin_wheel', q.x, CURB, q.z, yaw(q, Math.PI + (H(n, 895) - 0.5))); } });
        if (!nyc) each(17, side > 0 ? 8 : 1, (s, n) => { if (H(n, 896) > 0.4) return; const b = homeBehind(e, s, side); if (b < 0 || m.bKind[b] !== 1) return; const p = spot(s, side, 0.42, 0.25, 0.2); if (p) put('homebox', p.x, CURB, p.z, yaw(p, Math.PI)); });
        if (busy || cls === 5 || van) each(61, side > 0 ? 29 : 57, (s, n) => { if (H(n, 897) > 0.2) return; const p = spot(s, side, 2.5, 0.35, 0.7); if (p) put(['cycle', 'cycle_road', 'cycle_family'][n % 3], p.x, CURB, p.z, Math.atan2(-p.tz, p.tx)); });
      }
      if (w === 0) each(80, side > 0 ? 57 : 22, (s, n) => { if (H(n, 898) > 0.5) return; const p = spot(s, side, H(n, 899) < 0.5 ? 0.55 : 2.3, 0.4, 0.5); if (p) put('trolley', p.x, CURB, p.z, H(n, 900) * 6.28); });
      // an ice cream cart where the pavement runs along a park or a beach
      each(210, side > 0 ? 66 : 160, (s, n) => { if (H(n, 905) > 0.55) return; const b = streetPoint(e, s, side, 6), l = landAt(b.x, b.z); if (l !== 2 && l !== 4) return; const p = spot(s, side, 2.7, 0.8, 0.9); if (p) { put('icecream', p.x, 0.02, p.z, yaw(p, Math.PI / 2)); obs.push([p.x, p.z, 0.65, 'Hit an ice cream cart']); } });
    }
  }
  livelyStreets(t, segs, put, clear, claim, obs, kit, g, disp);          // (lively.js)
  roughStreets(t, segs, out, claim, obs);          // (hood.js)
  // earth round the trees that grow out of the pavement, in a steel edge
  if (typeof onRoadway === 'function') for (const o of obs.slice()) {
    if (o[3] !== 'Hit a tree' || o.length !== 4) continue; const q = roadQuery(o[0], o[1], 9); if (q.e < 0 || q.in || !RC[m.eCls[q.e]].walk || q.d < q.hw + 0.75 || q.d > q.hw + 2.1) continue;
    const k = q.i, dx = m.px[k + 1] - m.px[k], dz = m.pz[k + 1] - m.pz[k], l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, r = 0.62, y = CURB + 0.012, F = (al, a2) => [o[0] + tx * al - tz * a2, y, o[1] + tz * al + tx * a2];
    kit.q(F(-r, -r), F(r, -r), F(r, r), F(-r, r), 0, 1, 0, PIT_SOIL); for (const [al, a2, w, d] of [[0, r, r + 0.03, 0.03], [0, -r, r + 0.03, 0.03], [r, 0, 0.03, r], [-r, 0, 0.03, r]]) box(o[0] + tx * al - tz * a2, o[1] + tz * al + tx * a2, tx, tz, w, d, CURB - 0.02, CURB + 0.035, PART_COL.iron);
  }
  // the scaffolding: posts on feet, rails, braces, a deck of boards with a painted hoarding round it
  for (const [P, B, h] of shed) {
    const st = _pc('#8e9296'), dk = _pc('#6d5638'), paint = _pc(nyc ? (h < 0.6 ? '#2f5d49' : '#2e4a6b') : '#8a7a5a'), Y = 4.05, N = P.length - 1;
    P.forEach(([f, b], k) => { for (const p of [f, b]) { box(p.x, p.z, p.tx, p.tz, 0.03, 0.03, 0, Y, st); box(p.x, p.z, p.tx, p.tz, 0.13, 0.13, CURB, CURB + 0.05, dk); } const mx = (f.x + b.x) / 2, mz = (f.z + b.z) / 2, l = Math.hypot(b.x - f.x, b.z - f.z) / 2; box(mx, mz, f.tx, f.tz, 0.035, l + 0.15, Y - 0.16, Y - 0.02, st); if (k === 0 || k === N) box(mx, mz, f.tx, f.tz, 0.02, l + 0.3, Y + 0.06, Y + 1.1, paint); });
    const f0 = P[0][0], f1 = P[N][0], b0 = P[0][1], b1 = P[N][1], half = N * B / 2, run = (p, q, o, d, y0, y1, col) => box((p.x + q.x) / 2 + p.nx * o, (p.z + q.z) / 2 + p.nz * o, p.tx, p.tz, half + 0.2, d, y0, y1, col);
    for (const [p, q] of [[f0, f1], [b0, b1]]) { run(p, q, 0, 0.022, 1.15, 1.2, st); run(p, q, 0, 0.022, 2.9, 2.95, st); run(p, q, 0, 0.04, Y - 0.1, Y, st); }
    for (let k = 0; k < 8; k++) run(f0, f1, -0.12 + k * 0.306, 0.148, Y, Y + 0.05, k % 3 ? dk : _pc('#7d6644')); run(f0, f1, -0.3, 0.02, Y + 0.06, Y + 1.1, paint); for (let k = 0; k < N; k++) { const a = P[k][1], c = P[k + 1][1], n = 5; for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, up = k % 2 ? u : 1 - u; box(a.x + (c.x - a.x) * u, a.z + (c.z - a.z) * u, a.tx, a.tz, B / n / 2, 0.014, CURB + 1.05 + up * 1.7, CURB + 1.38 + up * 1.7, st); } }
  }
  if (!signs.empty) { const geo = signs.build(), me = new THREE.Mesh(geo, signMat()); me.castShadow = me.receiveShadow = true; g.add(me); disp.push(geo); }
}
const PIT_SOIL = _pc('#4a3a2b');

// ---------------------------------------------------------------- round buildings
function shopClutter(put, H, P, k, i, s, yaw) { if (H(k, i + 700) > 0.08) return; const [x, z] = P(s + 0.4, 0.62); if (!roadQuery(x, z, 9).in) { const q = roadQuery(x, z, 8); put('aboard', x, q.e >= 0 && q.d < q.hw + 2.6 && RC[MAP.eCls[q.e]].walk ? CURB : 0, z, yaw + 1.2); } }
// skips behind shops and works, square to the wall
function yardClutter(put, obs, H, P, k, L, yaw, worn) {
  if (L < 8 || H(k, 661) > 0.2 + worn * 0.3) return; const s = 2 + H(k, 662) * (L - 5), ux = Math.cos(yaw), uz = -Math.sin(yaw), n = H(k, 663) < 0.3 && L > 12 ? 2 : 1;
  for (let j = 0; j < n; j++) { const [x, z] = P(s + j * 2.4, 1.05); let ok = true; for (const q of [-1, 0, 1]) { const r = roadQuery(x + ux * q, z + uz * q, 9); if (buildingAt(x + ux * q, z + uz * q, 0.35) >= 0 || (r.e >= 0 && r.d < r.hw + 1.2) || hitObs(obs, x + ux * q, z + uz * q, 0.6)) ok = false; } if (!ok) return;
    const c = H(k, j, 664); put(c < 0.4 ? 'skip_low' : c < 0.75 ? 'skip' : 'skip_open', x, 0, z, yaw + (c >= 0.4 && c < 0.75 ? Math.PI / 2 : 0)); obs.push([x - ux * 0.5, z - uz * 0.5, x + ux * 0.5, z + uz * 0.5, 'Hit a dumpster', 0.55]); }
}
