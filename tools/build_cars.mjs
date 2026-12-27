// Wheelie City: turn the downloaded car models into one small file the game reads.
//   npm i meshoptimizer   (anywhere; pass its folder)
//   python -I tools/build_car_textures.py <glb folder> <work folder>
//   node tools/build_cars.mjs <glb folder> <work folder> <folder of meshoptimizer> [driver.json]
// Writes wheelie-city/assets/cars/cars.bin (gzip: a JSON header, then the numbers).
// Every model ends up nose along +z, left along +x, on the ground, in metres. Each corner carries a "part": what it is.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath, pathToFileURL } from 'url';
const [, , SRC, WORK, MO, DRV] = process.argv;
const { MeshoptSimplifier: MS } = await import(pathToFileURL(path.join(MO, 'meshopt_simplifier.js'))); await MS.ready;
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'wheelie-city', 'assets', 'cars', 'cars.bin');
const ATLAS = JSON.parse(fs.readFileSync(path.join(WORK, 'atlas.json'))), PIX = { cars: fs.readFileSync(path.join(WORK, 'cars.rgba')), trucks: fs.readFileSync(path.join(WORK, 'trucks.rgba')) };
// parts: painted metal, plain, the lamps, glass, painted metal with its own picture (police, taxi), the cabin, tyres and rims
const P = { paint: 0, plain: 1, head: 2, tail: 3, left: 4, right: 5, rev: 6, red: 7, blue: 8, sign: 9, dark: 10, livery: 11, cabin: 12, wheel: 13, glass: 14 };

const MODELS = {
  kiri: 'kiri_10', carter: 'carter_98', trinity: 'trinity_03', urban: 'urban_10_-', ace: 'ace_11', sigil: 'sigil_07', conquer: 'conquer_89', shvan: 'shvan_92', lct: 'lct_3000', phoenix: 'phoenix_455', roadster: 'roadster_00', saba: 'saba_v12',
  taxi: 'illinois_90_taxi', police: 'illinois_90_police', policesuv: 'urban_10_cop',
};
// from the service vehicle pack: node name, and how much bigger than modelled (the pack runs small)
const TRUCKS = { citybus: ['citybus', 1.16], schoolbus: ['school_bus', 1.1], firetruck: ['fire_truck', 1.08], garbage: ['garbage_truck', 1.08], towtruck: ['towtruck', 1.06], service: ['rdservtruck', 1.08], ambulance: ['ambulance', 1.06], postvan: ['postvan', 1.06] };

function readGlb(file) {
  const d = fs.readFileSync(file), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), b = d.subarray(28 + n);
  const acc = (i, k) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5126: [4, 'readFloatLE'], 5125: [4, 'readUInt32LE'], 5123: [2, 'readUInt16LE'] }[a.componentType], st = v.byteStride || T[0] * k, o0 = (v.byteOffset || 0) + (a.byteOffset || 0), o = new Float64Array(a.count * k);
    for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) o[q * k + c] = b[T[1]](o0 + q * st + c * T[0]);
    return o;
  };
  const mul = (a, c) => { const o = new Array(16).fill(0); for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let k = 0; k < 4; k++) o[x * 4 + y] += a[k * 4 + y] * c[x * 4 + k]; return o; };
  const loc = (o) => { if (o.matrix) return o.matrix; const [x, y, z, w] = o.rotation || [0, 0, 0, 1], s = o.scale || [1, 1, 1], t = o.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
  const out = [];
  const walk = (i, M) => {
    const o = j.nodes[i]; M = mul(M, loc(o));
    if (o.mesh !== undefined) for (const q of j.meshes[o.mesh].primitives) {
      const p = acc(q.attributes.POSITION, 3), nn = acc(q.attributes.NORMAL, 3), uv = acc(q.attributes.TEXCOORD_0, 2), ix = acc(q.indices, 1);
      // (normals: the cofactor matrix, right for any scale)
      const [a, b_, c, , d_, e, f, , g, h, k] = M, C = [e * k - f * h, f * g - d_ * k, d_ * h - e * g, c * h - b_ * k, a * k - c * g, b_ * g - a * h, b_ * f - c * e, c * d_ - a * f, a * e - b_ * d_];
      const tris = [];
      for (let t = 0; t < ix.length; t += 3) tris.push([0, 1, 2].map((s) => { const v = ix[t + s], x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2], u = nn[v * 3], w = nn[v * 3 + 1], q2 = nn[v * 3 + 2]; let nx = C[0] * u + C[3] * w + C[6] * q2, ny = C[1] * u + C[4] * w + C[7] * q2, nz = C[2] * u + C[5] * w + C[8] * q2; const L = Math.hypot(nx, ny, nz) || 1;
        return { p: [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]], n: [nx / L, ny / L, nz / L], uv: [uv[v * 2], uv[v * 2 + 1]] }; }));
      out.push({ M, name: o.name, mat: j.materials[q.material].name, tris });
    }
    for (const c of o.children || []) walk(c, M);
  };
  for (const r of j.scenes[0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return out;
}
const turnV = (v, c, s) => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
// onto the shared sheet: each triangle's picture moved back inside its own cell
function toAtlas(tris, key) {
  const A = ATLAS[key]; if (!A) throw new Error('no cell for ' + key);
  for (const t of tris) for (const k of [0, 1]) { const m = Math.floor(Math.min(...t.map((v) => v.uv[k])) + 0.02); for (const v of t) { v.uv = v.uv.slice(); v.uv[k] = A[1 + k] + A[3 + k] * Math.min(0.998, Math.max(0.002, v.uv[k] - m)); } }
}
const colAt = (sheet, t) => { const u = (t[0].uv[0] + t[1].uv[0] + t[2].uv[0]) / 3, v = (t[0].uv[1] + t[1].uv[1] + t[2].uv[1]) / 3, i = (Math.min(767, v * 768 | 0) * 1024 + Math.min(1023, u * 1024 | 0)) * 4, B = PIX[sheet]; return [B[i], B[i + 1], B[i + 2], B[i + 3]]; };
const mid = (t, k) => (t[0].p[k] + t[1].p[k] + t[2].p[k]) / 3;
// what a lamp is, from its colour and where it sits
function lampOf(c, t, H) {
  const [r, g, b] = c, x = mid(t, 0), y = mid(t, 1), z = mid(t, 2), top = y > H * 0.86;
  if (b > r * 1.6 && b > 40) return P.blue;
  if (r > g * 2.6 && r > 40) return top && z > -1.2 ? P.red : P.tail;
  if (r > b * 1.9 && r > 50) return top ? P.sign : x > 0 ? P.left : P.right;
  return z > 0 ? P.head : top ? P.plain : P.rev;
}
function bounds(tris) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of tris) for (const v of t) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v.p[k]); hi[k] = Math.max(hi[k], v.p[k]); } return { lo, hi, c: lo.map((l, k) => (l + hi[k]) / 2), s: lo.map((l, k) => hi[k] - l) }; }
const area = (t) => { const [a, b, c] = t.map((v) => v.p), u = b.map((x, k) => x - a[k]), w = c.map((x, k) => x - a[k]); return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; };

// corners shared where everything about them agrees
function index(tris) {
  const map = new Map(), V = [], I = [];
  for (const t of tris) {
    const ids = t.map((v) => { const k = `${v.p.map((x) => Math.round(x * 2e4))}|${v.n.map((x) => Math.round(x * 60))}|${v.uv.map((x) => Math.round(x * 16384))}|${v.part}`; let i = map.get(k); if (i === undefined) { i = V.length; map.set(k, i); V.push(v); } return i; });
    if (ids[0] !== ids[1] && ids[1] !== ids[2] && ids[0] !== ids[2]) I.push(...ids);
  }
  return { V, I };
}
// fewer triangles, keeping the shape. `loose` lets seams in the shading and texture move, for the far version
function simplify(tris, target, err, loose, keep) {
  if (tris.length <= target) return tris;
  const { V, I } = index(tris), pos = new Float32Array(V.flatMap((v) => v.p)), at = new Float32Array(V.flatMap((v) => [...v.n, v.uv[0] * 4, v.uv[1] * 3, v.part])), w = loose ? [0.25, 0.25, 0.25, 0.3, 0.3, 0.4] : [0.5, 0.5, 0.5, 1, 1, 1];
  let [R] = MS.simplifyWithAttributes(new Uint32Array(I), pos, 3, at, 6, w, null, target * 3, err, loose ? (keep ? ['Permissive'] : ['Permissive', 'Prune']) : keep ? [] : ['Prune']);
  if (loose && !keep && R.length > target * 3 * 1.35) { [R] = MS.simplifySloppy(R, pos, 3, null, target * 3, 0.1); }
  const o = []; for (let k = 0; k < R.length; k += 3) o.push([V[R[k]], V[R[k + 1]], V[R[k + 2]]]);
  return o;
}
const bin = []; let off = 0; const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, o = off; bin.push(b, Buffer.alloc(pad)); off += b.length + pad; return o; };
function pack(tris, S) {
  const { V, I } = index(tris), n = V.length, p = new Int16Array(n * 3), nn = new Int8Array(n * 3), uv = new Uint16Array(n * 2), pt = new Uint8Array(n);
  V.forEach((v, i) => { for (let k = 0; k < 3; k++) { p[i * 3 + k] = Math.round(v.p[k] / S * 32767); nn[i * 3 + k] = Math.round(v.n[k] * 127); } uv[i * 2] = Math.round(v.uv[0] * 65535); uv[i * 2 + 1] = Math.round(v.uv[1] * 65535); pt[i] = v.part; });
  return { n, i: I.length, S, p: put(p), nn: put(nn), uv: put(uv), pt: put(pt), ix: put(n > 65535 ? new Uint32Array(I) : new Uint16Array(I)) };
}
const tag = (tris, part) => { for (const t of tris) { const q = typeof part === 'function' ? part(t) : part; for (let k = 0; k < 3; k++) t[k] = { ...t[k], part: q }; } return tris; };

const HEAD = { models: {}, parts: P }, stats = [];
function finish(name, sheet, G) {
  // G: { solid, glass, wheels: [{ tris, c, r, w }] }, all in game space
  const all = bounds([...G.solid, ...G.glass]), zc = (all.lo[2] + all.hi[2]) / 2, move = (t) => { for (const v of t) v.p = [v.p[0], v.p[1], v.p[2] - zc]; };
  for (const l of [G.solid, G.glass]) l.forEach(move);
  // the wheel models: one each (the nearest front left), turned round for the other side
  const ws = G.wheels.map((w) => ({ c: [w.c[0], w.c[1], w.c[2] - zc], r: w.r, w: w.w, tris: w.tris })).sort((a, b) => b.c[2] - a.c[2]);
  const W0 = ws.filter((w) => w.c[0] > 0)[0], wt = W0.tris.map((t) => t.map((v) => ({ ...v, part: P.wheel, p: [v.p[0] - W0.c[0], v.p[1] - W0.c[1], v.p[2] - zc - W0.c[2]] })));
  const wheels = ws.map((w) => [...w.c, w.r / W0.r, w.w / W0.w].map((x) => +x.toFixed(4))), fz = Math.max(...ws.map((w) => w.c[2])), rz = Math.min(...ws.map((w) => w.c[2]));
  // the far version: no cabin, dark windows, wheels where they stand
  const cabin = G.solid.filter((t) => t[0].part === P.cabin), shell = G.solid.filter((t) => t[0].part !== P.cabin);
  const lamps = shell.filter((t) => t[0].part >= P.head && t[0].part <= P.sign), body = shell.filter((t) => !(t[0].part >= P.head && t[0].part <= P.sign));
  // (nobody sees the underside from far off)
  const farBody = body.filter((t) => !(t[0].n[1] < -0.55 && mid(t, 1) < W0.r * 1.6));
  const placed = ws.flatMap((w) => { const s = w.c[0] < 0 ? -1 : 1, k = w.r / W0.r; return simplify(wt, 46, 0.2, true).map((t) => t.map((v) => ({ ...v, p: [v.p[0] * s + w.c[0], v.p[1] * k + w.c[1], v.p[2] * s * k + w.c[2]], n: [v.n[0] * s, v.n[1], v.n[2] * s] }))); });
  const win = G.glass.filter((t) => t[0].part === P.glass).map((t) => t.map((v) => ({ ...v, part: P.dark }))), lens = G.glass.filter((t) => t[0].part !== P.glass);
  const big = all.s[2] > 6.5 ? 1.5 : 1;
  const o0 = G.solid, o1 = [...simplify(body, 3600 * big, 0.012), ...simplify(cabin, 700, 0.05), ...simplify(lamps, 260, 0.02, false, true)];
  const o2 = [...simplify(farBody, 820 * big, 0.06, true), ...simplify(win, 90, 0.05, true), ...simplify([...lamps, ...lens], 110, 0.05, true, true), ...placed];
  const S = Math.max(...G.solid.flat().map((v) => Math.max(Math.abs(v.p[0]), Math.abs(v.p[1]), Math.abs(v.p[2])))) * 1.001;
  const sw = G.seat ? [G.seat[0], G.seat[1], G.seat[2] - zc].map((x) => +x.toFixed(3)) : null;
  const body2 = bounds(body.filter((t) => mid(t, 1) < all.hi[1] * 0.55 && mid(t, 1) > 0.2));
  HEAD.models[name] = { sheet, L: +all.s[2].toFixed(3), W: +Math.min(all.s[0], body2.s[0]).toFixed(3), H: +all.hi[1].toFixed(3), wb: +(fz - rz).toFixed(3), r: +W0.r.toFixed(3), wheels, seat: sw,
    solid: [o0, o1, o2].map((t) => pack(t, S)), glass: G.glass.length ? [G.glass, simplify(G.glass, 220, 0.03)].map((t) => pack(t, S)) : null, wheel: [wt, simplify(wt, 260, 0.05)].map((t) => pack(t, W0.r * 1.2)) };
  stats.push([name, all.s.map((x) => x.toFixed(2)).join('x'), 'solid', o0.length, o1.length, o2.length, 'glass', G.glass.length, 'wheel', wt.length, ws.length, 'seat', sw && sw.join(',')].join(' '));
}

const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.glb'));
for (const [name, start] of Object.entries(MODELS)) {
  const parts = readGlb(path.join(SRC, files.find((f) => f.startsWith(start)))), G = { solid: [], glass: [], wheels: [], seat: null }, wh = {};
  // nose to +z: x -> z, z -> -x
  for (const q of parts) for (const t of q.tris) for (const v of t) { v.p = [-v.p[2], v.p[1], v.p[0]]; v.n = [-v.n[2], v.n[1], v.n[0]]; }
  const H = bounds(parts.flatMap((q) => q.tris)).hi[1];
  for (const q of parts) {
    const nm = q.name, wm = nm.match(/(?:Whe?e?l+|Caliper)\w*?_(FL|FR|RL|RR)/i);
    let key = q.mat.replace('_Transperent', ''), part = P.plain;
    if (/body(mat)?$/i.test(key) || /Bodymat/i.test(key)) {
      const lv = { taxi: 'Illinois90_Bodymat:taxi', police: 'Illinois90_Bodymat:police', policesuv: 'Urban10_bodymat:cop' }[name];
      if (lv) { toAtlas(q.tris, lv); part = P.livery; } else { for (const t of q.tris) for (const v of t) v.uv = [0.02, 0.02]; part = P.paint; }
    } else {
      toAtlas(q.tris, key);
      if (/Interiors/.test(key)) part = P.cabin;
      if (/Steering/i.test(nm)) { const b = bounds(q.tris); G.seat = b.c; }
      if (key === 'UCB_Lights_and_Glass') {
        const clear = /Transperent/.test(q.mat);
        if (/Brakelight|Taillight/i.test(nm) || /Lightbar|Reverse|Headlight|Fog|Blinker/i.test(nm)) part = (t) => { const c = colAt('cars', t); if (/Headlight|Fog/i.test(nm)) return P.head; if (/Blinker/i.test(nm)) return mid(t, 0) > 0 ? P.left : P.right; if (/Reverse/i.test(nm)) return P.rev; if (/Lightbar/i.test(nm)) { return c[2] > c[0] * 1.4 ? P.blue : c[0] > c[1] * 1.8 ? P.red : P.plain; } if (/Brakelight/i.test(nm)) return P.tail; return lampOf(c, t, 99); };
        else if (clear) part = P.glass; else part = (t) => lampOf(colAt('cars', t), t, H);
        if (name === 'taxi' && /sign|light_?bar|roof/i.test(nm)) part = P.sign;
      }
    }
    if (wm) { const c = bounds(q.tris).c; (wh[(c[2] > 0 ? 'F' : 'R') + (c[0] > 0 ? 'L' : 'R')] ||= []).push(...tag(q.tris, P.wheel)); continue; }
    tag(q.tris, part);
    (/Transperent/.test(q.mat) ? G.glass : G.solid).push(...q.tris);
  }
  for (const k in wh) { const b = bounds(wh[k]); G.wheels.push({ tris: wh[k], c: [b.c[0], b.lo[1] + b.s[1] / 2, b.c[2]], r: b.s[1] / 2, w: b.s[0] }); }
  finish(name, 'cars', G);
}
// the service vehicles: one mesh each, wheels and all, parked at an angle in the pack
{
  const parts = readGlb(path.join(SRC, files.find((f) => f.startsWith('generic_civil'))));
  for (const [name, [node, size]] of Object.entries(TRUCKS)) {
    const mine = parts.filter((q) => q.name.startsWith(node)), pts = mine.flatMap((q) => q.tris).flat();
    // which way it's parked: its own axes say, and the long one goes along z
    const M = mine[0].M, ax = Math.hypot(M[0], M[2]) > Math.hypot(M[4], M[6]) ? [M[0], M[2]] : [M[4], M[6]]; let best = null;
    for (const turn of [0, Math.PI / 2]) { const a = Math.atan2(ax[1], ax[0]) + turn, c = Math.cos(a), s = Math.sin(a); let lo = 1e9, hi = -1e9; for (const v of pts) { const x = v.p[0] * c + v.p[2] * s; lo = Math.min(lo, x); hi = Math.max(hi, x); } if (!best || hi - lo < best.w) best = { w: hi - lo, c, s, m: (lo + hi) / 2 }; }
    for (const v of pts) { v.p = turnV(v.p, best.c, best.s); v.n = turnV(v.n, best.c, best.s); v.p[0] -= best.m; v.p = v.p.map((x) => x * size); }
    let b = bounds(mine.flatMap((q) => q.tris)); for (const v of pts) { v.p[1] -= b.lo[1]; v.p[2] -= b.c[2]; }
    b = bounds(mine.flatMap((q) => q.tris));
    for (const q of mine) toAtlas(q.tris, ATLAS[q.mat] ? q.mat : { glass_tex: 'ambulance', glass_tex_0: 'cervicetruck_tex', glass_tex_1: 'cervicetruck_tex', schoolbus_glass: 'schoolbus_tex', garbagetruck_glass: 'garbagetruck_tex', CityBus_optics: 'optics_tex' }[q.mat] || (/optics/.test(q.mat) ? 'optics_tex' : q.mat.replace(/_glass(_0)?$/, '')));
    // the nose is the end with the windscreen: glass facing along the vehicle, or the white lamps
    let front = 0; for (const q of mine) if (/optics/.test(q.mat)) for (const t of q.tris) { const c = colAt('trucks', t); if (mid(t, 1) < b.hi[1] * 0.55 && Math.abs(mid(t, 2)) > b.hi[2] * 0.8) front += area(t) * Math.sign(mid(t, 2)) * (Math.min(...c.slice(0, 3)) > 70 ? 1 : c[0] > c[1] * 2.6 ? -1 : 0); }
    if (front < 0) for (const v of pts) { v.p = [-v.p[0], v.p[1], -v.p[2]]; v.n = [-v.n[0], v.n[1], -v.n[2]]; }
    const G = { solid: [], glass: [], wheels: [], seat: null };
    for (const q of mine) {
      if (/optics/.test(q.mat)) { tag(q.tris, (t) => lampOf(colAt('trucks', t), t, b.hi[1])); G.solid.push(...q.tris); continue; }
      if (/glass/.test(q.mat)) { tag(q.tris, P.dark); G.solid.push(...q.tris); continue; }
      if (/decal/i.test(q.mat)) { tag(q.tris, P.plain); G.solid.push(...q.tris); continue; }
      // the body: pull the wheels out. Pieces joined by shared corners; a tyre is round and touches the road
      const id = new Map(), par = [], find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
      const vid = (v) => { const k = v.p.map((x) => Math.round(x * 2000)).join(); let i = id.get(k); if (i === undefined) { i = par.length; id.set(k, i); par.push(i); } return i; };
      const tv = q.tris.map((t) => { const [x, y, z] = t.map(vid); par[find(x)] = find(y); par[find(y)] = find(z); return x; });
      const comp = new Map(); q.tris.forEach((t, i) => { const r = find(tv[i]); if (!comp.has(r)) comp.set(r, []); comp.get(r).push(t); });
      const list = [...comp.values()].map((tris) => ({ tris, b: bounds(tris) }));
      const tyres = list.filter((c) => c.b.lo[1] < 0.06 && c.b.s[1] > 0.5 && c.b.s[1] < 1.3 && Math.abs(c.b.s[1] / c.b.s[2] - 1) < 0.08 && c.b.s[0] < c.b.s[1]);
      const spots = []; for (const t of tyres) { const s = spots.find((o) => Math.abs(o.z - t.b.c[2]) < 0.25 && Math.sign(o.x) === Math.sign(t.b.c[0])); if (s) { s.l.push(t); } else spots.push({ z: t.b.c[2], x: t.b.c[0], r: t.b.s[1] / 2, y: t.b.c[1], l: [t] }); }
      for (const c of list) {
        const s = spots.find((o) => o.l.includes(c) || (Math.hypot(c.b.c[1] - o.y, c.b.c[2] - o.z) < o.r * 0.75 && c.b.s[1] < o.r * 2.02 && c.b.s[2] < o.r * 2.02 && Math.sign(c.b.c[0]) === Math.sign(o.x) && c.b.lo[0] * Math.sign(o.x) + (o.x < 0 ? -c.b.s[0] * 0 : 0) > -9 && Math.abs(c.b.c[0]) > Math.abs(o.x) - 0.45));
        if (s) (s.t ||= []).push(...tag(c.tris, P.wheel)); else G.solid.push(...tag(c.tris, P.plain));
      }
      for (const s of spots) { const bb = bounds(s.t); G.wheels.push({ tris: s.t, c: [bb.c[0], s.y, s.z], r: s.r, w: bb.s[0] }); }
    }
    { const X = G.wheels.reduce((m, w) => [Math.min(m[0], w.c[0]), Math.max(m[1], w.c[0])], [9, -9]), dx = (X[0] + X[1]) / 2; for (const v of pts) v.p[0] -= dx; for (const w of G.wheels) w.c[0] -= dx; }
    if (G.wheels.length < 4) console.log('!!', name, 'wheels found', G.wheels.length);
    finish(name, 'trucks', G);
  }
}
if (DRV) { const d = JSON.parse(fs.readFileSync(DRV)); let t = []; for (let k = 0; k < d.p.length; k += 9) t.push([0, 1, 2].map((s) => ({ p: d.p.slice(k + s * 3, k + s * 3 + 3), n: d.n.slice(k + s * 3, k + s * 3 + 3), uv: [0.5, 0.5], part: d.c[k / 9] }))); t = simplify(t, 1500, 0.02); HEAD.driver = pack(t, 2); stats.push('driver ' + t.length); }
const h = Buffer.from(JSON.stringify(HEAD)), pad = Buffer.alloc((4 - h.length % 4) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(h.length + pad.length);
const raw = Buffer.concat([len, h, pad, ...bin]); fs.writeFileSync(OUT, zlib.gzipSync(raw, { level: 9 }));
console.log(stats.join('\n')); console.log('raw', raw.length / 1e6, 'MB, packed', fs.statSync(OUT).size / 1e6, 'MB');
