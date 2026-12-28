'use strict';
// Wheelie City — the police helicopter: the game's own airframe (aircraft.js) with real holes where the windows are, tinted
// glass you see through, a cockpit with two officers in it, painted and panelled like a working aircraft, a searchlight on
// a gimbal and a camera ball that both follow you. It circles instead of parking overhead, and keeps above the rooftops.
//   copHeliBuild()     → the `heli` object play.js drives      copHeliFly(d)  one step of flying      copHeliLight()  the beam
const CHELI = { skin: null, smear: null, q: '' };
// the windows, as aircraft.js lets them into the fuselage: [z front, z back, angle from, angle to, roundness]
const CHELI_WIN = [[2.5, 1.02, [0.05, 0.04], [1.5, 1.08], 9], [2.38, 1.75, [1.85, 1.88], [2.6, 2.5], 5], [0.94, 0.04, [0.78, 0.74], [1.62, 1.6], 7], [-0.08, -0.98, [0.76, 0.82], [1.58, 1.5], 7], [0.7, 0.05, [0.08, 0.08], [0.5, 0.5], 6]];
function copHeliSkin() {
  const low = quality === 'low'; return acCanvas(low ? 1024 : 2048, low ? 512 : 1024, (g, W, H) => {
    const z0 = 2.62, z1 = -6.5, X = (z) => (z - z1) / (z0 - z1) * W, Y = (a) => (a / Math.PI - 0.5) * H / 2, px = W / (z0 - z1), r = mulberry(77), k = W / 2048;
    const navy = '#141d33', white = '#e6e8ea', gold = '#c9a13b'; g.fillStyle = navy; g.fillRect(0, 0, W, H);
    // text in metres: high, centred at (z, a); `per` is how far round the body is there, so letters keep their shape
    const text = (s, str, z, a, h, per, col, font = '900') => { g.save(); g.translate(X(z), Y(a)); g.scale((s > 0 ? -1 : 1) * px * h / 100, H / per * h / 100); g.font = `${font} 100px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(str, 0, 0); g.restore(); };
    for (const s of [1, -1]) {
      g.save(); g.translate(0, s > 0 ? H * 0.75 : H * 0.25); g.scale(1, s > 0 ? -1 : 1); g.beginPath(); g.rect(0, -H / 4, W, H / 2); g.clip();
      // white belly sweeping up into the tail, a gold line on the edge of it
      const sweep = (o) => { g.beginPath(); g.moveTo(X(2.7), Y(2.02 + o)); g.bezierCurveTo(X(1.5), Y(1.84 + o), X(0.8), Y(1.84 + o), X(-1.2), Y(1.86 + o)); g.bezierCurveTo(X(-2.2), Y(1.8 + o), X(-2.8), Y(1.2 + o), X(-3.6), Y(0.95 + o)); g.lineTo(X(-3.95), Y(0.95 + o)); g.bezierCurveTo(X(-3.3), Y(1.6 + o), X(-2.8), Y(2.6 + o), X(-1.9), Y(Math.PI)); g.lineTo(X(2.7), Y(Math.PI)); g.closePath(); };
      g.fillStyle = gold; sweep(-0.045); g.fill(); g.fillStyle = navy; sweep(-0.018); g.fill(); g.fillStyle = white; sweep(0.018); g.fill();
      text(s, 'POLICE', -0.02, 2.14, 0.33, 6.0, navy); text(s, 'POLICE', -4.55, 1.55, 0.2, 1.35, white); text(s, 'AIR 4', -5.6, 1.55, 0.12, 1.0, gold, '700'); text(s, 'N914PD', -2.45, 1.42, 0.09, 3.6, white, '700');
      // panels, doors, hinges, rivets, hatches
      const line = (pts, w = 1.6, c = 'rgba(4,6,12,.55)') => { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); pts.forEach(([z, a], i) => i ? g.lineTo(X(z), Y(a)) : g.moveTo(X(z), Y(a))); g.stroke(); };
      for (const z of [2.44, 1.0, -1.06, -1.62, -2.2, -2.78, -3.7, -4.6, -5.5, -6.2]) line([[z, 0], [z, Math.PI]]);
      for (const [f, b] of [[0.985, -0.005], [-0.035, -1.03]]) { line([[f, 0.66], [b, 0.66], [b, 2.5], [f, 2.5], [f, 0.66]], 3.2, 'rgba(2,3,8,.85)'); line([[f - 0.02, 0.68], [f - 0.02, 2.48]], 1.2, 'rgba(255,255,255,.14)'); for (const a of [0.86, 2.2]) { g.fillStyle = '#8c9096'; g.fillRect(X(f) - 3 * k, Y(a) - 7 * k, 7 * k, 14 * k); } g.fillStyle = '#0c0e12'; g.fillRect(X(b + 0.1), Y(1.86) - 5 * k, 26 * k, 10 * k); g.fillStyle = '#a9adb3'; g.fillRect(X(b + 0.11), Y(1.86) - 2 * k, 21 * k, 4 * k); }
      line([[-1.2, 1.5], [-1.55, 1.5], [-1.55, 2.3], [-1.2, 2.3], [-1.2, 1.5]]); line([[-1.75, 1.0], [-2.1, 1.0], [-2.1, 1.7], [-1.75, 1.7], [-1.75, 1.0]]); for (let i = 0; i < 7; i++) line([[-1.8, 1.12 + i * 0.07], [-2.05, 1.12 + i * 0.07]], 3, 'rgba(0,0,0,.6)');
      g.fillStyle = 'rgba(210,216,226,.17)'; for (const z of [1.04, -1.1, -1.66, -2.24, -2.82, -3.74, -4.64, -5.54]) for (let a = 0.05; a < 3.1; a += 0.065) { g.beginPath(); g.arc(X(z), Y(a), 1.3 * k, 0, 7); g.fill(); } for (const a of [0.62, 2.56]) for (let z = 1; z > -6.2; z -= 0.055) { g.beginPath(); g.arc(X(z), Y(a), 1.3 * k, 0, 7); g.fill(); }
      // worn: soot behind the exhaust, oil under the engine, dust and scuffs
      let gr = g.createLinearGradient(X(-2.0), 0, X(-4.6), 0); gr.addColorStop(0, 'rgba(12,10,9,.55)'); gr.addColorStop(1, 'rgba(12,10,9,0)'); g.fillStyle = gr; g.fillRect(X(-4.6), Y(0), X(-2.0) - X(-4.6), Y(0.55) - Y(0));
      for (let i = 0; i < 46; i++) { const z = 2.4 - r() * 8.6, a = 1 + r() * 2.1, l = 0.1 + r() * 0.6; gr = g.createLinearGradient(X(z), 0, X(z - l), 0); const o = 0.05 + r() * 0.12; gr.addColorStop(0, `rgba(30,25,20,${o})`); gr.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = gr; g.fillRect(X(z - l), Y(a), l * px, (1 + r() * 5) * k); }
      // rubber round each window, then the hole itself
      for (const [f, b, A0, A1, rn] of CHELI_WIN) for (const hole of [0, 1]) {
        g.beginPath(); for (let i = 0; i <= 96; i++) { const t = i <= 48 ? i / 48 : (96 - i) / 48, q = 0.5 - 0.5 * Math.cos(t * Math.PI), kk = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * q - 1), rn)), 1 / rn), m0 = lerp(A0[0], A0[1], q), m1 = lerp(A1[0], A1[1], q), a = (m0 + m1) / 2 + (m1 - m0) / 2 * kk * (i <= 48 ? 1 : -1); g[i ? 'lineTo' : 'moveTo'](X(lerp(f, b, q)), Y(a)); } g.closePath();
        if (!hole) { g.strokeStyle = '#08090b'; g.lineWidth = 15 * k; g.stroke(); g.strokeStyle = 'rgba(160,166,176,.35)'; g.lineWidth = 1.5 * k; g.stroke(); } else { g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; } }
      g.restore();
    }
  });
}
// what's behind the glass: floor, seats, bulkhead, the panel with its screens, sticks
function copHeliCabin(g) {
  const std = (c, r, m = 0) => quality === 'low' ? new THREE.MeshLambertMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), cloth = std('#2c2f34', 0.95), dark = std('#17191c', 0.8), met = std('#8b9096', 0.4, 0.7);
  const box = (m, w, h, d, x, y, z, rx = 0, ry = 0) => { const q = new THREE.Mesh(roundedBox(w, h, d, Math.min(w, h, d) * 0.3), m); q.position.set(x, y, z); q.rotation.set(rx, ry, 0); g.add(q); return q; };
  box(dark, 1.05, 0.05, 2.4, 0, -0.83, 0.25); box(cloth, 1.55, 1.35, 0.06, 0, -0.1, -1.12);
  for (const x of [-0.42, 0.42]) { box(cloth, 0.5, 0.13, 0.5, x, -0.45, 0.46, -0.08); box(cloth, 0.48, 0.74, 0.11, x, -0.06, 0.17, -0.14); box(cloth, 0.3, 0.2, 0.09, x, 0.42, 0.11, -0.14); box(met, 0.4, 0.28, 0.34, x, -0.68, 0.42); for (const s of [-0.1, 0.1]) box(dark, 0.045, 0.66, 0.02, x + s, -0.04, 0.245, -0.14); const st = new THREE.Mesh(acTube([[x, -0.84, 0.98], [x, -0.5, 1.02], [x, -0.34, 0.94]], 0.014, 6, 8), dark); g.add(st); }
  box(cloth, 1.45, 0.14, 0.5, 0, -0.48, -0.76); box(cloth, 1.45, 0.7, 0.1, 0, -0.08, -1.0, -0.12); box(dark, 0.26, 0.34, 0.9, 0, -0.66, 1.05); box(dark, 1.1, 0.4, 0.22, 0, -0.33, 1.62, 0.35); box(dark, 1.2, 0.04, 0.42, 0, -0.1, 1.72, 0.12);
  // the screens: a map, an artificial horizon, engine tapes
  const scr = acCanvas(512, 160, (c, W, H) => { c.fillStyle = '#050607'; c.fillRect(0, 0, W, H); const r = mulberry(5); c.save(); c.beginPath(); c.rect(10, 12, 150, 136); c.clip(); c.fillStyle = '#2f79c4'; c.fillRect(10, 12, 150, 74); c.fillStyle = '#7a5430'; c.fillRect(10, 84, 150, 64); c.strokeStyle = '#fff'; c.lineWidth = 2; for (let i = -3; i < 4; i++) { c.beginPath(); c.moveTo(70 - (i % 2 ? 0 : 12), 84 + i * 14); c.lineTo(100 + (i % 2 ? 0 : 12), 84 + i * 14); c.stroke(); } c.strokeStyle = '#ffd23a'; c.lineWidth = 4; c.beginPath(); c.moveTo(45, 84); c.lineTo(72, 84); c.lineTo(85, 94); c.lineTo(98, 84); c.lineTo(125, 84); c.stroke(); c.restore();
    c.fillStyle = '#0c1a14'; c.fillRect(176, 12, 160, 136); c.strokeStyle = '#3f8f62'; c.lineWidth = 1.5; for (let i = 0; i < 16; i++) { c.beginPath(); if (i % 2) { const y = 14 + r() * 132; c.moveTo(176, y); c.lineTo(336, y + (r() - 0.5) * 30); } else { const x = 178 + r() * 156; c.moveTo(x, 12); c.lineTo(x + (r() - 0.5) * 30, 148); } c.stroke(); } c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(262, 76, 5, 0, 7); c.fill(); c.strokeStyle = '#ff4a3a'; c.beginPath(); c.arc(262, 76, 18, 0, 7); c.stroke();
    for (let i = 0; i < 6; i++) { const x = 352 + i * 25, h = 40 + r() * 70; c.fillStyle = '#1b2228'; c.fillRect(x, 20, 14, 120); c.fillStyle = i === 4 ? '#e6b13a' : '#4bd07a'; c.fillRect(x, 140 - h, 14, h); } });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.31), new THREE.MeshBasicMaterial({ map: scr, color: '#b8b8b8' })); s.position.set(0, -0.3, 1.497); s.rotation.set(-0.35, Math.PI, 0, 'YXZ'); g.add(s);
}
// two of them, in flying helmets with the visor down
function copHeliCrew(H) {
  if (H.crew || !PEOPLE.ready) return; H.crew = []; const shell = new THREE.MeshStandardMaterial({ color: '#d8dade', roughness: 0.3 }), visor = new THREE.MeshStandardMaterial({ color: '#07090c', roughness: 0.06, metalness: 0.7 }), blk = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.6 });
  for (const x of [0.42, -0.42]) {
    const m = makeFigure({ ...copLook(), hair: 'none', beard: false }); if (!m) continue; const p = new THREE.Group(), z = m.size || 1; p.add(m.root); p.scale.setScalar(z * 0.94); p.position.set(x, -0.93, 0.36); H.body.add(p);
    personPlay(m, 'Sitting_Idle_Loop', 0); m.mixer.update(x > 0 ? 0.6 : 2.1); m.root.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    // the helmet: made round the head's own middle, then hung on its bone
    const hat = new THREE.Group(), dome = new THREE.Mesh(new THREE.SphereGeometry(0.142, 24, 16, 0, TAU, 0, Math.PI * 0.62), shell); dome.scale.set(0.94, 1.02, 1.08); hat.add(dome);
    const v = new THREE.Mesh(new THREE.SphereGeometry(0.146, 20, 8, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.34, Math.PI * 0.26), visor); v.scale.set(0.96, 1.02, 1.1); hat.add(v); for (const e of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.03, 16).rotateZ(Math.PI / 2), blk); c.position.set(e * 0.132, -0.035, 0); hat.add(c); }
    const mic = new THREE.Mesh(acTube([[0.13, -0.05, 0.02], [0.11, -0.1, 0.1], [0.03, -0.11, 0.14]], 0.006, 5, 8), blk); hat.add(mic);
    H.crew.push({ m, p, hat, head: m.root.getObjectByName('Head') || m.root.getObjectByName('head'), t: 0 });
  }
  H.g.updateWorldMatrix(true, true);
  for (const c of H.crew) { if (!c.head) continue; const q = new THREE.Vector3(), w = new THREE.Quaternion(), s = new THREE.Vector3(); c.head.matrixWorld.decompose(q, w, s); const gq = H.body.getWorldQuaternion(new THREE.Quaternion()); c.hat.quaternion.copy(w.invert().multiply(gq)); c.hat.scale.setScalar(1 / s.x); const up = new THREE.Vector3(0, 0.085, 0.022).applyQuaternion(c.hat.quaternion).multiplyScalar(1 / s.x); c.hat.position.copy(up); c.head.add(c.hat); }
}
// each blade drags a smear behind it: what an eye or a camera sees of a rotor at speed
function copHeliSmear(R) {
  const t = CHELI.smear || (CHELI.smear = acCanvas(512, 512, (g, W) => { const im = g.createImageData(W, W), D = im.data, c = W / 2; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const dx = (x + 0.5 - c) / c, dy = (c - y - 0.5) / c, q = Math.hypot(dx, dy); if (q > 1 || q < 0.1) continue; let a = Math.atan2(dy, dx) - Math.PI / 2; a = ((a % (TAU / 3)) + TAU / 3) % (TAU / 3); const b = Math.min(a, TAU / 3 - a), e = Math.max(0, 1 - a / 0.95), i = (y * W + x) * 4, tip = q > 0.92; D[i] = tip ? 190 : 26; D[i + 1] = tip ? 150 : 28; D[i + 2] = tip ? 50 : 32; D[i + 3] = (20 + 120 * e * e * smooth(0, 0.05, b)) * smooth(0.1, 0.2, q) * smooth(1, 0.985, q); } g.putImageData(im, 0, 0); }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 4; return m;
}
function copHeliDress(H) {
  H.q = quality; for (const c of H.body.children.slice()) if (!c.userData.keep) H.body.remove(c); H.crew = null;
  if (CHELI.q !== quality) { if (CHELI.skin) CHELI.skin.dispose(); CHELI.skin = copHeliSkin(); CHELI.q = quality; }
  const low = quality === 'low', K = low ? 0.55 : 1, geo = AC.geo['heli' + K] || (AC.geo['heli' + K] = acHeliGeo(K)), far = AC.geo['heli0.42'] || (AC.geo['heli0.42'] = acHeliGeo(0.42));
  const map = CHELI.skin, skin = low ? new THREE.MeshLambertMaterial({ map, alphaTest: 0.5 }) : shiny(new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.3, metalness: 0.12 }));
  const glass = low ? new THREE.MeshLambertMaterial({ color: '#1c2a30', transparent: true, opacity: 0.42, depthWrite: false }) : shiny(new THREE.MeshStandardMaterial({ color: '#0d1719', roughness: 0.04, metalness: 0.35, transparent: true, opacity: 0.36, depthWrite: false }));
  const liner = new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, color: '#3a3d42', side: THREE.BackSide }), navy = low ? new THREE.MeshLambertMaterial({ color: '#141d33' }) : shiny(new THREE.MeshStandardMaterial({ color: '#141d33', roughness: 0.32, metalness: 0.12 }));
  const near = new THREE.Group(), add = (g, m, sh = true) => { const q = new THREE.Mesh(g, m); q.castShadow = sh; q.receiveShadow = true; near.add(q); return q; };
  for (const k in geo) { const m = k === 'skin' ? skin : k === 'glass' ? glass : k === 'skin2' || k === 'fin' || k === 'paint' ? navy : acMat(k, '#141d33', { id: 'copheli' }), q = add(geo[k], m, !['glass', 'red', 'green'].includes(k)); if (k === 'glass') q.renderOrder = 2; }
  add(geo.skin, liner, false); copHeliCabin(near);
  // the outside kit: wire cutters above and below the nose, aerials, loudspeaker, the guard round the tail rotor, a step
  const b = new AcBuild(); b.add('dark', acWing([{ p: [0, 0.62, 1.62], c: 0.16, t: 0.12, up: [1, 0, 0] }, { p: [0, 1.0, 1.86], c: 0.05, t: 0.12, up: [1, 0, 0] }], 4)); b.add('dark', acWing([{ p: [0, -0.88, 2.02], c: 0.16, t: 0.12, up: [1, 0, 0] }, { p: [0, -1.2, 2.24], c: 0.05, t: 0.12, up: [1, 0, 0] }], 4));
  for (const [x, z, h] of [[0, -3.3, 0.34], [0.12, -2.9, 0.22]]) b.add('white', acWing([{ p: [x, 0.52, z], c: 0.14, t: 0.12, up: [1, 0, 0] }, { p: [x, 0.52 + h, z - 0.14], c: 0.07, t: 0.12, up: [1, 0, 0] }], 4)); b.add('white', acTube([[0, 0.14, -3.5], [0, -0.34, -3.72]], 0.008, 4, 2)); b.add('dark', new THREE.CylinderGeometry(0.08, 0.1, 0.05, 14), 0, 0.57, -3.95);
  b.add('metal', acTube([[0.1, 0.4, -5.2], [0.62, 0.42, -5.6], [0.66, 0.42, -6.6], [0.4, 0.42, -7.02], [0.12, 0.42, -6.9]], 0.022, 7, 18)); for (const s of [-1, 1]) { b.add('dark', roundedBox(0.3, 0.2, 0.34, 0.05), s * 0.62, -1.06, -0.55); b.add('metal', acTube([[s * 1.0, 0.44, 0.02], [s * 1.06, 0.4, -0.02], [s * 1.06, 0.1, -0.02], [s * 1.0, 0.06, 0.02]], 0.012, 5, 8)); }
  b.add('metal', acTube([[0.5, -0.98, 1.0], [0.62, -1.12, 1.35], [0.5, -1.14, 1.62]], 0.035, 7, 8)); b.add('dark', new THREE.CylinderGeometry(0.13, 0.15, 0.1, 18), -0.02, -0.9, 1.98); b.add('dark', new THREE.SphereGeometry(0.055, 12, 8), 0, -0.35, 2.6); const kit = b.done(); for (const k in kit) add(kit[k], acMat(k, '#141d33', { id: 'copheli' }));
  // the searchlight in its yoke, and the camera ball: both turn to look at you
  const dk = acMat('dark', '', {}), lampG = new THREE.Group(); lampG.position.set(0.5, -1.27, 1.6); lampG.add(new THREE.Mesh(acTurn([[0.001, -0.2], [0.1, -0.18], [0.17, -0.02], [0.18, 0.18], [0.165, 0.18], [0.155, 0]], 24), dk)); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.16, 24), new THREE.MeshBasicMaterial({ color: '#fff6dc', toneMapped: false })); lens.position.z = 0.15; lampG.add(lens); near.add(lampG);
  const ball = new THREE.Group(); ball.position.set(-0.02, -1.08, 1.98); ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 16), low ? navy : new THREE.MeshStandardMaterial({ color: '#2b2f35', roughness: 0.4, metalness: 0.4 }))); for (const [x, y, r] of [[-0.07, 0.03, 0.062], [0.07, 0.04, 0.045], [0.05, -0.07, 0.03]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 18).rotateX(Math.PI / 2), acMat('glass', '', {})); c.position.set(x, y, 0.165); ball.add(c); } near.add(ball); const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: CHELI.glow, color: '#fff3d6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 })); glare.position.z = 0.3; lampG.add(glare); H.glare = glare;
  const L = new THREE.LOD(); L.addLevel(near, 0); L.addLevel((() => { const g = new THREE.Group(); for (const k in far) { const m = new THREE.Mesh(far[k], k === 'skin' ? skin : k === 'glass' ? acMat('glass', '', {}) : k === 'skin2' || k === 'fin' ? navy : acMat(k, '#141d33', { id: 'copheli' })); m.castShadow = k !== 'red' && k !== 'green'; g.add(m); } return g; })(), 95);
  H.body.add(L); H.lampG = lampG; H.lens = lens; H.ball = ball; H.near = near;
}
function copHeliBuild() {
  const { g, body, rotor, tail } = heliModel('#141d33', { id: 'police' }); body.position.y = 0; rotor.userData.keep = tail.userData.keep = true; for (const c of rotor.children.slice()) if (c.material && c.material.opacity !== undefined && c.material.transparent) rotor.remove(c); rotor.add(copHeliSmear(5.2)); rotor.children[rotor.children.length - 1].position.y = -0.06;
  // lights: a red beacon under it, a white strobe on the fin, each with a glow round it
  const gl = CHELI.glow = acCanvas(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); });
  const lamp = (col, x, y, z, r) => { const q = new THREE.Group(); q.userData.keep = true; q.position.set(x, y, z); q.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }))); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gl, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.scale.setScalar(r); q.add(s); body.add(q); return q; };
  const red = lamp('#ff2a1a', 0, -1.1, -0.2, 2.2), white = lamp('#ffffff', 0, 1.7, -6.5, 2.6);
  // the beam: thick where it leaves the lamp, thin at its edges and toward the ground
  const cone = new THREE.CylinderGeometry(0.16, 7, 40, 40, 1, true); cone.translate(0, -20, 0);
  const beam = new THREE.Mesh(cone, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vN, vP; varying float vY; void main() { vY = -position.y / 40.0; vN = normalMatrix * normal; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); vP = mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform float k; varying vec3 vN, vP; varying float vY; void main() {\n#include <logdepthbuf_fragment>\nfloat f = abs(dot(normalize(vN), normalize(vP))); float a = pow(f, 2.2) * (0.16 + 0.84 * exp(-vY * 5.0)) * smoothstep(1.0, 0.75, vY) * k * smoothstep(1.0, 9.0, -vP.z); gl_FragColor = vec4(vec3(1.0, 0.95, 0.82) * a, 1.0); }' }));
  beam.frustumCulled = false; scene.add(beam); const spot = new THREE.SpotLight('#fff3d0', 0, 140, 0.16, 0.6, 1.2); scene.add(spot); scene.add(spot.target); scene.add(g);
  const H = { g, body, rotor, tail, beam, spot, on: false, x: 0, y: 40, z: 0, vx: 0, vz: 0, red, white, bank: 0, tip: 0, yaw: 0, orb: 0, crew: null }; copHeliDress(H); return H;
}
const _chA = new THREE.Vector3(), _chQ = new THREE.Quaternion(), _chZ = new THREE.Vector3(0, 0, 1);
function copHeliFly(d) {
  const H = heli; if (H.q !== quality) copHeliDress(H); if (!H.crew && H.near) copHeliCrew(H);
  // it rides a circle round where you're about to be: wide while you're moving, tighter once you stop
  const px = S.x + Math.sin(S.psi) * S.v * 1.2, pz = S.z + Math.cos(S.psi) * S.v * 1.2, R = 30 - Math.min(12, Math.abs(S.v) * 0.4); H.orb = Math.atan2(H.x - px, H.z - pz) + 0.55;
  const tx = px + Math.sin(H.orb) * R, tz = pz + Math.cos(H.orb) * R, dx = tx - H.x, dz = tz - H.z, dd = Math.hypot(dx, dz) || 1, sp = Math.min(20 + 2 * stars(), dd * 0.9), f = Math.min(1, d * 1.2), ox = H.vx, oz = H.vz;
  // over the roofs: what's under it, on the way it's going and on the way it wants to go. A roof ahead that's too high: it holds back and climbs first
  let top = 38, wall = 0; for (const [ux, uz, r] of [[H.vx, H.vz, [0, 0.7, 1.4, 2.2, 3.2]], [dx / dd * sp, dz / dd * sp, [0.6, 1.3, 2.2]]]) for (const t of r) { const x = H.x + ux * t, z = H.z + uz * t, b = solidBuildingAt(x, z, 8); if (b < 0) continue; const h = roofTop(b, x, z); top = Math.max(top, h + 13); if (H.y < h + 6) wall = Math.max(wall, 1 - t / 3.6); }
  const go = 1 - wall, f2 = wall ? Math.min(1, d * 4) : f; H.vx += (dx / dd * sp * go * go - H.vx) * f2; H.vz += (dz / dd * sp * go * go - H.vz) * f2; H.x += H.vx * d; H.z += H.vz * d;
  H.vy = lerp(H.vy || 0, clamp((top - H.y) * 0.9, -7, 26), Math.min(1, d * 2.5)); H.y += H.vy * d;
  // it leans the way it's being pushed: nose down to go, over on its side to turn
  const v = Math.hypot(H.vx, H.vz), want = v > 5 ? Math.atan2(H.vx, H.vz) : Math.atan2(S.x - H.x, S.z - H.z); H.yaw += wrapPi(want - H.yaw) * Math.min(1, d * 1.8); const s = Math.sin(H.yaw), c = Math.cos(H.yaw), ax = d > 0 ? (H.vx - ox) / d : 0, az = d > 0 ? (H.vz - oz) / d : 0, fw = ax * s + az * c, sd = ax * c - az * s, k = Math.min(1, d * 2.2);
  H.tip += (clamp(fw * 0.07 + (H.vx * s + H.vz * c) * 0.007, -0.25, 0.3) - H.tip) * k; H.bank += (clamp(-sd * 0.09, -0.42, 0.42) - H.bank) * k; const T = simTime;
  H.g.position.set(H.x, H.y + Math.sin(T * 1.1) * 0.15, H.z); H.g.rotation.set(H.tip + Math.sin(T * 0.9) * 0.012, H.yaw, H.bank + Math.sin(T * 1.3) * 0.014, 'YXZ'); H.rotor.rotation.y += d * 41; H.tail.rotation.x += d * 90;
  const b = (T * 0.95) % 1, w = (T * 1.1 + 0.4) % 1; H.red.visible = b < 0.16; H.white.visible = w < 0.05 || (w > 0.12 && w < 0.17); const nt = Math.max(0.25, DAY.lit || 0); H.red.children[1].material.opacity = H.white.children[1].material.opacity = nt;
  const near = camera.position.distanceTo(H.g.position); if (H.crew && near < 45) for (const q of H.crew) { q.t += d; if (near > 16 && q.t < 0.06) continue; q.m.mixer.update(q.t); q.t = 0; }
  if (H.crew) for (const q of H.crew) q.p.visible = near < 95;
  // the light and the camera find you
  H.g.updateMatrixWorld(true); for (const [o, r] of [[H.lampG, 1], [H.ball, 0.7]]) { if (!o) continue; _chA.set(S.x, 0.8, S.z).sub(H.g.position).applyQuaternion(_chQ.copy(H.g.quaternion).invert()).sub(o.position).normalize(); o.quaternion.slerp(_chQ.setFromUnitVectors(_chZ, _chA), Math.min(1, d * 6 * r)); }
}
// it turns up already above whatever stands round there (map heights: that far off the buildings may not be drawn yet)
function copHeliStart(x, z) { let y = 60; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const b = buildingAt(x + i * 22, z + j * 22, 4); if (b >= 0) y = Math.max(y, MAP.bH[b] + 16); } return y; }
function copHeliLight() {
  const H = heli, lit = H.on, n = Math.max(DAY.lit || 0, C.night ? 1 : C.dusk ? 0.7 : 0, WX.rain * 0.5); H.beam.visible = lit && n > 0.03; H.spot.intensity = lit ? lerp(0, 3.4, n) : 0; if (!lit) return; if (H.lens) H.lens.material.color.setScalar(lerp(0.5, 2.2, n));
  if (H.glare) { const q = _chA.set(0, 0, 1).applyQuaternion(H.lampG.getWorldQuaternion(_chQ)), v = tmp.copy(camera.position).sub(H.g.position), l = v.length(), a = Math.max(0, q.dot(v) / l); H.glare.material.opacity = Math.pow(a, 60) * n * 0.95; H.glare.scale.setScalar(1.2 + l * 0.09); H.glare.visible = n > 0.03; }
  if (!H.beam.visible) return; const p = H.lampG ? H.lampG.getWorldPosition(_chA) : _chA.copy(H.g.position); H.spot.position.copy(p); H.spot.target.position.set(S.x, 0, S.z);
  const dx = S.x - p.x, dy = -p.y, dz = S.z - p.z, len = Math.hypot(dx, dy, dz) || 1, w = clamp(len / 55, 0.6, 1.4); H.beam.position.copy(p); H.beam.scale.set(w, len / 40, w); H.beam.quaternion.setFromUnitVectors(tmp.set(0, -1, 0), tmp2.set(dx / len, dy / len, dz / len)); H.beam.material.uniforms.k.value = 0.2 * n * (1 + WX.rain * 0.6 + WX.fog);
}
