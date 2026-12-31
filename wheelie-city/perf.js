'use strict';
// Wheelie City — keeping it smooth. Nothing here changes what you see, only when the work gets done.
//   shadersReady()      waits (without holding up the page) until every shader the city needs is built
//   settle(g)           a finished city tile: it never moves again, so nobody has to work out where it is every frame,
//                       (shadowShape: its shadows are one shape)
//                       and each batch of copies in it (trees, poles) knows how far it reaches, so it's skipped behind you
//   governFrame(ms)     aims for 60 frames a second: times the graphics card, and draws finer or coarser, nearer or further
//   perfFrame()         sends pictures to the graphics card before they're first seen, one a frame, and squeezes the big
//                       ones there to a quarter of the memory (BC7)
// The three.js side of this is in lib/three.r128.js (made by tools/patch_three.mjs).
const PERF = { waiting: 0, packed: 0, saved: 0 };

// ---------------------------------------------------------------- shaders, built in the background
// ask for every shader the scene uses now, also of things behind you or hidden, with the target the scene is drawn into
// (the answer is part of the shader). Asking is quick; the driver works through them on other processor cores.
function askShaders(root = scene) {
  const seen = new Set(), list = [];
  root.traverse((o) => {
    if (!o.material) return;
    const k = `${o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : ''}${o.isSkinnedMesh ? 's' : ''}${o.geometry && o.geometry.attributes.color ? o.geometry.attributes.color.itemSize : ''}|`;
    let add = false; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!seen.has(k + m.uuid)) { seen.add(k + m.uuid); add = true; }
    if (add) list.push(o);
  });
  const rt = renderer.getRenderTarget();
  try { scene.traverse = (f) => list.forEach(f); renderer.setRenderTarget(GFX.on && GFX.rt ? GFX.rt : composer ? composer.renderTarget1 : screenRT()); renderer.compile(scene, camera); } finally { delete scene.traverse; renderer.setRenderTarget(rt); }
}
async function shadersReady() {
  askShaders();
  const t0 = performance.now(); let calm = 0;
  // (the first pictures also ask for the shadows' and the particles' shaders: done when three frames in a row left nothing out)
  PERF.loading = true;
  while (calm < 3 && performance.now() - t0 < 60000) {
    await new Promise((r) => requestAnimationFrame(r));
    const left = renderer.info.programs.reduce((n, p) => n + (p.isReady() ? 0 : 1), 0);
    calm = left || PERF.waiting ? 0 : calm + 1;
    if (left) mapStatus(`Preparing graphics… ${left} to go`);
  }
  PERF.loading = false;
}

// ---------------------------------------------------------------- things that stand still
const _pfB = new THREE.Box3(), _pfV = new THREE.Vector3(), _pfM = new THREE.Matrix4();
// (a tile's walls, roofs and posts throw their shadows as one shape: a shadow doesn't care what a wall is made of)
function* shadowShape(g, disp) {
  const by = new Map();
  for (const o of g.children) if (o.isMesh && !o.isInstancedMesh && o.castShadow && o.visible && !o.customDepthMaterial && !Array.isArray(o.material) && !o.material.transparent && !(o.material.alphaTest > 0)) { const k = o.material.shadowSide === null ? o.material.side : 's' + o.material.shadowSide; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
  for (const L of by.values()) {
    if (L.length < 2) continue; yield;
    const G = L.map((o) => o.geometry), P = new Float32Array(3 * G.reduce((n, q) => n + (q.index || q.attributes.position).count, 0)), v = new THREE.Vector3(); let at = 0;
    L.forEach((o, k) => {
      const p = G[k].attributes.position, ix = G[k].index; o.updateMatrix(); const e = o.matrix.elements, plain = e[0] === 1 && e[5] === 1 && e[10] === 1;
      if (!ix && plain && !p.isInterleavedBufferAttribute) { P.set(p.array, at); if (e[12] || e[13] || e[14]) for (let i = at; i < at + p.count * 3; i += 3) { P[i] += e[12]; P[i + 1] += e[13]; P[i + 2] += e[14]; } at += p.count * 3; }
      else for (let i = 0, n = (ix || p).count; i < n; i++, at += 3) v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrix).toArray(P, at);
      o.castShadow = false;
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, L[0].material); m.castShadow = true; m.shadowOnly = true; g.add(m); disp.push(geo);
  }
}
function settle(g) {
  g.updateMatrixWorld(true); const all = new THREE.Box3(), one = new THREE.Sphere(), bx = new THREE.Box3();
  g.traverse((o) => {
    if (o.isSprite) { all.expandByPoint(_pfV.setFromMatrixPosition(o.matrixWorld).addScalar(14)); all.expandByPoint(_pfV.subScalar(28)); return; }
    if (!o.isMesh) return;
    const geo = o.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere();
    if (!o.isInstancedMesh) { if (geo.boundingSphere.radius >= 0) all.union(one.copy(geo.boundingSphere).applyMatrix4(o.matrixWorld).getBoundingBox(bx)); return; }
    if (!o.count) return;
    const r = geo.boundingSphere.radius + geo.boundingSphere.center.length(); let big = 0; _pfB.makeEmpty();
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _pfM); big = Math.max(big, _pfM.getMaxScaleOnAxis()); _pfB.expandByPoint(_pfV.setFromMatrixPosition(_pfM)); }
    const s = _pfB.getBoundingSphere(new THREE.Sphere()); s.radius += r * big + 1.5;          // (and a little for the wind)
    o.worldSphere = s.applyMatrix4(o.matrixWorld); o.frustumCulled = true; all.union(o.worldSphere.getBoundingBox(bx));
  });
  g.worldSphere = all.isEmpty() ? null : all.getBoundingSphere(new THREE.Sphere()); g.still = true;
  // what lies wholly under the street (tunnels, platforms and what stands on them)
  const low = []; for (const o of g.children) if (o.isMesh && !o.isInstancedMesh && !o.shadowOnly && o.visible) {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = bx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld), lie = HGT.h ? Math.min(GH(b.min.x, b.min.z), GH(b.max.x, b.min.z), GH(b.min.x, b.max.z), GH(b.max.x, b.max.z), GH((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2)) : 0;
    if (b.max.y < lie - 2.5 && b.min.y > lie - 40) { o.under = one.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld).clone(); low.push(o); }
  }
  g.low = low.length ? low : null; UNDER.t = 0;
}
// it's only drawn when you're down there yourself, or near enough to look down the stairs
const UNDER = { t: 0, in: false };
const underStreet = () => camera.position.y < (HGT.h ? GH(camera.position.x, camera.position.z) : 0) - 0.6;
function underFrame() {
  const now = performance.now(), c = camera.position, down = underStreet(); if (down === UNDER.in && now - UNDER.t < 300) return; UNDER.t = now; UNDER.in = down;
  for (const g of scene.children) if (g.low) for (const o of g.low) o.visible = down || o.under.distanceToPoint(c) < 45;
  for (const t of trains) for (const r of t.cars) { const p = r.position; r.visible = down || p.y > (HGT.h ? GH(p.x, p.z) : 0) - 6 || p.distanceTo(c) < 60; }
}

// ---------------------------------------------------------------- sixty frames a second
// Two things can hold a frame up: the processor (working out the city, giving orders) and the graphics card (filling in the
// pixels). The card is timed (GPUT), so each gets the cure that helps:
//   the card has time to spare     the picture is drawn finer than the screen and shrunk to fit: smooth edges, clear detail
//                                  far off. A step at a time, up to finest(), and it's remembered for next time
//   the card is busy, frames long  less resolution: back to the screen's own, then 0.9 of it, 0.8 if it's bad, less if very bad
//   the processor is the slow one  resolution wouldn't help, so it stays; the draw distance comes in
// Each step is a trial: one that didn't help is taken back and left alone for a few minutes (then something else was holding
// it up, or the screen itself runs at 30), and one that had to be repeated soon after it was undone is undone less eagerly
// each time, so the picture doesn't keep changing.
const GPUT = { ext: undefined, q: null, on: false, n: 0, none: 0, list: [], slope: null };
// (one frame in eight. The time runs from the first order to the last pixel, waiting for orders included: never less than the
// card's own. What one more million pixels costs, slope, is learnt when the resolution changes, and is the card's alone)
function gpuStart() {
  const G = GPUT; if (G.ext === null || G.on) return; const gl = renderer.getContext();
  if (G.ext === undefined) { G.ext = renderer.capabilities.isWebGL2 && gl.getExtension('EXT_disjoint_timer_query_webgl2') || null; if (!G.ext) return; }
  if (G.q) {
    if (!gl.getQueryParameter(G.q, gl.QUERY_RESULT_AVAILABLE)) return;
    const ms = gl.getQueryParameter(G.q, gl.QUERY_RESULT) / 1e6, bad = gl.getParameter(G.ext.GPU_DISJOINT_EXT); gl.deleteQuery(G.q); G.q = null;
    if (!bad && ms > 0 && ms < 500) { G.list.push(ms); if (G.list.length > 9) G.list.shift(); }
  }
  if (++G.n % 8) return; G.q = gl.createQuery(); if (!G.q) return; gl.beginQuery(G.ext.TIME_ELAPSED_EXT, G.q); G.on = true;
}
function gpuStop() { if (!GPUT.on) return; GPUT.on = false; renderer.getContext().endQuery(GPUT.ext.TIME_ELAPSED_EXT); }
const gpuTime = () => (GPUT.list.length < 5 ? 0 : [...GPUT.list].sort((a, b) => a - b)[GPUT.list.length >> 1]);          // (0: not known)
const stageMP = () => Math.max(0.01, stage.clientWidth * stage.clientHeight / 1e6);
// the most it's ever drawn at, in pixels for each of the page's: [how much finer than the screen, how many million in all]
const FINE = { low: null, med: [1.25, 3], high: [1.75, 5], ultra: [2, 6.5] };
function finest() { const own = maxPixelRatio(), F = FINE[quality]; return F ? Math.max(own, Math.min(F[0] * own, Math.sqrt(F[1] / stageMP()))) : own; }
function startFine() {          // where it got to last time
  const v = store.get('wc-fine', null); GPUT.list = []; GPUT.slope = null; if (!v || v.q !== quality || !(v.pr > 0) || stageMP() < 0.1) return 0;
  GPUT.slope = v.slope >= 0 ? v.slope : null; return Math.min(v.pr, finest());
}
const GOVN = { trial: null, no: { res: 0, far: 0, fine: 0 }, up: 0, wait: 4, calm: 0, warm: 0 };
function governFrame(ms, active) {
  if (!renderer) return;
  GOV.ema += (Math.min(ms, 100) - GOV.ema) * 0.05; GOV.t += ms / 1000;
  if (!active || GOV.t < 1.5) return;
  GOV.t = 0; const now = performance.now() / 1000, e = GOV.ema, maxPr = maxPixelRatio(), top = finest(), dpr = devicePixelRatio || 1;
  const at = (k) => Math.min(maxPr, k * dpr), soft = at(dpr > 1.6 ? 0.8 : 0.9), hard = at(dpr > 1.6 ? 0.7 : 0.8), last = at(dpr > 1.6 ? 0.55 : 0.66); let pr = GOV.pr;
  const G = GPUT, g = gpuTime(), mp = (r) => stageMP() * r * r, per = Math.min(16.7, PACE.per || 16.7), own = G.slope !== null ? Math.min(g, G.slope * mp(pr)) : g, busy = !g || own > per * 0.6, keep = (r) => store.set('wc-fine', { q: quality, pr: r, slope: G.slope });
  // (the first seconds of a ride stutter while the card's driver settles in, and mean nothing; and with no timing yet, wait for it)
  if ((GOVN.warm += 1.5) < 12 && e < 28) return;
  if (!g && G.ext) { if ((G.none += 1.5) > 9) { G.ext = null; G.on = false; } return; } G.none = 0;
  const T = GOVN.trial; GOVN.trial = null;
  if (T && T.g && g && T.what !== 'far') G.slope = Math.max(0, (g - T.g) / (mp(pr) - mp(T.pr)));
  if (T && T.what === 'fine') {
    if (e > Math.max(per * 1.1, T.was * 1.06) || g > per * 0.85) { pr = T.pr; GOVN.no.fine = now + 240; }
    keep(pr);
  }
  else if (T && e > 18.5 && e > T.was * 0.96) { if (T.what === 'res') pr = T.pr; else GOV.dropRadius = T.far; GOVN.no[T.what] = now + 180; }
  else if (pr > top + 0.01) pr = top;
  else if (pr > maxPr + 0.01 && (e > 18.5 ? busy : g > per * 0.95 && own > per * 0.6)) { pr = maxPr; GOVN.no.fine = now + 240; GOVN.calm = 0; if (g) keep(pr); }
  else if (e > 18.5) {
    if (GOVN.up && now - GOVN.up < 15) GOVN.wait = Math.min(120, GOVN.wait * 2.5);
    GOVN.up = GOVN.calm = 0;
    const to = e > 32 ? last : e > 22 ? hard : soft;
    if (busy && pr > to + 0.01 && now > GOVN.no.res) { GOVN.trial = { what: 'res', was: e, pr, g }; pr = to; }
    else if (GOV.dropRadius < 2 && e > 20 && now > GOVN.no.far) { GOVN.trial = { what: 'far', was: e, far: GOV.dropRadius }; GOV.dropRadius++; }
    else if (!busy && pr < maxPr) pr = maxPr;
  } else if (e < 17.6 && (GOVN.calm += 1.5) > GOVN.wait) {
    GOVN.calm = 0; const p0 = pr, d0 = GOV.dropRadius;
    if (pr < maxPr - 0.01 && !busy) pr = maxPr;
    else if (pr < soft - 0.01) pr = Math.min(soft, pr * 1.08);
    else if (GOV.dropRadius > 0) GOV.dropRadius--;
    else if (pr < maxPr) pr = Math.min(maxPr, pr * 1.12);
    else if (pr < top - 0.04 && g && now > GOVN.no.fine && e < per * 1.08) {
      const to = Math.min(top, pr + 0.25 * maxPr); if (g + (G.slope ?? g * 0.6 / mp(pr)) * (mp(to) - mp(pr)) < per * 0.8) { GOVN.trial = { what: 'fine', was: e, pr, g }; pr = to; }
    }
    if ((pr !== p0 || GOV.dropRadius !== d0) && !GOVN.trial) GOVN.up = now;
  }
  if (Math.abs(pr - GOV.pr) > 0.01) { GOV.pr = pr; G.list = []; renderer.setPixelRatio(pr); resize(); }
}

// ---------------------------------------------------------------- sparing the processor
// how many pictures a second: a whole number of the screen's own beats, so they come evenly (240 Hz: every fourth, 144: every
// second). Half as many while you're in a menu, on the map or in another window
const PACE = { cap: 60, iv: 16.7, seen: 0, last: 0, ease: 1 }; { const c = store.get('wc-fps', 60); if ([60, 120, 0].includes(c)) PACE.cap = c; }
function paceDue(now) {
  const P = PACE, d = now - P.seen; P.seen = now; if (d > 1 && d < 60) P.iv += (d - P.iv) * (d < P.iv ? 0.2 : 0.003);          // (the shortest gaps are the screen's; longer ones are ours)
  const idle = !(state === 'play' && !mapOpen || state === 'wardrobe' || GAR.on) || !document.hasFocus(), cap = idle ? 30 : P.cap; if (!cap) { P.last = now; P.ease = 1; return true; }
  const n = Math.max(1, Math.round(1000 / cap / P.iv)), per = n * P.iv; if (!idle) P.per = per; P.ease = Math.min(1, 1000 / 60 / per); if (now - P.last < per - P.iv * 0.5) return false; P.last = now; return true;
}
// a bone is never drawn, only what hangs on it (a cup, a hat): the renderer passes by those with nothing on them
{ const O = THREE.Object3D.prototype, add = O.add, remove = O.remove, drawn = (o) => o.isMesh || o.isSprite || o.isLight || o.isLine || o.isPoints || o.carries || o.children.some(drawn);
  const mark = (o) => { for (; o && (o.isBone || o.parent && o.parent.isBone); o = o.parent) { const c = o.children.some(drawn); if (!!o.carries === c) break; o.carries = c; } };
  O.add = function (...a) { add.apply(this, a); if (this.isBone || this.parent && this.parent.isBone) mark(this); return this; }; O.remove = function (...a) { remove.apply(this, a); if (this.isBone || this.parent && this.parent.isBone) mark(this); return this; }; }
// whoever is out of the picture, and whose shadow is too, isn't walked through, posed or sent to the card
const _csF = new THREE.Frustum(), _csM = new THREE.Matrix4(), _csS = new THREE.Sphere();
function crowdSleep() {
  camera.updateMatrixWorld(); _csF.setFromProjectionMatrix(_csM.multiplyMatrices(camera.projectionMatrix, _csM.copy(camera.matrixWorld).invert()));
  const len = quality === 'low' ? 0 : Math.min(14, 1.9 * Math.hypot(SUN.x, SUN.z) / Math.max(0.12, SUN.y)), h = Math.hypot(SUN.x, SUN.z) || 1, sx = -SUN.x / h * len / 2, sz = -SUN.z / h * len / 2;
  for (const p of peds) { if (!p.on) continue; const g = p.g.position; _csS.center.set(g.x, g.y + 0.9, g.z); _csS.radius = 2.2; let see = _csF.intersectsSphere(_csS); if (!see && len) { _csS.center.set(g.x + sx, g.y, g.z + sz); _csS.radius = 1.5 + len / 2; see = _csF.intersectsSphere(_csS); } const F = p.model && p.model.folk; p.g.asleep = !see && !(F && F.rag);
    // sitting, and between two steps of the movement: every bone is where it was
    if (F && see) { F.bones[0].still = !!p.seat && !F.rag && F.poses === F.shown && F.at === g.x + g.z; F.shown = F.poses; F.at = g.x + g.z; } }
}
// a body that hasn't moved since the last picture isn't worked out or sent to the card again (hips, head, hands and a foot tell)
const _bsAt = ['pelvis', 'Head', 'wrist_l', 'wrist_r', 'neck_01'];
function boneSaver(sk, bones) {
  const w = _bsAt.map((n) => bones.find((b) => b.name === n)).filter((b) => b).concat(bones[bones.length - 1]), was = new Float64Array(w.length * 16), upd = sk.update;
  sk.update = function () { let same = !!sk.boneTexture && sk._sent; for (let i = 0, o = 0; i < w.length; i++) { const e = w[i].matrixWorld.elements; for (let j = 0; j < 16; j++, o++) if (was[o] !== e[j]) { was[o] = e[j]; same = false; } } if (!same) { upd.call(sk); sk._sent = !!sk.boneTexture; } };
}
// how much of a movement to do now (-1: none yet): asleep, four times a second; far off, twenty-five
function folkRest(m, d) {
  const F = m.folk, g = m.root.parent && m.root.parent.parent, gap = g && g.asleep ? 0.25 : F.lod === 2 && !F.near ? 0.038 : 0; if (!gap || !(d > 0)) { d += F.owed || 0; F.owed = 0; F.poses = (F.poses || 0) + 1; return d; }
  F.owed = (F.owed || 0) + d; if (F.owed < gap) return -1; d = F.owed; F.owed = 0; F.poses = (F.poses || 0) + 1; return d;
}

// ---------------------------------------------------------------- pictures, sent ahead and squeezed
const PICS = { fresh: new Map(), due: new Set(), n: 0, job: null, bc7: null };
const _pcNow = () => performance.now();
if (renderer) {
  const gone = (e) => { PICS.fresh.delete(e.target); PICS.due.delete(e.target); };
  THREE.Object3D.onFresh = (t) => { t.addEventListener('dispose', gone); if (!t.isDataTexture && !t.isVideoTexture && !t.isRenderTargetTexture && !renderer.properties.get(t).__webglTexture) PICS.fresh.set(t, _pcNow()); };
  THREE.Object3D.onUpload = (t) => { PICS.fresh.delete(t); t._ups = (t._ups || 0) + 1; t._upAt = _pcNow(); if (t._ups === 1 && t.image && t.image.width * t.image.height >= 131072) PICS.due.add(t); else PICS.due.delete(t); };          // (one that's redrawn as you play stays as it is)
  PICS.bc7 = renderer.capabilities.isWebGL2 && renderer.getContext().getExtension('EXT_texture_compression_bptc');
  if (!PICS.bc7 && (quality === 'low' || quality === 'med')) THREE.Object3D.maxTex = 2048;          // (phones and small laptops that can't squeeze them: no giants)
}
function perfFrame() {
  if (!renderer) return;
  PICS.n++; const now = _pcNow(), end = now + (PERF.loading ? 10 : 0.5); let sent = false;
  // half a second after it came (whoever asked for it has set it up by then)
  for (const [t, at] of PICS.fresh) {
    if (!PERF.loading && now - at < 500) break;
    PICS.fresh.delete(t); const im = t.image; if (!im || !(im.width > 0)) continue;
    renderer.initTexture(t); sent = true; if (_pcNow() > end) break;
  }
  // (riding, squeezing waits for a frame with time to spare, or takes a turn now and then)
  const busy = state === 'play' && S.v > 1 && (TJOB || GOV.ema > 14.5 && PICS.n % 40);
  if (!sent && PICS.bc7 && !PERF.loading) { if (!busy || PICS.job && PICS.job.todo && GOV.ema < 14.5) packStep(now); }
  else if (PICS.bc7 && !PICS.enc) PICS.enc = packProgram(renderer.getContext());          // (its shader is built in the background too)
  // (and tried out on a scrap while the game loads: the card finishes building it only when it's first used, which takes most of a second)
  else if (PICS.bc7 && PERF.loading && !PICS.enc.warm && packReady(renderer.getContext())) { PICS.enc.warm = true; packWarm(renderer.getContext()); }
}
// one picture at a time: encode every size of it on the card, wait until that's done, then swap it in, a size a frame
const _glWrap = { 1000: 10497, 1001: 33071, 1002: 33648 }, _glFilt = { 1003: 9728, 1004: 9984, 1005: 9986, 1006: 9729, 1007: 9985, 1008: 9987 };
function packStep(now) {
  const gl = renderer.getContext(), J = PICS.job;
  if (!J) {
    if (PICS.n % 6 || !PICS.due.size || !packReady(gl)) return;
    // (the biggest first: those are done while you're still in the menu)
    const L = [...PICS.due].filter((t) => now - t._upAt > 3000).sort((a, b) => (b.image ? b.image.width * b.image.height : 0) - (a.image ? a.image.width * a.image.height : 0));
    for (const t of L) {
      PICS.due.delete(t);
      const P = renderer.properties.get(t), im = t.image; if (!P.__webglTexture || !im) continue;
      const w = Math.min(im.width, THREE.Object3D.maxTex || 1e9), h = im.height, mips = _glFilt[t.minFilter] > 9729;
      if (w !== im.width || w % 4 || h % 4 || w * h < 131072 || w > 8192 || h > 8192 || t.type !== THREE.UnsignedByteType || (t.format !== THREE.RGBAFormat && t.format !== THREE.RGBFormat) || t.magFilter === THREE.NearestFilter || (mips && !t.generateMipmaps) || t.isCubeTexture || t.isCompressedTexture || t.isDepthTexture) continue;
      packBegin(gl, t, P, w, h, mips); return;
    }
    return;
  }
  if (J.todo) { packSome(gl, J); return; }
  if (J.sync) { const s = gl.clientWaitSync(J.sync, 0, 0); if (s === gl.TIMEOUT_EXPIRED && now - J.at < 4000) return; gl.deleteSync(J.sync); J.sync = null;
    // how far off it came out (mean square, of 255): masks and some bump maps don't take to it, those stay as they were
    const f = new Float32Array(4); gl.bindBuffer(gl.COPY_READ_BUFFER, J.pbo); gl.getBufferSubData(gl.COPY_READ_BUFFER, J.err, f); gl.bindBuffer(gl.COPY_READ_BUFFER, null); J.bad = !(f[0] < 30); return; }
  // (changed or gone meanwhile: forget it)
  if (J.bad || J.P.__webglTexture !== J.old || J.t._ups !== 1) { gl.deleteBuffer(J.pbo); if (J.tex) gl.deleteTexture(J.tex); PICS.job = null; return; }
  const A = renderer.extensions.get('EXT_texture_filter_anisotropic'); renderer.state.activeTexture(gl.TEXTURE0);
  if (!J.tex) {
    J.tex = gl.createTexture(); renderer.state.bindTexture(gl.TEXTURE_2D, J.tex);
    const p = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v), t = J.t;
    p(gl.TEXTURE_WRAP_S, _glWrap[t.wrapS]); p(gl.TEXTURE_WRAP_T, _glWrap[t.wrapT]); p(gl.TEXTURE_MIN_FILTER, _glFilt[t.minFilter]); p(gl.TEXTURE_MAG_FILTER, _glFilt[t.magFilter]);
    if (A && t.anisotropy > 1) gl.texParameterf(gl.TEXTURE_2D, A.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(t.anisotropy, renderer.capabilities.getMaxAnisotropy()));
  } else renderer.state.bindTexture(gl.TEXTURE_2D, J.tex);
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, J.pbo); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  let bytes = 0;          // (a big one alone, the small ones together)
  while (J.k < J.lv.length && (!bytes || bytes + J.lv[J.k].size < 1.5e6)) { const L = J.lv[J.k]; gl.compressedTexImage2D(gl.TEXTURE_2D, J.k, PICS.bc7.COMPRESSED_RGBA_BPTC_UNORM_EXT, L.w, L.h, 0, L.size, L.at); bytes += L.size; J.k++; }
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); renderer.state.unbindTexture();
  if (J.k < J.lv.length) return;
  gl.deleteBuffer(J.pbo); gl.deleteTexture(J.old); J.P.__webglTexture = J.tex; J.t._packed = true; PERF.packed++; PERF.saved += J.w * J.h * 3 * (J.lv.length > 1 ? 4 / 3 : 1); PICS.job = null;
}
function packBegin(gl, t, P, w, h, mips) {
  const E = PICS.enc, lv = []; let at = 0;
  for (let k = 0, a = w, b = h; ; k++, a = Math.max(1, a >> 1), b = Math.max(1, b >> 1)) { const bw = (a + 3) >> 2, bh = (b + 3) >> 2, size = bw * bh * 16; lv.push({ w: a, h: b, bw, bh, size, at }); at += size; if (!mips || (a === 1 && b === 1)) break; }
  const pbo = gl.createBuffer(), rt = renderer.getRenderTarget(), tg = gl.createTexture(), te = gl.createTexture(), fb = gl.createFramebuffer(), fe = gl.createFramebuffer(), top = Math.floor(Math.log2(Math.max(lv[0].bw, lv[0].bh)));
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, at + 16, gl.STREAM_COPY);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tg); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, lv[0].bw, lv[0].bh);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tg, 0);
  gl.bindTexture(gl.TEXTURE_2D, te); gl.texStorage2D(gl.TEXTURE_2D, top + 1, gl.R16F, lv[0].bw, lv[0].bh); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, te, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); renderer.resetState(); renderer.setRenderTarget(rt);
  // in strips, one a frame, so a big one never holds up the picture: [size, from row, rows]
  const todo = []; lv.forEach((L, k) => { const rows = Math.max(1, Math.floor(PACK_ONCE / L.bw)); for (let y = 0; y < L.bh; y += rows) todo.push([k, y, Math.min(rows, L.bh - y)]); });
  PICS.job = { t, P, old: P.__webglTexture, pbo, lv, err: at, k: 0, w, h, todo, tg, te, fb, fe, top, sync: null, at: _pcNow(), tex: null };
}
const PACK_ONCE = 49152;          // blocks a frame
function packSome(gl, J) {
  const E = PICS.enc, rt = renderer.getRenderTarget(), { lv, tg, te, fb, fe, top } = J;
  if (J.P.__webglTexture !== J.old || J.t._ups !== 1) { gl.deleteBuffer(J.pbo); gl.deleteFramebuffer(fb); gl.deleteFramebuffer(fe); gl.deleteTexture(tg); gl.deleteTexture(te); PICS.job = null; return; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(E.p); gl.bindVertexArray(E.vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, J.old); gl.uniform1i(E.src, 0);
  for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(c); gl.colorMask(true, true, true, true);
  gl.enable(gl.SCISSOR_TEST); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, J.pbo); let n = 0;
  while (J.todo.length && (!n || n + J.todo[0][2] * lv[J.todo[0][0]].bw <= PACK_ONCE)) {
    const [k, y, rows] = J.todo.shift(), L = lv[k]; n += rows * L.bw; gl.drawBuffers(k ? [gl.COLOR_ATTACHMENT0, gl.NONE] : [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, L.bw, L.bh); gl.scissor(0, y, L.bw, rows); gl.uniform1i(E.lod, k); gl.uniform2i(E.top, L.w - 1, L.h - 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, y, L.bw, rows, gl.RGBA_INTEGER, gl.UNSIGNED_INT, L.at + y * L.bw * 16);
  }
  gl.disable(gl.SCISSOR_TEST);
  if (J.todo.length) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, null); renderer.resetState(); renderer.setRenderTarget(rt); return; }
  // the error, averaged down to one number, goes after the picture
  J.todo = null; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, te); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, fe); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, te, top); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, J.err); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindVertexArray(null); gl.deleteFramebuffer(fb); gl.deleteFramebuffer(fe); gl.deleteTexture(tg); gl.deleteTexture(te);
  J.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); J.at = _pcNow(); gl.flush(); renderer.resetState(); renderer.setRenderTarget(rt);
}
function packWarm(gl) {
  const E = PICS.enc, rt = renderer.getRenderTarget(), T = [0, 1, 2].map(() => gl.createTexture()), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE1); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.bindTexture(gl.TEXTURE_2D, T[0]); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, 2, 2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T[0], 0);
  gl.bindTexture(gl.TEXTURE_2D, T[1]); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, 2, 2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, T[1], 0); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.useProgram(E.p); gl.bindVertexArray(E.vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T[2]); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 8, 8); gl.uniform1i(E.src, 0); gl.uniform1i(E.lod, 0); gl.uniform2i(E.top, 7, 7); gl.viewport(0, 0, 2, 2);
  for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST]) gl.disable(c); gl.colorMask(true, true, true, true);
  for (const b of [gl.COLOR_ATTACHMENT1, gl.NONE]) { gl.drawBuffers([gl.COLOR_ATTACHMENT0, b]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, null); gl.deleteFramebuffer(fb); for (const t of T) gl.deleteTexture(t); gl.flush(); renderer.resetState(); renderer.setRenderTarget(rt);
}
// BC7 mode 6: a block of 4 x 4 is two colours (seven bits a channel and one shared) and for each pixel how far it lies
// between them, in sixteen steps. The two colours: the ends of the line that runs best through the block's own, then fitted once.
function packProgram(gl) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 q = vec2( float( ( gl_VertexID << 1 ) & 2 ), float( gl_VertexID & 2 ) ); gl_Position = vec4( q * 2.0 - 1.0, 0.0, 1.0 ); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D src; uniform int lod; uniform ivec2 top; layout( location = 0 ) out uvec4 bits; layout( location = 1 ) out vec4 off;
const float W[16] = float[16]( 0.0, 4.0, 9.0, 13.0, 17.0, 21.0, 26.0, 30.0, 34.0, 38.0, 43.0, 47.0, 51.0, 55.0, 60.0, 64.0 );
vec4 px[16]; int ix[16]; uvec4 B = uvec4( 0u );
void put( uint v, int at, int n ) { int w = at >> 5, s = at & 31; B[ w ] |= v << s; if ( s + n > 32 ) B[ w + 1 ] |= v >> ( 32 - s ); }
// a colour onto what can be stored: seven bits a channel, the eighth shared by all four
uvec4 snap( vec4 c, bool solid, out uint pb ) {
  vec4 a = clamp( floor( c * 0.5 + 0.5 ), 0.0, 127.0 ), b = clamp( floor( ( c - 1.0 ) * 0.5 + 0.5 ), 0.0, 127.0 ), da = a * 2.0 - c, db = b * 2.0 + 1.0 - c;
  if ( solid ) { pb = 1u; b.a = 127.0; return uvec4( b ); }
  pb = dot( db, db ) < dot( da, da ) ? 1u : 0u; return uvec4( pb == 1u ? b : a );
}
float fit( uvec4 q0, uvec4 q1, uint p0, uint p1 ) {
  vec4 a = vec4( q0 * 2u + p0 ), b = vec4( q1 * 2u + p1 ), d = b - a; float L = max( dot( d, d ), 1e-3 ), err = 0.0;
  for ( int i = 0; i < 16; i ++ ) {
    float t = clamp( dot( px[ i ] - a, d ) / L, 0.0, 1.0 ) * 15.0; int k0 = int( t ), best = k0; float be = 1e9;
    for ( int k = max( k0 - 1, 0 ); k <= min( k0 + 2, 15 ); k ++ ) { vec4 e = floor( ( a * ( 64.0 - W[ k ] ) + b * W[ k ] + 32.0 ) / 64.0 ) - px[ i ]; float q = dot( e, e ); if ( q < be ) { be = q; best = k; } }
    ix[ i ] = best; err += be;
  }
  return err;
}
void main() {
  ivec2 o = ivec2( gl_FragCoord.xy ) * 4; vec4 m = vec4( 0.0 ), lo = vec4( 255.0 ), hi = vec4( 0.0 );
  for ( int i = 0; i < 16; i ++ ) { vec4 c = floor( texelFetch( src, min( o + ivec2( i & 3, i >> 2 ), top ), lod ) * 255.0 + 0.5 ); px[ i ] = c; m += c; lo = min( lo, c ); hi = max( hi, c ); }
  m /= 16.0; bool solid = lo.a > 254.5; mat4 C = mat4( 0.0 );
  for ( int i = 0; i < 16; i ++ ) { vec4 d = px[ i ] - m; C += outerProduct( d, d ); }
  vec4 ax = hi - lo + 1e-3; for ( int k = 0; k < 6; k ++ ) { ax = C * ax; ax /= max( max( abs( ax.r ), abs( ax.g ) ), max( max( abs( ax.b ), abs( ax.a ) ), 1e-6 ) ); }
  ax /= max( length( ax ), 1e-6 ); float t0 = 1e9, t1 = -1e9;
  for ( int i = 0; i < 16; i ++ ) { float t = dot( px[ i ] - m, ax ); t0 = min( t0, t ); t1 = max( t1, t ); }
  vec4 e0 = clamp( m + ax * t0, 0.0, 255.0 ), e1 = clamp( m + ax * t1, 0.0, 255.0 );
  uint p0, p1; uvec4 q0 = snap( e0, solid, p0 ), q1 = snap( e1, solid, p1 ); float err = fit( q0, q1, p0, p1 );
  // least squares: the two colours that suit these steps best; kept if it came out better
  for ( int n = 0; n < 2; n ++ ) {
    float aa = 0.0, ab = 0.0, bb = 0.0; vec4 pa = vec4( 0.0 ), pb = vec4( 0.0 );
    for ( int i = 0; i < 16; i ++ ) { float w = W[ ix[ i ] ] / 64.0, v = 1.0 - w; aa += v * v; ab += v * w; bb += w * w; pa += v * px[ i ]; pb += w * px[ i ]; }
    float D = aa * bb - ab * ab; if ( D < 1e-4 ) break;
    uint r0, r1; uvec4 s0 = snap( clamp( ( pa * bb - pb * ab ) / D, 0.0, 255.0 ), solid, r0 ), s1 = snap( clamp( ( pb * aa - pa * ab ) / D, 0.0, 255.0 ), solid, r1 );
    int keep[16] = ix; float e = fit( s0, s1, r0, r1 ); if ( e < err ) { err = e; q0 = s0; q1 = s1; p0 = r0; p1 = r1; } else { ix = keep; break; }
  }
  bool sw = ix[ 0 ] > 7; if ( sw ) { uvec4 q = q0; q0 = q1; q1 = q; uint r = p0; p0 = p1; p1 = r; }
  put( 64u, 0, 7 ); for ( int c = 0; c < 4; c ++ ) { put( q0[ c ], 7 + c * 14, 7 ); put( q1[ c ], 14 + c * 14, 7 ); }
  put( p0, 63, 1 ); put( p1, 64, 1 );
  for ( int i = 0; i < 16; i ++ ) put( uint( sw ? 15 - ix[ i ] : ix[ i ] ), i == 0 ? 65 : 64 + i * 4, i == 0 ? 3 : 4 );
  bits = B; off = vec4( min( err / 64.0, 6e4 ) );
}`)); gl.linkProgram(p); return { p, ok: false };
}
function packReady(gl) {
  const E = PICS.enc || (PICS.enc = packProgram(gl)); if (E.ok) return true;
  const X = gl.getExtension('KHR_parallel_shader_compile'); if (X && !gl.getProgramParameter(E.p, X.COMPLETION_STATUS_KHR)) return false;
  if (!gl.getProgramParameter(E.p, gl.LINK_STATUS) || !gl.getExtension('EXT_color_buffer_float')) { console.warn('perf.js: pictures stay as they are', gl.getProgramInfoLog(E.p)); PICS.bc7 = null; return false; }
  for (const k of ['src', 'lod', 'top']) E[k] = gl.getUniformLocation(E.p, k); E.vao = gl.createVertexArray(); return (E.ok = true);
}
