// =====================================================================================
//  PHYSICS (v10.1): the physical layer of the character engine. Loaded right after motion.js.
//  Every function here is a pure function of time, so frames render in any order and in parallel.
//
//  Spaces
//    world   : the set's coordinates (px, FLOOR = ground line, y down). Actor specs, props and spots live here.
//    local   : CP.draw's feet frame (origin = root x / feet y, mirrored when flipped, scaled by squash).
//    body    : CP.draw's upper-body frame (local, then the hip drop, then the lean about the hip).
//    screen  : after the camera (applyCam) and the keystone. Only the camera and UI use it.
//  Clips here return frame fields in WORLD space and set F.worldLR = true. ACT.eval converts:
//    F.feetW = { l: {x, y, plant, slip}, r: {...} }  (l = the foot at the smaller world x)  -> pose.feet (local)
//    L/R pose keys are world-side and are swapped when the actor is flipped; lean is negated when flipped.
//  CP.draw solves the rigid legs against pose.feet AFTER lean / squash / flip are known, so a planted foot
//  stays exactly on its target (cast.js "planted feet").
//
//  Contact is authored ONCE: a clip's `at` is the contact time. stage.js props read it from the actor's
//  do-list (grab: { by, clip }) so the hand and the object can never disagree about the contact frame.
// =====================================================================================
const PHYS = ACT.PHYS = {};
PHYS.legs = st => { const g = st.g || CP.metrics(st.id, st.s); const legW = g.tW / 2; return { legH: g.legH, legW, r: legW * .15, g }; };
PHYS.corner = (L, a) => (L.legW / 2 - L.r) * Math.abs(Math.sin(a)) + L.r * (1 - Math.cos(a));
// hip drop (px, down +) when a straight leg reaches a planted foot `off` px to the side of its hip
PHYS.dropFor = (L, off, crouch = 0) => { const a = Math.asin(clamp(off / L.legH, -.9, .9)); return L.legH - (L.legH * Math.cos(a) + PHYS.corner(L, a)) * (1 - .44 * clamp(crouch)); };
PHYS.stand = (st, x = st.x, y = st.y, wide = 1) => { const L = PHYS.legs(st), n = L.legW / 2 * wide; return { l: { x: x - n, y, plant: true }, r: { x: x + n, y, plant: true } }; };
// body frame point (CP's upper-body frame, feet origin, unmirrored) for a world point, given root, lean, drop
PHYS.toBody = (st, P, root, lean = 0, drop = 0, fl = 1) => {
  const L = PHYS.legs(st), hipX = Math.sin(lean) * L.legH * .15;
  const wx = (P[0] - root[0]) * fl, wy = P[1] - root[1] - drop;
  const dx = wx - hipX, dy = wy + L.legH, c = Math.cos(-lean), s = Math.sin(-lean);
  return [dx * c - dy * s, dx * s + dy * c - L.legH];
};
// rigid arm reach to a body-frame point: { a, s } in the cast's pose convention for `side` (-1 L, +1 R)
PHYS.reach = (st, side, B) => { const r = _rigid(st.g, side, B[0], B[1]); return { a: r.a, s: r.s }; };
// gaze / reaction timing per character (s): eyes jump in `eye`, the head starts `head` later and takes `turn`
PHYS.GAZE = { pip: { eye: 1.5 / 30, head: 2 / 30, turn: .16 }, mom: { eye: 2 / 30, head: 5 / 30, turn: .34 }, mina: { eye: 2 / 30, head: 4 / 30, turn: .3 },
  dad: { eye: 2 / 30, head: 3 / 30, turn: .2 }, _: { eye: 2 / 30, head: 3 / 30, turn: .2 } };
PHYS.gazeOf = id => PHYS.GAZE[id] || PHYS.GAZE._;

// ---------- gait planner ----------
// Front-facing travel across the screen, as in the reference crab walk: each leg swings out sideways in turn while
// the other is planted. A planted foot does not move; the hip travels over it (the rigid support leg tilts) and
// the swing foot lands half a contact-travel ahead of its neutral, so both legs tilt equally at the hand-off.
// Hip speed ramps up over the first step and down over the last; a close step brings the trailing foot to neutral.
//   o.kind 'walk' | 'run', o.stride (x legH), o.lift (x), o.contact (run: share of a step on the ground)
PHYS.gait = function (st, to, d, o = {}) {
  const L = PHYS.legs(st), run = o.kind === 'run';
  const D = Math.abs(to[0] - st.x), dir = Math.sign(to[0] - st.x) || 1;
  const sT = L.legH * (o.stride ?? (run ? .74 : .5));
  const N = Math.max(2, Math.round(D / sT) + 1), close = run ? .65 : .6, T = d / (N + close), Dt = N * T, c = run ? (o.contact ?? .5) : 1;
  const vmax = D / Math.max(1e-6, (N - 1) * T);
  const S = t => { t = clamp(t, 0, Dt); return t < T ? .5 * vmax * t * t / T : t <= Dt - T ? .5 * vmax * T + vmax * (t - T) : D - .5 * vmax * (Dt - t) ** 2 / T; };
  const H = t => st.x + dir * S(t), V = t => (t <= 0 || t >= Dt) ? 0 : t < T ? vmax * t / T : t <= Dt - T ? vmax : vmax * (Dt - t) / T;
  const Y = t => lerp(st.y, to[1], smooth(clamp(t / Dt)));
  const n = { l: -L.legW / 2, r: L.legW / 2 }, lead = dir > 0 ? 'r' : 'l', trail = lead === 'r' ? 'l' : 'r';
  const sw = [], last = { l: st.x + n.l, r: st.x + n.r };
  for (let k = 0; k <= N; k++) {
    const f = k % 2 ? trail : lead, tl = k === 0 ? 0 : (k - 1) * T + c * T, tland = k < N ? (k + 1) * T : Dt + close * T;
    let xt; if (k >= N - 1) xt = H(Dt) + n[f]; else { const ta = (k + 1) * T; xt = H(ta) + n[f] + dir * (S(ta + c * T) - S(ta)) / 2; }
    sw.push([f, tl, tland, last[f], xt]); last[f] = xt;
  }
  const liftH = L.legH * (run ? .3 : .16) * (o.lift ?? 1);
  const foot = (f, t, y) => {
    let x = st.x + n[f], lift = 0, plant = true, u = 0;
    for (const [g, a, b, x0, x1] of sw) { if (g !== f) continue; if (t < a) break; if (t >= b) { x = x1; continue; } u = (t - a) / (b - a); x = lerp(x0, x1, smooth(u)); lift = Math.sin(Math.PI * u) * liftH; plant = false; break; }
    return { x, y: y - lift, plant, u };
  };
  const dur = Dt + close * T;
  const events = sw.map(([f, a, b, x0, x1]) => [b, 'step', x1, null]);
  // flight (run): both feet up between a push-off and the next landing; the hip follows a small arc
  const flight = t => { if (!run) return 0; for (let k = 1; k < sw.length; k++) { const a = sw[k][1], b = sw[k - 1][2]; if (b > a) continue; const pa = sw[k - 1][2] > a ? sw[k - 1][2] : a; } return 0; };
  return { H, V, Y, foot, sw, N, T, Dt, dur, dir, vmax, run, L, events, liftH, c };
};
// hip drop while no foot is planted (run flight): the drop the legs had at the last hand-off
PHYS.gaitDrop = G => PHYS.dropFor(G.L, G.vmax * G.c * G.T / 2);

// ---------- jump planner ----------
// { h (apex above take-off), dur (air time of a same-height jump; sets gravity), pre (crouch), to [x, y] (land on
//   another height), dx, ceil (root height at which the head meets the ceiling), hold (frames pinned there, 2),
//   rebound (share of the upward speed sent back down), settle (landing recovery) }
PHYS.jumpPlan = function (p, st) {
  const h = p.h ?? 160 * U, air = p.dur ?? .62, pre = p.pre ?? .14, g = 8 * h / (air * air), v0 = 4 * h / air;
  const Hl = p.to ? st.y - p.to[1] : 0, dx = p.to ? p.to[0] - st.x : (p.dx ?? 0);
  let tc = null, hold = 0, vd = 0, tAir;
  const Hc = p.ceil;
  if (Hc !== undefined && Hc < h) {
    tc = (v0 - Math.sqrt(v0 * v0 - 2 * g * Hc)) / g; hold = (p.hold ?? 2) / FPS; vd = (p.rebound ?? .3) * (v0 - g * tc);
    tAir = tc + hold + (-vd + Math.sqrt(vd * vd + 2 * g * (Hc - Hl))) / g;
  } else tAir = (v0 + Math.sqrt(Math.max(0, v0 * v0 - 2 * g * Hl))) / g;
  const height = t => {
    if (t <= 0) return 0; if (t >= tAir) return Hl;
    if (tc === null || t < tc) return v0 * t - g * t * t / 2;
    if (t < tc + hold) return Hc;
    const u = t - tc - hold; return Hc - vd * u - g * u * u / 2;
  };
  const vel = t => (tc === null || t < tc) ? v0 - g * t : t < tc + hold ? 0 : -vd - g * (t - tc - hold);
  return { pre, tAir, tc, hold, g, v0, Hl, dx, height, vel, settle: p.settle ?? .38, h, Hc, x0: st.x, y0: st.y };
};
PHYS.jumpEvents = (J, st) => {
  const top = CP.metrics(st.id, st.s).totalH;
  const ev = [[J.pre, 'takeoff', J.x0, J.y0], [J.pre + J.tAir, 'land', J.x0 + J.dx, J.y0 - J.Hl]];
  if (J.tc !== null) ev.push([J.pre + J.tc, 'impact', J.x0 + J.dx * J.tc / J.tAir, J.y0 - J.Hc - top]);
  return ev.sort((a, b) => a[0] - b[0]);
};

// ---------- hop planner (one foot, platform to platform) ----------
// { path: [[x, y], ...] support points (the hopping foot lands on each), foot 'l' | 'r', hop (s per hop), h, crouch }
PHYS.hopPlan = function (p, st) {
  const path = p.path || [[p.to ? p.to[0] : st.x, p.to ? p.to[1] : st.y]], n = path.length, hl = p.hop ?? .4, c = p.contact ?? .36;
  const L = PHYS.legs(st), foot = p.foot || 'l', off = (foot === 'l' ? -1 : 1) * L.legW / 2;   // the foot's normal stance spot
  const pts = [[st.x + off, st.y], ...path];      // support points, the first is where it stands
  const contacts = pts.map((q, i) => [i === 0 ? 0 : i * hl, i === 0 ? hl * c : i * hl + hl * c]);
  return { pts, contacts, hl, c, n, foot, off, L, h: p.h ?? L.legH * .7, dur: n * hl + (p.settle ?? .35) };
};

// ---------- clips ----------
Object.assign(ACT.CLIPS, {
  // walk { to: x | [x, y], speed | dur, stride, lift, turnHead }   run { same, contact }
  walk: {
    dur(p, st) { const to = Array.isArray(p.to) ? p.to[0] : (p.to ?? st.x); return p.dur ?? Math.max(.6, Math.abs(to - st.x) / ((p.speed ?? 300 * U) * (PHYS.styleSpeed ? PHYS.styleSpeed(p) : 1)) + .25); },
    pose(lt, p, st, d) { return PHYS.travel(lt, p, st, d, (PHYS.WALKSTYLE && (PHYS.WALKSTYLE[p.style] || {}).kind) || 'walk'); },
    end(p, st) { const to = Array.isArray(p.to) ? p.to : [p.to ?? st.x, st.y]; return Object.assign({}, st, { x: to[0], y: to[1], dir: Math.sign(to[0] - st.x) || st.dir }); },
  },
  run: {
    dur(p, st) { const to = Array.isArray(p.to) ? p.to[0] : (p.to ?? st.x); return p.dur ?? Math.max(.45, Math.abs(to - st.x) / (p.speed ?? 720 * U) + .25); },
    pose(lt, p, st, d) { return PHYS.travel(lt, p, st, d, 'run'); },
    end(p, st) { return ACT.CLIPS.walk.end(p, st); },
  },
  // jump: crouch -> push-off -> ascent -> (ceiling: pinned `hold` frames, squash, rebound) -> descent -> land -> settle
  //   p.surf(lt) (optional): how far the take-off / landing surface is pushed down (a mattress), clip-local time
  jump: {
    dur(p, st) { const J = PHYS.jumpPlan(p, st); return J.pre + J.tAir + J.settle; },
    pose(lt, p, st) {
      const J = PHYS.jumpPlan(p, st), ta = lt - J.pre, f = { pose: Object.assign({}, _P0), events: PHYS.jumpEvents(J, st), worldLR: true };
      const sf = p.surf ? p.surf(lt) : 0;
      // arms as ONE continuous function of air time (v10 snapped them up in one frame at take-off: a 370 px hand jump):
      // they swing up over the push-off, ride high, drift down on the way down, fly loose for a beat after a ceiling hit
      const up = t => lerp(.15, 2.95, smooth(clamp((t + .1) / .27)));
      const air = t => {
        let A = t < J.tAir / 2 ? up(t) : lerp(up(J.tAir / 2), 2.2, smooth(clamp((t - J.tAir * .5) / (J.tAir * .5))));
        let B = A;
        if (J.tc !== null && t >= J.tc) { const k = smooth(clamp((t - J.tc) / .07)); A = lerp(A, 2.2 + Math.sin(t * 28) * .45, k); B = lerp(B, 2.2 - Math.sin(t * 28) * .45, k); }
        if (p.flail) { A += Math.sin(t * 30) * .3; B -= Math.sin(t * 30) * .3; }
        return [A, B];
      };
      if (ta < 0) {                                              // anticipation: fold the legs (arms swing back), then push
        const k = smooth(clamp(lt / (J.pre * .7))), push = smooth(clamp((lt - J.pre * .7) / (J.pre * .3)));
        f.feetW = PHYS.stand(st, st.x, st.y + sf); f.pose.crouch = .55 * k * (1 - push);
        f.pose.qL = f.pose.qR = -.7 * k * (1 - push); [f.pose.aL, f.pose.aR] = air(ta);
        f.headNod = .12 * k * (1 - push); f.squash = .02 * k * (1 - push) - .04 * push;
      } else if (ta < J.tAir) {                                  // airborne
        const a = ta / J.tAir, ht = J.height(ta), tk = smooth(clamp(ta / .12));
        f.dx = J.dx * a; f.dy = -ht;
        [f.pose.aL, f.pose.aR] = air(ta);
        f.pose.pL = .35 * tk; f.pose.pR = .2 * tk; f.pose.lL = f.pose.lR = .12 * tk;     // the legs tuck after take-off
        let sq = ta < .12 ? -.04 * (1 - ta / .12) : 0, sqC = 0;          // stretch on push-off
        if (J.tc !== null) {
          if (ta > J.tc - .1 && ta < J.tc) f.face = p.seeFace || 'shock';      // sees the ceiling coming
          if (ta >= J.tc) {
            const k = ta - J.tc;
            sqC = .16 * Math.exp(-k * 13) * Math.cos(k * 26);  // head-first squash, then it rings out (added, never overwritten)
            sq += sqC;
            f.face = p.hitFace || 'dizzy';
            f.headNod = -.25 * Math.exp(-k * 8);
          }
        }
        f.squash = sq; f.headNod = (f.headNod || 0) + lerp(-.25, .2, a);
        // the ceiling squash is anchored at the HEAD (the head is stopped, the body compresses up toward it): CP squashes
        // about the feet, so the feet rise by the same share of the height and the head top stays on the ceiling
        if (sqC) f.dy -= sqC * CP.metrics(st.id, st.s).totalH;
        if (p.flail) { f.pose.aL += Math.sin(lt * 30) * .3; f.pose.aR -= Math.sin(lt * 30) * .3; }
      } else {                                                   // land, absorb, settle
        const l = ta - J.tAir, lx = st.x + J.dx, ly = st.y - J.Hl;
        f.dx = J.dx; f.dy = -J.Hl;
        // the knees take the landing over ~2 frames (no one-frame hip drop), then recover
        f.feetW = PHYS.stand(st, lx, ly + sf); f.pose.crouch = .7 * (1 - Math.exp(-l * 30)) * Math.exp(-l * 6);
        f.squash = .05 * Math.sin(Math.min(1, l / .05) * Math.PI / 2) * Math.exp(-l * 12) * Math.cos(Math.max(0, l - .05) * 25);
        const [A0, B0] = air(J.tAir - 1e-4), lk = smooth(clamp(l / .12)), dn = .9 * Math.exp(-l * 7) + .07;
        f.pose.aL = lerp(A0, dn, lk); f.pose.aR = lerp(B0, dn, lk);
        f.pose.pL = .35 * (1 - lk); f.pose.pR = .2 * (1 - lk);
        if (J.tc !== null) f.face = p.hitFace || 'dizzy';
        f.headTilt = jiggle(l, 0, 3.2, .3) * .06;
      }
      return f;
    },
    end: (p, st) => { const J = PHYS.jumpPlan(p, st); return Object.assign({}, st, { x: st.x + J.dx, y: st.y - J.Hl }); },
  },
  // hop on ONE foot along support points { path, foot 'l'|'r', hop, h, surf(i, lt) -> y push of support i }
  //   the other knee is tucked; the body shifts its weight over the hopping foot; arms out for balance
  hop: {
    dur: (p, st) => PHYS.hopPlan(p, st).dur,
    pose(lt, p, st) {
      const H = PHYS.hopPlan(p, st), L = H.L, f = { pose: Object.assign({}, _P0), worldLR: true, events: [] };
      const sup = H.foot, free = sup === 'l' ? 'r' : 'l', sgn = sup === 'l' ? -1 : 1;
      const surf = i => p.surf ? p.surf(i, lt) : 0;
      let i = H.contacts.findIndex(([a, b]) => lt >= a && lt < b), P, airK = -1, from = 0;
      if (i < 0) { from = H.contacts.reduce((m, [a, b], j) => lt >= b ? j : m, 0); if (from >= H.pts.length - 1) i = H.pts.length - 1; }
      for (let j = 1; j < H.pts.length; j++) f.events.push([H.contacts[j][0], 'land', H.pts[j][0], H.pts[j][1]]);
      let settle = 0;
      if (i >= 0) {                                              // on a support: foot planted, body over it, knees absorb
        const [a, b] = H.contacts[i], k = clamp((lt - a) / Math.max(.01, b - a)), q = H.pts[i];
        P = [q[0], q[1] + surf(i)];
        const tuck = { x: P[0] - sgn * L.legW * .9, y: P[1] - L.legH * .42, plant: false };
        f.feetW = { [sup]: { x: P[0], y: P[1], plant: true }, [free]: tuck };
        f.dx = P[0] - sgn * L.legW * .18 - st.x; f.dy = P[1] - st.y;
        f.pose.crouch = .5 * Math.sin(Math.PI * Math.min(1, k * 1.15));
        if (i === 0) {
          // from a normal stance: the weight moves over the hopping foot and the other foot lifts into the tuck
          const w = smooth(clamp(k * 1.25)), home = { x: P[0] - sgn * L.legW, y: P[1] };
          f.feetW[free] = { x: lerp(home.x, tuck.x, w), y: lerp(home.y, tuck.y, w), plant: w <= 0 };
          f.dx = lerp(0, f.dx, w);
        }
        if (i === H.pts.length - 1 && lt >= b) {
          // settle: the free foot comes down beside the hopping foot, the body centres over the stance
          settle = smooth(clamp((lt - b) / ((p.settle ?? .35) * .75)));
          const home = { x: P[0] - sgn * L.legW, y: P[1] };
          f.feetW[free] = { x: lerp(tuck.x, home.x, settle), y: lerp(tuck.y, home.y, settle), plant: settle >= 1 };
          f.dx = lerp(f.dx, P[0] - sgn * L.legW / 2 - st.x, settle); f.pose.crouch = .18 * Math.sin(Math.PI * settle);
        }
        f.squash = 0;
      } else {                                                   // in the air between support `from` and `from + 1`
        const a = H.contacts[from][1], b = H.contacts[from + 1][0], u = clamp((lt - a) / Math.max(.01, b - a));
        const q0 = H.pts[from], q1 = H.pts[from + 1], y0 = q0[1] + surf(from), y1 = q1[1] + surf(from + 1);
        const x = lerp(q0[0], q1[0], u), y = lerp(y0, y1, u) - 4 * H.h * u * (1 - u);
        f.dx = x - sgn * L.legW * .18 - st.x; f.dy = y - st.y;
        f.feetW = { [sup]: { x, y: y + 6 * U, plant: false }, [free]: { x: x - sgn * L.legW * .9, y: y - L.legH * .42, plant: false } };
        f.pose.hipDrop = PHYS.dropFor(L, L.legW * .32); airK = u;
      }
      const arms = smooth(clamp(lt / .22)) * (1 - settle);       // arms rise out for balance, come down on the settle
      f.pose.aL = lerp(.22, 1.0 + Math.sin(lt * 9) * .18, arms); f.pose.aR = lerp(.22, 1.0 - Math.sin(lt * 9) * .18, arms);
      f.lean = (-sgn * .06 + Math.sin(lt * 7) * .035) * arms;
      if (airK >= 0) f.headNod = -.1 * Math.sin(Math.PI * airK);
      return f;
    },
    // v10.2: the end state stands where the last support IS at the end (a sinking cushion included), so the next clip
    // starts from the body's real position (T5: a 34 px root pop when the leap started from the unsunk height)
    end: (p, st) => { const H = PHYS.hopPlan(p, st), n = H.pts.length - 1, q = H.pts[n], sgn = H.foot === 'l' ? -1 : 1; return Object.assign({}, st, { x: q[0] - sgn * H.L.legW / 2, y: q[1] + (p.surf ? p.surf(n, H.dur) : 0) }); },
  },
  // teeter { at: [x, y] where the OUTER foot stands on the edge, out: +1 | -1 (world side of the drop), dur,
  //          recover (s), foot (the outer foot, default the one on the drop side), lookBack, face, endFace }
  //   Starts from a normal stance (the outer foot on the edge, so a landing hands over without a pop). Momentum
  //   carries the hips out over the drop, the weight goes onto the outer foot and the inner foot leaves the floor,
  //   arms windmill out of phase, he looks down at the drop; he wins the balance back, the inner foot comes down
  //   further in, and the body settles over the stance. The outer foot never moves (it is planted on the edge).
  teeter: {
    dur: p => p.dur ?? 1.6,
    pose(lt, p, st, d) {
      const L = PHYS.legs(st), LW = L.legW, out = p.out ?? 1, sup = p.foot || (out > 0 ? 'r' : 'l'), free = sup === 'l' ? 'r' : 'l';
      const at = p.at || [st.x + out * LW / 2, st.y], rec = p.recover ?? .55, tR = Math.max(.3, d - rec);
      const f = { pose: Object.assign({}, _P0), worldLR: true, events: [[tR + rec * .55, 'step', at[0] - out * LW, at[1]]] };
      const grow = smooth(clamp(lt / .2)), sway = Math.sin(lt * 9.5) * Math.exp(-lt * (p.decay ?? 1.6));
      const s2 = smooth(clamp((lt - tR) / (rec * .75))), keep = 1 - s2;
      const hang = LW * (.42 * grow + .2 * sway) * keep;             // how far the hips are out past the stance centre
      const up = clamp(hang / (.3 * LW)) * keep, fx = at[0] - out * LW;     // the inner foot lifts and comes back to its own spot
      const lift = L.legH * (.34 * up + .08 * Math.max(0, sway) * up);
      f.feetW = { [sup]: { x: at[0], y: at[1], plant: true }, [free]: { x: fx + out * LW * .25 * up, y: at[1] - lift, plant: up < .004 } };
      f.dx = at[0] - out * LW / 2 + out * hang - st.x; f.dy = at[1] - st.y;
      const w = lt * 16, wa = keep * grow;
      f.pose.aL = lerp(.07, 1.55 + Math.sin(w) * .95, wa); f.pose.aR = lerp(.07, 1.55 + Math.sin(w + 2.2) * .95, wa);
      f.pose.qL = Math.cos(w) * .45 * wa; f.pose.qR = -Math.cos(w + 2.2) * .45 * wa;
      f.lean = out * (.16 * grow + .2 * sway) * keep - out * .04 * Math.sin(Math.PI * s2);
      f.headTilt = -f.lean * .6; f.squash = .025 * Math.sin(Math.PI * s2);
      const drop = [at[0] + out * LW * 2, at[1] + L.legH * 1.6];
      f.looks = [[0, drop], [tR + rec * .6, p.lookBack || null]];
      f.face = lt < tR + rec * .45 ? (p.face || 'panic') : (p.endFace || 'relieved');
      return f;
    },
    end: (p, st) => { const L = PHYS.legs(st), out = p.out ?? 1, at = p.at || [st.x + out * L.legW / 2, st.y]; return Object.assign({}, st, { x: at[0] - out * L.legW / 2, y: at[1] }); },
  },
  // pickup { target: [x, y] the grip point (world), at: contact (.5), hand 'R'|'L' (world side), lift: [x, y] where
  //          the hand brings it (default: in front of the chest, a little toward the camera), examine: true }
  //   look at it -> lean and fold the legs -> free arm counter-balances -> the hand arrives ON the grip point at `at`
  //   (ease-in, it slows into the contact) -> 3 frames of grip -> rise -> bring it up and look at it.
  pickup: {
    dur: p => p.dur ?? Infinity,
    pose(lt, p, st) {
      const at = p.at ?? .5, T = p.target || [st.x + st.s * .6, st.y - st.s * .3], side = (p.hand || 'R') === 'R' ? 1 : -1, key = side > 0 ? 'R' : 'L', oth = side > 0 ? 'L' : 'R';
      const f = { pose: Object.assign({}, _P0), worldLR: true, events: [[at, 'contact', T[0], T[1]]] };
      const grip = at + 3 / FPS, up = clamp((lt - grip) / .32);
      const k = smooth(clamp((lt - .12) / (at - .12)));         // approach 0..1, eases into the contact
      const rise = smooth(up), dip = k * (1 - rise);
      const L = PHYS.legs(st), lowK = clamp((st.y - T[1]) / (L.legH * 1.25));   // the lower the object, the deeper the fold
      const crouch = (p.crouch ?? clamp(1.25 - lowK * .9, 0, 1)) * dip;
      const lean = side * (p.lean ?? (.1 + .22 * clamp(1 - lowK))) * dip;
      f.feetW = PHYS.stand(st); f.pose.crouch = crouch; f.lean = lean;
      const drop = PHYS.dropFor(L, Math.sin(lean) * L.legH * .15, crouch);
      const hold = p.lift || [st.x + side * st.s * .42, st.y - L.legH - L.g.tH * .72];
      const goal = lt < grip ? T : [lerp(T[0], hold[0], rise), lerp(T[1], hold[1], rise) - Math.sin(Math.PI * rise) * st.s * .08];
      const rest = [st.x + side * (L.g.px + L.g.armW), st.y - L.legH - L.g.tH + L.g.armL * .95];
      const aim = lt < grip ? [lerp(rest[0], goal[0], k), lerp(rest[1], goal[1], k)] : goal;
      const B = PHYS.toBody(st, aim, [st.x, st.y], lean, drop, 1);
      const r = PHYS.reach(st, side, B);
      f.pose['a' + key] = r.a; f.pose['s' + key] = r.s; f.pose['q' + key] = .9 * rise;
      f.pose.front = rise > .25;
      f.pose['a' + oth] = .25 + .45 * dip;                       // counter-balance
      f.looks = [[0, T], [grip + .1, p.examine === false ? null : hold]]; if (p.thenLook) f.looks.push(p.thenLook);
      if (lt > grip) f.headNod = .1 * smooth(clamp((lt - grip - .1) / .25));
      return f;
    },
    end: (p, st) => st,
  },
  // toss { target: [x, y] where it should go, at: release (.36), hand 'R'|'L' (world) }: look at the target, wind up
  //   away from it, swing across toward it (the torso turns into the throw), release, follow through, recover
  toss: {
    dur: p => p.dur ?? .95,
    pose(lt, p, st) {
      const at = p.at ?? .36, side = (p.hand || 'R') === 'R' ? 1 : -1, key = side > 0 ? 'R' : 'L';
      const tx = (p.target || [st.x - 400 * U, st.y])[0], toward = Math.sign(tx - st.x) || -side;    // world side of the target
      const f = { pose: Object.assign({}, _P0), worldLR: true, events: [[at, 'release', 0, 0]], feetW: PHYS.stand(st) };
      const w = smooth(clamp((lt - .04) / (at * .55))), sw = clamp((lt - at * .55) / (at * .45)), sk = sw * sw, ft = smooth(clamp((lt - at) / .22)), rec = smooth(clamp((lt - at - .25) / .3));
      // the arm on the throwing side: out and back (wind-up) -> sweeps across toward the target -> follows through
      const wound = side === toward ? .35 : 1.5, across = side === toward ? 1.65 : -.55, follow = side === toward ? 1.95 : -.9;
      const A = lerp(lerp(lerp(.6, wound, w), across, sk), follow, ft);
      f.pose['a' + key] = lerp(A, .07, rec);
      f.pose['q' + key] = lerp(lerp(lerp(.9, -.6, w), 1.2, sk), .7, ft) * (1 - rec);
      f.pose.front = sk > .3 && side !== toward && rec < .5;
      f.lean = lerp(lerp(-toward * .1 * w, toward * .14, sk), 0, rec); f.squash = .03 * sk * (1 - ft);
      f.looks = [[0, p.target], [at + .5, p.after || p.target]];
      return f;
    },
    end: (p, st) => st,
  },
  // lift { grips: [[xL, yL], [xR, yR]] world handle points, at: contact (.55), heavy: 0..1, hold: [x, y] carry point }
  //   look down -> fold and reach both hands -> contact -> strain (it resists) -> it comes up slowly -> the weight
  //   pulls him back a step -> he catches it -> settles with the load
  lift: {
    dur: p => p.dur ?? Infinity,
    pose(lt, p, st) {
      const L = PHYS.legs(st), at = p.at ?? .55, heavy = p.heavy ?? 1, strain = .38 * heavy, upT = .5 + .35 * heavy;
      const G = p.grips || [[st.x - L.g.px - L.g.armW / 2, st.y - L.legH * .9], [st.x + L.g.px + L.g.armW / 2, st.y - L.legH * .9]];
      const f = { pose: Object.assign({}, _P0), worldLR: true, events: [[at, 'contact', (G[0][0] + G[1][0]) / 2, (G[0][1] + G[1][1]) / 2]] };
      const k = smooth(clamp((lt - .12) / (at - .12))), t1 = at + strain, rise = smooth(clamp((lt - t1) / upT)), tB = t1 + upT;
      // the weight pulls him: ONE step of the foot on the stepDir side (it lifts, moves out, plants); the other foot
      // never moves; the hips travel to the middle of the new, wider stance
      const sd = p.stepDir ?? -1, sK = smooth(clamp((lt - tB + .2) / .32)), reachX = sd * L.legW * .55 * heavy;
      const lowK = clamp((st.y - (G[0][1] + G[1][1]) / 2) / (L.legH * 1.25));
      const crouch = clamp(1.25 - lowK * .9, 0, 1) * (lt < t1 ? k : 1 - rise * .9);
      f.feetW = PHYS.stand(st);
      const sf = sd < 0 ? 'l' : 'r';
      f.feetW[sf] = { x: f.feetW[sf].x + reachX * sK, y: st.y - Math.sin(Math.PI * sK) * L.legH * .12, plant: sK <= 0 || sK >= 1 };
      const stagger = Math.sin(Math.PI * sK);
      f.pose.crouch = crouch + .12 * stagger; f.dx = reachX * sK * .5;
      const shake = lt > at && lt < t1 + upT * .6 ? Math.sin(lt * 52) * .025 * heavy : 0;
      f.lean = shake + sd * .1 * stagger; f.squash = 0;
      const drop = PHYS.dropFor(L, 0, crouch);
      // Respect the visible hand's minimum length during a two-handed lift.
      const request=p.hold || [st.x, st.y-L.legH-L.g.tH*.45];
      const carry=[request[0],Math.max(request[1],st.y+CP.shoulder(L.g,1).y+L.g.handH*1.18)];
      const mid = [(G[0][0] + G[1][0]) / 2, (G[0][1] + G[1][1]) / 2], half = (G[1][0] - G[0][0]) / 2;
      const lift = [lerp(mid[0], carry[0], rise) + f.dx, lerp(mid[1], carry[1], rise) + (lt < t1 && lt > at ? Math.sin(lt * 40) * 2 * U * heavy : 0)];
      for (const [side, key, gp] of [[-1, 'L', G[0]], [1, 'R', G[1]]]) {
        const rest = [st.x + side * (L.g.px + L.g.armW), st.y - L.legH - L.g.tH + L.g.armL * .95];
        const tgt = lt < at ? [lerp(rest[0], gp[0], k), lerp(rest[1], gp[1], k)] : [lift[0] + side * half, lift[1] + (gp[1] - mid[1])];
        const B = PHYS.toBody(st, tgt, [st.x + f.dx, st.y], f.lean, drop, 1), r = PHYS.reach(st, side, B);
        // CP.armHand measures the grip at .90 of the drawn limb, including the hand.
        const sh=CP.shoulder(L.g,side);
        f.pose['a' + key]=r.a;
        f.pose['s' + key]=clamp(Math.hypot(B[0]-sh.x,B[1]-sh.y)/(.90*L.g.armL),.35,1.1);
        f.pose['q' + key]=0;
      }
      f.pose.front = rise > .45;
      f.looks = [[0, mid], [t1 + upT * .7, p.after || null]];
      f.face = lt < at ? (p.faceStart || 'determined') : lt < t1 + upT * .7 ? (p.strainFace || 'yell') : (p.endFace || 'overconfident');
      return f;
    },
    end: (p, st) => Object.assign({}, st, { x: st.x + (p.stepDir ?? -1) * PHYS.legs(st).legW * .55 * (p.heavy ?? 1) * .5 }),
  },
  // slip { on: [x, y] the loose object (world), foot 'l'|'r', dir: world direction it shoots, dist }:
  //   the foot steps ONTO the object (step .2 s, skipped when `on` is not given), the object rolls and the foot goes
  //   with it (a deliberate slide, flagged slip), the other foot leaves the ground, arms fly up, the body tips back,
  //   he catches himself in a wide stance. PHYS.slipObject(p, st, lt) gives the object's path (same numbers).
  slip: {
    dur: p => p.dur ?? (p.on ? 1.2 : 1.0),
    pose(lt, p, st) {
      const L = PHYS.legs(st), sf = p.foot || 'r', of = sf === 'r' ? 'l' : 'r', dir = p.dir ?? 1, dist = p.dist ?? L.legW * 1.6;
      const s0 = (sf === 'r' ? 1 : -1) * L.legW / 2, base = PHYS.stand(st), pre = p.on ? .2 : 0, u = lt - pre;
      const onX = p.on ? p.on[0] : st.x + s0;
      const k = smooth(clamp((u - .02) / .22)), cat = smooth(clamp((u - .42) / .3)), rec = smooth(clamp((u - .72) / .25));
      // the catch: the other foot plants a little out, so the stance stays inside what the rigid legs reach (~2.9 leg widths)
      const catchX = st.x - s0 * 1.05 + dir * dist * .45;
      const sx = onX + dir * dist * k, f = { pose: Object.assign({}, _P0), worldLR: true, events: [[pre, 'step', onX, st.y], [pre + .02, 'slip', onX, st.y], [pre + .72, 'step', catchX, st.y]] };
      if (u < 0) {                                               // the step onto the object (he has not noticed it)
        const q = smooth(clamp(lt / pre));
        f.feetW = { [sf]: { x: lerp(st.x + s0, onX, q), y: st.y - Math.sin(Math.PI * q) * L.legH * .14 - (p.onH || 0) * q, plant: q >= 1 }, [of]: Object.assign({}, base[of]) };
        f.dx = (onX - (st.x + s0)) * .5 * q; f.pose.aL = f.pose.aR = .1;
        f.looks = [[0, p.lookAt || 'cam']];
        return f;
      }
      const ofU = clamp((u - .04) / .68), ofY = st.y - Math.sin(Math.PI * ofU) * L.legH * .3;     // the other foot: up, then down on the catch
      f.feetW = { [sf]: { x: sx, y: st.y - (u < .26 ? (p.onH || 0) : (p.onH || 0) * Math.exp(-(u - .26) * 20)), plant: true, slip: u > .02 && u < .32 }, [of]: { x: lerp(base[of].x, catchX, cat), y: ofY, plant: u < .04 || u >= .72 } };
      const mid0 = st.x + (onX - (st.x + s0)) * .5;
      f.dx = lerp(mid0, (sx + catchX) / 2, Math.max(k * .4, cat)) - st.x;
      // v10.2: while the other foot is in the air the body is carried with the sliding foot: the hip never gets
      // further from the one support than the rigid leg reaches (v10.1 left that leg 2.1 px short of the floor)
      // (it lets go of that limit as the catch foot comes down and takes weight: the hip moves to the new stance middle)
      { const lim = L.legH * .8 - L.legW * .5, rx = st.x + f.dx; if (Math.abs(sx - rx) > lim) { const cx = sx - Math.sign(sx - rx) * lim - st.x; f.dx = lerp(cx, f.dx, cat); } }
      const fly = Math.sin(Math.PI * clamp((u + .02) / .6));
      f.pose.aL = .07 + 2.3 * fly * (1 - rec); f.pose.aR = .07 + 2.0 * fly * (1 - rec); f.pose.qL = .4 * fly; f.pose.qR = -.3 * fly;
      f.lean = -dir * .2 * fly * (1 - rec); f.headNod = -.22 * fly;
      f.face = u < .02 ? undefined : u < .7 ? 'panic' : (p.endFace || 'nervous'); f.faceAt = pre + .02;
      f.looks = [[0, p.lookAt || 'cam'], [pre + .1, [onX + dir * dist * .6, st.y]], [pre + .75, p.after || null]];
      return f;
    },
    end: (p, st) => { const L = PHYS.legs(st), sf = p.foot || 'r', s0 = (sf === 'r' ? 1 : -1) * L.legW / 2, dir = p.dir ?? 1, dist = p.dist ?? L.legW * 1.6, onX = p.on ? p.on[0] : st.x + s0; return Object.assign({}, st, { x: (onX + dir * dist + st.x - s0 * 1.05 + dir * dist * .45) / 2 }); },
  },
  // explain: palms open toward the listener, a small step back on the far foot, hands shake a little
  explain: {
    dur: () => Infinity,
    pose(lt, p, st) {
      const L = PHYS.legs(st), k = backOut(clamp(lt / .22), 1.6), sh = Math.sin(lt * 31) * .05, back = -(p.dir ?? 1), stp = smooth(clamp((lt - .05) / .25));
      const sx = L.legW * .45 * stp, f = { pose: Object.assign({}, _P0, { aL: .85 * k + sh, aR: .85 * k - sh, qL: .55 * k, qR: .55 * k, front: true }), worldLR: true };
      const ft = back > 0 ? 'r' : 'l';
      f.feetW = PHYS.stand(st); f.feetW[ft] = { x: f.feetW[ft].x + back * sx, y: st.y - Math.sin(Math.PI * stp) * L.legH * .12, plant: stp >= 1 || stp <= 0 };
      f.dx = back * sx * .5; f.squash = .02 * k; f.headTilt = .08 * k; f.lean = -back * .03 * k;
      return f;
    },
    end: (p, st) => Object.assign({}, st, { x: st.x - (p.dir ?? 1) * PHYS.legs(st).legW * .225 }),
  },
  // scratch: Pip's nervous tell, the hand rubbing the SIDE of his hair (never over the eye), head tipped into it
  scratch: {
    dur: () => Infinity, blend: .3,
    pose(lt, p, st) {
      const [hx, hy] = _head(st), u = st.g ? st.g.u : st.s, k = smooth(clamp(lt / .24)), j = Math.sin(lt * 20) * u * .035;
      const side = (p.hand || 'R') === 'R' ? 1 : -1;
      // the hand rubs the side of the HAIR, above eye level and outside the face (it never crosses the eye)
      const P = _reach2(st, side < 0 ? [hx - u * .74 + j, hy - u * .28] : null, side > 0 ? [hx + u * .74 + j, hy - u * .28] : null, { front: false, overHead: false });
      return { pose: P, worldLR: true, headTilt: side * .1 * k, squash: .015 };
    },
    end: (p, st) => st,
  },
  // lookAround: suspicious scan; the eyes snap first, the head follows (gaze timing), shoulders hunch a little
  lookAround: {
    dur: p => p.dur ?? 1.1,
    pose(lt, p, st) {
      const sp = st.s * 6, y = st.y - st.s * 2.3, m = p.marks || [[0, -1], [.34, 1], [.72, 0]];
      return { pose: Object.assign({}, _P0, { aL: .05, aR: .05 }), worldLR: true, looks: m.map(([t, v]) => [t, v === 0 ? null : [st.x + v * sp, y]]), squash: .035, lean: 0 };
    },
    end: (p, st) => st,
  },
  // doubleTake { target, at: the snap-back (.5), face }: glance at it, look away (it has not registered), snap back
  //   with a recoil; the new face holds (it is the actor's face from then on)
  doubleTake: {
    dur: p => p.dur ?? 1.0,
    pose(lt, p, st) {
      const T = p.target || [st.x + st.s * 3, st.y - st.s * 2], at = p.at ?? .5, away = [st.x - (T[0] - st.x), T[1] - st.s * .5];
      const rec = lt > at ? Math.exp(-(lt - at) * 7) * Math.sin((lt - at) * 18) : 0, r = Math.max(0, rec);
      return { pose: Object.assign({}, _P0, { aL: .2 + .55 * r, aR: .2 + .55 * r }), worldLR: true, looks: [[0, T], [.2, away], [at, T]], headNod: -.25 * r, squash: -.05 * r, lean: -Math.sign(T[0] - st.x) * .09 * r, face: lt >= at ? (p.face || 'shock') : undefined, faceAt: at };
    },
    end: (p, st) => st,
  },
});

// travel: walk / run, sharing the gait planner
PHYS.travel = function (lt, p, st, d, kind) {
  const to = Array.isArray(p.to) ? p.to : [p.to ?? st.x, st.y];
  const SW = (PHYS.WALKSTYLE && PHYS.WALKSTYLE[p.style]) || {};
  const G = PHYS.gait(st, to, d, { kind, stride: p.stride ?? (SW.stride ? (kind === 'run' ? .74 : .5) * SW.stride : undefined), lift: p.lift ?? SW.lift, contact: p.contact }), Pr = _persona(st.id), t = Math.min(lt, d);
  const x = G.H(t), y = G.Y(t), fl = G.foot('l', t, y), fr = G.foot('r', t, y);
  const f = { pose: Object.assign({}, _P0), worldLR: true, events: G.events.map(e => [e[0], 'step', e[2], y]), dir: G.dir };
  f.dx = x - st.x; f.dy = y - st.y; f.feetW = { l: fl, r: fr };
  const v = G.V(t) / Math.max(1e-6, G.vmax);
  // swing phase of each foot (0 when planted) drives the opposite arm; arms reach out sideways, a little forward
  const sL = fl.plant ? 0 : Math.sin(Math.PI * fl.u), sR = fr.plant ? 0 : Math.sin(Math.PI * fr.u), amp = Pr.swing * (G.run ? 1.7 : 1.25);
  if (G.run) {
    // v10.2: a run swings each foot in ~6 frames, so the arm pump follows the swing averaged over +-2 frames (the raw
    // swing holds at 0 while a foot is planted: the hand stopped and jumped 45 px in one frame at the first landing)
    const swAvg = k => { let s = 0; for (const dt of [-.067, -.033, 0, .033, .067]) { const q = G.foot(k, clamp(t + dt, 0, d), y); s += q.plant ? 0 : Math.sin(Math.PI * q.u); } return s / 5; };
    const aSL = swAvg('l'), aSR = swAvg('r');
    f.pose.aL = .14 + .25 * aSR; f.pose.aR = .14 + .25 * aSL;
    f.pose.qL = (aSR - aSL) * 1.05 * Math.min(1, v * 1.4); f.pose.qR = (aSL - aSR) * 1.05 * Math.min(1, v * 1.4);
    if (!fl.plant && !fr.plant) {
      let a = 0, b = 0; for (const sw of G.sw) { if (sw[1] <= t && sw[2] > t) a = Math.max(a, sw[1]); } for (const sw of G.sw) if (sw[2] > t && (b === 0 || sw[2] < b)) b = sw[2]; const u = clamp((t - a) / Math.max(.01, b - a));
      // v10.2: the flight drop runs from the drop the legs had at the push-off to the one they take at the landing
      // (one constant drop for the whole run made the upper body jump ~25-35 px at each contact while accelerating)
      const dAt = tt => { const yy = G.Y(tt), xx = G.H(tt); let m = 0; for (const k of ['l', 'r']) { const ft = G.foot(k, tt, yy); if (ft.plant) m = Math.max(m, PHYS.dropFor(G.L, Math.abs(xx + (k === 'l' ? -1 : 1) * G.L.legW / 2 - ft.x))); } return m; };
      f.pose.hipDrop = lerp(dAt(a - 1e-3), dAt(b + 1e-3), smooth(u));
      f.dy -= 4 * G.L.legH * .07 * u * (1 - u);
    }
  } else {
    f.pose.aL = .07 + amp * .55 * sR; f.pose.aR = .07 + amp * .55 * sL;
    f.pose.qL = .25 * sR; f.pose.qR = .25 * sL;
  }
  // weight over the support foot: the body rolls toward it, the head counter-tilts to stay level
  // v10.2: the roll follows the swing (full by a third of the swing, zero at each hand-off) instead of switching
  // between -k, 0 and +k in one frame: the step moved a raised hand 20-45 px in one frame (T4 run, 16:9)
  const sat = s => Math.min(1, s * 1.8);
  // a run swings each foot in ~6 frames: there the roll is a plain sine and small (.015), or the body wobbles
  const roll = (G.run ? (sL - sR) * .015 : (sat(sL) - sat(sR)) * .055) * (Pr.bob ?? 1);
  const brake = t > G.Dt - G.T && t < G.dur ? Math.sin(Math.PI * clamp((t - (G.Dt - G.T)) / (G.T * 1.6))) : 0;
  f.lean = roll + G.dir * (G.run ? .13 * v - .1 * brake : .02 * v) + Pr.lean * .5;
  f.headTilt = -roll * .6; f.headTurn = (p.turnHead ?? .3) * G.dir * Math.min(1, v * 1.5 + .2);
  f.squash = 0;
  if (PHYS.styleWalk && p.style) PHYS.styleWalk(f, SW, G, t, st, to, fl, fr);
  // The final closing step lasts less than four frames on some excited walks.
  // Absorb the last swing through the shoulder before the toss, including depth.
  if (!G.run && (p.style==='excited' || p.carryHand)) {
    const coast=smooth(clamp((G.dur-t)/Math.min(.28,G.dur*.4)));
    for (const side of ['L','R']){
      const weight=coast*(side===p.carryHand ? .32 : 1);
      f.pose['a'+side]=lerp(.07,f.pose['a'+side],weight);
      f.pose['q'+side]*=weight;
    }
    f.lean*=coast; f.headTilt*=coast;
  }
  return f;
};

// the loose object of a slip clip (world): rests at p.on, rides under the foot during the slide, then rolls on and
// slows down. lt = clip time. Returns { x, y, v, rot } (rot: wheel / ball turn for a radius r)
PHYS.slipObject = function (p, st, lt, r = 20 * U) {
  const L = PHYS.legs(st), dir = p.dir ?? 1, dist = p.dist ?? L.legW * 1.6, pre = p.on ? .2 : 0, u = lt - pre, x0 = p.on[0];
  const k = smooth(clamp((u - .02) / .22)), v1 = dir * dist * 1.5 / .22 * .9;
  let x = x0 + dir * dist * k;
  if (u > .24) { const tt = u - .24, kk = 2.2; x = x0 + dir * dist + v1 * (1 - Math.exp(-kk * tt)) / kk; }
  return { x, y: p.on[1], rot: (x - x0) / r };
};
// feet persist across clips: a standing clip starts with the feet where the previous clip left them (world) and
// steps them back to the neutral stance one at a time (the farther foot first, .24 s each, a small lift), so a
// stance never snaps at a clip boundary. t = time into the standing clip.
PHYS.settle = function (from, to, t, st) {
  const L = PHYS.legs(st), out = {};
  const off = k => Math.hypot(from[k].x - to[k].x, from[k].y - to[k].y);
  const need = ['l', 'r'].filter(k => from[k] && (off(k) > L.legW * .04 || !from[k].plant)).sort((a, b) => off(b) - off(a));
  for (const k of ['l', 'r']) out[k] = from[k] ? { x: from[k].x, y: from[k].y, plant: !!from[k].plant } : Object.assign({}, to[k]);
  need.forEach((k, i) => {
    const t0 = .1 + i * .24, u = smooth(clamp((t - t0) / .24));
    out[k] = { x: lerp(from[k].x, to[k].x, u), y: lerp(from[k].y, to[k].y, u) - Math.sin(Math.PI * u) * L.legH * .1, plant: u <= 0 ? !!from[k].plant : u >= 1 };
  });
  return out;
};
// a soft support (pillow, mattress) pushed down by a hop / jump: depth over time for support i of a hop plan.
// Fast squash on landing, held while loaded, springs back (a little overshoot) after take-off. lt = clip time.
PHYS.hopSink = function (H, i, lt, depth, stay = i === H.contacts.length - 1) {
  const c = H.contacts[i]; if (!c) return 0;
  const [a, b] = c;
  if (lt < a) return 0;
  if (lt < b || stay) return depth * (1 - Math.exp(-(lt - a) * 30)) * (1 + .15 * Math.exp(-(lt - a) * 12) * Math.sin((lt - a) * 40));
  const l = lt - b; return depth * Math.exp(-l * 9) * Math.cos(l * 22);
};
// the actor's clip state at shot time t: { st (the start state of the clip running at t), entry, local }
ACT.stateAt = function (spec, t) {
  const acts = spec.do.slice().sort((a, b) => a[0] - b[0]);
  let st = { id: spec.id, x: spec.x, y: spec.y, s: spec.s, dir: spec.flip ? -1 : 1, seed: spec.seed, g: spec.id === 'button' ? null : CP.metrics(spec.id, spec.s) };
  let entry = null;
  for (let i = 0; i < acts.length; i++) {
    const [t0, name, p = {}] = acts[i]; if (t0 > t) break;
    const clip = ACT.CLIPS[name], nat = clip.dur(p, st), next = acts[i + 1] ? acts[i + 1][0] : Infinity, d = Math.min(nat, next - t0);
    entry = { st, a: acts[i], local: t - t0 };
    if (next <= t || (isFinite(nat) && t - t0 >= nat)) st = clip.end(p, st, d);
  }
  return entry || { st, a: null, local: t };
};
// ---------- actor event timeline (pure): every clip's events in actor-local time ----------
// ACT.timeline(spec) -> [[t, kind, x, y, clipName], ...]  used for sound cues, environment response and QA
ACT.timeline = function (spec) {
  const acts = spec.do.slice().sort((a, b) => a[0] - b[0]), out = [];
  let st = { id: spec.id, x: spec.x, y: spec.y, s: spec.s, dir: spec.flip ? -1 : 1, seed: spec.seed, g: spec.id === 'button' ? null : CP.metrics(spec.id, spec.s) };
  for (let i = 0; i < acts.length; i++) {
    const [t0, name, p = {}] = acts[i], clip = ACT.CLIPS[name]; if (!clip) continue;
    const nat = clip.dur(p, st), next = acts[i + 1] ? acts[i + 1][0] : Infinity, d = Math.min(nat, next - t0);
    const probe = isFinite(d) ? d - 1e-4 : 30;
    const f = clip.pose(Math.min(probe, isFinite(nat) ? nat - 1e-4 : probe), p, st, isFinite(d) ? d : nat);
    for (const e of (f.events || [])) if (e[0] <= d + 1e-6) out.push([t0 + e[0], e[1], e[2], e[3], name]);
    if (isFinite(d)) st = clip.end(p, st, d);
  }
  return out.sort((a, b) => a[0] - b[0]);
};
// the do-list entry of a clip (for props: grab: { by, clip } reads the contact time from here)
ACT.clipStart = function (spec, name, n = 1) { let c = 0; for (const a of spec.do.slice().sort((x, y) => x[0] - y[0])) if (a[1] === name && ++c === n) return a; return null; };
