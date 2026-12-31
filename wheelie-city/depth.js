'use strict';
// Wheelie City — depth: what's in front of what, from the tip of the bars to hills a hundred kilometres off.
// A usual depth buffer flickers over such a distance. The game used to write a logarithmic one, a pixel at a time, which keeps
// the graphics card from passing over what's hidden: every wall behind a wall was shaded in full. Now depth runs the other way
// round (1 at your nose, 0 at the horizon) in floating point: finer still, and hidden things cost next to nothing.
// It takes a browser with EXT_clip_control; the others keep the old way (RZ.on = false). Loads right after three.js.
//   makeRenderer()   the renderer, one way or the other
//   drawCity()     the scene straight onto the screen (all but Ultra, whose passes are in gfx.js)
//   RZ_DIST          GLSL: metres from what's in the depth picture
const RZ = { on: false, rev: false, ext: null, rt: null, func: 515, clear: 1, fbo: 0 };
(() => {
  try {
    if (/[?&]olddepth/.test(location.search)) return;
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return;
    RZ.on = !!(gl.getExtension('EXT_clip_control') && gl.getExtension('EXT_color_buffer_float')); const l = gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
  } catch (e) { RZ.on = false; }
})();
// (logK: see cinemaUniforms in gfx.js; where nothing was drawn, it's as good as endless)
const RZ_DIST = RZ.on ? 'float depthDist(float d, float k) { return d <= 0.0 ? 1.0e6 : 1.0 / (d / k + 1.0 / 130000.0); }' : 'float depthDist(float d, float k) { return d >= 0.9999999 ? 1.0e6 : exp2(d * k) - 1.0; }';
const depthK = (cam) => (RZ.on ? cam.near * cam.far / (cam.far - cam.near) : Math.log2(cam.far + 1));
// something painted on something else, drawn as if it were a hair nearer (k just under 1): goes in after three's own depth lines
const nearerGLSL = (k) => `#include <logdepthbuf_vertex>\n#ifdef USE_LOGDEPTHBUF_EXT\nvFragDepth *= ${k.toFixed(5)};\n#elif defined( REV_Z )\ngl_Position.z *= ${(1 / k).toFixed(6)};\n#endif`;

if (RZ.on) THREE.ShaderChunk.logdepthbuf_pars_vertex += '\n#define REV_Z\n';
// shadows have a plain depth of their own: nothing to write there, so what's hidden is passed over (this helps the old way too)
else THREE.ShaderChunk.logdepthbuf_fragment = THREE.ShaderChunk.logdepthbuf_fragment.replace('defined( USE_LOGDEPTHBUF_EXT )', 'defined( USE_LOGDEPTHBUF_EXT ) && ! defined( DEPTH_PACKING )');

function makeRenderer(canvas) {
  THREE.Object3D.tiny = 0; THREE.Object3D.eye = new THREE.Vector3();
  const R = new THREE.WebGLRenderer({ canvas, antialias: !RZ.on, depth: !RZ.on, logarithmicDepthBuffer: !RZ.on, powerPreference: 'high-performance' }); R.setOpaqueSort(frontFirst);
  // (in the city, what's under three pixels or so is left out, seven behind a shop window; not in its shadows)
  const all = R.render, shade = R.shadowMap.render, O = THREE.Object3D;
  R.render = (s, c) => { O.tiny = c === camera || c === WIN.cam ? (c === camera ? 0.003 : 0.007) * Math.tan(camera.fov * Math.PI / 360) / 0.5 : 0; if (O.tiny) O.eye.setFromMatrixPosition(c.matrixWorld); try { all.call(R, s, c); } finally { O.tiny = 0; } };
  R.shadowMap.render = (l, s, c) => { const t = O.tiny; O.tiny = 0; shade.call(R.shadowMap, l, s, c); O.tiny = t; };
  if (!RZ.on) return R;
  const gl = R.getContext(); RZ.ext = gl.getExtension('EXT_clip_control'); gl.getExtension('EXT_color_buffer_float'); if (!RZ.ext) throw new Error('clip control');
  // three.js goes on thinking nearer is less; what it says is turned round on the way to the card
  const flip = { 513: 516, 515: 518, 516: 513, 518: 515 }, func = gl.depthFunc.bind(gl), clear = gl.clearDepth.bind(gl), off = gl.polygonOffset.bind(gl);
  gl.depthFunc = (f) => { RZ.func = f; func(RZ.rev ? flip[f] || f : f); };
  gl.clearDepth = (d) => { RZ.clear = d; clear(RZ.rev ? 1 - d : d); };
  gl.polygonOffset = (a, b) => (RZ.rev ? off(-a, -b) : off(a, b));
  // sixteen bits of depth are too few for this: the scene's own targets get floating point (the shadows' keep theirs)
  const rs = gl.renderbufferStorage.bind(gl), rm = gl.renderbufferStorageMultisample.bind(gl), fmt = (f) => (RZ.rev && f === 33189 ? 36012 : f);
  gl.renderbufferStorage = (t, f, w, h) => rs(t, fmt(f), w, h); gl.renderbufferStorageMultisample = (t, n, f, w, h) => rm(t, n, fmt(f), w, h);
  const mode = (rev) => { if (RZ.rev === rev) return; RZ.rev = rev; RZ.ext.clipControlEXT(RZ.ext.LOWER_LEFT_EXT, rev ? RZ.ext.ZERO_TO_ONE_EXT : RZ.ext.NEGATIVE_ONE_TO_ONE_EXT); gl.depthFunc(RZ.func); gl.clearDepth(RZ.clear); };
  // a picture with a lens is turned round (its third row: near becomes 1, far 0); flat full-screen passes and shadows aren't
  const render = R.render.bind(R), shadows = R.shadowMap.render.bind(R.shadowMap);
  R.render = (s, c) => {
    if (!c.isPerspectiveCamera) { mode(false); try { render(s, c); } finally { mode(true); } return; }
    const M = c.revP || (c.revP = new THREE.Matrix4()), a = M.elements, p = c.projectionMatrix.elements; for (let i = 0; i < 16; i++) a[i] = i % 4 === 2 ? (p[i + 1] - p[i]) / 2 : p[i]; render(s, c);
  };
  R.shadowMap.render = (l, s, c) => { if (!l.length || !R.shadowMap.enabled) return; mode(false); try { shadows(l, s, c); } finally { mode(true); } };
  mode(true); return R;
}
// what's near first, so it hides what's behind it; within the same stretch of distance (to 8 m, 56, 250, 1000 ...), things of
// one material together: changing from one to another costs the processor more than the hidden pixels cost the card
let _ffN = -1;
function _ffAt(it) {
  const o = it.object; if (o._ffN === _ffN) return o._ff; o._ffN = _ffN; const g = o.geometry, s = o.worldSphere || (g.boundingSphere && !o.isInstancedMesh ? g.boundingSphere : null), c = camera.position; let d = 30;
  if (s) { const e = o.matrixWorld.elements, w = !!o.worldSphere, q = s.center, x = w ? q.x : e[0] * q.x + e[4] * q.y + e[8] * q.z + e[12], y = w ? q.y : e[1] * q.x + e[5] * q.y + e[9] * q.z + e[13], z = w ? q.z : e[2] * q.x + e[6] * q.y + e[10] * q.z + e[14]; d = Math.max(0, Math.hypot(x - c.x, y - c.y, z - c.z) - s.radius * 0.4); }
  return (o._ff = Math.floor(Math.log2(d + 8) * 0.5));
}
function frontFirst(a, b) {
  if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder; if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
  if (_ffN !== renderer.info.render.frame) _ffN = renderer.info.render.frame; const p = _ffAt(a), q = _ffAt(b); if (p !== q) return p - q;
  return a.program !== b.program ? a.program.id - b.program.id : a.material.id !== b.material.id ? a.material.id - b.material.id : a.z !== b.z ? a.z - b.z : a.id - b.id;
}

// the target the scene is drawn into on Low to High: four samples a pixel (as the screen itself had), and depth in floating point
const _rzV = new THREE.Vector2();
function screenRT() {
  if (!RZ.on) return null; renderer.getDrawingBufferSize(_rzV); const w = Math.max(1, Math.floor(_rzV.x)), h = Math.max(1, Math.floor(_rzV.y)); let t = RZ.rt;
  if (!t) { t = RZ.rt = new THREE.WebGLMultisampleRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, encoding: THREE.sRGBEncoding }); t.samples = 4; }
  if (t.width !== w || t.height !== h) t.setSize(w, h); return t;
}
function drawCity(what = scene, cam = camera) {
  const t = screenRT(); if (!t) { renderer.render(what, cam); return; }
  const gl = renderer.getContext(), st = renderer.state; renderer.setRenderTarget(t); renderer.render(what, cam); renderer.setRenderTarget(null);
  st.bindFramebuffer(36008, renderer.properties.get(t).__webglFramebuffer); st.bindFramebuffer(36009, null); gl.blitFramebuffer(0, 0, t.width, t.height, 0, 0, t.width, t.height, 16384, 9728); st.bindFramebuffer(36008, null); st.bindFramebuffer(36160, null);
}
function screenFree() { if (RZ.rt) { RZ.rt.dispose(); RZ.rt = null; } }
