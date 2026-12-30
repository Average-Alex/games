'use strict';
// Wheelie City — the air and the lens (Ultra).
//   1. Light in the air (volumetric light): the air itself is lit. Each line of sight is walked through the sun's own shadow
//      maps, so buildings, trees and wires cut real shafts out of the haze; lamps and your headlight glow in it at night.
//   2. Bloom from things that give off light: lamps, signs, signals, brake lights, the sun's disc. Six sizes of blur added
//      up, as in a real lens; plain surfaces, however sunny, stay under the threshold.
//   3. Colour grading by city, hour and weather: shadows, middle and highlights each get their own colour.
// (The sky's own scattering is worked out in core.js, and the haze over distance in gfx.js.)

// ---------------------------------------------------------------- 1. light in the air
const NLAMP = 14;
const VOL = {
  raw: null, rt: null, lamps: [], lampT: 0,
  u: {
    vS0: { value: null }, vS1: { value: null }, vM0: { value: new THREE.Matrix4() }, vM1: { value: new THREE.Matrix4() }, vHas: { value: new THREE.Vector2() },
    vSun: { value: new THREE.Color() }, vDens: { value: 0 }, vY: { value: 0 }, vH: { value: 40 }, vFar: { value: 260 },
    vHP: { value: new THREE.Vector3() }, vHD: { value: new THREE.Vector3(0, 0, 1) }, vHC: { value: new THREE.Color() },
    vLP: { value: Array.from({ length: NLAMP }, () => new THREE.Vector4()) }, vLC: { value: new THREE.Color() },
  },
};
const volMat = fsMat({ ...GU, ...VOL.u }, [
  '#include <packing>', GLSL_VIEW,
  'uniform sampler3D tNoise; uniform sampler2D vS0, vS1; uniform mat4 vM0, vM1; uniform vec2 vHas; uniform vec3 vSun, vHP, vHD, vHC, vLC, sunDir; uniform float vDens, vY, vH, vFar, time; uniform vec4 vLP[14];',
  'float hg(float c, float g) { float k = 1.0 + g * g - 2.0 * g * c; return 0.0796 * (1.0 - g * g) / (k * sqrt(k)); }',
  // is the sun visible from here? The sharp shadow map near you, the wide one further out
  'float seen(vec3 p) { float s = 1.0; vec3 a = (vM0 * vec4(p, 1.0)).xyz, b = (vM1 * vec4(p, 1.0)).xyz;',
  '  if (vHas.x > 0.5 && max(abs(a.x - 0.5), abs(a.y - 0.5)) < 0.49 && a.z < 1.0) s = step(a.z - 0.0004, unpackRGBAToDepth(texture2D(vS0, a.xy)));',
  '  else if (vHas.y > 0.5 && max(abs(b.x - 0.5), abs(b.y - 0.5)) < 0.49 && b.z < 1.0) s = step(b.z - 0.001, unpackRGBAToDepth(texture2D(vS1, b.xy)));',
  '  return s; }',
  'void main() {',
  '  vec3 ray = viewRay(vUv); float len = length(ray), far = min(viewZ(vUv) * len, vFar); vec3 rd = ray / len, sum = vec3(0.0);',
  '  vec2 q = mod(floor(gl_FragCoord.xy), 4.0), q2 = mod(q, 2.0), q1 = floor(q * 0.5);',
  '  float j = (mod(q2.x * 2.0 + q2.y * 3.0 - 4.0 * q2.x * q2.y + 4.0, 4.0) * 4.0 + mod(q1.x * 2.0 + q1.y * 3.0 - 4.0 * q1.x * q1.y + 4.0, 4.0) + 0.5) / 16.0;',
  '  float cs = dot(rd, sunDir), ph = min(hg(cs, 0.74), 0.62) + 0.035, sunOn = step(1e-4, vSun.r + vSun.g), T = 1.0, p0 = 0.0, seenSum = 0.0, w = 0.0;',
  '  for (int i = 0; i < 28; i++) {',
  '    float e = float(i + 1) / 28.0, p1 = far * e * sqrt(e), st = p1 - p0, t = p0 + st * j; p0 = p1; vec3 p = camPos + rd * t;',
  // dust and damp hang low, and drift in patches
  '    float n = texture(tNoise, vec3(p.x + time * 0.6, p.y * 1.6, p.z + time * 0.35) * 0.0052).g, d = vDens * exp(-max(p.y - vY, 0.0) / vH) * (0.45 + 1.1 * n), a = d * st;',
  '    if (sunOn > 0.5) sum += vSun * (ph * T * a * seen(p));',
  '    if (vHC.r > 1e-4 && t < 60.0) { vec3 v = p - vHP; float r = length(v) + 0.05, c = dot(v, vHD) / r; sum += vHC * (T * a * smoothstep(0.86, 0.985, c) / (1.0 + r * r * 0.02)); }',
  '    T *= exp(-a);',
  '  }',
  // lamps: the light along a whole line of sight past a lamp has an exact answer, so none of it is stepped through. More of
  // it lies below the lamp than above
  '  if (vLC.r > 1e-4) for (int k = 0; k < 14; k++) { vec4 L = vLP[k]; if (L.w <= 0.0) continue; vec3 v = L.xyz - camPos; float b = dot(v, rd), h = sqrt(max(dot(v, v) - b * b, 0.0)) + 0.22;',
  '    float s = (atan((far - b) / h) + atan(b / h)) / h; vec3 c = camPos + rd * clamp(b, 0.0, far); float dn = 0.3 + 0.7 * smoothstep(0.6, -1.5, c.y - L.y); sum += vLC * (L.w * dn * vDens * min(s, 9.0) * exp(-h * 0.28)); }',
  '  gl_FragColor = vec4(sum, 1.0);',
  '}'].join('\n'));
// (sixteen different sets of steps to a 4 x 4 block: averaging one block, on the same surface, takes the dots out)
const volBlur = fsMat({ ...GU, tRaw: { value: null }, cell: { value: new THREE.Vector2() } }, [
  GLSL_VIEW, 'uniform sampler2D tRaw; uniform vec2 cell;',
  'void main() { float z = log2(min(viewZ(vUv), 400.0) + 1.0), w = 0.0; vec3 s = vec3(0.0);',
  '  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 uv = vUv + vec2(float(x), float(y)) * cell; float k = 1.0 / (0.03 + abs(log2(min(viewZ(uv), 400.0) + 1.0) - z)); s += texture2D(tRaw, uv).rgb * k; w += k; }',
  '  gl_FragColor = vec4(s / w, 1.0); }'].join('\n'));
function volSetup(opts) {
  if (VOL.rt) { VOL.rt.dispose(); VOL.raw.dispose(); } VOL.raw = new THREE.WebGLRenderTarget(4, 4, opts); VOL.rt = new THREE.WebGLRenderTarget(4, 4, opts);
  volBlur.uniforms.tRaw.value = VOL.raw.texture; GU.tVol.value = VOL.rt.texture;
}
function volSize(w, h) { VOL.raw.setSize(w, h); VOL.rt.setSize(w, h); volBlur.uniforms.cell.value.set(1 / w, 1 / h); }
const _vv = new THREE.Vector3(), _vq = new THREE.Vector3();
function volFrame(inRoom) {
  const U = VOL.u, on = !inRoom && camera.position.y < GFX.groundY + 700; GU.volK.value = on ? 1 : 0; if (!on) return;
  const map = (l) => (l.castShadow && l.shadow.map ? l.shadow.map.texture : null), a = map(dirL), b = map(sunFar);
  U.vS0.value = a; U.vS1.value = b; U.vHas.value.set(a ? 1 : 0, b ? 1 : 0); if (a) U.vM0.value.copy(dirL.shadow.matrix); if (b) U.vM1.value.copy(sunFar.shadow.matrix);
  // how much there is in the air to light up: a little dust on a clear day, more at dawn and dusk and in smoggy cities, a lot in fog and rain
  const el = DAY.dyn ? DAY.el : C.night ? -30 : C.dusk ? 3 : 45, low = 1 - smooth(8, 40, el), dirty = clamp((VIS[cityKey] || 0.0002) / 0.0002, 0.8, 1.8), wet = Math.max(WX.fog, WX.rain * 0.55);
  U.vDens.value = lerp(0.00075, 0.00105, smooth(-4, 4, el)) * dirty * (1 + 1.1 * low) * (1 - wet) + 0.0055 * wet; U.vH.value = lerp(38, 60, wet); U.vY.value = GH(S.x, S.z); U.vFar.value = lerp(260, 200, wet);
  const sunny = smooth(-1, 6, el) * (1 - 0.9 * WX.cloud) * (1 - 0.8 * WX.rain) * (1 - 0.55 * WX.fog); U.vSun.value.copy(DAY.dyn ? DAY.disc : dirL.color).multiplyScalar(lerp(2.6, 4.2, low) * sunny);
  // your headlight
  const h = headlight.intensity * smooth(0.3, 2, headlight.intensity); headlight.getWorldPosition(_vv); headlight.target.getWorldPosition(_vq); U.vHP.value.copy(_vv); U.vHD.value.copy(_vq).sub(_vv).normalize();
  U.vHC.value.copy(headlight.color).multiplyScalar(typeof FOOT !== 'undefined' && FOOT.on && !FOOT.car ? 0 : h * 1.5);
  // the street lamps nearest the camera (picked again twice a second)
  const L = DAY.dyn ? DAY.lit : C.night || C.dusk ? 1 : 0; U.vLC.value.copy(cyber().lamps[1]).lerp(cyber().lamps[0], 0.35).multiplyScalar(21 * L); if (L < 0.02) return;
  const c = camera.position; pickLamps();
  for (let i = 0; i < NLAMP; i++) { const l = VOL.lamps[i], v = U.vLP.value[i]; if (!l) { v.w = 0; continue; } v.set(l[0], l[1], l[2], 1 - smooth(55, 92, Math.hypot(l[0] - c.x, l[2] - c.z))); }
}
// the street lamps nearest the camera, in front of it (the smoke is lit by them too: gfx.js)
function pickLamps() {
  const now = performance.now(), c = camera.position;
  if (now - VOL.lampT > 500) {
    VOL.lampT = now; const near = []; camera.getWorldDirection(_vv);
    for (const t of tiles.values()) if (t.detail && t.lampAt) for (const [x, z, r] of t.lampAt) { const px = x + Math.cos(r) * 1.7, pz = z - Math.sin(r) * 1.7, dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz); if (d < 95 && (d < 12 || dx * _vv.x + dz * _vv.z > 0)) near.push([d, px, pz]); }
    near.sort((p, q) => p[0] - q[0]); VOL.lamps = near.slice(0, NLAMP).map(([, x, z]) => [x, GH(x, z) + 6.7, z]);
  }
}
function volDraw(r) { if (!GU.volK.value) return; drawFull(volMat, VOL.raw); drawFull(volBlur, VOL.rt); }

// ---------------------------------------------------------------- 2. bloom
const BLOOM_N = 6;
class GlowPass {
  constructor() {
    this.enabled = true; this.needsSwap = true; this.clear = false; this.renderToScreen = false; this.strength = 0.3; this.resolution = new THREE.Vector2(); this.levels = [];
    const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.HalfFloatType, depthBuffer: false };
    for (let i = 0; i < BLOOM_N; i++) this.levels.push([new THREE.WebGLRenderTarget(4, 4, o), new THREE.WebGLRenderTarget(4, 4, o)]);
    const u = { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 }, expo: { value: 1 } };
    const head = 'uniform sampler2D t, t2; uniform vec2 px; uniform float k, expo; varying vec2 vUv; vec3 S(float x, float y) { return min(texture2D(t, vUv + vec2(x, y) * px).rgb, vec3(24.0)); }\n';
    // only what is brighter than sunlit paper gets through; each block is weighed by its brightness, so a tiny lamp far off doesn't flicker
    this.pick = fsMat(u, head + `vec3 P(vec3 c) { c *= expo; float m = max(c.r, max(c.g, c.b)), s = clamp(m - 1.2, 0.0, 0.5); s = s * s / 1.0; return c * max(s, m - 1.45) / max(m, 1e-4); }
      vec4 W(float x, float y) { vec3 c = P(S(x, y)); return vec4(c, 1.0) / (1.0 + max(c.r, max(c.g, c.b)) * 0.5); }
      void main() { vec4 s = W(0.0, 0.0) * 2.0 + W(-1.0, -1.0) + W(1.0, -1.0) + W(-1.0, 1.0) + W(1.0, 1.0); gl_FragColor = vec4(s.rgb / s.a, 1.0); }`);
    this.down = fsMat(u, head + `void main() { vec3 c = S(0.0, 0.0) * 0.125 + (S(-1.0, -1.0) + S(1.0, -1.0) + S(-1.0, 1.0) + S(1.0, 1.0)) * 0.125 + (S(-2.0, 0.0) + S(2.0, 0.0) + S(0.0, -2.0) + S(0.0, 2.0)) * 0.0625 + (S(-2.0, -2.0) + S(2.0, -2.0) + S(-2.0, 2.0) + S(2.0, 2.0)) * 0.03125; gl_FragColor = vec4(c, 1.0); }`);
    this.up = fsMat(u, head + `void main() { vec3 c = S(0.0, 0.0) * 4.0 + (S(-1.0, 0.0) + S(1.0, 0.0) + S(0.0, -1.0) + S(0.0, 1.0)) * 2.0 + S(-1.0, -1.0) + S(1.0, -1.0) + S(-1.0, 1.0) + S(1.0, 1.0); gl_FragColor = vec4(texture2D(t2, vUv).rgb + c / 16.0 * k, 1.0); }`);
    this.mix = fsMat(u, head + 'void main() { vec4 c = texture2D(t2, vUv); gl_FragColor = vec4(c.rgb + texture2D(t, vUv).rgb * k, c.a); }');
    this.u = u;
  }
  setSize(w, h) { const f = Math.min(1, maxPixelRatio() / renderer.getPixelRatio()); w = Math.round(w * f); h = Math.round(h * f);          // (the glow reaches as far on a finer picture)
    this.levels.forEach(([a, b], i) => { const x = Math.max(2, w >> (i + 1)), y = Math.max(2, h >> (i + 1)); a.setSize(x, y); b.setSize(x, y); }); }
  render(r, write, read) {
    const u = this.u, L = this.levels, go = (m, src, src2, dst) => { u.t.value = src.texture; u.t2.value = src2 ? src2.texture : null; u.px.value.set(1 / src.width, 1 / src.height); drawFull(m, dst); };
    u.expo.value = LIGHT.exp; go(this.pick, read, null, L[0][0]); for (let i = 1; i < BLOOM_N; i++) go(this.down, L[i - 1][0], null, L[i][0]);
    let up = L[BLOOM_N - 1][0]; for (let i = BLOOM_N - 2; i >= 0; i--) { u.k.value = 0.86; go(this.up, up, L[i][0], L[i][1]); up = L[i][1]; }
    u.k.value = this.strength / LIGHT.exp; go(this.mix, up, read, write);
  }
  dispose() { for (const p of this.levels) for (const t of p) t.dispose(); }
}

// ---------------------------------------------------------------- 3. colour grading
// lift colours the shadows, gamma the middle, gain the highlights. The night keeps the look it had.
const LOOKS = {
  noon: { lift: [0.003, 0.008, 0.02], gamma: [1.012, 1.0, 0.995], gain: [1.03, 1.0, 0.968] },
  gold: { lift: [0.004, 0.005, 0.04], gamma: [1.03, 1.0, 0.97], gain: [1.06, 1.0, 0.915] },
  dawn: { lift: [0.018, 0.006, 0.04], gamma: [1.05, 0.985, 1.0], gain: [1.08, 0.975, 0.92] },
  dull: { lift: [0.004, 0.013, 0.024], gamma: [0.97, 1.0, 1.03], gain: [0.96, 1.0, 1.03] },
};
// (each city leans its own way on top)
const CITY_LOOK = { van: [0.98, 1.0, 1.025], la: [1.012, 1.0, 0.985], vegas: [1.02, 0.998, 0.97], miami: [1.0, 1.01, 1.02], nyc: [0.995, 1.0, 1.01] };
function gradeFrame(u) {
  const el = DAY.dyn ? DAY.el : C.night ? -30 : C.dusk ? 2 : 45, day = (1 - (DAY.dyn ? DAY.lit : C.night ? 1 : 0)) * smooth(-6, 1, el) * (camera.position.y < -400 ? 0 : 1), low = 1 - smooth(9, 28, el), am = DAY.dyn && DAY.h < 12 ? 1 : 0, dull = clamp(Math.max(WX.cloud * 0.7, WX.rain, WX.fog), 0, 1), city = CITY_LOOK[cityKey] || CITY_LOOK.van;
  for (const [k, id, unit] of [['lift', 'gLift', 0], ['gamma', 'gGamma', 1], ['gain', 'gGain', 1]]) for (let i = 0; i < 3; i++) {
    let v = lerp(lerp(LOOKS.noon[k][i], lerp(LOOKS.gold[k][i], LOOKS.dawn[k][i], am), low), LOOKS.dull[k][i], dull * 0.85); if (k === 'gain') v *= city[i];
    u[id].value.setComponent(i, lerp(lerp(unit, v, day), NEON_LOOK[k][i], neonGrade() * (1 - day)));
  }
}
