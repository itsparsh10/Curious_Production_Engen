// =====================================================================================
//  Character engine: actors, motion clips, lip sync, blinks, eye tracking, personality,
//  secondary motion. Sits on top of CP.draw (cast.js), which has the articulated rig:
//  shoulders/elbows/wrists (aL aR eL eR wL wR), hips/knees (lL lR kL kR), lean, squash,
//  headTurn (3/4), headTilt, headNod, look, blink, mouth (viseme), hold (prop in hand).
//
//  Reference behaviour (study notes S1-S8, L1-L6): bodies face the camera, even when walking
//  sideways; limbs swing as rigid blocks from shoulder and hip; walk steps .25-.4 s with a sideways
//  leg kick, opposite arm swing and a small bob; mouths swap 8-12 shapes per second while a character
//  talks; blinks are 2-3 frames; brows and eyes carry the acting. v7 (.work/v7/motion strips): on
//  emotion beats the whole body rolls ~7 deg and the head ~14 deg; every sentence snaps to a new held
//  gesture / tilt; shock sends the hands to the face; idles shift weight. See "acting layers" below.
//  We keep that grammar and add soft elbows/knees, anticipation, landing squash and settle.
//
//  Use in a shot:
//    const pip = ACT.make('pip', { x: 300, y: FLOOR, face: 'grin', look: 'mina',
//                 do: [[0, 'idle'], [.4, 'walk', { to: 620 }], [1.5, 'jump', { h: 180 }], [2.3, 'talk']] });
//    const a = ACT.draw(ctx, pip, lt, t, { others: { mina } });   // returns the anchor
//    cam = CAM.frame(a, 'MCU');
// =====================================================================================
var ACT = window.ACT = window.ACT || {};
// 'rigid' = the reference style (default): limbs swing only from shoulder and hip, a hand reaches the face
// by lifting the whole arm and foreshortening it. 'soft' adds elbows and knees (bent IK reaches, running knees).
ACT.STYLE = (typeof EP !== 'undefined' && EP.motion) || 'rigid';

// ---------- personality: how each cast member moves ----------
ACT.PERSONA = {
  pip:    { step: .28, swing: .46, bob: 1.25, lean: 0,    idle: 'bouncy',  tilt: .06 },
  mina:   { step: .24, swing: .36, bob: 1.1,  lean: 0,    idle: 'sway',    tilt: .12, react: .3 },
  bean:   { step: .2,  swing: .5,  bob: 1.4,  lean: 0,    idle: 'wobble',  tilt: .1 },
  mom:    { step: .33, swing: .34, bob: .8,   lean: 0,    idle: 'hips',    tilt: .05, react: .18 },
  dad:    { step: .36, swing: .42, bob: .9,   lean: -.03, idle: 'proud',   tilt: .04 },
  nana:   { step: .44, swing: .24, bob: .5,   lean: .05,  idle: 'slow',    tilt: .04 },
  pops:   { step: .42, swing: .26, bob: .5,   lean: .04,  idle: 'slow',    tilt: .03 },
  leo:    { step: .3,  swing: .55, bob: .9,   lean: -.04, idle: 'cool',    tilt: .05 },
  bloom:  { step: .34, swing: .3,  bob: .7,   lean: 0,    idle: 'prim',    tilt: .04 },
  zoe:    { step: .26, swing: .5,  bob: 1.3,  lean: 0,    idle: 'bouncy',  tilt: .07 },
  hollow: { step: .4,  swing: .12, bob: .2,   lean: 0,    idle: 'still',   tilt: 0 },
  noob:   { step: .3,  swing: .7,  bob: 1,    lean: 0,    idle: 'stiff',   tilt: 0 },
};
const _persona = id => ACT.PERSONA[id] || ACT.PERSONA.pip;

// ---------- anchors (for camera framing, FX, UI) ----------
// ACT.anchor(id, x, y, s) -> { x, y (feet), headX, headY, headW, height }
ACT.anchor = function (id, x, y, s = S0) {
  if (id === 'button') return { x, y, headX: x, headY: y - s * 1.12, headW: s * .9, height: s * 1.68 };
  const m = CP.metrics(id, s);
  return { x, y, headX: x, headY: y - m.headCenterOffset, headW: m.u, height: m.totalH };
};

// ---------- inverse kinematics: put a hand on a point ----------
// ACT.ik(g, side, tx, ty, out = 1) -> { a, e } in the cast's pose convention (side -1 = left arm).
// g = CP.metrics(id, s); (tx, ty) in actor-local px (feet at 0, 0, y up is negative).
// out = 1 keeps the elbow out to the side (the readable cartoon choice), -1 tucks it in.
ACT.ik = function (g, side, tx, ty, out = 1) {
  const h = g.armL, A = h * .5, B = h * .5 * .9;
  const { x: sx, y: sy } = CP.shoulder(g, side);
  let dx = tx - sx, dy = ty - sy, d = Math.hypot(dx, dy);
  const dmax = A + B - 1e-3, dmin = Math.abs(A - B) + 1e-3;
  if (d > dmax) { dx *= dmax / d; dy *= dmax / d; d = dmax; } else if (d < dmin) { dx *= dmin / d; dy *= dmin / d; d = dmin; }
  const th = Math.atan2(-dx, dy), al = Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), -1, 1));
  let best = null;
  for (const sg of [1, -1]) {
    const t1 = th + sg * al, ex = sx - Math.sin(t1) * A, ey = sy + Math.cos(t1) * A;
    const t2 = Math.atan2(-(sx + dx - ex), sy + dy - ey);
    const score = side * ex * out;
    if (!best || score > best.score) best = { score, t1, e: wrapA(t2 - t1) };
  }
  return side < 0 ? { a: best.t1, e: best.e } : { a: -best.t1, e: -best.e };
};
// pose with hands on two local targets: ACT.reach2(st, [lx, ly] | null, [rx, ry] | null, base)
function _rigid(g, side, tx, ty) {
  // the shoulder point depends on the arm angle, so solve it in three passes
  let A = .2, s = 1;
  for (let i = 0; i < 4; i++) {
    const sh = CP.shoulder(g, side), dx = tx - sh.x, dy = ty - sh.y;
    A = Math.atan2(side * dx, dy);
    s = clamp(Math.hypot(dx, dy) / (g.armL * .86), .38, 1.05);
  }
  return { a: A, s };
}
function _reach2(st, Lt, Rt, base = {}) {
  const P = Object.assign({}, _P0, base);
  if (ACT.STYLE === 'rigid' && st.g) {
    if (Lt) { const r = _rigid(st.g, -1, Lt[0], Lt[1]); P.aL = r.a; P.sL = r.s; P.eL = 0; }
    if (Rt) { const r = _rigid(st.g, 1, Rt[0], Rt[1]); P.aR = r.a; P.sR = r.s; P.eR = 0; }
    return P;
  }
  if (st.g && Lt) { const r = ACT.ik(st.g, -1, Lt[0], Lt[1], Lt[2] ?? 1); P.aL = r.a; P.eL = r.e; }
  if (st.g && Rt) { const r = ACT.ik(st.g, 1, Rt[0], Rt[1], Rt[2] ?? 1); P.aR = r.a; P.eR = r.e; }
  return P;
}
// head centre and chest height in actor-local coordinates
const _head = st => st.g ? [0, st.g.hY + st.g.hh * .5] : [0, -st.s * 2.4];
const _chest = st => st.g ? st.g.tY + st.g.tH * .45 : -st.s * 1.6;

// ---------- clips ----------
// a clip: { dur(p, st) natural length or Infinity; pose(lt, p, st, d) -> frame; end(p, st, d) -> new state }
// frame fields: pose{aL aR eL eR wL wR lL lR kL kR front sit}, dx, dy, lean, squash, tilt, headTurn,
//               headTilt, headNod, flip, face, look, events: [[time, kind, x, y]]
const _P0 = { aL: .07, aR: .07, eL: 0, eR: 0, wL: 0, wR: 0, lL: 0, lR: 0, kL: 0, kR: 0, sL: 1, sR: 1, qL: 0, qR: 0, pL: 0, pR: 0 };
// wrist turn that stands a hand block upright (fingers up) at k of the way, e.g. hands flat on the cheeks
const _upright = (a, k = .85) => wrapA(-(Math.PI + a)) * k;
// quick settle with a small overshoot (0 -> ~1.08 -> 1 in about .3 s): the reference snaps into poses
const _snap = (t, d = .16) => t <= 0 ? 0 : t >= d ? 1 : backOut(t / d, 1.6);
const _side = st => st.dir || 1;
ACT.CLIPS = {
  idle: {
    dur: () => Infinity,
    pose(lt, p, st) {
      const P = _persona(st.id), sd = st.seed || 0;
      const br = Math.sin(lt * TAU / 3.2 + sd);                     // breathing, 3.2 s
      const f = { pose: Object.assign({}, _P0), squash: br * .008, headTilt: fbm1(lt * .35, sd + 2) * P.tilt * .6 };
      const sway = fbm1(lt * .4, sd + 5);
      f.pose.aL = .22 + sway * .035; f.pose.aR = .22 - sway * .035;
      f.pose.qL = Math.sin(lt * 1.1 + sd) * .1; f.pose.qR = -f.pose.qL;      // R6 idle: a 0.1 rad swing
      // weight shift: the body rolls a little from foot to foot every ~4.5 s (reference idles never freeze)
      f.lean = Math.sin(lt * TAU / 4.6 + sd * 1.7) * .018;
      if ((P.idle === 'hips' || p.hips) && st.g) { const y = st.g.tY + st.g.tH * .92; Object.assign(f.pose, _reach2(st, [-st.g.tW * .52, y], [st.g.tW * .52, y])); }
      if (P.idle === 'proud') { f.lean += -.035; f.squash -= .01; }
      // bouncy: a knee bob (the hip dips, the planted feet stay on the floor); v10 lifted the whole body 1.8 px
      if (P.idle === 'bouncy') f.pose.crouch = Math.abs(Math.sin(lt * 3.1 + sd)) * .045;
      if (P.idle === 'sway') f.lean = Math.sin(lt * 1.7 + sd) * .025;
      if (P.idle === 'wobble') { f.lean = Math.sin(lt * 2.6 + sd) * .05; f.pose.aL = f.pose.aR = .5; }
      if (P.idle === 'cool') f.lean = -.04;
      if (P.idle === 'slow') { f.lean = .045; f.squash += .01; }
      if (P.idle === 'stiff') { f.headTilt = 0; f.squash = 0; f.lean = 0; }
      if (P.idle === 'still') { f.headTilt = 0; f.squash = br * .003; f.lean = 0; }
      return f;
    },
    end: (p, st) => st,
  },
  // turn to face the other way: head leads, body flips at the middle with a small squash
  turn: {
    dur: p => p.dur ?? .26,
    pose(lt, p, st, d) {
      const k = clamp(lt / d), to = p.to ?? -_side(st);
      return { pose: Object.assign({}, _P0), headTurn: lerp(0, to * .8, smooth(Math.min(1, k * 2))) * (k < .5 ? 1 : 1 - (k - .5) * 1.4),
        squash: Math.sin(k * Math.PI) * .05, flip: k > .5 ? to < 0 : st.dir < 0, dir: k > .5 ? to : st.dir };
    },
    end: (p, st) => Object.assign({}, st, { dir: p.to ?? -_side(st) }),
  },
  // fall over / faint { dir }: tips over on the feet pivot, bounces once, lies flat
  fall: {
    dur: () => Infinity,
    pose(lt, p, st) {
      const dir = p.dir ?? _side(st), k = clamp(lt / .42);
      const ang = dir * (Math.PI / 2) * (k < 1 ? easeIn(k) : 1 - .06 * Math.exp(-(lt - .42) * 9) * Math.abs(Math.sin((lt - .42) * 18)));
      return { pose: Object.assign({}, _P0, { aL: 2.2 * k, aR: 2.2 * k }), tilt: ang, face: lt > .42 ? (p.face || 'dizzy') : 'shock',
        events: lt > .42 ? [[.42, 'dust-land', st.x + dir * st.s * 1.6, st.y]] : [] };
    },
    end: (p, st) => st,
  },
  // sit { seat: [x, y] | y offset }: knees bend, body lowers, then the sit pose holds
  sit: {
    dur: () => Infinity,
    pose(lt, p, st) {
      const k = smooth(clamp(lt / (p.dur ?? .3)));
      const f = { pose: Object.assign({}, _P0, { kL: .9 * k * (1 - k) * 4 * .5, kR: .9 * k * (1 - k) * 4 * .5 }), squash: .1 * k * (1 - k) * 4 };
      if (k > .95) f.pose.sit = true;
      f.pose.qL = f.pose.qR = .55 * k;                       // R6 sit: arms reach forward
      f.dy = (p.drop ?? 0) * k;
      return f;
    },
    end: (p, st) => Object.assign({}, st, { sitting: true }),
  },
  stand: {
    dur: p => p.dur ?? .3,
    pose(lt, p, st, d) { const k = clamp(lt / d); return { pose: Object.assign({}, _P0, { kL: (1 - k) * .6, kR: (1 - k) * .6, sit: k < .3, qL: .7 * (1 - k), qR: .7 * (1 - k) }), squash: -.06 * Math.sin(k * Math.PI) }; },
    end: (p, st) => Object.assign({}, st, { sitting: false }),
  },
  // talk: the reference holds one gesture per sentence and snaps to the next (L5 talk strip), so the
  // gestures come from the acting layer (ACT._beat): on the actor's speaking lines when it has them,
  // else every p.phrase s (1.5). Breathing like idle underneath.
  talk: {
    dur: () => Infinity,
    pose(lt, p, st) { const f = ACT.CLIPS.idle.pose(lt, {}, st); if (_persona(st.id).idle === 'hips') f.pose = Object.assign({}, _P0); return f; },
    end: (p, st) => st,
  },
  // gestures (hold until the next action)
  wave:  { dur: () => Infinity, pose: lt => ({ pose: Object.assign({}, _P0, { aR: 2.5 + Math.sin(lt * 14) * .3, qR: .25 }) }), end: (p, st) => st },
  cheer: { dur: () => Infinity, pose: lt => ({ pose: Object.assign({}, _P0, { aL: 2.5 + Math.sin(lt * 12) * .15, aR: 2.5 - Math.sin(lt * 12) * .15 }), dy: -Math.abs(Math.sin(lt * 7)) * 18 * U, squash: Math.sin(lt * 14) * .02 }), end: (p, st) => st },
  point: { dur: () => Infinity, pose: (lt, p) => ({ pose: Object.assign({}, _P0, { aR: (p.up ? 2.1 : 1.5) + jiggle(lt, 0, 5, .4) * .15, eR: 0 }), headTurn: .3 * (p.dir ?? 1), lean: .03 }), end: (p, st) => st },
  shrug: { dur: () => Infinity, pose: lt => ({ pose: Object.assign({}, _P0, { aL: .7, aR: .7, qL: .7, qR: .7 }), headTilt: .1, squash: -.02 * Math.min(1, lt * 5) }), end: (p, st) => st },
  // hand over the eyes, head drops
  facepalm: { dur: () => Infinity, pose: (lt, p, st) => { const [hx, hy] = _head(st), k = smooth(clamp(lt / .18)); return { pose: _reach2(st, null, [hx + st.s * .14, hy - st.s * .12 * k], { front: true, overHead: true }), headNod: .35 * k, headTilt: -.08 }; }, end: (p, st) => st },
  // both hands to the cheeks (the reference's scream / shock pose), elbows out
  cheeks: { dur: () => Infinity, pose: (lt, p, st) => {
    // v10.2: the hands arrive over .3 s (was .16 s: a hand moved 184 px in one frame, over 1.2 arm lengths: T10)
    const [hx, hy] = _head(st), u = st.g ? st.g.u : st.s, k = _snap(lt, .3);
    // v10.2: wider and lower (.42, .24 -> .6, .3 u) so the hand blocks frame the face beside the eyes instead of over their rings
    const P = _reach2(st, [hx - u * .69, hy + u * .38], [hx + u * .69, hy + u * .38], { front: true, overHead: true });
    P.wL = _upright(P.aL); P.wR = _upright(P.aR);
    return { pose: k < 1 ? mixv(Object.assign({}, _P0, { front: true, overHead: true }), P, k) : P, squash: -.035 * Math.min(1, k) + Math.sin(lt * 40) * .006 };
  }, end: (p, st) => st },
  // shock: a jolt, both hands fly to the face, the body stretches and rolls back the other way
  shock: { dur: () => Infinity, pose: (lt, p, st) => {
    const f = ACT.CLIPS.cheeks.pose(lt, p, st);
    const j = jiggle(lt, 0, 3.2, .35);
    return Object.assign(f, { face: p.face || 'shock', squash: -.05 * Math.min(1, lt * 8) + .02 * j, lean: (p.dir ?? (hash1(st.seed || 0) < .5 ? -1 : 1)) * .06 * Math.min(1, lt * 6), headTilt: -.05 * j });
  }, end: (p, st) => st },
  // hand to the chin, eyes up
  // R6 has no finger to the chin: thinking is a head scratch, hand up beside the hair, eyes and head tipped.
  think: { dur: () => Infinity, pose: (lt, p, st) => { const [hx, hy] = _head(st), u = st.g ? st.g.u : st.s, k = smooth(clamp(lt / .2)), j = Math.sin(lt * 15) * u * .035; return { pose: _reach2(st, null, [hx + u * .56 + j, hy - u * .3 * k], { front: true, overHead: true }), headTilt: -.1 * k, headNod: -.15 * k }; }, end: (p, st) => st },
  // R6 cannot fold its arms. 'cross' is the stubborn stance: arms stiff, a little out and back, chin up.
  cross: { dur: () => Infinity, pose: lt => { const k = smooth(clamp(lt / .18)); return { pose: Object.assign({}, _P0, { aL: .07 + .25 * k, aR: .07 + .25 * k, qL: -.35 * k, qR: -.35 * k }), headNod: -.2 * k, headTilt: .05 * k }; }, end: (p, st) => st },
  hips:  { dur: () => Infinity, pose: (lt, p, st) => { const g = st.g, u = g ? g.u : st.s, y = g ? g.tY + g.tH * .92 : -st.s; return { pose: _reach2(st, [-g.tW * .52, y], [g.tW * .52, y]) }; }, end: (p, st) => st },
  // stare: Mom's silent look. Almost still on purpose, but never frozen: a slow lean in, a slow tilt, breath.
  stare: { dur: () => Infinity, pose: (lt, p, st) => ({ pose: Object.assign({}, _P0, { aL: .05, aR: .05 }), lean: (p.dir ?? 1) * .035 * smooth(clamp(lt / 1.2)), headTilt: (p.dir ?? 1) * .09 * smooth(clamp((lt - .2) / 1.1)), headNod: .06 * smooth(clamp(lt / .8)), squash: Math.sin(lt * 2.4) * .006 }), end: (p, st) => st },
  // present { up }: holds the held prop up beside the face to show it (Mom holding the sock), arm straight
  present: { dur: () => Infinity, pose: (lt, p, st) => { const k = backOut(clamp(lt / .3), 1.4); return { pose: Object.assign({}, _P0, { aR: lerp(.07, p.up ? 2.3 : 1.55, k), qR: .3 * k }), headTilt: -.06 * k, lean: .03 * k }; }, end: (p, st) => st },
  // shake / nod: the head says no / yes
  shake: { dur: p => p.dur ?? .7, pose: lt => ({ pose: Object.assign({}, _P0), headTurn: Math.sin(lt * 22) * .35 * Math.exp(-lt * 2.5) }), end: (p, st) => st },
  nod:   { dur: p => p.dur ?? .5, pose: lt => ({ pose: Object.assign({}, _P0), headNod: Math.sin(lt * 18) * .22 * Math.exp(-lt * 3) }), end: (p, st) => st },
  // carry / hold an object in front of the chest (use with the actor's { hold })
  carry: { dur: () => Infinity, pose: lt => { const k = smooth(clamp(lt / .18)); return { pose: Object.assign({}, _P0, { aL: -.2 * k, aR: -.2 * k, qL: 1.15 * k, qR: 1.15 * k, front: true }), dy: -Math.abs(Math.sin(lt * 5)) * 3 * U }; }, end: (p, st) => st },
  // reach a hand to a world point { target: [x, y], hand: 'R'|'L' } (hand-to-object: door, button, phone)
  reach: { dur: () => Infinity, pose(lt, p, st) {
    const k = smooth(clamp(lt / (p.dur ?? .22))), side = p.hand === 'L' ? -1 : 1, fl = st.dir < 0 ? -1 : 1;
    const tg = p.target ? [(p.target[0] - st.x) * fl, p.target[1] - st.y] : [side * st.s * 1.6, _chest(st)];
    const rest = [side * (st.g ? st.g.px + st.g.armW : st.s), (st.g ? st.g.ay + st.g.armL * .86 : -st.s)];
    const T = [lerp(rest[0], tg[0], k), lerp(rest[1], tg[1], k)];
    return { pose: side < 0 ? _reach2(st, T, null) : _reach2(st, null, T), lean: clamp(tg[0] / (st.s * 12), -.08, .08) * k };
  }, end: (p, st) => st },
  typing: { dur: () => Infinity, pose: lt => ({ pose: Object.assign({}, _P0, { aL: -.24, aR: -.24, qL: 1.1 + Math.sin(lt * 26) * .12, qR: 1.1 + Math.sin(lt * 26 + 2) * .12, front: true }), headNod: .2 }), end: (p, st) => st },
  // R6 hug: both arms swing forward, open, around the other body. They never fold over the shirt.
  hug:   { dur: () => Infinity, pose: lt => { const k = smooth(clamp(lt / .2)); return { pose: Object.assign({}, _P0, { aL: lerp(.07, .55, k), aR: lerp(.07, .55, k), qL: 1.3 * k, qR: 1.3 * k, front: true }), squash: .03 * k, headTilt: .08 * k }; }, end: (p, st) => st },
  // crying: the face and the tears stay visible and nothing covers the body. Arms hang and heave with the
  // sob (two quick catches, then a breath); every ~1.6 s one hand comes up to wipe the eye's outer corner.
  cry:   { dur: () => Infinity, pose: (lt, p, st) => {
    const [hx, hy] = _head(st), u = st.g ? st.g.u : st.s;
    const ph = (lt % 1.25) / 1.25, sob = ph < .5 ? Math.abs(Math.sin(ph * TAU * 2)) : 0;
    const wp = (lt + .55) % 1.6, w = p.wipe === false ? 0 : smooth(clamp(wp / .22)) * (1 - smooth(clamp((wp - .62) / .22)));
    const hang = Object.assign({}, _P0, { aL: .2 + sob * .14, aR: .2 + sob * .14 });
    let pose = hang;
    if (w > 0) {
      const up = _reach2(st, null, [hx + u * .5 + Math.sin(lt * 17) * u * .035, hy + u * .28], { front: true, overHead: true });
      pose = mixv(hang, Object.assign({}, hang, { aR: up.aR, eR: up.eR, wR: up.wR, sR: up.sR ?? 1 }), w);
      pose.front = pose.overHead = w > .5;
    }
    return { pose, dy: -sob * 7 * U, squash: sob * .022 - .008, headNod: .14 + sob * .06, headTilt: Math.sin(lt * 2.1) * .04 };
  }, end: (p, st) => st },
  scared: { dur: () => Infinity, pose: lt => ({ pose: Object.assign({}, _P0, { aL: 2.3, aR: 2.3, eL: .5, eR: .5 }), dx: Math.sin(lt * 50) * 2.5 * U, squash: .04 }), end: (p, st) => st },
  // dad's goofy dance: alternating arms, hip sway
  dance: { dur: () => Infinity, pose: lt => { const b = Math.sin(lt * TAU * 2); return { pose: Object.assign({}, _P0, { aL: b > 0 ? 2.6 : .3, aR: b > 0 ? .3 : 2.6, eL: .4, eR: .4, lL: b * .15, lR: b * .15 }), lean: b * .08, dy: -Math.abs(b) * 10 * U, headTilt: -b * .1 }; }, end: (p, st) => st },
  victory: { dur: () => Infinity, pose: lt => ({ pose: Object.assign({}, _P0, { aL: .22, aR: 2.6, eR: 0 }), dy: -Math.abs(Math.sin(lt * 6)) * 14 * U, squash: -.02 }), end: (p, st) => st },
  // hit reaction / recoil { dir }: pushed back, overshoot, recover
  recoil: { dur: p => p.dur ?? .55, pose(lt, p) { const dir = p.dir ?? -1, j = jiggle(lt, 0, 3, .32); return { pose: Object.assign({}, _P0, { aL: .9 * Math.max(0, j), aR: .9 * Math.max(0, j) }), lean: dir * .22 * j, dx: dir * 30 * U * easeOut(clamp(lt / .15)), headTilt: -dir * .1 * j, face: 'shock' }; }, end: (p, st) => Object.assign({}, st, { x: st.x + (p.dir ?? -1) * 30 * U }) },
  // tremble (fear / cold): stays where it is and shakes
  tremble: { dur: () => Infinity, pose: lt => ({ pose: Object.assign({}, _P0, { aL: .5 + Math.sin(lt * 55) * .05, aR: .5 - Math.sin(lt * 55) * .05 }), dx: Math.sin(lt * 60) * 3 * U, squash: .03 }), end: (p, st) => st },
  // custom pose that holds: { pose: {...}, lean, headTurn ... }
  hold:  { dur: () => Infinity, pose: (lt, p) => Object.assign({ pose: Object.assign({}, _P0, p.pose || {}) }, p.frame || {}), end: (p, st) => st },
};

// ---------- blinks: every 2.2-4.6 s, 3 frames (close, shut, open) ----------
ACT.blink = function (t, seed = 0) {
  let tb = hash1(seed * 7.1) * 2;
  for (let i = 0; i < 400 && tb <= t + .2; i++) {
    const d = t - tb;
    if (d >= 0 && d < 3 / FPS) return [.6, 1, .55][Math.floor(d * FPS)];
    tb += 2.2 + hash1(seed * 13 + i) * 2.4;
  }
  return 0;
};

// ---------- lip sync ----------
// The reference swaps 8-12 mouth shapes per second while a character talks (S6 Dad, S5 Mom lip strips),
// and the talking mouth keeps the emotion: a worried Dad talks with wavy / small-o mouths, an angry one
// through teeth. One slot every FPS/10 frames (10 Hz at 30 fps), level from the voice amplitude, and a
// slot never repeats the previous slot's shape unless the voice is silent.
// speaking ranges: spec.speaks = [[t0, t1], ...] in episode time, or 'auto' with EPISODE.speakers
ACT.speaking = function (spec, t) {
  const ranges = ACT._ranges(spec);
  return ranges.some(([a, b]) => t >= a && t < b);
};
ACT._ranges = function (spec) {
  if (spec._ranges) return spec._ranges;
  let r = [];
  if (Array.isArray(spec.speaks)) r = spec.speaks;
  else if (spec.speaks === 'auto' && EP.speakers) {
    for (const [i, who] of Object.entries(EP.speakers)) if (who === spec.id) { try { r.push([LINE(+i, 's') - .03, LINE(+i, 'e') + .05]); } catch (e) { } }
  }
  spec._ranges = r;
  return r;
};
// mouth sets per face: [closed, mid shapes, open shapes]; names are CP visemes or CP mouth names
ACT.MOUTHS = {
  base:    ['m', ['e', 'o', 'small'], ['a', 'e', 'o', 'wide']],
  worried: ['wavy', ['small', 'wavy', 'o'], ['o', 'wail', 'small']],
  sad:     ['frown', ['small', 'o'], ['wail', 'o']],
  cry:     ['sob', ['sob', 'o'], ['sob', 'wail']],
  sob:     ['sob', ['sob', 'o'], ['sob', 'wail']],
  angry:   ['growl', ['growl', 'teeth'], ['yell', 'growl']],      // v10: never the laugh shape on an angry line
  yell:    ['growl', ['growl', 'yell'], ['yell', 'yell']],
  firm:    ['flat', ['small', 'o'], ['e', 'o', 'small']],          // calm authority, suspicion, determination
  mischief:['smirk', ['smirk', 'small'], ['e', 'smirk', 'o']],
  shock:   ['o', ['o', 'small'], ['wail', 'a', 'o']],
  smug:    ['smirk', ['smirk', 'e'], ['e', 'a', 'smirk']],
};
ACT.MOUTHS.scheme = ACT.MOUTHS.mischief; ACT.MOUTHS.dizzy = ACT.MOUTHS.worried;
for (const k of ['suspicious', 'determined', 'disappointed', 'blank', 'curious']) ACT.MOUTHS[k] = ACT.MOUTHS.firm;
for (const k of ['nervous', 'guilty', 'confused', 'embarrassed']) ACT.MOUTHS[k] = ACT.MOUTHS.worried;
ACT.MOUTHS.panic = ACT.MOUTHS.shock; ACT.MOUTHS.greedy = ACT.MOUTHS.base; ACT.MOUTHS.overconfident = ACT.MOUTHS.base;
ACT.mouthAt = function (spec, t, face) {
  if (!ACT.speaking(spec, t)) return null;
  const set = ACT.MOUTHS[typeof face === 'string' ? face : ''] || ACT.MOUTHS.base;
  const per = Math.max(2, Math.round(FPS / 10)), sd = spec.seed || 0;
  // V11: a per-speaker loudness track (AMP_BY, written by tools/voice_ingest.py for external voice) lets two characters
  // who talk over each other move their mouths independently; without it the shared AMP drives every mouth (V10)
  const own = typeof AMP_BY !== 'undefined' && AMP_BY && AMP_BY[spec.id];
  const amp = own ? (tt => own[clamp(Math.round(tt * FPS), 0, own.length - 1)] || 0) : ampAt;
  const raw = slot => {
    const ts = slot * per / FPS;
    const a = (own || _AMP.length) ? Math.max(amp(ts), amp(ts + 1 / FPS)) : (.5 + .5 * Math.sin(ts * 19)) * (hash1(slot * 2.3 + sd) > .18 ? 1 : 0);
    const r = hash1(slot * 1.7 + sd);
    const lv = a < .1 ? 0 : a < .32 ? 1 : 2;
    return { lv, shape: lv === 0 ? set[0] : set[lv][Math.floor(r * set[lv].length)] };
  };
  const slot = Math.floor((t * FPS + 1.00001) / per), cur = raw(slot), prev = raw(slot - 1);
  if (cur.lv && cur.shape === prev.shape) {
    const list = set[cur.lv], i = list.indexOf(cur.shape);
    return list.length > 1 ? list[(i + 1) % list.length] : (cur.lv === 2 ? set[1][0] : set[2][0]);
  }
  return cur.shape;
};

// ---------- acting layers ----------
// 1. emotion beat: on an emotional face the whole body rolls ~6-8 deg and the head tilts further, to
//    ~14-15 deg (L5 Dad "his glasses", S5 Mom); it snaps in when the face changes and alternates sides.
// 2. sentence beat: while an actor speaks, every sentence (or ~1.7 s of a long one) snaps to a new held
//    gesture (one hand out, both open, hand on chest, a raise), head tilt and lean, with a nod on the
//    stressed start. Arms only change in idle and talk; other clips only get head and lean.
// 3. shock: hands fly to the face (cheeks) for ~1.4 s when an idle actor's face turns to shock.
ACT.EMOTE = {
  worried: { lean: .12, tilt: .12, nod: .05 }, sad: { lean: .09, tilt: .14, nod: .2 }, cry: { lean: .06, tilt: .1, nod: .2 }, sob: { lean: .06, tilt: .1, nod: .2 },
  smug: { lean: .13, tilt: .12 }, scheme: { lean: .11, tilt: .1, nod: .08 }, angry: { lean: .07, tilt: .05, nod: .14, sq: .02 },
  laugh: { lean: .1, tilt: .1, nod: -.05 }, grin: { lean: .05, tilt: .06 }, love: { lean: .07, tilt: .16 }, starry: { lean: .05, tilt: .08, sq: -.02 },
  shock: { lean: .04, tilt: .05, nod: -.12, sq: -.04 }, dizzy: { lean: .08, tilt: .14 }, sleepy: { lean: .05, tilt: .18, nod: .2 },
  wink: { lean: .06, tilt: .12 }, happy: { lean: .02, tilt: .04 },
};
const _LOCO = { walk: .25, run: 0, jump: 0, fall: 0, turn: 0, recoil: 0, sit: .7, stand: .3, dance: .3,
  // v10.1 contact clips: the acting layers must not move a reaching arm or tilt a planted body
  pickup: 0, toss: 0, lift: 0, hop: 0, teeter: 0, slip: 0, explain: .5, scratch: .5, lookAround: .5, doubleTake: .4 };
// What the arms do for each feeling when nothing else drives them. All of them stay outside the body's
// outline, so an emotion never puts an arm across the chest. tt = seconds since the face changed.
ACT.EMOARMS = {
  happy:   tt => ({ aL: .3 + Math.sin(tt * 3.4) * .05, aR: .3 - Math.sin(tt * 3.4) * .05 }),
  grin:    tt => ({ aL: .45 + Math.sin(tt * 4) * .07, aR: .45 - Math.sin(tt * 4) * .07 }),
  laugh:   tt => ({ aL: .72 + Math.sin(tt * 19) * .08, aR: .72 + Math.sin(tt * 19) * .08, wL: .25, wR: .25 }),
  starry:  tt => ({ aL: 1.05 + Math.sin(tt * 9) * .1, aR: 1.05 + Math.sin(tt * 9) * .1, wL: .4, wR: .4 }),
  love:    tt => ({ aL: .55 + Math.sin(tt * 2.6) * .09, aR: .55 - Math.sin(tt * 2.6) * .09, wL: .45, wR: .45 }),
  angry:   tt => ({ aL: .5 + Math.sin(tt * 40) * .025, aR: .5 - Math.sin(tt * 40) * .025 }),
  sad:     tt => ({ aL: .1 + Math.sin(tt * 1.6) * .02, aR: .1 + Math.sin(tt * 1.6) * .02 }),
  worried: tt => ({ aL: .2 + Math.sin(tt * 8) * .06, aR: .2 + Math.sin(tt * 8 + 2.4) * .06, wL: Math.sin(tt * 8) * .2, wR: Math.sin(tt * 8 + 2.4) * .2 }),
  scheme:  tt => ({ aL: .24, aR: .95 + Math.sin(tt * 7) * .08, wR: .5 }),
  wink:    tt => ({ aR: 1.25 + Math.sin(tt * 6) * .06, wR: .4 }),
};
ACT.GESTURES = [
  ['rest', 1.6, () => ({})],
  ['palmR', 2, () => ({ aR: .6, wR: .3, qR: .55 })],
  ['palmL', 1.5, () => ({ aL: .6, wL: .3, qL: .55 })],
  ['open', 2, () => ({ aL: .52, aR: .52, wL: .24, wR: .24, qL: .5, qR: .5 })],
  ['upR', 1, () => ({ aR: 1.3, wR: .15 })],
  ['both', 1, () => ({ aL: .95, aR: .95, wL: .3, wR: .3 })],
  ['pointR', .8, () => ({ aR: 1.45, qR: .35 })],
];
function _gesture(h, first) {
  const G = ACT.GESTURES.filter(g => !(first && g[0] === 'rest')), tot = G.reduce((a, g) => a + g[1], 0);
  let x = h * tot;
  for (const g of G) { if ((x -= g[1]) <= 0) return g; }
  return G[G.length - 1];
}
// the sentence beat at episode time t: { id, tb (start), end, first } or null
ACT._beat = function (spec, t, clipT0, name, p) {
  const rs = ACT._ranges(spec);
  for (let i = 0; i < rs.length; i++) {
    const [a, b] = rs[i];
    if (t >= a - .04 && t < b + .35) {
      const len = Math.max(.05, b - a), n = Math.max(1, Math.round(len / 1.7)), sl = len / n, sub = clamp(Math.floor((t - a) / sl), 0, n - 1);
      return { id: i * 16 + sub, tb: a + sub * sl, end: b, first: sub === 0 };
    }
  }
  if (name === 'talk' && !rs.length) {
    const ph = (p && p.phrase) || 1.5, n = Math.floor(Math.max(0, t - clipT0) / ph);
    return { id: n, tb: clipT0 + n * ph, end: Infinity, first: n === 0 };
  }
  return null;
};
function _beatVals(id, sd, first) {
  const h = k => hash1(id * 3.7 + sd * 1.3 + k * 11.1);
  const sg = (id % 2 ? 1 : -1) * (hash1(sd + .5) < .5 ? 1 : -1);
  return { tilt: sg * (.07 + .09 * h(1)), lean: sg * (.02 + .035 * h(2)), g: _gesture(h(3), first) };
}
function _actLayers(spec, F, st, lt, t, name, cur, face, faceT0, pf) {
  const sd = spec.seed || 0, mul = _LOCO[name] ?? 1;
  F.lean = F.lean || 0; F.headTilt = F.headTilt || 0; F.headNod = F.headNod || 0; F.squash = F.squash || 0;
  // 1. emotion beat
  const em = typeof face === 'string' && ACT.EMOTE[face];
  if (em && mul > 0 && spec.emote !== false) {
    const k = faceT0 <= 0 ? 1 : _snap(lt - faceT0, .18);
    const dir = spec.emoteDir ?? (hash1(sd * 1.3 + faceT0 * 7.7) < .5 ? -1 : 1);
    F.lean *= 1 - .7 * Math.min(1, k) * mul;      // the beat replaces the idle's own sway / proud lean
    F.lean += dir * em.lean * k * mul; F.headTilt += dir * em.tilt * k * mul;
    F.headNod += (em.nod || 0) * k * mul; F.squash += (em.sq || 0) * k * mul;
  }
  // Small, speaker-specific stress on the longest significant word. Keep the hands free for contacts.
  if (EP.voicePlace && (name==='idle'||name==='talk'||name==='stare') && ACT.speaking(spec,t)) {
    if(!spec._stress){
      spec._stress=ACT._ranges(spec).map(([lo,hi])=>{
        const words=_WORDS.filter(w=>w.s>=lo && w.s<hi && EP.speakers?.[w.line]===spec.id);
        const pick=words.sort((a,b)=>(b.e-b.s)-(a.e-a.s))[0];
        return pick?pick.s+.07:-100;
      });
    }
    for(const hit of spec._stress){
      const u=(t-hit)/.22;
      if(u>-.5 && u<1) F.headNod+=(spec.id==='dad'?.082:.063)*Math.sin(Math.PI*(u+.5)/1.5)**2;
    }
  }
  // 2. sentence beat
  const free = name === 'idle' || name === 'talk';
  const bt = ACT._beat(spec, t, t - lt + (cur.t0 || 0), name, cur.p);
  if (bt && mul > 0) {
    const fade = 1 - smooth(clamp((t - bt.end) / .3)), k = _snap(t - bt.tb, .15);
    const cv = _beatVals(bt.id, sd, bt.first), pv = bt.first ? { tilt: 0, lean: 0, g: ACT.GESTURES[0] } : _beatVals(bt.id - 1, sd, false);
    const em2 = em ? .5 : 1;                      // an emotion beat already rolls the body: talk on top, smaller
    F.headTilt += lerp(pv.tilt, cv.tilt, k) * fade * mul * em2;
    F.lean += lerp(pv.lean, cv.lean, k) * fade * mul * em2;
    F.headNod += (.09 * Math.exp(-(t - bt.tb) * 5) + .025 * Math.sin(t * 9 + sd)) * fade * mul;
    if (free && spec.gesture !== false) {
      const P0 = F.pose, gp = Object.assign({}, P0, pv.g[2](st)), gc = Object.assign({}, P0, cv.g[2](st));
      const P = mixv(gp, gc, k);
      F.pose = fade < 1 ? mixv(P0, P, fade) : P;
      // follow-through: the hand overshoots and rings for a moment after it snaps, then bobs on each word
      const tau = Math.max(0, t - bt.tb), ring = .13 * Math.exp(-tau * 6) * Math.sin(tau * 19);
      let beat = 0;
      if (typeof _WORDS !== 'undefined') for (const w of _WORDS) { const d = t - w.s; if (d >= 0 && d < .3) beat = Math.max(beat, Math.sin(Math.PI * d / .3)); }
      const amp = (ring + beat * .09) * fade;
      if (F.pose.aR > .4) F.pose.aR += amp;
      if (F.pose.aL > .4) F.pose.aL += amp * .7;
    }
  }
  // 2b. the arms show the feeling when no sentence gesture or clip is using them
  const ea = typeof face === 'string' && ACT.EMOARMS[face];
  if (ea && !bt && (free || name === 'sit') && spec.gesture !== false) {
    const tt = lt - Math.max(0, faceT0), e = faceT0 <= 0 ? 1 : _snap(tt, .2);
    F.pose = mixv(F.pose, Object.assign({}, F.pose, ea(lt)), e);
  }
  // 2c. entry momentum: a shot never opens on a frozen pose. Raised arms arrive over the first quarter
  // second and settle, the way the competitor's action carries across a hard cut.
  if (mul > 0 && lt < .26) {
    const k = 1 - backOut(clamp(lt / .26), 1.7);
    if (F.pose.aR > .4) F.pose.aR -= .34 * k;
    if (F.pose.aL > .4) F.pose.aL -= .34 * k;
    F.headNod += .07 * k; F.squash += .018 * k;
  }
  // 3. shock: hands to the face
  // v10.2: the hands rise from the moment the layer can act (the shock face OR the idle starting, whichever is later),
  // over .28 s with no overshoot, and leave before the next clip starts (the clip blend starts from the raw idle pose,
  // so a layer still up at the cut popped the hands ~210 px in one frame: T7 realisation, T10)
  const shockNow = face === 'shock', shockPrev = !shockNow && pf && pf.face === 'shock' && lt - faceT0 < .32;
  if ((shockNow || shockPrev) && name === 'idle' && spec.react !== false) {
    const tt = lt - Math.max(0, shockNow ? faceT0 : pf.t0, cur.t0 || 0), nx = cur.nx ?? Infinity;
    let env = (tt < 1.4 ? 1 : 1 - smooth(clamp((tt - 1.4) / .35))) * (1 - smooth(clamp((lt - (nx - .3)) / .3)));
    if (shockPrev) env *= 1 - smooth(clamp((lt - faceT0) / .3));      // the next face has started: the hands come down
    if (env > 0) {
      const ch = ACT.CLIPS.cheeks.pose(1, {}, st).pose, e = smooth(clamp(tt / .28)) * env;
      F.pose = mixv(F.pose, ch, e);
      F.pose.front = F.pose.overHead = e > .5;
      F.squash += -.03 * e;
    }
  }
  return F;
}

// ---------- actors ----------
// ACT.make(id, { x, y, s, face, faces: [[t, face]], look: id | [x, y] | fn, do: [[t, clip, params]],
//                speaks, hold, flip, seed, persona })
ACT.make = function (id, o = {}) {
  return Object.assign({ id, x: CX, y: FLOOR, s: S0, face: 'happy', do: [[0, 'idle']], seed: hash1(id.length * 3.3 + id.charCodeAt(0)) * 10 }, o);
};

// evaluate an actor at shot time lt -> { opts (for CP.draw), anchor, events }
ACT.eval = function (spec, lt, t = lt, others = {}) {
  const acts = spec.do.slice().sort((a, b) => a[0] - b[0]);
  let st = { id: spec.id, x: spec.x, y: spec.y, s: spec.s, dir: spec.flip ? -1 : 1, seed: spec.seed, g: spec.id === 'button' ? null : CP.metrics(spec.id, spec.s) };
  let cur = null, prev = null, events = [];
  for (let i = 0; i < acts.length; i++) {
    const [t0, name, p = {}] = acts[i];
    if (t0 > lt) break;
    const clip = ACT.CLIPS[name]; if (!clip) throw new Error('no clip ' + name);
    const nat = clip.dur(p, st), next = acts[i + 1] ? acts[i + 1][0] : Infinity;
    const d = Math.min(nat, next - t0);
    const local = lt - t0;
    if (local >= nat && nat !== Infinity && (!acts[i + 1] || acts[i + 1][0] > lt)) {
      // finished clip with no follow-up yet: settle into idle from its end state
      const f = clip.pose(nat - 1e-4, p, st, nat);
      (f.events || []).forEach(e => events.push([e[0] + t0, ...e.slice(1)]));   // clip time -> actor time
      const endSt = clip.end(p, st, nat);
      prev = { f, st, t0 };
      st = endSt;
      cur = { f: ACT.CLIPS.idle.pose(local - nat, {}, st), st, t0: t0 + nat, nx: next };
      break;
    }
    const f = clip.pose(Math.min(local, d), p, st, d);
    (f.events || []).forEach(e => { if (e[0] <= d + 1e-6) events.push([e[0] + t0, ...e.slice(1)]); });
    prev = cur; cur = { f, st, t0, p, name, d, nx: next };
    if (next <= lt) st = clip.end(p, st, d);
  }
  if (!cur) cur = { f: ACT.CLIPS.idle.pose(lt, {}, st), st, t0: 0 };
  // blend from the previous clip (clip.blend s, default .12) so poses never pop
  let F = cur.f;
  // the blend time grows with how far the arms must travel (v10.1): a 2.4 rad arm change over .12 s moved a hand
  // 100 px in one frame; now ~.085 s per radian (.12 .. .34 s). A clip's own `blend` wins.
  let _bl = (cur.name && ACT.CLIPS[cur.name] && ACT.CLIPS[cur.name].blend) || 0;
  if (!_bl) {
    _bl = .12;
    if (prev && prev.f && prev.f.pose && cur.name && lt - cur.t0 < .36) {
      // v10.2: measured against the clip's pose at 0 AND .12 s: a run swings its arms out fast after it starts, so a
      // blend sized from frame 0 alone ended in a 46 px one-frame hand step (T4 cinematic, 16:9)
      const pa = prev.f.pose, dif = c => { const pb = (c && c.pose) || {}; return Math.max(Math.abs((pa.aL ?? 0) - (pb.aL ?? 0)), Math.abs((pa.aR ?? 0) - (pb.aR ?? 0))); };
      const dA = Math.max(dif(ACT.CLIPS[cur.name].pose(0, cur.p || {}, cur.st, cur.d)), dif(ACT.CLIPS[cur.name].pose(Math.min(.12, cur.d || .12), cur.p || {}, cur.st, cur.d)));
      _bl = clamp(.1 + .085 * dA, .12, .34);
    }
  }
  const bk = clamp((lt - cur.t0) / _bl);
  if (prev && bk < 1) {
    const a = prev.f, b = cur.f, e = smooth(bk);
    F = Object.assign({}, b, { pose: mixv(Object.assign({}, _P0, a.pose), Object.assign({}, _P0, b.pose), e) });
    for (const k of ['lean', 'squash', 'headTurn', 'headTilt', 'headNod', 'tilt']) F[k] = lerp(a[k] || 0, b[k] || 0, e);
    F.pose.front = e < .5 ? a.pose.front : b.pose.front;
    F.pose.sit = b.pose.sit;
  }
  const base = cur.st;
  const x = base.x + (F.dx || 0), y = base.y + (F.dy || 0);
  // ---- face (v10.1): the most recent face EVENT wins. Events: spec.face (always), spec.faces [t, face] (authored,
  // on time) or [t, face, 'react'] (a reaction: lands after the character's react delay), the current clip's face
  // (at clip start + faceAt) and the face the previous clip ENDED on (it persists: no reset when a clip finishes).
  let face = spec.face, faceT0 = -1e9;
  const cand = [];
  const fd = spec.reactDelay ?? (_persona(spec.id).react || 0);
  if (spec.faces) for (const [tt0, fc, mode] of spec.faces) cand.push([tt0 + (mode === 'react' && tt0 > 0 ? fd : 0), fc]);
  if (prev && prev.f && prev.f.face) cand.push([prev.t0 + (prev.f.faceAt || 0), prev.f.face]);
  if (F.face) cand.push([(cur.t0 || 0) + (F.faceAt || 0), F.face]);
  // v10.2: in time order, remembering the face before the current one (the shock layer fades out after the face moves on)
  cand.sort((p, q) => p[0] - q[0]);
  let pface = null, pfaceT0 = -1e9;
  for (const [tt, fc] of cand) if (tt <= lt + 1e-9 && tt >= faceT0) { if (fc !== face) { pface = face; pfaceT0 = faceT0; } face = fc; faceT0 = tt; }
  if (faceT0 < -1e8) faceT0 = 0;
  // ---- world-space clips: feet, L/R and lean are authored in world terms (physics.js)
  const flip = F.flip ?? (spec.flip || false);
  const worldF = F.feetW || null;
  const _sw = ['a', 'e', 'w', 'l', 'k', 's', 'q', 'p', 'palm'];
  F = _actLayers(spec, Object.assign({}, F, { pose: Object.assign({}, _P0, F.pose) }), base, lt, t, cur.name || 'idle', cur, face, faceT0, { face: pface, t0: pfaceT0 });
  // standing clips with no feet of their own plant both feet under the root, so a lean or a gesture cannot slide them
  let feetW = worldF;
  const P_ = F.pose;
  if (!feetW && !P_.sit && ACT.PHYS && !(F.dx || F.dy) && !P_.lL && !P_.lR && !P_.pL && !P_.pR && !P_.kL && !P_.kR && ACT.STANDING.has(cur.name || 'idle') && spec.id !== 'button') {
    // feet persist: start where the previous clip left them, then settle to the neutral stance (PHYS.settle)
    const neutral = ACT.PHYS.stand(base, x, y), pf = prev && prev.f && prev.f.feetW;
    feetW = pf && pf.l && pf.r ? ACT.PHYS.settle(pf, neutral, lt - (cur.t0 || 0), base) : neutral;
  }
  if (F.worldLR && flip) {
    const P2 = Object.assign({}, F.pose); for (const k of _sw) { P2[k + 'L'] = F.pose[k + 'R']; P2[k + 'R'] = F.pose[k + 'L']; }
    F.pose = P2; F.lean = -(F.lean || 0); F.headTilt = -(F.headTilt || 0);
  }
  if (feetW) { const toL = ft => ft && { x: ft.x - x, y: ft.y, plant: !!ft.plant, slip: !!ft.slip }; F.pose = Object.assign({}, F.pose, { feet: flip ? { L: toL(feetW.r), R: toL(feetW.l) } : { L: toL(feetW.l), R: toL(feetW.r) } }); }
  // ---- attention (v10.1): ONE resolver for authored looks and clip looks. spec.looks [[t, target]] (actor time) and
  // a clip's looks [[t, target]] (clip time; they override while the clip runs; F.lookAt = one clip target).
  // Targets: actor id | [x, y] | 'cam' / null (straight ahead). The eyes move in PHYS.gazeOf(id).eye, the head starts
  // .head later and turns over .turn (with a small overshoot). A clip's own headTurn is kept when no target is set.
  let look = F.look || null, headTurn = F.headTurn ?? 0;
  let lk = typeof spec.look === 'function' ? spec.look(lt) : spec.look;
  const clipLooks = F.looks ? F.looks.map(([tt, tg]) => [cur.t0 + tt, tg]) : F.lookAt !== undefined && F.lookAt !== null ? [[cur.t0 + (F.lookT0 || 0), F.lookAt]] : null;
  if (spec.looks || clipLooks) {
    const tl = (spec.looks || []).filter(e => !clipLooks || e[0] < cur.t0);
    if (clipLooks) for (const e of clipLooks) tl.push(e);
    if (!spec.looks && lk) tl.unshift([-1e9, lk]);
    tl.sort((p, q) => p[0] - q[0]);
    const res = tg => { if (!tg || tg === 'cam') return null; if (typeof tg === 'string' && others[tg]) { const oa = others[tg]._anchor || ACT.anchor(tg, others[tg].x, others[tg].y, others[tg].s); return [oa.headX, oa.headY]; } return Array.isArray(tg) ? tg : null; };
    let curT = null, prvT = null, t0 = -1e9;
    for (const [tt, tg] of tl) if (lt >= tt) { prvT = curT; curT = tg; t0 = tt; }
    const an = ACT.anchor(spec.id, x, y, spec.s), Gz = (ACT.PHYS && ACT.PHYS.gazeOf(spec.id)) || { eye: 2 / FPS, head: 3 / FPS, turn: .2 };
    const vec = tg => { const P = res(tg); if (!P) return [[0, 0], 0, 0, false]; const dx = P[0] - an.headX, dy = P[1] - an.headY, n = Math.hypot(dx, dy) || 1; return [[clamp(dx / n * 1.1, -1, 1), clamp(dy / n * .95, -1, 1)], clamp(dx / (spec.s * 5), -.5, .5), clamp(dy / (spec.s * 6), -.3, .35), true]; };
    const [ec, hc, nc, on1] = vec(curT), [ep, hp, np, on0] = vec(prvT);
    const ek = clamp((lt - t0) / Gz.eye), hk = backOut(clamp((lt - t0 - Gz.head) / Gz.turn), 1.5);
    look = [lerp(ep[0], ec[0], ek), lerp(ep[1], ec[1], ek)];
    if (on1 || on0) { const ht = lerp(on0 ? hp : (F.headTurn ?? 0), on1 ? hc : (F.headTurn ?? 0), hk); headTurn = ht; F.headNod = (F.headNod || 0) + lerp(on0 ? np : 0, on1 ? nc : 0, hk); }
    // v10.2: stimulus -> eyes -> head -> shoulders: the torso leans a little toward the target after the head, with
    // the character's own delay (ACT.PERSONA.body); standing clips only, so a reach or a jump is never disturbed
    if ((on1 || on0) && ACT.personaOf && ACT.STANDING.has(cur.name || 'idle') && spec.bodyFollow !== false) {
      const Pb = ACT.personaOf(spec.id), bk = smooth(clamp((lt - t0 - Gz.head - Pb.body) / .3));
      const bw = lerp(on0 ? hp : 0, on1 ? hc : 0, bk) * .09 * (spec.bodyFollow ?? 1);
      F.lean = (F.lean || 0) + (flip ? -bw : bw);
    }
    window.__GAZE && window.__GAZE.push({ id: spec.id, lt, t0, ek, hk });
    lk = null;
  }
  if (!F.look && lk) {
    let tx, ty;
    if (typeof lk === 'string' && others[lk]) { const oa = others[lk]._anchor || ACT.anchor(lk, others[lk].x, others[lk].y, others[lk].s); tx = oa.headX; ty = oa.headY; }
    else if (Array.isArray(lk)) { [tx, ty] = lk; }
    if (tx !== undefined) {
      const an = ACT.anchor(spec.id, x, y, spec.s), dx = tx - an.headX, dy = ty - an.headY, n = Math.hypot(dx, dy) || 1;
      look = [clamp(dx / n * 1.1, -1, 1), clamp(dy / n * .9, -1, 1)];
      if (F.headTurn === undefined) headTurn = clamp(dx / (spec.s * 5), -.45, .45);
    }
  }
  const dir = F.dir ?? base.dir;
  // rigid (reference) style: no elbows or knees; a wrist may still turn the hand block (clamped)
  if (ACT.STYLE === 'rigid' && !spec.soft) { F.pose = Object.assign({}, F.pose, { eL: 0, eR: 0, kL: 0, kR: 0, wL: 0, wR: 0 }); }          // R6: no elbow, knee or wrist
  const opts = {
    id: spec.id, x, y, s: spec.s, pose: F.pose, face, t,
    lean: (F.lean || 0) + (F.worldLR ? 0 : (_persona(spec.id).lean || 0) * .5), squash: F.squash || 0, tilt: F.tilt || 0,
    headTurn: clamp(headTurn + (spec.headTurn || 0), -1, 1), headTilt: F.headTilt || 0, headNod: F.headNod || 0,
    look, blink: spec.noBlink ? 0 : ACT.blink(t, spec.seed), mouth: ACT.mouthAt(spec, t, face),
    flip, hold: spec.hold, over: spec.id==='dad' && F.slipSpecs!==undefined ? {...spec.over,slipSpecs:F.slipSpecs} : spec.over,
  };
  if (opts.flip) { opts.headTurn = -opts.headTurn; if (opts.look) opts.look = [-opts.look[0], opts.look[1]]; }
  const anchor = ACT.anchor(spec.id, x, y, spec.s);
  anchor.dir = dir;
  return { opts, anchor, events };
};

ACT.STANDING = new Set(['idle', 'talk', 'wave', 'point', 'shrug', 'facepalm', 'cheeks', 'shock', 'think', 'cross', 'hips', 'reach', 'typing', 'hug', 'cry', 'present', 'stare', 'scratch', 'lookAround', 'doubleTake', 'nod', 'shake', 'worried', 'smug', 'laugh', 'wink', 'hold']);
// draw an actor (+ its contact shadow and clip events like dust), return the anchor
ACT.draw = function (ctx, spec, lt, t = lt, o = {}) {
  const E = ACT.eval(spec, lt, t, o.others || {});
  spec._anchor = E.anchor;
  if (o.shadow !== false && !E.opts.pose.sit) {
    const lift = Math.max(0, spec.y - E.anchor.y);
    const w = CP.halfWidth(spec.id, spec.s, 'idle') * 1.3 * (1 - Math.min(.6, lift / (spec.s * 3)));
    if (typeof LIGHT !== 'undefined' && LIGHT.contact) LIGHT.contact(ctx, E.anchor.x, spec.y + 2 * U, w, .5 * (1 - Math.min(.7, lift / (spec.s * 3))));
    else { ctx.save(); ctx.fillStyle = 'rgba(40,20,40,.18)'; ellipse(ctx, E.anchor.x, spec.y + 2 * U, w, w * .16); ctx.fill(); ctx.restore(); }
  }
  if (spec.id === 'button') CP.drawDog(ctx, { x: E.opts.x, y: E.opts.y, s: spec.s, face: typeof E.opts.face === 'string' ? E.opts.face : 'happy', t, flip: E.opts.flip });
  else CP.draw(ctx, E.opts);
  if (typeof FX !== 'undefined' && o.fx !== false) {
    for (const [te, kind, ex, ey] of E.events) {
      if (lt - te < 0 || lt - te > 1.2) continue;
      if (kind === 'dust-run' && FX.dust) FX.dust(ctx, lt, { t0: te, x: ex, y: ey, kind: 'run', s: spec.s / S0, seed: te * 10 });
      if (kind === 'dust-land' && FX.dust) FX.dust(ctx, lt, { t0: te, x: ex, y: ey, kind: 'land', s: spec.s / S0, seed: te * 10 });
      if (kind === 'impact' && FX.impactStar) FX.impactStar(ctx, lt, { t0: te, x: ex, y: ey, r: spec.s * .9, n: 9 });
    }
  }
  return E.anchor;
};

// draw several actors back to front (by feet y), each can look at the others by id
ACT.drawAll = function (ctx, specs, lt, t = lt, o = {}) {
  const by = {}; for (const s of specs) by[s.id] = s;
  const order = specs.slice().sort((a, b) => (a.z ?? a.y) - (b.z ?? b.y));
  const anchors = {};
  for (const s of order) if(!o.single || s.id===o.single) anchors[s.id] = ACT.draw(ctx, s, lt, t, Object.assign({}, o, { others: by }));
  return anchors;
};
