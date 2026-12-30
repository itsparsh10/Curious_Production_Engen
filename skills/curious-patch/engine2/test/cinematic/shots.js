// =====================================================================================
//  Engine 2 cinematic suite (v10.5): the ten physical tests T1-T10 directed as short scenes, one source for both
//  formats. The physical events are the same clips and props as the motion suite (contact authored once); what is
//  new is the acting (personality clips, eyelines, reactions), the colour treatment (LOOK C), the camera director
//  (CAMDIR: sizes by story intent, swept bounds, inserts, reaction cuts) and real voice lines placed by the scene
//  (window.VOICE_AT -> tools/voice_place.py). Each block keeps ONE timeline across its cuts, so a cut never resets
//  a pose, a prop or a face (cut on action preserves the phase).
// =====================================================================================
const LONG = FORMAT === 'long';
const SZ = (s, l) => LONG ? l : s;
const A = (id, o) => ACT.make(id, Object.assign({ gesture: false, speaks: 'auto' }, o));
const G = id => CP.metrics(id, S0), LW = id => G(id).tW / 2;
const BR = SPOTS('bedroom'), KT = SPOTS('kitchen'), HW = SPOTS('hallway'), LV = SPOTS('lava', { level: .7 });
const DX = CX - 540 * U;                                  // the long layout is the short one moved right by this
const {shots:SHOTS,suite:SUITE,voiceAt:VOICE_AT,cues:CUES}=STORY;
EP.cleanSingles=true;
const HOLD = LONG ? .35 : 0;                              // long form: a beat longer on reactions
const LD = i => (typeof LINES !== 'undefined' && LINES[i]) ? LINES[i].dur : 1.6;   // the real line length (tts)
const CD = CAMDIR;
// a word's start inside line i, in block time (falls back to a share of the planned line length before alignment)
const wordIn = (i, word, share, a) => { try { const w = _WORDS.find(w => w.line === i && w.w.replace(/[^A-Za-z]/g, '').toUpperCase() === word); if (w) return w.s - a; } catch (e) { } return null; };
// Keep cut timing, portrait scale budgets and single-person coverage identical to production.
const actionText={
  T1:[[3.18,'WHOOSH!'],[3.87,'PLUNK!']], T2:[[.93,'THUMP'],[4.88,'POP!']],
  T3:[[2.28,'BONK!'],[3.27,'BOING!']], T4:[[1.29,'SWISH!'],[3.53,'WOBBLE']],
  T5:[[3.45,'TING!'],[6.6,'SQUISH!'],[8.18,'POOF!']],
  T6:[[1.76,'DING!']], T7:[[.35,'TAP TAP'],[1.59,'TICK!'],[4.44,'SKID!']],
  T8:[[3.13,'SLIP!'],[4.3,'PHEW!']], T9:[[3.46,'CREAK'],[5.57,'PLOP!']],
  T10:[[4.36,'BUBBLE']]
};
function block(id,name,dur,build){
  return BLOCK(id,name,dur,base=>{
    const b=build(base);
    for(const row of b.shots){
      const src=row[2];
      row[2]=(tl,sl)=>{
        const o=src(tl,sl),previous=o.ui;
        return {...o,ui:(ctx,l,t)=>{
          if(previous)previous(ctx,l,t);
          for(const [at,text] of actionText[id]||[]){
            const t0=base+at, len=.66;
            if(t<t0||t>=t0+len||EP.captions===false||CHUNKS.some(c=>c.s<t0+len&&c.e>t0))continue;
            FX.word(ctx,t,{text,t0,dur:len,x:CX,y:!LONG&&text==='SLIP!'?H*.78:CAPCFG.y,size:CAPCFG.size*1.14,style:'white',tilt:-.045,shake:.32});
          }
        }};
      };
    }
    return {...b,direct:true};
  });
}
// ============================== T1 Pip picks up the dirty sock and throws it into the basket ==============================
block('T1', 'SOCK PICKUP + THROW', 6.2 + HOLD, a => {
  const y = BR.center[1], x = BR.center[0] + SZ(40, 0) * U, sw = 100 * U * 1.25, sock = [x + SZ(250, 290) * U, y - .52 * sw / 1.25], bx = x - SZ(320, 440) * U;
  const pip = A('pip', { x, y, face: 'happy', faces: [[.45, 'confused'], [1.05, 'determined'], [2.35, 'determined'], [4.45, 'grin']],
    looks: [[0, 'cam'], [.38, [sock[0] - 40 * U, y - 30 * U]]],
    do: [[0, 'idle'], [1.05, 'pickup', { at: .55, thenLook: [1.1, [bx, y - 170 * U]] }], [2.85, 'toss', { at: .36, after: 'cam' }], [4.45, 'fist', { hand: 'R' }]] });
  const props = [{ id: 'sock', story: true, draw: PROP.sock({ mirror: true }), w: sw, at: sock, rot: -Math.PI / 2, grip: [.2 * sw, -1.11 * sw], heldRot: 0, noShadow: true, grab: { by: 'pip', hand: 'R' }, release: { into: 'basket', h: 250 * U, dur: .55, rot: .25, spin: 2.2 } },
                 { id: 'basket', story: true, draw: PROP.basket(), w: 270 * U, at: [bx, y + 6 * U], container: { open: .8, fill: .9 } }];
  const base = { set: 'bedroom', actors: [pip], props, focus: 'pip' };
  const msPip = CD.shot('dialogue', { actors: [pip], t0: 0, t1: 1, lead: 1 });
  const insertSock = CD.shot('insert', { prop: props[0], frac: SZ(.30, .3), dx: SZ(-58,0)*U, dy: -60 * U });
  const mws = CD.shot('action', { actors: [pip], t0: 1.6, t1: 2.8, points: [[bx, y]] });
  const wide = CD.shot('action', { actors: [pip], t0: 2.8, t1: 3.5, points: [[bx - 160 * U, y], [bx, y - 300 * U]] });
  const insertBasket = CD.shot('insert', { at: [bx, y - 150 * U], size: 300 * U });
  const mcu = CD.shot('emotion', { actors: [pip], t0: 4.4, t1: 5.8, lead: -1 });
  return {
    lines: [[0, .5], [1, 4.5]], cues: [[4.47, 'ding', .45]],
    shots: [
      [0, 1.05, (tl, sl) => Object.assign({}, base, { cam: CD.move(msPip, CD.shot('dialogue', { actors: [pip], t0: 0, t1: 1, lead: 1, zMul: 1.08 }), sl, .3, 1.05) }), { sub: 'notice' }],
      [1.05, 1.95, () => Object.assign({}, base, { cam: insertSock, focus: [sock[0], sock[1] - 40 * U] }), { sub: 'insert: reach + grip' }],
      [1.95, 2.95, () => Object.assign({}, base, { cam: mws }), { sub: 'examine, look at basket' }],
      [2.95, 3.72, () => Object.assign({}, base, { cam: wide }), { sub: 'wind-up + throw', long: 'merge' }],
      [3.72, 4.45, (tl, sl) => Object.assign({}, base, { cam: CD.shake(insertBasket, tl, 3.4 + .55, 6 * U, .18), focus: [bx, y - 120 * U] }), { sub: 'insert: basket entry', long: 'merge' }],
      [4.45, 6.2 + HOLD, () => Object.assign({}, base, { cam: mcu }), { sub: 'satisfaction' }],
    ] };
});
// ============================== T2 Mom finds the sock: the accusation ==============================
block('T2', 'MOM FINDS THE SOCK', 6.6 + HOLD, a => {
  const y = BR.center[1], mx = BR.center[0] + SZ(150, 120) * U, sw = 100 * U * 1.25, sx = mx - 165 * U - 1.11 * sw, px = BR.center[0] - SZ(420, 520) * U;
  const m = G('mom');
  const mom = A('mom', { x: mx, y, flip: true, face: 'blank', faces: [[.9, 'suspicious'], [2.2, 'disappointed'], [2.6, 'suspicious']],
    looks: [[0, 'pip'], [.42, [sx + .55 * sw, y - 20 * U]]],
    do: [[0, 'stare', {}], [1.15, 'pickup', { at: .55, hand: 'L', lift: [mx - 150 * U, y + m.hY + m.hh * .62], thenLook: [1.32, 'pip'] }], [4.7, 'pointAt', { target: [px, y - 330 * U], hand: 'R' }]] });
  const pip = A('pip', { x: px, y, face: 'happy', faces: [[2.45, 'nervous'], [3.7, 'guilty'], [4.8, 'nervous']],
    looks: [[0, [px + 200 * U, y - 600 * U]], [2.5, 'mom'], [3.9, [px - 200 * U, y - 300 * U]], [4.75, 'mom']],
    do: [[0, 'idle'], [3.8, 'scratch', { hand: 'L' }], [4.8, 'innocent', { dir: -1 }]] });
  // v10.2: Mom faces left, so the sock lies mirrored (cuff toward her) and its grip (the cuff) sits where her hand
  // reaches, 165 px in front of her (the v10.1 suite distance); before, the cuff was 389 px away and the hand fell 154 px short
  const props = [{ id: 'sock', story: true, draw: PROP.sock({ col: '#F4F1E8', stripe: '#7FB8FF' }), w: sw, at: [sx, y - .52 * sw / 1.25], rot: Math.PI / 2, grip: [-.2 * sw, -1.11 * sw], heldRot: 0, noShadow: true, grab: { by: 'mom', hand: 'L' } }];
  const base = { set: 'bedroom', actors: [mom, pip], props, focus: 'mom' };
  const est = CD.shot('twoShot', { actors: [mom, pip], frac:SZ(.67,.74), t0: 0, t1: 1 });
  const ins = CD.shot('insert', { prop: props[0], frac: SZ(.34, .28), dy: -50 * U });
  const mcuMom = CD.shot('emotion', { actors: [mom], t0: 2, t1: 3.4, lead: -1, dx: -18 * U, zMul: .86 });
  const mcuPip = CD.shot('emotion', { actors: [pip], t0: 3.5, t1: 4.6, lead: 1 });
  const two = CD.shot('twoShot', { actors: [mom, pip], t0: 4.6, t1: 6.4 });
  return {
    lines: [[2, 2.45], [3, 3.95]], cues: [[.92, 'heartbeat', .3], [4.72, 'pop', .35]],
    shots: [
      [0, 1.15, () => Object.assign({}, base, { cam: est }), { sub: 'Mom notices' }],
      [1.15, 1.95, () => Object.assign({}, base, { cam: ins, focus: [sx + .55 * sw, y - 60 * U] }), { sub: 'insert: the evidence', long: 'merge' }],
      [1.95, 3.55, (tl, sl) => Object.assign({}, base, { cam: CD.move(mcuMom, Object.assign({}, mcuMom, { z: mcuMom.z * 1.08 }), sl, .4, 1.5) }), { sub: 'examines, accuses' }],
      [3.55, 4.65, () => Object.assign({}, base, { cam: mcuPip, focus: 'pip' }), { sub: 'Pip guilty' }],
      [4.65, 6.6 + HOLD, () => Object.assign({}, base, { cam: two }), { sub: 'the point' }],
    ] };
});
// ============================== T3 Bed launch: mattress, ceiling, rebound, landing, the room reacts ==============================
block('T3', 'BED LAUNCH + CEILING', 6.0 + HOLD, a => {
  const g = G('pip'), x = BR.bed[0], y = BR.bed[1], CEIL = -60 * U, Hc = y - CEIL - g.totalH, pre = .32, D = 34 * U, by = FLOOR - 20 * U, t0 = 1.75;
  const jp = { h: Hc + 260 * U, dur: 1.25, pre, ceil: Hc, hold: 2, rebound: .3, settle: .5, seeFace: 'shock', hitFace: 'dizzy' };
  const J = PHYS.jumpPlan(jp, { id: 'pip', x, y, s: S0 }), tImp = t0 + J.pre + J.tc, tLand = t0 + J.pre + J.tAir;
  const surf = l => { if (l < 0) return 0; if (l < J.pre) return D * smooth(l / J.pre); const ta = l - J.pre; if (ta < J.tAir) return D * Math.exp(-ta * 14) * Math.cos(ta * 22); const u = ta - J.tAir; return 1.6 * D * Math.exp(-u * 5) * Math.sin(u * 14); };
  jp.surf = surf;
  const pip = A('pip', { x, y, face: 'determined', faces: [[.0, 'determined'], [tLand + .55, 'dizzy']], looks: [[0, 'cam'], [1.3, [x, CEIL + 200 * U]]], do: [[0, 'idle'], [t0, 'jump', jp]] });
  const mob = [x + 40 * U, CEIL + 10 * U];                  // the star mobile hangs above the bed: the head brushes it
  const swing = tl => tl < tImp ? 0 : .55 * Math.exp(-(tl - tImp) * 1.6) * Math.sin((tl - tImp) * 7.5);
  const world = (c, tl) => { c.save(); c.translate(mob[0], mob[1]); PROP.starMobile({ swing: swing(tl), len: 120 * U })(c, 150 * U); c.restore(); if (tl > tLand) FX.symbol(c, tl, { kind: 'dizzy', t0: tLand + .1, ...FX.headOf('pip', x, y, S0), dur: 1.8 }); if (tl > tImp && tl < tImp + .6) FX.impactStar && FX.impactStar(c, tl, { t0: tImp, x: x + 70 * U, y: CEIL + 14 * U, r: 52 * U, n: 8 }); };
  const base = tl => ({ set: 'bedroom', setO: { bedSquash: surf(tl - t0) / ((by - y) * .22) }, actors: [pip], world, focus: 'pip' });
  const ms = CD.shot('dialogue', { actors: [pip], t0: 0, t1: 1.6, lead: 0, zMul: SZ(1.15, 1.1) });
  // the crane: the camera follows the jump vertically (lagged, smoothed), sized for the body, the ceiling enters
  // the top of the frame as he rises (the v10.1 long version framed the whole room and Pip was 1/5 of the height)
  const zc = H * SZ(.415, .5) / g.totalH;
  const crane = tl => { let s = 0; for (let k = 0; k <= 6; k++) { const e = ACT.eval(pip, Math.max(0, tl + .026 * (3-k)), tl); s += e.opts.y; } const ry = s / 7; const cy = Math.max(CEIL + .5 * H / zc - 170 * U, Math.min(ry - g.totalH * .55, y - g.totalH * .4)); return CAM.base({ x, y: cy, z: zc }); };   // 170 px of ceiling stay in frame at the top
  const mcu = CD.shot('emotion', { actors: [pip], t0: tLand + .4, t1: 5.8, lead: 0 });
  return {
    lines: [[4, .15], [5, tLand + .6]], cues: [[t0 + .05, 'creak', .4], [t0 + pre, 'spring', .55], [tLand + .1, 'wobble', .35]],
    shots: [
      [0, t0, (tl, sl) => Object.assign(base(tl), { cam: CD.move(ms, Object.assign({}, ms, { z: ms.z * 1.1 }), sl, .5, t0) }), { sub: 'preparation' }],
      [t0, tLand + .45, tl => Object.assign(base(tl), { cam: CD.shake(crane(tl), tl, tImp, 10 * U, .2) }), { sub: 'launch, ceiling, fall, landing' }],
      [tLand + .45, 6.0 + HOLD, tl => Object.assign(base(tl), { cam: mcu }), { sub: 'dizzy reaction' }],
    ] };
});
// ============================== T4 Obby: route, run, jump, edge landing, teeter, relief ==============================
block('T4', 'OBBY EDGE LANDING', 6.6 + HOLD, a => {
  const L = LW('pip'), y0 = LV.l[1], hi = LV.high2, edge = hi[0] - 140 * U, at = [edge + 8 * U, hi[1]], out = -1;
  const takeoff = hi[0] - 330 * U, land = [at[0] - out * L / 2, hi[1]], tR = 1.0, tJ = tR + .62;
  const jp = { to: land, h: (y0 - hi[1]) + 110 * U, dur: .7, pre: .1, settle: .12 }, tT = tJ + ACT.CLIPS.jump.dur(jp, { id: 'pip', x: takeoff, y: y0, s: S0 }), tLand = tJ + jp.pre + PHYS.jumpPlan(jp, { id: 'pip', x: takeoff, y: y0, s: S0 }).tAir;
  const pip = A('pip', { x: takeoff - 380 * U, y: y0, face: 'determined', faces: [[tLand + .05, 'panic'], [tT + 1.15, 'relieved']], looks: [[0, [hi[0], hi[1] - 80 * U]]],
    do: [[0, 'idle'], [tR, 'run', { to: takeoff, dur: .62 }], [tJ, 'jump', jp], [tT, 'teeter', { at, out, dur: 1.65, lookBack: [takeoff - 100 * U, y0 - 200 * U] }], [tT + 1.65, 'idle']] });
  const world = (c, tl) => { if (tl > tLand) { FX.dust(c, tl, { kind: 'land', t0: tLand, x: land[0], y: hi[1], s: 1, seed: 3 }); for (let i = 0; i < 3; i++) if (tl > tLand + i * .12) FX.dust(c, tl, { kind: 'puff', t0: tLand + i * .12, x: hi[0] - 60 * U + i * 60 * U, y: hi[1] + 360 * U, s: .7, col: '#FFB040', seed: 9 + i }); } };
  const base = { set: 'lava', setO: { level: .7 }, actors: [pip], world, focus: 'pip' };
  const est = CD.shot('establish', { actors: [pip], t0: 0, t1: 0, points: [[hi[0] + 120 * U, hi[1]], [takeoff, y0]] });
  const act = CD.shot('action', { actors: [pip], t0: tR, t1: tLand, points: [[hi[0] + 60 * U, hi[1]]] });
  const ms = CD.shot('walk', { actors: [pip], t0: tT, t1: tT + 1.0, points: [[edge - 30 * U, hi[1] + 120 * U]], lead: -1 });
  const foot = CD.shot('foot', { at: [edge + 10 * U, hi[1] - 40 * U], size: 115 * U });
  const mcu = CD.shot('emotion', { actors: [pip], t0: tT + 1.4, t1: tT + 2.2 });
  return {
    lines: [[6, tLand + .15], [7, tT + 1.75]], cues: [[tLand + .2, 'wobble', .4], [tT + 1.7, 'ding', .35]],
    shots: [
      [0, tR + .2, () => Object.assign({}, base, { cam: est }), { sub: 'the route' }],
      [tR + .2, tLand + .1, () => Object.assign({}, base, { cam: act }), { sub: 'run + jump', long: 'merge' }],
      [tLand + .1, tLand + .75, () => Object.assign({}, base, { cam: ms }), { sub: 'edge landing' }],
      [tLand + .75, tLand + 1.3, () => Object.assign({}, base, { cam: foot, focus: [edge, hi[1] - 40 * U] }), { sub: 'insert: foot on the edge' }],
      [tLand + 1.3, tT + 1.65, () => Object.assign({}, base, { cam: ms }), { sub: 'recovery' }],
      [tT + 1.65, 6.6 + HOLD, () => Object.assign({}, base, { cam: mcu }), { sub: 'relief' }],
    ] };
});
// ============================== T5 The floor becomes lava: golden-sock foot, pillow route, final leap ==============================
block('T5', 'FLOOR IS LAVA: PILLOW HOP', 10.4 + HOLD, a => {
  const L = LW('pip'), y = BR.center[1], n = 4, sp = SZ(232, 290) * U, pw = 190 * U, PH = .5, h0 = pw * PH;
  const xR = BR.center[0] + SZ(150, 260) * U, pads = [...Array(n)].map((_, i) => [xR - i * sp, y]);      // right to left, toward the bed
  const land = [0, -18, 22, -6].map(v => v * U), foot = 'l', off = -L / 2, hop0 = 4.3;
  const path = pads.slice(1).map((p, i) => [p[0] + land[i + 1], p[1] - h0]);
  const hp = { path, foot, hop: .55, h: 120 * U, contact: .45 };
  const st0 = { id: 'pip', x: pads[0][0] + land[0] - off, y: y - h0 + 26 * U, s: S0 };
  const H5 = PHYS.hopPlan(hp, st0), DEP = 26 * U, tEnd = hop0 + H5.dur;
  // cushion 2 tilts (the foot lands off centre), cushion 3 sinks into the heat while he is on it
  // the sink pauses for the take-off crouch (.2 s after the hop ends: his feet are planted on it) and carries on after
  const tw3 = l => l < H5.dur ? l : l < H5.dur + .2 ? H5.dur : l - .2;
  const sink3 = l => { const m = tw3(l); return m < H5.contacts[3][0] ? 0 : 42 * U * smooth(clamp((m - H5.contacts[3][0]) / .8)); };
  const sink = (i, l) => (i === 0 && l < H5.contacts[0][1] ? DEP : PHYS.hopSink(H5, i, l, DEP)) + (i === 3 ? sink3(l) : 0);
  hp.surf = (i, l) => sink(i, l) - (i === 0 ? DEP : 0);
  const bedJ = { to: [BR.bed[0] + 80 * U, BR.bed[1]], h: 150 * U, dur: .6, pre: .14, settle: .3 };
  const tLeap = tEnd;            // v10.2: the leap starts when the hop (with its settle) has ended: no truncated clip
  const pip = A('pip', Object.assign({}, st0, { face: 'nervous', faces: [[3.2, 'determined'], [tLeap + 1.0, 'relieved']], over: { shoeL: '#FFC93C', soleGlow: '#FFE89A' },
    looks: [[0, 'mina'], [2.1, [pads[0][0], y + 80 * U]], [3.3, [pads[0][0] - 20 * U, y - 40 * U]], [4.1, [pads[3][0], y - 80 * U]]], do: [[0, 'idle'], [hop0, 'hop', hp], [tLeap, 'jump', bedJ]] }));
  const mina = A('mina', { x: BR.center[0] + SZ(440, 560) * U, y: BR.center[1] - 60 * U, face: 'mischief', faces: [[1.4, 'smug']], looks: [[0, 'cam'], [1.2, 'pip']], do: [[0, 'pointAt', { target: [pads[1][0], y], hand: 'L' }]], z: 0 });
  const lavaK = tl => smooth(clamp((tl - 1.2) / 2.0));
  const lavaTint = tl => 1 - smooth(clamp((tl - 1.2) / 1.2)) * .0;
  const world = (c, tl) => {
    if (tl > 3.25 && tl < 4.3) { const e = ACT.eval(pip, tl, tl), ft = e.opts.pose.feet && e.opts.pose.feet.L; const fx = ft ? e.opts.x + ft.x : pip.x; FX.glow(c, tl, { t0: 3.25, x: fx, y: y - h0 + 10 * U, r: 130 * U, col: '#FFE27A' }); FX.symbol(c, tl, { kind: 'sparkles', t0: 3.3, x: fx, y: y - h0 - 60 * U, s: 90 * U, dur: 1.0 }); }
    const l = tl - hop0; if (l > H5.contacts[3][0]) for (let i = 0; i < 3; i++) FX.dust(c, tl, { kind: 'puff', t0: hop0 + H5.contacts[3][0] + i * .2, x: pads[3][0] - 60 * U + i * 60 * U, y: y - 20 * U, s: .6, col: '#F4EAE0', seed: 21 + i });
  };
  const props = tl => { const l = tl - hop0; return pads.map((p, i) => { const d = l >= 0 ? sink(i, l) : (i === 0 ? DEP : 0), press = clamp(d / (h0 * .38)), fx = land[i];
    return { id: 'cushion' + i, story: true, rimCol: '#2E6F78', draw: PROP.pillow({ col: ['#FFF6E0', '#FFB3CF', '#BDE7FF', '#FFE59A'][i], pattern: i % 2 ? 'stripe' : 'dots', press, dent: fx / (pw * .5), h: PH }), w: pw, at: [p[0], p[1] + (i === 3 ? sink3(l) * .6 : 0)], rot: i === 2 ? (l > H5.contacts[2][0] ? .09 * smooth(clamp((l - H5.contacts[2][0]) / .2)) * (l < H5.contacts[2][1] + .3 ? 1 : .6) : 0) : fx / (pw * .5) * .07 * press }; }); };
  const base = tl => ({ set: 'bedroom', setO: { lava: lavaK(tl), lavaFrom: pads[1][0] }, actors: [pip, mina], props: props(tl), world, focus: 'pip' });
  const mcuMina = CD.shot('emotion', { actors: [mina], t0: 0, t1: 1.2, lead: -1 });
  const est = CD.shot('establish', { actors: [pip, mina], t0: 1.3, t1: 3 });
  const insFoot = CD.shot('foot', { at: [pads[0][0] + land[0] + off, y - h0 - 20 * U], size: 130 * U });
  const zt = H * CD.SIZE.action / G('pip').totalH;
  const track = tl => { const c = CD.track(pip, tl, { frac: CD.SIZE.action, lag: .3 }); return Object.assign(c, { y: y - (CD.FLOOR - .5) * H / zt + 20 * U, z: zt }); };
  const mcu = CD.shot('emotion', { actors: [pip], t0: tLeap + .9, t1: tLeap + 1.6 });
  return {
    coverage: LONG?[]:[[8.37,9.36,()=>({cam:CD.shot('action',{actors:[pip],t0:8.37,t1:9.36,points:[BR.bed]}),single:'pip'}),'show the safe landing on the bed']],
    lines: [[8, .3], [9, hop0 + 1.1]], cues: [[1.25, 'magic', .5], [1.5, 'bubble', .3], [2.4, 'bubble', .3], [3.28, 'sparkle', .55], [hop0 + H5.contacts[3][0] + .1, 'splash', .25], [tLeap + .9, 'ding', .4]],
    shots: [
      [0, 1.3, () => Object.assign(base(0), { cam: mcuMina, focus: 'mina', backing: [{ id: 'mina', col: '#4F7DB8', a: .3 }] }), { sub: 'Mina sets the rule' }],
      [1.3, 3.2, tl => Object.assign(base(tl), { cam: est }), { sub: 'the floor turns to lava' }],
      [3.2, 4.3, tl => Object.assign(base(tl), { cam: insFoot, focus: [pads[0][0], y - h0] }), { sub: 'insert: the golden-sock foot' }],
      [4.3, tLeap + .7, tl => Object.assign(base(tl), { cam: track(tl) }), { sub: 'hop: compress, tilt, sink' }],
      [tLeap + .7, 10.4 + HOLD, tl => Object.assign(base(tl), { cam: mcu }), { sub: 'safe on the bed' }],
    ] };
});
// ============================== T6 Discovery and double take ==============================
block('T6', 'SCAN + DOUBLE TAKE', 6.0 + HOLD, a => {
  const y = BR.center[1], x = BR.center[0] - SZ(90, 200) * U, g = G('pip'), gx = x + SZ(300, 430) * U, gw = 96 * U * 1.25, gy = y - SZ(170, 170) * U;
  const pip = A('pip', { x, y, face: 'suspicious', faces: [[2.1, 'greedy']],
    do: [[0, 'lookAround', { marks: [[0, -1], [.4, 1], [.8, -1]], dur: 1.2 }], [1.2, 'doubleTake', { target: [gx, gy - 60 * U], at: .55, face: 'greedy', dur: 1.0 }], [3.3, 'lean', { dir: 1, k: .8 }], [4.3, 'walk', { to: x + 160 * U, style: 'sneak', dur: 1.5 }]] });
  const props = tl => [{ id: 'gold', story: true, rimCol: LOOK.c('gold.outline', '#994B16'), draw: PROP.goldSock(), w: gw, at: [gx, gy + Math.sin(tl * 3.2) * 6 * U], rot: Math.sin(tl * 2.1) * .1, noShadow: true }];
  const world = (c, tl) => { FX.symbol(c, tl, { kind: 'sparkles', t0: 1.75, x: gx - 20 * U, y: gy - 150 * U, s: 80 * U, dur: 1.6 }); if (tl > 1.75) FX.symbol(c, tl, { kind: 'exclaim', t0: 1.8, ...FX.headOf('pip', x, y, S0), side: 1 }); };
  const base = tl => ({ set: 'bedroom', actors: [pip], props: props(tl), world, focus: 'pip', backing: [{ at: [gx, gy - 60 * U], r: 120 * U, col: '#2E8C93', a: .3 }] });
  const ms = CD.shot('dialogue', { actors: [pip], t0: 0, t1: 1.2, lead: 1 });
  const mcu = CD.shot('emotion', { actors: [pip], t0: 1.2, t1: 2.3, lead: 1 });
  const ins = CD.shot('insert', { prop: props(0)[0], frac: SZ(.42, .3) });
  const two = CD.shot('dialogue', { actors: [pip], t0: 3.0, t1: 5.8, points: [[gx + 60 * U, gy]] });
  return {
    coverage: LONG?[]:[[4.14,4.81,()=>({cam:ins,focus:[gx,gy-60*U]}),'what he wants']],
    lines: [[10, 2.95]], cues: [[1.75, 'sparkle', .5], [1.78, 'ding', .35], [1.85, 'pop', .4]],
    shots: [
      [0, 1.2, () => Object.assign(base(0), { cam: ms }), { sub: 'scan' }],
      [1.2, 2.3, tl => Object.assign(base(tl), { cam: mcu }), { sub: 'double take' }],
      [2.3, 3.0, tl => Object.assign(base(tl), { cam: ins, focus: [gx, gy - 60 * U] }), { sub: 'insert: the golden sock' }],
      [3.0, 6.0 + HOLD, (tl, sl) => Object.assign(base(tl), { cam: CD.move(mcu, two, sl, 1.2, 1.9) }), { sub: 'greed, the sneak begins' }],
    ] };
});
// ============================== T7 Late for class ==============================
block('T7', 'LATE FOR CLASS', 7.4 + HOLD, a => {
  const y = HW.center[1], x0 = HW.center[0] - SZ(520, 760) * U, door = HW.door[0], xs = x0 + 260 * U, tRun = 2.75, xStop = door - 140 * U;
  const clock = [HW.center[0] - SZ(120, 160) * U, FLOOR - SZ(800, 640) * U];
  const pip = A('pip', { x: x0, y, face: 'happy', faces: [[2.05, 'shock'], [2.55, 'panic'], [5.6, 'happy'],[6.42,'nervous']],
    looks: [[0, [x0 + 600 * U, y - 420 * U]], [1.25, clock], [2.6, [door, y - 400 * U]], [5.4, 'cam'],[6.42,clock]],
    do: [[0, 'walk', { to: xs, dur: 1.4 }], [1.4, 'idle'], [tRun, 'walk', { to: xStop, style: 'late', dur: 1.45 }], [tRun + 1.45, 'idle'], [5.45, 'innocent', { dir: 1 }]] });
  const props = [{ id: 'clock', story: true, draw: PROP.wallClock({ h: 8, m: 59 }), w: 130 * U * 1.25, at: [clock[0], clock[1] + 80 * U], noShadow: true }];
  const base = { set: 'hallway', setO:{fg:false}, actors: [pip], props, focus: 'pip' };
  const ms = tl => CD.track(pip, tl, { frac: CD.SIZE.walk, lag: .2, lead: 1 });
  const ins = CD.shot('insert', { at: [clock[0], clock[1] - 10 * U], size: 160 * U });
  const mcu = CD.shot('emotion', { actors: [pip], t0: 1.9, t1: 2.6, lead: 1 });
  const run = tl => CD.track(pip, tl, { frac: CD.SIZE.action, lag: .28, lead: 1 });
  const stop = CD.shot('dialogue', { actors: [pip], t0: tRun + 1.45, t1: 7.2, points: [[door, y - 200 * U]] });
  return {
    coverage: LONG?[]:[[5.73,7.4,()=>({cam:CD.shot('emotion',{actors:[pip],t0:5.73,t1:7.4})}),'innocent smile gives way to worry']],
    lines: [[11, 2.2]], cues: [[1.62, 'tick', .45], [1.9, 'tick', .45], [2.1, 'alarm', .3]],
    shots: [
      [0, 1.6, tl => Object.assign({}, base, { setO: { fg: false }, cam: ms(tl) }), { sub: 'normal walk' }],
      [1.6, 2.05, () => Object.assign({}, base, { cam: ins, focus: clock }), { sub: 'insert: 8:59' }],
      [2.05, tRun + .1, () => Object.assign({}, base, { setO: { fg: false }, cam: mcu }), { sub: 'realisation' }],
      [tRun + .1, tRun + 1.5, tl => Object.assign({}, base, { setO: { fg: false }, cam: run(tl) }), { sub: 'running late' }],
      [tRun + 1.5, 7.4 + HOLD, () => Object.assign({}, base, { cam: stop }), { sub: 'stop, act innocent' }],
    ] };
});
// ============================== T8 The nervous explanation and the slip ==============================
block('T8', 'EXPLAIN / SCRATCH / SLIP', 7.2 + HOLD, a => {
  const L = LW('pip'), y = BR.center[1], x = BR.center[0] - SZ(90, 140) * U, cw = 190 * U, mx = x + SZ(560, 700) * U, ts = 3.05;
  const spec = { id: 'pip', x, y, s: S0, do: [[0, 'explain', { dir: 1 }], [1.45, 'scratch', { hand: 'R' }], [ts, 'slip', {}], [ts + 1.25, 'shrugGrin', { dir: -1 }]] };
  const st = ACT.stateAt(Object.assign({ seed: 0 }, spec), ts + .01).st;
  const on = [st.x + L / 2 + L * .78, y], sp = { on, foot: 'r', dir: 1, onH: 16 * U, dist: L * .82, endFace: 'embarrassed', after: 'mom' };
  spec.do[2][2] = sp;
  const pip = A('pip', Object.assign({}, spec, { face: 'nervous', faces: [[1.45, 'guilty'], [ts + 1.25, 'embarrassed'],[ts+2.03,'guilty']], looks: [[0, 'mom'], [1.3, [x - 320 * U, y - 420 * U]], [2.4, 'mom'],[ts+1.97,on],[ts+2.68,'mom']] }));
  const mom = A('mom', { x: mx, y, flip: true, face: 'suspicious', faces: [[ts + .5, 'blank'], [ts + 1.6, 'disappointed']], look: 'pip', do: [[0, 'stare', {}],[6.26,'shake']] });
  const props = tl => { const o = tl >= ts ? PHYS.slipObject(sp, st, tl - ts) : { x: on[0] }; return [{ id: 'comic', story: true, draw: PROP.comic({ col: '#FF5A7A' }), w: cw, at: [o.x, y], rot: 0 }]; };
  const base = tl => ({ set: 'bedroom', actors: [pip, mom], props: props(tl), focus: 'pip' });
  const ms = CD.shot('dialogue', { actors: [pip], t0: 0, t1: 2.9, lead: 1 });
  const ins = CD.shot('foot', { at: [on[0] - 10 * U, y - 45 * U], size: 150 * U });
  const wide = CD.shot('action', { actors: [pip], t0: ts + .2, t1: ts + 1.2, points: [[on[0] + 300 * U, y]] });
  const mcu = CD.shot('emotion', { actors: [pip], t0: ts + 1.3, t1: 6.5, lead: 1 });
  const mcuMom = CD.shot('emotion', { actors: [mom], t0: 6.2, t1: 7, lead: -1 });
  return {
    coverage: LONG?[]:[[1.6,2.28,()=>({cam:mcuMom,focus:'mom'}),'Mom listens to the excuse']],
    lines: [[12, .2]], cues: [[6.25, 'pop', .25]],
    shots: [
      [0, ts - .1, () => Object.assign(base(0), { cam: ms }), { sub: 'explain, scratch' }],
      [ts - .1, ts + .33, tl => Object.assign(base(tl), { cam: ins, focus: [on[0], y - 30 * U] }), { sub: 'insert: foot on the comic' }],
      [ts + .33, ts + 1.3, tl => Object.assign(base(tl), { cam: wide }), { sub: 'slip + catch' }],
      [ts + 1.3, 6.2, tl => Object.assign(base(tl), { cam: mcu }), { sub: 'embarrassed recovery' }],
      [6.2, 7.2 + HOLD, tl => Object.assign(base(tl), { cam: mcuMom, focus: 'mom' }), { sub: 'Mom is not impressed' }],
    ] };
});
// ============================== T9 Dad and the heavy basket ==============================
block('T9', 'DAD TWO-HAND LIFT', 8.6 + HOLD, a => {
  const g = G('dad'), y = KT.center[1], x = KT.center[0] - SZ(0, 80) * U, bw = 300 * U, tL = 2.6, at = .6;
  const hold = [x, y - g.legH - g.tH * .38];
  const tUp = tL + at + .38 + .85, tFall = tUp + .7;
  const dad = A('dad', { x: x - SZ(330, 420) * U, y, face: 'overconfident', faces: [[tFall + .35, 'embarrassed'], [tFall + 1.4, 'smug']],
    looks: [[0, [x, y - 120 * U]], [.9, 'cam'], [2.0, [x, y - 120 * U]], [tFall + .1, [x + bw * .6, y]], [tFall + 1.2, 'cam'],[tFall+2.52,[x+bw*.62,y]],[tFall+3.02,'cam']],
    do: [[0, 'walk', { to: x, style: 'proud', dur: 1.45 }], [1.45, 'gloat'], [tL, 'lift', { at, heavy: 1, hold, strainFace: 'yell', endFace: 'overconfident', after: 'cam' }]] });
  // the laundry slides with the lift (the load lags the basket, then settles); a sock falls out after the lift
  const shift = tl => { const u = tl - (tL + at + .38); if (u < 0) return 0; return .9 * Math.exp(-u * 2.2) * Math.sin(u * 5); };
  const rimY = hold[1] + .515 * bw - .62 * bw;
  const sockAt = tl => { const u = clamp((tl - tFall) / .55); const x0 = x + bw * .32, y0 = rimY - 10 * U, x1 = x + bw * .62, y1 = y; return [lerp(x0, x1, u), lerp(y0, y1, u) - 4 * 90 * U * u * (1 - u), u]; };
  const props = tl => {
    const P = [{ id: 'basket', story: true, draw: PROP.basket({ full: true, fill: .95, col: '#E8913C', shift: shift(tl), missing: tl > tFall ? [4] : [] }), w: bw, at: [x, y + 14 * U], front: true, container: { open: .8, fill: .95 },
      grips: [[-.33 * bw, -.515 * bw], [.33 * bw, -.515 * bw]], grab: { by: 'dad', clip: 'lift', hand: 'both' } }];
    if (tl > tFall) { const [sx, sy, u] = sockAt(tl); P.push({ id: 'fallen', story: true, draw: PROP.sock({ col: '#FFFFFF', stripe: '#FF5FA8' }), w: 80 * U, at: [sx, sy], rot: u * 2.4, noShadow: u < 1 }); }
    return P;
  };
  const base = tl => ({ set: 'kitchen', actors: [dad], props: props(tl), focus: 'dad' });
  const ms = CD.shot('dialogue', { actors: [dad], t0: 0, t1: 2.5, lead: 0, points: [[x + bw * .5, y]] });
  const ins = CD.shot('insert', { at: [x, y - .55 * bw], size: 330 * U, frac: SZ(.78, .5) });
  const mws = CD.shot('action', { actors: [dad], frac:SZ(.60,.66), t0: tL, t1: tUp + .6 });
  const low = CD.shot('action', { actors: [dad], frac:SZ(.58,.65), t0: tFall, t1: tFall + 1, points: [[x + bw * .7, y]] });
  const mcu = CD.shot('emotion', { actors: [dad], t0: tFall + 1.2, t1: 8.4, lead: 0 });
  return {
    lines: [[13, .15], [14, tFall + 1.5]], cues: [[tL + at + .05, 'creak', .45], [tL + at + .45, 'creak', .35], [tFall + .55, 'plop', .45]],
    shots: [
      [0, tL + .1, () => Object.assign(base(0), { cam: ms }), { sub: 'the boast' }],
      [tL + .1, tL + at + .25, tl => Object.assign(base(tl), { cam: ins, focus: [x, y - .5 * bw] }), { sub: 'insert: both hands, the grip', long: 'merge' }],
      [tL + at + .25, tFall - .05, tl => Object.assign(base(tl), { cam: mws }), { sub: 'strain, lift, the load shifts' }],
      [tFall - .05, tFall + 1.15, tl => Object.assign(base(tl), { cam: low }), { sub: 'a sock falls out', long: 'merge' }],
      [tFall + 1.15, 8.6 + HOLD, tl => Object.assign(base(tl), { cam: mcu }), { sub: 'nobody saw that' }],
    ] };
});
// ============================== T10 Mina means it: the command ==============================
block('T10', 'MINA COMMAND', 8.0 + HOLD, a => {
  const y = BR.center[1], px = BR.center[0] + SZ(70, 100) * U, mx = BR.center[0] - SZ(250, 380) * U, tLine = 2.9;
  const lavaW = () => { const w = wordIn(15, 'LAVA', .8, a); return w ?? tLine + LD(15) * .72; };
  const pip = A('pip', { x: px, y, face: 'happy', faces: [[lavaW() + .25, 'shock'], [lavaW() + 1.4, 'panic']], looks: [[0, [px + 300 * U, y - 500 * U]], [2.6, 'mina'], [lavaW() + .35, [px, y + 120 * U]]],
    do: [[0, 'idle'], [lavaW() + .3, 'jump', { h: 120 * U, dur: .45, pre: .08, settle: .2 }], [lavaW() + 1.25, 'cheeks']] });
  const mina = A('mina', { x: mx, y, face: 'blank', faces: [[1.0, 'curious'], [1.75, 'scheme'], [2.35, 'mischief'], [lavaW(), 'yell'], [lavaW() + .7, 'mischief'], [6.3, 'smile']],
    looks: [[0, 'pip'], [1.05, [mx + 120 * U, y + 60 * U]], [1.6, 'pip'], [lavaW() + .5, 'pip']],
    do: [[0, 'stare', { dir: 1 }], [2.4, 'lean', { dir: 1, mouth: false, t: .55 }], [lavaW() + .6, 'idle'], [6.3, 'innocent', { dir: -1 }]] });
  const lavaK = tl => .32 * smooth(clamp((tl - lavaW() - .05) / .6));
  const base = tl => ({ set: 'bedroom', setO: { lava: lavaK(tl), lavaFrom: px }, actors: [mina, pip], focus: 'mina', backing: [{ id: 'mina', col: '#4F7DB8', a: .3 }] });
  const two = CD.shot('twoShot', { actors: [mina, pip], t0: 0, t1: 1.2 });
  const mcuM = CD.shot('emotion', { actors: [mina], t0: 1.0, t1: 2.4, lead: 1 });
  const mcuM2 = CD.shot('emotion', { actors: [mina], t0: 2.4, t1: 4.3, lead: 1, zMul: 1.06 });
  const wideP = CD.shot('action', { actors: [pip], frac:SZ(.56,.62), t0: lavaW(), t1: lavaW() + 1.4 });
  const mcuP = CD.shot('emotion', { actors: [pip], t0: lavaW() + 1.3, t1: 6.2, lead: -1 });
  const mcuM3 = CD.shot('emotion', { actors: [mina], t0: 6.2, t1: 7.8, lead: 1 });
  return {
    lines: [[15, tLine], [16, lavaW() + .85]], cues: [[lavaW() + .05, 'magic', .45], [lavaW() + .25, 'bubble', .3], [6.3, 'pop', .3]],
    shots: [
      [0, 1.0, tl => Object.assign(base(tl), { cam: two }), { sub: 'Mina watches Pip' }],
      [1.0, 2.4, tl => Object.assign(base(tl), { cam: mcuM }), { sub: 'the idea' }],
      [2.4, lavaW() + .2, (tl, sl) => Object.assign(base(tl), { cam: CD.move(mcuM, mcuM2, sl, .1, .7) }), { sub: 'the lean, the command' }],
      [lavaW() + .2, lavaW() + 1.3, tl => Object.assign(base(tl), { cam: wideP, focus: 'pip' }), { sub: 'the floor reacts, Pip jumps' }],
      [lavaW() + 1.3, 6.2, tl => Object.assign(base(tl), { cam: mcuP, focus: 'pip' }), { sub: 'Pip: what?!' }],
      [6.2, 8.0 + HOLD, tl => Object.assign(base(tl), { cam: mcuM3 }), { sub: 'innocent Mina' }],
    ] };
});
if (typeof window !== 'undefined') { window.SUITE = SUITE; window.VOICE_AT = VOICE_AT; }
const MUSIC=SUITE.map((b,i)=>[b.shots[0].t0,['happy','mystery','hype','tense','hype','mystery','hype','happy','mystery','tense'][i]]);
