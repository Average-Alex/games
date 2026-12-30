'use strict';
// Wheelie City — what the street dancers' boomboxes play: three tunes written for the game and made by the browser itself
// (no recordings, nobody else's music). Each is written out below as notes, rendered once in the background into a loop
// (boomMake), and played from where the box stands: quiet and dull down the street, full when you pull up beside it. Knock the
// box over and it stops.
//   boomStep(dt)   which box is nearest and how it sounds from here; called by sfx.update (audio.js)
const BOOM = { tunes: [], voice: null, at: null, t: 0, seen: [] };
const _hz = (n) => 440 * 2 ** ((n - 69) / 12);
// a tune: beats a minute, how far the off sixteenths lag, sixteen bars. Drums are sixteenths (x, or o for softer); bass is
// [sixteenth, note, length]; chords one a bar; lead [bar, sixteenth, note, length]
const BOOM_TUNES = [
  { name: 'Low and Slow', bpm: 96, swing: 0.16, kick: ['x......x..x.....', 'x......x..x...o.'], snare: ['....x.......x...', '....x.......x..o'], hat: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.ooxoo.'], open: '..............x.', clap: true,
    bass: { wave: 'sawtooth', cut: 420, bars: [[[0, 41, 3], [3, 41, 1], [6, 44, 2], [10, 41, 2], [13, 39, 1], [14, 41, 2]], [[0, 46, 3], [3, 46, 1], [6, 49, 2], [10, 46, 2], [13, 44, 1], [14, 46, 2]], [[0, 49, 3], [6, 49, 2], [10, 48, 2], [14, 46, 2]], [[0, 48, 3], [3, 48, 1], [6, 43, 2], [10, 48, 2], [12, 40, 4]]] },
    chords: [[56, 60, 63, 67], [56, 61, 65, 68], [56, 60, 61, 65], [55, 58, 60, 64]], stab: '..x......x......', key: 'ep',
    lead: { wave: 'whistle', notes: [[8, 0, 84, 6], [8, 6, 82, 2], [8, 8, 80, 4], [8, 12, 79, 4], [9, 0, 80, 6], [9, 8, 77, 7], [10, 0, 80, 3], [10, 3, 82, 3], [10, 6, 84, 6], [10, 12, 85, 4], [11, 0, 84, 8], [11, 8, 79, 7], [12, 0, 84, 6], [12, 6, 87, 2], [12, 8, 84, 4], [12, 12, 82, 4], [13, 0, 80, 4], [13, 4, 82, 4], [13, 8, 85, 7], [14, 0, 84, 3], [14, 3, 82, 3], [14, 6, 80, 4], [14, 10, 77, 6], [15, 0, 79, 6], [15, 6, 76, 9]] } },
  { name: 'Cardboard Floor', bpm: 112, swing: 0, kick: ['x..x..x...x.....', 'x..x..x...x..x..'], snare: ['....x.......x...', '....x.......x.x.'], hat: ['x.xxx.xxx.xxx.xx', 'x.xxx.xxx.xxxxxx'], open: '......x.........', clap: true, bell: 'x..x..x...x.x...', boom: true,
    bass: { wave: 'square', cut: 760, bars: [[[0, 45, 1], [2, 45, 1], [3, 57, 1], [6, 45, 1], [8, 48, 1], [10, 50, 1], [11, 52, 1], [14, 55, 1]], [[0, 45, 1], [2, 45, 1], [3, 57, 1], [6, 45, 1], [8, 43, 1], [10, 43, 1], [12, 55, 1], [14, 43, 1]], [[0, 41, 1], [2, 41, 1], [3, 53, 1], [6, 41, 1], [8, 41, 1], [10, 53, 1], [11, 52, 1], [14, 48, 1]], [[0, 43, 1], [2, 43, 1], [3, 55, 1], [6, 43, 1], [8, 47, 1], [10, 50, 1], [12, 52, 1], [14, 55, 1]]] },
    chords: [[57, 60, 64, 67], [57, 60, 64, 67], [57, 60, 65, 69], [59, 62, 67, 71]], stab: 'x.....x.....x...', key: 'brass',
    lead: { wave: 'square', notes: [0, 1].flatMap((r) => [[8, 0, 81, 1], [8, 2, 84, 1], [8, 4, 83, 1], [8, 6, 81, 1], [8, 7, 79, 1], [8, 10, 81, 3], [9, 2, 76, 1], [9, 4, 79, 1], [9, 6, 81, 1], [9, 8, 79, 1], [9, 10, 76, 4], [10, 0, 77, 1], [10, 2, 81, 1], [10, 4, 84, 1], [10, 6, 88, 1], [10, 7, 86, 1], [10, 10, 84, 3], [11, 0, 83, 1], [11, 2, 86, 1], [11, 4, 83, 1], [11, 6, r ? 79 : 86, 2], [11, 10, r ? 83 : 91, 4]].map(([b, ...n]) => [b + r * 4, ...n])) } },
  { name: 'Rooftop Heat', bpm: 120, swing: 0.05, kick: ['x...x...x...x...', 'x...x...x...x..o'], snare: ['...x..x....x..x.', '...x..x....x..xo'], hat: ['..x...x...x...x.', '..x...x...x.o.x.'], open: '..x...x...x...x.', clap: false, bell: '',
    bass: { wave: 'sawtooth', cut: 520, bars: [[[2, 38, 2], [6, 38, 1], [7, 50, 1], [10, 38, 2], [14, 41, 2]], [[2, 34, 2], [6, 34, 1], [7, 46, 1], [10, 34, 2], [14, 36, 2]], [[2, 41, 2], [6, 41, 1], [7, 53, 1], [10, 41, 2], [14, 40, 2]], [[2, 36, 2], [6, 36, 1], [7, 48, 1], [10, 36, 2], [14, 37, 2]]] },
    chords: [[62, 65, 69, 72], [62, 65, 70, 74], [60, 65, 69, 72], [60, 64, 67, 70]], stab: 'x..x..x...x..x..', key: 'organ',
    lead: { wave: 'marimba', notes: [0, 1].flatMap((r) => [[8, 0, 81, 1], [8, 3, 77, 1], [8, 6, 74, 1], [8, 8, 76, 1], [8, 10, 77, 1], [8, 12, 81, 2], [9, 0, 82, 1], [9, 3, 77, 1], [9, 6, 74, 1], [9, 10, 77, 1], [9, 12, 79, 1], [9, 14, 77, 1], [10, 0, 81, 1], [10, 3, 77, 1], [10, 6, 72, 1], [10, 8, 74, 1], [10, 10, 77, 1], [10, 12, 84, 2], [11, 0, 82, 1], [11, 3, 79, 1], [11, 6, 76, 1], [11, 8, r ? 76 : 79, 1], [11, 10, r ? 77 : 82, 1], [11, 12, r ? 76 : 84, 2]].map(([b, ...n]) => [b + r * 4, ...n])) } },
];
// one tune as a loop. Notes ringing past the end are laid over the beginning, so it goes round without a seam
async function boomMake(T) {
  const SR = 32000, six = 60 / T.bpm / 4, bars = 16, len = Math.round(bars * 16 * six * SR), tail = SR * 1.5, X = new OfflineAudioContext(1, len + tail, SR), r = mulberry(T.bpm * 31);
  const at = (bar, s) => (bar * 16 + s + (s % 2 ? T.swing : 0)) * six + 0.002, G = (v, to) => { const g = X.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, F = (type, f, q, to) => { const b = X.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const out = G(1, X.destination), drums = G(1, out), echo = X.createDelay(2), fb = G(0.34), send = G(0.3); echo.delayTime.value = six * 3; send.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(F('lowpass', 2600, 0.5, out));
  const nb = X.createBuffer(1, SR, SR), nd = nb.getChannelData(0); for (let i = 0; i < SR; i++) nd[i] = r() * 2 - 1;
  // an envelope: up in a, held to t + hold, gone d later
  const env = (t, v, a, hold, d, to) => { const g = G(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, hold)); g.gain.exponentialRampToValueAtTime(0.0004, t + Math.max(a, hold) + d); return g; };
  const noise = (t, v, type, f, q, hold, d) => { const s = X.createBufferSource(); s.buffer = nb; s.connect(F(type, f, q, env(t, v, 0.001, hold, d, drums))); s.start(t, r() * 0.5); s.stop(t + hold + d + 0.02); };
  const osc = (t, wave, f, to, end) => { const o = X.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end); return o; };
  const kick = (t, v) => { const d = T.boom ? 0.5 : 0.24, o = osc(t, 'sine', 150, env(t, v, 0.002, 0.03, d, drums), t + d + 0.1); o.frequency.exponentialRampToValueAtTime(T.boom ? 46 : 52, t + 0.07); noise(t, v * 0.25, 'lowpass', 2500, 0.5, 0, 0.012); };
  const snare = (t, v) => { if (!T.clap) { noise(t, v * 0.5, 'bandpass', 2300, 1.1, 0.004, 0.07); osc(t, 'triangle', 420, env(t, v * 0.3, 0.001, 0, 0.05, drums), t + 0.1); return; } for (const q of [0, 0.011, 0.022]) noise(t + q, v * 0.55, 'bandpass', 1500, 0.9, 0.002, q > 0.02 ? 0.15 : 0.012); const o = osc(t, 'triangle', 240, env(t, v * 0.5, 0.001, 0.01, 0.09, drums), t + 0.2); o.frequency.exponentialRampToValueAtTime(170, t + 0.05); };
  const hit = (p, s) => (p ? { x: 1, o: 0.5 }[p[s]] || 0 : 0);
  for (let b = 0; b < bars; b++) {
    const k = b % 4 === 3 ? 1 : 0, last = b === 15;
    for (let s = 0; s < 16; s++) {
      const t = at(b, s), hum = 0.92 + r() * 0.16; let v;
      if ((v = hit(T.kick[k], s)) && !(last && s > 8)) kick(t, 0.95 * v); if ((v = hit(T.snare[k], s)) || (last && s > 9 && (v = 0.35 + s * 0.03))) snare(t, 0.8 * v * hum);
      if ((v = hit(T.hat[k], s))) noise(t, (s % 4 ? 0.14 : 0.2) * v * hum, 'highpass', 7600, 0.7, 0.002, 0.035); if (hit(T.open, s) && b > 3) noise(t, 0.15, 'highpass', 6800, 0.7, 0.03, 0.13);
      if (hit(T.bell, s) && b % 8 > 3) for (const f of [562, 845]) osc(t, 'square', f, F('bandpass', 900, 1.5, env(t, 0.07, 0.001, 0.01, 0.14, drums)), t + 0.3);
      if (hit(T.stab, s) && b > 3) T.chords[b % 4].forEach((n) => {
        const f = _hz(n), h = six * (T.key === 'organ' ? 0.9 : T.key === 'brass' ? 0.8 : 4);
        if (T.key === 'ep') { const g = env(t, 0.075, 0.004, 0.02, 0.9, out); g.connect(send); osc(t, 'sine', f, g, t + 1.1); osc(t, 'sine', f * 2, G(0.35, g), t + 1.1); osc(t, 'triangle', f * 1.003, G(0.5, g), t + 1.1); }
        else if (T.key === 'organ') { const g = env(t, 0.06, 0.004, h, 0.09, out); g.connect(send); for (const [m, a] of [[1, 1], [2, 0.6], [3, 0.35], [4, 0.2]]) osc(t, 'sine', f * m, G(a, g), t + h + 0.12); }
        else { const g = env(t, 0.05, 0.006, h, 0.12, out), lp = F('lowpass', 900, 1.2, g); g.connect(send); lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(3200, t + 0.03); lp.frequency.exponentialRampToValueAtTime(700, t + h + 0.1); for (const c of [0.996, 1.004]) osc(t, 'sawtooth', f * c, lp, t + h + 0.15); }
      });
    }
    for (const [s, n, l] of T.bass.bars[b % 4]) { const t = at(b, s), h = l * six * 0.86, g = env(t, 0.34, 0.006, h, 0.05, out), lp = F('lowpass', T.bass.cut, 3, g); lp.frequency.setValueAtTime(T.bass.cut * 2.6, t); lp.frequency.exponentialRampToValueAtTime(T.bass.cut, t + 0.12); osc(t, T.bass.wave, _hz(n), lp, t + h + 0.08); osc(t, 'sine', _hz(n), G(0.8, g), t + h + 0.08); }
  }
  let was = 0; for (const [b, s, n, l] of T.lead.notes) {
    const t = at(b, s), h = l * six * 0.92, f = _hz(n), w = T.lead.wave;
    if (w === 'marimba') { const g = env(t, 0.2, 0.002, 0.01, 0.42, out); g.connect(send); osc(t, 'sine', f, g, t + 0.5); osc(t, 'sine', f * 3.93, env(t, 0.06, 0.001, 0, 0.07, out), t + 0.12); continue; }
    const g = env(t, w === 'whistle' ? 0.13 : 0.075, 0.012, h, 0.06, out), lp = F('lowpass', w === 'whistle' ? 3400 : 2600, 0.8, g); g.connect(send);
    const o = osc(t, w === 'whistle' ? 'sine' : 'square', f, lp, t + h + 0.1); if (w === 'whistle') { const o2 = osc(t, 'sawtooth', f, G(0.16, lp), t + h + 0.1), lfo = X.createOscillator(), dp = G(f * 0.008); lfo.frequency.value = 5.6; lfo.connect(dp); for (const q of [o, o2]) { if (was) { q.frequency.setValueAtTime(was, t); q.frequency.exponentialRampToValueAtTime(f, t + 0.06); } dp.connect(q.frequency); } lfo.start(t); lfo.stop(t + h + 0.1); was = f; }
  }
  const d = (await X.startRendering()).getChannelData(0), buf = new AudioBuffer({ length: len, numberOfChannels: 1, sampleRate: SR }), o = buf.getChannelData(0); let e = 0;
  for (let i = 0; i < len; i++) { o[i] = d[i] + (i < tail ? d[len + i] : 0); e += o[i] * o[i]; }
  // all three as loud as each other, driven a little, the way a box that size turned right up sounds
  const k = 0.24 / Math.sqrt(e / len); for (let i = 0; i < len; i++) o[i] = Math.tanh(o[i] * k * 1.15) * 0.95; return buf;
}
function boomBoxes() { const L = []; if (C.lively && quality !== 'low') for (const t of tiles.values()) for (const f of t.street || []) if (f[0] === 'boombox') L.push(f); return L; }
function boomStep(d) {
  const B = BOOM; B.t -= d; if (B.t <= 0) { B.t = 0.4; B.seen = boomBoxes(); }
  // (your ears: the camera; but how near you are is measured from you)
  const F = FOOT.on, x = S.x, z = S.z, on = state === 'play' && !muted; let b = null, bd = 95; if (on) for (const f of B.seen) { const q = Math.hypot(f[1] - x, f[3] - z) - (B.at && f[1] === B.at[1] && f[3] === B.at[3] ? 8 : 0); if (q < bd) { bd = q; b = f; } }
  const V = B.voice; if (V && (!b || !B.at || b[1] !== B.at[1] || b[3] !== B.at[3])) { sfx.boomEnd(V, !on || bd > 40 ? 0.4 : 0.05); B.voice = B.at = null; }
  if (!b) return; const n = Math.floor(hash2(Math.round(b[1]), Math.round(b[3]), 977) * BOOM_TUNES.length);
  if (B.tunes[n] === undefined) { B.tunes[n] = null; boomMake(BOOM_TUNES[n]).then((q) => { B.tunes[n] = q; }).catch(() => { /* no music, then */ }); } if (!B.tunes[n]) return;
  if (!B.voice) { B.voice = sfx.boomStart(B.tunes[n], b[1], CURB + 0.35, b[3]); B.at = b; if (!B.voice) return; }
  const near = clamp(1 - bd / 95, 0, 1), room = F && FOOT.store, car = F && (FOOT.car || FOOT.air || FOOT.pass); sfx.boomSet(B.voice, smooth(0, 0.35, near) * (room ? 0.3 : car ? 0.6 : 1), room ? 380 : car ? 900 : 700 + 7300 * near ** 2.2);
}
