// Wheelie City: thin out and pack the props made ready by build_props.py.   node tools/build_props.mjs <work folder> <folder of meshoptimizer>
// Writes wheelie-city/assets/props/<name>.bin (gzip: count of corners and indices, then positions, bumps, picture positions, indices) and props.json.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath, pathToFileURL } from 'url';
const [, , W, MO, DIR = 'props', MAXT = 0] = process.argv, { MeshoptSimplifier: MS } = await import(pathToFileURL(path.join(MO, 'meshopt_simplifier.js'))); await MS.ready;
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'wheelie-city', 'assets', DIR), list = {}; let sum = 0;
for (const f of fs.readdirSync(W).filter((f) => f.endsWith('.json')).sort()) {
  const n = f.slice(0, -5), H = JSON.parse(fs.readFileSync(path.join(W, f))), buf = (e, T) => { const b = fs.readFileSync(path.join(W, n + e)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  const v = buf('.v', Float32Array), I = buf('.i', Uint32Array), big = Math.max(...H.size), want = (H.cut ? 5000 : big > 0.9 ? 2600 : big > 0.35 ? 1700 : big > 0.15 ? 900 : 520) * 3 && (+MAXT ? Math.min(+MAXT, H.tris || 1e9) * 3 : (H.cut ? 5000 : big > 0.9 ? 2600 : big > 0.35 ? 1700 : big > 0.15 ? 900 : 520) * 3);
  const A = new Float32Array(v.length / 8 * 5); for (let i = 0; i < v.length / 8; i++) for (let c = 0; c < 5; c++) A[i * 5 + c] = v[i * 8 + 3 + c];
  let ix = I; if (I.length > want) { ix = MS.simplifyWithAttributes(I, v, 8, A, 5, [0.35, 0.35, 0.35, 0.25, 0.25], null, want, 0.05, [])[0]; for (const e of [0.15, 0.4]) if (ix.length > want * 1.5) ix = MS.simplifyWithAttributes(I, v, 8, A, 5, [0.1, 0.1, 0.1, 0.05, 0.05], null, want, e, ['Permissive', 'Prune'])[0]; }
  const map = new Map(), o = []; for (const i of ix) { if (!map.has(i)) { map.set(i, map.size); o.push(i); } }
  const N = o.length, pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), uv = new Float32Array(N * 2), id = new Uint16Array(ix.length); if (N > 65535) throw new Error(n);
  o.forEach((i, k) => { for (let c = 0; c < 3; c++) { pos[k * 3 + c] = v[i * 8 + c]; nor[k * 4 + c] = Math.round(v[i * 8 + 3 + c] * 127); } uv[k * 2] = v[i * 8 + 6]; uv[k * 2 + 1] = v[i * 8 + 7]; }); ix.forEach((i, k) => { id[k] = map.get(i); });
  const out = zlib.gzipSync(Buffer.concat([Buffer.from(new Uint32Array([N, id.length]).buffer), Buffer.from(pos.buffer), Buffer.from(nor.buffer), Buffer.from(uv.buffer), Buffer.from(id.buffer)]), { level: 9 });
  fs.writeFileSync(path.join(OUT, n + '.bin'), out); sum += out.length; list[n] = { s: H.size.map((x) => +x.toFixed(3)), ...(H.cut ? { cut: 1 } : {}), ...(H.metal ? { m: 1 } : {}) }; if (ix.length > want * 1.3) console.log('heavy', n, ix.length / 3);
}
fs.writeFileSync(path.join(OUT, DIR + '.json'), JSON.stringify(list)); console.log(Object.keys(list).length, (sum / 1e6).toFixed(1) + ' MB');
