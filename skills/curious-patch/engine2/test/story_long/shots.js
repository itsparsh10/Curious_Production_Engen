// =====================================================================================
//  V10.2 integrated story demo, LONG (16:9): "Mina's Rule" directed for landscape. Same characters and premise as
//  the short, but its own direction: a motivated cold open (Pip builds the pillow bridge), a real conversation in
//  two-shots and singles with reaction holds, the transformation in one wide where the whole room is seen, the
//  crossing as one long take with a setback (the sinking cushion, the edge teeter), Mom's scene with a quiet
//  hold, and the loop. Built on BLOCK + CAMDIR, voice placed by the scenes.
// =====================================================================================
const LONG = FORMAT === 'long';
const SZ = (s, l) => LONG ? l : s;
const A = (id, o) => ACT.make(id, Object.assign({ gesture: false, speaks: 'auto' }, o));
const G = id => CP.metrics(id, S0), LW = id => G(id).tW / 2;
const BR = SPOTS('bedroom'), CD = CAMDIR, y = BR.center[1];
const LD = i => (typeof LINES !== 'undefined' && LINES[i]) ? LINES[i].dur : 1.6;
const bedX = BR.bed[0], bedY = BR.bed[1], minaX = bedX - 154 * U, minaY = bedY;
const pw = 180 * U, PH = .5, h0 = pw * PH, padX = [0, 1, 2].map(i => bedX + 300 * U + i * 250 * U);
const platX = padX[2] + 280 * U, platW = 210 * U, platH = platW * .9, basketX = platX + 250 * U;
const GOLD = '#FFC93C', MOMX0 = bedX - 620 * U, MOMX = padX[0] + 40 * U;
const L = LW('pip'), off = -L / 2, land = [10, -16, 18].map(v => v * U);
const pipStart = { id: 'pip', x: bedX + 60 * U - off, y: bedY, s: S0 };
const hopPath = [...padX.map((x, i) => [x + land[i], y - h0]), [platX - 50 * U, y - platH]];
const hp = { path: hopPath, foot: 'l', hop: .58, h: 140 * U, contact: .45 };
const HP = PHYS.hopPlan(hp, pipStart), DEP = 24 * U, pipEnd = ACT.CLIPS.hop.end(hp, Object.assign({}, pipStart));
// Third cushion burns away, exposing the protected left foot.
const contact=HP.contacts[3][0], collapse=l=>smooth(clamp((l-contact+.025)/.205));
const proof=(c,l)=>{
  const k=collapse(l)*(1-smooth(clamp((l-contact-.25)/.28)));
  if(k<=0)return;
  c.save();c.globalAlpha=k;c.translate(hopPath[2][0],y);
  for(let j=0;j<2;j++){
    c.beginPath();c.ellipse(0,0,(76+j*32)*U,(15+j*8)*U,0,0,Math.PI*2);
    c.strokeStyle=j?'#FF882C':'#FFF4A5';c.lineWidth=(10-j*4)*U;c.stroke();
  }
  c.restore();
};
const sinkPad = (i, l) => { if (i >= 3) return 0; let d = PHYS.hopSink(HP, i + 1, l, DEP, false); if (i === 2 && l > HP.contacts[3][0]) d = lerp(d,h0,collapse(l)); return d; };
hp.surf = (i, l) => (i >= 1 && i <= 3 ? sinkPad(i - 1, l) : 0);
const padProp = (i, l, lit) => { const d = l === null ? 0 : sinkPad(i, l), press = clamp(d / (h0 * .38));
  return { id: 'pad' + i, story: true, rimCol: lit ? '#2E8C93' : undefined, draw: (ctx,w)=>{ctx.save();if(i===2 && l!==null){ctx.globalAlpha*=1-collapse(l);ctx.scale(1,1-collapse(l)*.9)} PROP.pillow({ col: ['#FFF6E0', '#FFB3CF', '#BDE7FF'][i], pattern: i % 2 ? 'stripe' : 'dots', press, h: PH, dent: land[i] / (pw * .5) })(ctx,w);ctx.restore()}, w: pw, at: [padX[i], y + (i === 2 && l !== null && l > HP.contacts[3][0] ? 20 * U * smooth(clamp((l - HP.contacts[3][0]) / .55)) : 0)] }; };
const pads = (l, lit) => [0, 1, 2].map(i => padProp(i, l, lit));
const plat = safe => ({ id: 'checkpoint', story: true, draw: PROP.patchPlatform({ col: safe ? '#5ED28A' : LOOK.c('safe.platform', '#43D4CC'), h: .9, badge: 'button' }), w: platW, at: [platX, y + 6 * U] });
const basket = { id: 'basket', story: true, draw: PROP.basket({ full: true, fill: .9, col: '#E8913C' }), w: 220 * U, at: [basketX, y + 6 * U] };
const minaBack = [{ id: 'mina', col: '#4F7DB8', a: .28 }];
// v10.2 review: sound words for the silent action, white and outlined in the caption band, only in the gaps between
// spoken lines (the reference keeps text on screen through the action; they also carry the action with the sound off)
const SWORDS = [];
const SW = (a, list) => list.forEach(([t, text, o]) => SWORDS.push([a + t, text, o || {}]));
// a sound word is dropped (whole, never cut short) when its window would overlap a spoken caption: the two texts
// collided in the caption band ('PLONK!' over 'hot!', review of the first final render)
const _swFree = (t0, o) => { const d = .1 + (o.hold ?? .55) + .14; return typeof CHUNKS === 'undefined' || !CHUNKS.some(c => c.s < t0 + d + .05 && c.e > t0 - .05); };
const swUI = (ctx, lt, tt) => { for (const [t0, text, o] of SWORDS) if (_swFree(t0, o)) FX.word(ctx, tt, Object.assign({ text, t0, x: CX, y: CAPCFG.y, size: CAPCFG.size * 1.1, style: 'white', hold: .55, tilt: -.05, shake: .5 }, o)); };
// ============ L1 cold open: Pip finishes the pillow bridge ============
const pip1End = padX[2] + 170 * U;
BLOCK('L1', 'COLD OPEN: THE PILLOW BRIDGE', 5.2, a => {
  const pip = A('pip', { x: basketX + 160 * U, y, face: 'determined', faces: [[2.7, 'grin']], looks: [[0, [padX[2], y]], [3.2, 'cam']],
    do: [[0, 'walk', { to: pip1End, dur: 1.6, style:'excited', carryHand:'R' }], [1.6, 'toss', { at: .36, after: 'cam' }], [2.8, 'fist', { hand: 'R' }]] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'blank', faces: [[3.0, 'curious']], looks: [[0, [minaX + 100 * U, minaY - 300 * U]], [2.2, 'pip']], do: [[0, 'stare', { dir: 1 }]] });
  const carried = { id: 'pad2', story: true, draw: PROP.pillow({ col: '#BDE7FF', pattern: 'dots', h: PH }), w: pw, at: [padX[2], y], grip: [0, -h0 * .5], grab: { by: 'pip', t: 0, hand: 'R' }, release: { clip: 'toss', to: [padX[2], y], h: 120 * U, dur: .45, spin: .3 } };
  const base = tl => ({ set: 'bedroom', actors: [pip, mina], props: [padProp(0, null), padProp(1, null), carried, plat(false), basket], focus: 'pip', ui: swUI });
  SW(a, [[.45, 'TAP TAP TAP', { hold: .7, tilt: -.03 }], [1.98, 'FLOMP!']]);
  const wide = CD.shot('establish', { actors: [pip, mina], t0: 0, t1: 3 });
  return { direct:true, coverage:[[2.82,5.2,tl=>({cam:CD.shot('reaction',{actors:[pip],t0:tl}),focus:'pip'}),'satisfied']], lines: [[0, 2.9]], cues: [[2.55, 'plop', .4]],
    shots: [[0, 5.2, (tl, sl) => Object.assign(base(tl), { cam: CD.move(wide, Object.assign({}, wide, { z: wide.z * 1.08, x: wide.x - 60 * U }), sl, .5, 5) }), { sub: 'cold open' }]] };
});
// ============ L2 the conversation ============
let l2Jump = 0;
BLOCK('L2', 'THE CONVERSATION', 11.4, a => {
  const t4 = 7.0, tw = t4 + LD(4) + .15; l2Jump = tw + .35;
  const pip = A('pip', { x: pip1End, y, face: 'grin', faces: [[3.6, 'smug'], [t4, 'smug']], looks: [[0, 'mina']],
    do: [[0, 'idle'], [3.3, 'gloat'], [tw, 'walk', { to: bedX + 250 * U, dur: .5 }], [tw + .55, 'jump', { to: [pipStart.x, bedY], h: 120 * U, dur: .55, pre: .12, settle: .3 }]] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'curious', faces: [[2.4, 'blank'], [4.5, 'scheme'], [6.9, 'mischief']], looks: [[0, 'pip'], [4.6, [padX[1], y]], [5.2, 'pip']],
    do: [[0, 'stare', { dir: 1 }], [5.2, 'lean', { dir: 1, k: .7 }]] });
  const base = { set: 'bedroom', actors: [pip, mina], props: [...pads(null), plat(false), basket], focus: 'pip', ui: swUI };
  SW(a, [[tw + .6, 'BOING!'], [tw + 1.3, 'THUMP!']]);
  const two = CD.shot('twoShot', { actors: [pip, mina], t0: 0, t1: 8 });
  const mina1 = CD.shot('emotion', { actors: [mina], t0: 0, t1: 2.3, lead: 1 });
  const pip1 = CD.shot('dialogue', { actors: [pip], t0: 2.3, t1: 4.5, lead: -1 });
  const mina2 = CD.shot('emotion', { actors: [mina], t0: 4.5, t1: 6.8, lead: 1 });
  return { direct:true, coverage:[[6.9,8.87,tl=>({cam:CD.shot('reaction',{actors:[pip],t0:tl}),focus:'pip'}),'denial']], lines: [[1, .25], [2, 2.45], [3, 5.0], [4, t4]],
    shots: [
      [0, 2.35, () => Object.assign({}, base, { cam: mina1, focus: 'mina', backing: minaBack }), { sub: 'what is it for?' }],
      [2.35, 4.55, () => Object.assign({}, base, { cam: pip1 }), { sub: 'an obby, obviously' }],
      [4.55, 6.9, () => Object.assign({}, base, { cam: mina2, focus: 'mina', backing: minaBack }), { sub: 'the idea' }],
      [6.9, 11.4, () => Object.assign({}, base, { cam: two }), { sub: 'no lava in a bedroom; Pip hops on the bed' }],
    ] };
});
// ============ L3 the command and the change of the room (one wide: the whole room transforms) ============
let tLava = 0;
BLOCK('L3', 'THE FLOOR CHANGES', 8.4, a => {
  tLava = WORD_IN(5, 'LAVA', a) ?? .35 + LD(5) * .6;
  const pip = A('pip', { x: pipStart.x, y: bedY, face: 'smug', faces: [[tLava + .3, 'shock'], [tLava + 2.4, 'panic']], looks: [[0, 'mina'], [tLava + .25, [padX[0], y + 60 * U]], [tLava + 2.3, 'cam']],
    do: [[0, 'cross'], [tLava + .2, 'jump', { h: 70 * U, dur: .36, pre: .06, settle: .2 }], [tLava + 2.2, 'cheeks']] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'mischief', faces: [[tLava - .4, 'yell'], [tLava + .7, 'smug']], looks: [[0, 'cam'], [tLava - .2, [padX[1], y]]], do: [[0, 'idle'], [.1, 'pointAt', { target: [padX[1], y], hand: 'R' }]] });
  const k = tl => smooth(clamp((tl - tLava) / 2.2));
  const base = tl => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: padX[1] }, actors: [mina, pip], props: [...pads(null, tl > tLava + 1.5), plat(false), basket], focus: 'pip', ui: swUI });
  SW(a, [[tLava + .7, 'BLOOP!'], [tLava + 1.5, 'SIZZLE...'], [5.3, 'GULP.'], [6.6, 'BLUB BLUB', { hold: .65 }]]);
  const mcuM = CD.shot('emotion', { actors: [mina], t0: 0, t1: tLava, lead: 1, dx: -15 * U });   // Pip's half face left the right edge
  const wide = CD.shot('establish', { actors: [pip, mina], t0: tLava, t1: tLava + 2, points: [[basketX + 80 * U, y]] });
  const mcuP = CD.shot('emotion', { actors: [pip], t0: tLava + 2.4, t1: 8.2, dx: 20 * U });    // Mina's cut face out of the left edge (60 % of frames)
  return { direct:true, coverage:[[6.23,8.4,()=>({cam:CD.shot('insert',{at:[platX,y-platH/2],size:395*U,frac:.61}),focus:[platX,y-platH/2]}),'the way out']], lines: [[5, .2], [6, tLava + 2.5]], cues: [[tLava + .02, 'magic', .55], [tLava + .6, 'bubble', .3], [tLava + 1.4, 'bubble', .3]],
    shots: [
      [0, tLava + .05, tl => Object.assign(base(tl), { cam: mcuM, focus: 'mina', backing: minaBack }), { sub: 'the command' }],
      [tLava + .05, tLava + 2.4, tl => Object.assign(base(tl), { cam: wide }), { sub: 'the whole room turns to lava' }],
      [tLava + 2.4, 8.4, tl => Object.assign(base(tl), { cam: mcuP }), { sub: 'it is real' }],
    ] };
});
// ============ L4 the rule and the golden sock ============
let tOn = 0;
BLOCK('L4', 'THE GOLDEN SOCK', 8.6, a => {
  const gs = [pipStart.x + 150 * U, bedY - 30 * U], tPick = 3.7; tOn = WORD_IN(8, 'ON', a) ?? 6.4;
  const pipF = tl => A('pip', { x: pipStart.x, y: bedY, face: 'nervous', faces: [[3.1, 'curious'], [tOn, 'determined']], over: tl >= tOn ? { shoeL: GOLD, soleGlow: '#FFE89A' } : {},
    looks: [[0, 'mina'], [3.0, gs]], do: [[0, 'idle'], [tPick, 'pickup', { at: .55, thenLook: [1.0, [pipStart.x - 40 * U, bedY]] }], [tPick + 1.7, 'fist', { hand: 'R' }]] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'smug', faces: [[2.0, 'scheme']], looks: [[0, 'pip'], [1.8, 'cam']], do: [[0, 'pointAt', { target: gs, hand: 'R' }], [2.4, 'cross']] });
  const gold = { id: 'gold', story: true, rimCol: LOOK.c('gold.outline', '#994B16'), draw: PROP.goldSock(), w: 110 * U, at: [gs[0], gs[1] + 12 * U], rot: -.25, noShadow: true, grip: [0, -60 * U], heldRot: -.3, grab: { by: 'pip', hand: 'R' }, gone: tOn };
  const world = (c, tl) => { if (tl > tOn) { const e = ACT.eval(pipF(tl), tl, tl), ft = e.opts.pose.feet && e.opts.pose.feet.L, fx = ft ? e.opts.x + ft.x : pipStart.x; FX.glow(c, tl, { t0: tOn, x: fx, y: bedY - 10 * U, r: 120 * U, col: '#FFE27A' }); FX.symbol(c, tl, { kind: 'sparkles', t0: tOn, x: fx, y: bedY - 80 * U, s: 90 * U, dur: 1.2 }); } };
  const base = tl => ({ set: 'bedroom', setO: { lava: 1, lavaFrom: padX[1] }, actors: [mina, pipF(tl)], props: [gold, ...pads(null, true), plat(false), basket], world, focus: 'pip', ui: swUI });
  SW(a, [[3.2, 'TING!', { hold: .4 }], [tPick + .55, 'GRAB!'], [tOn + .9, 'FWOOSH!']]);
  const two = CD.shot('twoShot', { actors: [mina, pipF(0)], t0: 0, t1: 3.5, zMul: .9 });     // Pip's hair was cut by the top edge
  const ms = CD.shot('dialogue', { actors: [pipF(0)], t0: tPick, t1: 8, points: [gs] });
  const foot = CD.shot('foot', { at: [pipStart.x - 30 * U, bedY - 40 * U], size: 150 * U });
  // v10.2 review: a FIXED place for line 8 (at tOn - .6 it drifted later on every re-alignment: tOn is its own word)
  return { direct:true, coverage:[[1.83,3.5,()=>({cam:CD.shot('insert',{at:gs,size:240*U,frac:.63}),focus:gs}),'only the gold sock']], lines: [[7, .2], [8, 5.6]], cues: [[3.0, 'sparkle', .4], [tOn + .02, 'magic', .5], [tOn + .05, 'sparkle', .5]],
    shots: [
      [0, 3.5, () => Object.assign(base(0), { cam: two }), { sub: 'rules are rules' }],
      [3.5, tOn - .05, (tl, sl) => Object.assign(base(tl), { cam: CD.move(ms, Object.assign({}, ms, { z: ms.z * 1.07 }), sl, 0, tOn - 3.55) }), { sub: 'he takes the golden sock' }],
      [tOn - .05, 8.6, tl => Object.assign(base(tl), { cam: foot, single:'pip', focus: [pipStart.x, bedY] }), { sub: 'insert: golden sock on' }],
    ] };
});
// ============ L5 the crossing: one long take, a sinking cushion, an edge teeter ============
const teeAt = [platX - 50 * U - L / 2 - 20 * U, y - platH];
BLOCK('L5', 'THE CROSSING (ONE TAKE)', HP.dur + 3.0, a => {
  const t0 = .3, tEnd = t0 + HP.dur, tTee = tEnd;
  const pip = A('pip', Object.assign({}, pipStart, { face: 'determined', faces: [[t0 + HP.contacts[3][0] + .1, 'panic'], [t0 + HP.contacts[4][0] + .1, 'panic'], [tTee + 1.5, 'relieved']], over: { shoeL: GOLD, soleGlow: '#FFE89A' },
    looks: [[0, [platX, y - platH - 60 * U]], [t0 + HP.contacts[3][0], [padX[2], y + 40 * U]], [t0 + HP.contacts[3][1] + .05, [platX, y - platH - 60 * U]]],
    do: [[0, 'idle'], [t0, 'hop', hp], [tTee, 'teeter', { at: [pipEnd.x - L / 2, pipEnd.y], out: -1, foot: 'l', dur: 1.7 }], [tTee + 1.7, 'idle']] }));
  const mina = A('mina', { x: minaX, y: minaY, face: 'smug', faces: [[t0 + HP.contacts[3][0] + .2, 'shock'], [tTee + 1.6, 'smug']], look: 'pip', do: [[0, 'cross']] });
  const world = (c, tl) => { const l = tl - t0; proof(c,l); if (l > HP.contacts[3][0]) for (let i = 0; i < 3; i++) FX.dust(c, tl, { kind: 'puff', t0: t0 + HP.contacts[3][0] + i * .18, x: hopPath[2][0] + (i===1?102:-111)*U, y: y - 6 * U, s: .24, col: '#F4EAE0', seed: 31 + i }); };
  const base = tl => ({ set: 'bedroom', setO: { lava: 1, lavaFrom: padX[1] }, actors: [mina, pip], props: [...pads(tl - t0, true), plat(false), basket], world, focus: 'pip', ui: swUI });
  SW(a, [[2.35, 'SQUISH!', { hold: .45 }], [4.25, 'WOBBLE...'], [5.0, 'PHEW!']]);
  // one long take: a slow lateral track (the camera leads the route a little), sized for the action
  const zt = H * .50 / G('pip').totalH;
  const take = tl => { const c = CD.track(pip, tl, { frac: CD.SIZE.action, lag: .45, lead: 1 }); return Object.assign(c, { y: y - (CD.FLOOR - .5) * H / zt - 34 * U, z: zt }); };
  return { direct:true, coverage:[[t0+contact-.24,t0+contact+.45,()=>({cam:CD.shot('insert',{at:[hopPath[2][0],y-78*U],size:225*U,frac:LONG?.72:.78}),focus:[hopPath[2][0],y-78*U]}),'protected foot touches lava'],[tTee+.85,HP.dur + 3.0,tl=>({cam:CD.shot('reaction',{actors:[pip],t0:tl}),focus:'pip'}),'regains balance']], lines: [[9, t0 + HP.contacts[1][0] + .2], [10, tTee + .2]], cues: [[t0 + HP.contacts[3][0] + .1, 'splash', .3], [tTee + .1, 'wobble', .4]],
    shots: [[0, HP.dur + 3.0, tl => Object.assign(base(tl), { cam: take(tl) }), { sub: 'one foot across, a cushion sinks, the edge' }]] };
});
// ============ L6 checkpoint: safe ============
const pipSafe = ACT.CLIPS.teeter.end({ at: [pipEnd.x - L / 2, pipEnd.y], out: -1 }, Object.assign({}, pipEnd));
BLOCK('L6', 'CHECKPOINT', 3.0, a => {
  const pip = A('pip', { x: pipSafe.x, y: pipSafe.y, face: 'grin', over: { shoeL: GOLD, soleGlow: '#FFE89A' }, looks: [[0, 'cam']], do: [[0, 'fist', { hand: 'R' }]] });
  const k = tl => 1 - smooth(clamp((tl - .3) / 1.0));
  const world = (c, tl) => { if (tl > .25 && tl < 1.5) FX.glow(c, tl, { t0: .25, x: platX, y: y - platH, r: 380 * U * smooth(clamp((tl - .25) / .8)), col: '#7CF0A0' }); };
  const base = tl => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: platX }, actors: [pip], props: [...pads(null, false), plat(tl > .25), basket], world, focus: 'pip', ui: swUI });
  SW(a, [[1.1, 'SHWING!']]);
  const ms = CD.shot('dialogue', { actors: [pip], t0: 0, t1: 3, points: [[basketX, y]] });
  // v10.2 review: a slow push (the held frame was a 1.4 s frozen picture)
  return { direct:true, lines: [[11, .2]], cues: [[.25, 'ding', .5], [.35, 'magic', .35]], shots: [[0, 3.0, (tl, sl) => Object.assign(base(tl), { cam: CD.move(ms, Object.assign({}, ms, { z: ms.z * 1.06 }), sl, .8, 3.0) }), { sub: 'Checkpoint! The room is safe' }]] };
});
// ============ L7 Mom, a quiet hold, Mina ============
BLOCK('L7', 'MOM', 12.6, a => {
  const pip = A('pip', { x: pipSafe.x, y: pipSafe.y, face: 'grin', faces: [[1.6, 'nervous'], [4.6, 'guilty']], over: { shoeL: GOLD, soleGlow: '#FFE89A' }, looks: [[0, 'cam'], [1.5, 'mom'], [6.4, [pipSafe.x + 200 * U, y - 600 * U]]],
    do: [[0, 'idle'], [4.6, 'shrugGrin', { dir: -1 }], [6.3, 'innocent', { dir: 1 }]] });
  const mom = A('mom', { x: MOMX0, y, face: 'blank', faces: [[2.3, 'suspicious'], [6.0, 'disappointed'], [8.4, 'suspicious']], looks: [[0, 'pip'], [7.9, 'mina']],
    do: [[0, 'walk', { to: MOMX, dur: 2.0, style: 'angry' }], [2.0, 'stare', { dir: 1 }], [2.6, 'pointAt', { target: [pipSafe.x, pipSafe.y - 400 * U], hand: 'R' }], [6.0, 'hips']] });
  const mina = A('mina', { x: minaX, y: minaY, face: 'smug', faces: [[8.6, 'smile']], looks: [[0, 'mom'], [8.7, [minaX - 150 * U, minaY - 600 * U]]], do: [[0, 'cross'], [8.6, 'innocent', { dir: -1 }]] });
  const base = { set: 'bedroom', actors: [mom, pip, mina], props: [...pads(null, false), plat(true), basket], focus: 'mom', ui: swUI };
  SW(a, [[.35, 'STOMP'], [1.1, 'STOMP', { hold: .45 }], [6.0, 'TICK...'], [6.75, 'TOCK...'], [10.4, 'LA-LA-LA~', { hold: .7, tilt: .04 }]]);
  const wide = CD.shot('establish', { actors: [mom, pip, mina], t0: 0, t1: 2.2 });
  const twoMP = CD.shot('twoShot', { actors: [mom, pip], t0: 2.2, t1: 6 });
  const mcuMom = CD.shot('emotion', { actors: [mom], t0: 6, t1: 8.3, lead: -1 });
  const mcuMina = CD.shot('emotion', { actors: [mina], t0: 8.3, t1: 12.5, lead: 1 });
  return { direct:true, coverage:[[4.64,6.05,tl=>({cam:CD.shot('reaction',{actors:[pip],t0:tl}),focus:'pip'}),'caught'],[10.62,12.6,tl=>({cam:CD.shot('reaction',{actors:[mom],t0:tl}),focus:'mom'}),'unconvinced']], lines: [[12, 2.5], [13, 4.75], [14, 7.5], [15, 9.0]], cues: [[.6, 'step', .3], [6.3, 'pop', .25]],
    shots: [
      [0, 2.25, tl => Object.assign({}, base, { single:'mom', cam: CD.track(mom,tl,{frac:.67,lag:.18,lead:1}) }), { sub: 'Mom walks in' }],
      [2.25, 6.05, () => Object.assign({}, base, { cam: twoMP }), { sub: 'the question, the answer' }],
      // v10.2 review: the quiet hold pushes in slowly (it was a 1.1 s frozen picture)
      [6.05, 8.35, (tl, sl) => Object.assign({}, base, { cam: CD.move(mcuMom, Object.assign({}, mcuMom, { z: mcuMom.z * 1.08 }), sl, 0, 2.3) }), { sub: 'a quiet hold, then: Mina?' }],
      [8.35, 12.6, () => Object.assign({}, base, { cam: mcuMina, focus: 'mina', backing: minaBack }), { sub: 'I did not do anything' }],
    ] };
});
// ============ L8 the loop ============
BLOCK('L8', 'LOOP', 4.85, a => {
  const mina = A('mina', { x: minaX, y: minaY, face: 'mischief', faces: [[1.4, 'scheme']], looks: [[0, 'cam']], do: [[0, 'lean', { dir: 1, mouth: false, k:.42, t: .4 }]] });
  const pip = A('pip', { x: pipSafe.x, y: pipSafe.y, face: 'nervous', faces: [[2.5, 'shock'], [4.35, 'panic']], over: { shoeL: GOLD, soleGlow: '#FFE89A' }, looks: [[0, 'mina'], [2.4, [pipSafe.x, y + 80 * U]], [4.1, 'cam']], do: [[0, 'idle'], [4.3, 'cheeks']] });
  const mcuPip = CD.shot('emotion', { actors: [pip], t0: 4, t1: 6.4, lead: -1 });
  SW(a, [[2.2, 'CRACK!'], [3.3, 'BLOOP!']]);
  const k = tl => .3 * smooth(clamp((tl - 2.1) / .9));
  const two = CD.shot('twoShot', { actors: [mina, pip], t0: 0, t1: 3.8 });
  const mcu = CD.shot('emotion', { actors: [mina], t0: 0, t1: 2.2, lead: 1 });
  return { direct:true, lines: [[16, .3]], cues: [[2.15, 'magic', .4]],
    shots: [
      [0, 2.2, (tl, sl) => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: minaX + 300 * U }, actors: [mina, pip], props: [...pads(null, false), plat(true), basket], focus: 'mina', backing: minaBack, ui: swUI, cam: CD.move(mcu, Object.assign({}, mcu, { z: mcu.z * 1.08 }), sl, .2, 2.2) }), { sub: 'again' }],
      [2.2, 4.0, (tl, sl) => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: minaX + 300 * U }, actors: [mina, pip], props: [...pads(null, false), plat(true), basket], focus: 'pip', ui: swUI, cam: CD.move(two, Object.assign({}, two, { z: two.z * 1.06 }), sl, 0, 1.8) }), { sub: 'the cracks come back' }],
      // the button: Pip realises it is starting again (v10.2: the ending holds on the reaction, 59.3 s -> 61.7 s)
      [4.0, 4.85, tl => ({ set: 'bedroom', setO: { lava: k(tl), lavaFrom: minaX + 300 * U }, actors: [mina, pip], props: [...pads(null, false), plat(true), basket], focus: 'pip', ui: swUI, cam: mcuPip }), { sub: 'not again' }],
    ] };
});
const SHOTS = STORY.shots, CUES = STORY.cues;
const MUSIC = [[0,'happy'],[14,'mystery'],[17.8,'tense'],[25,'mystery'],[33.6,'hype'],[39.27,'happy'],[44.6,'silence'],[48.45,'mystery']];
if (typeof window !== 'undefined') { window.SUITE = STORY.suite; window.VOICE_AT = STORY.voiceAt; }
