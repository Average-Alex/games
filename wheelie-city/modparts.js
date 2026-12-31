// Wheelie City — mod parts you can see: the pieces that go on a bike for each part fitted (mods.js), and the paint.
//
//   modLook(H, name, F)   what a fit changes on a detailed model itself: which of its own pieces take a new colour, and
//                         which come off because a mod part goes on in their place (bikemodels.js asks for each piece)
//   modDress(r, B, F)     the new pieces, once the bike is built (bike.js). Everything that moves together is one mesh in
//                         the bike's own material, so a bike with every part on it costs a few draw calls more
//   modGlow(r)            the underglow, every frame it's drawn (play.js, drive.js)
// A part is drawn from its slot and its look, so a new one in the catalogue needs nothing here.
'use strict';

// Where things are on each model, in the model's own metres: z along (0 = back axle), y up, x across (+ = left).
//   pack, band    the battery's outline from the side, half its width, and the stripe across it
//   ctrl          the controller: z, y, how far it tips
//   motor         z, y, radius, then from where to where it goes on the left and on the right
//   F, R          discs: where across, the standard radius, the biggest that fits inside the rim, where round it the caliper is
//   can           silencers: from, to, radius, and where the pipe into it starts
//   leg           sleeves for fork legs that have no piece of their own to colour: x, radius, from and to (heights)
//   shock         the reservoir beside the shock: x, y, z
//   coil          a spring for models that don't show one: x, then y and z of both ends
//   bar           the bars: half a clamp's width, inside end of the grip, how much a riser may lift them (0 for clip-ons)
//   cover         the engine cover's cap: x, y, z, radius
//   strip         the LEDs under it: x, y, from z to z (and y at the front, if it slopes)
//   cut, tint     the model's own pieces, by what goes on: [group, material, box it has to be in]
const MODP = {
  talaria: { pack: [[0.868, 0.38], [0.848, 0.25], [0.778, 0.066], [0.665, 0.052], [0.655, 0.2], [0.7, 0.3]], band: [[0.858, 0.32], [0.848, 0.258], [0.66, 0.12], [0.66, 0.18]], hw: 0.096, ctrl: [0.882, 0.32, 0.14], motor: [0.64, 0.155, 0.07, [0.1, 0.18], [-0.128, -0.09]],
    F: [[0.05], 0.118, 0.152, 158], R: [[-0.045], 0.124, 0.152, 42], shock: [0.052, 0.33, 0.45], bar: [0.035, 0.205, 1], strip: [0.07, 0.05, 0.64, 0.79, 0.063],
    cut: { brakes: [['F', 'disc'], ['R', 'disc']] }, tint: { fork: [['S', 'gold']], shock: [['B', 'gold']], bars: [['S', 'dark', [-0.22, 0.22]]] } },
  varg: { pack: [[1.035, 0.43], [0.985, 0.118], [0.7, 0.078], [0.665, 0.4], [0.7, 0.445]], band: [[1.02, 0.335], [1.01, 0.272], [0.677, 0.215], [0.67, 0.28]], hw: 0.092, ctrl: [1.045, 0.36, 0.16], motor: [0.6, 0.15, 0.062, [0.08, 0.118], [-0.118, -0.08]],
    F: [[0.045], 0.13, 0.18, 165], R: [[-0.05], 0.114, 0.17, 45], shock: [0.05, 0.36, 0.5], bar: [0.035, 0.15, 1], strip: [0.058, 0.036, 0.66, 0.97, 0.085],
    cut: { brakes: [['F', 'disc'], ['R', 'disc']] }, tint: { fork: [['S', 'gold']], stanchion: [['L', 'steel']], shock: [['B', 'gold']] } },
  two: { F: [[0.045], 0.13, 0.18, 188], R: [[-0.05], 0.114, 0.17, 52], can: [[[-0.062, 0.31, 0.4], [-0.112, 0.52, -0.13], 0.04]], shock: [0.07, 0.36, 0.44], coil: [0, 0.2, 0.4, 0.42, 0.48], bar: [0.035, 0.17, 1], cover: [-0.112, 0.17, 0.66, 0.05], strip: [0.065, 0.045, 0.58, 0.86],
    cut: { brakes: [['F', 'disc'], ['R', 'disc'], ['L', 'alu', [0.02, 0.068, -0.07, 0.046, 1.31, 1.376]], ['A', 'alu', [-0.076, -0.055, 0.055, 0.115, 0.04, 0.115]]], exhaust: [['B', 'pipe', [-1, 1, -1, 1, -1, 0.45]]] }, tint: { fork: [['S', 'gold']], pipe: [['B', 'pipe']] } },
  ktm: { F: [[0.05], 0.123, 0.18, 188], R: [[-0.078], 0.112, 0.16, 52], can: [[[-0.185, 0.36, 0.36], [-0.205, 0.6, -0.13], 0.05, [-0.13, 0.3, 0.52]]], shock: [0.075, 0.3, 0.42], bar: [0.035, 0.2, 1], cover: [-0.165, 0.18, 0.69, 0.052], strip: [0.062, 0.006, 0.6, 0.84],
    cut: { brakes: [['F', 'steel'], ['R', 'steel', [-1, 0]], ['L', 'alu', [0.02, 0.092, -0.07, 0.02, 1.31, 1.4]]], exhaust: [['B', 'pipe', [-1, 1, -1, 1, -1, 0.42]]] },
    tint: { fork: [['S', 'fork'], ['L', 'fork']], spring: [['B', 'dark', [-0.045, 0.065, 0.1, 0.34, 0.34, 0.55]]], pipe: [['B', 'pipe']], gearing: [['R', 'steel', [0, 1]]], bars: [['S', 'steel', [-0.2, 0.2, 0.82, 1]]] } },
  naked: { F: [[0.061, -0.061], 0.152, 0.186, 166], R: [[-0.07], 0.124, 0.165, 70], can: [[[-0.165, -0.035, 0.44], [-0.21, 0.13, 0.06], 0.05, [-0.1, -0.08, 0.6]]], leg: [0.1, 0.034, 0.36, 0.7], shock: [0.085, 0.29, 0.34], bar: [0.035, 0.19, 0.8], cover: [-0.212, 0.1, 0.8, 0.05], strip: [0.1, -0.12, 0.45, 0.95],
    cut: { brakes: [['F', 'disc'], ['F', 'gold'], ['R', 'disc', [-0.1, 0]], ['L', 'frame', [-0.115, 0.115, -0.045, 0.105, 1.26, 1.33]]], exhaust: [['B', 'pipe']] }, tint: { pipe: [['B', 'header']], gearing: [['R', 'dark', [0.08, 0.13]], ['R', 'disc', [0.08, 0.13]]] } },
  r3: { F: [[-0.073], 0.152, 0.19, 157], R: [[-0.066], 0.107, 0.15, 55], can: [[[-0.175, 0.0, 0.41], [-0.215, 0.165, 0.0], 0.052, [-0.14, -0.08, 0.56]]], leg: [0.106, 0.031, 0.34, 0.6], shock: [0.052, 0.28, 0.35], coil: [0, 0.16, 0.36, 0.36, 0.44], bar: [0.09, 0.2, 0], cover: [-0.165, 0.09, 0.72, 0.05], frame: [['B', 'dark'], ['A', 'black']], strip: [0.1, -0.125, 0.45, 1.0],
    cut: { brakes: [['F', 'disc'], ['F', 'dark'], ['R', 'disc'], ['A', 'accent', [-1, 0]], ['L', 'dark', [-0.112, -0.075, 0, 0.12, 1.19, 1.285]]], exhaust: [['A', 'dark', [-1, -0.1, -0.08, 0.2, -0.03, 0.46]], ['A', 'gold', [-1, -0.12]]] }, tint: { gearing: [['A', 'accent', [0, 1]]] } },
  cbr: { F: [[0.076, -0.076], 0.157, 0.192, 163], R: [[-0.092], 0.13, 0.165, 300], can: [[[-0.165, -0.06, 0.36], [-0.215, 0.13, -0.05], 0.05, [-0.09, -0.085, 0.5]]], shock: [0.052, 0.28, 0.35], coil: [0, 0.15, 0.36, 0.35, 0.44], bar: [0.09, 0.18, 0], cover: [-0.182, 0.13, 0.66, 0.045], frame: [['B', 'alu'], ['A', 'alu']], strip: [0.1, -0.11, 0.42, 0.98],
    cut: { brakes: [['F', 'disc'], ['F', 'steel'], ['F', 'gold'], ['R', 'disc'], ['R', 'steel', [-1, 0]], ['R', 'gold'], ['L', 'gold', [-1, 1, -1, 0.15]]] }, tint: { fork: [['L', 'gold']], gearing: [['R', 'dark', [0.09, 0.1]]] } },
  z1000: { F: [[0.066, -0.066], 0.155, 0.19, 167], R: [[-0.066], 0.125, 0.165, 268], can: [[[-0.155, 0.0, 0.31], [-0.185, 0.17, 0.0], 0.052], [[0.155, 0.0, 0.31], [0.185, 0.17, 0.0], 0.052]], leg: [0.105, 0.033, 0.34, 0.62], shock: [0.085, 0.27, 0.34], bar: [0.035, 0.19, 0.8], cover: [-0.135, 0.085, 0.68, 0.052], frame: [['B', 'alu', [-1, 1, 0.2, 0.7, 0.15, 1.1]]], strip: [0.1, -0.13, 0.42, 1.0],
    cut: { brakes: [['F', 'disc'], ['F', 'dark', [-0.08, 0.08]], ['R', 'disc', [-1, 0]], ['L', 'gloss', [-0.12, 0.12, -0.05, 0.11, 1.25, 1.375]], ['A', 'header']], exhaust: [['B', 'pipe', [-1, 1, -0.05, 0.3, -1, 0.3]]] }, tint: { pipe: [['B', 'header']], gearing: [['R', 'disc', [0, 1]]], spring: [['B', 'accent', [-0.09, 0.09, 0.2, 0.34, 0.36, 0.5]]] } },
  // (the simple bikes: bike.js)
  simpleE: { pack: [[1.08, 0.36], [1.06, 0.03], [0.7, 0.03], [0.7, 0.36]], band: [[1.075, 0.24], [1.07, 0.17], [0.7, 0.17], [0.7, 0.24]], hw: 0.115, ctrl: [1.12, 0.22, 0.05], motor: [0.66, 0.08, 0.08, [0.085, 0.13], [-0.13, -0.085]], F: [[0.045], 0.13, 0.17, 160], R: [[-0.045], 0.11, 0.16, 45], shock: [0.06, 0.3, 0.45], bar: [0.035, 0.24, 0], strip: [0.09, 0.0, 0.55, 1.0], sprocket: 0.1 },
  simpleG: { F: [[0.06], 0.13, 0.17, 160], R: [[-0.055], 0.11, 0.16, 45], can: [[[0.2, 0.19, 0.34], [0.2, 0.58, -0.14], 0.074]], shock: [0.07, 0.3, 0.45], bar: [0.035, 0.24, 0], cover: [-0.135, 0.1, 0.72, 0.05], strip: [0.09, -0.02, 0.55, 0.9], sprocket: 0.1 },
};
MODP.smc = { ...MODP.ktm, F: [[0.061, -0.061], 0.152, 0.186, 188], R: [[-0.07], 0.124, 0.165, 52], cut: { ...MODP.ktm.cut, brakes: [['F', 'disc'], ['F', 'gold'], ['R', 'disc', [-0.1, 0]], ['L', 'alu', [0.02, 0.092, -0.07, 0.02, 1.31, 1.4]]] }, tint: { ...MODP.ktm.tint, gearing: [['R', 'dark', [0.08, 0.13]], ['R', 'disc', [0.08, 0.13]]] } };
const modSkin = (c, r, m, v, k = 0) => { _bmC.set(c); return { c: [_bmC.r, _bmC.g, _bmC.b], r: r * 255, m: m * 255, v: v * 255, k }; };
const modOn = (F, slot) => { const m = MOD_BY_ID[F.parts[slot]]; return m ? { ...(m.look || {}), m } : null; };
const modBig = (g) => clamp(1 + ((g.m.mul && g.m.mul.ka || 1) - 1) * 1.6, 0.82, 1.2);          // (a bigger back sprocket for quicker gearing)
// pieces of the model itself. at(group) gives [new look by material and place, or null; what stays on, or null]
function modLook(name, F) {
  const P = MODP[name], cut = [], tint = [], paint = F.paint, on = (s) => modOn(F, s); if (!P) return null; const T = P.tint || {}, C = P.cut || {}, add = (rules, skin) => { for (const q of rules || []) tint.push([...q.slice(0, 2), q[2], skin]); };
  const sus = on('suspension'), exh = on('exhaust'), gr = on('gearing'), bars = on('bars'), ty = on('tyres'), seat = on('seat'), spring = paint.spring || sus && (sus.spring || sus.col);
  if (paint.frame) add(P.frame, modSkin(paint.frame, 0.42, 0.45, 0.35)); if (spring) add(T.spring, modSkin(spring, 0.36, 0.2, 0.7));
  if (sus) { const k = modSkin(sus.col || '#d6a64f', 0.26, 0.85, 0.5); add(T.fork, k); add(T.shock, k); add(T.stanchion, modSkin('#2a272b', 0.16, 0.9, 0.6)); }
  if (exh) { cut.push(...(C.exhaust || [])); add(T.pipe, modSkin(exh.pipe || (exh.m.price > 1200 ? exh.col : '') || '#8f9092', 0.26, 0.95, 0.1, exh.m.price > 1200 ? 0 : 8)); }
  if (gr) add(T.gearing, modSkin(gr.col || '#f2a81d', 0.34, 0.8, 0.4)); if (bars) add(T.bars, modSkin(bars.col || '#c8102e', 0.32, 0.6, 0.6)); if (on('brakes')) cut.push(...(C.brakes || [])); if (ty && ty.kind === 'slick' && BIKES[bikeKey].knobby) cut.push(['F', 'tyre'], ['R', 'tyre']);
  const inside = (b, x, y, z) => !b || x >= b[0] && x <= b[1] && (b.length < 4 || y >= b[2] && y <= b[3]) && (b.length < 6 || z >= b[4] && z <= b[5]);
  return { spring, gear: gr && { col: gr.col || '#f2a81d', k: modBig(gr) }, seat: !!seat, rise: bars ? Math.min(0.05, bars.rise || 0.03) * P.bar[2] : 0, at: (g) => {
    const t = tint.filter((q) => q[0] === g), c = cut.filter((q) => q[0] === g);
    return [t.length ? (m, x, y, z) => { for (const q of t) if (q[1] === m && inside(q[2], x, y, z)) return q[3]; return null; } : null, c.length ? (m, x, y, z) => { for (const q of c) if (q[1] === m && inside(q[2], x, y, z)) return false; return true; } : null];
  } };
}

// ---------------------------------------------------------------- the pieces
// geometry already coloured (bikePart), put together as one
function modMerge(list) {
  let n = 0, k = 0; for (const g of list) { n += g.attributes.position.count; k += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(), ix = new (n > 65535 ? Uint32Array : Uint16Array)(k); let a = 0, b = 0;
  for (const [key, T, size, norm] of [['position', Float32Array, 3], ['normal', Float32Array, 3], ['color', Float32Array, 3], ['aLook', Uint8Array, 4, true], ['aKind', Uint8Array, 4]]) { const A = new T(n * size); let o = 0; for (const g of list) { A.set(g.attributes[key].array, o); o += g.attributes[key].array.length; } out.setAttribute(key, new THREE.BufferAttribute(A, size, !!norm)); }
  for (const g of list) { const c = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) ix[b++] = g.index.getX(i) + a; else for (let i = 0; i < c; i++) ix[b++] = a + i; a += c; g.dispose(); }
  out.setIndex(new THREE.BufferAttribute(ix, 1)); return out;
}
let _modM = null;
const modMat = () => _modM && _modM.q === quality ? _modM.m : (_modM = { q: quality, m: shiny(quality === 'low' ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55, side: THREE.DoubleSide })) }).m;
// a round bar from a to b
function modRod(a, b, r1, r2 = r1, n = 14, open = false) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), n, 1, open); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Yv, d.normalize()))); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
const modBox = (w, h, d, e = 0.3) => new THREE.BufferGeometry().copy(roundedBox(w, h, d, Math.min(w, h, d) * e));
// a flat round plate facing sideways: outside radius, inside radius, [how many holes, where, how big] rings of them
function modPlate(r, ri, holes, w, n = 48) {
  const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); if (ri) { const h = new THREE.Path(); h.absarc(0, 0, ri, 0, TAU, true); s.holes.push(h); }
  for (const [k, at, big, off = 0] of holes) for (let i = 0; i < k; i++) { const h = new THREE.Path(), a = (i + off) / k * TAU; h.absarc(Math.cos(a) * at, Math.sin(a) * at, big, 0, TAU, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: n }); return g.translate(0, 0, -w / 2).rotateY(Math.PI / 2);
}
const MODC = { alu: ['#a4a8ac', [0.36, 0.9, 0], 8], dark: ['#26282c', [0.42, 0.7, 0], 6], black: ['#17181a', [0.6, 0, 0.1], 0], rubber: ['#131314', [0.86, 0, 0], 12], disc: ['#a9adb0', [0.24, 1, 0], 9] };
const ANOD = [0.3, 0.75, 0.5], PAINTED = [0.36, 0.25, 0.9];          // (anodised, painted)

function modDress(r, B, F) {
  const on = {}; let some = false; for (const s in F.parts) { const l = modOn(F, s); if (l) { on[s] = l; some = true; } }
  if (on.glow) modLight(r, B, F, on.glow); const D = r.detailed, extra = D && F.paint.spring; if (!some && !extra || B.style === 'scooter') return;
  const low = quality === 'low', name = D ? BIKE_MODELS[bikeKey] : B.type === 'gas' ? 'simpleG' : 'simpleE', P = MODP[name]; if (!P) return;
  const s = D ? D.s : 1, yF = (B.Rf || B.R) - B.R, at = D ? D.at : (z, y) => [y, z], zero = [0, 0, 0], accent = F.paint.accent || B.accent;
  // which group a piece hangs on, and where that group's own middle is
  const G = D ? { body: [r.body, zero], steer: [D.steer, D.pivot], low: [D.low, D.pivot], swing: [D.swing, D.swing.position.toArray()], back: [r.wheels[0], zero], front: [r.wheels[1], zero] } : { body: [r.body, zero], steer: [r.body, zero], low: [r.body, zero], swing: [r.body, zero], back: [r.wheels[0], zero], front: [r.wheels[1], zero] }, bits = {};
  const V = (g, x, y, z) => { const [u, a] = at(z, y), o = G[g][1]; return V3(x * s, u - o[1], a - o[2]); };          // model metres to the group's own
  const put = (g, geo, col, look, kind = 0, wh = 0, a = 0, b = 0) => { if (Array.isArray(col)) { look = col[1]; kind = col[2]; col = col[0]; } bikePart(geo, col, look, kind); if (geo.attributes.normal.array.constructor !== Float32Array) geo.computeVertexNormals(); const o = G[g][1], K = geo.attributes.aKind.array; for (let i = 0; i < K.length; i += 4) { K[i + 1] = wh; K[i + 2] = wh ? a : 100 + o[1] * 100; K[i + 3] = wh ? b : 100 + o[2] * 100; } (bits[g] ||= []).push(geo); };
  const plate = (outline, w, g = 'body') => { const o = G[g][1]; return framePlate(outline.map(([z, y]) => { const [u, a] = at(z, y); return [a - o[2], u - o[1]]; }), null, w * s); };

  if (on.battery && P.pack) {
    const l = on.battery, hw = P.hw + (l.m.add && l.m.add.mass >= 4 ? 0.006 : 0), band = l.band || accent;
    put('body', plate(P.pack, hw * 2 - 0.016), l.col || '#1a1b1e', [0.45, 0.35, 0.3], 6); put('body', plate(P.band, hw * 2 - 0.006), band, PAINTED, 0);
    // ribs down its front, and a pair of catches
    if (!low) { const [a, b] = P.pack, n = 7; for (let i = 1; i < n; i++) { const t = i / n, z = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, p = V('body', 0, y, z + 0.004); put('body', modBox(hw * 1.7 * s, 0.006, 0.016).translate(p.x, p.y, p.z), MODC.dark); } for (const x of [-1, 1]) { const q = P.pack[P.pack.length - 1], p = V('body', x * (hw + 0.003), (q[1] + a[1]) / 2 - 0.05, (q[0] + a[0]) / 2 + 0.01); put('body', modBox(0.008, 0.03, 0.045).translate(p.x, p.y, p.z), MODC.alu); } }
  }
  if (on.controller && P.ctrl) {
    const l = on.controller, [z, y, tip] = P.ctrl, p = V('body', 0, y, z), col = l.col || '#101114', w = 0.142 * s, h = 0.15 * s, d = 0.036 * s, go = (g, c, k, q) => { g.rotateX(tip).translate(p.x, p.y, p.z); put('body', g, c, k, q); };
    go(modBox(w, h, d, 0.2), col, [0.4, 0.75, 0.1], 6); for (const x of [-1, 1]) { go(modBox(0.01, h * 1.04, d * 1.35).translate(x * w / 2, 0, 0.004), col, [0.4, 0.75, 0.1], 6); go(modBox(0.004, h * 0.86, 0.009).translate(x * (w / 2 + 0.005), 0, 0.012), l.band || accent, ANOD); }
    const n = low ? 4 : 9; for (let i = 0; i < n; i++) go(new THREE.BoxGeometry(0.0045, h * 0.9, 0.02).translate((i / (n - 1) - 0.5) * w * 0.82, 0, d / 2 + 0.009), col, [0.4, 0.75, 0.1], 6);
    if (!low) { go(new THREE.BoxGeometry(w * 0.9, 0.012, 0.0215).translate(0, h * 0.3, d / 2 + 0.0095), l.band || accent, ANOD); for (const x of [-0.03, 0, 0.03]) { const a = V('body', x, y - 0.07, z - 0.012), b = V('body', x, y - 0.13, z - 0.07); put('body', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().add(V3(0, -0.03, -0.01)), b.clone().add(V3(0, -0.01, 0.03)), b]), 12, 0.0065, 6), '#c2560f', [0.6, 0, 0.2], 12); } }
  }
  if (on.motor && P.motor) {
    const l = on.motor, [z, y, rad, ...sides] = P.motor, q = rad * s;
    for (const [x0, x1] of sides) {
      const xa = Math.min(x0, x1), xb = Math.max(x0, x1), out = Math.abs(xb) > Math.abs(xa) ? xb : xa, dir = Math.sign(out), p = V('body', 0, y, z), n = low ? 2 : Math.max(2, Math.round((xb - xa) / 0.011));
      put('body', modRod(p.clone().setX(xa * s), p.clone().setX(xb * s), q * 0.93, q * 0.93, 28), l.col || '#c9ccd0', [0.38, 0.85, 0.1], 6);
      for (let i = 0; i < n; i++) { const x = (xa + (xb - xa) * (i + 0.5) / n) * s; put('body', modRod(p.clone().setX(x - 0.0022), p.clone().setX(x + 0.0022), q * 1.08, q * 1.08, 28), l.col || '#c9ccd0', [0.36, 0.88, 0.1], 8); }
      put('body', modPlate(q * 0.86, q * 0.6, [], 0.007).translate(out * s + dir * 0.0025, p.y, p.z), l.band || accent, ANOD); put('body', modRod(p.clone().setX(out * s), p.clone().setX(out * s + dir * 0.005), q * 0.3, q * 0.26, 16), MODC.dark);
      if (!low) for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, c = V3(out * s, p.y + Math.sin(a) * q * 0.73, p.z + Math.cos(a) * q * 0.73); put('body', modRod(c, c.clone().setX(out * s + dir * 0.0085), 0.0045, 0.0045, 6), MODC.alu); }
    }
  }
  if (on.exhaust && P.can) for (const [a, b, rad, from] of P.can) {
    const l = on.exhaust, A = V('body', ...a), E = V('body', ...b), d = E.clone().sub(A).normalize(), q = rad * s, L = A.distanceTo(E), on2 = (t) => A.clone().addScaledVector(d, t), col = l.col || '#1b1c1f', tip = '#' + new THREE.Color(l.tip || '#c9ccd0').lerp(new THREE.Color('#8f9398'), 0.45).getHexString(), shiny2 = new THREE.Color(col).getHSL({}).l > 0.25, look = shiny2 ? [0.27, 0.92, 0.1] : [0.38, 0.1, 1];
    put('body', modRod(on2(0), on2(0.05), q * 0.5, q, 24, true), tip, [0.28, 0.9, 0.1], 8); put('body', modRod(on2(0.05), on2(L - 0.05), q, q, 28, true), col, look, shiny2 ? 8 : 0);
    put('body', modRod(on2(L - 0.05), on2(L - 0.006), q * 1.035, q * 0.98, 28), tip, [0.24, 0.92, 0.3]); put('body', modRod(on2(L - 0.008), on2(L + 0.014), q * 0.6, q * 0.56, 20, true), tip, [0.24, 0.92, 0.3]); put('body', modRod(on2(L - 0.004), on2(L - 0.002), q * 0.57, q * 0.57, 20), '#050506', [0.95, 0, 0]);
    put('body', modRod(on2(0.05), on2(0.066), q * 1.035, q * 1.035, 28), tip, [0.28, 0.9, 0.1]); put('body', modRod(on2(L * 0.55), on2(L * 0.55 + 0.02), q * 1.05, q * 1.05, 28), MODC.dark);
    { const m = on2(L * 0.55 + 0.01), t = m.clone(); t.x -= Math.sign(m.x) * (q + 0.035); t.y += q * 0.9; const g = modRod(m, t, 0.008, 0.008, 6); put('body', g, MODC.dark); }          // (the bracket it hangs from)
    if (from) { const S0 = V('body', ...from); put('body', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([S0, S0.clone().lerp(A, 0.55).add(V3(0, -0.012, 0)), on2(0.004), on2(0.02)]), 16, q * 0.46, 12), l.m.price > 1200 ? col : '#8f9092', [0.26, 0.95, 0.1], l.m.price > 1200 ? 0 : 8); }
  }
  if (on.gearing && P.sprocket && !low) { const g = on.gearing, k = P.sprocket * modBig(g); put('back', sprocket(k, 0.0159, 0.005).translate(0.062, 0, 0), g.col || '#f2a81d', [0.34, 0.8, 0.4]); }
  if (on.brakes) {
    const l = on.brakes, col = l.col || '#c8102e', big = l.disc || 1.2, kf = D ? D.wk : [1, 1];
    for (const [w, [xs, r0, cap, ang], group] of [[1, P.F, 'low'], [0, P.R, 'swing']]) {
      const k = kf[w], q = Math.min(r0 * big, cap) * k, g = w ? 'front' : 'back', o = G[group][1], c = D ? [w ? yF - o[1] : -o[1], w ? B.L - o[2] : -o[2]] : [w ? yF : 0, w ? B.L : 0], up = ang * Math.PI / 180, leg = (w ? 116 : ang > 180 ? 372 : 14) * Math.PI / 180;
      for (const x of xs) {
        const X = x * k, on3 = (dist, a) => V3(0, c[0] + Math.sin(a) * dist, c[1] + Math.cos(a) * dist);
        put(g, modPlate(q, q * 0.7, low ? [] : [[20, q * 0.94, q * 0.026], [20, q * 0.85, q * 0.026, 0.33], [20, q * 0.76, q * 0.026, 0.66]], 0.0048, low ? 18 : 30).translate(X, 0, 0), MODC.disc[0], MODC.disc[1], 9, w ? 2 : 1);
        put(g, modPlate(q * 0.72, Math.min(q * 0.3, 0.034), low ? [] : [[6, q * 0.5, q * 0.165], [6, q * 0.62, q * 0.04, 0.5]], 0.006, low ? 14 : 24).translate(X, 0, 0), '#202226', [0.36, 0.75, 0.3], 6);
        // the caliper sits over the edge of the disc: two halves, a bridge, its bolts
        const cq = q - 0.017, m = on3(cq, up), turn = Math.PI / 2 - up, side = Math.sign(x) || 1, place = (geo) => geo.rotateX(turn).translate(X, m.y, m.z);          // (up its own y is away from the axle)
        for (const h of [-1, 1]) { put(group, place(modBox(0.017, 0.046, 0.088, 0.42).translate(h * 0.014, 0, 0)), col, PAINTED, 0); if (!low) for (const z of [-0.021, 0.021]) put(group, place(modRod(V3(h * 0.014, 0, z), V3(h * 0.0255, 0, z), 0.014, 0.0125, 14)), col, PAINTED, 0); }
        put(group, place(modBox(0.034, 0.014, 0.05, 0.3).translate(0, 0.02, 0)), col, PAINTED, 0);
        if (D) { const e = w ? on3(cq * 0.92, leg) : on3(cq * 1.05, leg); const a = m.clone().setX(X + side * 0.012), b = e.setX(w ? side * Math.max(0.085, Math.abs(X) + 0.018) : side * Math.max(0.07, Math.abs(X))); const d = a.distanceTo(b); if (d > 0.02 && d < 0.2) put(group, modRod(a, b, 0.008, 0.01, 8), MODC.dark); }
      }
    }
  }
  if (on.suspension) {
    const l = on.suspension, col = l.col || '#d6a64f';
    if (D) { const [[z1, y1], [z0, y0]] = D.H.fork, zl = (y) => z1 + (y1 - y) / (y1 - y0) * (z0 - z1);
      if (P.leg) for (const x of [-1, 1]) { const [X, q, a, b] = P.leg; put('steer', modRod(V('steer', x * X, a, zl(a)), V('steer', x * X, b, zl(b)), q * s, q * s, 22), col, [0.26, 0.85, 0.5]); put('steer', modRod(V('steer', x * X, a - 0.012, zl(a - 0.012)), V('steer', x * X, a + 0.006, zl(a + 0.006)), q * 0.9 * s, q * 1.06 * s, 22), MODC.black); } }
    const p = V('body', ...P.shock), u = V3(0, 0.05, 0.012); put('body', modRod(p.clone().sub(u), p.clone().add(u), 0.0185, 0.0185, 18), col, [0.26, 0.85, 0.5]); put('body', modRod(p.clone().add(u), p.clone().addScaledVector(u, 1.2), 0.0195, 0.0175, 18), '#c8102e', ANOD); put('body', modRod(p.clone().addScaledVector(u, -1.18), p.clone().sub(u), 0.017, 0.0195, 18), MODC.dark);
    if (!low) { const a = p.clone().addScaledVector(u, -1.15); put('body', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().add(V3(-0.01 * Math.sign(p.x), -0.02, 0.01)), V3(p.x * 0.45, a.y - 0.012, a.z + 0.045), V3(0, a.y + 0.01, a.z + 0.06)]), 12, 0.0045, 6), MODC.rubber); }
  }
  if (P.coil && (on.suspension || F.paint.spring)) { const [x, y0, z0, y1, z1] = P.coil, a = V('body', x, y0, z0), b = V('body', x, y1, z1), d = b.clone().sub(a), L = d.length(), pts = [], q = new THREE.Quaternion().setFromUnitVectors(Yv, d.normalize()); for (let i = 0; i <= 70; i++) { const an = i / 70 * TAU * 6; pts.push(V3(Math.cos(an) * 0.034, L * i / 70, Math.sin(an) * 0.034).applyQuaternion(q).add(a)); } put('body', modRod(a, b, 0.02, 0.016, 14), MODC.dark); put('body', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 60 : 130, 0.0058, 6), F.paint.spring || on.suspension.spring || on.suspension.col || '#d6a64f', [0.36, 0.2, 0.7]); }
  if (on.tyres) for (const w of [0, 1]) {
    const g = w ? 'front' : 'back', R = w ? B.Rf || B.R : B.R, bead = D ? D.rim[w] - 0.01 : R * 0.68, kind = on.tyres.kind, wide = D && !w ? 1.12 : 1;
    if (kind === 'slick' && B.knobby && D) {
      const h = R - bead, W = (w ? 0.056 : 0.066), prof = [[-0.62, -0.02], [-0.78, 0.06], [-0.98, 0.32], [-1, 0.5], [-0.92, 0.68], [-0.74, 0.83], [-0.48, 0.94], [-0.2, 0.99], [0, 1], [0.2, 0.99], [0.48, 0.94], [0.74, 0.83], [0.92, 0.68], [1, 0.5], [0.98, 0.32], [0.78, 0.06], [0.62, -0.02]].map(([x, y]) => new THREE.Vector2(bead + y * h, x * W));
      put(g, new THREE.LatheGeometry(prof, low ? 32 : 72).rotateZ(Math.PI / 2), '#1b1b1c', [0.9, 0, 0], 2, w ? 2 : 1, R * 500, bead * 500);
    } else if (kind === 'knob' && !B.knobby) {
      // blocks round it: a row down the middle and one on each shoulder
      const W = D ? 0.05 * wide : 0.06, n = low ? 26 : 38, one = [];
      for (let i = 0; i < n; i++) for (const [x, off, dn, tilt] of [[-0.24, 0, 0, 0], [0.24, 0, 0, 0], [-0.82, 0.5, 0.017, 0.75], [0.82, 0.5, 0.017, -0.75]]) one.push(new THREE.BoxGeometry(Math.abs(x) < 0.5 ? 0.019 : 0.021, 0.022, 0.021).rotateZ(tilt).translate(x * W, R - dn - 0.011, 0).rotateX((i + off) / n * TAU));
      for (const q of one) put(g, q, '#1a1a1b', [0.92, 0, 0], 12);
    }
  }
  if (on.bars) {
    const l = on.bars, col = l.col || '#c8102e', [cw, ix, lift] = P.bar, g = D ? 'steer' : 'body', o = G[g][1], y = (D ? D.grip.y : r.barY.y) - o[1], z = (D ? D.grip.z : r.barY.z) - o[2], X = ix * s, look = [0.3, 0.6, 0.7];
    if (lift) {
      // the bar itself, two clamps on their risers, and a brace across with its pad
      const dip = D ? 0.02 : 0, pts = [[-X, 0, 0], [-X * 0.8, -dip * 0.25, dip * 0.5], [-X * 0.5, -dip, dip * 1.2], [0, -dip, dip * 1.2], [X * 0.5, -dip, dip * 1.2], [X * 0.8, -dip * 0.25, dip * 0.5], [X, 0, 0]].map((p) => V3(p[0], y + p[1], z + p[2]));
      put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 14 : 36, 0.0135, low ? 6 : 12), col, look); const yb = y - dip, zb = z + dip * 1.2, cx = cw * s;
      for (const x of [-1, 1]) { put(g, modBox(0.028, 0.034, 0.04).translate(x * cx, yb, zb), MODC.alu); put(g, modRod(V3(x * cx, yb - 0.065 * s, zb + 0.022), V3(x * cx, yb - 0.01, zb), 0.0135, 0.0135, 14), MODC.alu); }
      const yc = y + 0.032, bx = X * 0.72; put(g, modRod(V3(-bx, yc, z + dip * 0.7), V3(bx, yc, z + dip * 0.7), 0.0065, 0.0065, 10), col, look); for (const x of [-1, 1]) { put(g, modRod(V3(x * bx, yc, z + dip * 0.7), V3(x * bx * 1.06, y - 0.004, z + dip * 0.55), 0.0075, 0.009, 10), MODC.dark); }
      if (!low) put(g, modRod(V3(-bx * 0.62, yc, z + dip * 0.7), V3(bx * 0.62, yc, z + dip * 0.7), 0.017, 0.017, 16), MODC.black);
    } else for (const x of [-1, 1]) put(g, modRod(V3(x * cw * s, y, z + 0.022), V3(x * X, y, z + 0.004), 0.0145, 0.0135, 14), col, look);          // (clip-ons)
  }
  if (on.pegs) {
    const l = on.pegs, col = l.col || '#c9ccd0', p = D ? D.peg : { x: 0.17, y: 0.35 - B.R, z: B.style === 'sport' || B.style === 'naked' ? 0.52 : 0.64 }, look = [0.36, 0.85, 0.1];
    for (const x of [-1, 1]) {
      const bx = (w, h, d, dx, dy, dz, c = col, k = 8) => put('body', new THREE.BoxGeometry(w, h, d).translate(x * (p.x + dx), p.y + dy, p.z + dz), c, look, k);
      bx(0.1, 0.012, 0.007, 0, 0, 0.026); bx(0.1, 0.012, 0.007, 0, 0, -0.026); for (const q of [-0.047, -0.016, 0.016, 0.047]) bx(0.006, 0.012, 0.05, q, 0, 0); if (!low) for (let i = 0; i < 7; i++) for (const z of [-0.026, 0.026]) bx(0.005, 0.008, 0.005, -0.045 + i * 0.015, 0.009, z);
      put('body', modRod(V3(x * (p.x - 0.045), p.y - 0.002, p.z), V3(x * (p.x - 0.1), p.y + (B.style === 'sport' || B.style === 'naked' || B.style === 'grom' ? 0.01 : 0.06), p.z + 0.012), 0.0115, 0.0135, 12), MODC.dark);
    }
  }
  if (on.engine && P.cover) { const c = on.engine.col || '#c8102e', [x, y, z, rad] = P.cover, p = V('body', x, y, z), q = rad * s, d = Math.sign(x); put('body', modRod(p, p.clone().add(V3(d * 0.009, 0, 0)), q, q * 0.93, 30), c, ANOD); put('body', modPlate(q * 0.62, q * 0.44, [], 0.004).translate(p.x + d * 0.0105, p.y, p.z), MODC.alu); if (!low) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, b = p.clone().add(V3(0, Math.sin(a) * q * 0.78, Math.cos(a) * q * 0.78)); put('body', modRod(b, b.clone().add(V3(d * 0.0125, 0, 0)), 0.0042, 0.0042, 6), MODC.alu); } }

  for (const g in bits) { const m = new THREE.Mesh(modMerge(bits[g]), D ? D.mat.plain : modMat()); m.castShadow = m.receiveShadow = true; m.userData.mod = 1; G[g][0].add(m); }
}

// ---------------------------------------------------------------- underglow
// a line of LEDs under each side, and their light on the road: one soft patch that stays flat on the ground whatever the
// bike does above it, and thins out as you leave it
let _glowTex = null;
function glowTex() {
  if (_glowTex) return _glowTex; const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const g = cv.getContext('2d'), im = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const u = Math.abs(x - 31.5) / 31.5, v = Math.max(0, Math.abs(y - 63.5) / 63.5 - 0.35) / 0.65, d = Math.min(1, Math.hypot(u, v)), a = Math.pow(1 - d, 2) * (0.75 + 0.25 * Math.exp(-Math.pow((u - 0.2) * 7, 2))) * 255, o = (y * 64 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = a; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); return _glowTex = new THREE.CanvasTexture(cv);
}
function modLight(r, B, F, l) {
  const D = r.detailed, name = D ? BIKE_MODELS[bikeKey] : B.type === 'gas' ? 'simpleG' : 'simpleE', P = MODP[name]; if (!P || B.style === 'scooter') return;
  const s = D ? D.s : 1, at = D ? D.at : (z, y) => [y, z], [x, y, z0, z1, y1 = y] = P.strip, c = new THREE.Color(F.glow || l.col || GLOW_STD), [ua, za] = at(z0, y), [ub, zb] = at(z1, y1);
  const tubes = merge([-1, 1].map((q) => modRod(V3(q * x * s, ua, za), V3(q * x * s, ub, zb), 0.006, 0.006, 8))), line = new THREE.Mesh(tubes, new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); r.body.add(line);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.5, B.L * 1.75).rotateX(-Math.PI / 2), nearer(new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, fog: false, toneMapped: false, ...ADDLIGHT }), 0.998));
  pool.renderOrder = 2; pool.position.set(0, 0.014 - B.R, B.L / 2); pool.userData.glow = 1; r.root.add(pool); r.glow = { line, pool, c, k: -1 }; glowLevel(r, 1);
}
function glowLevel(r, k) {
  const G = r.glow, n = neonLit(), key = Math.round(n * 40) * 1000 + Math.round(k * 60); if (key === G.k) return; G.k = key;
  G.line.material.color.copy(G.c).multiplyScalar(lerp(0.5, quality === 'low' ? 1 : 2.4, n)); G.pool.material.color.copy(G.c).multiplyScalar(lerp(0.03, 0.62, n) * k); G.pool.visible = k > 0.02;
}
const _glQ = new THREE.Quaternion(), _glW = new THREE.Quaternion(), _glV = new THREE.Vector3();
// r: the bike being drawn, with S and FOOT its own; still: it's standing somewhere by itself
function modGlow(r, still = false) {
  const G = r.glow; if (!G) return; const o = r.root, B = r.B, park = still || FOOT.on && FOOT.park; if (!park && S.crashed) { glowLevel(r, 0); return; }
  const vb = S.vb, high = park || !(vb && vb.air) ? 0 : Math.max(0, vb.Y !== undefined ? vb.Y - vb.g : S.y || 0), k = clamp(1 - high / 1.3, 0, 1); glowLevel(r, k * k); if (k <= 0.02) return;
  // flat on the ground under the bike: whatever the bike turns, it turns back
  _glW.setFromAxisAngle(Yv, o.rotation.y); if (!park) { const w = S.vis && S.vis.whip || 0; if (w > 0.03) _glW.setFromAxisAngle(Yv, S.psi); if ((S.y || 0) < 0.25) _glW.premultiply(groundTilt(o.position.x, o.position.z)); else _glW.multiply(_glQ.setFromAxisAngle(Xv, -(S.gp || 0))); }
  _glQ.copy(o.quaternion).invert(); _glV.set(0, 0, B.L / 2).applyQuaternion(_glW); _glV.y += (park ? 0 : (S.y || 0) + B.R - o.position.y) - B.R - high + 0.014;
  G.pool.position.copy(_glV.applyQuaternion(_glQ)); G.pool.quaternion.copy(_glQ).multiply(_glW);
}
