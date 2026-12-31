'use strict';
// Wheelie City — what stands about in the street: hydrants, bins and rubbish, benches, power poles and their wires, fences,
// café tables, planters, power cabinets; and, made here because nobody gives one away, traffic lights, bus shelters and
// billboards (every advert is for something made up: tools/ads.html). Scans are Poly Haven's (CC0; tools/street.py), drawn
// by the same instancing as the fittings on buildings (fitFrame, fittings.js). Medium and up. Everything goes where the
// map's own numbers put it, so two players see the same street.
//   buildStreet(t, g, disp, segs, obs)   everything along the roads of one tile; called by buildDetail (map.js)
//   streetBack / streetFront             what piles up behind buildings and stands before shops; called by fitBuilding
//   roofAd                               a billboard on a roof; called by buildParts (modular.js)
//   streetFrame(dt)                      adverts light up at night; loose things fly when you ride into them
const STREET_KINDS = { hydrant: 75, hydrant_old: 75, can: 75, can_rust: 75, bench: 80, pole_a: 260, pole_b: 260, pole_c: 260, fence: 120, bag: 65, tyre: 55, box: 55, crate: 60, milk: 50, barrel: 65, barrel_blue: 65,
  covered: 130, table: 65, chair: 65, block: 90, jersey: 90, planter: 60, planter_low: 60, shrub: 55, cabinet: 75, picnic: 85 };
Object.assign(FIT_KINDS, STREET_KINDS);
// loose things: [how wide, how heavy]. Everything else stays put and is as hard as it looks
const STREET_LOOSE = { can: [0.38, 1], can_rust: [0.38, 1], bag: [0.32, 0.8], tyre: [0.32, 1], box: [0.28, 0.4], crate: [0.5, 1.2], milk: [0.3, 0.5], barrel: [0.34, 1.5], barrel_blue: [0.36, 1.3], chair: [0.34, 0.6], table: [0.42, 0.9] };
const LOUD = /can|barrel|bin_city|trolley|cycle|crowd|news|meter/;          // (clangs)
const STREET = { fly: [], near: [], nearT: 0, gone: new Set(), kind: new Map(), key: '', wire: null, chain: null, ad: null };
const _sKey = (k, x, z) => k + '|' + Math.round(x * 10) + '|' + Math.round(z * 10);
const streetKept = (L) => STREET.gone.size ? L.filter((f) => !STREET.gone.has(_sKey(f[0], f[1], f[3]))) : L;
// how well off a street is: 0 poor, 1 ordinary, 2 rich
function streetClass(e) {
  if (STREET.key !== cityKey) { STREET.key = cityKey; STREET.kind.clear(); STREET.gone.clear(); }
  let c = STREET.kind.get(e); if (c === undefined) { const v = streetIncome(e); c = v < 0.3 ? 0 : v > 0.74 ? 2 : 1; STREET.kind.set(e, c); }
  return c;
}
// ---------------------------------------------------------------- materials
function streetMats() {
  if (STREET.ad) return;
  STREET.wire = new THREE.MeshLambertMaterial({ color: '#17181b', side: THREE.DoubleSide });
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
  for (const [w, col] of [[5.5, '#5c6064'], [3, '#b4b9bd']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); for (let i = -256; i <= 512; i += 32) { c.moveTo(i, 0); c.lineTo(i + 256, 256); c.moveTo(i, 256); c.lineTo(i + 256, 0); } c.stroke(); }
  const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.encoding = THREE.sRGBEncoding;
  STREET.chain = new THREE.MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  STREET.ad = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: '#8c8c8c', emissive: '#ffffff', emissiveIntensity: 0 });
  new THREE.TextureLoader().load('wheelie-city/assets/street/ads.webp?v=1', (t) => { t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; STREET.ad.map = STREET.ad.emissiveMap = t; STREET.ad.color.set('#ffffff'); STREET.ad.needsUpdate = true; });
}
// which piece of the sheet: 0-5 wide ones, 6-11 posters
const adCell = (i) => i < 6 ? [(i % 2) * 0.5 + 0.001, (i % 2) * 0.5 + 0.499, 1 - ((i >> 1) + 1) * 0.25 + 0.001, 1 - (i >> 1) * 0.25 - 0.001] : [(i - 6) * 341 / 2048 + 0.001, (i - 6) * 341 / 2048 + 0.165, 0.001, 0.249];
// an upright picture from a to b as seen from the side (nx, nz) points to
function adQuad(buf, ax, az, bx, bz, y0, y1, nx, nz, i) { const [u0, u1, v0, v1] = adCell(i), flip = (bx - ax) * nz - (bz - az) * nx < 0; buf.wall(ax, az, bx, bz, y0, y1, nx, nz, null, flip ? u1 : u0, flip ? u0 : u1, v0, v1); }

// ---------------------------------------------------------------- along the roads
const SPOLE = { step: 36, s: 1.3 };
const poleCity = () => cityKey === 'la' || cityKey === 'miami' || cityKey === 'van';
function streetPoint(e, s, side, off) {
  edgePoint(e, s, EP); const L = Math.hypot(EP.tx, EP.tz) || 1, tx = EP.tx / L, tz = EP.tz / L, nx = -tz * side, nz = tx * side, o = MAP.eHW[e] + off;
  return { x: EP.x + nx * o, z: EP.z + nz * o, nx, nz, tx, tz };
}
// is there room here: nothing built, no water, not on another road
function streetFree(p, e, pad) {
  if (buildingAt(p.x, p.z, pad) >= 0 || landAt(p.x, p.z) === 1) return false;
  const q = roadQuery(p.x, p.z, 8, (e2) => e2 !== e && !RC[MAP.eCls[e2]].path); return !(q.e >= 0 && q.d < q.hw + pad + 0.5);
}
function poleAt(e, s) {
  const m = MAP; if (s < m.nodeHW[m.eA[e]] + 3 || s > m.eLen[e] - m.nodeHW[m.eB[e]] - 3) return null;
  const p = streetPoint(e, s, hash2(e, 5) < 0.5 ? 1 : -1, 0.62); return streetFree(p, e, 0.45) ? p : null;          // (the lamps are on the other side)
}
function wireSpan(buf, ax, ay, az, bx, by, bz, sag, r) {
  const N = 8, L = Math.hypot(bx - ax, bz - az) || 1, px = -(bz - az) / L * r, pz = (bx - ax) / L * r; let a = null;
  for (let i = 0; i <= N; i++) {
    const f = i / N, x = ax + (bx - ax) * f, z = az + (bz - az) * f, y = ay + (by - ay) * f - sag * 4 * f * (1 - f), b = [[x + px, y + r * 0.6, z + pz], [x - px, y + r * 0.6, z - pz], [x, y - r, z]];
    if (a) for (let k = 0; k < 3; k++) { const j = (k + 1) % 3, n = [k === 1 ? -px / r : k === 2 ? px / r : 0, k ? -0.4 : 1, k === 1 ? -pz / r : k === 2 ? pz / r : 0]; for (const q of [a[k], b[k], b[j], a[k], b[j], a[j]]) buf.v(q[0], q[1], q[2], n[0], n[1], n[2]); }
    a = b;
  }
}
function buildStreet(t, g, disp, segs, obs) {
  t.street = null; FITS.dirty = true; if (!facOn()) return; streetMats();
  const m = MAP, out = [], wires = new GeoBuf(), chain = new GeoBuf(false, true), kit = new PartKit(), ads = new GeoBuf(false, true), stops = (m.tStop.get(t.key) || []).map((i) => m.stops[i]), nyc = cityKey === 'nyc';
  const put = (k, x, y, z, yaw, s = 1) => out.push([k, x, y, z, yaw, s, null]), clear = (x, z, r) => !hitObs(obs, x, z, r) && !baseClear(x, z, r) && !stops.some((o) => Math.hypot(o[0] - x, o[1] - z) < 4.5);
  for (const i of segs) {
    const e = m.pE[i], cls = m.eCls[e], R = RC[cls]; if (m.eFlag[e] & (F_BRIDGE | F_TUNNEL)) continue;
    const s0 = m.pc[i], s1 = m.pc[i + 1], L = m.eLen[e], a = m.nodeHW[m.eA[e]] + 5, z = L - m.nodeHW[m.eB[e]] - 5;
    // every `step` metres along this piece of road, starting `ph` in
    const each = (step, ph, f) => { for (let s = Math.ceil((s0 - ph) / step) * step + ph; s < s1; s += step) if (s > a && s < z) f(s, Math.round(s)); };
    if (R.walk) {
      const w = streetClass(e), busy = cls <= 4;
      each(92, 21, (s, n) => { const p = streetPoint(e, s, hash2(e, 501) < 0.5 ? 1 : -1, 0.5); if (!streetFree(p, e, 0.3) || !clear(p.x, p.z, 0.7)) return; put(w === 0 || hash2(e, n, 502) < 0.25 ? 'hydrant_old' : 'hydrant', p.x, CURB, p.z, Math.atan2(-p.nx, -p.nz), 1.05); if (!STREET.gone.has(_sKey(w === 0 || hash2(e, n, 502) < 0.25 ? 'hydrant_old' : 'hydrant', p.x, p.z))) obs.push([p.x, p.z, 0.2, 'Hit a hydrant']); });
      for (const side of [-1, 1]) {
        each(34, side > 0 ? 3.2 : 20.2, (s, n) => {
          if (hash2(e, n, side + 510) > (busy ? 0.66 : 0.13) + (w === 0 ? 0.12 : 0)) return; const p = streetPoint(e, s, side, 0.5); if (!streetFree(p, e, 0.35) || !clear(p.x, p.z, 0.5)) return;
          put(busy && w > 0 ? 'bin_city' : w === 0 || hash2(e, n, 512) < 0.2 ? 'can_rust' : 'can', p.x, CURB, p.z, hash2(e, n, 513) * 6.28);
          if (hash2(e, n, 514) < (w === 0 ? 0.7 : nyc ? 0.5 : w === 2 ? 0.04 : 0.2)) { const q = streetPoint(e, s + 0.85, side, 0.55); put('bag', q.x, CURB, q.z, hash2(e, n, 515) * 6.28, 0.9 + hash2(e, n, 516) * 0.4); }
        });
        // what's put out for the bin lorry: heaps of bags in New York, and a few wherever nobody looks after things
        if (nyc || w === 0) each(46, side > 0 ? 9 : 31, (s, n) => {
          if (hash2(e, n, side + 520) > (nyc ? 0.34 : 0.26)) return; const c = 3 + Math.floor(hash2(e, n, 521) * 5);
          for (let j = 0; j < c; j++) { const p = streetPoint(e, s + (j % 4) * 0.52, side, 0.42 + (j > 3 ? 0.2 : hash2(e, n + j, 522) * 0.25)); if (streetFree(p, e, 0.3) && clear(p.x, p.z, 0.35)) put(j && hash2(e, n + j, 523) < 0.24 ? 'box' : 'bag', p.x, CURB + (j > 3 ? 0.34 : 0), p.z, hash2(e, n + j, 524) * 6.28, 0.85 + hash2(e, n + j, 525) * 0.5); }
        });
        if (busy) each(58, side > 0 ? 14 : 42, (s, n) => {
          if (hash2(e, n, side + 530) > more(0.5)) return; const p = streetPoint(e, s, side, 2.3); if (!streetFree(p, e, 0.7) || !clear(p.x, p.z, 1.2)) return;
          put('bench', p.x, CURB, p.z, Math.atan2(-p.nx, -p.nz)); seatAdd(p.x, p.z, Math.atan2(-p.nx, -p.nz), CURB); obs.push([p.x - p.tx * 0.95, p.z - p.tz * 0.95, p.x + p.tx * 0.95, p.z + p.tz * 0.95, 'Hit a bench', 0.25]);
        });
        each(130, side > 0 ? 27 : 92, (s, n) => { if (hash2(e, n, side + 540) > 0.4) return; const p = streetPoint(e, s, side, 2.35); if (!streetFree(p, e, 0.35) || !clear(p.x, p.z, 0.8)) return; put('cabinet', p.x, CURB, p.z, Math.atan2(-p.nx, -p.nz)); obs.push([p.x, p.z, 0.3, 'Hit a power box']); });
        // wire fences round the yards of the industrial parts, with gaps to get in by; and before homes on poorer streets
        const bare = hoodBare(e, side);
        each(1.98, 0, (s, n) => {
          const run = Math.floor(s / 31.68), at = Math.floor((s - run * 31.68) / 1.98 + 0.01); if (at > 11 || hash2(e, run * 2 + side, 550) > 0.72) return;
          const mid = streetPoint(e, clamp(run * 31.68 + 12, 0, L), side, 0), b = [7, 13, 20, 28].map((o) => buildingAt(mid.x + mid.nx * o, mid.z + mid.nz * o, 0)).find((v) => v >= 0); if (b === undefined) return; const works = buildingStyle(b, m.bH[b]) === 'industrial'; if (!works && !(bare && (m.bKind[b] === 1 || m.bKind[b] === 2))) return;
          const p = streetPoint(e, s, side, 2.85); if (buildingAt(p.x, p.z, 1.2) >= 0 || !streetFree(p, e, 1) || !clear(p.x, p.z, 0.6)) return;
          const ax = p.x - p.tx * 0.99, az = p.z - p.tz * 0.99, bx = p.x + p.tx * 0.99, bz = p.z + p.tz * 0.99; put('fence', p.x, 0, p.z, Math.atan2(p.nx, p.nz)); chain.wall(ax, az, bx, bz, 0.1, 2.4, p.nx, p.nz, null, 0, 3.96, 0, 4.6); obs.push([ax, az, bx, bz, 'Hit a fence', 0.08]);
          if (!works) return; if (at === 11 || at === 0) { const q = streetPoint(e, s + (at ? 2.2 : -2.2), side, 3.2); if (streetFree(q, e, 0.9)) { put(hash2(e, n, 551) < 0.5 ? 'block' : 'jersey', q.x, 0, q.z, Math.atan2(p.nx, p.nz) + (hash2(e, n, 552) - 0.5) * 0.5); obs.push([q.x, q.z, 0.6, 'Hit a concrete block']); } }
          else if (hash2(e, n, 553) < 0.1) { const q = streetPoint(e, s, side, 3.7); put(['tyre', 'barrel', 'barrel_blue', 'crate'][Math.floor(hash2(e, n, 554) * 4)], q.x, 0, q.z, hash2(e, n, 555) * 6.28); }
        });
      }
      // wooden power poles down the quieter streets, wired from one to the next
      if (!busy && poleCity() && L > 60 && w < 2) each(SPOLE.step, 8, (s, n) => {
        const p = poleAt(e, s); if (!p || !clear(p.x, p.z, 0.5)) return; const yaw = Math.atan2(p.tx, p.tz), k = SPOLE.s;
        put(['pole_b', 'pole_b', 'pole_a', 'pole_c'][Math.floor(hash2(e, n, 560) * 4)], p.x, 0, p.z, yaw, k); obs.push([p.x, p.z, 0.18, 'Hit a power pole']);
        const q = poleAt(e, s + SPOLE.step); if (!q) return;
        for (const [o, y, sag] of [[-0.55, 5.86, 0.5], [0.05, 5.86, 0.62], [0.55, 5.86, 0.45], [-0.3, 4.75, 0.7], [0.3, 4.75, 0.6]]) wireSpan(wires, p.x + p.nx * o * k, y * k, p.z + p.nz * o * k, q.x + q.nx * o * k, y * k, q.z + q.nz * o * k, sag, 0.017);
      });
    } else if (R.path) {
      for (const side of [-1, 1]) each(44, side > 0 ? 8 : 30, (s, n) => {
        const h = hash2(e, n, side + 570); if (h > 0.4) return; const far = h < 0.09, p = streetPoint(e, s, side, far ? 3.4 : 0.8); const land = landAt(p.x, p.z); if ((land !== 2 && land !== 4) || !streetFree(p, e, far ? 1.7 : 0.6) || !clear(p.x, p.z, far ? 2 : 1.1)) return;
        const yaw = Math.atan2(-p.nx, -p.nz); if (far) { put('picnic', p.x, 0, p.z, yaw + 1.57); obs.push([p.x, p.z, 1.0, 'Hit a picnic table']); return; }
        put('bench', p.x, 0, p.z, yaw); seatAdd(p.x, p.z, yaw, 0.03); obs.push([p.x - p.tx * 0.95, p.z - p.tz * 0.95, p.x + p.tx * 0.95, p.z + p.tz * 0.95, 'Hit a bench', 0.25]);
        if (h < 0.24) { const q = streetPoint(e, s + 1.9, side, 0.8); if (clear(q.x, q.z, 0.4)) put('can', q.x, 0, q.z, h * 90); }
      });
    } else if (R.hwy && (cls === 0 || cls === 1) && cityKey !== 'van') each(240, 60 + hash2(e, 580) * 90, (s, n) => {
      // a big one on a steel post beside the highway
      if (hash2(e, n, 581) > 0.55) return; const p = streetPoint(e, s, m.eFlag[e] & F_ONEWAY ? 1 : hash2(e, n, 582) < 0.5 ? 1 : -1, 9.5); if (!streetFree(p, e, 6) || hitObs(obs, p.x, p.z, 2)) return;
      const F = (al, o) => [p.x + p.nx * al + p.tx * o, p.z + p.nz * al + p.tz * o]; F.d = [p.nx, p.nz, p.tx, p.tz]; const y = 9, st = PART_COL.rail;
      kit.box(F, -0.42, 0.42, -0.42, 0.42, -1, y, st); kit.box(F, -6.4, 6.4, -0.3, 0.3, y - 0.5, y, st); adFrame(kit, F, -6.9, 6.9, y, 6.9, 0.35, true); kit.box(F, -6.9, 6.9, -0.34, 0.34, y, y + 6.9, PART_COL.iron);
      const [c0, d0] = [F(-6.8, 0.37), F(6.8, 0.37)], [c1, d1] = [F(-6.8, -0.37), F(6.8, -0.37)], w = Math.floor(hash2(e, n, 583) * 6);
      adQuad(ads, c0[0], c0[1], d0[0], d0[1], y + 0.1, y + 6.8, p.tx, p.tz, w); adQuad(ads, c1[0], c1[1], d1[0], d1[1], y + 0.1, y + 6.8, -p.tx, -p.tz, (w + 2) % 6); obs.push([p.x, p.z, 0.6, 'Hit a billboard pole']);
    });
  }
  dressStreets(t, segs, out, put, clear, obs, kit, g, disp);          // (the rest of it: clutter.js)
  const mesh = (buf, mat, cast) => { if (buf.empty) return; const geo = buf.build(), me = new THREE.Mesh(geo, mat); me.castShadow = cast; g.add(me); disp.push(geo); };
  mesh(wires, STREET.wire, false); mesh(chain, STREET.chain, false); mesh(kit.b, MM.parts, true); mesh(ads, STREET.ad, false); t.street = streetKept(out);
}
function hitObs(obs, x, z, r) {
  for (const o of obs) { if (o.length === 4) { if (Math.hypot(o[0] - x, o[1] - z) < o[2] + r) return true; } else { const dx = o[2] - o[0], dz = o[3] - o[1], f = clamp(((x - o[0]) * dx + (z - o[1]) * dz) / (dx * dx + dz * dz || 1e-6), 0, 1); if (Math.hypot(x - o[0] - dx * f, z - o[1] - dz * f) < o[5] + r) return true; } }
  return false;
}

// ---------------------------------------------------------------- round buildings
// before a shop: a café's tables and chairs, planters by the door
function streetFront(put, obs, H, P, k, L, yaw, worn) {
  if (C.lively && worn < 0.6 && livelyFront(put, obs, H, P, k, L, yaw)) return;
  const walkOK = (x, z) => { const q = roadQuery(x, z, 16); return q.e < 0 || q.d - q.hw > 2.9 || (!q.in && !RC[MAP.eCls[q.e]].walk); };
  for (let s = 2.4, i = 0; s < L - 2 && i < 10; s += 3.1, i++) {
    if (baseClear(...P(s, 1.05), 0.6)) continue; const r = H(k, i, 601); if (r > 0.2 && r < 0.8) shopClutter(put, H, P, k, i, s, yaw); const [x, z] = P(s, 1.05); if (r < 0.11 && worn < 0.5 && walkOK(x, z)) { const ux = Math.cos(yaw), uz = -Math.sin(yaw), j = (H(k, i, 602) - 0.5) * 0.5; put('table', x, 0, z, yaw + j); put('chair', x + ux * 0.62, 0, z + uz * 0.62, yaw - 1.57 + j); put('chair', x - ux * 0.62, 0, z - uz * 0.62, yaw + 1.57 - j); if (C.lively) for (const o of [1, -1]) { const cx = x + ux * 0.62 * o, cz = z + uz * 0.62 * o; livelySpot(cx, cz, yaw - o * (1.57 - j), 0, { chair: _sKey('chair', cx, cz) }); } }
    else if (r > 0.87 && worn < 0.3) { const [px, pz] = P(s + 1.1, 0.34); const rq = roadQuery(px, pz, 8); if (rq.in) continue; const y0 = rq.e >= 0 && rq.d < rq.hw + 2.6 && RC[MAP.eCls[rq.e]].walk ? CURB : 0, low = H(k, i, 603) < 0.5, hh = 0.34; put(low ? 'planter_low' : 'planter', px, y0, pz, yaw, 1.1); for (const o of low ? [-0.3, 0.3] : [0]) { const [qx, qz] = P(s + 1.1 + o, 0.34); put('shrub', qx, y0 + hh, qz, yaw + (o > 0 ? 3.14 : 0), 1.15 + H(k, i, 604) * 0.5); } obs.push([px, pz, 0.35, 'Hit a planter']); }
  }
}
// behind a building: what's been thrown out, and now and then a car under a sheet that hasn't moved in years
function streetBack(put, obs, H, P, k, L, yaw, worn, home, mx, mz, nx, nz) {
  if (!home) yardClutter(put, obs, H, P, k, L, yaw, worn);
  const n = home ? 1 : 2; for (let c = 0; c < n; c++) if (H(k, c, 611) < (home ? 0.12 : 0.34) + worn * 0.5) {
    const s0 = 0.9 + H(k, c, 612) * Math.max(0, L - 4), m = 2 + Math.floor(H(k, c, 613) * (3 + worn * 4));
    for (let j = 0; j < m; j++) { const s = s0 + j * 0.62; if (s > L - 0.5) break; const [x, z] = P(s, 0.55 + H(k, c * 9 + j, 614) * 0.4); if (roadQuery(x, z, 6).in || buildingAt(x, z, 0.1) >= 0) continue; const r = H(k, c * 9 + j, 615); put(r < 0.4 ? 'bag' : r < 0.55 ? (worn > 0.3 ? 'can_rust' : 'can') : r < 0.7 ? 'box' : r < 0.78 ? 'milk' : r < 0.86 ? 'crate' : r < 0.93 ? 'tyre' : 'barrel', x, 0, z, H(k, c * 9 + j, 616) * 6.28, r < 0.4 ? 0.9 + H(k, j, 617) * 0.5 : 1); }
  }
  if (L > 7 && H(k, 621) < 0.03 + worn * 0.16) { const [x, z] = P(L / 2, 2), ux = Math.cos(yaw), uz = -Math.sin(yaw); for (const q of [-2.2, 0, 2.2]) if (buildingAt(x + ux * q, z + uz * q, 1.1) >= 0 || roadQuery(x + ux * q, z + uz * q, 9).d < roadQuery(x + ux * q, z + uz * q, 9).hw + 3.4) return; put('covered', x, 0, z, yaw + 1.57); obs.push([x - ux * 1.5, z - uz * 1.5, x + ux * 1.5, z + uz * 1.5, 'Hit a parked car', 0.85]); }
}
// the frame of a big advert: an edge, a walkway to paste from, lamps on arms
function adFrame(K, F, s0, s1, y, hh, o, both) {
  const st = PART_COL.iron, g = PART_COL.rail; for (const sd of both ? [1, -1] : [1]) {
    const O = (a, b) => sd > 0 ? [o + a, o + b] : [-o - b, -o - a]; let [p, q] = O(0, 0.09);
    K.box(F, s0 - 0.12, s1 + 0.12, p, q, y - 0.12, y + 0.04, g); K.box(F, s0 - 0.12, s1 + 0.12, p, q, y + hh - 0.04, y + hh + 0.12, g); K.box(F, s0 - 0.12, s0 + 0.06, p, q, y, y + hh, g); K.box(F, s1 - 0.06, s1 + 0.12, p, q, y, y + hh, g);
    [p, q] = O(0.05, 0.85); K.box(F, s0, s1, p, q, y - 0.42, y - 0.36, st); [p, q] = O(0.81, 0.85); K.box(F, s0, s1, p, q, y + 0.42, y + 0.46, st, false);
    for (let s = s0 + 0.02; s <= s1; s += (s1 - s0 - 0.08) / 6) K.box(F, s, s + 0.04, p, q, y - 0.38, y + 0.44, st);
    for (let i = 0; i < 4; i++) { const s = s0 + (s1 - s0) * (i + 0.5) / 4; [p, q] = O(0.8, 1.7); K.box(F, s - 0.03, s + 0.03, p, q, y - 0.3, y - 0.25, st); [p, q] = O(1.5, 1.8); K.box(F, s - 0.22, s + 0.22, p, q, y - 0.3, y - 0.16, g); }
  }
}
function roofAd(K, ads, I) {
  const { b, xs, zs, n, sgn, h, area, fronts } = I; if (I.h0 < h || !ads || !facOn() || I.pitched || I.dome || I.lift || h < 5 || h > 20 || area < 180) return;
  if (hash2(b, 631) > ({ la: 0.3, vegas: 0.22, nyc: 0.13, miami: 0.07, van: 0.03 }[cityKey] || 0.08)) return; let best = -1, bL = 11;
  for (let k = 0; k < n; k++) { const L = Math.hypot(xs[(k + 1) % n] - xs[k], zs[(k + 1) % n] - zs[k]); if (fronts && fronts[k] && L > bL) { best = k; bL = L; } } if (best < 0) return;
  const k2 = (best + 1) % n, x0 = xs[best], z0 = zs[best], ux = (xs[k2] - x0) / bL, uz = (zs[k2] - z0) / bL, nx = uz * sgn, nz = -ux * sgn, q = roadQuery(x0 + ux * bL / 2 + nx * 5, z0 + uz * bL / 2 + nz * 5, 30, (e) => MAP.eCls[e] <= 4); if (q.e < 0) return;
  const F = (s, o) => [x0 + ux * s + nx * o, z0 + uz * s + nz * o]; F.d = [ux, uz, nx, nz]; const W = Math.min(12, bL - 2.4), s0 = (bL - W) / 2, s1 = s0 + W, y = h + 1.9, o = -1.9, st = PART_COL.iron; if (solidBuildingAt(...F(bL / 2, -3.2), 0) !== b) return;
  for (let i = 0; i < 4; i++) { const s = s0 + 0.4 + (W - 0.8) * i / 3; K.box(F, s - 0.08, s + 0.08, o - 0.2, o, h - 0.1, y + W / 2, st); K.box(F, s - 0.06, s + 0.06, o - 1.5, o - 1.38, h - 0.1, h + 2.2, st); K.box(F, s - 0.05, s + 0.05, o - 1.45, o - 0.1, h + 2.1, h + 2.2, st); }
  for (const f of [0.15, 0.85]) K.box(F, s0, s1, o - 0.16, o - 0.04, y + W / 2 * f, y + W / 2 * f + 0.1, st); K.box(F, s0, s1, o - 0.04, o, y, y + W / 2, PART_COL.rail);
  adFrame(K, F, s0, s1, y, W / 2, o, false); const a = F(s0, o + 0.03), c = F(s1, o + 0.03); adQuad(ads, a[0], a[1], c[0], c[1], y, y + W / 2, nx, nz, Math.floor(hash2(b, 632) * 6));
}

// ---------------------------------------------------------------- made here: traffic lights, street lamps, bus shelters
const _sMerge = (L) => merge(L.map((g) => { if (g.attributes.uv) g.deleteAttribute('uv'); return g; }));
const _sBox = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const _sTube = (pts, r, n = 10, m = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, m, false);
// a column with a flange and bolts at its foot, narrowing on the way up
function _sColumn(r0, r1, h, base) { const c = new THREE.CylinderGeometry(r1, r0, h, 10); c.translate(0, h / 2, 0); const L = [c, _sBox(base, 0.05, base, 0, 0.19, 0)], a = new THREE.CylinderGeometry(r0 * 1.25, r0 * 1.45, 0.5, 10); a.translate(0, 0.42, 0); L.push(a); for (const x of [-1, 1]) for (const z of [-1, 1]) { const b = new THREE.CylinderGeometry(0.022, 0.022, 0.09, 6); b.translate(x * base * 0.38, 0.25, z * base * 0.38); L.push(b); } return L; }
const SGEO = {
  lamp: _sMerge([..._sColumn(0.13, 0.075, 7.4, 0.42), _sTube([[0, 7.3, 0], [0.1, 7.75, 0], [0.7, 7.95, 0], [2.2, 7.93, 0]], 0.05), _sBox(0.14, 0.42, 0.03, 0.12, 1.1, 0),
    (() => { const g = new THREE.SphereGeometry(1, 14, 7, 0, 6.2832, 0, 1.5708); g.scale(0.46, 0.13, 0.19); g.translate(2.55, 7.86, 0); return g; })(), _sBox(0.86, 0.05, 0.36, 2.55, 7.85, 0)]),
  lens: (() => { const g = new THREE.SphereGeometry(1, 12, 6, 0, 6.2832, 1.5708, 1.5708); g.scale(0.32, 0.07, 0.14); g.translate(2.6, 7.83, 0); if (g.attributes.uv) g.deleteAttribute('uv'); return g; })(),
  sigPole: _sMerge([..._sColumn(0.15, 0.11, 6.25, 0.5), _sBox(0.2, 0.3, 0.14, 0, 1.15, 0.16), (() => { const g = new THREE.SphereGeometry(0.115, 8, 4, 0, 6.2832, 0, 1.5708); g.translate(0, 6.25, 0); return g; })()]),
  // three hooded lamps in their case, on a backing plate
  sigHead: _sMerge([_sBox(0.4, 1.24, 0.2, 0, 0, 0.02), _sBox(0.72, 1.56, 0.03, 0, 0, -0.02), _sBox(0.1, 0.3, 0.1, 0, 0.8, -0.05), ...[0.4, 0, -0.4].flatMap((y) => {
    const v = new THREE.CylinderGeometry(0.165, 0.165, 0.19, 14, 1, true, 0.75, 4.78); v.rotateX(Math.PI / 2); v.rotateZ(0); v.translate(0, y, 0.225); const b = v.clone(); b.scale(0.93, 1, 1); const p = b.attributes.position, nn = b.attributes.normal; for (let i = 0; i < p.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); const ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; }
    return [v, b, _sBox(0.36, 0.36, 0.03, 0, y, 0.125)]; })]),
  sigEdge: _sMerge([_sBox(0.72, 0.05, 0.036, 0, 0.755, -0.016), _sBox(0.72, 0.05, 0.036, 0, -0.755, -0.016), _sBox(0.05, 1.56, 0.036, 0.335, 0, -0.016), _sBox(0.05, 1.56, 0.036, -0.335, 0, -0.016)]),
  walkBox: _sMerge([_sBox(0.42, 0.44, 0.2, 0, 0, 0), _sBox(0.46, 0.03, 0.34, 0, 0.23, 0.06), _sBox(0.03, 0.44, 0.3, -0.215, 0, 0.05), _sBox(0.03, 0.44, 0.3, 0.215, 0, 0.05), _sBox(0.1, 0.1, 0.2, 0, 0.1, -0.16)]),
  walkFace: new THREE.PlaneGeometry(0.34, 0.34),
};
// a red hand or a white walking figure, for people crossing
// (both on one picture, hand left and figure right: updateSignals, map.js)
function walkMat() {
  if (STREET.walk) { STREET.walk.color.setScalar(quality === 'ultra' ? 2 : 1); return STREET.walk; }
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const ctx = cv.getContext('2d'); ctx.fillStyle = '#0a0a0b'; ctx.fillRect(0, 0, 128, 64);
  const make = (f, x) => { ctx.save(); ctx.translate(x, 0); f(ctx); ctx.restore(); };
  make((c) => { c.strokeStyle = c.fillStyle = '#ff6a1f'; c.lineCap = 'round'; c.lineWidth = 6; c.beginPath(); for (const [x, y] of [[21, 20], [29, 13], [37, 14], [45, 21]]) { c.moveTo(x, y); c.lineTo(x + (33 - x) * 0.25, 38); } c.moveTo(12, 34); c.lineTo(23, 45); c.stroke(); c.beginPath(); c.ellipse(33, 43, 12, 13, 0, 0, 7); c.fill(); }, 0);
  make((c) => { c.strokeStyle = c.fillStyle = '#f4f8ff'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 6; c.beginPath(); c.arc(35, 11, 5.5, 0, 7); c.fill(); c.beginPath(); c.moveTo(34, 21); c.lineTo(31, 37); c.lineTo(39, 47); c.lineTo(41, 57); c.moveTo(31, 37); c.lineTo(26, 48); c.lineTo(18, 56); c.moveTo(34, 23); c.lineTo(43, 31); c.lineTo(49, 30); c.moveTo(34, 23); c.lineTo(24, 28); c.lineTo(20, 36); c.stroke(); }, 64);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  STREET.walk = new THREE.MeshBasicMaterial({ map: t }); STREET.walk.color.setScalar(quality === 'ultra' ? 2 : 1); return STREET.walk;
}
const _sStop = {};
// a shelter: steel frame, glass back and side, a slatted bench, a lit poster at the end you wait by. +z is away from the road
function busShelter(grp, si) {
  if (!_sStop.frame) {
    const K = new PartKit(), F = (s, o) => [s, o], c = _pc('#4a4f55'), d = _pc('#2b2e32'), w = _pc('#8a5f3a'), wh = _pc('#d9dcde'); F.d = [1, 0, 0, 1];
    for (const x of [-1.85, 0, 1.85]) K.box(F, x - 0.045, x + 0.045, 0.82, 0.91, 0, 2.5, c); for (const x of [-1.85, 1.85]) K.box(F, x - 0.04, x + 0.04, -0.42, -0.34, 0, 2.46, c);
    K.box(F, -2.05, 2.05, -0.72, 1.0, 2.5, 2.56, wh); K.box(F, -2.08, 2.08, -0.75, -0.68, 2.44, 2.64, d); K.box(F, -2.08, 2.08, 0.96, 1.03, 2.44, 2.64, d); for (const x of [-2.08, 2.02]) K.box(F, x, x + 0.06, -0.75, 1.03, 2.44, 2.64, d);
    for (const y of [0.22, 1.02, 2.28]) K.box(F, -1.85, 1.85, 0.84, 0.89, y, y + 0.05, c); for (const y of [0.22, 2.28]) K.box(F, -1.87, -1.83, -0.4, 0.86, y, y + 0.05, c);
    for (let i = 0; i < 4; i++) K.box(F, -1.35, 0.95, 0.3 + i * 0.11, 0.38 + i * 0.11, 0.45, 0.485, w); for (const x of [-1.1, 0.7]) { K.box(F, x - 0.03, x + 0.03, 0.32, 0.7, 0.4, 0.45, d); K.box(F, x - 0.03, x + 0.03, 0.48, 0.54, 0, 0.4, d); }
    K.box(F, 1.78, 1.92, -0.42, 0.86, 0.3, 2.3, d); _sStop.frame = K.b.build();
    const S = new PartKit(); S.box(F, -0.035, 0.035, -0.035, 0.035, 0, 2.95, c); S.box(F, -0.27, 0.27, -0.03, 0.03, 2.25, 2.9, _pc('#1f5fbf')); S.box(F, -0.27, 0.27, -0.032, 0.032, 2.72, 2.76, _pc('#ffffff')); S.box(F, -0.2, 0.2, -0.04, 0.04, 1.25, 1.75, d); S.box(F, -0.17, 0.17, -0.046, 0.046, 1.28, 1.72, _pc('#e8eae6')); _sStop.sign = S.b.build();
    const G = new GeoBuf(); G.wall(-1.82, 0.865, 1.82, 0.865, 0.27, 2.28, 0, -1, null); G.wall(-1.85, -0.36, -1.85, 0.82, 0.27, 2.28, 1, 0, null); _sStop.glass = G.build(); _sStop.ads = {};
  }
  const i = 6 + Math.floor(hash2(si, 641) * 6); if (!_sStop.ads[i]) { const A = new GeoBuf(false, true); adQuad(A, 1.765, -0.36, 1.765, 0.8, 0.38, 2.22, -1, 0, i); adQuad(A, 1.935, -0.36, 1.935, 0.8, 0.38, 2.22, 1, 0, 6 + (i - 5) % 6); _sStop.ads[i] = A.build(); }
  const f = new THREE.Mesh(_sStop.frame, MM.parts); f.castShadow = true; f.receiveShadow = true; grp.add(f, new THREE.Mesh(_sStop.glass, MM.glass), new THREE.Mesh(_sStop.ads[i], STREET.ad));
}

// ---------------------------------------------------------------- every frame
const _sV = new THREE.Vector3();
function streetFrame(d) {
  if (!facOn()) return; if (STREET.ad) STREET.ad.emissiveIntensity = 0.75 * FACU.lit.value; if (LIVELY.mat) LIVELY.mat.emissiveIntensity = 0.42 * FACU.lit.value;
  for (let i = STREET.fly.length - 1; i >= 0; i--) {
    const f = STREET.fly[i], p = f.g.position; f.t += d; if (f.t > 40 || Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 160) { scene.remove(f.g); STREET.fly.splice(i, 1); continue; } if (f.rest) continue;
    f.vy -= 9.81 * d; p.x += f.vx * d; p.y += f.vy * d; p.z += f.vz * d; f.g.rotateOnWorldAxis(f.ax, f.w * d); const g = GH(p.x, p.z) + f.r;
    if (buildingAt(p.x, p.z, f.r * 0.6) >= 0) { p.x -= f.vx * d * 1.5; p.z -= f.vz * d * 1.5; f.vx *= -0.3; f.vz *= -0.3; }
    if (p.y < g) { p.y = g; if (f.vy < -1.6) { f.vy *= -0.34; if (f.loud && f.vy > 0.8) sfx.thump(Math.min(0.25, f.vy * 0.07)); } else f.vy = 0; const k = Math.exp(-2.6 * d); f.vx *= k; f.vz *= k; f.w *= Math.exp(-3.4 * d); if (Math.hypot(f.vx, f.vz) < 0.15 && Math.abs(f.w) < 0.4) f.rest = true; }
  }
  if (typeof FOOT === 'undefined' || (FOOT.on && !FOOT.car)) return;
  const car = FOOT.on && FOOT.car, x = car ? car.x : S.x, z = car ? car.z : S.z, v = car ? DRIVE.v : S.v, psi = car ? DRIVE.yaw : S.psi; if (Math.abs(v) < 1.2 || S.crashed || (!car && S.air && S.y > 0.9)) return;
  STREET.nearT -= d; if (STREET.nearT < 0) { STREET.nearT = 0.2; STREET.near.length = 0; const R = 6 + Math.abs(v) * 0.4; for (const t of tiles.values()) for (const L of [t.street, t.fits]) if (L) for (const f of L) if (STREET_LOOSE[f[0]] && f[2] < 0.6 && Math.abs(f[1] - x) < R && Math.abs(f[3] - z) < R) STREET.near.push([f, L]); }
  const sx = Math.sin(psi), sz = Math.cos(psi), hl = car ? 2.2 : 0.8, hw = car ? 0.95 : 0.24;
  for (let i = STREET.near.length - 1; i >= 0; i--) {
    const [f, L] = STREET.near[i], [r, w] = STREET_LOOSE[f[0]], dx = f[1] - x, dz = f[3] - z, al = dx * sx + dz * sz, sd = dx * sz - dz * sx; if (Math.abs(al) > hl + r || Math.abs(sd) > hw + r) continue;
    STREET.near.splice(i, 1); flingPiece(f, L, v, sx, sz, sd, w);
  }
}
// one thing off the street and into the air. v: how fast it was hit, (sx, sz): which way, sd: how far off centre, w: its weight
function flingPiece(f, L, v, sx, sz, sd, w) {
  {
    const at = L.indexOf(f), G = FITS.got[f[0]]; if (at >= 0) L.splice(at, 1); STREET.gone.add(_sKey(f[0], f[1], f[3])); FITS.dirty = true; if (!G) return;
    if (STREET.fly.length > 26) scene.remove(STREET.fly.shift().g); const h = G.size[1] * (Array.isArray(f[5]) ? 1 : f[5]), g = new THREE.Group(), me = new THREE.Mesh(G.geo, G.mat); me.position.y = -h / 2; me.scale.setScalar(h / G.size[1]); me.castShadow = me.receiveShadow = true; g.add(me); g.position.set(f[1], f[2] + GH(f[1], f[3]) + h / 2, f[3]); g.rotation.y = f[4]; g.userData.baked = true; scene.add(g);
    const q = v * (0.95 / (0.7 + w * 0.5)), sg = Math.sign(sd) || 1, out = (1 + Math.abs(v) * 0.16) * sg; _sV.set(sz, 0, -sx).multiplyScalar(Math.sign(v)).addScaledVector(new THREE.Vector3(sx, 0, sz), sg * 0.4).normalize();
    STREET.fly.push({ g, vx: sx * q + sz * out, vz: sz * q - sx * out, vy: 1.2 + Math.min(5, Math.abs(v) * 0.17) / w, ax: _sV.clone(), w: 2 + Math.abs(v) * 0.45, r: Math.min(h, G.size[0]) * 0.42, t: 0, loud: LOUD.test(f[0]) });
    knockBits(f[0], f[1], f[2], f[3], sx * q, sz * q);
    if (LOUD.test(f[0])) sfx.metal(Math.min(0.45, 0.12 + Math.abs(v) / 50)); else sfx.thump(Math.min(0.35, 0.1 + Math.abs(v) / 60));
  }
}
