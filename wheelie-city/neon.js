'use strict';
// Wheelie City — the neon city. As the sun goes down each city turns its own colours: glowing lines along rooflines, tower
// corners and shopfronts, tall signs hanging over the pavement, coloured street lamps and windows, light from all of it on
// the walls and the street, and a night sky lit from below in the same colours.
//
//   CYBER[city]   zen, mid, glow, low, cloud   the night sky, from overhead down to the horizon
//                 hemi, gnd, dir               the light it gives: from above, back off the street, and from the moon
//                 tubes, lamps                 the colours of the neon and of the street lamps
//                 share                        how many buildings wear neon
const CYBER = {
  van: { zen: '#0a1030', mid: '#141f5c', glow: '#127f9e', low: '#8a36c8', cloud: '#2a4a94', hemi: '#7f9ad0', gnd: '#46406a', dir: '#a4c4ff', share: 0.62,
    tubes: ['#19e6ff', '#19e6ff', '#7a5cff', '#ff3dbb', '#28ffb4', '#3f8cff'], lamps: ['#ffd9a8', '#7fd8ff', '#a98bff', '#7fd8ff'], words: ['夜市|NIGHT', 'RAMEN', '電脳|CYBER', 'SUSHI', 'KARAOKE', '麺|NOODLE', 'HOTEL', 'ARCADE'] },
  la: { zen: '#0e0a2e', mid: '#1a1650', glow: '#8a2a86', low: '#ff6a3c', cloud: '#6a2470', hemi: '#8590c8', gnd: '#63465e', dir: '#c0b4ff', share: 0.6,
    tubes: ['#ff2d95', '#ff2d95', '#ff7a2a', '#20dcff', '#a44dff', '#ffd02e'], lamps: ['#ffd09a', '#ff8fc8', '#ffb070', '#b39bff'], words: ['MOTEL', 'TACOS', 'SUNSET', 'RECORDS', '夜|CLUB', 'DINER', 'CINEMA', 'ARCADE'] },
  vegas: { zen: '#0b0626', mid: '#1c1248', glow: '#8a2a8c', low: '#ff5a5a', cloud: '#5a2070', hemi: '#8c88cc', gnd: '#6a4460', dir: '#cdbcff', share: 1,
    tubes: ['#ff2d8a', '#36e0ff', '#ffc23a', '#b45cff', '#ff5a2a', '#4dff8a', '#ff2d8a'], lamps: ['#ffd09a', '#ff9ad2', '#c39bff', '#8fdcff'], words: ['CASINO', 'SLOTS', 'JACKPOT', 'POKER', 'BUFFET', 'HOTEL', 'SHOWS', 'WEDDINGS'] },
  miami: { zen: '#0a1238', mid: '#141e5c', glow: '#7a3aa4', low: '#ff7ab0', cloud: '#6a3f96', hemi: '#7fa0d0', gnd: '#5e4a72', dir: '#b8ccff', share: 0.66,
    tubes: ['#ff48b0', '#1fe8f0', '#1fe8f0', '#ff48b0', '#9a6bff', '#ffe14d'], lamps: ['#ffd9b0', '#7fe6f0', '#ff9fd0', '#7fe6f0'], words: ['HOTEL', 'SALSA', 'SURF', 'CUBANO', 'CLUB', 'VICE', 'BEACH', 'COCKTAILS'] },
  nyc: { zen: '#080c28', mid: '#1b1a58', glow: '#4a3ac0', low: '#e04a9a', cloud: '#3a2f86', hemi: '#7f94c8', gnd: '#544462', dir: '#b2bcff', share: 0.55,
    tubes: ['#ff3a7a', '#23c8ff', '#8a5cff', '#ffb52e', '#23c8ff', '#ff3dd0'], lamps: ['#ffd4a0', '#8fc4ff', '#ffd4a0', '#c08fff'], words: ['HOTEL', 'PIZZA', '酒吧|BAR', 'JAZZ', 'DELI', '電影|CINEMA', 'KARAOKE', 'DUMPLINGS'] },
};
const NEON = { key: '', c: null, L: -1 };
// light laid over the picture. (It leaves the picture's alpha alone: that says how much of a mirror the street is, gfx.js)
const ADDLIGHT = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
// this city's colours, ready to use
function cyber() {
  if (NEON.key === cityKey && NEON.c) return NEON.c;
  const q = CYBER[cityKey] || CYBER.la, o = { share: q.share, words: q.words };
  for (const k of ['zen', 'mid', 'glow', 'low', 'cloud', 'hemi', 'gnd', 'dir']) o[k] = new THREE.Color(q[k]);
  for (const k of ['tubes', 'lamps']) o[k] = q[k].map((h) => new THREE.Color(h));
  NEON.key = cityKey; return NEON.c = o;
}
// how much of the night is here: 0 by day, 1 when the lights are on
const neonLit = () => (DAY.dyn ? DAY.lit : C.night ? 1 : C.dusk ? 0.75 : 0);
const neonDark = () => (DAY.dyn ? DAY.n : C.night ? 1 : C.dusk ? 0.4 : 0);

// ---------------------------------------------------------------- paint: some colour among the plain walls, all of it weathered by the sun
(() => {
  const extra = { van: { house: ['#5f7f7c', '#9c6353', '#b59a66'], mid: ['#5f7d84', '#a5735c'] }, la: { house: ['#d9a888', '#9fb3a8', '#d8bd86'], mid: ['#cf9d7e', '#a9b8ae', '#c9a39a'] },
    vegas: { house: ['#c79a78', '#b98f86'], mid: ['#b98a86', '#8f9fb0', '#d0ad7c'] }, miami: { house: ['#edbcc6', '#a9d8cc', '#ecd79e'], mid: ['#eab4c0', '#a4d4d0', '#c8bce0', '#ecd09c'] }, nyc: { house: ['#8f5344', '#66777c', '#a88a62'], mid: ['#93594a', '#64767e', '#a07c58'] } };
  const h = {}, c = new THREE.Color();
  for (const [k, city] of Object.entries(CITIES)) for (const st of ['house', 'mid', 'glass']) {
    city.walls[st] = city.walls[st].map((x) => { c.set(x).getHSL(h); return '#' + c.setHSL(h.h, Math.min(0.7, h.s * 1.08), h.l).getHexString(); });
    if (extra[k][st]) city.walls[st].push(...extra[k][st]);
  }
})();

// ---------------------------------------------------------------- materials
// the glow a tube throws on the wall behind it: bright in the middle, gone at the edges
function neonMaterials() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), im = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const a = Math.abs(y - 31.5) / 31.5, e = Math.min(x, 63 - x) / 5, v = Math.pow(1 - a, 2.4) * Math.min(1, e + 0.15) * 255, o = (y * 64 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0);
  MM.haloTex = new THREE.CanvasTexture(cv);
  MM.halo = new THREE.MeshBasicMaterial({ map: MM.haloTex, vertexColors: true, ...ADDLIGHT, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
  nearer(MM.halo, 0.9985);
  // light from a shopfront lying on the pavement and the road in front of it
  const c2 = document.createElement('canvas'); c2.width = 64; c2.height = 64; const q = c2.getContext('2d'), r = q.createLinearGradient(0, 64, 0, 0); r.addColorStop(0, '#fff'); r.addColorStop(0.3, '#8a8a8a'); r.addColorStop(1, '#000'); q.fillStyle = r; q.fillRect(0, 0, 64, 64);
  { q.globalCompositeOperation = 'multiply'; const e = q.createLinearGradient(0, 0, 64, 0); e.addColorStop(0, '#000'); e.addColorStop(0.22, '#fff'); e.addColorStop(0.78, '#fff'); e.addColorStop(1, '#000'); q.fillStyle = e; q.fillRect(0, 0, 64, 64); }          // (and softly at the ends)
  MM.spillTex = new THREE.CanvasTexture(c2);
  MM.spill = nearer(new THREE.MeshBasicMaterial({ map: MM.spillTex, vertexColors: true, ...ADDLIGHT, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }), 0.994);
  MM.bladeTex = bladeAtlas();
  MM.blade = new THREE.MeshBasicMaterial({ map: MM.bladeTex, toneMapped: false, side: THREE.DoubleSide });
  NEON.L = -1;
}
// the hanging signs: eight to a city, letters one under another in a neon frame
function bladeAtlas() {
  const W = 128, H = 1024, cv = document.createElement('canvas'); cv.width = W * 8; cv.height = H; const g = cv.getContext('2d'), Y = cyber();
  Y.words.forEach((word, i) => {
    const css = '#' + Y.tubes[i % Y.tubes.length].getHexString(), alt = '#' + Y.tubes[(i + 2) % Y.tubes.length].getHexString();
    g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0);
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c0a18'); bg.addColorStop(1, '#171029'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const [w, b, c] of [[7, 26, css], [2.5, 4, '#fff']]) { g.lineWidth = w; g.strokeStyle = c; g.shadowColor = css; g.shadowBlur = b; g.strokeRect(13, 13, W - 26, H - 26); }
    // (the part before the | is drawn larger, on top, in the second colour)
    const [a, b] = word.split('|'), big = b ? [...a] : [], small = [...(b || a)], hs = big.length * 118, fit = Math.min(118, (H - 90 - hs) / small.length); let y = 48;
    const put = (ch, px, col, hh) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${px}px "Archivo","Arial Black","Yu Gothic UI","Noto Sans CJK JP",sans-serif`; for (const [s, c, k] of [[28, col, 1], [10, col, 1], [0, '#ffffff', 0.55]]) { g.shadowColor = col; g.shadowBlur = s; g.globalAlpha = k; g.fillStyle = s ? col : c; g.fillText(ch, W / 2, y + hh / 2, W - 40); } g.globalAlpha = 1; y += hh; };
    for (const ch of big) put(ch, 88, alt, 118); const rest = H - 48 - y, step = Math.min(fit * 1.25, rest / small.length); y += (rest - step * small.length) / 2; for (const ch of small) put(ch, Math.min(92, step * 0.86), css, step);
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
}
// how brightly it all shines now (called whenever the light changes: map.js applyWetness)
function neonGlow() {
  const L = neonLit(); if (!MM.halo || Math.abs(L - NEON.L) < 0.004) return; NEON.L = L; const hdr = !!composer;
  // (switched off by day: the tubes come on with the dusk)
  MM.neon.color.setScalar(lerp(0.95, hdr ? 3.4 : 1.7, L)); MM.neon.visible = L > 0.02; MM.neon.opacity = smooth(0.02, 0.3, L); MM.neon.transparent = MM.neon.opacity < 0.999;
  MM.halo.color.setScalar((hdr ? 0.62 : 0.5) * L); MM.halo.visible = L > 0.03;
  MM.spill.color.setScalar((hdr ? 0.24 : 0.2) * L); MM.spill.visible = L > 0.03;
  MM.blade.color.setScalar(lerp(0.42, hdr ? 2.3 : 1.35, L));
  if (typeof FACU !== 'undefined') FACU.neon.value = L;
  for (const m of underMats()) { m.visible = L > 0.05; m.color.copy(m.userData.c).multiplyScalar((hdr ? 1.5 : 1.0) * L); }
}

// ---------------------------------------------------------------- on the buildings
// one tile's neon: the tubes themselves (seen from far off), and what only matters close by: the glow, the light on the ground, the signs
class NeonTile {
  constructor() { this.tube = new GeoBuf(true); this.halo = new GeoBuf(true, true); this.spill = new GeoBuf(true, true); this.blade = new GeoBuf(false, true); this.n = 0; }
  // a line of neon along a wall, h thick at height y; r: how far its light reaches up and down the wall
  line(x0, z0, x1, z1, nx, nz, y, h, col, r, o = 0.14) {
    const a = nx * o, b = nz * o; this.tube.wall(x0 + a, z0 + b, x1 + a, z1 + b, y - h / 2, y + h / 2, nx, nz, col);
    if (r) { const c = nx * (o - 0.03), d = nz * (o - 0.03); this.halo.wall(x0 + c, z0 + d, x1 + c, z1 + d, y - r, y + r, nx, nz, col, 0, 1, 0, 1); }
  }
  // the same, standing up
  up(x, z, ux, uz, nx, nz, y0, y1, w, col, r, o = 0.14) {
    const a = nx * o, b = nz * o, e = w / 2; this.tube.wall(x - ux * e + a, z - uz * e + b, x + ux * e + a, z + uz * e + b, y0, y1, nx, nz, col);
    if (!r) return; const c = nx * (o - 0.03), d = nz * (o - 0.03), H = this.halo, P = [x - ux * r + c, z - uz * r + d], Q = [x + ux * r + c, z + uz * r + d];
    for (const [p, y, u, v] of [[P, y0, 0, 0], [Q, y0, 0, 1], [Q, y1, 1, 1], [P, y0, 0, 0], [Q, y1, 1, 1], [P, y1, 1, 0]]) H.v(p[0], y, p[1], nx, 0, nz, col, u, v);
  }
}
// I: b, xs, zs (footprint), n, sgn, h (height), h0 (top of the walls that stand on the ground), crown, style, area, pitched
function neonBuilding(N, I) {
  const Y = cyber(), { b, xs, zs, n, sgn, h, h0, crown, style, area } = I, tall = h >= 60, H = (k) => hash2(b, k);
  if (I.pitched || style === 'house' || I.lift || n > 60) return;
  const vegas = cityKey === 'vegas'; if (h < 9 && !(area > 2500 && vegas)) return;
  if (H(611) > (h >= 30 ? Math.min(1, Y.share + 0.2) : Y.share * (style === 'industrial' ? 0.25 : 0.7))) return;
  const c1 = Y.tubes[Math.floor(H(61) * Y.tubes.length)], c2 = Y.tubes[Math.floor(H(62) * Y.tubes.length)], corners = h > 26 && n <= 12 && H(612) < 0.6, bands = h > 40 && H(613) < 0.4, step = 14 + Math.floor(H(614) * 4) * 4, cX = crown ? crown.xs : xs, cZ = crown ? crown.zs : zs;
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n, dx = xs[k2] - xs[k], dz = zs[k2] - zs[k], L = Math.hypot(dx, dz); if (L < 2) continue;
    const ux = dx / L, uz = dz / L, nx = uz * sgn, nz = -ux * sgn;
    N.line(cX[k], cZ[k], cX[k2], cZ[k2], nx, nz, h - 0.75, h >= 30 ? 0.5 : 0.26, c1, h >= 30 ? 3.4 : 1.7, 0.45);
    if (tall) N.line(cX[k], cZ[k], cX[k2], cZ[k2], nx, nz, h - 4, 0.3, c2, 0, 0.3);
    if (bands) for (let y = 12 + step; y < h0 - 6; y += step) N.line(xs[k], zs[k], xs[k2], zs[k2], nx, nz, y, 0.2, c2, 1.5, 0.3);
    if (corners && L > 6) N.up(xs[k] + ux * 0.4, zs[k] + uz * 0.4, ux, uz, nx, nz, 5, Math.min(h0, h) - 1.2, 0.26, H(615) < 0.5 ? c1 : c2, 1.9, 0.3);
  }
}
// the shopfronts of a tile: a line over the windows, its light on the wall and the ground, and here and there a tall sign
function neonFronts(N, t) {
  const Y = cyber(), m = MAP, low = quality === 'low', most = low ? 260 : 700; t.neonAt = [];
  for (const f of t.fronts) {
    if (f.L < 3.2 || N.n > most) continue; const H = (k) => hash2(f.b * 3 + f.k, k), { x0, z0, x1, z1, nx, nz, L } = f, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (buildingAt(mx + nx * 2, mz + nz * 2, 0.3) >= 0) continue; N.n++;
    const col = Y.tubes[Math.floor(hash2(f.b, 203) * Y.tubes.length)], c2 = Y.tubes[Math.floor(H(205) * Y.tubes.length)], on = H(206) < Math.min(0.95, Y.share + 0.25), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    if (on) N.line(x0 + ux * 0.2, z0 + uz * 0.2, x1 - ux * 0.2, z1 - uz * 0.2, nx, nz, 4.05, 0.09, col, 1.25, 0.25);
    if (on && H(207) < 0.4) N.line(x0 + ux * 0.2, z0 + uz * 0.2, x1 - ux * 0.2, z1 - uz * 0.2, nx, nz, 4.28, 0.05, c2, 0, 0.25);
    if (on) for (let s = Math.min(L / 2, 6); s < L; s += 12) t.neonAt.push({ x: x0 + ux * s + nx * 2.8, z: z0 + uz * s + nz * 2.8, h: 3.4, col });
    // (in short pieces, so it lies on a sloping street)
    const pieces = Math.max(1, Math.round(L / 5)), D = 6.5; for (let i = 0; i < pieces; i++) { const a = L * i / pieces, b = L * (i + 1) / pieces, P = (s, o) => [x0 + ux * s + nx * o, z0 + uz * s + nz * o, (s + 0.8) / (L + 1.6)], A = i ? a : -0.8, B = i === pieces - 1 ? L + 0.8 : b, c = on ? col : c2;
      for (let j = 0; j < 2; j++) { const p = P(A, 0.1 + D * j / 2), q = P(B, 0.1 + D * j / 2), r = P(B, 0.1 + D * (j + 1) / 2), s = P(A, 0.1 + D * (j + 1) / 2), v0 = j / 2, v1 = (j + 1) / 2; for (const [w, v] of [[p, v0], [q, v0], [r, v1], [p, v0], [r, v1], [s, v1]]) N.spill.v(w[0], 0.2, w[1], 0, 1, 0, c, w[2], v); } }
    // a hanging sign, high enough to ride under
    const h = m.bH[f.b]; if (h > 9.5 && L > 6 && H(208) < 0.34 + 0.3 * Y.share) {
      const k = Math.floor(H(209) * 8), len = Math.min(h - 6, 4.2 + H(210) * 4.6), y0 = 5 + H(211) * Math.max(0, Math.min(6, h - 6.2 - len)), y1 = y0 + len, w = len / 7.4, s = H(212) < 0.5 ? 0.9 : L - 0.9, bx = x0 + ux * s, bz = z0 + uz * s, i0 = 0.35, i1 = i0 + w, th = 0.13, u0 = k / 8, u1 = (k + 1) / 8;
      if (typeof onRoadway === 'function' && onRoadway(bx + nx * i1, bz + nz * i1)) continue;
      for (const e of [-1, 1]) { const ex = ux * th * e, ez = uz * th * e, A = [bx + nx * i0 + ex, bz + nz * i0 + ez], B = [bx + nx * i1 + ex, bz + nz * i1 + ez], fl = (ux * nz - uz * nx) * e > 0; N.blade.wall(A[0], A[1], B[0], B[1], y0, y1, ux * e, uz * e, null, fl ? u1 : u0, fl ? u0 : u1, 0, 1); }
      for (const o of [i0, i1]) N.blade.wall(bx + nx * o - ux * th, bz + nz * o - uz * th, bx + nx * o + ux * th, bz + nz * o + uz * th, y0, y1, nx, nz, null, u0 + 0.006, u0 + 0.01, 0, 1);
      const bc = Y.tubes[k % Y.tubes.length]; N.up(bx, bz, ux, uz, nx, nz, y0 - 0.6, y1 + 0.6, 0.02, bc, 2.6, 0.12);
    }
  }
}
function neonMeshes(N, t, g, near, disp) {
  const put = (gb, mat, to, order) => { if (gb.empty) return; const geo = gb.build(), me = new THREE.Mesh(geo, mat); me.renderOrder = order; to.add(me); disp.push(geo); };
  put(N.tube, MM.neon, g, 0); put(N.halo, MM.halo, near, 2); if (quality !== 'low') put(N.spill, MM.spill, near, 2); put(N.blade, MM.blade, near, 0);
}

// ---------------------------------------------------------------- street lamps and cars
// the colour of the lamps along a street (one street, one colour)
function lampColour(e) { const Y = cyber(), n = MAP.eName[e] || e; return Y.lamps[Math.floor(hash2(n, 640) * Y.lamps.length)]; }
// light under a car, on about one in three
let _under = null, _underGeo = null, _underN = 0;
const underMats = () => _under || [];
function underGlow(T) {
  if (hash2(++_underN, 641) > 0.36) return null;
  if (!_under) { const tex = poolMaterials().haze.map; _under = ['#ff2d95', '#19e6ff', '#8a4dff', '#28ff9a'].map((c) => { const m = nearer(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false, ...ADDLIGHT }), 0.994); m.userData.c = new THREE.Color(c); return m; }); NEON.L = -1; }
  if (!_underGeo) _underGeo = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2);
  const me = new THREE.Mesh(_underGeo, _under[_underN % 4]); me.scale.set((T.W || 1.8) * 2.1, 1, (T.L || 4.4) * 1.35); me.position.y = 0.13; me.renderOrder = 2; return me;
}

// ---------------------------------------------------------------- the grade at night
// (applied with the day's: core.js on Ultra, effects.js on High and Medium; Low has the browser do some of it)
const NEON_LOOK = { lift: [0.0, 0.002, 0.008], gamma: [0.98, 0.98, 1.0], gain: [1.07, 1.05, 1.08] };
const neonGrade = () => (camera.position.y < -400 ? 0 : neonLit());

// ---------------------------------------------------------------- real light from the city's lights
// The street lamps, shopfronts and signs nearest to what you're looking at are real lights: they shine on the rider, the
// cars, people, walls and the damp road, each in its own colour. A few lights are handed round between them. A source's
// share fades to nothing just before another takes its place, so nothing ever pops on or off. (Low does without.)
const CITYL = { n: { low: 0, med: 2, high: 3, ultra: 6 }, list: [], src: [], t: 0, f: new THREE.Vector3() };
function cityLightSetup() {
  const n = CITYL.n[quality] || 0; while (CITYL.list.length > n) scene.remove(CITYL.list.pop());
  while (CITYL.list.length < n) { const l = new THREE.PointLight('#fff', 0, 20, 1.5); l.userData.baked = true; scene.add(l); CITYL.list.push(l); }
}
function cityLights() {
  if (CITYL.list.length !== (CITYL.n[quality] || 0)) cityLightSetup();
  const N = CITYL.list.length; if (!N) return; const L = neonLit(), c = camera.position;
  if (L < 0.03 || c.y < -400) { for (const l of CITYL.list) l.intensity = 0; return; }
  // (looked at a little ahead of the camera: that's where the light is seen)
  const f = camera.getWorldDirection(CITYL.f), h = Math.hypot(f.x, f.z) || 1, x = c.x + f.x / h * 9, z = c.z + f.z / h * 9, now = performance.now();
  if (now - CITYL.t > 400) {
    CITYL.t = now; const Y = cyber(), out = CITYL.src = [];
    for (const t of tiles.values()) {
      if (!t.detail && !t.base) continue;
      for (const [lx, lz, r, col] of t.lampAt || []) if (Math.abs(lx - x) < 60 && Math.abs(lz - z) < 60) { const px = lx + Math.cos(r) * 2, pz = lz - Math.sin(r) * 2; out.push({ x: px, z: pz, y: GH(px, pz) + 6.6, col, k: 0.8, R: 23 }); }
      for (const q of t.neonAt || []) if (Math.abs(q.x - x) < 60 && Math.abs(q.z - z) < 60) out.push({ x: q.x, z: q.z, y: GH(q.x, q.z) + q.h, col: q.col, k: 0.58, R: 17 });
    }
  }
  const S_ = CITYL.src; for (const s of S_) s.d = Math.hypot(s.x - x, s.z - z); S_.sort((a, b) => a.d - b.d);
  const end = Math.min(55, S_[N] ? S_[N].d : 55);
  for (let i = 0; i < N; i++) { const l = CITYL.list[i], s = S_[i]; if (!s || s.d >= end) { l.intensity = 0; continue; } l.position.set(s.x, s.y, s.z); l.color.copy(s.col); l.distance = s.R; l.intensity = s.k * L * (GFX.on ? 1.25 : 1) * (1 - smooth(0.7, 1, s.d / end)); }
}
