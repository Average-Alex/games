'use strict';
// Wheelie City — people talk. Every line in the game was recorded in several voices (tools/build_voices.py), and is
// played from where the person stands: quieter with distance, to the left or right of you, through a loudspeaker if it's
// a police car. Their mouths move for as long as the line lasts (folk.js). Subtitles are off unless you turn them on.
const VOICE = { idx: null, buf: {}, want: {}, live: [], chatT: 6, subs: store.get('wc-subs', 'off') === 'on' };
const subsEl = document.createElement('div'); subsEl.id = 'subs'; subsEl.hidden = true; (document.querySelector('#stage') || document.body).append(subsEl);
{ const s = document.querySelector('#subsSel'); if (s) { s.value = VOICE.subs ? 'on' : 'off'; s.addEventListener('change', () => { VOICE.subs = s.value === 'on'; store.set('wc-subs', s.value); }); } }
function voiceLoad(k) {
  if (!VOICE.want.idx) VOICE.want.idx = fetch('wheelie-city/assets/voice/voices.json?v=2').then((r) => (r.ok ? r.json() : null)).then((j) => { VOICE.idx = j; }).catch(() => {});
  if (!k || VOICE.want[k]) return VOICE.want[k] || VOICE.want.idx;
  return (VOICE.want[k] = fetch(`wheelie-city/assets/voice/${k}.mp3?v=2`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((a) => sfx.decode(a)).then((b) => { if (b) VOICE.buf[k] = b; else delete VOICE.want[k]; }).catch(() => {}));
}
const _vcP = new THREE.Vector3();
// whose voice: police have their own; everyone else keeps the one they were given, a little higher or lower each
function voiceOf(u) {
  if (u.voice) return u.voice; const m = u.model, H = m && m.folk && m.folk.W && m.folk.W.H, cop = u.isCop || (u.kind && u.kind !== 'car' && u.chasing !== undefined);
  const f = H ? H.sex === 'f' : m && m.kind === 'female', q = Math.random(); if (m && m.kid) return (u.voice = { k: 'f2', rate: 1.32 });
  return (u.voice = { k: cop ? (f ? 'f2' : 'cop') : (f || (!m && q < 0.45) ? 'f' : 'm') + (Math.random() < 0.5 ? 1 : 2), rate: 0.93 + Math.random() * 0.14 });
}
// (honk: from inside a car, so it's muffled)
function say(u, text, honk) {
  if (!u || !text) return; const at = u.g && u.g.position, car = !u.model && u.v !== undefined; if (!at) return;
  _vcP.set(at.x, at.y + 1.6, at.z); const dist = _vcP.distanceTo(camera.position), mega = car && u.chasing && u.kind !== 'car'; if (dist > (mega ? 170 : 55)) return;
  const V = voiceOf(u); voiceLoad(V.k); if (u.saying) { sfx.hush(u.saying); u.saying = null; }
  VOICE.live = VOICE.live.filter((q) => q.end > performance.now() && q.u.saying); if (VOICE.live.length >= 3) { const o = VOICE.live.sort((a, b) => b.d - a.d)[0]; if (o.d < dist) return; sfx.hush(o.u.saying); o.u.saying = null; }
  let key = V.k, t = VOICE.idx && VOICE.idx.voices[key] && VOICE.idx.voices[key][text]; if (!t && VOICE.idx && key === 'cop') { key = 'm1'; voiceLoad(key); t = VOICE.idx.voices.m1 && VOICE.idx.voices.m1[text]; }
  const secs = t ? t[1] / V.rate : 0.6 + text.length * 0.055; if (u.model && u.model.folk) u.model.folk.talk = secs;
  if (t && VOICE.buf[key]) u.saying = sfx.clip(VOICE.buf[key], t[0], t[1], at.x, at.y + 1.6, at.z, { rate: V.rate, mega, muffle: car && !mega, vol: mega ? 1.5 : /!/.test(text) ? 1.25 : 0.9 });
  VOICE.live.push({ u, end: performance.now() + secs * 1000, d: dist });
  if (VOICE.subs && dist < 40) { subsEl.textContent = text; subsEl.hidden = false; VOICE.subT = performance.now() + Math.max(1600, secs * 1000 + 500); }
}
// once a frame: a voice stays with whoever it belongs to, and stops if they do; strangers have things to say to each other
function updateTalk(d) {
  const now = performance.now(); if (VOICE.subT && now > VOICE.subT) { VOICE.subT = 0; subsEl.hidden = true; }
  for (const q of VOICE.live) { const u = q.u; if (!u.saying || now > q.end) continue; if (!u.on || u.dead) { sfx.hush(u.saying); u.saying = null; } else sfx.clipAt(u.saying, u.g.position.x, u.g.position.y + 1.6, u.g.position.z); }
  if (!VOICE.idx || (VOICE.chatT -= d) > 0) return; VOICE.chatT = 5 + Math.random() * 8; const talking = VOICE.live.some((q) => q.end > now); if (talking || heat > 0.5) return;
  if (FOOT.store) {
    const c = ROOM.people.filter((p) => !p.dead && !p.cower && !p.kid && !p.shootBack && Math.hypot(p.x - FOOT.x, p.z - FOOT.z) < 6); if (!c.length || ROOM.alarm || ROOM.called > 0) return;
    const p = c[Math.floor(Math.random() * c.length)], staff = p.role === 'cashier'; if (ROOM.kind === 'home' || p.role === 'guard') return; say(p, pick(Math.random, staff ? VOICE.idx.shop : VOICE.idx.chat), false); return;
  }
  const x = FOOT.on ? FOOT.x : S.x, z = FOOT.on ? FOOT.z : S.z; if (!FOOT.on && S.v > 7) return;
  const near = peds.filter((p) => p.on && !p.dead && !p.flee && !p.fight && !p.calling && !p.kid && Math.hypot(p.x - x, p.z - z) < 11); if (near.length) say(near[Math.floor(Math.random() * near.length)], pick(Math.random, VOICE.idx.chat), false);
}
// the person at the counter greets you
function greet() { VOICE.chatT = 5; setTimeout(() => { const p = FOOT.store && ROOM.people.find((q) => q.role === 'cashier' && !q.dead && !q.cower); if (p && VOICE.idx) say(p, pick(Math.random, VOICE.idx.shop.slice(0, 3)), false); }, 1300); }
