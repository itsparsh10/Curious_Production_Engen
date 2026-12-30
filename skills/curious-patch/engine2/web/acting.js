// =====================================================================================
//  ACTING (v10.2): character personality on top of the physical layer. Loaded after physics.js.
//  - PHYS.WALKSTYLE: walk personalities (normal, nervous, proud, excited, angry, tired, late, sneak). They change the
//    stride, the step lift, the arms, the lean, the head and the hip height. The gait planner still places every
//    foot, so a style never makes a planted foot slide (the motion QA checks it).
//  - PERSONA: per-character amplitude and timing (gesture size, how fast the body follows the eyes, stillness).
//  - Gesture clips: pointAt, stopPalm (hand toward the camera, palm enlarged in perspective), innocent (hands behind
//    the back), lean (toward someone, optional hand at the mouth), deflate, gloat (hands on hips, chin up), shrugGrin,
//    cover (hide something behind the back), fist (a small victory pump), eyebrow (one raised brow via headTilt).
//  All clips are pure functions of clip time.
// =====================================================================================
PHYS.WALKSTYLE = {
  normal:  {},
  nervous: { stride: .78, lift: .7, arm: .5, armBase: -.06, lean: -.02, nod: .07, tilt: .04, glance: 'back', speed: .8 },
  proud:   { stride: 1.08, lift: .9, arm: 1.25, armBase: .12, lean: -.035, nod: -.13, speed: .9 },
  excited: { stride: 1.05, lift: 1.45, arm: 1.35, bounce: .16, nod: -.05, speed: 1.15 },
  angry:   { stride: 1.12, lift: .75, arm: .55, armBase: .1, lean: .07, nod: .12, speed: 1.1 },
  tired:   { stride: .78, lift: .5, arm: .42, lean: .05, nod: .18, crouch: .09, speed: .7 },
  late:    { kind: 'run', lean: .1, nod: -.04, speed: 1.1 },
  sneak:   { stride: .72, lift: 1.4, arm: .3, armBase: .55, crouch: .28, lean: .02, glance: 'both', speed: .6 },
};
// per-character acting (merged into the motion.js persona table): body = how long after the head the shoulders
// follow (s), amp = gesture size, still = how willing the character is to stay still (1 = holds a pose)
const _ACT_EXTRA = {
  pip:  { body: 3 / 30, amp: 1.15, still: .6 },
  mom:  { body: 7 / 30, amp: .8, still: 1 },
  dad:  { body: 4 / 30, amp: 1.25, still: .7 },
  mina: { body: 5 / 30, amp: .9, still: .9 },
};
for (const id in ACT.PERSONA) Object.assign(ACT.PERSONA[id], { body: 5 / 30, amp: 1, still: .8 }, _ACT_EXTRA[id] || {});
ACT.personaOf = id => ACT.PERSONA[id] || ACT.PERSONA.pip;
// apply a walk style to a travel frame (called by PHYS.travel). fl, fr: the feet, G: the gait plan, t: clip time
PHYS.styleWalk = function (f, S, G, t, st, to, fl, fr) {
  if (!S || !Object.keys(S).length) return f;
  const A = ACT.personaOf(st.id).amp, sL = fl.plant ? 0 : Math.sin(Math.PI * fl.u), sR = fr.plant ? 0 : Math.sin(Math.PI * fr.u);
  const k = smooth(clamp(t / .25)) * (smooth(clamp((G.dur - t) / Math.min(.30,G.dur*.38))));          // eases in from the start, out at the stop
  if (S.arm !== undefined) { const swing=lerp(1,S.arm,k); f.pose.aL = .07 + (f.pose.aL - .07) * swing; f.pose.aR = .07 + (f.pose.aR - .07) * swing; f.pose.qL *= swing; f.pose.qR *= swing; }
  if (S.armBase) { f.pose.aL += S.armBase * k * A; f.pose.aR += S.armBase * k * A; }
  if (S.lean) f.lean += G.dir * S.lean * k;
  if (S.nod) f.headNod = (f.headNod || 0) + S.nod * k;
  if (S.tilt) f.headTilt = (f.headTilt || 0) + S.tilt * Math.sin(t * 5) * k;
  const cr = (S.crouch || 0) * k + (S.bounce ? S.bounce * (1 - Math.max(sL, sR)) * k : 0);
  if (cr) f.pose.crouch = (f.pose.crouch || 0) + cr;
  if (S.glance) {
    const y = st.y - st.s * 2.4, ahead = [to[0] + G.dir * 400 * U, y], back = [st.x - G.dir * 600 * U, y], side = [to[0], y + 200 * U];
    const L = [[0, ahead]], per = S.glance === 'both' ? .9 : 1.25;
    for (let g = .45, n = 0; g < G.Dt - .3; g += per, n++) { L.push([g, S.glance === 'both' && n % 2 ? side : back]); L.push([g + .38, ahead]); }
    f.looks = L;
  }
  return f;
};
// travel dur for a style: the style's speed scales the default walking speed
PHYS.styleSpeed = p => (PHYS.WALKSTYLE[p.style] || {}).speed || 1;

// Dad's optional glasses beat. Use the outside temple, keep the centre of the eyes clear.
ACT.CLIPS.adjustSpecs={
  dur:p=>p.dur??1.05,
  pose(t,p,st,d){
    const u=st.g?.u||st.s, [x,y]=_head(st), z=clamp(t/(p.dur??1.05));
    const k=smooth(clamp(z/.4))*smooth(clamp((1-z)/.38));
    const slip=smooth(clamp(z/.29))*smooth(clamp((.6-z)/.18));
    const right=p.hand!=='L', at=[x+(right?1:-1)*(p.watch?1.03:.80)*u,y+(p.watch?.15:.10)*u];
    const target=_reach2(st,right?null:at,right?at:null,{front:true,overHead:true});
    // Reach the temple from outside even when atan2 wraps just past vertical.
    const armKey=right?'aR':'aL';
    if(ACT.STYLE==='rigid' && target[armKey]<-Math.PI/2)target[armKey]+=2*Math.PI;
    return {pose:mixv({..._P0,front:true,overHead:true},target,k),worldLR:true,
      headNod:.15*k,headTilt:(right?-1:1)*.04*k,slipSpecs:slip};
  },end:(p,st)=>st
};
// ---------- gesture clips ----------
const _actSide = (p, st, target) => p.hand ? (p.hand === 'R' ? 1 : -1) : (target ? (Math.sign(target[0] - st.x) || 1) : 1);
Object.assign(ACT.CLIPS, {
  // pointAt { target: [x, y] | id-less world point, hand 'R'|'L' (world, default the target side), jab: true }
  //   the arm rises on the target's side and aims at it; a small jab forward on arrival; the head looks at it
  pointAt: {
    dur: () => Infinity,
    pose(lt, p, st) {
      const T = p.target || [st.x + 500 * U, st.y - st.s * 2.2], side = _actSide(p, st, T), key = side > 0 ? 'R' : 'L', g = st.g || CP.metrics(st.id, st.s);
      const sx = st.x + side * (g.px + g.armW * .5), sy = st.y + g.ay + g.armW * .3, dx = Math.abs(T[0] - sx), dy = T[1] - sy;
      const aim = clamp(Math.atan2(dx, dy), .25, 2.9), k = backOut(clamp(lt / .22), 1.8) * ACT.personaOf(st.id).amp ** .3;
      const jab = p.jab === false ? 0 : .12 * Math.exp(-lt * 9) * Math.sin(lt * 25);
      const f = { pose: Object.assign({}, _P0), worldLR: true, looks: [[0, T]] };
      f.pose['a' + key] = lerp(.07, aim, Math.min(1, k)) + jab; f.pose['q' + key] = .25 * k;
      f.pose['a' + (side > 0 ? 'L' : 'R')] = .12;
      f.lean = side * .045 * k; f.headNod = -.04 * k;
      return f;
    },
    end: (p, st) => st,
  },
  // stopPalm { hand, k (palm size, .9) }: the hand comes straight at the camera, palm out (perspective: bigger)
  stopPalm: {
    dur: () => Infinity,
    pose(lt, p, st) {
      // v10.2 review: the first version snapped in .2 s with an overshoot (a 200 px hand pop) and the big palm
      // crossed the eye line; now it travels over .34 s and the palm stops in front of the chest, below the eyes
      const side = p.hand === 'L' ? -1 : 1, key = side > 0 ? 'R' : 'L', k = smooth(clamp(lt / .34));
      const f = { pose: Object.assign({}, _P0, { front: k > .35 }), worldLR: true };
      f.pose['a' + key] = .22 * k + .07; f.pose['q' + key] = 1.15 * k; f.pose['s' + key] = lerp(1, .62, k); f.pose['palm' + key] = (p.k ?? .85) * smooth(clamp((lt - .12) / .22));
      f.lean = .03 * k; f.headNod = -.06 * k;
      return f;
    },
    end: (p, st) => st,
  },
  // innocent: hands behind the back, rocks a little on the feet, eyes up and away; the picture of "it wasn't me"
  innocent: {
    dur: () => Infinity, blend: .3,
    pose(lt, p, st) {
      const k = smooth(clamp(lt / .3)), dir = p.dir ?? 1;
      const f = { pose: Object.assign({}, _P0, { aL: .08, aR: .08, qL: -.85 * k, qR: -.85 * k }), worldLR: true };
      f.lean = Math.sin(lt * 3.2) * .03 * k; f.headTilt = dir * .1 * k + Math.sin(lt * 1.6) * .03;
      f.looks = [[0, [st.x + dir * 300 * U, st.y - st.s * 4.2]]];
      return f;
    },
    end: (p, st) => st,
  },
  // cover { hand }: hides something behind the back with one arm, the other hand waves it off
  cover: {
    dur: () => Infinity,
    pose(lt, p, st) {
      const side = p.hand === 'L' ? -1 : 1, key = side > 0 ? 'R' : 'L', oth = side > 0 ? 'L' : 'R', k = smooth(clamp(lt / .2));
      const f = { pose: Object.assign({}, _P0), worldLR: true };
      f.pose['a' + key] = .1; f.pose['q' + key] = -1.0 * k;
      f.pose['a' + oth] = .55 * k + Math.sin(lt * 14) * .12 * k; f.pose['q' + oth] = .4 * k;
      f.lean = -side * .04 * k; f.headTilt = side * .08 * k;
      return f;
    },
    end: (p, st) => st,
  },
  // lean { dir: world side, k, mouth: true (a hand at the mouth, a "secret" / taunt) }
  lean: {
    dur: () => Infinity, blend: .28,
    pose(lt, p, st) {
      const dir = p.dir ?? 1, k = smooth(clamp(lt / (p.t ?? .45))) * (p.k ?? 1), f = { pose: Object.assign({}, _P0, { aL: .12, aR: .12 }), worldLR: true };
      f.lean = dir * .15 * k; f.headTilt = dir * .12 * k; f.headNod = .05 * k;
      if (p.mouth) { const [hx, hy] = _head(st), u = st.g ? st.g.u : st.s; const P = _reach2(st, dir < 0 ? [hx - u * .2, hy + u * .3] : null, dir > 0 ? [hx + u * .2, hy + u * .3] : null, { front: true, overHead: true }); Object.assign(f.pose, mixv(f.pose, P, k)); }
      if (p.hips) { const g = st.g, y = g.tY + g.tH * .92; const P = _reach2(st, dir > 0 ? [-g.tW * .52, y] : null, dir < 0 ? [g.tW * .52, y] : null); for (const kk of ['aL', 'eL', 'aR', 'eR', 'sL', 'sR']) if (P[kk] !== undefined && P[kk] !== 0) f.pose[kk] = lerp(f.pose[kk] ?? 0, P[kk], k); }
      return f;
    },
    end: (p, st) => st,
  },
  // deflate: the pride goes out of him: arms drop, the head sinks, the body shortens a little
  deflate: {
    dur: () => Infinity, blend: .35,
    pose(lt, p, st) { const k = smooth(clamp(lt / .5)); return { pose: Object.assign({}, _P0, { aL: lerp(.2, .03, k), aR: lerp(.2, .03, k) }), headNod: .22 * k, squash: .025 * k, lean: .02 * k, worldLR: true }; },
    end: (p, st) => st,
  },
  // gloat: hands on hips, chest out, chin up (Dad's "nothing to it")
  gloat: {
    dur: () => Infinity, blend: .25,
    pose(lt, p, st) {
      const g = st.g, u = g.u, y = g.tY + g.tH * .92, k = backOut(clamp(lt / .3), 1.5);
      const P = _reach2(st, [-g.tW * .52, y], [g.tW * .52, y]);
      return { pose: mixv(Object.assign({}, _P0), P, Math.min(1, k)), headNod: -.16 * k, squash: -.025 * k, lean: Math.sin(lt * 2.4) * .02, worldLR: true };
    },
    end: (p, st) => st,
  },
  // shrugGrin: a sheepish shrug, shoulders up and palms out, the head tilts (the embarrassed recovery)
  shrugGrin: {
    dur: () => Infinity,
    pose(lt, p, st) { const k = backOut(clamp(lt / .25), 1.6); return { pose: Object.assign({}, _P0, { aL: .78 * k, aR: .78 * k, qL: .55 * k, qR: .55 * k, wL: .3, wR: .3 }), headTilt: (p.dir ?? 1) * .14 * k, squash: -.03 * k, worldLR: true }; },
    end: (p, st) => st,
  },
  // fist: a small victory pump on one side
  fist: {
    dur: p => p.dur ?? Infinity,
    pose(lt, p, st) { const side = p.hand === 'L' ? -1 : 1, key = side > 0 ? 'R' : 'L', k = backOut(clamp(lt / .16), 2), pump = Math.max(0, Math.sin(Math.min(lt, .9) * 14)) * Math.exp(-lt * 2.5); const f = { pose: Object.assign({}, _P0), worldLR: true }; f.pose['a' + key] = .5 + .9 * k + .25 * pump; f.pose['q' + key] = .45 * k; f.squash = -.02 * pump; f.headNod = -.06 * k; return f; },
    end: (p, st) => st,
  },
});
for (const n of ['pointAt', 'stopPalm', 'innocent', 'cover', 'lean', 'deflate', 'gloat', 'shrugGrin', 'fist']) ACT.STANDING.add(n);
Object.assign(_LOCO, { pointAt: .4, stopPalm: .3, innocent: .3, cover: .4, lean: .3, deflate: .2, gloat: .3, shrugGrin: .4, fist: .3 });
