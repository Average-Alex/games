// Makes wheelie-city/lib/three.r128.js: three.js r128 (MIT) with a handful of small changes that stop it holding up the
// game. Every change is marked below; nothing in how things look is touched.
//   curl -o three.min.js https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js
//   node tools/patch_three.mjs three.min.js
import { readFileSync, writeFileSync } from 'node:fs';
const src = process.argv[2]; if (!src) throw new Error('usage: node tools/patch_three.mjs three.min.js');
let s = readFileSync(src, 'utf8');
const sub = (name, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${name}: found ${n} times, wanted 1`); s = s.replace(a, () => b); };

// 1. Shaders are built by the graphics driver in the background. three.js asks for the answer at once, which stops the
// whole page until it's ready (150 ms each, ten seconds in all at load). Now: nothing asks early, and while
// renderer.skipUnready is on, a thing whose shader isn't ready is left out of the picture until it is (a few frames).
// renderer.waiting counts the draws left out. Without the browser feature it needs, everything works as it did.
sub('checks off', 'this.debug={checkShaderErrors:!0}', 'this.skipUnready=0,this.waiting=0,this.debug={checkShaderErrors:!1}');
sub('no early uniforms', 'const p=h.getUniforms(),m=Cr.seqWithValue(p.seq,u);return i.currentProgram=h,i.uniformsList=m,h}', 'return i.currentProgram=h,i.uniformsList=null,h}');
sub('late list', 'nt.refreshMaterialUniforms(x,n,P,C),Cr.upload(pt,c.uniformsList,x,J))', 'nt.refreshMaterialUniforms(x,n,P,C),Cr.upload(pt,c.uniformsList||(c.uniformsList=Cr.seqWithValue(y.seq,x)),x,J))');
sub('late list 2', '(Cr.upload(pt,c.uniformsList,x,J),n.uniformsNeedUpdate=!1)', '(Cr.upload(pt,c.uniformsList||(c.uniformsList=Cr.seqWithValue(y.seq,x)),x,J),n.uniformsNeedUpdate=!1)');
sub('which draw', 'function It(t,e,n,i){!0!==e.isScene&&(e=k)', 'function It(t,e,n,i){const _s=!0===e.isScene;_s||(e=k)');          // (full-screen passes always wait, unless skipUnready is 2)
sub('ready?', 'let m=!1,g=!1,v=!1;const y=p.getUniforms(),x=c.uniforms;', 'if(f.skipUnready&&(_s||f.skipUnready>1)&&!p.isReady())return f.waiting++,null;let m=!1,g=!1,v=!1;const y=p.getUniforms(),x=c.uniforms;');
sub('leave it out', 'o=It(t,e,i,r);q.setMaterial(i,a);', 'o=It(t,e,i,r);if(null===o)return;q.setMaterial(i,a);');
// (a shader that failed says so in the console, once, instead of drawing nothing in silence)
sub('isReady', 'return a.deleteShader(S),a.deleteShader(T),this.getUniforms=function(){return void 0===E&&(E=new Cr(a,x)),E}',
  'let _r=!1,_f=-1;const _x=a.getExtension("KHR_parallel_shader_compile");return a.deleteShader(S),a.deleteShader(T),this.isReady=function(){if(_r)return!0;if(_x){if(_f===t.info.render.frame)return!1;_f=t.info.render.frame;if(!a.getProgramParameter(x,37297))return!1}return _r=!0,a.getProgramParameter(x,35714)||a.isContextLost()||console.error("THREE.WebGLProgram: shader error: ",n.shaderName,a.getProgramInfoLog(x)),!0},this.getUniforms=function(){return void 0===E&&(E=new Cr(a,x)),E}');

// 2. Every frame three.js works out where all things stand, one by one, also those that never move and those that are
// hidden. During a render, things marked still (a built city tile) and the insides of hidden things are now passed over.
sub('still', 'updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),', 'updateMatrixWorld(t){if(Ce.rendering&&(this.still||!this.visible))return;this.matrixAutoUpdate&&this.updateMatrix(),');
sub('rendering', '!0===t.autoUpdate&&t.updateMatrixWorld(),null===e.parent&&e.updateMatrixWorld()', '!0===t.autoUpdate&&(Ce.rendering=!0,t.updateMatrixWorld(),Ce.rendering=!1),null===e.parent&&e.updateMatrixWorld()');

// 3. A set of copies drawn in one go (trees, poles) can say how far it reaches (worldSphere), so it's left out when it's
// behind you.
sub('sphere', 'intersectsObject(t){const e=t.geometry;', 'intersectsObject(t){if(t.worldSphere)return this.intersectsSphere(t.worldSphere);const e=t.geometry;');

// (and shadowOnly: something drawn into the shadows but not into the picture.)
// ... and a whole tile can too: out of view, nothing in it is looked at.
sub('group', 'function At(t,e,n,i){if(!1===t.visible)return;', 'function At(t,e,n,i){if(!1===t.visible||t.shadowOnly||t.still&&t.worldSphere&&t.isGroup&&!F.intersectsSphere(t.worldSphere))return;');
sub('group shadow', 'function M(n,r,s,a,o){if(!1===n.visible)return;', 'function M(n,r,s,a,o){if(!1===n.visible||n.still&&n.worldSphere&&n.isGroup&&!i.intersectsSphere(n.worldSphere))return;');

// 4. THREE.Object3D.onUpload(texture) after a picture has gone to the graphics card (perf.js squeezes it there).
sub('uploaded', 'z(i,h)&&F(a,i,c.width,c.height),e.__version=i.version,i.onUpdate&&i.onUpdate(i)}', 'z(i,h)&&F(a,i,c.width,c.height),e.__version=i.version,i.onUpdate&&i.onUpdate(i),Ce.onUpload&&Ce.onUpload(i)}');
// ... and THREE.Object3D.onFresh(texture) when a picture has arrived, so it can be sent ahead of time; maxTex: a cap on size.
sub('fresh', 'return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){!0===t&&this.version++}', 'return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){!0===t&&(this.version++,Ce.onFresh&&Ce.onFresh(this))}');
sub('size cap', 'c=N(i.image,l,!1,x),h=B(c)||o', 'c=N(i.image,l,!1,Math.min(x,Ce.maxTex||x)),h=B(c)||o');
// ... and what would be smaller than THREE.Object3D.tiny (its radius over how far it is from .eye) is left out.
sub('tiny', 'ri.copy(e.boundingSphere).applyMatrix4(t.matrixWorld),this.intersectsSphere(ri)}intersectsSprite', 'ri.copy(e.boundingSphere).applyMatrix4(t.matrixWorld),!(Ce.tiny&&ri.radius<Ce.tiny*Ce.eye.distanceTo(ri.center))&&this.intersectsSphere(ri)}intersectsSprite');

// 5. A camera can have its picture's depth turned round (revP, made by wheelie-city/depth.js).
sub('turned round', 'y.setValue(pt,"projectionMatrix",t.projectionMatrix)', 'y.setValue(pt,"projectionMatrix",t.revP||t.projectionMatrix)');
writeFileSync('wheelie-city/lib/three.r128.js', s);
console.log('written', s.length);
