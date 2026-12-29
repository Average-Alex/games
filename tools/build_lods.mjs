// Wheelie City — lighter versions of the scanned pieces (street furniture, rooftop machines, things in shops) for when they're
// further off, and for their shadows. Each is only another list of triangles between the same points, so the pictures on
// them stay as they are:  b: about a third of the triangles, within 2 cm;  c: about a tenth, within 6 cm (not for things in shops).
// Needs meshoptimizer's simplifier (MIT, github.com/zeux/meshoptimizer):
// (where a piece won't go that low, its points are drawn together on a grid instead: that's the "sloppy" one)
//   node tools/build_lods.mjs <path to meshopt_simplifier.js>      writes wheelie-city/assets/lods.bin (gzip) and lods.json
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { pathToFileURL } from 'url';
const { MeshoptSimplifier: M } = await import(pathToFileURL(path.resolve(process.argv[2]))); await M.ready;
const A = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..', 'wheelie-city', 'assets'), list = {}, parts = []; let at = 0, was = 0, nb = 0, nc = 0;
for (const dir of ['fittings', 'street', 'props']) for (const f of fs.readdirSync(path.join(A, dir)).filter((q) => q.endsWith('.bin')).sort()) {
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(A, dir, f))), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), [N, I] = new Uint32Array(buf, 0, 2);
  let o = 8; const P = new Float32Array(buf, o, N * 3); o += N * 12; const nm = new Int8Array(buf, o, N * 4); o += N * 4; const uv = new Float32Array(buf, o, N * 2); o += N * 8; const ix = Uint32Array.from(new Uint16Array(buf, o, I));
  const at5 = new Float32Array(N * 5); for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) at5[i * 5 + k] = nm[i * 4 + k] / 127; at5[i * 5 + 3] = uv[i * 2]; at5[i * 5 + 4] = uv[i * 2 + 1]; }
  // (things in shops come in every size: how far they may be off goes by their size)
  const size = M.getScale(P, 3), T = I / 3, cm = dir === 'props' ? size : 1, tri = (k, min) => Math.max(min, Math.floor(T * k)) * 3;
  const make = (src, share, min, err) => {
    const want = Math.min(src.length, tri(share, min)), a = M.simplifyWithAttributes(src, P, 3, at5, 5, [0.5, 0.5, 0.5, 0.3, 0.3], null, want, err * cm / size, ['Permissive', 'Prune'])[0];
    if (a.length <= want * 1.5) return a; const b = M.simplifySloppy(src, P, 3, null, want, err * 3 * cm / size)[0]; return b.length >= 24 && b.length < a.length * 0.7 ? b : a;
  };
  const b = make(ix, 0.33, 60, 0.02), c = dir === 'props' ? [] : make(ix, 0.09, 24, 0.06), put = (q) => { parts.push(Buffer.from(Uint16Array.from(q).buffer)); const s = [at, q.length]; at += q.length; return s; };
  list[`${dir}/${f.slice(0, -4)}`] = [...put(b), ...put(c)]; was += T; nb += b.length / 3; nc += c.length / 3; if (process.argv[3]) console.log(dir, f, T, b.length / 3, c.length / 3);
}
fs.writeFileSync(path.join(A, 'lods.bin'), zlib.gzipSync(Buffer.concat(parts), { level: 9 })); fs.writeFileSync(path.join(A, 'lods.json'), JSON.stringify(list));
console.log(Object.keys(list).length, 'pieces', was, '->', nb, '->', nc, 'triangles;', fs.statSync(path.join(A, 'lods.bin')).size, 'bytes');
