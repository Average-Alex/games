'use strict';
// Wheelie City — the clock. A game hour takes a minute, so a whole day is 24 minutes: the sun comes up in the east, goes
// over the south and sets in the west; the sky, the light, the shadows and the reflections follow it, and as it goes down
// the city switches itself on: windows, shop signs, neon, street lamps (with the pool of light under each), headlights.
//
//   DAY.mode   'cycle' (each city starts at its own hour), 'dawn' 'day' 'sunset' 'night' (the clock stopped there), or
//              'city': each city's own fixed look, exactly as it was before there was a clock
//   DAY.lit    0 by day, 1 when the lights are on: everything that glows is scaled by it (emissive maps, not lamps)
const DAY = {
  mode: store.get('wc-day', 'cycle'), dyn: false, key: '', h: 12, el: 40, n: 0, lit: 0, low: 0, sun: new THREE.Vector3(0, 1, 0), moon: new THREE.Vector3(0, 1, 0),
  dir: new THREE.Color(), hemi: new THREE.Color(), gnd: new THREE.Color(), disc: new THREE.Color(), dirI: 1, hemiI: 1, sky: null, envT: 0, glow: [], was: new Map(),
};
const DAY_START = { van: 11, la: 16.8, vegas: 23, miami: 10, nyc: 16.4 }, DAY_FIX = { dawn: 6.55, day: 12.5, sunset: 18.45, night: 23.5 };
const DAY_SKY = { van: 'clear_van', la: 'day_la', vegas: 'day_vegas', miami: 'clear_miami', nyc: 'day_nyc' };
// (how bright the photographed day skies are drawn: bright enough to glow, not so bright that the blue goes white)
const DAY_GAIN = { van: 0.85, la: 0.95, vegas: 0.95, miami: 0.85, nyc: 0.9 };
const nightCity = () => DAY.dyn || C.night || C.dusk;               // (should lit windows and lamps be built at all?)
const lerpC = (a, b, k) => a.lerp(b, clamp(k, 0, 1));
function dayInit() {
  // C.night and C.dusk are read all over the game: they follow the clock now, so remember what the city itself says
  if (!DAY.was.has(cityKey)) DAY.was.set(cityKey, { night: !!C.night, dusk: !!C.dusk });
  const w = DAY.was.get(cityKey); C.night = w.night; C.dusk = w.dusk;
  DAY.dyn = DAY.mode !== 'city'; if (!DAY.dyn) { DAY.key = ''; DAY.lit = w.night ? 1 : w.dusk ? 0.8 : 0; return; }
  if (DAY.key !== cityKey || DAY_FIX[DAY.mode] !== undefined) DAY.h = DAY_FIX[DAY.mode] ?? DAY_START[cityKey] ?? 12;
  DAY.key = cityKey; dayStep(0);
}
const _dc = Object.fromEntries(Object.entries({ day: '#fff3e2', gold: '#ffc48a', red: '#ff8648', moon: '#c2cdec', hDay: '#cfe0f6', gDay: '#968a76', hLow: '#dccbc2', gLow: '#74665e', hNight: '#8794b4', gNight: '#38363a' }).map(([k, v]) => [k, new THREE.Color(v)]));
const _dt = new THREE.Color(), _dt2 = new THREE.Color();
function sunAt(h, out) {
  h = ((h % 24) + 24) % 24; const day = h >= 6 && h <= 19, f = day ? (h - 6) / 13 : ((h - 19 + 24) % 24) / 11, el = (day ? 46 : -46) * Math.sin(Math.PI * f), az = Math.PI * (day ? f : 1 + f), e = el * Math.PI / 180;
  out.set(-Math.cos(az) * Math.cos(e), Math.sin(e), -Math.sin(az) * Math.cos(e)); return el;          // (+x is west, +z north)
}
function dayStep(dt) {
  if (!DAY.dyn) return;
  if (DAY.mode === 'cycle' && dt) DAY.h = (DAY.h + dt / 60) % 24;
  const el = DAY.el = sunAt(DAY.h, DAY.sun), city = CITIES[cityKey];
  // the moon crosses the sky the sun has left, a little higher in the north so streets both ways get some of it
  { const f = ((DAY.h - 18 + 24) % 24) / 13, a = Math.PI * clamp(f, 0.12, 0.88), e = 0.62 + 0.25 * Math.sin(a); DAY.moon.set(-Math.cos(a) * Math.cos(e), Math.sin(e), 0.45 * Math.cos(e)).normalize(); }
  DAY.n = 1 - smooth(-10, 1.5, el); DAY.low = smooth(-9, 1, el) * (1 - smooth(6, 24, el)); DAY.lit = 1 - smooth(-3.5, 6.5, el);
  C.night = el < -7; C.dusk = !C.night && el < 3;
  const moonlit = el < -6; SUN.copy(moonlit ? DAY.moon : DAY.sun); if (!moonlit) { SUN.y = Math.max(SUN.y, 0.02); SUN.normalize(); }
  // sunlight: white when it's high, gold, then red through more and more air. Moonlight: faint and blue
  DAY.disc.copy(_dc.red); lerpC(DAY.disc, _dc.gold, smooth(1, 9, el)); lerpC(DAY.disc, _dc.day, smooth(13, 42, el));
  if (moonlit) { DAY.dir.copy(_dc.moon); DAY.dirI = 0.26 * smooth(6, 12, -el); } else { DAY.dir.copy(DAY.disc); DAY.dirI = lerp(0, 1.0, smooth(-1.5, 7, el)) * (1 + 0.4 * DAY.low); }
  if (!moonlit && !DAY.was.get(cityKey).night && el > 9) lerpC(DAY.dir, _dt.set(city.dir[0]), 0.35 * (1 - smooth(12, 32, el)));
  // light from the whole sky, and what the ground gives back
  DAY.hemi.copy(_dc.hNight); lerpC(DAY.hemi, _dc.hLow, smooth(-9, -1, el)); lerpC(DAY.hemi, _dc.hDay, smooth(3, 20, el));
  DAY.gnd.copy(_dc.gNight); lerpC(DAY.gnd, _dc.gLow, smooth(-9, -1, el)); lerpC(DAY.gnd, _dc.gDay, smooth(3, 20, el));
  { const k = DAY.n, Y = cyber(); lerpC(DAY.hemi, Y.hemi, k); lerpC(DAY.gnd, Y.gnd, k); if (moonlit) lerpC(DAY.dir, Y.dir, 0.8); }          // (the neon city's own light: neon.js)
  DAY.hemiI = lerp(lerp(0.46, 0.95, smooth(-9, -1, el)), GFX.on ? 1.0 : 0.92, smooth(2, 22, el));
  // the photographed skies: which two are showing, and how far from one to the other (Ultra works the daytime sky out itself)
  const day = DAY_SKY[cityKey], dg = DAY_GAIN[cityKey] || 0.8, P = GFX.on ? [[90, day, 1], [-3, day, 1], [-11, 'night_vegas', cityKey === 'vegas' ? 0.13 : 0.1], [-90, 'night_vegas', cityKey === 'vegas' ? 0.13 : 0.1]]
    : [[90, day, dg], [17, day, dg], [6, 'sunset_la', 0.92], [2, 'sunset_la', 0.92], [-4, 'dusk_nyc', 0.42], [-6, 'dusk_nyc', 0.34], [-11, 'night_vegas', 0.12], [-90, 'night_vegas', 0.12]];
  let i = 0; while (i < P.length - 2 && el < P[i + 1][0]) i++;
  const A = P[i], B = P[i + 1], k = clamp((A[0] - el) / Math.max(0.01, A[0] - B[0]), 0, 1); DAY.sky = { a: A[1], b: B[1], k: A[1] === B[1] ? 0 : k, ga: A[1] === B[1] ? lerp(A[2], B[2], k) : A[2], gb: B[2] };
}
// turn a photographed sky so its own sun stands where ours does
function skyRot(n) { const m = SKY.meta && SKY.meta[n]; if (!m || !m.sun) return 0; const s = n === 'night_vegas' ? DAY.moon : DAY.sun; return Math.atan2(m.sun[2], m.sun[0]) - Math.atan2(s.z, s.x); }
const daySkyNames = (key) => (DAY.mode === 'city' ? [SKY_FOR[key]] : [...new Set([DAY_SKY[key], 'sunset_la', 'dusk_nyc', 'night_vegas', SKY_FOR[key]])]);

// ---------------------------------------------------------------- everything that glows
function glowReg(m, day = 0.2) { DAY.glow.push({ m, day, c: m.color && m.isMeshBasicMaterial ? m.color.clone() : null, e: m.emissiveIntensity }); return m; }
const wallLit = { house: 0.35, shop: -0.45, industrial: 0.2 };          // (shops switch on early, homes late)
function dayGlow() {
  const L = DAY.lit; if (!DAY.dyn || !MM.walls) return; const k = (o) => clamp(L * 1.45 - 0.2 - o * 0.4, 0, 1);
  for (const [st, m] of Object.entries(MM.walls)) if (m.emissiveMap) m.emissiveIntensity = Math.max(st === 'shop' ? 0.5 : 0, 0.95 * k(wallLit[st] || 0));          // (shops keep their lights on all day)
  for (const m of WORLD.lodMats) if (m.emissiveMap) m.emissiveIntensity = 0.95 * k(0);
  for (const v of signTexCache.values()) if (v.mat.emissiveMap) v.mat.emissiveIntensity = lerp(0.4, 0.95, k(-0.3));
  if (MM.lamp) MM.lamp.color.setScalar(lerp(0.75, 2.5, L));          // (each lamp has its own colour: neon.js)
  if (MM.signs) for (const m of MM.signs) m.color.setScalar(lerp(0.6, 1.25, L));
  carMats.lamps.color.setScalar(lerp(1.15, 2.5, L));
  for (const g of DAY.glow) { const q = lerp(g.day, 1, L); if (g.c) g.m.color.copy(g.c).multiplyScalar(q); else g.m.emissiveIntensity = g.e * q; }
  poolGlow(L);
}
// the pool of light under a lamp, and headlights on the road ahead: they multiply what's already drawn there, so the road
// keeps its own texture (and at noon they're simply not drawn)
// (the depth buffer is logarithmic and written per pixel, so polygonOffset does nothing: things painted on the road are
// drawn as if they were a hair nearer instead, and bends in the road never cut through them)
function nearer(m, k) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (sh, r) => { if (was) was(sh, r); sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>\n#ifdef USE_LOGDEPTHBUF_EXT\nvFragDepth *= ${k.toFixed(5)};\n#endif`); };
  m.customProgramCacheKey = () => `${key.length < 60 ? key : 'x'}|near${k}`; return m;
}
// (a car behind you must not light up the road round your bike, as if the bike had a headlight: its beam fades out near you)
const BEAM_YOU = { value: new THREE.Vector3() };          // x, z, and 1 while you ride (play.js)
let poolMats = null;
function poolMaterials() {
  if (poolMats) return poolMats;
  const mk = (draw, add, vc = true) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); draw(g);
    return nearer(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), vertexColors: vc, transparent: true, depthWrite: false, fog: false, toneMapped: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: add ? THREE.OneFactor : THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 0.994);
  };
  const spot = (g) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 63); r.addColorStop(0, '#ffffff'); r.addColorStop(0.25, '#c8c8c8'); r.addColorStop(0.6, '#404040'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); };
  poolMats = {
    lamp: mk(spot), haze: mk(spot, true),
    // two beams that start at the lamps and spread (the top of the picture is far ahead)
    beam: mk((g) => { g.globalCompositeOperation = 'lighter'; for (const x of [50, 78]) { g.save(); g.translate(x, 122); g.scale(0.42, 1.5); const r = g.createRadialGradient(0, -26, 2, 0, -34, 44); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-160, -90, 320, 100); g.restore(); } }, true, false),
  };
  // (a car crossing right in front of you must not sweep a bright bar over the whole picture: beams thin out near the eye)
  const b = poolMats.beam, was = b.onBeforeCompile, key = b.customProgramCacheKey();
  b.onBeforeCompile = (sh, r) => { was(sh, r); sh.uniforms.beamYou = BEAM_YOU; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNr, vYou; uniform vec3 beamYou;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvNr = -mvPosition.z; vYou = mix(1.0, smoothstep(9.0, 20.0, distance((modelMatrix * vec4(transformed, 1.0)).xz, beamYou.xy)), beamYou.z);'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNr, vYou;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= smoothstep(3.0, 14.0, vNr) * vYou;'); };
  b.customProgramCacheKey = () => key + '|beam';
  return poolMats;
}
function poolGlow(L) {
  const P = poolMaterials(), hdr = GFX.on || !!composer, k = L * (1 - 0.15 * WX.fog); P.lamp.visible = P.haze.visible = P.beam.visible = k > 0.02;
  if (hdr) { P.lamp.color.setScalar(5.8 * k); P.haze.color.setScalar(0.15 * k); P.beam.color.setRGB(0.17 * k, 0.155 * k, 0.125 * k); } else { P.lamp.color.setScalar(1.0 * k); P.haze.color.setScalar(0.17 * k); P.beam.color.setRGB(0.24 * k, 0.225 * k, 0.19 * k); }
}
// one tile's lamps: a flat grid each, so it can bend over the hill it lies on
function lampPools(lamps) {
  const gb = new GeoBuf(true, true), N = 4, R = 7.5;
  for (const [x, z, rot, lc] of lamps) {
    const cx = x + Math.cos(rot) * 2.2, cz = z - Math.sin(rot) * 2.2, at = (i, j) => [cx + (i / N * 2 - 1) * R, cz + (j / N * 2 - 1) * R, i / N, j / N];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const q = at(i + a, j + b); gb.v(q[0], 0.14, q[1], 0, 1, 0, lc, q[2], q[3]); }
  }
  return gb.build();
}
let beamGeo = null;
function headBeam(T) { if (!beamGeo) { beamGeo = new THREE.PlaneGeometry(6.4, 17, 2, 5).rotateX(-Math.PI / 2); beamGeo.rotateY(Math.PI); beamGeo.translate(0, 0.12, 8.6); } const m = new THREE.Mesh(beamGeo, poolMaterials().beam); m.position.z = T.L / 2; m.renderOrder = 2; return m; }

// ---------------------------------------------------------------- clear coat: something worth reflecting
// Varnish over paint mirrors what's round it. The sky alone gives a car nothing to mirror, so paint and glass get their own
// surroundings: the same sky, standing behind a street's worth of rooftops, over dark asphalt.
const SHINY = { set: new Set(), rt: null, scene: null, city: null, road: null };
function shiny(m) { if (quality === 'low') return m; SHINY.set.add(m); m.addEventListener('dispose', () => SHINY.set.delete(m)); if (SHINY.rt) m.envMap = SHINY.rt.texture; return m; }
function paintScene() {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(sky.geometry, skyMat));
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const g = cv.getContext('2d'), r = mulberry(31);
  // (green: the walls; red: their lit windows; clear above the roofs)
  for (let x = 0; x < 1024;) { const w = 18 + r() * 46, h = 22 + r() * r() * 96, v = 70 + r() * 150; g.fillStyle = `rgb(0,${v | 0},0)`; g.fillRect(x, 128 - h, w, h); for (let y = 131 - h; y < 120; y += 6) for (let q = x + 3; q < x + w - 4; q += 6) if (r() < 0.42) { g.fillStyle = `rgb(${120 + r() * 135 | 0},${v * 0.5 | 0},0)`; g.fillRect(q, y, 3.4, 3.6); } x += w + (r() < 0.3 ? 14 + r() * 26 : 0); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1);
  SHINY.city = new THREE.ShaderMaterial({ uniforms: { t: { value: t }, wall: { value: new THREE.Color() }, lamp: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 0, 1) }, sunK: { value: 0 } }, side: THREE.BackSide, transparent: false, toneMapped: false, fog: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = vec2(uv.x * 2.0, uv.y); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D t; uniform vec3 wall, lamp, sun; uniform float sunK; varying vec2 vUv; varying vec3 vP; void main() { vec4 c = texture2D(t, vUv); if (c.a < 0.5) discard; gl_FragColor = linearToOutputTexel(vec4(wall * (0.35 + c.g) * (1.0 + sunK * (1.9 * max(0.0, dot(normalize(vP.xz), -normalize(sun.xz + 1e-4))) - 0.35)) + lamp * c.r, 1.0)); }' });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(300, 300, 150, 48, 1, true), SHINY.city); ring.position.y = 62; s.add(ring);
  SHINY.road = new THREE.MeshBasicMaterial({ color: '#333', fog: false, toneMapped: false }); const rd = new THREE.Mesh(new THREE.CircleGeometry(320, 32).rotateX(-Math.PI / 2), SHINY.road); rd.position.y = -12; s.add(rd);
  return s;
}
function updatePaintEnv() {
  if (!pmrem || quality === 'low' || !SHINY.set.size) return;
  if (!SHINY.scene) SHINY.scene = paintScene();
  const f = scene.fog.color, sunny = DAY.dyn ? smooth(-2, 14, DAY.el) : C.night ? 0 : C.dusk ? 0.3 : 1, L = DAY.lit;
  SHINY.city.uniforms.wall.value.copy(f).multiplyScalar(0.42).lerp(_dt.set('#c9b8a2').multiplyScalar(0.5), sunny * 0.5); SHINY.city.uniforms.lamp.value.setRGB(0.9 * L, 0.68 * L, 0.36 * L);
  // (one side of the street stands in the sun, the other in its own shade)
  SHINY.city.uniforms.sun.value.copy(SUN); SHINY.city.uniforms.sunK.value = sunny * (1 - WX.cloud);
  SHINY.road.color.copy(f).multiplyScalar(0.16).addScalar(0.012);
  const rt = pmrem.fromScene(SHINY.scene, 0, 1, 4000); for (const m of SHINY.set) m.envMap = rt.texture; if (SHINY.rt) SHINY.rt.dispose(); SHINY.rt = rt;
}

// ---------------------------------------------------------------- once a frame
const CLOCK = { el: null, s: '' };
function dayFrame(dt, run) {
  facFrame();
  if (DAY.dyn) {
    if (run) dayStep(dt); DAY.envT -= dt; DAY.gT = (DAY.gT || 0) - dt; if (DAY.gT <= 0) { DAY.gT = 0.25; dayGlow(); }
    // (the reflections are drawn again as the light changes: quickly round sunrise and sunset, slowly in between)
    if (DAY.envT <= 0 && run && DAY.mode === 'cycle') { DAY.envT = Math.abs(DAY.el) < 12 ? 3 : 9; updateEnv(); }
  }
  const e = CLOCK.el || (CLOCK.el = $('#clock')); if (!e) return;
  const m = Math.floor(DAY.h * 60), s = DAY.dyn ? `${(Math.floor(m / 60) + 11) % 12 + 1}:${String(Math.floor(m % 60 / 5) * 5).padStart(2, '0')} ${m >= 720 ? 'pm' : 'am'}` : ''; if (s !== CLOCK.s) { CLOCK.s = s; e.textContent = s; e.hidden = !s; }
}
