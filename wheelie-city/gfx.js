'use strict';
// Wheelie City — cinematic graphics. Each technique does its own job:
//   1. Procedural geometry   ridges on the far mountains and forests you can see for kilometres (world.js, bottom of this file)
//   2. PBR textures          rock, snow, rippling water, worn aircraft paint (world.js, jet.js)
//   3. Atmospheric scattering a computed sky (skyMat in core.js) and air that hazes the distance toward that sky's colour
//   4. Volumetric clouds     a ray-marched layer you can fly up through, lit by the sun, casting shadows on the city
//   5. GPU particles         smoke, fire and sparks moved entirely in the vertex shader (every quality level)
//   6. Motion blur           from the camera's own movement, read back from the depth buffer, before the colour grade
//   7. Global illumination   sunlight and shop light bouncing off walls and road onto what's near them, and contact shadows
//   8. Screen space reflections  wet streets mirror the buildings, signs and lights actually standing over them
// 3 (the haze), 4, 6, 7 and 8 need Ultra (and WebGL 2); without them the game falls back to its plain fog.
const GFX = {
  on: false, rt: null, cloudRT: null, pano: null, noise: null, above: 0, groundY: 0, groundKey: '',
  blur: store.get('wc-mblur', !reduceMotion), t: 0, lastT: 0, prevVP: new THREE.Matrix4(), prevCam: new THREE.Vector3(), prevPl: new THREE.Vector3(), hasPrev: false,
};
const CLOUD_BASE = 620, CLOUD_TOP = 1750;       // metres above the city's own ground
// how much of the sky the clouds cover in clear weather, per city
const CLOUD_CLEAR = { van: 0.47, la: 0.4, vegas: 0.36, miami: 0.37, nyc: 0.46 };

// ---------------------------------------------------------------- full-screen drawing
const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false;
const fsqScene = new THREE.Scene(); fsqScene.add(fsq); fsqScene.isScene = false;          // (whole-screen passes always wait for their shader: perf.js)
const fsqCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function drawFull(mat, target) { fsq.material = mat; renderer.setRenderTarget(target); renderer.render(fsqScene, fsqCam); }
const FSQ_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const fsMat = (uniforms, frag) => new THREE.ShaderMaterial({ uniforms, vertexShader: FSQ_VERT, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false, fog: false, blending: THREE.NoBlending });

// ---------------------------------------------------------------- 3D noise for the clouds
// r: billowy shapes (Perlin-like noise carved by cell noise), g: fine cells that eat into the edges. Tiles in all axes.
function makeCloudNoise() {
  const N = 64, out = new Uint8Array(N * N * N * 4), r = mulberry(4242);
  const lattice = (n) => { const a = new Float32Array(n * n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const value = (a, n, x, y, z) => {
    const fx = x * n / N, fy = y * n / N, fz = z * n / N, x0 = fx | 0, y0 = fy | 0, z0 = fz | 0;
    const s = (t) => t * t * (3 - 2 * t), tx = s(fx - x0), ty = s(fy - y0), tz = s(fz - z0), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, z1 = (z0 + 1) % n;
    const at = (i, j, k) => a[(k * n + j) * n + i];
    return lerp(lerp(lerp(at(x0, y0, z0), at(x1, y0, z0), tx), lerp(at(x0, y1, z0), at(x1, y1, z0), tx), ty), lerp(lerp(at(x0, y0, z1), at(x1, y0, z1), tx), lerp(at(x0, y1, z1), at(x1, y1, z1), tx), ty), tz);
  };
  const cells = (n) => { const a = new Float32Array(n * n * n * 3); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const worley = (a, n, x, y, z) => {
    const fx = x * n / N, fy = y * n / N, fz = z * n / N, x0 = fx | 0, y0 = fy | 0, z0 = fz | 0; let m = 9;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const o = ((((z0 + k + n) % n) * n + (y0 + j + n) % n) * n + (x0 + i + n) % n) * 3;
      const dx = x0 + i + a[o] - fx, dy = y0 + j + a[o + 1] - fy, dz = z0 + k + a[o + 2] - fz, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d;
    }
    return 1 - Math.min(1, Math.sqrt(m));
  };
  const v4 = lattice(4), v8 = lattice(8), v16 = lattice(16), w4 = cells(4), w8 = cells(8), w16 = cells(16);
  for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) {
    const v = value(v4, 4, x, y, z) * 0.55 + value(v8, 8, x, y, z) * 0.3 + value(v16, 16, x, y, z) * 0.15, a = worley(w4, 4, x, y, z), b = worley(w8, 8, x, y, z), c = worley(w16, 16, x, y, z);
    out[o] = clamp(v * 0.55 + (a * 0.65 + b * 0.35) * 0.62 - 0.08, 0, 1) * 255; out[o + 1] = clamp(b * 0.6 + c * 0.4, 0, 1) * 255; out[o + 2] = v * 255; out[o + 3] = 255;
  }
  const t = new THREE.DataTexture3D(out, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------- shared uniforms and shader code
const GU = {
  tVol: { value: null }, volK: { value: 0 }, tRays: { value: null }, sunUV: { value: new THREE.Vector3() }, rayCol: { value: new THREE.Color() }, tGI: { value: null }, giK: { value: 0 }, ssrK: { value: 0 }, curVP: { value: new THREE.Matrix4() }, time: { value: 0 },
  tColor: { value: null }, tDepth: { value: null }, tCloud: { value: null }, tPano: { value: null }, tNoise: { value: null },
  camPos: { value: new THREE.Vector3() }, camMat: { value: new THREE.Matrix4() }, tanH: { value: new THREE.Vector2() }, logK: { value: 1 }, texel: { value: new THREE.Vector2() },
  sunDir: { value: SUN }, sunCol: { value: new THREE.Color() }, sunK: { value: 1 }, nightK: { value: 0 }, glowCol: { value: new THREE.Color() },
  cBase: { value: 0 }, cTop: { value: 1 }, cover: { value: 0.4 }, dense: { value: 1 }, wind: { value: new THREE.Vector2() },
  haze: { value: 1e-5 }, blueK: { value: 1e-5 }, hazeH: { value: 1000 }, groundY: { value: 0 }, shadowK: { value: 0.4 },
  rainT: { value: 0 }, rainK: { value: 0 },
  pl: { value: new THREE.Vector4() }, plFloor: { value: 0 }, plMove: { value: new THREE.Vector3() }, prevVP: { value: new THREE.Matrix4() }, blurK: { value: 0 },
};
const GLSL_VIEW = [
  'precision highp sampler3D;',
  'uniform sampler2D tDepth, tPano; uniform vec3 camPos; uniform mat4 camMat; uniform vec2 tanH; uniform float logK; varying vec2 vUv;',
  // the depth buffer is logarithmic: back to metres along the view axis (the sky is "infinitely" far)
  'float viewZ(vec2 uv) { float d = texture2D(tDepth, uv).r; return d >= 0.9999999 ? 1.0e6 : exp2(d * logK) - 1.0; }',
  'vec3 viewRay(vec2 uv) { return mat3(camMat) * vec3((uv * 2.0 - 1.0) * tanH, -1.0); }',      // (length: per metre of view depth)
  'vec3 panoAt(vec3 d) { return texture2D(tPano, vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5)).rgb; }',
].join('\n');
const GLSL_CLOUD = [
  'uniform sampler3D tNoise; uniform float cBase, cTop, cover, dense; uniform vec2 wind;',
  'float cloudAt(vec3 p, float fine) {',
  '  float h = (p.y - cBase) / (cTop - cBase); if (h <= 0.0 || h >= 1.0) return 0.0;',
  '  vec2 w = p.xz + wind;',
  // where there are clouds at all (kilometres across), and how tall they stand there
  '  float m = texture(tNoise, vec3(w * 0.000061, 0.31)).b * 0.65 + texture(tNoise, vec3(w * 0.000173, 0.77)).b * 0.35;',
  '  float c = clamp(cover + (m - 0.5) * 1.5, 0.0, 1.0);',
  '  float tall = mix(0.35, 1.0, smoothstep(0.35, 0.85, c)), prof = smoothstep(0.0, 0.10, h) * (1.0 - smoothstep(tall * 0.45, tall, h));',
  '  if (prof * c < 0.02) return 0.0;',
  '  float s = texture(tNoise, vec3(w.x, p.y * 1.25, w.y) * 0.00047).r;',
  '  float d = s * prof - (1.0 - c) * 0.72;',
  '  if (d <= 0.0) return 0.0;',
  '  if (fine > 0.5) { float e = texture(tNoise, vec3(w.x, p.y, w.y) * 0.0031 + 0.13).g; d -= (1.0 - e) * 0.27 * (1.0 - smoothstep(0.0, 0.42, d)); }',
  '  return max(d, 0.0) * dense;',
  '}'].join('\n');

// ---------------------------------------------------------------- the clouds: marched at half resolution
const cloudMat = fsMat(GU, [
  GLSL_VIEW, GLSL_CLOUD,
  'uniform vec3 sunDir, sunCol, glowCol; uniform float sunK, nightK, haze;',
  'float hg(float c, float g) { float k = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (k * sqrt(k)); }',
  'void main() {',
  '  vec3 ray = viewRay(vUv); float len = length(ray), far = viewZ(vUv) * len; vec3 rd = ray / len;',
  '  gl_FragColor = vec4(0.0);',
  '  float t0 = 0.0, t1 = min(far, 42000.0);',
  '  if (abs(rd.y) < 1e-4) { if (camPos.y < cBase || camPos.y > cTop) return; }',
  '  else { float a = (cBase - camPos.y) / rd.y, b = (cTop - camPos.y) / rd.y; t0 = max(0.0, min(a, b)); t1 = min(t1, max(a, b)); }',
  '  if (t0 >= t1) return;',
  // an ordered 4 x 4 offset per pixel: the blur when it's laid over the picture averages exactly one block of it
  '  vec2 q = mod(floor(gl_FragCoord.xy), 4.0); vec2 q2 = mod(q, 2.0), q1 = floor(q * 0.5);',
  '  float j = (mod(q2.x * 2.0 + q2.y * 3.0 - 4.0 * q2.x * q2.y + 4.0, 4.0) * 4.0 + mod(q1.x * 2.0 + q1.y * 3.0 - 4.0 * q1.x * q1.y + 4.0, 4.0) + 0.5) / 16.0;',
  '  float cs = dot(rd, sunDir), phase = min(mix(hg(cs, 0.6), hg(cs, -0.18), 0.6) * 0.5 + 0.40, 1.15);',
  '  vec3 up = panoAt(vec3(0.05, 0.99, 0.05)), side = panoAt(normalize(vec3(rd.x, 0.06, rd.z)));',
  '  float T = 1.0, t = t0, wsum = 0.0, tsum = 0.0; vec3 L = vec3(0.0);',
  '  for (int i = 0; i < 84; i++) {',
  '    float st = max(26.0, t * 0.034), tt = t + st * j; if (tt > t1 || T < 0.015) break;',
  '    vec3 p = camPos + rd * tt; float d = cloudAt(p, 1.0);',
  '    if (d > 0.002) {',
  // how much sun gets through to here
  '      float od = 0.0, ls = 34.0; vec3 lp = p; for (int k = 0; k < 5; k++) { lp += sunDir * ls; od += cloudAt(lp, 0.0) * ls; ls *= 1.7; }',
  '      float lit = max(exp(-od * 0.030), 0.33 * exp(-od * 0.0065)), powder = 1.0 - 0.55 * exp(-d * 9.0);',
  '      float h = (p.y - cBase) / (cTop - cBase);',
  '      vec3 S = sunCol * sunK * lit * phase * powder * 1.75 + mix(side * 0.34, up * 0.62 + side * 0.18, clamp(h * 1.4, 0.0, 1.0));',
  '      S += glowCol * nightK * (1.0 - h) * (1.0 - h);',                                       // the city's own light on the undersides
  '      S = min(S, 0.7) + (S - min(S, 0.7)) * 0.32; float a = 1.0 - exp(-d * st * 0.034); L += T * a * S; wsum += T * a; tsum += T * a * tt; T *= 1.0 - a;',
  '    }',
  '    t += st;',
  '  }',
  '  if (wsum < 0.001) return;',
  // far clouds melt into the air like everything else
  '  float D = tsum / wsum, fade = exp(-D * (haze * 0.45 + 1.0 / 26000.0)), a = 1.0 - T;',
  '  gl_FragColor = vec4(mix(side * a, L, fade), a * mix(0.35, 1.0, fade)); gl_FragColor.rgb *= mix(0.35, 1.0, fade);',
  '}'].join('\n'));

// ---------------------------------------------------------------- global illumination: light that has bounced once
// From each point, a dozen looks at what's round it in the picture (half resolution): a surface facing it hands on some of
// its own colour (a sunlit red wall warms the pavement, a shop window lights the street), and close corners shut light out.
const giMat = fsMat(GU, [
  GLSL_VIEW, 'uniform sampler2D tColor; uniform vec2 texel; uniform float giK;',
  'vec3 at(vec2 uv) { return vec3((uv * 2.0 - 1.0) * tanH, -1.0) * viewZ(uv); }',
  'void main() {',
  '  gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); float z = viewZ(vUv); if (giK <= 0.0 || z > 240.0) return;',
  '  vec3 P = at(vUv), a = at(vUv + vec2(texel.x, 0.0)) - P, b = P - at(vUv - vec2(texel.x, 0.0)), c = at(vUv + vec2(0.0, texel.y)) - P, d = P - at(vUv - vec2(0.0, texel.y));',
  '  vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));',
  '  vec2 q = mod(floor(gl_FragCoord.xy), 4.0), q2 = mod(q, 2.0), q1 = floor(q * 0.5);',
  '  float j = (mod(q2.x * 2.0 + q2.y * 3.0 - 4.0 * q2.x * q2.y + 4.0, 4.0) * 4.0 + mod(q1.x * 2.0 + q1.y * 3.0 - 4.0 * q1.x * q1.y + 4.0, 4.0) + 0.5) / 16.0;',
  '  vec3 L = vec3(0.0); float ao = 0.0, asp = tanH.x / tanH.y;',
  '  for (int i = 0; i < 14; i++) {',
  '    float f = float(i), near = mod(f, 2.0), R = near > 0.5 ? 1.3 : 9.0, k = (floor(f * 0.5) + 0.35 + j * 0.65) / 7.0, an = (f + j) * 2.39996;',
  '    float rs = clamp(R / (z * tanH.y * 2.0), 0.004, 0.32) * k; vec2 uv = vUv + vec2(cos(an) / asp, sin(an)) * rs; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;',
  '    vec3 v = at(uv) - P; float l = length(v) + 1e-3, cs = dot(N, v) / l;',
  '    if (near > 0.5) ao += clamp(cs - 0.12, 0.0, 1.0) * smoothstep(1.6, 0.2, l);',
  '    else if (l < 26.0) L += min(texture2D(tColor, uv).rgb, vec3(2.2)) * clamp(cs, 0.0, 1.0) * smoothstep(20.0, 3.0, l);',
  '  }',
  '  float fade = 1.0 - smoothstep(130.0, 230.0, z); gl_FragColor = vec4(L / 7.0 * fade, 1.0 - clamp(ao / 7.0 * 2.7, 0.0, 0.8) * fade);',
  '}'].join('\n'));
// each 4 x 4 block of that holds sixteen different sets of looks: averaging one whole block, kept to the same surface, takes
// the dots out exactly
const giBlurMat = fsMat({ ...GU, tRaw: { value: null }, cell: { value: new THREE.Vector2() } }, [
  GLSL_VIEW, 'uniform sampler2D tRaw; uniform vec2 cell;',
  'void main() {',
  '  float z = viewZ(vUv); if (z > 240.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }',
  '  float dx = viewZ(vUv + vec2(cell.x, 0.0)) - viewZ(vUv - vec2(cell.x, 0.0)), dy = viewZ(vUv + vec2(0.0, cell.y)) - viewZ(vUv - vec2(0.0, cell.y)); vec2 g = clamp(vec2(dx, dy) * 0.5, -z * 0.08, z * 0.08); vec4 s = vec4(0.0); float w = 0.0;',
  '  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 o = vec2(float(x), float(y)); vec2 uv = vUv + o * cell; float e = abs(viewZ(uv) - z - dot(g, o)), k = 0.002 + 1.0 - smoothstep(0.02 * z + 0.05, 0.05 * z + 0.2, e); s += texture2D(tRaw, uv) * k; w += k; }',
  '  gl_FragColor = s / w;',
  '}'].join('\n'));

// ---------------------------------------------------------------- shafts of sunlight: from each point, look along the picture toward the sun; the more
// open sky on the way, the more light spills over (trees, wires and rooftops cut it into beams). A quarter of the size
const rayMat = fsMat(GU, [
  GLSL_VIEW, 'uniform vec3 sunUV;',
  'void main() {',
  '  float asp = tanH.x / tanH.y, s = 0.0, w = 1.0, ws = 0.0; vec2 d = (sunUV.xy - vUv) / 40.0, uv = vUv;',
  '  for (int i = 0; i < 40; i++) { uv += d; vec2 q = (uv - sunUV.xy) * vec2(asp, 1.0); float on = uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0 ? 0.0 : step(9.0e5, viewZ(uv)); s += on * exp(-dot(q, q) * 9.0) * w; ws += w; w *= 0.975; }',
  '  vec2 q = (vUv - sunUV.xy) * vec2(asp, 1.0); gl_FragColor = vec4(vec3(s / ws * exp(-length(q) * 2.2)), 1.0);',
  '}'].join('\n'));

// ---------------------------------------------------------------- the air: haze that scatters the sky's own light, cloud shadows, clouds
const airMatPost = fsMat(GU, [
  GLSL_VIEW, GLSL_CLOUD, RIPPLES, 'uniform float rainT, rainK;',
  'uniform sampler2D tRays, tVol; uniform float volK; uniform vec3 sunUV, rayCol; uniform sampler2D tGI; uniform float giK, ssrK, time; uniform mat4 curVP;',
  'uniform sampler2D tColor, tCloud; uniform vec3 sunDir; uniform vec2 texel; uniform float haze, blueK, hazeH, groundY, shadowK, plFloor; uniform vec4 pl;',
  // how much air of scale height H lies along the ray
  'float column(float y0, float dy, float L, float H) { float a = exp(-max(y0, -200.0) / H), k = dy * L / H; return a * L * (abs(k) < 1e-3 ? 1.0 : (1.0 - exp(-clamp(k, -30.0, 30.0))) / k); }',
  'void main() {',
  '  vec3 ray = viewRay(vUv); float len = length(ray), z = viewZ(vUv), L = z * len; vec3 rd = ray / len;',
  '  vec4 c0 = texture2D(tColor, vUv); vec3 c = c0.rgb; float mask = 0.0, lz = log2(min(z, 40000.0) + 1.0);',
  '  if (giK > 0.0 && z < 240.0) {',
  '    vec4 g = vec4(0.0); float gw = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0) * texel * 2.0; float w = 1.0 / (0.004 + abs(log2(min(viewZ(vUv + o), 40000.0) + 1.0) - lz)); g += texture2D(tGI, vUv + o) * w; gw += w; }',
  '    g /= gw; float mx = max(c.r, max(c.g, c.b)); vec3 alb = c / (mx + 0.45); c = c * mix(1.0, g.a, 0.8 * (1.0 - 0.6 * smoothstep(0.7, 1.6, mx))) + alb * g.rgb * giK;',
  '  }',
  // a wet (or, at night, faintly polished) street: follow the mirrored line of sight through the picture until it goes behind something
  '  float rf = (1.0 - c0.a) * ssrK;',
  '  if (rf > 0.015 && z < 160.0) {',
  '    vec3 p = camPos + ray * z; vec2 e = 2.0 / vec2(textureSize(tDepth, 0)); vec3 px = camPos + viewRay(vUv + vec2(e.x, 0.0)) * viewZ(vUv + vec2(e.x, 0.0)) - p, py = camPos + viewRay(vUv + vec2(0.0, e.y)) * viewZ(vUv + vec2(0.0, e.y)) - p;',
  '    vec3 n = normalize(cross(px, py)); if (n.y < 0.0) n = -n; if (n.y < 0.75) n = vec3(0.0, 1.0, 0.0);',
  '    vec2 wv = texture(tNoise, vec3(p.xz * 0.21, time * 0.05)).rg - texture(tNoise, vec3(p.zx * 0.33 + 0.4, time * 0.04)).rg; n = normalize(n + vec3(wv.x, 0.0, wv.y) * mix(0.05, 0.012, rf)); if (rainK > 0.02 && z < 26.0) { vec2 rp = ripples(p.xz, rainT); n = normalize(n + vec3(rp.x, 0.0, rp.y) * rainK * 0.16 * smoothstep(26.0, 8.0, z)); }',
  '    vec3 r = reflect(rd, n); float F = 0.05 + 0.95 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 4.0), t = 0.25, pt = 0.0, hit = 0.0; vec2 huv = vec2(0.0);',
  '    float jt = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));',
  '    if (r.y > 0.0) for (int i = 0; i < 34; i++) {',
  '      float s = t * (0.86 + 0.28 * jt); vec4 h = curVP * vec4(p + r * s, 1.0); if (h.w < 0.1) break; vec2 uv = h.xy / h.w * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) break;',
  '      float sz = viewZ(uv); if (h.w > sz && h.w - sz < (s - pt) * 1.6 + 0.35) {',
  '        float a = pt, b = s; for (int q = 0; q < 5; q++) { float m = (a + b) * 0.5; vec4 k = curVP * vec4(p + r * m, 1.0); vec2 u = k.xy / k.w * 0.5 + 0.5; if (k.w > viewZ(u)) b = m; else a = m; huv = u; }',
  '        hit = 1.0; t = s; break; }',
  '      pt = s; t *= 1.19; if (t > 130.0) break;',
  '    }',
  '    if (hit > 0.5) { vec2 ed = smoothstep(vec2(0.0), vec2(0.08), huv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - huv); float bl = (1.0 - rf) * 0.02 + 0.0015;',
  '      vec3 m = (texture2D(tColor, huv).rgb * 2.0 + texture2D(tColor, huv + vec2(0.0, bl)).rgb + texture2D(tColor, huv - vec2(0.0, bl)).rgb + texture2D(tColor, huv + vec2(bl * 0.4, bl * 2.0)).rgb + texture2D(tColor, huv - vec2(bl * 0.4, bl * 2.0)).rgb) / 6.0;',
  '      c = mix(c, min(m, vec3(3.0)), clamp(F * 1.25, 0.0, 1.0) * rf * ed.x * ed.y * smoothstep(160.0, 90.0, z)); }',
  '  }',
  '  if (z < 9.0e5) {',
  '    vec3 p = camPos + rd * L;',
  '    if (shadowK > 0.01 && p.y < cBase) {',
  '      float s = 0.0, k = (mix(cBase, cTop, 0.22) - p.y) / max(sunDir.y, 0.16); vec3 q = p + sunDir * k; q.y = mix(cBase, cTop, 0.22);',
  '      s = smoothstep(0.02, 0.2, cloudAt(q, 0.0)); c *= 1.0 - shadowK * s;',
  '    }',
  // haze hangs low (dust, moisture); the clean air above it takes out blue light first, which is why far hills go blue
  '    float m = haze * column(camPos.y - groundY, rd.y, L, hazeH), r = blueK * column(camPos.y - groundY, rd.y, L, 8000.0);',
  // (two kinds of air: molecules scatter blue light every way, dust and damp scatter all colours, mostly onward from the
  // sun, so the distance glows gold towards a low sun and stays blue away from it)
  '    vec3 bR = r * vec3(0.42, 1.0, 2.3), T = exp(-vec3(m) - bR), away = 1.0 - T;',
  '    vec3 air = panoAt(normalize(vec3(rd.x, max(rd.y, 0.0) + 0.025, rd.z))), high = panoAt(normalize(vec3(rd.x * 0.6, 0.55, rd.z * 0.6)));',
  '    vec3 sR = mix(air * vec3(0.62, 0.86, 1.18), high * 1.15, 0.35), sM = mix(air, vec3(dot(air, vec3(0.3, 0.59, 0.11))), 0.18);',
  '    c = c * T + (sR * bR + sM * m) / max(bR + vec3(m), vec3(1e-6)) * away;',
  '    float dp = distance(p, pl.xyz); mask = (1.0 - smoothstep(pl.w * 0.85, pl.w, dp)) * step(plFloor, p.y);',
  '  }',
  // lay the clouds over: four taps averaging one 4 x 4 block, keeping to the same side of any edge
  '  vec4 cl = vec4(0.0); float ws = 0.0;',
  '  for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0) * texel * 2.0;',
  '    float w = 1.0 / (0.02 + abs(log2(min(viewZ(vUv + o), 40000.0) + 1.0) - lz)); cl += texture2D(tCloud, vUv + o) * w; ws += w; }',
  '  cl /= ws;',
  '  bool inside = camPos.y > cBase && camPos.y < cTop; float e = ((camPos.y < cBase ? cBase : cTop) - camPos.y) / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y);',
  '  if (inside || (e > 0.0 && L > e)) c = c * (1.0 - cl.a) + cl.rgb;',
  '  if (volK > 0.5) { vec3 v = vec3(0.0); float vw = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -0.5 : 0.5, (i == 0 || i == 2) ? -0.5 : 0.5) * texel * 2.0; float w = 1.0 / (0.03 + abs(log2(min(viewZ(vUv + o), 40000.0) + 1.0) - lz)); v += texture2D(tVol, vUv + o).rgb * w; vw += w; } c += v / vw; }',
  '  if (sunUV.z > 0.0) c += rayCol * texture2D(tRays, vUv).r * sunUV.z;',
  // (the odd far-off pixel comes out as no number at all, and bloom would make a star of it: take its neighbour's colour)
  '  float odd = dot(c, vec3(1.0)); if (isnan(odd) || isinf(odd)) { c = texture2D(tColor, vUv + vec2(0.004, 0.002)).rgb; odd = dot(c, vec3(1.0)); if (isnan(odd) || isinf(odd)) c = vec3(0.2); }',
  '  gl_FragColor = vec4(c, 1.0 - mask);',                 // (alpha marks you and what you're riding: the motion blur leaves that sharp)
  '}'].join('\n'));

// ---------------------------------------------------------------- motion blur
const BlurShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: FSQ_VERT,
  fragmentShader: [
    GLSL_VIEW,
    'uniform sampler2D tDiffuse; uniform mat4 prevVP; uniform vec3 plMove; uniform float blurK;', GLSL_HOT,
    'void main() {',
    '  vec4 c = texture2D(tDiffuse, vUv); gl_FragColor = vec4(c.rgb, 1.0);',
    '  float z = min(viewZ(vUv), 50000.0); if (z < 0.6) return;',
    // hot air bends what's behind it, and lays a strip of sky on the road far ahead (effects.js)
    '  float far; vec2 hot = c.a < 0.5 ? vec2(0.0) : hotAir(vUv, z, viewRay(vUv), far);',
    '  if (dot(hot, hot) > 1e-9) { vec4 h = texture2D(tDiffuse, vUv + hot); if (h.a > 0.5) { c.rgb = h.rgb; gl_FragColor.rgb = c.rgb; } }',
    '  if (c.a > 0.5 && far > 0.01) { float e = viewRay(vUv).y / length(viewRay(vUv)); vec4 m = texture2D(tDiffuse, vUv + hot * 2.0 + vec2(0.0, min(0.12, (-e * 2.0 + 0.004) / (2.0 * tanH.y)))); c.rgb = mix(c.rgb, m.rgb, far * 0.62 * step(0.5, m.a)); gl_FragColor.rgb = c.rgb; }',
    '  if (blurK <= 0.0 || z < 1.4) return;',
    '  float me = 1.0 - c.a; vec3 p = camPos + viewRay(vUv) * z - plMove * me;',          // you move with the camera, so you stay sharp
    '  vec4 q = prevVP * vec4(p, 1.0); if (q.w <= 0.05) return;',
    '  vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * blurK; float l = length(v); if (l < 0.0006) return;',
    '  v *= min(1.0, 0.045 / l);',
    '  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5, n = 1.0; vec3 s = c.rgb;',
    '  for (int i = 0; i < 12; i++) {',
    '    vec2 uv = clamp(vUv + v * ((float(i) + 0.5 + j) / 12.0 - 0.5), 0.001, 0.999); vec4 t = texture2D(tDiffuse, uv);',
    '    float w = me > 0.5 ? 1.0 : t.a; s += t.rgb * w; n += w;',                        // (don't smear yourself into the road)
    '  }',
    '  gl_FragColor = vec4(s / n, 1.0);',
    '}'].join('\n'),
};
for (const k of ['tDepth', 'tPano', 'camPos', 'camMat', 'tanH', 'logK', 'prevVP', 'plMove', 'blurK']) BlurShader.uniforms[k] = GU[k];
Object.assign(BlurShader.uniforms, HOT_U);

// ---------------------------------------------------------------- the first passes of a frame (core.js puts them in the composer)
function setupCinema() {
  GFX.on = false; GFX.hasPrev = false;
  if (GFX.rt) { GFX.rt.dispose(); GFX.cloudRT.dispose(); GFX.giRT.dispose(); GFX.giRaw.dispose(); GFX.rayRT.dispose(); GFX.rt = GFX.cloudRT = GFX.giRT = GFX.giRaw = null; }
  if (!renderer || quality !== 'ultra' || !renderer.capabilities.isWebGL2) { GU.ssrK.value = 0; partHome(); return null; }
  const half = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.HalfFloatType, depthBuffer: false };
  if (!GFX.noise) GFX.noise = makeCloudNoise();
  if (!GFX.pano) {
    GFX.pano = new THREE.WebGLRenderTarget(256, 128, half); GFX.pano.texture.wrapS = THREE.RepeatWrapping;
    // the sky as a small panorama (sharing the sky's own uniforms, without the sun's disc): what the air and the clouds are lit by
    GFX.panoMat = new THREE.ShaderMaterial({ uniforms: skyMat.uniforms, defines: { NO_DISC: 1 }, fragmentShader: skyMat.fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }' });
    GFX.panoMat.fragmentShader = skyMat.fragmentShader.replace('varying vec3 vDir;', 'varying vec2 vUv; vec3 vDir;')
      .replace('void main() {', 'void main() { float pa = (vUv.x - 0.5) * 6.2831853, pe = (vUv.y - 0.5) * 3.14159265; vDir = vec3(cos(pa) * cos(pe), sin(pe), sin(pa) * cos(pe));');
  }
  // the scene gets its own target with a 24-bit depth texture (three's default 16 bits flickers over a 60 km view)
  // (four samples a pixel: clean edges on wires, railings and leaves)
  GFX.rt = new THREE.WebGLMultisampleRenderTarget(4, 4, { ...half, depthBuffer: true }); GFX.rt.samples = 4;
  GFX.rt.depthTexture = new THREE.DepthTexture(4, 4); GFX.rt.depthTexture.type = THREE.UnsignedIntType;
  GFX.cloudRT = new THREE.WebGLRenderTarget(4, 4, half); GFX.giRT = new THREE.WebGLRenderTarget(4, 4, half); GFX.giRaw = new THREE.WebGLRenderTarget(4, 4, half); giBlurMat.uniforms.tRaw.value = GFX.giRaw.texture; GU.tGI.value = GFX.giRT.texture; GFX.rayRT = new THREE.WebGLRenderTarget(4, 4, half); GU.tRays.value = GFX.rayRT.texture;
  GU.tColor.value = GFX.rt.texture; GU.tDepth.value = GFX.rt.depthTexture; GU.tCloud.value = GFX.cloudRT.texture; GU.tPano.value = GFX.pano.texture; GU.tNoise.value = GFX.noise;
  volSetup(half); GFX.on = true; partHome();
  return {
    enabled: true, needsSwap: false, clear: false, renderToScreen: false,
    setSize(w, h) { w = Math.max(1, Math.floor(w)); h = Math.max(1, Math.floor(h)); GFX.rt.setSize(w, h); const cw = Math.max(1, w >> 1), ch = Math.max(1, h >> 1); GFX.cloudRT.setSize(cw, ch); volSize(cw, ch); GFX.giRT.setSize(cw, ch); GFX.giRaw.setSize(cw, ch); GFX.rayRT.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); giBlurMat.uniforms.cell.value.set(1 / cw, 1 / ch); GU.texel.value.set(0.5 / cw, 0.5 / ch); },
    render(r, write, read) {
      r.setRenderTarget(GFX.rt); r.clear(); r.render(scene, camera);
      cinemaUniforms();
      drawFull(GFX.panoMat, GFX.pano);
      const outside = camera.position.y > -400;                  // (rooms are built far below the city: no weather in there)
      if (outside) drawFull(cloudMat, GFX.cloudRT); else { r.setRenderTarget(GFX.cloudRT); r.clear(); }
      if (GU.giK.value > 0) { drawFull(giMat, GFX.giRaw); drawFull(giBlurMat, GFX.giRT); }
      if (GU.sunUV.value.z > 0) drawFull(rayMat, GFX.rayRT);
      volFrame(!outside); volDraw(r);                              // light in the air (atmos.js)
      drawFull(airMatPost, read);
      const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(read); r.render(PART.scene, camera); r.autoClear = ac;
    },
  };
}
const _ray = new THREE.Vector3(), _vp = new THREE.Matrix4(), _pl = new THREE.Vector3();
function cinemaUniforms() {
  const U = GU, cam = camera.position, inRoom = cam.y < -400, now = performance.now() / 1000, dt = Math.max(0.001, now - GFX.lastT); GFX.lastT = now;
  U.camPos.value.copy(cam); U.camMat.value.copy(camera.matrixWorld);
  const th = Math.tan(camera.fov * Math.PI / 360); U.tanH.value.set(th * camera.aspect, th); U.logK.value = Math.log2(camera.far + 1);
  // the sun (or moon) on the clouds, and the city's glow under them at night
  const D = DAY.dyn; if (D) U.sunCol.value.copy(DAY.el < -6 ? DAY.dir : DAY.disc); else { U.sunCol.value.set(C.sun || '#ffffff'); if (SUN.y < 0.25 && !C.night) U.sunCol.value.lerp(_sunLow, 0.55); }
  U.sunK.value = (D ? (DAY.el < -6 ? 0.1 * smooth(6, 12, -DAY.el) : lerp(0, 1.05, smooth(-7, 8, DAY.el))) : C.night ? 0.1 : C.dusk ? 0.7 : 1.05) * (1 - 0.45 * WX.rain - 0.25 * WX.fog); U.nightK.value = D ? 0.13 * DAY.n : C.night ? 0.16 : C.dusk ? 0.05 : 0;
  if (D || C.night) U.glowCol.value.copy(cyber().glow).lerp(cyber().cloud, 0.6).multiplyScalar(0.4); else U.glowCol.value.set('#ffb27a');
  const base = GFX.groundY; U.groundY.value = base; U.cBase.value = base + CLOUD_BASE - 120 * WX.rain; U.cTop.value = base + CLOUD_TOP;
  U.cover.value = clamp(lerp(lerp(CLOUD_CLEAR[cityKey] || 0.44, 0.68, WX.cloud), 0.8, WX.rain * 0.8), 0, 0.9); U.dense.value = 1 + 0.8 * WX.rain;
  U.wind.value.set(simTime * 7, simTime * 3.5);
  // the air: a clear day fades mountains over tens of kilometres; fog is a thick low layer you can climb out of
  const dirty = (VIS[cityKey] || 0.0002) / 0.00016;
  U.haze.value = inRoom ? 0 : (1 / 30000) * dirty * (1 + 1.1 * WX.cloud) * (1 + 7 * WX.rain) * (1 + 85 * WX.fog * WX.fog);
  U.blueK.value = inRoom ? 0 : 1 / 42000; U.hazeH.value = lerp(1100, 170, clamp(WX.fog, 0, 1));
  U.shadowK.value = inRoom || (!D && C.night) ? 0 : 0.42 * clamp(1 - WX.cloud, 0, 1) * (D ? smooth(1, 14, DAY.el) : C.dusk ? 0.5 : 1);
  // you (kept sharp by the motion blur) and how far you and the camera moved since the last frame
  const F = typeof FOOT !== 'undefined' && FOOT.on ? FOOT : null, a = F && F.air, car = F && F.car, lift = inRoom ? 0 : GH(S.x, S.z);
  const rad = a ? (a.fighter ? 11 : a.jet ? 23 : a.kind === 'heli' ? 7.5 : 7) : car ? 3.3 : F ? 1.35 : 1.75, mid = a ? 1.6 : car ? 0.9 : 1.05;
  _pl.set(S.x, S.y + lift + mid, S.z); if (inRoom && F) _pl.set(F.x, STORE_Y + 1, F.z);
  U.pl.value.set(_pl.x, _pl.y, _pl.z, rad); U.plFloor.value = a && !a.ground ? -1e6 : _pl.y - mid + 0.07;
  U.plMove.value.subVectors(_pl, GFX.prevPl);
  _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const jumped = GFX.prevCam.distanceTo(cam) > Math.max(6, 420 * dt);           // a cut (respawn, a new camera): no streaks
  U.prevVP.value.copy(GFX.prevVP); U.curVP.value.copy(_vp); U.time.value = simTime;
  { // where the sun is in the picture, and how strongly it glares (nothing at night, behind you or behind cloud)
    const f = camera.getWorldDirection(_ray), a = f.dot(SUN); _ray.copy(cam).addScaledVector(SUN, 5000).applyMatrix4(_vp);
    U.sunUV.value.set(_ray.x * 0.5 + 0.5, _ray.y * 0.5 + 0.5, LIGHT.day > 0.01 && SUN.y > 0 ? smooth(0.15, 0.5, a) * LIGHT.day * clamp(1 - WX.cloud * 1.2 - WX.fog, 0, 1) : 0);
    U.rayCol.value.copy(DAY.dyn ? DAY.disc : dirL.color).multiplyScalar(0.24);
  } U.giK.value = inRoom ? 0 : 1.1; U.ssrK.value = inRoom ? 0 : 1;
  hotFrame(inRoom);
  U.blurK.value = GFX.blur && GFX.hasPrev && !jumped && !inRoom && state === 'play' && !mapOpen ? Math.min(1.2, 0.014 / dt) * speedBlur() : 0;   // (a ~1/70 s shutter whatever the frame rate, and only at speed: effects.js)
  GFX.prevVP.copy(_vp); GFX.prevCam.copy(cam); GFX.prevPl.copy(_pl); GFX.hasPrev = true;
}
const _sunLow = new THREE.Color('#ff9a5a');
// once a frame before drawing: where the city's ground is, and how far up through the cloud layer you are
function cinemaFrame() {
  if (MAP && GFX.groundKey !== MAP.key) { GFX.groundKey = MAP.key; const p = typeof spawnPoint === 'function' ? spawnPoint() : [0, 0]; GFX.groundY = GH(p[0], p[1]); GFX.hasPrev = false; }
  const y = camera.position.y + LIFT.cam * 0 - GFX.groundY;                      // (after the lift: the camera's real height)
  GFX.above = GFX.on ? smooth(CLOUD_BASE + 250, CLOUD_TOP, y) : 0;
  rainDraw();          // (rainfall.js)
}

// ---------------------------------------------------------------- GPU particles
// Every particle is written once, when it's born; the vertex shader works out where it has got to and what it looks
// like now. Thousands cost nothing on the CPU. Kinds: 0 smoke (0.2: thin smoke), 1 fire (burning down to dark smoke), 2 spark, 3 glow,
// 2.5 spark that bounces off the ground (its last size is its height above it), 4 a solid bit that catches the light, 5 dust and
// 6 spray (the fraction says how thick: 5.3 is 30%).
const PART = { N: 14000, next: 0, t: 0, lo: 1e9, hi: -1, scene: new THREE.Scene(), mesh: null, home: null };
(() => {
  const N = PART.N, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k of ['aP', 'aV', 'aS', 'aC']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); PART[k] = a; }
  g.instanceCount = N;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uNoise: { value: detailTex }, sunV: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, ambC: { value: new THREE.Color() }, tDepth: GU.tDepth, logK: GU.logK, uWind: { value: new THREE.Vector2(0.5, 0) }, hazeC: { value: new THREE.Color() }, hazeK: { value: 0 },
      hP: { value: new THREE.Vector3() }, hD: { value: new THREE.Vector3(0, 0, 1) }, hC: { value: new THREE.Color(0, 0, 0) }, lP: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, lC: { value: new THREE.Color(0, 0, 0) } },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false,
    vertexShader: [
      '#include <common>', '#include <logdepthbuf_pars_vertex>',
      'attribute vec4 aP, aV, aS, aC; uniform float uT; uniform vec2 uWind; uniform vec3 hP, hD, hC, lC; uniform vec4 lP[6]; varying vec2 vQ; varying vec4 vK; varying vec3 vC, vL; varying float vZ;',
      'void main() { vL = vec3(0.0);',
      '  float age = uT - aP.w, k = age / max(aV.w, 0.001); vQ = position.xy; vK = vec4(k, aS.x, aS.w, 1.0); vC = aC.rgb; vZ = 1.0;',
      '  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
      '  if (aV.w > 0.0 && age >= 0.0 && k < 1.0) {',
      '    float dr = max(aC.w, 0.01), e = exp(-dr * age); vec3 p = aP.xyz + aV.xyz * (1.0 - e) / dr, v = aV.xyz * e;',
      '    if (aS.x < 1.5) { p.y += (aS.x < 0.5 ? 0.35 : 1.3) * age * min(aS.z * 0.35 + 0.4, 2.5); p.xz += uWind * age; }',       // hot air rises, wind carries it
      '    else if (aS.x < 2.2 || (aS.x > 3.5 && aS.x < 4.5)) { p.y -= 4.9 * age * age; v.y -= 9.8 * age; }',
      '    else if (aS.x < 2.7) {',                                                                                              // down, one hop, then it slides
      '      float t1 = (aV.y + sqrt(aV.y * aV.y + 19.6 * aS.z)) / 9.8, t2 = age - t1; if (t2 < 0.0) { p.y = aP.y + aV.y * age - 4.9 * age * age; v.y = aV.y - 9.8 * age; }',
      '      else { float u = (9.8 * t1 - aV.y) * 0.4, f = 2.0 * u / 9.8 - t2; p.y = aP.y - aS.z + 0.012 + (f > 0.0 ? u * t2 - 4.9 * t2 * t2 : 0.0); v.y = f > 0.0 ? u - 9.8 * t2 : 0.0; }',
      '    }',
      '    float o = 1.0 - k, s = mix(aS.y, aS.z, 1.0 - o * o); if (aS.x > 2.2 && aS.x < 2.7) s = aS.y;',
      // dust hangs and settles, spray falls out of the air; both stay off the ground as they grow
      '    if (aS.x > 4.9 && aS.x < 6.95) { p.xz += uWind * age * 0.8; p.y += s * 0.4 + (aS.x < 6.0 ? 0.16 * age : -0.55 * age * age * o); }',
      // lit by your headlight and the nearest street lamps
      '    if (aS.x < 1.5 || aS.x > 3.5) { vec3 h = p - hP; float hd = length(h); vL = hC * smoothstep(0.86, 0.97, dot(h / max(hd, 0.01), hD)) / (1.0 + hd * hd * 0.02); for (int i = 0; i < 6; i++) { vec3 l = lP[i].xyz - p; vL += lC * lP[i].w / (dot(l, l) + 9.0); } }',
      '    vec2 q = position.xy; if (aS.x > 6.95 && aS.x < 7.95) p.xz += q * s; vec4 mv = viewMatrix * vec4(p, 1.0);',
      '    if ((aS.x > 1.5 && aS.x < 2.7) || (aS.x > 3.5 && aS.x < 4.5)) {',                                                                                      // sparks stretch along their flight
      '      vec3 vv = (viewMatrix * vec4(v, 0.0)).xyz; vec2 d = normalize(vv.xy + vec2(1e-4, 0.0)); float sp = length(vv.xy) * (aS.x > 3.5 ? 0.007 : 0.017);',
      '      mv.xy += (d * q.x * (s + sp) + vec2(-d.y, d.x) * q.y * max(s, -mv.z * 0.0009));',
      '    } else if (aS.x > 6.95) { if (aS.x > 7.95) mv.xy += vec2(q.x, q.y + 0.9) * s; }',
      '    else { float a = aS.w * 6.283 + (aS.w - 0.5) * age * 0.9, c = cos(a), n = sin(a); mv.xy += mat2(c, n, -n, c) * q * s; vQ = mat2(c, n, -n, c) * q; }',
      '    vZ = -mv.z; vK.w = s; gl_Position = projectionMatrix * mv;',
      '  }',
      '#include <logdepthbuf_vertex>', '}'].join('\n'),
    fragmentShader: [
      '#include <common>', '#include <logdepthbuf_pars_fragment>',
      'uniform sampler2D uNoise, tDepth; uniform vec3 sunV, sunC, ambC, hazeC; uniform float logK, uT, hazeK; varying vec2 vQ; varying vec4 vK; varying vec3 vC, vL; varying float vZ;',
      'void main() {', '#include <logdepthbuf_fragment>',
      '  float k = vK.x, soft = clamp(vZ * 1.4 - 0.5, 0.0, 1.0);',
      '#ifdef SOFT',
      // (drawn after the clouds and haze: tested against the scene by hand, fading out where it meets a surface)
      '  float sd = texture2D(tDepth, gl_FragCoord.xy / vec2(textureSize(tDepth, 0))).r; float sz = sd >= 0.9999999 ? 1.0e6 : exp2(sd * logK) - 1.0;',
      '  soft *= (vK.y > 1.5 && vK.y < 2.7) || (vK.y > 3.5 && vK.y < 4.5) ? step(vZ, sz) : vK.y > 6.95 ? step(vZ, sz * 1.006 + 0.03) : clamp((sz - vZ) / (0.15 + vK.w * 0.45), 0.0, 1.0);',
      '#endif',
      '  if (soft <= 0.0) discard;',
      '  float r = length(vQ), a = 0.0, keep = 1.0; vec3 c = vC;',
      '  if (vK.y > 2.8 && vK.y < 3.5) { float g = max(0.0, 1.0 - r); a = g * g * (1.0 - k); keep = 0.0; }',
      '  else if (vK.y > 3.5 && vK.y < 4.5) { float q = 1.0 - dot(vQ, vQ); if (q <= 0.0) discard; a = min(1.0, q * 3.0); c = vC * (ambC * (0.8 + 0.4 * vQ.y) + sunC * 0.7 + vL); }',
      '  else if (vK.y > 6.95) {',
      // a ring spreading on wet ground; the little crown a drop throws up
      '    float e = 1.0 - k; if (vK.y < 7.95) { float w = (r - 0.8) / 0.13; a = exp(-w * w) * e * e * fract(vK.y); } else { float y = vQ.y * 0.5 + 0.5, w = (abs(vQ.x) - 0.12 - (0.3 + 0.5 * k) * y) / 0.2, m = vQ.x * 2.2; a = (exp(-w * w) * (0.55 - y * 0.35) + exp(-m * m - y * y * 7.0) * 0.8) * smoothstep(0.0, 0.1, y) * smoothstep(1.0, 0.8, y) * e * fract(vK.y); }',
      '    c = vC * (hazeC * 1.05 + ambC * 0.4 + sunC * 0.25 + vL * 1.5);',
      '  }',
      // (a spark is brightest at its head and goes from yellow to red as it cools)
      '  else if (vK.y > 1.5 && vK.y < 2.8) { a = (1.0 - vQ.x * vQ.x) * (1.0 - vQ.y * vQ.y) * (0.45 + 0.55 * vQ.x) * min(1.0, (1.0 - k) * 2.0); c = vC * mix(vec3(1.0, 1.15, 1.6), vec3(0.8, 0.42, 0.16), smoothstep(0.0, 0.9, k)); keep = 0.0; }',
      '  else {',
      '    vec2 nu = vQ * 0.24 + vK.z * vec2(7.3, 3.1); float n = texture2D(uNoise, nu + k * 0.03).g * 0.55 + texture2D(uNoise, nu * 0.32 - k * 0.012).r * 0.45;',
      '    if (vK.y > 4.9) { float n2 = texture2D(uNoise, nu * 2.6 + vK.z * 5.0 - k * 0.05).g; n = clamp(0.5 + (n * 0.6 + n2 * 0.4 - 0.5) * 1.9, 0.0, 1.0); soft *= mix(0.12, 1.0, smoothstep(1.0, 6.0, vZ)); }',          // (torn into wisps; thin right in front of the lens)
      '    a = smoothstep(1.0, 0.35, r + (n - 0.5) * 1.15 * (0.5 + 0.5 * k)) ; a *= smoothstep(1.0, 0.8, r);',
      '    vec3 nn = normalize(vec3(vQ + (n - 0.5) * 1.2, sqrt(max(0.05, 1.0 - r * r)))); float l = clamp(dot(nn, sunV) * 0.6 + 0.45, 0.0, 1.0);',
      '    vec3 smoke = (vK.y > 0.5 ? vec3(0.06, 0.052, 0.048) : vC) * (ambC + sunC * l + vL);',
      '    if (vK.y > 4.9) { float dn = fract(vK.y), th = vK.y > 5.99 ? 1.0 : 0.5, fw = clamp(-sunV.z, 0.0, 1.0); fw *= fw; fw *= fw; a *= dn * min(1.0, k * 9.0) * (1.0 - k) * (1.0 - 0.3 * k); c = vC * (0.5 + 0.9 * n) * (ambC * 1.15 + sunC * (l * 0.72 + th * fw * 1.5) + vL); }',
      '    else if (vK.y < 0.5) { a *= min(1.0, k * 14.0) * (1.0 - k) * (1.0 - k * 0.4) * (vK.y > 0.1 ? 0.3 : 1.0); c = smoke; }',
      '    else {',
      // burning: white-hot inside, orange, deep red where it cools, then only black smoke is left. Torn at two sizes
      '      vec2 fu = nu * 2.3 + vec2(vK.z * 3.0, -k * 0.16); float f2 = texture2D(uNoise, fu).g, f3 = texture2D(uNoise, fu * 2.7 + f2 * 0.12).g, f = clamp(0.5 + (n * 0.42 + f2 * 0.36 + f3 * 0.22 - 0.5) * 2.4, 0.0, 1.0);',
      '      float h = clamp(1.32 - k * 2.1 - r * 0.62 + (f - 0.5) * 1.35, 0.0, 1.0); vec3 fire = vC * (vec3(0.5, 0.05, 0.006) * smoothstep(0.05, 0.3, h) + vec3(1.35, 0.36, 0.035) * smoothstep(0.25, 0.6, h) + vec3(0.95, 0.85, 0.2) * smoothstep(0.55, 0.85, h) + vec3(0.6, 0.95, 0.85) * smoothstep(0.82, 1.0, h));',
      '      a = smoothstep(1.0, 0.42, r + (f - 0.5) * 1.05) * smoothstep(1.0, 0.85, r); smoke *= 0.55 + 0.9 * f; c = smoke * (1.0 - smoothstep(0.05, 0.4, h)) + fire; keep = mix(0.97, 0.55, h); a *= smoothstep(0.0, 0.05, k) * smoothstep(1.0, 0.5, k);',
      '    }',
      '  }',
      '  a *= soft; float T = exp(-vZ * hazeK); if (keep > 0.5) c = mix(hazeC, c, T); else a *= T;',
      '  gl_FragColor = vec4(linearToOutputTexel(vec4(c, 1.0)).rgb * a, a * keep);',
      '}'].join('\n'),
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; m.userData.baked = true; PART.mesh = m; PART.mat = mat;
})();
// on Ultra they're drawn after the air and the clouds; otherwise with the rest of the scene
function partHome() {
  const home = GFX.on ? PART.scene : scene; if (PART.home === home) return;
  PART.home = home; rainHome(); home.add(PART.mesh); PART.mat.defines = GFX.on ? { SOFT: 1 } : {}; PART.mat.needsUpdate = true;
}
// (x, y, z) as the game has it: y is height above the local ground
function emit(kind, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, drag = 1, ago = 0) {
  const P = PART, i = P.next, o = i * 4; P.next = (i + 1) % P.N; if (i < P.lo) P.lo = i; if (i > P.hi) P.hi = i;
  P.aP.array.set([x, y > -400 ? y + GH(x, z) : y, z, P.t - ago], o); P.aV.array.set([vx, vy, vz, life], o); P.aS.array.set([kind, s0, s1, Math.random()], o); P.aC.array.set([r, g, b, drag], o);
}
function updateParticles(d) { PART.t += d; }
function flushParticles() {
  const P = PART, u = P.mat.uniforms;
  if (P.hi >= 0) for (const k of ['aP', 'aV', 'aS', 'aC']) { P[k].updateRange.offset = P.lo * 4; P[k].updateRange.count = (P.hi - P.lo + 1) * 4; P[k].needsUpdate = true; }
  P.lo = 1e9; P.hi = -1;
  u.uT.value = P.t; { const w = FLW.wind.value; u.uWind.value.set(w.x, w.y).multiplyScalar(w.z * 1.1); }
  particleLight(u);
  u.sunV.value.copy(SUN).transformDirection(camera.matrixWorldInverse);
  const night = DAY.dyn ? DAY.dirI * (DAY.el < -6 ? 0.3 : 1) : C.night ? 0.1 : C.dusk ? 0.45 : 1; if (DAY.dyn) u.sunC.value.copy(DAY.dir); else u.sunC.value.set(C.sun || '#fff'); u.sunC.value.multiplyScalar(0.95 * night * (1 - 0.6 * WX.cloud)); u.ambC.value.copy(scene.fog.color).multiplyScalar(0.55).addScalar(C.night ? 0.04 : 0.05);
  { const c = u.sunC.value, l = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, k = 0.68; c.setRGB(lerp(c.r, l, k), lerp(c.g, l, k), lerp(c.b, l, k)); }          // (a cloud scatters light about inside: it comes out paler)
  u.hazeC.value.copy(scene.fog.color); u.hazeK.value = 1 / 24000 + scene.fog.density * 0.6;
}
// what lights the smoke after dark: your headlight, the street lamps near the camera, a little red from the tail lamp
function particleLight(u) {
  const lit = DAY.dyn ? DAY.lit : C.night || C.dusk ? 1 : 0, h = typeof FOOT !== 'undefined' && FOOT.on && !FOOT.car ? 0 : headlight.intensity; u.hC.value.copy(headlight.color).multiplyScalar(h * 0.16);
  if (h > 0.05) { headlight.getWorldPosition(u.hP.value); headlight.target.getWorldPosition(_ray); u.hD.value.copy(_ray).sub(u.hP.value).normalize(); }
  u.lC.value.setRGB(11 * lit, 7.6 * lit, 4.1 * lit); if (lit > 0.02) pickLamps(); for (let i = 0; i < 6; i++) { const l = lit > 0.02 && VOL.lamps[i]; if (l) u.lP.value[i].set(l[0], l[1], l[2], 1); else u.lP.value[i].w = 0; }
}
const rnd = (a) => (Math.random() - 0.5) * 2 * a;
function gpuSmoke(x, y, z, vx, vz, shade) {
  const s = shade * shade * 0.9, k = 0.5 + Math.random();
  emit(0.2, x + rnd(0.15), y, z + rnd(0.15), vx * k + rnd(0.6), 0.5 + Math.random() * 0.8, vz * k + rnd(0.6), 1.3 + Math.random() * 0.9, 0.16, 0.7 + Math.random() * 0.5, s, s, s * 1.02, 1.5);
}
function gpuSparks(x, y, z, vx, vz, n) {
  const f = y < 0.5 ? surfY(x, z) : 0; y = Math.max(y, f + 0.03); n = Math.round(n * 1.7); for (let k = 0; k < n; k++) { const h = 0.6 + Math.random() * 0.4; const low = y < 0.5; emit(low ? 2.5 : 2, x + rnd(0.12), y, z + rnd(0.12), vx * (0.5 + Math.random() * 0.8) + rnd(3), 0.4 + Math.random() ** 2 * 4.6, vz * (0.5 + Math.random() * 0.8) + rnd(3), 0.3 + Math.random() ** 2 * 1.1, 0.0024 + Math.random() ** 2 * 0.0042, low ? Math.max(0.01, y - f) : 0.004, 3.2 * h, 1.7 * h * h, 0.5 * h, 0.4); }
  if (n > 13) emit(3, x, y + 0.12, z, 0, 0, 0, 0.09, 0.3, 0.55, 0.9, 0.55, 0.24, 1);
}
// (explosions: impacts.js)

// ---------------------------------------------------------------- 1. procedural forests
// The streets plant real trees up close (map.js). Beyond them, every wood in the city and every green mountainside
// used to be a flat photo: here they get trees, planted from the map's own woods and the satellite picture's colours,
// a few thousand at a time as you move. Grown over several frames so nothing hitches.
const FOREST = { mesh: null, key: '', x: 1e9, z: 1e9, job: null, img: null };
const FOREST_N = { ultra: 42000, high: 14000, med: 0, low: 0 };
function treeGeo(kind) {
  const G = new GeoBuf(true), n = kind === 'conifer' ? 6 : 6, c = new THREE.Color(), rings = [];
  if (kind === 'conifer') for (const [y0, y1, r] of [[0.1, 0.52, 0.21], [0.34, 0.76, 0.155], [0.58, 1, 0.1]]) rings.push([y0, r, y1, 0]);
  else rings.push([0.12, 0.2, 0.42, 0.42], [0.42, 0.42, 0.8, 0.33], [0.8, 0.33, 1, 0.02]);
  rings.forEach(([y0, r0, y1, r1], l) => {
    for (let i = 0; i < n; i++) {
      const a = (i + l * 0.5) / n * TAU, b = (i + 1 + l * 0.5) / n * TAU, m = (a + b) / 2, ny = kind === 'conifer' ? 0.5 : l === 2 ? 0.8 : l ? 0.3 : -0.2, nl = Math.hypot(1, ny);
      const V = (an, r, y, sh) => G.v(Math.cos(an) * r, y, Math.sin(an) * r, Math.cos(m * 0.5 + an * 0.5) / nl, ny / nl, Math.sin(m * 0.5 + an * 0.5) / nl, c.setScalar(sh), 0, 0);
      V(a, r0, y0, 0.45); V(b, r1, y1, 1); V(b, r0, y0, 0.45); if (r1) { V(a, r0, y0, 0.45); V(a, r1, y1, 1); V(b, r1, y1, 1); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(G.c, 3));
  return g;
}
function clearForest() { if (FOREST.mesh) { scene.remove(FOREST.mesh); FOREST.mesh.geometry.dispose(); FOREST.mesh.material.dispose(); FOREST.mesh.dispose && FOREST.mesh.dispose(); } FOREST.mesh = null; FOREST.job = null; FOREST.img = null; FOREST.key = ''; FOREST.x = 1e9; }
function setupForest() {
  clearForest(); const N = FOREST_N[quality] || 0, T = TERR[cityKey]; if (!N || !MAP) return;
  const conifer = C.trees !== 'palms' && cityKey !== 'nyc';
  // vertex colours shade each tree; instance colours tint it; trees where the streets have their own are folded away
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => { sh.uniforms.lodBox = { value: WORLD.box }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 lodBox;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 ic = instanceMatrix[3].xz; if (ic.x > lodBox.x && ic.y > lodBox.y && ic.x < lodBox.z && ic.y < lodBox.w) transformed *= 0.0;'); };
  mat.customProgramCacheKey = () => 'forest';
  const im = new THREE.InstancedMesh(treeGeo(conifer ? 'conifer' : 'round'), mat, N); im.setColorAt(0, new THREE.Color()); im.count = 0; im.frustumCulled = false; im.userData.baked = true; scene.add(im);
  Object.assign(FOREST, { mesh: im, key: cityKey, conifer });
  try { if (T && T.far) { const s = 768, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d'); g.drawImage(T.far.image, 0, 0, s, s); FOREST.img = { s, d: g.getImageData(0, 0, s, s).data, f: T.meta.far }; } } catch { FOREST.img = null; }
}
const SNOWY = new THREE.Color('#d3dade');
function* plantForest(px, pz) {
  const F = FOREST, im = F.mesh, N = FOREST_N[quality], T = TERR[cityKey], near = T && T.meta.near, I = F.img, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const M = new Float32Array(N * 16), K = new Float32Array(N * 3); let n = 0, tick = 0;
  // close rings densely, far ones sparser with bigger trees standing for several
  for (const [r0, r1, cell, big] of [[0, 1700, 17, 1], [1700, 4200, 34, 1.5], [4200, 9500, 74, 2.4]]) {
    const i0 = Math.floor((px - r1) / cell), i1 = Math.ceil((px + r1) / cell), j0 = Math.floor((pz - r1) / cell), j1 = Math.ceil((pz + r1) / cell);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if ((++tick & 1023) === 0) yield;
      const x = (i + hash2(i, j, 51)) * cell, z = (j + hash2(i, j, 52)) * cell, d = Math.hypot(x - px, z - pz); if (d < r0 || d >= r1 || n >= N) continue;
      let y; const inNear = !near || (x > near.x0 && x < near.x1 && z > near.z0 && z < near.z1);
      if (inNear && landAt(x, z) === 3) y = GH(x, z) - 0.8;
      else {
        // past the map: green mountainsides in the satellite picture, up to the tree line
        if (inNear && landAt(x, z) !== 0 || !I || cityKey === 'vegas' || cityKey === 'miami') continue;
        if (inNear) continue;
        y = farHeight(x, z); if (y < 25 || y > 1250 + hash2(i, j, 53) * 200) continue;
        const u = clamp(Math.floor((x - I.f.x0) / (I.f.x1 - I.f.x0) * I.s), 0, I.s - 1), v = clamp(Math.floor((1 - (z - I.f.z0) / (I.f.z1 - I.f.z0)) * I.s), 0, I.s - 1), o = (v * I.s + u) * 4, R = I.d[o], Gc = I.d[o + 1], B = I.d[o + 2];
        if (Gc < R * 1.02 || Gc < B * 0.98 || R + Gc + B > 330) continue;
        y -= 2;
      }
      const h = (F.conifer ? 17 + hash2(i, j, 54) * 15 : 10 + hash2(i, j, 54) * 7) * big, w = h * (0.85 + hash2(i, j, 55) * 0.35);
      m4.compose(p.set(x, y, z), q.setFromAxisAngle(Yv, hash2(i, j, 56) * TAU), s.set(w, h, w)); m4.toArray(M, n * 16);
      const t = hash2(i, j, 57), autumn = t > 0.965;
      if (F.conifer) col.set(autumn ? '#9a8a3a' : t < 0.4 ? '#2f4a2c' : t < 0.75 ? '#3a5733' : '#46603a'); else col.set(t < 0.4 ? '#4a6b35' : t < 0.75 ? '#58793d' : '#6a8544');
      if (y > 700 && !inNear) col.lerp(SNOWY, clamp((y - 700) / 600, 0, 1) * 0.7);          // snow on the boughs, high up
      if (!DAY.dyn && C.night) col.multiplyScalar(0.55); K[n * 3] = col.r; K[n * 3 + 1] = col.g; K[n * 3 + 2] = col.b; n++;
    }
  }
  im.instanceMatrix.array.set(M); im.instanceColor.array.set(K); im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; im.count = n;
}
function updateForest() {
  const F = FOREST; if (!F.mesh || F.key !== cityKey || !MAP) return;
  if (F.job) { const t = performance.now(); while (performance.now() - t < 3) if (F.job.next().done) { F.job = null; break; } return; }
  if (Math.hypot(S.x - F.x, S.z - F.z) > 700) { F.x = S.x; F.z = S.z; F.job = plantForest(S.x, S.z); }
}
