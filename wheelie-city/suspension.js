// Wheelie City — what the bike's suspension looks like: a fork and a rear shock that each move on their own.
//   suspStep(r, dt)   every frame: works out both ends and places the body and wheels
//   suspRest(r)       parked or crashed: everything back where it sits by itself
// Only for show: how the bike rides is physics.js and play.js. It reads nothing but the bike's own state (S), so your
// friends' bikes move the same way.
//
// Heights are in metres from where the bike sits at rest. The body has a height at the front axle (f) and at the back one
// (b), each on its own soft spring. A wheel stays on the ground if it can reach it; if not, its spring pushes it out until
// the travel runs out, so it hangs down in a wheelie, a stoppie or a jump.
'use strict';

// how far it can squash (in) and hang (out), how stiff it is (k) and how fast the bouncing dies away (c)
const SUSP_LOOK = {
  dirt: { in: 0.15, out: 0.1, k: 105, c: 6.2 }, smc: { in: 0.12, out: 0.085, k: 125, c: 7.2 }, road: { in: 0.085, out: 0.055, k: 165, c: 8.5 },
  mini: { in: 0.085, out: 0.055, k: 140, c: 7 }, scooter: { in: 0.024, out: 0.012, k: 260, c: 11 },
};
// (better suspension has a bit more travel and moves more freely)
const _suspSoft = new Map();
function suspLook(B) { const k = suspKind(B), s = bikeNow().soft; if (s === 1) return SUSP_LOOK[k]; const id = k + s; let o = _suspSoft.get(id); if (!o) { const q = SUSP_LOOK[k]; _suspSoft.set(id, o = { in: q.in * (1 + (s - 1) * 0.35), out: q.out * (1 + (s - 1) * 0.35), k: q.k / s, c: q.c }); } return o; }
const suspKind = (B) => (B.style === 'scooter' ? 'scooter' : B.style === 'grom' ? 'mini' : B.style === 'smc' ? 'smc' : B.style === 'sport' || B.style === 'naked' ? 'road' : 'dirt');

function suspStep(r, dt) {
  const B = r.B, K = suspLook(B), L = B.L, T = K.in, d = Math.min(0.05, dt || 0), o = S.vb, high = !(o && o.air) ? 0 : o.Y !== undefined ? o.Y - o.g : S.y, fly = high > 0.02, th = Math.max(0, S.theta), nose = Math.max(0, S.nose || 0);
  const q = r.sus || (r.sus = { f: { p: 0, v: 0 }, b: { p: 0, v: 0 }, ef: { p: 0, v: 0 }, eb: { p: 0, v: 0 }, h: 0, vy: 0, th, om: 0, nose, nv: 0, a: 0, lv: S.v, fly });
  // (a landing downhill can touch and skip off again within one frame: a hair off the ground counts as on it)
  const h = fly ? high : 0, ang = fly ? S.pitch - (S.gp || 0) : th;       // (how high the wheels are, and how far the nose is up)
  if (d > 0) {
    // hits: coming down from a jump (the back wheel first if the nose is up), the front wheel dropping out of a wheelie,
    // the back one out of a stoppie. A harder one uses more of the travel, never more than there is.
    const hit = (c, v, k = 1) => { if (v > 0.25) c.v -= T * (1 - Math.exp(-Math.min(v, 14) / 3.2)) * Math.sqrt(K.k) * 1.6 * k; };
    if (fly) q.vy += (clamp((q.h - h) / d, -20, 20) - q.vy) * Math.min(1, d * 40);
    else if (q.fly) { hit(q.b, q.vy, q.ang < -0.12 ? 0.55 : 1); if (q.ang < 0.1) hit(q.f, q.vy); q.vy = 0; }
    if (!fly && !q.fly) {
      if (q.th > 0.012 && th < 0.004) hit(q.f, -q.om * L); if (q.nose > 0.012 && nose < 0.004) hit(q.b, -q.nv * L);
      q.om += (clamp((th - q.th) / d, -8, 8) - q.om) * Math.min(1, d * 30); q.nv += (clamp((nose - q.nose) / d, -8, 8) - q.nv) * Math.min(1, d * 30);
    } else q.om = q.nv = 0;
    q.a += (clamp((S.v - q.lv) / d / 9.8, -1.1, 1.1) - q.a) * Math.min(1, d * 9);

    // where each end wants to be: down under a load (a dip, a corner), the nose down and the tail up on the brakes, the
    // other way round on the gas, all of it on one wheel in a wheelie or a stoppie
    const up = smooth(0.02, 0.3, th), stop = smooth(0.02, 0.3, nose), gas = Math.max(0, q.a), brk = Math.max(0, -q.a), ld = fly ? 0 : clamp((o ? o.load : 1) - 1, -1, 2), both = -T * (0.5 * ld + 0.22 * Math.abs(S.roll || 0)), burn = (S.burnSpin || 0) > 2 ? 1 : 0;
    let tf = 0, tb = 0;
    if (!fly) {
      tf = lerp(lerp(both - T * 0.8 * brk + K.out * 0.7 * gas - T * 0.45 * burn, 0, up), -T * 0.85, stop);
      tb = lerp(lerp(both - T * 0.6 * gas + K.out * 0.8 * brk, -T * (0.5 + 0.35 * ld + 0.4 * gas - 0.25 * brk + 0.14 * clamp(q.om, -2, 2)), up), 0, stop);
    }
    // the ground's own bumps, each wheel its own
    const rough = fly ? 0 : (S.surface === 'grass' ? 0.5 : S.surface === 'sand' ? 0.35 : S.surface === 'pave' ? 0.14 : 0.05) * Math.min(1, Math.abs(S.v) / 14) * (reduceMotion ? 0.3 : 1), n = Math.ceil(d * 120), e = d / n;
    for (let i = 0; i < n; i++) {
      for (const [c, t, off] of [[q.f, tf, up], [q.b, tb, stop]]) {
        c.v += (Math.random() - 0.5) * (rough * (1 - off) * 5 + burn * 1.6) * T * Math.sqrt(e * 120); spring(c, t, K.k, K.c, e);
        if (c.p < -T) { c.p = -T; if (c.v < 0) c.v *= -0.2; } else if (c.p > K.out * 0.9) { c.p = K.out * 0.9; if (c.v > 0) c.v = 0; }
      }
      spring(q.ef, K.out, 240, 17, e); spring(q.eb, K.out, 240, 17, e);
    }
    q.h = h; q.th = th; q.nose = nose; q.lv = S.v; q.fly = fly; q.ang = ang;
  }
  // the wheels: out on their springs, but not through the ground
  const reach = (c, body, ground) => { c.p = Math.min(c.p, K.out); let w = body - c.p; if (w <= ground) { w = ground; if (c.v > 0) c.v = 0; c.p = body - w; } return w; };
  const wf = reach(q.ef, q.f.p, fly ? Math.min(K.in, -h - L * Math.sin(ang)) : -L * Math.sin(Math.min(th, 1.5))), wb = reach(q.eb, q.b.p, fly ? -h : -L * Math.sin(nose));
  suspPlace(r, wf, wb);
}
function suspPlace(r, wf, wb) {
  const q = r.sus, L = r.B.L, a = Math.asin(clamp((q.b.p - q.f.p) / L, -0.4, 0.4)), D = r.detailed;
  r.body.position.set(0, q.b.p, 0); r.body.rotation.set(a, 0, 0);
  if (D) { D.pose(wf, wb, q.b.p, a, r.turn || 0); return; }
  r.wheels.forEach((w, i) => { if (w.userData.homeY === undefined) w.userData.homeY = w.position.y; const y = w.userData.homeY; w.position.y = i ? (y + wf - q.b.p + L * Math.sin(a)) / Math.cos(a) : y + wb - q.b.p; });
}
function suspRest(r) {
  if (!r.sus) return; const q = r.sus; for (const c of [q.f, q.b, q.ef, q.eb]) c.p = c.v = 0; q.h = q.vy = q.om = q.nv = q.a = q.th = q.nose = 0; q.lv = S.v; q.fly = false; suspPlace(r, 0, 0);
}
