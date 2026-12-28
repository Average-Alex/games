'use strict';
// Wheelie City — the bikes' engines, from recordings of real ones (tools/build_engines.py cut them; links in the README).
// For every 20 ms of a recording we know how fast that engine was turning. The player below stays on whatever moment was
// turning at the speed yours is and working as hard as yours is, and follows small changes by playing a touch faster or
// slower. When your revs move away it slips across to a better moment, lined up beat for beat so the join can't be heard.
const REC_GEN = String.raw`
class RecGen {
  constructor(sr) { this.sr = sr; this.p = { f: 60, thr: 0, on: 0, lim: 0 }; this.f = 60; this.vol = 0; this.thr = 0; this.b = null; this.cur = null; this.old = null; this.wait = 0; this.seen = []; this.t = 0; this.seed = 7; this.cut = 1; }
  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  load(m) { this.b = m.buf; this.bsr = m.sr; this.map = m.f; this.ld = m.l; this.h = m.hop * m.sr; this.beats = m.beats || 1; this.cur = this.old = null; this.seen = []; this.vol = 0; }
  at(pos) { const x = pos / this.h, i = Math.max(0, Math.min(this.map.length - 2, x | 0)), a = this.map[i], b = this.map[i + 1]; return a && b ? a + (b - a) * Math.max(0, Math.min(1, x - i)) : a || b || 0; }
  cost(i) { const a = this.map[i]; return a ? Math.abs(Math.log(this.f / a)) * 8 + Math.abs(this.thr * 2 - this.ld[i]) * 0.22 : 99; }
  // the start, near frame i, that best carries on from what is playing now
  line(i) {
    const at = i * this.h, c = this.cur; if (!c) return at; const b = this.b, P = this.bsr / this.map[i], span = P * this.beats, n = 140, st = Math.max(2, P * Math.max(1, this.beats * 0.6) * 1.3 / n), r = (this.at(c.pos) || this.f) / this.map[i];      // (the two were turning at slightly different speeds)
    const ref = new Float32Array(n); for (let k = 0; k < n; k++) ref[k] = b[(c.pos + k * st / r) | 0] || 0;
    const score = (o) => { let s = 0, e = 1e-6; const q = at + o; for (let k = 0; k < n; k++) { const v = b[(q + k * st) | 0] || 0; s += v * ref[k]; e += v * v; } return s / Math.sqrt(e); };
    let best = -1e9, bo = 0; const N = 40 * Math.min(4, this.beats + 1); for (let k = 0; k < N; k++) { const o = span * k / N, s = score(o); if (s > best) { best = s; bo = o; } }
    const w = span / N; for (let k = -5; k <= 5; k++) { const o = bo + w * k / 6, s = score(o); if (s > best) { best = s; bo = o; } } return at + bo;
  }
  choose() {
    const m = this.map, N = m.length, c = this.cur, ci = c ? Math.round(c.pos / this.h) : -1, dying = !c || ci + 3 >= N || !m[ci + 2]; let now = dying ? 99 : this.cost(ci) , best = 98, bi = -1;
    for (let i = 0; i < N - 14; i++) { if (!m[i] || !m[i + 12]) continue; let k = this.cost(i); if (k > best) continue; for (const s of this.seen) if (Math.abs(s - i) < 10) k += 0.5; if (Math.abs(i - ci) < 6) k += 0.6; k += this.rnd() * 0.12; if (k < best) { best = k; bi = i; } }
    if (bi < 0 || best + 0.4 > now) return; this.old = c; const pos = this.line(bi); this.cur = { pos, g: c ? 0 : 1 }; this.len = Math.max(0.012, Math.min(0.09, 1.4 * this.beats / this.f)) * this.sr; this.seen.push(bi); if (this.seen.length > 9) this.seen.shift();
  }
  play(v, out, n, g0, g1) {
    const b = this.b, r = Math.max(0.2, Math.min(3, this.f / (this.at(v.pos) || this.f))) * this.bsr / this.sr; let p = v.pos;
    for (let i = 0; i < n; i++) { const k = p | 0, x = p - k, a = b[k - 1] || 0, c = b[k] || 0, d = b[k + 1] || 0, e = b[k + 2] || 0, c1 = 0.5 * (d - a), c2 = a - 2.5 * c + 2 * d - 0.5 * e, c3 = 0.5 * (e - a) + 1.5 * (c - d); out[i] += (((c3 * x + c2) * x + c1) * x + c) * (g0 + (g1 - g0) * i / n); p += r; } v.pos = p;
  }
  render(out, n) {
    out.fill(0); const p = this.p, on = p.on > 0.5 ? 1 : 0; if (!this.b || (!on && this.vol < 0.001)) { if (!on) this.f = p.f; return; }
    this.f += (p.f - this.f) * 0.14; this.thr += (Math.min(1, Math.max(0, p.thr)) - this.thr) * 0.06;
    if (this.old) { const g = Math.min(1, this.cur.g + n / this.len); this.play(this.old, out, n, 1 - this.cur.g, 1 - g); this.play(this.cur, out, n, this.cur.g, g); this.cur.g = g; if (g >= 1) this.old = null; }
    else { if ((this.wait -= n) <= 0) { this.wait = this.sr * 0.024; this.choose(); } if (this.cur) { if (this.old) return this.render2(out, n, on); this.play(this.cur, out, n, 1, 1); } }
    this.env(out, n, on);
  }
  render2(out, n, on) { this.play(this.old, out, n, 1, 1); this.env(out, n, on); }
  // (on the limiter the spark is cut a dozen times a second)
  env(out, n, on) { this.t += n / this.sr; const c = this.p.lim > 0.5 && (this.t * 13) % 1 < 0.42 ? 0.22 : 1; for (let i = 0; i < n; i++) { this.vol += (on - this.vol) * 0.0009; this.cut += (c - this.cut) * 0.006; out[i] *= this.vol * this.cut; } }
}`;
const REC_WORKLET = REC_GEN + `
registerProcessor('wc-rec', class extends AudioWorkletProcessor {
  constructor() { super(); this.g = new RecGen(sampleRate); this.port.onmessage = (e) => { if (e.data.buf) this.g.load(e.data); else Object.assign(this.g.p, e.data); }; }
  process(inp, out) { const o = out[0]; if (!o || !o[0]) return true; this.g.render(o[0], o[0].length); for (let c = 1; c < o.length; c++) o[c].set(o[0]); return true; }
});`;
// which recording each bike has, and how it differs: rev (its pitch against the recording's true one), low and mid (dB at
// 110 Hz and 1.6 kHz), dull and bright (how high the sound reaches with the throttle shut and open, Hz), v (loudness)
const REC_BIKE = {
  grom: { r: 'single2', rev: 1, low: -2, mid: 1, dull: 1800, bright: 6500, v: 0.8 }, duke390: { r: 'single2', rev: 0.94, low: 2, mid: 1, dull: 2200, bright: 9000, v: 1 },
  crf450: { r: 'single', rev: 0.9, low: 4, mid: 3, dull: 2600, bright: 11000, v: 1.15 }, smc: { r: 'single', rev: 0.94, low: 5, mid: 0, dull: 2000, bright: 9000, v: 1.1 },
  sx125: { r: 'twostroke', rev: 1, low: -1, mid: 2, dull: 3200, bright: 12000, v: 1 }, yz250: { r: 'twostroke', rev: 0.98, low: 5, mid: 0, dull: 2800, bright: 10500, v: 1.1 },
  ninja250: { r: 'twin', rev: 0.92, low: -1, mid: 1, dull: 1900, bright: 7500, v: 0.85 }, ninja400: { r: 'twin', rev: 0.88, low: 2, mid: 1, dull: 2000, bright: 8500, v: 0.95 }, r3: { r: 'twin', rev: 0.92, low: 0, mid: 2, dull: 2100, bright: 9000, v: 0.95 },
  z900: { r: 'four', rev: 0.92, low: 4, mid: 0, dull: 2000, bright: 9000, v: 1.05 }, cbr600: { r: 'four', rev: 1, low: 0, mid: 2, dull: 2400, bright: 11500, v: 1.05 },
  // (electric: rev is how far up the recorded motor's range the bike is at 16 m/s)
  lbx: { r: 'surron', rev: 1.0, low: 0, mid: 1, dull: 1500, bright: 6500, v: 0.6 }, rtr: { r: 'surron', rev: 1.15, low: -1, mid: 2, dull: 1500, bright: 7000, v: 0.6 }, sting: { r: 'surron', rev: 0.95, low: 1, mid: 1, dull: 1400, bright: 6500, v: 0.65 },
  ultra: { r: 'surron', rev: 0.88, low: 2, mid: 0, dull: 1300, bright: 6000, v: 0.7 }, storm: { r: 'surron', rev: 0.8, low: 4, mid: 0, dull: 1300, bright: 6000, v: 0.75 }, varg: { r: 'surron', rev: 0.85, low: 2, mid: 3, dull: 1500, bright: 8000, v: 0.8 }, scooter: { r: 'electric', rev: 1.5, low: -4, mid: 0, dull: 1200, bright: 5000, v: 0.4 },
};
const REC = { idx: null, buf: {}, want: {} };
// past the top of what was recorded the pitch keeps climbing, but less and less (a real one screams; a sped-up one squeaks)
const recPitch = (f, hi) => (f <= hi ? f : hi * (1 + (f / hi - 1) * 0.6));
function recLoad(r, decode) {
  if (REC.want[r]) return REC.want[r]; if (!REC.want.idx) REC.want.idx = fetch('wheelie-city/assets/engine/engines.json?v=2').then((q) => { if (!q.ok) throw 0; return q.json(); }).then((j) => (REC.idx = j)).catch(() => { delete REC.want.idx; throw 0; });
  return (REC.want[r] = Promise.all([REC.want.idx, fetch(`wheelie-city/assets/engine/${r}.mp3?v=1`).then((q) => { if (!q.ok) throw 0; return q.arrayBuffer(); }).then(decode)]).then(([, b]) => (REC.buf[r] = b)).catch(() => { delete REC.want[r]; return null; }));
}
