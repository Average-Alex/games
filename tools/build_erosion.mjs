// The eroded tile: ridged noise that repeats, then rain on it. node tools/build_erosion.mjs <work folder>
// writes <work>/erode.ppm (red height, green where water ran, blue where it left soil) and wheelie-city/eroded.js
// (the height again, 256 x 256, for the shape of the far mountains); then
// python -I -c "from PIL import Image; Image.open('<work>/erode.ppm').save('wheelie-city/assets/tex/erode_w.jpg', quality=88)"
import fs from 'fs'; import { createRequire } from 'module'; import path from 'path';
const { erode } = createRequire(import.meta.url)('../wheelie-city/erosion.js'), N = 512, H = new Float64Array(N * N), out = process.argv[2];
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, G = []; for (let i = 0; i < 4096; i++) { const a = rnd() * 6.2832; G.push([Math.cos(a), Math.sin(a)]); }
const noise = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, f = (t) => t * t * t * (t * (t * 6 - 15) + 10), g = (a, b) => { const v = G[(((j + b) % p + p) % p * p + ((i + a) % p + p) % p + o * 977) % 4096]; return v[0] * (fx - a) + v[1] * (fy - b); }, u = f(fx), w = f(fy); return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - w) + (g(0, 1) * (1 - u) + g(1, 1) * u) * w; };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const wx = x / N + 0.07 * noise(x / N * 4, y / N * 4, 4, 9) + 0.03 * noise(x / N * 9, y / N * 9, 9, 10), wy = y / N + 0.07 * noise(x / N * 4, y / N * 4, 4, 12) + 0.03 * noise(x / N * 9, y / N * 9, 9, 13);
  let h = 0, a = 1; for (let o = 0; o < 6; o++) { const p = 4 << o, n = noise(wx * p, wy * p, p, o); h += a * (o < 3 ? 0.55 * (1 - Math.abs(n) * 2) + 0.75 * n : n); a *= 0.46; } H[y * N + x] = h * 78; }
const { flow, sed } = erode(H, N, N, { drops: 300000, seed: 11, wrap: true, life: 90, radius: 3, capacity: 9, erosion: 0.3, deposit: 0.06, evap: 0.012 });
const norm = (A, f) => { const B = Float64Array.from(A, f), q = [...B].sort((a, b) => a - b), lo = q[Math.floor(q.length * 0.005)], hi = q[Math.floor(q.length * 0.995)]; return B.map((v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)))); };
const h = norm(H, (v) => v), f = norm(flow, (v) => Math.log(1 + v)), d = norm(sed, (v) => Math.pow(v, 0.5)), px = Buffer.alloc(N * N * 3); for (let i = 0; i < N * N; i++) { px[i * 3] = h[i] * 255; px[i * 3 + 1] = f[i] * 255; px[i * 3 + 2] = d[i] * 255; }
fs.writeFileSync(path.join(out, 'erode.ppm'), Buffer.concat([Buffer.from(`P6\n${N} ${N}\n255\n`), px]));
const S = Buffer.alloc(256 * 256); let mean = 0; for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const at = (a, b) => h[(y * 2 + b) * N + x * 2 + a]; S[y * 256 + x] = 255 * (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4; mean += S[y * 256 + x] / 65536 / 255; }
fs.writeFileSync('wheelie-city/eroded.js', `'use strict';\n// made by tools/build_erosion.mjs: rain-worn ridges and gullies, 256 x 256, repeating\nconst ERODED = { mean: ${mean.toFixed(4)}, h: Uint8Array.from(atob('${S.toString('base64')}'), (c) => c.charCodeAt(0)) };\n`);
