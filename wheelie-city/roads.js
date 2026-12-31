'use strict';
// Wheelie City — what lies on a street: manholes, storm drains and cover plates, lane arrows and bike symbols, parking
// ticks, skid marks, tar-sealed cracks, trench repairs, leaves in the gutter, the bumpy yellow plates at the corner ramps.
// They are drawn once on one sheet (our own art, colour and height) and laid flat over the road, one mesh per tile.
// The wear that follows the lanes (tyre tracks, the oily line between them, gutter dirt, slab joints) is in the road's own
// shader: map.js addWetRoad, fed by the lane numbers laneInfo() gives each stretch of road.

const RD = { cell: 5, map: null, nrm: null, mat: null, skid: null };
const DECAL = { manhole: 0, water: 1, grate: 2, plate: 3, ahead: 4, left: 5, right: 6, aheadRight: 7, bike: 8, skid: 9, arc: 10, domes: 11, spray: 12, tar: 13, leaves: 14, trench: 15, loop: 16, patch: 17, pothole: 18, litter: 19, oil: 20, valves: 21, sealed: 22, only: 23 };

// lanes across a road: [how many, how wide]; the same sums the painted lines use
function laneInfo(e) {
  const m = MAP, R = RC[m.eCls[e]], one = m.eFlag[e] & F_ONEWAY, tot = laneCount(m, e);
  if (R.path) return null;
  return { one, lw: m.eLW[e], n: one ? tot : tot < 2 ? 1 : Math.floor(tot / 2) * 2, per: Math.max(1, Math.floor(tot / 2)) };
}
// packed for the shader: lanes * 10 + width (0: no lanes here)
const lanePack = (e) => { const l = laneInfo(e); return l ? l.n * 10 + l.lw : 0; };

function roadSheet() {
  const S = 512, N = RD.cell, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S * N; return c; }, col = mk(), hgt = mk(), g = col.getContext('2d'), h = hgt.getContext('2d'), r = mulberry(4242);
  h.fillStyle = '#808080'; h.fillRect(0, 0, S * N, S * N);
  const cell = (k, fn) => { for (const c of [g, h]) { c.save(); c.translate((k % N) * S, Math.floor(k / N) * S); c.beginPath(); c.rect(2, 2, S - 4, S - 4); c.clip(); } fn(); g.restore(); h.restore(); };
  // the same shape in both: colour, and height (0 low, 128 level, 255 high)
  const both = (c, z, path) => { g.fillStyle = c; g.beginPath(); path(g); g.fill(); if (z >= 0) { h.fillStyle = `rgb(${z},${z},${z})`; h.beginPath(); path(h); h.fill(); } };
  const disc = (x, y, R) => (c) => c.arc(x, y, R, 0, TAU), box = (x, y, w, q) => (c) => c.rect(x, y, w, q);
  const rust = (n, R) => { for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * R; g.fillStyle = `rgba(${90 + r() * 50 | 0},${50 + r() * 24 | 0},${26 + r() * 14 | 0},${0.05 + r() * 0.12})`; g.beginPath(); g.arc(256 + Math.cos(a) * q, 256 + Math.sin(a) * q, 4 + r() * 26, 0, TAU); g.fill(); } };
  const lid = (word, pattern) => () => {
    both('rgba(20,20,20,.55)', -1, disc(256, 256, 250)); both('#57534d', 150, disc(256, 256, 238)); both('#161514', 40, disc(256, 256, 214)); both('#4b4843', 128, disc(256, 256, 206));
    g.save(); h.save(); for (const c of [g, h]) { c.beginPath(); c.arc(256, 256, 196, 0, TAU); c.clip(); } pattern(); g.restore(); h.restore();
    both('#504c47', 150, box(150, 226, 212, 60)); for (const [c, f] of [[g, '#8a857c'], [h, '#ffffff']]) { c.fillStyle = f; c.font = '900 46px "Archivo", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(word, 256, 258); }
    for (const s of [-1, 1]) both('#0c0c0c', 0, disc(256 + s * 172, 256, 11)); g.save(); g.beginPath(); g.arc(256, 256, 238, 0, TAU); g.clip(); rust(60, 230); g.restore();
  };
  cell(0, lid('SEWER', () => { for (let y = 40; y < 480; y += 34) for (let x = 40 + (y / 34 & 1) * 17; x < 480; x += 34) both('#6d6860', 215, box(x, y, 20, 20)); }));
  cell(1, lid('WATER', () => { for (let R = 190; R > 20; R -= 30) { both('#6b665f', 215, disc(256, 256, R)); both('#45423d', 110, disc(256, 256, R - 13)); } for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; both('#45423d', 110, (c) => { c.moveTo(256, 256); c.arc(256, 256, 200, a - 0.04, a + 0.04); }); } }));
  cell(2, () => { both('#4d4a45', 150, box(6, 6, 500, 500)); both('#2b2926', 90, box(26, 26, 460, 460)); for (let x = 44; x < 470; x += 40) for (const y of [44, 268]) both('#050505', 0, box(x, y, 22, 200)); rust(50, 330); });
  cell(3, () => { both('#1a1918', 40, box(8, 8, 496, 496)); both('#6a675f', 140, box(20, 20, 472, 472)); for (let y = 34; y < 480; y += 30) for (let x = 34; x < 480; x += 30) { const v = ((x + y) / 30 | 0) & 1; both('#7d7a71', 215, (c) => c.ellipse(x, y, 13, 3.6, v ? 0.78 : -0.78, 0, TAU)); } both('#0a0a0a', 0, box(240, 40, 32, 14)); rust(70, 340); });
  // paint, chipped and thinned by tyres
  const worn = (n, big) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.8})`; g.beginPath(); g.arc(r() * S, r() * S, 0.8 + r() * r() * big, 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over'; };
  const chip = (n) => { g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < n; k++) { const x = r() * S, y = r() * S, q = 20 + r() * 70, d = 60 + r() * 260; for (let i = 0; i < d; i++) { const a = r() * TAU, f = r() * q, w = 1 + r() * 4; g.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.7})`; g.fillRect(x + Math.cos(a) * f, y + Math.sin(a) * f * 0.6, w, 1 + r() * 2.5); } } g.globalCompositeOperation = 'source-over'; };
  const paint = (fn) => () => { g.fillStyle = g.strokeStyle = '#c9c5ba'; fn(); chip(95); };
  const poly = (p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const turn = (s) => { const X = (x) => 256 + s * x; poly([[X(-34), 500], [X(34), 500], [X(34), 262], [X(60), 214], [X(110), 206], [X(110), 268], [X(236), 160], [X(110), 52], [X(110), 116], [X(30), 126], [X(-34), 220]]); };
  cell(4, paint(() => poly([[222, 500], [290, 500], [290, 220], [368, 220], [256, 16], [144, 220], [222, 220]])));
  cell(5, paint(() => turn(-1))); cell(6, paint(() => turn(1)));
  cell(7, paint(() => { poly([[150, 500], [206, 500], [206, 190], [262, 190], [178, 16], [94, 190], [150, 190]]); poly([[206, 400], [206, 330], [330, 300], [330, 244], [470, 320], [330, 420], [330, 366]]); }));
  cell(8, paint(() => { g.lineWidth = 15; for (const x of [138, 374]) { g.beginPath(); g.arc(x, 400, 82, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(138, 400); g.lineTo(200, 270); g.lineTo(338, 270); g.lineTo(256, 400); g.closePath(); g.moveTo(256, 400); g.lineTo(188, 236); g.moveTo(160, 234); g.lineTo(218, 234); g.moveTo(374, 400); g.lineTo(326, 226); g.lineTo(290, 214); g.stroke(); for (const y of [20, 96]) poly([[256, y], [420, y + 82], [420, y + 122], [256, y + 40], [92, y + 122], [92, y + 82]]); }));
  // rubber
  const band = (pts, w, a) => { for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(12,11,11,${a * (0.4 + r() * 0.6)})`; g.lineWidth = w * 0.18; g.beginPath(); pts.forEach(([x, y], i) => { const o = (k / 8 - 0.5) * w; i ? g.lineTo(x + o, y) : g.moveTo(x + o, y); }); g.stroke(); } };
  const fadeEnds = () => { g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0.02, 'rgba(0,0,0,0)'); q.addColorStop(0.25, 'rgba(0,0,0,1)'); q.addColorStop(0.6, 'rgba(0,0,0,.8)'); q.addColorStop(0.98, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'source-over'; };
  cell(9, () => { for (const x of [92, 420]) band([0, 1, 2, 3, 4, 5, 6].map((i) => [x + Math.sin(i * 0.8) * 7, i * 86]), 62, 0.55); worn(500, 5); fadeEnds(); });
  cell(10, () => { for (const o of [0, 118]) band(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [90 + o + 250 * t * t, 512 * (1 - t)]; }), 22, 0.5); worn(500, 4); fadeEnds(); });
  cell(11, () => { both('#a07c2c', 128, box(4, 4, 504, 504)); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { for (let q = 0; q < 4; q++) both(['#7f6222', '#a5802e', '#b28d3a', '#a98534'][q], 160 + q * 28, disc(36 + x * 63, 36 + y * 63, 21 - q * 4)); } for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(40,34,24,${r() * 0.24})`; g.beginPath(); g.arc(r() * S, r() * S, 3 + r() * 30, 0, TAU); g.fill(); } });
  cell(12, () => { g.lineWidth = 11; g.lineCap = 'round'; for (const [c, o] of [['rgba(222,96,28,.75)', 0], ['rgba(40,110,190,.7)', 210]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(110 + o, 470); g.lineTo(118 + o, 90); g.lineTo(84 + o, 140); g.moveTo(118 + o, 90); g.lineTo(150 + o, 138); g.stroke(); g.fillStyle = c; g.font = '700 84px Arial'; g.fillText(o ? 'W' : 'TEL', 128 + o, 320); } worn(700, 5); });
  cell(13, () => { g.lineJoin = g.lineCap = 'round'; for (let k = 0; k < 2; k++) { let x = 130 + k * 200 + r() * 60, y = -10, a = 1.57; const p = [[x, y]]; while (y < 520 && p.length < 90) { a += (r() - 0.5) * 0.8 + (1.57 - a) * 0.45; x += Math.cos(a) * 20 + (r() - 0.5) * 11; y += 9 + r() * 9; p.push([x, y]); } for (const [c, z, w] of [[g, 'rgba(18,18,19,.8)', 10], [h, '#a8a8a8', 9]]) { c.strokeStyle = z; c.lineWidth = w; c.beginPath(); p.forEach(([u, v], i) => (i ? c.lineTo(u, v) : c.moveTo(u, v))); c.stroke(); } } });
  cell(14, () => { for (let i = 0; i < 230; i++) { const y = r() * S, x = 256 + (r() + r() + r() - 1.5) * 290, t = r(), s = 9 + r() * 15; g.save(); g.translate(x, y); g.scale(1, 0.24); g.rotate(r() * TAU);      // (the sheet is laid four times as long as it's wide)
      g.fillStyle = t < 0.5 ? `rgb(${70 + r() * 34 | 0},${50 + r() * 22 | 0},${30 + r() * 10 | 0})` : t < 0.86 ? `rgb(${84 + r() * 30 | 0},${74 + r() * 26 | 0},${42 + r() * 12 | 0})` : t < 0.95 ? '#98948a' : '#6f6c66'; g.beginPath(); if (t < 0.86) g.ellipse(0, 0, s, s * 0.42, 0, 0, TAU); else g.rect(-s * 0.7, -s * 0.4, s * 1.4, s * 0.8); g.fill(); g.restore(); } });
  cell(15, () => { both('rgba(20,20,21,.95)', 110, box(26, 4, 460, 504)); both('rgba(38,38,39,.9)', 134, box(44, 4, 424, 504)); for (let i = 0; i < 5000; i++) { const v = 24 + r() * 30 | 0; g.fillStyle = `rgba(${v},${v},${v},.4)`; g.fillRect(46 + r() * 418, r() * S, 4 + r() * 8, 1); } });
  // the wire loops that feel cars waiting at the lights: a sawn ring filled with tar, its lead running off to the kerb
  cell(16, () => { for (const [c, z, w] of [[g, 'rgba(14,14,15,.9)', 13], [h, '#686868', 12]]) { c.strokeStyle = z; c.lineWidth = w; c.beginPath(); for (let k = 0; k <= 8; k++) { const a = (k + 0.5) / 8 * TAU, x = 256 + Math.cos(a) * 216, y = 256 + Math.sin(a) * 216; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.lineWidth = w * 0.8; c.beginPath(); c.moveTo(470, 256); c.lineTo(512, 256); c.stroke(); } worn(260, 4); });
  // a square-cut repair: newer, smoother, its joint sealed by hand
  cell(17, () => { both('rgba(33,33,35,.93)', 146, box(26, 22, 460, 468)); for (let i = 0; i < 9000; i++) { const v = 22 + r() * 58 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(28 + r() * 456, 24 + r() * 464, 1 + r() * 3, 1 + r() * 3); } for (const [c, z, w] of [[g, 'rgba(12,12,13,.9)', 15], [h, '#9c9c9c', 14]]) { c.strokeStyle = z; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); for (const [x0, y0, x1, y1] of [[26, 22, 486, 24], [486, 24, 484, 490], [484, 490, 28, 488], [28, 488, 26, 22]]) for (let k = 0; k <= 12; k++) { const x = lerp(x0, x1, k / 12) + (r() - 0.5) * 9, y = lerp(y0, y1, k / 12) + (r() - 0.5) * 9; x0 === 26 && y0 === 22 && !k ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); } });
  // a pothole: broken rim, stones at the bottom, crumbs round it
  cell(18, () => { const ring = (q, j) => { const p = Array.from({ length: 26 }, (_, k) => { const a = k / 26 * TAU, R = q * (1 + (r() - 0.5) * j); return [256 + Math.cos(a) * R * 1.1, 256 + Math.sin(a) * R * 0.85]; }); return (c) => { p.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }; };
    both('rgba(92,90,86,.5)', 118, ring(196, 0.3)); both('rgba(40,38,36,.95)', 70, ring(166, 0.26)); both('rgba(24,23,22,.97)', 24, ring(136, 0.24)); for (let i = 0; i < 420; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 130, v = 40 + r() * 66 | 0, s = 2 + r() * 8; both(`rgb(${v},${v - 3},${v - 8})`, 24 + r() * 60 | 0, (c) => c.ellipse(256 + Math.cos(a) * q * 1.1, 256 + Math.sin(a) * q * 0.85, s, s * 0.7, a, 0, TAU)); }
    for (let i = 0; i < 150; i++) { const a = r() * TAU, q = 170 + r() * r() * 80, s = 1.5 + r() * 5; both('rgba(52,50,48,.9)', 175, disc(256 + Math.cos(a) * q, 256 + Math.sin(a) * q * 0.85, s)); } });
  // what people drop: paper, a flattened cup, a can, a receipt, butts
  cell(19, () => { const bit = (x, y, a, fn) => { for (const c of [g, h]) { c.save(); c.translate(x, y); c.rotate(a); } fn(); g.restore(); h.restore(); };
    bit(150, 160, 0.4, () => { both('#c9c5b8', 170, (c) => { c.moveTo(-52, -30); c.lineTo(40, -38); c.lineTo(56, 26); c.lineTo(-10, 40); c.lineTo(-58, 22); c.closePath(); }); g.fillStyle = 'rgba(70,66,60,.35)'; g.fillRect(-30, -18, 56, 4); g.fillRect(-34, -6, 60, 3); g.fillRect(-28, 6, 44, 3); });
    bit(370, 210, -0.7, () => { both('#d8d4ca', 190, (c) => { c.moveTo(-22, -40); c.lineTo(26, -34); c.lineTo(18, 40); c.lineTo(-16, 38); c.closePath(); }); both('#8e3a2c', 190, box(-19, -14, 39, 20)); }); bit(240, 380, 1.2, () => { both('#8c9298', 200, box(-34, -14, 68, 28)); both('#2f4f7a', 200, box(-24, -14, 44, 28)); }); bit(110, 400, 2, () => both('#dedad0', 160, box(-11, -40, 22, 80)));
    for (let i = 0; i < 26; i++) bit(r() * 480 + 16, r() * 480 + 16, r() * 6, () => { both(r() < 0.5 ? '#c08a4a' : '#cfcabf', 160, box(-2, -3, 5, 6)); both('#cfcabf', 160, box(3, -3, 11, 6)); }); for (let i = 0; i < 12; i++) { const v = 90 + r() * 80 | 0; both(`rgb(${v},${v - 5},${v - 14})`, 150, disc(r() * 480 + 16, r() * 480 + 16, 3 + r() * 6)); } });
  // oil: a black drip in a wide thin stain
  cell(20, () => { for (let i = 0; i < 26; i++) { const a = r() * TAU, q = r() * 120, R = 34 + r() * 96, x = 256 + Math.cos(a) * q, y = 256 + Math.sin(a) * q * 1.2, w = g.createRadialGradient(x, y, 0, x, y, R); w.addColorStop(0, 'rgba(14,12,11,.3)'); w.addColorStop(1, 'rgba(14,12,11,0)'); g.fillStyle = w; g.fillRect(x - R, y - R, R * 2, R * 2); } for (let i = 0; i < 60; i++) { const a = r() * TAU, q = r() * r() * 190; g.fillStyle = `rgba(10,9,9,${0.25 + r() * 0.5})`; g.beginPath(); g.arc(256 + Math.cos(a) * q, 256 + Math.sin(a) * q, 2 + r() * 11, 0, TAU); g.fill(); } });
  // gas and water valves, close together as they always are
  cell(21, () => { for (const [x, y, q, w] of [[130, 150, 84, 'GAS'], [360, 190, 70, 'W'], [210, 380, 78, 'GAS']]) { both('rgba(20,20,20,.6)', -1, disc(x, y, q + 14)); both('#5b5751', 160, disc(x, y, q)); both('#1c1b1a', 60, disc(x, y, q - 13)); both('#4b4742', 135, disc(x, y, q - 19)); for (const [c, f] of [[g, '#8a857c'], [h, '#ffffff']]) { c.fillStyle = f; c.font = '900 38px "Archivo", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(w, x, y); } } rust(26, 220); });
  // a crazed stretch gone over with a tar wand
  cell(22, () => { for (const c of [g, h]) c.lineJoin = c.lineCap = 'round'; const P = Array.from({ length: 30 }, (_, k) => [50 + (k % 5) * 103 + (r() - 0.5) * 60, 40 + Math.floor(k / 5) * 86 + (r() - 0.5) * 50]); P.forEach(([x, y], k) => { for (const j of [k % 5 < 4 ? k + 1 : -1, k + 5]) { if (j < 0 || j > 29 || r() < 0.24) continue; const [x1, y1] = P[j], mx = (x + x1) / 2 + (r() - 0.5) * 36, my = (y + y1) / 2 + (r() - 0.5) * 36, w = 6 + r() * 6; for (const [c, z] of [[g, 'rgba(17,17,18,.82)'], [h, '#a4a4a4']]) { c.strokeStyle = z; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, x1, y1); c.stroke(); } } }); });
  cell(23, paint(() => { g.save(); g.scale(1, 2.9); g.font = '700 172px "Archivo", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ONLY', 256, 92, 470); g.restore(); }));
  // height to normals, at half size
  const Q = S * N / 2, tmp = document.createElement('canvas'); tmp.width = tmp.height = Q; const t = tmp.getContext('2d'); t.drawImage(hgt, 0, 0, Q, Q);
  const src = t.getImageData(0, 0, Q, Q).data, out = t.createImageData(Q, Q), o = out.data;
  for (let y = 0, i = 0; y < Q; y++) for (let x = 0; x < Q; x++, i += 4) {
    const dx = (src[x ? i - 4 : i] - src[x < Q - 1 ? i + 4 : i]) / 90, dy = (src[y < Q - 1 ? i + Q * 4 : i] - src[y ? i - Q * 4 : i]) / 90, L = 1 / Math.hypot(dx, dy, 1);
    o[i] = 127.5 + dx * L * 127; o[i + 1] = 127.5 + dy * L * 127; o[i + 2] = 127.5 + L * 127; o[i + 3] = 255;
  }
  t.putImageData(out, 0, 0);
  const tex = (c, srgb) => { const x = new THREE.CanvasTexture(c); if (srgb) x.encoding = THREE.sRGBEncoding; x.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy()); return x; };
  RD.map = tex(col, true); RD.map.premultiplyAlpha = true; RD.nrm = tex(tmp);
}
function roadDecalMat() {
  if (!RD.map) roadSheet();
  const m = new THREE.MeshStandardMaterial({ map: RD.map, normalMap: RD.nrm, transparent: true, depthWrite: false, roughness: 0.86, metalness: 0, envMapIntensity: 0.6 });
  // (the sheet's colours are stored times their coverage, and divided back here: no dark rims round the paint far off)
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 dt = texture2D( map, vUv ); dt.rgb /= max( dt.a, 0.004 ); diffuseColor *= mapTexelToLinear( dt );'); };
  m.customProgramCacheKey = () => 'road-decal';
  return nearer(surface(m, 'mark', { keep: 1, worn: 0, gum: 0.4, c: 0.5, s: 2 }), 0.996);
}

// everything lying on the streets of one tile
function roadDecals(t) {
  const m = MAP, b = new GeoBuf(false, true), P = {}, N = RD.cell;
  // a flat picture k at (x, z), its top pointing along (tx, tz): w wide, l long
  const put = (k, x, z, tx, tz, w, l, y) => {
    const u0 = (k % N) / N + 0.001, v1 = 1 - Math.floor(k / N) / N - 0.001, u1 = u0 + 1 / N - 0.002, v0 = v1 - 1 / N + 0.002, rx = -tz * w / 2, rz = tx * w / 2, fx = tx * l / 2, fz = tz * l / 2;
    const A = [x - rx - fx, z - rz - fz, u0, v0], B = [x + rx - fx, z + rz - fz, u1, v0], D = [x + rx + fx, z + rz + fz, u1, v1], E = [x - rx + fx, z - rz + fz, u0, v1];
    for (const q of [A, B, D, A, D, E]) b.v(q[0], y, q[1], 0, 1, 0, null, q[2], q[3]);
  };
  for (const i of m.tSeg.get(t.key) || []) {
    const e = m.pE[i], cls = m.eCls[e], R = RC[cls], fl = m.eFlag[e], ln = laneInfo(e); if (!ln || (fl & F_TUNNEL)) continue;
    const s0 = m.pc[i], s1 = m.pc[i + 1], len = s1 - s0; if (len < 0.5) continue;
    const hw = m.eHW[e], L = m.eLen[e], inc = streetIncome(e), y = roadY(R.rank) + 0.014, tx = (m.px[i + 1] - m.px[i]) / len, tz = (m.pz[i + 1] - m.pz[i]) / len;
    const lo = Math.max(s0, m.nodeDeg[m.eA[e]] >= 3 ? m.nodeHW[m.eA[e]] + 2 : 0), hi = Math.min(s1, L - (m.nodeDeg[m.eB[e]] >= 3 ? m.nodeHW[m.eB[e]] + 2 : 0));
    // every so many metres along: fn(distance, random numbers)
    const each = (gap, salt, fn, from = 0) => { for (let s = Math.ceil((lo - from) / gap) * gap + from; s < hi; s += gap) fn(s, (k) => hash2(e * 13 + Math.round(s), k, salt)); };
    const lay = (k, s, o, w, l, dir = 1, turn = 0, up = 0) => { const f = (s - s0) / len, nx = m.mx[i] + (m.mx[i + 1] - m.mx[i]) * f, nz = m.mz[i] + (m.mz[i + 1] - m.mz[i]) * f, c = Math.cos(turn), sn = Math.sin(turn), ax = tx * dir, az = tz * dir; put(k, m.px[i] + (m.px[i + 1] - m.px[i]) * f + nx * o, m.pz[i] + (m.pz[i + 1] - m.pz[i]) * f + nz * o, ax * c - az * sn, ax * sn + az * c, w, l, y + up); };
    const lane = (h) => (Math.floor(h * ln.n) + 0.5 - ln.n / 2) * ln.lw;
    each(23, 61, (s, h) => { if (h(1) < lerp(0.66, 0.24, inc)) lay(DECAL.tar, s, (h(2) - 0.5) * 2 * Math.max(0.2, hw - 2.2), 2.2 + h(3) * 1.6, 5 + h(4) * 4, h(5) < 0.5 ? 1 : -1, (h(6) - 0.5) * 0.3); });
    each(41, 90, (s, h) => { const v = h(1) * lerp(0.62, 1.7, inc); if (v < 0.3) lay(DECAL.patch, s, (h(2) - 0.5) * 2 * Math.max(0.2, hw - 1.6), 1.4 + h(3) * 1.5, 1.2 + h(4) * 3); else if (v < 0.52) lay(DECAL.sealed, s, (h(2) - 0.5) * 2 * Math.max(0.2, hw - 2), 2.6 + h(3), 3 + h(4) * 2.4, h(5) < 0.5 ? 1 : -1); else if (v < 0.6 && !R.hwy) lay(DECAL.pothole, s, (h(2) - 0.5) * 2 * Math.max(0.2, hw - 1.4), 0.55 + h(3) * 0.4, 0.55 + h(4) * 0.5, 1, h(5) * 6); });
    if (R.hwy) { each(70, 62, (s, h) => { if (h(1) < 0.4) lay(DECAL.skid, s, lane(h(2)), 1.9, 12 + h(3) * 10); }); continue; }
    each(31, 63, (s, h) => { const v = h(1); if (v < 0.34) lay(h(2) < 0.5 ? DECAL.manhole : DECAL.water, s, lane(h(3)) + (h(4) - 0.5) * 0.5, 0.78, 0.78, 1, h(5) * 6); else if (v < 0.5) lay(DECAL.plate, s, (h(3) - 0.5) * 2 * (hw - 1), 0.6, 0.9); else if (v < 0.58) lay(DECAL.spray, s, (h(3) - 0.5) * 2 * (hw - 1), 1.3, 1.5, h(4) < 0.5 ? 1 : -1); });
    each(59, 91, (s, h) => { if (h(1) < 0.4) lay(DECAL.valves, s, (h(2) < 0.5 ? -1 : 1) * (hw - 1.1 - h(3) * 0.8), 0.9, 0.9, 1, h(4) * 6); });
    // (parked cars drip where they stand)
    if (!(fl & F_BRIDGE) && R.park) each(13, 92, (s, h) => { for (const sd of [-1, 1]) if (h(sd + 5) < 0.3) lay(DECAL.oil, s + h(sd + 8) * 5, sd * (hw - 1.2), 0.8 + h(3) * 0.7, 1 + h(4), 1, h(2) * 6); });
    each(97, 64, (s, h) => { if (h(1) < 0.4) lay(DECAL.trench, s, 0, 0.9 + h(2) * 0.8, hw * 2 - 0.9, 1, Math.PI / 2); });
    if (R.walk && !(fl & F_BRIDGE)) for (const sd of [-1, 1]) {
      each(47, 65 + sd, (s) => lay(DECAL.grate, s, sd * (hw - 0.27), 0.46, 0.92, 1, 0, 0.018), sd > 0 ? 9 : 31);
      each(17, 94 + sd, (s, h) => { if (h(1) < lerp(0.8, 0.04, Math.min(1, inc * 1.15))) lay(DECAL.litter, s, sd * (hw - 0.4), 0.62, 0.7 + h(2) * 0.4, h(3) < 0.5 ? 1 : -1, h(4) * 6, 0.02); });
      each(9, 68 + sd, (s, h) => { if (h(1) < (cityKey === 'van' || cityKey === 'nyc' ? 0.34 : 0.16)) lay(DECAL.leaves, s, sd * (hw - 0.3), 0.7, 2.4 + h(2) * 2, h(3) < 0.5 ? 1 : -1, 0, 0.02); });
    }
    // bike symbols on the quieter two-lane streets
    if (cls >= 3 && cls <= 5 && !ln.one && ln.per === 1) each(120, 71, (s, h) => { if (h(1) < 0.6) for (const sd of [-1, 1]) lay(DECAL.bike, s, sd * (ln.lw * 0.62), 1.05, 2.1, sd); }, 30);
  }
  for (const n of m.tNode.get(t.key) || []) {
    if (m.nodeDeg[n] < 3) continue;
    const big = m.nflag[n], yN = roadY(m.nodeRank[n]) + 0.016;
    for (let k = m.adjS[n]; k < m.adjS[n + 1]; k++) {
      const e = m.adj[k] >> 1, rev = m.adj[k] & 1, R = RC[m.eCls[e]], ln = laneInfo(e); if (!ln || !R.drive || R.hwy || insideCrossing(m, e)) continue;
      if (ln.one && !rev) continue;                                  // (traffic leaves here: nothing waits)
      const y = roadY(R.rank) + 0.015, d0 = m.nodeHW[n] + 4.6, cnt = ln.one ? ln.n : ln.per;
      // looking the way the traffic goes, towards the junction: lane c from the left, D metres short of it
      const lay = (k2, D, c, w, l, turn = 0) => { if (D > m.eLen[e] * 0.62) return; edgePoint(e, rev ? m.eLen[e] - D : D, P); const s = rev ? 1 : -1, ax = P.tx * s, az = P.tz * s, o = ln.one ? (c + 0.5 - cnt / 2) * ln.lw : (c + 0.5) * ln.lw, cs = Math.cos(turn), sn = Math.sin(turn); put(k2, P.x - az * o, P.z + ax * o, ax * cs - az * sn, ax * sn + az * cs, w, l, y); };
      // (at the lights: wire loops under the first two cars, oil where they wait, and ONLY behind the turn arrows)
      for (let c = 0; c < cnt; c++) {
        if (big) { for (const D of [0.9, 12.5]) lay(DECAL.loop, d0 + D, c, 1.8, 1.8); if (hash2(e * 5 + c, n, 95) < 0.7) lay(DECAL.oil, d0 + 2.6 + hash2(e * 5 + c, n, 96) * 1.4, c, 1.1, 1.7); if (cnt >= 2 && c === 0 && m.eCls[e] <= 4 && cityKey !== 'van') lay(DECAL.only, d0 + 9.4, c, 1.8, 2.5); }
        const h = (q) => hash2(e * 5 + c, n, q);
        if (big && cnt >= 2 && m.eCls[e] <= 5) { const kind = c === 0 ? DECAL.left : c === cnt - 1 ? DECAL.aheadRight : DECAL.ahead; lay(kind, d0 + 5, c, 1.5, 3.4); if (m.eCls[e] <= 4) lay(kind, d0 + 27, c, 1.5, 3.4); }
        if (h(81) < (big ? 0.5 : 0.22)) lay(DECAL.skid, d0 + 3 + h(82) * 5, c, 1.85, 6 + h(83) * 8, (h(84) - 0.5) * 0.1);
      }
    }
    if (hash2(n, 85) < (big ? 0.7 : 0.18)) { const a = hash2(n, 86) * TAU, q = Math.min(9, m.nodeHW[n] * 1.5); put(DECAL.arc, m.nx[n], m.nz[n], Math.sin(a), Math.cos(a), q, q, yN); }
    if (hash2(n, 97) < 0.55) { const a = hash2(n, 98) * TAU, q = m.nodeHW[n] * 0.45; put(DECAL.patch, m.nx[n] + Math.cos(a) * q, m.nz[n] + Math.sin(a) * q, P.tx || 0, P.tx || P.tz ? P.tz : 1, 1.5 + hash2(n, 99) * 1.4, 1.6 + hash2(n, 100) * 2.4, yN); }
    if (big && hash2(n, 101) < 0.5) put(DECAL.sealed, m.nx[n] + (hash2(n, 102) - 0.5) * m.nodeHW[n], m.nz[n] + (hash2(n, 103) - 0.5) * m.nodeHW[n], 0.6, 0.8, 3, 4, yN);
    if (hash2(n, 87) < 0.6) put(DECAL.manhole, m.nx[n] + (hash2(n, 88) - 0.5) * 4, m.nz[n] + (hash2(n, 89) - 0.5) * 4, 0, 1, 0.78, 0.78, yN);
  }
  if (t.ramps) for (const [x, z, tx, tz, w, y] of t.ramps) put(DECAL.domes, x, z, tx, tz, w, 0.62, y);
  return b.empty ? null : b.build();
}

// curb and gutter stones: 3 m of cast concrete each, no two quite the same grey, a dark joint between
function curbTexture() {
  // (from the bottom: its face, 0 to 0.49; its top, 0.53 to 0.72; the gutter beside it, 0.78 to 0.97, darkest against the stone)
  const W = 2048, H = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = mulberry(77), Y = (v) => (1 - v) * H;
  for (let k = 0; k < 4; k++) { const v = 208 + r() * 42 | 0; g.fillStyle = `rgb(${v},${v},${v - 5})`; g.fillRect(k * 512, 0, 512, H); }
  for (let i = 0; i < 5000; i++) { const d = r() < 0.6; g.fillStyle = `rgba(${d ? '40,36,30' : '255,252,244'},${r() * 0.13})`; g.fillRect(r() * W, r() * H, 1 + r() * 9, 1 + r() * 3); }
  // dirt splashed up the face, and tyres scraped along it
  const up = g.createLinearGradient(0, Y(0), 0, Y(0.3)); up.addColorStop(0, 'rgba(46,40,32,.7)'); up.addColorStop(1, 'rgba(46,40,32,0)'); g.fillStyle = up; g.fillRect(0, Y(0.3), W, H * 0.3);
  for (let k = 0; k < 26; k++) { const x = r() * W, l = 60 + r() * 260, v = 0.2 + r() * 0.25; for (let q = 0; q < 6; q++) { g.fillStyle = `rgba(16,15,15,${0.1 + r() * 0.24})`; g.fillRect(x + r() * 40, Y(v + (r() - 0.5) * 0.12), l * (0.4 + r() * 0.6), 1 + r() * 2.4); } }
  // chips out of the nose
  for (let k = 0; k < 22; k++) { const x = r() * W, s = 3 + r() * 13; g.fillStyle = `rgba(${108 + r() * 40 | 0},${98 + r() * 36 | 0},84,.85)`; g.beginPath(); g.ellipse(x, Y(0.47), s, 2 + r() * 5, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(30,27,24,.5)'; g.fillRect(x - s * 0.7, Y(0.45), s * 1.4, 1.5); }
  // the gutter: silt and black water marks along the stone
  const gt = g.createLinearGradient(0, Y(0.78), 0, Y(0.97)); gt.addColorStop(0, 'rgba(52,46,38,.05)'); gt.addColorStop(0.55, 'rgba(52,46,38,.3)'); gt.addColorStop(1, 'rgba(40,36,31,.58)'); g.fillStyle = gt; g.fillRect(0, 0, W, Y(0.76));
  for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${40 + r() * 40 | 0},${34 + r() * 30 | 0},26,${0.08 + r() * 0.2})`; g.beginPath(); g.ellipse(r() * W, Y(0.86 + r() * 0.12), 20 + r() * 90, 2 + r() * 8, 0, 0, TAU); g.fill(); }
  for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(30,28,25,.62)'; g.fillRect(k * 512, 0, 2, H); }
  return canvasTex(cv, true);
}
