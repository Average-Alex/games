'use strict';
// Wheelie City — light and film.
//   1. Sun shadows in two layers: a sharp one round you and a wide one out to 300 m, so whole streets are shaded by their
//      own buildings. Close up, a shadow is crisp where the thing touches the ground and softens the further it falls (Ultra).
//   2. One film curve for every quality level: highlights roll off instead of clipping, shadows keep their colour.
//   3. The exposure and the balance of sun and shade over the day.
// Has to load before anything is drawn (it changes three.js's own shader pieces).

// (the film curve itself, FILM_GLSL, is in core.js: the colour grade there uses it too)
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `${FILM_GLSL}\nvec3 CustomToneMapping( vec3 color ) { return film( color * toneMappingExposure ); }`);

// ---------------------------------------------------------------- shadows
// dirL is the sun and holds the near layer; sunFar gives no light at all, it only holds the wide layer's shadow map.
const SUNSH = { near: 42, far: 300, dist: 520, range: 1200, n: 0, at: null };
const sunFar = new THREE.DirectionalLight('#000', 0); scene.add(sunFar); scene.add(sunFar.target);
for (const l of [dirL, sunFar]) l.userData.baked = l.target.userData.baked = true;        // (placed at their real height here: terrain.js leaves them alone)
sunFar.shadow.autoUpdate = false;
// people, street furniture and the like are too small to see in the wide layer: only big things are drawn into it
{
  const f = sunFar.shadow.getFrustum(), hit = f.intersectsObject.bind(f);
  f.intersectsObject = (o) => { if (o.isSkinnedMesh || !o.geometry || o.nearOnly) return false; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return (o.isInstancedMesh || g.boundingSphere.radius > 3) && hit(o); };
  const n = dirL.shadow.getFrustum(), near = n.intersectsObject.bind(n); n.intersectsObject = (o) => !o.wideOnly && near(o);          // (fittings.js has lists of its own for each)
}
const SHADOW_GLSL = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	float sunTap( sampler2D m, vec2 uv, float z ) { return step( z, unpackRGBAToDepth( texture2D( m, uv ) ) ); }
	float sunNoise() { return fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853; }
	vec2 sunDisk( int i, float n, float a ) { float f = float( i ) + 0.5, t = f * 2.3999632 + a; return sqrt( f / n ) * vec2( cos( t ), sin( t ) ); }
	// four neighbouring texels, blended: smooth edges without noise
	float sunSoft( sampler2D m, vec2 size, vec2 uv, float z ) {
		vec2 t = 1.0 / size, q = uv * size - 0.5, f = fract( q ); uv = ( floor( q ) + 0.5 ) * t;
		return mix( mix( sunTap( m, uv, z ), sunTap( m, uv + vec2( t.x, 0.0 ), z ), f.x ), mix( sunTap( m, uv + vec2( 0.0, t.y ), z ), sunTap( m, uv + t, z ), f.x ), f.y );
	}
	float sunShadow() {
		vec3 c = vDirectionalShadowCoord[ 0 ].xyz; c.z += directionalLightShadows[ 0 ].shadowBias;
		vec2 sz = directionalLightShadows[ 0 ].shadowMapSize; float perM = directionalLightShadows[ 0 ].shadowRadius, e = max( abs( c.x - 0.5 ), abs( c.y - 0.5 ) ) * 2.0, near = 1.0;
		#if NUM_DIR_LIGHT_SHADOWS > 1
			float w = smoothstep( 0.84, 0.97, e );
		#else
			float w = smoothstep( 0.9, 1.0, e );
		#endif
		if ( w < 1.0 && c.z < 1.0 ) {
			#if defined( SHADOWMAP_TYPE_PCF_SOFT )
				// how far away is whatever is in the way? The shadow's edge is that blurred
				float a = sunNoise(), sum = 0.0, cnt = 0.0, R = 0.55 * perM;
				for ( int i = 0; i < 10; i ++ ) { float d = unpackRGBAToDepth( texture2D( directionalShadowMap[ 0 ], c.xy + sunDisk( i, 10.0, a ) * R ) ); if ( d < c.z ) { sum += d; cnt += 1.0; } }
				if ( cnt > 9.5 ) near = 0.0;          // (deep in the shade: no edge anywhere near)
				else if ( cnt > 0.5 ) {
					float gap = ( c.z - sum / cnt ) * ${SUNSH.range.toFixed(1)}, r = max( clamp( gap * 0.013, 0.012, 0.5 ) * perM, 1.1 / sz.x ); near = 0.0;
					for ( int i = 0; i < 10; i ++ ) near += sunSoft( directionalShadowMap[ 0 ], sz, c.xy + sunDisk( i, 10.0, a ) * r, c.z - r / perM * 0.0006 );
					near /= 10.0;
				}
			#else
				near = 0.0; float r = 1.2 / sz.x;
				near += sunSoft( directionalShadowMap[ 0 ], sz, c.xy + vec2( -0.4, -1.0 ) * r, c.z ); near += sunSoft( directionalShadowMap[ 0 ], sz, c.xy + vec2( 1.0, -0.4 ) * r, c.z );
				near += sunSoft( directionalShadowMap[ 0 ], sz, c.xy + vec2( 0.4, 1.0 ) * r, c.z ); near += sunSoft( directionalShadowMap[ 0 ], sz, c.xy + vec2( -1.0, 0.4 ) * r, c.z ); near *= 0.25;
			#endif
		}
		#if NUM_DIR_LIGHT_SHADOWS > 1
			float wide = 1.0;
			if ( w > 0.0 ) {
				vec3 f = vDirectionalShadowCoord[ 1 ].xyz; f.z += directionalLightShadows[ 1 ].shadowBias; float ef = max( abs( f.x - 0.5 ), abs( f.y - 0.5 ) ) * 2.0;
				if ( ef < 1.0 && f.z < 1.0 ) {
					vec2 s2 = directionalLightShadows[ 1 ].shadowMapSize; float r = 0.9 / s2.x; wide = 0.0;
					wide += sunSoft( directionalShadowMap[ 1 ], s2, f.xy + vec2( -0.4, -1.0 ) * r, f.z ); wide += sunSoft( directionalShadowMap[ 1 ], s2, f.xy + vec2( 1.0, -0.4 ) * r, f.z );
					wide += sunSoft( directionalShadowMap[ 1 ], s2, f.xy + vec2( 0.4, 1.0 ) * r, f.z ); wide += sunSoft( directionalShadowMap[ 1 ], s2, f.xy + vec2( -1.0, 0.4 ) * r, f.z );
					wide = mix( wide * 0.25, 1.0, smoothstep( 0.86, 1.0, ef ) );
				}
			}
			return mix( near, wide, w );
		#else
			return mix( near, 1.0, w );
		#endif
	}
#endif
`;
(() => {
  const K = THREE.ShaderChunk;
  K.shadowmap_pars_fragment += SHADOW_GLSL;
  // a light that's off, or in shadow, costs nothing
  K.lights_fragment_begin = K.lights_fragment_begin.replace(/RE_Direct\( directLight, geometry, material, reflectedLight \);/g, 'if ( max( directLight.color.r, max( directLight.color.g, directLight.color.b ) ) > 0.0 ) { RE_Direct( directLight, geometry, material, reflectedLight ); }');
  const loop = /directionalLightShadow = directionalLightShadows\[ i \];\s*directLight\.color \*= [^;]*;/;
  K.lights_fragment_begin = K.lights_fragment_begin.replace(loop, '#if UNROLLED_LOOP_INDEX == 0\n\t\tdirectLight.color *= all( bvec2( directLight.visible, receiveShadow ) ) ? sunShadow() : 1.0;\n\t\t#endif');
  const mask = /#pragma unroll_loop_start\s*for \( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i \+\+ \) \{[\s\S]*?#pragma unroll_loop_end/;
  K.shadowmask_pars_fragment = K.shadowmask_pars_fragment.replace(mask, 'shadow *= receiveShadow ? sunShadow() : 1.0;').replace('DirectionalLightShadow directionalLight;', '');
})();
function setupShadows() {
  const q = quality; renderer.shadowMap.enabled = q !== 'low'; renderer.shadowMap.type = q === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  dirL.castShadow = q !== 'low'; sunFar.castShadow = q === 'ultra' || q === 'high'; SUNSH.near = q === 'med' ? 60 : 42; SUNSH.at = null;
  const fit = (l, ext, size, nb) => {
    const c = l.shadow.camera; c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 1 + SUNSH.range; c.updateProjectionMatrix();
    l.shadow.radius = 0.5 / ext; l.shadow.bias = -0.00006 * Math.max(1, ext / 100); l.shadow.normalBias = nb;
    if (l.shadow.mapSize.x !== size) { l.shadow.mapSize.set(size, size); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }
  };
  fit(dirL, SUNSH.near, q === 'ultra' ? 4096 : q === 'high' ? 3072 : 2048, 0.035); fit(sunFar, SUNSH.far, q === 'ultra' ? 4096 : 2048, 0.22);
}
const _sm = new THREE.Matrix4(), _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _sz = new THREE.Vector3(), _sc = new THREE.Vector3(), _s0 = new THREE.Vector3(), _sf = new THREE.Vector3();
// put a layer where it's needed, moving only in whole steps of its own grid (otherwise every edge shimmers as you ride)
function aimShadow(l, x, y, z, ext) {
  const t = 2 * ext / l.shadow.mapSize.x; _sc.set(x, y, z); const a = _sc.dot(_sx), b = _sc.dot(_sy);
  _sc.addScaledVector(_sx, Math.round(a / t) * t - a).addScaledVector(_sy, Math.round(b / t) * t - b);
  l.target.position.copy(_sc); l.position.copy(_sc).addScaledVector(_sz, SUNSH.dist); l.updateMatrixWorld(); l.target.updateMatrixWorld();
}
// once a frame, after everything is up on its hill
function aimSun() {
  // indoors the light comes down from the ceiling (rooms.js)
  if (camera.position.y < -400 && ROOM.g) { const b = ROOM.box; _sz.set(0.16, 1, -0.1).normalize(); _sm.lookAt(_sz, _s0, Yv); _sx.setFromMatrixColumn(_sm, 0); _sy.setFromMatrixColumn(_sm, 1); aimShadow(dirL, (b.x0 + b.x1) / 2, STORE_Y, (b.z0 + b.z1) / 2, SUNSH.near); return; }
  _sz.set(SUN.x, Math.max(0.12, SUN.y), SUN.z).normalize(); _sm.lookAt(_sz, _s0, Yv); _sx.setFromMatrixColumn(_sm, 0); _sy.setFromMatrixColumn(_sm, 1);
  // the sharp layer sits mostly ahead of the camera: what's behind you needs no shadows
  camera.getWorldDirection(_sf); const h = Math.hypot(_sf.x, _sf.z) || 1, k = SUNSH.near * 0.55; const g = HGT.h && camera.position.y > -400 ? GH(S.x, S.z) : 0;
  aimShadow(dirL, S.x + _sf.x / h * k, g, S.z + _sf.z / h * k, SUNSH.near);
  if (!sunFar.castShadow) return;
  // the wide one holds only big things that hardly move: redrawn now and then, and whenever you've gone 25 m
  const moved = !SUNSH.at || Math.hypot(S.x - SUNSH.at[0], S.z - SUNSH.at[1]) > 25 || SUNSH.at[2] * SUN.x + SUNSH.at[3] * SUN.y + SUNSH.at[4] * SUN.z < 0.99999;
  if (++SUNSH.n % 40 === 0 || moved || !sunFar.shadow.map) { SUNSH.at = [S.x, S.z, SUN.x, SUN.y, SUN.z]; aimShadow(sunFar, S.x + _sf.x / h * 150, g, S.z + _sf.z / h * 150, SUNSH.far); sunFar.shadow.needsUpdate = true; }
}

// ---------------------------------------------------------------- balance over the day
// (a real clear noon has about five times more light in the sun than in the shade: that's what makes it look sunny)
// day: 1 in full daylight, 0 once the lamps are on (rooms: 0). The day's extra punch hangs on it; the night is left alone
const LIGHT = { sun: 3.0, sky: 0.85, exp: 1, day: 0 };
// how bright each city is by day (pale Miami needs least), and how much more when the sun is low and the streets lie in shade
const DAY_EXP = { van: 1.32, la: 1.22, vegas: 1.24, miami: 1.16, nyc: 1.6 };
function balance() {
  const low = quality === 'low', L = DAY.dyn ? DAY.lit : C.night ? 1 : C.dusk ? 0.7 : 0, dull = Math.max(WX.cloud * 0.55, WX.rain * 0.7, WX.fog * 0.5);
  LIGHT.day = camera.position.y < -400 ? 0 : (1 - L) * (1 - 0.75 * dull);
  const el = DAY.dyn ? DAY.el : 45;
  LIGHT.exp = lerp((DAY_EXP[cityKey] || 1.3) * (cityKey === 'nyc' && !GFX.on ? 0.88 : 1) * (1 + 0.28 * (1 - smooth(8, 32, el))), GFX.on ? 1.6 : 1.2, L) * (1 + 0.22 * dull * (1 - L)); if (camera.position.y < -400) LIGHT.exp = 0.82;      // (rooms are built far below the city, and lit for themselves)
  if (renderer) renderer.toneMappingExposure = LIGHT.exp * (low ? 0.95 : 1);
  // Low has no colour grade: the browser lifts the colours a little instead
  const lv = low ? 0.15 * LIGHT.day + 0.4 * neonGrade() * (1 - LIGHT.day) : 0, f = lv > 0.05 ? `saturate(${(1 + lv).toFixed(1)})` : ''; if (renderer && LIGHT.css !== f) { LIGHT.css = f; renderer.domElement.style.filter = f; }
}
