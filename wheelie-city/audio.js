// Wheelie City — sound. Engines are synthesised sample by sample (AudioWorklet), everything else with Web Audio nodes.
'use strict';
let muted = false;

// ---- engine generator (runs inside the AudioWorklet, or on the main thread as a fallback)
const ENGINE_GEN = String.raw`
class EngineGen {
  // type 'e' electric · 'gas' piston engines (cfg.fire: when each cylinder fires, 0..1 over two turns) · 'jet' · 'heli'
  constructor(sr, cfg) {
    this.sr = sr; this.cfg = cfg || { type: 'e' };
    this.p = { rpm: 1000, thr: 0, speed: 0, on: 0, lim: 0, gas: 0 }; this.tg = Object.assign({}, this.p);
    this.a = 0; this.b = 0; this.c = 0; this.e = 0; this.t = 0; this.vol = 0; this.pop = 0; this.jit = 0; this.dcx = 0; this.dcy = 0;
    this.f = Array.from({ length: 6 }, () => [0, 0, 0, 0]); this.l = new Float32Array(12);
    this.N = Math.ceil(sr / 20); this.dl = new Float32Array(this.N); this.di = 0; this.lpd = 0; this.dl2 = new Float32Array(this.N); this.lp2 = 0;
    this.seed = 22222; this.amp = new Float32Array(16).fill(1); this.was = new Float32Array(16);
    // no two cylinders are quite alike: that's what makes an engine growl instead of buzz
    this.bal = Float32Array.from({ length: 16 }, () => 0.86 + this.rnd() * 0.28);
  }
  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  set(p) { for (const k in p) if (Number.isFinite(p[k])) this.tg[k] = p[k]; }
  bp(i, x, f, Q) {           // band-pass, state slot i
    const s = this.f[i], w = 6.283185 * Math.min(f, this.sr * 0.45) / this.sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al;
    const y = (al * x - al * s[1] + 2 * Math.cos(w) * s[2] - (1 - al) * s[3]) / a0; s[1] = s[0]; s[0] = x; s[3] = s[2]; s[2] = y; return y;
  }
  lo(i, x, k) { return (this.l[i] += (x - this.l[i]) * k); }      // one-pole low-pass
  render(out, n) {
    const c = this.cfg, p = this.p, tg = this.tg, sr = this.sr, K = (f) => 1 - Math.exp(-6.2832 * f / sr);
    for (const key in tg) p[key] += (tg[key] - p[key]) * (key === 'rpm' ? 0.3 : 0.16);
    const on = p.on > 0.5 ? 1 : 0, thr = Math.max(0, Math.min(1.5, p.thr));
    if (c.type === 'e') {
      // the motor and gears sing low and soft, a pair of tones a hair apart; the chain and tyres are a dull patter under it
      const w = Math.abs(p.speed) / (6.2832 * c.R)          // (rolling backwards sounds the same; a negative number here once silenced the whole game)
        , m = w * c.ratio, f1 = m * c.poles * 0.5, f2 = m * c.mesh * 0.5, fk = w * 30, soft = (f) => 1 / (1 + Math.pow(f / 520, 1.6));
      const spin = c.tyres ? 0 : Math.min(1, p.speed / 2.5), a1 = spin * (0.08 + 0.42 * thr) * soft(f1), a2 = spin * (0.03 + 0.2 * thr) * soft(f2), aT = Math.min(1, p.speed / 14) * (c.knobby ? 0.5 : 0.3), hum = c.tyres ? 0 : 0.05 * thr, k1 = K(170), k2 = K(900);
      for (let i = 0; i < n; i++) {
        this.vol += (on - this.vol) * 0.0012; this.t += 1 / sr; const vib = 1 + 0.003 * Math.sin(this.t * 5.1);
        this.a = (this.a + f1 * vib / sr) % 1; this.b = (this.b + f1 * 1.006 / sr) % 1; this.c = (this.c + f2 / sr) % 1; this.e = (this.e + fk / sr) % 1;
        const A = 6.2832 * this.a, nz = this.rnd() * 2 - 1, r = this.lo(0, nz, k1), knob = 0.6 + 0.4 * Math.sin(6.2832 * this.e);
        let s = a1 * (Math.sin(A) + 0.55 * Math.sin(6.2832 * this.b) + 0.22 * Math.sin(2 * A) + 0.05 * Math.sin(3 * A)) + a2 * Math.sin(6.2832 * this.c) + hum * Math.sin(6.2832 * 98 * this.t);
        s += r * aT * 2.4 * knob; out[i] = Math.tanh(this.lo(1, s, k2) * 1.75) * 0.9 * this.vol;
      }
      return;
    }
    if (c.type === 'jet' || c.type === 'heli') {
      const jet = c.type === 'jet', k1 = K(jet ? 90 + 190 * thr : 130), k2 = K(jet ? 320 + 620 * thr : 420), kb = K(3), f = jet ? 210 + 260 * thr : 0, fb = Math.max(0.5, p.rpm / 60), fw = jet ? f : 620, burn = c.burner ? Math.max(0, thr - 0.85) * 2 : 0;
      for (let i = 0; i < n; i++) {
        this.vol += (on - this.vol) * 0.0006; const nz = this.rnd() * 2 - 1; let s;
        if (jet) {
          // a wall of low roar that swells and rolls, with the fans humming inside it
          const roll = 1 + 5 * this.lo(2, nz, kb), r1 = this.lo(6, this.lo(0, nz, k1), k2), r2 = this.lo(7, this.lo(1, nz, k2), k2); this.a = (this.a + fw / sr) % 1; this.b = (this.b + fw * 1.51 / sr) % 1;
          s = (r1 * 7 * (0.25 + 0.75 * thr) + r2 * 3 * thr) * roll + (0.045 * Math.sin(6.2832 * this.a) + 0.02 * Math.sin(6.2832 * this.b)) * (0.5 + 0.5 * thr);
          if (burn > 0) { if (this.rnd() < 90 / sr) this.pop = 1; s += this.lo(3, this.pop * nz, K(420)) * 3 * burn; this.pop *= 0.9975; }
        } else {
          // each blade: a soft thud with air behind it, over the gearbox
          this.a += fb / sr; if (this.a >= 1) { this.a -= 1; this.jit = 0.85 + 0.3 * this.rnd(); } const x = this.a, wash = this.lo(7, this.lo(1, nz, k2), k2), thud = Math.exp(-x * 7) * Math.sin(Math.min(1, x * 14) * 1.5708) * this.jit; this.t += 1 / sr; this.b = (this.b + fw / sr) % 1;
          s = thud * (0.5 * Math.sin(6.2832 * 46 * x / fb * 1) + this.lo(0, nz, k1) * 5.5 + wash * 3) * (0.55 + 0.45 * thr) + this.lo(2, wash, k1) * 1.1 + 0.012 * Math.sin(6.2832 * this.b);
        }
        out[i] = Math.tanh(s * 0.9) * 0.8 * this.vol;
      }
      return;
    }
    // ---- pistons: each cylinder lets go a puff of pressure; the pipe rings with it; the silencer takes the edge off
    const two = c.stroke === 2, fire = c.fire, nc = fire.length, rpm = Math.max(300, p.rpm), cps = rpm / 120, frac = Math.min(1.1, rpm / c.redline);
    const w = Math.max(two ? 0.07 : 0.055, Math.min(two ? 0.2 : 0.17, (two ? 0.0034 : 0.005) * cps)), load = 0.24 + 0.76 * Math.min(1, thr), D = Math.max(3, Math.min(this.N - 2, Math.round(sr / (2 * c.pipe)))), D2 = Math.max(3, Math.min(this.N - 2, Math.round(D * 1.37)));
    const fm = c.muffle * (0.8 + 0.8 * Math.min(1, thr) + 0.6 * frac), km = K(fm), kr = K(two ? 2400 : 1500), kt = K(c.diesel ? 1400 : two ? 2600 : 1900), kend = K(two ? 5200 : 4600), body = c.body || 120, fb = two ? 0.6 : 0.5, g = (c.gain || 1) / Math.sqrt(1 + nc * 0.35);
    for (let i = 0; i < n; i++) {
      this.vol += (on - this.vol) * 0.0014; this.a += cps / sr * (1 + this.jit); if (this.a >= 1) { this.a -= 1; this.jit += ((this.rnd() - 0.5) * (frac < 0.22 ? 0.07 : 0.018) - this.jit) * 0.6; }
      let e = 0, e2 = 0;
      for (let j = 0; j < nc; j++) {
        let x = this.a - fire[j]; if (x < 0) x += 1;
        if (x < this.was[j]) { let a = load * this.bal[j] * (0.93 + 0.14 * this.rnd()); if (p.lim > 0.5 && this.rnd() < 0.5) a *= 0.12; if (thr < 0.06 && frac > 0.45 && this.rnd() < (two ? 0.02 : 0.05)) this.pop = 0.7 + 0.5 * this.rnd(); this.amp[j] = a; }
        this.was[j] = x; if (x < w) { const q = Math.sin(3.14159 * Math.pow(x / w, 0.5)), v = q * q * this.amp[j]; if (c.v && j & 1) e2 += v; else e += v; }
      }
      const nz = this.rnd() * 2 - 1, air = this.lo(0, nz, kt); this.pop *= 0.9988; e += (e + e2) * air * 2.3 * (0.35 + thr) + this.pop * air * 2.6;
      // two pipes on a V engine, each its own length
      this.lpd += (this.dl[(this.di - D + this.N) % this.N] - this.lpd) * kr; const y = e - fb * this.lpd; this.dl[this.di] = y; let z = y;
      if (c.v) { this.lp2 += (this.dl2[(this.di - D2 + this.N) % this.N] - this.lp2) * kr; const y2 = e2 - fb * this.lp2; this.dl2[this.di] = y2; z += y2; }
      this.di = (this.di + 1) % this.N;
      let s = this.lo(2, this.lo(1, z, km), km) * 1.5 + z * (two ? 0.3 : 0.24); s += this.bp(0, z, body, 1.1) * 0.7;                            // the silencer, and the weight in your chest
      if (two) s += this.bp(1, z, 520 + 380 * frac, 3) * 0.55 * (0.4 + 0.6 * thr); else s += this.bp(1, e + e2, 210 + 160 * frac, 1.6) * 0.55 * thr;   // the expansion chamber's ring; the airbox's breath
      if (c.diesel) s += this.bp(2, e * nz, 700, 1.2) * 0.35 + this.lo(4, nz, K(300)) * 0.12;                         // injector clatter
      if (c.prop) { const q = (this.a * 4) % 1; s += Math.exp(-q * 5) * this.lo(5, nz, K(260)) * 2.2 * (0.4 + thr) + 0.12 * Math.sin(6.2832 * q) * thr; }        // the propeller's own beat
      const dc = s - this.dcx + 0.9965 * this.dcy; this.dcx = s; this.dcy = dc; out[i] = Math.tanh(this.lo(3, dc, kend) * 1.25 * g) * 0.8 * this.vol;
    }
  }
}`;
const WORKLET_SRC = ENGINE_GEN + `
registerProcessor('wc-engine', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.g = new EngineGen(sampleRate, o.processorOptions); this.port.onmessage = (e) => { if (e.data.cfg) this.g = new EngineGen(sampleRate, e.data.cfg); else this.g.set(e.data); }; }
  process(inp, out) { const o = out[0]; if (!o || !o[0]) return true; this.g.render(o[0], o[0].length); if (!Number.isFinite(o[0][o[0].length - 1])) { o[0].fill(0); this.g = new EngineGen(sampleRate, this.g.cfg); } for (let c = 1; c < o.length; c++) o[c].set(o[0]); return true; }
});`;

const sfx = (() => {
  let rec = null, recG, recLow, recMid, recLP, recKey = '', recFor = '';
  let ctx = null, master = null, noiseBuf = null, engine = null, engineGain = null, ready = false, pendingCfg = null;
  let carG, carRoadG, carRoadF;
  let windG, windF, buffG, rainG, scrapeG, scrapeF, slideG, skidG, skidTone, skidF, heliG, heliP, cityG;
  const sirens = [], traffic = [];
  function engineCfg() {
    const B = bikeNow(), loud = B.loud || 1, open = B.open || 1, P = bikeFit().parts;          // (a pipe is louder and brighter; gearing, controller and motor move the whine: mods.js)
    if (B.type === 'e') return { type: 'e', tyres: recKey === bikeKey, R: B.R, ratio: B.motor.ratio, poles: B.motor.poles, mesh: B.motor.mesh * (P.motor ? 1.07 : 1) * (P.controller ? 1.03 : 1), chain: B.motor.chain, knobby: B.knobby };
    const E = B.engine, n = E.cyl || 1;      // (the small twins here have 180-degree cranks: they fire in a one-two, then rest)
    return { type: 'gas', stroke: B.stroke, redline: E.redline, pipe: E.pipe * (P.engine ? 0.95 : 1), muffle: (B.stroke === 2 ? E.muffle * 0.42 : clamp(E.muffle * 0.52, 520, 1250)) * open, fire: B.stroke === 2 ? [0, 0.5] : n === 1 ? [0] : n === 2 ? [0, 0.25] : [0, 0.25, 0.5, 0.75], body: n === 1 ? 95 : n === 2 ? 125 : 160, gain: (n === 1 ? 1.25 : 1) * loud };
  }
  // what's under each kind of bonnet
  const EVEN = (n) => Array.from({ length: n }, (_, i) => i / n), V8 = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((x, i) => x + (i % 4 === 1 ? 0.03 : i % 4 === 2 ? -0.03 : 0));
  const CAR_ENGINE = {
    four: { fire: EVEN(4), redline: 6500, pipe: 62, muffle: 460, body: 90, rpm: 0.85, gain: 0.9 }, six: { fire: EVEN(6), redline: 7000, pipe: 58, muffle: 560, body: 95, v: true, rpm: 0.9 },
    v8: { fire: V8, redline: 6500, pipe: 44, muffle: 620, body: 72, v: true, rpm: 0.8, gain: 1.15 }, race: { fire: EVEN(8), redline: 8500, pipe: 66, muffle: 1000, body: 110, v: true, rpm: 1.15 },
    lux: { fire: V8, redline: 6500, pipe: 48, muffle: 340, body: 80, v: true, rpm: 0.7, gain: 0.9 }, diesel: { fire: EVEN(6), redline: 2600, pipe: 38, muffle: 420, body: 62, diesel: true, rpm: 0.34, gain: 1.2 },
    plane: { fire: EVEN(4), redline: 2700, pipe: 60, muffle: 520, body: 82, prop: true, rpm: 1 }, jet: { type: 'jet' }, fighter: { type: 'jet', burner: true }, heli: { type: 'heli' },
  };
  const CAR_KIND = { hatch: 'four', sedan: 'four', van: 'four', suv: 'six', coupe: 'six', muscle: 'v8', pickup: 'v8', super: 'race', lux: 'lux', truck: 'diesel', bus: 'diesel' };
  let carEng = null, carKind = '';
  function makeEngine(cfg) {
    let node; const full = Object.assign({ type: 'gas', stroke: 4 }, cfg);
    if (worklet) { node = new AudioWorkletNode(ctx, 'wc-engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: full }); node.post = (m) => node.port.postMessage(m.cfg ? { cfg: Object.assign({ type: 'gas', stroke: 4 }, m.cfg) } : m); return node; }
    // Fallback: run the same generator on the main thread
    const Gen = new Function(ENGINE_GEN + '; return EngineGen;')(); let gen = new Gen(ctx.sampleRate, full); node = ctx.createScriptProcessor(1024, 0, 1);
    node.onaudioprocess = (ev) => gen.render(ev.outputBuffer.getChannelData(0), ev.outputBuffer.length); node.post = (m) => { if (m.cfg) gen = new Gen(ctx.sampleRate, Object.assign({ type: 'gas', stroke: 4 }, m.cfg)); else gen.set(m); }; return node;
  }
  let worklet = false;
  function makeNoise() {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function noiseSrc() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 2); return s; }
  function filt(type, f, Q = 1) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; return b; }
  function gain(v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function panner() {
    const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 6; p.maxDistance = 400; p.rolloffFactor = 1.1;
    return p;
  }
  function setPos(p, x, y, z) {
    if (p.positionX) { const t = ctx.currentTime; p.positionX.setTargetAtTime(x, t, 0.03); p.positionY.setTargetAtTime(y, t, 0.03); p.positionZ.setTargetAtTime(z, t, 0.03); }
    else p.setPosition(x, y, z);
  }
  function shaper(amount) {
    const ws = ctx.createWaveShaper(), n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.tanh(x * amount) / Math.tanh(amount); }
    ws.curve = curve; return ws;
  }
  async function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; return; }
    master = gain(muted ? 0 : 0.7);
    // everything goes through one warm desk: a little weight at the bottom, the glare rolled off the top, peaks held gently
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.22;
    const low = filt('lowshelf', 170), pres = filt('peaking', 3200, 0.7), air = filt('highshelf', 5200), top = filt('lowpass', 11500, 0.5); low.gain.value = 2.5; pres.gain.value = -4.5; air.gain.value = -6;
    master.connect(low); low.connect(pres); pres.connect(air); air.connect(top); top.connect(comp); comp.connect(ctx.destination);
    noiseBuf = makeNoise();
    // wind at speed, and helmet buffeting
    { const s = noiseSrc(); windF = filt('lowpass', 300, 0.3); windG = gain(); s.connect(windF); windF.connect(windG); windG.connect(master);
      const s2 = noiseSrc(), lp = filt('lowpass', 120, 0.8); buffG = gain(); s2.connect(lp); lp.connect(buffG); buffG.connect(master); }
    { const s = noiseSrc(), hp = filt('bandpass', 1500, 0.35); rainG = gain(); s.connect(hp); hp.connect(rainG); rainG.connect(master); }
    // city bed: distant traffic rumble
    { const s = noiseSrc(), lp = filt('lowpass', 260, 0.5); cityG = gain(); s.connect(lp); lp.connect(cityG); cityG.connect(master); }
    // bike scraping along asphalt, rider sliding, tyre skid
    { const s = noiseSrc(); scrapeF = filt('bandpass', 1100, 0.9); const sh = shaper(1.6); scrapeG = gain(); s.connect(scrapeF); scrapeF.connect(sh); sh.connect(scrapeG); scrapeG.connect(master); }
    { const s = noiseSrc(), lp = filt('lowpass', 500, 0.7); slideG = gain(); s.connect(lp); lp.connect(slideG); slideG.connect(master); }
    { const s = noiseSrc(); skidF = filt('bandpass', 760, 2.2); skidG = gain(); s.connect(skidF); skidF.connect(skidG);
      skidTone = ctx.createOscillator(); skidTone.type = 'triangle'; skidTone.frequency.value = 780; const tf = filt('lowpass', 1500, 0.7); const tg = gain(0.13); skidTone.connect(tf); tf.connect(tg); tg.connect(skidG); skidTone.start();
      skidG.connect(master); }
    // police sirens: three independent units
    const real = new Float32Array([0, 1, 0.06, 0.34, 0.04, 0.2, 0.03, 0.13, 0.02, 0.09, 0.01, 0.06]), imag = new Float32Array(real.length);
    const wave = ctx.createPeriodicWave(real, imag);
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.frequency.value = 700;
      const sh = shaper(1.2), pk = filt('peaking', 900, 0.8); pk.gain.value = 2;
      const lp = filt('lowpass', 2800, 0.5), g = gain(0), p = panner();
      o.connect(sh); sh.connect(pk); pk.connect(lp); lp.connect(g); g.connect(p); p.connect(master); o.start();
      sirens.push({ o, g, p, lp, phase: Math.random() * 10, rate: 0.92 + Math.random() * 0.16, u: null });
    }
    // traffic: nearest cars get tyre roar + engine hum
    for (let i = 0; i < 3; i++) {
      const s = noiseSrc(), lp = filt('lowpass', 500, 0.7), hum = ctx.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 50;
      const hl = filt('lowpass', 220, 0.9), hg = gain(0.4), g = gain(0), p = panner();
      s.connect(lp); lp.connect(g); hum.connect(hl); hl.connect(hg); hg.connect(g); g.connect(p); p.connect(master); hum.start();
      traffic.push({ g, p, hum, lp });
    }
    // a car or aircraft you're in (its voice: carEng, from CAR_ENGINE), and the road under it
    carG = gain(0); carG.connect(master);
    { const s = noiseSrc(); carRoadF = filt('lowpass', 220, 0.4); carRoadG = gain(0); s.connect(carRoadF); carRoadF.connect(carRoadG); carRoadG.connect(master); }
    // engine
    engineGain = gain(0.9); engineGain.connect(master);
    const cfg = engineCfg();
    try {
      if (!ctx.audioWorklet) throw new Error('no worklet');
      const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url); worklet = true;
      // the recorded engines (enginerec.js) come in after the desk's treble cut: they were real to begin with
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([REC_WORKLET], { type: 'application/javascript' })));
      rec = new AudioWorkletNode(ctx, 'wc-rec', { numberOfInputs: 0, outputChannelCount: [1] }); recLow = filt('lowshelf', 110); recMid = filt('peaking', 1600, 0.8); recLP = filt('lowpass', 6000, 0.6); recG = gain(0);
      rec.connect(recLow); recLow.connect(recMid); recMid.connect(recLP); recLP.connect(recG); recG.connect(comp);
    } catch { worklet = false; }
    engine = makeEngine(pendingCfg || cfg); carEng = makeEngine(CAR_ENGINE.four); carEng.connect(carG);
    // the police helicopter overhead
    { const h = makeEngine(CAR_ENGINE.heli); h.post({ rpm: 690, thr: 0.6, on: 1 }); heliG = gain(0); heliP = panner(); h.connect(heliG); heliG.connect(heliP); heliP.connect(master); }
    engine.connect(engineGain);
    ready = true; setBike();
  }
  // (the made-up engine plays until the bike's recording has arrived, or for good if it can't)
  function setBike() {
    if (recKey !== bikeKey) recKey = ''; const cfg = engineCfg(); pendingCfg = cfg; if (engine) engine.post({ cfg });
    const k = bikeKey, R = REC_BIKE[k]; if (!rec || !R || recKey === k) return;
    recLoad(R.r, (a) => ctx.decodeAudioData(a)).then((b) => {
      if (!b || bikeKey !== k) return; const M = REC.idx[R.r]; if (recFor !== R.r) { recFor = R.r; rec.port.postMessage({ buf: b.getChannelData(0).slice(), sr: b.sampleRate, f: M.f.map((v) => v / 10), l: [...M.l].map(Number), hop: M.hop, beats: R.r === 'four' || R.r === 'surron' ? 4 : R.r === 'twin' ? 2 : 1 }); }
      recLow.gain.value = R.low; recMid.gain.value = R.mid; recKey = k; pendingCfg = engineCfg(); engine.post({ cfg: pendingCfg });
    });
  }
  function recStep(t, on, v) {
    if (!rec) return; const R = recKey === bikeKey && REC_BIKE[bikeKey], play = on && R && !muted; if (!R) { recG.gain.setTargetAtTime(0, t, 0.05); return; }
    const M = REC.idx[R.r], B = bikeNow(), e = B.type === 'e', loud = B.loud || 1, open = B.open || 1, thr = clamp(S.thr || 0, 0, 1), f = recPitch(e ? M.hi * R.rev * (B.ratio || 1) * v / 16 : (S.rpm || 0) / M.turns * R.rev, M.hi), up = clamp(f / M.hi, 0, 1);
    rec.port.postMessage({ f: Math.max(M.lo * (e ? 0.12 : 0.55), f), thr, on: play ? 1 : 0, lim: S.limiter ? 1 : 0 });
    recG.gain.setTargetAtTime(play ? R.v * loud * (e ? Math.min(1, v / 3) * (0.16 + 0.55 * thr) : (0.42 + 0.4 * thr) * (0.72 + 0.4 * up)) : 0, t, 0.05); recLP.frequency.setTargetAtTime(open * R.dull + open * (R.bright - R.dull) * Math.min(1, thr * 0.75 + up * 0.35), t, 0.06);
  }
  const tmpV = new THREE.Vector3(), tmpU = new THREE.Vector3();
  function listener() {
    const L = ctx.listener, p = camera.position; if (!Number.isFinite(p.x + p.y + p.z + camera.quaternion.x)) return;
    camera.getWorldDirection(tmpV); tmpU.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (L.positionX) {
      const t = ctx.currentTime;
      L.positionX.setTargetAtTime(p.x, t, 0.02); L.positionY.setTargetAtTime(p.y, t, 0.02); L.positionZ.setTargetAtTime(p.z, t, 0.02);
      L.forwardX.setTargetAtTime(tmpV.x, t, 0.02); L.forwardY.setTargetAtTime(tmpV.y, t, 0.02); L.forwardZ.setTargetAtTime(tmpV.z, t, 0.02);
      L.upX.setTargetAtTime(tmpU.x, t, 0.02); L.upY.setTargetAtTime(tmpU.y, t, 0.02); L.upZ.setTargetAtTime(tmpU.z, t, 0.02);
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(tmpV.x, tmpV.y, tmpV.z, tmpU.x, tmpU.y, tmpU.z); }
  }
  // Siren sweep: wail (slow rise and fall) far away, yelp (fast) when close
  function sirenFreq(s, t, yelp) {
    const lo = 520, hi = 1150;
    if (yelp) { const x = ((t * 3.1 * s.rate + s.phase) % 1 + 1) % 1; return lo + (hi - lo) * (x < 0.5 ? x * 2 : 2 - x * 2); }
    const per = 4.6 / s.rate, x = (((t + s.phase) % per) + per) % per / per;
    return x < 0.55 ? lo + (hi - lo) * Math.sin(x / 0.55 * Math.PI / 2) : hi - (hi - lo) * (1 - Math.cos((x - 0.55) / 0.45 * Math.PI / 2));
  }
  function update(dt) {
    if (!ctx || !ready) return;
    const t = ctx.currentTime, play = state === 'play', live = play && !S.crashed && !S.riding;
    listener();
    const v = live ? Math.abs(S.v) || 0 : 0, onFoot = typeof FOOT !== 'undefined' && FOOT.on, inRoom = onFoot && !!FOOT.store;
    // the bike's engine only runs while you're riding it (not on foot, in a car, in a room, or on the menu)
    const bikeOn = live && !onFoot;
    engine.post({ rpm: S.rpm || 0, thr: live ? S.thr : 0, speed: v, on: bikeOn ? 1 : 0, lim: S.limiter ? 1 : 0 });
    // the car you're driving (drive.js works out its revs and gear)
    const drv = play && onFoot && FOOT.car && DRIVE.hp > 0;
    // (a helicopter or plane uses the same voice: the rotor's thump, or the prop engine's drone; air.js sets AIR.snd)
    const flying = play && onFoot && !!FOOT.air && typeof AIR !== 'undefined';
    if (drv || flying) {
      const A = FOOT.air, kind = flying ? (A.kind === 'heli' ? 'heli' : A.fighter ? 'fighter' : A.jet ? 'jet' : 'plane') : CAR_KIND[FOOT.car.T.type] || 'four', E = CAR_ENGINE[kind];
      if (kind !== carKind) { carKind = kind; carEng.post({ cfg: E }); }
      const thr = flying ? AIR.snd.thr : DRIVE.thr, idle = E.diesel ? 620 : 800, rpm = !flying ? Math.max(idle, DRIVE.rpm * E.rpm) : kind === 'heli' ? 60 * AIR.snd.f / 2 : kind === 'plane' ? 700 + thr * 1900 : 1000;
      carEng.post({ rpm, thr, speed: 0, on: 1, lim: 0 });
      carG.gain.setTargetAtTime(flying ? (kind === 'plane' ? 0.5 : 0.62) : 0.42 + 0.2 * thr, t, 0.08);
    } else { carG.gain.setTargetAtTime(0, t, 0.15); if (carKind) { carEng.post({ on: 0 }); carKind = ''; } }
    { const v = play && onFoot && FOOT.car ? Math.abs(DRIVE.v) : 0; carRoadG.gain.setTargetAtTime(Math.min(0.4, v * 0.013), t, 0.15); carRoadF.frequency.setTargetAtTime(160 + v * 9, t, 0.2); }
    recStep(t, bikeOn, v); { const real = recKey === bikeKey; engineGain.gain.setTargetAtTime(bikeOn ? (real ? (BIKES[bikeKey].type === 'e' ? 0.4 : 0) : 0.62) : 0, t, real ? 0.05 : 0.2); }
    windG.gain.setTargetAtTime(live && !onFoot ? Math.min(0.42, v * v * 0.0006) : 0, t, 0.15);
    windF.frequency.setTargetAtTime(220 + v * 13 + 60 * Math.sin(t * 0.9), t, 0.3);
    buffG.gain.setTargetAtTime(live ? Math.min(0.5, Math.max(0, v - 14) * 0.03) * (0.6 + 0.4 * Math.random()) : 0, t, 0.05);
    cityG.gain.setTargetAtTime(play && !inRoom ? 0.035 : 0, t, 0.5);
    rainG.gain.setTargetAtTime(play && !inRoom ? 0.07 * WX.rain + 0.09 * JETS.near : 0, t, 0.3);
    scrapeG.gain.setTargetAtTime(S.scrape || 0, t, 0.04); if (S.scrape && Math.random() < 0.25) scrapeF.frequency.setTargetAtTime(800 + Math.random() * 700, t, 0.1);
    slideG.gain.setTargetAtTime(S.bodySlide || 0, t, 0.05);
    skidG.gain.setTargetAtTime((S.skid || (FOOT.on && FOOT.car && DRIVE.slip) || 0) * 0.8, t, 0.06); skidTone.frequency.setTargetAtTime(720 + Math.random() * 90, t, 0.03);
    // sirens: assign to the nearest chasing units
    const cops = play ? units.filter((u) => u.on && (u.chasing || u.after)).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z)) : [];
    sirens.forEach((s, i) => {
      const u = cops[i];
      if (!u) { s.g.gain.setTargetAtTime(0, t, 0.2); return; }
      const d = Math.hypot(u.x - S.x, u.z - S.z), yelp = d < 50;
      // Doppler: closing speed along the line between cop and listener
      const vx = Math.sin(u.yaw) * u.v - Math.sin(S.psi) * S.v, vz = Math.cos(u.yaw) * u.v - Math.cos(S.psi) * S.v;
      const vr = d > 0.1 ? -(vx * (u.x - S.x) + vz * (u.z - S.z)) / d : 0;
      const f = sirenFreq(s, t, yelp) * 343 / (343 - clamp(vr, -60, 60));
      s.o.frequency.setTargetAtTime(f, t, 0.012);
      s.lp.frequency.setTargetAtTime(3200 / (1 + d / 90), t, 0.1);
      s.g.gain.setTargetAtTime(0.15, t, 0.1);
      setPos(s.p, u.x, 1.6, u.z);
    });
    // traffic near you
    // (only moving traffic: parked and stopped cars, and the one you're driving, make no hum)
    const cars = play && !inRoom ? units.filter((u) => u.on && u.kind === 'car' && !u.parked && !u.player && u.v > 1).sort((a, b) => Math.hypot(a.x - S.x, a.z - S.z) - Math.hypot(b.x - S.x, b.z - S.z)) : [];
    traffic.forEach((tr, i) => {
      const u = cars[i];
      if (!u) { tr.g.gain.setTargetAtTime(0, t, 0.3); return; }
      tr.g.gain.setTargetAtTime(Math.min(0.22, u.v * 0.01) * (u.bot ? 1.3 : 1), t, 0.2);
      tr.lp.frequency.setTargetAtTime(250 + u.v * 40, t, 0.2);
      tr.hum.frequency.setTargetAtTime(u.bot ? (BIKES[u.bot.p.meta.bike].type === 'gas' ? 62 + ((u.v * 9) % 95) + u.v * 2 : 150 + u.v * 16) : 38 + u.v * 3.2, t, u.bot ? 0.06 : 0.2);          // (another rider's bike revs higher)
      setPos(tr.p, u.x, 0.6, u.z);
    });
    const hOn = play && heli && heli.on;
    heliG.gain.setTargetAtTime(hOn ? 1.1 : 0, t, 0.3);
    if (hOn) setPos(heliP, heli.x, heli.y, heli.z);
    boomStep(dt);
  }
  // ---- one-shots
  function env(node, peak, attack, decay, t0) { const g = gain(0); const t = t0 ?? ctx.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); node.connect(g); return g; }
  function noiseHit(type, f, Q, peak, attack, decay, out, t0) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const fl = filt(type, f, Q); s.connect(fl); const g = env(fl, peak, attack, decay, t0); g.connect(out || master); const t = t0 ?? ctx.currentTime; s.start(t, Math.random() * 2); s.stop(t + attack + decay + 0.05); return fl; }
  function tone(type, f0, f1, peak, attack, decay, out, t0) { const o = ctx.createOscillator(); o.type = type; const t = t0 ?? ctx.currentTime; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay); const g = env(o, peak, attack, decay, t); g.connect(out || master); o.start(t); o.stop(t + attack + decay + 0.05); }
  const can = () => ctx && ready && !muted;
  return {
    init, update, setBike,
    thump(s) { if (!can()) return; tone('sine', 90, 45, 0.35 + 0.5 * s, 0.004, 0.2); noiseHit('lowpass', 300, 0.7, 0.2 * s, 0.002, 0.08); },
    pop() { if (!can()) return; tone('sine', 160, 90, 0.18, 0.003, 0.09); },
    // a lift: the bell, a tick at each floor, the motor humming for as long as the ride takes
    lift(k, T) { if (!can()) return; if (k === 'bell') { tone('sine', 1180, 1176, 0.16, 0.004, 0.9); tone('sine', 2360, 2352, 0.05, 0.004, 0.5); } else if (k === 'tick') tone('sine', 900, 880, 0.03, 0.002, 0.05); else { tone('triangle', 52, 58, 0.09, 0.6, T); tone('sine', 104, 117, 0.035, 0.6, T); noiseHit('lowpass', 220, 0.6, 0.12, 0.7, T); } return true; },
    // getting into a car: the door, then the starter cranking and the engine catching
    carStart() {
      if (!can()) return;
      const t = ctx.currentTime;
      noiseHit('lowpass', 500, 0.8, 0.5, 0.002, 0.12, null, t); tone('sine', 120, 60, 0.4, 0.003, 0.15, null, t);
      for (let i = 0; i < 5; i++) { tone('triangle', 58, 44, 0.2, 0.01, 0.09, null, t + 0.35 + i * 0.11); noiseHit('bandpass', 260, 2, 0.12, 0.01, 0.08, null, t + 0.35 + i * 0.11); }
      tone('triangle', 60, 125, 0.3, 0.03, 0.4, null, t + 0.95);
    },
    // on foot: a pistol shot (crack, body and a short tail off the buildings), a swing through the air, the till
    gun() {
      if (!can()) return;
      noiseHit('bandpass', 1700, 0.5, 0.55, 0.0015, 0.05); noiseHit('lowpass', 950, 0.6, 1.0, 0.0015, 0.2);
      tone('sine', 140, 45, 0.7, 0.001, 0.16); noiseHit('bandpass', 700, 1.2, 0.18, 0.02, 0.6);
    },
    // the fighter: a missile leaving the rail, the cannon, an explosion (later and duller the further off), the lock tone
    missile() { if (!can()) return; const f = noiseHit('bandpass', 700, 0.7, 0.9, 0.02, 1.5); f.frequency.exponentialRampToValueAtTime(1500, ctx.currentTime + 0.25); f.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + 1.5); tone('sine', 110, 40, 0.5, 0.005, 0.35); },
    cannon() { if (!can()) return; noiseHit('lowpass', 1500, 0.9, 0.55, 0.001, 0.07); tone('triangle', 95, 50, 0.3, 0.001, 0.07); },
    boom(d) {
      if (!can()) return; const t = ctx.currentTime + Math.min(3, d / 700), k = 1 / (1 + d / 420);
      const f = noiseHit('lowpass', 300 + 2600 * k, 0.6, 1.2 * k + 0.08, 0.004, 1.9, null, t); f.frequency.setValueAtTime(300 + 2600 * k, t); f.frequency.exponentialRampToValueAtTime(90, t + 1.7);
      tone('sine', 72, 26, 1.0 * k, 0.004, 0.9, null, t); noiseHit('bandpass', 900, 0.8, 0.35 * k, 0.05, 1.1, null, t + 0.05);
    },
    lock(on) { if (!can()) return; tone('sine', on ? 1050 : 700, null, 0.05, 0.002, on ? 0.12 : 0.05); },
    swing() { if (!can()) return; const f = noiseHit('bandpass', 900, 1.6, 0.16, 0.03, 0.11); f.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.12); },
    cash() { if (!can()) return; const t = ctx.currentTime; tone('triangle', 1320, null, 0.12, 0.002, 0.12, null, t); tone('triangle', 1760, null, 0.12, 0.002, 0.25, null, t + 0.09); },
    shift() { if (!can()) return; noiseHit('bandpass', 900, 3, 0.05, 0.002, 0.03); },
    bodyHit(s) { if (!can()) return; tone('sine', 110, 38, 0.5 * s + 0.15, 0.003, 0.28); noiseHit('lowpass', 420, 0.8, 0.45 * s, 0.002, 0.14); },
    metal(s) {
      if (!can()) return;
      const sh = shaper(2), g = gain(0.5 * s); sh.connect(g); g.connect(master);
      for (let i = 0; i < 5; i++) noiseHit('bandpass', 320 + Math.random() * 1300, 5 + Math.random() * 5, 0.9, 0.002, 0.18 + Math.random() * 0.5, sh);
      tone('triangle', 260 + Math.random() * 160, 150, 0.25 * s, 0.002, 0.4);
      noiseHit('lowpass', 1800, 0.7, 0.7 * s, 0.002, 0.25);
    },
    plastic(s) { if (!can()) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) noiseHit('bandpass', 700 + Math.random() * 1300, 1.1, 0.5 * s, 0.002, 0.012 + Math.random() * 0.02, null, t + Math.random() * 0.16); },
    glass(s) {
      if (!can()) return;
      const t = ctx.currentTime;
      noiseHit('bandpass', 2600, 0.7, 0.4 * s, 0.002, 0.2);
      for (let i = 0; i < 26; i++) { const t0 = t + Math.random() * 0.7 * Math.random(); tone('sine', 1700 + Math.random() * 2600, null, 0.03 + Math.random() * 0.05 * s, 0.001, 0.03 + Math.random() * 0.12, null, t0); }
    },
    splash() {
      if (!can()) return;
      const t = ctx.currentTime;
      const fl = noiseHit('lowpass', 3000, 0.8, 0.8, 0.01, 0.9);
      fl.frequency.setValueAtTime(3500, t); fl.frequency.exponentialRampToValueAtTime(260, t + 0.9);
      for (let i = 0; i < 14; i++) { const t0 = t + 0.1 + Math.random() * 1.2; tone('sine', 300 + Math.random() * 300, 900 + Math.random() * 700, 0.06, 0.003, 0.05, null, t0); }
    },
    crash(kind, s) {
      if (!can()) return;
      s = clamp(s, 0.25, 1.3);
      this.bodyHit(s); this.plastic(s);
      if (kind === 'car' || kind === 'wall' || kind === 'pole') this.metal(kind === 'car' ? s * 1.1 : s * 0.8);
      if (kind === 'car') this.glass(s);
    },
    // a stretch of a recording (somebody's line), from a place in the world: through a loudspeaker, or from inside a car
    async decode(a) { for (let k = 0; k < 40 && !ctx; k++) await new Promise((f) => setTimeout(f, 250)); return ctx ? ctx.decodeAudioData(a) : null; },
    clip(buf, at, dur, x, y, z, o = {}) {
      if (!can()) return null;
      const s = ctx.createBufferSource(), g = gain(o.vol || 1), p = panner(); s.buffer = buf; s.playbackRate.value = o.rate || 1; setPos(p, x, y, z); p.refDistance = o.mega ? 14 : 3.2; p.rolloffFactor = 1.3; let n = s;
      if (o.mega) { for (const f of [filt('highpass', 480), filt('peaking', 1700, 1.1), shaper(3.5), filt('lowpass', 3400)]) { if (f.type === 'peaking') f.gain.value = 9; n.connect(f); n = f; } g.gain.value *= 0.55; } else if (o.muffle) { const f = filt('lowpass', 1900, 0.6); n.connect(f); n = f; }
      n.connect(g); g.connect(p); p.connect(master); s.start(0, at, dur); return { s, g, p };
    },
    // a boombox (boombox.js): a loop from a place in the world, through a small loud speaker
    boomStart(buf, x, y, z) {
      if (!can()) return null; const s = ctx.createBufferSource(), hp = filt('highpass', 85, 0.6), lp = filt('lowpass', 700, 0.5), g = gain(0), p = panner(); s.buffer = buf; s.loop = true; setPos(p, x, y, z); p.refDistance = 7; p.rolloffFactor = 1.25;
      s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(p); p.connect(master); s.start(0, Math.random() * buf.duration); return { s, g, p, lp };
    },
    boomSet(c, vol, cut) { const t = ctx.currentTime; c.g.gain.setTargetAtTime(vol, t, 0.12); c.lp.frequency.setTargetAtTime(cut, t, 0.15); },
    boomEnd(c, slow) { try { const t = ctx.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, slow); c.s.stop(t + slow * 6); c.s.onended = () => c.p.disconnect(); } catch { /* already over */ } },
    clipAt(c, x, y, z) { if (c && ctx) setPos(c.p, x, y, z); },
    hush(c) { if (!c || !ctx) return; try { c.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03); c.s.stop(ctx.currentTime + 0.15); } catch { /* already over */ } },
    horn(u) {
      if (!can()) return;
      const p = panner(); setPos(p, u.x, 1, u.z); p.connect(master);
      const sh = shaper(1.4), bp = filt('lowpass', 1500, 0.6); sh.connect(bp);
      const g = env(bp, 0.24, 0.02, 0.38); g.connect(p);
      for (const f of [349, 440]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * (0.98 + Math.random() * 0.04); o.connect(sh); o.start(); o.stop(ctx.currentTime + 0.45); }
    },
    whoop(u) {   // short siren "bloop" when a cop lights you up
      if (!can()) return;
      const p = panner(); setPos(p, u.x, 1.6, u.z); p.connect(master);
      const o = ctx.createOscillator(); o.type = 'triangle'; const t = ctx.currentTime;
      o.frequency.setValueAtTime(440, t); o.frequency.exponentialRampToValueAtTime(1000, t + 0.25); o.frequency.exponentialRampToValueAtTime(600, t + 0.5);
      const bp = filt('bandpass', 1500, 0.8); o.connect(bp); const g = env(bp, 0.25, 0.02, 0.5); g.connect(p); o.start(t); o.stop(t + 0.6);
    },
    // a car alarm: one whoop of its rising and falling wail (call it again and again while it goes off)
    alarm(u, k) {
      if (!can()) return;
      const p = panner(); setPos(p, u.x, 1, u.z); p.connect(master);
      const o = ctx.createOscillator(); o.type = 'triangle'; const t = ctx.currentTime;
      if (k % 2) { o.frequency.setValueAtTime(1050, t); o.frequency.setValueAtTime(800, t + 0.12); o.frequency.setValueAtTime(1050, t + 0.24); o.frequency.setValueAtTime(800, t + 0.36); }
      else { o.frequency.setValueAtTime(560, t); o.frequency.exponentialRampToValueAtTime(1150, t + 0.45); }
      const bp = filt('bandpass', 1300, 0.9); o.connect(bp); const g = env(bp, 0.3, 0.01, 0.46); g.connect(p); o.start(t); o.stop(t + 0.5);
    },
    // hotwiring: a spark crackle and the starter turning over (it catches when done)
    crank(ok) {
      if (!can()) return;
      const t = ctx.currentTime;
      noiseHit('bandpass', 2200, 1.2, 0.14, 0.001, 0.03, null, t);
      for (let i = 0; i < 3; i++) { tone('triangle', 58, 44, 0.18, 0.01, 0.08, null, t + 0.05 + i * 0.1); noiseHit('bandpass', 240, 2, 0.1, 0.01, 0.07, null, t + 0.05 + i * 0.1); }
      if (ok) tone('triangle', 58, 120, 0.3, 0.03, 0.4, null, t + 0.4);
    },
    // a shop's door chime, and a tap on your phone
    ding(k = 1) { if (!can()) return; const t = ctx.currentTime; tone('sine', 1319, null, 0.1 * k, 0.005, 0.5, null, t); tone('sine', 1047, null, 0.1 * k, 0.005, 0.7, null, t + 0.22); },
    tap() { if (!can()) return; tone('sine', 2200, 1800, 0.05, 0.002, 0.03); },
    // fare gate accepting your card
    beep() { if (!can()) return; const t = ctx.currentTime; tone('sine', 1760, null, 0.16, 0.004, 0.09, null, t); tone('sine', 2350, null, 0.12, 0.004, 0.12, null, t + 0.1); },
    // doors-opening chime: three falling notes
    chime() { if (!can()) return; const t = ctx.currentTime; [[988, 0], [784, 0.28], [659, 0.56]].forEach(([f, dt]) => tone('sine', f, null, 0.13, 0.01, 0.55, null, t + dt)); },
    setMuted(m) { if (master) master.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.05); },
    get ready() { return ready; },
  };
})();
function toggleMute() { muted = !muted; sfx.setMuted(muted); popup(muted ? 'Sound off' : 'Sound on'); }
