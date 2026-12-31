'use strict';
// Wheelie City — things that move through the city without bumping into it.
//   Spline traffic   a car leaves its lane, follows one smooth curve across the junction and joins its lane on the next street
//                    (it used to jump from one street's centre line to the other's)
//   Crowd steering   people look a few steps ahead: they pass each other on the right, step round trees, posts and whoever is
//                    standing about, slow down when it's tight, walk in twos, and take corners on foot instead of in a blink

// ---------------------------------------------------------------- traffic
const _lp = [{}, {}];
function lanePose(e, dir, s, off, out) { edgePoint(e, clamp(dir > 0 ? s : MAP.eLen[e] - s, 0, MAP.eLen[e]), EP); const fx = EP.tx * dir, fz = EP.tz * dir; out.x = EP.x - fz * off; out.z = EP.z + fx * off; out.fx = fx; out.fz = fz; return out; }
const curveR = (node, e) => Math.min(MAP.nodeHW[node] + (MAP.nodeDeg[node] >= 3 ? 4.5 : 3), MAP.eLen[e] * 0.45);
// where a car is: on its lane, or on the curve between the lane it's leaving and the one it's joining
function unitPlace(u) {
  const m = MAP, L = m.eLen[u.e], off = laneOffset(u.e, u.lane);
  // (a lane change drifts over)
  if (u.offE !== u.e || u.off === undefined) { u.off = off; u.offE = u.e; } else u.off += clamp(off - u.off, -0.02, 0.02);
  let a = null, t = 0; const rem = L - u.s, P0 = _lp[0], P1 = _lp[1];
  if (u.next && u.next.turn < 2.9) {
    const node = u.dir > 0 ? m.eB[u.e] : m.eA[u.e], r = curveR(node, u.e), n = u.next;
    if (rem < r) { const r2 = curveR(node, n.e); lanePose(u.e, u.dir, L - r, u.off, P0); lanePose(n.e, n.dir, r2, laneOffset(n.e, Math.min(u.lane, lanesPerDir(n.e) - 1)), P1); t = 0.5 * (1 - rem / r); a = P0; }
  }
  if (!a && u.prev) {
    const p = u.prev, node = u.dir > 0 ? m.eA[u.e] : m.eB[u.e], r2 = curveR(node, u.e);
    if (u.s < r2 && p.turn < 2.9) { const r = curveR(node, p.e); lanePose(p.e, p.dir, m.eLen[p.e] - r, p.off, P0); lanePose(u.e, u.dir, r2, u.off, P1); t = 0.5 + 0.5 * u.s / r2; a = P0; } else u.prev = null;
  }
  if (!a) { lanePose(u.e, u.dir, u.s, u.off, P0); u.x = P0.x; u.z = P0.z; u.yaw = Math.atan2(P0.fx, P0.fz); return; }
  // a cubic Bezier: leaves along one lane, arrives along the other
  const D = Math.hypot(P1.x - P0.x, P1.z - P0.z), k = D * 0.4, q = 1 - t, x1 = P0.x + P0.fx * k, z1 = P0.z + P0.fz * k, x2 = P1.x - P1.fx * k, z2 = P1.z - P1.fz * k;
  const b0 = q * q * q, b1 = 3 * q * q * t, b2 = 3 * q * t * t, b3 = t * t * t; u.x = P0.x * b0 + x1 * b1 + x2 * b2 + P1.x * b3; u.z = P0.z * b0 + z1 * b1 + z2 * b2 + P1.z * b3;
  const dx = q * q * (x1 - P0.x) + 2 * q * t * (x2 - x1) + t * t * (P1.x - x2), dz = q * q * (z1 - P0.z) + 2 * q * t * (z2 - z1) + t * t * (P1.z - z2); if (dx * dx + dz * dz > 1e-6) u.yaw = Math.atan2(dx, dz);
}

// ---------------------------------------------------------------- people
const walker = (p) => p.on && !p.dead && !p.knock && !p.flee && !p.fight && !p.post && !p.parent;
let crowdT = 0;
function crowdSteer(d) {
  crowdT -= d; if (crowdT > 0) return; crowdT = 0.08;
  for (const p of peds) {
    if (!walker(p) || p.idle > 0 || p.mate) continue;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), rx = -fz, rz = fx; let side = 0, slow = 1;                 // (r: their right hand)
    for (const o of peds) {
      if (o === p || !o.on || o.mate === p || p === o.parent) continue; const dx = o.x - p.x, dz = o.z - p.z; if (dx * dx + dz * dz > 14) continue;
      const f = dx * fx + dz * fz, l = dx * rx + dz * rz; if (f < -0.5) continue;
      const wide = o.child || peds.some((q) => q.mate === o) ? 1.15 : 0.75; if (Math.abs(l) > wide || f > 3.6) continue;
      const towards = !(o.idle > 0) && Math.sin(o.yaw) * fx + Math.cos(o.yaw) * fz < -0.3, w = (1 - Math.max(0, f) / 3.8) * (wide - Math.abs(l) + 0.25);
      side += towards ? w * 1.7 : (l > 0.05 ? -1 : 1) * w * 1.5; if (!towards && f < 1.3) slow = Math.min(slow, o.idle > 0 ? 0.65 : clamp((o.v || 1) / p.v, 0.4, 1));
    }
    // you, if you're standing there
    if (typeof FOOT !== 'undefined' && FOOT.on && !FOOT.car && !FOOT.store) { const dx = FOOT.x - p.x, dz = FOOT.z - p.z, f = dx * fx + dz * fz, l = dx * rx + dz * rz; if (f > -0.3 && f < 3 && Math.abs(l) < 0.8) side += (l > 0 ? -1 : 1) * (1 - f / 3.4) * 1.5; }
    // a tree, a post, a bench: whichever way round it is clear
    for (const k of [0.9, 1.9]) if (hitAt(p.x + fx * k, p.z + fz * k, 0.32)) { const R = !hitAt(p.x + fx * k + rx * 0.8, p.z + fz * k + rz * 0.8, 0.3), L = !hitAt(p.x + fx * k - rx * 0.8, p.z + fz * k - rz * 0.8, 0.3); side += (R && (!L || p.goR !== false) ? 1 : -1) * 1.5; p.goR = R && (!L || p.goR !== false); break; } else if (k > 1) p.goR = undefined;
    p.want = clamp(side, -1.5, 1.5); p.slow = slow;
  }
}
// one step of sidestepping: towards where they want to be, never off the pavement into the road or a wall
function crowdStep(p, d) {
  if (p.mate) return; const m = MAP, path = RC[m.eCls[p.e]].path, hw = m.eHW[p.e], w = (p.want || 0) * p.dir, t0 = p.dodge;      // (their right is the street's right when they walk along it)
  let lo = -1.3, hi = 1.3; if (!path) { const a = p.off * p.side; if (a > 0) { lo = hw + 0.55 - a; hi = hw + 2.45 - a; } else { lo = -hw - 2.45 - a; hi = -hw - 0.55 - a; } }
  const T = clamp(w, Math.min(lo, 0), Math.max(hi, 0)); p.dodge += clamp((T - p.dodge) * Math.min(1, d * 2.6), -1.1 * d, 1.1 * d); p.lat = lerp(p.lat || 0, (p.dodge - t0) / Math.max(d, 1e-4), Math.min(1, d * 8));
}
// two friends side by side
function mateFollow(p, d = 0) {
  const q = p.mate; if (!walker(q) || q.kid) { p.mate = null; p.idle = 0; return false; }
  const o = q.off + (q.off - MAP.eHW[q.e] > 1.45 || RC[MAP.eCls[q.e]].path ? -0.72 : 0.72); p.e = q.e; p.s = q.s; p.dir = q.dir; p.side = q.side; p.off = o; p.dodge = q.dodge; p.jx = q.jx; p.jz = q.jz; p.lat = q.lat; p.idle = q.idle; p.v = q.v; p.slow = q.slow;
  if (p.model && p.model.folk) { const s = chatStep(p, q, d); p.off = lerp(o, q.off, s); if (q.watch && !p.watch) { p.watch = q.watch; p.pose = 'stand'; } } return true;
}
function maybeMate(p) {
  if (p.kid || p.child || RC[MAP.eCls[p.e]].path || Math.random() > 0.34) return;
  const F = peds.filter((o) => !o.on && !o.kid && !o.mine), q = F[Math.floor(Math.random() * F.length)]; if (!q || q.model && q.model.age === 'old') return;
  Object.assign(q, { on: true, kid: false, hp: 100, bleedT: 0, hits: 0, knock: null, dead: false, flee: null, robbed: false, stagger: 0, watch: null, busy: '', dance: false, pose: 'text', mate: p, e: p.e, s: p.s }); p.busy = ''; q.chat = p.chat = null; q.seat = null; if (q.model && q.model.folk) { carryPick(q); if (/text|call/.test(q.has || '')) q.has = q.model.folk.hold = null; }
  if (typeof rollTemper === 'function') rollTemper(q); mateFollow(q); pedPlace(q); q.g.visible = true; q.g.position.set(q.x, CURB, q.z); q.g.rotation.set(0, q.yaw, 0);
}
