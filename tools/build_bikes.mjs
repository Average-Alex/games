// Wheelie City: turn the downloaded motorbike models into small files the game reads, one per model.
//   npm i meshoptimizer   (anywhere; pass its folder)
//   node tools/build_bikes.mjs <glb folder> <folder of meshoptimizer> [model ...]
// Writes wheelie-city/assets/bikes/<model>.bin (gzip: a JSON header, then the numbers).
// Every model ends up nose along +z, left along +x, its rear axle at 0, in metres, and in pieces that move on their own:
//   B the bike itself · S what turns with the bars · L the front end below the springs · A the swingarm · F, R the wheels · G clear plastic
// No pictures are kept (so no logos): each corner only says what it's made of, and the game paints it.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath, pathToFileURL } from 'url';
const [, , SRC, MO, ...ONLY] = process.argv;
const { MeshoptSimplifier: MS } = await import(pathToFileURL(path.join(MO, 'meshopt_simplifier.js'))); await MS.ready;
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'wheelie-city', 'assets', 'bikes'); fs.mkdirSync(OUT, { recursive: true });
// what things are made of (the game knows how each looks: bikemodels.js)
const MATS = ['paint', 'accent', 'frame', 'black', 'gloss', 'rubber', 'tyre', 'rim', 'alu', 'steel', 'dark', 'gold', 'engine', 'case', 'bronze', 'chain', 'pipe', 'header', 'seat', 'white', 'lamp', 'tail', 'blink', 'glass', 'disc', 'spring', 'spoke', 'panel', 'reflect', 'fluid', 'fork', 'radiator', 'lens'];
const mid = (c, k) => (c.lo[k] + c.hi[k]) / 2, big = (c, k) => c.hi[k] - c.lo[k];

// f: which way it faces in the file · rear, front: the axles [along, up] as a share of its length · x: its middle
// fork: two points down the fork [z, y] · grp(c), mat(c): what a piece belongs to and is made of (undefined: the usual rules)
const MODELS = {
  talaria: { f: [-1, 0], L: 1.28, rear: [0.2145, 0.1408], front: [0.8665, 0.1393], x: 0.197, fork: [[0.923, 0.657], [1.089, 0.239]], peg: [0.17, 0.0, 0.6], borrow: 'ktm', stop: [0.53, -0.02],
    grp: (c) => c.name === 'x' ? 0 : /\.003$/.test(c.mat) ? (c.hi[2] < 0.62 && c.hi[1] < 0.245 && c.lo[2] < 0.32 ? 'A' : 'B') : /\.013$/.test(c.mat) ? 'A' : /\.(014|025)$/.test(c.mat) ? 'B' : undefined,
    mat: (c, t) => {
      const m = { '.012': 'disc', '.011': 'disc', '.008': 'gold', '.009': 'gold', '.010': 'black', '.013': 'black', '.014': 'gold', '.025': 'spring', '.016': 'rubber', '.017': 'rubber', '.018': 'dark', '.019': 'dark', '.015': 'alu', '.020': 'alu', '.021': 'black', '.022': 'dark', '.023': 'alu', '.024': 'alu', '.026': 'alu', '.027': 'alu', '.001': 'alu' }[c.mat.slice(-4)]; if (m) return m;
      if (/\.00[4567]$/.test(c.mat)) return t.r > 0.196 ? 'tyre' : t.r > 0.176 ? 'rim' : t.r > 0.05 ? 'spoke' : 'alu';
      const [x, y, z] = t.p, low = z < 0.1 ? 0.52 : z < 0.5 ? 0.52 - (z - 0.1) * 0.24 : z < 0.62 ? 0.425 : 0.425 + (z - 0.62) * 0.55;
      if (z < 0.93 && y > low) return 'seat';
      if (c.hi[2] < 0.62 && c.hi[1] < 0.245 && c.lo[2] < 0.32) return 'frame';
      if (y < 0.235 && z > 0.5 && z < 0.76 && Math.abs(x) > 0.05) return 'engine';
      return Math.abs((y - 0.33) * 0.94 - (z - 0.46) * 0.35) < 0.095 && z > 0.45 ? 'paint' : z < 0.52 ? 'alu' : 'panel';
    } },
  varg: { f: [0, 1], L: 1.48, at: [[-1.62, -0.62], [1.4, -0.6]], x: 0, fork: [[1.064, 0.818], [1.445, 0.038]], wheels: 'two', stop: [0.6, -0.16], grip: [0.235, 0.862, 1.055], peg: [0.16, 0.03, 0.66],
    grp: (c) => /\.019$/.test(c.mat) ? 'A' : /\.(014|015|008|010|020|021|022)$/.test(c.mat) ? (c.mat.endsWith('.014') ? 'tri' : 'S') : /\.0(09|11)$/.test(c.mat) ? 'L' : 'B', tri: (t) => t[2] > 1.2 && t[1] > 0.44 ? 'S' : t[2] > 1.19 && t[1] > 0.5 ? 'S' : 'B',
    mat: (c) => ({ '.018': 'paint', '.023': 'panel', '.006': 'frame', '.014': 'accent', '.010': 'gold', '.008': 'gold', '.013': 'seat', '.019': 'alu', '.009': 'steel', '.011': 'steel', '.012': 'black', '.017': 'gold', '.015': 'white', '.020': 'black', '.021': 'dark', '.022': 'dark' })[c.mat.slice(-4)] || (/spring/.test(c.up) ? 'spring' : /grey/.test(c.mat) ? 'alu' : 'black') },
  ktm: { f: [0, 1], L: 1.48, rear: [0.1574, 0.1606], front: [0.848, 0.1621], x: 0, fork: null, turned: 'Tyres', back: 0.1, peg: [0.17, 0.06, 0.63],
    grp: (c) => /Fuel_Tank|Black_Seat|Exhaust|Radiator|Orange_Metal/.test(c.mat) ? 'B' : c.lo[1] < -0.2 && c.hi[1] > 0 && c.lo[2] > 0.4 && c.hi[2] < 0.7 ? 0 : c.lo[1] < -0.2 && big(c, 2) < 0.2 ? 0 : /Orange_Plastics/.test(c.mat) && c.lo[2] > 1.05 && c.hi[1] < 0.42 ? 'L' : undefined,
    mat: (c, t) => ({ Glass: 'lamp', Orange_Plastics: 'paint', Radiator: 'radiator', Dull_Aluminium: 'alu', Dark_Metal: 'dark', Dark_Plastics: 'black', Tyres: 'tyre', Shock_Metal: 'fork', Black: 'dark', Red_Reflector: 'tail', Shiny_Aluminium: 'steel', Rims: t.r > 0.2 ? 'rim' : 'spoke', Exhaust: 'pipe', Orange_Metal: 'frame', Steel: 'engine', Chain: 'chain', Fuel_Tank: 'panel', Black_Seat: 'seat' })[c.mat] },
  two: { f: [1, 0], L: 1.47, rear: [0.1554, 0.1555], front: [0.8441, 0.1596], x: -0.284, fork: [[1.03, 0.76], [1.444, 0.02]], back: 0.085, stop: [0.615, -0.12], peg: [0.17, 0.09, 0.64],
    grp: (c) => c.t.length > 30000 ? 'tri' : /4634441/.test(c.mat) && c.lo[2] < 0.7 ? 'B' : undefined, tri: (t) => t[2] < 0.5 && t[1] < 0.02 + t[2] * 0.42 + 0.03 && t[2] > -0.15 ? 'A' : 'B',
    mat: (c, t) => ({ color_0: t.r > 0.2 ? 'rim' : t.r > 0.12 ? 'spoke' : 'disc', color_12561038: 'gold', color_14077624: 'white', color_15277357: 'spoke', color_16448250: 'white', color_2828838: 'tyre', color_2829873: c.hi[2] < 0.9 && big(c, 2) > 0.5 ? 'seat' : 'black', color_4634441: 'paint', color_6383466: big(c, 2) > 0.3 ? 'pipe' : 'case' })[c.mat] || (t.wheel ? 'alu' : c.t.length > 30000 && t.p[2] < 0.52 && t.p[1] < 0.24 ? 'alu' : c.t.length > 30000 && t.p[2] > 0.55 && t.p[2] < 0.95 && t.p[1] > -0.04 && t.p[1] < 0.36 && Math.abs(t.p[0]) < 0.11 ? 'engine' : c.t.length > 30000 ? 'frame' : c.t.length < 30 ? 'frame' : 'alu') },
  r3: { f: [0, -1], L: 1.38, rear: [0.199, 0.1565], front: [0.8592, 0.141], x: 0, fork: [[1.05, 0.7], [1.384, -0.01]], sport: true, peg: [0.17, 0.06, 0.42],
    grp: (c) => /vidrio/.test(c.mat) || /metal_azul/.test(c.mat) && c.lo[1] > 0.3 ? (c.lo[1] > 0.6 ? 'G' : 'B') : c.hi[2] < -0.12 && c.hi[1] < 0.56 ? (c.lo[1] > 0.44 && c.hi[1] < 0.6 && /luces/.test(c.mat) ? 'B' : 'plate') : undefined,
    mat: (c, t) => ({ caucho_brillante: t.wheel ? 'tyre' : big(c, 2) > 0.2 ? 'panel' : 'rubber', plastico_negro: c.hi[1] > 0.42 && c.lo[2] < 0.5 && c.lo[2] > -0.2 && c.hi[1] < 0.7 && big(c, 2) > 0.25 && c.lo[1] > 0.3 ? 'seat' : c.lo[2] > 0.45 && c.hi[2] < 0.95 && c.hi[1] < 0.3 ? 'engine' : 'black', ALUMINIO_negro: 'dark', 'plastico_negro.001': 'paint', luces_rojas: c.hi[2] < 0.1 ? 'tail' : 'blink', metal_azul: 'rim', plastico_blanco: 'gold', vidrio: c.lo[1] > 0.6 ? 'glass' : 'lamp', aluminio_blanco: t.wheel ? 'disc' : c.lo[2] > 0.9 && c.hi[2] < 1.16 && c.lo[1] > 0.28 && c.hi[1] < 0.42 ? 'paint' : big(c, 2) > 0.18 ? 'accent' : 'alu' })[c.mat] },
  cbr: { f: [0, 1], L: 1.37, rear: [0.1595, 0.1596], front: [0.8523, 0.1477], x: 0.001, fork: [[1.1, 0.62], [1.379, 0]], sport: true, peg: [0.17, 0.05, 0.42],
    grp: (c) => /cupula/.test(c.mat) ? 'G' : /^negro$/.test(c.mat) && c.lo[1] > 0.45 ? 'S' : c.lo[2] > 1.18 && /^moto/.test(c.mat) && c.lo[1] > 0.05 && c.hi[1] < 0.36 && big(c, 2) > 0.15 ? 'L' : /069c/.test(c.mat) ? 'L' : /Material(\.00[28])?$|BLANCO|honda/.test(c.mat) || /\.009/.test(c.mat) && c.lo[1] > 0.3 ? 'B' : undefined,
    mat: (c, t) => ({ aluminipo: c.lo[2] < -0.2 ? 'tail' : 'alu', 'moto.002': t.wheel ? 'dark' : c.lo[1] > 0.4 && c.hi[2] < 0.55 ? 'seat' : 'black', 'negro.005': t.wheel ? 'disc' : 'dark', HORQUILLAS: 'gold', 'neumatico.002': 'tyre', 'Material.009': t.wheel ? 'rim' : 'paint', 'ALUMINIO.002': 'steel', negro: 'rubber', 'negro.006': 'gold', 'ACEITE_FRENO.002': 'fluid', 'Material.008': 'paint', BLANCO: 'accent', Material: 'gloss', 'cupula.002': 'glass', 'Material.002': 'paint' })[c.mat] || (/honda/.test(c.mat) ? 'paint' : 'accent') },
  z1000: { f: [0, -1], L: 1.44, rear: [0.1554, 0.1555], front: [0.8546, 0.1571], x: 0, fork: [[1.168, 0.6], [1.445, 0]], stop: [0.655, -0.095], grip: [0.345, 0.672, 0.965], peg: [0.17, 0.05, 0.42],
    grp: (c) => c.hi[2] < -0.08 && c.hi[1] < 0.5 ? 0 : big(c, 2) > 0.24 && c.lo[2] < 1.1 ? (c.hi[2] < 0.75 && c.hi[1] < 0.2 && c.lo[2] < -0.02 && !/OO/.test(c.mat) ? undefined : 'B') : c.lo[2] > 0 && c.hi[1] < 0.25 && c.lo[0] * c.hi[0] > 0 && Math.abs(mid(c, 0)) > 0.13 && c.hi[2] < 0.5 ? 'B' : undefined,
    mat: (c, t) => ({ negrobrillante: t.wheel ? (t.r > 0.12 || big(c, 1) > 0.3 ? 'rim' : 'dark') : c.g === 'S' && (c.lo[1] > 0.6 || c.hi[2] < 1.2) ? 'black' : c.hi[2] < 0.7 && c.hi[1] < 0.2 ? 'dark' : c.lo[1] < 0.03 && c.hi[1] > 0.4 && big(c, 0) < 0.03 ? 'rubber' : big(c, 1) * big(c, 2) > 0.03 || c.lo[1] > 0.3 ? 'paint' : 'gloss', negromate: t.wheel ? 'tyre' : c.lo[1] > 0.4 && c.lo[2] > 0 && c.hi[2] < 0.6 ? 'seat' : 'black', aluminio: t.wheel && big(c, 0) < 0.02 && big(c, 1) > 0.15 ? 'disc' : c.t.length > 1500 && !t.wheel ? 'chain' : c.lo[2] < 0.05 && big(c, 1) > 0.2 || c.hi[1] < 0 ? 'pipe' : big(c, 2) > 0.3 && !t.wheel ? 'case' : 'alu', cobre: 'accent', cobre_0: 'header', vidrio: 'lamp' })[c.mat] },
  naked: { f: [0, -1], L: 1.44, rear: [0.1489, 0.1502], front: [0.8551, 0.1449], x: 0, fork: [[1.11, 0.717], [1.416, 0.078]], peg: [0.17, 0.04, 0.42],
    grp: (c) => /Paint$|Seat|Headers/.test(c.mat) && !/Flat|Black/.test(c.mat) && c.lo[2] < 1 ? 'B' : /outer_link|Chain/.test(c.mat + c.up) ? 'A' : undefined,
    mat: (c, t) => ({ Aluminum: 'alu', Black_Plastic: 'black', Shiny_Metal: 'steel', Electrical: 'rubber', Dull_Metal: t.wheel ? 'disc' : c.lo[2] > 1 && big(c, 1) > 0.3 ? 'fork' : big(c, 1) > 0.1 && c.hi[2] < 0.6 ? 'pipe' : 'steel', Throttle_Cables: 'rubber', Brass: 'bronze', Black_Rubber: 'rubber', Dark_Metal: 'dark', Dark_Shiny: 'gloss', Flat_Black_Paint: 'black', Clutch_Cable: 'rubber', Coolant_Bottle: 'white', Black_Paint: 'black', Engine_Gray_Rough: 'engine', Engine_Bronze: 'bronze', Engine_Bolt: 'steel', Engine_Gray_Smooth: 'case', Headers: 'header', Chain_Rollers: 'steel', Chain_Outer_Plates: 'chain', Chain_Inner_Plates: 'chain', Black_Powder_Coating: 'frame', Glass: c.lo[2] > 1.1 ? 'lamp' : c.hi[2] < 0.1 ? 'tail' : 'gloss', Paint: 'paint', Chrome: 'steel', Seat: 'seat', Tires: 'tyre', Wheels: 'rim', Black_Dull_Metal: 'dark', Shock_Coil: 'spring', Brake_Fluid: 'fluid', Banjo_Bolt: 'bronze', Brake_Pads: 'bronze', Milky_Plastic: 'white', Anodized: 'gold', Black_Plastic_Shiny: 'gloss', Red_Plastic_Shiny: 'tail', Headlight_Casing: 'gloss', Projector_Source: 'lamp' })[c.mat] || 'steel' },
  scooter: { f: [-1, 0], L: 0.9, rear: [0.105, 0.0918], front: [0.8907, 0.1101], x: 0, fork: null, picture: true, peg: [0.07, 0.03, 0.4],
    grp: (c) => /backWheel1_|backWheel3_/.test(c.up) ? 'R' : /frontWheel(9|5|4|8|6)_/.test(c.up) ? 'F' : 'B', mat: (c) => /Wheel1_|frontWheel9_/.test(c.up) && !/frontWheel1_/.test(c.up) ? 'tyre' : /handle[23]_/.test(c.up) ? 'rubber' : /carcass4_|carcass3_/.test(c.up) ? 'dark' : /frontWheel(12|5|4|8)_/.test(c.up) ? 'alu' : /handle8/.test(c.up) ? 'dark' : /frontWheel1_|backWheel2_/.test(c.up) ? 'black' : 'deck' },
};
// the supermoto: the enduro on street wheels
MODELS.smc = { ...MODELS.ktm, swap: 'naked' };
const FILES = { talaria: 'talaria', varg: 'varg', ktm: 'ktm', two: 'two', r3: 'r3', cbr: 'cbr', z1000: 'z1000', naked: 'naked', scooter: 'scooter', smc: 'ktm' };

function readGlb(file) {
  const d = fs.readFileSync(file), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), b = d.subarray(28 + n);
  const acc = (i, k) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5126: [4, 'readFloatLE'], 5125: [4, 'readUInt32LE'], 5123: [2, 'readUInt16LE'], 5121: [1, 'readUInt8'] }[a.componentType], st = v.byteStride || T[0] * k, o0 = (v.byteOffset || 0) + (a.byteOffset || 0), o = new Float64Array(a.count * k);
    for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) o[q * k + c] = b[T[1]](o0 + q * st + c * T[0]);
    return o;
  };
  const mul = (a, c) => { const o = new Array(16).fill(0); for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let k = 0; k < 4; k++) o[x * 4 + y] += a[k * 4 + y] * c[x * 4 + k]; return o; };
  const loc = (o) => { if (o.matrix) return o.matrix; const [x, y, z, w] = o.rotation || [0, 0, 0, 1], s = o.scale || [1, 1, 1], t = o.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]; };
  const W = [], up = [], pre = (i, M) => { W[i] = mul(M, loc(j.nodes[i])); for (const c of j.nodes[i].children || []) { up[c] = i; pre(c, W[i]); } };
  for (const r of j.scenes[j.scene || 0].nodes) pre(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const out = [];
  j.nodes.forEach((o, i) => {
    if (!W[i] || o.mesh === undefined) return;
    let SK = null; if (o.skin !== undefined) { const s = j.skins[o.skin], ib = acc(s.inverseBindMatrices, 16); SK = s.joints.map((q, k) => mul(W[q], [...ib.subarray(k * 16, k * 16 + 16)])); }
    let nm = o.name, q3 = up[i]; while (q3 !== undefined && /^Object_|defaultMaterial/.test(nm)) { nm = j.nodes[q3].name; q3 = up[q3]; }
    for (const q of j.meshes[o.mesh].primitives) {
      const p = acc(q.attributes.POSITION, 3), nv = p.length / 3, nn = q.attributes.NORMAL !== undefined ? acc(q.attributes.NORMAL, 3) : null, ix = q.indices !== undefined ? Uint32Array.from(acc(q.indices, 1)) : Uint32Array.from({ length: nv }, (_, k) => k);
      const jt = SK ? acc(q.attributes.JOINTS_0, 4) : null, wt = SK ? acc(q.attributes.WEIGHTS_0, 4) : null, uv = q.attributes.TEXCOORD_0 !== undefined ? acc(q.attributes.TEXCOORD_0, 2) : null, P = new Float64Array(nv * 3), N = nn && new Float64Array(nv * 3);
      for (let v = 0; v < nv; v++) {
        let m = W[i]; if (SK) { m = new Array(16).fill(0); let s = 0; for (let k = 0; k < 4; k++) s += wt[v * 4 + k]; for (let k = 0; k < 4; k++) { const w = wt[v * 4 + k] / s; if (w) for (let e = 0; e < 16; e++) m[e] += SK[jt[v * 4 + k]][e] * w; } }
        const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2]; for (let r = 0; r < 3; r++) P[v * 3 + r] = m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r];
        if (nn) { const [a, b_, c, , d_, e, f, , g, h, k] = m, C = [e * k - f * h, f * g - d_ * k, d_ * h - e * g, c * h - b_ * k, a * k - c * g, b_ * g - a * h, b_ * f - c * e, c * d_ - a * f, a * e - b_ * d_], u = nn[v * 3], w = nn[v * 3 + 1], q2 = nn[v * 3 + 2], t = [C[0] * u + C[3] * w + C[6] * q2, C[1] * u + C[4] * w + C[7] * q2, C[2] * u + C[5] * w + C[8] * q2], L = Math.hypot(...t) || 1; for (let r = 0; r < 3; r++) N[v * 3 + r] = t[r] / L; }
      }
      out.push({ up: nm, mat: (j.materials[q.material] || {}).name || '', P, N, uv, ix });
    }
  });
  return out;
}
// pieces: triangles joined by shared corners
function pieces(parts, eps) {
  const C = [];
  for (const q of parts) {
    const id = new Map(), par = [], find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }, V = q.P.length / 3, vid = new Int32Array(V);
    for (let i = 0; i < V; i++) { const k = `${Math.round(q.P[i * 3] / eps)},${Math.round(q.P[i * 3 + 1] / eps)},${Math.round(q.P[i * 3 + 2] / eps)}`; let a = id.get(k); if (a === undefined) { a = par.length; par.push(a); id.set(k, a); } vid[i] = a; }
    for (let t = 0; t < q.ix.length; t += 3) { const a = find(vid[q.ix[t]]), b = find(vid[q.ix[t + 1]]); par[a] = b; const c = find(vid[q.ix[t + 2]]); par[find(b)] = c; }
    const m = new Map(); for (let t = 0; t < q.ix.length; t += 3) { const r = find(vid[q.ix[t]]); let c = m.get(r); if (!c) { c = { q, mat: q.mat, up: q.up, t: [] }; m.set(r, c); C.push(c); } c.t.push(t); }
  }
  return C;
}
const box = (c) => { c.lo = [1e9, 1e9, 1e9]; c.hi = [-1e9, -1e9, -1e9]; for (const t of c.t) for (let k = 0; k < 3; k++) for (let e = 0; e < 3; e++) { const v = c.q.P[c.q.ix[t + k] * 3 + e]; if (v < c.lo[e]) c.lo[e] = v; if (v > c.hi[e]) c.hi[e] = v; } };
function each(parts, fn, fnN) { for (const q of parts) for (let i = 0; i < q.P.length; i += 3) { const a = fn(q.P[i], q.P[i + 1], q.P[i + 2]); q.P[i] = a[0]; q.P[i + 1] = a[1]; q.P[i + 2] = a[2]; if (q.N) { const b = fnN(q.N[i], q.N[i + 1], q.N[i + 2]); q.N[i] = b[0]; q.N[i + 1] = b[1]; q.N[i + 2] = b[2]; } } }

function load(name) {
  const K = MODELS[name], parts = readGlb(path.join(SRC, FILES[name] + '.glb')), [fx, fz] = K.f, face = (x, y, z) => [x * fz - z * fx, y, x * fx + z * fz]; each(parts, face, face);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of parts) for (let i = 0; i < q.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], q.P[i]); hi[i % 3] = Math.max(hi[i % 3], q.P[i]); }
  const len = hi[2] - lo[2], C = pieces(parts, len * 2e-5), A = K.at || [[lo[2] + K.rear[0] * len, lo[1] + K.rear[1] * len], [lo[2] + K.front[0] * len, lo[1] + K.front[1] * len]], xc = K.x * len;
  const s = K.L / Math.hypot(A[1][0] - A[0][0], A[1][1] - A[0][1]), a = Math.atan2(A[1][1] - A[0][1], A[1][0] - A[0][0]), ca = Math.cos(a), sa = Math.sin(a);
  each(parts, (x, y, z) => { y = (y - A[0][1]) * s; z = (z - A[0][0]) * s; return [(x - xc) * s, y * ca - z * sa, z * ca + y * sa]; }, (x, y, z) => [x, y * ca - z * sa, z * ca + y * sa]);
  C.forEach(box);
  // what turns with the wheel is fixed to it: which pieces. (sd: how far in front of the fork's line)
  let fork = K.fork, turn = null;
  if (K.turned) {
    // the bars were left turned: the wheel's own axis says how far, and about what line
    const c = C.filter((q) => q.mat === K.turned && q.lo[2] > 0.5)[0], pts = []; for (const t of c.t) for (let k = 0; k < 3; k++) { const i = c.q.ix[t + k] * 3; pts.push([c.q.P[i], c.q.P[i + 1], c.q.P[i + 2]]); }
    const m = [0, 1, 2].map((k) => (c.lo[k] + c.hi[k]) / 2); let best = [1e9];
    for (let i = -40; i <= 40; i++) for (let j = -15; j <= 15; j++) { const y = i * 0.0175, x = j * 0.0175, n = [Math.cos(y) * Math.cos(x), Math.sin(x), Math.sin(y) * Math.cos(x)]; let p0 = 1e9, p1 = -1e9; for (let k = 0; k < pts.length; k += 7) { const d = (pts[k][0] - m[0]) * n[0] + (pts[k][1] - m[1]) * n[1] + (pts[k][2] - m[2]) * n[2]; if (d < p0) p0 = d; if (d > p1) p1 = d; } if (p1 - p0 < best[0]) best = [p1 - p0, n]; }
    const n = best[1], u = [0, n[2], -n[1]], ul = Math.hypot(u[1], u[2]) * Math.sign(u[1] || 1); u[1] /= ul; u[2] /= ul; const th = Math.acos(Math.min(1, n[0])), e = m[0] / Math.sin(th);
    turn = { u, th, m, e, n }; console.log(name, 'bars turned', (th * 57.3).toFixed(1), 'deg, axis', u.map((v) => v.toFixed(3)).join(), 'offset', e.toFixed(3));
    fork = [[m[2] + u[2] * 0.75, m[1] + u[1] * 0.75], [m[2], m[1]]];
  }
  const Rf = 0.33, line = fork && (() => { const [p, q] = fork, d = Math.hypot(p[0] - q[0], p[1] - q[1]), uz = (p[0] - q[0]) / d, uy = (p[1] - q[1]) / d; return (z, y) => (z - q[0]) * uy - (y - q[1]) * uz; })();
  const spin = [], tyre = (z, y, i) => Math.hypot(z - (i ? K.L : 0), y);
  // the wheels: everything inside the tyre's circle that is round about the axle, or one of a ring of the same pieces
  const Rw = [0, 1].map((i) => { let r = 0; for (const c of C) if (Math.abs(mid(c, 2) - (i ? K.L : 0)) < 0.05 && Math.abs(mid(c, 1)) < 0.05 && big(c, 1) > 0.18 && big(c, 1) < 0.75) r = Math.max(r, big(c, 1) / 2); return r; });
  const fam = new Map(); for (const c of C) for (const i of [0, 1]) {
    let far = 0; for (const t of c.t) for (let k = 0; k < 3; k++) { const v = c.q.ix[t + k] * 3; far = Math.max(far, tyre(c.q.P[v + 2], c.q.P[v + 1], i)); if (far > Rw[i] * 1.04) break; }
    if (far > Rw[i] * 1.04) continue; c.near = i; const k = `${i}|${c.mat}|${c.t.length}`; let f = fam.get(k); if (!f) fam.set(k, f = { i, l: [], y: 0, z: 0 }); f.l.push(c); f.y += mid(c, 1); f.z += mid(c, 2) - (i ? K.L : 0);
  }
  if (!K.wheels) for (const f of fam.values()) { const n = f.l.length, loose = K.turned && f.i ? 2.6 : 1, round = (c) => Math.abs(mid(c, 1)) < 0.012 * loose && Math.abs(mid(c, 2) - (f.i ? K.L : 0)) < 0.014 * loose && Math.abs(big(c, 1) - big(c, 2)) < (0.02 + big(c, 1) * 0.06) * loose || name === 'cbr' && c.mat === 'Material.009'; if (n >= 5 && Math.hypot(f.y / n, f.z / n) < 0.03) for (const c of f.l) c.g = f.i ? 'F' : 'R'; else for (const c of f.l) if (round(c)) c.g = f.i ? 'F' : 'R'; }
  for (const c of C) {
    const g = K.grp(c); if (g !== undefined && !(c.g && g !== 0 && name !== 'scooter' && !/^[SLA]$/.test(g) === false && 0)) { if (!(c.g && name !== 'scooter' && g !== 0)) c.g = g; }
    if (c.g !== undefined || !line) { c.g ??= 'B'; continue; }
    let a0 = 1e9, a1 = -1e9; for (const t of c.t) for (let k = 0; k < 3; k++) { const v = c.q.ix[t + k] * 3, d = line(c.q.P[v + 2], c.q.P[v + 1]); a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    const back = K.back || 0.07, bars = c.lo[1] > 0.55 && mid(c, 2) > fork[0][0] - 0.3 && (Math.max(Math.abs(c.lo[0]), Math.abs(c.hi[0])) > 0.17 || a0 > -0.13) && big(c, 2) < 0.35;
    // a mudguard or lamp cowl: long, but all of it out in front
    if (mid(c, 2) > 0.95 && line(mid(c, 2), mid(c, 1)) > -0.045 && c.lo[2] > 0.9 && (!K.sport || c.hi[1] < 0.4) && Math.abs(mid(c, 0)) < 0.13 && a1 > 0.04) { c.g = c.hi[1] < 0.4 ? 'L' : 'S'; continue; }
    if ((a0 > -back && (!K.sport || a1 < 0.13)) || c.near === 1 || (bars && (!K.sport || c.hi[1] < 0.76 && mid(c, 2) < 1.16))) c.g = c.lo[1] < Rw[1] * 0.72 && c.lo[2] > 0.8 ? 'L' : 'S';
    else c.g = (c.near === 0 || (c.lo[2] < 0.14 && c.hi[1] < 0.3 && c.hi[2] < 0.72)) && !/Exhaust/.test(c.mat) ? 'A' : 'B';
  }
  const T = {}; let drop = 0;
  const up = (v) => v;
  for (const c of C) {
    if (c.g === 0 || c.g === 'plate') { drop += c.t.length; continue; }
    const q = c.q; for (const t of c.t) {
      const v = [0, 1, 2].map((k) => { const i = q.ix[t + k] * 3; return { p: [q.P[i], q.P[i + 1], q.P[i + 2]], n: q.N ? [q.N[i], q.N[i + 1], q.N[i + 2]] : null }; }), p = [0, 1, 2].map((k) => (v[0].p[k] + v[1].p[k] + v[2].p[k]) / 3);
      if (!v[0].n || v.some((o) => !(Math.hypot(...o.n) > 0.5))) { const [a, b, d] = v.map((o) => o.p), x = b.map((w, k) => w - a[k]), y = d.map((w, k) => w - a[k]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], L = Math.hypot(...n) || 1; v.forEach((o) => { o.n = n.map((w) => w / L); }); }
      const g = c.g === 'tri' ? K.tri(p) : c.g, wheel = g === 'F' || g === 'R', m = K.mat(c, { p, wheel, r: Math.hypot(p[1], p[2] - (g === 'F' || p[2] > 0.7 ? K.L : 0)) }); let mi = MATS.indexOf(m);
      if (m === 'deck') mi = MATS.indexOf(p[1] > 0.02 && p[1] < 0.06 && v[0].n[1] > 0.8 && p[2] < 0.72 ? 'rubber' : p[2] < 0.7 && p[1] < 0.02 ? 'paint' : 'paint');
      if (mi < 0) { console.log('?? no material', name, c.mat, m); mi = 3; }
      v.forEach((o) => { o.m = mi; }); v.cid = c; (T[g] ||= []).push(v);
    }
  }
  // straighten the bars
  if (turn) { const { u, th, m, e } = turn, w = [0, m[1], m[2]], f = [0, -u[2], u[1]], sgn = Math.sign(turn.n[2]) || 1, o = [0, w[1] - f[1] * e * Math.cos(th) * (1), w[2] - f[2] * e * Math.cos(th)], rot = (p, ang, c0) => { const x = p[0] - c0[0], y = p[1] - c0[1], z = p[2] - c0[2], c = Math.cos(ang), s2 = Math.sin(ang), d = (u[1] * y + u[2] * z) * (1 - c); return [x * c + (u[1] * z - u[2] * y) * s2 + c0[0], y * c + (u[2] * x) * s2 + u[1] * d + c0[1], z * c + (-u[1] * x) * s2 + u[2] * d + c0[2]]; };
    let pick = null; for (const s1 of [1, -1]) for (const oo of [e, -e]) { const c0 = [0, w[1] - f[1] * Math.abs(oo) * Math.cos(th) * Math.sign(oo) * Math.sign(e), w[2] - f[2] * Math.abs(oo) * Math.cos(th) * Math.sign(oo) * Math.sign(e)], n2 = rot(turn.n, s1 * th, [0, 0, 0]), m2 = rot(m, s1 * th, c0), bad = Math.abs(n2[1]) + Math.abs(n2[2]) + Math.abs(m2[0]) * 5; if (!pick || bad < pick[0]) pick = [bad, s1 * th, c0, m2]; }
    console.log('  straight: off by', pick[0].toFixed(4), 'front axle', pick[3].map((v) => v.toFixed(3)).join()); for (const g of ['S', 'L', 'F']) for (const t of T[g] || []) for (const v of t) { v.p = rot(v.p, pick[1], pick[2]); v.n = rot(v.n, pick[1], [0, 0, 0]); }
    const F = pick[3], s2 = K.L / Math.hypot(F[1], F[2]), a2 = Math.atan2(F[1], F[2]), c2 = Math.cos(a2), q2 = Math.sin(a2); for (const g in T) for (const t of T[g]) for (const v of t) { const [x, y, z] = v.p; v.p = [x * s2, (y * c2 - z * q2) * s2, (z * c2 + y * q2) * s2]; const [nx, ny, nz] = v.n; v.n = [nx, ny * c2 - nz * q2, nz * c2 + ny * q2]; } }
  // each wheel about its own middle
  const R = {}; for (const [g, z0] of [['F', K.L], ['R', 0]]) if (T[g]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, x0 = 1e9, x1 = -1e9; const ty = MATS.indexOf('tyre'); for (const t of T[g]) if (t[0].m === ty) for (const v of t) { a0 = Math.min(a0, v.p[1]); a1 = Math.max(a1, v.p[1]); b0 = Math.min(b0, v.p[2]); b1 = Math.max(b1, v.p[2]); x0 = Math.min(x0, v.p[0]); x1 = Math.max(x1, v.p[0]); } const c = [(x0 + x1) / 2, (a0 + a1) / 2, (b0 + b1) / 2]; R[g] = (a1 - a0) / 2; console.log('  ', g, 'middle off', c.map((v, k) => (v - (k === 2 ? z0 : 0)).toFixed(3)).join(), 'r', R[g].toFixed(3), 'w', (x1 - x0).toFixed(3)); for (const t of T[g]) for (const v of t) v.p = [v.p[0] - c[0], v.p[1] - c[1], v.p[2] - c[2]]; }
  return { K, T, R, fork: fork || [[0.6, 1], [0.9, 0]], drop };
}

// which triangles can be seen at all, from all round, with the wheels off (and the wheels on their own)
function seen(tris, px = 900) {
  const n = tris.length, X = new Float32Array(n * 9), ok = new Uint8Array(n); let R = 0; const c = [0, 0, 0]; { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of tris) for (const v of t) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v.p[k]); hi[k] = Math.max(hi[k], v.p[k]); } for (let k = 0; k < 3; k++) c[k] = (lo[k] + hi[k]) / 2; R = Math.hypot(...lo.map((l, k) => hi[k] - l)) / 2; }
  tris.forEach((t, i) => t.forEach((v, k) => { for (let e = 0; e < 3; e++) X[i * 9 + k * 3 + e] = v.p[e] - c[e]; }));
  const Z = new Float32Array(px * px), I = new Int32Array(px * px), S = px / 2 / R, dirs = []; for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + 0.5) / 46, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  for (const d of dirs) {
    const a = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let u = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]]; const l = Math.hypot(...u); u = u.map((v) => v / l); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    Z.fill(-1e9); I.fill(-1); const q = new Float32Array(9);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { const x = X[i * 9 + k * 3], y = X[i * 9 + k * 3 + 1], z = X[i * 9 + k * 3 + 2]; q[k * 3] = (x * u[0] + y * u[1] + z * u[2]) * S + px / 2; q[k * 3 + 1] = (x * w[0] + y * w[1] + z * w[2]) * S + px / 2; q[k * 3 + 2] = x * d[0] + y * d[1] + z * d[2]; }
      const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = q, A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      const put = (x, y, z) => { if (x < 0 || y < 0 || x >= px || y >= px) return; const o = y * px + x; if (z > Z[o]) { Z[o] = z; I[o] = i; } };
      if (Math.abs(A) < 0.5) { put((x0 + x1 + x2) / 3 | 0, (y0 + y1 + y2) / 3 | 0, (z0 + z1 + z2) / 3); if (Math.abs(A) < 1e-6) continue; }
      for (let y = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)); y <= Math.min(px - 1, Math.max(y0, y1, y2)); y++) for (let x = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)); x <= Math.min(px - 1, Math.max(x0, x1, x2)); x++) { const a1 = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / A, a2 = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / A; if (a1 < 0 || a2 < 0 || a1 + a2 > 1) continue; put(x, y, z0 + a1 * (z1 - z0) + a2 * (z2 - z0)); }
    }
    for (let o = 0; o < I.length; o++) if (I[o] >= 0) ok[I[o]] = 1;
  }
  // and the neighbours of those (so no pinholes)
  const vk = new Map(), key = (v) => `${Math.round(v.p[0] * 2e4)},${Math.round(v.p[1] * 2e4)},${Math.round(v.p[2] * 2e4)}`; tris.forEach((t, i) => { if (ok[i]) for (const v of t) vk.set(key(v), 1); });
  return tris.map((t, i) => ok[i] || t.filter((v) => vk.has(key(v))).length >= 2);
}
function index(tris) {
  const map = new Map(), V = [], I = [];
  for (const t of tris) { const ids = t.map((v) => { const k = `${v.p.map((x) => Math.round(x * 2e4))}|${v.n.map((x) => Math.round(x * 40))}|${v.m}`; let i = map.get(k); if (i === undefined) { i = V.length; map.set(k, i); V.push(v); } return i; }); if (ids[0] !== ids[1] && ids[1] !== ids[2] && ids[0] !== ids[2]) I.push(...ids); }
  return { V, I };
}
function simplify(tris, target, err, loose, whole) {
  if (tris.length <= target) return tris;
  const { V, I } = index(tris), pos = new Float32Array(V.flatMap((v) => v.p)), at = new Float32Array(V.flatMap((v) => [...v.n, v.m])), w = loose ? [0.12, 0.12, 0.12, 0.3] : [0.35, 0.35, 0.35, 1]; target = Math.floor(target);
  let [R] = MS.simplifyWithAttributes(new Uint32Array(I), pos, 3, at, 4, w, null, target * 3, err, whole ? [] : loose ? ['Permissive', 'Prune'] : ['Prune']);
  if (R.length > target * 3 * 1.3) [R] = MS.simplifyWithAttributes(R, pos, 3, at, 4, [0.05, 0.05, 0.05, 0.3], null, target * 3, err * 3, whole ? ['Permissive'] : ['Permissive', 'Prune']);
  const o = []; for (let k = 0; k < R.length; k += 3) o.push([V[R[k]], V[R[k + 1]], V[R[k + 2]]]); return o;
}
// the motocross helmet: shell, peak, goggles (told apart by where they are), about the middle of the head
function helmet() {
  const parts = readGlb(path.join(SRC, 'helmet.glb')), q2 = Math.SQRT1_2, face = (x, y, z) => [x * q2 + z * q2, y, -x * q2 + z * q2]; each(parts, face, face);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], back = [1e9, -1e9]; for (const q of parts) for (let i = 0; i < q.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], q.P[i]); hi[i % 3] = Math.max(hi[i % 3], q.P[i]); }
  const s = 0.272 / (hi[0] - lo[0]), c = [(lo[0] + hi[0]) / 2, lo[1] + (hi[1] - lo[1]) * 0.52, lo[2] + 0.145 / s]; each(parts, (x, y, z) => [(x - c[0]) * s, (y - c[1]) * s, (z - c[2]) * s], (x, y, z) => [x, y, z]);
  const lens = [[9, 9, 9], [-9, -9, -9]]; for (const q of parts) if (/1023419110/.test(q.mat)) for (let i = 0; i < q.P.length; i++) { lens[0][i % 3] = Math.min(lens[0][i % 3], q.P[i]); lens[1][i % 3] = Math.max(lens[1][i % 3], q.P[i]); }
  console.log('helmet', lo.map((l, k) => ((hi[k] - l) * s).toFixed(3)).join(), 'lens', lens.flat().map((v) => v.toFixed(3)).join());
  const T = []; for (const q of parts) for (let t = 0; t < q.ix.length; t += 3) {
    const v = [0, 1, 2].map((k) => { const i = q.ix[t + k] * 3; return { p: [q.P[i], q.P[i + 1], q.P[i + 2]], n: q.N ? [q.N[i], q.N[i + 1], q.N[i + 2]] : [0, 1, 0] }; }), p = [0, 1, 2].map((k) => (v[0].p[k] + v[1].p[k] + v[2].p[k]) / 3), n = v[0].n, r = Math.hypot(p[0] / 0.136, (p[1] - 0.0) / 0.15, p[2] / 0.15), inside = n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0 && r < 1.02;
    const m = /1023419110/.test(q.mat) ? 'lens' : inside ? 'black' : p[1] > 0.06 && (p[2] > 0.1 + Math.max(0, 0.13 - p[1]) * 0.6 || p[1] > 0.145) ? 'accent' : Math.abs(p[0]) < 0.105 && p[1] > lens[0][1] - 0.022 && p[1] < lens[1][1] + 0.02 && p[2] > 0.07 ? 'black' : 'paint';
    v.forEach((o) => { o.m = MATS.indexOf(m); }); T.push(v);
  }
  const keep = seen(T, 700); return T.filter((_, i) => keep[i]);
}
const fork0 = (M) => M.fork[0][0], L = {}, get = (n) => L[n] ||= load(n), stats = {};
const ORDER = Object.keys(MODELS).filter((n) => !ONLY.length || ONLY.includes(n));
const packer = () => { const bin = []; let off = 0; const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, o = off; bin.push(b, Buffer.alloc(pad)); off += b.length + pad; return o; };
  const pack = (tris) => { let S = 0; for (const o of tris) for (const v of o) S = Math.max(S, Math.abs(v.p[0]) * 1.001, Math.abs(v.p[1]) * 1.001, Math.abs(v.p[2]) * 1.001); const { V, I } = index(tris), n = V.length, p = new Int16Array(n * 3), nn = new Int8Array(n * 4); V.forEach((v, i) => { for (let k = 0; k < 3; k++) { p[i * 3 + k] = Math.round(v.p[k] / S * 32767); nn[i * 4 + k] = Math.round(v.n[k] * 127); } nn[i * 4 + 3] = v.m; }); return { n, i: I.length, S, p: put(p), nn: put(nn), ix: put(n > 65535 ? new Uint32Array(I) : new Uint16Array(I)) }; };
  const save = (name, H) => { const h = Buffer.from(JSON.stringify(H)), pad = Buffer.alloc((4 - h.length % 4) % 4, 32), len = Buffer.alloc(4); len.writeUInt32LE(h.length + pad.length); const f = path.join(OUT, name + '.bin'); fs.writeFileSync(f, zlib.gzipSync(Buffer.concat([len, h, pad, ...bin]), { level: 9 })); return (fs.statSync(f).size / 1024 | 0) + ' KB'; };
  return { pack, save }; };
if (!ONLY.length || ONLY.includes('helmet')) { const t = helmet(), { pack, save } = packer(), a = simplify(t, 9000, 0.003), b = simplify(a, 1600, 0.02, true); console.log('helmet', t.length, a.length, b.length, save('helmet', { mats: MATS, L: 0, lods: [{ B: pack(a) }, { B: pack(b) }] })); }
for (const name of ORDER) {
  const M = get(name), K = M.K, T = { ...M.T }, R = { ...M.R };
  if (K.wheels) { const o = get(K.wheels); T.F = o.T.F; T.R = o.T.R; Object.assign(R, o.R); }
  if (K.swap) { const o = get(K.swap); T.F = o.T.F; T.R = o.T.R; Object.assign(R, o.R); }
  if (K.borrow) { // the e-moto came without a lamp: the enduro's headlamp cowl fits it, a little smaller
    const o = get(K.borrow), paint = MATS.indexOf('paint'), lamp = MATS.indexOf('lamp'), u = (f) => { const d = [f[0][0] - f[1][0], f[0][1] - f[1][1]], l = Math.hypot(...d); return [d[0] / l, d[1] / l]; }, a = u(o.fork), b = u(M.fork), turn = Math.atan2(b[0], b[1]) - Math.atan2(a[0], a[1]), cs = Math.cos(turn), sn = Math.sin(turn);
    const by = new Map(); for (const t of o.T.S) if (t[0].m === paint || t[0].m === lamp) { const b = by.get(t.cid) || { t: [], x: 0, y0: 9, y1: -9, z0: 9 }; by.set(t.cid, b); b.t.push(t); for (const v of t) { b.x = Math.max(b.x, Math.abs(v.p[0])); b.y0 = Math.min(b.y0, v.p[1]); b.y1 = Math.max(b.y1, v.p[1]); b.z0 = Math.min(b.z0, v.p[2]); } }
    const cowl = [...by.values()].filter((b) => b.x < 0.2 && b.y1 < 0.92 && b.z0 > 0.95 && b.t.length > 100).flatMap((b) => b.t).filter((t) => t.every((v) => v.p[1] > 0.605 && v.p[2] < 1.25));
    // where the cowl sits against its own fork, kept against this one
    const at = [1.1, 0.7], to = [M.fork[0][0] + (at[0] - (o.fork[1][0] + a[0] * (at[1] - o.fork[1][1]) / a[1])) * 0.85 + b[0] * -0.02, M.fork[0][1] - 0.02]; console.log('  cowl', cowl.length);
    T.S = [...T.S, ...cowl.map((t) => t.map((v) => { const y = v.p[1] - at[1], z = v.p[2] - at[0], k = 0.82, y2 = y * cs - z * sn, z2 = z * cs + y * sn; return { ...v, m: v.m === paint ? MATS.indexOf('accent') : v.m, p: [v.p[0] * k, y2 * k + to[1], z2 * k + to[0]], n: [v.n[0], v.n[1] * cs - v.n[2] * sn, v.n[2] * cs + v.n[1] * sn] }; }))];
  }
  if (K.stop) { // (the motocross ones have no lamps at all: the enduro's little rear one, under the tail)
    const o = get('ktm'), tl = o.T.B.filter((t) => t[0].m === MATS.indexOf('tail')), c = [0, 0, 0]; for (const t of tl) for (const v of t) for (let k = 0; k < 3; k++) c[k] += v.p[k] / tl.length / 3;
    T.B = [...T.B, ...tl.map((t) => t.map((v) => ({ ...v, p: [v.p[0] - c[0], v.p[1] - c[1] + K.stop[0], v.p[2] - c[2] + K.stop[1]] })))];
  }
  const body = [], own = []; for (const g of ['B', 'S', 'L', 'A']) for (const t of T[g] || []) { body.push(t); own.push(g); }
  const keep = seen(body), P = { G: T.G || [] }; body.forEach((t, i) => { if (keep[i]) (P[own[i]] ||= []).push(t); }); for (const g of ['F', 'R']) { const k = seen(T[g], 700); P[g] = T[g].filter((_, i) => k[i]); }
  // where a rider holds on, sits and stands
  const gr = [[], []]; let mx = 0; const hold = MATS.indexOf('rubber'), S = (P.S || P.B).filter((t) => t[0].p[1] > 0.45); const rub = S.filter((t) => t[0].m === hold || (/ktm|smc/.test(name) || name === 'two' || name === 'varg') && t[0].m === MATS.indexOf('black')); for (const t of rub) for (const v of t) mx = Math.max(mx, Math.abs(v.p[0])); for (const t of rub) for (const v of t) if (Math.abs(v.p[0]) > mx - 0.1) gr[v.p[0] > 0 ? 0 : 1].push(v.p);
  const av = (l) => [0, 1, 2].map((k) => l.reduce((s, p) => s + p[k], 0) / (l.length || 1)), g0 = av(gr[0]), g1 = av(gr[1]), grip = K.grip || [mx - 0.055, (g0[1] + g1[1]) / 2, (g0[2] + g1[2]) / 2];
  let seat = -9; const sm = MATS.indexOf('seat'); for (const t of P.B) if (t[0].m === sm || name === 'z1000') for (let k = 0; k < 3; k++) { const a = t[k].p, b = t[(k + 1) % 3].p, u = (0.42 - a[2]) / (b[2] - a[2]); if (u >= 0 && u <= 1 && Math.abs(a[0] + (b[0] - a[0]) * u) < 0.1) seat = Math.max(seat, a[1] + (b[1] - a[1]) * u); }
  const lamps = av((P.S || []).concat(P.B).filter((t) => t[0].m === MATS.indexOf('lamp') && t[0].p[2] > 0.5).flat().map((v) => v.p)), tail = av(P.B.filter((t) => t[0].m === MATS.indexOf('tail')).flat().map((v) => v.p));
  const { pack, save } = packer();
  const tot = ['B', 'S', 'L', 'A', 'F', 'R'].reduce((s, g) => s + (P[g] || []).length, 0), want = { F: 7500, R: 7500 }, wantB = 34000, sumB = ['B', 'S', 'L', 'A'].reduce((s, g) => s + (P[g] || []).length, 0);
  const lods = [{}, {}], cnt = [0, 0]; for (const g of ['B', 'S', 'L', 'A', 'F', 'R', 'G']) { const t = P[g]; if (!t || !t.length) continue; const wh = g === 'F' || g === 'R', sp = MATS.indexOf('spoke'), wires = wh ? t.filter((o) => o[0].m === sp) : [], rest = wires.length ? t.filter((o) => o[0].m !== sp) : t; const a = simplify(rest, want[g] || Math.max(600, wantB * t.length / sumB), 0.004, false, g === 'F' || g === 'R'), b = simplify(a.slice(), g === 'F' || g === 'R' ? 1900 : g === 'G' ? 200 : Math.max(120, 6500 * t.length / sumB), 0.02, true, g === 'F' || g === 'R'); a.push(...simplify(wires, 5000, 0.004, false, true)); if (wires.length) b.push(...simplify(wires, 1100, 0.01, true, true)); cnt[0] += a.length; cnt[1] += b.length; lods[0][g] = pack(a); lods[1][g] = pack(b); }
  const r3 = (v) => Array.isArray(v) ? v.map(r3) : +v.toFixed(4), H = { L: K.L, r: r3([R.R, R.F]), fork: r3(M.fork), grip: r3(grip), seat: r3(seat), peg: K.peg, lamp: r3(lamps), tail: r3(tail), mats: MATS, lods };
  const kb = save(name, H);
  if (!K.grip) { let q = [0, 0, 0]; for (const t of P.S || []) for (const v of t) if (v.p[1] > 0.55 && v.p[2] < fork0(M) + 0.03 && v.p[0] > q[0]) q = v.p; console.log('  widest', r3(q).join()); }
  console.log(name, 'tris', body.length + T.F.length + T.R.length, 'seen', tot, 'kept', cnt.join(' / '), Object.entries(P).map(([g, t]) => g + t.length).join(' '), 'grip', r3(grip).join(), 'seat', r3(seat), 'lamp', r3(lamps).join(), 'tail', r3(tail).join(), kb);
}
