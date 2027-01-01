'use strict';
// Wheelie City — playing online. Off until you press Go online (O, the phone, or the start menu).
//
// There's no game server. Players' browsers talk straight to each other (WebRTC, encrypted), found through public relays
// (Nostr) that only ever see scrambled topic names; see lib/trystero.js.
//   Counting   everyone online tells the relays which city they're in every 20 s: that's how the cities get their numbers
//   Streets    each city is split into streets of up to 8 players, who see each other ride
//   Friends    by friend code (made up on your computer, no account). Requests, invites and "online now" go through the
//              relays, locked with the code
//   Party      up to 4, by invite or party code, across any city: see each other on the map, teleport to each other,
//              and take jobs that need two
// Everyone's own traffic, police and people stay their own; what's shared is the players. Nobody can hurt anybody.
// Everything that arrives is checked before it's used: names are plain text, looks and models only from known lists.

const NET = {
  on: false, busy: false, lib: null, me: null, street: null, streetKey: '', party: null, friends: store.get('wc-friends', []), blocked: new Set(), seen: new Map(), online: new Map(), asks: [],
  players: new Map(), tick: 0, lastPing: 0, lastPub: 0, see: store.get('wc-net-see', 'all'), relays: [], subs: new Map(), did: new Set(), pubs: 0, err: '',
};
const NET_RELAYS = ['wss://nos.lol', 'wss://purplerelay.com', 'wss://relay.mostro.network', 'wss://nostr-01.yakihonne.com', 'wss://nostr.sathoarder.com', 'wss://nostr-relay.corb.net'];
const NET_STREET = 8, NET_PARTY = 4, NET_TTL = 70000, NET_APP = 'wc-1';
const NET_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const netCode = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => NET_ABC[b & 31]).join('');
const netNice = (c) => c.replace(/(.{5})(?=.)/g, '$1-'), netTidy = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
// names: letters, digits and spaces only; a few words aren't allowed
const NET_BAD = /fuck|shit|cunt|nigg|fag|rape|nazi|hitler|bitch|whore|slut|porn|dick|cock|penis|pussy|kkk/i;
const NET_NAMES = [['Fast', 'Lucky', 'Quiet', 'Rusty', 'Golden', 'Midnight', 'Dusty', 'Lazy', 'Wild', 'Smooth', 'Salty', 'Neon'], ['Fox', 'Otter', 'Hawk', 'Coyote', 'Badger', 'Heron', 'Moose', 'Lynx', 'Raven', 'Gecko', 'Bison', 'Marlin']];
const netRandomName = () => NET_NAMES.map((l) => l[Math.floor(Math.random() * l.length)]).join(' ') + ' ' + (10 + Math.floor(Math.random() * 90));
function netName(s) { s = String(s == null ? '' : s).normalize('NFKC').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 18); const flat = s.toLowerCase().replace(/ /g, '').replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's'); return s.length < 2 || NET_BAD.test(flat) ? 'Rider' : s; }
NET.me = Object.assign({ name: netRandomName(), code: netCode(10) }, store.get('wc-net-me', {})); NET.me.name = netName(NET.me.name); if (netTidy(NET.me.code).length !== 10) NET.me.code = netCode(10); store.set('wc-net-me', NET.me);
const netCities = () => Object.keys(CITIES), netPartySize = () => (NET.party ? NET.party.members.size + 1 : 0);
const netHere = () => (state === 'play' || state === 'pause' || state === 'over' ? cityKey : '');

// ---------------------------------------------------------------- the relays: small messages to whoever listens to a topic
const _netKeys = new Map(), _netHash = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(NET_APP + '/' + s))), (b) => b.toString(16).padStart(2, '0')).join('');
async function netKey(secret) { let k = _netKeys.get(secret); if (!k) { k = crypto.subtle.digest('SHA-256', new TextEncoder().encode(NET_APP + '/key/' + secret)).then((b) => crypto.subtle.importKey('raw', b, 'AES-GCM', false, ['encrypt', 'decrypt'])); _netKeys.set(secret, k); } return k; }
async function netLock(secret, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)), b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await netKey(secret), new TextEncoder().encode(JSON.stringify(obj)))); return btoa(String.fromCharCode(...iv, ...b)); }
async function netUnlock(secret, s) { const a = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, await netKey(secret), a.slice(12)))); }
function netRelayOpen(url) {
  const R = { url, ws: null, wait: 2000, dead: false };
  const go = () => {
    if (R.dead) return; let ws; try { ws = R.ws = new WebSocket(url); } catch { return; }
    ws.onopen = () => { R.wait = 2000; for (const [topic] of NET.subs) netAsk(R, topic); };
    ws.onmessage = (m) => { if (typeof m.data !== 'string' || m.data.length > 6000) return; let d; try { d = JSON.parse(m.data); } catch { return; } if (d[0] !== 'EVENT' || !d[2] || typeof d[2].content !== 'string' || NET.did.has(d[2].id)) return; NET.did.add(d[2].id); if (NET.did.size > 3000) NET.did = new Set([...NET.did].slice(1500)); const tag = (d[2].tags || []).find((t) => t[0] === 'x'), f = tag && NET.subs.get(tag[1]); if (f) f(d[2].content); };
    ws.onclose = () => { if (!R.dead) setTimeout(go, R.wait = Math.min(60000, R.wait * 2)); };
  };
  go(); return R;
}
function netAsk(R, topic) { if (!R.ws || R.ws.readyState !== 1) return; const q = JSON.parse(NET.lib.subscribe('w' + topic.slice(0, 20), topic)); delete q[2].since; q[2].limit = 0; R.ws.send(JSON.stringify(q)); }
async function netListen(name, f) { const topic = (await _netHash(name)).slice(0, 40); if (!NET.on && !NET.busy) return; NET.subs.set(topic, f); for (const R of NET.relays) netAsk(R, topic); }
async function netSay(name, content) { const topic = (await _netHash(name)).slice(0, 40), e = await NET.lib.createEvent(topic, content); NET.pubs++; for (const R of NET.relays) if (R.ws && R.ws.readyState === 1) R.ws.send(e); }

// ---------------------------------------------------------------- on and off
function netLoad() { return NET.lib ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'wheelie-city/lib/trystero.js?v=1'; s.onload = () => { NET.lib = window.WCNet; NET.lib ? ok() : no(new Error('library')); }; s.onerror = () => no(new Error('library')); document.head.appendChild(s); }); }
async function netStart() {
  if (NET.on || NET.busy) return; NET.busy = true; NET.err = ''; netPanel();
  try {
    if (!('RTCPeerConnection' in window) || !(window.crypto && crypto.subtle)) throw new Error('This browser can\'t play online (it needs WebRTC and a secure page).');
    await netLoad(); NET.id = NET.lib.selfId; NET.fp = (await _netHash(`fp/${NET.me.code}/${NET.id}`)).slice(0, 24);
    NET.relays = (window.WC_RELAYS || NET_RELAYS).map(netRelayOpen);
    await netListen('count', netCounted); await netListen('in/' + NET.me.code, netInbox); for (const f of NET.friends) await netListen('fr/' + f.code, (c) => netFriendSeen(f.code, c));
    for (let i = 0; i < 40 && !NET.relays.some((r) => r.ws && r.ws.readyState === 1); i++) await new Promise((r) => setTimeout(r, 200));
    if (!NET.relays.some((r) => r.ws && r.ws.readyState === 1)) throw new Error('Couldn\'t reach the relays. Check your connection.');
    NET.on = true; NET.busy = false; store.set('wc-net-on', true); netPublish(true); NET.streetAt = performance.now() + 2600; popup('You\'re online', 'good'); if (NET.after) { const f = NET.after; NET.after = null; f(); }
  } catch (e) { NET.busy = false; netStop(); NET.err = e.message === 'library' ? 'The online files didn\'t load.' : e.message; }
  netPanel(); netCardCounts();
}
function netStop() {
  partyLeave(true); streetLeave(); for (const R of NET.relays) { R.dead = true; try { R.ws && R.ws.close(); } catch { /* gone already */ } }
  NET.relays = []; NET.subs.clear(); NET.seen.clear(); NET.online.clear(); NET.asks.length = 0; NET.on = NET.busy = false; for (const p of [...NET.players.values()]) netDrop(p); netPanel(); netCardCounts();
}
// who I am and where, for the counts and for friends
function netPublish(ask) {
  if (!NET.on) return; NET.lastPub = performance.now(); const c = netHere();
  netSay('count', JSON.stringify({ i: NET.id, c, r: NET.streetNo || 0, n: NET.street ? NET.players.size + 1 : 0, q: ask ? 1 : 0 })); netLock(NET.me.code, { n: NET.me.name, c, p: netPartySize() }).then((s) => netSay('fr/' + NET.me.code, s));
}
function netCounted(s) {
  let d; try { d = JSON.parse(s); } catch { return; } if (!d || typeof d.i !== 'string' || d.i.length > 40 || d.i === NET.id) return; const c = netCities().includes(d.c) ? d.c : '';
  if (NET.seen.size > 5000) return; NET.seen.set(d.i, { c, r: clamp(d.r | 0, 0, 500), t: performance.now() });
  // somebody's just come on: let them know you're here (not all at once, and not everybody if there are hundreds)
  if (d.q && performance.now() - NET.lastPub > 3000 && Math.random() < 25 / Math.max(25, NET.seen.size)) { NET.lastPub = performance.now(); setTimeout(() => netPublish(false), Math.random() * 1500); }
  netCardCounts();
}
function netCount(city) { let n = NET.on && netHere() === city ? 1 : 0; const now = performance.now(); for (const [k, v] of NET.seen) { if (now - v.t > NET_TTL) NET.seen.delete(k); else if (v.c === city) n++; } return n; }
function netCardCounts() {
  document.querySelectorAll('#cityCards .card').forEach((b, i) => { let e = b.querySelector('.net-n'); if (!e) { e = document.createElement('div'); e.className = 'net-n'; b.appendChild(e); } const k = netCities()[i], n = NET.on ? netCount(k) : 0; e.textContent = NET.on ? (n === 1 ? '1 player online' : n + ' players online') : ''; e.hidden = !NET.on; });
  for (const e of document.querySelectorAll('[data-net-city]')) e.textContent = netCount(e.dataset.netCity);
}

// ---------------------------------------------------------------- rooms: the street you're on, and your party
function netRoom(name, secret) { return NET.lib.joinRoom({ appId: NET_APP, password: 'wc' + secret, relayConfig: { urls: window.WC_RELAYS || NET_RELAYS.slice(0, 5) } }, name); }
function netWire(room, where) {
  const L = { room, where, meta: room.makeAction('who'), st: room.makeAction('st'), ask: room.makeAction('ask'), ids: new Set() };
  const mine = () => netMeta();
  room.onPeerJoin = (id) => { if (NET.blocked.has(id)) return; L.ids.add(id); L.meta.send(mine(), { target: id }).catch(() => {}); };
  room.onPeerLeave = (id) => { L.ids.delete(id); if (where === 'party') partyGone(id); const p = NET.players.get(id); if (p) { p.in.delete(where); if (!p.in.size) netDrop(p); } };
  L.meta.onMessage = (d, { peerId }) => { if (!NET.blocked.has(peerId)) netWho(peerId, d, where); };
  L.st.onMessage = (d, { peerId }) => { const p = NET.players.get(peerId); if (p) netState(p, d); };
  L.ask.onMessage = (d, { peerId }) => { if (!NET.blocked.has(peerId)) netAsked(peerId, d, where); };
  return L;
}
// the fullest street with room on it, or a new one
function streetJoin(key) {
  streetLeave(); if (!NET.on || NET.see !== 'all') { NET.streetKey = key; return; }
  const n = new Map(), now = performance.now(); for (const v of NET.seen.values()) if (v.c === key && v.r && now - v.t < NET_TTL) n.set(v.r, (n.get(v.r) || 0) + 1);
  let best = 0, bn = -1; for (const [r, c] of n) if (c < NET_STREET && (c > bn || (c === bn && r < best))) { best = r; bn = c; } if (!best) { best = 1; while (n.has(best)) best++; }
  NET.streetKey = key; NET.streetNo = best; NET.street = netWire(netRoom(`st/${key}/${best}`, 'st'), 'street'); netPublish(false);
}
function streetLeave() { const L = NET.street; NET.street = null; NET.streetKey = ''; NET.streetNo = 0; if (!L) return; L.room.leave(); for (const p of [...NET.players.values()]) { p.in.delete('street'); if (!p.in.size) netDrop(p); } }
const netLinks = () => [NET.street, NET.party && NET.party.link].filter(Boolean);
function netTell(id, d) { const L = netLinks().reverse().find((l) => l.ids.has(id));          // (the party's own line first: jobs only count on that)
  if (L) L.ask.send(d, { target: id }).catch(() => {}); return !!L; }

// what you look like, and what you're in
function netMeta() {
  const car = FOOT.car && FOOT.car.g.userData.car, a = FOOT.air;
  return { n: NET.me.name, bike: bikeKey, rl: { ...riderLook, fit: cleanFit(bikeKey, modsOf(bikeKey)) }, lk: { ...LOOK }, car: car ? { m: car.model, c: tuneHex(car.a), t: FOOT.car.tune || {} } : null, air: a ? { k: a.fighter ? 'fighter' : a.jet ? 'jet' : a.kind } : null, in: FOOT.pass ? FOOT.pass.id : '', seat: FOOT.pass ? FOOT.pass.seat : 0, fp: NET.fp || '', fight: NET.fight };
}
const _netCol = (v, d) => (typeof v === 'string' && (/^#[0-9a-f]{6}$/i.test(v) || v === 'bike' || v === 'stock') ? v : d);
function netClean(d) {
  d = d && typeof d === 'object' ? d : {}; const rl = {}, lk = {}, a = d.rl || {}, b = d.lk || {};
  for (const k of ['helmet', 'jersey', 'pants', 'gloves', 'skin', 'bike']) rl[k] = _netCol(a[k], k === 'bike' ? 'stock' : k === 'helmet' || k === 'gloves' ? 'bike' : '#50555c'); for (const k of ['jersey', 'pants', 'skin']) if (rl[k][0] !== '#') rl[k] = '#50555c';
  for (const k of ['hairCol', 'topCol', 'legsCol', 'shoes']) { lk[k] = _netCol(b[k], LOOK_DEFAULT[k]); if (lk[k][0] !== '#') lk[k] = LOOK_DEFAULT[k]; }
  lk.sex = b.sex === 'female' ? 'female' : 'male'; lk.tone = clamp(b.tone | 0, 0, SKIN_SWATCH.length - 1); lk.beard = !!b.beard; lk.hair = Object.hasOwn(HAIR_NAMES, b.hair) ? b.hair : 'none'; lk.top = b.top === 'tee' ? 'tee' : 'long'; lk.legs = b.legs === 'shorts' ? 'shorts' : 'trousers';
  const bike = typeof d.bike === 'string' && Object.hasOwn(BIKES, d.bike) && d.bike !== 'police' ? d.bike : Object.keys(BIKES)[0]; rl.fit = cleanFit(bike, a.fit);          // (always there, or their bike would be drawn with your parts on)
  const cars = CARS.ok ? CARS.H.models : null, car = d.car && typeof d.car.m === 'string' && (!cars || Object.hasOwn(cars, d.car.m)) ? { m: d.car.m, c: _netCol(d.car.c, '#8a8f96'), t: tuneClean(d.car.t) } : null, air = d.air && ['fighter', 'jet', 'plane', 'heli'].includes(d.air.k) ? { k: d.air.k } : null;
  return { n: netName(d.n), bike, rl, lk, car, air, in: typeof d.in === 'string' && d.in.length < 40 ? d.in : '', seat: clamp(d.seat | 0, 0, 2), fp: typeof d.fp === 'string' && d.fp.length === 24 ? d.fp : '', fight: d.fight === 'party' || d.fight === 'off' ? d.fight : 'all' };
}
function netWho(id, d, where) {
  const m = netClean(d); let p = NET.players.get(id); if (!p && NET.players.size > 14) return;
  if (!p) { p = { id, in: new Set(), buf: [], city: '', mode: 5, seq: -1, shown: '' }; NET.players.set(id, p); if (where === 'street') popup(`${m.n} is riding nearby`, 'place'); }
  p.in.add(where); const look = JSON.stringify([m.bike, m.rl, m.lk]), ride = JSON.stringify([m.car, m.air]); if (p.look !== look) { netUnbuild(p); p.look = look; } else if (p.ride !== ride) netUnbuild(p, 'ride'); p.ride = ride; if (p.meta && p.meta.n !== m.n && p.tag) netTag(p, true); const fp = p.meta && p.meta.fp; p.meta = m; if (fp !== m.fp) netKin(p);
  if (where === 'party' && NET.party) { const L = NET.party; if (!L.members.has(id)) { if (L.members.size >= NET_PARTY - 1) { netTell(id, { t: 'full' }); return; } L.members.set(id, { n: m.n }); popup(`${m.n} joined your party`, 'good'); sfx.tap && sfx.tap(); netPublish(false); } else L.members.get(id).n = m.n; }
  loadBike(m.bike); netPanel();
}
// (nothing more comes from them, and nothing more goes to them, for as long as they're on)
function netBlock(p) { NET.blocked.add(p.id); NET.asks = NET.asks.filter((q) => q.from !== p.id); for (const l of netLinks()) l.ids.delete(p.id); if (NET.party && NET.party.members.has(p.id)) partyLeave(); netDrop(p); }
function netDrop(p) { netUnbuild(p); NET.players.delete(p.id); netPanel(); }

// ---------------------------------------------------------------- where everybody is, twelve times a second
// mode: 0 riding, 1 on foot, 2 in a car, 3 flying, 4 come off, 5 not to be seen (menu, on a train), 6 in another player's
// car, 7 indoors (x and z are in the room; which room it is, and where its street door is, go along)
let _netClips = null; const netClips = () => _netClips || (_netClips = !PEOPLE.ready ? null : [...new Set(FOLK.ok ? FOLK.moves.H.clips.map((c) => c.name) : Object.keys(PEOPLE.clips))].sort());
// a number for the room you're in: the same building, floor and unit give the same one on every computer
function netRoomNo() { const s = FOOT.store, k = [s.bi, s.b && s.b.unit ? s.b.unit.key : '', s.type, s.name, ROOM.kind, ROOM.lv].join('|'); if (NET.roomK !== k) { NET.roomK = k; let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); NET.roomN = 1 + ((h >>> 0) % 16000000); } return NET.roomN; }
function netPack() {
  const F = FOOT, a = new Float32Array(32), V = S.vis || {}; let mode = 0, x = S.x, y = S.y || 0, z = S.z, yaw = S.psi, v = S.v;
  if (state === 'menu' || state === 'travel' || state === 'wardrobe' || S.riding || WALK.on) mode = 5;
  else if (F.on && F.store) { mode = 7; ({ x, z, yaw } = F); v = F.back ? -F.v : F.v; y = F.ry || 0; }
  else if (F.on && F.pass) { mode = 6; v = F.pass.u ? F.pass.u.v : 0; }
  else if (F.on && F.air) { mode = 3; ({ x, y, z, yaw } = F.air); v = Math.hypot(F.air.vx || 0, F.air.vz || 0); }
  else if (F.on && F.car) { mode = 2; x = F.car.x; z = F.car.z; yaw = DRIVE.yaw; v = DRIVE.v; const o = F.car.vb; y = o && (o.air || o.Y - GH(x, z) > 0.4) ? Math.max(0, o.Y - GH(x, z)) : 0; }
  else if (F.on) { mode = 1; ({ x, z, yaw } = F); v = F.back ? -F.v : F.v; y = F.y || 0; }
  else if (S.crashed && S.cb) { mode = 4; x = S.cb.x; y = S.cb.y; z = S.cb.z; v = 0; }
  a[0] = NET.tick++; a[1] = mode; a[2] = x; a[3] = z; a[4] = y; a[5] = yaw; a[6] = v; a[30] = netCities().indexOf(cityKey); a[31] = performance.now() % 1e7;
  if (mode === 0) { a[7] = S.theta + (S.gp || 0); a[8] = S.roll || 0; a[9] = S.lean || 0; a[10] = S.thr || 0; a[11] = S.omega || 0; a[12] = S.nose || 0; a[13] = bikeAirborne() ? 1 : 0; a[14] = S.pitch || 0; a[15] = S.burnSpin || 0; a[16] = S.popCd || 0; a[17] = S.theta; TRICKS.forEach((t, i) => { a[18 + i] = V[t.key] || 0; }); const q = AIR_TRICKS.reduce((m, t, i) => ((V[t.key] || 0) > (V[AIR_TRICKS[m].key] || 0) ? i : m), 0); a[28] = q; a[29] = V[AIR_TRICKS[q].key] || 0; }
  if (mode === 1 || mode === 7) { const c = netClips(), f = F.fig; a[7] = c && f ? c.indexOf(f.cur) : -1; a[8] = F.aiming ? 1 : 0; a[9] = F.downT > 0 ? 1 : 0; a[10] = f && f.curA ? f.curA.timeScale : 1; a[11] = Object.keys(WEAPONS).indexOf(F.weapon); a[12] = (F.shots || 0) % 1000; a[13] = (F.actN || 0) % 1000; a[14] = F.camPitch || 0; }
  if (mode === 7) { a[15] = netRoomNo(); a[16] = F.store.door.x; a[17] = F.store.door.z; }
  if (mode === 2) a[7] = DRIVE.steer; if (mode === 3) { a[7] = F.air.pitch || 0; a[8] = F.air.roll || 0; a[9] = F.air.spin || 0; }
  if (mode === 4) { a[7] = S.cb.rx; a[8] = S.cb.ry; a[9] = S.cb.rz; const c = S.cr || S.cb; a[10] = c.x; a[11] = c.y; a[12] = c.z; a[13] = c.ry || 0; }
  return a;
}
function netState(p, d) {
  const a = d instanceof ArrayBuffer && d.byteLength === 128 ? new Float32Array(d) : ArrayBuffer.isView(d) && d.byteLength === 128 ? new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + 128)) : null; if (!a) return;
  for (let i = 0; i < 32; i++) if (!isFinite(a[i]) || Math.abs(a[i]) > 1e8) return; if (a[0] <= p.seq && p.seq - a[0] < 1000) return;
  p.seq = a[0]; p.mode = clamp(Math.round(a[1]), 0, 7); p.city = netCities()[a[30]] || ''; const now = performance.now(); p.at = now; p.x = a[p.mode === 7 ? 16 : 2]; p.z = a[p.mode === 7 ? 17 : 3];
  // their clock against ours: the quickest arrival so far is the truest; everything's shown a little behind, so it's smooth
  const off = now - a[31]; p.off = p.off === undefined || off < p.off || off - p.off > 1500 ? off : p.off + (off - p.off) * 0.004; a.t = a[31] + p.off;
  const last = p.buf[p.buf.length - 1]; if (last && (last[1] !== a[1] || (a[1] === 7 && last[15] !== a[15]) || Math.hypot(last[2] - a[2], last[3] - a[3]) > 40)) p.buf.length = 0; p.buf.push(a); if (p.buf.length > 14) p.buf.shift();
}
const _netA = new Float32Array(32), NET_TURNS = { 0: [5, 8, 14, 7], 1: [5], 2: [5], 3: [5, 8], 4: [7, 8, 9, 13], 7: [5] }, NET_WHOLE = [7, 8, 9, 11, 12, 13, 15];          // (turns go the short way round; numbers of things aren't blended)
function netAt(p, now) {          // where they are right now: between the last two reports, or a touch past the last
  const b = p.buf; if (!b.length) return null; const t = now - 130; let i = b.length - 1; while (i > 0 && b[i - 1].t > t) i--; const B = b[i], A = i > 0 ? b[i - 1] : B, k = A === B ? 0 : clamp((t - A.t) / Math.max(1, B.t - A.t), 0, 1.0), o = _netA, turn = NET_TURNS[B[1]] || [];
  for (let j = 0; j < 32; j++) o[j] = turn.includes(j) ? A[j] + wrapPi(B[j] - A[j]) * k : A[j] + (B[j] - A[j]) * k; if (B[1] === 1 || B[1] === 7) for (const j of NET_WHOLE) o[j] = B[j]; if (B[1] === 0 && B[28] !== A[28]) { o[28] = B[28]; o[29] = B[29]; } const past = clamp((t - B.t) / 1000, 0, 0.3); if (past && (B[1] < 4 || B[1] === 7)) { o[2] += Math.sin(o[5]) * o[6] * past; o[3] += Math.cos(o[5]) * o[6] * past; } o[1] = B[1]; return o;
}

// ---------------------------------------------------------------- drawing them
// Their rider is the same one you have, bike, moves, tricks and all: the game's own drawing code runs for a moment with
// their numbers in place of yours.
// (yours again exactly: anything only they had goes too, or you'd be left in, say, a police uniform)
const netBack = (o, was) => { for (const k of Object.keys(o)) if (!(k in was)) delete o[k]; Object.assign(o, was); };
function netAs(p, fn) {
  const keep = { rig, bikeKey, rl: { ...riderLook }, lk: { ...LOOK }, on: FOOT.on, park: FOOT.park };
  rig = p.rig || null; bikeKey = p.meta.bike; Object.assign(riderLook, p.meta.rl); Object.assign(LOOK, p.meta.lk); FOOT.on = false; FOOT.park = null;
  try { return fn(); } finally { rig = keep.rig; bikeKey = keep.bikeKey; netBack(riderLook, keep.rl); netBack(LOOK, keep.lk); FOOT.on = keep.on; FOOT.park = keep.park; }
}
const NET_S = ['x', 'z', 'y', 'psi', 'v', 'theta', 'gp', 'roll', 'lean', 'thr', 'omega', 'nose', 'pitch', 'burnSpin', 'popCd', 'vis', 'crashed', 'cb', 'cr', 'vb', 'surface', 'shiftT', 'pitchV'];
function netRide(p, a, dt) {
  if (!p.rig) { if (!BMODEL.got[BIKE_MODELS[p.meta.bike]] && performance.now() - (p.bikeAsk || (p.bikeAsk = performance.now())) < 6000) return; netAs(p, () => { buildBike(); p.rig = rig; }); p.rig.root.userData.net = 1; }
  if (!p.rig.model && PEOPLE.ready) netAs(p, () => attachRiderModel(p.rig));
  const keep = {}; for (const k of NET_S) keep[k] = S[k]; const vis = p.vis || (p.vis = freshVis()); TRICKS.forEach((t, i) => { vis[t.key] = clamp(a[18 + i], 0, 1); }); AIR_TRICKS.forEach((t, i) => { vis[t.key] = Math.max(i === a[28] ? clamp(a[29], 0, 1) : 0, vis[t.key] - dt * 7, 0); });
  Object.assign(S, { x: a[2], z: a[3], y: a[4], psi: a[5], v: a[6], theta: a[17], gp: a[7] - a[17], roll: a[8], lean: a[9], thr: a[10], omega: a[11], nose: a[12], pitch: a[14], burnSpin: a[15], popCd: a[16], vis, crashed: false, cb: null, cr: null, vb: { air: a[13] > 0.5, airT: a[13], load: 1 }, surface: 'road', shiftT: 0, pitchV: 0 });
  try { netAs(p, () => { placeRig(dt); bikeEffects(p.rig, false); }); } finally { Object.assign(S, keep); }
}
function netUnbuild(p, what = 'all') {
  if (what === 'all') { if (p.rig) { scene.remove(p.rig.root); if (p.rig.ragdoll) scene.remove(p.rig.ragdoll); p.rig.root.traverse((o) => { if (o.geometry && !o.isSkinnedMesh) o.geometry.dispose(); }); p.rig = null; } if (p.fig) { scene.remove(p.fig.g); p.fig.mixer.stopAllAction(); p.fig = null; } if (p.tag) { scene.remove(p.tag); p.tag.material.map.dispose(); p.tag.material.dispose(); p.tag = null; } }
  if (p.car) { scene.remove(p.car.g); const i = units.indexOf(p.car); if (i >= 0) units.splice(i, 1); p.car = null; } if (p.air) { dropModel(p.air); p.air = null; }
}
function netWalk(p, a, dt, clip) {
  if (!p.fig) { if (!PEOPLE.ready) return; const b = makeFigure(p.meta.lk); if (!b) return; p.fig = armFigure(b); p.fig.g.userData.net = 1; }
  const f = p.fig; f.g.position.set(a[2], a[4], a[3]); f.g.rotation.y = a[5]; const c = netClips(), name = clip || (c && c[Math.round(a[7])]) || 'Idle_Loop', act = clip ? 0 : a[13]; tuckFig(f, null);
  // (the same punch again is a new punch; steps keep time with how fast they're going)
  if (f.act !== act) { if (f.act !== undefined && /Punch|Sword|Shoot|Interact/.test(name)) f.cur = null; f.act = act; } personPlay(f, name, /Punch|Sword|Shoot|Hit/.test(name) ? 0.08 : 0.2, clip ? 1 : clamp(a[10] || 1, -3, 3)); f.mixer.update(dt);
  const w = clip ? 'fists' : Object.keys(WEAPONS)[a[11]] || 'fists', gm = isGun(w) ? WEAPONS[w].model : ''; for (const [k, m] of Object.entries(f.guns)) m.visible = k === gm; f.knife.visible = w === 'knife'; if (f.hand && (gm || w === 'knife')) aimHeld(f.holder, f.hand, a[5], a[8] ? clamp(a[14], -0.5, 0.9) * 0.6 : gm ? 0.3 : 0.15);
  if (!clip && f.shots !== a[12]) { if (f.shots !== undefined && gm) { f.flashT = 0.07; if (Math.hypot(camera.position.x - a[2], camera.position.z - a[3]) < 90) sfx.gun && sfx.gun(); } f.shots = a[12]; } f.flashT = Math.max(0, (f.flashT || 0) - dt); f.flash.visible = f.flashT > 0;
}
function netCar(p, a) {
  if (p.car && !units.includes(p.car)) { scene.remove(p.car.g); p.car = null; }
  if (!p.car) { const m = p.meta.car || {}, b = buildCarModel('sedan', carPaint[0], CARS.ok && m.m ? { model: m.m, colour: m.c } : {}); scene.add(b.g); p.car = { g: b.g, body: b.body, T: b.T, kind: 'car', on: true, remote: true, keep: true, own: true, x: 0, z: 0, yaw: 0, v: 0, mode: 'free', e: -1, honkCd: 9, nearCd: 0, blockT: 0, chasing: false, bustT: 0, hitT: 0, rock: 0, who: p.id }; tuneUnit(p.car, m.t || {}, m.c); units.push(p.car); const cs = b.g.userData.car; if (cs) { const c = new THREE.Color(p.meta.lk.topCol).convertSRGBToLinear(); cs.shirt = [c.r, c.g, c.b, (cs.shirt || [])[3] || 0]; } }
  const u = p.car; u.on = true; u.x = a[2]; u.z = a[3]; u.yaw = a[5]; u.v = a[6]; u.hitT = 0; u.honkCd = 9; u.g.userData.tilt = a[4] < 0.2; u.g.position.set(a[2], 0.05 + a[4], a[3]); u.g.rotation.set(0, a[5], 0); u.g.visible = true;
}
function netFly(p, a, dt) {
  if (!p.air) { const k = (p.meta.air || { k: 'heli' }).k; p.air = { kind: k === 'heli' ? 'heli' : 'plane', jet: k === 'jet', fighter: k === 'fighter', x: a[2], y: a[4], z: a[3], yaw: a[5] }; airModel(p.air); }
  const r = p.air; r.g.position.set(a[2], a[4], a[3]); r.g.rotation.set(0, a[5], 0); if (r.body) r.body.rotation.set(-a[7], 0, a[8]); if (r.rotor) r.rotor.rotation.y += a[9] * dt * 42; if (r.tail) r.tail.rotation.x += a[9] * dt * 60; if (r.prop) r.prop.rotation.z += a[9] * dt * 60;
}
function netTag(p, redo) {
  if (p.tag && !redo) return p.tag; if (p.tag) { scene.remove(p.tag); p.tag.material.map.dispose(); p.tag.material.dispose(); }
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 72; const g = cv.getContext('2d'); g.font = '600 40px "Archivo", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = 'rgba(8,9,11,.75)'; g.lineJoin = 'round'; g.strokeText(p.meta.n, 192, 37); g.fillStyle = p.in.has('party') ? '#ffc37a' : '#ffffff'; g.fillText(p.meta.n, 192, 37);
  const t = new THREE.CanvasTexture(cv), s = p.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, depthTest: false, transparent: true, toneMapped: false, fog: false })); s.renderOrder = 20; p.tagFor = p.in.has('party'); scene.add(s); return s;
}
function netDraw(dt) {
  const now = FOOT.pass && NET.frameAt || performance.now(), playing = state === 'play' || state === 'pause', room = FOOT.on && FOOT.store ? netRoomNo() : 0; NET.frameAt = 0;
  for (const p of NET.players.values()) {
    const a = p.city === cityKey && p.mode !== 5 && playing && now - p.at < 15000 && (p.mode === 7) === !!room ? netAt(p, now) : null, d = a && room ? (Math.round(a[15]) === room ? 0 : 1e9) : a ? Math.hypot(a[2] - S.x, a[3] - S.z) : 1e9, m = a && d < 700 ? a[1] : 5;
    if (m === 0 || m === 4) { if (d < 350 || p.rig) { if (m === 0) netRide(p, a, dt); else if (p.rig) { const r = p.rig.root; r.position.set(a[2], a[4], a[3]); r.rotation.order = 'YXZ'; r.rotation.set(a[7], a[8], a[9]); } } }
    if (p.rig) { p.rig.root.visible = m === 0 || m === 4; p.rig.rider.visible = m === 0; }
    if (m === 7) a[4] += STORE_Y; if (m === 6) continue;          // (once the cars are where they go)
    if (m === 1 || m === 7) netWalk(p, a, dt); else if (m === 4) { const b = _netB; b.fill(0); b[2] = a[10]; b[3] = a[12]; b[4] = Math.max(0, a[11] - 0.4); b[5] = a[13]; netWalk(p, b, dt, 'Death01'); } if (p.fig) p.fig.g.visible = m === 1 || m === 4 || m === 7;
    if (m === 2) netCar(p, a); else if (p.car) { p.car.on = false; p.car.g.visible = false; } if (m === 3) netFly(p, a, dt); else if (p.air) p.air.g.visible = false; if (m === 3 && p.air) p.air.g.visible = true;
    if (m !== 5) { if (p.tag && p.tagFor !== p.in.has('party')) netTag(p, true); const s = netTag(p), D = Math.max(3, Math.hypot(camera.position.x - a[2], camera.position.z - a[3])), k = Math.max(1.35, 0.13 * Math.min(D, 260)); s.visible = D < (p.in.has('party') ? 700 : 120); s.scale.set(k, k * 0.1875, 1); s.position.set(a[2], a[4] + (m === 3 ? 4.5 : m === 2 ? 2.1 : 2.15) + k * 0.09, a[3]); } else if (p.tag) p.tag.visible = false;
  }
  // the ones in somebody's car: yours, or another player's
  for (const p of NET.players.values()) {
    if (p.mode !== 6) continue; const w = p.meta.in, q = NET.players.get(w), u = p.city !== cityKey || !playing || room ? null : w === NET.id ? FOOT.car : q && q.car; if (p.rig) p.rig.root.visible = false; if (p.car) { p.car.on = false; p.car.g.visible = false; } if (p.air) p.air.g.visible = false;
    const on = !!(u && u.on && u.g.visible && Math.hypot(u.x - S.x, u.z - S.z) < 400); if (on) passSit(p, u, p.meta.seat, dt); if (p.fig) p.fig.g.visible = on;
    if (on) { const s = netTag(p), D = Math.max(3, camera.position.distanceTo(u.g.position)), k = Math.max(1.35, 0.13 * Math.min(D, 260)); s.visible = D < 120; s.scale.set(k, k * 0.1875, 1); s.position.set(u.x, u.g.position.y + 2.1 + k * (w === NET.id ? 0.09 : 0.29) + p.meta.seat * k * 0.2, u.z); } else if (p.tag) p.tag.visible = false;
  }
  passFrame(dt, now);
}

// ---------------------------------------------------------------- riding along
// F by the car of someone in your party, or a friend: you get in, they drive. Two seats in a pickup or a sports car, four otherwise
const netAlly = (p) => p.in.has('party') || !!p.friend, carSeats = (u) => (/super|coupe|muscle|pickup|truck/.test(u.T.type || '') ? 1 : 3);
function passSeat(p) { const used = new Set([...NET.players.values()].filter((q) => q.mode === 6 && q.meta.in === p.id).map((q) => q.meta.seat)); for (let i = 0; i < carSeats(p.car); i++) if (!used.has(i)) return i; return -1; }
function rideWith() {
  if (!NET.on || !FOOT.on || FOOT.store || FOOT.roof || FOOT.car || FOOT.air || FOOT.pass) return null; let best = null, bd = 2.6;
  for (const p of NET.players.values()) { if (p.mode !== 2 || !p.car || !p.car.on || Math.abs(p.car.v) > 6 || !netAlly(p)) continue; const d = Math.hypot(p.car.x - FOOT.x, p.car.z - FOOT.z) - (p.car.T.L || 4.4) / 2 + 1; if (d < bd && passSeat(p) >= 0) { bd = d; best = { p, d: Math.max(0, d) }; } }
  return best;
}
function passIn({ p }) {
  const F = FOOT, seat = passSeat(p); if (seat < 0) return; F.pass = { id: p.id, seat, u: p.car, gone: 0 }; F.aiming = F.fire = F.fireHeld = false; F.vb = null; F.v = 0; F.busy = null; sfx.thump && sfx.thump(0.3); popup(`Riding with ${p.meta.n} · F to get out`, 'good'); camSnap = true;
}
// (force: the driver's gone, so out you go whatever the speed)
function passOut(why) {
  const F = FOOT, P = F.pass, u = P && P.u; if (!P) return; if (!why && u && Math.abs(u.v) > 6) { popup('Ask them to slow down first'); return; } F.pass = null; if (F.fig) tuckFig(F.fig, null);
  if (u) { const s = P.seat === 1 ? 1 : -1, lx = Math.cos(u.yaw), lz = -Math.sin(u.yaw), back = P.seat ? 0.9 : 0, X = (k) => u.x + lx * k - Math.sin(u.yaw) * back, Z = (k) => u.z + lz * k - Math.cos(u.yaw) * back, w = (u.T.W || 1.9) / 2 + 0.7, k = [s * w, -s * w].find((q) => !footBlocked(X(q), Z(q))) ?? s * w; F.x = X(k); F.z = Z(k); F.y = Math.max(0, u.g.position.y - 0.05); F.yaw = F.camYaw = u.yaw; }
  F.v = 0; F.fig.g.visible = true; personPlay(F.fig, 'Idle_Loop', 0.2); sfx.thump && sfx.thump(0.3); if (why) popup(why, ''); syncPlayerState(); camSnap = true;
}
// somebody in a passenger seat: 0 beside the driver, 1 behind the driver, 2 behind the other one
function seatAt(u, seat) { const m = u.g.userData.car && u.g.userData.car.M.sit, sx = m ? m[0] : 0.37, x = seat === 1 ? sx : -sx, z = (m ? m[2] : 0) - (seat ? 0.88 : 0), lx = Math.cos(u.yaw), lz = -Math.sin(u.yaw), fx = Math.sin(u.yaw), fz = Math.cos(u.yaw); return [u.x + lx * x + fx * z, u.g.position.y + (m ? m[1] - 0.03 : -0.45), u.z + lz * x + fz * z]; }
function passPose(f, u, dt) { personPlay(f, f.actions.Sitting_Idle_Loop ? 'Sitting_Idle_Loop' : 'Driving_Loop', 0.2); f.mixer.update(dt); tuckFig(f, u.g.userData.car); }
function passSit(p, u, seat, dt) {
  if (!p.fig) { const b = PEOPLE.ready && makeFigure(p.meta.lk); if (!b) return; p.fig = armFigure(b); p.fig.g.userData.net = 1; } const f = p.fig, [x, y, z] = seatAt(u, seat);
  for (const m of Object.values(f.guns)) m.visible = false; f.knife.visible = false; f.g.position.set(x, y, z); f.g.rotation.y = u.yaw; passPose(f, u, dt);
}
function passFrame(dt, now) {
  const F = FOOT, P = F.pass; if (!P) return; if (!F.on || F.store || !(state === 'play' || state === 'pause')) { F.pass = null; return; } const p = NET.players.get(P.id);
  if (!p || p.city !== cityKey) { passOut(p ? `${p.meta.n} left the city` : 'The driver went offline'); return; }
  if (p.mode !== 2 || !p.car || !p.car.on || now - p.at > 6000) { P.gone += dt; if (P.gone > (now - p.at > 6000 ? 0 : 0.5)) passOut(`${p.meta.n} got out`); return; } P.gone = 0; const u = P.u = p.car;
  // (two of you for the same seat: the one who comes second in the alphabet moves over)
  for (const q of NET.players.values()) if (q.mode === 6 && q.meta.in === P.id && q.meta.seat === P.seat && q.id < NET.id) { const s = passSeat(p); if (s < 0) { passOut('No seat left'); return; } P.seat = s; }
  const [x, y, z] = seatAt(u, P.seat); F.x = x; F.y = y; F.z = z; F.yaw = u.yaw; F.camYaw = u.yaw; syncPlayerState(); S.y = Math.max(0, u.g.position.y - 0.05); S.v = Math.abs(u.v); F.fig.g.visible = true; for (const m of Object.values(F.fig.guns)) m.visible = false; F.fig.knife.visible = false; F.fig.flash.visible = false;
  passPose(F.fig, u, dt); if (F.menu) updateTiles(S.x, S.z, false);
}
// the same view the driver has
function passCamera(dt) {
  const P = FOOT.pass, p = NET.players.get(P.id), u = P.u; if (!u || !p || p.mode !== 2 || !p.car) return false; NET.frameAt = performance.now(); const a = netAt(p, NET.frameAt); if (a && a[1] === 2) netCar(p, a);
  const k = [DRIVE.yaw, DRIVE.v, DRIVE.pitch]; FOOT.car = u; DRIVE.yaw = u.yaw; DRIVE.v = u.v; DRIVE.pitch = 0; try { driveCamera(dt); } finally { FOOT.car = null; [DRIVE.yaw, DRIVE.v, DRIVE.pitch] = k; } return true;
}

// ---------------------------------------------------------------- fighting and robbing each other
// What happens to you is decided on your own computer: a hit or a hold-up only counts if you allow it, they're close enough
// and in the same place. fight: 'all', 'party' (your party and friends) or 'off', and both of you have to allow it.
NET.fight = store.get('wc-net-fight', 'all'); if (!['all', 'party', 'off'].includes(NET.fight)) NET.fight = 'all';
const netFair = (p) => [NET.fight, p.meta.fight].every((f) => f === 'all' || (f === 'party' && netAlly(p)));
function netTargets() {
  if (!NET.on || !NET.players.size) return []; const out = [], now = performance.now(), room = FOOT.store ? netRoomNo() : 0;
  for (const p of NET.players.values()) {
    if (!(room ? p.mode === 7 : p.mode === 1) || !p.fig || !p.fig.g.visible || p.city !== cityKey || !netFair(p)) { if (p.mark) p.mark.on = false; continue; } const b = p.buf[p.buf.length - 1], g = p.fig.g;
    out.push(Object.assign(p.mark || (p.mark = { net: p }), { on: true, dead: !!b && b[9] > 0.5, x: g.position.x, z: g.position.z, y0: room ? g.position.y - STORE_Y : 0, yaw: g.rotation.y, g, robbed: now < (p.robbedTill || 0) }));
  }
  return out;
}
function netHit(m, dmg, how) { const p = m.net; netTell(p.id, { t: 'hit', d: Math.round(dmg), h: how }); spawnBlood(m.x, m.g.position.y + 1.25, m.z, Math.random() - 0.5, Math.random() - 0.5, how === 'fists' ? 4 : 12); }
function netRob(m) { const p = m.net, now = performance.now(); p.robbedTill = now + 45000; p.robAt = now; busyAnim('Interact'); netTell(p.id, { t: 'rob' }); reportCrime(m.x, m.z, 1.0, false); }
// is the player who says so really within reach of you
function netReach(p, far) {
  const F = FOOT, a = p.buf[p.buf.length - 1]; if (!a || state !== 'play' || !F.on || F.menu || F.car || F.air || F.pass || F.entering || F.downT > 0 || p.city !== cityKey || !netFair(p) || performance.now() - p.at > 3000) return false;
  return (F.store ? p.mode === 7 && Math.round(a[15]) === netRoomNo() : p.mode === 1) && Math.hypot(a[2] - F.x, a[3] - F.z) < far && Math.abs(a[4] - (F.store ? F.ry || 0 : F.y || 0)) < (far > 10 ? 60 : 2.5);
}
function netFought(p, d) {
  const now = performance.now(), n = p.meta.n;
  if (d.t === 'hit') {
    const shot = d.h === 'shot', most = shot ? 60 : d.h === 'knife' ? 45 : 25, dmg = clamp(Number(d.d) || 0, 0, most); if (!(dmg > 0) || !netReach(p, shot ? 130 : 5)) return; if (now - (p.hitAt || 0) < 60) return; p.hitAt = now;
    footHurt(dmg, `${n} ${shot ? 'shot you' : d.h === 'knife' ? 'stabbed you' : 'hit you'}`); if (FOOT.downT > 0) netTell(p.id, { t: 'down' });
  } else if (d.t === 'rob') {
    if (!netReach(p, 5)) { netTell(p.id, { t: 'loot', n: 0 }); return; } const amt = now < (NET.robbedTill || 0) ? 0 : Math.min(1000, Math.round(cash * 0.1)); if (amt > 0) { NET.robbedTill = now + 45000; addCash(-amt); busyAnim('Interact'); popup(`${n} robbed you · −$${amt.toLocaleString()}`, 'bad'); flash(0.3); } netTell(p.id, { t: 'loot', n: amt });
  } else if (d.t === 'loot') { if (!p.robAt || now - p.robAt > 6000) return; p.robAt = 0; const amt = clamp(d.n | 0, 0, 1000); if (amt) { addCash(amt); sfx.cash && sfx.cash(); popup(`Robbed ${n} +$${amt.toLocaleString()}`, 'good'); } else popup(`${n} has nothing on them`); }
  else if (d.t === 'down' && now - (p.downAt || 0) > 3000) { p.downAt = now; popup(`You knocked out ${n}`, 'good'); }
}

// ---------------------------------------------------------------- friends, wherever they are
// Everyone sends a mark made from their friend code and this connection's number: only someone who has the code already can tell whose it is
async function netKin(p) { const fp = p.meta && p.meta.fp; let hit = ''; if (fp) for (const f of NET.friends) if ((await _netHash(`fp/${f.code}/${p.id}`)).slice(0, 24) === fp) hit = f.code; if (p.meta && p.meta.fp === fp && (p.friend || '') !== hit) { p.friend = hit; netPanel(); } }
const friendHere = (code) => [...NET.players.values()].find((p) => p.friend === code);
const netOut = (p) => !!p && p.mode !== 5 && !!p.city && performance.now() - (p.at || -1e9) < 15000;
// to a friend: straight there if you're connected to them already; otherwise they're asked, and you end up in one party
function friendGo(code) {
  const p = friendHere(code), f = NET.friends.find((o) => o.code === code); if (!f) return; if (netOut(p)) { partyTeleport(p.id); return; } if (!friendOn(code)) { popup(`${f.name} is offline`, 'bad'); return; }
  NET.going = { code, t: performance.now() }; friendMail(code, { t: 'tp', p: NET.party && NET.party.members.size ? NET.party.code : '' }); popup(`Asked ${f.name}. You'll go to them when they say yes`, 'good'); netPanel();
}
function friendComes(code, name, theirs) {
  const mine = NET.party && NET.party.members.size; if (theirs && !mine) { partyJoin(theirs); return; } const P = partyMake(); if (netPartySize() >= NET_PARTY) { popup('Your party is full', 'bad'); return; } friendMail(code, { t: 'inv', p: P.code, tp: 1 }); popup(`${name} is on the way`, 'good');
}
setInterval(() => { const g = NET.going; if (!g) return; if (!NET.on || performance.now() - g.t > 100000) { NET.going = null; return; } const p = friendHere(g.code); if (netOut(p) && p.in.has('party')) { NET.going = null; partyTeleport(p.id); } }, 500);
const _netB = new Float32Array(32);
// on the maps: party members in gold, anyone else in white
function netBlips(g, P, big) {
  for (const p of NET.players.values()) { if (p.city !== cityKey || p.mode === 5 || performance.now() - (p.at || -1e9) > 15000) continue; const [x, y] = P(p.x, p.z), pt = p.in.has('party'); g.beginPath(); g.arc(x, y, pt ? 5 : 4, 0, TAU); g.fillStyle = pt ? '#ffb454' : '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#111'; g.stroke(); if (big) { g.font = '600 13px system-ui, sans-serif'; g.textAlign = 'left'; g.lineWidth = 3; g.strokeText(p.meta.n, x + 9, y + 4); g.fillText(p.meta.n, x + 9, y + 4); } }
}

// ---------------------------------------------------------------- once a frame
let _netWho = '', _netT = 0;
function netFrame(dt) {
  if (!NET.on) return; const now = performance.now(), here = netHere();
  if (now > (NET.streetAt || 0) && NET.streetKey !== here) { if (here && mapReady) streetJoin(here); else if (!here && NET.streetKey) { streetLeave(); netPublish(false); } }
  if (now - _netT > 80) { _netT = now; netSend(); }
  netDraw(dt); coopFrame(dt);
}
function netSend() {
  const L = netLinks(); if (!L.length || !L.some((l) => l.ids.size)) return; const w = JSON.stringify([bikeKey, riderLook, BIKE_MODS[bikeKey], LOOK, NET.me.name, FOOT.car && FOOT.car.g.userData.car && [FOOT.car.g.userData.car.model, FOOT.car.g.userData.car.a[0], FOOT.car.tune], FOOT.air && FOOT.air.x && (FOOT.air.jet || FOOT.air.fighter || FOOT.air.kind), FOOT.pass && [FOOT.pass.id, FOOT.pass.seat], NET.fight, NET.fp]);
  if (w !== _netWho) { _netWho = w; const m = netMeta(); for (const l of L) if (l.ids.size) l.meta.send(m, { target: [...l.ids] }).catch(() => {}); }
  const a = netPack(); for (const l of L) if (l.ids.size) l.st.send(a, { target: [...l.ids] }).catch(() => {});
}
// (kept up while the tab's in the background too)
setInterval(() => { if (!NET.on) return; const now = performance.now(); if (now - NET.lastPub > 20000) { netPublish(false); netCardCounts(); netPanelLive(); } if (document.hidden) netSend(); NET.asks = NET.asks.filter((q) => now - q.t < 60000); }, 1000);
addEventListener('pagehide', () => { if (NET.on) { for (const l of netLinks()) l.room.leave(); } });

// ---------------------------------------------------------------- requests: friends, invites, jobs. Y says yes to the latest
function netAskMe(q) { if (NET.asks.some((o) => o.t0 === q.t0 && o.from === q.from) || NET.asks.length > 5) return; q.t = performance.now(); NET.asks.push(q); popup(`${q.text} · Y to accept`, 'good'); sfx.tap && sfx.tap(); netPanel(); }
function netYes(q = NET.asks[NET.asks.length - 1]) { if (!q) return false; NET.asks.splice(NET.asks.indexOf(q), 1); q.yes(); netPanel(); return true; }
function netAsked(id, d, where) {
  if (!d || typeof d !== 'object') return; const p = NET.players.get(id), n = p ? p.meta.n : 'A rider';
  if (d.t === 'inv' && netTidy(d.p).length === 6) { if (NET.party && NET.party.code === netTidy(d.p)) return; netAskMe({ t0: 'inv', from: id, text: `${n} invited you to a party`, yes: () => partyJoin(netTidy(d.p)) }); }
  else if (d.t === 'add' && netTidy(d.fc).length === 10) netAskMe({ t0: 'add', from: id, text: `${n} wants to be friends`, yes: () => { friendSave(netTidy(d.fc), n); netTell(id, { t: 'ok', fc: NET.me.code }); } });
  else if (d.t === 'ok' && netTidy(d.fc).length === 10 && p && p.asked) { friendSave(netTidy(d.fc), n); popup(`${n} is now your friend`, 'good'); }
  else if (p && /^(hit|rob|loot|down)$/.test(d.t)) netFought(p, d);
  else if (d.t === 'full' && where === 'party') { partyLeave(); popup('That party is full', 'bad'); }
  else if (where === 'party') coopHeard(id, d);
}
async function netInbox(s) {
  let d; try { d = await netUnlock(NET.me.code, s); } catch { return; } const fc = netTidy(d && d.fc), n = netName(d && d.n); if (fc.length !== 10 || fc === NET.me.code) return; const f = NET.friends.find((o) => o.code === fc);
  if (d.t === 'add') { if (f) { friendMail(fc, { t: 'ok' }); return; } netAskMe({ t0: 'add', from: fc, text: `${n} wants to be friends`, yes: () => { friendSave(fc, n); friendMail(fc, { t: 'ok' }); } }); }
  else if (d.t === 'ok' && (f || (NET.sent || []).includes(fc))) { friendSave(fc, n); if (!f) popup(`${n} is now your friend`, 'good'); }
  else if (d.t === 'tp' && f) netAskMe({ t0: 'tp', from: fc, text: `${f.name} wants to come to you`, yes: () => friendComes(fc, f.name, netTidy(d.p).length === 6 ? netTidy(d.p) : '') });
  else if (d.t === 'inv' && d.tp && f && NET.going && NET.going.code === fc && netTidy(d.p).length === 6) { if (!(NET.party && NET.party.code === netTidy(d.p))) partyJoin(netTidy(d.p)); }
  else if (d.t === 'inv' && f && netTidy(d.p).length === 6 && !(NET.party && NET.party.code === netTidy(d.p))) netAskMe({ t0: 'inv', from: fc, text: `${f.name} invited you to a party`, yes: () => partyJoin(netTidy(d.p)) });
}
const friendMail = async (code, d) => netSay('in/' + code, await netLock(code, { ...d, n: NET.me.name, fc: NET.me.code }));
function friendAdd(code) { code = netTidy(code); if (code.length !== 10 || code === NET.me.code) { popup('That isn\'t a friend code', 'bad'); return; } if (NET.friends.some((f) => f.code === code)) { popup('You\'re already friends'); return; } (NET.sent || (NET.sent = [])).push(code); friendMail(code, { t: 'add' }); popup('Request sent. They need to be online to get it', 'good'); }
function friendSave(code, name) { const f = NET.friends.find((o) => o.code === code); if (f) f.name = name; else { NET.friends.push({ code, name }); netListen('fr/' + code, (c) => netFriendSeen(code, c)); for (const t of [500, 3500]) setTimeout(() => netPublish(false), t); } store.set('wc-friends', NET.friends); for (const p of NET.players.values()) netKin(p); netPanel(); }
function friendDrop(code) { NET.friends = NET.friends.filter((f) => f.code !== code); for (const p of NET.players.values()) netKin(p); store.set('wc-friends', NET.friends); NET.online.delete(code); netPanel(); }
async function netFriendSeen(code, s) { let d; try { d = await netUnlock(code, s); } catch { return; } const was = NET.online.get(code), f = NET.friends.find((o) => o.code === code); if (!f || !d) return; NET.online.set(code, { t: performance.now(), c: netCities().includes(d.c) ? d.c : '', p: clamp(d.p | 0, 0, NET_PARTY) }); const n = netName(d.n); if (n !== f.name) { f.name = n; store.set('wc-friends', NET.friends); } if (!was || performance.now() - was.t > NET_TTL) { popup(`${f.name} is online`, 'place'); netPanel(); } }
const friendOn = (code) => { const o = NET.online.get(code); return o && performance.now() - o.t < NET_TTL ? o : null; };

// ---------------------------------------------------------------- the party
function partyMake() { if (!NET.party) partyJoin(netCode(6), true); return NET.party; }
function partyJoin(code, own) {
  code = netTidy(code); if (code.length !== 6) { popup('That isn\'t a party code', 'bad'); return; } if (!NET.on) { NET.after = () => partyJoin(code); netStart(); return; } partyLeave(true);
  NET.party = { code, members: new Map(), link: null }; NET.party.link = netWire(netRoom('pt/' + code, code), 'party'); if (!own) popup('Joining the party…'); netPublish(false); netPanel();
}
function partyLeave(quiet) { const P = NET.party; if (!P) return; if (COOP.on) coopEnd(false, 'You left the party'); NET.party = null; P.link.room.leave(); for (const p of [...NET.players.values()]) { p.in.delete('party'); if (!p.in.size) netDrop(p); } if (!quiet) popup('You left the party'); netPanel(); }
function partyGone(id) { const P = NET.party; if (!P || !P.members.has(id)) return; const n = P.members.get(id).n; P.members.delete(id); popup(`${n} left the party`, 'bad'); if (COOP.on && COOP.mate === id) coopEnd(false, `${n} dropped out`); netPanel(); }
function partyInvite(p) { const P = partyMake(); if (netPartySize() >= NET_PARTY) { popup('Your party is full', 'bad'); return; } if (p.code) friendMail(p.code, { t: 'inv', p: P.code }); else netTell(p.id, { t: 'inv', p: P.code }); popup('Invite sent', 'good'); }
// straight to where they are, in another city if need be
async function partyTeleport(id) {
  const p = NET.players.get(id); if (!p || !netAlly(p) || p.mode === 5 || !p.city) { popup('They aren\'t out in a city right now', 'bad'); return; } if (stars() > 0 && netHere()) { popup('Lose the cops first', 'bad'); return; } if (S.riding || WALK.on || (FOOT.on && FOOT.store)) { popup('Get back out on the street first', 'bad'); return; } if (COOP.on && p.city !== cityKey) { popup('Finish the job first', 'bad'); return; }
  netPanelShow(false); if (!storeMenu.hidden) closeStoreMenu(); if (FOOT.pass) FOOT.pass = null; const fresh = state !== 'play'; if (typeof JOB !== 'undefined' && JOB.on) endJob(false, 'You left');
  if (p.city !== cityKey || !mapReady) {
    travelVeil.innerHTML = `Off to ${esc(CITIES[p.city].name)}<small>to join ${esc(p.meta.n)}</small>`; travelVeil.hidden = false; const key = p.city; if (state === 'play') { netOutOfRide(); state = 'travel'; } cityKey = key; store.set('wc-city', key); buildCards(); await loadCity(key); travelVeil.hidden = true;
    if (!mapReady || cityKey !== key) { state = 'menu'; show('#start'); return; } if (typeof setupAirSites === 'function') setupAirSites(); begin(true);
  } else if (fresh) begin(true); else netOutOfRide();
  const q = NET.players.get(id) || p, a = q.x === undefined ? p : q; heat = 0; placeOnRoad(a.x, a.z, S.psi, 0, true); S.vb = null; S.v = 0; S.spawnGrace = 2; FOOT.vb = null; updateTiles(S.x, S.z, true); camSnap = true; last = performance.now(); popup(`With ${q.meta.n}`, 'place');
}
// off whatever you were in, and back on your bike
function netOutOfRide() { const F = FOOT; if (F.air) { const a = F.air; F.air = null; a.v = a.vx = a.vz = a.vy = 0; if (!a.ground) { dropModel(a); const i = AIRCRAFT.indexOf(a); if (i >= 0) AIRCRAFT.splice(i, 1); } speedo.hidden = true; } if (F.on) { if (F.car) DRIVE.v = 0; F.downT = 0; F.roof = null; if (F.fig) hopOn(); else F.on = false; if (rig) rig.rider.visible = true; } }

// ---------------------------------------------------------------- jobs for two
// Both of you run the same steps; each step done is told to the other, and only counts with both of you there.
const COOP = { on: false, mate: null, id: '', stage: 0, t: 0, d: null };
const COOP_JOBS = {
  tandem: {
    title: 'Side by side', pay: 4000, sub: 'Six checkpoints across town. Each one only counts when you\'re both there',
    make() { const pts = []; let x = S.x, z = S.z; for (let i = 0; i < 6; i++) { const p = streetPointAround(x, z, 300, 550); if (!p) return null; pts.push([p.x, p.z]); x = p.x; z = p.z; } return { pts }; },
    start(d) { let L = Math.hypot(d.pts[0][0] - S.x, d.pts[0][1] - S.z); d.pts.forEach((p, i) => { if (i) L += Math.hypot(p[0] - d.pts[i - 1][0], p[1] - d.pts[i - 1][1]); }); COOP.limit = 45 + L * 1.35 / 11; coopGo(d.pts[0], 'Checkpoint 1'); },
    step(m, d) {
      const t = m.d.pts[m.stage], left = m.limit - m.t; if (left <= 0) { coopEnd(false, 'Out of time', true); return; } const me = coopAt(t, 26), them = coopMateAt(t, 34);
      m.obj = `Checkpoint <b>${m.stage + 1} of 6</b>`; m.sub = `${Math.ceil(left)} s left · ${me ? (them ? 'Both here' : `Wait for ${m.name}`) : them ? `${m.name} is there, waiting for you` : 'Get there together'}`;
      if (me && them) { if (m.stage === 5) coopEnd(true, null, true); else { coopStage(m.stage + 1); coopGo(m.d.pts[m.stage], `Checkpoint ${m.stage + 1}`); popup('Checkpoint', 'good'); } }
    },
    stage(m) { if (m.stage < 6) coopGo(m.d.pts[m.stage], `Checkpoint ${m.stage + 1}`); },
  },
  keys: {
    title: 'Two keys', pay: 9000, sub: 'Two locks on two streets, turned at the same moment. Then get away and meet up',
    make() { const a = streetPointAround(S.x, S.z, 350, 800), b = a && streetPointAround(a.x, a.z, 180, 380), c = b && streetPointAround(a.x, a.z, 1100, 2000); return c ? { a: [a.x, a.z], b: [b.x, b.z], c: [c.x, c.z] } : null; },
    start(d) { coopGo(COOP.host ? d.a : d.b, 'Your lock'); },
    step(m, d) {
      if (m.stage === 0) {
        const mine = m.host ? m.d.a : m.d.b, theirs = m.host ? m.d.b : m.d.a, me = coopAt(mine, 9) && coopSpeed() < 1.2, them = coopMateAt(theirs, 14) && m.mv < 1.6; m.hold = me && them ? (m.hold || 0) + d : 0;
        m.obj = me ? 'Hold still: <b>your lock</b>' : 'Stop on <b>your lock</b>'; m.sub = me && them ? `Turning… ${Math.min(100, Math.round(m.hold / 3 * 100))}%` : me ? `${m.name} isn't on theirs yet` : them ? `${m.name} is on theirs, waiting for you` : 'You take one, they take the other';
        if (m.hold > 3) { coopStage(1); this.stage(m); }
      } else {
        if (stars() === 0) m.lost = (m.lost || 0) + d; else m.lost = 0; const me = coopAt(m.d.c, 26), them = coopMateAt(m.d.c, 36), clean = m.lost > 2;
        if (clean !== m.clean) { m.clean = clean; coopSay({ k: 'clean', v: clean }); } m.obj = clean ? 'Meet at <b>the drop</b>' : 'It\'s open. <b>Lose the cops</b>'; m.sub = clean ? (m.mclean ? (me ? `Wait for ${m.name}` : 'Both of you, together') : `${m.name} still has cops on them`) : 'Don\'t lead them to the drop';
        if (me && them && clean && m.mclean) coopEnd(true, null, true);
      }
    },
    stage(m) { if (m.stage !== 1 || m.hot) return; m.hot = true; addHeat(3.05); popup('Alarm! Get out of there', 'cop'); coopGo(m.d.c, 'The drop'); },
  },
  lookout: {
    title: 'The lookout', pay: 14000, sub: 'A bank: one goes in for the money, the other keeps watch outside. If the lookout leaves, it\'s off',
    make() { const s = nearestShop(/^bank$/, 60, 4000); if (!s) return null; const p = curbPoint(s[2], s[3], 60) || { x: s[2], z: s[3] }, c = streetPointAround(p.x, p.z, 1100, 2200); return c ? { n: String(s[0]).slice(0, 40), a: [p.x, p.z], c: [c.x, c.z] } : null; },
    start(d) { coopGo(d.a, d.n); },
    step(m, d) {
      const b = `<b>${esc(m.d.n)}</b>`;
      if (m.stage === 0) { m.obj = m.host ? `Go into ${b}` : `Wait outside ${b}`; m.sub = m.host ? (coopMateAt(m.d.a, 70) ? `${m.name} is in place. Bring a gun` : `Don't go in till ${m.name} is outside`) : coopAt(m.d.a, 60) ? `${m.name} goes in, you keep watch` : 'Stay within 60 m of the door'; if (m.host && inShop(/^bank$/)) { if (!coopMateAt(m.d.a, 80)) { m.sub = `<b>${m.name} isn't outside yet</b>`; return; } m.cash0 = cash; coopStage(1); } }
      else if (m.stage === 1) {
        if (!m.host) { const ok = coopAt(m.d.a, 65); m.away = ok ? 0 : (m.away || 0) + d; m.obj = ok ? `Keep watch while ${m.name} empties it` : '<b>Get back to the bank!</b>'; m.sub = ok ? 'Stay within 60 m' : `${Math.max(0, Math.ceil(12 - m.away))} s`; if (m.away > 12) coopEnd(false, 'The lookout left', true); }
        else { m.obj = 'Rob the tellers, or drill the vault'; m.sub = `${m.name} is watching the street`; if (cash - m.cash0 >= 1500) { coopStage(2); this.stage(m); } else if (!FOOT.store) { m.obj = `Back into ${b}`; m.sub = 'You haven\'t got the money yet'; } }
      } else COOP_JOBS.keys.step(Object.assign(m, { d: m.d }), d);
    },
    stage(m) { if (m.stage !== 2 || m.hot) return; m.hot = true; if (!m.host) addHeat(2.05); popup(m.host ? 'That\'s the money. Out!' : 'They\'ve got it. Go!', 'good'); coopGo(m.d.c, 'The drop'); },
  },
};
function coopGo(p, name) { if (setDestination(p[0], p[1], name)) route.dest.onArrive = () => true; }
const coopSpeed = () => (FOOT.on ? (FOOT.car ? Math.abs(DRIVE.v) : FOOT.v || 0) : S.v), coopAt = (p, r) => netHere() && !(FOOT.on && FOOT.store) && !S.crashed && Math.hypot(S.x - p[0], S.z - p[1]) < r;
function coopMateAt(p, r) { const q = NET.players.get(COOP.mate); return !!q && q.city === cityKey && (q.mode < 4 || q.mode === 6) && performance.now() - q.at < 4000 && Math.hypot(q.x - p[0], q.z - p[1]) < r; }
const coopSay = (d) => { if (COOP.mate) netTell(COOP.mate, { t: 'job', ...d }); };
function coopStage(n) { COOP.stage = n; coopSay({ k: 'stage', v: n }); }
function coopOffer(id) {
  if (COOP.on || MISSION.on) { popup('Finish the job you\'re on first', 'bad'); return; } const near = [...NET.players.values()].filter((p) => p.in.has('party') && p.city === netHere() && p.mode !== 5); if (!near.length) { popup('Someone from your party has to be in this city', 'bad'); return; }
  const d = COOP_JOBS[id].make(); if (!d) { popup('Nothing like that round here. Try another part of town', 'bad'); return; } COOP.offer = { id, d, key: Math.random().toString(36).slice(2, 8), t: performance.now() }; for (const p of near) netTell(p.id, { t: 'job', k: 'offer', id, d, key: COOP.offer.key, c: cityKey }); popup(`Asked your party: ${COOP_JOBS[id].title}`, 'good');
}
function coopFair(id, d) {          // (a job that came from someone else: the places have to be real places in this city)
  const ok = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && p[0] > MAP.gx0 && p[1] > MAP.gz0 && p[0] < MAP.gx0 + MAP.W * MAP.res && p[1] < MAP.gz0 + MAP.H * MAP.res; if (!d || typeof d !== 'object') return null;
  if (id === 'tandem') return Array.isArray(d.pts) && d.pts.length === 6 && d.pts.every(ok) ? { pts: d.pts } : null; if (id === 'keys') return ok(d.a) && ok(d.b) && ok(d.c) ? { a: d.a, b: d.b, c: d.c } : null; if (id === 'lookout') return ok(d.a) && ok(d.c) ? { a: d.a, c: d.c, n: String(d.n).slice(0, 40) } : null; return null;
}
function coopHeard(id, d) {
  if (d.t !== 'job') return;
  if (d.k === 'offer') { if (!Object.hasOwn(COOP_JOBS, d.id) || COOP.on || MISSION.on || d.c !== cityKey || !MAP) return; const f = coopFair(d.id, d.d), p = NET.players.get(id); if (!f || !p) return; netAskMe({ t0: 'job', from: id, text: `${p.meta.n} needs you: ${COOP_JOBS[d.id].title}`, yes: () => { if (COOP.on || MISSION.on || cityKey !== d.c || !netHere()) return; netTell(id, { t: 'job', k: 'yes', key: d.key }); coopStart(d.id, f, id, false); } }); return; }
  if (d.k === 'yes') { const o = COOP.offer; if (o && o.key === d.key && !COOP.on && !MISSION.on && performance.now() - o.t < 70000) { COOP.offer = null; coopStart(o.id, o.d, id, true); } else netTell(id, { t: 'job', k: 'end', ok: false, why: 1 }); return; }
  if (!COOP.on || id !== COOP.mate) return;
  if (d.k === 'stage' && d.v > COOP.stage && d.v < 7) { COOP.stage = d.v | 0; const J = COOP_JOBS[COOP.id]; if (J.stage) J.stage(COOP); } else if (d.k === 'clean') COOP.mclean = !!d.v;
  else if (d.k === 'end') coopEnd(!!d.ok && COOP.stage >= (COOP.id === 'tandem' ? 5 : COOP.id === 'keys' ? 1 : 2), d.ok ? null : 'Your partner is out of it');
}
function coopStart(id, d, mate, host) {
  const J = COOP_JOBS[id], p = NET.players.get(mate); if (!p) return; if (typeof JOB !== 'undefined' && JOB.on) endJob(false, 'You took a bigger job'); netPanelShow(false); if (typeof storeMenu !== 'undefined' && !storeMenu.hidden) closeStoreMenu();
  for (const k of ['hold', 'hot', 'lost', 'clean', 'mclean', 'away', 'cash0', 'obj', 'sub']) delete COOP[k]; Object.assign(COOP, { on: true, id, d, mate, host, name: esc(p.meta.n), stage: 0, t: 0, mv: 0 }); J.start(d); popup(`${J.title}, with ${p.meta.n}`, 'place');
}
function coopEnd(ok, why, tell) {
  if (!COOP.on) return; const J = COOP_JOBS[COOP.id]; if (tell) coopSay({ k: 'end', ok }); COOP.on = false; missionHud.hidden = true; if (route && route.dest.onArrive) clearRoute();
  if (ok) { addCash(J.pay); sfx.cash && sfx.cash(); const n = store.get('wc-coop', {}); n[COOP.id] = (n[COOP.id] || 0) + 1; store.set('wc-coop', n); popup(`${J.title} · done · +$${J.pay.toLocaleString()} each`, 'good'); } else popup(`${J.title} · failed${why ? ` · ${why}` : ''}`, 'bad');
}
function coopFrame(dt) {
  if (!COOP.on || state !== 'play' || FOOT.menu) return; const q = NET.players.get(COOP.mate); COOP.t += dt; COOP.mv = q && q.buf.length ? Math.abs(q.buf[q.buf.length - 1][6]) : 9; if (!netHere() || (q && q.city && q.city !== cityKey)) { coopEnd(false, 'You\'re in different cities', true); return; }
  COOP_JOBS[COOP.id].step(COOP, dt); if (!COOP.on) return; missionHud.innerHTML = `${COOP_JOBS[COOP.id].title} · ${COOP.obj || ''}${COOP.sub ? `<small>${COOP.sub}</small>` : ''}`; missionHud.hidden = false;
}

// ---------------------------------------------------------------- the screen (O)
const netEl = document.createElement('section'); netEl.id = 'netPanel'; netEl.className = 'panel'; netEl.hidden = true; (document.querySelector('#stage') || document.body).append(netEl);
{ const s = document.createElement('style'); s.textContent = `
  #netPanel { z-index: 8; } body #netPanel .slab { width: min(760px, 100%); gap: 14px; } #netPanel p { margin: 0; max-width: 62ch; line-height: 1.5; color: var(--muted); font-size: 14px; } #netPanel .net-top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  #netPanel .net-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px 34px; } #netPanel .net-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 0; border-top: 1px solid var(--line); font-size: 14px; } #netPanel .net-row > span:first-child { min-width: 0; overflow-wrap: anywhere; } #netPanel .net-row small { display: block; color: var(--muted); font-size: 12px; }
  #netPanel .net-acts { display: flex; gap: 6px; flex: none; } #netPanel .net-b { font: 500 13px/1 var(--display); padding: 8px 11px; border: 1px solid var(--line); border-radius: 3px; background: transparent; color: var(--ink); cursor: pointer; } #netPanel .net-b:hover:not(:disabled) { background: rgba(242, 241, 237, .1); } #netPanel .net-b:focus-visible, #netPanel input:focus-visible, #netPanel select:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; } #netPanel .net-b:disabled { opacity: .4; cursor: default; } #netPanel .net-b.main { background: var(--ink); color: #111214; }
  #netPanel input, #netPanel select { font: 400 14px/1 var(--display); padding: 8px 10px; border: 1px solid var(--line); border-radius: 3px; background: rgba(0, 0, 0, .3); color: var(--ink); min-width: 0; width: 100%; } #netPanel option { color: #111; } #netPanel .net-code { font-variant-numeric: tabular-nums; letter-spacing: .06em; user-select: all; } #netPanel .net-form { display: flex; gap: 6px; padding: 8px 0; border-top: 1px solid var(--line); }
  #netPanel .net-err { color: #f0a59b; } #netPanel .net-num { font-variant-numeric: tabular-nums; } .card .net-n { margin-top: 6px; font-size: 12px; color: var(--pink); }`; document.head.appendChild(s); }
function netPanelShow(on) {
  if (on === !netEl.hidden) return; netEl.hidden = !on; keys.clear(); if (state === 'play') { FOOT.menu = on; if (on) { if (document.pointerLockElement) document.exitPointerLock(); } else { lockPointer(); last = performance.now(); } } if (on) { netPanel(); const b = netEl.querySelector('button'); if (b) b.focus(); }
}
const _netAct = new Map(); let _netN = 0;
const netBtn = (label, fn, o = {}) => { const k = 'b' + ++_netN; _netAct.set(k, fn); return `<button type="button" class="net-b${o.main ? ' main' : ''}" data-act="${k}"${o.off ? ' disabled' : ''}>${label}</button>`; };
const netRow = (a, sub, acts) => `<div class="net-row"><span>${a}${sub ? `<small>${sub}</small>` : ''}</span><span class="net-acts">${acts || ''}</span></div>`;
function netPanelLive() { partyAppLive(); if (!netEl.hidden && !(netEl.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) netPanel(); }
function netPanel() {
  partyAppLive(); if (netEl.hidden) return; _netAct.clear(); _netN = 0; const typed = [...netEl.querySelectorAll('input')].map((i) => [i.id, i.value, i === document.activeElement]), top = netEl.firstChild ? netEl.firstChild.scrollTop : 0; let h = '';
  const close = netBtn('Close', () => netPanelShow(false));
  if (!NET.on) h = `<div class="net-top"><h2>Online</h2>${close}</div><p>See other people riding in your city, team up with friends, and take on jobs for two.</p>
    <p>There's no account. Players connect straight to each other, so the people you play with can work out your internet address, as in most games without a central server. If you'd rather not have that with strangers, choose Party only.</p>
    ${NET.err ? `<p class="net-err" role="alert">${esc(NET.err)}</p>` : ''}
    <div class="net-cols"><label>Your name<input id="netName" maxlength="18" autocomplete="off" value="${esc(NET.me.name)}"></label><label>Who you ride with<select id="netSee"><option value="all"${NET.see === 'all' ? ' selected' : ''}>Everyone in the city</option><option value="party"${NET.see === 'party' ? ' selected' : ''}>Party only</option></select></label></div>
    <div>${netBtn(NET.busy ? 'Connecting…' : 'Go online', netStart, { main: 1, off: NET.busy })}</div>`;
  else {
    const P = NET.party, inP = P ? [...P.members] : [], here = netHere(), near = [...NET.players.values()].filter((p) => p.in.has('street'));
    const asks = NET.asks.map((q) => netRow(esc(q.text), '', netBtn('Accept', () => netYes(q), { main: 1 }) + netBtn('No', () => { NET.asks.splice(NET.asks.indexOf(q), 1); netPanel(); }))).join('');
    const cities = Object.entries(CITIES).map(([k, c]) => netRow(esc(c.name), k === here ? 'You\'re here' : '', `<span class="net-num"><b data-net-city="${k}">${netCount(k)}</b> online</span>`)).join('');
    const where = (p) => netWhere(p) || (p.city && p.mode !== 5 ? (p.city === here ? `${Math.round(Math.hypot(p.x - S.x, p.z - S.z))} m away` : `In ${esc(CITIES[p.city].name)}`) : 'In the menu or indoors');
    const party = P ? netRow(`Party code <span class="net-code">${P.code}</span>`, `${netPartySize()} of ${NET_PARTY}`, netBtn('Copy', () => netCopy(P.code)) + netBtn('Leave', () => partyLeave())) + inP.map(([id, m]) => { const p = NET.players.get(id); return netRow(esc(m.n), p ? where(p) : 'Connecting', netBtn('Teleport', () => partyTeleport(id), { off: !p || p.mode === 5 || !p.city })); }).join('') : netRow('No party yet', 'Up to 4 players, from any city', netBtn('Start one', partyMake)) + `<form class="net-form" data-form="party"><input id="netParty" aria-label="Party code" placeholder="Party code" maxlength="9" autocomplete="off"><button class="net-b">Join</button></form>`;
    const jobs = P ? Object.entries(COOP_JOBS).map(([k, J]) => netRow(`${J.title}, $${J.pay.toLocaleString()} each`, J.sub, netBtn('Start', () => coopOffer(k), { off: COOP.on || !here || !inP.length }))).join('') + (COOP.on ? netRow(`On a job: ${COOP_JOBS[COOP.id].title}`, '', netBtn('Drop it', () => { coopEnd(false, 'You dropped it', true); netPanel(); })) : '') : '<p>You need a party of two or more.</p>';
    const friends = NET.friends.slice().sort((a, b) => !!friendOn(b.code) - !!friendOn(a.code)).map((f) => { const o = friendOn(f.code); return netRow(esc(f.name), o ? (o.c ? `In ${esc(CITIES[o.c].name)}` : 'Online, in the menu') : 'Offline', (o ? netBtn('Teleport', () => friendGo(f.code), { off: !o.c }) + netBtn('Invite', () => partyInvite({ code: f.code })) : '') + netBtn('Remove', () => friendDrop(f.code))); }).join('');
    const people = near.length ? near.map((p) => netRow(esc(p.meta.n), where(p), (P && P.members.has(p.id) ? '' : netBtn('Invite', () => partyInvite(p))) + netBtn('Add friend', () => { p.asked = true; netTell(p.id, { t: 'add', fc: NET.me.code }); popup('Request sent', 'good'); }) + netBtn('Block', () => netBlock(p)))).join('') : `<p>${NET.see !== 'all' ? 'You\'re set to Party only.' : here ? 'Nobody else on your street yet.' : 'Start riding to see who\'s around.'}</p>`;
    h = `<div class="net-top"><h2>Online</h2>${close}</div>${asks ? `<div><h3>Waiting for your answer</h3>${asks}</div>` : ''}<div class="net-cols"><div><h3>Party</h3>${party}</div><div><h3>Jobs for two</h3>${jobs}</div><div><h3>Friends</h3>${netRow('Your friend code', `<span class="net-code">${netNice(NET.me.code)}</span>`, netBtn('Copy', () => netCopy(netNice(NET.me.code))))}${friends}<form class="net-form" data-form="friend"><input id="netFriend" aria-label="A friend's code" placeholder="A friend's code" maxlength="14" autocomplete="off"><button class="net-b">Add</button></form></div><div><h3>Players near you</h3>${people}</div><div><h3>Cities</h3>${cities}</div><div><h3>You</h3>${netRow(esc(NET.me.name), NET.see === 'all' ? 'Riding with everyone in the city' : 'Party only', netBtn(NET.see === 'all' ? 'Party only' : 'Everyone', () => { NET.see = NET.see === 'all' ? 'party' : 'all'; store.set('wc-net-see', NET.see); streetLeave(); netPanel(); }) + netBtn(`Fights: ${FIGHT_SAY[NET.fight]}`, netFightNext) + netBtn('Go offline', () => { store.set('wc-net-on', false); netStop(); }))}</div></div>`;
  }
  netEl.innerHTML = `<div class="slab">${h}</div>`; for (const [id, v, f] of typed) { const i = id && netEl.querySelector('#' + id); if (i) { i.value = v; if (f) i.focus(); } } netEl.firstChild.scrollTop = top;
}
const FIGHT_SAY = { all: 'Anyone', party: 'Party and friends', off: 'Nobody' };
function netFightNext() { const k = Object.keys(FIGHT_SAY); NET.fight = k[(k.indexOf(NET.fight) + 1) % k.length]; store.set('wc-net-fight', NET.fight); netPanel(); }
function netWhere(p) { return !netOut(p) ? '' : p.city !== netHere() ? `In ${esc(CITIES[p.city].name)}` : `${Math.round(Math.hypot(p.x - S.x, p.z - S.z))} m away${p.mode === 7 ? ', in a building' : p.mode === 2 ? ', driving' : ''}`; }

// ---------------------------------------------------------------- the same on your phone (T, Friends): people first, then jobs for two
function phoneAsk(label, ph, go, fn, max = 14) {
  const f = document.createElement('form'); f.className = 'ph-form'; f.innerHTML = `<input aria-label="${label}" placeholder="${ph}" maxlength="${max}" autocomplete="off"><button type="submit">${go}</button>`; const i = f.firstChild; for (const t of ['keydown', 'keyup']) i.addEventListener(t, (e) => { if (e.code !== 'Escape') e.stopPropagation(); });
  f.onsubmit = (e) => { e.preventDefault(); const v = i.value; i.value = ''; i.blur(); fn(v); partyAppLive(); }; storeMenu.appendChild(f);
}
{ const s = document.createElement('style'); s.textContent = `#storeMenu.phone .ph-form { display: flex; gap: 6px; margin: 6px 0; } #storeMenu.phone .ph-form input { flex: 1; min-width: 0; padding: 9px 12px; font: inherit; color: inherit; background: rgba(0, 0, 0, .35); border: 1px solid #3a3d4c; border-radius: 10px; } #storeMenu.phone .ph-form button { width: auto; margin: 0; } #storeMenu.phone .ph-code { font-variant-numeric: tabular-nums; letter-spacing: .06em; }`; document.head.appendChild(s); }
function partyApp() {
  phoneScreen('Friends', NET.on ? 'Your party, your friends, and jobs for two' : ''); storeMenu.dataset.app = 'party'; const head = (t) => storeMenu.insertAdjacentHTML('beforeend', `<h3 style="margin-top:14px">${t}</h3>`), note = (t) => storeMenu.insertAdjacentHTML('beforeend', `<p>${t}</p>`);
  if (!NET.on) {
    note('See your friends in the city, go to them, ride in their cars and take jobs together.'); note('Players connect straight to each other, so the people you play with can work out your internet address.'); if (NET.err) note(esc(NET.err));
    phoneBtn(NET.busy ? 'Connecting…' : 'Go online', '', { dis: NET.busy, fn: () => { netStart(); partyApp(); } }); phoneBtn('Name and settings', '', { fn: () => { closeStoreMenu(); netPanelShow(true); } }); phoneBtn('Close', PAD.on ? 'B' : 'T', { fn: closeStoreMenu }); return;
  }
  if (NET.asks.length) { head('Waiting for your answer'); for (const q of NET.asks.slice()) { phoneBtn(esc(q.text), 'Accept', { fn: () => { closeStoreMenu(); netYes(q); } }); phoneBtn('No thanks', '', { cls: 'rob', fn: () => { const i = NET.asks.indexOf(q); if (i >= 0) NET.asks.splice(i, 1); partyApp(); } }); } }
  const P = NET.party; head(P ? `Party · ${netPartySize()} of ${NET_PARTY}` : 'Party');
  if (P) {
    phoneBtn(`Party code <span class="ph-code">${P.code}</span>`, 'Copy', { sub: 'Anyone who types it in joins you', fn: () => netCopy(P.code) });
    for (const [id, m] of P.members) { const p = NET.players.get(id); phoneBtn(esc(m.n), 'Teleport', { sub: p ? netWhere(p) || 'In the menu or on a train' : 'Connecting', dis: !netOut(p), fn: () => partyTeleport(id) }); }
    phoneBtn('Leave the party', '', { cls: 'rob', fn: () => { partyLeave(); partyApp(); } });
  } else { phoneBtn('Start a party', '', { sub: 'Up to 4 players, from any city', fn: () => { partyMake(); partyApp(); } }); phoneAsk('Party code', 'Party code', 'Join', partyJoin, 9); }
  head('Friends');
  for (const f of NET.friends.slice().sort((a, b) => !!friendOn(b.code) - !!friendOn(a.code))) {
    const o = friendOn(f.code), p = friendHere(f.code), w = netOut(p) ? netWhere(p) : o ? (o.c ? `In ${esc(CITIES[o.c].name)}` : 'Online, in the menu') : 'Offline'; if (p && p.in.has('party')) continue;
    phoneBtn(esc(f.name), o || netOut(p) ? 'Teleport' : '', { sub: w + (o && o.c && !netOut(p) ? ' · they have to say yes' : ''), dis: !(netOut(p) || o && o.c), fn: () => friendGo(f.code) }); if (o) phoneBtn(`Invite ${esc(f.name)} to your party`, '', { fn: () => partyInvite({ code: f.code }) });
  }
  phoneBtn(`Your friend code <span class="ph-code">${netNice(NET.me.code)}</span>`, 'Copy', { fn: () => netCopy(netNice(NET.me.code)) }); phoneAsk('A friend\'s code', 'A friend\'s code', 'Add', friendAdd);
  const near = [...NET.players.values()].filter((p) => p.in.has('street') && !p.in.has('party') && !p.friend);
  if (near.length) { head('Players near you'); for (const p of near) { phoneBtn(esc(p.meta.n), 'Invite', { sub: netWhere(p) || 'In the menu or on a train', fn: () => partyInvite(p) }); phoneBtn(`Add ${esc(p.meta.n)} as a friend`, '', { fn: () => { p.asked = true; netTell(p.id, { t: 'add', fc: NET.me.code }); popup('Request sent', 'good'); } }); } }
  head('Jobs for two'); duoRows();
  head('Settings'); phoneBtn('Who can fight and rob you', FIGHT_SAY[NET.fight], { sub: 'Goes both ways: you can\'t hit them either', fn: () => { netFightNext(); partyApp(); } }); phoneBtn('Everything else', '', { sub: 'Name, blocking, party only, go offline', fn: () => { closeStoreMenu(); netPanelShow(true); } });
  phoneBtn('Close', PAD.on ? 'B' : 'T', { fn: closeStoreMenu });
}
function duoRows() {
  if (COOP.on) { phoneBtn(`On now: ${COOP_JOBS[COOP.id].title}`, 'Drop it', { cls: 'rob', fn: () => { coopEnd(false, 'You dropped it', true); closeStoreMenu(); } }); return; }
  const near = [...NET.players.values()].some((p) => p.in.has('party') && p.city === netHere() && p.mode !== 5), why = !NET.on ? 'go online' : !(NET.party && NET.party.members.size) ? 'needs a party' : !near ? 'not in this city' : 'Start';
  for (const [k, J] of Object.entries(COOP_JOBS)) phoneBtn(J.title, why, { sub: `$${J.pay.toLocaleString()} each · ${J.sub}`, fn: () => { if (why === 'Start') { closeStoreMenu(); coopOffer(k); } else partyApp(); } });
}
// (kept up to date while it's open, unless you're typing)
function partyAppLive() {
  if (storeMenu.hidden || storeMenu.dataset.app !== 'party') return; const e = document.activeElement, i = storeMenu.contains(e) ? [...storeMenu.querySelectorAll('button')].indexOf(e) : -1; if (e && e.tagName === 'INPUT' && storeMenu.contains(e) || [...storeMenu.querySelectorAll('input')].some((q) => q.value)) return;
  const top = storeMenu.scrollTop; partyApp(); storeMenu.scrollTop = top; const b = i >= 0 && storeMenu.querySelectorAll('button')[i]; if (b) b.focus();
}
setInterval(partyAppLive, 2000);
function netCopy(s) { if (navigator.clipboard) navigator.clipboard.writeText(s).then(() => popup('Copied', 'good'), () => popup(s)); else popup(s); }
netEl.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && _netAct.has(b.dataset.act)) _netAct.get(b.dataset.act)(); });
netEl.addEventListener('change', (e) => { if (e.target.id === 'netName') { NET.me.name = netName(e.target.value); e.target.value = NET.me.name; store.set('wc-net-me', NET.me); } if (e.target.id === 'netSee') { NET.see = e.target.value === 'party' ? 'party' : 'all'; store.set('wc-net-see', NET.see); } });
netEl.addEventListener('submit', (e) => { e.preventDefault(); const i = e.target.querySelector('input'), v = i.value; i.value = ''; i.blur(); if (e.target.dataset.form === 'party') partyJoin(v); else friendAdd(v); netPanel(); });
addEventListener('keydown', (e) => {
  const typing = e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName); if (!netEl.hidden) { if (e.code === 'Escape' || (e.code === 'KeyO' && !typing)) { netPanelShow(false); e.preventDefault(); } if (e.code !== 'Tab') e.stopImmediatePropagation(); return; }
  if (typing || e.repeat || mapOpen) return; if (e.code === 'KeyO' && (state === 'play' ? !FOOT.menu : state === 'menu')) { netPanelShow(true); e.preventDefault(); } else if (e.code === 'KeyY' && state === 'play') netYes();
}, true);
{ const b = document.createElement('button'); b.type = 'button'; b.id = 'netBtn'; b.className = 'btn ghost'; b.textContent = 'Online'; b.addEventListener('click', () => netPanelShow(true)); const w = document.querySelector('#wardrobeBtn'); if (w) w.after(b); }
