// Wheelie City — how the rider moves on the bike, and what each trick looks like.
//   riderPose(r, dt)   every frame while riding: works out where the hips, back, head, hands, knees and feet want to be
//                      and leaves them in r.tgt (world positions) for the realistic body to follow (people.js)
//   TRICK_POSE         one entry a trick; TRICK_COMBOS named runs of tricks; comboStep()/swerveStep()/stoppieStep(): scoring
// Bike space: +x is the rider's left, y up, z forward, from the back axle.
'use strict';
const RIDE_STYLE = { sport: 'road', naked: 'road', grom: 'mini', scooter: 'scoot' };
const _rmV = new THREE.Vector3(), _rmE = new THREE.Euler(0, 0, 0, 'YXZ');

// where everything is when the rider just sits there
function riderHome(r) {
  const mk = r.mk, inv = new THREE.Matrix4(), D = r.detailed, at = (o) => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  r.rider.position.copy(r.riderHome.p); r.rider.quaternion.copy(r.riderHome.q); r.upper.rotation.set(0, 0, 0); r.head.rotation.set(0, 0, 0);
  for (const k of ['armL', 'armR', 'legL', 'legR']) r[k].rotation.set(0, 0, 0);
  r.root.updateMatrixWorld(true); inv.copy(r.body.matrixWorld).invert();
  const H = { hip: at(mk.hip), neck: at(mk.neck), hand: mk.hand.map(at), foot: mk.foot.map(at), knee: mk.knee.map(at), elbow: mk.elbow.map(at), hipL: mk.hip.position.clone() };
  if (D) { const st = new THREE.Matrix4().copy(D.steer.matrixWorld).invert(); H.grip = mk.hand.map((o) => o.getWorldPosition(new THREE.Vector3()).applyMatrix4(st)); }
  H.style = RIDE_STYLE[r.B.style] || 'dirt';
  const chan = () => ({ p: 0, v: 0 }); r.mv = { hx: chan(), hy: chan(), hz: chan(), pitch: chan(), yaw: chan(), roll: chan(), hyaw: chan(), hpitch: chan(), hroll: chan(), kl: chan(), kr: chan(), foot: 0, out: 0, t: 0, a: 0, lv: S.v, sh: 0, side: 1 };
  return (r.homePose = H);
}

// Each trick: how far the hips move, how the back bends and turns, and where a hand or foot goes if it leaves its place.
// h = where the hips sit, g = the grips [left, right], p = the pegs [left, right], t = seconds
const TRICK_POSE = {
  nohand: (h, g, p, t) => ({ hip: [0, 0.02, -0.03], pitch: -0.12, hand: [[0.78, h.y + 0.62 + Math.sin(t * 2.3) * 0.05, h.z + 0.12], [-0.78, h.y + 0.62 + Math.sin(t * 2.3 + 1) * 0.05, h.z + 0.12]] }),
  // both knees swing over to one side and knock, then the other
  knee: (h, g, p, t) => { const s = Math.sin(t * 9.5), k = Math.sign(s) * Math.pow(Math.abs(s), 0.6); return { hip: [-0.09 * k, 0.05, 0], roll: 0.13 * k, hroll: -0.1 * k, knees: [0.42 * k - 0.1, 0.42 * k + 0.1] }; },
  stand: (h, g, p, t) => ({ hip: [0, 0.66, 0.02], pitch: 0.62, hpitch: -0.45, foot: [[0.1, h.y + 0.0, h.z + 0.12], [-0.1, h.y + 0.0, h.z - 0.1]] }),
  high: (h, g) => ({ hip: [0, 0.1, 0.16], pitch: -0.3, hpitch: 0.2, up: 1, foot: [[0.2, g[0].y + 0.1, g[0].z + 0.42], [-0.2, g[1].y + 0.1, g[1].z + 0.42]] }),
  nofoot: (h, g, p, t) => ({ hip: [0, 0.02, 0.02], pitch: 0.06, foot: [[0.62, h.y - 0.36, h.z - 0.2 + Math.sin(t * 3) * 0.05], [-0.62, h.y - 0.36, h.z - 0.2 - Math.sin(t * 3) * 0.05]] }),
  // round to face the back, sat up against the tank: one hand behind on the throttle, the other on the seat
  switch: (h, g, p) => ({ hip: [0, 0.07, 0.16], yaw: Math.PI, pitch: -0.12, foot: [[-0.24, p[1].y + 0.12, h.z - 0.28], [0.24, p[0].y + 0.12, h.z - 0.28]], hand: [[g[1].x + 0.03, g[1].y, g[1].z - 0.03], [0.07, h.y - 0.03, h.z - 0.34]] }),
  // the right leg goes over the back and hangs out on the left
  nac: (h, g, p, t) => ({ hip: [0.1, 0.2, -0.02], roll: 0.18, hroll: -0.12, pitch: 0.22, hpitch: -0.15, hyaw: 0.35, foot: [null, [0.62, h.y - 0.2 + Math.sin(t * 2) * 0.04, h.z - 0.42]] }),
  side: (h, g, p) => ({ hip: [0.06, 0.05, 0.02], yaw: 1.05, tyaw: -0.75, pitch: 0.1, hyaw: -0.3, foot: [[0.4, p[0].y + 0.04, h.z + 0.02], [0.36, p[0].y - 0.02, h.z + 0.26]] }),
  super: (h, g, p, t) => ({ hip: [0, 0.2, -0.42], pitch: 1.0, hpitch: -0.75, foot: [[0.17, h.y + 0.62 + Math.sin(t * 2.6) * 0.04, h.z - 1.3], [-0.17, h.y + 0.62 - Math.sin(t * 2.6) * 0.04, h.z - 1.3]] }),
  candy: (h, g, p) => ({ hip: [0.03, 0.24, 0.02], pitch: 0.12, up: 0.6, foot: [null, [-0.17, g[1].y + 0.12, g[1].z + 0.4]] }),
  // ---- in the air (AIR_TRICKS)
  // both legs round the outside of the arms, heels together in front of the bars
  clicker: (h, g, p, t) => { const k = 0.05 + 0.07 * Math.abs(Math.sin(t * 7)); return { hip: [0, 0.3, 0.02], pitch: 0.3, hpitch: -0.2, up: 1, knees: [0.24, -0.24], foot: [[k, g[0].y + 0.22, g[0].z + 0.36], [-k, g[1].y + 0.22, g[1].z + 0.36]] }; },
  // the right leg over the tank, kicked out on the left
  cancan: (h, g, p, t) => ({ hip: [0.08, 0.22, -0.02], roll: 0.15, hroll: -0.1, pitch: 0.1, up: 0.7, foot: [null, [0.66, h.y + 0.02 + Math.sin(t * 2) * 0.04, h.z + 0.5]] }),
  // stood up off the bike, toes hooked under the bars, arms in the air
  cliff: (h, g, p, t) => ({ hip: [0, g[0].y + 0.5 - h.y, g[0].z - 0.36 - h.z], pitch: -0.25, hpitch: -0.1, up: 1, foot: [[0.2, Math.max(g[0].y - 0.1, h.y + 0.06), g[0].z - 0.02], [-0.2, Math.max(g[1].y - 0.1, h.y + 0.06), g[1].z - 0.02]], hand: [[0.42, g[0].y + 1.5 + Math.sin(t * 2.5) * 0.04, g[0].z - 0.5], [-0.42, g[1].y + 1.5 + Math.sin(t * 2.5 + 1) * 0.04, g[1].z - 0.5]] }),
  // laid back along the seat, feet under the bars, arms stretched out behind
  lazy: (h, g, p, t) => ({ hip: [0, 0.08, 0.06], pitch: -1, hpitch: 0.25, up: 1, foot: [[0.2, Math.max(g[0].y - 0.04, h.y + 0.08), g[0].z + 0.02], [-0.2, Math.max(g[1].y - 0.04, h.y + 0.08), g[1].z + 0.02]], hand: [[0.42, h.y + 0.62 + Math.sin(t * 2.2) * 0.04, h.z - 0.75], [-0.42, h.y + 0.62 + Math.sin(t * 2.2 + 1) * 0.04, h.z - 0.75]] }),
  // stretched out behind, legs crossed over each other like scissors
  indian: (h, g, p, t) => { const k = 0.2 * Math.sin(t * 5); return { hip: [0, 0.3, -0.4], pitch: 1, hpitch: -0.75, low: 1, foot: [[-0.24, h.y + 0.42 + k, h.z - 1.12], [0.24, h.y + 0.72 - k, h.z - 1.12]] }; },
  // both legs up inside the arms, over the bars and kicked out wide in front
  shaolin: (h, g, p, t) => ({ hip: [0, 0.3, 0.12], pitch: -0.05, hpitch: 0.1, up: 1, foot: [[0.5, g[0].y + 0.16 + Math.sin(t * 2.2) * 0.04, g[0].z + 0.46], [-0.5, g[1].y + 0.16 - Math.sin(t * 2.2) * 0.04, g[1].z + 0.46]] }),
  // laid out flat over the bike, holding on to nothing
  rock: (h, g, p, t) => ({ hip: [0, 0.5, -0.3], pitch: 1.25, hpitch: -0.8, low: 1, foot: [[0.15, h.y + 0.62 + Math.sin(t * 2.6) * 0.04, h.z - 1.18], [-0.15, h.y + 0.62 - Math.sin(t * 2.6) * 0.04, h.z - 1.18]], hand: [[0.72, h.y + 0.86 + Math.sin(t * 2.3) * 0.05, h.z + 0.4], [-0.72, h.y + 0.86 + Math.sin(t * 2.3 + 1) * 0.05, h.z + 0.4]] }),
  // both legs out on the left
  // the back end thrown right out to the side and the bike laid flat; the rider stays on top of it, looking where they're going
  whip: () => ({ hip: [0, 0.14, -0.06], pitch: 0.3 }),
  // trailing off the back, one hand on the seat
  seatgrab: (h, g, p, t) => ({ hip: [-0.02, 0.22, -0.68], pitch: 1.05, hpitch: -0.75, low: 1, foot: [[0.15, h.y + 0.5 + Math.sin(t * 2.6) * 0.04, h.z - 1.55], [-0.15, h.y + 0.5 - Math.sin(t * 2.6) * 0.04, h.z - 1.55]], hand: [null, [-0.13, h.y - 0.06, h.z - 0.2]] }),
  // upside down over the bars, legs to the sky
  tsunami: (h, g, p, t) => ({ hip: [0, g[0].y + 0.78 - h.y, g[0].z - 0.38 - h.z], pitch: 2, hpitch: -0.5, dive: 1, low: 1, foot: [[0.12, g[0].y + 1.55, g[0].z - 0.72 + Math.sin(t * 2.4) * 0.05], [-0.12, g[1].y + 1.55, g[1].z - 0.72 - Math.sin(t * 2.4) * 0.05]] }),
};

function riderPose(r, dt) {
  const mk = r.mk, D = r.detailed; if (!mk) return;
  const H = r.homePose || riderHome(r), M = r.mv, st = H.style, d = Math.min(0.05, dt || 0), V = S.vis || freshVis(); M.t += d;
  const fly = bikeAirborne(), th = S.theta, roll = clamp(S.roll || 0, -0.85, 0.85), ar = Math.abs(roll), inS = -Math.sign(roll) || 1;      // (inS: +1 when the inside of the turn is on your left)
  if (d > 0) { M.a += (clamp((S.v - M.lv) / d, -12, 12) - M.a) * Math.min(1, d * 7); M.lv = S.v; }
  const acc = M.a / 9.8, up = smooth(0.08, 0.6, th), bal = smooth(0.55, 0.95, th), tricks = Math.min(1, Object.values(V).reduce((a, b) => a + b, 0)), calm = 1 - tricks;
  const n1 = Math.sin(M.t * 1.7) * 0.6 + Math.sin(M.t * 2.9 + 1.3) * 0.4, n2 = Math.sin(M.t * 2.3 + 0.7) * 0.6 + Math.sin(M.t * 4.1) * 0.4;
  const pop = smooth(0.35, 0.85, S.popCd || 0), tug = clamp((S.omega || 0) * 0.35, -0.5, 0.8), lean = S.lean, load = S.vb && !fly ? clamp(S.vb.load - 1, -0.8, 1.5) : 0;
  const rough = (S.surface === 'grass' || S.surface === 'sand') && S.v > 4, offRoad = st === 'dirt' && !(th > 0.12), stand = calm * (fly ? 0.75 : offRoad && rough ? 0.8 : offRoad && S.v > 9 && S.thr > 0.8 && ar < 0.12 ? 0.18 : 0);
  const fast = st === 'road' ? smooth(20, 42, S.v) * (1 - up) : 0, stopped = !fly && Math.abs(S.v) < 0.7 && th < 0.03 && calm > 0.9 ? 1 : 0, burn = (S.burnSpin || 0) > 2 ? 1 : 0;

  // ---- the body
  const T = { hx: 0, hy: 0, hz: 0, pitch: 0, yaw: 0, tyaw: 0, roll: 0, hyaw: 0, hpitch: 0, hroll: 0, kl: 0, kr: 0 };
  // pushed back when you gas it, forward when you brake; leaning back or forward shifts the hips and the back together
  T.hz += -0.05 * Math.max(0, acc) - 0.03 * Math.min(0, acc) - 0.07 * lean - 0.05 * up; T.pitch += -0.16 * Math.max(0, acc) - 0.2 * Math.min(0, acc) - 0.26 * lean;
  // pulling it up: down into the bike, then a heave back with straight arms; at the balance point, hung back and correcting all the time
  T.hz -= 0.09 * pop + 0.05 * Math.max(0, tug); T.pitch -= 0.34 * pop + 0.24 * Math.max(0, tug) + 0.05 * up; T.hy += 0.05 * pop; T.pitch += 0.12 * Math.max(0, -tug); T.hpitch += 0.24 * up + 0.12 * pop;
  T.hx += bal * calm * 0.045 * n1; T.roll += bal * calm * 0.075 * n2; T.hz += bal * calm * 0.018 * n2; T.kl += bal * (0.05 + 0.04 * n1); T.kr += bal * (0.05 - 0.04 * n1);
  // corners: road bikes hang off the inside with a knee out; dirt bikes push the bike down and stay on top of it
  if (!fly) {
    if (st === 'road' || st === 'mini') { const k = (st === 'road' ? 1 : 0.6) * calm * (th > 0.12 ? 0.35 : 1); T.hx += inS * 0.2 * ar * k; T.roll += -inS * 0.34 * ar * k; T.pitch += 0.16 * ar * k; T.hyaw += inS * 0.6 * ar; if (inS > 0) T.kl += 0.42 * ar * k; else T.kr += 0.42 * ar * k; }
    else if (st === 'dirt') { T.hx += -inS * 0.13 * ar * calm; T.roll += inS * 0.6 * ar * calm; T.hz += 0.09 * ar * calm; T.hyaw += inS * 0.5 * ar; }
    else { T.roll += inS * 0.25 * ar; T.hyaw += inS * 0.4 * ar; }
    T.hroll += inS * 0.5 * ar;
  } else { T.hx -= roll * 0.12; T.hyaw -= roll * 0.5; T.hpitch += 0.15; T.pitch += clamp(-(S.pitchV || 0) * 0.07, -0.3, 0.3); }
  // stood up on the pegs over rough ground and in the air; folding as the ground comes up
  T.hy += 0.24 * stand; T.hz += 0.02 * stand; T.pitch += 0.42 * stand; T.hpitch -= 0.3 * stand;
  T.hy -= 0.045 * load; T.pitch += 0.16 * Math.max(0, load) - 0.05 * Math.min(0, load);
  // folded by a hard landing, thrown up a little as the springs push back
  if (r.sus) { const q = r.sus, sq = Math.max(0, -(q.f.p + q.b.p) / 2), vu = Math.max(0, (q.f.v + q.b.v) / 2); T.pitch += 1.5 * sq; if (!fly) T.hy += Math.min(0.09, 0.09 * vu) * calm; }
  // tucked in behind the screen
  T.pitch += 0.2 * fast; T.hz -= 0.05 * fast; T.hpitch -= 0.18 * fast;
  if (st === 'scoot') { T.hz *= 0.5; T.pitch *= 0.45; T.hy = Math.min(0, T.hy) - 0.02 - 0.05 * Math.max(0, load) - 0.05 * ar; }
  // sat waiting: breathing, a look round now and then; in a burnout, watching the back tyre
  T.pitch += 0.012 * Math.sin(M.t * 1.9) * (1 - up); if (stopped) { T.hyaw += 0.5 * smooth(0.55, 0.9, Math.sin(M.t * 0.55)) - 0.5 * smooth(0.55, 0.9, Math.sin(M.t * 0.43 + 2)); T.pitch -= 0.08; }
  if (burn) { T.hyaw = 0.95; T.tyaw += 0.28; T.pitch += 0.1; T.hx += 0.03 * Math.sin(M.t * 22); }
  const nose = S.nose || 0; T.hz -= 0.12 * smooth(0, 0.5, nose); T.pitch -= 0.35 * smooth(0, 0.6, nose);

  { const w = (V.whip || 0) * (r.whipD || 1); T.hyaw -= 0.9 * w; T.roll += 0.5 * w; T.hroll += 0.35 * w; T.hx += -0.1 * w; T.kl += 0.12 * Math.abs(w); T.kr += 0.12 * Math.abs(w); }
  // ---- tricks on top
  const h = H.hip, home = H.hand, pg = H.foot, P = []; let upF = 0, kneeW = 0, low = 0, dive = 0; const kn = [0, 0];
  for (const t of ALL_TRICKS) {
    const w = V[t.key] || 0, f = TRICK_POSE[t.key]; if (w < 0.01 || !f) continue; const q = f(h, home, pg, M.t); P.push([w, q]);
    if (q.hip) { T.hx += q.hip[0] * w; T.hy += q.hip[1] * w; T.hz += q.hip[2] * w; }
    for (const k of ['pitch', 'yaw', 'tyaw', 'roll', 'hyaw', 'hpitch', 'hroll']) if (q[k]) T[k] += q[k] * w;
    if (q.up) upF = Math.max(upF, q.up * w); if (q.low) low = Math.max(low, w); if (q.dive) dive = Math.max(dive, w); if (q.knees) { kneeW = Math.max(kneeW, w); kn[0] += q.knees[0] * w; kn[1] += q.knees[1] * w; }
  }
  // springy, so nothing snaps (tricks have eased themselves in already)
  for (const k of ['hx', 'hy', 'hz', 'pitch', 'roll', 'hyaw', 'hpitch', 'hroll', 'kl', 'kr']) { if (d > 0) spring(M[k], T[k], 170, 21, d); if (!isFinite(M[k].p)) M[k].p = M[k].v = 0; }
  const yaw = T.yaw, out = M.out += (T.tyaw - M.out) * Math.min(1, d * 9);
  const hip = _rmV.set(h.x + M.hx.p, h.y + M.hy.p, h.z + M.hz.p);
  const bend = clamp(M.pitch.p, -0.75 - 0.25 * (V.lazy || 0), 1.25 + 0.7 * dive), fold = Math.max(0, bend - 0.35) * 0.55;      // (bent right over, the hips tip too)
  r.rider.quaternion.setFromEuler(_rmE.set(fold, yaw, clamp(M.roll.p, -0.5, 0.5) * 0.45)); r.rider.position.copy(H.hipL).applyQuaternion(r.rider.quaternion).multiplyScalar(-1).add(hip);
  r.upper.rotation.order = 'YXZ'; r.upper.rotation.set(bend - fold, out, clamp(M.roll.p, -0.6, 0.6) * 0.55);
  r.head.rotation.order = 'YXZ'; r.head.rotation.set(clamp(M.hpitch.p, -0.8, 0.5), clamp(M.hyaw.p, -1.1, 1.1), clamp(M.hroll.p, -0.45, 0.45));
  r.body.updateWorldMatrix(true, false); r.rider.updateMatrixWorld(true); if (D) D.steer.updateWorldMatrix(true, false);

  // ---- hands and feet stay put while the body moves, unless a trick takes them away
  const tg = r.tgt || (r.tgt = { hand: [0, 1].map(() => new THREE.Vector3()), elbow: [0, 1].map(() => new THREE.Vector3()), foot: [0, 1].map(() => new THREE.Vector3()), knee: [0, 1].map(() => new THREE.Vector3()), hold: [1, 1] });
  M.foot += ((stopped || burn ? 1 : 0) - M.foot) * Math.min(1, d * 6); M.sh += ((S.shiftT > 0 ? 1 : 0) - M.sh) * Math.min(1, d * 22);
  const slow = !fly && st === 'dirt' && th < 0.1 ? smooth(0.22, 0.45, ar) * (1 - smooth(11, 15, S.v)) * smooth(1.5, 3, S.v) * calm : 0; M.dab = (M.dab || 0) + (slow - (M.dab || 0)) * Math.min(1, d * 7);
  const fx = Math.sin(yaw), fz = Math.cos(yaw), W = r.body.matrixWorld;
  for (let s = 0; s < 2; s++) {
    const sg = s ? -1 : 1, hn = tg.hand[s], ft = tg.foot[s];
    if (D) hn.copy(H.grip[s]).applyMatrix4(D.steer.matrixWorld).applyMatrix4(_rmInv(W)); else hn.copy(home[s]);
    ft.copy(pg[s]); let hold = 1;
    // a foot down when you stop (both in a burnout), a boot out in a slow dirt corner, a flick of the toe for each gear
    if (st !== 'scoot' || !s) { const k = M.foot * (s ? (burn ? 1 : 0) : 1); if (k > 0.001) ft.lerp(_rmA.set(sg * (st === 'scoot' ? 0.24 : 0.36), 0.1 - r.B.R - (r.sus ? r.sus.b.p : 0), pg[s].z - 0.12), k); }
    if (M.dab > 0.01 && (s ? inS < 0 : inS > 0)) ft.lerp(_rmA.set(sg * 0.42, pg[s].y - 0.02, pg[s].z + 0.42), M.dab); if (!s) ft.y += 0.035 * M.sh;
    for (const [w, q] of P) { if (q.hand && q.hand[s]) { hn.lerp(_rmA.fromArray(q.hand[s]), w); if (!(q.yaw && !s)) hold = Math.min(hold, 1 - w); } if (q.foot && q.foot[s]) ft.lerp(_rmA.fromArray(q.foot[s]), w); }
    tg.hold[s] = hold;
    // which way the knees and elbows bend
    const kout = 0.1 + Math.max(-0.1, s ? M.kr.p : M.kl.p), k = tg.knee[s]; k.copy(hip).lerp(ft, 0.5); k.x += fx * 0.4 + sg * fz * kout * 1.6; k.z += fz * 0.4 - sg * fx * kout * 1.6; k.y += 0.16 + 0.5 * upF;
    if (kneeW > 0.01) k.x += kn[s] * 1.5; if (V.super > 0.3 || V.stand > 0.5) k.y -= 0.35 * Math.max(V.super, 0); if (low > 0.3) k.y -= 0.35 * low;
    const e = tg.elbow[s]; mk.elbow[s].getWorldPosition(e); hn.applyMatrix4(W); ft.applyMatrix4(W); k.applyMatrix4(W);
    const high = (st === 'dirt' ? 0.22 : 0.05) * (stand + 0.6 * ar) * hold; e.y += high; if (yaw > 2 && !s) { e.copy(hn).add(_rmA.set(0, 0.1, 0)); e.x += Math.cos(S.psi) * -0.3; e.z += Math.sin(S.psi) * 0.3; }
  }
}
const _rmA = new THREE.Vector3(), _rmI = new THREE.Matrix4();
const _rmInv = (m) => _rmI.copy(m).invert();

// ---------------------------------------------------------------- scoring: runs of tricks, swerves, tail scrapes, stoppies
const TRICK_COMBOS = [
  [['knee', 'nohand', 'knee'], 'Look, no hands', 900], [['stand', 'high'], 'Stand and deliver', 700], [['high', 'nohand'], 'Easy chair', 800],
  [['side', 'switch', 'side'], 'Round the world', 2200], [['side', 'switch'], 'About turn', 900], [['switch', 'nohand'], 'Blind faith', 1100],
  [['nac', 'side'], 'Step over', 700], [['nac', 'nofoot'], 'Loose legs', 600], [['candy', 'high'], 'Both barrels', 900], [['super', 'stand'], 'Take off', 1000], [['stand', 'super'], 'Lie down', 1000],
];
// a trick has just been let go of (held long enough to count)
function comboStep(key) {
  if (!W.active) return; const q = W.run || (W.run = []); q.push(key);
  for (const [seq, name, pts] of TRICK_COMBOS) if (q.length >= seq.length && seq.every((k, i) => q[q.length - seq.length + i] === k)) {
    const seen = W.combos || (W.combos = new Set()); if (seen.has(name)) return; seen.add(name); W.trickPts += pts; popup(`${name} +${pts}`, 'good'); return;
  }
}
// weaving on the back wheel: each change of side counts
function swerveStep(d) {
  if (!W.active) return; const s = S.roll > 0.13 ? 1 : S.roll < -0.13 ? -1 : 0;
  if (s && s !== W.sw) { if (W.sw && W.time - W.swT < 2.2) { W.swN = (W.swN || 0) + 1; W.trickPts += 60 * Math.min(6, W.swN); if (W.swN % 3 === 0) { W.used.add('swerve'); popup(`Swerve ×${W.swN}`, 'good'); } } else W.swN = 0; W.sw = s; W.swT = W.time; }
  // right up at 12 o'clock the tail drags: sparks, and points for as long as you dare
  const deg = PHI0 + S.lean * 0.2 + S.theta + S.gp;
  if (deg > 1.76 && S.v > 2) {
    W.scr = (W.scr || 0) + d; W.trickPts += 520 * d; S.tailT = (S.tailT || 0) + d; if (S.tailT > 0.05) { S.tailT = 0; const fx = Math.sin(S.psi), fz = Math.cos(S.psi); spawnSparks(S.x - fx * 0.42, S.y + 0.06, S.z - fz * 0.42, fx * S.v * 0.35, fz * S.v * 0.35, 9); }
    S.scrape = Math.max(S.scrape || 0, 0.14); if (W.scr > 0.4 && !W.scrSaid) { W.scrSaid = true; W.used.add('scrape'); popup('Tail scrape', 'good'); }
  } else if (W.scr) S.scrape = 0;
}
// a stoppie: hard on the front brake with your weight forward and the back wheel comes up. Let go of either to set it down.
// (k: better brakes bring it up quicker, but hold it steadier too, so a dab never throws you over)
function stoppieStep(d, grip, brake, leanKey, k = 1) {
  const o = S.stop; let n = S.nose || 0; if (!brake && n <= 0) { S.nose = 0; S.noseV = 0; return; }
  const push = brake && (leanKey < -0.4 || S.leanIn < -0.45), lift = push && S.v > (n > 0.05 ? 0.8 : 4.5) && S.theta < 0.02 && grip > 0.55;
  let a = lift ? 5.2 * k * Math.min(1.1, grip) + 3.2 * n : -7.5 + 5 * n; S.noseV = (S.noseV || 0) + (a - (S.noseV || 0) * 2.4 * k) * d; n += S.noseV * d;
  if (n <= 0) { if (o && o.dist > 1.5 && o.max > 0.15) { const pts = Math.round((o.dist * 45 + o.max * 900) * heatMult()); banked += pts; popup(`Stoppie ${Math.round(o.dist)} m +${pts}`, 'bank'); sfx.thump(0.35); } n = 0; S.noseV = 0; S.stop = null; }
  else { const q = o || (S.stop = { dist: 0, max: 0 }); q.dist += S.v * d; q.max = Math.max(q.max, n); }
  S.nose = n; if (n > 1.22) { S.nose = 0; S.noseV = 0; S.stop = null; crash('Over the bars', 'nose'); }
}
