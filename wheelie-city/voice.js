'use strict';
// Wheelie City — people talk, and each in their own way. Everyone is some kind of person (a grump, a gossip, a nervous
// wreck, somebody's grandmother...: tools/voice_people.py), with a voice, a pace and lines of their own. The rest of the
// game only says what the moment calls for ("Watch it!"); what comes out is how this person would put it. Lines are
// recorded (tools/build_voices.py) and played from where they stand: quieter with distance, to your left or right,
// through a loudspeaker from a police car. Their mouths move with it (folk.js). Subtitles are off unless you turn them on.
const VOICE = { idx: null, raw: {}, cut: new Map(), want: {}, live: [], n: 0, last: [], chatT: 6, talk: null, subs: store.get('wc-subs', 'off') === 'on' };
const subsEl = document.createElement('div'); subsEl.id = 'subs'; subsEl.hidden = true; (document.querySelector('#stage') || document.body).append(subsEl);
{ const s = document.querySelector('#subsSel'); if (s) { s.value = VOICE.subs ? 'on' : 'off'; s.addEventListener('change', () => { VOICE.subs = s.value === 'on'; store.set('wc-subs', s.value); }); } }
const VOICE_V = 3;
function voiceLoad(k) {
  if (!VOICE.want.idx) VOICE.want.idx = fetch(`wheelie-city/assets/voice/voices.json?v=${VOICE_V}`).then((r) => (r.ok ? r.json() : null)).then((j) => { VOICE.idx = j; }).catch(() => {});
  if (!k || VOICE.want[k]) return VOICE.want[k] || VOICE.want.idx;
  return (VOICE.want[k] = fetch(`wheelie-city/assets/voice/${k}.mp3?v=${VOICE_V}`).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((a) => { VOICE.raw[k] = a; }).catch(() => { delete VOICE.want[k]; }));
}
// One line, unpacked on its own. The files are made of equal frames, 24 ms and 144 bytes each, so a line can be cut out of
// the middle: a whole voice unpacked would be 60 MB. (The encoder puts 1105 samples of silence in front.)
async function voiceCut(k, text) {
  const id = k + '|' + text, hit = VOICE.cut.get(id); if (hit) { VOICE.cut.delete(id); VOICE.cut.set(id, hit); return hit; }
  await voiceLoad(k); const a = VOICE.raw[k], c = VOICE.idx && VOICE.idx.who[k].cut[text]; if (!a || !c) return null;
  const F = 0.024, lead = 1105 / 24000, f0 = Math.max(0, Math.floor(c[0] / F) - 1), f1 = Math.ceil((c[0] + c[1] + lead) / F) + 2, b = await sfx.decode(a.slice(f0 * 144, f1 * 144)); if (!b) return null;
  const q = { b, at: Math.max(0, c[0] + lead - f0 * F), len: c[1] }; VOICE.cut.set(id, q); if (VOICE.cut.size > 48) VOICE.cut.delete(VOICE.cut.keys().next().value); return q;
}
const _vcP = new THREE.Vector3();
// who somebody is: it goes with them for as long as they're around. Some kinds are commoner in some cities
function voiceOf(u) {
  if (u.voice) return u.voice; if (!VOICE.idx) return null;
  const m = u.model, H = m && m.folk && m.folk.W && m.folk.W.H, cop = u.isCop || (u.kind && u.kind !== 'car' && u.chasing !== undefined), W = VOICE.idx.who;
  const f = H ? H.sex === 'f' : m && m.kind ? m.kind === 'female' : Math.random() < (cop ? 0.35 : 0.45); let k = cop ? (f ? 'copf' : 'cop') : 'kid';
  if (!cop && !(m && m.kid)) { const all = Object.keys(W).map((q) => [q, W[q].sex === (f ? 'f' : 'm') ? W[q].where[cityKey] ?? W[q].where._ ?? 0 : 0]).filter((q) => q[1] > 0 && !(u.mate && u.mate.voice && u.mate.voice.k === q[0])); let r = Math.random() * all.reduce((s, q) => s + q[1], 0); k = all[0][0]; for (const q of all) { r -= q[1]; if (r <= 0) { k = q[0]; break; } } }
  return (u.voice = { k, rate: W[k].rate * (0.97 + Math.random() * 0.06), said: [] });
}
// one of their own lines for this kind of moment, not one they've just used
function voiceOwn(V, mood) {
  const L = VOICE.idx.who[V.k].say[mood]; if (!L) return null; const c = L.filter((t) => !V.said.includes(t) && !VOICE.last.includes(t)), t = pick(Math.random, c.length ? c : L);
  V.said.push(t); if (V.said.length > 6) V.said.shift(); VOICE.last.push(t); if (VOICE.last.length > 14) VOICE.last.shift(); return t;
}
const voiceMood = (u, mood) => { const V = voiceOf(u), t = V && voiceOwn(V, mood); if (t) say(u, t, false); return t ? VOICE.idx.who[V.k].cut[t][1] / V.rate : 0; };
// (honk: from inside a car, so it's muffled; riders, u.bot, shout over their engines)
function say(u, text, honk) {
  if (!u || !text) return; const at = u.g && u.g.position, car = !u.model && u.v !== undefined && !u.bot; if (!at) return; if (!VOICE.idx) voiceLoad();
  _vcP.set(at.x, at.y + 1.6, at.z); const dist = _vcP.distanceTo(camera.position), mega = car && (u.chasing || u.after) && u.kind !== 'car'; if (dist > (mega ? 170 : 55)) return;
  if (u.saying) { sfx.hush(u.saying); u.saying = null; } const now = performance.now();
  VOICE.live = VOICE.live.filter((q) => q.end > now && q.u !== u); if (VOICE.live.length >= 3) { const o = VOICE.live.sort((a, b) => b.d - a.d)[0]; if (o.d < dist) return; if (o.u.saying) sfx.hush(o.u.saying); o.u.saying = null; o.u.sayN = 0; }
  const V = voiceOf(u), mood = V && !u.bot && VOICE.idx.moods[text]; if (mood) text = voiceOwn(V, mood) || text;
  const t = V && VOICE.idx.who[V.k].cut[text], loud = /!/.test(text), rate = V ? V.rate * (loud ? 1.03 : 1) : 1, secs = t ? t[1] / rate : 0.6 + text.length * 0.055; if (u.model && u.model.folk) u.model.folk.talk = secs;
  const n = (u.sayN = ++VOICE.n); VOICE.live.push({ u, end: now + secs * 1000 + 150, d: dist });
  if (t) voiceCut(V.k, text).then((q) => { if (!q || u.sayN !== n || performance.now() - now > 1500 || u.dead) return; const p = u.g.position; u.saying = sfx.clip(q.b, q.at, q.len, p.x, p.y + 1.6, p.z, { rate, mega, muffle: car && !mega, vol: mega ? 1.5 : u.bot ? 2.2 : loud ? 1.25 : 1 }); }).catch(() => {});
  if (VOICE.subs && dist < 40) { subsEl.textContent = text; subsEl.hidden = false; VOICE.subT = now + Math.max(1600, secs * 1000 + 500); }
}
// once a frame: a voice stays with whoever it belongs to, and stops if they do; strangers have things to say to each other
function updateTalk(d) {
  const now = performance.now(); if (!VOICE.want.idx) voiceLoad(); if (VOICE.subT && now > VOICE.subT) { VOICE.subT = 0; subsEl.hidden = true; }
  for (const q of VOICE.live) { const u = q.u; if (!u.saying || now > q.end) continue; if (!u.on || u.dead) { sfx.hush(u.saying); u.saying = null; } else sfx.clipAt(u.saying, u.g.position.x, u.g.position.y + 1.6, u.g.position.z); }
  const quiet = (p) => p.on !== false && !p.dead && !p.flee && !p.fight && !p.calling && !p.cower && !p.shootBack;
  // an answer, and sometimes the next thing they were going to say
  if (VOICE.talk && now > VOICE.talk.at) { const t = VOICE.talk, p = t.who[t.i % 2], o = t.who[(t.i + 1) % 2]; VOICE.talk = null; if (heat <= 0.5 && quiet(p) && quiet(o) && Math.hypot(p.x - o.x, p.z - o.z) < 6) { const s = voiceMood(p, t.i % 2 ? 'reply' : 'chat'); VOICE.chatT = Math.max(VOICE.chatT, s + 4); if (s && t.i < 3 && Math.random() < (t.i % 2 ? 0.6 : 0.9)) VOICE.talk = { who: t.who, i: t.i + 1, at: now + s * 1000 + 250 + Math.random() * 500 }; } }
  // (fetch the voices of whoever is near before they need them, one kind of person at a time)
  if (VOICE.idx && !VOICE.busy && (VOICE.nearT = (VOICE.nearT || 0) - d) < 0) { VOICE.nearT = 0.7; const X = FOOT.on ? FOOT.x : S.x, Z = FOOT.on ? FOOT.z : S.z; for (const p of FOOT.store ? ROOM.people : peds) { if (p.on === false || Math.hypot(p.x - X, p.z - Z) > 30) continue; const V = voiceOf(p); if (VOICE.want[V.k]) continue; VOICE.busy = true; voiceLoad(V.k).finally(() => { VOICE.busy = false; }); break; } }
  if (!VOICE.idx || (VOICE.chatT -= d) > 0) return; VOICE.chatT = 4 + Math.random() * 7; if (VOICE.talk || VOICE.live.some((q) => q.end > now) || heat > 0.5) return;
  const start = (p, all) => { const s = voiceMood(p, 'chat'), o = p.mate && quiet(p.mate) && !p.mate.kid ? p.mate : all.find((q) => q !== p && !q.kid && q.role !== 'cashier' && Math.hypot(q.x - p.x, q.z - p.z) < 3.2); if (s && o) VOICE.talk = { who: [p, o], i: 1, at: now + s * 1000 + 200 + Math.random() * 400 }; };
  if (FOOT.store) {
    const c = ROOM.people.filter((p) => quiet(p) && !p.kid && Math.hypot(p.x - FOOT.x, p.z - FOOT.z) < 6); if (!c.length || ROOM.alarm || ROOM.called > 0) return;
    const p = c[Math.floor(Math.random() * c.length)]; if (ROOM.kind === 'home' || p.role === 'guard') return; if (p.role === 'cashier') voiceMood(p, 'greet'); else start(p, c); return;
  }
  const x = FOOT.on ? FOOT.x : S.x, z = FOOT.on ? FOOT.z : S.z; if (!FOOT.on && S.v > 7) return;
  const near = peds.filter((p) => p.on && quiet(p) && Math.hypot(p.x - x, p.z - z) < 11); if (near.length) start(near[Math.floor(Math.random() * near.length)], near);
}
// the person at the counter greets you
function greet() { VOICE.chatT = 5; setTimeout(() => { const p = FOOT.store && ROOM.people.find((q) => q.role === 'cashier' && !q.dead && !q.cower); if (p && VOICE.idx) voiceMood(p, 'greet'); }, 1300); }
